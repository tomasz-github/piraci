import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, getDailyChallenge, getLevelById, getTodayKey } from '../shared/levels.js';
import {
  SEA_BOUNDARY_PAD,
  SHIP_PAIR_MIN_DIST,
  SHIP_RADIUS,
  calculateFinishRewards,
  calculatePortPoints,
  clamp,
  computeRaftPositions,
  findNearestUnvisitedPort,
  formatTimeMs,
  isInsidePort,
  normalizeAngle,
  resolveIslandCollision,
  resolveSeaBoundary,
  resolveShipPairCollision,
  sanitizeCode,
  sanitizeColorIndex,
  sanitizeName,
  sanitizePlayerId,
} from '../shared/physics.js';
import { computeNextDailyProgress } from '../src/game/storage.js';

describe('Handcrafted levels (1–10)', () => {
  it('defines exactly 10 unique sequential non-random levels', () => {
    assert.equal(LEVELS.length, 10);
    LEVELS.forEach((level, idx) => {
      assert.equal(level.id, idx + 1);
      assert.ok(level.name.length > 0);
      assert.ok(level.ports.length >= 3);
      assert.ok(level.parTimeSec > 0);
      assert.ok(level.twoStarTimeSec > level.parTimeSec);
      assert.equal(level.spawnPoints.length, 6);
    });
  });

  it('covers tropical, medieval, and Greek themes', () => {
    const themes = new Set(LEVELS.map((l) => l.theme));
    assert.deepEqual(themes, new Set(['tropical', 'medieval', 'greek']));
  });

  it('has monotonically non-decreasing par times and port counts', () => {
    for (let i = 1; i < LEVELS.length; i++) {
      assert.ok(
        LEVELS[i].parTimeSec >= LEVELS[i - 1].parTimeSec,
        `Level ${LEVELS[i].id} parTimeSec should be >= Level ${LEVELS[i - 1].id}`,
      );
      assert.ok(
        LEVELS[i].ports.length >= LEVELS[i - 1].ports.length,
        `Level ${LEVELS[i].id} port count should be >= Level ${LEVELS[i - 1].id}`,
      );
    }
  });

  it('guarantees zero port-island and spawn-island collision overlaps across all 10 levels', () => {
    for (const level of LEVELS) {
      const islandIds = new Set(level.islands.map((i) => i.id));
      for (const port of level.ports) {
        assert.ok(islandIds.has(port.islandId), `Missing island ${port.islandId} on level ${level.id}`);
        assert.ok(
          Math.abs(port.x) < level.worldHalfW && Math.abs(port.z) < level.worldHalfH,
          `Port ${port.id} out of bounds on level ${level.id}`,
        );
        for (const island of level.islands) {
          const dist = Math.hypot(port.x - island.x, port.z - island.z);
          const minClear = island.radius * 0.94 + SHIP_RADIUS;
          assert.ok(
            dist >= minClear,
            `Port ${port.id} overlaps island ${island.id} on level ${level.id} (${dist.toFixed(2)} < ${minClear.toFixed(2)})`,
          );
        }
      }

      for (const sp of level.spawnPoints) {
        assert.ok(
          Math.abs(sp.x) < level.worldHalfW - SEA_BOUNDARY_PAD &&
            Math.abs(sp.z) < level.worldHalfH - SEA_BOUNDARY_PAD,
          `Spawn out of bounds on level ${level.id}`,
        );
        for (const island of level.islands) {
          const dist = Math.hypot(sp.x - island.x, sp.z - island.z);
          assert.ok(
            dist >= island.radius + SHIP_RADIUS,
            `Spawn overlaps island ${island.id} on level ${level.id}`,
          );
        }
      }
    }
  });

  it('getLevelById falls back to level 1 for invalid IDs', () => {
    assert.equal(getLevelById(999).id, 1);
    assert.equal(getLevelById(5).slug, 'zatoka-rycerzy');
  });
});

describe('Daily challenges', () => {
  it('generates deterministic challenges for the same date', () => {
    const d1 = new Date('2026-12-20T08:00:00Z');
    const d2 = new Date('2026-12-20T22:30:00Z');
    assert.equal(getTodayKey(d1), '2026-12-20');
    assert.deepEqual(getDailyChallenge(d1), getDailyChallenge(d2));
  });

  it('always references a valid level with positive bonus and target time', () => {
    for (let day = 1; day <= 15; day++) {
      const date = new Date(`2026-12-${String(day).padStart(2, '0')}T12:00:00Z`);
      const ch = getDailyChallenge(date);
      assert.ok(ch.levelId >= 1 && ch.levelId <= 10);
      assert.ok(ch.bonusPoints > 0);
      assert.ok(ch.targetTimeSec > 0);
    }
  });
});

