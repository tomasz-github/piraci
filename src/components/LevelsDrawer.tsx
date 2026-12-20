import { useState } from 'react';
import { Calendar, Star, X, Compass } from 'lucide-react';
import type { DailyChallengeInfo, MapTheme, ScoreRecord } from '../../shared/gameTypes';
import { LEVELS } from '../../shared/levels';
import { formatTimeMs, getBestLevelStats, type DailyProgress } from '../game/storage';

interface LevelsDrawerProps {
  currentLevelId: number;
  isDailyMode: boolean;
  dailyChallenge: DailyChallengeInfo;
  dailyProgress: DailyProgress;
  scores: ScoreRecord[];
  onSelectLevel: (levelId: number, isDaily: boolean) => void;
  onClose: () => void;
}

const THEME_LABELS: Record<MapTheme | 'all', string> = {
  all: 'Wszystkie (10)',
  tropical: 'Tropikalne (4)',
  medieval: 'Średniowieczne (3)',
  greek: 'Greckie (3)',
};

const THEME_NAMES: Record<MapTheme, string> = {
  tropical: 'Tropiki',
  medieval: 'Średniowiecze',
  greek: 'Grecja',
};

const THEME_SWATCH: Record<MapTheme, string> = {
  tropical: '#0ea5c6',
  medieval: '#5b6f7f',
  greek: '#1d5fd1',
};

export function LevelsDrawer({
  currentLevelId,
  isDailyMode,
  dailyChallenge,
  dailyProgress,
  scores,
  onSelectLevel,
  onClose,
}: LevelsDrawerProps) {
  const [filter, setFilter] = useState<MapTheme | 'all'>('all');
  const filtered = filter === 'all' ? LEVELS : LEVELS.filter((l) => l.theme === filter);
  const doneToday = dailyProgress.completedDates.includes(dailyChallenge.dateKey);
  const dailyLevel = LEVELS.find((l) => l.id === dailyChallenge.levelId) ?? LEVELS[0];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#04131f]/78 p-3 sm:p-4">
      <div className="relative flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-amber-300/25 bg-[#0a253a] p-5 sm:p-6 text-white shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/80 hover:bg-white/15 hover:text-white cursor-pointer"
          aria-label="Zamknij wybór plansz"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-4 pr-12">
          <p className="text-xs font-medium text-amber-300">Stałe, ręcznie zaprojektowane trasy · Rosnący poziom trudności</p>
          <h2 className="mt-1 font-display text-xl font-bold tracking-tight sm:text-2xl">Wybierz planszę lub wyzwanie dnia</h2>
        </div>

        {/* Daily challenge banner */}
        <button
          type="button"
          onClick={() => {
            onSelectLevel(dailyChallenge.levelId, true);
            onClose();
          }}
          className={`mb-4 flex flex-col gap-2 rounded-xl border p-4 text-left transition-colors cursor-pointer sm:flex-row sm:items-center sm:justify-between ${
            isDailyMode
              ? 'border-amber-300 bg-amber-400/20'
              : 'border-amber-300/35 bg-amber-400/10 hover:bg-amber-400/18'
          }`}
        >
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-400 text-[#082032]">
              <Calendar className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-amber-200">
                <span>Wyzwanie dnia · {dailyChallenge.dateKey}</span>
                <span>·</span>
                <span>Seria: {dailyProgress.streak} dni</span>
                {doneToday && (
                  <>
                    <span>·</span>
                    <span className="font-semibold text-emerald-300">Ukończone dziś</span>
                  </>
                )}
              </div>
              <div className="mt-0.5 font-display text-lg font-bold text-white">
                {dailyChallenge.title} — {dailyLevel.name}
              </div>
              <p className="text-xs text-sky-100/85">{dailyChallenge.description}</p>
            </div>
          </div>
          <div className="shrink-0 text-left sm:text-right">
            <div className="font-mono text-sm font-semibold text-amber-300 tabular-nums">
              +{dailyChallenge.bonusPoints} pkt
            </div>
            <div className="text-xs text-sky-200/80 tabular-nums">
              Cel: {dailyChallenge.targetTimeSec}s
            </div>
          </div>
        </button>

        {/* Theme filter segmented bar */}
        <div className="mb-4 flex max-w-full flex-wrap items-center gap-1 self-start rounded-lg bg-[#061826] p-1">
          {(['all', 'tropical', 'medieval', 'greek'] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                filter === key
                  ? 'bg-amber-400 text-[#082032]'
                  : 'text-sky-100/80 hover:text-white'
              }`}
            >
              {THEME_LABELS[key]}
            </button>
          ))}
        </div>

        {/* Levels grid */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((level) => {
            const selected = level.id === currentLevelId && !isDailyMode;
            const best = getBestLevelStats(scores, level.id);
            return (
              <button
                key={level.id}
                type="button"
                onClick={() => {
                  onSelectLevel(level.id, false);
                  onClose();
                }}
                className={`flex min-w-0 flex-col justify-between rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                  selected
                    ? 'border-amber-300 bg-white/14'
                    : 'border-white/12 bg-white/5 hover:border-white/30 hover:bg-white/10'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-2 text-xs text-sky-200/80">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span
                        className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: THEME_SWATCH[level.theme] }}
                      />
                      <span className="truncate">
                        {level.id}. {THEME_NAMES[level.theme]}
                      </span>
                    </span>
                    <span className="shrink-0 whitespace-nowrap">{level.difficulty}</span>
                  </div>
                  <div className="mt-1.5 font-display text-lg font-bold text-white">{level.name}</div>
                  <p className="mt-0.5 text-xs text-sky-100/75">{level.subtitle}</p>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-xs">
                  <span className="flex items-center gap-1 text-sky-100/85 tabular-nums whitespace-nowrap">
                    <Compass className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                    {level.ports.length} porty · {level.parTimeSec}s
                  </span>
                  <span className="flex items-center gap-0.5">
                    {[1, 2, 3].map((st) => (
                      <Star
                        key={st}
                        className={`h-3.5 w-3.5 ${
                          best && best.bestStars >= st
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-white/20'
                        }`}
                      />
                    ))}
                    {best?.bestTimeMs && (
                      <span className="ml-1.5 font-mono text-[11px] text-amber-200 tabular-nums">
                        {formatTimeMs(best.bestTimeMs)}
                      </span>
                    )}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
