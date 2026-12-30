import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Check, X, Smartphone, Keyboard, Trash2, RotateCcw, Users } from 'lucide-react';
import type { ShipState } from '../../shared/gameTypes';

interface QrModalProps {
  roomCode: string;
  joinUrl: string;
  isLocalhostHint: boolean;
  players: ShipState[];
  expectedPlayers: number;
  readyCount: number;
  leaderPlayerId: string | null;
  canEditRoomSettings: boolean;
  canStartRace: boolean;
  onClose: () => void;
  onAddKeyboardPlayer: () => void;
  onRemovePlayer: (playerId: string) => void;
  onChangeExpectedPlayers: (count: number) => void;
  onChangeRoomCode: (code: string) => void;
  onResetRoom: () => void;
  onStartRace: () => void;
}

export function QrModal({
  roomCode,
  joinUrl,
  isLocalhostHint,
  players,
  expectedPlayers,
  readyCount,
  leaderPlayerId,
  canEditRoomSettings,
  canStartRace,
  onClose,
  onAddKeyboardPlayer,
  onRemovePlayer,
  onChangeExpectedPlayers,
  onChangeRoomCode,
  onResetRoom,
  onStartRace,
}: QrModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [roomDraft, setRoomDraft] = useState(roomCode);

  useEffect(() => {
    setRoomDraft(roomCode);
  }, [roomCode]);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(joinUrl, {
      width: 280,
      margin: 2,
      color: { dark: '#082032', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [joinUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleApplyRoomCode = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = roomDraft.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (!clean || clean === roomCode) {
      setRoomDraft(roomCode);
      return;
    }
    onChangeRoomCode(clean);
  };

  const waitingForPlayers = readyCount < expectedPlayers;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#04131f]/78 p-3 sm:p-4">
      <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto overflow-x-hidden rounded-2xl border border-amber-300/25 bg-[#0a253a] p-5 sm:p-6 text-white shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/80 hover:bg-white/15 hover:text-white cursor-pointer"
          aria-label="Zamknij okno QR"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-5 pr-12">
          <p className="text-xs font-medium text-amber-300">Dołącz bez instalowania · Tylko przeglądarka</p>
          <h2 className="mt-1 font-display text-xl font-bold tracking-tight sm:text-2xl">Połącz telefony przez kod QR</h2>
        </div>

        <div className="grid gap-5 md:grid-cols-[224px_minmax(0,1fr)] md:gap-6">
          <div className="mx-auto flex w-full max-w-[240px] flex-col items-center rounded-xl bg-white p-4 text-[#082032] md:max-w-none">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`Kod QR do pokoju ${roomCode}`}
                className="h-44 w-44 rounded-md sm:h-48 sm:w-48"
              />
            ) : (
              <div className="flex h-44 w-44 items-center justify-center rounded-md bg-slate-100 text-xs text-slate-500 sm:h-48 sm:w-48">
                Generowanie kodu...
              </div>
            )}
            <div className="mt-3 text-center">
              <div className="text-[11px] font-medium text-slate-500">Kod pokoju</div>
              <div className="font-mono text-2xl font-semibold tracking-widest text-[#082032] tabular-nums">
                {roomCode}
              </div>
            </div>
          </div>

          <div className="flex min-w-0 flex-col justify-between gap-4">
            <div className="min-w-0 space-y-3.5">
              <p className="text-sm leading-relaxed text-sky-100/90">
                Zeskanuj kod aparatem telefonu (Chrome lub Samsung Internet). Wszyscy gracze w pokoju grają zawsze na tej samej planszy.
              </p>

              <div className="flex w-full min-w-0 items-center gap-2 overflow-hidden rounded-lg border border-white/15 bg-[#061826] px-3 py-2">
                <span
                  className="min-w-0 flex-1 truncate font-mono text-xs text-sky-200"
                  title={joinUrl}
                >
                  {joinUrl}
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex shrink-0 items-center gap-1.5 rounded-md bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/20 cursor-pointer whitespace-nowrap"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Skopiowano' : 'Kopiuj'}
                </button>
              </div>

              {isLocalhostHint && (
                <p className="text-xs leading-snug text-amber-200/90">
                  W sieci domowej Wi‑Fi telefony muszą być podłączone do tego samego routera co komputer.
                </p>
              )}

              {/* Expected players & waiting gate */}
              <div className="min-w-0 rounded-xl border border-white/12 bg-[#061826]/70 p-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-1.5 font-medium text-sky-100">
                    <Users className="h-3.5 w-3.5 text-amber-300" />
                    Oczekiwani gracze
                  </span>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      waitingForPlayers ? 'text-amber-300' : 'text-emerald-300'
                    }`}
                  >
                    Gotowi: {readyCount}/{expectedPlayers}
                  </span>
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <button
                      key={n}
                      type="button"
                      disabled={!canEditRoomSettings}
                      onClick={() => onChangeExpectedPlayers(n)}
                      className={`rounded-md py-1.5 font-mono text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer ${
                        expectedPlayers === n
                          ? 'bg-amber-400 text-[#082032]'
                          : 'border border-white/15 bg-white/5 text-sky-100 hover:bg-white/15'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 text-[11px] leading-snug text-sky-200/75">
                  Pierwszy kapitan może ustawić liczbę graczy przy wejściu — gra poczeka, aż wszyscy dołączą.
                </p>
              </div>

              <div className="min-w-0">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-sky-200/80">
                  <span>Podłączeni kapitanowie ({players.length}/6)</span>
                  <button
                    type="button"
                    onClick={onAddKeyboardPlayer}
                    className="flex shrink-0 items-center gap-1 text-amber-300 hover:text-amber-200 cursor-pointer whitespace-nowrap"
                  >
                    <Keyboard className="h-3.5 w-3.5" />
                    Dodaj gracza z klawiatury
                  </button>
                </div>

                {players.length === 0 ? (
                  <div className="flex items-start gap-2.5 rounded-lg border border-dashed border-white/20 px-3 py-3 text-xs leading-relaxed text-sky-100/75">
                    <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                    <span>
                      {expectedPlayers > 1
                        ? `Czekam na ${expectedPlayers} kapitanów…`
                        : 'Czekam na telefony… Możesz też od razu wcisnąć Start i zagrać strzałkami lub WSAD.'}
                    </span>
                  </div>
                ) : (
                  <ul className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                    {players.map((p) => (
                      <li
                        key={p.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          <span
                            className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/40"
                            style={{ backgroundColor: p.color }}
                          />
                          <span className="truncate font-medium">{p.name}</span>
                          <span className="shrink-0 text-xs text-sky-200/70 whitespace-nowrap">
                            {p.isKeyboard ? 'Klawiatura' : p.connected ? 'Telefon' : 'Odłączony'}
                            {p.id === leaderPlayerId ? ' · Lider' : ''}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemovePlayer(p.id)}
                          className="shrink-0 rounded p-1 text-white/50 hover:bg-white/10 hover:text-rose-300 cursor-pointer"
                          aria-label={`Usuń gracza ${p.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Room code change + room reset */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#061826]/60 px-3 py-2.5">
                <form onSubmit={handleApplyRoomCode} className="flex min-w-0 flex-1 items-center gap-1.5">
                  <input
                    type="text"
                    value={roomDraft}
                    onChange={(e) =>
                      setRoomDraft(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))
                    }
                    maxLength={6}
                    placeholder="KOD"
                    aria-label="Kod pokoju"
                    className="w-24 min-w-0 rounded-md border border-white/15 bg-[#082032] px-2.5 py-1.5 font-mono text-xs font-semibold tracking-wider text-white placeholder-white/40 focus:border-amber-300 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="shrink-0 rounded-md bg-white/10 px-2.5 py-1.5 text-xs font-medium text-sky-100 hover:bg-white/20 cursor-pointer whitespace-nowrap"
                  >
                    Zmień pokój
                  </button>
                </form>

                <button
                  type="button"
                  onClick={onResetRoom}
                  className="flex shrink-0 items-center gap-1.5 rounded-md border border-rose-400/30 bg-rose-500/15 px-2.5 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/25 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Resetuj pokój
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-white/15 px-4 py-2 text-sm font-medium text-sky-100 hover:bg-white/10 cursor-pointer whitespace-nowrap"
              >
                Wróć do mapy
              </button>
              <button
                type="button"
                disabled={!canStartRace}
                onClick={() => {
                  onClose();
                  onStartRace();
                }}
                className="rounded-lg bg-amber-400 px-5 py-2 text-sm font-bold text-[#082032] hover:bg-amber-300 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
              >
                {canStartRace ? 'Start wyścigu' : `Czekam (${readyCount}/${expectedPlayers})`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