describe('Sanitization & formatting', () => {
  it('sanitizes room codes cleanly', () => {
    assert.equal(sanitizeCode('ab-12!cd'), 'AB12CD');
    assert.equal(sanitizeCode(''), 'KURS');
    assert.equal(sanitizeCode('abcdefghij'), 'ABCDEF');
  });

  it('sanitizes captain names safely', () => {
    assert.equal(sanitizeName('  Maja<script>  '), 'Majascript');
    assert.equal(sanitizeName('   ', 'Kapitan'), 'Kapitan');
    assert.equal(sanitizeName('BardzoDługieImięKapitanaMorskiego').length, 18);
  });

  it('normalizes angles into [-PI, PI]', () => {
    assert.ok(Math.abs(normalizeAngle(Math.PI * 3) - Math.PI) < 1e-6);
    assert.ok(Math.abs(normalizeAngle(-Math.PI * 2.5) + Math.PI / 2) < 1e-6);
    assert.equal(normalizeAngle(0), 0);
  });

  it('clamps numeric values', () => {
    assert.equal(clamp(5, -1, 1), 1);
    assert.equal(clamp(-3, -1, 1), -1);
    assert.equal(clamp(0.4, -1, 1), 0.4);
  });

  it('formats race times correctly', () => {
    assert.equal(formatTimeMs(-500), '00.0s');
    assert.equal(formatTimeMs(12340), '12.3s');
    assert.equal(formatTimeMs(75420), '1:15.4');
  });
});

describe('Navigation, physics & collisions', () => {
  it('selects nearest unvisited port or strict sequential port in golden_order mode', () => {
    const level = getLevelById(1);
    // Right next to port p3 (x: 16.5, z: 3.5)
    assert.equal(findNearestUnvisitedPort(level, [], 15, 3, false), 'p3');
    // In golden order, must still return p1 first
    assert.equal(findNearestUnvisitedPort(level, [], 15, 3, true), 'p1');
    assert.equal(findNearestUnvisitedPort(level, ['p1'], 15, 3, true), 'p2');
    assert.equal(findNearestUnvisitedPort(level, ['p1', 'p2', 'p3'], 0, 0, false), null);
  });

  it('keeps moving merchant rafts strictly between their endpoints', () => {
    const level = getLevelById(10);
    for (let t = 0; t <= 20; t += 0.7) {
      const positions = computeRaftPositions(level, t);
      positions.forEach((pos, idx) => {
        const def = level.rafts[idx];
        const minX = Math.min(def.x1, def.x2) - 1e-6;
        const maxX = Math.max(def.x1, def.x2) + 1e-6;
        const minZ = Math.min(def.z1, def.z2) - 1e-6;
        const maxZ = Math.max(def.z1, def.z2) + 1e-6;
        assert.ok(pos.x >= minX && pos.x <= maxX);
        assert.ok(pos.z >= minZ && pos.z <= maxZ);
      });
    }
  });

  it('bounces ship softly inside sea boundary', () => {
    const level = getLevelById(1);
    const ship = { x: 99, z: -99, vx: 10, vz: -12 };
    const hit = resolveSeaBoundary(ship, level);
    assert.equal(hit, true);
    assert.equal(ship.x, level.worldHalfW - SEA_BOUNDARY_PAD);
    assert.equal(ship.z, -(level.worldHalfH - SEA_BOUNDARY_PAD));
    assert.ok(ship.vx < 0 && ship.vz > 0);
  });

  it('pushes ship out of island and damps impact velocity without NaN even at exact center', () => {
    const island = { x: 0, z: 0, radius: 6 };
    const ship = { x: 0, z: 0, vx: 0, vz: -8 };
    const res = resolveIslandCollision(ship, island);
    assert.equal(res.collided, true);
    assert.ok(Number.isFinite(ship.x) && Number.isFinite(ship.z));
    assert.ok(Math.hypot(ship.x, ship.z) >= island.radius * 0.94 + SHIP_RADIUS - 1e-6);
    assert.ok(ship.vz > 0);
  });

  it('detects generous port capture radius accurately', () => {
    const port = { x: 10, z: 5, captureRadius: 5 };
    assert.equal(isInsidePort({ x: 13, z: 9 }, port), true); // dist = 5
    assert.equal(isInsidePort({ x: 14, z: 9 }, port), false); // dist > 5
  });
});

