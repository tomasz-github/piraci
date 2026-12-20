import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  Hand,
  Smartphone,
  RotateCw,
  Wind,
  Trophy,
  Star,
  Check,
} from 'lucide-react';
import {
  PLAYER_PALETTES,
  type ClientToServerMessage,
  type RoomSnapshot,
  type ServerToClientMessage,
  type ShipState,
} from '../../shared/gameTypes';
import { getLevelById } from '../../shared/levels';
import { formatTimeMs } from '../game/storage';

const STORAGE_PLAYER_KEY = 'kurs-na-port:phone-player:v1';

interface SavedPhonePrefs {
  playerId: string;
  name: string;
  colorIndex: number;
}

function loadPrefs(): SavedPhonePrefs {
  try {
    const raw = localStorage.getItem(STORAGE_PLAYER_KEY);
    if (raw) {
      const p = JSON.parse(raw) as SavedPhonePrefs;
      if (p.playerId) return p;
    }
  } catch {
    // Ignore storage error
  }
  const idx = Math.floor(Math.random() * PLAYER_PALETTES.length);
  return {
    playerId: `m-${Math.random().toString(36).slice(2, 10)}`,
    name: PLAYER_PALETTES[idx].name,
    colorIndex: idx,
  };
}

function savePrefs(prefs: SavedPhonePrefs) {
  try {
    localStorage.setItem(STORAGE_PLAYER_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage error
  }
}

export function PhoneController({ roomCode }: { roomCode: string }) {
  const [prefs, setPrefs] = useState<SavedPhonePrefs>(() => loadPrefs());
  const [joined, setJoined] = useState(false);
  const [nameDraft, setNameDraft] = useState(prefs.name);
  const [colorIndex, setColorIndex] = useState(prefs.colorIndex);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [wsConnected, setWsConnected] = useState(false);

  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  const [myShip, setMyShip] = useState<ShipState | null>(null);

  const [mode, setMode] = useState<'tilt' | 'touch'>('tilt');
  const [autoSail, setAutoSail] = useState(true);
  const [tiltSupported, setTiltSupported] = useState(true);
  const [tiltEnabled, setTiltEnabled] = useState(false);
  const [tiltBlockedNotice, setTiltBlockedNotice] = useState<string | null>(null);

  const [steerUi, setSteerUi] = useState(0);
  const [throttleUi, setThrottleUi] = useState(0);
  const [flashMsg, setFlashMsg] = useState<{ text: string; sub?: string; color: string } | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const controlRef = useRef({ steer: 0, throttle: 0 });
  const heldDirRef = useRef({ left: false, right: false });
  const joinInfoRef = useRef({ name: prefs.name, colorIndex: prefs.colorIndex });
  const phaseRef = useRef<RoomSnapshot['phase']>('lobby');
  const calibrationRef = useRef({ beta: 35, gamma: 0, hasBaseline: false });
  const rawTiltRef = useRef({ beta: 35, gamma: 0 });
  const padRef = useRef<HTMLDivElement | null>(null);
  const padActiveRef = useRef(false);
  const touchAnchorRef = useRef({ x: 0, y: 0 });
  const flashTimerRef = useRef(0);
  const lastMotionAtRef = useRef(0);

  joinInfoRef.current = { name: nameDraft, colorIndex };
  phaseRef.current = snapshot?.phase ?? 'lobby';

  const triggerVibrate = useCallback((pattern: number | number[]) => {
    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(pattern);
      }
    } catch {
      // Ignore vibration errors
    }
  }, []);

  const showFlash = useCallback((text: string, sub: string | undefined, color: string) => {
    window.clearTimeout(flashTimerRef.current);
    setFlashMsg({ text, sub, color });
    flashTimerRef.current = window.setTimeout(() => setFlashMsg(null), 1900);
  }, []);

  // Keep Samsung screen awake during play using Wake Lock API
  useEffect(() => {
    if (!joined) return;
    let lock: { release: () => Promise<void> } | null = null;
    const reqLock = async () => {
      try {
        const nav = navigator as unknown as {
          wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> };
        };
        if (nav.wakeLock) {
          lock = await nav.wakeLock.request('screen');
        }
      } catch {
        // Ignore wakeLock rejection
      }
    };
    reqLock();
    const onVis = () => {
      if (document.visibilityState === 'visible') reqLock();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      lock?.release().catch(() => {});
    };
  }, [joined]);

  // Connect WebSocket once player taps "Dołącz"
  useEffect(() => {
    if (!joined) return;
    let closedByEffect = false;
    let retryTimer = 0;

    const connect = () => {
      if (closedByEffect) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        setWsConnected(true);
        setErrorText(null);
        ws.send(
          JSON.stringify({
            type: 'player:join',
            roomCode,
            playerId: prefs.playerId,
            name: joinInfoRef.current.name,
            colorIndex: joinInfoRef.current.colorIndex,
          } satisfies ClientToServerMessage),
        );
      };

      ws.onmessage = (ev) => {
        let msg: ServerToClientMessage;
        try {
          msg = JSON.parse(String(ev.data));
        } catch {
          return;
        }
        if (msg.type === 'error') {
          setErrorText(msg.message ?? 'Błąd połączenia z pokojem.');
        } else if (msg.type === 'joined' && msg.snapshot) {
          setSnapshot(msg.snapshot);
          const found = msg.snapshot.players.find((p) => p.id === prefs.playerId);
          if (found) setMyShip(found);
        } else if (msg.type === 'snapshot' && msg.snapshot) {
          setSnapshot(msg.snapshot);
          const found = msg.snapshot.players.find((p) => p.id === prefs.playerId);
          if (found) setMyShip(found);
        } else if (msg.type === 'feedback' && msg.feedback) {
          const f = msg.feedback;
          if (f.kind === 'port') {
            triggerVibrate([50, 40, 80]);
            showFlash(f.portName ?? 'Port zaliczony!', `+${f.points ?? 100} pkt`, '#10b981');
          } else if (f.kind === 'boost') {
            triggerVibrate(90);
            showFlash('Turbo wiatr!', 'Pełne żagle!', '#38bdf8');
          } else if (f.kind === 'bump') {
            triggerVibrate(35);
          } else if (f.kind === 'start') {
            triggerVibrate([60, 40, 120]);
            showFlash('Start!', 'Płyniemy do portów!', '#f59e0b');
          } else if (f.kind === 'finish') {
            triggerVibrate([80, 50, 80, 50, 160]);
            showFlash(`Meta! ${f.rank ?? 1}. miejsce`, `+${f.points ?? 0} pkt bonusu`, '#fbbf24');
          }
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!closedByEffect) {
          retryTimer = window.setTimeout(connect, 1400);
        }
      };
    };

    connect();
    return () => {
      closedByEffect = true;
      window.clearTimeout(retryTimer);
      wsRef.current?.close();
    };
  }, [joined, roomCode, prefs.playerId, triggerVibrate, showFlash]);

  // Send control inputs continuously at 20 Hz (pauses on finished screen)
  useEffect(() => {
    if (!joined) return;
    let sentFinishedIdle = false;
    const timer = window.setInterval(() => {
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      if (phaseRef.current === 'finished') {
        if (!sentFinishedIdle) {
          sentFinishedIdle = true;
          ws.send(JSON.stringify({ type: 'player:input', steer: 0, throttle: 0 } satisfies ClientToServerMessage));
          setSteerUi(0);
          setThrottleUi(0);
        }
        return;
      }
      sentFinishedIdle = false;
      const steer = controlRef.current.steer;
      let throttle = controlRef.current.throttle;
      if (autoSail && throttle >= -0.05) {
        throttle = Math.max(throttle, 0.88);
      }
      ws.send(
        JSON.stringify({
          type: 'player:input',
          steer: Number(steer.toFixed(3)),
          throttle: Number(throttle.toFixed(3)),
        } satisfies ClientToServerMessage),
      );
      setSteerUi(steer);
      setThrottleUi(throttle);
    }, 50);
    return () => window.clearInterval(timer);
  }, [joined, mode, autoSail]);

  // DeviceOrientation tilt listener (Samsung Chrome / Samsung Internet + iOS)
  useEffect(() => {
    if (!joined || mode !== 'tilt' || !tiltEnabled) return;

    const onOrientation = (ev: DeviceOrientationEvent) => {
      if (ev.beta === null && ev.gamma === null) return;
      lastMotionAtRef.current = Date.now();
      const rawBeta = ev.beta ?? 0;
      const rawGamma = ev.gamma ?? 0;
      rawTiltRef.current = { beta: rawBeta, gamma: rawGamma };

      if (!calibrationRef.current.hasBaseline) {
        calibrationRef.current = { beta: rawBeta, gamma: rawGamma, hasBaseline: true };
      }

      // Account for screen orientation on Samsung phones (portrait vs landscape!)
      const orientAngle =
        (window.screen?.orientation?.angle ?? (window as unknown as { orientation?: number }).orientation ?? 0) %
        360;

      let dSteerDeg = rawGamma - calibrationRef.current.gamma;
      let dSpeedDeg = rawBeta - calibrationRef.current.beta;

      if (orientAngle === 90) {
        dSteerDeg = rawBeta - calibrationRef.current.beta;
        dSpeedDeg = -(rawGamma - calibrationRef.current.gamma);
      } else if (orientAngle === 270 || orientAngle === -90) {
        dSteerDeg = -(rawBeta - calibrationRef.current.beta);
        dSpeedDeg = rawGamma - calibrationRef.current.gamma;
      }

      // Smooth kid-friendly deadzone & max tilt (28 deg = full turn)
      const applyDeadzone = (deg: number, dz: number, maxDeg: number) => {
        if (Math.abs(deg) <= dz) return 0;
        const sign = deg > 0 ? 1 : -1;
        return sign * Math.min(1, (Math.abs(deg) - dz) / (maxDeg - dz));
      };

      const steer = applyDeadzone(dSteerDeg, 4.5, 28);
      // Tilt forward (phone top away from player -> beta decreases) = faster!
      const tiltForward = -dSpeedDeg;
      const throttle = autoSail
        ? tiltForward < -14
          ? -0.35
          : Math.min(1, Math.max(0.75, 0.85 + tiltForward / 45))
        : applyDeadzone(tiltForward, 5, 26);

      controlRef.current.steer = steer;
      controlRef.current.throttle = throttle;
    };

    window.addEventListener('deviceorientation', onOrientation, true);

    // Warn cleanly if sensor never fires (e.g. HTTP non-HTTPS desktop browser)
    const fallbackTimer = window.setTimeout(() => {
      if (Date.now() - lastMotionAtRef.current > 2000 && lastMotionAtRef.current === 0) {
        setTiltBlockedNotice(
          'Telefon nie wysyła pochylenia (sprawdź uprawnienia czujnika ruchu albo użyj sterowania palcem).',
        );
      }
    }, 2400);

    return () => {
      window.removeEventListener('deviceorientation', onOrientation, true);
      window.clearTimeout(fallbackTimer);
    };
  }, [joined, mode, tiltEnabled, autoSail]);

  const requestTiltPermissionAndStart = async () => {
    setTiltBlockedNotice(null);
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setTiltSupported(false);
      setMode('touch');
      return;
    }

    const DOE = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof DOE.requestPermission === 'function') {
      try {
        const res = await DOE.requestPermission();
        if (res !== 'granted') {
          setTiltBlockedNotice('Brak zgody na czujnik ruchu. Przełączono na sterowanie palcem.');
          setMode('touch');
          return;
        }
      } catch {
        setMode('touch');
        return;
      }
    }
    heldDirRef.current = { left: false, right: false };
    controlRef.current = { steer: 0, throttle: 0 };
    calibrationRef.current.hasBaseline = false;
    setTiltEnabled(true);
    setMode('tilt');
  };

  const handleCalibrate = () => {
    calibrationRef.current = {
      beta: rawTiltRef.current.beta,
      gamma: rawTiltRef.current.gamma,
      hasBaseline: true,
    };
    triggerVibrate(35);
    showFlash('Wyzerowano pion!', 'Trzymaj wygodnie telefon', '#38bdf8');
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nameDraft.trim() || PLAYER_PALETTES[colorIndex].name;
    const nextPrefs: SavedPhonePrefs = { ...prefs, name: cleanName, colorIndex };
    setPrefs(nextPrefs);
    savePrefs(nextPrefs);
    setNameDraft(cleanName);
    setJoined(true);
    await requestTiltPermissionAndStart();
  };

  // Virtual finger steering handlers
  const updateTouchControl = (clientX: number, clientY: number) => {
    const rect = padRef.current?.getBoundingClientRect();
    if (!rect) return;
    const maxR = Math.min(rect.width, rect.height) * 0.36;
    const dx = clientX - touchAnchorRef.current.x;
    const dy = clientY - touchAnchorRef.current.y;
    const steer = Math.max(-1, Math.min(1, dx / Math.max(40, maxR)));
    const forward = Math.max(-0.5, Math.min(1, -dy / Math.max(40, maxR)));
    controlRef.current.steer = steer;
    controlRef.current.throttle = autoSail && forward >= -0.25 ? Math.max(0.88, forward) : forward;
  };

  const handlePadDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    padActiveRef.current = true;
    touchAnchorRef.current = { x: e.clientX, y: e.clientY };
    updateTouchControl(e.clientX, e.clientY);
  };

  const handlePadMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!padActiveRef.current) return;
    updateTouchControl(e.clientX, e.clientY);
  };

  const handlePadUp = () => {
    padActiveRef.current = false;
    controlRef.current.steer = 0;
    controlRef.current.throttle = 0;
  };

  const setHeldDirection = (side: 'left' | 'right', pressed: boolean) => {
    heldDirRef.current[side] = pressed;
    const { left, right } = heldDirRef.current;
    if (left && !right) {
      controlRef.current.steer = -0.95;
      controlRef.current.throttle = 0.95;
    } else if (right && !left) {
      controlRef.current.steer = 0.95;
      controlRef.current.throttle = 0.95;
    } else {
      controlRef.current.steer = 0;
      controlRef.current.throttle = 0;
    }
  };

  const currentLevel = useMemo(
    () => getLevelById(snapshot?.levelId ?? 1),
    [snapshot?.levelId],
  );
  const activeColor = myShip?.color ?? PLAYER_PALETTES[colorIndex].color;

  // --- JOIN SCREEN ---
  if (!joined) {
    return (
      <div className="flex min-h-full w-full flex-col justify-between bg-[#082032] p-5 text-white">
        <div className="pt-2 text-center">
          <div className="text-xs font-medium text-amber-300">Pokój {roomCode} · Bez instalowania</div>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">Kurs na Port</h1>
          <p className="mt-1 text-sm text-sky-100/80">Wybierz imię i kolor żagla swojego statku!</p>
        </div>

        <form onSubmit={handleJoinSubmit} className="mx-auto my-6 w-full max-w-sm space-y-5">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-sky-200/85" htmlFor="captain-name">
              Imię kapitana
            </label>
            <input
              id="captain-name"
              type="text"
              maxLength={18}
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              placeholder="Np. Kuba, Maja, Kapitan Fala"
              className="w-full rounded-xl border border-white/20 bg-[#0d2e47] px-4 py-3.5 text-base font-medium text-white placeholder-white/35 focus:border-amber-300 focus:outline-none"
            />
          </div>

          <div>
            <div className="mb-2 text-xs font-medium text-sky-200/85">Kolor statku i bandery</div>
            <div className="grid grid-cols-3 gap-2.5">
              {PLAYER_PALETTES.map((pal, idx) => (
                <button
                  key={pal.id}
                  type="button"
                  onClick={() => setColorIndex(idx)}
                  className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border p-3 transition-colors cursor-pointer ${
                    colorIndex === idx
                      ? 'border-amber-300 bg-white/15'
                      : 'border-white/12 bg-white/5 hover:bg-white/10'
                  }`}
                >
                  <span
                    className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white/60"
                    style={{ backgroundColor: pal.color }}
                  >
                    {colorIndex === idx && <Check className="h-4 w-4 text-white" />}
                  </span>
                  <span className="truncate text-[11px] font-medium text-sky-100">{pal.name.split(' ')[1] ?? pal.name}</span>
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-amber-400 py-4 font-display text-lg font-bold text-[#082032] shadow-lg active:scale-[0.99] cursor-pointer"
          >
            Wejdź na pokład!
          </button>
        </form>

        <div className="pb-2 text-center text-xs text-sky-200/65">
          Po wejściu sterujesz pochyleniem telefonu lub palcem na ekranie.
        </div>
      </div>
    );
  }

  // --- ACTIVE CONTROLLER SCREEN ---
  return (
    <div className="touch-controller-surface flex h-full w-full flex-col bg-[#082032] text-white">
      {/* Top compact captain status bar */}
      <div
        className="flex items-center justify-between border-b border-white/12 px-4 py-3"
        style={{ borderTop: `4px solid ${activeColor}` }}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: activeColor }} />
            <span className="truncate font-display text-base font-bold">{myShip?.name ?? nameDraft}</span>
          </div>
          <div className="text-[11px] text-sky-200/80 tabular-nums">
            {wsConnected ? `Plansza ${currentLevel.id}: ${currentLevel.name}` : 'Łączenie…'}
          </div>
        </div>

        <div className="text-right font-mono tabular-nums">
          <div className="text-sm font-bold text-amber-300">
            {myShip?.visitedPortIds.length ?? 0}/{currentLevel.ports.length} porty
          </div>
          <div className="text-[11px] text-sky-200/80">{myShip?.score ?? 0} pkt</div>
        </div>
      </div>

      {errorText && (
        <div className="mx-4 mt-3 rounded-xl border border-rose-400/40 bg-rose-500/20 px-3.5 py-2.5 text-center text-xs text-rose-100">
          {errorText}
        </div>
      )}

      {flashMsg && (
        <div
          className="mx-4 mt-3 rounded-xl border px-4 py-2.5 text-center shadow-lg"
          style={{ borderColor: flashMsg.color, backgroundColor: 'rgba(6, 24, 38, 0.94)' }}
        >
          <div className="font-display text-lg font-bold text-white">{flashMsg.text}</div>
          {flashMsg.sub && <div className="font-mono text-xs text-amber-300 tabular-nums">{flashMsg.sub}</div>}
        </div>
      )}

      {/* Mode toggle bar */}
      <div className="mx-4 mt-3 flex items-center gap-2">
        <div className="flex flex-1 rounded-xl bg-[#061826] p-1">
          <button
            type="button"
            onClick={() => requestTiltPermissionAndStart()}
            disabled={!tiltSupported}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
              mode === 'tilt' ? 'bg-amber-400 text-[#082032]' : 'text-sky-100/80'
            } ${!tiltSupported ? 'opacity-40' : ''}`}
          >
            <Smartphone className="h-4 w-4" />
            Pochylenie
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('touch');
              heldDirRef.current = { left: false, right: false };
              controlRef.current = { steer: 0, throttle: 0 };
            }}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
              mode === 'touch' ? 'bg-amber-400 text-[#082032]' : 'text-sky-100/80'
            }`}
          >
            <Hand className="h-4 w-4" />
            Palcem
          </button>
        </div>

        <button
          type="button"
          onClick={() => setAutoSail((v) => !v)}
          className={`flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
            autoSail
              ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
              : 'border-white/15 bg-white/5 text-sky-100/75'
          }`}
          title="Automatyczne płynięcie do przodu"
        >
          <Wind className="h-4 w-4" />
          Auto-wiatr
        </button>
      </div>

      {/* Main Steering Area */}
      <div className="relative flex flex-1 flex-col items-center justify-center p-4">
        {snapshot?.phase === 'finished' && myShip && (
          <div className="w-full max-w-sm rounded-2xl border border-amber-300/40 bg-[#0d2e47] p-6 text-center shadow-xl">
            <Trophy className="mx-auto h-12 w-12 text-amber-400" />
            <h2 className="mt-2 font-display text-3xl font-bold">{myShip.rank ?? 1}. miejsce!</h2>
            <div className="mt-1 flex justify-center gap-1">
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  className={`h-6 w-6 ${myShip.stars >= s ? 'fill-amber-400 text-amber-400' : 'text-white/20'}`}
                />
              ))}
            </div>
            <div className="mt-4 flex justify-center gap-6 font-mono text-sm tabular-nums">
              <div>
                <div className="text-[11px] text-sky-200/75">Czas</div>
                <div className="font-semibold text-white">
                  {myShip.finishTimeMs !== null ? formatTimeMs(myShip.finishTimeMs) : '—'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-sky-200/75">Punkty</div>
                <div className="font-semibold text-amber-300">{myShip.score}</div>
              </div>
            </div>
            <p className="mt-4 text-xs text-sky-100/80">
              Czekaj na kolejny wyścig na dużym ekranie!
            </p>
          </div>
        )}

        {snapshot?.phase !== 'finished' && mode === 'tilt' && (
          <div className="flex w-full max-w-sm flex-col items-center gap-5">
            {tiltBlockedNotice && (
              <div className="rounded-xl border border-amber-300/40 bg-amber-400/15 px-3.5 py-2 text-center text-xs text-amber-100">
                {tiltBlockedNotice}
              </div>
            )}

            {/* Big friendly nautical helm wheel responding live to phone tilt */}
            <div className="relative flex h-56 w-56 items-center justify-center rounded-full border-4 border-amber-300/45 bg-[#061826] shadow-inner">
              <div
                className="flex h-44 w-44 items-center justify-center rounded-full border-4 transition-transform duration-75"
                style={{
                  borderColor: activeColor,
                  transform: `rotate(${steerUi * 55}deg)`,
                }}
              >
                <Compass className="h-24 w-24 text-amber-300" />
              </div>
              <div className="absolute -bottom-3 rounded-lg bg-[#0d2e47] px-3 py-1 font-mono text-xs text-sky-100 tabular-nums border border-white/15">
                {steerUi < -0.15 ? '◄ Lewo' : steerUi > 0.15 ? 'Prawo ►' : 'Prosto'}
              </div>
            </div>

            <div className="w-full max-w-[260px]">
              <div className="mb-1 flex justify-between text-[11px] text-sky-200/80">
                <span>Prędkość żagli</span>
                <span className="font-mono tabular-nums">{Math.round(Math.max(0, throttleUi) * 100)}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full transition-all duration-75"
                  style={{
                    width: `${Math.min(100, Math.max(0, throttleUi) * 100)}%`,
                    backgroundColor: activeColor,
                  }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleCalibrate}
              className="flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-sm font-semibold text-white active:bg-white/20 cursor-pointer"
            >
              <RotateCw className="h-4 w-4 text-amber-300" />
              Ustaw pion (kalibracja)
            </button>
          </div>
        )}

        {snapshot?.phase !== 'finished' && mode === 'touch' && (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3">
            <div
              ref={padRef}
              onPointerDown={handlePadDown}
              onPointerMove={handlePadMove}
              onPointerUp={handlePadUp}
              onPointerCancel={handlePadUp}
              className="relative flex h-64 w-full max-w-sm flex-1 items-center justify-center rounded-3xl border-2 border-dashed border-amber-300/40 bg-[#061826]"
            >
              <div className="pointer-events-none text-center">
                <div
                  className="mx-auto flex h-24 w-24 items-center justify-center rounded-full border-4 shadow-xl transition-transform duration-75"
                  style={{
                    borderColor: activeColor,
                    backgroundColor: 'rgba(255,255,255,0.08)',
                    transform: `translate(${steerUi * 52}px, ${-throttleUi * 42}px)`,
                  }}
                >
                  <Compass className="h-12 w-12 text-amber-300" />
                </div>
                <div className="mt-4 text-xs text-sky-200/80">
                  Przytrzymaj i przesuwaj palcem w lewo / prawo
                </div>
              </div>
            </div>

            {/* Extra big left/right buttons for little kids (multi-touch safe) */}
            <div className="grid w-full max-w-sm grid-cols-2 gap-3 pb-2">
              <button
                type="button"
                onPointerDown={() => setHeldDirection('left', true)}
                onPointerUp={() => setHeldDirection('left', false)}
                onPointerCancel={() => setHeldDirection('left', false)}
                onPointerLeave={() => setHeldDirection('left', false)}
                className="touch-none rounded-2xl border border-white/15 bg-white/10 py-5 font-display text-xl font-bold active:bg-amber-400 active:text-[#082032] cursor-pointer"
              >
                ◄ Lewo
              </button>
              <button
                type="button"
                onPointerDown={() => setHeldDirection('right', true)}
                onPointerUp={() => setHeldDirection('right', false)}
                onPointerCancel={() => setHeldDirection('right', false)}
                onPointerLeave={() => setHeldDirection('right', false)}
                className="touch-none rounded-2xl border border-white/15 bg-white/10 py-5 font-display text-xl font-bold active:bg-amber-400 active:text-[#082032] cursor-pointer"
              >
                Prawo ►
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Lobby hint footer */}
      {snapshot?.phase === 'lobby' && (
        <div className="border-t border-white/12 bg-[#061826] px-4 py-3 text-center text-xs text-amber-200">
          Jesteś na mapie! Wyścig ruszy, gdy ktoś naciśnie Start na głównym ekranie.
        </div>
      )}
    </div>
  );
}
