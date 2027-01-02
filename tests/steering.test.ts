import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  SHIP_RADIUS,
  computePhoneTiltAngles,
  getIsthmusEndpoints,
  pointToSegmentDist,
  resolveIsthmusCollision,
} from '../shared/physics.js';
import { LEVELS } from '../shared/levels.js';
import { getBestLevelStats } from '../src/game/storage.js';
import type { ScoreRecord } from '../shared/gameTypes.js';

function simPhysicalToEuler(rollRightDeg: number, pitchFromFlatDeg: number, orient: number) {
  const p = (pitchFromFlatDeg * Math.PI) / 180;
  const r = (rollRightDeg * Math.PI) / 180;
  const gRight = Math.sin(p) * Math.sin(r);
  const gUp = -Math.sin(p) * Math.cos(r);
  const gZ = -Math.cos(p);
  let gX = gRight;
  let gY = gUp;
  if (orient === 90) {
    gX = gUp;
    gY = -gRight;
  } else if (orient === 180) {
    gX = -gRight;
    gY = -gUp;
  } else if (orient === 270) {
    gX = -gUp;
    gY = gRight;
  }
  const upX = -gX;
  const upY = -gY;
  const upZ = -gZ;
  let beta = Math.asin(Math.max(-1, Math.min(1, upY)));
  let gamma = Math.atan2(-upX, upZ);
  if (Math.abs(gamma) > Math.PI / 2) {
    beta = (beta >= 0 ? Math.PI : -Math.PI) - beta;
    gamma = Math.atan2(upX, -upZ);
  }
  return { beta: (beta * 180) / Math.PI, gamma: (gamma * 180) / Math.PI };
}

describe('Phone tilt steering math (all orientations & postures)', () => {
  for (const orient of [0, 90, 180, 270]) {
    it(`preserves left/right sign with zero jump across vertical pitch in orientation ${orient}°`, () => {
      let prevLeft: number | null = null;
      let prevRight: number | null = null;
      for (let pitch = 20; pitch <= 130; pitch += 2) {
        const eLeft = simPhysicalToEuler(-30, pitch, orient);
        const eRight = simPhysicalToEuler(30, pitch, orient);
        const tLeft = computePhoneTiltAngles(eLeft.beta, eLeft.gamma, orient);
        const tRight = computePhoneTiltAngles(eRight.beta, eRight.gamma, orient);

        assert.ok(tLeft.steerDeg < -8, `orient=${orient} pitch=${pitch}: left must be negative, got ${tLeft.steerDeg}`);
        assert.ok(tRight.steerDeg > 8, `orient=${orient} pitch=${pitch}: right must be positive, got ${tRight.steerDeg}`);
        assert.ok(
          Math.abs(tLeft.steerDeg + tRight.steerDeg) < 1e-6,
          `orient=${orient} pitch=${pitch}: left/right must be symmetric`,
        );

        if (prevLeft !== null && prevRight !== null) {
          assert.ok(Math.abs(tLeft.steerDeg - prevLeft) < 3, `sudden jump on left at pitch=${pitch}`);
          assert.ok(Math.abs(tRight.steerDeg - prevRight) < 3, `sudden jump on right at pitch=${pitch}`);
        }
        prevLeft = tLeft.steerDeg;
        prevRight = tRight.steerDeg;
      }
    });
  }

  it('normalizes negative and wrapped screen orientation angles (e.g. -90 -> 270, 360 -> 0)', () => {
    const a = computePhoneTiltAngles(25, 10, -90);
    const b = computePhoneTiltAngles(25, 10, 270);
    assert.deepEqual(a, b);

    const c = computePhoneTiltAngles(25, 10, 360);
    const d = computePhoneTiltAngles(25, 10, 0);
    assert.deepEqual(c, d);
  });

  it('increases forwardDeg monotonically when pitching top edge forward across vertical', () => {
    const back = computePhoneTiltAngles(105, 0, 0);
    const vertical = computePhoneTiltAngles(90, 0, 0);
    const angled = computePhoneTiltAngles(45, 0, 0);
    const flat = computePhoneTiltAngles(10, 0, 0);
    assert.ok(back.forwardDeg < vertical.forwardDeg);
    assert.ok(vertical.forwardDeg < angled.forwardDeg);
    assert.ok(angled.forwardDeg < flat.forwardDeg);
  });
});

