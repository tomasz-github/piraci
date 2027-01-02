import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  QrCode,
  Play,
  RotateCcw,
  Map as MapIcon,
  Calendar,
  Trophy,
  Volume2,
  VolumeX,
  ChevronDown,
  ChevronUp,
  Star,
  ArrowRight,
  Users,
} from 'lucide-react';
import type {
  ClientToServerMessage,
  DailyChallengeInfo,
  RoomSnapshot,
  ScoreRecord,
  ServerToClientMessage,
  ShipState,
} from '../../shared/gameTypes';
import { LEVELS, getDailyChallenge, getLevelById } from '../../shared/levels';
import { SeaSceneEngine } from '../game/SeaSceneEngine';
import { soundFX } from '../game/sound';
import {
  formatTimeMs,
  loadDailyProgress,
  loadScores,
  markDailyCompleted,
  saveScore,
  type DailyProgress,
} from '../game/storage';
import { QrModal } from './QrModal';
import { LevelsDrawer } from './LevelsDrawer';
import { ScoresDrawer } from './ScoresDrawer';

interface ServerInfo {
  port: number;
  localIps: string[];
  lanBaseUrl: string;
  publicBaseUrl: string;
  isLocalhost: boolean;
  dailyChallenge: DailyChallengeInfo;
}

interface ToastBanner {
  id: number;
  text: string;
  sub?: string;
  color: string;
}

function getRoomCodeFromUrl(): string {
  const params = new URLSearchParams(window.location.search);
  const rc = params.get('room');
  if (rc) return rc.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'KURS';
  return 'KURS';
}

