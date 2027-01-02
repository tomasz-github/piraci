# Game Mechanics & Controls Specification

This document describes the core rules, level catalog, physics & collision model, scoring system, effective controls engineering, and multiplayer protocol for **Kurs na Port**.

---

## 1. Core Loop & Match Phases

Every room progresses through four authoritative server states (`GamePhase`):

1. **`lobby`** — Captains join via QR code (or desktop keyboard). The first active player becomes the **leader** (`leaderPlayerId`) and sets `expectedPlayers` (`1..6`). Players can select any of the 10 maps or the daily challenge. Race start is blocked until `readyPlayers >= expectedPlayers` (except when a host starts solo with an empty lobby and `expectedPlayers <= 1`).
2. **`countdown`** — A 3-second countdown broadcasts `countdown_tick` events (`3`, `2`, `1`). All ships are locked at their staggered starting berths (`spawnPoints`).
3. **`racing`** — Simulation runs at `30 Hz` (`DT = 1/30 s`). Ships steer around islands, breakwaters, organic land isthmuses, and moving merchant rafts to visit every port on the map.
   - **First-finisher-ends-race rule**: As soon as the **first** captain visits all ports (`room.finishedOrder.length >= 1`), the race immediately transitions to `finished`. Remaining players are ranked automatically by:
     1. Ports visited (descending)
     2. Total score (descending)
     3. Time of last port visited (ascending)
   - Remaining unfinished players receive `stars = 0` and a race-end notification.
4. **`finished`** — Final standings, bonuses, and star ratings are displayed. Winning finish times are saved to the host browser's `localStorage` leaderboard. Any captain or host can trigger a rematch or pick another level.

---

## 2. Level Catalog & Themes

All 10 handcrafted levels live in `shared/levels.ts`:

| # | Name | Theme | Difficulty | 3★ Par | 2★ Time | Islands | Ports | Breakwaters | Isthmuses | Boosts | Whirlpools | Rafts |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Zatoka Słoneczna | Tropical | Łatwa | 30 s | 48 s | 3 | 3 | 1 | 0 | 1 | 0 | 0 |
| 2 | Laguna Palmowa | Tropical | Łatwa | 38 s | 58 s | 5 | 4 | 1 | 0 | 2 | 0 | 0 |
| 3 | Archipelag Papug | Tropical | Łatwa | 46 s | 68 s | 6 | 5 | 2 | 0 | 2 | 0 | 0 |
| 4 | Rafa Skarbów | Tropical | Średnia | 54 s | 78 s | 7 | 6 | 2 | 1 | 3 | 1 | 0 |
| 5 | Zatoka Rycerzy | Medieval | Średnia | 56 s | 82 s | 6 | 6 | 3 | 0 | 2 | 1 | 0 |
| 6 | Przesmyk Młynów | Medieval | Średnia | 62 s | 88 s | 7 | 7 | 3 | 1 | 2 | 2 | 1 |
| 7 | Twierdza Burzowa | Medieval | Trudna | 68 s | 96 s | 8 | 7 | 4 | 1 | 3 | 2 | 2 |
| 8 | Zatoka Bogów | Greek | Trudna | 72 s | 100 s | 9 | 8 | 4 | 1 | 3 | 2 | 1 |
| 9 | Labirynt Cyklad | Greek | Trudna | 78 s | 110 s | 9 | 8 | 5 | 1 | 3 | 3 | 2 |
| 10 | Wielka Odyseja | Greek | Mistrzowska | 92 s | 128 s | 10 | 10 | 5 | 1 | 4 | 4 | 2 |

### World Features

- **Island Shapes (`IslandShapeKind`)**: `round`, `oval`, `bean`, `crescent`, `ridge`, `starfish`, `lagoon`, and `fjord`. Shoreline radius is evaluated deterministically via `getIslandContourRadius(worldAngle, island)` so visuals and physics match.
- **Anchored Breakwaters**: Stone jetties with red/green navigation beacons extending outward from their parent island.
- **Organic Isthmuses**: Narrow curved sandy/grassy land spits linking two islands on every level with more than 6 islands (Levels 4, 6, 7, 8, 9, 10).
- **Anchored Port Piers**: Wooden piers whose length, pilings, and ropes connect directly into the contoured shoreline of `port.islandId`. Capture radii are generous for younger players (`~5.1–5.6` world units).
- **Boost Buoys**: Entering within `boost.radius + 0.9` (when remaining boost `< 1.2 s`) grants `2.2 s` of `+40%` top speed and an immediate forward velocity surge along the ship's **current heading** (`player.angle`) so a boost never redirects the player into a wall.
- **Whirlpools**: Gently pull ships tangentially and radially (`dist < wp.radius`), disabled during the `calm_bonus` daily modifier.
- **Moving Merchant Rafts**: Oscillate sinusoidally between `(x1, z1)` and `(x2, z2)` and bounce ships outward playfully on contact.

