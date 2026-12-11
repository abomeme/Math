import type { LessonIconKey, StageId } from '../firebase';

export interface GradeDefinition {
  id: string;
  name: string;
  shortLabel: string;
  subtitle: string;
}

export interface StageDefinition {
  id: StageId;
  title: string;
  shortTitle: string;
  subtitle: string;
  accentBg: string;
  accentText: string;
  accentBorder: string;
  grades: GradeDefinition[];
}

export interface BuiltInLesson {
  id: string;
  stageId: StageId;
  gradeId: string;
  title: string;
  description: string;
  iconKey: LessonIconKey;
  kind: 'prime-fortress';
  meta: string;
}

export const CURRICULUM_STAGES: StageDefinition[] = [
  {
    id: 'primary',
    title: 'المرحلة الابتدائية',
    shortTitle: 'الابتدائية',
    subtitle: 'من الصف الأول إلى الصف الخامس — تأسيس ممتع وتفاعلي لمهارات الحساب والأعداد',
    accentBg: 'bg-sky-50',
    accentText: 'text-sky-700',
    accentBorder: 'border-sky-200',
    grades: [
      {
        id: 'primary-1',
        name: 'الصف الأول الابتدائي',
        shortLabel: 'الصف الأول',
        subtitle: 'الأعداد والجمع والطرح البسيط',
      },
      {
        id: 'primary-2',
        name: 'الصف الثاني الابتدائي',
        shortLabel: 'الصف الثاني',
        subtitle: 'القيمة المكانية وجداول الضرب الأولى',
      },
      {
        id: 'primary-3',
        name: 'الصف الثالث الابتدائي',
        shortLabel: 'الصف الثالث',
        subtitle: 'الضرب والقسمة والكسور البسيطة',
      },
      {
        id: 'primary-4',
        name: 'الصف الرابع الابتدائي',
        shortLabel: 'الصف الرابع',
        subtitle: 'الأعداد الأولية، القواسم، المضاعفات والهندسة',
      },
      {
        id: 'primary-5',
        name: 'الصف الخامس الابتدائي',
        shortLabel: 'الصف الخامس',
        subtitle: 'الكسور العشرية، النسب والمساحات',
      },
    ],
  },
  {
    id: 'intermediate',
    title: 'المرحلة المتوسطة',
    shortTitle: 'المتوسطة',
    subtitle: 'من الصف الأول إلى الصف الثالث المتوسط — الجبر، المعادلات والهندسة المستوية',
    accentBg: 'bg-emerald-50',
    accentText: 'text-emerald-700',
    accentBorder: 'border-emerald-200',
    grades: [
      {
        id: 'intermediate-1',
        name: 'الصف الأول المتوسط',
        shortLabel: 'الأول المتوسط',
        subtitle: 'المجموعات، الأعداد الصحيحة والمبادئ الجبرية',
      },
      {
        id: 'intermediate-2',
        name: 'الصف الثاني المتوسط',
        shortLabel: 'الثاني المتوسط',
        subtitle: 'المعادلات الخطية، التحليل والهندسة',
      },
      {
        id: 'intermediate-3',
        name: 'الصف الثالث المتوسط',
        shortLabel: 'الثالث المتوسط',
        subtitle: 'الدوال، الإحصاء والتحضير للامتحان',
      },
    ],
  },
  {
    id: 'secondary',
    title: 'المرحلة الثانوية',
    shortTitle: 'الثانوية',
    subtitle: 'من الصف الأول إلى الصف الثالث الثانوي — الرياضيات المتخصصة والأساسية للشهادة السودانية',
    accentBg: 'bg-amber-50',
    accentText: 'text-amber-700',
    accentBorder: 'border-amber-200',
    grades: [
      {
        id: 'secondary-1',
        name: 'الصف الأول الثانوي',
        shortLabel: 'الأول الثانوي',
        subtitle: 'اللوغاريتمات، المثلثات والهندسة التحليلية',
      },
      {
        id: 'secondary-2',
        name: 'الصف الثاني الثانوي',
        shortLabel: 'الثاني الثانوي',
        subtitle: 'المتتاليات، التفاضل والمصفوفات',
      },
      {
        id: 'secondary-3',
        name: 'الصف الثالث الثانوي',
        shortLabel: 'الثالث الثانوي',
        subtitle: 'التكامل، الاحتمالات ومراجعات الشهادة السودانية',
      },
    ],
  },
  {
    id: 'university',
    title: 'الجامعة — مهارات الحاسوب',
    shortTitle: 'الجامعة والحاسوب',
    subtitle: 'من المستوى الأول إلى المستوى الرابع — المنطق الرياضي، الخوارزميات ومهارات الحاسوب',
    accentBg: 'bg-indigo-50',
    accentText: 'text-indigo-700',
    accentBorder: 'border-indigo-200',
    grades: [
      {
        id: 'university-1',
        name: 'المستوى الأول الجامعي',
        shortLabel: 'المستوى الأول',
        subtitle: 'أساسيات الحاسوب، أنظمة العد والمنطق الرقمي',
      },
      {
        id: 'university-2',
        name: 'المستوى الثاني الجامعي',
        shortLabel: 'المستوى الثاني',
        subtitle: 'الجداول الإلكترونية، البرمجة والرياضيات المتقطعة',
      },
      {
        id: 'university-3',
        name: 'المستوى الثالث الجامعي',
        shortLabel: 'المستوى الثالث',
        subtitle: 'قواعد البيانات، تحليل البيانات والخوارزميات',
      },
      {
        id: 'university-4',
        name: 'المستوى الرابع الجامعي',
        shortLabel: 'المستوى الرابع',
        subtitle: 'أمن المعلومات، تطبيقات الويب ومشروع التخرج',
      },
    ],
  },
];

export const BUILT_IN_LESSONS: BuiltInLesson[] = [
  {
    id: 'prime-fortress',
    stageId: 'primary',
    gradeId: 'primary-4',
    title: 'قلعة الأعداد الأولية',
    description:
      'قصة نادي الأعداد الأولية والحراس الأربعة (2، 5، 3، 7)، آلة كشف الأرقام الفورية، و20 اختباراً متدرجاً بإجمالي 100 سؤال مع الميداليات وشاشة التتويج الملكية.',
    iconKey: 'castle',
    kind: 'prime-fortress',
    meta: 'قصة مصورة · آلة كشف فورية · 20 اختباراً (100 سؤال)',
  },
];

export function getStageById(stageId: StageId): StageDefinition {
  return (
    CURRICULUM_STAGES.find((s) => s.id === stageId) ?? CURRICULUM_STAGES[0]
  );
}

export function getGradeById(
  stageId: StageId,
  gradeId: string
): GradeDefinition | undefined {
  const stage = getStageById(stageId);
  return stage.grades.find((g) => g.id === gradeId);
}
