import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BarChart3,
  BookCheck,
  Check,
  Copy,
  Crown,
  ExternalLink,
  Link2,
  Medal,
  MessageCircle,
  TrendingUp,
  Trophy,
  User,
} from 'lucide-react';
import {
  TEACHER_DISPLAY_NAME,
  encodeExamScoresCode,
  getPersistentStudentId,
  syncStudentReport,
  type CloudLessonRecord,
  type LeaderboardMedalTier,
  type LeaderboardRecord,
} from '../firebase';
import { BUILT_IN_LESSONS } from '../data/curriculum';
import { PRIME_QUIZ_LEVELS } from '../data/primeQuizzes';
import {
  computeStudentAnalytics,
  type StudentProgressState,
} from '../utils/studentStorage';
import { soundEngine } from '../utils/soundEngine';

interface StudentDashboardProps {
  progress: StudentProgressState;
  cloudLessons: CloudLessonRecord[];
  leaderboard: LeaderboardRecord[];
  onUpdateStudentName: (name: string) => void;
  onOpenPrimeFortress: () => void;
  onPreviewParentReport?: (studentId: string) => void;
  onBack: () => void;
}

const MEDAL_DISPLAY: Record<
  LeaderboardMedalTier,
  { emoji: string; label: string }
> = {
  none: { emoji: '🌱', label: 'بداية الرحلة' },
  bronze: { emoji: '🥉', label: 'برونزية' },
  silver: { emoji: '🥈', label: 'فضية' },
  gold: { emoji: '🥇', label: 'ذهبية' },
  diamond: { emoji: '💎', label: 'ألماسية' },
  crown: { emoji: '👑', label: 'التاج الملكي' },
};