---

## 3. Physics & Collision Model

All physics run server-side inside `stepRoom()` in `server.ts` using pure helpers from `shared/physics.ts`.

### Constants

| Constant | Value | Description |
| --- | --- | --- |
| `TICK_HZ` | `30` | Server simulation ticks per second (`DT = 1/30 s`) |
| `MAX_PLAYERS` | `6` | Maximum ships per room |
| `SHIP_RADIUS` | `1.65` | Ship collision radius |
| `SHIP_PAIR_MIN_DIST` | `3.1` | Minimum center-to-center distance between ships |
| `SEA_BOUNDARY_PAD` | `2.4` | Padding inside `worldHalfW` / `worldHalfH` |
| `baseMaxSpeed` | `8.4` (`10.6` in `turbo_wind`) | Base forward top speed |
| `turnRate` | `1.45 rad/s` | Base angular turn speed |
| `accelRate` | `24.0` | Keel/propulsion blend rate |

### Ship-Relative Steering & High Keel Grip

Coordinate convention: `angle = 0` points along `+Z`, so `forward = (sin(angle), cos(angle))`.
Input `steer ∈ [-1, 1]` where negative = port (left) and positive = starboard (right). Input `throttle ∈ [-0.5, 1]`.

1. **Responsive Rudder Smoothing**:
   - Phone: `rudderRate = 24.0` when returning toward center, `18.0` when turning deeper.
   - Keyboard: `rudderRate = 22.0` returning, `16.0` turning deeper.
   - Snaps to `0` when `|rawSteer| < 0.02` and `|actualSteer| < 0.03`.
2. **Heading Update (Always Ship-Relative)**:
   ```ts
   steerStrength = 0.78 + Math.min(0.22, Math.abs(speed) / 10);
   angle = normalizeAngle(angle - steer * turnRate * steerStrength * DT);
   ```
   Regardless of whether the ship faces north, south, east, or west, negative `steer` always turns the ship to its own left (port) and positive `steer` to its own right (starboard).
3. **Visual Heel (Roll)**:
   Leans subtly into the turn (`max ±0.14 rad`), scaled by speed.
4. **High Keel Grip & Drag**:
   Velocity blends strongly toward `forward * (throttle * maxSpd)` with `blend = min(1, accelRate * DT / max(4, maxSpd))`, avoiding frustrating sideways skating. Water drag is `0.9` when `throttle === 0` and `0.985` otherwise.
5. **Stale Input Decay**:
   If a phone stalls for more than `1.5 s`, `steerInput` decays by `×0.9` and `throttleInput` by `×0.85` per tick.

### Soft Bouncy Collisions (Impossible to Get Stuck)

- **Sea boundaries**: Clamps position and reflects normal velocity × `0.55`.
- **Contoured islands**: Computes exact radial shoreline `getIslandContourRadius(angle, island) * 0.94 + SHIP_RADIUS`; pushes ship outward, reflects normal velocity (`-1.42 * vn`), then damps by `0.82`.
- **Isthmuses**: Capsule collision against the segment between `islandA` and `islandB` centers (`halfWidth = isthmus.width * 0.5`); same bounce (`-1.42 * vn`, `×0.82`).
- **Breakwaters**: Oriented bounding box (OBB) collision in breakwater local space; bounce `-1.45 * vn`, damp `0.80`.
- **Ships**: Splits overlap evenly and applies a gentle `±2.2` impulse along the contact normal.
- **Rafts**: Pushes ship outside `raft.radius + shipRadius` and adds `+4.5` outward impulse.

---

## 4. Scoring, Streaks, Stars & Daily Challenges

### Port Visit Points (`calculatePortPoints`)

- Base points: **`100`** per port.
- **Streak bonus**: Visiting the next port within `9.5 s` increments `streak` and adds `min(streak - 1, 5) * 25` (up to **`+125`**).
- **`calm_bonus` modifier**: Adds **`+40`** if visited within `12 s` of the previous port (and disables whirlpools).
- **`golden_order` modifier**: Adds **`+70`** when visiting the highlighted ports in sequence.

### Finish Rewards (`calculateFinishRewards`)

- **Rank bonus**: `[250, 150, 100, 60, 40, 20]` for 1st–6th place.
- **Time bonus**: `max(0, round((twoStarTimeSec + 25 - finishTimeSec) * 6))`.
- **Daily challenge bonus**: Full `dailyChallenge.bonusPoints` when beating `targetTimeSec`, otherwise `40%`.
- **Stars**:
  - **3 stars**: `finishTimeSec <= parTimeSec`
  - **2 stars**: `finishTimeSec <= twoStarTimeSec`
  - **1 star**: Finished after `twoStarTimeSec`

### Daily Modifiers (`DailyModifierId`)

