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
  computePhoneTiltAngles,
  computeRaftPositions,
  findNearestUnvisitedPort,
  formatTimeMs,
  getIslandContourFactor,
  getIslandContourRadius,
  getIsthmusEndpoints,
  isInsidePort,
  normalizeAngle,
  pointToSegmentDist,
  resolveBreakwaterCollision,
  resolveIslandCollision,
  resolveIsthmusCollision,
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
          const ang = Math.atan2(port.z - island.z, port.x - island.x);
          const dist = Math.hypot(port.x - island.x, port.z - island.z);
          const minClear = getIslandContourRadius(ang, island) * 0.94 + SHIP_RADIUS;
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
          const ang = Math.atan2(sp.z - island.z, sp.x - island.x);
          const dist = Math.hypot(sp.x - island.x, sp.z - island.z);
          const minClear = getIslandContourRadius(ang, island) * 0.94 + SHIP_RADIUS;
          assert.ok(
            dist >= minClear,
            `Spawn overlaps island ${island.id} on level ${level.id} (${dist.toFixed(2)} < ${minClear.toFixed(2)})`,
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
    const island = { x: 0, z: 0, radius: 6, shapeSeed: 42 };
    const ship = { x: 0, z: 0, vx: 0, vz: -8 };
    const res = resolveIslandCollision(ship, island);
    assert.equal(res.collided, true);
    assert.ok(Number.isFinite(ship.x) && Number.isFinite(ship.z));
    assert.ok(Math.hypot(ship.x, ship.z) >= island.radius * 0.94 + SHIP_RADIUS - 1e-6);
    assert.ok(ship.vz > 0);
  });

  it('computes distinct bounded contour radii across all island shape kinds', () => {
    const kinds = ['round', 'oval', 'bean', 'crescent', 'ridge', 'starfish', 'lagoon', 'fjord'] as const;
    for (const kind of kinds) {
      let minF = Infinity;
      let maxF = -Infinity;
      for (let i = 0; i < 32; i++) {
        const ang = (i / 32) * Math.PI * 2;
        const f = getIslandContourFactor(ang, { shapeSeed: 123, shapeKind: kind, shapeAngle: 0.35 });
        assert.ok(Number.isFinite(f) && f > 0.45 && f < 1.55, `${kind} factor out of range: ${f}`);
        minF = Math.min(minF, f);
        maxF = Math.max(maxF, f);
      }
      if (kind !== 'round') {
        assert.ok(maxF - minF > 0.14, `${kind} shape should visibly vary contour (span=${(maxF - minF).toFixed(3)})`);
      }
    }
  });

  it('pushes ship out of rotated breakwater and bounces velocity without NaN', () => {
    const bw = { id: 'bw-test', x: 5, z: -3, angle: Math.PI / 4, length: 6, width: 1.5, beaconColor: 'red' as const };
    // Exact center overlap
    const centered = { x: 5, z: -3, vx: 6, vz: -4 };
    const hitCenter = resolveBreakwaterCollision(centered, bw, SHIP_RADIUS);
    assert.equal(hitCenter.collided, true);
    assert.ok(Number.isFinite(centered.x) && Number.isFinite(centered.z));
    assert.ok(Math.hypot(centered.x - bw.x, centered.z - bw.z) >= bw.width * 0.5 + SHIP_RADIUS - 1e-5);

    // Side graze moving straight into the wall
    const side = { x: 5 + 1.0, z: -3 - 1.0, vx: -5, vz: 5 };
    const hitSide = resolveBreakwaterCollision(side, bw, SHIP_RADIUS);
    assert.equal(hitSide.collided, true);
    assert.ok(hitSide.impactSpeed > 0);
    assert.ok(side.vx > -5 && side.vz < 5);

    // Clearly far away
    const far = { x: 20, z: 20, vx: 3, vz: 0 };
    assert.equal(resolveBreakwaterCollision(far, bw, SHIP_RADIUS).collided, false);
  });

  it('pushes ship out of narrow land bridge (isthmus) and bounces velocity cleanly', () => {
    const ship = { x: 0, z: 0.4, vx: 0, vz: -8 };
    const res = resolveIsthmusCollision(ship, -10, 0, 10, 0, 1.5, SHIP_RADIUS);
    assert.equal(res.collided, true);
    assert.ok(res.impactSpeed > 0);
    assert.ok(ship.z >= 1.5 + SHIP_RADIUS - 1e-5);
    assert.ok(ship.vz > 0);

    const clear = { x: 0, z: 8, vx: 2, vz: 0 };
    assert.equal(resolveIsthmusCollision(clear, -10, 0, 10, 0, 1.5, SHIP_RADIUS).collided, false);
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

    const budget = level.twoStarTimeSec + 25;
    const gold = calculateFinishRewards({
      rank: 1,
      finishTimeMs: 25000,
      level,
      isDailyMode: true,
      dailyChallenge: daily,
    });
    assert.equal(gold.stars, 3);
    assert.equal(gold.finishBonus, 250 + Math.round((budget - 25) * 6) + 300);

    const silver = calculateFinishRewards({
      rank: 2,
      finishTimeMs: 40000,
      level,
      isDailyMode: true,
      dailyChallenge: daily,
    });
    assert.equal(silver.stars, 2);
    assert.equal(silver.finishBonus, 150 + Math.round((budget - 40) * 6) + 120);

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
  it('maintains navigable gaps between all island pairs using exact contours', () => {
    const minNavigableGap = SHIP_RADIUS * 2.5;
    for (const level of LEVELS) {
      for (let i = 0; i < level.islands.length; i++) {
        for (let j = i + 1; j < level.islands.length; j++) {
          const a = level.islands[i];
          const b = level.islands[j];
          let minGap = Infinity;
          for (let k = 0; k < 36; k++) {
            const angA = (k / 36) * Math.PI * 2;
            const ra = getIslandContourRadius(angA, a) * 0.94;
            const px = a.x + Math.cos(angA) * ra;
            const pz = a.z + Math.sin(angA) * ra;
            const angB = Math.atan2(pz - b.z, px - b.x);
            const gap = Math.hypot(px - b.x, pz - b.z) - getIslandContourRadius(angB, b) * 0.94;
            if (gap < minGap) minGap = gap;
          }
          assert.ok(
            minGap >= minNavigableGap,
            `Level ${level.id} islands ${a.id}-${b.id} gap ${minGap.toFixed(2)} < ${minNavigableGap.toFixed(2)}`,
          );
        }
      }
    }
  });

  it('keeps boost buoys, whirlpools, and moving rafts clear of islands, ports, and breakwaters', () => {
    const pointToBwDist = (px: number, pz: number, bw: { x: number; z: number; angle: number; width: number; length: number }) => {
      const dx = px - bw.x;
      const dz = pz - bw.z;
      const cos = Math.cos(bw.angle);
      const sin = Math.sin(bw.angle);
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      const ox = Math.max(0, Math.abs(lx) - bw.width * 0.5);
      const oz = Math.max(0, Math.abs(lz) - bw.length * 0.5);
      return Math.hypot(ox, oz);
    };

    for (const level of LEVELS) {
      const bws = level.breakwaters ?? [];
      assert.ok(bws.length >= 1, `Level ${level.id} should include at least one breakwater`);

      // Variety of island shapes on every level
      const shapes = new Set(level.islands.map((i) => i.shapeKind ?? 'round'));
      assert.ok(shapes.size >= 2, `Level ${level.id} should use multiple island shape kinds`);

      for (const bw of bws) {
        const cos = Math.cos(bw.angle);
        const sin = Math.sin(bw.angle);
        const tips = [
          [bw.x + sin * bw.length * 0.5, bw.z + cos * bw.length * 0.5],
          [bw.x - sin * bw.length * 0.5, bw.z - cos * bw.length * 0.5],
        ];
        for (const [tx, tz] of tips) {
          assert.ok(
            Math.abs(tx) <= level.worldHalfW - 0.8 && Math.abs(tz) <= level.worldHalfH - 0.8,
            `Level ${level.id} breakwater ${bw.id} tip out of bounds`,
          );
        }
        // Every breakwater must be physically anchored into at least one island shore
        const isAnchored = tips.some(([tx, tz]) =>
          level.islands.some((isl) => {
            const ang = Math.atan2(tz - isl.z, tx - isl.x);
            return Math.hypot(tx - isl.x, tz - isl.z) <= getIslandContourRadius(ang, isl) * 0.96;
          }),
        );
        assert.ok(
          isAnchored,
          `Level ${level.id} breakwater ${bw.id} must be anchored inside an island`,
        );
        for (const port of level.ports) {
          assert.ok(
            pointToBwDist(port.x, port.z, bw) >= port.captureRadius * 0.45,
            `Level ${level.id} breakwater ${bw.id} blocks port ${port.id} center`,
          );
        }
        for (const sp of level.spawnPoints) {
          assert.ok(
            pointToBwDist(sp.x, sp.z, bw) >= SHIP_RADIUS + 0.8,
            `Level ${level.id} breakwater ${bw.id} too close to spawn`,
          );
        }
      }

      // Every port pierAngle should point outward from its parent island
      for (const port of level.ports) {
        const isl = level.islands.find((i) => i.id === port.islandId);
        assert.ok(isl, `Level ${level.id} port ${port.id} references missing island ${port.islandId}`);
        const trueAng = Math.atan2(port.x - isl.x, port.z - isl.z);
        const diff = Math.abs(normalizeAngle(port.pierAngle - trueAng));
        assert.ok(
          diff <= 0.15,
          `Level ${level.id} port ${port.id} pierAngle misaligned by ${diff.toFixed(2)} rad`,
        );
      }

      // Every level with more than 6 islands must connect two islands with a narrow isthmus
      const isthmuses = level.isthmuses ?? [];
      if (level.islands.length > 6) {
        assert.ok(
          isthmuses.length >= 1,
          `Level ${level.id} (${level.islands.length} islands) must connect two islands with an isthmus`,
        );
      }
      for (const ist of isthmuses) {
        assert.notEqual(ist.islandA, ist.islandB, `Level ${level.id} isthmus ${ist.id} must link two distinct islands`);
        const ep = getIsthmusEndpoints(level, ist);
        assert.ok(ep !== null, `Level ${level.id} isthmus ${ist.id} references missing island`);
        const islA = level.islands.find((i) => i.id === ist.islandA)!;
        const islB = level.islands.find((i) => i.id === ist.islandB)!;
        const angAB = Math.atan2(islB.z - islA.z, islB.x - islA.x);
        const angBA = Math.atan2(islA.z - islB.z, islA.x - islB.x);
        const ax = islA.x + Math.cos(angAB) * getIslandContourRadius(angAB, islA) * 0.94;
        const az = islA.z + Math.sin(angAB) * getIslandContourRadius(angAB, islA) * 0.94;
        const bx = islB.x + Math.cos(angBA) * getIslandContourRadius(angBA, islB) * 0.94;
        const bz = islB.z + Math.sin(angBA) * getIslandContourRadius(angBA, islB) * 0.94;
        for (const port of level.ports) {
          assert.ok(
            pointToSegmentDist(port.x, port.z, ax, az, bx, bz) >= ep.halfWidth + SHIP_RADIUS + 1.0,
            `Level ${level.id} isthmus ${ist.id} blocks port ${port.id}`,
          );
        }
        for (const sp of level.spawnPoints) {
          assert.ok(
            pointToSegmentDist(sp.x, sp.z, ax, az, bx, bz) >= ep.halfWidth + SHIP_RADIUS + 1.0,
            `Level ${level.id} isthmus ${ist.id} too close to spawn`,
          );
        }
        for (const boost of level.boosts) {
          assert.ok(
            pointToSegmentDist(boost.x, boost.z, ax, az, bx, bz) >= ep.halfWidth + SHIP_RADIUS + 0.6,
            `Level ${level.id} isthmus ${ist.id} overlaps boost ${boost.id}`,
          );
        }
      }

      for (const boost of level.boosts) {
        for (const isl of level.islands) {
          const ang = Math.atan2(boost.z - isl.z, boost.x - isl.x);
          const dist = Math.hypot(boost.x - isl.x, boost.z - isl.z);
          assert.ok(
            dist >= getIslandContourRadius(ang, isl) * 0.94 + SHIP_RADIUS,
            `Level ${level.id} boost ${boost.id} overlaps island ${isl.id}`,
          );
        }
        for (const bw of bws) {
          assert.ok(
            pointToBwDist(boost.x, boost.z, bw) >= SHIP_RADIUS + 0.6,
            `Level ${level.id} boost ${boost.id} overlaps breakwater ${bw.id}`,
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

      for (let t = 0; t <= 24; t += 0.25) {
        const positions = computeRaftPositions(level, t);
        positions.forEach((pos, idx) => {
          const def = level.rafts[idx];
          for (const isl of level.islands) {
            const ang = Math.atan2(pos.z - isl.z, pos.x - isl.x);
            const dist = Math.hypot(pos.x - isl.x, pos.z - isl.z);
            assert.ok(
              dist >= getIslandContourRadius(ang, isl) * 0.94 + def.radius,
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
          for (const bw of bws) {
            assert.ok(
              pointToBwDist(pos.x, pos.z, bw) >= def.radius + 0.3,
              `Level ${level.id} raft ${def.id} hits breakwater ${bw.id} at t=${t.toFixed(2)}`,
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
      const estimatedEasySec = tourDist / 6.2;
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

  it('steers port (left) for steer=-1 and starboard (right) for steer=+1 from every heading', () => {
    const turnRate = 1.45;
    const dt = 1 / 30;
    const headings = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
    for (const h of headings) {
      // Ship-local axes: forward = (sin(h), cos(h)), starboard (right) = (-cos(h), sin(h))
      const starX = -Math.cos(h);
      const starZ = Math.sin(h);
      const afterRight = normalizeAngle(h - 1 * turnRate * dt);
      const afterLeft = normalizeAngle(h - -1 * turnRate * dt);
      const rightDot = Math.sin(afterRight) * starX + Math.cos(afterRight) * starZ;
      const leftDot = Math.sin(afterLeft) * starX + Math.cos(afterLeft) * starZ;
      assert.ok(rightDot > 0, `heading ${h.toFixed(2)}: steer=+1 must turn starboard (right)`);
      assert.ok(leftDot < 0, `heading ${h.toFixed(2)}: steer=-1 must turn port (left / bakburta)`);
    }
  });

  it('keeps phone tilt steering continuous without sign-flips across vertical Euler wraparound', () => {
    // Portrait: phone held 30 deg LEFT crossing vertical (beta 60->120, gamma -88->+88 flip!)
    const beforeFlip = computePhoneTiltAngles(60.0, -88.0, 0);
    const afterFlip = computePhoneTiltAngles(120.0, 88.0, 0);
    assert.ok(beforeFlip.steerDeg < -25, `expected left tilt before flip, got ${beforeFlip.steerDeg}`);
    assert.ok(afterFlip.steerDeg < -25, `expected left tilt after flip, got ${afterFlip.steerDeg}`);
    assert.ok(Math.abs(beforeFlip.steerDeg - afterFlip.steerDeg) < 0.2);

    // Landscape 90° and 270° crossing vertical (beta jumps ±30° -> ±150° & gamma flips ±89°)
    const l90a = computePhoneTiltAngles(-30.0, -89.0, 90);
    const l90b = computePhoneTiltAngles(-150.0, 89.0, 90);
    assert.ok(l90a.steerDeg < -25 && l90b.steerDeg < -25);
    assert.ok(Math.abs(l90a.steerDeg - l90b.steerDeg) < 0.2);

    const l270a = computePhoneTiltAngles(30.0, 89.0, 270);
    const l270b = computePhoneTiltAngles(150.0, -89.0, 270);
    assert.ok(l270a.steerDeg < -25 && l270b.steerDeg < -25);
    assert.ok(Math.abs(l270a.steerDeg - l270b.steerDeg) < 0.2);

    // Upside-down portrait (180°) also keeps left = negative, right = positive
    const p180Left = computePhoneTiltAngles(0, 25, 180);
    const p180Right = computePhoneTiltAngles(0, -25, 180);
    assert.ok(p180Left.steerDeg < -20 && p180Right.steerDeg > 20);
  });
});