describe('Scoring & star ratings', () => {
  it('awards port base points, streak bonuses, calm bonus, and golden order bonus', () => {
    const first = calculatePortPoints({
      elapsedMs: 5000,
      lastPortTimeMs: 0,
      prevStreak: 0,
      isCalmBonus: false,
      isGoldenOrder: false,
      matchedExpectedPort: false,
    });
    assert.deepEqual(first, { gained: 100, streak: 1 });

    const combo = calculatePortPoints({
      elapsedMs: 11000,
      lastPortTimeMs: 5000,
      prevStreak: 2,
      isCalmBonus: true,
      isGoldenOrder: true,
      matchedExpectedPort: true,
    });
    assert.equal(combo.streak, 3);
    assert.equal(combo.gained, 100 + 50 + 40 + 70);

    // Streak caps bonus at +125 (streak 6+)
    const capped = calculatePortPoints({
      elapsedMs: 20000,
      lastPortTimeMs: 18000,
      prevStreak: 8,
      isCalmBonus: false,
      isGoldenOrder: false,
      matchedExpectedPort: false,
    });
    assert.equal(capped.gained, 225);
  });

  it('calculates stars, rank bonuses, and daily challenge bonuses', () => {
    const level = getLevelById(1); // parTimeSec: 28, twoStarTimeSec: 45
    const daily = {
      dateKey: '2026-12-20',
      levelId: 1,
      title: 'Test',
      description: 'Test',
      modifier: 'fast_route' as const,
      bonusPoints: 300,
      targetTimeSec: 30,
    };

    const gold = calculateFinishRewards({
      rank: 1,
      finishTimeMs: 25000,
      level,
      isDailyMode: true,
      dailyChallenge: daily,
    });
    assert.equal(gold.stars, 3);
    assert.equal(gold.finishBonus, 250 + Math.round((70 - 25) * 6) + 300);

    const silver = calculateFinishRewards({
      rank: 2,
      finishTimeMs: 40000,
      level,
      isDailyMode: true,
      dailyChallenge: daily,
    });
    assert.equal(silver.stars, 2);
    assert.equal(silver.finishBonus, 150 + Math.round((70 - 40) * 6) + 120);

    const bronze = calculateFinishRewards({
      rank: 3,
      finishTimeMs: 90000,
      level,
      isDailyMode: false,
      dailyChallenge: daily,
    });
    assert.equal(bronze.stars, 1);
    assert.equal(bronze.finishBonus, 100);
  });
});

describe('Playability & geometry safety across all 10 levels', () => {
  it('maintains navigable gaps between all island pairs for kids', () => {
    const minNavigableGap = SHIP_RADIUS * 2.5;
    for (const level of LEVELS) {
      for (let i = 0; i < level.islands.length; i++) {
        for (let j = i + 1; j < level.islands.length; j++) {
          const a = level.islands[i];
          const b = level.islands[j];
          const gap = Math.hypot(a.x - b.x, a.z - b.z) - (a.radius + b.radius) * 0.94;
          assert.ok(
            gap >= minNavigableGap,
            `Level ${level.id} islands ${a.id}-${b.id} gap ${gap.toFixed(2)} < ${minNavigableGap.toFixed(2)}`,
          );
        }
      }
    }
  });

  it('keeps boost buoys clear of islands and whirlpools clear of spawns and ports', () => {
    for (const level of LEVELS) {
      for (const boost of level.boosts) {
        for (const isl of level.islands) {
          const dist = Math.hypot(boost.x - isl.x, boost.z - isl.z);
          assert.ok(
            dist >= isl.radius * 0.94 + SHIP_RADIUS,
            `Level ${level.id} boost ${boost.id} overlaps island ${isl.id}`,
          );
        }
      }
      for (const wp of level.whirlpools) {
        for (const sp of level.spawnPoints) {
          const dist = Math.hypot(wp.x - sp.x, wp.z - sp.z);
          assert.ok(dist >= wp.radius + 1.5, `Level ${level.id} whirlpool ${wp.id} too close to spawn`);
        }
        for (const port of level.ports) {
          const dist = Math.hypot(wp.x - port.x, wp.z - port.z);
          assert.ok(dist >= wp.radius + 1.0, `Level ${level.id} whirlpool ${wp.id} too close to port ${port.id}`);
        }
      }
    }
  });

  it('keeps moving merchant rafts clear of islands and ports over their full cycle', () => {
    for (const level of LEVELS) {
      for (let t = 0; t <= 24; t += 0.25) {
        const positions = computeRaftPositions(level, t);
        positions.forEach((pos, idx) => {
          const def = level.rafts[idx];
          for (const isl of level.islands) {
            const dist = Math.hypot(pos.x - isl.x, pos.z - isl.z);
            assert.ok(
              dist >= isl.radius * 0.94 + def.radius,
              `Level ${level.id} raft ${def.id} clips island ${isl.id} at t=${t.toFixed(2)}`,
            );
          }
          for (const port of level.ports) {
            const dist = Math.hypot(pos.x - port.x, pos.z - port.z);
            assert.ok(
              dist >= def.radius + SHIP_RADIUS + 0.5,
              `Level ${level.id} raft ${def.id} blocks port ${port.id} at t=${t.toFixed(2)}`,
            );
          }
        });
      }
    }
  });

  it('has achievable parTimeSec relative to nearest-neighbor sailing tour', () => {
    for (const level of LEVELS) {
      const rem = [...level.ports];
      let cx = level.spawnPoints[0].x;
      let cz = level.spawnPoints[0].z;
      let tourDist = 0;
      while (rem.length > 0) {
        let bestIdx = 0;
        let bestDist = Infinity;
        for (let i = 0; i < rem.length; i++) {
          const d = Math.hypot(rem[i].x - cx, rem[i].z - cz);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
          }
        }
        tourDist += bestDist;
        cx = rem[bestIdx].x;
        cz = rem[bestIdx].z;
        rem.splice(bestIdx, 1);
      }
      const estimatedEasySec = tourDist / 10.2;
      assert.ok(
        level.parTimeSec >= estimatedEasySec * 1.4,
        `Level ${level.id} parTimeSec ${level.parTimeSec}s too tight for kids (est ${estimatedEasySec.toFixed(1)}s)`,
      );
    }
  });
});

