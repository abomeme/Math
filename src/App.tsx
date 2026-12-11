import React, {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  Calculator,
  Castle,
  Check,
  CheckCircle2,
  ChevronLeft,
  Compass,
  Cpu,
  GraduationCap,
  Mic,
  Plus,
  RefreshCw,
  School,
  Sparkles,
  Trophy,
  Volume2,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  encodeExamScoresCode,
  getPersistentStudentId,
  isValidStudentReportId,
  readCachedCloudLessons,
  readCachedLeaderboard,
  readLocalVoiceClips,
  sendPresenceHeartbeat,
  subscribeActiveStudentsCount,
  subscribeInstallCount,
  subscribeLeaderboard,
  subscribePublishedLessons,
  subscribeVoiceClips,
  syncStudentLeaderboardEntry,
  syncStudentReport,
  type CloudLessonRecord,
  type LeaderboardRecord,
  type LessonIconKey,
  type PresenceStage,
  type StageId,
  type StudentReportRecord,
  type VoiceClipsMap,
} from './firebase';
import {
  BUILT_IN_LESSONS,
  CURRICULUM_STAGES,
  getGradeById,
  getStageById,
} from './data/curriculum';
import {
  computeStudentAnalytics,
  loadStudentProgress,
  saveStudentProgress,
  type StudentProgressState,
} from './utils/studentStorage';
import { refreshAppCachePreservingStudentData } from './hooks/usePWA';
import { soundEngine } from './utils/soundEngine';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import type { TeacherModalTab } from './components/TeacherDashboardModal';

// Lazy-loaded screens & modals for smaller initial download and instant startup
const PrimeFortressLesson = lazy(() =>
  import('./components/PrimeFortressLesson').then((m) => ({
    default: m.PrimeFortressLesson,
  }))
);
const CloudLessonViewer = lazy(() =>
  import('./components/CloudLessonViewer').then((m) => ({
    default: m.CloudLessonViewer,
  }))
);
const StudentDashboard = lazy(() =>
  import('./components/StudentDashboard').then((m) => ({
    default: m.StudentDashboard,
  }))
);
const ParentStudentReportView = lazy(() =>
  import('./components/ParentStudentReportView').then((m) => ({
    default: m.ParentStudentReportView,
  }))
);
const TeacherDashboardModal = lazy(() =>
  import('./components/TeacherDashboardModal').then((m) => ({
    default: m.TeacherDashboardModal,
  }))
);

type AppView =
  | { kind: 'browse' }
  | { kind: 'prime-fortress' }
  | { kind: 'cloud-lesson'; lessonId: string; stageId: StageId; gradeId: string }
  | { kind: 'student-dashboard' }
  | { kind: 'parent-report'; studentId: string };

function readInitialReportIdFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const queryId = params.get('report')?.trim() ?? '';
  if (isValidStudentReportId(queryId)) return queryId;
  const hashMatch = window.location.hash.match(
    /report=(stu_[a-zA-Z0-9_-]{10,36})/
  );
  if (hashMatch && isValidStudentReportId(hashMatch[1])) return hashMatch[1];
  return null;
}

function clearReportQueryParamFromUrl(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('report') || url.hash.includes('report=')) {
      url.searchParams.delete('report');
      if (url.hash.includes('report=')) {
        url.hash = '';
      }
      window.history.replaceState({}, '', url.toString());
    }
  } catch {
    // ignore history errors
  }
}

function renderLessonIcon(iconKey: LessonIconKey) {
  switch (iconKey) {
    case 'castle':
      return <Castle className="h-5 w-5 text-sky-700" />;
    case 'calculator':
      return <Calculator className="h-5 w-5 text-emerald-700" />;
    case 'compass':
      return <Compass className="h-5 w-5 text-amber-700" />;
    case 'cpu':
      return <Cpu className="h-5 w-5 text-indigo-700" />;
    case 'sparkles':
      return <Sparkles className="h-5 w-5 text-sky-700" />;
    default:
      return <BookOpen className="h-5 w-5 text-sky-700" />;
  }
}

function renderStageIcon(stageId: StageId, active = false) {
  const activeClass = active ? 'text-white' : undefined;
  switch (stageId) {
    case 'primary':
      return <School className={`h-6 w-6 ${activeClass ?? 'text-sky-700'}`} />;
    case 'intermediate':
      return (
        <Compass className={`h-6 w-6 ${activeClass ?? 'text-emerald-700'}`} />
      );
    case 'secondary':
      return (
        <GraduationCap
          className={`h-6 w-6 ${activeClass ?? 'text-amber-700'}`}
        />
      );
    case 'university':
      return <Cpu className={`h-6 w-6 ${activeClass ?? 'text-indigo-700'}`} />;
  }
}

const STAGE_ACTIVE_STYLES: Record<
  StageId,
  {
    cardActive: string;
    iconBoxActive: string;
    stepBg: string;
    panelBorder: string;
    gradeActive: string;
  }
