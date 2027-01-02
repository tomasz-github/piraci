# AGENTS.md — Developer & AI Agent Guide

This document describes repository conventions and proven engineering patterns for building and maintaining **Kurs na Port**. Read this before modifying server code, physics, 3D geometry, mobile tilt controls, or multiplayer room flows.

---

## 1. Repository Layout & Runtime Rules

- `server.ts` — Express + WebSocket (`ws`) authoritative game server (30 Hz tick, room lifecycle, `/api/server-info`, `/api/health`, `/ws`).
- `shared/gameTypes.ts` — Shared TypeScript types, `PLAYER_PALETTES`, and WebSocket message contracts.
- `shared/physics.ts` — Pure math shared between server, client, and tests (tilt gravity projection, island contours, collisions, scoring, sanitizers).
- `shared/levels.ts` — Handcrafted data for all 10 levels and daily challenge rotation.
- `src/components/HostBoard.tsx` — Host 3D screen, lobby/QR modal, keyboard steering (`WASD`/Arrows), `localStorage` leaderboard integration.
- `src/components/PhoneController.tsx` — Mobile controller UI (`/?play=1&room=CODE`), tilt + touch steering, Wake Lock, haptics, auto-reconnect.
- `src/game/SeaSceneEngine.ts` & `src/game/models.ts` — Three.js rendering, pooled `InstancedMesh` VFX, organic island/isthmus/breakwater/port geometry.
- `tests/` — Unit tests executed with `tsx --test tests/*.test.ts`.

### Critical Node 22 / Import Rules

1. **Production runs directly via Node 22 (`"start": "node server.ts"`)**. Keep explicit `.ts` relative extensions on imports inside `server.ts` and `shared/*.ts` (for example, `import { ... } from './shared/physics.ts';`). Removing `.ts` breaks `npm start`.
2. **Dynamic Vite import only in dev**: `server.ts` imports `'vite'` dynamically only when `NODE_ENV !== 'production'`. Do not move Vite to a top-level import in `server.ts`.
3. **Port `3000` & HMR**: The dev server binds to `process.env.PORT || 3000` on `0.0.0.0`. Keep `vite.config.ts` free of Express middleware.
4. **Tests**: `tests/*.test.ts` run under `tsx --test` and currently pass with `npm test`. Check `.github/workflows/ci.yml` — it uses `npm install` (the repo tracks `bun.lock` rather than `package-lock.json`), then runs `npm run lint`, `npm test`, and `npm run build`.

---

## 2. How to Implement Comfortable Phone Tilt Steering

Phone tilt steering feels awful—or completely breaks—if implemented naively. Follow every rule below (reference implementation: `shared/physics.ts` + `src/components/PhoneController.tsx`).

### Rule A: Never subtract raw Euler `beta`/`gamma` angles

**The bug:** W3C `DeviceOrientationEvent` reports Euler angles (`beta`, `gamma`). When a player holds a phone comfortably tilted upright and rocks across vertical (`±90°`), `gamma` jumps or reverses sign while the phone is still tilted the same way. Subtracting raw `beta`/`gamma` causes sudden left↔right steering flips.

**The solution:** Always project the **gravity vector** onto the phone's screen axes first (see `computePhoneTiltAngles` in `shared/physics.ts`):

```ts
// Gravity vector in device frame (x = right edge, y = top edge, z = out of screen)
const gX = Math.cos(b) * Math.sin(g);
const gY = -Math.sin(b);
const gZ = -Math.cos(b) * Math.cos(g);

// Normalize screen orientation to one of: 0 | 90 | 180 | 270
// Rotate (gX, gY) into player-facing screen axes (gRight, gUp)
const orient = ((Math.round(screenAngle / 90) * 90) % 360 + 360) % 360;
let gRight = gX;
let gUp = gY;
if (orient === 90)       { gRight = -gY; gUp =  gX; } // landscape-left
else if (orient === 180) { gRight = -gX; gUp = -gY; } // upside-down portrait
else if (orient === 270) { gRight =  gY; gUp = -gX; } // landscape-right

const steerDeg   = Math.asin(clamp(gRight, -1, 1)) * (180 / Math.PI);
const forwardDeg = Math.atan2(gUp, -gZ) * (180 / Math.PI);
```

