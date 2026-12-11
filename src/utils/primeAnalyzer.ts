export type GuardCheckStatus = 'passed' | 'caught' | 'hero' | 'skipped';

export interface GuardStepResult {
  guardNumber: 2 | 5 | 3 | 7;
  guardTitle: string;
  status: GuardCheckStatus;
  detail: string;
}

export interface PrimeAnalysisResult {
  input: number;
  classification: 'neither' | 'prime' | 'composite';
  headline: string;
  explanation: string;
  conditionText?: string;
  caughtByGuard: number | null;
  factorPair?: [number, number];
  steps: GuardStepResult[];
  isEvenPrimeHero?: boolean;
}

// Convert Arabic-Indic digits (٠١٢٣٤٥٦٧٨٩) and Persian digits to standard ASCII digits
export function normalizeArabicDigits(raw: string): string {
  const arabicIndic = '٠١٢٣٤٥٦٧٨٩';
  const easternArabic = '۰۱۲۳۴۵۶۷۸۹';
  return raw
    .trim()
    .split('')
    .map((ch) => {
      const idx1 = arabicIndic.indexOf(ch);
      if (idx1 !== -1) return String(idx1);
      const idx2 = easternArabic.indexOf(ch);
      if (idx2 !== -1) return String(idx2);
      return ch;
    })
    .join('');
}