> = {
  primary: {
    cardActive: 'border-sky-600 bg-sky-50/70 ring-2 ring-sky-600/20',
    iconBoxActive: 'bg-sky-700 border-sky-700',
    stepBg: 'bg-sky-700 text-white',
    panelBorder: 'border-sky-200',
    gradeActive: 'border-sky-600 bg-sky-700 text-white shadow-xs',
  },
  intermediate: {
    cardActive: 'border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-600/20',
    iconBoxActive: 'bg-emerald-700 border-emerald-700',
    stepBg: 'bg-emerald-700 text-white',
    panelBorder: 'border-emerald-200',
    gradeActive: 'border-emerald-600 bg-emerald-700 text-white shadow-xs',
  },
  secondary: {
    cardActive: 'border-amber-600 bg-amber-50/70 ring-2 ring-amber-600/20',
    iconBoxActive: 'bg-amber-600 border-amber-600',
    stepBg: 'bg-amber-600 text-white',
    panelBorder: 'border-amber-200',
    gradeActive: 'border-amber-600 bg-amber-600 text-white shadow-xs',
  },
  university: {
    cardActive: 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-600/20',
    iconBoxActive: 'bg-indigo-700 border-indigo-700',
    stepBg: 'bg-indigo-700 text-white',
    panelBorder: 'border-indigo-200',
    gradeActive: 'border-indigo-600 bg-indigo-700 text-white shadow-xs',
  },
};

