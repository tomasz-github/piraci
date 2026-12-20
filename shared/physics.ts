import type {
  BreakwaterDef,
  DailyChallengeInfo,
  IslandDef,
  LevelDef,
  PortDef,
  ShipState,
} from './gameTypes.ts';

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

export function getIslandContourFactor(
  worldAngle: number,
  island: Pick<IslandDef, 'shapeSeed' | 'shapeKind' | 'shapeAngle'>,
): number {
  const kind = island.shapeKind ?? 'round';
  const a = worldAngle - (island.shapeAngle ?? 0);
  const seed = island.shapeSeed;
  const micro = Math.sin(a * 3 + seed) * 0.04 + Math.cos(a * 5 - seed * 1.3) * 0.025;

  switch (kind) {
    case 'oval':
      return clamp(1 + Math.cos(a * 2) * 0.22 + micro, 0.72, 1.28);
    case 'bean':
      return clamp(0.98 + Math.cos(a * 2) * 0.2 + Math.sin(a) * 0.12 - Math.cos(a * 3) * 0.06 + micro, 0.68, 1.3);
    case 'crescent': {
      // One side carved into a gentle cove, opposite side curves outward
      const cove = Math.max(0, Math.cos(a)) ** 2 * 0.34;
      const horns = Math.sin(a * 2) * 0.12;
      return clamp(1.04 - cove + Math.abs(Math.sin(a)) * 0.12 + horns * 0.2 + micro * 0.7, 0.66, 1.26);
    }
    case 'ridge':
      return clamp(0.96 + Math.cos(a * 2) * 0.28 + Math.cos(a * 4) * 0.08 + micro * 0.6, 0.66, 1.34);
    case 'starfish':
      return clamp(0.95 + Math.cos(a * 3 + seed * 0.5) * 0.16 + Math.sin(a * 2) * 0.08 + micro * 0.6, 0.74, 1.24);
    default:
      return clamp(1 + Math.sin(a * 3 + seed) * 0.07 + Math.cos(a * 5 - seed) * 0.045, 0.85, 1.16);
  }
}

export function getIslandContourRadius(
  worldAngle: number,
  island: Pick<IslandDef, 'radius' | 'shapeSeed' | 'shapeKind' | 'shapeAngle'>,
): number {
  return island.radius * getIslandContourFactor(worldAngle, island);
}

export function resolveIslandCollision(
  ship: Pick<ShipState, 'x' | 'z' | 'vx' | 'vz'>,
  island: Pick<IslandDef, 'x' | 'z' | 'radius' | 'shapeSeed' | 'shapeKind' | 'shapeAngle'>,
  shipRadius = SHIP_RADIUS,
): { collided: boolean; impactSpeed: number } {
  const dx = ship.x - island.x;
  const dz = ship.z - island.z;
  const dist = Math.hypot(dx, dz);
  const angle = dist > 0.001 ? Math.atan2(dz, dx) : 0;
  const localR = island.shapeKind
    ? getIslandContourRadius(angle, island)
    : island.radius;
  const minDist = localR * 0.94 + shipRadius;

  if (dist >= minDist) {
    return { collided: false, impactSpeed: 0 };
  }

  const nx = dist > 0.001 ? dx / dist : 0;
  const nz = dist > 0.001 ? dz / dist : 1;
  ship.x = island.x + nx * minDist;
  ship.z = island.z + nz * minDist;

  const vn = ship.vx * nx + ship.vz * nz;
  if (vn < 0) {
    ship.vx -= 1.42 * vn * nx;
    ship.vz -= 1.42 * vn * nz;
    ship.vx *= 0.82;
    ship.vz *= 0.82;
    return { collided: true, impactSpeed: Math.abs(vn) };
  }
  return { collided: true, impactSpeed: 0 };
}

export function resolveBreakwaterCollision(
  ship: Pick<ShipState, 'x' | 'z' | 'vx' | 'vz'>,
  bw: BreakwaterDef,
  shipRadius = SHIP_RADIUS,
): { collided: boolean; impactSpeed: number } {
  // Transform ship center into breakwater's local frame (+Z = along length)
  const relX = ship.x - bw.x;
  const relZ = ship.z - bw.z;
  const cos = Math.cos(bw.angle);
  const sin = Math.sin(bw.angle);
  const localX = relX * cos - relZ * sin;
  const localZ = relX * sin + relZ * cos;

  const halfW = bw.width * 0.5;
  const halfL = bw.length * 0.5;
  const clampedX = clamp(localX, -halfW, halfW);
  const clampedZ = clamp(localZ, -halfL, halfL);

  let dx = localX - clampedX;
  let dz = localZ - clampedZ;
  let dist = Math.hypot(dx, dz);

  if (dist >= shipRadius) {
    return { collided: false, impactSpeed: 0 };
  }

  let lnx = 0;
  let lnz = 1;
  let pushDist = shipRadius - dist;
  if (dist > 0.001) {
    lnx = dx / dist;
    lnz = dz / dist;
  } else {
    // Ship center is inside breakwater box: push out nearest face
    const penX = halfW - Math.abs(localX);
    const penZ = halfL - Math.abs(localZ);
    if (penX < penZ) {
      lnx = localX >= 0 ? 1 : -1;
      lnz = 0;
      pushDist = penX + shipRadius;
    } else {
      lnx = 0;
      lnz = localZ >= 0 ? 1 : -1;
      pushDist = penZ + shipRadius;
    }
  }

  // Rotate normal back to world coordinates
  const nx = lnx * cos + lnz * sin;
  const nz = -lnx * sin + lnz * cos;

  ship.x += nx * pushDist;
  ship.z += nz * pushDist;

  const vn = ship.vx * nx + ship.vz * nz;
  if (vn < 0) {
    ship.vx -= 1.45 * vn * nx;
    ship.vz -= 1.45 * vn * nz;
    ship.vx *= 0.8;
    ship.vz *= 0.8;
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