- `steerDeg` is strictly continuous in `[-90, 90]`: negative = tilted left (port / *bakburta*), positive = tilted right (starboard / *sterburta*).
- Always test a pitch sweep across vertical (e.g., `20°` to `130°`) in all four orientations (`0`, `90`, `180`, `270`). See `tests/steering.test.ts`.

### Rule B: Keep ship steering strictly ship-relative

In `server.ts`, heading `angle` uses `forward = (Math.sin(angle), Math.cos(angle))`.
With camera looking down from `+Y` onto the XZ plane:
- Turning **port (left)** for `steer < 0` requires **increasing** `angle`:
  ```ts
  player.angle = normalizeAngle(player.angle - steer * turnRate * steerStrength * DT);
  ```
- Turning **starboard (right)** for `steer > 0` requires **decreasing** `angle`.

Verify this with a cross-product check (`forward × desiredDir`) across all 4 cardinal headings (`0`, `π/2`, `π`, `-π/2`) whenever changing steering math.

### Rule C: Tune for low inertia, comfort, and kids

The repository's current calibrated tuning values work well on phones:

| Parameter | Value | Why |
| --- | --- | --- |
| Deadzone | `7.5°` (steering), `7°` (throttle) | Prevents micro-drift when holding the phone naturally |
| Full-deflection angle | `48°` (steering), `38°` (throttle) | Comfortable wrist tilt without awkward rotation |
| Curve exponent | `1.45` (steering), `1.3` (throttle) | Gentle near center, responsive on wide turns |
| Max tilt steer cap | `0.76` | Prevents sudden spin-outs compared to raw `1.0` |
| Client send rate | `20 Hz` (`50 ms`) | Smooth without flooding Wi-Fi |
| Asymmetric smoothing (`alpha`) | Tilt: `0.68` return / `0.48` turn; Touch: `0.72` / `0.56` | Stops turning quickly the moment you level the phone |
| Zero-snap threshold | `|smoothed| < 0.025 && |target| < 0.025` → `0` | Eliminates lingering drift |
| Auto-sail baseline | `0.72` (range `0.58–0.88`, reverse `-0.2` if `tiltForward < -28°`) | Kids can focus on steering without holding gas |
| Server rudder rates | Phone: `24.0` return / `18.0` turn; Keyboard: `22.0` / `16.0` | Crisp, predictable server-side response |

### Rule D: Orientation, calibration, permissions, and fallbacks

1. **Auto-rebaseline on orientation change**: If `!calibrationRef.current.hasBaseline || calibrationRef.current.orient !== orient`, store the current `(steerDeg, forwardDeg, orient)` as the new neutral baseline and zero `controlRef.current.steer`.
2. **Manual "Zero / Calibrate" button**: Players often lift their phone right as the first sensor event fires. Always expose a one-tap calibration button that snapshots the current gravity projection, zeroes smoothed steering, and gives haptic confirmation (`navigator.vibrate(35)`).
3. **iOS 13+ permission gate**: Inside a user click/tap handler (never inside `useEffect`), check `typeof DeviceOrientationEvent.requestPermission === 'function'`. If denied or throwing, fall back cleanly to touch steering with a clear message.
4. **HTTPS requirement**: Modern mobile browsers block or omit `DeviceOrientationEvent` over insecure HTTP (except `localhost`). Detect missing events after ~2.4 s and show a friendly notice directing the player to touch mode.
5. **Screen Wake Lock**: Request `navigator.wakeLock.request('screen')` after joining and re-acquire on `visibilitychange` when `document.visibilityState === 'visible'` so the phone screen does not dim mid-race.
6. **Touch fallback**: Always offer both a drag steering pad and hold-left/hold-right buttons with pointer capture cleanup on `pointerup`/`pointercancel`.

---

## 3. How to Implement Zero-Install QR Multiplayer Joining

### Room URL & Discovery Flow

1. Host opens `/` and connects to `/ws` with `{ type: 'host:join', roomCode }`.
2. Host calls `GET /api/server-info` to obtain:
   - `publicBaseUrl`: Uses `process.env.APP_URL` when configured, otherwise `<x-forwarded-proto>://<x-forwarded-host|host>`.
   - `lanBaseUrl`: Uses `http://<first-lan-ip>:<PORT>` when running on `localhost` without `APP_URL`, otherwise `publicBaseUrl`.
