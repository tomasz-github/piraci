import type { DailyChallengeInfo, DailyModifierId, LevelDef } from './gameTypes.js';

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
    parTimeSec: 28,
    twoStarTimeSec: 45,
    worldHalfW: 44,
    worldHalfH: 27,
    spawnPoints: makeSpawns(0, 17, Math.PI),
    islands: [
      { id: 'i1', x: -24, z: 6, radius: 6.2, height: 4.5, shapeSeed: 11, variant: 'palm' },
      { id: 'i2', x: 0, z: -13, radius: 7.4, height: 5.5, shapeSeed: 22, variant: 'lighthouse' },
      { id: 'i3', x: 24, z: 6, radius: 6.2, height: 4.2, shapeSeed: 33, variant: 'village' },
    ],
    ports: [
      { id: 'p1', name: 'Port Muszelka', x: -16.5, z: 3.5, pierAngle: -0.32, captureRadius: 5.4, islandId: 'i1' },
      { id: 'p2', name: 'Latarnia Słońca', x: 0, z: -4.2, pierAngle: 0, captureRadius: 5.4, islandId: 'i2' },
      { id: 'p3', name: 'Przystań Kokosowa', x: 16.5, z: 3.5, pierAngle: 3.45, captureRadius: 5.4, islandId: 'i3' },
    ],
    boosts: [{ id: 'b1', x: 0, z: 5, angle: Math.PI, radius: 3.6 }],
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
    parTimeSec: 36,
    twoStarTimeSec: 55,
    worldHalfW: 46,
    worldHalfH: 28,
    spawnPoints: makeSpawns(0, 19, Math.PI),
    islands: [
      { id: 'i1', x: -28, z: 9, radius: 5.8, height: 4.2, shapeSeed: 41, variant: 'palm' },
      { id: 'i2', x: -14, z: -10, radius: 6.6, height: 5.2, shapeSeed: 52, variant: 'village' },
      { id: 'i3', x: 15, z: -10, radius: 6.6, height: 5.0, shapeSeed: 63, variant: 'palm' },
      { id: 'i4', x: 28, z: 9, radius: 5.8, height: 4.4, shapeSeed: 74, variant: 'lighthouse' },
      { id: 'i5', x: 0, z: 2, radius: 4.4, height: 3.6, shapeSeed: 85, variant: 'rock' },
    ],
    ports: [
      { id: 'p1', name: 'Zatoka Żółwi', x: -20.8, z: 8, pierAngle: -0.15, captureRadius: 5.2, islandId: 'i1' },
      { id: 'p2', name: 'Osada Papug', x: -13.5, z: -2.0, pierAngle: 0.08, captureRadius: 5.2, islandId: 'i2' },
      { id: 'p3', name: 'Wyspa Ananasów', x: 14.5, z: -2.0, pierAngle: -0.08, captureRadius: 5.2, islandId: 'i3' },
      { id: 'p4', name: 'Przylądek Fali', x: 20.8, z: 8, pierAngle: Math.PI + 0.15, captureRadius: 5.2, islandId: 'i4' },
    ],
    boosts: [
      { id: 'b1', x: -21, z: -2, angle: -2.4, radius: 3.4 },
      { id: 'b2', x: 21, z: -2, angle: 2.4, radius: 3.4 },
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
    parTimeSec: 44,
    twoStarTimeSec: 65,
    worldHalfW: 48,
    worldHalfH: 29,
    spawnPoints: makeSpawns(-30, 18, Math.PI * 0.72),
    islands: [
      { id: 'i1', x: -33, z: -6, radius: 6.0, height: 5.0, shapeSeed: 101, variant: 'village' },
      { id: 'i2', x: -12, z: 12, radius: 5.5, height: 4.5, shapeSeed: 102, variant: 'palm' },
      { id: 'i3', x: -2, z: -13, radius: 6.4, height: 5.6, shapeSeed: 103, variant: 'lighthouse' },
      { id: 'i4', x: 16, z: 8, radius: 5.8, height: 4.6, shapeSeed: 104, variant: 'palm' },
      { id: 'i5', x: 33, z: -8, radius: 6.5, height: 5.4, shapeSeed: 105, variant: 'village' },
      { id: 'i6', x: 7, z: -2.8, radius: 3.2, height: 2.8, shapeSeed: 106, variant: 'rock' },
    ],
    ports: [
      { id: 'p1', name: 'Port Tukan', x: -25.6, z: -4.8, pierAngle: 1.4, captureRadius: 5.0, islandId: 'i1' },
      { id: 'p2', name: 'Przystań Koralowa', x: -11.5, z: 5.0, pierAngle: Math.PI, captureRadius: 5.0, islandId: 'i2' },
      { id: 'p3', name: 'Latarnia Wiatrów', x: -1.8, z: -5.2, pierAngle: 0, captureRadius: 5.0, islandId: 'i3' },
      { id: 'p4', name: 'Zatoka Perłowa', x: 16.5, z: 15.2, pierAngle: 0, captureRadius: 5.0, islandId: 'i4' },
      { id: 'p5', name: 'Wyspa Kapitana', x: 25.4, z: -5.6, pierAngle: -1.25, captureRadius: 5.0, islandId: 'i5' },
    ],
    boosts: [
      { id: 'b1', x: -20, z: 5, angle: 0.9, radius: 3.4 },
      { id: 'b2', x: 12, z: -14, angle: 1.5, radius: 3.4 },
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
    parTimeSec: 52,
    twoStarTimeSec: 75,
    worldHalfW: 50,
    worldHalfH: 30,
    spawnPoints: makeSpawns(0, 22, Math.PI),
    islands: [
      { id: 'i1', x: -35, z: 13, radius: 5.6, height: 4.5, shapeSeed: 201, variant: 'palm' },
      { id: 'i2', x: -34, z: -13, radius: 6.2, height: 5.2, shapeSeed: 202, variant: 'village' },
      { id: 'i3', x: -12, z: -2, radius: 5.2, height: 4.8, shapeSeed: 203, variant: 'rock' },
      { id: 'i4', x: 12, z: -2, radius: 5.2, height: 4.8, shapeSeed: 204, variant: 'rock' },
      { id: 'i5', x: 0, z: -18, radius: 6.2, height: 6.0, shapeSeed: 205, variant: 'lighthouse' },
      { id: 'i6', x: 34, z: -13, radius: 6.2, height: 5.2, shapeSeed: 206, variant: 'village' },
      { id: 'i7', x: 35, z: 13, radius: 5.6, height: 4.5, shapeSeed: 207, variant: 'palm' },
    ],
    ports: [
      { id: 'p1', name: 'Cove Złotej Kaczki', x: -27.2, z: 12.2, pierAngle: 1.45, captureRadius: 4.9, islandId: 'i1' },
      { id: 'p2', name: 'Molo Rumowe', x: -26.0, z: -11.4, pierAngle: 1.35, captureRadius: 4.9, islandId: 'i2' },
      { id: 'p3', name: 'Skarpa Krabów', x: -12, z: 4.6, pierAngle: 0, captureRadius: 4.9, islandId: 'i3' },
      { id: 'p4', name: 'Latarnia Skarbów', x: 0, z: -10.4, pierAngle: 0, captureRadius: 4.9, islandId: 'i5' },
      { id: 'p5', name: 'Zatoka Szyprów', x: 12, z: 4.6, pierAngle: 0, captureRadius: 4.9, islandId: 'i4' },
      { id: 'p6', name: 'Przystań Kompasu', x: 27.2, z: 12.2, pierAngle: -1.45, captureRadius: 4.9, islandId: 'i7' },
    ],
    boosts: [
      { id: 'b1', x: 0, z: 8, angle: Math.PI, radius: 3.4 },
      { id: 'b2', x: -23, z: 0, angle: Math.PI, radius: 3.4 },
      { id: 'b3', x: 23, z: 0, angle: 0, radius: 3.4 },
    ],
    whirlpools: [{ id: 'w1', x: 23, z: -15, radius: 5.0, strength: 1.3 }],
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
    parTimeSec: 54,
    twoStarTimeSec: 78,
    worldHalfW: 50,
    worldHalfH: 30,
    spawnPoints: makeSpawns(-36, 16, Math.PI * 0.55),
    islands: [
      { id: 'i1', x: -34, z: -12, radius: 6.4, height: 6.5, shapeSeed: 301, variant: 'castle' },
      { id: 'i2', x: -13, z: 11, radius: 5.8, height: 5.2, shapeSeed: 302, variant: 'village' },
      { id: 'i3', x: 0, z: -15, radius: 6.6, height: 7.2, shapeSeed: 303, variant: 'castle' },
      { id: 'i4', x: 15, z: 9, radius: 5.6, height: 5.0, shapeSeed: 304, variant: 'lighthouse' },
      { id: 'i5', x: 35, z: -11, radius: 6.8, height: 6.8, shapeSeed: 305, variant: 'castle' },
      { id: 'i6', x: 34, z: 15, radius: 5.4, height: 4.8, shapeSeed: 306, variant: 'village' },
    ],
    ports: [
      { id: 'p1', name: 'Baszta Północna', x: -26.2, z: -10.5, pierAngle: 1.38, captureRadius: 4.9, islandId: 'i1' },
      { id: 'p2', name: 'Targ Rybny', x: -13, z: 3.8, pierAngle: Math.PI, captureRadius: 4.9, islandId: 'i2' },
      { id: 'p3', name: 'Zamek Korony', x: 0, z: -7.0, pierAngle: 0, captureRadius: 4.9, islandId: 'i3' },
      { id: 'p4', name: 'Wieża Strażnicza', x: 15, z: 1.8, pierAngle: Math.PI, captureRadius: 4.9, islandId: 'i4' },
      { id: 'p5', name: 'Przystań Królewska', x: 26.8, z: -9.5, pierAngle: -1.35, captureRadius: 4.9, islandId: 'i5' },
      { id: 'p6', name: 'Gród Południowy', x: 27.2, z: 14.5, pierAngle: -1.5, captureRadius: 4.9, islandId: 'i6' },
    ],
    boosts: [
      { id: 'b1', x: -21, z: 1, angle: 1.1, radius: 3.4 },
      { id: 'b2', x: 21, z: -1, angle: 1.1, radius: 3.4 },
    ],
    whirlpools: [{ id: 'w1', x: 2, z: 16, radius: 4.8, strength: 1.4 }],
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
    parTimeSec: 60,
    twoStarTimeSec: 86,
    worldHalfW: 51,
    worldHalfH: 31,
    spawnPoints: makeSpawns(0, 23, Math.PI),
    islands: [
      { id: 'i1', x: -37, z: 13, radius: 5.8, height: 5.6, shapeSeed: 401, variant: 'village' },
      { id: 'i2', x: -35, z: -14, radius: 6.2, height: 6.4, shapeSeed: 402, variant: 'castle' },
      { id: 'i3', x: -16, z: 0, radius: 5.0, height: 5.4, shapeSeed: 403, variant: 'village' },
      { id: 'i4', x: 0, z: -19, radius: 6.0, height: 6.8, shapeSeed: 404, variant: 'lighthouse' },
      { id: 'i5', x: 16, z: 0, radius: 5.0, height: 5.4, shapeSeed: 405, variant: 'village' },
      { id: 'i6', x: 35, z: -14, radius: 6.2, height: 6.4, shapeSeed: 406, variant: 'castle' },
      { id: 'i7', x: 37, z: 13, radius: 5.8, height: 5.6, shapeSeed: 407, variant: 'village' },
    ],
    ports: [
      { id: 'p1', name: 'Młyn Zachodni', x: -29.8, z: 12.6, pierAngle: 1.5, captureRadius: 4.8, islandId: 'i1' },
      { id: 'p2', name: 'Wrota Dębowe', x: -27.4, z: -12.6, pierAngle: 1.4, captureRadius: 4.8, islandId: 'i2' },
      { id: 'p3', name: 'Kanał Ceglany', x: -16, z: -6.4, pierAngle: Math.PI, captureRadius: 4.8, islandId: 'i3' },
      { id: 'p4', name: 'Latarnia Kupiecka', x: 0, z: -11.4, pierAngle: 0, captureRadius: 4.8, islandId: 'i4' },
      { id: 'p5', name: 'Wiatrak Wschodni', x: 16, z: -6.4, pierAngle: Math.PI, captureRadius: 4.8, islandId: 'i5' },
      { id: 'p6', name: 'Forteca Sosnowa', x: 27.4, z: -12.6, pierAngle: -1.4, captureRadius: 4.8, islandId: 'i6' },
      { id: 'p7', name: 'Nabrzeże Gildii', x: 29.8, z: 12.6, pierAngle: -1.5, captureRadius: 4.8, islandId: 'i7' },
    ],
    boosts: [
      { id: 'b1', x: 0, z: 10, angle: Math.PI, radius: 3.3 },
      { id: 'b2', x: 0, z: -1, angle: Math.PI, radius: 3.3 },
    ],
    whirlpools: [
      { id: 'w1', x: -26, z: 0, radius: 4.6, strength: 1.45 },
      { id: 'w2', x: 26, z: 0, radius: 4.6, strength: 1.45 },
    ],
    rafts: [{ id: 'r1', x1: -8, z1: -6.2, x2: 8, z2: -6.2, speed: 0.35, radius: 2.3, phase: 0 }],
  },

  // 7. Medieval — Challenging
  {
    id: 7,
    slug: 'twierdza-burzowa',
    name: 'Twierdza Burzowa',
    subtitle: 'Wiry i tratwy kupieckie',
    theme: 'medieval',
    difficulty: 'Trudna',
    parTimeSec: 65,
    twoStarTimeSec: 92,
    worldHalfW: 52,
    worldHalfH: 31,
    spawnPoints: makeSpawns(-38, 19, Math.PI * 0.72),
    islands: [
      { id: 'i1', x: -37, z: -14, radius: 6.0, height: 6.8, shapeSeed: 501, variant: 'castle' },
      { id: 'i2', x: -19, z: 9, radius: 5.2, height: 5.2, shapeSeed: 502, variant: 'rock' },
      { id: 'i3', x: -6, z: -12, radius: 5.8, height: 6.5, shapeSeed: 503, variant: 'village' },
      { id: 'i4', x: 10, z: 14, radius: 5.4, height: 5.6, shapeSeed: 504, variant: 'castle' },
      { id: 'i5', x: 14, z: -17, radius: 5.6, height: 6.6, shapeSeed: 505, variant: 'lighthouse' },
      { id: 'i6', x: 35, z: -4, radius: 6.4, height: 7.0, shapeSeed: 506, variant: 'castle' },
      { id: 'i7', x: 34, z: 19, radius: 5.2, height: 5.0, shapeSeed: 507, variant: 'village' },
      { id: 'i8', x: 0, z: 2, radius: 3.4, height: 3.6, shapeSeed: 508, variant: 'rock' },
    ],
    ports: [
      { id: 'p1', name: 'Port Żelazny', x: -29.6, z: -12.6, pierAngle: 1.4, captureRadius: 4.7, islandId: 'i1' },
      { id: 'p2', name: 'Skała Dzwonów', x: -19, z: 2.2, pierAngle: Math.PI, captureRadius: 4.7, islandId: 'i2' },
      { id: 'p3', name: 'Wioska Bursztynu', x: -6, z: -4.8, pierAngle: 0, captureRadius: 4.7, islandId: 'i3' },
      { id: 'p4', name: 'Bastion Południa', x: 10, z: 7.2, pierAngle: Math.PI, captureRadius: 4.7, islandId: 'i4' },
      { id: 'p5', name: 'Latarnia Gromu', x: 14, z: -10.0, pierAngle: 0, captureRadius: 4.7, islandId: 'i5' },
      { id: 'p6', name: 'Cytadela Wschodu', x: 27.2, z: -3.6, pierAngle: -1.5, captureRadius: 4.7, islandId: 'i6' },
      { id: 'p7', name: 'Przystań Rzemieślników', x: 26.5, z: 18.6, pierAngle: -1.5, captureRadius: 4.7, islandId: 'i7' },
    ],
    boosts: [
      { id: 'b1', x: -28, z: -1, angle: Math.PI, radius: 3.3 },
      { id: 'b2', x: 23, z: -14, angle: 1.6, radius: 3.3 },
      { id: 'b3', x: 22, z: 10, angle: 2.4, radius: 3.3 },
    ],
    whirlpools: [
      { id: 'w1', x: -17, z: -18, radius: 4.7, strength: 1.55 },
      { id: 'w2', x: 23, z: 2, radius: 4.5, strength: 1.55 },
    ],
    rafts: [
      { id: 'r1', x1: -10, z1: 15, x2: 2, z2: 15, speed: 0.55, radius: 2.2, phase: 0 },
      { id: 'r2', x1: 6, z1: -4.2, x2: 22, z2: -4.2, speed: 0.45, radius: 2.2, phase: 1.5 },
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
    parTimeSec: 68,
    twoStarTimeSec: 96,
    worldHalfW: 52,
    worldHalfH: 31,
    spawnPoints: makeSpawns(0, 22, Math.PI),
    islands: [
      { id: 'i1', x: -37, z: 14, radius: 5.8, height: 5.8, shapeSeed: 601, variant: 'village' },
      { id: 'i2', x: -34, z: -13, radius: 6.4, height: 6.8, shapeSeed: 602, variant: 'temple' },
      { id: 'i3', x: -15, z: -18, radius: 5.6, height: 5.6, shapeSeed: 603, variant: 'village' },
      { id: 'i4', x: -14, z: 4, radius: 4.8, height: 4.8, shapeSeed: 604, variant: 'ruin' },
      { id: 'i5', x: 0, z: -7, radius: 6.0, height: 6.5, shapeSeed: 605, variant: 'lighthouse' },
      { id: 'i6', x: 14, z: 4, radius: 4.8, height: 4.8, shapeSeed: 606, variant: 'ruin' },
      { id: 'i7', x: 15, z: -18, radius: 5.6, height: 5.6, shapeSeed: 607, variant: 'village' },
      { id: 'i8', x: 34, z: -13, radius: 6.4, height: 6.8, shapeSeed: 608, variant: 'temple' },
      { id: 'i9', x: 37, z: 14, radius: 5.8, height: 5.8, shapeSeed: 609, variant: 'village' },
    ],
    ports: [
      { id: 'p1', name: 'Port Delfinów', x: -29.8, z: 13.6, pierAngle: 1.5, captureRadius: 4.7, islandId: 'i1' },
      { id: 'p2', name: 'Świątynia Posejdona', x: -26.2, z: -12.0, pierAngle: 1.4, captureRadius: 4.7, islandId: 'i2' },
      { id: 'p3', name: 'Zatoka Oliwki', x: -15, z: -11.0, pierAngle: 0, captureRadius: 4.7, islandId: 'i3' },
      { id: 'p4', name: 'Kolumny Ateny', x: -14, z: 10.2, pierAngle: 0, captureRadius: 4.7, islandId: 'i4' },
      { id: 'p5', name: 'Latarnia Egejska', x: 0, z: 0.4, pierAngle: 0, captureRadius: 4.7, islandId: 'i5' },
      { id: 'p6', name: 'Łuk Apollina', x: 14, z: 10.2, pierAngle: 0, captureRadius: 4.7, islandId: 'i6' },
      { id: 'p7', name: 'Wyspa Cyprysów', x: 15, z: -11.0, pierAngle: 0, captureRadius: 4.7, islandId: 'i7' },
      { id: 'p8', name: 'Port Błękitnych Kopuł', x: 29.8, z: 13.6, pierAngle: -1.5, captureRadius: 4.7, islandId: 'i9' },
    ],
    boosts: [
      { id: 'b1', x: -25, z: 1, angle: Math.PI, radius: 3.3 },
      { id: 'b2', x: 25, z: 1, angle: 0, radius: 3.3 },
      { id: 'b3', x: 0, z: -20, angle: 1.57, radius: 3.3 },
    ],
    whirlpools: [
      { id: 'w1', x: -25, z: 22, radius: 4.4, strength: 1.4 },
      { id: 'w2', x: 25, z: 22, radius: 4.4, strength: 1.4 },
    ],
    rafts: [{ id: 'r1', x1: -6.5, z1: -19, x2: 6.5, z2: -19, speed: 0.48, radius: 2.2, phase: 0 }],
  },

  // 9. Greek — Hard
  {
    id: 9,
    slug: 'labirynt-cyklad',
    name: 'Labirynt Cyklad',
    subtitle: 'Błękitne kopuły i wiry morskie',
    theme: 'greek',
    difficulty: 'Trudna',
    parTimeSec: 74,
    twoStarTimeSec: 105,
    worldHalfW: 53,
    worldHalfH: 32,
    spawnPoints: makeSpawns(-39, 19, Math.PI * 0.65),
    islands: [
      { id: 'i1', x: -39, z: -12, radius: 6.0, height: 6.5, shapeSeed: 701, variant: 'temple' },
      { id: 'i2', x: -23, z: 12, radius: 5.0, height: 5.6, shapeSeed: 702, variant: 'village' },
      { id: 'i3', x: -16, z: -8, radius: 5.2, height: 5.8, shapeSeed: 703, variant: 'ruin' },
      { id: 'i4', x: 0, z: 18, radius: 5.2, height: 5.4, shapeSeed: 704, variant: 'village' },
      { id: 'i5', x: 0, z: -17, radius: 6.0, height: 7.0, shapeSeed: 705, variant: 'temple' },
      { id: 'i6', x: 16, z: 6, radius: 5.0, height: 5.8, shapeSeed: 706, variant: 'village' },
      { id: 'i7', x: 20, z: -12, radius: 4.8, height: 5.0, shapeSeed: 707, variant: 'ruin' },
      { id: 'i8', x: 38, z: -10, radius: 6.2, height: 6.8, shapeSeed: 708, variant: 'lighthouse' },
      { id: 'i9', x: 36, z: 17, radius: 5.6, height: 6.0, shapeSeed: 709, variant: 'temple' },
    ],
    ports: [
      { id: 'p1', name: 'Port Santoryn', x: -30.5, z: -11.4, pierAngle: 1.5, captureRadius: 4.6, islandId: 'i1' },
      { id: 'p2', name: 'Zatoka Wiatraków', x: -23, z: 5.4, pierAngle: Math.PI, captureRadius: 4.6, islandId: 'i2' },
      { id: 'p3', name: 'Ruiny Naksos', x: -16, z: -1.4, pierAngle: 0, captureRadius: 4.6, islandId: 'i3' },
      { id: 'p4', name: 'Przystań Amfor', x: 0, z: 11.4, pierAngle: Math.PI, captureRadius: 4.6, islandId: 'i4' },
      { id: 'p5', name: 'Wyrocznia Słońca', x: 0, z: -9.5, pierAngle: 0, captureRadius: 4.6, islandId: 'i5' },
      { id: 'p6', name: 'Błękitna Perła', x: 16, z: -0.6, pierAngle: Math.PI, captureRadius: 4.6, islandId: 'i6' },
      { id: 'p7', name: 'Latarnia Paros', x: 29.4, z: -9.6, pierAngle: -1.5, captureRadius: 4.6, islandId: 'i8' },
      { id: 'p8', name: 'Akropol Morza', x: 28.4, z: 16.5, pierAngle: -1.5, captureRadius: 4.6, islandId: 'i9' },
    ],
    boosts: [
      { id: 'b1', x: -29, z: 0, angle: Math.PI, radius: 3.2 },
      { id: 'b2', x: 2, z: 3, angle: 1.3, radius: 3.2 },
      { id: 'b3', x: 29, z: 3, angle: Math.PI, radius: 3.2 },
    ],
    whirlpools: [
      { id: 'w1', x: -10, z: -19, radius: 4.8, strength: 1.65 },
      { id: 'w2', x: 10, z: 19, radius: 4.6, strength: 1.65 },
      { id: 'w3', x: 28, z: -20, radius: 4.2, strength: 1.55 },
    ],
    rafts: [
      { id: 'r1', x1: -8, z1: 6, x2: 8, z2: 6, speed: 0.55, radius: 2.2, phase: 0 },
      { id: 'r2', x1: 6, z1: -5, x2: 14, z2: -18, speed: 0.45, radius: 2.2, phase: 2.0 },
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
    parTimeSec: 88,
    twoStarTimeSec: 122,
    worldHalfW: 54,
    worldHalfH: 33,
    spawnPoints: makeSpawns(0, 24, Math.PI),
    islands: [
      { id: 'i1', x: -40, z: 17, radius: 5.5, height: 5.8, shapeSeed: 801, variant: 'village' },
      { id: 'i2', x: -41, z: -10, radius: 6.2, height: 6.8, shapeSeed: 802, variant: 'temple' },
      { id: 'i3', x: -25, z: -20, radius: 5.4, height: 5.6, shapeSeed: 803, variant: 'lighthouse' },
      { id: 'i4', x: -21, z: 3, radius: 5.0, height: 5.4, shapeSeed: 804, variant: 'ruin' },
      { id: 'i5', x: 0, z: -17, radius: 6.2, height: 7.4, shapeSeed: 805, variant: 'temple' },
      { id: 'i6', x: 0, z: 6, radius: 4.8, height: 5.0, shapeSeed: 806, variant: 'village' },
      { id: 'i7', x: 21, z: 3, radius: 5.0, height: 5.4, shapeSeed: 807, variant: 'ruin' },
      { id: 'i8', x: 25, z: -20, radius: 5.4, height: 5.6, shapeSeed: 808, variant: 'lighthouse' },
      { id: 'i9', x: 41, z: -10, radius: 6.2, height: 6.8, shapeSeed: 809, variant: 'temple' },
      { id: 'i10', x: 40, z: 17, radius: 5.5, height: 5.8, shapeSeed: 810, variant: 'village' },
    ],
    ports: [
      { id: 'p1', name: 'Port Startowy Korynt', x: -32.2, z: 16.5, pierAngle: 1.5, captureRadius: 4.5, islandId: 'i1' },
      { id: 'p2', name: 'Świątynia Zeusa', x: -33.0, z: -9.6, pierAngle: 1.5, captureRadius: 4.5, islandId: 'i2' },
      { id: 'p3', name: 'Latarnia Itaki', x: -25, z: -13.2, pierAngle: 0, captureRadius: 4.5, islandId: 'i3' },
      { id: 'p4', name: 'Kolumnada Syren', x: -21, z: 9.4, pierAngle: 0, captureRadius: 4.5, islandId: 'i4' },
      { id: 'p5', name: 'Złoty Partenon', x: 0, z: -9.4, pierAngle: 0, captureRadius: 4.5, islandId: 'i5' },
      { id: 'p6', name: 'Rynek Egejski', x: 0, z: -0.2, pierAngle: Math.PI, captureRadius: 4.5, islandId: 'i6' },
      { id: 'p7', name: 'Arkada Delficka', x: 21, z: 9.4, pierAngle: 0, captureRadius: 4.5, islandId: 'i7' },
      { id: 'p8', name: 'Latarnia Krety', x: 25, z: -13.2, pierAngle: 0, captureRadius: 4.5, islandId: 'i8' },
      { id: 'p9', name: 'Świątynia Heliosa', x: 33.0, z: -9.6, pierAngle: -1.5, captureRadius: 4.5, islandId: 'i9' },
      { id: 'p10', name: 'Port Odyseusza', x: 32.2, z: 16.5, pierAngle: -1.5, captureRadius: 4.5, islandId: 'i10' },
    ],
    boosts: [
      { id: 'b1', x: -31, z: 4, angle: Math.PI, radius: 3.2 },
      { id: 'b2', x: 31, z: 4, angle: Math.PI, radius: 3.2 },
      { id: 'b3', x: -12, z: -10, angle: -1.57, radius: 3.2 },
      { id: 'b4', x: 12, z: -10, angle: 1.57, radius: 3.2 },
    ],
    whirlpools: [
      { id: 'w1', x: -30, z: -24, radius: 4.2, strength: 1.5 },
      { id: 'w2', x: 30, z: -24, radius: 4.2, strength: 1.5 },
      { id: 'w3', x: -14, z: 16, radius: 4.5, strength: 1.65 },
      { id: 'w4', x: 14, z: 16, radius: 4.5, strength: 1.65 },
    ],
    rafts: [
      { id: 'r1', x1: -11, z1: -2, x2: -11, z2: -21, speed: 0.45, radius: 2.2, phase: 0 },
      { id: 'r2', x1: 11, z1: -21, x2: 11, z2: -2, speed: 0.45, radius: 2.2, phase: 1.6 },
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
