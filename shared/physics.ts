import type {
  DailyChallengeInfo,
  LevelDef,
  PortDef,
  ShipState,
} from './gameTypes.js';

export const SHIP_RADIUS = 1.65;
export const SHIP_PAIR_MIN_DIST = 3.1;
export const SEA_BOUNDARY_PAD = 2.4;

export function sanitizeCode(raw?: string): string {
  const cleaned = String(raw ?? 'KURS')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
  return cleaned || 'KURS';
}

export function sanitizeName(raw?: string, fallback = 'Kapitan'): string {
  const cleaned = String(raw ?? '')
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 18);
  return cleaned || fallback;
}

export function sanitizePlayerId(raw?: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
}

export function sanitizeColorIndex(raw: unknown, paletteLength: number): number | null {
  if (typeof raw !== 'number' || !Number.isInteger(raw)) return null;
  if (raw < 0 || raw >= paletteLength) return null;
  return raw;
}

export function normalizeAngle(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function findNearestUnvisitedPort(
  level: LevelDef,
  visitedIds: string[],
  x: number,
  z: number,
  goldenOrder: boolean,
): string | null {
  if (goldenOrder) {
    const next = level.ports.find((p) => !visitedIds.includes(p.id));
    return next ? next.id : null;
  }
  let bestId: string | null = null;
  let bestDist = Infinity;
  for (const port of level.ports) {
    if (visitedIds.includes(port.id)) continue;
    const dx = port.x - x;
    const dz = port.z - z;
    const d = dx * dx + dz * dz;
    if (d < bestDist) {
      bestDist = d;
      bestId = port.id;
    }
  }
  return bestId;
}

export function computeRaftPositions(level: LevelDef, timeSec: number) {
  return level.rafts.map((raft) => {
    const t = (Math.sin(timeSec * raft.speed + raft.phase) + 1) * 0.5;
    const x = raft.x1 + (raft.x2 - raft.x1) * t;
    const z = raft.z1 + (raft.z2 - raft.z1) * t;
    const dir = Math.cos(timeSec * raft.speed + raft.phase) >= 0 ? 1 : -1;
    const dx = (raft.x2 - raft.x1) * dir;
    const dz = (raft.z2 - raft.z1) * dir;
    const angle = Math.atan2(dx, dz);
    return { id: raft.id, x, z, angle };
  });
}

export function resolveSeaBoundary(
  ship: Pick<ShipState, 'x' | 'z' | 'vx' | 'vz'>,
  level: LevelDef,
): boolean {
  const maxX = level.worldHalfW - SEA_BOUNDARY_PAD;
  const maxZ = level.worldHalfH - SEA_BOUNDARY_PAD;
  let hit = false;

  if (ship.x < -maxX) {
    ship.x = -maxX;
    ship.vx = Math.abs(ship.vx) * 0.55;
    hit = true;
  } else if (ship.x > maxX) {
    ship.x = maxX;
    ship.vx = -Math.abs(ship.vx) * 0.55;
    hit = true;
  }

  if (ship.z < -maxZ) {
    ship.z = -maxZ;
    ship.vz = Math.abs(ship.vz) * 0.55;
    hit = true;
  } else if (ship.z > maxZ) {
    ship.z = maxZ;
    ship.vz = -Math.abs(ship.vz) * 0.55;
    hit = true;
  }

  return hit;
}

export function resolveIslandCollision(
  ship: Pick<ShipState, 'x' | 'z' | 'vx' | 'vz'>,
  island: { x: number; z: number; radius: number },
  shipRadius = SHIP_RADIUS,
): { collided: boolean; impactSpeed: number } {
  const dx = ship.x - island.x;
  const dz = ship.z - island.z;
  const dist = Math.hypot(dx, dz);
  const minDist = island.radius * 0.94 + shipRadius;

  if (dist >= minDist) {
    return { collided: false, impactSpeed: 0 };
  }

  const nx = dist > 0.001 ? dx / dist : 0;
  const nz = dist > 0.001 ? dz / dist : 1;
  ship.x = island.x + nx * minDist;
  ship.z = island.z + nz * minDist;

  const vn = ship.vx * nx + ship.vz * nz;
  if (vn < 0) {
    ship.vx -= 1.45 * vn * nx;
    ship.vz -= 1.45 * vn * nz;
    ship.vx *= 0.82;
    ship.vz *= 0.82;
    return { collided: true, impactSpeed: Math.abs(vn) };
  }
  return { collided: true, impactSpeed: 0 };
}

export function resolveShipPairCollision(
  a: Pick<ShipState, 'x' | 'z' | 'vx' | 'vz'>,
  b: Pick<ShipState, 'x' | 'z' | 'vx' | 'vz'>,
  minDist = SHIP_PAIR_MIN_DIST,
): boolean {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const dist = Math.hypot(dx, dz);
  if (dist >= minDist) return false;
  const nx = dist > 0.001 ? dx / dist : 1;
  const nz = dist > 0.001 ? dz / dist : 0;
  const overlap = (minDist - dist) * 0.5;
  a.x -= nx * overlap;
  a.z -= nz * overlap;
  b.x += nx * overlap;
  b.z += nz * overlap;
  a.vx -= nx * 2.2;
  a.vz -= nz * 2.2;
  b.vx += nx * 2.2;
  b.vz += nz * 2.2;
  return true;
}

export function calculatePortPoints(params: {
  elapsedMs: number;
  lastPortTimeMs: number;
  prevStreak: number;
  isCalmBonus: boolean;
  isGoldenOrder: boolean;
  matchedExpectedPort: boolean;
}): { gained: number; streak: number } {
  const dtSinceLast =
    params.lastPortTimeMs > 0 ? params.elapsedMs - params.lastPortTimeMs : 99999;
  const streak = dtSinceLast < 9500 ? params.prevStreak + 1 : 1;
  let gained = 100 + Math.min(streak - 1, 5) * 25;
  if (params.isCalmBonus && dtSinceLast < 12000) gained += 40;
  if (params.isGoldenOrder && params.matchedExpectedPort) gained += 70;
  return { gained, streak };
}

export function calculateFinishRewards(params: {
  rank: number;
  finishTimeMs: number;
  level: LevelDef;
  isDailyMode: boolean;
  dailyChallenge: DailyChallengeInfo;
}): { finishBonus: number; stars: number } {
  const timeSec = params.finishTimeMs / 1000;
  const rankBonuses = [250, 150, 100, 60, 40, 20];
  const rankBonus = rankBonuses[(Math.max(1, params.rank) - 1) % rankBonuses.length];
  const timeBonus = Math.max(0, Math.round((params.level.twoStarTimeSec + 25 - timeSec) * 6));
  let finishBonus = rankBonus + timeBonus;

  if (params.isDailyMode) {
    if (timeSec <= params.dailyChallenge.targetTimeSec) {
      finishBonus += params.dailyChallenge.bonusPoints;
    } else {
      finishBonus += Math.round(params.dailyChallenge.bonusPoints * 0.4);
    }
  }

  const stars =
    timeSec <= params.level.parTimeSec
      ? 3
      : timeSec <= params.level.twoStarTimeSec
        ? 2
        : 1;

  return { finishBonus, stars };
}

export function isInsidePort(
  ship: Pick<ShipState, 'x' | 'z'>,
  port: Pick<PortDef, 'x' | 'z' | 'captureRadius'>,
): boolean {
  return Math.hypot(ship.x - port.x, ship.z - port.z) <= port.captureRadius;
}

export function formatTimeMs(ms: number): string {
  const clamped = Math.max(0, ms);
  const totalSec = clamped / 1000;
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const tenths = Math.floor((clamped % 1000) / 100);
  return mins > 0
    ? `${mins}:${String(secs).padStart(2, '0')}.${tenths}`
    : `${String(secs).padStart(2, '0')}.${tenths}s`;
}