- `turbo_wind`: Raises `baseMaxSpeed` from `8.4` to `10.6`.
- `golden_order`: Guides players through a fixed port sequence with `+70` bonus per matching port.
- `calm_bonus`: Disables whirlpools and rewards `+40` for sub-`12 s` port legs.
- `fast_route`: Standard physics with a tighter daily target time.

---

## 5. Effective Controls Engineering

### Why Raw Phone Tilt Fails

Raw `DeviceOrientationEvent` angles (`beta`, `gamma`) exhibit sudden sign inversions when a phone crosses vertical (`±90°`) or when the screen rotates between portrait and landscape. Players perceive this as the ship suddenly turning the wrong way while they hold the phone tilted identically.

### How Kurs na Port Fixes It

1. **Gravity-Vector Projection** (`computePhoneTiltAngles` in `shared/physics.ts`): Converts `(beta, gamma)` into the 3D gravity vector in the device frame, rotates it into screen-relative axes for `0° | 90° | 180° | 270°`, and extracts continuous `steerDeg = asin(gRight)` and `forwardDeg = atan2(gUp, -gZ)`.
2. **Relative Calibration + Auto-Reset**: Subtracts the player's personal neutral posture (`calibrationRef`) rather than assuming a flat table (`0°`), and automatically re-baselines if screen orientation changes.
3. **Comfort Curve**: `7.5°` deadzone, `48°` full turn, `1.45` exponent, `0.76` max cap.
4. **Asymmetric Return-to-Center Smoothing**: Turns engage smoothly (`alpha = 0.48`) and cancel immediately (`alpha = 0.68`) when leveling the phone.
5. **Auto-Sail Default**: Keeps forward throttle near `0.72` automatically (`0.58–0.88` with gentle forward/back tilt; `-0.2` reverse past `-28°` back-tilt), lowering cognitive load for kids.
6. **Touch & Keyboard Parity**:
   - **Touch**: Drag pad and dedicated left/right hold buttons with pointer capture.
   - **Keyboard (Host)**: `WASD` or Arrow keys (`steer ∈ {-1, 0, 1}`, `throttle ∈ {-0.5, 0, 1}`), `H` toggles the host dock when no modal is open.

---

## 6. WebSocket Protocol Summary (`/ws`)

Max message payload: `16 KB`. Inputs are JSON objects with a `type` discriminator.

### Client → Server (`ClientToServerMessage`)

| Message `type` | Role | Purpose |
| --- | --- | --- |
| `host:join` | Host | Join/create room as display host (issues/verifies `hostToken` while active) |
| `host:select_level` | Host | Change `levelId` and `isDailyMode`, reset room to lobby |
| `host:start_race` | Host | Start countdown (auto-adds solo keyboard ship if lobby empty & `expectedPlayers <= 1`) |
| `host:reset_race` | Host | Return current players to spawn positions in lobby |
| `host:reset_room` | Host | Remove all players (closes sockets with `4001`) and reset room to level 1 |
| `host:set_expected_players` | Host | Set `expectedPlayers` (`1..6`) in lobby/finished |
| `host:add_keyboard_player` | Host | Add `'host-kbd-1'` desktop player |
| `host:remove_player` | Host | Remove a player by `playerId` (closes socket with `4002`) |
| `player:join` / `player:rejoin` | Phone | Join room or reclaim existing `playerId` slot (requires matching `sessionToken`) |
| `player:input` | Both | Send `{ steer, throttle }` (phones send at `20 Hz`) |
| `player:rename` | Phone | Update display name and palette color (duplicate colors rejected) |
| `player:set_expected_players` | Leader | Set `expectedPlayers` (`1..6`) |
| `player:select_level` | Leader | Change `levelId` / `isDailyMode` in lobby/finished |
| `player:start_race` | Phone | Start countdown once `ready >= expectedPlayers` |
| `ping` | Any | Latency check (replies with `pong`) |

### Server → Client (`ServerToClientMessage`)

- `joined` — Sent on `host:join` or `player:join` with initial `snapshot`.
- `snapshot` — Broadcast at `30 Hz` during racing and `5 Hz` in lobby/finished (phone snapshots omit `events` to save bandwidth).
- `feedback` — Per-player haptic/banner events (`port`, `boost`, `bump`, `start`, `finish`).
- `error` — Localized Polish status/error banner text.
- `pong` — Response to `ping`.

### Deployment & Connectivity

- **Same Wi-Fi (LAN)**: Run `npm run dev` or `npm start` on the host PC. Phones scan the QR code using the PC's LAN IPv4 address. Note that iOS/Android browsers may block tilt sensors on non-HTTPS origins; touch controls always work.
- **Internet (HTTPS)**: Deploy behind TLS/HTTPS (or set `APP_URL=https://your-host.example`). Both `wss://` WebSockets and `DeviceOrientationEvent` tilt sensors work reliably over HTTPS from any network.