export function analyzeNumberWithGuards(num: number): PrimeAnalysisResult {
  const n = Math.floor(num);

  // Special case: 0 or 1
  if (n <= 1) {
    return {
      input: n,
      classification: 'neither',
      headline:
        n === 1
          ? 'الرقم (1) يُصنّف غير أولي!'
          : 'الرقم (0) يُصنّف غير أولي!',
      explanation:
        n === 1
          ? 'الرقم (1) في خانة الآحاد يُصنّف غير أولي ولا يدخل قصر الأعداد الأولية.'
          : 'الصفر يقبل القسمة على كل الأعداد ولا يدخل قصر الأعداد الأولية.',
      conditionText:
        n === 1
          ? 'الشرط: العدد الأولي يجب أن يمتلك قاسمين مختلفين بالضبط (الواحد الصحيح ونفسه)، أما الرقم (1) فله قاسم واحد فقط هو (1)، لذلك لم يحقق الشرط ويُصنّف غير أولي.'
          : 'الشرط: العدد الأولي يجب أن يكون أكبر من 1 وله قاسمان مختلفان فقط.',
      caughtByGuard: null,
      steps: [
        {
          guardNumber: 2,
          guardTitle: 'الحارس (2)',
          status: 'skipped',
          detail: 'العدد أصغر من 2 ولا ينطبق عليه اختبار النادي.',
        },
        {
          guardNumber: 5,
          guardTitle: 'الحارس (5)',
          status: 'skipped',
          detail: 'العدد أصغر من 2 ولا ينطبق عليه اختبار النادي.',
        },
        {
          guardNumber: 3,
          guardTitle: 'الحارس (3)',
          status: 'skipped',
          detail: 'العدد أصغر من 2 ولا ينطبق عليه اختبار النادي.',
        },
        {
          guardNumber: 7,
          guardTitle: 'الحارس (7)',
          status: 'skipped',
          detail: 'العدد أصغر من 2 ولا ينطبق عليه اختبار النادي.',
        },
      ],
    };
  }

  const digits = String(n).split('').map(Number);
  const onesDigit = digits[digits.length - 1];
  const digitSum = digits.reduce((acc, d) => acc + d, 0);
  const digitSumExpr = digits.join(' + ');

  const steps: GuardStepResult[] = [];
  let caughtBy: number | null = null;
  let factorPair: [number, number] | undefined;

  // --- Guard 2 ---
  if (n === 2) {
    steps.push({
      guardNumber: 2,
      guardTitle: 'الحارس (2) — الأعداد الزوجية',
      status: 'hero',
      detail:
        'هذا هو البطل (2) نفسه! هو العدد الوحيد في العالم الذي يجمع بين كونه زوجياً وأولياً في نفس الوقت.',
    });
  } else if (n % 2 === 0) {
    caughtBy = 2;
    factorPair = [2, n / 2];
    steps.push({
      guardNumber: 2,
      guardTitle: 'الحارس (2) — الأعداد الزوجية',
      status: 'caught',
      detail: `أمسك به فوراً! لأن آحاده (${onesDigit}) عدد زوجي، فهو يقبل القسمة على 2 (${n} = 2 × ${n / 2}).`,
    });
  } else {
    steps.push({
      guardNumber: 2,
      guardTitle: 'الحارس (2) — الأعداد الزوجية',
      status: 'passed',
      detail: `هرب بنجاح! آحاده (${onesDigit}) فردي وليس زوجياً.`,
    });
  }

  // --- Guard 5 ---
  if (caughtBy !== null) {
    steps.push({
      guardNumber: 5,
      guardTitle: 'الحارس (5) — الآحاد 5 أو 0',
      status: 'skipped',
      detail: 'تم الإمساك بالعدد بالفعل عند حارس سابق.',
    });
  } else if (n === 5) {
    steps.push({
      guardNumber: 5,
      guardTitle: 'الحارس (5) — الآحاد 5 أو 0',
      status: 'hero',
      detail: 'العدد 5 هو الحارس البطل نفسه، وهو عضو أصيل في نادي الأعداد الأولية!',
    });
  } else if (n % 5 === 0) {
    caughtBy = 5;
    factorPair = [5, n / 5];
    steps.push({
      guardNumber: 5,
      guardTitle: 'الحارس (5) — الآحاد 5 أو 0',
      status: 'caught',
      detail: `أمسك به فوراً! لأن آحاده (${onesDigit})، فهو يقبل القسمة على 5 (${n} = 5 × ${n / 5}).`,
    });
  } else {
    steps.push({
      guardNumber: 5,
      guardTitle: 'الحارس (5) — الآحاد 5 أو 0',
      status: 'passed',
      detail: `هرب بنجاح! آحاده (${onesDigit}) ليس 5 ولا 0.`,
    });
  }

  // --- Guard 3 ---
  if (caughtBy !== null) {
    steps.push({
      guardNumber: 3,
      guardTitle: 'الحارس (3) — مجموع الأرقام',
      status: 'skipped',
      detail: 'تم الإمساك بالعدد بالفعل عند حارس سابق.',
    });
  } else if (n === 3) {
    steps.push({
      guardNumber: 3,
      guardTitle: 'الحارس (3) — مجموع الأرقام',
      status: 'hero',
      detail: 'العدد 3 هو الحارس البطل نفسه، وهو أصغر عدد أولي فردي!',
    });
  } else if (n % 3 === 0) {
    caughtBy = 3;
    factorPair = [3, n / 3];
    steps.push({
      guardNumber: 3,
      guardTitle: 'الحارس (3) — مجموع الأرقام',
      status: 'caught',
      detail: `أمسك به فوراً! مجموع أرقامه (${digitSumExpr} = ${digitSum}) وهو من مضاعفات 3 (${n} = 3 × ${n / 3}).`,
    });
  } else {
    steps.push({
      guardNumber: 3,
      guardTitle: 'الحارس (3) — مجموع الأرقام',
      status: 'passed',
      detail: `هرب بنجاح! مجموع أرقامه (${digitSumExpr} = ${digitSum}) ليس من مضاعفات 3.`,
    });
  }

  // --- Guard 7 ---
  if (caughtBy !== null) {
    steps.push({
      guardNumber: 7,
      guardTitle: 'الحارس (7) — مضاعفات السبعة',
      status: 'skipped',
      detail: 'تم الإمساك بالعدد بالفعل عند حارس سابق.',
    });
  } else if (n === 7) {
    steps.push({
      guardNumber: 7,
      guardTitle: 'الحارس (7) — مضاعفات السبعة',
      status: 'hero',
      detail: 'العدد 7 هو الحارس الرابع البطل، وهو عدد أولي أصيل في القلعة!',
    });
  } else if (n % 7 === 0) {
    caughtBy = 7;
    factorPair = [7, n / 7];
    steps.push({
      guardNumber: 7,
      guardTitle: 'الحارس (7) — مضاعفات السبعة',
      status: 'caught',
      detail: `أمسك به فوراً! لأنه من مضاعفات العدد 7 (${n} = 7 × ${n / 7}).`,
    });
  } else {
    steps.push({
      guardNumber: 7,
      guardTitle: 'الحارس (7) — مضاعفات السبعة',
      status: 'passed',
      detail: `هرب بنجاح! العدد ${n} ليس من مضاعفات 7.`,
    });
  }

  // If caught by one of the 4 guards:
  if (caughtBy !== null) {
    return {
      input: n,
      classification: 'composite',
      headline: `العدد (${n}) غير أولي — أمسك به الحارس (${caughtBy})!`,
      explanation: factorPair
        ? `لأن ${n} = ${factorPair[0]} × ${factorPair[1]}، فله أكثر من قاسمين، ولذلك منعه الحارس (${caughtBy}) من دخول قلعة الأعداد الأولية.`
        : `أمسك به الحارس (${caughtBy})، فهو عدد غير أولي.`,
      caughtByGuard: caughtBy,
      factorPair,
      steps,
    };
  }

  // Mathematical verification for numbers >= 121 (e.g., 121 = 11×11, 143 = 11×13)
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
      input: n,
      classification: 'composite',
      headline: `العدد (${n}) غير أولي — أمسك به الحارس المتقدم (${extraDivisor})!`,
      explanation: `رغم أنه هرب من الحراس الأربعة الصغار (2، 5، 3، 7)، إلا أن هذا العدد كبير جداً وله قاسم أولي أكبر هو (${extraDivisor}) لأن ${n} = ${extraDivisor} × ${n / extraDivisor}.`,
      caughtByGuard: extraDivisor,
      factorPair: [extraDivisor, n / extraDivisor],
      steps,
    };
  }

  // Prime number!
  if (n === 2) {
    return {
      input: n,
      classification: 'prime',
      headline: 'الرقم (2) أولي — هذا الرقم الزوجي الوحيد الذي يكون أولياً!',
      explanation:
        'الرقم (2) في خانة الآحاد هو الرقم الزوجي الوحيد الذي يكون أولياً ويدخل قصر الأعداد الأولية!',
      conditionText:
        'الشرط: الرقم (2) له قاسمان مختلفان فقط هما (1 و 2)، أما كل الأعداد الزوجية الأكبر منه فتقبل القسمة على 2 ولها أكثر من قاسمين.',
      caughtByGuard: null,
      steps,
      isEvenPrimeHero: true,
    };
  }

  return {
    input: n,
    classification: 'prime',
    headline: `مبروك! العدد (${n}) أولي ودخل قلعة الأعداد الأولية!`,
    explanation: `هرب العدد (${n}) من الحراس الأربعة بنجاح، ولا يقبل القسمة إلا على (1) وعلى نفسه (${n}) فقط، لذلك فهو عدد أولي أصيل!`,
    caughtByGuard: null,
    steps,
  };
}
