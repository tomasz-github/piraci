import type { DailyChallengeInfo, DailyModifierId, LevelDef } from './gameTypes.ts';

function makeSpawns(x: number, z: number, angle = 0) {
  // 6 evenly spaced starting berths perpendicular to heading
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const rightX = cos;
  const rightZ = -sin;
  const offsets = [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5];
  return offsets.map((o, idx) => ({
    x: Number((x + rightX * o + sin * (idx % 2 === 0 ? 0 : -1.8)).toFixed(2)),
    z: Number((z + rightZ * o + cos * (idx % 2 === 0 ? 0 : -1.8)).toFixed(2)),
    angle,
  }));
}

export const LEVELS: LevelDef[] = [
  // 1. Tropical — Very Easy
  {
    id: 1,
    slug: 'zatoka-sloneczna',
    name: 'Zatoka Słoneczna',
    subtitle: 'Pierwszy spokojny rejs',
    theme: 'tropical',
    difficulty: 'Łatwa',
    parTimeSec: 30,
    twoStarTimeSec: 48,
    worldHalfW: 50,
    worldHalfH: 31,
    spawnPoints: makeSpawns(0, 21, Math.PI),
    islands: [
      { id: 'i1', x: -29, z: 6.5, radius: 8.6, height: 5.2, shapeSeed: 11, variant: 'palm', shapeKind: 'lagoon', shapeAngle: -0.25 },
      { id: 'i2', x: 0, z: -15.5, radius: 10.0, height: 6.4, shapeSeed: 22, variant: 'lighthouse', shapeKind: 'fjord', shapeAngle: Math.PI / 2 },
      { id: 'i3', x: 29, z: 6.5, radius: 8.5, height: 5.0, shapeSeed: 33, variant: 'village', shapeKind: 'crescent', shapeAngle: Math.PI + 0.35 },
    ],
    ports: [
      { id: 'p1', name: 'Port Muszelka', x: -18.2, z: 3.8, pierAngle: 1.82, captureRadius: 5.6, islandId: 'i1' },
      { id: 'p2', name: 'Latarnia Słońca', x: 0, z: -4.2, pierAngle: 0, captureRadius: 5.6, islandId: 'i2' },
      { id: 'p3', name: 'Przystań Kokosowa', x: 18.2, z: 3.8, pierAngle: -1.82, captureRadius: 5.6, islandId: 'i3' },
    ],
    breakwaters: [
      { id: 'bw1', x: 5.68, z: -5.14, angle: 0.5, length: 8.86, width: 1.55, beaconColor: 'green' },
    ],
    boosts: [{ id: 'b1', x: 0, z: 8, angle: Math.PI, radius: 3.6 }],
    whirlpools: [],
    rafts: [],
  },

  // 2. Tropical — Easy
  {
    id: 2,
    slug: 'laguna-palmowa',
    name: 'Laguna Palmowa',
    subtitle: 'Cztery porty wśród palm',
    theme: 'tropical',
    difficulty: 'Łatwa',
    parTimeSec: 38,
    twoStarTimeSec: 58,
    worldHalfW: 52,
    worldHalfH: 31,
    spawnPoints: makeSpawns(0, 22, Math.PI),
    islands: [
      { id: 'i1', x: -33, z: 10.5, radius: 7.6, height: 4.8, shapeSeed: 41, variant: 'palm', shapeKind: 'oval', shapeAngle: 0.6 },
      { id: 'i2', x: -16.5, z: -12.5, radius: 8.8, height: 5.8, shapeSeed: 52, variant: 'village', shapeKind: 'lagoon', shapeAngle: 1.35 },
      { id: 'i3', x: 17.5, z: -12.5, radius: 8.6, height: 5.6, shapeSeed: 63, variant: 'palm', shapeKind: 'starfish', shapeAngle: 0.5 },
      { id: 'i4', x: 33, z: 10.5, radius: 7.8, height: 5.0, shapeSeed: 74, variant: 'lighthouse', shapeKind: 'fjord', shapeAngle: Math.PI },
      { id: 'i5', x: 0, z: 3.5, radius: 5.4, height: 4.2, shapeSeed: 85, variant: 'rock', shapeKind: 'ridge', shapeAngle: 0.9 },
    ],
    ports: [
      { id: 'p1', name: 'Zatoka Żółwi', x: -22.2, z: 9.0, pierAngle: 1.71, captureRadius: 5.4, islandId: 'i1' },
      { id: 'p2', name: 'Osada Papug', x: -15.4, z: -1.6, pierAngle: 0.08, captureRadius: 5.4, islandId: 'i2' },
      { id: 'p3', name: 'Wyspa Ananasów', x: 16.5, z: -1.6, pierAngle: -0.08, captureRadius: 5.4, islandId: 'i3' },
      { id: 'p4', name: 'Przylądek Fali', x: 22.2, z: 9.0, pierAngle: -1.71, captureRadius: 5.4, islandId: 'i4' },
    ],
    breakwaters: [
      { id: 'bw1', x: -20.52, z: -2.92, angle: -0.4, length: 10.57, width: 1.5, beaconColor: 'red' },
    ],
    boosts: [
      { id: 'b1', x: -27, z: -2.5, angle: -2.4, radius: 3.4 },
      { id: 'b2', x: 27, z: -2.5, angle: 2.4, radius: 3.4 },
    ],
    whirlpools: [],
    rafts: [],
  },

  // 3. Tropical — Easy+
  {
    id: 3,
    slug: 'archipelag-papug',
    name: 'Archipelag Papug',
    subtitle: 'Slalom między atolami',
    theme: 'tropical',
    difficulty: 'Łatwa',
    parTimeSec: 46,
    twoStarTimeSec: 68,
    worldHalfW: 51,
    worldHalfH: 30,
    spawnPoints: makeSpawns(-32, 19, Math.PI * 0.72),
    islands: [
      { id: 'i1', x: -35.5, z: -6.5, radius: 7.4, height: 5.4, shapeSeed: 101, variant: 'village', shapeKind: 'lagoon', shapeAngle: 0.1 },
      { id: 'i2', x: -13.5, z: 14.0, radius: 6.6, height: 4.9, shapeSeed: 102, variant: 'palm', shapeKind: 'oval', shapeAngle: -0.5 },
      { id: 'i3', x: -2, z: -15.0, radius: 7.8, height: 6.0, shapeSeed: 103, variant: 'lighthouse', shapeKind: 'starfish', shapeAngle: 0.4 },
      { id: 'i4', x: 18, z: 9.5, radius: 6.9, height: 5.0, shapeSeed: 104, variant: 'palm', shapeKind: 'bean', shapeAngle: 0.8 },
      { id: 'i5', x: 36.5, z: -8.5, radius: 8.0, height: 5.8, shapeSeed: 105, variant: 'village', shapeKind: 'fjord', shapeAngle: 1.2 },
      { id: 'i6', x: 11.2, z: -4.2, radius: 3.2, height: 3.2, shapeSeed: 106, variant: 'rock', shapeKind: 'oval', shapeAngle: 0.25 },
    ],
    ports: [
      { id: 'p1', name: 'Port Tukan', x: -25.8, z: -4.8, pierAngle: 1.4, captureRadius: 5.1, islandId: 'i1' },
      { id: 'p2', name: 'Przystań Koralowa', x: -12.2, z: 4.8, pierAngle: 3.0, captureRadius: 5.1, islandId: 'i2' },
      { id: 'p3', name: 'Latarnia Wiatrów', x: -1.8, z: -4.8, pierAngle: 0, captureRadius: 5.1, islandId: 'i3' },
      { id: 'p4', name: 'Zatoka Perłowa', x: 18.2, z: 18.8, pierAngle: 0, captureRadius: 5.1, islandId: 'i4' },
      { id: 'p5', name: 'Wyspa Kapitana', x: 25.4, z: -5.6, pierAngle: -1.25, captureRadius: 5.1, islandId: 'i5' },
    ],
    breakwaters: [
      { id: 'bw1', x: -5.46, z: -5.28, angle: -0.34, length: 9.45, width: 1.45, beaconColor: 'red' },
      { id: 'bw2', x: 24.43, z: 16.42, angle: 0.75, length: 7.43, width: 1.45, beaconColor: 'green' },
    ],
    boosts: [
      { id: 'b1', x: -22, z: 6, angle: 0.9, radius: 3.4 },
      { id: 'b2', x: 14, z: -15, angle: 1.5, radius: 3.4 },
    ],
    whirlpools: [],
    rafts: [],
  },

  // 4. Tropical — Medium
  {
    id: 4,
    slug: 'rafa-skarbow',
    name: 'Rafa Skarbów',
    subtitle: 'Tajemna cieśnina piratów',
    theme: 'tropical',
    difficulty: 'Średnia',
    parTimeSec: 54,
    twoStarTimeSec: 78,
    worldHalfW: 53,
    worldHalfH: 31,
    spawnPoints: makeSpawns(0, 23, Math.PI),
    islands: [
      { id: 'i1', x: -38.5, z: 14, radius: 6.6, height: 4.9, shapeSeed: 201, variant: 'palm', shapeKind: 'bean', shapeAngle: 0.4 },
      { id: 'i2', x: -37.5, z: -14, radius: 7.6, height: 5.6, shapeSeed: 202, variant: 'village', shapeKind: 'lagoon', shapeAngle: 0.2 },
      { id: 'i3', x: -13.5, z: -2.2, radius: 6.2, height: 5.2, shapeSeed: 203, variant: 'rock', shapeKind: 'fjord', shapeAngle: 1.3 },
      { id: 'i4', x: 13.5, z: -2.2, radius: 6.2, height: 5.2, shapeSeed: 204, variant: 'rock', shapeKind: 'oval', shapeAngle: 0.7 },
      { id: 'i5', x: 0, z: -20.0, radius: 7.6, height: 6.5, shapeSeed: 205, variant: 'lighthouse', shapeKind: 'starfish', shapeAngle: 0.1 },
      { id: 'i6', x: 37.5, z: -14, radius: 7.6, height: 5.6, shapeSeed: 206, variant: 'village', shapeKind: 'lagoon', shapeAngle: Math.PI - 0.5 },
      { id: 'i7', x: 38.5, z: 14, radius: 6.6, height: 4.9, shapeSeed: 207, variant: 'palm', shapeKind: 'crescent', shapeAngle: Math.PI },
    ],
    ports: [
      { id: 'p1', name: 'Cove Złotej Kaczki', x: -27.8, z: 13.0, pierAngle: 1.66, captureRadius: 5.0, islandId: 'i1' },
      { id: 'p2', name: 'Molo Rumowe', x: -26.5, z: -12.0, pierAngle: 1.35, captureRadius: 5.0, islandId: 'i2' },
      { id: 'p3', name: 'Skarpa Krabów', x: -13.5, z: 6.8, pierAngle: 0, captureRadius: 5.0, islandId: 'i3' },
      { id: 'p4', name: 'Latarnia Skarbów', x: 0, z: -10.2, pierAngle: 0, captureRadius: 5.0, islandId: 'i5' },
      { id: 'p5', name: 'Zatoka Szyprów', x: 13.5, z: 6.8, pierAngle: 0, captureRadius: 5.0, islandId: 'i4' },
      { id: 'p6', name: 'Przystań Kompasu', x: 27.8, z: 13.0, pierAngle: -1.66, captureRadius: 5.0, islandId: 'i7' },
    ],
    breakwaters: [
      { id: 'bw1', x: -3.94, z: -10.32, angle: -0.39, length: 7.81, width: 1.5, beaconColor: 'red' },
      { id: 'bw2', x: -28.75, z: -8.9, angle: 1.04, length: 13.53, width: 1.5, beaconColor: 'green' },
    ],
    isthmuses: [
      { id: 'is1', islandA: 'i4', islandB: 'i5', width: 3.0 },
    ],
    boosts: [
      { id: 'b1', x: 0, z: 9, angle: Math.PI, radius: 3.4 },
      { id: 'b2', x: -25, z: 2, angle: Math.PI, radius: 3.4 },
      { id: 'b3', x: 25, z: 1, angle: 0, radius: 3.4 },
    ],
    whirlpools: [{ id: 'w1', x: 24, z: -17, radius: 5.0, strength: 1.3 }],
    rafts: [],
  },

  // 5. Medieval — Medium
  {
    id: 5,
    slug: 'zatoka-rycerzy',
    name: 'Zatoka Rycerzy',
    subtitle: 'Kamienne baszty i czerwone dachy',
    theme: 'medieval',
    difficulty: 'Średnia',
    parTimeSec: 56,
    twoStarTimeSec: 82,
    worldHalfW: 53,
    worldHalfH: 31,
    spawnPoints: makeSpawns(-38, 17, Math.PI * 0.55),
    islands: [
      { id: 'i1', x: -37.5, z: -13.5, radius: 7.8, height: 6.9, shapeSeed: 301, variant: 'castle', shapeKind: 'fjord', shapeAngle: 0.3 },
      { id: 'i2', x: -14.5, z: 13.0, radius: 6.9, height: 5.6, shapeSeed: 302, variant: 'village', shapeKind: 'bean', shapeAngle: -0.4 },
      { id: 'i3', x: 0, z: -17.2, radius: 8.2, height: 7.4, shapeSeed: 303, variant: 'castle', shapeKind: 'lagoon', shapeAngle: Math.PI / 2 },
      { id: 'i4', x: 16.5, z: 11.0, radius: 6.7, height: 5.4, shapeSeed: 304, variant: 'lighthouse', shapeKind: 'ridge', shapeAngle: 0.2 },
      { id: 'i5', x: 38.5, z: -12.5, radius: 8.2, height: 7.0, shapeSeed: 305, variant: 'castle', shapeKind: 'starfish', shapeAngle: 0.5 },
      { id: 'i6', x: 37.5, z: 16.2, radius: 6.4, height: 5.2, shapeSeed: 306, variant: 'village', shapeKind: 'oval', shapeAngle: -0.6 },
    ],
    ports: [
      { id: 'p1', name: 'Baszta Północna', x: -26.8, z: -11.0, pierAngle: 1.38, captureRadius: 5.0, islandId: 'i1' },
      { id: 'p2', name: 'Targ Rybny', x: -14.5, z: 3.4, pierAngle: Math.PI, captureRadius: 5.0, islandId: 'i2' },
      { id: 'p3', name: 'Zamek Korony', x: 0, z: -6.8, pierAngle: 0, captureRadius: 5.0, islandId: 'i3' },
      { id: 'p4', name: 'Wieża Strażnicza', x: 16.5, z: 1.2, pierAngle: Math.PI, captureRadius: 5.0, islandId: 'i4' },
      { id: 'p5', name: 'Przystań Królewska', x: 27.2, z: -10.0, pierAngle: -1.35, captureRadius: 5.0, islandId: 'i5' },
      { id: 'p6', name: 'Gród Południowy', x: 27.5, z: 15.2, pierAngle: -1.67, captureRadius: 5.0, islandId: 'i6' },
    ],
    breakwaters: [
      { id: 'bw1', x: -3.6, z: -8.37, angle: -0.39, length: 11.19, width: 1.55, beaconColor: 'red' },
      { id: 'bw2', x: -17.78, z: 5.16, angle: -2.74, length: 10.35, width: 1.5, beaconColor: 'green' },
      { id: 'bw3', x: 29.45, z: -7.17, angle: -1.04, length: 13.06, width: 1.5, beaconColor: 'red' },
    ],
    boosts: [
      { id: 'b1', x: -24, z: -2, angle: 1.1, radius: 3.4 },
      { id: 'b2', x: 21, z: 2, angle: 1.1, radius: 3.4 },
    ],
    whirlpools: [{ id: 'w1', x: 2, z: 18, radius: 4.8, strength: 1.4 }],
    rafts: [],
  },

  // 6. Medieval — Medium+
  {
    id: 6,
    slug: 'przesmyk-mlynow',
    name: 'Przesmyk Młynów',
    subtitle: 'Kręty kanał wśród wiatraków',
    theme: 'medieval',
    difficulty: 'Średnia',
    parTimeSec: 62,
    twoStarTimeSec: 88,
    worldHalfW: 54,
    worldHalfH: 32,
    spawnPoints: makeSpawns(0, 24, Math.PI),
    islands: [
      { id: 'i1', x: -40.5, z: 14.5, radius: 6.8, height: 6.0, shapeSeed: 401, variant: 'village', shapeKind: 'oval', shapeAngle: 0.4 },
      { id: 'i2', x: -38.5, z: -15.5, radius: 7.6, height: 6.8, shapeSeed: 402, variant: 'castle', shapeKind: 'lagoon', shapeAngle: -0.2 },
      { id: 'i3', x: -18, z: 0.8, radius: 5.9, height: 5.6, shapeSeed: 403, variant: 'village', shapeKind: 'ridge', shapeAngle: 0.8 },
      { id: 'i4', x: 0, z: -21.2, radius: 7.6, height: 7.0, shapeSeed: 404, variant: 'lighthouse', shapeKind: 'fjord', shapeAngle: Math.PI / 2 },
      { id: 'i5', x: 18, z: 0.8, radius: 5.9, height: 5.6, shapeSeed: 405, variant: 'village', shapeKind: 'ridge', shapeAngle: -0.8 },
      { id: 'i6', x: 38.5, z: -15.5, radius: 7.6, height: 6.8, shapeSeed: 406, variant: 'castle', shapeKind: 'starfish', shapeAngle: 0.2 },
      { id: 'i7', x: 40.5, z: 14.5, radius: 6.8, height: 6.0, shapeSeed: 407, variant: 'village', shapeKind: 'oval', shapeAngle: -0.4 },
    ],
    ports: [
      { id: 'p1', name: 'Młyn Zachodni', x: -30.0, z: 13.4, pierAngle: 1.68, captureRadius: 4.9, islandId: 'i1' },
      { id: 'p2', name: 'Wrota Dębowe', x: -27.8, z: -13.0, pierAngle: 1.4, captureRadius: 4.9, islandId: 'i2' },
      { id: 'p3', name: 'Kanał Ceglany', x: -18, z: -8.2, pierAngle: Math.PI, captureRadius: 4.9, islandId: 'i3' },
      { id: 'p4', name: 'Latarnia Kupiecka', x: 0, z: -11.4, pierAngle: 0, captureRadius: 4.9, islandId: 'i4' },
      { id: 'p5', name: 'Wiatrak Wschodni', x: 18, z: -8.2, pierAngle: Math.PI, captureRadius: 4.9, islandId: 'i5' },
      { id: 'p6', name: 'Forteca Sosnowa', x: 27.8, z: -13.0, pierAngle: -1.4, captureRadius: 4.9, islandId: 'i6' },
      { id: 'p7', name: 'Nabrzeże Gildii', x: 30.0, z: 13.4, pierAngle: -1.68, captureRadius: 4.9, islandId: 'i7' },
    ],
    breakwaters: [
      { id: 'bw1', x: -3.62, z: -13.49, angle: -0.44, length: 9.35, width: 1.5, beaconColor: 'red' },
      { id: 'bw2', x: 3.97, z: -12.74, angle: 0.44, length: 7.69, width: 1.5, beaconColor: 'green' },
      { id: 'bw3', x: -31.9, z: 9.63, angle: 2.09, length: 10.7, width: 1.45, beaconColor: 'green' },
    ],
    isthmuses: [
      { id: 'is1', islandA: 'i6', islandB: 'i7', width: 3.1 },
    ],
    boosts: [
      { id: 'b1', x: 0, z: 11, angle: Math.PI, radius: 3.3 },
      { id: 'b2', x: 0, z: -0.5, angle: Math.PI, radius: 3.3 },
    ],
    whirlpools: [
      { id: 'w1', x: -29, z: 0, radius: 4.5, strength: 1.45 },
      { id: 'w2', x: 29, z: 0, radius: 4.5, strength: 1.45 },
    ],
    rafts: [{ id: 'r1', x1: -8, z1: -5.5, x2: 8, z2: -5.5, speed: 0.35, radius: 2.3, phase: 0 }],
  },

  // 7. Medieval — Challenging
  {
    id: 7,
    slug: 'twierdza-burzowa',
    name: 'Twierdza Burzowa',
    subtitle: 'Wiry i tratwy kupieckie',
    theme: 'medieval',
    difficulty: 'Trudna',
    parTimeSec: 68,
    twoStarTimeSec: 96,
    worldHalfW: 55,
    worldHalfH: 33,
    spawnPoints: makeSpawns(-40, 20, Math.PI * 0.72),
    islands: [
      { id: 'i1', x: -40.5, z: -15.5, radius: 7.3, height: 7.0, shapeSeed: 501, variant: 'castle', shapeKind: 'starfish', shapeAngle: 0.4 },
      { id: 'i2', x: -20, z: 10.5, radius: 6.0, height: 5.4, shapeSeed: 502, variant: 'rock', shapeKind: 'ridge', shapeAngle: 1.1 },
      { id: 'i3', x: -6.5, z: -14.0, radius: 6.9, height: 6.8, shapeSeed: 503, variant: 'village', shapeKind: 'lagoon', shapeAngle: 1.4 },
      { id: 'i4', x: 11, z: 16.0, radius: 6.2, height: 5.8, shapeSeed: 504, variant: 'castle', shapeKind: 'oval', shapeAngle: 0.5 },
      { id: 'i5', x: 15.5, z: -19.2, radius: 6.8, height: 6.8, shapeSeed: 505, variant: 'lighthouse', shapeKind: 'crescent', shapeAngle: Math.PI / 2 },
      { id: 'i6', x: 38.5, z: -4.5, radius: 7.8, height: 7.2, shapeSeed: 506, variant: 'castle', shapeKind: 'fjord', shapeAngle: 0.8 },
      { id: 'i7', x: 37.5, z: 20.2, radius: 6.1, height: 5.2, shapeSeed: 507, variant: 'village', shapeKind: 'oval', shapeAngle: -0.4 },
      { id: 'i8', x: 0, z: 2.5, radius: 3.9, height: 3.8, shapeSeed: 508, variant: 'rock', shapeKind: 'starfish', shapeAngle: 0.2 },
    ],
    ports: [
      { id: 'p1', name: 'Port Żelazny', x: -30.2, z: -13.2, pierAngle: 1.4, captureRadius: 4.8, islandId: 'i1' },
      { id: 'p2', name: 'Skała Dzwonów', x: -20, z: 1.2, pierAngle: Math.PI, captureRadius: 4.8, islandId: 'i2' },
      { id: 'p3', name: 'Wioska Bursztynu', x: -6.5, z: -4.6, pierAngle: 0, captureRadius: 4.8, islandId: 'i3' },
      { id: 'p4', name: 'Bastion Południa', x: 11, z: 6.8, pierAngle: Math.PI, captureRadius: 4.8, islandId: 'i4' },
      { id: 'p5', name: 'Latarnia Gromu', x: 15.5, z: -10.0, pierAngle: 0, captureRadius: 4.8, islandId: 'i5' },
      { id: 'p6', name: 'Cytadela Wschodu', x: 27.6, z: -3.8, pierAngle: -1.5, captureRadius: 4.8, islandId: 'i6' },
      { id: 'p7', name: 'Przystań Rzemieślników', x: 27.2, z: 19.2, pierAngle: -1.67, captureRadius: 4.8, islandId: 'i7' },
    ],
    breakwaters: [
      { id: 'bw1', x: -24.35, z: 1.74, angle: -2.68, length: 7.87, width: 1.5, beaconColor: 'red' },
      { id: 'bw2', x: 7.27, z: 7.82, angle: -2.71, length: 8.27, width: 1.45, beaconColor: 'green' },
      { id: 'bw3', x: 29.04, z: -8.61, angle: -1.98, length: 10.19, width: 1.5, beaconColor: 'red' },
      { id: 'bw4', x: 29.2, z: 15.71, angle: -2.07, length: 11.37, width: 1.45, beaconColor: 'green' },
    ],
    isthmuses: [
      { id: 'is1', islandA: 'i3', islandB: 'i5', width: 3.0 },
    ],
    boosts: [
      { id: 'b1', x: -30, z: -3, angle: Math.PI, radius: 3.3 },
      { id: 'b2', x: 24, z: -16, angle: 1.6, radius: 3.3 },
      { id: 'b3', x: 22, z: 9, angle: 2.4, radius: 3.3 },
    ],
    whirlpools: [
      { id: 'w1', x: -18, z: -20, radius: 4.6, strength: 1.55 },
      { id: 'w2', x: 23, z: 2, radius: 4.4, strength: 1.55 },
    ],
    rafts: [
      { id: 'r1', x1: -10, z1: 17, x2: 2, z2: 17, speed: 0.55, radius: 2.2, phase: 0 },
      { id: 'r2', x1: 6, z1: -4.2, x2: 21, z2: -4.2, speed: 0.45, radius: 2.2, phase: 1.5 },
    ],
  },

  // 8. Greek — Challenging
  {
    id: 8,
    slug: 'zatoka-bogow',
    name: 'Zatoka Bogów',
    subtitle: 'Białe domy i marmurowe świątynie',
    theme: 'greek',
    difficulty: 'Trudna',
    parTimeSec: 72,
    twoStarTimeSec: 100,
    worldHalfW: 56,
    worldHalfH: 33,
    spawnPoints: makeSpawns(0, 23.5, Math.PI),
    islands: [
      { id: 'i1', x: -40.5, z: 15.2, radius: 6.8, height: 6.0, shapeSeed: 601, variant: 'village', shapeKind: 'oval', shapeAngle: 0.3 },
      { id: 'i2', x: -37.5, z: -15.0, radius: 8.0, height: 7.0, shapeSeed: 602, variant: 'temple', shapeKind: 'lagoon', shapeAngle: 0.1 },
      { id: 'i3', x: -16.5, z: -19.8, radius: 6.5, height: 5.8, shapeSeed: 603, variant: 'village', shapeKind: 'bean', shapeAngle: -0.4 },
      { id: 'i4', x: -15.5, z: 4.5, radius: 5.5, height: 5.0, shapeSeed: 604, variant: 'ruin', shapeKind: 'ridge', shapeAngle: 1.1 },
      { id: 'i5', x: 0, z: -7.5, radius: 7.4, height: 6.8, shapeSeed: 605, variant: 'lighthouse', shapeKind: 'fjord', shapeAngle: Math.PI / 2 },
      { id: 'i6', x: 15.5, z: 4.5, radius: 5.5, height: 5.0, shapeSeed: 606, variant: 'ruin', shapeKind: 'ridge', shapeAngle: -1.1 },
      { id: 'i7', x: 16.5, z: -19.8, radius: 6.5, height: 5.8, shapeSeed: 607, variant: 'village', shapeKind: 'bean', shapeAngle: 0.4 },
      { id: 'i8', x: 37.5, z: -15.0, radius: 8.0, height: 7.0, shapeSeed: 608, variant: 'temple', shapeKind: 'lagoon', shapeAngle: Math.PI - 0.1 },
      { id: 'i9', x: 40.5, z: 15.2, radius: 6.8, height: 6.0, shapeSeed: 609, variant: 'village', shapeKind: 'oval', shapeAngle: -0.3 },
    ],
    ports: [
      { id: 'p1', name: 'Port Delfinów', x: -30.0, z: 14.2, pierAngle: 1.67, captureRadius: 4.8, islandId: 'i1' },
      { id: 'p2', name: 'Świątynia Posejdona', x: -26.8, z: -12.6, pierAngle: 1.4, captureRadius: 4.8, islandId: 'i2' },
      { id: 'p3', name: 'Zatoka Oliwki', x: -16.5, z: -10.5, pierAngle: 0, captureRadius: 4.8, islandId: 'i3' },
      { id: 'p4', name: 'Kolumny Ateny', x: -15.5, z: 13.0, pierAngle: 0, captureRadius: 4.8, islandId: 'i4' },
      { id: 'p5', name: 'Latarnia Egejska', x: 0, z: 2.2, pierAngle: 0, captureRadius: 4.8, islandId: 'i5' },
      { id: 'p6', name: 'Łuk Apollina', x: 15.5, z: 13.0, pierAngle: 0, captureRadius: 4.8, islandId: 'i6' },
      { id: 'p7', name: 'Wyspa Cyprysów', x: 16.5, z: -10.5, pierAngle: 0, captureRadius: 4.8, islandId: 'i7' },
      { id: 'p8', name: 'Port Błękitnych Kopuł', x: 30.0, z: 14.2, pierAngle: -1.67, captureRadius: 4.8, islandId: 'i9' },
    ],
    breakwaters: [
      { id: 'bw1', x: -3.46, z: 0.58, angle: -0.4, length: 10.05, width: 1.5, beaconColor: 'red' },
      { id: 'bw2', x: 3.71, z: 1.17, angle: 0.4, length: 8.77, width: 1.5, beaconColor: 'green' },
      { id: 'bw3', x: -31.47, z: 10.29, angle: 2.07, length: 10.4, width: 1.45, beaconColor: 'red' },
      { id: 'bw4', x: 31.46, z: 10.28, angle: -2.07, length: 10.38, width: 1.45, beaconColor: 'green' },
    ],
    isthmuses: [
      { id: 'is1', islandA: 'i7', islandB: 'i8', width: 3.1 },
    ],
    boosts: [
      { id: 'b1', x: -27, z: 0, angle: Math.PI, radius: 3.3 },
      { id: 'b2', x: 27, z: 0, angle: 0, radius: 3.3 },
      { id: 'b3', x: 0, z: -22, angle: 1.57, radius: 3.3 },
    ],
    whirlpools: [
      { id: 'w1', x: -25, z: 24, radius: 4.4, strength: 1.4 },
      { id: 'w2', x: 25, z: 24, radius: 4.4, strength: 1.4 },
    ],
    rafts: [{ id: 'r1', x1: -6.0, z1: -20.5, x2: 6.0, z2: -20.5, speed: 0.48, radius: 2.2, phase: 0 }],
  },

  // 9. Greek — Hard
  {
    id: 9,
    slug: 'labirynt-cyklad',
    name: 'Labirynt Cyklad',
    subtitle: 'Błękitne kopuły i wiry morskie',
    theme: 'greek',
    difficulty: 'Trudna',
    parTimeSec: 78,
    twoStarTimeSec: 110,
    worldHalfW: 57,
    worldHalfH: 34,
    spawnPoints: makeSpawns(-42, 21, Math.PI * 0.65),
    islands: [
      { id: 'i1', x: -42.5, z: -14.0, radius: 7.4, height: 6.8, shapeSeed: 701, variant: 'temple', shapeKind: 'lagoon', shapeAngle: 0.2 },
      { id: 'i2', x: -25, z: 13.8, radius: 5.9, height: 5.8, shapeSeed: 702, variant: 'village', shapeKind: 'oval', shapeAngle: -0.4 },
      { id: 'i3', x: -17.5, z: -9.2, radius: 6.0, height: 6.0, shapeSeed: 703, variant: 'ruin', shapeKind: 'ridge', shapeAngle: 0.7 },
      { id: 'i4', x: 0, z: 19.8, radius: 6.1, height: 5.6, shapeSeed: 704, variant: 'village', shapeKind: 'bean', shapeAngle: 0.1 },
      { id: 'i5', x: 0, z: -19.0, radius: 7.6, height: 7.2, shapeSeed: 705, variant: 'temple', shapeKind: 'fjord', shapeAngle: Math.PI / 2 },
      { id: 'i6', x: 17.5, z: 6.8, radius: 5.8, height: 5.9, shapeSeed: 706, variant: 'village', shapeKind: 'oval', shapeAngle: 0.8 },
      { id: 'i7', x: 22.5, z: -13.5, radius: 5.4, height: 5.2, shapeSeed: 707, variant: 'ruin', shapeKind: 'ridge', shapeAngle: -0.6 },
      { id: 'i8', x: 41.5, z: -11.8, radius: 7.6, height: 7.0, shapeSeed: 708, variant: 'lighthouse', shapeKind: 'starfish', shapeAngle: -0.3 },
      { id: 'i9', x: 39.5, z: 18.8, radius: 6.6, height: 6.2, shapeSeed: 709, variant: 'temple', shapeKind: 'crescent', shapeAngle: Math.PI },
    ],
    ports: [
      { id: 'p1', name: 'Port Santoryn', x: -31.8, z: -12.4, pierAngle: 1.5, captureRadius: 4.7, islandId: 'i1' },
      { id: 'p2', name: 'Zatoka Wiatraków', x: -25, z: 4.8, pierAngle: Math.PI, captureRadius: 4.7, islandId: 'i2' },
      { id: 'p3', name: 'Ruiny Naksos', x: -17.5, z: 0.0, pierAngle: 0, captureRadius: 4.7, islandId: 'i3' },
      { id: 'p4', name: 'Przystań Amfor', x: 0, z: 11.2, pierAngle: Math.PI, captureRadius: 4.7, islandId: 'i4' },
      { id: 'p5', name: 'Wyrocznia Słońca', x: 0, z: -9.0, pierAngle: 0, captureRadius: 4.7, islandId: 'i5' },
      { id: 'p6', name: 'Błękitna Perła', x: 17.5, z: -2.0, pierAngle: Math.PI, captureRadius: 4.7, islandId: 'i6' },
      { id: 'p7', name: 'Latarnia Paros', x: 30.2, z: -10.4, pierAngle: -1.5, captureRadius: 4.7, islandId: 'i8' },
      { id: 'p8', name: 'Akropol Morza', x: 29.2, z: 17.8, pierAngle: -1.67, captureRadius: 4.7, islandId: 'i9' },
    ],
    breakwaters: [
      { id: 'bw1', x: -34.19, z: -9.1, angle: 1.04, length: 12.98, width: 1.5, beaconColor: 'red' },
      { id: 'bw2', x: -4.18, z: 12.58, angle: -2.62, length: 9.8, width: 1.45, beaconColor: 'green' },
      { id: 'bw3', x: 3.86, z: -10.08, angle: 0.41, length: 8.76, width: 1.5, beaconColor: 'red' },
      { id: 'bw4', x: 32.2, z: -6.81, angle: -1.08, length: 11.93, width: 1.45, beaconColor: 'green' },
      { id: 'bw5', x: 31.06, z: 14.17, angle: -2.07, length: 11.1, width: 1.45, beaconColor: 'red' },
    ],
    isthmuses: [
      { id: 'is1', islandA: 'i3', islandB: 'i5', width: 3.0 },
    ],
    boosts: [
      { id: 'b1', x: -31, z: 1.5, angle: Math.PI, radius: 3.2 },
      { id: 'b2', x: 2, z: 2.2, angle: 1.3, radius: 3.2 },
      { id: 'b3', x: 31, z: 3, angle: Math.PI, radius: 3.2 },
    ],
    whirlpools: [
      { id: 'w1', x: -12, z: -21, radius: 4.6, strength: 1.65 },
      { id: 'w2', x: 11, z: 21, radius: 4.4, strength: 1.65 },
      { id: 'w3', x: 30, z: -22, radius: 4.2, strength: 1.55 },
    ],
    rafts: [
      { id: 'r1', x1: -5.5, z1: 4.5, x2: 7.5, z2: 4.5, speed: 0.55, radius: 2.2, phase: 0 },
      { id: 'r2', x1: 11.2, z1: -6.5, x2: 14.5, z2: -21.0, speed: 0.45, radius: 2.2, phase: 2.0 },
    ],
  },

  // 10. Greek Grand Finale — Master (10 ports!)
  {
    id: 10,
    slug: 'wielka-odyseja',
    name: 'Wielka Odyseja',
    subtitle: 'Dziesięć portów legendy',
    theme: 'greek',
    difficulty: 'Mistrzowska',
    parTimeSec: 92,
    twoStarTimeSec: 128,
    worldHalfW: 58,
    worldHalfH: 35,
    spawnPoints: makeSpawns(0, 26, Math.PI),
    islands: [
      { id: 'i1', x: -43.5, z: 18.8, radius: 6.4, height: 6.0, shapeSeed: 801, variant: 'village', shapeKind: 'oval', shapeAngle: 0.4 },
      { id: 'i2', x: -44.5, z: -11.0, radius: 7.8, height: 7.0, shapeSeed: 802, variant: 'temple', shapeKind: 'lagoon', shapeAngle: 0.1 },
      { id: 'i3', x: -27, z: -21.8, radius: 6.2, height: 5.8, shapeSeed: 803, variant: 'lighthouse', shapeKind: 'bean', shapeAngle: -0.3 },
      { id: 'i4', x: -23, z: 3.5, radius: 5.8, height: 5.6, shapeSeed: 804, variant: 'ruin', shapeKind: 'fjord', shapeAngle: 0.9 },
      { id: 'i5', x: 0, z: -19.5, radius: 7.8, height: 7.6, shapeSeed: 805, variant: 'temple', shapeKind: 'lagoon', shapeAngle: Math.PI / 2 },
      { id: 'i6', x: 0, z: 7.0, radius: 5.6, height: 5.2, shapeSeed: 806, variant: 'village', shapeKind: 'oval', shapeAngle: 0.5 },
      { id: 'i7', x: 23, z: 3.5, radius: 5.8, height: 5.6, shapeSeed: 807, variant: 'ruin', shapeKind: 'fjord', shapeAngle: -0.9 },
      { id: 'i8', x: 27, z: -21.8, radius: 6.2, height: 5.8, shapeSeed: 808, variant: 'lighthouse', shapeKind: 'bean', shapeAngle: 0.3 },
      { id: 'i9', x: 44.5, z: -11.0, radius: 7.8, height: 7.0, shapeSeed: 809, variant: 'temple', shapeKind: 'lagoon', shapeAngle: Math.PI - 0.1 },
      { id: 'i10', x: 43.5, z: 18.8, radius: 6.4, height: 6.0, shapeSeed: 810, variant: 'village', shapeKind: 'oval', shapeAngle: -0.4 },
    ],
    ports: [
      { id: 'p1', name: 'Port Startowy Korynt', x: -33.0, z: 17.8, pierAngle: 1.67, captureRadius: 4.6, islandId: 'i1' },
      { id: 'p2', name: 'Świątynia Zeusa', x: -33.8, z: -10.2, pierAngle: 1.5, captureRadius: 4.6, islandId: 'i2' },
      { id: 'p3', name: 'Latarnia Itaki', x: -27, z: -12.6, pierAngle: 0, captureRadius: 4.6, islandId: 'i3' },
      { id: 'p4', name: 'Kolumnada Syren', x: -23, z: 12.2, pierAngle: 0, captureRadius: 4.6, islandId: 'i4' },
      { id: 'p5', name: 'Złoty Partenon', x: 0, z: -9.4, pierAngle: 0, captureRadius: 4.6, islandId: 'i5' },
      { id: 'p6', name: 'Rynek Egejski', x: 0, z: -1.8, pierAngle: Math.PI, captureRadius: 4.6, islandId: 'i6' },
      { id: 'p7', name: 'Arkada Delficka', x: 23, z: 12.2, pierAngle: 0, captureRadius: 4.6, islandId: 'i7' },
      { id: 'p8', name: 'Latarnia Krety', x: 27, z: -12.6, pierAngle: 0, captureRadius: 4.6, islandId: 'i8' },
      { id: 'p9', name: 'Świątynia Heliosa', x: 33.8, z: -10.2, pierAngle: -1.5, captureRadius: 4.6, islandId: 'i9' },
      { id: 'p10', name: 'Port Odyseusza', x: 33.0, z: 17.8, pierAngle: -1.67, captureRadius: 4.6, islandId: 'i10' },
    ],
    breakwaters: [
      { id: 'bw1', x: -3.71, z: -11.08, angle: -0.41, length: 10.32, width: 1.5, beaconColor: 'red' },
      { id: 'bw2', x: 4.37, z: -0.37, angle: 2.61, length: 10.39, width: 1.5, beaconColor: 'green' },
      { id: 'bw3', x: -35.89, z: -6.55, angle: 1.09, length: 12.82, width: 1.5, beaconColor: 'red' },
      { id: 'bw4', x: 35.84, z: -6.52, angle: -1.09, length: 12.7, width: 1.5, beaconColor: 'green' },
      { id: 'bw5', x: -34.9, z: 14.01, angle: 2.08, length: 10.75, width: 1.45, beaconColor: 'green' },
    ],
    isthmuses: [
      { id: 'is1', islandA: 'i2', islandB: 'i3', width: 3.0 },
    ],
    boosts: [
      { id: 'b1', x: -33, z: 4, angle: Math.PI, radius: 3.2 },
      { id: 'b2', x: 33, z: 4, angle: Math.PI, radius: 3.2 },
      { id: 'b3', x: -12, z: -11, angle: -1.57, radius: 3.2 },
      { id: 'b4', x: 12, z: -11, angle: 1.57, radius: 3.2 },
    ],
    whirlpools: [
      { id: 'w1', x: -33, z: -26, radius: 4.2, strength: 1.5 },
      { id: 'w2', x: 33, z: -26, radius: 4.2, strength: 1.5 },
      { id: 'w3', x: -14, z: 18, radius: 4.4, strength: 1.65 },
      { id: 'w4', x: 14, z: 18, radius: 4.4, strength: 1.65 },
    ],
    rafts: [
      { id: 'r1', x1: -12.5, z1: -2, x2: -12.5, z2: -22, speed: 0.45, radius: 2.2, phase: 0 },
      { id: 'r2', x1: 12.5, z1: -22, x2: 12.5, z2: -2, speed: 0.45, radius: 2.2, phase: 1.6 },
    ],
  },
];