const TIER_BAR_COLORS: Record<string, string> = {
  bronze: '#EA580C',
  silver: '#64748B',
  gold: '#D97706',
  diamond: '#0284C7',
};

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  progress,
  cloudLessons,
  leaderboard,
  onUpdateStudentName,
  onOpenPrimeFortress,
  onPreviewParentReport,
  onBack,
}) => {
  const [selectedExamNum, setSelectedExamNum] = useState<number>(1);
  const [chartFilter, setChartFilter] = useState<
    'all' | 'bronze' | 'silver' | 'gold' | 'diamond'
  >('all');
  const [quickName, setQuickName] = useState(progress.studentName);
  const [parentRecipient, setParentRecipient] = useState<
    'parent' | 'mother' | 'father'
  >('parent');
  const [reportCopied, setReportCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  const myStudentId = useMemo(() => getPersistentStudentId(), []);
  const analytics = useMemo(
    () => computeStudentAnalytics(progress),
    [progress]
  );

  const totalAvailableLessons = BUILT_IN_LESSONS.length + cloudLessons.length;
  const studentDisplayName = progress.studentName.trim() || 'طالب الأكاديمية';

  const visibleLevels = useMemo(() => {
    if (chartFilter === 'all') return PRIME_QUIZ_LEVELS;
    return PRIME_QUIZ_LEVELS.filter((l) => l.tier === chartFilter);
  }, [chartFilter]);

  const selectedLevelInfo = useMemo(
    () =>
      PRIME_QUIZ_LEVELS.find((l) => l.level === selectedExamNum) ??
      PRIME_QUIZ_LEVELS[0],
    [selectedExamNum]
  );
  const selectedLevelRecord = progress.levels[selectedLevelInfo.level];

  // Merge current student into leaderboard view even while offline so they always see their rank
  const displayLeaderboard = useMemo(() => {
    const map = new Map<string, LeaderboardRecord>();
    leaderboard.forEach((item) => map.set(item.studentId, item));

    if (progress.studentName.trim().length >= 2) {
      map.set(myStudentId, {
        studentId: myStudentId,
        studentName: progress.studentName.trim(),
        totalScore: analytics.totalScore,
        passedExams: analytics.passedExams,
        completedLessons: analytics.completedLessonsCount,
        averagePercent: analytics.averagePercent,
        medalTier: analytics.medalTier,
      });
    }

    return Array.from(map.values()).sort((a, b) => {
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      if (b.passedExams !== a.passedExams) return b.passedExams - a.passedExams;
      return b.averagePercent - a.averagePercent;
    });
  }, [leaderboard, progress.studentName, myStudentId, analytics]);

  const myRank = useMemo(() => {
    const idx = displayLeaderboard.findIndex((e) => e.studentId === myStudentId);
    return idx >= 0 ? idx + 1 : null;
  }, [displayLeaderboard, myStudentId]);

  // Donut SVG math
  const donutRadius = 56;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const donutOffset =
    donutCircumference - (analytics.overallPercent / 100) * donutCircumference;

  const handleJoinLeaderboard = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = quickName.trim();
    if (cleaned.length < 2) return;
    soundEngine.playCorrect();
    onUpdateStudentName(cleaned);
  };

  const studentReportUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('report', myStudentId);
    return url.toString();
  }, [myStudentId]);

  const syncReportToCloud = useCallback(() => {
    void syncStudentReport({
      studentName: studentDisplayName,
      totalScore: analytics.totalScore,
      passedExams: analytics.passedExams,
      attemptedExams: analytics.attemptedExams,
      totalAttempts: analytics.totalAttempts,
      completedLessons: analytics.completedLessonsCount,
      averagePercent: analytics.averagePercent,
      overallPercent: analytics.overallPercent,
      medalTier: analytics.medalTier,
      examScoresCode: encodeExamScoresCode(progress.levels),
    });
  }, [studentDisplayName, analytics, progress.levels]);

  // Keep the student's cloud parent-report up to date whenever the dashboard opens or progress changes
  useEffect(() => {
    syncReportToCloud();
  }, [syncReportToCloud]);

  const whatsappReportText = useMemo(() => {
    const greeting =
      parentRecipient === 'mother'
        ? 'السلام عليكم يا أمي الغالية، هذا تقرير تقدمي اليوم في الدراسة:'
        : parentRecipient === 'father'
          ? 'السلام عليكم يا أبي العزيز، هذا تقرير تقدمي اليوم في الدراسة:'
          : 'السلام عليكم ولي أمري الكريم، هذا تقرير متابعة تقدمي في الدراسة:';

    const todayStr = new Date().toLocaleDateString('ar-SD', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    const medal = MEDAL_DISPLAY[analytics.medalTier];
    const lines = [
      greeting,
      '',
      '📚 *تعلم الرياضيات*',
      `👨‍🏫 إشراف الأستاذ: ${TEACHER_DISPLAY_NAME}`,
      '━━━━━━━━━━━━━━━',
      `👤 *اسم الطالب:* ${studentDisplayName}`,
      `📅 *التاريخ:* ${todayStr}`,
      `🏅 *الوسام الحالي:* ${medal.emoji} ${medal.label}`,
      '━━━━━━━━━━━━━━━',
      `✅ *الدروس المكتملة:* ${analytics.completedLessonsCount} من ${totalAvailableLessons}`,
      `📝 *الاختبارات المجتازة:* ${analytics.passedExams} من 20 اختباراً`,
      `⭐ *متوسط الدرجات:* ${analytics.averagePercent}% (${analytics.averageOutOf5}/5)`,
      `🏆 *مجموع النقاط:* ${analytics.totalScore} من 100`,
      `📈 *نسبة الإنجاز العام:* ${analytics.overallPercent}%`,
      ...(myRank !== null
        ? [`🥇 *الترتيب في لوحة المتصدرين:* المركز #${myRank}`]
        : []),
      '━━━━━━━━━━━━━━━',
      '🔗 *رابط سجل الطالب للدخول والتأكد من المستوى مباشرة:*',
      studentReportUrl,
      '━━━━━━━━━━━━━━━',
      '🌟 استمروا في تشجيعي على التدريب اليومي في قلعة الأعداد الأولية!',
    ];
    return lines.join('\n');
  }, [
    parentRecipient,
    studentDisplayName,
    analytics,
    totalAvailableLessons,
    myRank,
    studentReportUrl,
  ]);

  const whatsappShareHref = useMemo(
    () => `https://wa.me/?text=${encodeURIComponent(whatsappReportText)}`,
    [whatsappReportText]
  );

  const handleCopyReport = async () => {
    soundEngine.playClick();
    syncReportToCloud();
    try {
      await navigator.clipboard.writeText(whatsappReportText);
      setReportCopied(true);
      window.setTimeout(() => setReportCopied(false), 2600);
    } catch {
      // Clipboard fallback unavailable
    }
  };

  const handleCopyReportLink = async () => {
    soundEngine.playClick();
    syncReportToCloud();
    try {
      await navigator.clipboard.writeText(studentReportUrl);
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2600);
    } catch {
      // Clipboard fallback unavailable
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
        >
          <ArrowRight className="h-4 w-4" />
          <span>العودة للرئيسية</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={whatsappShareHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              soundEngine.playClick();
              syncReportToCloud();
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-extrabold text-white shadow-xs transition hover:bg-emerald-700 active:scale-[0.98] whitespace-nowrap"
          >
            <MessageCircle className="h-4 w-4" />
            <span>مشاركة عبر واتساب لولي الأمر</span>
          </a>
          <button
            type="button"
            onClick={onOpenPrimeFortress}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-sky-700 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-sky-800 whitespace-nowrap"
          >
            <Trophy className="h-4 w-4" />
            <span>متابعة اختبارات قلعة الأعداد الأولية</span>
          </button>
        </div>
      </div>

      {/* Student Dashboard Hero Summary */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <p className="text-xs font-semibold text-sky-700">
              لوحة تحكم الطالب المتقدمة · تحليل الأداء ومسار التعلم
            </p>
            <h1 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              مرحباً بك يا {studentDisplayName}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              تابع إحصائيات دروسك المكتملة، متوسط درجاتك، مخطط تقدمك التفاعلي،
              ومركزك بين أبطال تعلم الرياضيات.
            </p>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3">
            <span className="text-3xl" aria-hidden="true">
              {MEDAL_DISPLAY[analytics.medalTier].emoji}
            </span>
            <div>
              <p className="text-xs font-semibold text-amber-800">
                الوسام الحالي
              </p>
              <p className="text-base font-extrabold text-slate-900">
                {MEDAL_DISPLAY[analytics.medalTier].label}
              </p>
              {myRank !== null && (
                <p className="text-xs font-medium text-slate-600 tabular-nums">
                  المركز #{myRank} في لوحة المتصدرين
                </p>
              )}
            </div>
          </div>
        </div>

        {/* 4-Column KPI Strip */}
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500">
                الدروس المكتملة
              </span>
              <BookCheck className="h-5 w-5 text-emerald-600" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
              {analytics.completedLessonsCount}{' '}
              <span className="text-sm font-semibold text-slate-500">
                / {totalAvailableLessons}
              </span>
            </p>
            <p className="mt-1 text-xs text-slate-600">
              تزداد تلقائياً عند إنهاء الدروس والاختبارات
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500">
                متوسط درجات الاختبارات
              </span>
              <TrendingUp className="h-5 w-5 text-sky-700" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
              {analytics.averagePercent}%{' '}
              <span className="text-sm font-semibold text-slate-500">
                ({analytics.averageOutOf5}/5)
              </span>
            </p>
            <p className="mt-1 text-xs text-slate-600 tabular-nums">
              عبر {analytics.attemptedExams} اختبارات خضتها
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500">
                الاختبارات المجتازة
              </span>
              <Award className="h-5 w-5 text-amber-600" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
              {analytics.passedExams}{' '}
              <span className="text-sm font-semibold text-slate-500">
                / 20
              </span>
            </p>
            <p className="mt-1 text-xs text-slate-600 tabular-nums">
              نسبة الإنجاز العام {analytics.overallPercent}%
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500">
                مجموع النقاط التراكمي
              </span>
              <Medal className="h-5 w-5 text-indigo-600" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
              {analytics.totalScore}{' '}
              <span className="text-sm font-semibold text-slate-500">
                / 100
              </span>
            </p>
            <p className="mt-1 text-xs text-slate-600 tabular-nums">
              إجمالي المحاولات: {analytics.totalAttempts}
            </p>
          </div>
        </div>

        {/* Parent Follow-Up WhatsApp Share Card */}
        <div className="mt-6 rounded-2xl border-2 border-emerald-200 bg-emerald-50/75 p-4 sm:p-5">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <div className="flex items-center gap-2 text-emerald-900">
                <MessageCircle className="h-5 w-5 text-emerald-600" />
                <h2 className="text-base font-extrabold sm:text-lg">
                  أرسل تقرير تقدمك لولي أمرك عبر واتساب لمتابعة دراستك
                </h2>
              </div>
              <p className="mt-1 text-xs leading-relaxed font-semibold text-emerald-900/85 sm:text-sm">
                اختر لمن تريد إرسال التقرير (ولي الأمر، أمي، أو أبي) ثم اضغط
                «إرسال التقرير عبر واتساب» — سيصلهم ملخص درجاتك مرفقاً{' '}
                <strong className="text-emerald-950">
                  برابط مباشر لسجلك الموثّق
                </strong>{' '}
                ليتمكن ولي أمرك من الدخول والتأكد من مستواك ودرجاتك في كل
                اختبار.
              </p>

              {/* Quick Recipient Selector */}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-emerald-900">
                  إرسال إلى:
                </span>
                {(
                  [
                    { id: 'parent', label: 'ولي الأمر' },
                    { id: 'mother', label: 'أمي' },
                    { id: 'father', label: 'أبي' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setParentRecipient(item.id);
                    }}
                    className={`min-h-[36px] rounded-xl border px-3 py-1 text-xs font-extrabold transition ${
                      parentRecipient === item.id
                        ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                        : 'border-emerald-300 bg-white text-emerald-900 hover:bg-emerald-100'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <a
                href={whatsappShareHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  soundEngine.playClick();
                  syncReportToCloud();
                }}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-xs transition hover:bg-emerald-700 active:scale-[0.98] sm:flex-initial whitespace-nowrap"
              >
                <MessageCircle className="h-5 w-5" />
                <span>إرسال التقرير عبر واتساب</span>
              </a>
              <button
                type="button"
                onClick={() => void handleCopyReport()}
                className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-4 py-2.5 text-xs font-extrabold text-emerald-900 transition hover:bg-emerald-100 whitespace-nowrap"
              >
                {reportCopied ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-600" />
                    <span>تم نسخ التقرير</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 text-emerald-700" />
                    <span>نسخ التقرير</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Direct Student Record Link Strip */}
          <div className="mt-4 flex flex-col justify-between gap-2.5 rounded-xl border border-emerald-200 bg-white/90 px-3.5 py-2.5 sm:flex-row sm:items-center">
            <div className="flex min-w-0 items-center gap-2">
              <Link2 className="h-4 w-4 shrink-0 text-emerald-700" />
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold text-emerald-900">
                  رابط سجل الطالب المرفق في رسالة واتساب:
                </p>
                <p
                  dir="ltr"
                  className="truncate text-left text-xs font-semibold text-slate-600 select-all"
                >
                  {studentReportUrl}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleCopyReportLink()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-900 transition hover:bg-emerald-100 whitespace-nowrap"
              >
                {linkCopied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                    <span>تم نسخ الرابط</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-emerald-700" />
                    <span>نسخ الرابط</span>
                  </>
                )}
              </button>
              {onPreviewParentReport && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    syncReportToCloud();
                    onPreviewParentReport(myStudentId);
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-3 py-1 text-xs font-extrabold text-sky-900 transition hover:bg-sky-100 whitespace-nowrap"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-sky-700" />
                  <span>معاينة سجل الطالب</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Charts Row */}
      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        {/* Chart 1: Interactive 20-Exam Progression Bar Chart */}
        <section className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7 lg:col-span-8">
          <div>
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <div className="flex items-center gap-2">
                  <BarChart3 className="h-5 w-5 text-sky-700" />
                  <h2 className="text-lg font-extrabold text-slate-900">
                    مخطط درجات الاختبارات الـ 20 التفاعلي
                  </h2>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  اضغط على أي عمود لعرض تفاصيل الاختبار والدرجة الأعلى
                </p>
              </div>

              {/* Filter Tabs */}
              <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1">
                {(
                  [
                    { id: 'all', label: 'الكل' },
                    { id: 'bronze', label: 'برونزي' },
                    { id: 'silver', label: 'فضي' },
                    { id: 'gold', label: 'ذهبي' },
                    { id: 'diamond', label: 'ألماسي' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setChartFilter(tab.id);
                    }}
                    className={`min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-bold transition whitespace-nowrap ${
                      chartFilter === tab.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Interactive SVG Chart */}
            <div className="mt-5 overflow-x-auto pb-2">
              <svg
                viewBox="0 0 680 220"
                className="h-56 w-full min-w-[460px]"
                role="img"
                aria-label="مخطط بياني تفاعلي لدرجات الاختبارات"
              >
                {/* Horizontal grid lines (0..5) */}
                {[0, 1, 2, 3, 4, 5].map((val) => {
                  const y = 180 - val * 30;
                  const isPassLine = val === 3;
                  return (
                    <g key={val}>
                      <line
                        x1="40"
                        y1={y}
                        x2="665"
                        y2={y}
                        stroke={isPassLine ? '#10B981' : '#E2E8F0'}
                        strokeWidth={isPassLine ? 1.5 : 1}
                        strokeDasharray={isPassLine ? '5 4' : undefined}
                      />
                      <text
                        x="26"
                        y={y + 4}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="700"
                        fill={isPassLine ? '#059669' : '#64748B'}
                      >
                        {val}
                      </text>
                    </g>
                  );
                })}

                {/* Pass threshold label */}
                <text
                  x="660"
                  y="84"
                  textAnchor="end"
                  fontSize="10"
                  fontWeight="700"
                  fill="#059669"
                >
                  حد النجاح (3/5)
                </text>

                {/* Bars */}
                {visibleLevels.map((lvl, idx) => {
                  const rec = progress.levels[lvl.level];
                  const best = rec?.bestScore ?? 0;
                  const slotWidth = 610 / visibleLevels.length;
                  const barWidth = Math.min(34, slotWidth * 0.62);
                  const x = 48 + idx * slotWidth + (slotWidth - barWidth) / 2;
                  const barHeight = Math.max(best > 0 ? best * 30 : 6, 6);
                  const y = 180 - barHeight;
                  const isSelected = selectedExamNum === lvl.level;
                  const fillColor =
                    best > 0 ? TIER_BAR_COLORS[lvl.tier] : '#CBD5E1';

                  return (
                    <g
                      key={lvl.level}
                      onClick={() => {
                        soundEngine.playClick();
                        setSelectedExamNum(lvl.level);
                      }}
                      className="cursor-pointer"
                    >
                      {isSelected && (
                        <rect
                          x={x - 4}
                          y={24}
                          width={barWidth + 8}
                          height={162}
                          rx="8"
                          fill="#E0F2FE"
                          opacity="0.7"
                        />
                      )}
                      <rect
                        x={x}
                        y={y}
                        width={barWidth}
                        height={barHeight}
                        rx="6"
                        fill={fillColor}
                        opacity={isSelected ? 1 : 0.85}
                      />
                      {best > 0 && (
                        <text
                          x={x + barWidth / 2}
                          y={y - 6}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight="800"
                          fill="#0F172A"
                        >
                          {best}
                        </text>
                      )}
                      <text
                        x={x + barWidth / 2}
                        y="200"
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight={isSelected ? '800' : '600'}
                        fill={isSelected ? '#0369A1' : '#475569'}
                      >
                        {lvl.level}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Selected Exam Interactive Inspector Box */}
          <div className="mt-4 flex flex-col justify-between gap-3 rounded-2xl border border-sky-200 bg-sky-50/70 p-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-bold text-sky-800">
                تفاصيل الاختبار المحدد · {selectedLevelInfo.tierLabel}
              </p>
              <h3 className="mt-0.5 text-base font-extrabold text-slate-900">
                {selectedLevelInfo.title}
              </h3>
              <p className="mt-1 text-xs text-slate-600 tabular-nums">
                {selectedLevelRecord
                  ? `أعلى درجة: ${selectedLevelRecord.bestScore}/5 · المحاولات: ${selectedLevelRecord.attempts} · الحالة: ${selectedLevelRecord.passed ? 'ناجح ✓' : 'يحتاج مراجعة'}`
                  : 'لم تخض هذا الاختبار بعد — ابدأه الآن من قلعة الأعداد الأولية!'}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenPrimeFortress}
              className="min-h-[42px] rounded-xl bg-sky-700 px-4 py-2 text-xs font-bold text-white transition hover:bg-sky-800 whitespace-nowrap shrink-0"
            >
              اذهب للاختبارات
            </button>
          </div>
        </section>

        {/* Chart 2: Radial Overall Progress + Tier Mastery Breakdown */}
        <section className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7 lg:col-span-4">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              إتقان المستويات الأربع
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              نسبة تقدمك نحو التاج الملكي الذهبي
            </p>

            {/* Donut Chart */}
            <div className="my-5 flex items-center justify-center">
              <div className="relative flex h-36 w-36 items-center justify-center">
                <svg
                  viewBox="0 0 140 140"
                  className="h-full w-full -rotate-90"
                  aria-label={`نسبة الإنجاز العام ${analytics.overallPercent}%`}
                >
                  <circle
                    cx="70"
                    cy="70"
                    r={donutRadius}
                    fill="none"
                    stroke="#E2E8F0"
                    strokeWidth="12"
                  />
                  <circle
                    cx="70"
                    cy="70"
                    r={donutRadius}
                    fill="none"
                    stroke="#0284C7"
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={donutCircumference}
                    strokeDashoffset={donutOffset}
                    className="transition-all duration-500"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-2xl font-extrabold text-slate-900 tabular-nums">
                    {analytics.overallPercent}%
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500">
                    إنجاز كلي
                  </span>
                </div>
              </div>
            </div>

            {/* 4 Tier Mastery Bars */}
            <div className="space-y-3.5">
              {analytics.tierStats.map((tier) => (
                <div key={tier.id}>
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-800">{tier.label}</span>
                    <span className="text-slate-600 tabular-nums">
                      {tier.scoreSum}/{tier.maxScore} ({tier.percent}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${tier.percent}%`,
                        backgroundColor: tier.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* LIVE SHARED LEADERBOARD SECTION */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-8">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 md:flex-row md:items-center">
          <div>
            <div className="flex items-center gap-2">
              <Crown className="h-5 w-5 text-amber-500" />
              <h2 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
                لوحة المتصدرين — أبطال تعلم الرياضيات
              </h2>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              قائمة فورية بأسماء الطلاب ودرجاتهم في الاختبارات، تتحدث تلقائياً
              عند كل نجاح!
            </p>
          </div>

          {!progress.studentName.trim() && (
            <form
              onSubmit={handleJoinLeaderboard}
              className="flex flex-col gap-2 sm:flex-row"
            >
              <input
                type="text"
                value={quickName}
                maxLength={40}
                onChange={(e) => setQuickName(e.target.value)}
                placeholder="اكتب اسمك للظهور باللوحة"
                className="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm font-bold text-slate-900 focus:border-sky-600 focus:bg-white"
              />
              <button
                type="submit"
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-sky-700 px-4 py-2 text-xs font-bold text-white transition hover:bg-sky-800 whitespace-nowrap shrink-0"
              >
                <Check className="h-4 w-4" />
                <span>انضم للمتصدرين</span>
              </button>
            </form>
          )}
        </div>

        {displayLeaderboard.length === 0 ? (
          <div className="py-10 text-center">
            <User className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-base font-bold text-slate-700">
              كن أول بطل يكتب اسمه ويسجل درجته في لوحة المتصدرين!
            </p>
            <p className="mt-1 text-sm text-slate-500">
              أدخل اسمك أعلاه أو افتح «قلعة الأعداد الأولية» وأكمل أول اختبار
              ليظهر اسمك هنا فوراً.
            </p>
          </div>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[540px] text-right">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-bold text-slate-500">
                  <th className="py-3 pr-3 pl-2">الترتيب</th>
                  <th className="px-3 py-3">اسم الطالب</th>
                  <th className="px-3 py-3">الوسام</th>
                  <th className="px-3 py-3">الاختبارات المجتازة</th>
                  <th className="px-3 py-3">متوسط الدرجات</th>
                  <th className="py-3 pr-2 pl-3 text-left">مجموع النقاط</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {displayLeaderboard.map((entry, index) => {
                  const rank = index + 1;
                  const isMe = entry.studentId === myStudentId;
                  const medal =
                    MEDAL_DISPLAY[entry.medalTier] ?? MEDAL_DISPLAY.none;
                  const rankBadge =
                    rank === 1
                      ? '🥇'
                      : rank === 2
                        ? '🥈'
                        : rank === 3
                          ? '🥉'
                          : `#${rank}`;

                  return (
                    <tr
                      key={entry.studentId}
                      className={`transition ${
                        isMe
                          ? 'bg-sky-50/80 font-bold'
                          : 'hover:bg-slate-50/70'
                      }`}
                    >
                      <td className="py-3.5 pr-3 pl-2 text-base font-extrabold text-slate-800 tabular-nums">
                        {rankBadge}
                      </td>
                      <td className="px-3 py-3.5 font-extrabold text-slate-900">
                        <span>{entry.studentName}</span>
                        {isMe && (
                          <span className="mr-2 text-xs font-bold text-sky-700">
                            (أنت)
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3.5 text-xs font-bold text-slate-700">
                        <span aria-hidden="true">{medal.emoji}</span>{' '}
                        {medal.label}
                      </td>
                      <td className="px-3 py-3.5 font-semibold text-slate-700 tabular-nums">
                        {entry.passedExams} / 20
                      </td>
                      <td className="px-3 py-3.5 font-semibold text-emerald-700 tabular-nums">
                        {entry.averagePercent}%
                      </td>
                      <td className="py-3.5 pr-2 pl-3 text-left text-base font-extrabold text-sky-800 tabular-nums">
                        {entry.totalScore} / 100
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
