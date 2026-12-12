import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BellRing,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crown,
  Dices,
  Flame,
  Hand,
  Heart,
  Mic,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import {
  TEACHER_DISPLAY_NAME,
  type VoiceClipId,
  type VoiceClipsMap,
} from '../firebase';
import { soundEngine } from '../utils/soundEngine';
import {
  getHeroAvatarById,
  type KidRewardProfile,
} from '../utils/studentStorage';
import {
  PlaceValueNumberInput,
  numberToPlaceDigits,
} from './PlaceValueNumberInput';
import { RosesConfettiOverlay } from './RosesConfettiOverlay';
import { TOTAL_VOICE_SLOTS } from './TeacherVoiceStudio';

const CASTLE_IMG =
  '/src/assets/images/prime_fortress_castle_1797004547427.jpg';

const TEACHER_GUARD_PHOTO = '/assets/teacher-guard-avatar.jpg';

const GATE_IMAGES: Record<GateNumber, string> = {
  2: '/src/assets/images/gate_guard_two_1797008599655.jpg',
  3: '/src/assets/images/gate_guard_three_1797008560698.jpg',
  5: '/src/assets/images/gate_guard_five_1797008561113.jpg',
  7: '/src/assets/images/gate_guard_seven_1797008563226.jpg',
};

// Strict ordered progression: 2 -> 3 -> 5 -> 7
type GateNumber = 2 | 3 | 5 | 7;
type GateOutcome = 'pass' | 'catch' | 'hero';

interface GateEvaluation {
  gate: GateNumber;
  stepNumber: number;
  title: string;
  focusLabel: string;
  focusValue: string;
  conditionShort: string;
  secretHeadline: string;
  secretWritten: string;
  secretSpoken: string;
  cardQuestion: string;
  spokenQuestion: string;
  ruleReminder: string;
  yesMeansCorrect: boolean;
  wrongFeedbackTitle: string;
  wrongFeedbackSpoken: string;
  outcome: GateOutcome;
  reason: string;
  mathProof?: string;
}

interface SimulationPlan {
  num: number;
  specialNeither: boolean;
  gates: GateEvaluation[];
  caughtAtGateIndex: number | null;
  extraDivisor: number | null;
  isPrime: boolean;
  verdictTitle: string;
  verdictDetail: string;
  conditionTitle?: string;
  conditionText?: string;
  spokenVerdict: string;
}

const GATE_STYLES: Record<
  GateNumber,
  {
    border: string;
    secretBg: string;
    badgeBg: string;
    speakerBtn: string;
    fallbackGrad: string;
  }
> = {
  2: {
    border: 'border-sky-300',
    secretBg: 'border-sky-200 bg-sky-50 text-sky-950',
    badgeBg: 'bg-sky-700 text-white',
    speakerBtn: 'border-sky-300 bg-white text-sky-900 hover:bg-sky-100',
    fallbackGrad: 'from-sky-700 to-sky-900',
  },
  3: {
    border: 'border-amber-300',
    secretBg: 'border-amber-200 bg-amber-50 text-amber-950',
    badgeBg: 'bg-amber-600 text-white',
    speakerBtn: 'border-amber-300 bg-white text-amber-950 hover:bg-amber-100',
    fallbackGrad: 'from-amber-600 to-amber-800',
  },
  5: {
    border: 'border-emerald-300',
    secretBg: 'border-emerald-200 bg-emerald-50 text-emerald-950',
    badgeBg: 'bg-emerald-700 text-white',
    speakerBtn:
      'border-emerald-300 bg-white text-emerald-900 hover:bg-emerald-100',
    fallbackGrad: 'from-emerald-700 to-emerald-900',
  },
  7: {
    border: 'border-rose-300',
    secretBg: 'border-rose-200 bg-rose-50 text-rose-950',
    badgeBg: 'bg-rose-700 text-white',
    speakerBtn: 'border-rose-300 bg-white text-rose-900 hover:bg-rose-100',
    fallbackGrad: 'from-rose-700 to-rose-900',
  },
};

const GUARD_SECRETS: Record<
  GateNumber,
  { headline: string; written: string; spoken: string }
> = {
  2: {
    headline: 'سر الحارس (2)',
    written: 'الآحاد زوجي (0، 2، 4، 6، 8) · والرقم 2 أولي!',
    spoken:
      'سر الحارس اثنان: يمسك أي عدد رقم آحاده زوجي صفر أو اثنان أو أربعة أو ستة أو ثمانية فيصبح غير أولي، والعدد اثنان نفسه هو البطل الوحيد الزوجي والأولي!',
  },
  3: {
    headline: 'سر الحارس (3)',
    written: 'مجموع أرقام الخانات يقبل ÷ 3',
    spoken:
      'سر الحارس ثلاثة: نجمع أرقام العدد معاً، إذا كان الناتج من مضاعفات الثلاثة يمسكه فوراً ليصبح غير أولي، مثل مئة وأحد عشر وألفين وواحد!',
  },
  5: {
    headline: 'سر الحارس (5)',
    written: 'خانة الآحاد (0 أو 5) · والرقم 5 أولي!',
    spoken:
      'سر الحارس خمسة: يمسك أي عدد رقم آحاده خمسة أو صفر فيصبح غير أولي فوراً، أما العدد خمسة نفسه فهو عدد أولي!',
  },
  7: {
    headline: 'سر الحارس (7)',
    written: 'مضاعفات 7: 14، 21، 49، 77، 91',
    spoken:
      'سر الحارس سبعة: يمسك مضاعفات العدد سبعة المشهورة مثل تسعة وأربعين وسبعة وسبعين وواحد وتسعين!',
  },
};

const QUICK_TEST_NUMBERS = [
  { value: 17, label: '17', tag: 'أولي' },
  { value: 4, label: '4', tag: 'بوابة 2' },
  { value: 111, label: '111', tag: 'بوابة 3' },
  { value: 25, label: '25', tag: 'بوابة 5' },
  { value: 49, label: '49', tag: 'بوابة 7' },
  { value: 91, label: '91', tag: 'خدعة 7' },
  { value: 2001, label: '2001', tag: 'آلاف' },
  { value: 2, label: '2', tag: 'البطل' },
  { value: 1, label: '1', tag: 'حالة خاصة' },
];

const PRACTICE_POOL = [
  4, 9, 11, 14, 15, 17, 19, 23, 25, 27, 29, 35, 37, 42, 49, 51, 53, 57, 65, 71,
  77, 83, 87, 91, 97, 111, 2001,
];

// Curated random numbers for the automatic guided tour so the student watches multiple gates work in sequence
const DEMO_POOL = [17, 19, 23, 25, 29, 35, 37, 49, 53, 77, 91, 111];

const ADVENTURE_TIERS: number[][] = [
  [11, 14, 15, 17, 25],
  [19, 21, 23, 27, 51, 111],
  [29, 35, 37, 49, 53],
  [2, 43, 67, 77, 91],
  [59, 71, 83, 97, 2001],
];

function buildAdventureMission(): number[] {
  return ADVENTURE_TIERS.map(
    (tier) => tier[Math.floor(Math.random() * tier.length)] ?? tier[0]
  );
}

function buildDemoGateScript(
  num: number,
  gate: GateEvaluation
): { inspectSpeech: string; inspectCaption: string; decisionSpeech: string } {
  const digits = String(num).split('').map(Number);
  const ones = digits[digits.length - 1];
  const digitSum = digits.reduce((a, b) => a + b, 0);
  const digitExpr = digits.join(' + ');

  if (gate.gate === 2) {
    const inspectCaption = `بوابة الحارس (2): ننظر لخانة الآحاد في (${num}) وهي (${ones}).`;
    const inspectSpeech = `المرحلة الأولى، بوابة الحارس اثنان! سر الحارس اثنان ينظر إلى خانة الآحاد. رقم الآحاد في العدد ${num} هو ${ones}.`;
    const decisionSpeech = gate.yesMeansCorrect
      ? `بما أن ${ones} عدد زوجي، إذن ${num} يقبل القسمة على اثنان، فنختار نعم ويمسك به الحارس اثنان!`
      : `بما أن ${ones} عدد فردي، إذن ${num} لا يقبل القسمة على اثنان، فنختار لا ويهرب من الحارس اثنان إلى بوابة الحارس ثلاثة!`;
    return { inspectSpeech, inspectCaption, decisionSpeech };
  }

  if (gate.gate === 3) {
    const inspectCaption = `بوابة الحارس (3): نجمع أرقام (${num}) ← ${digitExpr} = ${digitSum}.`;
    const inspectSpeech = `المرحلة الثانية، بوابة الحارس ثلاثة! سر الحارس ثلاثة يجمع أرقام العدد معاً. مجموع أرقام ${num} يساوي ${digitSum}.`;
    const decisionSpeech = gate.yesMeansCorrect
      ? `بما أن ${digitSum} من مضاعفات الثلاثة، إذن ${num} يقبل القسمة على ثلاثة، فنختار نعم ويمسك به الحارس ثلاثة!`
      : `بما أن ${digitSum} ليس من مضاعفات الثلاثة، إذن ${num} لا يقبل القسمة على ثلاثة، فنختار لا ويهرب إلى بوابة الحارس خمسة!`;
    return { inspectSpeech, inspectCaption, decisionSpeech };
  }

  if (gate.gate === 5) {
    const inspectCaption = `بوابة الحارس (5): ننظر لخانة الآحاد في (${num}) وهي (${ones}) — هل هي 5 أو 0؟`;
    const inspectSpeech = `المرحلة الثالثة، بوابة الحارس خمسة! سر الحارس خمسة ينظر إلى خانة الآحاد، هل هي خمسة أو صفر؟ رقم الآحاد في ${num} هو ${ones}.`;
    const decisionSpeech = gate.yesMeansCorrect
      ? `نعم! خانة الآحاد ${ones}، إذن ${num} يقبل القسمة على خمسة، فنختار نعم ويمسك به الحارس خمسة!`
      : `رقم الآحاد ليس خمسة ولا صفراً، إذن ${num} لا يقبل القسمة على خمسة، فنختار لا ويهرب إلى بوابة الحارس سبعة!`;
    return { inspectSpeech, inspectCaption, decisionSpeech };
  }

  const inspectCaption = `بوابة الحارس (7): نختبر هل (${num}) من مضاعفات العدد 7؟`;
  const inspectSpeech = `المرحلة الرابعة والأخيرة، بوابة الحارس سبعة! نختبر الآن هل العدد ${num} من مضاعفات السبعة أم لا.`;
  const decisionSpeech = gate.yesMeansCorrect
    ? `نعم! العدد ${num} يقبل القسمة على سبعة لأنه يساوي سبعة ضرب ${num / 7}، فنختار نعم ويمسك به الحارس سبعة!`
    : `لا! العدد ${num} ليس من مضاعفات السبعة، فنختار لا ويهرب من جميع الحراس الأربعة ليدخل قصر الأعداد الأولية!`;
  return { inspectSpeech, inspectCaption, decisionSpeech };
}

function gateToSecretClipId(gate: GateNumber): VoiceClipId {
  switch (gate) {
    case 2:
      return 'secret_2';
    case 3:
      return 'secret_3';
    case 5:
      return 'secret_5';
    case 7:
      return 'secret_7';
  }
}

function gateToQuestionClipId(gate: GateNumber): VoiceClipId {
  switch (gate) {
    case 2:
      return 'guard_2';
    case 3:
      return 'guard_3';
    case 5:
      return 'guard_5';
    case 7:
      return 'guard_7';
  }
}

function gateToDemoClipId(gate: GateNumber): VoiceClipId {
  switch (gate) {
    case 2:
      return 'demo_gate_2';
    case 3:
      return 'demo_gate_3';
    case 5:
      return 'demo_gate_5';
    case 7:
      return 'demo_gate_7';
  }
}

