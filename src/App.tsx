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
  Castle,
  Mic,
  RefreshCw,
  Trophy,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  encodeExamScoresCode,
  getPersistentStudentId,
  isValidStudentReportId,
  readCachedLeaderboard,
  readLocalVoiceClips,
  sendPresenceHeartbeat,
  subscribeActiveStudentsCount,
  subscribeInstallCount,
  subscribeLeaderboard,
  subscribeVoiceClips,
  syncStudentLeaderboardEntry,
  syncStudentReport,
  type LeaderboardRecord,
  type PresenceStage,
  type StudentReportRecord,
  type VoiceClipsMap,
} from './firebase';
import {
  computeStudentAnalytics,
  loadKidRewards,
  loadStudentProgress,
  saveKidRewards,
  saveStudentProgress,
  type KidRewardProfile,
  type StudentProgressState,
} from './utils/studentStorage';
import { refreshAppCachePreservingStudentData } from './hooks/usePWA';
import { soundEngine } from './utils/soundEngine';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { PrimeFortressLesson } from './components/PrimeFortressLesson';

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
  | { kind: 'prime-fortress' }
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

export default function App() {
  const [view, setView] = useState<AppView>(() => {
    const initialReportId = readInitialReportIdFromUrl();
    return initialReportId
      ? { kind: 'parent-report', studentId: initialReportId }
      : { kind: 'prime-fortress' };
  });

  const mainScrollRef = useRef<HTMLElement | null>(null);

  const [teacherModalOpen, setTeacherModalOpen] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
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
  const [kidRewards, setKidRewards] = useState<KidRewardProfile>(() =>
    loadKidRewards()
  );

  const [refreshingCache, setRefreshingCache] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = useCallback((text: string) => {
    setToastMsg(text);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === text ? null : prev));
    }, 3800);
  }, []);

  const handleUpdateKidRewards = useCallback(
    (updater: (prev: KidRewardProfile) => KidRewardProfile) => {
      setKidRewards((prev) => {
        const next = updater(prev);
        saveKidRewards(next);
        return next;
      });
    },
    []
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setFirebaseUser(u);
    });
    return unsub;
  }, []);

  useEffect(() => {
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
      unsubVoiceClips();
      unsubLeaderboard();
      unsubPresence();
      unsubInstalls();
    };
  }, []);

  const presenceStage: PresenceStage = useMemo(() => {
    return view.kind === 'prime-fortress' ? 'lesson' : 'home';
  }, [view]);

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
          studentName:
            cleanName.length >= 2 ? cleanName : 'بطل الأعداد الأولية',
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

  const handleRefreshApp = async () => {
    setRefreshingCache(true);
    soundEngine.playClick();
    try {
      await refreshAppCachePreservingStudentData();
      showToast(
        'تم تحديث التطبيق بنجاح مع الحفاظ الكامل على بياناتك ودرجاتك!'
      );
      window.setTimeout(() => {
        window.location.reload();
      }, 950);
    } catch {
      showToast('تعذر التحديث حالياً — تأكد من اتصالك بالإنترنت.');
      setRefreshingCache(false);
    }
  };

  const analytics = useMemo(
    () => computeStudentAnalytics(studentProgress),
    [studentProgress]
  );

  const resetMainScroll = useCallback(() => {
    mainScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const myStudentId = useMemo(() => getPersistentStudentId(), []);

  const localStudentReportFallback = useMemo<StudentReportRecord>(
    () => ({
      studentId: myStudentId,
      studentName:
        studentProgress.studentName.trim() || 'بطل الأعداد الأولية',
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

  const goHomeGame = () => {
    soundEngine.playClick();
    clearReportQueryParamFromUrl();
    setView({ kind: 'prime-fortress' });
    resetMainScroll();
  };

  return (
    <div
      dir="rtl"
      className="book-desk-bg flex h-[100dvh] w-full flex-col overflow-hidden text-[#1C1917] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
    >
      {/* Slim Single-Row Book Header for «تعلم الاعداد الاولية» */}
      <header className="z-30 shrink-0 border-b border-stone-300 bg-[#FFFDF7]/95 backdrop-blur-md">
        <div className="mx-auto flex h-11 max-w-7xl items-center justify-between gap-2 px-2.5 sm:h-13 sm:gap-4 sm:px-5 lg:gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={goHomeGame}
            className="book-heading truncate text-base font-bold tracking-tight text-sky-950 transition hover:text-sky-700 sm:text-2xl whitespace-nowrap shrink-0"
          >
            تعلم الاعداد الاولية
          </button>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav
            aria-label="التنقل الرئيسي"
            className="flex items-center gap-1.5 text-xs font-bold text-slate-700 sm:gap-5 sm:text-sm"
          >
            <button
              type="button"
              onClick={goHomeGame}
              className={`inline-flex h-8 items-center gap-1 rounded-lg px-2 transition hover:text-sky-800 whitespace-nowrap shrink-0 ${
                view.kind === 'prime-fortress'
                  ? 'bg-sky-50 text-sky-900 underline underline-offset-4'
                  : ''
              }`}
            >
              <Castle className="h-3.5 w-3.5 shrink-0" />
              <span>اللعبة</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setView({ kind: 'student-dashboard' });
                resetMainScroll();
              }}
              className={`inline-flex h-8 items-center gap-1 rounded-lg px-2 transition hover:text-sky-800 whitespace-nowrap shrink-0 ${
                view.kind === 'student-dashboard'
                  ? 'bg-sky-50 text-sky-900 underline underline-offset-4'
                  : ''
              }`}
            >
              <Trophy className="h-3.5 w-3.5 text-amber-600 shrink-0" />
              <span>تقدمي</span>
            </button>

            <button
              type="button"
              disabled={refreshingCache}
              onClick={() => void handleRefreshApp()}
              className="hidden h-8 items-center gap-1 rounded-lg px-2 transition hover:text-sky-800 disabled:opacity-60 sm:inline-flex whitespace-nowrap shrink-0"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshingCache ? 'animate-spin' : ''}`}
              />
              <span>تحديث</span>
            </button>
          </nav>

          {/* Zone 3: Primary Action + Install */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="hidden sm:block">
              <PWAInstallButton compact />
            </div>
            <button
              type="button"
              onClick={() => setTeacherModalOpen(true)}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-sky-800 px-2.5 text-xs font-bold text-white transition hover:bg-sky-900 active:scale-[0.98] sm:h-9 sm:px-3.5 sm:text-sm whitespace-nowrap shrink-0"
            >
              <Mic className="h-3.5 w-3.5 shrink-0" />
              <span>المعلم</span>
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-14 left-1/2 z-50 w-[92%] max-w-md -translate-x-1/2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-center text-sm font-bold text-emerald-950 shadow-lg sm:top-16"
        >
          {toastMsg}
        </div>
      )}

      {/* Main Single-Window Viewport */}
      <main
        ref={mainScrollRef}
        className={`mx-auto flex w-full max-w-7xl flex-1 min-h-0 flex-col ${
          view.kind === 'prime-fortress'
            ? 'overflow-hidden p-1 sm:px-3 sm:py-2'
            : 'overflow-y-auto overscroll-contain px-3 py-2.5 sm:px-6 sm:py-4'
        }`}
      >
        {view.kind === 'prime-fortress' && (
          <PrimeFortressLesson
            progress={studentProgress}
            kidRewards={kidRewards}
            onUpdateKidRewards={handleUpdateKidRewards}
            voiceClips={voiceClips}
            onOpenVoiceStudio={() => {
              soundEngine.stopSpeaking();
              setTeacherModalOpen(true);
            }}
            onUpdateStudentName={handleUpdateStudentName}
            onRecordExamResult={handleRecordExamResult}
          />
        )}

        <Suspense
          fallback={
            <div className="book-page flex flex-1 items-center justify-center rounded-xl p-12 text-center">
              <div className="space-y-2">
                <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-sky-200 border-t-sky-800" />
                <p className="text-sm font-extrabold text-slate-700">
                  جارٍ فتح الصفحة...
                </p>
              </div>
            </div>
          }
        >
          {view.kind === 'student-dashboard' && (
            <StudentDashboard
              progress={studentProgress}
              leaderboard={leaderboard}
              onUpdateStudentName={handleUpdateStudentName}
              onOpenPrimeFortress={goHomeGame}
              onPreviewParentReport={(studentId) => {
                setView({ kind: 'parent-report', studentId });
                resetMainScroll();
              }}
              onBack={goHomeGame}
            />
          )}

          {view.kind === 'parent-report' && (
            <ParentStudentReportView
              studentId={view.studentId}
              leaderboard={leaderboard}
              isOwnRecord={view.studentId === myStudentId}
              localFallbackReport={
                view.studentId === myStudentId
                  ? localStudentReportFallback
                  : null
              }
              onEnterAcademy={goHomeGame}
            />
          )}
        </Suspense>
      </main>

      {/* Teacher Voice Studio & Live Stats Modal (PIN 1234) */}
      {teacherModalOpen && (
        <Suspense fallback={null}>
          <TeacherDashboardModal
            open={teacherModalOpen}
            onClose={() => setTeacherModalOpen(false)}
            firebaseUser={firebaseUser}
            voiceClips={voiceClips}
            onVoiceClipsChange={setVoiceClips}
            activeStudentsCount={activeStudentsCount}
            installCount={installCount}
          />
        </Suspense>
      )}

      <OfflineIndicator />
    </div>
  );
}
