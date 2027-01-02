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
  Play,
  Map as MapIcon,
  Calendar,
  X,
  ArrowRight,
  Users,
} from 'lucide-react';
import {
  PLAYER_PALETTES,
  type ClientToServerMessage,
  type MapTheme,
  type RoomSnapshot,
  type ServerToClientMessage,
  type ShipState,
} from '../../shared/gameTypes';
import { LEVELS, getDailyChallenge, getLevelById } from '../../shared/levels';
import { computePhoneTiltAngles } from '../../shared/physics';
import { formatTimeMs } from '../game/storage';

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

const STORAGE_PLAYER_KEY = 'kurs-na-port:phone-player:v1';

interface SavedPhonePrefs {
  playerId: string;
  sessionToken?: string;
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
  const [expectedPlayersDraft, setExpectedPlayersDraft] = useState(1);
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
  const [showLevels, setShowLevels] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const controlRef = useRef({ steer: 0, throttle: 0 });
  const smoothedRef = useRef({ steer: 0, throttle: 0 });
  const heldDirRef = useRef({ left: false, right: false });
  const joinInfoRef = useRef({ name: prefs.name, colorIndex: prefs.colorIndex, expectedPlayers: 1 });
  const phaseRef = useRef<RoomSnapshot['phase']>('lobby');
  const calibrationRef = useRef({ steerDeg: 0, forwardDeg: -35, orient: 0, hasBaseline: false });
  const rawTiltRef = useRef({ steerDeg: 0, forwardDeg: -35, orient: 0 });
  const padRef = useRef<HTMLDivElement | null>(null);
  const padActiveRef = useRef(false);
  const touchAnchorRef = useRef({ x: 0, y: 0 });
  const flashTimerRef = useRef(0);
  const lastMotionAtRef = useRef(0);
  const sessionTokenRef = useRef<string | undefined>(prefs.sessionToken);
  const lastUiRef = useRef({ steer: 0, throttle: 0 });