export default function App() {
  const [view, setView] = useState<AppView>(() => {
    const initialReportId = readInitialReportIdFromUrl();
    return initialReportId
      ? { kind: 'parent-report', studentId: initialReportId }
      : { kind: 'browse' };
  });
  const [selectedStageId, setSelectedStageId] = useState<StageId | null>(null);
  const [selectedGradeId, setSelectedGradeId] = useState<string | null>(null);
  const [selectedSubjectOpened, setSelectedSubjectOpened] =
    useState<boolean>(false);

  const mainScrollRef = useRef<HTMLElement | null>(null);

  const [teacherModalOpen, setTeacherModalOpen] = useState(false);
  const [teacherInitialTab, setTeacherInitialTab] =
    useState<TeacherModalTab>('lessons');
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [cloudLessons, setCloudLessons] = useState<CloudLessonRecord[]>(() =>
    readCachedCloudLessons()
  );
  const [voiceClips, setVoiceClips] = useState<VoiceClipsMap>(() =>
    readLocalVoiceClips()
  );
  const [leaderboard, setLeaderboard] = useState<LeaderboardRecord[]>(() =>
    readCachedLeaderboard()
  );
  const [activeStudentsCount, setActiveStudentsCount] = useState<number>(1);
  const [installCount, setInstallCount] = useState<number>(0);

  const [studentProgress, setStudentProgress] = useState<StudentProgressState>(
    () => loadStudentProgress()
  );

  const [refreshingCache, setRefreshingCache] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = useCallback((text: string) => {
    setToastMsg(text);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === text ? null : prev));
    }, 3800);
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setFirebaseUser(u);
    });
    return unsub;
  }, []);

  // Live Firestore subscriptions
  useEffect(() => {
    const unsubLessons = subscribePublishedLessons((list) => {
      setCloudLessons(list);
    });
    const unsubVoiceClips = subscribeVoiceClips((clips) => {
      setVoiceClips(clips);
    });
    const unsubLeaderboard = subscribeLeaderboard((entries) => {
      setLeaderboard(entries);
    });
    const unsubPresence = subscribeActiveStudentsCount((cnt) => {
      setActiveStudentsCount(cnt);
    });
    const unsubInstalls = subscribeInstallCount((cnt) => {
      setInstallCount(cnt);
    });
    return () => {
      unsubLessons();
      unsubVoiceClips();
      unsubLeaderboard();
      unsubPresence();
      unsubInstalls();
    };
  }, []);

  // Anonymous live presence heartbeat
  const presenceStage: PresenceStage = useMemo(() => {
    if (view.kind === 'prime-fortress' || view.kind === 'cloud-lesson') {
      return 'lesson';
    }
    if (view.kind === 'browse' && selectedStageId) {
      return selectedStageId;
    }
    return 'home';
  }, [view, selectedStageId]);

  useEffect(() => {
    void sendPresenceHeartbeat(presenceStage, true);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void sendPresenceHeartbeat(presenceStage, true);
      }
    }, 90000);

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        void sendPresenceHeartbeat(presenceStage, false);
      } else {
        void sendPresenceHeartbeat(presenceStage, true);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [presenceStage]);

  // Persist & sync student progress to localStorage + Firestore Leaderboard + Parent Report
  const updateProgressAndSync = useCallback(
    (updater: (prev: StudentProgressState) => StudentProgressState) => {
      setStudentProgress((prev) => {
        const next = updater(prev);
        saveStudentProgress(next);

        const analytics = computeStudentAnalytics(next);
        const cleanName = next.studentName.trim();
        if (cleanName.length >= 2) {
          void syncStudentLeaderboardEntry({
            studentName: cleanName,
            totalScore: analytics.totalScore,
            passedExams: analytics.passedExams,
            completedLessons: analytics.completedLessonsCount,
            averagePercent: analytics.averagePercent,
            medalTier: analytics.medalTier,
          });
        }
        void syncStudentReport({
          studentName: cleanName.length >= 2 ? cleanName : 'طالب الأكاديمية',
          totalScore: analytics.totalScore,
          passedExams: analytics.passedExams,
          attemptedExams: analytics.attemptedExams,
          totalAttempts: analytics.totalAttempts,
          completedLessons: analytics.completedLessonsCount,
          averagePercent: analytics.averagePercent,
          overallPercent: analytics.overallPercent,
          medalTier: analytics.medalTier,
          examScoresCode: encodeExamScoresCode(next.levels),
        });
        return next;
      });
    },
    []
  );

  const handleUpdateStudentName = useCallback(
    (name: string) => {
      updateProgressAndSync((prev) => ({
        ...prev,
        studentName: name.trim().slice(0, 40),
      }));
    },
    [updateProgressAndSync]
  );

  const handleRecordExamResult = useCallback(
    (level: number, score: number) => {
      updateProgressAndSync((prev) => {
        const current = prev.levels[level];
        const bestScore = Math.max(current?.bestScore ?? 0, score);
        const passed = Boolean(current?.passed) || score >= 3;
        const nextLevels = {
          ...prev.levels,
          [level]: {
            bestScore,
            passed,
            attempts: (current?.attempts ?? 0) + 1,
            lastPlayedAt: new Date().toISOString(),
          },
        };
        const crownedAt =
          level === 20 && passed
            ? (prev.crownedAt ?? new Date().toISOString())
            : prev.crownedAt;
        const completedLessonIds =
          level === 20 &&
          passed &&
          !prev.completedLessonIds.includes('prime-fortress')
            ? [...prev.completedLessonIds, 'prime-fortress']
            : prev.completedLessonIds;

        return {
          ...prev,
          levels: nextLevels,
          completedLessonIds,
          crownedAt,
        };
      });
    },
    [updateProgressAndSync]
  );

  const handleToggleCloudLessonComplete = useCallback(
    (lessonId: string) => {
      updateProgressAndSync((prev) => {
        const exists = prev.completedLessonIds.includes(lessonId);
        const completedLessonIds = exists
          ? prev.completedLessonIds.filter((id) => id !== lessonId)
          : [...prev.completedLessonIds, lessonId];
        return {
          ...prev,
          completedLessonIds,
        };
      });
    },
    [updateProgressAndSync]
  );

  // "🔄 تحديث البرنامج" — clears service worker caches while keeping localStorage intact
  const handleRefreshApp = async () => {
    setRefreshingCache(true);
    soundEngine.playClick();
    try {
      await refreshAppCachePreservingStudentData();
      showToast(
        'تم تحديث الكاش وجلب أحدث الدروس بنجاح مع الحفاظ الكامل على بياناتك ودرجاتك!'
      );
      window.setTimeout(() => {
        window.location.reload();
      }, 950);
    } catch {
      showToast('تعذر تحديث الكاش حالياً — تأكد من اتصالك بالإنترنت.');
      setRefreshingCache(false);
    }
  };

  const countLessonsInStage = useCallback(
    (stageId: StageId) => {
      const builtIn = BUILT_IN_LESSONS.filter(
        (l) => l.stageId === stageId
      ).length;
      const cloud = cloudLessons.filter((l) => l.stageId === stageId).length;
      return builtIn + cloud;
    },
    [cloudLessons]
  );

  const analytics = useMemo(
    () => computeStudentAnalytics(studentProgress),
    [studentProgress]
  );

  const selectedStage = selectedStageId ? getStageById(selectedStageId) : null;
  const selectedGrade =
    selectedStageId && selectedGradeId
      ? getGradeById(selectedStageId, selectedGradeId) ?? null
      : null;

  const builtInLessonsForSelectedGrade = useMemo(() => {
    if (!selectedStageId || !selectedGradeId) return [];
    return BUILT_IN_LESSONS.filter(
      (l) => l.stageId === selectedStageId && l.gradeId === selectedGradeId
    );
  }, [selectedStageId, selectedGradeId]);

  const cloudLessonsForSelectedGrade = useMemo(() => {
    if (!selectedStageId || !selectedGradeId) return [];
    return cloudLessons.filter(
      (l) => l.stageId === selectedStageId && l.gradeId === selectedGradeId
    );
  }, [cloudLessons, selectedStageId, selectedGradeId]);

  const selectedSubjectName =
    selectedStageId === 'university' ? 'مهارات الحاسوب' : 'الرياضيات';

  const resetMainScroll = useCallback(() => {
    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const browseStep: 1 | 2 | 3 | 4 = !selectedStage
    ? 1
    : !selectedGrade
      ? 2
      : !selectedSubjectOpened
        ? 3
        : 4;

  const handleSelectStage = (stageId: StageId) => {
    soundEngine.playClick();
    setView({ kind: 'browse' });
    setSelectedStageId(stageId);
    setSelectedGradeId(null);
    setSelectedSubjectOpened(false);
    resetMainScroll();
  };

  const handleSelectGrade = (gradeId: string) => {
    soundEngine.playClick();
    setSelectedGradeId(gradeId);
    setSelectedSubjectOpened(false);
    resetMainScroll();
  };

  const handleOpenSubject = () => {
    soundEngine.playClick();
    setSelectedSubjectOpened(true);
    resetMainScroll();
  };

  const myStudentId = useMemo(() => getPersistentStudentId(), []);

  const localStudentReportFallback = useMemo<StudentReportRecord>(
    () => ({
      studentId: myStudentId,
      studentName: studentProgress.studentName.trim() || 'طالب الأكاديمية',
      totalScore: analytics.totalScore,
      passedExams: analytics.passedExams,
      attemptedExams: analytics.attemptedExams,
      totalAttempts: analytics.totalAttempts,
      completedLessons: analytics.completedLessonsCount,
      averagePercent: analytics.averagePercent,
      overallPercent: analytics.overallPercent,
      medalTier: analytics.medalTier,
      examScoresCode: encodeExamScoresCode(studentProgress.levels),
      updatedAt: null,
    }),
    [myStudentId, studentProgress, analytics]
  );

  const openPrimeFortress = () => {
    soundEngine.playClick();
    clearReportQueryParamFromUrl();
    setSelectedStageId('primary');
    setSelectedGradeId('primary-4');
    setSelectedSubjectOpened(true);
    setView({ kind: 'prime-fortress' });
    resetMainScroll();
  };

  const speakHomeGuide = () => {
    soundEngine.playTeacherVoiceOrSpeak(
      voiceClips.home_welcome?.audioDataUrl,
      'أهلاً بك يا بطل في منصة تعلم الرياضيات مع الأستاذ مجتبى فتح الرحمن العوض! يمكنك التعلم لوحدك بخطوات سهلة: أولاً اختر مرحلتك مثل المرحلة الابتدائية، ثم اختر صفك مثل الصف الرابع، ثم اضغط على مادة الرياضيات، وابدأ لعبتك اليومية قلعة الأعداد الأولية حيث تكوّن الأرقام داخل خانات الآحاد والعشرات والمئات والآلاف وتختبرها أمام الحراس الأربعة!'
    );
  };

  const goHomeReset = () => {
    soundEngine.playClick();
    clearReportQueryParamFromUrl();
    setSelectedStageId(null);
    setSelectedGradeId(null);
    setSelectedSubjectOpened(false);
    setView({ kind: 'browse' });
    resetMainScroll();
  };

  return (
    <div
      dir="rtl"
      className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#F8FAFC] text-slate-900 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
    >
      {/* Strict Single-Row 3-Zone Top Navigation Bar (hidden during full-window game mode) */}
      {view.kind !== 'prime-fortress' && (
        <header className="z-30 shrink-0 border-b border-slate-200 bg-white/95 backdrop-blur-md">
          <div className="mx-auto flex h-12 max-w-7xl items-center justify-between gap-2 px-3 sm:h-14 sm:gap-4 sm:px-6 lg:gap-8">
            {/* Zone 1: Brand Wordmark */}
            <button
              type="button"
              onClick={goHomeReset}
              className="truncate text-sm font-extrabold tracking-tight text-sky-900 transition hover:text-sky-700 sm:text-lg whitespace-nowrap shrink-0"
            >
              تعلم الرياضيات
            </button>

            {/* Zone 2: Clean Single-Line Nav Links */}
            <nav
              aria-label="التنقل الرئيسي"
              className="hidden items-center gap-6 text-sm font-semibold text-slate-600 lg:flex"
            >
              <button
                type="button"
                onClick={goHomeReset}
                className={`transition hover:text-sky-700 whitespace-nowrap shrink-0 ${
                  view.kind === 'browse'
                    ? 'text-sky-800 underline underline-offset-8'
                    : ''
                }`}
              >
                المراحل
              </button>
              <button
                type="button"
                onClick={openPrimeFortress}
                className="transition hover:text-sky-700 whitespace-nowrap shrink-0"
              >
                قلعة الأعداد الأولية
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setView({ kind: 'student-dashboard' });
                  resetMainScroll();
                }}
                className={`transition hover:text-sky-700 whitespace-nowrap shrink-0 ${
                  view.kind === 'student-dashboard'
                    ? 'text-sky-800 underline underline-offset-8'
                    : ''
                }`}
              >
                تقدمي
              </button>
              <button
                type="button"
                disabled={refreshingCache}
                onClick={() => void handleRefreshApp()}
                className="inline-flex items-center gap-1.5 transition hover:text-sky-700 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshingCache ? 'animate-spin' : ''}`}
                />
                <span>تحديث</span>
              </button>
            </nav>

            {/* Zone 3: Single Primary Action */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setTeacherInitialTab('lessons');
                  setTeacherModalOpen(true);
                }}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-sky-700 px-3 py-1 text-xs font-bold text-white transition hover:bg-sky-800 active:scale-[0.98] sm:min-h-[40px] sm:px-4 sm:text-sm whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4 shrink-0" />
                <span>للمعلم</span>
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Mobile Secondary Navigation Bar (hidden during full-window game mode) */}
      {view.kind !== 'prime-fortress' && (
        <div className="shrink-0 border-b border-slate-200 bg-white lg:hidden">
          <div className="no-scrollbar mx-auto flex max-w-7xl items-center justify-between gap-1 overflow-x-auto px-2.5 py-1 text-xs font-bold">
            <button
              type="button"
              onClick={goHomeReset}
              className={`min-h-[34px] rounded-lg px-2.5 whitespace-nowrap shrink-0 ${
                view.kind === 'browse'
                  ? 'bg-sky-50 text-sky-800'
                  : 'text-slate-600'
              }`}
            >
              المراحل
            </button>
            <button
              type="button"
              onClick={openPrimeFortress}
              className="min-h-[34px] rounded-lg bg-emerald-50 px-2.5 text-emerald-800 whitespace-nowrap shrink-0"
            >
              قلعة الأعداد
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setView({ kind: 'student-dashboard' });
                resetMainScroll();
              }}
              className={`min-h-[34px] rounded-lg px-2.5 whitespace-nowrap shrink-0 ${
                view.kind === 'student-dashboard'
                  ? 'bg-sky-50 text-sky-800'
                  : 'text-slate-600'
              }`}
            >
              تقدمي
            </button>
            <button
              type="button"
              disabled={refreshingCache}
              onClick={() => void handleRefreshApp()}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2 text-slate-600 whitespace-nowrap shrink-0"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshingCache ? 'animate-spin' : ''}`}
              />
              <span>تحديث</span>
            </button>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-14 left-1/2 z-50 w-[92%] max-w-md -translate-x-1/2 rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-center text-sm font-bold text-emerald-950 shadow-lg sm:top-16"
        >
          {toastMsg}
        </div>
      )}

      {/* Main Fixed-Frame Stage Viewport (Single-Window Zero-Scroll for Browse & Prime Fortress!) */}
      <main
        ref={mainScrollRef}
        className={`mx-auto flex w-full max-w-7xl flex-1 min-h-0 flex-col ${
          view.kind === 'prime-fortress'
            ? 'overflow-hidden p-1 sm:px-3 sm:py-2'
            : view.kind === 'browse'
              ? 'overflow-hidden px-2.5 py-2 sm:px-5 sm:py-3'
              : 'overflow-y-auto overscroll-contain px-3 py-2.5 sm:px-6 sm:py-4'
        }`}
      >
        {/* ==================== FIXED SINGLE-SCREEN KID-FRIENDLY WIZARD (ZERO SCROLL!) ==================== */}
        {view.kind === 'browse' && (
          <div className="flex flex-1 min-h-0 flex-col gap-2 overflow-hidden sm:gap-3">
            {/* Ultra-Slim Single-Row Top Stepper + Voice & Leaderboard */}
            <section className="shrink-0 rounded-2xl border border-slate-200 bg-white px-2.5 py-1.5 shadow-xs sm:px-4 sm:py-2">
              <div className="flex items-center justify-between gap-2">
                {/* 4-Step Visual Path */}
                <div
                  aria-label="مسارك الحالي"
                  className="no-scrollbar flex min-w-0 flex-1 flex-nowrap items-center gap-1 overflow-x-auto text-xs font-extrabold sm:gap-1.5 sm:text-sm"
                >
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setSelectedStageId(null);
                      setSelectedGradeId(null);
                      setSelectedSubjectOpened(false);
                    }}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-xl px-1.5 py-1 transition whitespace-nowrap ${
                      browseStep === 1
                        ? 'bg-sky-50 text-sky-900'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-extrabold tabular-nums ${
                        browseStep > 1
                          ? 'bg-emerald-600 text-white'
                          : 'bg-sky-700 text-white'
                      }`}
                    >
                      {browseStep > 1 ? '✓' : '1'}
                    </span>
                    <span>
                      {selectedStage ? selectedStage.shortTitle : 'المرحلة'}
                    </span>
                  </button>

                  <ChevronLeft className="h-3.5 w-3.5 shrink-0 text-slate-300" />

                  <button
                    type="button"
                    disabled={!selectedStage}
                    onClick={() => {
                      if (!selectedStage) return;
                      soundEngine.playClick();
                      setSelectedGradeId(null);
                      setSelectedSubjectOpened(false);
                    }}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-xl px-1.5 py-1 transition whitespace-nowrap disabled:opacity-45 ${
                      browseStep === 2
                        ? 'bg-sky-50 text-sky-900'
                        : browseStep > 2
                          ? 'text-slate-600 hover:bg-slate-50'
                          : 'text-slate-400'
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-extrabold tabular-nums ${
                        browseStep > 2
                          ? 'bg-emerald-600 text-white'
                          : browseStep === 2
                            ? 'bg-sky-700 text-white'
                            : 'bg-slate-200 text-slate-500'
                      }`}
                    >
                      {browseStep > 2 ? '✓' : '2'}
                    </span>
                    <span>
                      {selectedGrade ? selectedGrade.shortLabel : 'الصف'}
                    </span>
                  </button>

                  <ChevronLeft className="h-3.5 w-3.5 shrink-0 text-slate-300" />

                  <button
                    type="button"
                    disabled={!selectedGrade}
                    onClick={() => {
                      if (!selectedGrade) return;
                      soundEngine.playClick();
                      setSelectedSubjectOpened(false);
                    }}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-xl px-1.5 py-1 transition whitespace-nowrap disabled:opacity-45 ${
                      browseStep === 3
                        ? 'bg-sky-50 text-sky-900'
                        : browseStep > 3
                          ? 'text-slate-600 hover:bg-slate-50'
                          : 'text-slate-400'
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-extrabold tabular-nums ${
                        browseStep > 3
                          ? 'bg-emerald-600 text-white'
                          : browseStep === 3
                            ? 'bg-sky-700 text-white'
                            : 'bg-slate-200 text-slate-500'
                      }`}
                    >
                      {browseStep > 3 ? '✓' : '3'}
                    </span>
                    <span>
                      {selectedGrade ? selectedSubjectName : 'المادة'}
                    </span>
                  </button>

                  <ChevronLeft className="h-3.5 w-3.5 shrink-0 text-slate-300" />

                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-xl px-1.5 py-1 whitespace-nowrap ${
                      browseStep === 4
                        ? 'bg-emerald-50 text-emerald-900'
                        : 'text-slate-400'
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-extrabold tabular-nums ${
                        browseStep === 4
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-200 text-slate-500'
                      }`}
                    >
                      4
                    </span>
                    <span>اللعب</span>
                  </span>
                </div>

                {/* Compact Kid-Friendly Voice + Trophy + Install */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={speakHomeGuide}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-sky-300 bg-sky-50 px-2.5 text-xs font-extrabold text-sky-900 transition hover:bg-sky-100 whitespace-nowrap"
                  >
                    <img
                      src="/assets/teacher-guard-avatar.jpg"
                      alt="أ. مجتبى"
                      className="h-5 w-5 rounded-full border border-sky-400 object-cover object-top shrink-0"
                    />
                    <Volume2 className="h-3.5 w-3.5 text-sky-700 shrink-0" />
                    <span className="hidden sm:inline">اسمع</span>
                  </button>
                  <button
                    type="button"
                    title="تسجيل صوت أ. مجتبى"
                    aria-label="تسجيل صوت أ. مجتبى"
                    onClick={() => {
                      soundEngine.playClick();
                      setTeacherInitialTab('voice');
                      setTeacherModalOpen(true);
                    }}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-amber-300 bg-amber-50 text-amber-800 transition hover:bg-amber-100 shrink-0"
                  >
                    <Mic className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setView({ kind: 'student-dashboard' });
                      resetMainScroll();
                    }}
                    className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-extrabold text-slate-800 transition hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Trophy className="h-3.5 w-3.5 text-amber-600" />
                    <span className="hidden md:inline">الأبطال</span>
                    <span className="tabular-nums">({leaderboard.length})</span>
                  </button>
                  <div className="hidden sm:block">
                    <PWAInstallButton compact />
                  </div>
                </div>
              </div>
            </section>

            {/* ==================== ACTIVE SINGLE-WINDOW CARD (FITS 100% WITHOUT SCROLLING!) ==================== */}
            <section
              key={`browse-screen-${browseStep}`}
              className="flex flex-1 min-h-0 flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white p-3 shadow-xs sm:p-5"
            >
              {/* SCREEN 1: CHOOSE EDUCATIONAL STAGE (2x2 on mobile, 4 cols on desktop) */}
              {browseStep === 1 && (
                <div className="flex flex-1 min-h-0 flex-col gap-2.5 sm:gap-4">
                  <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-100 pb-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-700 text-sm font-black text-white tabular-nums">
                        1
                      </span>
                      <h1 className="text-base font-black text-slate-900 sm:text-2xl">
                        اختر مرحلتك
                      </h1>
                    </div>

                    <button
                      type="button"
                      onClick={openPrimeFortress}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-extrabold text-white shadow-xs transition hover:bg-emerald-700 active:scale-[0.98] sm:px-4 sm:text-sm whitespace-nowrap shrink-0"
                    >
                      <Castle className="h-4 w-4 shrink-0" />
                      <span>قلعة الأعداد الأولية</span>
                    </button>
                  </div>

                  <div className="grid flex-1 min-h-0 grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
                    {CURRICULUM_STAGES.map((stage) => {
                      const lessonsTotal = countLessonsInStage(stage.id);
                      return (
                        <button
                          key={stage.id}
                          type="button"
                          onClick={() => handleSelectStage(stage.id)}
                          className="group flex min-h-0 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 bg-slate-50/60 p-3 text-center transition hover:-translate-y-0.5 hover:border-sky-500 hover:bg-sky-50/50 active:scale-[0.98] sm:gap-3 sm:p-5"
                        >
                          <div
                            className={`flex h-14 w-14 items-center justify-center rounded-2xl border-2 sm:h-16 sm:w-16 ${stage.accentBg} ${stage.accentBorder}`}
                          >
                            {renderStageIcon(stage.id, false)}
                          </div>

                          <h2 className="text-base font-black text-slate-900 group-hover:text-sky-900 sm:text-xl">
                            {stage.shortTitle}
                          </h2>

                          <span className="text-xs font-bold text-slate-500 tabular-nums">
                            {stage.grades.length}{' '}
                            {stage.id === 'university' ? 'مستويات' : 'صفوف'}
                            {lessonsTotal > 0 ? ` · ${lessonsTotal} درس` : ''}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* SCREEN 2: CHOOSE GRADE (2x3 on mobile, 3x2 on tablet/desktop — ZERO SCROLL!) */}
              {browseStep === 2 && selectedStage && (
                <div className="flex flex-1 min-h-0 flex-col gap-2.5 sm:gap-4">
                  <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-100 pb-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-sm font-black tabular-nums ${STAGE_ACTIVE_STYLES[selectedStage.id].stepBg}`}
                      >
                        2
                      </span>
                      <h1 className="text-base font-black text-slate-900 sm:text-2xl">
                        اختر صفك · {selectedStage.shortTitle}
                      </h1>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setSelectedStageId(null);
                        setSelectedGradeId(null);
                      }}
                      className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 text-xs font-extrabold text-slate-800 transition hover:bg-slate-50 whitespace-nowrap"
                    >
                      <ArrowRight className="h-4 w-4" />
                      <span>رجوع</span>
                    </button>
                  </div>

                  <div className="grid flex-1 min-h-0 grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
                    {selectedStage.grades.map((grade, idx) => {
                      const isGrade4Primary = grade.id === 'primary-4';

                      return (
                        <button
                          key={grade.id}
                          type="button"
                          onClick={() => handleSelectGrade(grade.id)}
                          className={`group flex min-h-0 flex-col items-center justify-center gap-1.5 rounded-2xl border-2 p-2.5 text-center transition hover:-translate-y-0.5 active:scale-[0.98] sm:gap-2 sm:p-4 ${
                            isGrade4Primary
                              ? 'border-sky-400 bg-sky-50/75 hover:border-sky-600 hover:bg-sky-50'
                              : 'border-slate-200 bg-slate-50/60 hover:border-sky-400 hover:bg-sky-50/40'
                          }`}
                        >
                          <span
                            className={`flex h-9 w-9 items-center justify-center rounded-xl text-base font-black tabular-nums sm:h-11 sm:w-11 sm:text-xl ${
                              isGrade4Primary
                                ? 'bg-sky-700 text-white'
                                : 'bg-white border border-slate-200 text-slate-700'
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <h2 className="text-sm font-black text-slate-900 group-hover:text-sky-900 sm:text-lg">
                            {grade.name}
                          </h2>
                          {isGrade4Primary && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-sky-700">
                              <Castle className="h-3.5 w-3.5" />
                              <span>قلعة الأعداد</span>
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* SCREEN 3: CHOOSE SUBJECT */}
              {browseStep === 3 && selectedStage && selectedGrade && (
                <div className="flex flex-1 min-h-0 flex-col gap-2.5 sm:gap-4">
                  <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-100 pb-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-700 text-sm font-black text-white tabular-nums">
                        3
                      </span>
                      <h1 className="text-base font-black text-slate-900 sm:text-2xl">
                        اختر المادة · {selectedGrade.shortLabel}
                      </h1>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setSelectedGradeId(null);
                      }}
                      className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 text-xs font-extrabold text-slate-800 transition hover:bg-slate-50 whitespace-nowrap"
                    >
                      <ArrowRight className="h-4 w-4" />
                      <span>رجوع</span>
                    </button>
                  </div>

                  <div className="flex flex-1 min-h-0 items-center justify-center">
                    <button
                      type="button"
                      onClick={handleOpenSubject}
                      className="group flex w-full max-w-md flex-col items-center justify-center gap-4 rounded-3xl border-2 border-sky-400 bg-sky-50/75 p-6 text-center shadow-xs transition hover:-translate-y-0.5 hover:border-sky-600 hover:bg-sky-50 active:scale-[0.98] sm:p-10"
                    >
                      <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-sky-700 text-white shadow-sm">
                        {selectedStage.id === 'university' ? (
                          <Cpu className="h-10 w-10" />
                        ) : (
                          <Calculator className="h-10 w-10" />
                        )}
                      </div>
                      <h2 className="text-2xl font-black text-slate-900 sm:text-3xl">
                        {selectedSubjectName}
                      </h2>
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-sky-700 px-5 py-2 text-sm font-extrabold text-white">
                        <span>دخول</span>
                        <ArrowLeft className="h-4 w-4" />
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {/* SCREEN 4: LESSONS & DAILY GAMES */}
              {browseStep === 4 && selectedStage && selectedGrade && (
                <div className="flex flex-1 min-h-0 flex-col gap-2.5 sm:gap-4">
                  <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-100 pb-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-sm font-black text-white tabular-nums">
                        4
                      </span>
                      <h1 className="text-base font-black text-slate-900 sm:text-2xl">
                        اختر لعبتك · {selectedGrade.shortLabel}
                      </h1>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setSelectedSubjectOpened(false);
                      }}
                      className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 text-xs font-extrabold text-slate-800 transition hover:bg-slate-50 whitespace-nowrap"
                    >
                      <ArrowRight className="h-4 w-4" />
                      <span>رجوع</span>
                    </button>
                  </div>

                  {builtInLessonsForSelectedGrade.length === 0 &&
                  cloudLessonsForSelectedGrade.length === 0 ? (
                    <div className="flex flex-1 min-h-0 flex-col items-center justify-center gap-3 text-center">
                      <BookOpen className="h-12 w-12 text-slate-300" />
                      <h2 className="text-base font-black text-slate-900 sm:text-lg">
                        قريباً دروس {selectedGrade.name}
                      </h2>
                      <div className="flex flex-wrap items-center justify-center gap-2.5">
                        <button
                          type="button"
                          onClick={openPrimeFortress}
                          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-extrabold text-white transition hover:bg-emerald-700"
                        >
                          <Castle className="h-4 w-4" />
                          <span>العب قلعة الأعداد الأولية</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTeacherInitialTab('lessons');
                            setTeacherModalOpen(true);
                          }}
                          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                        >
                          <Plus className="h-4 w-4" />
                          <span>إضافة درس</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid flex-1 min-h-0 grid-cols-1 gap-3 sm:grid-cols-2">
                      {builtInLessonsForSelectedGrade.map((lesson) => (
                        <button
                          key={lesson.id}
                          type="button"
                          onClick={openPrimeFortress}
                          className="group flex min-h-0 flex-col items-center justify-center gap-3 rounded-3xl border-2 border-sky-400 bg-sky-50/70 p-5 text-center transition hover:-translate-y-0.5 hover:border-sky-600 hover:bg-sky-50 active:scale-[0.98]"
                        >
                          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-sky-100">
                            {renderLessonIcon(lesson.iconKey)}
                          </div>
                          <h2 className="text-xl font-black text-slate-900 sm:text-2xl">
                            {lesson.title}
                          </h2>
                          <span className="text-xs font-extrabold text-emerald-700 tabular-nums">
                            تقدمك: {analytics.overallPercent}%
                          </span>
                          <span className="inline-flex items-center gap-1.5 rounded-xl bg-sky-700 px-5 py-2.5 text-sm font-extrabold text-white">
                            <span>العب الآن</span>
                            <ArrowLeft className="h-4 w-4" />
                          </span>
                        </button>
                      ))}

                      {cloudLessonsForSelectedGrade.map((lesson) => {
                        const isDone =
                          studentProgress.completedLessonIds.includes(lesson.id);
                        return (
                          <button
                            key={lesson.id}
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              setView({
                                kind: 'cloud-lesson',
                                lessonId: lesson.id,
                                stageId: lesson.stageId,
                                gradeId: lesson.gradeId,
                              });
                              resetMainScroll();
                            }}
                            className="group flex min-h-0 flex-col items-center justify-center gap-3 rounded-3xl border-2 border-slate-200 bg-white p-5 text-center transition hover:-translate-y-0.5 hover:border-sky-400 active:scale-[0.98]"
                          >
                            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100">
                              {renderLessonIcon(lesson.iconKey)}
                            </div>
                            <h2 className="text-lg font-black text-slate-900 sm:text-xl">
                              {lesson.title}
                            </h2>
                            {isDone && (
                              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700">
                                <CheckCircle2 className="h-4 w-4" />
                                <span>مكتمل</span>
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1 text-sm font-extrabold text-sky-700">
                              <span>فتح الدرس</span>
                              <ArrowLeft className="h-4 w-4" />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ==================== LAZY-LOADED LESSON & DASHBOARD SCREENS ==================== */}
        <Suspense
          fallback={
            <div className="flex flex-1 items-center justify-center rounded-3xl border border-slate-200 bg-white p-12 text-center">
              <div className="space-y-2">
                <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-sky-200 border-t-sky-700" />
                <p className="text-sm font-extrabold text-slate-700">
                  جارٍ فتح الشاشة...
                </p>
              </div>
            </div>
          }
        >
          {/* LESSON 1: PRIME FORTRESS */}
          {view.kind === 'prime-fortress' && (
            <PrimeFortressLesson
              progress={studentProgress}
              voiceClips={voiceClips}
              onOpenVoiceStudio={() => {
                soundEngine.stopSpeaking();
                setTeacherInitialTab('voice');
                setTeacherModalOpen(true);
              }}
              onUpdateStudentName={handleUpdateStudentName}
              onRecordExamResult={handleRecordExamResult}
              onBack={() => {
                soundEngine.playClick();
                setSelectedStageId('primary');
                setSelectedGradeId('primary-4');
                setSelectedSubjectOpened(true);
                setView({ kind: 'browse' });
                resetMainScroll();
              }}
            />
          )}

          {/* DYNAMIC CLOUD LESSON VIEWER */}
          {view.kind === 'cloud-lesson' &&
            (() => {
              const lesson = cloudLessons.find((l) => l.id === view.lessonId);
              if (!lesson) {
                return (
                  <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center">
                    <p className="text-base font-bold text-slate-800">
                      لم يتم العثور على هذا الدرس.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedStageId(view.stageId);
                        setSelectedGradeId(view.gradeId);
                        setSelectedSubjectOpened(true);
                        setView({ kind: 'browse' });
                        resetMainScroll();
                      }}
                      className="mt-4 min-h-[44px] rounded-xl bg-sky-700 px-5 py-2 text-sm font-bold text-white"
                    >
                      العودة لقائمة الدروس
                    </button>
                  </div>
                );
              }
              return (
                <CloudLessonViewer
                  lesson={lesson}
                  isCompleted={studentProgress.completedLessonIds.includes(
                    lesson.id
                  )}
                  onToggleComplete={handleToggleCloudLessonComplete}
                  onBack={() => {
                    soundEngine.playClick();
                    setSelectedStageId(view.stageId);
                    setSelectedGradeId(view.gradeId);
                    setSelectedSubjectOpened(true);
                    setView({ kind: 'browse' });
                    resetMainScroll();
                  }}
                />
              );
            })()}

          {/* ADVANCED STUDENT DASHBOARD & LEADERBOARD */}
          {view.kind === 'student-dashboard' && (
            <StudentDashboard
              progress={studentProgress}
              cloudLessons={cloudLessons}
              leaderboard={leaderboard}
              onUpdateStudentName={handleUpdateStudentName}
              onOpenPrimeFortress={openPrimeFortress}
              onPreviewParentReport={(studentId) => {
                setView({ kind: 'parent-report', studentId });
                resetMainScroll();
              }}
              onBack={goHomeReset}
            />
          )}

          {/* PARENT FOLLOW-UP VERIFIED STUDENT REPORT (?report=stu_...) */}
          {view.kind === 'parent-report' && (
            <ParentStudentReportView
              studentId={view.studentId}
              leaderboard={leaderboard}
              totalAvailableLessons={
                BUILT_IN_LESSONS.length + cloudLessons.length
              }
              isOwnRecord={view.studentId === myStudentId}
              localFallbackReport={
                view.studentId === myStudentId
                  ? localStudentReportFallback
                  : null
              }
              onEnterAcademy={goHomeReset}
            />
          )}
        </Suspense>
      </main>

      {/* Lazy-Loaded Teacher Dashboard Modal (PIN 1234) */}
      {teacherModalOpen && (
        <Suspense fallback={null}>
          <TeacherDashboardModal
            open={teacherModalOpen}
            initialTab={teacherInitialTab}
            onClose={() => setTeacherModalOpen(false)}
            firebaseUser={firebaseUser}
            cloudLessons={cloudLessons}
            voiceClips={voiceClips}
            onVoiceClipsChange={setVoiceClips}
            activeStudentsCount={activeStudentsCount}
            installCount={installCount}
          />
        </Suspense>
      )}

      {/* Offline Status Toast */}
      <OfflineIndicator />
    </div>
  );
}
