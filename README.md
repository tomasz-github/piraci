# Kurs na Port

**Kurs na Port** is a Polish-language, kid-friendly 3D realtime multiplayer ship-racing game designed for a shared screen (desktop, laptop, or TV) and zero-install smartphone controllers over a QR code.

Up to **6 captains** join a room on the same local Wi-Fi or over a public HTTPS URL, steer pirate-themed ships across **10 handcrafted archipelagos** (Tropical, Medieval, and Greek), visit every port, dodge islands/breakwaters/isthmuses/rafts, and race to be the first to finish.

## Features

- **Zero-install QR multiplayer**: Open the game on a host screen and scan the QR code with any phone — no app download required.
- **Gravity-projected phone tilt steering**: Gimbal-lock-free tilt controls (`computePhoneTiltAngles`) calibrated per player, with orientation auto-reset, Screen Wake Lock, haptic feedback, and a touch steering fallback.
- **Authoritative 30 Hz server**: Express + WebSocket (`ws`) simulation in `server.ts` keeps ship physics, collisions, scoring, and race finishes synchronized across every device.
- **10 handcrafted levels & 3 visual themes**: Tropical (levels 1–4), Medieval (levels 5–7), and Greek (levels 8–10), featuring contoured islands, anchored breakwaters, organic land isthmuses (on levels with more than 6 islands), anchored port piers, boost buoys, whirlpools, and moving merchant rafts.
- **Daily challenges & local records**: Rotating daily modifiers (`turbo_wind`, `golden_order`, `calm_bonus`, `fast_route`) plus `localStorage` leaderboards.
- **Keyboard solo/testing mode**: Play directly on the host machine with `WASD` or Arrow keys.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:3000` on the host screen. Phones can join via:

- **Same Wi-Fi (LAN)**: Scan the QR code shown by the host (resolved via `/api/server-info` to `http://<lan-ip>:3000/?play=1&room=CODE`).
  - *Note*: Some mobile browsers restrict `DeviceOrientationEvent` tilt sensors over plain HTTP. Use HTTPS for reliable tilt steering on iOS and newer Android browsers.
- **Public HTTPS**: Deploy the server behind HTTPS (or set `APP_URL=https://your-domain.example`). The QR code automatically uses the public HTTPS URL so players can join from anywhere over the internet and tilt sensors work reliably.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts Express + Vite middleware dev server (`tsx server.ts`) on port `3000` |
| `npm run build` | Builds the production SPA bundle into `dist/` |
| `npm start` | Runs the production server using Node 22 native TypeScript stripping (`node server.ts`) |
| `npm run lint` | Runs TypeScript type checking (`tsc --noEmit`) |
| `npm test` | Runs unit tests via Node's test runner (`tsx --test tests/*.test.ts`) |

GitHub Actions (`.github/workflows/ci.yml`) runs `npm install`, `npm run lint`, `npm test`, and `npm run build` on pushes and pull requests to `main` and `master`.

## Documentation

- **[`docs/GAME_MECHANICS.md`](docs/GAME_MECHANICS.md)** — Complete game mechanics, level catalog, physics & collision equations, scoring/stars, effective control engineering, and WebSocket protocol reference.
- **[`AGENTS.md`](AGENTS.md)** — Implementation guide for AI coding agents covering runtime constraints, comfortable phone tilt steering, zero-install QR multiplayer setup, visual/physics parity rules, and testing.
