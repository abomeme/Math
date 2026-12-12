import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Crown,
  RotateCcw,
  Share2,
  Trophy,
  Volume2,
  XCircle,
} from 'lucide-react';
import type { VoiceClipsMap } from '../firebase';
import {
  MEDAL_META,
  PRIME_QUIZ_LEVELS,
  type PrimeQuizLevel,
} from '../data/primeQuizzes';
import {
  computeOverallPercent,
  countPassedLevels,
  type StudentProgressState,
} from '../utils/studentStorage';
import { soundEngine } from '../utils/soundEngine';
import { RosesConfettiOverlay } from './RosesConfettiOverlay';

const ROYAL_CROWN_IMG =
  '/src/assets/images/royal_victory_crown_1797004535026.jpg';

interface PrimeQuizArenaProps {
  progress: StudentProgressState;
  voiceClips?: VoiceClipsMap;
  onRecordExamResult: (level: number, score: number) => void;
}

export const PrimeQuizArena: React.FC<PrimeQuizArenaProps> = ({
  progress,
  voiceClips = {},
  onRecordExamResult,
}) => {
  const [activeLevelNum, setActiveLevelNum] = useState<number | null>(null);
  const [questionIdx, setQuestionIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [showRoyalScreen, setShowRoyalScreen] = useState(false);
  const [crownImgFailed, setCrownImgFailed] = useState(false);

  const studentDisplayName = progress.studentName.trim() || 'البطل';
  const overallPercent = useMemo(
    () => computeOverallPercent(progress.levels),
    [progress.levels]
  );
  const passedCount = useMemo(
    () => countPassedLevels(progress.levels),
    [progress.levels]
  );

  const activeLevel: PrimeQuizLevel | null = useMemo(
    () =>
      activeLevelNum
        ? (PRIME_QUIZ_LEVELS.find((l) => l.level === activeLevelNum) ?? null)
        : null,
    [activeLevelNum]
  );

  const playRoyalTeacherVoice = () => {
    const clipUrl =
      voiceClips.royal_victory?.audioDataUrl ??
      voiceClips.quiz_pass?.audioDataUrl ??
      voiceClips.verdict_prime?.audioDataUrl ??
      voiceClips.praise_correct?.audioDataUrl;
    const played = soundEngine.playTeacherVoiceOrSpeak(
      clipUrl,
      `ألف مبروك يا ${studentDisplayName}! حصلت على التاج الملكي للأعداد الأولية!`
    );
    if (!played) {
      soundEngine.playRoyalVictory();
    }
  };

  const playExamPassTeacherVoice = () => {
    const clipUrl =
      voiceClips.quiz_pass?.audioDataUrl ??
      voiceClips.verdict_prime?.audioDataUrl ??
      voiceClips.praise_correct?.audioDataUrl;
    const played = soundEngine.playTeacherVoiceOrSpeak(
      clipUrl,
      `مبروك النجاح يا ${studentDisplayName}!`
    );
    if (!played) {
      soundEngine.playExamPass();
    }
  };

  const startLevel = (lvl: number) => {
    soundEngine.playClick();
    setActiveLevelNum(lvl);
    setQuestionIdx(0);
    setSelectedOption(null);
    setScore(0);
    setFinished(false);
    setShowCelebration(false);
    setShowRoyalScreen(false);
  };

  const handleSelectOption = (optionIdx: number) => {
    if (!activeLevel || selectedOption !== null) return;
    const currentQ = activeLevel.questions[questionIdx];
    const isRight = optionIdx === currentQ.correctIndex;
    setSelectedOption(optionIdx);
    if (isRight) {
      setScore((prev) => prev + 1);
      const played = soundEngine.playTeacherVoiceOrSpeak(
        voiceClips.praise_correct?.audioDataUrl,
        `أحسنت يا ${studentDisplayName}! إجابة صحيحة!`
      );
      if (!played) {
        soundEngine.playCorrect();
      }
    } else {
      const played = soundEngine.playTeacherVoiceOrSpeak(
        voiceClips.alarm_wrong?.audioDataUrl,
        'حاول مرة أخرى يا بطل!'
      );
      if (!played) {
        soundEngine.playWrong();
      }
    }
  };

  const handleNextQuestion = () => {
    if (!activeLevel) return;
    if (questionIdx < activeLevel.questions.length - 1) {
      soundEngine.playClick();
      setQuestionIdx((prev) => prev + 1);
      setSelectedOption(null);
    } else {
      // Finished this exam!
      setFinished(true);
      onRecordExamResult(activeLevel.level, score);
      if (score >= 3) {
        if (activeLevel.level === 20) {
          playRoyalTeacherVoice();
          setShowRoyalScreen(true);
          setShowCelebration(true);
        } else {
          playExamPassTeacherVoice();
          setShowCelebration(true);
        }
      } else {
        const played = soundEngine.playTeacherVoiceOrSpeak(
          voiceClips.alarm_wrong?.audioDataUrl,
          `لا تستسلم يا ${studentDisplayName}! أعد المحاولة وستنجح بالتأكيد!`
        );
        if (!played) {
          soundEngine.playWrong();
        }
      }
    }
  };

  const getEncouragement = (lvlScore: number, name: string) => {
    if (lvlScore === 5) {
      return `علامة كاملة مذهلة يا ${name}! أنت عبقري الأعداد الأولية بلا منازع!`;
    }
    if (lvlScore === 4) {
      return `أداء رائع جداً يا ${name}! خطواتك واثقة نحو التاج الملكي!`;
    }
    if (lvlScore === 3) {
      return `أحسنت يا ${name}! نجحت بجدارة ويمكنك المحاولة مجدداً للوصول لـ 5/5!`;
    }
    return `لا تستسلم يا ${name}! راجع قصة الحراس الأربعة وأعد المحاولة وستنجح بالتأكيد!`;
  };

  const whatsappShareUrl = useMemo(() => {
    const text = `👑 حصلت على التاج الملكي في «قلعة الأعداد الأولية» بتطبيق تعلم الاعداد الاولية!\nأنت البطل يا ${studentDisplayName}! وتاني ما حتواجهك أي مشكلة في مسألة الأعداد الأولية!\nأكملت ${passedCount}/20 اختباراً بنجاح 🌟`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  }, [studentDisplayName, passedCount]);

  // --- ROYAL CROWNING SCREEN (LEVEL 20 PASSED) ---
  if (showRoyalScreen) {
    return (
      <section className="book-page relative overflow-hidden rounded-xl border border-amber-400 pr-5 pl-5 py-6 text-center sm:pr-9 sm:pl-9 sm:py-10">
        <RosesConfettiOverlay active={showCelebration} continuous />

        <div className="relative z-10 mx-auto max-w-2xl">
          <p className="text-sm font-bold text-amber-800">
            حفل التتويج الملكي · اجتياز الاختبار العشرين بنجاح
          </p>

          <div className="mx-auto mt-5 h-56 w-56 overflow-hidden rounded-3xl border-2 border-amber-300 bg-white shadow-md sm:h-64 sm:w-64">
            {!crownImgFailed ? (
              <img
                src={ROYAL_CROWN_IMG}
                alt="التاج الذهبي الملكي لبطل الأعداد الأولية"
                referrerPolicy="no-referrer"
                onError={() => setCrownImgFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-amber-50">
                <Crown className="h-24 w-24 text-amber-500" />
              </div>
            )}
          </div>

          <h2 className="mt-6 text-2xl font-extrabold leading-snug text-slate-900 sm:text-4xl">
            أنت البطل يا {studentDisplayName}! وتاني ما حتواجهك أي مشكلة في
            مسألة الأعداد الأولية!
          </h2>

          <p className="mt-3 text-base font-medium text-slate-700">
            نتيجتك في الاختبار العشرين:{' '}
            <strong className="text-emerald-700 tabular-nums">{score} / 5</strong>{' '}
            · التقدم العام:{' '}
            <strong className="text-sky-700 tabular-nums">
              {overallPercent}%
            </strong>
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <a
              href={whatsappShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-700 sm:w-auto"
            >
              <Share2 className="h-5 w-5" />
              <span>مشاركة النتيجة عبر واتساب</span>
            </a>

            <button
              type="button"
              onClick={playRoyalTeacherVoice}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-sky-300 bg-sky-50 px-5 py-3 text-sm font-bold text-sky-900 transition hover:bg-sky-100 sm:w-auto"
            >
              <Volume2 className="h-4 w-4 text-sky-700" />
              <span>اسمع تهنئة أ. مجتبى</span>
            </button>

            <button
              type="button"
              onClick={() => startLevel(20)}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-amber-300 bg-white px-5 py-3 text-sm font-bold text-amber-900 transition hover:bg-amber-50 sm:w-auto"
            >
              <RotateCcw className="h-4 w-4" />
              <span>إعادة الاختبار العشرين</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowRoyalScreen(false);
                setShowCelebration(false);
                setActiveLevelNum(null);
              }}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50 sm:w-auto"
            >
              <span>العودة لقائمة الاختبارات</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  // --- ACTIVE QUIZ VIEW ---
  if (activeLevel) {
    const medalInfo = MEDAL_META[activeLevel.tier];

    if (finished) {
      const passed = score >= 3;
      const nextLevel = activeLevel.level < 20 ? activeLevel.level + 1 : null;

      return (
        <section className="book-page relative rounded-xl pr-5 pl-5 py-6 text-center sm:pr-9 sm:pl-9 sm:py-10">
          <RosesConfettiOverlay
            active={showCelebration}
            durationMs={5000}
            onComplete={() => setShowCelebration(false)}
          />

          <div className="mx-auto max-w-xl">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-4xl">
              {passed ? medalInfo.emoji : '💪'}
            </div>

            <p className="mt-4 text-xs font-bold text-slate-500">
              {activeLevel.title} · {activeLevel.tierLabel}
            </p>

            <h3 className="mt-2 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              {passed
                ? `مبروك النجاح يا ${studentDisplayName}!`
                : `محاولة شجاعة يا ${studentDisplayName}!`}
            </h3>

            <p className="mt-3 text-3xl font-extrabold tabular-nums">
              <span className={passed ? 'text-emerald-600' : 'text-amber-600'}>
                {score} / 5
              </span>
            </p>

            {passed && (
              <div
                className={`mt-4 inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold ${medalInfo.bgClass} ${medalInfo.textClass} ${medalInfo.borderClass}`}
              >
                <Award className="h-4 w-4" />
                <span>حصلت على {medalInfo.label}</span>
              </div>
            )}

            <p className="mt-4 text-sm leading-relaxed text-slate-700">
              {getEncouragement(score, studentDisplayName)}
            </p>

            <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
              {passed && nextLevel && (
                <button
                  type="button"
                  onClick={() => startLevel(nextLevel)}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-sky-700 px-6 py-3 text-sm font-bold text-white transition hover:bg-sky-800 sm:w-auto"
                >
                  <span>الانتقال للاختبار {nextLevel}</span>
                  <ArrowLeft className="h-4 w-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => startLevel(activeLevel.level)}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-5 py-3 text-sm font-bold text-sky-900 transition hover:bg-sky-100 sm:w-auto"
              >
                <RotateCcw className="h-4 w-4" />
                <span>إعادة الاختبار</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveLevelNum(null)}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50 sm:w-auto"
              >
                <span>قائمة الـ 20 اختباراً</span>
              </button>
            </div>
          </div>
        </section>
      );
    }

    const currentQ = activeLevel.questions[questionIdx];
    const isAnswered = selectedOption !== null;
    const isCorrectSelection =
      isAnswered && selectedOption === currentQ.correctIndex;

    return (
      <section className="book-page rounded-xl pr-4 pl-3.5 py-3.5 sm:pr-8 sm:pl-6 sm:py-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-300/80 pb-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-sky-800">
              {activeLevel.tierLabel} · السؤال {questionIdx + 1} من 5
            </p>
            <h3 className="book-heading mt-0.5 truncate text-lg font-bold text-slate-900 sm:text-2xl">
              {activeLevel.title}
            </h3>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAnswered && (
              <button
                type="button"
                onClick={handleNextQuestion}
                className="kid-pop inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-black text-white shadow-sm transition hover:bg-emerald-700 active:scale-95 sm:px-5 sm:text-sm whitespace-nowrap"
              >
                <span>
                  {questionIdx < activeLevel.questions.length - 1
                    ? 'السؤال التالي'
                    : 'النتيجة النهائية'}
                </span>
                <ArrowLeft className="h-4 w-4 shrink-0" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveLevelNum(null)}
              className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 whitespace-nowrap"
            >
              <ArrowRight className="h-4 w-4 shrink-0" />
              <span>القائمة</span>
            </button>
          </div>
        </div>

        {/* Question Step Progress Bar */}
        <div className="mt-3 flex items-center gap-2">
          {activeLevel.questions.map((q, idx) => (
            <div
              key={q.id}
              className={`h-2 flex-1 rounded-full transition-colors ${
                idx < questionIdx
                  ? 'bg-emerald-500'
                  : idx === questionIdx
                    ? 'bg-sky-600'
                    : 'bg-slate-200'
              }`}
            />
          ))}
        </div>

        <div className="mt-4">
          {isAnswered && (
            <div
              className={`kid-pop mb-3 rounded-2xl border p-3 ${
                isCorrectSelection
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                  : 'border-amber-200 bg-amber-50 text-amber-950'
              }`}
            >
              <p className="text-xs font-extrabold sm:text-sm">
                {isCorrectSelection
                  ? `إجابة صحيحة وممتازة يا ${studentDisplayName}!`
                  : 'إجابة غير دقيقة — الشرح:'}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed sm:text-sm">
                {currentQ.explanation}
              </p>
            </div>
          )}

          <h4 className="book-heading text-lg font-bold leading-relaxed text-slate-900 sm:text-2xl">
            {currentQ.prompt}
          </h4>

          <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
            {currentQ.options.map((opt, idx) => {
              let optionClass =
                'border-slate-200 bg-slate-50 text-slate-900 hover:border-sky-400 hover:bg-sky-50';
              if (isAnswered) {
                if (idx === currentQ.correctIndex) {
                  optionClass =
                    'border-emerald-500 bg-emerald-50 text-emerald-950 font-bold';
                } else if (idx === selectedOption) {
                  optionClass =
                    'border-rose-400 bg-rose-50 text-rose-950 font-bold';
                } else {
                  optionClass = 'border-slate-200 bg-white text-slate-400';
                }
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={isAnswered}
                  onClick={() => handleSelectOption(idx)}
                  className={`flex min-h-[48px] w-full items-center justify-between gap-2.5 rounded-2xl border p-3 text-right text-sm font-semibold transition active:scale-[0.98] sm:min-h-[56px] sm:p-4 sm:text-base ${optionClass}`}
                >
                  <span>{opt}</span>
                  {isAnswered && idx === currentQ.correctIndex && (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                  )}
                  {isAnswered &&
                    idx === selectedOption &&
                    idx !== currentQ.correctIndex && (
                      <XCircle className="h-5 w-5 shrink-0 text-rose-600" />
                    )}
                </button>
              );
            })}
          </div>
        </div>
      </section>
    );
  }

  // --- 20 QUIZZES OVERVIEW GRID ---
  const tiers: {
    key: 'bronze' | 'silver' | 'gold' | 'diamond';
    title: string;
    rangeLabel: string;
  }[] = [
    {
      key: 'bronze',
      title: 'الميدالية البرونزية 🥉 — الأساسيات والحارسان 2 و 5',
      rangeLabel: 'الاختبارات 1 إلى 5',
    },
    {
      key: 'silver',
      title: 'الميدالية الفضية 🥈 — أسرار الحارس 3 وكمين الحارس 7',
      rangeLabel: 'الاختبارات 6 إلى 10',
    },
    {
      key: 'gold',
      title: 'الميدالية الذهبية 🥇 — الأعداد الكبيرة (111 و 2001) والعمليات',
      rangeLabel: 'الاختبارات 11 إلى 15',
    },
    {
      key: 'diamond',
      title: 'الميدالية الألماسية 💎 — تحدي امتحانات الصف الرابع والتاج الملكي',
      rangeLabel: 'الاختبارات 16 إلى 20',
    },
  ];

  return (
    <section className="space-y-6">
      {/* Overall Progress Header */}
      <div className="book-page rounded-xl pr-5 pl-5 py-5 sm:pr-9 sm:pl-7 sm:py-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold text-sky-800">
              مسار التحدي الكامل · 20 اختباراً · 100 سؤال من امتحانات الصف الرابع
            </p>
            <h2 className="book-heading mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
              تقدمك في قلعة الأعداد الأولية يا {studentDisplayName}
            </h2>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-left">
              <div className="text-2xl font-extrabold text-sky-700 tabular-nums">
                {overallPercent}%
              </div>
              <div className="text-xs font-medium text-slate-500 tabular-nums">
                {passedCount} من 20 اختباراً
              </div>
            </div>
            {progress.levels[20]?.passed && (
              <button
                type="button"
                onClick={() => {
                  setScore(progress.levels[20]?.bestScore ?? 5);
                  setShowRoyalScreen(true);
                  setShowCelebration(true);
                  playRoyalTeacherVoice();
                }}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-white transition hover:bg-amber-600"
              >
                <Crown className="h-4 w-4" />
                <span>شاشة التتويج</span>
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 h-3.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-gradient-to-l from-sky-600 to-emerald-500 transition-all duration-300"
            style={{ width: `${overallPercent}%` }}
          />
        </div>
      </div>

      {/* Grouped 20 Exam Cards */}
      {tiers.map((tier) => {
        const tierLevels = PRIME_QUIZ_LEVELS.filter((l) => l.tier === tier.key);
        const medalMeta = MEDAL_META[tier.key];
        return (
          <div key={tier.key} className="space-y-3">
            <div className="flex items-baseline justify-between gap-2 px-1">
              <h3 className="text-base font-extrabold text-slate-900 sm:text-lg">
                {tier.title}
              </h3>
              <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
                {tier.rangeLabel}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {tierLevels.map((lvl) => {
                const record = progress.levels[lvl.level];
                const isPassed = Boolean(record?.passed);

                return (
                  <button
                    key={lvl.level}
                    type="button"
                    onClick={() => startLevel(lvl.level)}
                    className={`group flex min-h-[124px] flex-col justify-between rounded-xl border p-4 text-right transition hover:-translate-y-0.5 hover:shadow-sm ${
                      isPassed
                        ? 'border-emerald-300 bg-emerald-50/60 hover:border-emerald-500'
                        : 'border-stone-300 bg-[#FFFDF7] hover:border-sky-500'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-500 tabular-nums">
                        اختبار {lvl.level}
                      </span>
                      <span className="text-base" aria-hidden="true">
                        {isPassed
                          ? lvl.level === 20
                            ? '👑'
                            : medalMeta.emoji
                          : '📝'}
                      </span>
                    </div>

                    <div className="my-2">
                      <p className="line-clamp-2 text-sm font-extrabold text-slate-900 group-hover:text-sky-800">
                        {lvl.title.replace(/^الاختبار \d+: /, '')}
                      </p>
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-xs">
                      <span
                        className={`font-bold tabular-nums ${
                          isPassed ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {record
                          ? `أعلى درجة: ${record.bestScore}/5`
                          : '5 أسئلة · ابدأ'}
                      </span>
                      {isPassed ? (
                        <Trophy className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <ArrowLeft className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:-translate-x-0.5" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </section>
  );
};