export function getLevelById(id: number): LevelDef {
  return LEVELS.find((l) => l.id === id) ?? LEVELS[0];
}

export function getTodayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const DAILY_MODIFIERS: Array<{
  modifier: DailyModifierId;
  title: string;
  description: string;
  bonusPoints: number;
  timeFactor: number;
}> = [
  {
    modifier: 'turbo_wind',
    title: 'Turbo Wiatr',
    description: 'Pomyślny wiatr przyspiesza żagle o 25% — bijemy rekord!',
    bonusPoints: 300,
    timeFactor: 0.88,
  },
  {
    modifier: 'golden_order',
    title: 'Złota Kolejność',
    description: 'Odwiedzaj porty po kolei według świecącej boi za dodatkowe punkty!',
    bonusPoints: 400,
    timeFactor: 1.15,
  },
  {
    modifier: 'calm_bonus',
    title: 'Spokojne Morze',
    description: 'Brak wirów wodnych i większe premie za szybkie dotarcie do portu.',
    bonusPoints: 250,
    timeFactor: 0.95,
  },
  {
    modifier: 'fast_route',
    title: 'Ekspresowy Kurs',
    description: 'Ukończ planszę w czasie krótszym niż cel dnia po extra gwiazdki!',
    bonusPoints: 350,
    timeFactor: 0.9,
  },
];

export function getDailyChallenge(date = new Date()): DailyChallengeInfo {
  const dateKey = getTodayKey(date);
  const hash = hashString(`kurs-na-port:${dateKey}`);
  const level = LEVELS[hash % LEVELS.length];
  const mod = DAILY_MODIFIERS[(hash >>> 4) % DAILY_MODIFIERS.length];
  return {
    dateKey,
    levelId: level.id,
    title: mod.title,
    description: `${level.name} — ${mod.description}`,
    modifier: mod.modifier,
    bonusPoints: mod.bonusPoints,
    targetTimeSec: Math.round(level.parTimeSec * mod.timeFactor),
  };
}