3. QR code encodes:
   ```text
   <baseUrl>/?play=1&room=<ROOM_CODE>
   ```
   Always sanitize room codes via `sanitizeCode()` (`A-Z0-9`, max 6 chars, default `'KURS'`).
4. When a phone opens that URL, `App.tsx` routes directly to `PhoneController` (no menus, no login, no app install).

### Identity, Leader, and `expectedPlayers` Gate

- Each phone generates and stores a persistent identity in `localStorage` under `kurs-na-port:phone-player:v1` (`{ playerId, name, colorIndex }`).
- On WebSocket open (and every auto-reconnect retry every `1.4 s`), the phone sends `player:join` with its `roomCode`, `playerId`, `name`, `colorIndex`, and `expectedPlayers`.
- **Important**: Server reserves `'host-kbd-1'` for the desktop host keyboard player; `player:join` rejects requests trying to claim that ID.
- **Leader (`leaderPlayerId`)**: The first active connected player becomes leader (reassigned automatically by lowest `slotIndex` if they disconnect). Only the leader can change `expectedPlayers` (`1..6`) via `player:set_expected_players`.
- **Waiting gate**: Neither `host:start_race` (unless solo lobby is empty and `expectedPlayers <= 1`) nor `player:start_race` starts the race while `readyCount < expectedPlayers`. Everyone starts on the exact same map together.
- **Disconnect grace windows**: Disconnected players stay reserved for `10 s` in `lobby` and `45 s` in `racing` so brief Wi-Fi drops reconnect seamlessly to the same ship.
- **Host controls**: Hosts can send `host:reset_race` (restart current map), `host:reset_room` (clear all players and reset to level 1 / 1 expected player), `host:remove_player`, and `host:select_level`.

### Room & Session Protection

- **Host token (`hostToken`)**: When a host joins an empty room, the server issues an opaque `hostToken` stored by the host tab in `sessionStorage` (`kurs-na-port:host-token:<ROOM>`). While an active host socket is connected, other clients cannot hijack `host:join` for that room code without presenting the matching token.
- **Player session token (`sessionToken`)**: On first join, each phone receives an opaque `sessionToken` saved alongside `playerId` in `localStorage`. Reconnecting with an existing `playerId` requires the matching token (`crypto.timingSafeEqual`).
- **Leader & color guards**: Only the active leader (`leaderPlayerId`) can change `expectedPlayers` or `levelId` via `player:set_expected_players` / `player:select_level`, and `player:rename` rejects duplicate ship colors.
- **Operational limits**: Server caps total rooms (`MAX_ROOMS = 200`, evicting oldest idle rooms first), limits messages per socket (`MAX_MSGS_PER_SEC = 60`), and closes evicted player sockets cleanly (`4001` room reset, `4002` removed player) so phones return to the join screen instead of looping reconnects.
- For open public matchmaking beyond trusted groups, consider adding room passwords or persistent accounts.

---

## 4. Visual & Physics Parity Rules

When editing `shared/levels.ts`, `shared/physics.ts`, or `src/game/models.ts`:

1. **Island contours**: Both collision (`resolveIslandCollision`) and 3D mesh generation must use `getIslandContourRadius(worldAngle, island)`. Do not approximate contoured islands as simple circles.
2. **Anchored breakwaters**: Every breakwater must extend cleanly into its parent island shoreline (do not leave floating stone walls in open water).
3. **Anchored port piers**: Pass `parentIsland` into `buildPortRig` so pier length, pilings, and mooring ropes always connect to the exact contoured shoreline, and align `pierAngle` radially outward from the island center.
4. **Organic isthmuses**: Every level with `> 6` islands includes an `IsthmusDef` connecting two islands. Collision uses capsule distance (`resolveIsthmusCollision` with `getIsthmusEndpoints`), and visuals use irregular curved sandy spits and grassy dune knolls (`buildIsthmusMesh`) — never bridge railings or rectangular planks.

---

## 5. Verification Checklist

Before finishing code changes:

```bash
npm run lint   # TypeScript check (tsc --noEmit)
npm test       # Unit tests (levels, contours, ports, breakwaters, isthmuses, tilt & ship steering)
npm run build  # Vite production bundle
```

For geometry/steering changes, add or update assertions in `tests/game.test.ts` or `tests/steering.test.ts`.