export function HostBoard() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SeaSceneEngine | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const savedFinishIdsRef = useRef<Set<string>>(new Set());
  const keysRef = useRef<Set<string>>(new Set());
  const toastSeqRef = useRef(0);
  const prevPhaseRef = useRef<RoomSnapshot['phase']>('lobby');

  const [roomCode, setRoomCode] = useState<string>(getRoomCodeFromUrl);
  const [serverInfo, setServerInfo] = useState<ServerInfo | null>(null);
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  const [wsStatus, setWsStatus] = useState<'connecting' | 'open' | 'closed'>('connecting');
  const [webglLost, setWebglLost] = useState(false);

  const [dockOpen, setDockOpen] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [openModal, setOpenModal] = useState<'none' | 'qr' | 'levels' | 'scores'>('none');
  const [toast, setToast] = useState<ToastBanner | null>(null);

  const [scores, setScores] = useState<ScoreRecord[]>(() => loadScores());
  const [dailyProgress, setDailyProgress] = useState<DailyProgress>(() => loadDailyProgress());

  const currentLevel = useMemo(
    () => getLevelById(snapshot?.levelId ?? 1),
    [snapshot?.levelId],
  );
  const dailyChallenge = snapshot?.dailyChallenge ?? serverInfo?.dailyChallenge ?? getDailyChallenge();
  const isDailyMode = Boolean(snapshot?.isDailyMode);

  const joinUrl = useMemo(() => {
    const base = serverInfo?.lanBaseUrl || window.location.origin;
    return `${base.replace(/\/$/, '')}/?play=1&room=${roomCode}`;
  }, [serverInfo, roomCode]);

  const sendMsg = useCallback((msg: ClientToServerMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }, []);

  const showToast = useCallback((text: string, sub: string | undefined, color: string) => {
    const id = ++toastSeqRef.current;
    setToast({ id, text, sub, color });
    window.setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, 2400);
  }, []);

  // Fetch LAN IP info for QR codes
  useEffect(() => {
    fetch('/api/server-info')
      .then((r) => r.json())
      .then((info: ServerInfo) => setServerInfo(info))
      .catch(() => {});
  }, []);

  // Mount Three.js 3D scene engine once
  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new SeaSceneEngine(mountRef.current, {
      onContextLost: () => setWebglLost(true),
      onContextRestored: () => setWebglLost(false),
    });
    engine.loadLevel(getLevelById(1), false);
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Connect WebSocket as Host
  useEffect(() => {
    let closedByEffect = false;
    let reconnectTimer = 0;

    const connect = () => {
      if (closedByEffect) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws`;
      const ws = new WebSocket(url);
      wsRef.current = ws;
      setWsStatus('connecting');

      ws.onopen = () => {
        setWsStatus('open');
        let savedHostToken: string | undefined;
        try {
          savedHostToken = sessionStorage.getItem(`kurs-na-port:host-token:${roomCode}`) ?? undefined;
        } catch {
          // Ignore storage error
        }
        ws.send(JSON.stringify({ type: 'host:join', roomCode, hostToken: savedHostToken }));
      };

      ws.onmessage = (ev) => {
        let msg: ServerToClientMessage;
        try {
          msg = JSON.parse(String(ev.data));
        } catch {
          return;
        }
        if (msg.type === 'error') {
          showToast(msg.message ?? 'Operacja niemożliwa', undefined, '#f59e0b');
        } else if (msg.type === 'joined') {
          if (msg.hostToken) {
            try {
              sessionStorage.setItem(`kurs-na-port:host-token:${roomCode}`, msg.hostToken);
            } catch {
              // Ignore storage error
            }
          }
          if (msg.snapshot) {
            const snap = msg.snapshot;
            const level = getLevelById(snap.levelId);
            setSnapshot(snap);
            engineRef.current?.syncSnapshot(snap, level);
          }
        } else if (msg.type === 'snapshot' && msg.snapshot) {
          const snap = msg.snapshot;
          const level = getLevelById(snap.levelId);
          setSnapshot(snap);
          engineRef.current?.syncSnapshot(snap, level);

          // Automatically hide QR / drawers when race countdown or start fires (including from phones!)
          if (
            (snap.phase === 'countdown' || snap.phase === 'racing') &&
            prevPhaseRef.current !== snap.phase
          ) {
            setOpenModal('none');
          }
          prevPhaseRef.current = snap.phase;

          // Sound effects & toast banners from authoritative events
          for (const e of snap.events) {
            if (e.type === 'countdown_tick') {
              savedFinishIdsRef.current.clear();
              setOpenModal('none');
              soundFX.countdownTick();
            } else if (e.type === 'race_start') {
              savedFinishIdsRef.current.clear();
              setOpenModal('none');
              soundFX.raceStart();
              showToast('Płyniemy!', `Odwiedź wszystkie ${level.ports.length} porty`, '#f59e0b');
            } else if (e.type === 'race_reset') {
              savedFinishIdsRef.current.clear();
            } else if (e.type === 'port_visited') {
              const player = snap.players.find((p) => p.id === e.playerId);
              soundFX.portVisited(e.streak ?? 1);
              showToast(
                `${player?.name ?? 'Statek'}: ${e.portName ?? 'Port'}`,
                `+${e.points ?? 100} pkt`,
                player?.color ?? '#10b981',
              );
            } else if (e.type === 'boost') {
              soundFX.boost();
            } else if (e.type === 'bump') {
              soundFX.bump();
            } else if (e.type === 'finish') {
              const player = snap.players.find((p) => p.id === e.playerId);
              soundFX.finish();
              if (player && !savedFinishIdsRef.current.has(player.id) && player.finishTimeMs !== null) {
                savedFinishIdsRef.current.add(player.id);
                const rec: ScoreRecord = {
                  id: `${snap.roomCode}-${player.id}-${Date.now()}`,
                  levelId: level.id,
                  levelName: level.name,
                  playerName: player.name,
                  color: player.color,
                  timeMs: player.finishTimeMs,
                  portsVisited: player.visitedPortIds.length,
                  totalPorts: level.ports.length,
                  score: player.score,
                  stars: player.stars,
                  isDaily: snap.isDailyMode,
                  dateKey: snap.dailyChallenge.dateKey,
                };
                setScores(saveScore(rec));
                if (snap.isDailyMode) {
                  setDailyProgress(markDailyCompleted(snap.dailyChallenge.dateKey, player.score));
                }
              }
            }
          }
        }
      };

      ws.onclose = () => {
        setWsStatus('closed');
        if (!closedByEffect) {
          reconnectTimer = window.setTimeout(connect, 1500);
        }
      };
    };

    connect();
    return () => {
      closedByEffect = true;
      window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [roomCode, showToast]);

  // Keyboard steering loop for solo desktop play / quick testing
  useEffect(() => {
    if (openModal !== 'none') {
      keysRef.current.clear();
    }
    const isEditableTarget = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    };
    const onDown = (e: KeyboardEvent) => {
      if (openModal !== 'none' || isEditableTarget(e.target)) {
        return;
      }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key.toLowerCase() === 'h') {
        setDockOpen((d) => !d);
        return;
      }
      keysRef.current.add(e.key.toLowerCase());
    };
    const onUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    const onBlur = () => {
      keysRef.current.clear();
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);

    let sentIdle = true;
    const timer = window.setInterval(() => {
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      const keys = keysRef.current;
      let steer = 0;
      let throttle = 0;
      if (keys.has('arrowleft') || keys.has('a')) steer -= 1;
      if (keys.has('arrowright') || keys.has('d')) steer += 1;
      if (keys.has('arrowup') || keys.has('w')) throttle += 1;
      if (keys.has('arrowdown') || keys.has('s')) throttle -= 0.5;
      const isIdle = steer === 0 && throttle === 0;
      if (isIdle && sentIdle) return;
      sentIdle = isIdle;
      ws.send(
        JSON.stringify({
          type: 'player:input',
          playerId: 'host-kbd-1',
          steer,
          throttle,
        } satisfies ClientToServerMessage),
      );
    }, 50);

    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
      window.clearInterval(timer);
    };
  }, [openModal]);

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    soundFX.setEnabled(next);
    if (next) soundFX.unlock();
  };

  const handleStartRace = () => {
    soundFX.unlock();
    sendMsg({ type: 'host:start_race' });
  };

  const handleResetRace = () => {
    sendMsg({ type: 'host:reset_race' });
  };

  const handleSelectLevel = (levelId: number, isDaily: boolean) => {
    sendMsg({ type: 'host:select_level', levelId, isDailyMode: isDaily });
  };

  const handleNextLevel = () => {
    const nextId = currentLevel.id < LEVELS.length ? currentLevel.id + 1 : 1;
    handleSelectLevel(nextId, false);
  };

  const handleChangeExpectedPlayers = (count: number) => {
    sendMsg({ type: 'host:set_expected_players', expectedPlayers: count });
  };

  const handleResetRoom = () => {
    savedFinishIdsRef.current.clear();
    prevPhaseRef.current = 'lobby';
    sendMsg({ type: 'host:reset_room' });
    showToast('Pokój zresetowany', 'Zeskanuj kod QR, aby dołączyć ponownie', '#38bdf8');
  };

  const handleChangeRoomCode = (raw: string) => {
    const nextCode = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'KURS';
    if (nextCode === roomCode) return;
    const url = new URL(window.location.href);
    url.searchParams.set('room', nextCode);
    window.history.replaceState({}, '', url.toString());
    savedFinishIdsRef.current.clear();
    prevPhaseRef.current = 'lobby';
    setSnapshot(null);
    setRoomCode(nextCode);
    showToast(`Nowy pokój: ${nextCode}`, 'Zeskanuj nowy kod QR', '#38bdf8');
  };

  const players = snapshot?.players ?? [];
  const phase = snapshot?.phase ?? 'lobby';
  const expectedPlayers = snapshot?.expectedPlayers ?? 1;
  const readyCount = players.filter((p) => p.connected || p.isKeyboard).length;
  const canStartRace = players.length > 0 ? readyCount >= expectedPlayers : expectedPlayers <= 1;
  const canEditRoomSettings = phase === 'lobby' || phase === 'finished';
  const sortedStandings: ShipState[] = useMemo(() => {
    return [...players].sort((a, b) => {
      if (a.rank !== null && b.rank !== null) return a.rank - b.rank;
      if (a.rank !== null) return -1;
      if (b.rank !== null) return 1;
      if (b.visitedPortIds.length !== a.visitedPortIds.length) {
        return b.visitedPortIds.length - a.visitedPortIds.length;
      }
      return b.score - a.score;
    });
  }, [players]);

  const themeBadge =
    currentLevel.theme === 'tropical'
      ? 'Tropiki'
      : currentLevel.theme === 'medieval'
        ? 'Średniowiecze'
        : 'Grecja';

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0a3c5c]">
      {/* Dedicated full-viewport WebGL canvas mount */}
      <div ref={mountRef} className="h-full w-full" />

      {webglLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#082032]/90 p-4 text-white">
          <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#0d2e47] p-6 text-center">
            <h2 className="font-display text-xl font-bold">Odświeżanie widoku 3D</h2>
            <p className="mt-2 text-sm text-sky-100/80">
              Utracono na chwilę połączenie z grafiką. Przeglądarka automatycznie przywraca mapę morza.
            </p>
          </div>
        </div>
      )}

      {/* Minimal Top-Left Title & Current Map Info */}
      <div className="pointer-events-none absolute left-3 top-3 z-10 flex max-w-[calc(100vw-1.5rem)] flex-col gap-1 rounded-xl border border-white/15 bg-[#082032]/85 px-3.5 py-2.5 text-white shadow-lg sm:left-4 sm:top-4 sm:max-w-[min(440px,calc(100vw-2rem))] sm:px-4">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-0.5">
          <h1 className="font-display text-base font-bold tracking-tight whitespace-nowrap sm:text-lg">Kurs na Port</h1>
          <span className="hidden text-white/30 sm:inline">·</span>
          <span className="min-w-0 truncate text-xs font-medium text-amber-300">
            {currentLevel.id}/10 · {currentLevel.name}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-sky-100/80">
          <span>{themeBadge}</span>
          <span>·</span>
          <span>{currentLevel.ports.length} porty</span>
          <span>·</span>
          <span className="font-mono text-white tabular-nums">
            {formatTimeMs(snapshot?.elapsedMs ?? 0)}
          </span>
          {isDailyMode && (
            <>
              <span>·</span>
              <span className="font-medium text-amber-300">Wyzwanie dnia</span>
            </>
          )}
        </div>
      </div>

      {/* Minimal Top-Right Live Race Standings (only when players joined) */}
      {players.length > 0 && (
        <div className="pointer-events-none absolute left-3 top-[5.25rem] z-10 w-[min(230px,calc(100vw-1.5rem))] rounded-xl border border-white/15 bg-[#082032]/85 px-3.5 py-2.5 text-white shadow-lg sm:left-auto sm:right-4 sm:top-4 sm:w-auto sm:min-w-[205px] sm:max-w-[260px]">
          <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] font-medium text-sky-200/80">
            <span className="flex items-center gap-1 whitespace-nowrap">
              <Users className="h-3 w-3 shrink-0 text-amber-300" />
              Załoga ({players.length}/6)
            </span>
            <span className="whitespace-nowrap">Porty · Pkt</span>
          </div>
          <div className="space-y-1">
            {sortedStandings.slice(0, 6).map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-3 text-xs">
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/40"
                    style={{ backgroundColor: p.color }}
                  />
                  <span className="truncate font-medium text-white">{p.name}</span>
                </span>
                <span className="shrink-0 font-mono text-[11px] text-amber-200 tabular-nums">
                  {p.visitedPortIds.length}/{currentLevel.ports.length} · {p.score}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Subtle Toast Banner when port visited / race starts */}
      {toast && (
        <div
          key={toast.id}
          className="pointer-events-none absolute left-1/2 top-4 z-20 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-xl border border-amber-300/40 bg-[#082032]/92 px-4 py-2 text-center text-white shadow-xl sm:top-5 sm:px-5 sm:py-2.5"
        >
          <div className="flex items-center justify-center gap-2 font-display text-sm font-bold sm:text-base">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: toast.color }} />
            <span className="truncate">{toast.text}</span>
          </div>
          {toast.sub && <div className="font-mono text-xs text-amber-300 tabular-nums">{toast.sub}</div>}
        </div>
      )}

      {/* Countdown Overlay (3, 2, 1!) */}
      {phase === 'countdown' && snapshot && (
        <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center p-4">
          <div className="rounded-3xl border border-amber-300/50 bg-[#082032]/82 px-8 py-6 text-center shadow-2xl sm:px-14 sm:py-8">
            <div className="text-xs font-medium text-amber-200">Przygotuj ster!</div>
            <div className="font-display text-6xl font-bold leading-none text-amber-400 tabular-nums sm:text-8xl">
              {snapshot.countdownSec || 'Start!'}
            </div>
          </div>
        </div>
      )}

      {/* Race Finished Podium Overlay */}
      {phase === 'finished' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#04131f]/72 p-3 sm:p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-amber-300/40 bg-[#0a253a] p-5 text-white shadow-2xl sm:p-6">
            <div className="text-center">
              <p className="text-xs font-medium text-amber-300">
                {isDailyMode ? `Wyzwanie dnia · ${dailyChallenge.title}` : `Plansza ${currentLevel.id} · ${currentLevel.name}`}
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl">Meta! Brawo kapitanowie!</h2>
            </div>

            <div className="mt-5 space-y-2">
              {sortedStandings.map((p, idx) => (
                <div
                  key={p.id}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 sm:px-4 ${
                    idx === 0
                      ? 'border-amber-300/50 bg-amber-400/15'
                      : 'border-white/10 bg-white/5'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span className="shrink-0 font-display text-xl font-bold text-amber-300 tabular-nums">
                      {idx + 1}.
                    </span>
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/50"
                      style={{ backgroundColor: p.color }}
                    />
                    <div className="min-w-0">
                      <div className="truncate font-medium text-white">{p.name}</div>
                      <div className="flex flex-wrap items-center gap-1 text-xs text-sky-200/80 tabular-nums">
                        <span className="whitespace-nowrap">{p.visitedPortIds.length}/{currentLevel.ports.length} porty</span>
                        <span>·</span>
                        <span className="whitespace-nowrap">{p.finishTimeMs !== null ? formatTimeMs(p.finishTimeMs) : '—'}</span>
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="whitespace-nowrap font-mono text-base font-semibold text-amber-300 tabular-nums">
                      {p.score} pkt
                    </div>
                    <div className="flex justify-end gap-0.5">
                      {[1, 2, 3].map((st) => (
                        <Star
                          key={st}
                          className={`h-3.5 w-3.5 ${
                            p.stars >= st ? 'fill-amber-400 text-amber-400' : 'text-white/20'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                disabled={!canStartRace}
                onClick={handleStartRace}
                className="flex items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/20 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4" />
                {canStartRace ? 'Powtórz wyścig' : `Czekam (${readyCount}/${expectedPlayers})`}
              </button>
              <button
                type="button"
                onClick={() => {
                  handleNextLevel();
                }}
                className="flex items-center gap-2 rounded-lg bg-amber-400 px-5 py-2.5 text-sm font-bold text-[#082032] hover:bg-amber-300 cursor-pointer whitespace-nowrap"
              >
                Następna plansza
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock (Zero Center Occlusion, No backdrop-blur) */}
      <div className="pointer-events-none fixed bottom-4 left-1/2 z-20 flex w-full max-w-[min(860px,95vw)] -translate-x-1/2 flex-col items-center">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="pointer-events-auto mb-1.5 flex items-center gap-1 rounded-lg border border-white/15 bg-[#082032]/86 px-3 py-1 text-[11px] font-medium text-sky-100 hover:bg-[#0c2d45] cursor-pointer whitespace-nowrap"
        >
          {dockOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          {dockOpen ? 'Ukryj panel' : 'Pokaż panel'}
        </button>

        {dockOpen && (
          <div className="pointer-events-auto flex w-full flex-wrap items-center justify-center gap-2 rounded-2xl border border-amber-300/25 bg-[#082032]/90 px-3 py-2.5 text-white shadow-2xl md:flex-nowrap md:justify-between">
            {/* Primary Race Actions */}
            <div className="flex items-center gap-2">
              {phase === 'racing' || phase === 'countdown' ? (
                <button
                  type="button"
                  onClick={handleResetRace}
                  className="flex items-center gap-1.5 rounded-lg bg-rose-500 px-4 py-2 text-sm font-bold text-white hover:bg-rose-400 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="h-4 w-4" />
                  Restart
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!canStartRace}
                  onClick={handleStartRace}
                  className="flex items-center gap-1.5 rounded-lg bg-amber-400 px-5 py-2 text-sm font-bold text-[#082032] hover:bg-amber-300 disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                >
                  <Play className="h-4 w-4 fill-current" />
                  {canStartRace ? 'Start' : `Czekam (${readyCount}/${expectedPlayers})`}
                </button>
              )}

              <button
                type="button"
                onClick={() => setOpenModal('qr')}
                className="flex items-center gap-1.5 rounded-lg border border-amber-300/40 bg-amber-400/15 px-3.5 py-2 text-sm font-semibold text-amber-200 hover:bg-amber-400/25 cursor-pointer whitespace-nowrap"
              >
                <QrCode className="h-4 w-4" />
                Kod QR ({roomCode})
              </button>
            </div>

            {/* Map, Daily Challenge, Scores */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setOpenModal('levels')}
                className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/8 px-3 py-2 text-xs font-medium text-white hover:bg-white/16 cursor-pointer whitespace-nowrap"
              >
                <MapIcon className="h-4 w-4 text-sky-300" />
                Plansze (10)
              </button>
              <button
                type="button"
                onClick={() => handleSelectLevel(dailyChallenge.levelId, true)}
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer whitespace-nowrap ${
                  isDailyMode
                    ? 'border-amber-300 bg-amber-400/25 text-amber-200'
                    : 'border-white/15 bg-white/8 text-white hover:bg-white/16'
                }`}
              >
                <Calendar className="h-4 w-4 text-amber-300" />
                Dzień
              </button>
              <button
                type="button"
                onClick={() => setOpenModal('scores')}
                className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/8 px-3 py-2 text-xs font-medium text-white hover:bg-white/16 cursor-pointer whitespace-nowrap"
              >
                <Trophy className="h-4 w-4 text-amber-300" />
                Wyniki
              </button>
              <button
                type="button"
                onClick={toggleSound}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/8 text-white hover:bg-white/16 cursor-pointer"
                aria-label={soundOn ? 'Wycisz dźwięk' : 'Włącz dźwięk'}
              >
                {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-white/50" />}
              </button>
            </div>
          </div>
        )}

        {wsStatus === 'closed' && (
          <div className="pointer-events-none mt-1 text-[11px] font-medium text-amber-200">
            Ponowne łączenie z serwerem wyścigu…
          </div>
        )}
      </div>

      {/* Modals / Drawers */}
      {openModal === 'qr' && (
        <QrModal
          roomCode={roomCode}
          joinUrl={joinUrl}
          isLocalhostHint={Boolean(serverInfo?.isLocalhost)}
          players={players}
          expectedPlayers={expectedPlayers}
          readyCount={readyCount}
          leaderPlayerId={snapshot?.leaderPlayerId ?? null}
          canEditRoomSettings={canEditRoomSettings}
          canStartRace={canStartRace}
          onClose={() => setOpenModal('none')}
          onAddKeyboardPlayer={() => sendMsg({ type: 'host:add_keyboard_player', name: 'Kapitan Fala' })}
          onRemovePlayer={(playerId) => sendMsg({ type: 'host:remove_player', playerId })}
          onChangeExpectedPlayers={handleChangeExpectedPlayers}
          onChangeRoomCode={handleChangeRoomCode}
          onResetRoom={handleResetRoom}
          onStartRace={handleStartRace}
        />
      )}

      {openModal === 'levels' && (
        <LevelsDrawer
          currentLevelId={currentLevel.id}
          isDailyMode={isDailyMode}
          dailyChallenge={dailyChallenge}
          dailyProgress={dailyProgress}
          scores={scores}
          onSelectLevel={handleSelectLevel}
          onClose={() => setOpenModal('none')}
        />
      )}

      {openModal === 'scores' && (
        <ScoresDrawer
          scores={scores}
          currentLevelId={currentLevel.id}
          onClose={() => setOpenModal('none')}
        />
      )}
    </div>
  );
}