describe('Security validation, ship collisions & daily streaks', () => {
  it('sanitizes playerIds and rejects invalid or non-integer colorIndex values', () => {
    assert.equal(sanitizePlayerId('m-abc_123!<>'), 'm-abc_123');
    assert.equal(sanitizePlayerId(12345), '');
    assert.equal(sanitizeColorIndex(0, 6), 0);
    assert.equal(sanitizeColorIndex(5, 6), 5);
    assert.equal(sanitizeColorIndex(6, 6), null);
    assert.equal(sanitizeColorIndex(-1, 6), null);
    assert.equal(sanitizeColorIndex(1.5, 6), null);
    assert.equal(sanitizeColorIndex(NaN, 6), null);
    assert.equal(sanitizeColorIndex('2', 6), null);
  });

  it('separates overlapping ships symmetrically including exact center overlap', () => {
    const a = { x: 10, z: 10, vx: 1, vz: 0 };
    const b = { x: 10, z: 10, vx: -1, vz: 0 };
    const collided = resolveShipPairCollision(a, b, SHIP_PAIR_MIN_DIST);
    assert.equal(collided, true);
    assert.ok(Math.hypot(b.x - a.x, b.z - a.z) >= SHIP_PAIR_MIN_DIST - 1e-6);
    assert.ok(a.vx < 1 && b.vx > -1);

    const farA = { x: 0, z: 0, vx: 0, vz: 0 };
    const farB = { x: 10, z: 0, vx: 0, vz: 0 };
    assert.equal(resolveShipPairCollision(farA, farB, SHIP_PAIR_MIN_DIST), false);
  });

  it('computes daily challenge streak relative to dateKey across consecutive days and gaps', () => {
    const empty = { completedDates: [], bestScoresByDate: {}, streak: 0 };
    const day1 = computeNextDailyProgress(empty, '2026-12-18', 500);
    assert.equal(day1.streak, 1);
    assert.equal(day1.bestScoresByDate['2026-12-18'], 500);

    // Same day retry keeps streak and stores higher score
    const retry = computeNextDailyProgress(day1, '2026-12-18', 720);
    assert.equal(retry.streak, 1);
    assert.equal(retry.bestScoresByDate['2026-12-18'], 720);

    // Next consecutive day increments streak
    const day2 = computeNextDailyProgress(retry, '2026-12-19', 600);
    assert.equal(day2.streak, 2);

    // Skipping a day resets streak back to 1
    const afterGap = computeNextDailyProgress(day2, '2026-12-21', 640);
    assert.equal(afterGap.streak, 1);
    assert.equal(afterGap.bestScoresByDate['2026-12-21'], 640);
  });

  it('steers right when steer=+1 and left when steer=-1 from north heading', () => {
    const turnRate = 2.45;
    const dt = 1 / 30;
    const headingNorth = Math.PI;
    const afterRight = normalizeAngle(headingNorth - 1 * turnRate * dt);
    const afterLeft = normalizeAngle(headingNorth - -1 * turnRate * dt);
    // Forward vector is (sin(angle), cos(angle)); +X is right, -Z is north/up
    assert.ok(Math.sin(afterRight) > 0, 'steer=+1 should steer right (+X)');
    assert.ok(Math.sin(afterLeft) < 0, 'steer=-1 should steer left (-X)');
  });
});
