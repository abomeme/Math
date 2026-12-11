import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BarChart3,
  BookCheck,
  CalendarClock,
  CheckCircle2,
  Medal,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import {
  TEACHER_DISPLAY_NAME,
  decodeExamScoresCode,
  fetchStudentReport,
  type LeaderboardMedalTier,
  type LeaderboardRecord,
  type StudentReportRecord,
} from '../firebase';
import { PRIME_QUIZ_LEVELS } from '../data/primeQuizzes';
import { soundEngine } from '../utils/soundEngine';

interface ParentStudentReportViewProps {
  studentId: string;
  leaderboard: LeaderboardRecord[];
  totalAvailableLessons: number;
  isOwnRecord: boolean;
  localFallbackReport?: StudentReportRecord | null;
  onEnterAcademy: () => void;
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

function getParentAssessment(report: StudentReportRecord): {
  title: string;
  advice: string;
  toneClass: string;
} {
  if (report.passedExams >= 20 || report.medalTier === 'crown') {
    return {
      title: 'مستوى متفوق — أنهى جميع اختبارات قلعة الأعداد الأولية!',
      advice:
        'أتمّ الطالب جميع الاختبارات العشرين بنجاح وتُوّج بالتاج الملكي. نشكركم على متابعتكم ودعمكم المستمر لتفوقه.',
      toneClass: 'border-amber-300 bg-amber-50 text-amber-950',
    };
  }
  if (report.passedExams >= 11 && report.averagePercent >= 75) {
    return {
      title: 'مستوى ممتاز — تقدم ثابت ومبشّر جداً',
      advice: `اجتاز الطالب ${report.passedExams} اختباراً بمتوسط ${report.averagePercent}%. شجّعوه على مواصلة المستويات الذهبية والألماسية لإتمام الـ 20 اختباراً.`,
      toneClass: 'border-emerald-300 bg-emerald-50 text-emerald-950',
    };
  }
  if (report.passedExams >= 3) {
    return {
      title: 'مستوى جيد ومتطور — يسير على الطريق الصحيح',
      advice: `اجتاز الطالب ${report.passedExams} من أصل 20 اختباراً. التدريب اليومي لمدة 10 دقائق على بوابات الحراس الأربعة سيرفع سرعته وإتقانه بشكل ملحوظ.`,
      toneClass: 'border-sky-300 bg-sky-50 text-sky-950',
    };
  }
  if (report.attemptedExams >= 1) {
    return {
      title: 'بداية مشجعة — في مرحلة التدريب الأولى',
      advice:
        'بدأ الطالب أولى محاولاته في قلعة الأعداد الأولية. يُنصح بمراجعة «مثال الأستاذ مجتبى» واللعب في محاكي البوابات قبل إعادة الاختبار.',
      toneClass: 'border-indigo-300 bg-indigo-50 text-indigo-950',
    };
  }
  return {
    title: 'مسجّل حديثاً — لم يبدأ الاختبارات بعد',
    advice:
      'تم إنشاء سجل الطالب بنجاح. شجّعوه على الدخول إلى «قلعة الأعداد الأولية» وخوض الاختبار الأول ليظهر تقدمه هنا مباشرة.',
    toneClass: 'border-slate-300 bg-slate-50 text-slate-900',
  };
}

export const ParentStudentReportView: React.FC<ParentStudentReportViewProps> = ({
  studentId,
  leaderboard,
  totalAvailableLessons,
  isOwnRecord,
  localFallbackReport,
  onEnterAcademy,
}) => {
  const [report, setReport] = useState<StudentReportRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedExamNum, setSelectedExamNum] = useState<number>(1);
  const [chartFilter, setChartFilter] = useState<
    'all' | 'bronze' | 'silver' | 'gold' | 'diamond'
  >('all');

