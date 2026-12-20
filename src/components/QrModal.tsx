import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Check, X, Smartphone, Keyboard, Trash2 } from 'lucide-react';
import type { ShipState } from '../../shared/gameTypes';

interface QrModalProps {
  roomCode: string;
  joinUrl: string;
  isLocalhostHint: boolean;
  players: ShipState[];
  onClose: () => void;
  onAddKeyboardPlayer: () => void;
  onRemovePlayer: (playerId: string) => void;
  onStartRace: () => void;
}

export function QrModal({
  roomCode,
  joinUrl,
  isLocalhostHint,
  players,
  onClose,
  onAddKeyboardPlayer,
  onRemovePlayer,
  onStartRace,
}: QrModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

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

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#04131f]/78 p-4">
      <div className="relative w-full max-w-2xl rounded-2xl border border-amber-300/25 bg-[#0a253a] p-6 text-white shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/80 hover:bg-white/15 hover:text-white cursor-pointer"
          aria-label="Zamknij okno QR"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-5">
          <p className="text-xs font-medium text-amber-300">Dołącz bez instalowania · Tylko przeglądarka</p>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-tight">Połącz telefony przez kod QR</h2>
        </div>

        <div className="grid gap-6 md:grid-cols-[240px_1fr]">
          <div className="flex flex-col items-center rounded-xl bg-white p-4 text-[#082032]">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`Kod QR do pokoju ${roomCode}`}
                className="h-48 w-48 rounded-md"
              />
            ) : (
              <div className="flex h-48 w-48 items-center justify-center rounded-md bg-slate-100 text-xs text-slate-500">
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

          <div className="flex flex-col justify-between gap-4">
            <div>
              <div className="text-sm leading-relaxed text-sky-100/90">
                Zeskanuj kod aparatem telefonu Samsung (Chrome lub Samsung Internet). Telefon zamieni się w ster pochylenia lub ster dotykowy.
              </div>

              <div className="mt-3 flex items-center gap-2 rounded-lg border border-white/15 bg-[#061826] px-3 py-2">
                <span className="min-w-0 flex-1 truncate font-mono text-xs text-sky-200">{joinUrl}</span>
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
                <p className="mt-2 text-xs text-amber-200/90">
                  W sieci domowej Wi‑Fi telefony muszą być podłączone do tego samego routera co komputer.
                </p>
              )}

              <div className="mt-4">
                <div className="mb-2 flex items-center justify-between text-xs text-sky-200/80">
                  <span>Podłączeni kapitanowie ({players.length}/6)</span>
                  <button
                    type="button"
                    onClick={onAddKeyboardPlayer}
                    className="flex items-center gap-1 text-amber-300 hover:text-amber-200 cursor-pointer whitespace-nowrap"
                  >
                    <Keyboard className="h-3.5 w-3.5" />
                    Dodaj gracza z klawiatury
                  </button>
                </div>

                {players.length === 0 ? (
                  <div className="flex items-center gap-2 rounded-lg border border-dashed border-white/20 px-3 py-4 text-xs text-sky-100/70">
                    <Smartphone className="h-4 w-4 shrink-0 text-amber-300" />
                    <span>Czekam na telefony… Możesz też od razu wcisnąć Start i zagrać strzałkami lub WSAD.</span>
                  </div>
                ) : (
                  <ul className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                    {players.map((p) => (
                      <li
                        key={p.id}
                        className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/40"
                            style={{ backgroundColor: p.color }}
                          />
                          <span className="truncate font-medium">{p.name}</span>
                          <span className="text-xs text-sky-200/70 whitespace-nowrap">
                            {p.isKeyboard ? 'Klawiatura' : p.connected ? 'Telefon' : 'Odłączony'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemovePlayer(p.id)}
                          className="ml-2 rounded p-1 text-white/50 hover:bg-white/10 hover:text-rose-300 cursor-pointer"
                          aria-label={`Usuń gracza ${p.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-white/15 px-4 py-2 text-sm font-medium text-sky-100 hover:bg-white/10 cursor-pointer whitespace-nowrap"
              >
                Wróć do mapy
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onStartRace();
                }}
                className="rounded-lg bg-amber-400 px-5 py-2 text-sm font-bold text-[#082032] hover:bg-amber-300 cursor-pointer whitespace-nowrap"
              >
                Start wyścigu
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