function buildSimulationPlan(rawNum: number): SimulationPlan {
  const n = Math.floor(rawNum);
  const makeSpecialGate = (
    gate: GateNumber,
    stepNumber: number
  ): GateEvaluation => ({
    gate,
    stepNumber,
    title: `بوابة الحارس (${gate})`,
    focusLabel: 'الرقم في خانة الآحاد',
    focusValue: String(n),
    conditionShort: `شرط (${gate})`,
    secretHeadline: GUARD_SECRETS[gate].headline,
    secretWritten: GUARD_SECRETS[gate].written,
    secretSpoken: GUARD_SECRETS[gate].spoken,
    cardQuestion: '',
    spokenQuestion: '',
    ruleReminder: '',
    yesMeansCorrect: false,
    wrongFeedbackTitle: '',
    wrongFeedbackSpoken: '',
    outcome: 'pass',
    reason: 'العدد أصغر من 2 ولا يدخل اختبار الحراس.',
  });

  if (n <= 1) {
    const isOne = n === 1;
    return {
      num: n,
      specialNeither: true,
      gates: [
        makeSpecialGate(2, 1),
        makeSpecialGate(3, 2),
        makeSpecialGate(5, 3),
        makeSpecialGate(7, 4),
      ],
      caughtAtGateIndex: null,
      extraDivisor: null,
      isPrime: false,
      verdictTitle: isOne ? 'الرقم (1) غير أولي!' : 'الرقم (0) غير أولي!',
      verdictDetail: isOne
        ? 'الرقم (1) في خانة الآحاد يُصنّف غير أولي.'
        : 'الرقم (0) يُصنّف غير أولي.',
      conditionTitle: isOne ? 'لماذا (1) غير أولي؟' : 'لماذا (0) غير أولي؟',
      conditionText: isOne
        ? 'الشرط: الأولي له قاسمان مختلفان (1 ونفسه)، و (1) له قاسم واحد فقط.'
        : 'الشرط: الأولي أكبر من 1 وله قاسمان فقط.',
      spokenVerdict: isOne
        ? 'انتبه يا بطل! هذا الرقم واحد يُصنّف غير أولي، والشرط أن العدد الأولي يجب أن يكون له قاسمان مختلفان فقط هما الواحد ونفسه، أما الرقم واحد فله قاسم واحد فقط هو نفسه، لذلك يُصنّف غير أولي ولا يدخل قصر الأعداد الأولية.'
        : 'الرقم صفر يُصنّف غير أولي ولا يدخل قصر الأعداد الأولية.',
    };
  }

  const digits = String(n).split('').map(Number);
  const ones = digits[digits.length - 1];
  const digitSum = digits.reduce((a, b) => a + b, 0);
  const digitExpr = digits.join(' + ');

  // 1) Gate 2 — Step 1: Inspect the digit in خانة الآحاد (÷ 2)
  const g2Div = n % 2 === 0;
  const g2: GateEvaluation =
    n === 2
      ? {
          gate: 2,
          stepNumber: 1,
          title: 'بوابة (2)',
          focusLabel: 'خانة الآحاد',
          focusValue: '2',
          conditionShort: 'شرط (2)',
          secretHeadline: GUARD_SECRETS[2].headline,
          secretWritten: GUARD_SECRETS[2].written,
          secretSpoken: GUARD_SECRETS[2].spoken,
          cardQuestion: 'الرقم (2) زوجي وأولي! هل يدخل القصر؟',
          spokenQuestion:
            'أهلاً يا بطل! الرقم اثنان هو البطل الزوجي الوحيد الأولي، هل نسمح له بدخول قصر الأعداد الأولية؟ جاوب بنعم أو لا.',
          ruleReminder: '',
          yesMeansCorrect: true,
          wrongFeedbackTitle: 'انتبه! (2) أولي ويدخل القصر — اضغط نعم',
          wrongFeedbackSpoken:
            'انتبه يا بطل! الرقم اثنان هو العدد الزوجي الوحيد الأولي ويدخل القصر.',
          outcome: 'hero',
          reason: 'الرقم (2) هو الزوجي الوحيد الأولي!',
        }
      : {
          gate: 2,
          stepNumber: 1,
          title: 'بوابة (2)',
          focusLabel: 'خانة الآحاد',
          focusValue: String(ones),
          conditionShort: `شرط (2)`,
          secretHeadline: GUARD_SECRETS[2].headline,
          secretWritten: GUARD_SECRETS[2].written,
          secretSpoken: GUARD_SECRETS[2].spoken,
          cardQuestion: `هل خانة الآحاد (${ones}) تقبل ÷ 2؟`,
          spokenQuestion: `الخطوة الأولى عند بوابة الحارس اثنان! انظر إلى خانة الآحاد، الرقم فيها هو ${ones}. هل الرقم ${ones} في خانة الآحاد يقبل القسمة على اثنان؟ جاوب بنعم أو لا.`,
          ruleReminder: '',
          yesMeansCorrect: g2Div,
          wrongFeedbackTitle: g2Div
            ? `(${ones}) زوجي ويقبل ÷ 2 — اضغط نعم`
            : `(${ones}) فردي لا يقبل ÷ 2 — اضغط لا`,
          wrongFeedbackSpoken: g2Div
            ? `انتبه يا بطل! الرقم في خانة الآحاد هو ${ones}، وهو عدد زوجي لذلك يقبل القسمة على اثنان. اضغط على نعم!`
            : `انتبه يا بطل! الرقم في خانة الآحاد هو ${ones}، وهو عدد فردي لذلك لا يقبل القسمة على اثنان. اضغط على لا!`,
          outcome: g2Div ? 'catch' : 'pass',
          reason: g2Div
            ? `(${ones}) زوجي ← ${n} = 2 × ${n / 2}`
            : `(${ones}) فردي ← للبوابة (3)!`,
          mathProof: g2Div ? `${n} = 2 × ${n / 2}` : undefined,
        };

  // 2) Gate 3 — Step 2: Sum digits of all place-value boxes (÷ 3)
  const g3Div = n % 3 === 0;
  const g3: GateEvaluation =
    n === 3
      ? {
          gate: 3,
          stepNumber: 2,
          title: 'بوابة (3)',
          focusLabel: 'خانة الآحاد',
          focusValue: '3',
          conditionShort: 'شرط (3)',
          secretHeadline: GUARD_SECRETS[3].headline,
          secretWritten: GUARD_SECRETS[3].written,
          secretSpoken: GUARD_SECRETS[3].spoken,
          cardQuestion: 'الرقم (3) أولي! هل يدخل القصر؟',
          spokenQuestion:
            'الخطوة الثانية، بوابة الحارس ثلاثة! الرقم ثلاثة له قاسمان فقط هما الواحد والثلاثة، هل هو عدد أولي؟ جاوب بنعم أو لا.',
          ruleReminder: '',
          yesMeansCorrect: true,
          wrongFeedbackTitle: 'انتبه! (3) أولي — اضغط نعم',
          wrongFeedbackSpoken:
            'انتبه يا بطل! الرقم ثلاثة له قاسمان فقط وهو عدد أولي.',
          outcome: 'hero',
          reason: 'الرقم (3) أولي ويدخل القصر!',
        }
      : {
          gate: 3,
          stepNumber: 2,
          title: 'بوابة (3)',
          focusLabel: 'مجموع الخانات',
          focusValue: digits.length > 1 ? `${digitExpr} = ${digitSum}` : String(digitSum),
          conditionShort: `شرط (3)`,
          secretHeadline: GUARD_SECRETS[3].headline,
          secretWritten: GUARD_SECRETS[3].written,
          secretSpoken: GUARD_SECRETS[3].spoken,
          cardQuestion: `هل المجموع (${digitSum}) يقبل ÷ 3؟`,
          spokenQuestion: `الخطوة الثانية عند بوابة الحارس ثلاثة! جمعنا أرقام الخانات معاً فكان المجموع ${digitSum}. هل المجموع ${digitSum} يقبل القسمة على ثلاثة؟ جاوب بنعم أو لا.`,
          ruleReminder: '',
          yesMeansCorrect: g3Div,
          wrongFeedbackTitle: g3Div
            ? `(${digitSum}) يقبل ÷ 3 — اضغط نعم`
            : `(${digitSum}) لا يقبل ÷ 3 — اضغط لا`,
          wrongFeedbackSpoken: g3Div
            ? `انتبه يا بطل! مجموع أرقام الخانات يساوي ${digitSum} وهو من مضاعفات الثلاثة، إذن يقبل القسمة على ثلاثة. اضغط على نعم!`
            : `انتبه يا بطل! مجموع أرقام الخانات يساوي ${digitSum} وليس من مضاعفات الثلاثة، إذن لا يقبل القسمة على ثلاثة. اضغط على لا!`,
          outcome: g3Div ? 'catch' : 'pass',
          reason: g3Div
            ? `المجموع (${digitSum}) ÷ 3 ← ${n} = 3 × ${n / 3}`
            : `المجموع (${digitSum}) لا يقبل ÷ 3 ← للبوابة (5)!`,
          mathProof: g3Div ? `${n} = 3 × ${n / 3}` : undefined,
        };

  // 3) Gate 5 — Step 3: Inspect the digit in خانة الآحاد (0 or 5)
  const g5Div = n % 5 === 0;
  const g5: GateEvaluation =
    n === 5
      ? {
          gate: 5,
          stepNumber: 3,
          title: 'بوابة (5)',
          focusLabel: 'خانة الآحاد',
          focusValue: '5',
          conditionShort: 'شرط (5)',
          secretHeadline: GUARD_SECRETS[5].headline,
          secretWritten: GUARD_SECRETS[5].written,
          secretSpoken: GUARD_SECRETS[5].spoken,
          cardQuestion: 'الرقم (5) أولي! هل يدخل القصر؟',
          spokenQuestion:
            'الخطوة الثالثة، بوابة الحارس خمسة! الرقم خمسة له قاسمان فقط هما الواحد والخمسة، هل هو عدد أولي؟ جاوب بنعم أو لا.',
          ruleReminder: '',
          yesMeansCorrect: true,
          wrongFeedbackTitle: 'انتبه! (5) أولي — اضغط نعم',
          wrongFeedbackSpoken:
            'انتبه يا بطل! الرقم خمسة له قاسمان فقط وهو عدد أولي.',
          outcome: 'hero',
          reason: 'الرقم (5) أولي ويدخل القصر!',
        }
      : {
          gate: 5,
          stepNumber: 3,
          title: 'بوابة (5)',
          focusLabel: 'خانة الآحاد',
          focusValue: String(ones),
          conditionShort: `شرط (5)`,
          secretHeadline: GUARD_SECRETS[5].headline,
          secretWritten: GUARD_SECRETS[5].written,
          secretSpoken: GUARD_SECRETS[5].spoken,
          cardQuestion: `هل خانة الآحاد (${ones}) هي 0 أو 5؟`,
          spokenQuestion: `الخطوة الثالثة عند بوابة الحارس خمسة! انظر إلى خانة الآحاد، الرقم فيها هو ${ones}. هل الرقم ${ones} في خانة الآحاد يقبل القسمة على خمسة، أي هل هو صفر أو خمسة؟ جاوب بنعم أو لا.`,
          ruleReminder: '',
          yesMeansCorrect: g5Div,
          wrongFeedbackTitle: g5Div
            ? `(${ones}) يقبل ÷ 5 — اضغط نعم`
            : `(${ones}) ليس 0 أو 5 — اضغط لا`,
          wrongFeedbackSpoken: g5Div
            ? `انتبه يا بطل! الرقم في خانة الآحاد هو ${ones}، لذلك العدد ${n} يقبل القسمة على خمسة. اضغط على نعم!`
            : `انتبه يا بطل! الرقم في خانة الآحاد هو ${ones} وليس خمسة ولا صفراً، لذلك لا يقبل القسمة على خمسة. اضغط على لا!`,
          outcome: g5Div ? 'catch' : 'pass',
          reason: g5Div
            ? `الآحاد (${ones}) ← ${n} = 5 × ${n / 5}`
            : `الآحاد (${ones}) ليس 0 أو 5 ← للبوابة (7)!`,
          mathProof: g5Div ? `${n} = 5 × ${n / 5}` : undefined,
        };

  // 4) Gate 7 — Step 4: Check multiples of 7
  const g7Div = n % 7 === 0;
  const g7: GateEvaluation =
    n === 7
      ? {
          gate: 7,
          stepNumber: 4,
          title: 'بوابة (7)',
          focusLabel: 'خانة الآحاد',
          focusValue: '7',
          conditionShort: 'شرط (7)',
          secretHeadline: GUARD_SECRETS[7].headline,
          secretWritten: GUARD_SECRETS[7].written,
          secretSpoken: GUARD_SECRETS[7].spoken,
          cardQuestion: 'الرقم (7) أولي! هل يدخل القصر؟',
          spokenQuestion:
            'الخطوة الرابعة والأخيرة، بوابة الحارس سبعة! الرقم سبعة له قاسمان فقط هما الواحد والسبعة، هل هو عدد أولي؟ جاوب بنعم أو لا.',
          ruleReminder: '',
          yesMeansCorrect: true,
          wrongFeedbackTitle: 'انتبه! (7) أولي — اضغط نعم',
          wrongFeedbackSpoken:
            'انتبه يا بطل! الرقم سبعة له قاسمان فقط وهو عدد أولي.',
          outcome: 'hero',
          reason: 'الرقم (7) أولي ويدخل القصر!',
        }
      : {
          gate: 7,
          stepNumber: 4,
          title: 'بوابة (7)',
          focusLabel: 'اختبار العدد',
          focusValue: String(n),
          conditionShort: `شرط (7)`,
          secretHeadline: GUARD_SECRETS[7].headline,
          secretWritten: GUARD_SECRETS[7].written,
          secretSpoken: GUARD_SECRETS[7].spoken,
          cardQuestion: `هل (${n}) يقبل ÷ 7؟`,
          spokenQuestion: `الخطوة الرابعة والأخيرة عند بوابة الحارس سبعة! هل العدد ${n} يقبل القسمة على سبعة؟ جاوب بنعم أو لا.`,
          ruleReminder: '',
          yesMeansCorrect: g7Div,
          wrongFeedbackTitle: g7Div
            ? `(${n}) يقبل ÷ 7 — اضغط نعم`
            : `(${n}) لا يقبل ÷ 7 — اضغط لا`,
          wrongFeedbackSpoken: g7Div
            ? `انتبه يا بطل! العدد ${n} يقبل القسمة على سبعة لأنه يساوي سبعة ضرب ${n / 7}. اضغط على نعم!`
            : `انتبه يا بطل! العدد ${n} ليس من مضاعفات السبعة ولا يقبل القسمة على سبعة. اضغط على لا!`,
          outcome: g7Div ? 'catch' : 'pass',
          reason: g7Div
            ? `${n} = 7 × ${n / 7} (أمسكه 7!)`
            : `هرب من الحارس (7)!`,
          mathProof: g7Div ? `${n} = 7 × ${n / 7}` : undefined,
        };

  // STRICT ORDER: 2 -> 3 -> 5 -> 7
  const gates: GateEvaluation[] = [g2, g3, g5, g7];
  const caughtIdx = gates.findIndex((g) => g.outcome === 'catch');

  if (caughtIdx !== -1) {
    const caughtGate = gates[caughtIdx];
    return {
      num: n,
      specialNeither: false,
      gates,
      caughtAtGateIndex: caughtIdx,
      extraDivisor: null,
      isPrime: false,
      verdictTitle: `(${n}) غير أولي — أمسكه الحارس (${caughtGate.gate})`,
      verdictDetail: caughtGate.mathProof
        ? `لأن ${caughtGate.mathProof}`
        : caughtGate.reason,
      spokenVerdict: `النتيجة: العدد ${n} غير أولي، لأن الحارس ${caughtGate.gate} أمسك به!`,
    };
  }

  let extraDivisor: number | null = null;
  const limit = Math.floor(Math.sqrt(n));
  for (let d = 11; d <= limit; d += 2) {
    if (n % d === 0) {
      extraDivisor = d;
      break;
    }
  }

  if (extraDivisor !== null) {
    return {
      num: n,
      specialNeither: false,
      gates,
      caughtAtGateIndex: null,
      extraDivisor,
      isPrime: false,
      verdictTitle: `(${n}) غير أولي — يقبل ÷ ${extraDivisor}`,
      verdictDetail: `${n} = ${extraDivisor} × ${n / extraDivisor}`,
      spokenVerdict: `العدد ${n} غير أولي لأنه يقبل القسمة على ${extraDivisor}.`,
    };
  }

  return {
    num: n,
    specialNeither: false,
    gates,
    caughtAtGateIndex: null,
    extraDivisor: null,
    isPrime: true,
    verdictTitle:
      n === 2
        ? 'الرقم (2) أولي — الزوجي الوحيد!'
        : `مبروك! (${n}) عدد أولي`,
    verdictDetail:
      n === 2
        ? 'هو الرقم الزوجي الوحيد الذي يدخل قصر الأعداد الأولية!'
        : `هرب من الحراس (2، 3، 5، 7) ودخل القصر!`,
    conditionTitle: n === 2 ? 'الشرط:' : undefined,
    conditionText:
      n === 2
        ? 'له قاسمان فقط (1 و 2)، وهو الزوجي الوحيد الأولي.'
        : undefined,
    spokenVerdict:
      n === 2
        ? 'أحسنت يا بطل! الرقم اثنان هو الرقم الزوجي الوحيد الذي يكون أولياً، لأن له قاسمين مختلفين فقط هما الواحد والاثنان، لذلك يدخل قصر الأعداد الأولية!'
        : `مبروك يا بطل! هرب العدد ${n} من الحراس الأربعة ودخل قصر الأعداد الأولية، فهو عدد أولي!`,
  };
}