describe('Isthmus & segment geometry helpers', () => {
  it('computes exact point-to-segment distance including endpoints and zero-length segment', () => {
    assert.equal(pointToSegmentDist(0, 5, -10, 0, 10, 0), 5);
    assert.equal(pointToSegmentDist(-14, 3, -10, 0, 10, 0), 5); // 3-4-5 triangle to left endpoint
    assert.equal(pointToSegmentDist(13, -4, -10, 0, 10, 0), 5); // 3-4-5 triangle to right endpoint
    assert.equal(pointToSegmentDist(3, 4, 0, 0, 0, 0), 5); // degenerate segment
  });

  it('returns null from getIsthmusEndpoints when an island id is missing', () => {
    const level = LEVELS[0];
    assert.equal(getIsthmusEndpoints(level, { id: 'bad', islandA: 'i1', islandB: 'nope', width: 3 }), null);
    const valid = getIsthmusEndpoints(level, { id: 'ok', islandA: 'i1', islandB: 'i2', width: 3.4 });
    assert.ok(valid !== null);
    assert.equal(valid.halfWidth, 1.7);
  });

  it('handles exact center overlap and end-cap bounce in resolveIsthmusCollision without NaN', () => {
    const centered = { x: 0, z: 0, vx: 0, vz: -5 };
    const hit = resolveIsthmusCollision(centered, -10, 0, 10, 0, 1.5, SHIP_RADIUS);
    assert.equal(hit.collided, true);
    assert.ok(Number.isFinite(centered.x) && Number.isFinite(centered.z));
    assert.ok(Math.abs(centered.z) >= 1.5 + SHIP_RADIUS - 1e-5);

    const endCap = { x: 12, z: 0, vx: -6, vz: 0 };
    const capHit = resolveIsthmusCollision(endCap, -10, 0, 10, 0, 1.5, SHIP_RADIUS);
    assert.equal(capHit.collided, true);
    assert.ok(endCap.x >= 10 + 1.5 + SHIP_RADIUS - 1e-5);
    assert.ok(endCap.vx > 0);
  });
});

describe('Leaderboard level stats aggregation', () => {
  it('returns null when no records match the level', () => {
    assert.equal(getBestLevelStats([], 1), null);
  });

  it('picks best stars, highest score, and fastest complete-port time only', () => {
    const records: ScoreRecord[] = [
      {
        id: '1',
        levelId: 2,
        levelName: 'Laguna Palmowa',
        playerName: 'Maja',
        color: '#E11D48',
        timeMs: 12000, // faster, but incomplete -> must NOT count as bestTimeMs
        portsVisited: 2,
        totalPorts: 4,
        score: 200,
        stars: 0,
        isDaily: false,
        dateKey: '2027-01-02',
      },
      {
        id: '2',
        levelId: 2,
        levelName: 'Laguna Palmowa',
        playerName: 'Kuba',
        color: '#2563EB',
        timeMs: 36000,
        portsVisited: 4,
        totalPorts: 4,
        score: 950,
        stars: 3,
        isDaily: false,
        dateKey: '2027-01-02',
      },
      {
        id: '3',
        levelId: 2,
        levelName: 'Laguna Palmowa',
        playerName: 'Maja',
        color: '#E11D48',
        timeMs: 42000,
        portsVisited: 4,
        totalPorts: 4,
        score: 1100,
        stars: 2,
        isDaily: true,
        dateKey: '2027-01-02',
      },
    ];
    const stats = getBestLevelStats(records, 2);
    assert.deepEqual(stats, {
      bestStars: 3,
      bestTimeMs: 36000,
      bestScore: 1100,
    });
  });
});
