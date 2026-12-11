import type { LeaderboardMedalTier } from '../firebase';

export interface LevelProgressRecord {
  bestScore: number; // 0 to 5
  passed: boolean; // score >= 3
  attempts: number;
  lastPlayedAt: string;
}

export interface StudentProgressState {
  studentName: string;
  levels: Record<number, LevelProgressRecord>;
  completedLessonIds: string[];
  crownedAt?: string;
}

const STORAGE_KEY = 'sudan_math_academy_student_progress_v1';

const DEFAULT_STATE: StudentProgressState = {
  studentName: '',
  levels: {},
  completedLessonIds: [],
};

export function loadStudentProgress(): StudentProgressState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw) as Partial<StudentProgressState>;
    return {
      studentName:
        typeof parsed.studentName === 'string' ? parsed.studentName : '',
      levels:
        parsed.levels && typeof parsed.levels === 'object' ? parsed.levels : {},
      completedLessonIds: Array.isArray(parsed.completedLessonIds)
        ? parsed.completedLessonIds.filter((x): x is string => typeof x === 'string')
        : [],
      crownedAt:
        typeof parsed.crownedAt === 'string' ? parsed.crownedAt : undefined,
    };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

export function saveStudentProgress(state: StudentProgressState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function computeOverallPercent(
  levels: Record<number, LevelProgressRecord>
): number {
  let passedCount = 0;
  for (let i = 1; i <= 20; i++) {
    if (levels[i]?.passed) passedCount += 1;
  }
  return Math.round((passedCount / 20) * 100);
}

export function countPassedLevels(
  levels: Record<number, LevelProgressRecord>
): number {
  let passedCount = 0;
  for (let i = 1; i <= 20; i++) {
    if (levels[i]?.passed) passedCount += 1;
  }
  return passedCount;
}

export function computeStudentAnalytics(state: StudentProgressState) {
  let totalScore = 0;
  let passedExams = 0;
  let attemptedExams = 0;
  let totalAttempts = 0;

  for (let i = 1; i <= 20; i++) {
    const rec = state.levels[i];
    if (rec && rec.attempts > 0) {
      attemptedExams += 1;
      totalAttempts += rec.attempts;
      totalScore += rec.bestScore;
      if (rec.passed) passedExams += 1;
    }
  }

  const averageOutOf5 =
    attemptedExams > 0 ? Number((totalScore / attemptedExams).toFixed(1)) : 0;
  const averagePercent =
    attemptedExams > 0 ? Math.round((totalScore / (attemptedExams * 5)) * 100) : 0;

  const primeFortressDone = passedExams >= 20 || Boolean(state.crownedAt);
  const completedLessonsSet = new Set(state.completedLessonIds);
  if (primeFortressDone) {
    completedLessonsSet.add('prime-fortress');
  }

  let medalTier: LeaderboardMedalTier = 'none';
  if (state.crownedAt || state.levels[20]?.passed) {
    medalTier = 'crown';
  } else if (passedExams >= 16) {
    medalTier = 'diamond';
  } else if (passedExams >= 11) {
    medalTier = 'gold';
  } else if (passedExams >= 6) {
    medalTier = 'silver';
  } else if (passedExams >= 1) {
    medalTier = 'bronze';
  }

  const tierStats = [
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
  ].map((tier) => {
    let passed = 0;
    let scoreSum = 0;
    for (let lvl = tier.range[0]; lvl <= tier.range[1]; lvl++) {
      const r = state.levels[lvl];
      if (r?.passed) passed += 1;
      if (r) scoreSum += r.bestScore;
    }
    return {
      ...tier,
      passed,
      total: 5,
      scoreSum,
      maxScore: 25,
      percent: Math.round((scoreSum / 25) * 100),
    };
  });

  return {
    totalScore,
    passedExams,
    attemptedExams,
    totalAttempts,
    averageOutOf5,
    averagePercent,
    completedLessonsCount: completedLessonsSet.size,
    overallPercent: computeOverallPercent(state.levels),
    medalTier,
    tierStats,
  };
}