  sessionTokenRef.current = prefs.sessionToken;
  joinInfoRef.current = { name: nameDraft, colorIndex, expectedPlayers: expectedPlayersDraft };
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
            sessionToken: sessionTokenRef.current,
            name: joinInfoRef.current.name,
            colorIndex: joinInfoRef.current.colorIndex,
            expectedPlayers: joinInfoRef.current.expectedPlayers,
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
          if (msg.sessionToken && msg.sessionToken !== sessionTokenRef.current) {
            sessionTokenRef.current = msg.sessionToken;
            setPrefs((prev) => {
              const next = { ...prev, sessionToken: msg.sessionToken };
              savePrefs(next);
              return next;
            });
          }
          setSnapshot(msg.snapshot);
          const found = msg.snapshot.players.find((p) => p.id === prefs.playerId);
          setMyShip(found ?? null);
        } else if (msg.type === 'snapshot' && msg.snapshot) {
          setSnapshot(msg.snapshot);
          if (msg.snapshot.phase === 'countdown' || msg.snapshot.phase === 'racing') {
            setShowLevels(false);
          }
          const ready = msg.snapshot.players.filter((p) => p.connected || p.isKeyboard).length;
          if (ready >= msg.snapshot.expectedPlayers) {
            setErrorText((prev) => (prev && prev.startsWith('Czekamy na wszystkich graczy') ? null : prev));
          }
          const found = msg.snapshot.players.find((p) => p.id === prefs.playerId);
          setMyShip(found ?? null);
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
            if ((f.rank ?? 1) === 1 || (f.points ?? 0) > 0) {
              showFlash(`Meta! ${f.rank ?? 1}. miejsce`, `+${f.points ?? 0} pkt bonusu`, '#fbbf24');
            } else {
              showFlash(`Koniec! ${f.rank ?? 2}. miejsce`, 'Pierwszy kapitan dopłynął do mety', '#38bdf8');
            }
          }
        }
      };

      ws.onclose = (ev) => {
        setWsConnected(false);
        // Stop auto-reconnecting if the host intentionally reset the room or removed this player
        if (ev.code === 4001 || ev.code === 4002) {
          setJoined(false);
          return;
        }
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
      const targetSteer = controlRef.current.steer;
      let targetThrottle = controlRef.current.throttle;
      if (autoSail && targetThrottle >= -0.05) {
        targetThrottle = Math.max(targetThrottle, 0.72);
      }

      // Snappy response with minimal inertia — especially when leveling the phone back to center!
      const isReturningToCenter =
        Math.abs(targetSteer) < Math.abs(smoothedRef.current.steer) || targetSteer === 0;
      const alpha =
        mode === 'tilt' ? (isReturningToCenter ? 0.68 : 0.48) : isReturningToCenter ? 0.72 : 0.56;
      smoothedRef.current.steer += (targetSteer - smoothedRef.current.steer) * alpha;
      smoothedRef.current.throttle +=
        (targetThrottle - smoothedRef.current.throttle) * (mode === 'tilt' ? 0.52 : 0.6);
      if (Math.abs(smoothedRef.current.steer) < 0.025 && Math.abs(targetSteer) < 0.025) {
        smoothedRef.current.steer = 0;
      }

      const steer = smoothedRef.current.steer;
      const throttle = smoothedRef.current.throttle;
      ws.send(
        JSON.stringify({
          type: 'player:input',
          steer: Number(steer.toFixed(3)),
          throttle: Number(throttle.toFixed(3)),
        } satisfies ClientToServerMessage),
      );
      const roundedSteer = Number(steer.toFixed(2));
      const roundedThrottle = Number(throttle.toFixed(2));
      if (roundedSteer !== lastUiRef.current.steer) {
        lastUiRef.current.steer = roundedSteer;
        setSteerUi(steer);
      }
      if (roundedThrottle !== lastUiRef.current.throttle) {
        lastUiRef.current.throttle = roundedThrottle;
        setThrottleUi(throttle);
      }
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
      const rawOrient =
        window.screen?.orientation?.angle ?? (window as unknown as { orientation?: number }).orientation ?? 0;
      const orient = ((Math.round(rawOrient / 90) * 90) % 360 + 360) % 360;

      // Project gravity onto screen axes to eliminate ±90° Euler sign-flips near vertical!
      const tilt = computePhoneTiltAngles(rawBeta, rawGamma, orient);
      rawTiltRef.current = { steerDeg: tilt.steerDeg, forwardDeg: tilt.forwardDeg, orient };

      if (!calibrationRef.current.hasBaseline || calibrationRef.current.orient !== orient) {
        calibrationRef.current = {
          steerDeg: tilt.steerDeg,
          forwardDeg: tilt.forwardDeg,
          orient,
          hasBaseline: true,
        };
        controlRef.current.steer = 0;
        return;
      }

      const dSteerDeg = tilt.steerDeg - calibrationRef.current.steerDeg;
      const tiltForward = tilt.forwardDeg - calibrationRef.current.forwardDeg;

      // Calm, kid-friendly tilt curve: generous deadzone (7.5°), gentle full turn at 48°, softer cap (0.76)
      const applySoftCurve = (deg: number, dz: number, maxDeg: number, power: number) => {
        if (Math.abs(deg) <= dz) return 0;
        const sign = deg > 0 ? 1 : -1;
        const norm = Math.min(1, (Math.abs(deg) - dz) / (maxDeg - dz));
        return sign * Math.pow(norm, power);
      };

      const steer = applySoftCurve(dSteerDeg, 7.5, 48, 1.45) * 0.76;
      const throttle = autoSail
        ? tiltForward < -28
          ? -0.2
          : Math.min(0.88, Math.max(0.58, 0.72 + tiltForward / 90))
        : applySoftCurve(tiltForward, 7, 38, 1.3);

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
    smoothedRef.current = { steer: 0, throttle: autoSail ? 0.72 : 0 };
    calibrationRef.current.hasBaseline = false;
    setTiltEnabled(true);
    setMode('tilt');
  };

  const handleCalibrate = () => {
    calibrationRef.current = {
      steerDeg: rawTiltRef.current.steerDeg,
      forwardDeg: rawTiltRef.current.forwardDeg,
      orient: rawTiltRef.current.orient,
      hasBaseline: true,
    };
    controlRef.current.steer = 0;
    smoothedRef.current.steer = 0;
    setSteerUi(0);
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

  // Virtual finger steering handlers (smooth & immediately responsive)
  const updateTouchControl = (clientX: number, clientY: number) => {
    const rect = padRef.current?.getBoundingClientRect();
    if (!rect) return;
    const maxR = Math.min(rect.width, rect.height) * 0.34;
    const dx = clientX - touchAnchorRef.current.x;
    const dy = clientY - touchAnchorRef.current.y;
    const rawSteer = dx / Math.max(44, maxR);
    const absS = Math.abs(rawSteer);
    const steer =
      absS <= 0.06
        ? 0
        : Math.sign(rawSteer) * Math.pow(Math.min(1, (absS - 0.06) / 0.94), 1.12) * 0.92;
    const forward = Math.max(-0.45, Math.min(0.95, -dy / Math.max(44, maxR)));
    controlRef.current.steer = steer;
    controlRef.current.throttle = autoSail && forward >= -0.2 ? Math.max(0.72, forward) : forward;
  };

  const handlePadDown = (e: React.PointerEvent<HTMLDivElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Some browsers reject capture on synthetic events
    }
    padActiveRef.current = true;
    touchAnchorRef.current = { x: e.clientX, y: e.clientY };
    updateTouchControl(e.clientX, e.clientY);
  };

  const handlePadMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!padActiveRef.current) return;
    updateTouchControl(e.clientX, e.clientY);
  };

  const handlePadUp = (e: React.PointerEvent<HTMLDivElement>) => {
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
    padActiveRef.current = false;
    controlRef.current.steer = 0;
    controlRef.current.throttle = 0;
  };

  const setHeldDirection = (side: 'left' | 'right', pressed: boolean) => {
    heldDirRef.current[side] = pressed;
    const { left, right } = heldDirRef.current;
    if (left && !right) {
      controlRef.current.steer = -0.82;
      controlRef.current.throttle = 0.78;
    } else if (right && !left) {
      controlRef.current.steer = 0.82;
      controlRef.current.throttle = 0.78;
    } else {
      controlRef.current.steer = 0;
      controlRef.current.throttle = 0;
    }
  };

  const handleStartFromPhone = useCallback(() => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    triggerVibrate(45);
    setShowLevels(false);
    ws.send(JSON.stringify({ type: 'player:start_race' } satisfies ClientToServerMessage));
  }, [triggerVibrate]);

  const handleSelectLevelFromPhone = useCallback(
    (levelId: number, isDailyMode: boolean) => {
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      triggerVibrate(30);
      setShowLevels(false);
      ws.send(
        JSON.stringify({
          type: 'player:select_level',
          levelId,
          isDailyMode,
        } satisfies ClientToServerMessage),
      );
    },
    [triggerVibrate],
  );

  const handleSetExpectedPlayersFromPhone = useCallback(
    (count: number) => {
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      triggerVibrate(25);
      ws.send(
        JSON.stringify({
          type: 'player:set_expected_players',
          expectedPlayers: count,
        } satisfies ClientToServerMessage),
      );
    },
    [triggerVibrate],
  );

  const currentLevel = useMemo(
    () => getLevelById(snapshot?.levelId ?? 1),
    [snapshot?.levelId],
  );
  const handleNextLevelFromPhone = useCallback(() => {
    const nextId = currentLevel.id < LEVELS.length ? currentLevel.id + 1 : 1;
    handleSelectLevelFromPhone(nextId, false);
  }, [currentLevel.id, handleSelectLevelFromPhone]);

  const dailyChallenge = snapshot?.dailyChallenge ?? getDailyChallenge();
  const dailyLevel = useMemo(
    () => getLevelById(dailyChallenge.levelId),
    [dailyChallenge.levelId],
  );
  const canChangeLevel = snapshot?.phase === 'lobby' || snapshot?.phase === 'finished';
  const expectedPlayers = snapshot?.expectedPlayers ?? 1;
  const readyCount = useMemo(
    () => (snapshot?.players ?? []).filter((p) => p.connected || p.isKeyboard).length,
    [snapshot?.players],
  );
  const isLeader = Boolean(snapshot?.leaderPlayerId && snapshot.leaderPlayerId === prefs.playerId);
  const waitingForPlayers = readyCount < expectedPlayers;
  const canStartFromPhone = wsConnected && !waitingForPlayers;
  const activeColor = myShip?.color ?? PLAYER_PALETTES[colorIndex].color;
  const needsRejoin = Boolean(
    errorText && (errorText.includes('zresetowany') || errorText.includes('odłączony')),
  );

  // --- JOIN SCREEN ---
  if (!joined) {
    return (
      <div className="flex h-full w-full flex-col justify-between overflow-y-auto bg-[#082032] p-5 text-white">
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
                  <span className="max-w-full truncate text-[11px] font-medium text-sky-100">{pal.name.split(' ')[1] ?? pal.name}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-sky-200/85">
              <Users className="h-3.5 w-3.5 text-amber-300" />
              Oczekiwana liczba graczy
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setExpectedPlayersDraft(n)}
                  className={`rounded-lg py-2.5 font-mono text-sm font-bold transition-colors cursor-pointer ${
                    expectedPlayersDraft === n
                      ? 'bg-amber-400 text-[#082032]'
                      : 'border border-white/15 bg-white/5 text-sky-100 hover:bg-white/10'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] leading-snug text-sky-200/70">
              Jeśli wchodzisz jako pierwszy, ustaw ilu graczy ma dołączyć — gra poczeka na wszystkich.
            </p>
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
        className="flex shrink-0 items-center justify-between gap-3 border-b border-white/12 px-4 py-3"
        style={{ borderTop: `4px solid ${activeColor}` }}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: activeColor }} />
            <span className="truncate font-display text-base font-bold">{myShip?.name ?? nameDraft}</span>
          </div>
          <div className="truncate text-[11px] text-sky-200/80 tabular-nums">
            {wsConnected ? `Plansza ${currentLevel.id}: ${currentLevel.name}` : 'Łączenie…'}
          </div>
        </div>

        <div className="shrink-0 text-right font-mono tabular-nums">
          <div className="whitespace-nowrap text-sm font-bold text-amber-300">
            {myShip?.visitedPortIds.length ?? 0}/{currentLevel.ports.length} porty
          </div>
          <div className="whitespace-nowrap text-[11px] text-sky-200/80">{myShip?.score ?? 0} pkt</div>
        </div>
      </div>

      {errorText && (
        <div className="mx-4 mt-3 flex flex-col items-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/20 px-3.5 py-2.5 text-center text-xs text-rose-100">
          <span>{errorText}</span>
          {needsRejoin && (
            <button
              type="button"
              onClick={() => {
                setErrorText(null);
                setSnapshot(null);
                setMyShip(null);
                setJoined(false);
              }}
              className="rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/25 cursor-pointer"
            >
              Dołącz ponownie
            </button>
          )}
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
      <div className="mx-3 mt-3 flex shrink-0 items-center gap-2 sm:mx-4">
        <div className="flex min-w-0 flex-1 rounded-xl bg-[#061826] p-1">
          <button
            type="button"
            onClick={() => requestTiltPermissionAndStart()}
            disabled={!tiltSupported}
            className={`flex flex-1 items-center justify-center gap-1 rounded-lg px-2 py-2.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap sm:gap-1.5 sm:text-xs ${
              mode === 'tilt' ? 'bg-amber-400 text-[#082032]' : 'text-sky-100/80'
            } ${!tiltSupported ? 'opacity-40' : ''}`}
          >
            <Smartphone className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
            Pochylenie
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('touch');
              heldDirRef.current = { left: false, right: false };
              controlRef.current = { steer: 0, throttle: 0 };
              smoothedRef.current = { steer: 0, throttle: autoSail ? 0.72 : 0 };
            }}
            className={`flex flex-1 items-center justify-center gap-1 rounded-lg px-2 py-2.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap sm:gap-1.5 sm:text-xs ${
              mode === 'touch' ? 'bg-amber-400 text-[#082032]' : 'text-sky-100/80'
            }`}
          >
            <Hand className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
            Palcem
          </button>
        </div>

        <button
          type="button"
          onClick={() => setAutoSail((v) => !v)}
          className={`flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-2.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap sm:gap-1.5 sm:px-3 sm:text-xs ${
            autoSail
              ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
              : 'border-white/15 bg-white/5 text-sky-100/75'
          }`}
          title="Automatyczne płynięcie do przodu"
        >
          <Wind className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
          Auto-wiatr
        </button>
      </div>

      {/* Main Steering Area */}
      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto p-4">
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
            {waitingForPlayers && (
              <div className="mt-4 rounded-lg border border-amber-300/35 bg-amber-400/15 px-3 py-2 text-xs font-medium text-amber-200 tabular-nums">
                Czekamy na wszystkich graczy ({readyCount}/{expectedPlayers})
              </div>
            )}
            {isLeader && (
              <div className="mt-3 rounded-xl border border-white/10 bg-[#061826]/70 p-2.5">
                <div className="mb-1.5 text-[11px] font-medium text-sky-200/80">
                  Oczekiwana liczba graczy (lider)
                </div>
                <div className="grid grid-cols-6 gap-1">
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => handleSetExpectedPlayersFromPhone(n)}
                      className={`rounded-md py-1.5 font-mono text-xs font-bold cursor-pointer ${
                        expectedPlayers === n
                          ? 'bg-amber-400 text-[#082032]'
                          : 'border border-white/15 bg-white/5 text-sky-100'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="mt-4 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleNextLevelFromPhone}
                disabled={!wsConnected}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 py-3.5 font-display text-lg font-bold text-[#082032] shadow-lg hover:bg-amber-300 active:scale-[0.99] disabled:opacity-50 cursor-pointer"
              >
                Następna plansza
                <ArrowRight className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={handleStartFromPhone}
                disabled={!canStartFromPhone}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 py-3 text-sm font-semibold text-white hover:bg-white/15 active:scale-[0.99] disabled:opacity-50 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                {waitingForPlayers ? `Czekam (${readyCount}/${expectedPlayers})` : 'Powtórz wyścig'}
              </button>
              <button
                type="button"
                onClick={() => setShowLevels(true)}
                disabled={!wsConnected}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-2.5 text-sm font-medium text-sky-100 hover:bg-white/10 disabled:opacity-50 cursor-pointer"
              >
                <MapIcon className="h-4 w-4 text-sky-300" />
                Zmień planszę (10)
              </button>
            </div>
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
            <div className="relative flex h-48 w-48 shrink-0 items-center justify-center rounded-full border-4 border-amber-300/45 bg-[#061826] shadow-inner sm:h-56 sm:w-56">
              <div
                className="flex h-36 w-36 items-center justify-center rounded-full border-4 transition-transform duration-75 sm:h-44 sm:w-44"
                style={{
                  borderColor: activeColor,
                  transform: `rotate(${steerUi * 55}deg)`,
                }}
              >
                <Compass className="h-20 w-20 text-amber-300 sm:h-24 sm:w-24" />
              </div>
              <div className="absolute -bottom-3 rounded-lg border border-white/15 bg-[#0d2e47] px-3 py-1 font-mono text-xs text-sky-100 tabular-nums whitespace-nowrap">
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
              className="touch-none relative flex min-h-[160px] w-full max-w-sm flex-1 items-center justify-center overflow-hidden rounded-3xl border-2 border-dashed border-amber-300/40 bg-[#061826]"
            >
              <div className="pointer-events-none px-4 text-center">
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

            {/* Extra big left/right buttons for little kids (multi-touch & capture safe) */}
            <div className="grid w-full max-w-sm grid-cols-2 gap-3 pb-2">
              <button
                type="button"
                onPointerDown={(e) => {
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Ignore capture errors
                  }
                  setHeldDirection('left', true);
                }}
                onPointerUp={() => setHeldDirection('left', false)}
                onPointerCancel={() => setHeldDirection('left', false)}
                className="touch-none rounded-2xl border border-white/15 bg-white/10 py-5 font-display text-xl font-bold active:bg-amber-400 active:text-[#082032] cursor-pointer"
              >
                ◄ Lewo
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Ignore capture errors
                  }
                  setHeldDirection('right', true);
                }}
                onPointerUp={() => setHeldDirection('right', false)}
                onPointerCancel={() => setHeldDirection('right', false)}
                className="touch-none rounded-2xl border border-white/15 bg-white/10 py-5 font-display text-xl font-bold active:bg-amber-400 active:text-[#082032] cursor-pointer"
              >
                Prawo ►
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Lobby controls footer (every player can pick a map & wait/start from their phone!) */}
      {snapshot?.phase === 'lobby' && (
        <div className="flex shrink-0 flex-col gap-2 border-t border-white/12 bg-[#061826] px-3 py-3 sm:px-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span
              className={`font-medium tabular-nums ${
                waitingForPlayers ? 'text-amber-300' : 'text-emerald-300'
              }`}
            >
              {waitingForPlayers
                ? `Czekamy na graczy: ${readyCount}/${expectedPlayers}`
                : `Wszyscy gotowi (${readyCount}/${expectedPlayers})`}
            </span>
            {isLeader && (
              <div className="flex items-center gap-1">
                <span className="mr-0.5 text-sky-200/75">Gracze:</span>
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => handleSetExpectedPlayersFromPhone(n)}
                    className={`h-6 w-6 rounded font-mono text-[11px] font-bold cursor-pointer ${
                      expectedPlayers === n
                        ? 'bg-amber-400 text-[#082032]'
                        : 'border border-white/15 bg-white/5 text-sky-100'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="flex w-full items-center gap-2">
            <button
              type="button"
              onClick={() => setShowLevels(true)}
              disabled={!wsConnected}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-semibold text-white hover:bg-white/15 active:scale-[0.99] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <MapIcon className="h-4 w-4 shrink-0 text-sky-300" />
              Plansze ({currentLevel.id}/10)
            </button>
            <button
              type="button"
              onClick={handleStartFromPhone}
              disabled={!canStartFromPhone}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3 font-display text-base font-bold text-[#082032] shadow-lg hover:bg-amber-300 active:scale-[0.99] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Play className="h-4 w-4 shrink-0 fill-current" />
              {waitingForPlayers ? `Czekam (${readyCount}/${expectedPlayers})` : 'Start'}
            </button>
          </div>
        </div>
      )}

      {/* Mobile level selector sheet */}
      {showLevels && canChangeLevel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#04131f]/85 p-3">
          <div className="relative flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-amber-300/30 bg-[#0a253a] p-4 text-white shadow-2xl">
            <button
              type="button"
              onClick={() => setShowLevels(false)}
              className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/80 hover:bg-white/15 cursor-pointer"
              aria-label="Zamknij wybór plansz"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="mb-3 pr-11">
              <div className="text-[11px] font-medium text-amber-300">Wybierz trasę dla wszystkich</div>
              <h2 className="font-display text-xl font-bold">Plansze (10)</h2>
            </div>

            <div className="touch-pan-y min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
              <button
                type="button"
                onClick={() => handleSelectLevelFromPhone(dailyChallenge.levelId, true)}
                className={`flex w-full items-center justify-between gap-2 rounded-xl border p-3 text-left cursor-pointer ${
                  snapshot?.isDailyMode
                    ? 'border-amber-300 bg-amber-400/20'
                    : 'border-amber-300/35 bg-amber-400/10 hover:bg-amber-400/15'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-400 text-[#082032]">
                    <Calendar className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-amber-200">
                      Wyzwanie dnia · +{dailyChallenge.bonusPoints} pkt
                    </div>
                    <div className="truncate font-display text-sm font-bold text-white">
                      {dailyChallenge.title} — {dailyLevel.name}
                    </div>
                  </div>
                </div>
                {snapshot?.isDailyMode && <Check className="h-4 w-4 shrink-0 text-amber-300" />}
              </button>

              {LEVELS.map((lvl) => {
                const isSelected = !snapshot?.isDailyMode && currentLevel.id === lvl.id;
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => handleSelectLevelFromPhone(lvl.id, false)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl border p-3 text-left cursor-pointer ${
                      isSelected
                        ? 'border-amber-300 bg-white/15'
                        : 'border-white/12 bg-white/5 hover:bg-white/10'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px] text-sky-200/80">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: THEME_SWATCH[lvl.theme] }}
                        />
                        <span>
                          {lvl.id}. {THEME_NAMES[lvl.theme]}
                        </span>
                        <span>·</span>
                        <span>{lvl.difficulty}</span>
                      </div>
                      <div className="mt-0.5 truncate font-display text-sm font-bold text-white">
                        {lvl.name}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 text-[11px] font-mono text-sky-100/80 tabular-nums">
                      <span>{lvl.ports.length} porty</span>
                      {isSelected && <Check className="h-4 w-4 text-amber-300" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
