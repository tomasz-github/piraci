import type { ScoreRecord } from '../../shared/gameTypes';
import { getTodayKey } from '../../shared/levels';

const SCORES_KEY = 'kurs-na-port:scores:v1';
const DAILY_KEY = 'kurs-na-port:daily:v1';

export interface DailyProgress {
  completedDates: string[];
  bestScoresByDate: Record<string, number>;
  streak: number;
}

export function loadScores(): ScoreRecord[] {
  try {
    const raw = localStorage.getItem(SCORES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 60) : [];
  } catch {
    return [];
  }
}

export function saveScore(record: ScoreRecord): ScoreRecord[] {
  const existing = loadScores();
  const next = [record, ...existing]
    .sort((a, b) => b.score - a.score || a.timeMs - b.timeMs)
    .slice(0, 50);
  try {
    localStorage.setItem(SCORES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function getBestLevelStats(scores: ScoreRecord[], levelId: number) {
  const levelScores = scores.filter((s) => s.levelId === levelId);
  if (levelScores.length === 0) return null;
  let bestStars = 0;
  let bestTimeMs = Infinity;
  let bestScore = 0;
  for (const s of levelScores) {
    if (s.stars > bestStars) bestStars = s.stars;
    if (s.portsVisited === s.totalPorts && s.timeMs < bestTimeMs) bestTimeMs = s.timeMs;
    if (s.score > bestScore) bestScore = s.score;
  }
  return {
    bestStars,
    bestTimeMs: bestTimeMs === Infinity ? null : bestTimeMs,
    bestScore,
  };
}

export function loadDailyProgress(): DailyProgress {
  try {
    const raw = localStorage.getItem(DAILY_KEY);
    if (!raw) return { completedDates: [], bestScoresByDate: {}, streak: 0 };
    const parsed = JSON.parse(raw) as DailyProgress;
    return {
      completedDates: Array.isArray(parsed.completedDates) ? parsed.completedDates : [],
      bestScoresByDate: parsed.bestScoresByDate ?? {},
      streak: Number(parsed.streak) || 0,
    };
  } catch {
    return { completedDates: [], bestScoresByDate: {}, streak: 0 };
  }
}

function getPreviousDateKey(dateKey: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  d.setDate(d.getDate() - 1);
  return getTodayKey(d);
}

export function computeNextDailyProgress(
  current: DailyProgress,
  dateKey: string,
  score: number,
): DailyProgress {
  const dates = new Set(current.completedDates);
  const alreadyDoneToday = dates.has(dateKey);
  dates.add(dateKey);

  const prevBest = current.bestScoresByDate[dateKey] ?? 0;
  const bestScoresByDate = {
    ...current.bestScoresByDate,
    [dateKey]: Math.max(prevBest, score),
  };

  let streak = current.streak;
  if (!alreadyDoneToday) {
    const yKey = getPreviousDateKey(dateKey);
    streak = yKey && current.completedDates.includes(yKey) ? current.streak + 1 : 1;
  }

  return {
    completedDates: Array.from(dates).slice(-60),
    bestScoresByDate,
    streak,
  };
}

export function markDailyCompleted(dateKey: string, score: number): DailyProgress {
  const next = computeNextDailyProgress(loadDailyProgress(), dateKey, score);
  try {
    localStorage.setItem(DAILY_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export { formatTimeMs } from '../../shared/physics';
