import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type { VoiceClipsMap } from '../firebase';
import {
  analyzeNumberWithGuards,
  type PrimeAnalysisResult,
} from '../utils/primeAnalyzer';
import { soundEngine } from '../utils/soundEngine';
import { PlaceValueNumberInput } from './PlaceValueNumberInput';

const CRYSTAL_MACHINE_IMG =
  '/src/assets/images/crystal_detector_machine_1797004539453.jpg';
const TEACHER_GUARD_PHOTO = '/assets/teacher-guard-avatar.jpg';

const QUICK_EXAMPLES = [
  { label: '1', hint: 'حالة خاصة' },
  { label: '2', hint: 'البطل الزوجي' },
  { label: '17', hint: 'أولي' },
  { label: '49', hint: 'الحارس 7' },
  { label: '91', hint: 'خدعة 7' },
  { label: '111', hint: 'خدعة 3' },
  { label: '2001', hint: 'عدد كبير' },
  { label: '97', hint: 'أكبر أولي' },
];

interface PrimeDetectorMachineProps {
  initialNumber?: number | null;
  voiceClips?: VoiceClipsMap;
}

export const PrimeDetectorMachine: React.FC<PrimeDetectorMachineProps> = ({
  initialNumber,
  voiceClips = {},
}) => {
  const [currentNumber, setCurrentNumber] = useState<number>(
    initialNumber ?? 111
  );
  const [syncToken, setSyncToken] = useState<number>(0);
  const [result, setResult] = useState<PrimeAnalysisResult>(() =>
    analyzeNumberWithGuards(initialNumber ?? 111)
  );
  const [errorText, setErrorText] = useState<string>('');
  const [imgFailed, setImgFailed] = useState(false);
  const autoTimerRef = useRef<number | null>(null);

  React.useEffect(() => {
    if (typeof initialNumber === 'number' && !Number.isNaN(initialNumber)) {
      setCurrentNumber(initialNumber);
      setSyncToken((t) => t + 1);
      setResult(analyzeNumberWithGuards(initialNumber));
      setErrorText('');
    }
  }, [initialNumber]);

  React.useEffect(() => {
    return () => {
      if (autoTimerRef.current !== null) {
        window.clearTimeout(autoTimerRef.current);
      }
    };
  }, []);

  const speakAnalysisResult = (analysis: PrimeAnalysisResult): boolean => {
    if (analysis.input === 1) {
      return soundEngine.playTeacherVoiceOrSpeak(
        voiceClips.special_one?.audioDataUrl ??
          voiceClips.verdict_composite?.audioDataUrl,
        'انتبه يا بطل! هذا الرقم واحد يُصنّف غير أولي، والشرط أن العدد الأولي يجب أن يكون له قاسمان مختلفان فقط هما الواحد ونفسه، أما الرقم واحد فله قاسم واحد فقط هو نفسه، لذلك يُصنّف غير أولي ولا يدخل قصر الأعداد الأولية.'
      );
    }
    if (analysis.input === 2) {
      return soundEngine.playTeacherVoiceOrSpeak(
        voiceClips.special_two?.audioDataUrl ??
          voiceClips.verdict_prime?.audioDataUrl,
        'أحسنت يا بطل! الرقم اثنان هو الرقم الزوجي الوحيد الذي يكون أولياً، لأن له قاسمين مختلفين فقط هما الواحد والاثنان، لذلك يدخل قصر الأعداد الأولية!'
      );
    }
    if (analysis.classification === 'prime') {
      return soundEngine.playTeacherVoiceOrSpeak(
        voiceClips.verdict_prime?.audioDataUrl ??
          voiceClips.praise_correct?.audioDataUrl,
        `${analysis.headline}. ${analysis.explanation}`
      );
    }
    return soundEngine.playTeacherVoiceOrSpeak(
      voiceClips.verdict_composite?.audioDataUrl ??
        voiceClips.alarm_wrong?.audioDataUrl,
      `${analysis.headline}. ${analysis.explanation}`
    );
  };

  const runAnalysis = (parsed: number) => {
    if (autoTimerRef.current !== null) {
      window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
    if (!Number.isSafeInteger(parsed) || parsed < 0 || parsed > 9999) {
      setErrorText('الرجاء تكوين عدد صحيح من خانات الآحاد والعشرات والمئات والآلاف.');
      return;
    }

    setErrorText('');
    setCurrentNumber(parsed);
    setSyncToken((t) => t + 1);
    const analysis = analyzeNumberWithGuards(parsed);
    setResult(analysis);

    const playedTeacherVoice = speakAnalysisResult(analysis);
    if (!playedTeacherVoice) {
      if (analysis.classification === 'prime') {
        soundEngine.playDetectorPrime();
      } else {
        soundEngine.playDetectorCaught();
      }
    }
  };

  const verdictStyles =
    result.classification === 'prime'
      ? {
          box: 'border-emerald-300 bg-emerald-50/90 text-emerald-950',
          icon: <ShieldCheck className="h-7 w-7 shrink-0 text-emerald-600" />,
          label: 'نتيجة الفحص: عدد أولي',
        }
      : result.classification === 'composite'
        ? {
            box: 'border-rose-300 bg-rose-50/90 text-rose-950',
            icon: <ShieldAlert className="h-7 w-7 shrink-0 text-rose-600" />,
            label: 'نتيجة الفحص: عدد غير أولي',
          }
        : {
            box: 'border-amber-300 bg-amber-50/90 text-amber-950',
            icon: <AlertTriangle className="h-7 w-7 shrink-0 text-amber-600" />,
            label: 'نتيجة الفحص: يُصنّف غير أولي',
          };

  return (
    <section className="book-page rounded-xl pr-5 pl-5 py-5 sm:pr-9 sm:pl-8 sm:py-8">
      <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
        {/* Left/Visual Column */}
        <div className="flex flex-col justify-between lg:col-span-5">
          <div>
            <p className="text-xs font-semibold text-sky-800">
              أداة التحليل التفاعلي الفوري
            </p>
            <h2 className="book-heading mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
              آلة كشف الأرقام 🔮
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              اكتب أي عدد يخطر ببالك (حتى الأعداد الكبيرة مثل 111 و 2001) وشاهد
              كيف يختبره الحراس الأربعة خطوة بخطوة أمام عينيك!
            </p>
          </div>

          <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
            {!imgFailed ? (
              <img
                src={CRYSTAL_MACHINE_IMG}
                alt="آلة كشف الأرقام الأولية الكريستالية"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="aspect-[4/3] w-full object-cover"
              />
            ) : (
              <div className="flex aspect-[4/3] w-full flex-col items-center justify-center bg-gradient-to-br from-sky-100 to-amber-50 p-6 text-center">
                <Sparkles className="h-12 w-12 text-sky-700" />
                <span className="mt-2 text-sm font-bold text-slate-800">
                  آلة كشف الأرقام الأولية
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Right/Interactive Analyzer Column */}
        <div className="flex flex-col justify-between lg:col-span-7">
          <div className="space-y-4">
            <PlaceValueNumberInput
              value={currentNumber}
              syncToken={syncToken}
              onChangeNumber={(nextNum) => {
                if (errorText) setErrorText('');
                if (autoTimerRef.current !== null) {
                  window.clearTimeout(autoTimerRef.current);
                  autoTimerRef.current = null;
                }
                if (nextNum === 1 || nextNum === 2) {
                  autoTimerRef.current = window.setTimeout(() => {
                    autoTimerRef.current = null;
                    runAnalysis(nextNum);
                  }, 900);
                }
              }}
              onSubmitNumber={runAnalysis}
              submitLabel="افحص العدد الآن"
              submitIcon={<Search className="h-4 w-4" />}
              errorText={errorText}
            />

            {/* Quick Example Numbers */}
            <div>
              <p className="mb-2 text-xs font-medium text-slate-500">
                أمثلة سريعة للتجربة المباشرة:
              </p>
              <div className="flex flex-wrap gap-2">
                {QUICK_EXAMPLES.map((ex) => (
                  <button
                    key={ex.label}
                    type="button"
                    onClick={() => runAnalysis(Number(ex.label))}
                    className="min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-bold text-slate-800 transition hover:border-sky-300 hover:bg-sky-50 hover:text-sky-900 tabular-nums"
                  >
                    {ex.label}{' '}
                    <span className="text-xs font-normal text-slate-500">
                      ({ex.hint})
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Verdict Box */}
          <div className={`mt-6 rounded-2xl border p-4 sm:p-5 ${verdictStyles.box}`}>
            <div className="flex items-start gap-3">
              {verdictStyles.icon}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold opacity-80">
                    {verdictStyles.label}
                  </p>
                  <button
                    type="button"
                    onClick={() => speakAnalysisResult(result)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-current/20 bg-white/80 px-2.5 text-xs font-extrabold transition hover:bg-white whitespace-nowrap"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>اسمع بصوت أ. مجتبى</span>
                  </button>
                </div>
                <h3 className="mt-1 text-lg font-extrabold sm:text-xl">
                  {result.headline}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed opacity-90">
                  {result.explanation}
                </p>
                {result.conditionText && (
                  <p className="mt-2 rounded-xl border border-current/20 bg-white/85 px-3 py-2 text-xs leading-relaxed font-extrabold sm:text-sm">
                    {result.conditionText}
                  </p>
                )}
                {result.factorPair && (
                  <p className="mt-2 text-sm font-extrabold tabular-nums">
                    الدليل الرياضي: {result.input} = {result.factorPair[0]} ×{' '}
                    {result.factorPair[1]}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* 4-Guard Step-by-Step Inspection */}
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {result.steps.map((step) => {
              const stepStyle =
                step.status === 'caught'
                  ? 'border-rose-200 bg-rose-50/70'
                  : step.status === 'hero'
                    ? 'border-amber-300 bg-amber-50/80'
                    : step.status === 'passed'
                      ? 'border-emerald-200 bg-emerald-50/60'
                      : 'border-slate-200 bg-slate-50/70 opacity-75';

              const statusText =
                step.status === 'caught'
                  ? 'أمسك به!'
                  : step.status === 'hero'
                    ? 'البطل نفسه'
                    : step.status === 'passed'
                      ? 'هرب منه'
                      : 'تخطي';

              return (
                <div
                  key={step.guardNumber}
                  className={`rounded-xl border p-3.5 transition ${stepStyle}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <img
                        src={TEACHER_GUARD_PHOTO}
                        alt={step.guardTitle}
                        className="h-8 w-8 shrink-0 rounded-full border-2 border-white bg-white object-cover object-top shadow-xs"
                      />
                      <span className="text-sm font-extrabold text-slate-900">
                        {step.guardTitle}
                      </span>
                    </div>
                    <span className="flex items-center gap-1 text-xs font-bold text-slate-700 whitespace-nowrap shrink-0">
                      {step.status === 'passed' && (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      )}
                      {step.status === 'caught' && (
                        <ShieldAlert className="h-3.5 w-3.5 text-rose-600" />
                      )}
                      {step.status === 'hero' && (
                        <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                      )}
                      {statusText}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                    {step.detail}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
