export interface FirstAidProgress {
  points: number;
  streak: number;
  lastActive: string | null;
  completedLessonIds: number[];
  pendingLessonIds: number[];
  pendingMissionDays: string[];
  pendingGameClaims: string[];
  claimedGameKeys: string[];
  runnerBestScore: number;
  runnerBestCoins: number;
  runnerBestRounds: number;
  pendingRunnerResults: string[];
  completedSimulatorDecisionIds: number[];
  completedSimulatorSequenceIds: number[];
  pendingSimulatorCompletions: string[];
}

export const FIRST_AID_PROGRESS_KEY = 'es3efny_first_aid_progress';

export const emptyFirstAidProgress: FirstAidProgress = {
  points: 0,
  streak: 0,
  lastActive: null,
  completedLessonIds: [],
  pendingLessonIds: [],
  pendingMissionDays: [],
  pendingGameClaims: [],
  claimedGameKeys: [],
  runnerBestScore: 0,
  runnerBestCoins: 0,
  runnerBestRounds: 0,
  pendingRunnerResults: [],
  completedSimulatorDecisionIds: [],
  completedSimulatorSequenceIds: [],
  pendingSimulatorCompletions: [],
};

const getToday = () => new Date().toISOString().slice(0, 10);

export const readFirstAidProgress = (key: string): FirstAidProgress => {
  try {
    const stored = localStorage.getItem(key);
    if (!stored) return emptyFirstAidProgress;
    const parsed: unknown = JSON.parse(stored);
    if (!parsed || typeof parsed !== 'object') return emptyFirstAidProgress;
    const value = parsed as Partial<FirstAidProgress>;
    return {
      points: Number.isFinite(value.points) ? Math.max(0, value.points ?? 0) : 0,
      streak: Number.isFinite(value.streak) ? Math.max(0, value.streak ?? 0) : 0,
      lastActive: typeof value.lastActive === 'string' ? value.lastActive : null,
      completedLessonIds: Array.isArray(value.completedLessonIds)
        ? value.completedLessonIds.filter((id): id is number => Number.isInteger(id) && id > 0)
        : [],
      pendingLessonIds: Array.isArray(value.pendingLessonIds)
        ? value.pendingLessonIds.filter((id): id is number => Number.isInteger(id) && id > 0)
        : [],
      pendingMissionDays: Array.isArray(value.pendingMissionDays)
        ? value.pendingMissionDays.filter((day): day is string => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day))
        : [],
      pendingGameClaims: Array.isArray(value.pendingGameClaims)
        ? value.pendingGameClaims.filter((claim): claim is string => typeof claim === 'string' && /^[a-z-]+\|\d{4}-\d{2}-\d{2}$/.test(claim))
        : [],
      claimedGameKeys: Array.isArray(value.claimedGameKeys)
        ? value.claimedGameKeys.filter((claim): claim is string => typeof claim === 'string' && /^[a-z-]+\|\d{4}-\d{2}-\d{2}$/.test(claim))
        : [],
      runnerBestScore: Number.isInteger(value.runnerBestScore) ? Math.min(50, Math.max(0, value.runnerBestScore ?? 0)) : 0,
      runnerBestCoins: Number.isInteger(value.runnerBestCoins) ? Math.min(100, Math.max(0, value.runnerBestCoins ?? 0)) : 0,
      runnerBestRounds: Number.isInteger(value.runnerBestRounds) ? Math.min(5, Math.max(0, value.runnerBestRounds ?? 0)) : 0,
      pendingRunnerResults: Array.isArray(value.pendingRunnerResults)
        ? value.pendingRunnerResults.filter((result): result is string => {
            if (typeof result !== 'string' || !/^\d+\|\d+\|\d+$/.test(result)) return false;
            const [score, coins, rounds] = result.split('|').map(Number);
            return score <= 50 && coins <= 100 && rounds >= 1 && rounds <= 5 && score <= rounds * 10 && score % 10 === 0;
          })
        : [],
      completedSimulatorDecisionIds: Array.isArray(value.completedSimulatorDecisionIds)
        ? value.completedSimulatorDecisionIds.filter((id): id is number => Number.isInteger(id) && id > 0 && id <= 501)
        : [],
      completedSimulatorSequenceIds: Array.isArray(value.completedSimulatorSequenceIds)
        ? value.completedSimulatorSequenceIds.filter((id): id is number => Number.isInteger(id) && id > 0 && id <= 501)
        : [],
      pendingSimulatorCompletions: Array.isArray(value.pendingSimulatorCompletions)
        ? value.pendingSimulatorCompletions.filter((claim): claim is string => {
            if (typeof claim !== 'string' || !/^\d+\|(decision|sequence)$/.test(claim)) return false;
            const lessonId = Number(claim.split('|')[0]);
            return lessonId >= 1 && lessonId <= 501;
          })
        : [],
    };
  } catch (error) {
    console.warn('Could not restore first-aid learning progress:', error);
    return emptyFirstAidProgress;
  }
};

export const saveFirstAidProgress = (key: string, value: FirstAidProgress) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.warn('Could not save first-aid learning progress locally:', error);
  }
};

export const advanceFirstAidStreak = (progress: FirstAidProgress): FirstAidProgress => {
  const today = getToday();
  if (progress.lastActive === today) return progress;
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  return {
    ...progress,
    streak: progress.lastActive === yesterday ? progress.streak + 1 : 1,
    lastActive: today,
  };
};

export const getCachedFirstAidProgress = (userId?: string): FirstAidProgress =>
  readFirstAidProgress(`${FIRST_AID_PROGRESS_KEY}:${userId ?? 'guest'}`);