interface PalaceGatesSimulatorProps {
  externalNumber?: number | null;
  studentName?: string;
  kidRewards?: KidRewardProfile;
  onUpdateKidRewards?: (updater: (prev: KidRewardProfile) => KidRewardProfile) => void;
  voiceClips: VoiceClipsMap;
  onOpenVoiceStudio: () => void;
}

export const PalaceGatesSimulator: React.FC<PalaceGatesSimulatorProps> = ({
  externalNumber,
  studentName,
  kidRewards,
  onUpdateKidRewards,
  voiceClips,
  onOpenVoiceStudio,
}) => {
  const [playMode, setPlayMode] = useState<'explore' | 'adventure'>('explore');
  const [missionNumbers, setMissionNumbers] = useState<number[]>(() =>
    buildAdventureMission()
  );
  const [missionRoundIndex, setMissionRoundIndex] = useState<number>(0);
  const [missionHearts, setMissionHearts] = useState<number>(3);
  const [missionStarsEarned, setMissionStarsEarned] = useState<number>(0);
  const [missionStatus, setMissionStatus] = useState<'playing' | 'won' | 'lost'>(
    'playing'
  );

  const [inputSyncToken, setInputSyncToken] = useState<number>(0);
  const [inputError, setInputError] = useState<string>('');
  const [testedNumber, setTestedNumber] = useState<number>(17);

  // Single-stage sequential game state:
  // stageIndex: 0 = Gate 2, 1 = Gate 3, 2 = Gate 5, 3 = Gate 7, 4 = Final Palace Verdict
  const [stageIndex, setStageIndex] = useState<number>(0);
  const [selectedChoice, setSelectedChoice] = useState<'yes' | 'no' | null>(
    null
  );
  const [stageFeedback, setStageFeedback] = useState<{
    type: 'correct' | 'alarm';
    title: string;
    detail: string;
    spokenDetail: string;
    nextHint?: string;
  } | null>(null);
  const [alarmPulse, setAlarmPulse] = useState<boolean>(false);
  const [speakingSecret, setSpeakingSecret] = useState<boolean>(false);
  const [correctStreak, setCorrectStreak] = useState<number>(0);
  const [floatingReward, setFloatingReward] = useState<{
    id: number;
    text: string;
  } | null>(null);
  const [confettiActive, setConfettiActive] = useState<boolean>(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [isDemoMode, setIsDemoMode] = useState<boolean>(false);
  const [demoCaption, setDemoCaption] = useState<string>('');
  const [demoCompleted, setDemoCompleted] = useState<boolean>(false);
  const [mobileKeypadOpen, setMobileKeypadOpen] = useState<boolean>(false);
  const [finalVerdictSolved, setFinalVerdictSolved] = useState<boolean>(false);
  const [finalVerdictChoice, setFinalVerdictChoice] = useState<
    'prime' | 'composite' | null
  >(null);
  const [finalVerdictHint, setFinalVerdictHint] = useState<string | null>(null);

  const advanceTimerRef = useRef<number | null>(null);
  const specialAutoTimerRef = useRef<number | null>(null);
  const floatRewardTimerRef = useRef<number | null>(null);
  const demoSessionRef = useRef<number>(0);
  const hasAutoStartedDemoRef = useRef<boolean>(false);
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const voiceClipsRef = useRef<VoiceClipsMap>(voiceClips);
  voiceClipsRef.current = voiceClips;
  const displayName = studentName?.trim() || 'البطل';
  const heroAvatar = getHeroAvatarById(kidRewards?.avatarId ?? 'lion');

  const triggerFloatingReward = useCallback((text: string) => {
    if (floatRewardTimerRef.current !== null) {
      window.clearTimeout(floatRewardTimerRef.current);
    }
    setFloatingReward({ id: Date.now(), text });
    floatRewardTimerRef.current = window.setTimeout(() => {
      setFloatingReward(null);
      floatRewardTimerRef.current = null;
    }, 950);
  }, []);

  const awardKidStars = useCallback(
    (
      starsDelta: number,
      opts?: { nextCombo?: number; foundPrime?: boolean; wonMission?: boolean }
    ) => {
      onUpdateKidRewards?.((prev) => ({
        ...prev,
        stars: prev.stars + starsDelta,
        bestCombo:
          typeof opts?.nextCombo === 'number'
            ? Math.max(prev.bestCombo, opts.nextCombo)
            : prev.bestCombo,
        primesFound: opts?.foundPrime ? prev.primesFound + 1 : prev.primesFound,
        missionsWon: opts?.wonMission ? prev.missionsWon + 1 : prev.missionsWon,
      }));
    },
    [onUpdateKidRewards]
  );

  const plan = useMemo(() => buildSimulationPlan(testedNumber), [testedNumber]);

  const recordedClipsCount = useMemo(
    () =>
      Object.values(voiceClips).filter((c) => Boolean(c?.audioDataUrl)).length,
    [voiceClips]
  );

  const hasDemoTeacherVoice = useMemo(
    () =>
      Boolean(
        voiceClips.demo_intro?.audioDataUrl ||
          voiceClips.demo_gate_2?.audioDataUrl ||
          voiceClips.demo_gate_3?.audioDataUrl ||
          voiceClips.demo_gate_5?.audioDataUrl ||
          voiceClips.demo_gate_7?.audioDataUrl ||
          voiceClips.demo_outro?.audioDataUrl ||
          voiceClips.secret_2?.audioDataUrl ||
          voiceClips.secret_3?.audioDataUrl ||
          voiceClips.secret_5?.audioDataUrl ||
          voiceClips.secret_7?.audioDataUrl
      ),
    [voiceClips]
  );

  // Preload all 4 optimized gate images + castle image for zero-flicker transitions
  useEffect(() => {
    const urls = [CASTLE_IMG, TEACHER_GUARD_PHOTO, ...Object.values(GATE_IMAGES)];
    urls.forEach((url) => {
      const img = new Image();
      img.src = url;
    });
  }, []);

  const clearAdvanceTimer = useCallback(() => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    if (specialAutoTimerRef.current !== null) {
      window.clearTimeout(specialAutoTimerRef.current);
      specialAutoTimerRef.current = null;
    }
  }, []);

  const cancelDemoMode = useCallback(() => {
    demoSessionRef.current += 1;
    clearAdvanceTimer();
    setIsDemoMode(false);
    setDemoCaption('');
    setDemoCompleted(false);
  }, [clearAdvanceTimer]);

  useEffect(() => {
    return () => {
      demoSessionRef.current += 1;
      clearAdvanceTimer();
      soundEngine.stopSpeaking();
    };
  }, [clearAdvanceTimer]);

  const speakGateQuestion = useCallback(
    (gate: GateEvaluation): boolean => {
      const clipId = gateToQuestionClipId(gate.gate);
      const secretClipId = gateToSecretClipId(gate.gate);
      if (gate.spokenQuestion) {
        return soundEngine.playTeacherVoiceOrSpeak(
          voiceClips[clipId]?.audioDataUrl ??
            voiceClips[secretClipId]?.audioDataUrl,
          gate.spokenQuestion
        );
      }
      return false;
    },
    [voiceClips]
  );

  const speakVerdict = useCallback(
    (targetPlan: SimulationPlan): boolean => {
      if (targetPlan.num === 1) {
        return soundEngine.playTeacherVoiceOrSpeak(
          voiceClips.special_one?.audioDataUrl ??
            voiceClips.verdict_composite?.audioDataUrl,
          targetPlan.spokenVerdict
        );
      }
      if (targetPlan.num === 2) {
        return soundEngine.playTeacherVoiceOrSpeak(
          voiceClips.special_two?.audioDataUrl ??
            voiceClips.verdict_prime?.audioDataUrl,
          targetPlan.spokenVerdict
        );
      }
      const clipId: VoiceClipId =
        targetPlan.specialNeither || !targetPlan.isPrime
          ? 'verdict_composite'
          : 'verdict_prime';
      const fallbackClipUrl =
        targetPlan.specialNeither || !targetPlan.isPrime
          ? voiceClips.alarm_wrong?.audioDataUrl
          : voiceClips.praise_correct?.audioDataUrl;
      return soundEngine.playTeacherVoiceOrSpeak(
        voiceClips[clipId]?.audioDataUrl ?? fallbackClipUrl,
        targetPlan.spokenVerdict
      );
    },
    [voiceClips]
  );

  const speakGuardSecret = useCallback(
    (gate: GateEvaluation) => {
      const secretClipId = gateToSecretClipId(gate.gate);
      const demoClipId = gateToDemoClipId(gate.gate);
      const questionClipId = gateToQuestionClipId(gate.gate);
      setSpeakingSecret(true);
      soundEngine.playTeacherVoiceOrSpeak(
        voiceClips[secretClipId]?.audioDataUrl ??
          voiceClips[demoClipId]?.audioDataUrl ??
          voiceClips[questionClipId]?.audioDataUrl,
        gate.secretSpoken,
        () => setSpeakingSecret(false)
      );
    },
    [voiceClips]
  );

  const startNumberGame = useCallback(
    (num: number, shouldSpeak = true) => {
      cancelDemoMode();
      soundEngine.stopSpeaking();
      const nextPlan = buildSimulationPlan(num);

      setTestedNumber(num);
      setInputSyncToken((t) => t + 1);
      setInputError('');
      setSelectedChoice(null);
      setStageFeedback(null);
      setAlarmPulse(false);
      setFinalVerdictChoice(null);
      setFinalVerdictHint(null);

      if (num <= 1) {
        setFinalVerdictSolved(true);
        setStageIndex(4);
        const played = shouldSpeak
          ? soundEngine.playTeacherVoiceOrSpeak(
              num === 1
                ? (voiceClips.special_one?.audioDataUrl ??
                    voiceClips.verdict_composite?.audioDataUrl)
                : voiceClips.verdict_composite?.audioDataUrl,
              nextPlan.spokenVerdict
            )
          : false;
        if (!played) {
          soundEngine.playDetectorCaught();
        }
        return;
      }

      if (num === 2) {
        setFinalVerdictSolved(true);
        setStageIndex(4);
        setConfettiActive(true);
        const played = shouldSpeak
          ? soundEngine.playTeacherVoiceOrSpeak(
              voiceClips.special_two?.audioDataUrl ??
                voiceClips.verdict_prime?.audioDataUrl,
              nextPlan.spokenVerdict
            )
          : false;
        if (!played) {
          soundEngine.playDetectorPrime();
        }
        return;
      }

      // Always start strictly at Stage 1: Gate (2) in interactive step-by-step mode
      setFinalVerdictSolved(false);
      setStageIndex(0);
      soundEngine.playClick();
      if (shouldSpeak && nextPlan.gates[0]) {
        const g = nextPlan.gates[0];
        const clipId = gateToQuestionClipId(g.gate);
        const secretClipId = gateToSecretClipId(g.gate);
        soundEngine.playTeacherVoiceOrSpeak(
          voiceClips[clipId]?.audioDataUrl ??
            voiceClips[secretClipId]?.audioDataUrl,
          g.spokenQuestion
        );
      }
    },
    [cancelDemoMode, voiceClips]
  );

  const startAdventureMission = useCallback(() => {
    const newMission = buildAdventureMission();
    setPlayMode('adventure');
    setMobileKeypadOpen(false);
    setMissionNumbers(newMission);
    setMissionRoundIndex(0);
    setMissionHearts(3);
    setMissionStarsEarned(0);
    setMissionStatus('playing');
    setCorrectStreak(0);
    soundEngine.playGateUnlock();
    startNumberGame(newMission[0], true);
  }, [startNumberGame]);

  const advanceAdventureRound = useCallback(() => {
    const nextIdx = missionRoundIndex + 1;
    if (nextIdx >= missionNumbers.length) return;
    setMissionRoundIndex(nextIdx);
    soundEngine.playGateUnlock();
    startNumberGame(missionNumbers[nextIdx], true);
  }, [missionNumbers, missionRoundIndex, startNumberGame]);

  const startGuidedDemo = useCallback(
    (avoidNum?: number) => {
      clearAdvanceTimer();
      soundEngine.stopSpeaking();
      const sessionId = ++demoSessionRef.current;

      const candidates =
        typeof avoidNum === 'number'
          ? DEMO_POOL.filter((n) => n !== avoidNum)
          : DEMO_POOL;
      const demoNum =
        candidates[Math.floor(Math.random() * candidates.length)] ?? 17;
      const demoPlan = buildSimulationPlan(demoNum);

      setIsDemoMode(true);
      setDemoCompleted(false);
      setTestedNumber(demoNum);
      setInputSyncToken((t) => t + 1);
      setInputError('');
      setSelectedChoice(null);
      setStageFeedback(null);
      setAlarmPulse(false);
      setStageIndex(0);

      const introCaption = `تابع المثال العشوائي (${demoNum}) لتتعرف على طريقة اللعب في كل بوابة!`;
      setDemoCaption(introCaption);

      const runDemoGate = (gateIdx: number) => {
        if (demoSessionRef.current !== sessionId) return;
        const gate = demoPlan.gates[gateIdx];
        if (!gate) return;

        setStageIndex(gateIdx);
        setSelectedChoice(null);
        setStageFeedback(null);

        const script = buildDemoGateScript(demoNum, gate);
        setDemoCaption(script.inspectCaption);

        const latestClips = voiceClipsRef.current;
        const gateDemoClipUrl =
          latestClips[gateToDemoClipId(gate.gate)]?.audioDataUrl;
        const gateSecretClipUrl =
          latestClips[gateToSecretClipId(gate.gate)]?.audioDataUrl;
        const gateQuestionClipUrl =
          latestClips[gateToQuestionClipId(gate.gate)]?.audioDataUrl;
        const inspectTeacherAudio =
          gateDemoClipUrl ?? gateSecretClipUrl ?? gateQuestionClipUrl;

        // Step A: Explain the gate's rule completely (in Ustad Mujtaba's recorded voice if available!)
        soundEngine.playTeacherVoiceOrSpeak(
          inspectTeacherAudio,
          script.inspectSpeech,
          () => {
            if (demoSessionRef.current !== sessionId) return;

            advanceTimerRef.current = window.setTimeout(() => {
              if (demoSessionRef.current !== sessionId) return;

              // Step B: Automatically tick the correct Yes/No checkbox and explain why
              const correctChoice: 'yes' | 'no' = gate.yesMeansCorrect
                ? 'yes'
                : 'no';
              setSelectedChoice(correctChoice);
              soundEngine.playCorrect();

              const willFinishNow =
                gate.outcome === 'catch' ||
                gate.outcome === 'hero' ||
                gateIdx === 3;
              const nextGate = !willFinishNow
                ? demoPlan.gates[gateIdx + 1]
                : null;

              setStageFeedback({
                type: 'correct',
                title: `شرح المثال · اخترنا «${correctChoice === 'yes' ? 'نعم' : 'لا'}»`,
                detail: gate.reason,
                spokenDetail: script.decisionSpeech,
                nextHint: willFinishNow
                  ? 'بعد اكتمال الشرح ستظهر النتيجة النهائية للمثال...'
                  : `بعد اكتمال الشرح ننتقل تلقائياً إلى بوابة الحارس (${nextGate?.gate})...`,
              });
              setDemoCaption(gate.reason);

              const advanceAfterDecision = () => {
                if (demoSessionRef.current !== sessionId) return;

                advanceTimerRef.current = window.setTimeout(() => {
                  if (demoSessionRef.current !== sessionId) return;

                  if (willFinishNow) {
                    setSelectedChoice(null);
                    setStageFeedback(null);
                    setFinalVerdictSolved(true);
                    setStageIndex(4);
                    if (demoPlan.isPrime) {
                      soundEngine.playDetectorPrime();
                    } else {
                      soundEngine.playDetectorCaught();
                    }
                    setDemoCaption(
                      `انتهى المثال التوضيحي للعدد (${demoNum})! الآن دورك يا ${displayName} لتلعب بنفسك.`
                    );

                    const finishSpeech = `${demoPlan.spokenVerdict} رائع يا ${displayName}! الآن عرفت كيف تلعب، كوّن أي رقم في خانات الآحاد والعشرات والمئات والآلاف وابدأ التحدي بنفسك!`;
                    const clipsAtEnd = voiceClipsRef.current;
                    const outroTeacherAudio =
                      clipsAtEnd.demo_outro?.audioDataUrl ??
                      (demoPlan.isPrime
                        ? clipsAtEnd.verdict_prime?.audioDataUrl
                        : clipsAtEnd.verdict_composite?.audioDataUrl);

                    soundEngine.playTeacherVoiceOrSpeak(
                      outroTeacherAudio,
                      finishSpeech,
                      () => {
                        if (demoSessionRef.current !== sessionId) return;
                        setDemoCompleted(true);
                      }
                    );
                  } else {
                    runDemoGate(gateIdx + 1);
                  }
                }, 750);
              };

              const decisionClips = voiceClipsRef.current;
              const praiseAudio = decisionClips.praise_correct?.audioDataUrl;

              if (praiseAudio) {
                soundEngine.playAudioDataUrl(praiseAudio, advanceAfterDecision);
              } else if (inspectTeacherAudio) {
                advanceTimerRef.current = window.setTimeout(
                  advanceAfterDecision,
                  1200
                );
              } else {
                soundEngine.playTeacherVoiceOrSpeak(
                  undefined,
                  script.decisionSpeech,
                  advanceAfterDecision
                );
              }
            }, 500);
          }
        );
      };

      const introSpeech = `أهلاً بك يا ${displayName}! تابع المثال لتتعرف على اللعبة. اخترنا لك الرقم العشوائي ${demoNum} ووضعناه في خانات الآحاد والعشرات والمئات والآلاف. هيا نبدأ من بوابة الحارس اثنان!`;
      const introAudio =
        voiceClipsRef.current.demo_intro?.audioDataUrl ??
        voiceClipsRef.current.home_welcome?.audioDataUrl;
      soundEngine.playTeacherVoiceOrSpeak(introAudio, introSpeech, () => {
        if (demoSessionRef.current !== sessionId) return;
        advanceTimerRef.current = window.setTimeout(() => {
          runDemoGate(0);
        }, 550);
      });
    },
    [clearAdvanceTimer, displayName]
  );

  // Start immediately in interactive step-by-step mode at Gate (2) so the student answers Yes/No right away!
  useEffect(() => {
    if (hasAutoStartedDemoRef.current) return;
    if (typeof externalNumber === 'number' && !Number.isNaN(externalNumber)) {
      hasAutoStartedDemoRef.current = true;
      return;
    }
    hasAutoStartedDemoRef.current = true;
    const t = window.setTimeout(() => {
      const firstGate = buildSimulationPlan(17).gates[0];
      if (firstGate) {
        speakGateQuestion(firstGate);
      }
    }, 280);
    return () => window.clearTimeout(t);
  }, [externalNumber, speakGateQuestion]);

  // React to external example clicks from summary cards
  useEffect(() => {
    if (typeof externalNumber === 'number' && !Number.isNaN(externalNumber)) {
      startNumberGame(externalNumber, true);
    }
  }, [externalNumber, startNumberGame]);

  const handlePlaceValueSubmit = (num: number) => {
    if (!Number.isSafeInteger(num) || num < 0 || num > 9999) {
      setInputError('يرجى تكوين عدد صحيح من خانات الآحاد والعشرات والمئات والآلاف.');
      return;
    }
    setMobileKeypadOpen(false);
    startNumberGame(num, true);
  };

  const handleCheckChoice = (choice: 'yes' | 'no') => {
    if (stageIndex < 0 || stageIndex > 3 || plan.specialNeither) return;
    if (stageFeedback?.type === 'correct') return; // already advancing automatically!

    const currentGate = plan.gates[stageIndex];
    const studentPickedYes = choice === 'yes';
    const isCorrect = studentPickedYes === currentGate.yesMeansCorrect;

    setSelectedChoice(choice);

    if (isCorrect) {
      setAlarmPulse(false);
      const nextStreak = correctStreak + 1;
      setCorrectStreak(nextStreak);
      const stepStars = nextStreak >= 3 ? 10 : 5;
      awardKidStars(stepStars, { nextCombo: nextStreak });
      if (playMode === 'adventure') {
        setMissionStarsEarned((s) => s + stepStars);
      }
      triggerFloatingReward(
        nextStreak >= 3 ? `+${stepStars} ⭐ 🔥×${nextStreak}` : `+${stepStars} ⭐`
      );

      const willFinishNow =
        currentGate.outcome === 'catch' ||
        currentGate.outcome === 'hero' ||
        stageIndex === 3;

      const nextGate = !willFinishNow ? plan.gates[stageIndex + 1] : null;
      const nextHint = willFinishNow
        ? 'الآن: أولي أم غير أولي؟'
        : `← بوابة (${nextGate?.gate})`;

      const praiseTitle = `✓ أحسنت يا ${displayName}!`;
      setStageFeedback({
        type: 'correct',
        title: praiseTitle,
        detail: currentGate.reason,
        spokenDetail: `${praiseTitle}. ${currentGate.reason}`,
        nextHint,
      });

      // Wait until Teacher Mujtaba's praise clip finishes completely, then pause briefly and auto-advance!
      clearAdvanceTimer();
      const playedPraise = soundEngine.playTeacherVoiceOrSpeak(
        voiceClips.praise_correct?.audioDataUrl,
        `${praiseTitle}! ${currentGate.reason}`,
        () => {
          clearAdvanceTimer();
          advanceTimerRef.current = window.setTimeout(() => {
            setSelectedChoice(null);
            setStageFeedback(null);

            if (willFinishNow) {
              // Ask the student the interactive final classification question in Ustad Mujtaba's voice!
              setFinalVerdictSolved(false);
              setFinalVerdictChoice(null);
              setFinalVerdictHint(null);
              setStageIndex(4);
              const askFinalSpeech =
                plan.caughtAtGateIndex !== null
                  ? `الآن قرارك الأخير يا ${displayName}! لقد أمسك به الحارس ${plan.gates[plan.caughtAtGateIndex].gate}. بناءً على ذلك، هل العدد ${plan.num} عدد أولي أم غير أولي؟`
                  : `الآن قرارك الأخير يا ${displayName}! لقد اجتاز العدد ${plan.num} جميع الحراس الأربعة بنجاح. بناءً على ذلك، هل العدد ${plan.num} عدد أولي أم غير أولي؟`;
              const playedFinalQ = soundEngine.playTeacherVoiceOrSpeak(
                voiceClipsRef.current.final_question?.audioDataUrl ??
                  voiceClipsRef.current.demo_outro?.audioDataUrl,
                askFinalSpeech
              );
              if (!playedFinalQ) {
                soundEngine.playGateUnlock();
              }
            } else {
              const nextIdx = stageIndex + 1;
              setStageIndex(nextIdx);
              const playedNextQ = plan.gates[nextIdx]
                ? speakGateQuestion(plan.gates[nextIdx])
                : false;
              if (!playedNextQ) {
                soundEngine.playGateUnlock();
              }
            }
          }, 550);
        }
      );
      if (!playedPraise) {
        if (nextStreak >= 3 && nextStreak % 3 === 0) {
          soundEngine.playComboUp();
        } else {
          soundEngine.playCorrect();
        }
      }
    } else {
      // WRONG CHOICE -> Teacher Mujtaba's alarm voice (+ lose 1 heart in Adventure Mode)
      setAlarmPulse(true);
      setCorrectStreak(0);
      window.setTimeout(() => setAlarmPulse(false), 850);

      if (playMode === 'adventure') {
        setMissionHearts((prev) => {
          const next = Math.max(0, prev - 1);
          if (next === 0) {
            setMissionStatus('lost');
          }
          return next;
        });
      }

      setStageFeedback({
        type: 'alarm',
        title: currentGate.wrongFeedbackTitle,
        detail: currentGate.reason,
        spokenDetail: currentGate.wrongFeedbackSpoken,
      });

      const playedAlarm = soundEngine.playTeacherVoiceOrSpeak(
        voiceClips.alarm_wrong?.audioDataUrl,
        currentGate.wrongFeedbackSpoken
      );
      if (!playedAlarm) {
        soundEngine.playAlarmWarning();
      }
    }
  };

  const handleFinalVerdictChoice = (choice: 'prime' | 'composite') => {
    if (finalVerdictSolved) return;
    setFinalVerdictChoice(choice);
    const isCorrect =
      (choice === 'prime' && plan.isPrime) ||
      (choice === 'composite' && !plan.isPrime);

    if (isCorrect) {
      setFinalVerdictHint(null);
      setFinalVerdictSolved(true);
      const nextStreak = correctStreak + 1;
      setCorrectStreak(nextStreak);

      const roundBonus = plan.isPrime ? 25 : 15;
      const isLastAdventureRound =
        playMode === 'adventure' &&
        missionRoundIndex === missionNumbers.length - 1;
      const missionBonus = isLastAdventureRound ? 40 : 0;
      const totalEarned = roundBonus + missionBonus;

      awardKidStars(totalEarned, {
        nextCombo: nextStreak,
        foundPrime: plan.isPrime,
        wonMission: isLastAdventureRound,
      });

      if (playMode === 'adventure') {
        setMissionStarsEarned((s) => s + totalEarned);
      }

      if (isLastAdventureRound) {
        setMissionStatus('won');
        setConfettiActive(true);
        triggerFloatingReward(`🏆 مهمة مكتملة! +${totalEarned} ⭐`);
        const playedRoyal = soundEngine.playTeacherVoiceOrSpeak(
          voiceClips.royal_victory?.audioDataUrl ??
            voiceClips.quiz_pass?.audioDataUrl ??
            voiceClips.verdict_prime?.audioDataUrl ??
            voiceClips.praise_correct?.audioDataUrl,
          plan.spokenVerdict
        );
        if (!playedRoyal) {
          soundEngine.playMissionWin();
        }
      } else if (plan.isPrime) {
        setConfettiActive(true);
        triggerFloatingReward(`👑 عدد أولي! +${roundBonus} ⭐`);
        const played = speakVerdict(plan);
        if (!played) {
          soundEngine.playDetectorPrime();
        }
      } else {
        triggerFloatingReward(`✓ أحسنت! +${roundBonus} ⭐`);
        const played = speakVerdict(plan);
        if (!played) {
          soundEngine.playStarCollect();
        }
      }
    } else {
      setCorrectStreak(0);
      if (playMode === 'adventure') {
        setMissionHearts((prev) => {
          const next = Math.max(0, prev - 1);
          if (next === 0) {
            setMissionStatus('lost');
          }
          return next;
        });
      }
      const hintText = plan.isPrime
        ? `هرب (${plan.num}) من كل الحراس ← اختر «نعم — أولي»!`
        : plan.caughtAtGateIndex !== null
          ? `أمسكه الحارس (${plan.gates[plan.caughtAtGateIndex].gate}) ← اختر «لا — غير أولي»!`
          : `يقبل ÷ ${plan.extraDivisor} ← اختر «لا — غير أولي»!`;
      setFinalVerdictHint(hintText);
      const playedAlarm = soundEngine.playTeacherVoiceOrSpeak(
        voiceClips.alarm_wrong?.audioDataUrl,
        hintText
      );
      if (!playedAlarm) {
        soundEngine.playAlarmWarning();
      }
    }
  };

  const pickRandomNumber = () => {
    const candidates = PRACTICE_POOL.filter((x) => x !== testedNumber);
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    startNumberGame(chosen, true);
  };

  const speakHowToPlay = () => {
    soundEngine.playTeacherVoiceOrSpeak(
      voiceClips.demo_intro?.audioDataUrl ??
        voiceClips.home_welcome?.audioDataUrl,
      `أهلاً بك يا ${displayName}! كوّن أي رقم تريد اختباره بوضع الأرقام في خانات الآحاد والعشرات والمئات والآلاف فوق، ثم اضغط معرفة العدد الأولي، واختر نعم أو لا أمام بوابة الحارس اثنان، وبمجرد أن تهرب منه ستظهر لك بوابة ثلاثة ثم خمسة ثم سبعة تلقائياً واحدة تلو الأخرى حتى تعرف هل العدد أولي أم لا!`
    );
  };

  const activeGate =
    stageIndex >= 0 && stageIndex <= 3 && !plan.specialNeither
      ? plan.gates[stageIndex]
      : null;

  const questDigits = useMemo(
    () => numberToPlaceDigits(testedNumber),
    [testedNumber]
  );

  return (
    <section
      ref={stageContainerRef}
      className="book-page relative flex flex-1 min-h-0 flex-col overflow-hidden rounded-xl pr-3 sm:pr-6"
    >
      <RosesConfettiOverlay
        active={confettiActive}
        durationMs={2600}
        onComplete={() => setConfettiActive(false)}
      />
      {/* ==================== ADAPTIVE SINGLE-WINDOW GAME CONTROL BAR ==================== */}
      <div className="shrink-0 border-b border-stone-300/80 bg-[#F7F1E3]/85 px-2 py-1 sm:px-3.5 sm:py-1.5">
        {/* Ultra-Slim Single-Row Header: Mode Switcher + Rewards + Controls */}
        <div className="mb-1 flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1 min-w-0">
            {/* Play Mode Switcher: Explore vs Adventure Mission */}
            <div className="flex items-center rounded-xl border border-slate-200 bg-slate-100/90 p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (playMode !== 'explore') {
                    soundEngine.playClick();
                    setPlayMode('explore');
                  }
                }}
                className={`inline-flex h-6 items-center gap-1 rounded-lg px-2 text-[11px] font-black transition whitespace-nowrap ${
                  playMode === 'explore'
                    ? 'bg-sky-700 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Sparkles className="h-3 w-3 shrink-0" />
                <span>اكتشف</span>
              </button>
              <button
                type="button"
                onClick={startAdventureMission}
                className={`inline-flex h-6 items-center gap-1 rounded-lg px-2 text-[11px] font-black transition whitespace-nowrap ${
                  playMode === 'adventure'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Zap className="h-3 w-3 fill-current shrink-0" />
                <span>مغامرة</span>
              </button>
            </div>

            {/* Live Hero Stars & Combo Streak */}
            <span className="inline-flex h-6 items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-1.5 text-[11px] font-black text-amber-950 tabular-nums shrink-0">
              <span>{heroAvatar.emoji}</span>
              <Star className="h-3 w-3 fill-amber-500 text-amber-600" />
              <span>{kidRewards?.stars ?? 0}</span>
            </span>

            {correctStreak >= 2 && (
              <span className="kid-pop inline-flex h-6 items-center gap-0.5 rounded-lg border border-orange-300 bg-orange-50 px-1.5 text-[11px] font-black text-orange-800 tabular-nums shrink-0">
                <Flame className="h-3 w-3 fill-orange-500 text-orange-600" />
                <span>×{correctStreak}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {playMode === 'explore' && (
              <button
                type="button"
                onClick={() => {
                  setMobileKeypadOpen((o) => !o);
                  soundEngine.playClick();
                }}
                aria-expanded={mobileKeypadOpen}
                className="inline-flex h-7 items-center gap-0.5 rounded-lg border border-slate-300 bg-white px-2 text-[11px] font-extrabold text-slate-700 active:scale-95 whitespace-nowrap"
              >
                <span>أمثلة</span>
                {mobileKeypadOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setMobileKeypadOpen(false);
                if (playMode === 'adventure') {
                  setPlayMode('explore');
                }
                startGuidedDemo(testedNumber);
              }}
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2 text-[11px] font-extrabold text-emerald-900 active:scale-95 whitespace-nowrap"
            >
              <Play className="h-3 w-3 fill-current text-emerald-700" />
              <span>مثال</span>
            </button>

            <button
              type="button"
              onClick={speakHowToPlay}
              aria-label="طريقة اللعب"
              className="hidden h-7 items-center gap-1 rounded-lg border border-sky-300 bg-white px-2 text-[11px] font-extrabold text-sky-900 transition hover:bg-sky-50 sm:inline-flex whitespace-nowrap"
            >
              <Volume2 className="h-3.5 w-3.5 text-sky-700" />
              <span>اسمع</span>
            </button>

            <button
              type="button"
              onClick={onOpenVoiceStudio}
              aria-label="تسجيل صوت أ. مجتبى"
              className="inline-flex h-7 items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 text-[11px] font-extrabold text-amber-950 active:scale-95 shrink-0"
            >
              <Mic className="h-3.5 w-3.5 text-amber-700" />
              <span className="hidden md:inline">
                صوت أ. مجتبى ({recordedClipsCount}/{TOTAL_VOICE_SLOTS})
              </span>
            </button>
          </div>
        </div>

        {/* EXPLORE MODE: Always-Visible Giant 4-Box Place-Value Number Entry */}
        {playMode === 'explore' ? (
          <div>
            <PlaceValueNumberInput
              compact
              value={testedNumber}
              syncToken={inputSyncToken}
              onChangeNumber={(nextNumber) => {
                if (inputError) setInputError('');
                if (specialAutoTimerRef.current !== null) {
                  window.clearTimeout(specialAutoTimerRef.current);
                  specialAutoTimerRef.current = null;
                }
                if (nextNumber === 1 || nextNumber === 2) {
                  specialAutoTimerRef.current = window.setTimeout(() => {
                    specialAutoTimerRef.current = null;
                    startNumberGame(nextNumber, true);
                  }, 900);
                }
              }}
              onSubmitNumber={handlePlaceValueSubmit}
              highlightOnes={activeGate?.gate === 2 || activeGate?.gate === 5}
              highlightAllDigits={activeGate?.gate === 3}
              submitLabel="معرفة العدد الأولي"
              submitIcon={<Play className="h-4 w-4 fill-current" />}
              errorText={inputError}
              extraAction={
                <button
                  type="button"
                  onClick={() => {
                    setMobileKeypadOpen(false);
                    pickRandomNumber();
                  }}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 text-xs font-extrabold text-emerald-900 transition hover:bg-emerald-100 active:scale-95 sm:min-h-[52px] sm:rounded-2xl sm:px-3 whitespace-nowrap shrink-0"
                >
                  <Dices className="h-4 w-4 text-emerald-700" />
                  <span>حظك!</span>
                </button>
              }
            />

            {/* Quick-Try Single-Line Strip (Toggleable via "أمثلة" to preserve zero-scroll height!) */}
            {mobileKeypadOpen && (
              <div className="no-scrollbar mt-1 flex items-center gap-1 overflow-x-auto pb-0.5">
                <span className="text-[11px] font-bold text-slate-500 shrink-0">
                  جرّب:
                </span>
                {QUICK_TEST_NUMBERS.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => {
                      setMobileKeypadOpen(false);
                      startNumberGame(item.value, true);
                    }}
                    className={`h-7 rounded-lg border px-2.5 text-xs font-extrabold transition tabular-nums shrink-0 ${
                      testedNumber === item.value
                        ? 'border-sky-600 bg-sky-700 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300 hover:bg-sky-50'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* ADVENTURE MISSION MODE: Compact Place-Value Challenge HUD (Zero Scroll Height!) */
          <div className="flex flex-col gap-1 lg:flex-row lg:items-center lg:justify-between lg:gap-2">
            {/* Read-only Giant Place-Value Boxes showing Mission Number */}
            <div className="grid flex-1 grid-cols-4 gap-1 sm:gap-1.5">
              {[
                {
                  key: 'ones',
                  label: 'خانة الآحاد',
                  val: questDigits.ones || '0',
                  header: 'bg-sky-700 text-white',
                  focus: activeGate?.gate === 2 || activeGate?.gate === 5,
                },
                {
                  key: 'tens',
                  label: 'خانة العشرات',
                  val: questDigits.tens || '—',
                  header: 'bg-amber-600 text-white',
                  focus: activeGate?.gate === 3 && questDigits.tens !== '',
                },
                {
                  key: 'hundreds',
                  label: 'خانة المئات',
                  val: questDigits.hundreds || '—',
                  header: 'bg-emerald-700 text-white',
                  focus: activeGate?.gate === 3 && questDigits.hundreds !== '',
                },
                {
                  key: 'thousands',
                  label: 'خانة الآلاف',
                  val: questDigits.thousands || '—',
                  header: 'bg-rose-700 text-white',
                  focus: activeGate?.gate === 3 && questDigits.thousands !== '',
                },
              ].map((col) => (
                <div
                  key={col.key}
                  className={`flex flex-col overflow-hidden rounded-xl border-2 bg-white transition ${
                    col.focus
                      ? 'border-sky-600 ring-2 ring-sky-400/40'
                      : 'border-slate-200'
                  }`}
                >
                  <div className={`px-1 py-0.5 text-center ${col.header}`}>
                    <span className="text-[10px] font-extrabold whitespace-nowrap sm:text-xs">
                      {col.label}
                    </span>
                  </div>
                  <div className="flex h-10 items-center justify-center bg-slate-50/50 text-2xl font-black text-slate-900 tabular-nums sm:h-12 sm:text-3xl">
                    {col.val}
                  </div>
                </div>
              ))}
            </div>

            {/* Quest Round + Hearts + Restart */}
            <div className="flex items-center justify-between gap-1.5 rounded-xl border-2 border-amber-300 bg-amber-50/85 px-2.5 py-1.5 shrink-0 sm:px-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2 py-0.5 text-xs font-black text-white tabular-nums">
                  <Zap className="h-3.5 w-3.5 fill-current" />
                  <span>
                    جولة {missionRoundIndex + 1}/{missionNumbers.length}
                  </span>
                </span>
                <div
                  className="flex items-center gap-0.5"
                  aria-label={`القلوب المتبقية: ${missionHearts}`}
                >
                  {[0, 1, 2].map((idx) => (
                    <Heart
                      key={idx}
                      className={`h-4 w-4 sm:h-5 sm:w-5 transition-transform ${
                        idx < missionHearts
                          ? 'fill-rose-500 text-rose-600 scale-100'
                          : 'fill-slate-200 text-slate-300 scale-90'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-base font-black text-slate-900 tabular-nums sm:text-xl">
                  ({testedNumber})
                </span>
                <button
                  type="button"
                  onClick={startAdventureMission}
                  title="مهمة جديدة"
                  aria-label="مهمة جديدة"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-amber-300 bg-white text-amber-900 transition hover:bg-amber-100 active:scale-95"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Slim 1-Line Guided Demo Strip (when Demo Mode active) */}
        {isDemoMode && (
          <div className="mt-1 flex items-center justify-between gap-1.5 rounded-xl border border-sky-300 bg-sky-50/95 px-2 py-1">
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              <img
                src={TEACHER_GUARD_PHOTO}
                alt={`الأستاذ ${TEACHER_DISPLAY_NAME}`}
                className="h-5 w-5 shrink-0 rounded-full border border-white bg-white object-cover object-top"
              />
              <p className="truncate text-[11px] font-bold text-sky-950">
                {demoCompleted
                  ? `✓ اكتمل (${testedNumber})`
                  : hasDemoTeacherVoice
                    ? `بصوت أ. مجتبى (${testedNumber})`
                    : `مثال (${testedNumber}): ${demoCaption}`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileKeypadOpen(false);
                pickRandomNumber();
              }}
              className="inline-flex h-6 items-center gap-1 rounded-lg bg-emerald-600 px-2 text-[11px] font-extrabold text-white shrink-0 whitespace-nowrap"
            >
              <Play className="h-3 w-3 fill-current" />
              <span>العب</span>
            </button>
          </div>
        )}
      </div>

      {/* ==================== SLIM HORIZONTAL GAME STAGE PROGRESS BAR (2 -> 3 -> 5 -> 7 -> القصر) ==================== */}
      <div className="shrink-0 border-b border-stone-300/80 bg-[#FAF6EB] px-2 py-1 sm:px-3.5">
        <div className="flex items-center justify-between gap-0.5 sm:gap-1.5">
          {plan.gates.map((g, idx) => {
            const isPast = stageIndex > idx && !plan.specialNeither;
            const isCurrent = stageIndex === idx && !plan.specialNeither;
            const wasCaughtHere = isPast && plan.caughtAtGateIndex === idx;
            const wasHeroHere = isPast && g.outcome === 'hero';
            const wasSkipped =
              stageIndex === 4 &&
              plan.caughtAtGateIndex !== null &&
              idx > plan.caughtAtGateIndex;

            return (
              <React.Fragment key={g.gate}>
                <div
                  className={`flex flex-1 items-center justify-center gap-1 rounded-lg border px-1 py-0.5 text-[11px] font-extrabold transition sm:rounded-xl sm:px-2 sm:py-1 sm:text-xs ${
                    isCurrent
                      ? 'border-sky-600 bg-sky-700 text-white shadow-xs'
                      : wasCaughtHere
                        ? 'border-rose-500 bg-rose-100 text-rose-900'
                        : wasHeroHere
                          ? 'border-amber-400 bg-amber-100 text-amber-950'
                          : isPast && !wasSkipped
                            ? 'border-emerald-500 bg-emerald-100 text-emerald-900'
                            : 'border-slate-200 bg-white text-slate-400'
                  }`}
                >
                  <img
                    src={TEACHER_GUARD_PHOTO}
                    alt={`الحارس ${g.gate}`}
                    className={`h-4 w-4 shrink-0 rounded-full border object-cover object-top ${
                      isCurrent ? 'border-white' : 'border-slate-300'
                    }`}
                  />
                  {isPast && !wasSkipped && !wasCaughtHere ? (
                    <Check className="h-3 w-3 shrink-0 stroke-[3]" />
                  ) : wasCaughtHere ? (
                    <Hand className="h-3 w-3 shrink-0" />
                  ) : null}
                  <span className="tabular-nums">{g.gate}</span>
                </div>
                <ArrowLeft className="h-2.5 w-2.5 shrink-0 text-slate-300 sm:h-3 sm:w-3" />
              </React.Fragment>
            );
          })}

          {/* 5th Node: Palace Result */}
          <div
            className={`flex flex-1 items-center justify-center gap-0.5 rounded-lg border px-1 py-0.5 text-[11px] font-extrabold transition sm:gap-1 sm:rounded-xl sm:px-2 sm:py-1 sm:text-xs ${
              stageIndex === 4
                ? plan.isPrime
                  ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                  : plan.specialNeither
                    ? 'border-amber-500 bg-amber-500 text-white shadow-xs'
                    : 'border-rose-600 bg-rose-600 text-white shadow-xs'
                : 'border-amber-200 bg-amber-50/70 text-amber-800'
            }`}
          >
            <Crown className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden min-[380px]:inline">القصر</span>
          </div>
        </div>
      </div>

      {/* ==================== ACTIVE STAGE VIEWPORT (YES/NO BUTTONS ALWAYS FULLY VISIBLE!) ==================== */}
      <div className="book-math-grid relative flex flex-1 min-h-0 flex-col overflow-y-auto overscroll-contain p-1.5 sm:p-2.5">
        {/* Floating Star / Combo Burst Popup */}
        {floatingReward && (
          <div
            key={floatingReward.id}
            className="kid-float-score pointer-events-none absolute top-4 left-1/2 z-40 -translate-x-1/2 rounded-2xl border-2 border-amber-300 bg-amber-100/95 px-4 py-1.5 text-sm font-black text-amber-950 shadow-lg whitespace-nowrap sm:text-base"
          >
            {floatingReward.text}
          </div>
        )}

        {/* ADVENTURE MODE LOST HEARTS RETRY OVERLAY */}
        {playMode === 'adventure' && missionStatus === 'lost' ? (
          <div className="kid-pop flex flex-1 min-h-0 flex-col items-center justify-center gap-4 rounded-2xl border-2 border-rose-300 bg-rose-50/90 p-5 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-rose-100 text-4xl shadow-xs">
              💔
            </div>
            <div className="space-y-1">
              <h3 className="text-xl font-black text-rose-950 sm:text-2xl">
                انتهت القلوب يا {displayName}!
              </h3>
              <p className="text-sm font-bold text-rose-800">
                جمعت ⭐ {missionStarsEarned} نجمة في هذه المغامرة — حاول مرة أخرى!
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={startAdventureMission}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-amber-600 px-6 py-2.5 text-sm font-black text-white shadow-sm transition hover:bg-amber-700 active:scale-95"
              >
                <RotateCcw className="h-4 w-4" />
                <span>مغامرة جديدة ⚡</span>
              </button>
              <button
                type="button"
                onClick={() => setPlayMode('explore')}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-slate-300 bg-white px-5 py-2.5 text-sm font-extrabold text-slate-800 transition hover:bg-slate-50 active:scale-95"
              >
                <span>استكشف بنفسك</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* ACTIVE GUARD GATE STAGE (1 of 4) */}
            {activeGate && (
              <div
                key={`${testedNumber}-${activeGate.gate}`}
                className={`kid-gate-enter flex flex-1 min-h-fit flex-col rounded-2xl border-2 transition-all duration-200 sm:min-h-0 sm:overflow-hidden ${
                  stageFeedback?.type === 'alarm'
                    ? `border-rose-500 bg-rose-50/60 ring-4 ring-rose-500/20 ${
                        alarmPulse ? 'kid-wiggle' : ''
                      }`
                    : stageFeedback?.type === 'correct'
                      ? 'border-emerald-500 bg-emerald-50/50 ring-4 ring-emerald-500/20'
                      : `${GATE_STYLES[activeGate.gate].border} bg-white`
                }`}
              >
            <div className="flex flex-1 flex-col sm:grid sm:min-h-0 sm:grid-cols-12 sm:items-stretch">
              {/* Illustrated Gate Picture Side (Compact on Mobile so Yes/No Buttons Stay Above the Fold!) */}
              <div className="relative h-[13dvh] min-h-[76px] max-h-[108px] shrink-0 overflow-hidden rounded-t-[14px] bg-slate-100 sm:col-span-5 sm:h-full sm:min-h-0 sm:max-h-none sm:rounded-t-none sm:rounded-r-[14px]">
                {!failedImages[String(activeGate.gate)] ? (
                  <img
                    src={GATE_IMAGES[activeGate.gate]}
                    alt={`صورة ${activeGate.title}`}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedImages((prev) => ({
                        ...prev,
                        [String(activeGate.gate)]: true,
                      }))
                    }
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div
                    className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-br ${GATE_STYLES[activeGate.gate].fallbackGrad} text-white`}
                  >
                    <span className="text-4xl font-extrabold tabular-nums sm:text-5xl">
                      {activeGate.gate}
                    </span>
                  </div>
                )}

                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/80 via-black/40 to-transparent sm:h-24" />

                {/* Big Gate Number Badge */}
                <div
                  className={`absolute top-1.5 right-2 flex h-8 w-8 items-center justify-center rounded-xl border-2 border-white text-base font-black shadow-md tabular-nums sm:top-2 sm:h-10 sm:w-10 sm:text-xl ${GATE_STYLES[activeGate.gate].badgeBg}`}
                >
                  {activeGate.gate}
                </div>

                {/* Tested Number Badge Right on the Gate Scene */}
                <div className="absolute top-1.5 left-2 flex items-center gap-1 rounded-xl border-2 border-white bg-sky-700 px-2 py-0.5 text-white shadow-md sm:top-2 sm:rounded-2xl sm:px-3 sm:py-1">
                  <span className="text-lg font-black leading-none tabular-nums sm:text-3xl">
                    {testedNumber}
                  </span>
                </div>

                {/* Teacher-Guard Medallion at the Gate */}
                <div className="absolute inset-x-2 bottom-1.5 flex items-end justify-between gap-2 sm:bottom-2">
                  <div className="flex items-center gap-2">
                    <div className="relative shrink-0">
                      <img
                        src={TEACHER_GUARD_PHOTO}
                        alt={`أ. ${TEACHER_DISPLAY_NAME}`}
                        className={`h-9 w-9 rounded-full border-2 border-white bg-white object-cover object-top shadow-md sm:h-16 sm:w-16 ${
                          speakingSecret ? 'ring-4 ring-amber-300/80' : ''
                        }`}
                      />
                      <span
                        className={`absolute -bottom-1 -left-1 flex h-4 w-4 items-center justify-center rounded-full border-2 border-white text-[9px] font-black shadow-md tabular-nums sm:h-6 sm:w-6 sm:text-xs ${GATE_STYLES[activeGate.gate].badgeBg}`}
                      >
                        {activeGate.gate}
                      </span>
                    </div>
                    <p className="text-xs font-black text-white drop-shadow-xs sm:text-base">
                      {activeGate.title} · {activeGate.stepNumber}/4
                    </p>
                  </div>
                </div>
              </div>

              {/* Interactive Kids Panel: Spotlight + Question + ALWAYS-VISIBLE GIANT YES/NO + Feedback/Secret */}
              <div className="flex flex-1 flex-col justify-start gap-2 p-2 sm:col-span-7 sm:min-h-0 sm:justify-center sm:gap-3 sm:overflow-y-auto sm:p-4">
                {/* 1. Place-Value Focus Chip */}
                <div
                  className={`flex shrink-0 items-center justify-between gap-2 rounded-xl border-2 px-2.5 py-1 sm:px-3 sm:py-1.5 ${GATE_STYLES[activeGate.gate].secretBg}`}
                >
                  <span className="text-xs font-black sm:text-sm">
                    {activeGate.focusLabel}:
                  </span>
                  <span className="inline-flex min-w-[36px] items-center justify-center rounded-lg border border-white bg-white px-2 py-0.5 text-base font-black text-slate-950 shadow-xs tabular-nums sm:text-2xl">
                    {activeGate.focusValue}
                  </span>
                </div>

                {/* 2. Short Kid-Friendly Question + Replay Ustad Mujtaba Voice */}
                <div className="flex shrink-0 items-center justify-between gap-2">
                  <h3 className="text-sm font-black leading-snug text-slate-900 sm:text-xl lg:text-2xl">
                    {activeGate.cardQuestion}
                  </h3>
                  <button
                    type="button"
                    disabled={stageFeedback?.type === 'correct'}
                    onClick={() => speakGateQuestion(activeGate)}
                    aria-label="اسمع السؤال بصوت الأستاذ مجتبى"
                    className="inline-flex h-8 items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-2.5 text-xs font-extrabold text-sky-900 transition hover:bg-sky-100 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Volume2 className="h-4 w-4 text-sky-700" />
                    <span>اسمع</span>
                  </button>
                </div>

                {/* 3. GIANT ALWAYS-VISIBLE YES / NO BUTTONS */}
                <div
                  role="radiogroup"
                  aria-label={activeGate.cardQuestion}
                  className="grid shrink-0 grid-cols-2 gap-2 sm:gap-3"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={selectedChoice === 'yes'}
                    disabled={stageFeedback?.type === 'correct' || isDemoMode}
                    onClick={() => handleCheckChoice('yes')}
                    className={`flex min-h-[54px] items-center justify-center gap-2 rounded-2xl border-2 px-3 py-2 text-xl font-black shadow-xs transition active:scale-[0.98] sm:min-h-[72px] sm:text-3xl ${
                      selectedChoice === 'yes' &&
                      stageFeedback?.type === 'correct'
                        ? activeGate.outcome === 'catch'
                          ? 'border-rose-600 bg-rose-600 text-white shadow-md'
                          : 'border-emerald-600 bg-emerald-600 text-white shadow-md'
                        : selectedChoice === 'yes' &&
                            stageFeedback?.type === 'alarm'
                          ? 'border-rose-500 bg-rose-100 text-rose-950'
                          : 'border-emerald-400 bg-emerald-50/75 text-emerald-950 hover:border-emerald-600 hover:bg-emerald-100 disabled:opacity-55'
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 sm:h-9 sm:w-9 sm:rounded-xl ${
                        selectedChoice === 'yes' &&
                        stageFeedback?.type === 'correct'
                          ? 'border-white bg-white text-emerald-700'
                          : selectedChoice === 'yes' &&
                              stageFeedback?.type === 'alarm'
                            ? 'border-rose-600 bg-rose-600 text-white'
                            : 'border-emerald-500 bg-white text-transparent'
                      }`}
                    >
                      {selectedChoice === 'yes' &&
                      stageFeedback?.type === 'alarm' ? (
                        <X className="h-4 w-4 stroke-[3] sm:h-5 sm:w-5" />
                      ) : (
                        <Check className="h-4 w-4 stroke-[3] sm:h-5 sm:w-5" />
                      )}
                    </span>
                    <span>نعم</span>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={selectedChoice === 'no'}
                    disabled={stageFeedback?.type === 'correct' || isDemoMode}
                    onClick={() => handleCheckChoice('no')}
                    className={`flex min-h-[54px] items-center justify-center gap-2 rounded-2xl border-2 px-3 py-2 text-xl font-black shadow-xs transition active:scale-[0.98] sm:min-h-[72px] sm:text-3xl ${
                      selectedChoice === 'no' &&
                      stageFeedback?.type === 'correct'
                        ? 'border-emerald-600 bg-emerald-600 text-white shadow-md'
                        : selectedChoice === 'no' &&
                            stageFeedback?.type === 'alarm'
                          ? 'border-rose-500 bg-rose-100 text-rose-950'
                          : 'border-sky-400 bg-sky-50/75 text-sky-950 hover:border-sky-600 hover:bg-sky-100 disabled:opacity-55'
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 sm:h-9 sm:w-9 sm:rounded-xl ${
                        selectedChoice === 'no' &&
                        stageFeedback?.type === 'correct'
                          ? 'border-white bg-white text-emerald-700'
                          : selectedChoice === 'no' &&
                              stageFeedback?.type === 'alarm'
                            ? 'border-rose-600 bg-rose-600 text-white'
                            : 'border-sky-500 bg-white text-transparent'
                      }`}
                    >
                      {selectedChoice === 'no' &&
                      stageFeedback?.type === 'alarm' ? (
                        <X className="h-4 w-4 stroke-[3] sm:h-5 sm:w-5" />
                      ) : (
                        <Check className="h-4 w-4 stroke-[3] sm:h-5 sm:w-5" />
                      )}
                    </span>
                    <span>لا</span>
                  </button>
                </div>

                {/* 4. Compact Bottom Slot: Instant Feedback (when answered) OR 1-Line Guard Secret Bar */}
                {stageFeedback ? (
                  <div
                    role="alert"
                    className={`flex shrink-0 items-center justify-between gap-2 rounded-xl border-2 px-2.5 py-1.5 ${
                      stageFeedback.type === 'alarm'
                        ? 'border-rose-500 bg-rose-100 text-rose-950'
                        : 'border-emerald-400 bg-emerald-100 text-emerald-950'
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-1.5">
                      {stageFeedback.type === 'alarm' ? (
                        <BellRing className="h-4 w-4 shrink-0 text-rose-700" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                      )}
                      <p className="truncate text-xs font-black sm:text-sm">
                        {stageFeedback.title} · {stageFeedback.detail}
                      </p>
                    </div>
                    {stageFeedback.type === 'alarm' && (
                      <button
                        type="button"
                        onClick={() =>
                          soundEngine.playTeacherVoiceOrSpeak(
                            voiceClips.alarm_wrong?.audioDataUrl,
                            stageFeedback.spokenDetail
                          )
                        }
                        className="inline-flex h-7 items-center gap-1 rounded-lg border border-rose-300 bg-white px-2 text-[11px] font-extrabold text-rose-900 shrink-0"
                      >
                        <Volume2 className="h-3.5 w-3.5 text-rose-700" />
                        <span>اسمع</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div
                    className={`flex shrink-0 items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 ${GATE_STYLES[activeGate.gate].secretBg}`}
                  >
                    <p className="truncate text-xs font-extrabold sm:text-sm">
                      {activeGate.secretWritten}
                    </p>
                    <button
                      type="button"
                      onClick={() => speakGuardSecret(activeGate)}
                      aria-label={`استمع إلى ${activeGate.secretHeadline}`}
                      className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[11px] font-extrabold transition active:scale-[0.97] whitespace-nowrap shrink-0 ${
                        speakingSecret
                          ? 'border-sky-600 bg-sky-700 text-white'
                          : GATE_STYLES[activeGate.gate].speakerBtn
                      }`}
                    >
                      <Volume2 className="h-3.5 w-3.5 shrink-0" />
                      <span>{speakingSecret ? '...' : 'سر الحارس'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ==================== FINAL PALACE STAGE: ALWAYS-VISIBLE YES/NO DECISION -> VERDICT ==================== */}
        {stageIndex === 4 && (
          <div
            className={`kid-pop flex flex-1 min-h-fit flex-col rounded-2xl border-2 shadow-sm sm:min-h-0 sm:overflow-hidden ${
              !finalVerdictSolved
                ? 'border-sky-400 bg-sky-50/75 text-slate-900'
                : plan.isPrime
                  ? 'border-emerald-500 bg-emerald-50/90 text-emerald-950'
                  : plan.specialNeither
                    ? 'border-amber-400 bg-amber-50/90 text-amber-950'
                    : 'border-rose-500 bg-rose-50/90 text-rose-950'
            }`}
          >
            <div className="flex flex-1 flex-col sm:grid sm:min-h-0 sm:grid-cols-12 sm:items-stretch">
              <div className="relative h-[13dvh] min-h-[78px] max-h-[112px] shrink-0 overflow-hidden rounded-t-[14px] bg-amber-100 sm:col-span-5 sm:h-full sm:min-h-0 sm:max-h-none sm:rounded-t-none sm:rounded-r-[14px]">
                {!failedImages['castle'] ? (
                  <img
                    src={CASTLE_IMG}
                    alt="قصر الأعداد الأولية"
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, castle: true }))
                    }
                    className={`h-full w-full object-cover ${
                      finalVerdictSolved && !plan.isPrime
                        ? 'grayscale opacity-65'
                        : ''
                    }`}
                  />
                ) : (
                  <div className="flex h-full items-center justify-center">
                    <Crown className="h-12 w-12 text-amber-600" />
                  </div>
                )}
                {finalVerdictSolved && plan.isPrime && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-emerald-900/50 text-white">
                    <Crown className="kid-bounce-soft h-8 w-8 text-amber-300 sm:h-11 sm:w-11" />
                    <span className="mt-1 text-sm font-black sm:text-lg">
                      ✓ أولي — دخل القصر!
                    </span>
                  </div>
                )}
                {!finalVerdictSolved && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/45 text-white">
                    <span className="text-xl font-black sm:text-3xl tabular-nums">
                      ({testedNumber})
                    </span>
                    <span className="mt-0.5 text-xs font-black sm:text-lg">
                      أولي أم غير أولي؟
                    </span>
                  </div>
                )}
              </div>

              <div className="flex flex-1 flex-col justify-start gap-2 p-2.5 sm:col-span-7 sm:min-h-0 sm:justify-center sm:gap-4 sm:overflow-y-auto sm:p-5">
                {!finalVerdictSolved ? (
                  <div className="flex flex-col gap-2 sm:gap-3">
                    <h3 className="text-base font-black text-slate-900 sm:text-xl">
                      هل العدد ({testedNumber}) أولي أم غير أولي؟
                    </h3>

                    {/* Compact Checked Gates Row */}
                    <div className="flex flex-wrap gap-1">
                      {plan.gates.map((g, idx) => {
                        const isCaught = plan.caughtAtGateIndex === idx;
                        const isSkipped =
                          plan.caughtAtGateIndex !== null &&
                          idx > plan.caughtAtGateIndex;
                        if (isSkipped) return null;
                        return (
                          <span
                            key={g.gate}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-extrabold ${
                              isCaught
                                ? 'border-rose-300 bg-rose-50 text-rose-900'
                                : 'border-emerald-300 bg-emerald-50 text-emerald-900'
                            }`}
                          >
                            {isCaught ? (
                              <Hand className="h-3 w-3 shrink-0" />
                            ) : (
                              <Check className="h-3 w-3 shrink-0 stroke-[3]" />
                            )}
                            <span>
                              {isCaught ? `أمسكه (${g.gate})` : `اجتاز (${g.gate})`}
                            </span>
                          </span>
                        );
                      })}
                      {plan.extraDivisor !== null && (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2 py-0.5 text-[11px] font-extrabold text-rose-900">
                          <Hand className="h-3 w-3 shrink-0" />
                          <span>÷ {plan.extraDivisor}</span>
                        </span>
                      )}
                    </div>

                    {/* Two GIANT Classification Buttons */}
                    <div className="grid grid-cols-2 gap-2 sm:gap-3">
                      <button
                        type="button"
                        onClick={() => handleFinalVerdictChoice('prime')}
                        className={`flex min-h-[58px] flex-col items-center justify-center gap-0.5 rounded-2xl border-2 px-3 py-2 text-center transition active:scale-[0.96] sm:min-h-[76px] ${
                          finalVerdictChoice === 'prime' && !plan.isPrime
                            ? 'border-rose-500 bg-rose-100 text-rose-950'
                            : 'border-emerald-500 bg-emerald-50 text-emerald-950 hover:bg-emerald-100'
                        }`}
                      >
                        <Crown className="h-5 w-5 text-amber-600" />
                        <span className="text-base font-black sm:text-xl">
                          نعم — أولي
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleFinalVerdictChoice('composite')}
                        className={`flex min-h-[58px] flex-col items-center justify-center gap-0.5 rounded-2xl border-2 px-3 py-2 text-center transition active:scale-[0.96] sm:min-h-[76px] ${
                          finalVerdictChoice === 'composite' && plan.isPrime
                            ? 'border-rose-500 bg-rose-100 text-rose-950'
                            : 'border-rose-400 bg-rose-50/80 text-rose-950 hover:bg-rose-100'
                        }`}
                      >
                        <ShieldAlert className="h-5 w-5 text-rose-600" />
                        <span className="text-base font-black sm:text-xl">
                          لا — غير أولي
                        </span>
                      </button>
                    </div>

                    {finalVerdictHint && (
                      <div
                        role="alert"
                        className="kid-wiggle flex items-center gap-1.5 rounded-xl border-2 border-rose-400 bg-rose-100 px-2.5 py-1.5 text-xs font-black text-rose-950"
                      >
                        <BellRing className="h-4 w-4 shrink-0 text-rose-700" />
                        <span className="truncate">{finalVerdictHint}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col gap-2 sm:gap-3">
                    {playMode === 'adventure' && missionStatus === 'won' && (
                      <div className="kid-pop flex items-center justify-between gap-2 rounded-xl border-2 border-amber-400 bg-amber-100/90 px-3 py-1.5 text-amber-950">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Trophy className="h-5 w-5 shrink-0 text-amber-700" />
                          <span className="truncate text-xs font-black sm:text-sm">
                            مبارك يا {displayName}! أكملت المهمة (+40 ⭐)
                          </span>
                        </div>
                        <span className="text-xs font-black tabular-nums shrink-0">
                          ⭐ {missionStarsEarned}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center gap-2.5">
                      <div className="relative shrink-0">
                        <img
                          src={TEACHER_GUARD_PHOTO}
                          alt={`أ. ${TEACHER_DISPLAY_NAME}`}
                          className="h-11 w-11 rounded-full border-2 border-white bg-white object-cover object-top shadow-md sm:h-14 sm:w-14"
                        />
                        <span className="absolute -bottom-1 -left-1 rounded-full bg-white p-0.5 shadow-xs">
                          {plan.isPrime ? (
                            <ShieldCheck className="h-4 w-4 text-emerald-600" />
                          ) : plan.specialNeither ? (
                            <AlertTriangle className="h-4 w-4 text-amber-600" />
                          ) : (
                            <ShieldAlert className="h-4 w-4 text-rose-600" />
                          )}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base font-black leading-tight sm:text-2xl">
                          {plan.verdictTitle}
                        </h3>
                        <p className="mt-0.5 text-xs font-bold sm:text-sm">
                          {plan.verdictDetail}
                        </p>
                      </div>
                    </div>

                    {plan.conditionText && (
                      <div
                        className={`rounded-xl border-2 px-2.5 py-1.5 text-xs font-black sm:text-sm ${
                          plan.isPrime
                            ? 'border-emerald-300 bg-white/90 text-emerald-950'
                            : 'border-amber-400 bg-white/95 text-amber-950'
                        }`}
                      >
                        {plan.conditionTitle && (
                          <span className="ml-1">{plan.conditionTitle}</span>
                        )}
                        <span>{plan.conditionText}</span>
                      </div>
                    )}

                    <div className="flex items-center gap-1.5 sm:gap-2">
                      {playMode === 'adventure' ? (
                        missionStatus === 'won' ? (
                          <button
                            type="button"
                            onClick={startAdventureMission}
                            className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-3 text-xs font-black text-white shadow-xs transition hover:bg-amber-700 active:scale-95 sm:min-h-[46px] sm:flex-initial sm:px-4 sm:text-sm whitespace-nowrap"
                          >
                            <Zap className="h-4 w-4 fill-current" />
                            <span>مهمة جديدة</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={advanceAdventureRound}
                            className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-black text-white shadow-xs transition hover:bg-emerald-700 active:scale-95 sm:min-h-[46px] sm:flex-initial sm:px-4 sm:text-sm whitespace-nowrap"
                          >
                            <span>
                              الجولة التالية ({missionRoundIndex + 2}/
                              {missionNumbers.length})
                            </span>
                            <ArrowLeft className="h-4 w-4" />
                          </button>
                        )
                      ) : (
                        <button
                          type="button"
                          onClick={pickRandomNumber}
                          className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-extrabold text-white shadow-xs transition hover:bg-emerald-700 active:scale-95 sm:min-h-[46px] sm:flex-initial sm:px-4 sm:text-sm whitespace-nowrap"
                        >
                          <Dices className="h-4 w-4" />
                          <span>رقم جديد</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => startNumberGame(testedNumber, true)}
                        className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 text-xs font-extrabold text-slate-800 transition hover:bg-slate-50 active:scale-95 sm:min-h-[46px] whitespace-nowrap"
                      >
                        <RotateCcw className="h-4 w-4" />
                        <span>إعادة</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => speakVerdict(plan)}
                        className="inline-flex min-h-[42px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 text-xs font-extrabold text-slate-800 transition hover:bg-slate-50 active:scale-95 sm:min-h-[46px] whitespace-nowrap"
                      >
                        <Volume2 className="h-4 w-4 text-sky-700" />
                        <span>اسمع</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
          </>
        )}
      </div>
    </section>
  );
};