  const loadReport = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const fetched = await fetchStudentReport(studentId);
      if (fetched) {
        setReport(fetched);
      } else if (isOwnRecord && localFallbackReport) {
        setReport(localFallbackReport);
      } else {
        setReport(null);
      }
    } catch {
      if (isOwnRecord && localFallbackReport) {
        setReport(localFallbackReport);
      } else {
        setErrorMsg(
          'تعذّر جلب سجل الطالب حالياً. يرجى التأكد من الاتصال بالإنترنت ثم الضغط على «تحديث السجل».'
        );
      }
    } finally {
      setLoading(false);
    }
  }, [studentId, isOwnRecord, localFallbackReport]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const examScores = useMemo(
    () => decodeExamScoresCode(report?.examScoresCode ?? ''),
    [report?.examScoresCode]
  );

  const studentRank = useMemo(() => {
    const idx = leaderboard.findIndex((entry) => entry.studentId === studentId);
    return idx >= 0 ? idx + 1 : null;
  }, [leaderboard, studentId]);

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

  const selectedLevelScore = examScores[selectedLevelInfo.level - 1] ?? null;

  const tierStats = useMemo(() => {
    const tiers = [
      {
        id: 'bronze',
        label: 'البرونزي (1–5)',
        range: [1, 5] as const,
        color: '#EA580C',
      },
      {
        id: 'silver',
        label: 'الفضي (6–10)',
        range: [6, 10] as const,
        color: '#64748B',
      },
      {
        id: 'gold',
        label: 'الذهبي (11–15)',
        range: [11, 15] as const,
        color: '#D97706',
      },
      {
        id: 'diamond',
        label: 'الألماسي (16–20)',
        range: [16, 20] as const,
        color: '#0284C7',
      },
    ];

    return tiers.map((tier) => {
      let scoreSum = 0;
      for (let lvl = tier.range[0]; lvl <= tier.range[1]; lvl++) {
        const s = examScores[lvl - 1];
        if (s !== null) scoreSum += s;
      }
      return {
        ...tier,
        scoreSum,
        maxScore: 25,
        percent: Math.round((scoreSum / 25) * 100),
      };
    });
  }, [examScores]);

  const lastUpdatedLabel = useMemo(() => {
    const ts = report?.updatedAt;
    if (!ts || typeof ts.toDate !== 'function') return 'محدّث الآن';
    try {
      return ts.toDate().toLocaleString('ar-SD', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return 'محدّث الآن';
    }
  }, [report?.updatedAt]);

  const averageOutOf5 = useMemo(() => {
    if (!report || report.attemptedExams <= 0) return 0;
    return Number((report.totalScore / report.attemptedExams).toFixed(1));
  }, [report]);

  const donutRadius = 56;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const donutOffset =
    donutCircumference -
    ((report?.overallPercent ?? 0) / 100) * donutCircumference;

  return (
    <div className="space-y-6 pb-12">
      {/* Top Action Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onEnterAcademy();
          }}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-800 transition hover:bg-slate-50"
        >
          <ArrowRight className="h-4 w-4" />
          <span>الدخول إلى الأكاديمية</span>
        </button>

        <button
          type="button"
          disabled={loading}
          onClick={() => {
            soundEngine.playClick();
            void loadReport();
          }}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm font-extrabold text-emerald-900 transition hover:bg-emerald-100 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          <span>تحديث السجل الآن</span>
        </button>
      </div>

      {/* Loading State */}
      {loading && (
        <section className="rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-xs">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-600" />
          <p className="mt-4 text-base font-extrabold text-slate-900">
            جارٍ فتح سجل الطالب الموثّق...
          </p>
          <p className="mt-1 text-xs font-semibold text-slate-500">
            يتم الآن جلب أحدث درجات واختبارات الطالب من الأكاديمية
          </p>
        </section>
      )}

      {/* Error State */}
      {!loading && errorMsg && (
        <section className="rounded-3xl border border-amber-200 bg-amber-50 p-8 text-center shadow-xs">
          <p className="text-base font-extrabold text-amber-950">{errorMsg}</p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void loadReport()}
              className="min-h-[44px] rounded-xl bg-emerald-600 px-5 py-2 text-sm font-extrabold text-white transition hover:bg-emerald-700"
            >
              إعادة المحاولة
            </button>
            <button
              type="button"
              onClick={onEnterAcademy}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-5 py-2 text-sm font-bold text-slate-800 transition hover:bg-slate-50"
            >
              الدخول إلى الأكاديمية
            </button>
          </div>
        </section>
      )}

      {/* Not Found State */}
      {!loading && !errorMsg && !report && (
        <section className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xs sm:p-10">
          <UserCheck className="mx-auto h-12 w-12 text-slate-300" />
          <h1 className="mt-3 text-xl font-extrabold text-slate-900">
            لم يتم العثور على سجل محفوظ لهذا الرابط بعد
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
            يبدو أن الطالب لم يزامن نتائجه مع الإنترنت بعد. اطلب من ابنك فتح
            «لوحة الطالب» وهو متصل بالإنترنت ثم إعادة الضغط على «إرسال التقرير
            عبر واتساب».
          </p>
          <button
            type="button"
            onClick={onEnterAcademy}
            className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-sky-700 px-5 py-2.5 text-sm font-extrabold text-white transition hover:bg-sky-800"
          >
            <span>الدخول إلى تعلم الرياضيات</span>
          </button>
        </section>
      )}

      {/* Verified Student Report */}
      {!loading && !errorMsg && report && (
        <>
          <section className="rounded-3xl border-2 border-emerald-200 bg-white p-5 shadow-xs sm:p-8">
            <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 md:flex-row md:items-center">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-700">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <span>سجل الطالب الموثّق · صفحة متابعة ولي الأمر</span>
                </div>
                <h1 className="mt-1.5 text-2xl font-extrabold text-slate-900 sm:text-3xl">
                  تقرير مستوى الطالب: {report.studentName}
                </h1>
                <p className="mt-1 text-xs font-semibold text-slate-600 sm:text-sm">
                  تعلم الرياضيات · إشراف الأستاذ:{' '}
                  {TEACHER_DISPLAY_NAME}
                </p>
                <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-slate-500">
                  <CalendarClock className="h-3.5 w-3.5 text-sky-700" />
                  <span>آخر تحديث موثّق: {lastUpdatedLabel}</span>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3">
                <span className="text-3xl" aria-hidden="true">
                  {(MEDAL_DISPLAY[report.medalTier] ?? MEDAL_DISPLAY.none).emoji}
                </span>
                <div>
                  <p className="text-xs font-bold text-amber-800">
                    الوسام المحقّق
                  </p>
                  <p className="text-base font-extrabold text-slate-900">
                    {(MEDAL_DISPLAY[report.medalTier] ?? MEDAL_DISPLAY.none).label}
                  </p>
                  {studentRank !== null && (
                    <p className="text-xs font-semibold text-slate-600 tabular-nums">
                      المركز #{studentRank} في لوحة المتصدرين
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Parent Evaluation Summary Banner */}
            {(() => {
              const assessment = getParentAssessment(report);
              return (
                <div
                  className={`mt-5 rounded-2xl border p-4 sm:p-5 ${assessment.toneClass}`}
                >
                  <div className="flex items-start gap-3">
                    <Sparkles className="mt-0.5 h-5 w-5 shrink-0" />
                    <div>
                      <h2 className="text-sm font-extrabold sm:text-base">
                        {assessment.title}
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed font-semibold opacity-90 sm:text-sm">
                        {assessment.advice}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* 4-Column KPI Strip */}
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500">
                    الدروس المكتملة
                  </span>
                  <BookCheck className="h-5 w-5 text-emerald-600" />
                </div>
                <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
                  {report.completedLessons}{' '}
                  <span className="text-sm font-semibold text-slate-500">
                    / {totalAvailableLessons}
                  </span>
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  إجمالي الدروس المنجزة في الأكاديمية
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
                  {report.averagePercent}%{' '}
                  <span className="text-sm font-semibold text-slate-500">
                    ({averageOutOf5}/5)
                  </span>
                </p>
                <p className="mt-1 text-xs text-slate-600 tabular-nums">
                  عبر {report.attemptedExams} اختبارات خاضها الطالب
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
                  {report.passedExams}{' '}
                  <span className="text-sm font-semibold text-slate-500">
                    / 20
                  </span>
                </p>
                <p className="mt-1 text-xs text-slate-600 tabular-nums">
                  نسبة الإنجاز العام {report.overallPercent}%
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
                  {report.totalScore}{' '}
                  <span className="text-sm font-semibold text-slate-500">
                    / 100
                  </span>
                </p>
                <p className="mt-1 text-xs text-slate-600 tabular-nums">
                  إجمالي المحاولات التدريبية: {report.totalAttempts}
                </p>
              </div>
            </div>
          </section>

          {/* Detailed Charts Row for Parent Verification */}
          <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
            {/* 20-Exam Interactive Chart */}
            <section className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7 lg:col-span-8">
              <div>
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex items-center gap-2">
                      <BarChart3 className="h-5 w-5 text-sky-700" />
                      <h2 className="text-lg font-extrabold text-slate-900">
                        سجل درجات الاختبارات الـ 20 بالتفصيل
                      </h2>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      اضغط على أي اختبار لمراجعة درجة الطالب فيه (حد النجاح 3 من
                      5)
                    </p>
                  </div>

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

                <div className="mt-5 overflow-x-auto pb-2">
                  <svg
                    viewBox="0 0 680 220"
                    className="h-56 w-full min-w-[460px]"
                    role="img"
                    aria-label="مخطط بياني لدرجات الطالب في الاختبارات العشرين"
                  >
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

                    {visibleLevels.map((lvl, idx) => {
                      const best = examScores[lvl.level - 1];
                      const numericScore = best ?? 0;
                      const slotWidth = 610 / visibleLevels.length;
                      const barWidth = Math.min(34, slotWidth * 0.62);
                      const x =
                        48 + idx * slotWidth + (slotWidth - barWidth) / 2;
                      const barHeight = Math.max(
                        best !== null && numericScore > 0
                          ? numericScore * 30
                          : 6,
                        6
                      );
                      const y = 180 - barHeight;
                      const isSelected = selectedExamNum === lvl.level;
                      const fillColor =
                        best !== null && numericScore > 0
                          ? TIER_BAR_COLORS[lvl.tier]
                          : '#CBD5E1';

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
                          {best !== null && (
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

              {/* Selected Exam Inspector */}
              <div className="mt-4 flex flex-col justify-between gap-2 rounded-2xl border border-sky-200 bg-sky-50/70 p-4 sm:flex-row sm:items-center">
                <div>
                  <p className="text-xs font-bold text-sky-800">
                    تفاصيل الاختبار المحدد · {selectedLevelInfo.tierLabel}
                  </p>
                  <h3 className="mt-0.5 text-base font-extrabold text-slate-900">
                    {selectedLevelInfo.title}
                  </h3>
                  <p className="mt-1 text-xs font-semibold text-slate-700 tabular-nums">
                    {selectedLevelScore !== null
                      ? `أعلى درجة حققها الطالب: ${selectedLevelScore} من 5 · الحالة: ${
                          selectedLevelScore >= 3
                            ? 'ناجح ومجتاز ✓'
                            : 'يحتاج إلى مراجعة وإعادة المحاولة'
                        }`
                      : 'لم يخض الطالب هذا الاختبار حتى الآن.'}
                  </p>
                </div>
                {selectedLevelScore !== null && selectedLevelScore >= 3 && (
                  <span className="inline-flex items-center gap-1.5 self-start rounded-xl bg-emerald-100 px-3 py-1.5 text-xs font-extrabold text-emerald-800 sm:self-center">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>اجتاز الاختبار</span>
                  </span>
                )}
              </div>
            </section>

            {/* Radial Overall Progress + 4 Tier Mastery */}
            <section className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7 lg:col-span-4">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  إتقان المستويات الأربع
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  نسبة تقدم الطالب نحو التاج الملكي الذهبي
                </p>

                <div className="my-5 flex items-center justify-center">
                  <div className="relative flex h-36 w-36 items-center justify-center">
                    <svg
                      viewBox="0 0 140 140"
                      className="h-full w-full -rotate-90"
                      aria-label={`نسبة الإنجاز العام ${report.overallPercent}%`}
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
                        stroke="#059669"
                        strokeWidth="12"
                        strokeLinecap="round"
                        strokeDasharray={donutCircumference}
                        strokeDashoffset={donutOffset}
                        className="transition-all duration-500"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="text-2xl font-extrabold text-slate-900 tabular-nums">
                        {report.overallPercent}%
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500">
                        إنجاز كلي
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-3.5">
                  {tierStats.map((tier) => (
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
        </>
      )}
    </div>
  );
};
