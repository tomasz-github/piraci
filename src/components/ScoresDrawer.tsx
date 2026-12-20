import { useState } from 'react';
import { Star, Trophy, X } from 'lucide-react';
import type { ScoreRecord } from '../../shared/gameTypes';
import { LEVELS } from '../../shared/levels';
import { formatTimeMs } from '../game/storage';

interface ScoresDrawerProps {
  scores: ScoreRecord[];
  currentLevelId: number;
  onClose: () => void;
}

export function ScoresDrawer({ scores, currentLevelId, onClose }: ScoresDrawerProps) {
  const [scope, setScope] = useState<'all' | 'level' | 'daily'>('all');

  const visible = scores.filter((s) => {
    if (scope === 'level') return s.levelId === currentLevelId;
    if (scope === 'daily') return s.isDaily;
    return true;
  });

  const currentLevelName = LEVELS.find((l) => l.id === currentLevelId)?.name ?? '';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#04131f]/78 p-3 sm:p-4">
      <div className="relative flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-amber-300/25 bg-[#0a253a] p-5 sm:p-6 text-white shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/80 hover:bg-white/15 hover:text-white cursor-pointer"
          aria-label="Zamknij wyniki"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-4 pr-12">
          <p className="text-xs font-medium text-amber-300">Zapisane w tej przeglądarce</p>
          <h2 className="mt-1 flex items-center gap-2 font-display text-xl font-bold tracking-tight sm:text-2xl">
            <Trophy className="h-6 w-6 shrink-0 text-amber-400" />
            <span>Tablica wyników</span>
          </h2>
        </div>

        <div className="mb-4 flex max-w-full flex-wrap items-center gap-1 self-start rounded-lg bg-[#061826] p-1">
          <button
            type="button"
            onClick={() => setScope('all')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
              scope === 'all' ? 'bg-amber-400 text-[#082032]' : 'text-sky-100/80 hover:text-white'
            }`}
          >
            Wszystkie
          </button>
          <button
            type="button"
            onClick={() => setScope('level')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
              scope === 'level' ? 'bg-amber-400 text-[#082032]' : 'text-sky-100/80 hover:text-white'
            }`}
          >
            Ta plansza ({currentLevelName})
          </button>
          <button
            type="button"
            onClick={() => setScope('daily')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
              scope === 'daily' ? 'bg-amber-400 text-[#082032]' : 'text-sky-100/80 hover:text-white'
            }`}
          >
            Wyzwania dnia
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-auto">
          {visible.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/20 px-6 py-12 text-center text-sm text-sky-100/75">
              Brak ukończonych rejsów w tej kategorii. Zakończ pierwszy wyścig, aby zapisać wynik!
            </div>
          ) : (
            <table className="w-full min-w-[540px] text-left text-sm">
              <thead className="border-b border-white/15 text-xs text-sky-200/75">
                <tr>
                  <th className="whitespace-nowrap py-2 pr-3 font-medium">#</th>
                  <th className="whitespace-nowrap py-2 pr-3 font-medium">Kapitan</th>
                  <th className="whitespace-nowrap py-2 pr-3 font-medium">Plansza</th>
                  <th className="whitespace-nowrap py-2 pr-3 font-medium text-right">Porty</th>
                  <th className="whitespace-nowrap py-2 pr-3 font-medium text-right">Czas</th>
                  <th className="whitespace-nowrap py-2 pr-3 font-medium text-right">Punkty</th>
                  <th className="whitespace-nowrap py-2 font-medium text-right">Gwiazdki</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {visible.slice(0, 25).map((rec, idx) => (
                  <tr key={rec.id} className="hover:bg-white/5">
                    <td className="whitespace-nowrap py-2.5 pr-3 font-mono text-xs text-sky-200/80 tabular-nums">{idx + 1}</td>
                    <td className="py-2.5 pr-3 font-medium text-white">
                      <span className="inline-flex max-w-[160px] items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: rec.color }}
                        />
                        <span className="truncate">{rec.playerName}</span>
                      </span>
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-3 text-xs text-sky-100/85">
                      {rec.levelId}. {rec.levelName}
                      {rec.isDaily && <span className="ml-1.5 text-amber-300">· Dzień</span>}
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-3 text-right font-mono text-xs tabular-nums">
                      {rec.portsVisited}/{rec.totalPorts}
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-3 text-right font-mono text-xs tabular-nums">
                      {formatTimeMs(rec.timeMs)}
                    </td>
                    <td className="whitespace-nowrap py-2.5 pr-3 text-right font-mono font-semibold text-amber-300 tabular-nums">
                      {rec.score}
                    </td>
                    <td className="whitespace-nowrap py-2.5 text-right">
                      <span className="inline-flex items-center gap-0.5">
                        {[1, 2, 3].map((s) => (
                          <Star
                            key={s}
                            className={`h-3.5 w-3.5 ${
                              rec.stars >= s ? 'fill-amber-400 text-amber-400' : 'text-white/20'
                            }`}
                          />
                        ))}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
