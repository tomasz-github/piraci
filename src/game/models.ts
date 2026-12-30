import * as THREE from 'three';
import type {
  BoostDef,
  BreakwaterDef,
  IslandDef,
  IsthmusDef,
  MapTheme,
  PortDef,
  ShipState,
  WhirlpoolDef,
} from '../../shared/gameTypes';
import { getIslandContourRadius } from '../../shared/physics';
import {
  createFoamRingTexture,
  createLeadedWindowTexture,
  createNameplateTexture,
  createPortBadgeTexture,
  createRoofTexture,
  createSailTexture,
  createSandGrassTexture,
  createStoneWallTexture,
  createWhirlpoolTexture,
  createWoodDeckTexture,
} from './textures';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface ThemeMaterials {
  woodTex: THREE.CanvasTexture;
  windowTex: THREE.CanvasTexture;
  woodDeckMat: THREE.MeshStandardMaterial;
  darkWoodMat: THREE.MeshStandardMaterial;
  ropeMat: THREE.MeshStandardMaterial;
  ironMat: THREE.MeshStandardMaterial;
  stoneMat: THREE.MeshStandardMaterial;
  roofRedMat: THREE.MeshStandardMaterial;
  roofBlueMat: THREE.MeshStandardMaterial;
  thatchMat: THREE.MeshStandardMaterial;
  sandMat: THREE.MeshStandardMaterial;
  grassMat: THREE.MeshStandardMaterial;
  rockMat: THREE.MeshStandardMaterial;
  marbleMat: THREE.MeshStandardMaterial;
  goldMat: THREE.MeshStandardMaterial;
  glowAmberMat: THREE.MeshStandardMaterial;
  emberMat: THREE.MeshStandardMaterial;
  palmTrunkMat: THREE.MeshStandardMaterial;
  palmLeafMat: THREE.MeshStandardMaterial;
  pineLeafMat: THREE.MeshStandardMaterial;
  pineLightMat: THREE.MeshStandardMaterial;
  oakLeafMat: THREE.MeshStandardMaterial;
  oakLightMat: THREE.MeshStandardMaterial;
  cypressLeafMat: THREE.MeshStandardMaterial;
  oliveLeafMat: THREE.MeshStandardMaterial;
  plazaMat: THREE.MeshStandardMaterial;
  waterDiscMat: THREE.MeshStandardMaterial;
  amphoraMat: THREE.MeshStandardMaterial;
  bougainvilleaMat: THREE.MeshStandardMaterial;
  redStripeMat: THREE.MeshStandardMaterial;
  sailClothMat: THREE.MeshStandardMaterial;
  windowMat: THREE.MeshStandardMaterial;
  awningRedMat: THREE.MeshStandardMaterial;
  awningBlueMat: THREE.MeshStandardMaterial;
  beaconRedMat: THREE.MeshStandardMaterial;
  beaconGreenMat: THREE.MeshStandardMaterial;
  coralMats: THREE.MeshStandardMaterial[];
  foamTex: THREE.CanvasTexture;
  whirlpoolTex: THREE.CanvasTexture;
  shoalMat: THREE.MeshBasicMaterial;
  beamMat: THREE.MeshBasicMaterial;
  buoyRedMat: THREE.MeshStandardMaterial;
  buoyWhiteMat: THREE.MeshStandardMaterial;
  sharedMatSet: Set<THREE.Material>;
  sharedGeoSet: Set<THREE.BufferGeometry>;
  // Pooled unit/reusable geometries
  geos: {
    box: THREE.BoxGeometry;
    cyl8: THREE.CylinderGeometry;
    cyl10: THREE.CylinderGeometry;
    cone8: THREE.ConeGeometry;
    rock: THREE.DodecahedronGeometry;
    sphere8: THREE.SphereGeometry;
    palmFrond: THREE.BufferGeometry;
    pierPost: THREE.CylinderGeometry;
    barrel: THREE.CylinderGeometry;
    amphora: THREE.CylinderGeometry;
  };
  dispose: () => void;
}

export function createThemeMaterials(theme: MapTheme): ThemeMaterials {
  const woodTex = createWoodDeckTexture();
  const stoneTex = createStoneWallTexture(theme);
  const grassTex = createSandGrassTexture(theme);
  const roofRedTex = createRoofTexture(theme === 'greek' ? '#c85a3a' : '#b23b2c');
  const foamTex = createFoamRingTexture();
  const whirlpoolTex = createWhirlpoolTexture();
  const windowTex = createLeadedWindowTexture();

  const woodDeckMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.78, metalness: 0.04 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x4f3018, roughness: 0.85, metalness: 0.04 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xc8aa78, roughness: 0.96, metalness: 0 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x262d35, roughness: 0.42, metalness: 0.82 });
  const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: theme === 'greek' ? 0.82 : 0.9, metalness: 0.02 });
  const roofRedMat = new THREE.MeshStandardMaterial({ map: roofRedTex, roughness: 0.72, metalness: 0.05 });
  const roofBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d5fd1, roughness: 0.42, metalness: 0.14 });
  const thatchMat = new THREE.MeshStandardMaterial({ color: 0xd4b263, roughness: 0.95, metalness: 0 });
  const sandMat = new THREE.MeshStandardMaterial({
    color: theme === 'tropical' ? 0xf2d99b : theme === 'medieval' ? 0x9b9584 : 0xe9dfc8,
    roughness: 0.95,
    metalness: 0,
  });
  const grassMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.9, metalness: 0 });
  const rockMat = new THREE.MeshStandardMaterial({
    color: theme === 'tropical' ? 0x76746e : theme === 'medieval' ? 0x626a73 : 0xbcb5a6,
    roughness: 0.94,
    metalness: 0.03,
  });
  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf7f5ef, roughness: 0.34, metalness: 0.08 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf5b82e, roughness: 0.24, metalness: 0.9 });
  const glowAmberMat = new THREE.MeshStandardMaterial({
    color: 0xfff5c0,
    emissive: 0xffc43d,
    emissiveIntensity: 1.7,
    roughness: 0.18,
  });
  const emberMat = new THREE.MeshStandardMaterial({
    color: 0xff8a3d,
    emissive: 0xea580c,
    emissiveIntensity: 1.8,
    roughness: 0.5,
  });
  const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x8d6338, roughness: 0.92 });
  const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x2f8f3e, roughness: 0.72, side: THREE.DoubleSide });
  const pineLeafMat = new THREE.MeshStandardMaterial({ color: 0x265434, roughness: 0.88 });
  const pineLightMat = new THREE.MeshStandardMaterial({ color: 0x3b7a48, roughness: 0.84 });
  const oakLeafMat = new THREE.MeshStandardMaterial({ color: 0x3d7d3a, roughness: 0.86 });
  const oakLightMat = new THREE.MeshStandardMaterial({ color: 0x62a148, roughness: 0.82 });
  const cypressLeafMat = new THREE.MeshStandardMaterial({ color: 0x285636, roughness: 0.84 });
  const oliveLeafMat = new THREE.MeshStandardMaterial({ color: 0x73916e, roughness: 0.88 });
  const plazaMat = new THREE.MeshStandardMaterial({
    color: theme === 'greek' ? 0xe5dfd0 : theme === 'medieval' ? 0x8e9296 : 0xcfb990,
    roughness: 0.95,
  });
  const waterDiscMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.25,
    roughness: 0.15,
    metalness: 0.2,
  });
  const amphoraMat = new THREE.MeshStandardMaterial({ color: 0xc26a42, roughness: 0.72 });
  const bougainvilleaMat = new THREE.MeshStandardMaterial({ color: 0xd9468f, roughness: 0.8 });
  const redStripeMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.48, metalness: 0.08 });
  const sailClothMat = new THREE.MeshStandardMaterial({ color: 0xf7eed8, roughness: 0.86 });
  const windowMat = new THREE.MeshStandardMaterial({
    map: windowTex,
    emissive: 0xffb300,
    emissiveMap: windowTex,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });
  const awningRedMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.78 });
  const awningBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.78 });
  const beaconRedMat = new THREE.MeshStandardMaterial({
    color: 0xfb7185,
    emissive: 0xe11d48,
    emissiveIntensity: 1.9,
    roughness: 0.2,
  });
  const beaconGreenMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x059669,
    emissiveIntensity: 1.9,
    roughness: 0.2,
  });
  const coralMats = [0xf43f5e, 0xfb923c, 0x2dd4bf, 0xfacc15].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.86 }),
  );
  const shoalMat = new THREE.MeshBasicMaterial({
    color: theme === 'tropical' ? 0x3ad1c9 : theme === 'medieval' ? 0x3e8896 : 0x3b9ee8,
    transparent: true,
    opacity: theme === 'tropical' ? 0.42 : 0.28,
    depthWrite: false,
  });
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfff3b0,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const buoyRedMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.45 });
  const buoyWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });

  // Sculpted arching palm frond ribbon geometry (droops naturally toward tip!)
  const frondSegs = 6;
  const frondVerts: number[] = [];
  const frondIndices: number[] = [];
  for (let s = 0; s <= frondSegs; s++) {
    const t = s / frondSegs;
    const z = t * 2.25;
    const y = Math.sin(t * Math.PI * 0.82) * 0.42 - t * t * 0.92;
    const halfW = Math.sin(t * Math.PI) * 0.36 + (s === 0 ? 0.08 : 0);
    // Slight V-fold ridge along midrib for crisp light catching
    frondVerts.push(-halfW, y - 0.06 * (1 - Math.abs(t - 0.5)), z);
    frondVerts.push(0, y + 0.05, z);
    frondVerts.push(halfW, y - 0.06 * (1 - Math.abs(t - 0.5)), z);
    if (s < frondSegs) {
      const b = s * 3;
      const n = (s + 1) * 3;
      frondIndices.push(b, n, b + 1, b + 1, n, n + 1);
      frondIndices.push(b + 1, n + 1, b + 2, b + 2, n + 1, n + 2);
    }
  }
  const palmFrondGeo = new THREE.BufferGeometry();
  palmFrondGeo.setAttribute('position', new THREE.Float32BufferAttribute(frondVerts, 3));
  palmFrondGeo.setIndex(frondIndices);
  palmFrondGeo.computeVertexNormals();

  const geos = {
    box: new THREE.BoxGeometry(1, 1, 1),
    cyl8: new THREE.CylinderGeometry(0.5, 0.5, 1, 8),
    cyl10: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
    cone8: new THREE.ConeGeometry(0.5, 1, 8),
    rock: new THREE.DodecahedronGeometry(0.65, 0),
    sphere8: new THREE.SphereGeometry(0.5, 8, 8),
    palmFrond: palmFrondGeo,
    pierPost: new THREE.CylinderGeometry(0.11, 0.13, 1.38, 8),
    barrel: new THREE.CylinderGeometry(0.22, 0.24, 0.48, 8),
    amphora: new THREE.CylinderGeometry(0.12, 0.2, 0.52, 8),
  };

  const allMats: THREE.Material[] = [
    woodDeckMat,
    darkWoodMat,
    ropeMat,
    ironMat,
    stoneMat,
    roofRedMat,
    roofBlueMat,
    thatchMat,
    sandMat,
    grassMat,
    rockMat,
    marbleMat,
    goldMat,
    glowAmberMat,
    emberMat,
    palmTrunkMat,
    palmLeafMat,
    pineLeafMat,
    pineLightMat,
    oakLeafMat,
    oakLightMat,
    cypressLeafMat,
    oliveLeafMat,
    plazaMat,
    waterDiscMat,
    amphoraMat,
    bougainvilleaMat,
    redStripeMat,
    sailClothMat,
    windowMat,
    awningRedMat,
    awningBlueMat,
    beaconRedMat,
    beaconGreenMat,
    ...coralMats,
    shoalMat,
    beamMat,
    buoyRedMat,
    buoyWhiteMat,
  ];
  const sharedMatSet = new Set<THREE.Material>(allMats);
  const sharedGeoSet = new Set<THREE.BufferGeometry>(Object.values(geos));

  const dispose = () => {
    woodTex.dispose();
    stoneTex.dispose();
    grassTex.dispose();
    roofRedTex.dispose();
    foamTex.dispose();
    whirlpoolTex.dispose();
    windowTex.dispose();
    allMats.forEach((m) => m.dispose());
    sharedGeoSet.forEach((g) => g.dispose());
  };

  return {
    woodTex,
    windowTex,
    woodDeckMat,
    darkWoodMat,
    ropeMat,
    ironMat,
    stoneMat,
    roofRedMat,
    roofBlueMat,
    thatchMat,
    sandMat,
    grassMat,
    rockMat,
    marbleMat,
    goldMat,
    glowAmberMat,
    emberMat,
    palmTrunkMat,
    palmLeafMat,
    pineLeafMat,
    pineLightMat,
    oakLeafMat,
    oakLightMat,
    cypressLeafMat,
    oliveLeafMat,
    plazaMat,
    waterDiscMat,
    amphoraMat,
    bougainvilleaMat,
    redStripeMat,
    sailClothMat,
    windowMat,
    awningRedMat,
    awningBlueMat,
    beaconRedMat,
    beaconGreenMat,
    coralMats,
    foamTex,
    whirlpoolTex,
    shoalMat,
    beamMat,
    buoyRedMat,
    buoyWhiteMat,
    sharedMatSet,
    sharedGeoSet,
    geos,
    dispose,
  };
}

// ---------------------------------------------------------------------------
// Precision Miniature Pirate Ship (25+ crafted parts, shared ship materials!)
// ---------------------------------------------------------------------------

export interface ShipRig {
  root: THREE.Group;
  body: THREE.Group;
  flag: THREE.Mesh;
  sail: THREE.Mesh;
  bowFoam: THREE.Mesh;
  boostHalo: THREE.Mesh;
  compassRing: THREE.Group;
  nameplate: THREE.Sprite;
  labelKey: string;
  dispose: () => void;
}

export function buildShipRig(player: ShipState, totalPorts: number): ShipRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const playerColor = new THREE.Color(player.color);
  const hullWoodMat = new THREE.MeshStandardMaterial({ color: 0x6b3f1d, roughness: 0.72, metalness: 0.04 });
  const hullTrimMat = new THREE.MeshStandardMaterial({ color: playerColor, roughness: 0.36, metalness: 0.14 });
  const deckMat = new THREE.MeshStandardMaterial({ color: 0xb78452, roughness: 0.8, metalness: 0.02 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xf4b942, roughness: 0.24, metalness: 0.9 });
  const mastMat = new THREE.MeshStandardMaterial({ color: 0x563419, roughness: 0.82, metalness: 0.02 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.42, metalness: 0.82 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0x4b3826, roughness: 0.95 });
  const accentClothMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(player.accent),
    roughness: 0.86,
    side: THREE.DoubleSide,
  });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe082,
    emissive: 0xffb300,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });

  // 1. Curved beveled boat hull
  const hullShape = new THREE.Shape();
  hullShape.moveTo(0, 1.98);
  hullShape.quadraticCurveTo(0.88, 1.0, 0.93, -0.3);
  hullShape.quadraticCurveTo(0.89, -1.45, 0.56, -1.66);
  hullShape.lineTo(-0.56, -1.66);
  hullShape.quadraticCurveTo(-0.89, -1.45, -0.93, -0.3);
  hullShape.quadraticCurveTo(-0.88, 1.0, 0, 1.98);

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.78,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.08,
    bevelSegments: 2,
    curveSegments: 12,
  });
  hullGeo.rotateX(Math.PI / 2);
  hullGeo.translate(0, 0.52, 0);
  const hullMesh = new THREE.Mesh(hullGeo, hullWoodMat);
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  body.add(hullMesh);

  // 2. Painted waterline stripe belt
  const stripeGeo = new THREE.ExtrudeGeometry(hullShape, { depth: 0.18, bevelEnabled: false, curveSegments: 12 });
  stripeGeo.rotateX(Math.PI / 2);
  stripeGeo.scale(1.04, 1, 1.02);
  stripeGeo.translate(0, 0.62, 0);
  body.add(new THREE.Mesh(stripeGeo, hullTrimMat));

  // 3. Recessed plank deck + raised bow forecastle cap
  const deckGeo = new THREE.ExtrudeGeometry(hullShape, { depth: 0.06, bevelEnabled: false, curveSegments: 10 });
  deckGeo.rotateX(Math.PI / 2);
  deckGeo.scale(0.85, 1, 0.87);
  deckGeo.translate(0, 0.68, 0);
  const deckMesh = new THREE.Mesh(deckGeo, deckMat);
  deckMesh.receiveShadow = true;
  body.add(deckMesh);

  // 4. Side bulwark medallions (painted shields along gunwale!)
  const shieldGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.06, 8);
  shieldGeo.rotateZ(Math.PI / 2);
  [-0.5, 0.0, 0.5].forEach((sz) => {
    [-0.95, 0.95].forEach((sx) => {
      const s = new THREE.Mesh(shieldGeo, hullTrimMat);
      s.position.set(sx, 0.64, sz);
      body.add(s);
    });
  });

  // 5. Stern captain's cabin (quarterdeck) + transom leaded windows
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.52, 0.92), hullTrimMat);
  cabin.position.set(0, 0.84, -1.02);
  cabin.castShadow = true;
  body.add(cabin);

  const cabinRoof = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 1.06), deckMat);
  cabinRoof.position.set(0, 1.12, -1.02);
  body.add(cabinRoof);

  // 3 warm glowing aft cabin windows
  const winGeo = new THREE.BoxGeometry(0.22, 0.22, 0.04);
  [-0.34, 0, 0.34].forEach((wx) => {
    const w = new THREE.Mesh(winGeo, lanternGlowMat);
    w.position.set(wx, 0.84, -1.49);
    body.add(w);
  });

  // 6. Miniature helm steering wheel in front of captain's cabin!
  const helmGroup = new THREE.Group();
  helmGroup.position.set(0, 1.32, -0.62);
  const helmPost = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.28, 6), mastMat);
  helmPost.position.y = -0.1;
  helmGroup.add(helmPost);
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 6, 12), brassMat);
  helmGroup.add(wheelRim);
  for (let s = 0; s < 4; s++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.44, 4), mastMat);
    spoke.rotation.z = (s * Math.PI) / 4;
    helmGroup.add(spoke);
  }
  body.add(helmGroup);

  // 7. Stern brass railing + lanterns
  [-0.5, -0.18, 0.18, 0.5].forEach((rx) => {
    const rPost = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.22, 5), brassMat);
    rPost.position.set(rx, 1.24, -1.48);
    body.add(rPost);
  });
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.042, 0.045), brassMat);
  topRail.position.set(0, 1.34, -1.48);
  body.add(topRail);

  const lanternGeo = new THREE.OctahedronGeometry(0.11, 0);
  [-0.44, 0.44].forEach((lx) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.28, 6), brassMat);
    post.position.set(lx, 1.24, -1.42);
    body.add(post);
    const lantern = new THREE.Mesh(lanternGeo, lanternGlowMat);
    lantern.position.set(lx, 1.4, -1.42);
    body.add(lantern);
  });

  // 8. Bowsprit spar & sculpted golden scroll figurehead
  const bowspritGeo = new THREE.CylinderGeometry(0.045, 0.085, 1.48, 8);
  bowspritGeo.rotateX(Math.PI * 0.4);
  const bowsprit = new THREE.Mesh(bowspritGeo, mastMat);
  bowsprit.position.set(0, 0.82, 2.02);
  body.add(bowsprit);

  const figurehead = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), brassMat);
  figurehead.position.set(0, 0.58, 1.94);
  body.add(figurehead);
  const scrollFin = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.032, 6, 10, Math.PI * 1.4), brassMat);
  scrollFin.position.set(0, 0.72, 1.98);
  scrollFin.rotation.y = Math.PI / 2;
  body.add(scrollFin);

  // 9. Rudder, side cannons, hanging anchor, deck barrel/crate & coiled rope
  const rudder = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.58, 0.42), mastMat);
  rudder.position.set(0, 0.16, -1.78);
  body.add(rudder);

  const cannonGeo = new THREE.CylinderGeometry(0.062, 0.082, 0.36, 7);
  cannonGeo.rotateZ(Math.PI / 2);
  [-0.25, 0.42].forEach((cz) => {
    [-0.86, 0.86].forEach((cx) => {
      const c = new THREE.Mesh(cannonGeo, ironMat);
      c.position.set(cx, 0.64, cz);
      body.add(c);
    });
  });

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.28, 7), mastMat);
  barrel.position.set(-0.36, 0.82, 0.62);
  body.add(barrel);
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.28), deckMat);
  crate.position.set(0.38, 0.8, 0.55);
  crate.rotation.y = 0.25;
  body.add(crate);

  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.032, 5, 10), ropeMat);
  coil.rotation.x = Math.PI / 2;
  coil.position.set(0, 0.72, 0.92);
  body.add(coil);

  const anchorShank = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.05), ironMat);
  anchorShank.position.set(0.68, 0.56, 1.22);
  anchorShank.rotation.z = -0.25;
  body.add(anchorShank);
  const anchorFluke = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 5, 8, Math.PI), ironMat);
  anchorFluke.position.set(0.71, 0.42, 1.22);
  anchorFluke.rotation.z = Math.PI - 0.25;
  body.add(anchorFluke);

  // 10. Main mast, golden finial orb, crow's nest & yardarms
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.11, 3.85, 8), mastMat);
  mast.position.set(0, 2.34, 0.15);
  mast.castShadow = true;
  body.add(mast);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), brassMat);
  finial.position.set(0, 4.3, 0.15);
  body.add(finial);

  const crowsNest = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.22, 0.26, 8), hullWoodMat);
  crowsNest.position.set(0, 3.18, 0.15);
  body.add(crowsNest);

  const yardTop = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 2.32, 6), mastMat);
  yardTop.rotation.z = Math.PI / 2;
  yardTop.position.set(0, 2.86, 0.26);
  body.add(yardTop);

  const yardBot = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 2.08, 6), mastMat);
  yardBot.rotation.z = Math.PI / 2;
  yardBot.position.set(0, 1.32, 0.26);
  body.add(yardBot);

  // 11. Main billowing canvas sail with painted player emblem
  const sailTex = createSailTexture(player.color, player.accent, player.emblem);
  const sailGeo = new THREE.PlaneGeometry(2.08, 1.56, 8, 6);
  const posAttr = sailGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const sx = posAttr.getX(i);
    const sy = posAttr.getY(i);
    const belly = (1 - Math.pow(sy / 0.78, 2)) * (1 - 0.35 * Math.pow(sx / 1.04, 2)) * 0.42;
    posAttr.setZ(i, belly);
  }
  sailGeo.computeVertexNormals();
  const sail = new THREE.Mesh(
    sailGeo,
    new THREE.MeshStandardMaterial({ map: sailTex, roughness: 0.85, metalness: 0.02, side: THREE.DoubleSide }),
  );
  sail.position.set(0, 2.1, 0.28);
  sail.castShadow = true;
  body.add(sail);

  // Upper topsail
  const topsailGeo = new THREE.PlaneGeometry(1.42, 0.72, 6, 4);
  const tsPos = topsailGeo.attributes.position;
  for (let i = 0; i < tsPos.count; i++) {
    const sx = tsPos.getX(i);
    const sy = tsPos.getY(i);
    tsPos.setZ(i, (1 - Math.pow(sy / 0.36, 2)) * (1 - 0.3 * Math.pow(sx / 0.71, 2)) * 0.22);
  }
  topsailGeo.computeVertexNormals();
  const topsail = new THREE.Mesh(topsailGeo, accentClothMat);
  topsail.position.set(0, 3.36, 0.24);
  body.add(topsail);

  const topYard = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.56, 6), mastMat);
  topYard.rotation.z = Math.PI / 2;
  topYard.position.set(0, 3.72, 0.22);
  body.add(topYard);

  // Triangular bow jib sail
  const jibGeo = new THREE.BufferGeometry();
  jibGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([0, 2.85, 0.22, 0, 0.96, 2.48, 0, 1.02, 0.35]), 3),
  );
  jibGeo.computeVertexNormals();
  body.add(new THREE.Mesh(jibGeo, accentClothMat));

  // Rigging shrouds + ratline ladder rungs
  [-0.78, 0.78].forEach((sideX) => {
    const fLine = new THREE.LineCurve3(new THREE.Vector3(0, 3.22, 0.15), new THREE.Vector3(sideX, 0.68, 0.28));
    const bLine = new THREE.LineCurve3(new THREE.Vector3(0, 3.22, 0.15), new THREE.Vector3(sideX, 0.68, -0.1));
    body.add(
      new THREE.Mesh(new THREE.TubeGeometry(fLine, 2, 0.017, 4, false), ropeMat),
      new THREE.Mesh(new THREE.TubeGeometry(bLine, 2, 0.017, 4, false), ropeMat),
    );
    // 4 horizontal ratline rungs
    for (let r = 1; r <= 4; r++) {
      const t = r / 5;
      const p1 = fLine.getPoint(t);
      const p2 = bLine.getPoint(t);
      const rung = new THREE.LineCurve3(p1, p2);
      body.add(new THREE.Mesh(new THREE.TubeGeometry(rung, 1, 0.012, 3, false), ropeMat));
    }
  });

  // 12. Dynamic bow wave splash wedge & boost wind halo
  const bowFoamShape = new THREE.Shape();
  bowFoamShape.moveTo(0, 0.65);
  bowFoamShape.lineTo(1.15, -0.75);
  bowFoamShape.lineTo(0.85, -0.82);
  bowFoamShape.lineTo(0, 0.12);
  bowFoamShape.lineTo(-0.85, -0.82);
  bowFoamShape.lineTo(-1.15, -0.75);
  bowFoamShape.closePath();
  const bowFoamGeo = new THREE.ShapeGeometry(bowFoamShape);
  bowFoamGeo.rotateX(Math.PI / 2);
  const bowFoam = new THREE.Mesh(
    bowFoamGeo,
    new THREE.MeshBasicMaterial({
      color: 0xe6fbff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  bowFoam.position.set(0, 0.16, 1.72);
  root.add(bowFoam);

  const boostHalo = new THREE.Mesh(
    new THREE.RingGeometry(2.42, 2.78, 28),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  boostHalo.rotation.x = -Math.PI / 2;
  boostHalo.position.y = 0.2;
  root.add(boostHalo);

  // Top waving pennant flag
  const flagGeo = new THREE.PlaneGeometry(0.95, 0.36, 4, 1);
  flagGeo.translate(0.475, 0, 0);
  const flag = new THREE.Mesh(
    flagGeo,
    new THREE.MeshStandardMaterial({ color: playerColor, roughness: 0.7, side: THREE.DoubleSide }),
  );
  flag.position.set(0, 4.08, 0.15);
  flag.rotation.y = Math.PI / 2;
  body.add(flag);

  // Compass ring pointing to nearest unvisited port
  const compassRing = new THREE.Group();
  compassRing.position.set(0, 0.14, 0);
  const ringMesh = new THREE.Mesh(
    new THREE.RingGeometry(2.15, 2.38, 28),
    new THREE.MeshBasicMaterial({
      color: playerColor,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  ringMesh.rotation.x = -Math.PI / 2;
  compassRing.add(ringMesh);

  const arrowShape = new THREE.Shape();
  arrowShape.moveTo(0, 3.15);
  arrowShape.lineTo(0.45, 2.35);
  arrowShape.lineTo(-0.45, 2.35);
  arrowShape.closePath();
  const arrowGeo = new THREE.ShapeGeometry(arrowShape);
  arrowGeo.rotateX(Math.PI / 2);
  const arrowMesh = new THREE.Mesh(
    arrowGeo,
    new THREE.MeshBasicMaterial({
      color: 0xffd166,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    }),
  );
  arrowMesh.position.y = 0.04;
  compassRing.add(arrowMesh);
  root.add(compassRing);

  const labelKey = `${player.name}|${player.color}|${player.visitedPortIds.length}|${totalPorts}`;
  const labelTex = createNameplateTexture(player.name, player.color, player.visitedPortIds.length, totalPorts);
  const labelMat = new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false });
  const nameplate = new THREE.Sprite(labelMat);
  nameplate.scale.set(4.5, 1.26, 1);
  nameplate.position.set(0, 5.15, 0);
  nameplate.renderOrder = 20;
  root.add(nameplate);

  const dispose = () => {
    sailTex.dispose();
    labelMat.map?.dispose();
    labelMat.dispose();
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mat) => mat?.dispose());
      }
    });
  };

  return { root, body, flag, sail, bowFoam, boostHalo, compassRing, nameplate, labelKey, dispose };
}

// ---------------------------------------------------------------------------
// Pooled Architectural Props (Zero duplicate material allocation!)
// ---------------------------------------------------------------------------

function buildPalmTree(rng: () => number, mats: ThemeMaterials): THREE.Group {
  const g = new THREE.Group();
  const h = 2.8 + rng() * 1.4;
  const leanX = (rng() - 0.5) * 0.7;
  const leanZ = (rng() - 0.5) * 0.7;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(leanX * 0.35, h * 0.35, leanZ * 0.35),
    new THREE.Vector3(leanX * 0.85, h * 0.72, leanZ * 0.85),
    new THREE.Vector3(leanX * 1.25, h, leanZ * 1.25),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.16, 6, false), mats.palmTrunkMat);
  trunk.castShadow = true;
  g.add(trunk);

  // Subtle bark collar rings along the palm trunk
  for (let r = 1; r <= 5; r++) {
    const t = r / 6;
    const pt = curve.getPoint(t);
    const ring = new THREE.Mesh(mats.geos.cyl8, mats.darkWoodMat);
    const rad = 0.38 - t * 0.08;
    ring.scale.set(rad, 0.1, rad);
    ring.position.copy(pt);
    g.add(ring);
  }

  // Lush ground fern rosette at base
  for (let f = 0; f < 4; f++) {
    const leaf = new THREE.Mesh(mats.geos.palmFrond, mats.oakLightMat);
    leaf.scale.set(0.55, 0.5, 0.36);
    leaf.position.y = 0.14;
    leaf.rotation.y = (f * Math.PI) / 2 + rng() * 0.4;
    leaf.rotation.x = -0.25;
    g.add(leaf);
  }

  const crown = new THREE.Group();
  crown.position.set(leanX * 1.25, h, leanZ * 1.25);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI * 2) / 8 + (rng() - 0.5) * 0.25;
    const frond = new THREE.Mesh(mats.geos.palmFrond, i % 2 === 0 ? mats.palmLeafMat : mats.oakLightMat);
    frond.rotation.y = a;
    frond.rotation.x = (i < 4 ? -0.18 : 0.14) + (rng() - 0.5) * 0.14;
    frond.scale.setScalar(i < 4 ? 0.92 : 1.08);
    crown.add(frond);
  }
  for (let c = 0; c < 4; c++) {
    const nut = new THREE.Mesh(mats.geos.sphere8, mats.darkWoodMat);
    nut.scale.setScalar(0.28);
    const ca = (c * Math.PI) / 2 + 0.4;
    nut.position.set(Math.cos(ca) * 0.22, -0.12, Math.sin(ca) * 0.22);
    crown.add(nut);
  }
  g.add(crown);
  return g;
}

function buildPineTree(rng: () => number, mats: ThemeMaterials): THREE.Group {
  const g = new THREE.Group();
  const scale = 0.85 + rng() * 0.42;
  const trunk = new THREE.Mesh(mats.geos.cyl8, mats.darkWoodMat);
  trunk.scale.set(0.36, 1.35, 0.36);
  trunk.position.y = 0.65;
  trunk.castShadow = true;
  g.add(trunk);

  // 5 layered scalloped pine bough tiers transitioning darker to sunlit green
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    const mat = i >= 3 ? mats.pineLightMat : mats.pineLeafMat;
    const cone = new THREE.Mesh(mats.geos.cone8, mat);
    const rad = 2.45 - t * 1.45;
    cone.scale.set(rad, 1.18 - t * 0.18, rad);
    cone.position.y = 1.18 + i * 0.62;
    cone.rotation.y = i * 0.4 + rng() * 0.3;
    cone.castShadow = i <= 1;
    g.add(cone);
  }
  g.scale.setScalar(scale);
  return g;
}

function buildOakTree(rng: () => number, mats: ThemeMaterials): THREE.Group {
  const g = new THREE.Group();
  const scale = 0.82 + rng() * 0.36;
  const trunk = new THREE.Mesh(mats.geos.cyl8, mats.darkWoodMat);
  trunk.scale.set(0.42, 1.55, 0.42);
  trunk.position.y = 0.78;
  trunk.castShadow = true;
  g.add(trunk);

  // 2 forked limbs
  [-1, 1].forEach((side) => {
    const limb = new THREE.Mesh(mats.geos.cyl8, mats.darkWoodMat);
    limb.scale.set(0.18, 0.9, 0.18);
    limb.position.set(side * 0.35, 1.48, (rng() - 0.5) * 0.25);
    limb.rotation.z = -side * 0.55;
    g.add(limb);
  });

  // Rich multi-puff canopy with sunlit upper crowns
  const puffs: Array<[number, number, number, number, boolean]> = [
    [0, 2.38, 0, 1.45, true],
    [-0.65, 2.02, 0.35, 1.15, false],
    [0.65, 2.05, -0.32, 1.18, false],
    [0.2, 2.15, 0.68, 1.05, true],
    [-0.25, 2.1, -0.64, 1.02, false],
  ];
  for (const [px, py, pz, sc, bright] of puffs) {
    const puff = new THREE.Mesh(mats.geos.rock, bright ? mats.oakLightMat : mats.oakLeafMat);
    puff.scale.set(sc * 0.92, sc * 0.72, sc * 0.92);
    puff.position.set(px, py, pz);
    puff.rotation.set(rng(), rng(), rng());
    puff.castShadow = py > 2.2;
    g.add(puff);
  }
  g.scale.setScalar(scale);
  return g;
}

function buildCypressTree(rng: () => number, mats: ThemeMaterials): THREE.Group {
  const g = new THREE.Group();
  const h = 2.6 + rng() * 1.1;
  const trunk = new THREE.Mesh(mats.geos.cyl8, mats.darkWoodMat);
  trunk.scale.set(0.24, 0.65, 0.24);
  trunk.position.y = 0.32;
  g.add(trunk);

  // Stacked tapered Mediterranean cypress silhouette
  for (let i = 0; i < 3; i++) {
    const cone = new THREE.Mesh(mats.geos.cone8, i === 2 ? mats.pineLightMat : mats.cypressLeafMat);
    const rad = 1.02 - i * 0.22;
    cone.scale.set(rad, h * (0.58 - i * 0.08), rad);
    cone.position.y = 0.78 + i * (h * 0.26);
    cone.rotation.y = i * 0.6;
    cone.castShadow = i === 0;
    g.add(cone);
  }
  return g;
}

function buildOliveTree(rng: () => number, mats: ThemeMaterials): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(mats.geos.cyl8, mats.darkWoodMat);
  trunk.scale.set(0.32, 1.3, 0.32);
  trunk.position.y = 0.6;
  trunk.rotation.z = (rng() - 0.5) * 0.35;
  trunk.castShadow = true;
  g.add(trunk);

  const puffs: Array<[number, number, number, number]> = [
    [0, 1.65, 0, 1.25],
    [-0.55, 1.45, 0.32, 0.92],
    [0.58, 1.5, -0.22, 0.95],
    [0.12, 1.52, 0.55, 0.85],
  ];
  for (const [px, py, pz, sc] of puffs) {
    const p = new THREE.Mesh(mats.geos.rock, mats.oliveLeafMat);
    p.scale.set(sc * 0.9, sc * 0.6, sc * 0.9);
    p.position.set(px, py, pz);
    p.rotation.set(rng(), rng(), rng());
    g.add(p);
  }
  return g;
}

function buildMarketStall(mats: ThemeMaterials, red: boolean): THREE.Group {
  const g = new THREE.Group();
  const counter = new THREE.Mesh(mats.geos.box, mats.woodDeckMat);
  counter.scale.set(1.15, 0.42, 0.58);
  counter.position.y = 0.21;
  g.add(counter);
  [-0.5, 0.5].forEach((px) => {
    const post = new THREE.Mesh(mats.geos.cyl8, mats.darkWoodMat);
    post.scale.set(0.08, 0.95, 0.08);
    post.position.set(px, 0.48, 0.22);
    g.add(post);
  });
  const roof = new THREE.Mesh(mats.geos.box, red ? mats.awningRedMat : mats.awningBlueMat);
  roof.scale.set(1.3, 0.08, 0.85);
  roof.position.set(0, 0.98, 0.06);
  roof.rotation.x = 0.22;
  g.add(roof);
  return g;
}

function buildTownFountain(mats: ThemeMaterials): THREE.Group {
  const g = new THREE.Group();
  const basin = new THREE.Mesh(mats.geos.cyl10, mats.stoneMat);
  basin.scale.set(1.45, 0.26, 1.45);
  basin.position.y = 0.13;
  g.add(basin);
  const water = new THREE.Mesh(mats.geos.cyl10, mats.waterDiscMat);
  water.scale.set(1.16, 0.12, 1.16);
  water.position.y = 0.24;
  g.add(water);
  const spout = new THREE.Mesh(mats.geos.cyl8, mats.marbleMat);
  spout.scale.set(0.24, 0.65, 0.24);
  spout.position.y = 0.44;
  g.add(spout);
  return g;
}

function buildClockTower(mats: ThemeMaterials): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(mats.geos.box, mats.stoneMat);
  base.scale.set(1.25, 2.9, 1.25);
  base.position.y = 1.45;
  base.castShadow = true;
  g.add(base);
  const clockFace = new THREE.Mesh(mats.geos.cyl10, mats.goldMat);
  clockFace.scale.set(0.55, 0.08, 0.55);
  clockFace.rotation.x = Math.PI / 2;
  clockFace.position.set(0, 2.35, 0.66);
  g.add(clockFace);
  const spire = new THREE.Mesh(mats.geos.cone8, mats.roofRedMat);
  spire.scale.set(1.7, 1.35, 1.7);
  spire.position.y = 3.56;
  spire.castShadow = true;
  g.add(spire);
  return g;
}

function buildMiniTown(
  island: IslandDef,
  theme: MapTheme,
  mats: ThemeMaterials,
  surfaceY: number,
  rng: () => number,
  skipCenterLandmark: boolean,
): THREE.Group {
  const town = new THREE.Group();

  // Cobblestone town square plaza
  const plazaR = Math.min(island.radius * 0.42, 3.0);
  const plaza = new THREE.Mesh(mats.geos.cyl10, mats.plazaMat);
  plaza.scale.set(plazaR * 2, 0.1, plazaR * 2);
  plaza.position.y = surfaceY + 0.04;
  plaza.receiveShadow = true;
  town.add(plaza);

  if (!skipCenterLandmark) {
    if (theme === 'medieval') {
      const f = buildTownFountain(mats);
      f.position.set(0, surfaceY + 0.08, 0);
      town.add(f);
    } else if (theme === 'greek') {
      const f = buildTownFountain(mats);
      f.position.set(0, surfaceY + 0.08, 0);
      town.add(f);
    } else {
      const fire = buildCampfire(mats);
      fire.position.set(0, surfaceY + 0.08, 0);
      town.add(fire);
    }
  }

  // Ring of charming town buildings fitted strictly inside the island contour!
  const buildingCount = island.radius >= 8.4 ? 6 : island.radius >= 7.0 ? 5 : 4;
  for (let i = 0; i < buildingCount; i++) {
    const a = (i * Math.PI * 2) / buildingCount + rng() * 0.22;
    const contourR = getIslandContourRadius(a, island);
    const dist = Math.min(contourR * 0.48, Math.max(2.35, plazaR * 0.96));
    const bx = Math.cos(a) * dist;
    const bz = Math.sin(a) * dist;

    let prop: THREE.Group;
    if (i === 0 && !skipCenterLandmark && theme === 'medieval') {
      prop = buildClockTower(mats);
    } else if (i === buildingCount - 1) {
      prop = buildMarketStall(mats, i % 2 === 0);
    } else if (theme === 'tropical') {
      prop = buildTropicalHut(mats);
      prop.scale.setScalar(0.68 + rng() * 0.22);
    } else if (theme === 'medieval') {
      prop = buildMedievalHouse(mats);
      prop.scale.setScalar(0.72 + rng() * 0.22);
      // Chimney accent
      const chim = new THREE.Mesh(mats.geos.box, mats.stoneMat);
      chim.scale.set(0.24, 0.72, 0.24);
      chim.position.set(0.55, 2.15, -0.25);
      prop.add(chim);
    } else {
      prop = buildGreekHouse(mats, i === 0 && !skipCenterLandmark);
      prop.scale.setScalar(0.72 + rng() * 0.2);
    }

    prop.position.set(bx, surfaceY, bz);
    prop.rotation.y = Math.atan2(-bx, -bz) + (rng() - 0.5) * 0.35;
    town.add(prop);

    // Tiny street crate/barrel beside each house for lived-in diorama detail
    if (i % 2 === 0) {
      const ca = a + 0.22;
      const cd = Math.max(1.2, dist - 0.55);
      const barrel = new THREE.Mesh(mats.geos.barrel, mats.darkWoodMat);
      barrel.scale.setScalar(0.85);
      barrel.position.set(Math.cos(ca) * cd, surfaceY + 0.2, Math.sin(ca) * cd);
      town.add(barrel);
      const crate = new THREE.Mesh(mats.geos.box, mats.woodDeckMat);
      crate.scale.set(0.36, 0.3, 0.36);
      crate.position.set(Math.cos(ca) * cd + 0.32, surfaceY + 0.15, Math.sin(ca) * cd - 0.2);
      crate.rotation.y = rng();
      town.add(crate);
    }
  }

  // Warm town square lantern posts flanking the plaza
  const lampCount = island.radius >= 8.0 ? 4 : 2;
  for (let l = 0; l < lampCount; l++) {
    const la = (l * Math.PI * 2) / lampCount + Math.PI / 4;
    const ld = plazaR * 0.88;
    const lp = new THREE.Group();
    const pole = new THREE.Mesh(mats.geos.cyl8, mats.ironMat);
    pole.scale.set(0.08, 1.25, 0.08);
    pole.position.y = 0.62;
    const bulb = new THREE.Mesh(mats.geos.sphere8, mats.glowAmberMat);
    bulb.scale.setScalar(0.24);
    bulb.position.y = 1.32;
    lp.add(pole, bulb);
    lp.position.set(Math.cos(la) * ld, surfaceY + 0.06, Math.sin(la) * ld);
    town.add(lp);
  }

  return town;
}

function buildTropicalHut(mats: ThemeMaterials): THREE.Group {
  const g = new THREE.Group();
  const wall = new THREE.Mesh(mats.geos.cyl8, mats.woodDeckMat);
  wall.scale.set(2.2, 1.1, 2.2);
  wall.position.y = 0.55;
  wall.castShadow = true;
  g.add(wall);
  const roof = new THREE.Mesh(mats.geos.cone8, mats.thatchMat);
  roof.scale.set(3.3, 1.38, 3.3);
  roof.position.y = 1.72;
  roof.castShadow = true;
  g.add(roof);
  const door = new THREE.Mesh(mats.geos.box, mats.darkWoodMat);
  door.scale.set(0.42, 0.68, 0.15);
  door.position.set(0, 0.34, 1.08);
  g.add(door);
  // Glowing window
  const win = new THREE.Mesh(mats.geos.box, mats.windowMat);
  win.scale.set(0.32, 0.32, 0.08);
  win.position.set(0.88, 0.66, 0.62);
  win.rotation.y = 0.9;
  g.add(win);
  return g;
}

function buildCampfire(mats: ThemeMaterials): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const stone = new THREE.Mesh(mats.geos.rock, mats.rockMat);
    stone.scale.set(0.24, 0.18, 0.24);
    stone.position.set(Math.cos(a) * 0.38, 0.09, Math.sin(a) * 0.38);
    g.add(stone);
  }
  const ember = new THREE.Mesh(mats.geos.cone8, mats.emberMat);
  ember.scale.set(0.45, 0.48, 0.45);
  ember.position.y = 0.26;
  g.add(ember);
  return g;
}

function buildTreasureChest(mats: ThemeMaterials): THREE.Group {
  const g = new THREE.Group();
  const box = new THREE.Mesh(mats.geos.box, mats.darkWoodMat);
  box.scale.set(0.95, 0.55, 0.62);
  box.position.y = 0.28;
  g.add(box);
  const strap = new THREE.Mesh(mats.geos.box, mats.goldMat);
  strap.scale.set(0.99, 0.14, 0.66);
  strap.position.y = 0.52;
  g.add(strap);
  const lock = new THREE.Mesh(mats.geos.box, mats.goldMat);
  lock.scale.set(0.18, 0.22, 0.08);
  lock.position.set(0, 0.44, 0.34);
  g.add(lock);
  return g;
}

function buildMedievalHouse(mats: ThemeMaterials): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(mats.geos.box, mats.stoneMat);
  base.scale.set(1.75, 1.48, 1.45);
  base.position.y = 0.74;
  base.castShadow = true;
  g.add(base);
  // Half-timbered dark beams
  const beamH = new THREE.Mesh(mats.geos.box, mats.darkWoodMat);
  beamH.scale.set(1.82, 0.12, 1.52);
  beamH.position.y = 0.85;
  g.add(beamH);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.6, 1.32, 4), mats.roofRedMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 2.12;
  roof.castShadow = true;
  g.add(roof);
  const door = new THREE.Mesh(mats.geos.box, mats.darkWoodMat);
  door.scale.set(0.42, 0.68, 0.1);
  door.position.set(0, 0.34, 0.74);
  g.add(door);
  [-0.45, 0.45].forEach((wx) => {
    const win = new THREE.Mesh(mats.geos.box, mats.windowMat);
    win.scale.set(0.32, 0.32, 0.08);
    win.position.set(wx, 1.08, 0.75);
    g.add(win);
  });
  return g;
}

function buildMedievalCastle(mats: ThemeMaterials): { group: THREE.Group; banner?: THREE.Mesh } {
  const g = new THREE.Group();
  const keep = new THREE.Mesh(mats.geos.box, mats.stoneMat);
  keep.scale.set(2.9, 3.0, 2.9);
  keep.position.y = 1.5;
  keep.castShadow = true;
  keep.receiveShadow = true;
  g.add(keep);

  // Crenellated battlements (merlons) along roof edge!
  for (let i = -1; i <= 1; i++) {
    [
      [i * 0.95, 1.32],
      [i * 0.95, -1.32],
      [1.32, i * 0.95],
      [-1.32, i * 0.95],
    ].forEach(([mx, mz]) => {
      const m = new THREE.Mesh(mats.geos.box, mats.stoneMat);
      m.scale.set(0.44, 0.42, 0.28);
      m.position.set(mx, 3.18, mz);
      g.add(m);
    });
  }

  // Arched stone gatehouse with iron portcullis bars
  const gate = new THREE.Mesh(mats.geos.box, mats.ironMat);
  gate.scale.set(0.88, 1.15, 0.18);
  gate.position.set(0, 0.58, 1.48);
  g.add(gate);
  const gateFrame = new THREE.Mesh(mats.geos.box, mats.darkWoodMat);
  gateFrame.scale.set(1.1, 1.25, 0.12);
  gateFrame.position.set(0, 0.62, 1.45);
  g.add(gateFrame);

  // Corner turrets with pointed red roofs
  [
    [-1.45, -1.45],
    [1.45, -1.45],
    [-1.45, 1.45],
    [1.45, 1.45],
  ].forEach(([tx, tz]) => {
    const tower = new THREE.Mesh(mats.geos.cyl8, mats.stoneMat);
    tower.scale.set(1.32, 3.9, 1.32);
    tower.position.set(tx, 1.95, tz);
    tower.castShadow = true;
    g.add(tower);
    const roof = new THREE.Mesh(mats.geos.cone8, mats.roofRedMat);
    roof.scale.set(1.68, 1.45, 1.68);
    roof.position.set(tx, 4.55, tz);
    roof.castShadow = true;
    g.add(roof);
  });

  const pole = new THREE.Mesh(mats.geos.cyl8, mats.darkWoodMat);
  pole.scale.set(0.12, 1.95, 0.12);
  pole.position.set(0, 3.95, 0);
  g.add(pole);
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 0.56),
    new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.75, side: THREE.DoubleSide }),
  );
  banner.position.set(0.58, 4.62, 0);
  g.add(banner);

  return { group: g, banner };
}

function buildWindmill(mats: ThemeMaterials): { group: THREE.Group; blades: THREE.Group } {
  const g = new THREE.Group();
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.2, 3.1, 8), mats.stoneMat);
  tower.position.y = 1.55;
  tower.castShadow = true;
  g.add(tower);
  const cap = new THREE.Mesh(mats.geos.cone8, mats.roofRedMat);
  cap.scale.set(1.9, 1.0, 1.9);
  cap.position.y = 3.55;
  g.add(cap);

  const blades = new THREE.Group();
  blades.position.set(0, 2.7, 0.92);
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    const spar = new THREE.Mesh(mats.geos.box, mats.darkWoodMat);
    spar.scale.set(0.1, 2.2, 0.08);
    spar.position.y = 1.1;
    arm.add(spar);
    const cloth = new THREE.Mesh(mats.geos.box, mats.sailClothMat);
    cloth.scale.set(0.45, 1.65, 0.04);
    cloth.position.set(0.24, 1.32, 0.02);
    arm.add(cloth);
    blades.add(arm);
  }
  g.add(blades);
  return { group: g, blades };
}

function buildGreekHouse(mats: ThemeMaterials, withBlueDome: boolean): THREE.Group {
  const g = new THREE.Group();
  const cube = new THREE.Mesh(mats.geos.box, mats.stoneMat);
  cube.scale.set(1.78, 1.58, 1.58);
  cube.position.y = 0.79;
  cube.castShadow = true;
  cube.receiveShadow = true;
  g.add(cube);

  const trim = new THREE.Mesh(mats.geos.box, mats.roofBlueMat);
  trim.scale.set(1.86, 0.16, 1.66);
  trim.position.y = 1.56;
  g.add(trim);

  if (withBlueDome) {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.76, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      mats.roofBlueMat,
    );
    dome.position.y = 1.62;
    dome.castShadow = true;
    g.add(dome);
    const crossPost = new THREE.Mesh(mats.geos.cyl8, mats.goldMat);
    crossPost.scale.set(0.08, 0.36, 0.08);
    crossPost.position.y = 2.48;
    g.add(crossPost);
  } else {
    const roof = new THREE.Mesh(mats.geos.box, mats.roofRedMat);
    roof.scale.set(1.86, 0.12, 1.66);
    roof.position.y = 1.66;
    g.add(roof);
  }

  // Blue door & shuttered windows
  const door = new THREE.Mesh(mats.geos.box, mats.roofBlueMat);
  door.scale.set(0.42, 0.72, 0.1);
  door.position.set(0, 0.36, 0.8);
  g.add(door);
  [-0.5, 0.5].forEach((wx) => {
    const win = new THREE.Mesh(mats.geos.box, mats.windowMat);
    win.scale.set(0.28, 0.32, 0.08);
    win.position.set(wx, 1.05, 0.8);
    g.add(win);
  });

  // Vibrant bougainvillea blossom accent climbing side wall
  const flower = new THREE.Mesh(mats.geos.rock, mats.bougainvilleaMat);
  flower.scale.set(0.42, 0.36, 0.32);
  flower.position.set(0.92, 0.95, 0.5);
  g.add(flower);

  return g;
}

function buildGreekTemple(mats: ThemeMaterials): THREE.Group {
  const g = new THREE.Group();
  // 3-tier marble stylobate steps!
  [
    [4.6, 0.24, 3.5, 0.12],
    [4.3, 0.24, 3.2, 0.36],
    [4.0, 0.24, 2.9, 0.6],
  ].forEach(([w, h, d, y]) => {
    const step = new THREE.Mesh(mats.geos.box, mats.marbleMat);
    step.scale.set(w, h, d);
    step.position.y = y;
    step.receiveShadow = true;
    g.add(step);
  });

  const colGeo = new THREE.CylinderGeometry(0.17, 0.21, 2.25, 10);
  const xs = [-1.5, -0.5, 0.5, 1.5];
  const zs = [-1.05, 1.05];
  for (const x of xs) {
    for (const z of zs) {
      const col = new THREE.Mesh(colGeo, mats.marbleMat);
      col.position.set(x, 1.84, z);
      col.castShadow = true;
      g.add(col);
    }
  }

  const arch = new THREE.Mesh(mats.geos.box, mats.marbleMat);
  arch.scale.set(4.0, 0.36, 2.9);
  arch.position.y = 3.12;
  arch.castShadow = true;
  g.add(arch);

  const pedShape = new THREE.Shape();
  pedShape.moveTo(-2.15, 0);
  pedShape.lineTo(2.15, 0);
  pedShape.lineTo(0, 1.08);
  pedShape.closePath();
  const pedGeo = new THREE.ExtrudeGeometry(pedShape, { depth: 3.1, bevelEnabled: false });
  pedGeo.translate(0, 0, -1.55);
  const roof = new THREE.Mesh(pedGeo, mats.roofRedMat);
  roof.position.y = 3.3;
  roof.castShadow = true;
  g.add(roof);

  // Golden acroterion crest atop pediment
  const crest = new THREE.Mesh(mats.geos.sphere8, mats.goldMat);
  crest.scale.setScalar(0.32);
  crest.position.set(0, 4.5, 1.48);
  g.add(crest);
  return g;
}

function buildLighthouseTower(theme: MapTheme, mats: ThemeMaterials): { group: THREE.Group; beam: THREE.Group } {
  const g = new THREE.Group();
  const baseMat = theme === 'medieval' ? mats.stoneMat : mats.marbleMat;
  const stripeMat = theme === 'greek' ? mats.roofBlueMat : mats.redStripeMat;

  const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.05, 1.45, 12), baseMat);
  tier1.position.y = 0.72;
  tier1.castShadow = true;
  g.add(tier1);

  const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.76, 1.15, 12), stripeMat);
  tier2.position.y = 2.02;
  tier2.castShadow = true;
  g.add(tier2);

  const tier3 = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.64, 1.15, 12), baseMat);
  tier3.position.y = 3.16;
  tier3.castShadow = true;
  g.add(tier3);

  const balcony = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.7, 0.22, 12), mats.darkWoodMat);
  balcony.position.y = 3.82;
  g.add(balcony);

  // Balcony gallery railing ring + 6 tiny posts
  const rail = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.032, 5, 16), mats.ironMat);
  rail.rotation.x = Math.PI / 2;
  rail.position.y = 4.1;
  g.add(rail);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const p = new THREE.Mesh(mats.geos.cyl8, mats.ironMat);
    p.scale.set(0.06, 0.3, 0.06);
    p.position.set(Math.cos(a) * 0.82, 3.96, Math.sin(a) * 0.82);
    g.add(p);
  }

  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.72, 10), mats.glowAmberMat);
  glass.position.y = 4.25;
  g.add(glass);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.78, 12), stripeMat);
  cap.position.y = 4.96;
  g.add(cap);
  const spire = new THREE.Mesh(mats.geos.sphere8, mats.goldMat);
  spire.scale.setScalar(0.2);
  spire.position.y = 5.38;
  g.add(spire);

  const beam = new THREE.Group();
  beam.position.set(0, 4.25, 0);
  const coneGeo = new THREE.ConeGeometry(1.6, 8.0, 12, 1, true);
  coneGeo.rotateX(Math.PI / 2);
  coneGeo.translate(0, 0, 4.2);
  const cone1 = new THREE.Mesh(coneGeo, mats.beamMat);
  const cone2 = new THREE.Mesh(coneGeo, mats.beamMat);
  cone2.rotation.y = Math.PI;
  beam.add(cone1, cone2);
  g.add(beam);

  return { group: g, beam };
}

// ---------------------------------------------------------------------------
// Complete Island Builder
// ---------------------------------------------------------------------------

export interface IslandAnimHandle {
  beams: THREE.Group[];
  blades: THREE.Group[];
  banners: THREE.Mesh[];
  foamRing: THREE.Mesh;
  foamPhase: number;
}

export function buildIslandMesh(
  island: IslandDef,
  theme: MapTheme,
  mats: ThemeMaterials,
): { group: THREE.Group; anim: IslandAnimHandle } {
  const rng = mulberry32(island.shapeSeed * 1337 + island.id.charCodeAt(1));
  const group = new THREE.Group();
  group.position.set(island.x, 0, island.z);

  const beams: THREE.Group[] = [];
  const blades: THREE.Group[] = [];
  const banners: THREE.Mesh[] = [];

  // Contour-matched shoal water glow (high-resolution 48 segments for crisp bays & headlands!)
  const contourSegs = 48;
  const shoalGeo = new THREE.CircleGeometry(island.radius * 1.42, contourSegs);
  const posS = shoalGeo.attributes.position;
  for (let i = 0; i < posS.count; i++) {
    const sx = posS.getX(i);
    const sy = posS.getY(i);
    const dist = Math.hypot(sx, sy);
    if (dist < 0.001) continue;
    const worldAngle = Math.atan2(-sy, sx);
    const factor = getIslandContourRadius(worldAngle, island) / island.radius;
    posS.setX(i, sx * factor);
    posS.setY(i, sy * factor);
  }
  shoalGeo.computeVertexNormals();
  const shoal = new THREE.Mesh(shoalGeo, mats.shoalMat);
  shoal.rotation.x = -Math.PI / 2;
  shoal.position.y = -0.18;
  group.add(shoal);

  // Contour-matched animated shoreline foam band (48 segments)
  const foamShape = new THREE.Shape();
  const foamSteps = 48;
  for (let s = 0; s <= foamSteps; s++) {
    const a = (s / foamSteps) * Math.PI * 2;
    const r = getIslandContourRadius(a, island) * 1.15;
    const fx = Math.cos(a) * r;
    const fy = -Math.sin(a) * r;
    if (s === 0) foamShape.moveTo(fx, fy);
    else foamShape.lineTo(fx, fy);
  }
  const holePath = new THREE.Path();
  for (let s = 0; s <= foamSteps; s++) {
    const a = (s / foamSteps) * Math.PI * 2;
    const r = getIslandContourRadius(a, island) * 0.94;
    const hx = Math.cos(a) * r;
    const hy = -Math.sin(a) * r;
    if (s === 0) holePath.moveTo(hx, hy);
    else holePath.lineTo(hx, hy);
  }
  foamShape.holes.push(holePath);
  const foamGeo = new THREE.ShapeGeometry(foamShape);
  const foamRing = new THREE.Mesh(
    foamGeo,
    new THREE.MeshBasicMaterial({
      color: 0xe6faff,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  foamRing.rotation.x = -Math.PI / 2;
  foamRing.position.y = 0.08;
  group.add(foamRing);

  // Beach skirt strictly sculpted along getIslandContourRadius (matches server collision!)
  const beachGeo = new THREE.CylinderGeometry(island.radius * 0.9, island.radius * 1.04, 1.15, contourSegs);
  const posB = beachGeo.attributes.position;
  for (let i = 0; i < posB.count; i++) {
    const x = posB.getX(i);
    const z = posB.getZ(i);
    const dist = Math.hypot(x, z);
    if (dist < 0.001) continue;
    const angle = Math.atan2(z, x);
    const factor = getIslandContourRadius(angle, island) / island.radius;
    posB.setX(i, x * factor);
    posB.setZ(i, z * factor);
  }
  beachGeo.computeVertexNormals();
  const beach = new THREE.Mesh(beachGeo, mats.sandMat);
  beach.position.y = 0.2;
  beach.receiveShadow = true;
  group.add(beach);

  // Subtle wet-sand / pebble coastal ledge ring tucked around outer shoreline
  const ledgeGeo = new THREE.CylinderGeometry(island.radius * 0.92, island.radius * 0.98, 0.36, contourSegs);
  const posL = ledgeGeo.attributes.position;
  for (let i = 0; i < posL.count; i++) {
    const x = posL.getX(i);
    const z = posL.getZ(i);
    const dist = Math.hypot(x, z);
    if (dist < 0.001) continue;
    const angle = Math.atan2(z, x);
    const factor = getIslandContourRadius(angle, island) / island.radius;
    posL.setX(i, x * factor);
    posL.setZ(i, z * factor);
  }
  ledgeGeo.computeVertexNormals();
  const ledge = new THREE.Mesh(ledgeGeo, mats.rockMat);
  ledge.position.y = 0.02;
  ledge.receiveShadow = true;
  group.add(ledge);

  // Sculpted grass plateau following the same island shape
  const grassH = 1.5 + island.height * 0.3;
  const grassGeo = new THREE.CylinderGeometry(island.radius * 0.74, island.radius * 0.86, grassH, contourSegs);
  const posG = grassGeo.attributes.position;
  for (let i = 0; i < posG.count; i++) {
    const x = posG.getX(i);
    const z = posG.getZ(i);
    const dist = Math.hypot(x, z);
    if (dist < 0.001) continue;
    const angle = Math.atan2(z, x);
    const factor = getIslandContourRadius(angle, island) / island.radius;
    posG.setX(i, x * factor);
    posG.setZ(i, z * factor);
  }
  grassGeo.computeVertexNormals();
  const grass = new THREE.Mesh(grassGeo, mats.grassMat);
  grass.position.y = 0.5 + grassH * 0.5;
  grass.receiveShadow = true;
  group.add(grass);

  const surfaceY = 0.5 + grassH;

  // Inner terraced hill step on large islands for rich vertical silhouette!
  if (island.radius >= 7.2) {
    const hillGeo = new THREE.CylinderGeometry(island.radius * 0.36, island.radius * 0.52, 0.78, 32);
    const posH = hillGeo.attributes.position;
    for (let i = 0; i < posH.count; i++) {
      const x = posH.getX(i);
      const z = posH.getZ(i);
      const dist = Math.hypot(x, z);
      if (dist < 0.001) continue;
      const angle = Math.atan2(z, x);
      const factor = 0.88 + 0.16 * (getIslandContourRadius(angle, island) / island.radius);
      posH.setX(i, x * factor);
      posH.setZ(i, z * factor);
    }
    hillGeo.computeVertexNormals();
    const hill = new THREE.Mesh(hillGeo, mats.grassMat);
    hill.position.y = surfaceY + 0.14;
    hill.receiveShadow = true;
    group.add(hill);
  }

  // Analyze contour peaks (headlands) and troughs (deep sheltered bays!)
  let deepestBayAngle = 0;
  let deepestBayR = Infinity;
  let tallestCapeAngle = 0;
  let tallestCapeR = -Infinity;
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    const r = getIslandContourRadius(a, island);
    if (r < deepestBayR) {
      deepestBayR = r;
      deepestBayAngle = a;
    }
    if (r > tallestCapeR) {
      tallestCapeR = r;
      tallestCapeAngle = a;
    }
  }

  // Contour-fitted shoreline boulders (more dense & dramatic on larger islands)
  const boulderCount = island.radius >= 8.0 ? 11 : island.radius >= 6.6 ? 9 : 7;
  for (let i = 0; i < boulderCount; i++) {
    const a = (i * Math.PI * 2) / boulderCount + rng() * 0.45;
    const dist = getIslandContourRadius(a, island) * (0.76 + rng() * 0.16);
    const rock = new THREE.Mesh(mats.geos.rock, mats.rockMat);
    const sc = 0.65 + rng() * 0.78;
    rock.scale.set(sc, sc * (0.58 + rng() * 0.3), sc * (0.85 + rng() * 0.3));
    rock.position.set(Math.cos(a) * dist, 0.48 + rng() * 0.16, Math.sin(a) * dist);
    rock.rotation.set(rng(), rng(), rng());
    group.add(rock);
  }

  // Rocky headland cliff outcrop at the most prominent cape!
  const capeX = Math.cos(tallestCapeAngle) * (tallestCapeR * 0.88);
  const capeZ = Math.sin(tallestCapeAngle) * (tallestCapeR * 0.88);
  const capeCliff = new THREE.Mesh(mats.geos.rock, mats.rockMat);
  capeCliff.scale.set(1.85, 1.55, 1.65);
  capeCliff.position.set(capeX, 0.92, capeZ);
  capeCliff.rotation.set(0.2, tallestCapeAngle, 0.15);
  capeCliff.castShadow = true;
  group.add(capeCliff);
  const capeStone = new THREE.Mesh(mats.geos.rock, mats.rockMat);
  capeStone.scale.set(1.05, 0.85, 1.0);
  capeStone.position.set(capeX * 1.06, 0.32, capeZ * 1.06);
  group.add(capeStone);

  // Coastal shrubs, wildflowers, and small stone/wood clusters across the plateau
  const shrubCount = island.radius >= 8.0 ? 12 : island.radius >= 6.8 ? 9 : 6;
  for (let s = 0; s < shrubCount; s++) {
    const sa = (s * Math.PI * 2) / shrubCount + rng() * 0.5;
    const sr = getIslandContourRadius(sa, island) * (0.42 + rng() * 0.3);
    const sx = Math.cos(sa) * sr;
    const sz = Math.sin(sa) * sr;
    const useFlower =
      (theme === 'tropical' && s % 3 === 0) ||
      (theme === 'greek' && s % 3 === 0) ||
      (theme === 'medieval' && s % 4 === 0);
    const mat = useFlower
      ? theme === 'medieval'
        ? mats.goldMat
        : mats.bougainvilleaMat
      : theme === 'greek'
        ? mats.oliveLeafMat
        : theme === 'medieval'
          ? mats.pineLightMat
          : mats.oakLightMat;
    const bush = new THREE.Mesh(mats.geos.rock, mat);
    const bsc = useFlower ? 0.34 + rng() * 0.18 : 0.45 + rng() * 0.32;
    bush.scale.set(bsc, bsc * 0.68, bsc);
    bush.position.set(sx, surfaceY + bsc * 0.16, sz);
    bush.rotation.set(rng(), rng(), rng());
    group.add(bush);
  }

  // Stepping-stone beach path rising toward the island center along the sheltered bay side
  for (let p = 0; p < 4; p++) {
    const t = 0.38 + p * 0.13;
    const pd = getIslandContourRadius(deepestBayAngle, island) * t;
    const stone = new THREE.Mesh(mats.geos.cyl8, mats.plazaMat);
    stone.scale.set(0.72 + (p % 2) * 0.16, 0.12, 0.56);
    stone.position.set(
      Math.cos(deepestBayAngle) * pd + (rng() - 0.5) * 0.35,
      p === 3 ? 0.85 : surfaceY + 0.03,
      Math.sin(deepestBayAngle) * pd + (rng() - 0.5) * 0.35,
    );
    stone.rotation.y = deepestBayAngle + rng() * 0.6;
    group.add(stone);
  }

  // Small perimeter wooden fence / stone garden wall arc facing the cove
  const wallArcCount = island.radius >= 7.2 ? 5 : 3;
  for (let w = 0; w < wallArcCount; w++) {
    const wa = deepestBayAngle + (w - (wallArcCount - 1) * 0.5) * 0.24;
    const wd = getIslandContourRadius(wa, island) * 0.68;
    const wx = Math.cos(wa) * wd;
    const wz = Math.sin(wa) * wd;
    if (theme === 'tropical') {
      const post = new THREE.Mesh(mats.geos.cyl8, mats.darkWoodMat);
      post.scale.set(0.14, 0.62, 0.14);
      post.position.set(wx, surfaceY + 0.28, wz);
      group.add(post);
      if (w < wallArcCount - 1) {
        const rail = new THREE.Mesh(mats.geos.box, mats.woodDeckMat);
        rail.scale.set(0.95, 0.12, 0.1);
        rail.position.set(wx, surfaceY + 0.42, wz);
        rail.rotation.y = -wa + Math.PI / 2;
        group.add(rail);
      }
    } else {
      const wall = new THREE.Mesh(mats.geos.box, theme === 'greek' ? mats.marbleMat : mats.stoneMat);
      wall.scale.set(1.05, 0.5, 0.28);
      wall.position.set(wx, surfaceY + 0.22, wz);
      wall.rotation.y = -wa + Math.PI / 2;
      group.add(wall);
    }
  }

  // Theme shoreline & plateau micro-details (pooled!)
  if (theme === 'tropical') {
    for (let c = 0; c < 8; c++) {
      const ca = rng() * Math.PI * 2;
      const cd = getIslandContourRadius(ca, island) * (1.06 + rng() * 0.2);
      const coral = new THREE.Mesh(mats.geos.rock, mats.coralMats[c % mats.coralMats.length]);
      coral.scale.set(0.45 + rng() * 0.25, 0.26, 0.45 + rng() * 0.25);
      coral.position.set(Math.cos(ca) * cd, -0.04, Math.sin(ca) * cd);
      group.add(coral);
    }
    // Starfish & seashells scattered along warm sandy beach
    for (let sh = 0; sh < 5; sh++) {
      const sha = rng() * Math.PI * 2;
      const shd = getIslandContourRadius(sha, island) * 0.9;
      const shell = new THREE.Mesh(mats.geos.sphere8, mats.coralMats[(sh + 1) % mats.coralMats.length]);
      shell.scale.set(0.32, 0.14, 0.32);
      shell.position.set(Math.cos(sha) * shd, 0.78, Math.sin(sha) * shd);
      group.add(shell);
    }
    // Beach campfire with log seats on larger tropical islands
    if (island.radius >= 7.0) {
      const fa = deepestBayAngle + 0.35;
      const fd = getIslandContourRadius(fa, island) * 0.58;
      const camp = buildCampfire(mats);
      camp.position.set(Math.cos(fa) * fd, surfaceY, Math.sin(fa) * fd);
      group.add(camp);
      [-0.65, 0.65].forEach((offset) => {
        const log = new THREE.Mesh(mats.geos.cyl8, mats.darkWoodMat);
        log.scale.set(0.24, 0.85, 0.24);
        log.rotation.z = Math.PI / 2;
        log.rotation.y = fa;
        log.position.set(
          Math.cos(fa) * fd + Math.cos(fa + Math.PI / 2) * offset,
          surfaceY + 0.12,
          Math.sin(fa) * fd + Math.sin(fa + Math.PI / 2) * offset,
        );
        group.add(log);
      });
    }
  } else if (theme === 'medieval') {
    // Timber firewood stacks, mossy boulders & glowing harbor brazier near cove
    const ba = deepestBayAngle - 0.3;
    const bd = getIslandContourRadius(ba, island) * 0.62;
    const brazier = new THREE.Group();
    const stand = new THREE.Mesh(mats.geos.cyl8, mats.ironMat);
    stand.scale.set(0.45, 0.55, 0.45);
    stand.position.y = 0.28;
    const flame = new THREE.Mesh(mats.geos.cone8, mats.emberMat);
    flame.scale.set(0.38, 0.52, 0.38);
    flame.position.y = 0.76;
    brazier.add(stand, flame);
    brazier.position.set(Math.cos(ba) * bd, surfaceY, Math.sin(ba) * bd);
    group.add(brazier);

    for (let st = 0; st < 4; st++) {
      const sa = rng() * Math.PI * 2;
      const sd = getIslandContourRadius(sa, island) * 0.64;
      const stump = new THREE.Mesh(mats.geos.cyl8, mats.darkWoodMat);
      stump.scale.set(0.4, 0.32, 0.4);
      stump.position.set(Math.cos(sa) * sd, surfaceY + 0.14, Math.sin(sa) * sd);
      group.add(stump);
    }
    // Small roofed stone well on bigger medieval islands
    if (island.radius >= 7.0) {
      const wa = deepestBayAngle + 0.4;
      const wd = getIslandContourRadius(wa, island) * 0.55;
      const well = new THREE.Group();
      const rim = new THREE.Mesh(mats.geos.cyl10, mats.stoneMat);
      rim.scale.set(0.95, 0.55, 0.95);
      rim.position.y = 0.28;
      const wWater = new THREE.Mesh(mats.geos.cyl10, mats.waterDiscMat);
      wWater.scale.set(0.68, 0.1, 0.68);
      wWater.position.y = 0.5;
      const wRoof = new THREE.Mesh(mats.geos.cone8, mats.roofRedMat);
      wRoof.scale.set(1.25, 0.62, 1.25);
      wRoof.position.y = 1.45;
      [-0.38, 0.38].forEach((px) => {
        const p = new THREE.Mesh(mats.geos.cyl8, mats.darkWoodMat);
        p.scale.set(0.08, 0.85, 0.08);
        p.position.set(px, 0.9, 0);
        well.add(p);
      });
      well.add(rim, wWater, wRoof);
      well.position.set(Math.cos(wa) * wd, surfaceY, Math.sin(wa) * wd);
      group.add(well);
    }
  } else {
    // Greek terracotta amphora clusters, fallen marble column drums & pergola
    for (let aIdx = 0; aIdx < 6; aIdx++) {
      const aa = rng() * Math.PI * 2;
      const ad = getIslandContourRadius(aa, island) * (0.48 + rng() * 0.22);
      const amphora = new THREE.Mesh(mats.geos.amphora, mats.amphoraMat);
      amphora.scale.setScalar(0.9 + rng() * 0.35);
      amphora.position.set(Math.cos(aa) * ad, surfaceY + 0.24, Math.sin(aa) * ad);
      group.add(amphora);
    }
    // Fallen fluted marble drum & bench near shoreline overlook
    const fa = tallestCapeAngle + 0.6;
    const fd = getIslandContourRadius(fa, island) * 0.6;
    const drum = new THREE.Mesh(mats.geos.cyl10, mats.marbleMat);
    drum.scale.set(0.58, 1.1, 0.58);
    drum.rotation.z = Math.PI / 2;
    drum.rotation.y = fa;
    drum.position.set(Math.cos(fa) * fd, surfaceY + 0.26, Math.sin(fa) * fd);
    group.add(drum);
    // Bougainvillea-draped pergola arch on larger Greek islands
    if (island.radius >= 7.0) {
      const pa = deepestBayAngle + 0.35;
      const pd = getIslandContourRadius(pa, island) * 0.56;
      const perg = new THREE.Group();
      [-0.65, 0.65].forEach((px) => {
        const col = new THREE.Mesh(mats.geos.cyl8, mats.marbleMat);
        col.scale.set(0.16, 1.25, 0.16);
        col.position.set(px, 0.62, 0);
        perg.add(col);
      });
      const beam = new THREE.Mesh(mats.geos.box, mats.woodDeckMat);
      beam.scale.set(1.7, 0.12, 0.85);
      beam.position.y = 1.28;
      const vine = new THREE.Mesh(mats.geos.rock, mats.bougainvilleaMat);
      vine.scale.set(1.1, 0.38, 0.72);
      vine.position.y = 1.42;
      perg.add(beam, vine);
      perg.position.set(Math.cos(pa) * pd, surfaceY, Math.sin(pa) * pd);
      perg.rotation.y = -pa + Math.PI / 2;
      group.add(perg);
    }
  }

  // Docked fishing skiff with tiny oars tucked right inside the deepest bay/cove!
  if (island.radius >= 5.6) {
    const rb = new THREE.Group();
    const rbHull = new THREE.Mesh(mats.geos.box, mats.woodDeckMat);
    rbHull.scale.set(0.76, 0.28, 1.62);
    rbHull.position.y = 0.14;
    const rbSeat = new THREE.Mesh(mats.geos.box, mats.darkWoodMat);
    rbSeat.scale.set(0.68, 0.08, 0.28);
    rbSeat.position.y = 0.28;
    const rbMast = new THREE.Mesh(mats.geos.cyl8, mats.darkWoodMat);
    rbMast.scale.set(0.08, 0.85, 0.08);
    rbMast.position.set(0, 0.56, 0.2);
    const rbRoll = new THREE.Mesh(mats.geos.box, mats.sailClothMat);
    rbRoll.scale.set(0.6, 0.14, 0.16);
    rbRoll.position.set(0, 0.36, -0.35);
    rb.add(rbHull, rbSeat, rbMast, rbRoll);
    const bd = getIslandContourRadius(deepestBayAngle, island) + 0.75;
    rb.position.set(Math.cos(deepestBayAngle) * bd, 0.05, Math.sin(deepestBayAngle) * bd);
    rb.rotation.y = deepestBayAngle + Math.PI / 2;
    group.add(rb);
  }

  // Tiny offshore sea-stack rock pair tucked just off the island's rocky flank
  if (island.radius >= 6.8) {
    const sa = tallestCapeAngle + 0.28;
    const sd = getIslandContourRadius(sa, island) + 0.82;
    const stack = new THREE.Mesh(mats.geos.rock, mats.rockMat);
    stack.scale.set(0.65, 1.1, 0.65);
    stack.position.set(Math.cos(sa) * sd, 0.28, Math.sin(sa) * sd);
    stack.rotation.set(0.2, sa, -0.1);
    group.add(stack);
  }

  // Primary landmarks + charming mini-towns!
  const hasMiniTown =
    island.variant === 'village' ||
    island.variant === 'castle' ||
    island.variant === 'temple' ||
    (island.variant === 'lighthouse' && island.radius >= 6.8) ||
    (island.variant === 'palm' && island.radius >= 6.8);

  if (island.variant === 'lighthouse') {
    const lh = buildLighthouseTower(theme, mats);
    lh.group.position.set(0, surfaceY + (island.radius >= 7.2 ? 0.5 : 0), 0);
    group.add(lh.group);
    beams.push(lh.beam);
    if (hasMiniTown) {
      group.add(buildMiniTown(island, theme, mats, surfaceY, rng, true));
    }
  } else if (theme === 'tropical') {
    if (hasMiniTown) {
      group.add(buildMiniTown(island, theme, mats, surfaceY, rng, false));
    }
    if (island.variant === 'rock') {
      const peak = new THREE.Mesh(mats.geos.rock, mats.rockMat);
      peak.scale.set(island.radius * 0.62, island.radius * 0.72, island.radius * 0.62);
      peak.position.set(0, surfaceY + 0.65, 0);
      peak.castShadow = true;
      group.add(peak);
    }
    const chestAngle = rng() * Math.PI * 2;
    const chestD = getIslandContourRadius(chestAngle, island) * 0.56;
    const chest = buildTreasureChest(mats);
    chest.position.set(Math.cos(chestAngle) * chestD, surfaceY, Math.sin(chestAngle) * chestD);
    chest.rotation.y = rng() * Math.PI * 2;
    group.add(chest);
  } else if (theme === 'medieval') {
    if (island.variant === 'castle') {
      const castle = buildMedievalCastle(mats);
      castle.group.position.set(0, surfaceY + (island.radius >= 7.2 ? 0.45 : 0), 0);
      castle.group.scale.setScalar(island.radius >= 8.0 ? 0.96 : 0.9);
      group.add(castle.group);
      if (castle.banner) banners.push(castle.banner);
      group.add(buildMiniTown(island, theme, mats, surfaceY, rng, true));
    } else if (island.variant === 'village') {
      const wm = buildWindmill(mats);
      wm.group.position.set(0, surfaceY + (island.radius >= 7.2 ? 0.45 : 0), 0);
      wm.group.rotation.y = rng() * Math.PI;
      group.add(wm.group);
      blades.push(wm.blades);
      group.add(buildMiniTown(island, theme, mats, surfaceY, rng, true));
    } else {
      const rock = new THREE.Mesh(mats.geos.rock, mats.rockMat);
      rock.scale.set(island.radius * 0.62, island.radius * 0.85, island.radius * 0.62);
      rock.position.set(0, surfaceY + 0.9, 0);
      rock.castShadow = true;
      group.add(rock);
    }
  } else {
    if (island.variant === 'temple') {
      const temple = buildGreekTemple(mats);
      temple.position.set(0, surfaceY + (island.radius >= 7.2 ? 0.45 : 0), 0);
      temple.scale.setScalar(island.radius >= 7.8 ? 0.92 : 0.86);
      temple.rotation.y = rng() * 0.8 - 0.4;
      group.add(temple);
      group.add(buildMiniTown(island, theme, mats, surfaceY, rng, true));
    } else if (island.variant === 'village') {
      group.add(buildMiniTown(island, theme, mats, surfaceY, rng, false));
    } else {
      for (let c = 0; c < 5; c++) {
        const a = (c * Math.PI * 2) / 5;
        const h = 1.4 + rng() * 1.6;
        const col = new THREE.Mesh(mats.geos.cyl10, mats.marbleMat);
        col.scale.set(0.48, h, 0.48);
        col.position.set(Math.cos(a) * 1.6, surfaceY + h * 0.5, Math.sin(a) * 1.6);
        col.castShadow = true;
        group.add(col);
      }
    }
  }

  // Lush groves of detailed theme trees positioned strictly along the organic rim
  const treeCount =
    island.variant === 'rock' ? 4 : island.radius >= 8.2 ? 11 : island.radius >= 7.0 ? 9 : 6;
  for (let i = 0; i < treeCount; i++) {
    const a = (i * Math.PI * 2) / treeCount + rng() * 0.36;
    const dist = getIslandContourRadius(a, island) * (0.56 + rng() * 0.16);
    let tree: THREE.Group;
    if (theme === 'tropical') tree = buildPalmTree(rng, mats);
    else if (theme === 'medieval') tree = i % 2 === 0 ? buildPineTree(rng, mats) : buildOakTree(rng, mats);
    else tree = i % 2 === 0 ? buildCypressTree(rng, mats) : buildOliveTree(rng, mats);
    tree.position.set(Math.cos(a) * dist, surfaceY - 0.14, Math.sin(a) * dist);
    tree.scale.setScalar(0.84 + rng() * 0.3);
    group.add(tree);
  }

  return { group, anim: { beams, blades, banners, foamRing, foamPhase: rng() * Math.PI * 2 } };
}

// ---------------------------------------------------------------------------
// Stone Harbor Breakwater Jetty (with armor boulders & channel beacon!)
// ---------------------------------------------------------------------------

export function buildBreakwaterMesh(bw: BreakwaterDef, mats: ThemeMaterials): THREE.Group {
  const g = new THREE.Group();
  g.position.set(bw.x, 0, bw.z);
  g.rotation.y = bw.angle;

  // Sloped stone rubble base
  const base = new THREE.Mesh(mats.geos.box, mats.rockMat);
  base.scale.set(bw.width + 0.55, 0.72, bw.length + 0.4);
  base.position.y = 0.08;
  base.receiveShadow = true;
  g.add(base);

  // Dressed stone promenade deck cap
  const cap = new THREE.Mesh(mats.geos.box, mats.stoneMat);
  cap.scale.set(bw.width, 0.62, bw.length);
  cap.position.y = 0.58;
  cap.castShadow = true;
  cap.receiveShadow = true;
  g.add(cap);

  // Raised stone parapet wall along the outer side
  const parapet = new THREE.Mesh(mats.geos.box, mats.plazaMat);
  parapet.scale.set(0.32, 0.34, bw.length * 0.92);
  parapet.position.set(0, 1.02, 0);
  g.add(parapet);

  // Protective armor boulders along jetty flanks
  const boulderSteps = Math.max(3, Math.floor(bw.length / 2.0));
  for (let i = 0; i < boulderSteps; i++) {
    const t = -bw.length * 0.45 + (i / Math.max(1, boulderSteps - 1)) * bw.length * 0.9;
    [-1, 1].forEach((side) => {
      const rock = new THREE.Mesh(mats.geos.rock, mats.rockMat);
      const sc = 0.65 + ((i * 7 + (side > 0 ? 3 : 1)) % 4) * 0.14;
      rock.scale.set(sc, sc * 0.65, sc);
      rock.position.set(side * (bw.width * 0.58), 0.2, t);
      rock.rotation.set(i * 0.8, side * 1.1, 0);
      g.add(rock);
    });
  }

  // Harbor entrance beacon light tower on seaward tip (+Z end)
  const tipZ = bw.length * 0.5 - 0.55;
  const beaconMat = bw.beaconColor === 'green' ? mats.beaconGreenMat : mats.beaconRedMat;
  const post = new THREE.Mesh(mats.geos.cyl8, mats.ironMat);
  post.scale.set(0.28, 1.6, 0.28);
  post.position.set(0, 1.5, tipZ);
  g.add(post);

  const lamp = new THREE.Mesh(mats.geos.sphere8, beaconMat);
  lamp.scale.setScalar(0.56);
  lamp.position.set(0, 2.48, tipZ);
  g.add(lamp);

  const capHat = new THREE.Mesh(mats.geos.cone8, mats.ironMat);
  capHat.scale.set(0.62, 0.35, 0.62);
  capHat.position.set(0, 2.86, tipZ);
  g.add(capHat);

  // Evenly spaced wooden mooring bollards along breakwater deck
  const bollardCount = Math.max(2, Math.floor(bw.length / 3.6));
  for (let i = 0; i < bollardCount; i++) {
    const bz = -bw.length * 0.36 + (i / Math.max(1, bollardCount - 1)) * (bw.length * 0.68);
    const bollard = new THREE.Mesh(mats.geos.cyl8, mats.darkWoodMat);
    bollard.scale.set(0.22, 0.38, 0.22);
    bollard.position.set(bw.width * 0.32, 1.04, bz);
    g.add(bollard);
  }

  return g;
}

// ---------------------------------------------------------------------------
// Narrow Organic Land Bridge (Isthmus) Connecting Two Islands
// ---------------------------------------------------------------------------

export function buildIsthmusMesh(
  islandA: IslandDef,
  islandB: IslandDef,
  isthmus: IsthmusDef,
  theme: MapTheme,
  mats: ThemeMaterials,
): THREE.Group {
  const seed = islandA.shapeSeed * 31 + islandB.shapeSeed * 17 + isthmus.id.charCodeAt(0) * 13;
  const rng = mulberry32(seed);
  const g = new THREE.Group();

  const mx = (islandA.x + islandB.x) * 0.5;
  const mz = (islandA.z + islandB.z) * 0.5;
  const dx = islandB.x - islandA.x;
  const dz = islandB.z - islandA.z;
  const totalLen = Math.hypot(dx, dz);
  const yaw = Math.atan2(dx, dz); // local +Z runs from islandA toward islandB

  g.position.set(mx, 0, mz);
  g.rotation.y = yaw;

  const halfL = totalLen * 0.5;
  const halfW = isthmus.width * 0.5;
  const angAB = Math.atan2(dz, dx);
  const angBA = Math.atan2(-dz, -dx);
  const rA = getIslandContourRadius(angAB, islandA);
  const rB = getIslandContourRadius(angBA, islandB);
  const zStart = -halfL + rA * 0.72;
  const zEnd = halfL - rB * 0.72;
  const exposedSpan = Math.max(2.0, zEnd - zStart);

  // Subtle organic curve so the spit never reads like a ruler-straight causeway
  const curveAmp = Math.min(0.42, halfW * 0.28);
  const curvePhase = rng() * Math.PI * 2;
  const curveFreq = rng() > 0.5 ? 2.0 : 1.0;
  const getCenterX = (u: number) => {
    const env = Math.sin(u * Math.PI);
    return env * Math.sin(u * Math.PI * curveFreq + curvePhase) * curveAmp;
  };

  // Smooth scalloped polygon contour along the entire spit with asymmetric bays & coves
  const segs = 28;
  const leftAmpA = rng() * Math.PI * 2;
  const leftAmpB = rng() * Math.PI * 2;
  const rightAmpA = rng() * Math.PI * 2;
  const rightAmpB = rng() * Math.PI * 2;
  const sideBias = (rng() - 0.5) * 0.22;

  const makeOrganicShape = (
    extraW: number,
    waistPinch: number,
    flareEnds: number,
    lobeAmp: number,
    minW: number,
  ) => {
    const shape = new THREE.Shape();
    const leftPts: Array<[number, number]> = [];
    const rightPts: Array<[number, number]> = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const z = -halfL + u * totalLen;
      const cx = getCenterX(u);
      const env = Math.sin(u * Math.PI);
      const endFlare = Math.pow(1 - env, 2.2) * flareEnds;
      const leftNoise =
        (Math.sin(u * Math.PI * 3.0 + leftAmpA) * 0.55 +
          Math.cos(u * Math.PI * 5.0 + leftAmpB) * 0.35 +
          Math.sin(u * Math.PI * 7.0 + seed * 0.4) * 0.2) *
        lobeAmp;
      const rightNoise =
        (Math.sin(u * Math.PI * 3.2 + rightAmpA) * 0.55 +
          Math.cos(u * Math.PI * 5.4 + rightAmpB) * 0.35 +
          Math.sin(u * Math.PI * 7.6 - seed * 0.3) * 0.2) *
        lobeAmp;

      const wL = Math.max(minW, halfW + extraW + endFlare - env * waistPinch + leftNoise - sideBias * env);
      const wR = Math.max(minW, halfW + extraW + endFlare - env * waistPinch + rightNoise + sideBias * env);
      leftPts.push([cx - wL, z]);
      rightPts.push([cx + wR, z]);
    }
    shape.moveTo(leftPts[0][0], -leftPts[0][1]);
    for (let i = 1; i <= segs; i++) shape.lineTo(leftPts[i][0], -leftPts[i][1]);
    for (let i = segs; i >= 0; i--) shape.lineTo(rightPts[i][0], -rightPts[i][1]);
    shape.closePath();
    return shape;
  };

  // Helper to build a softly contoured mini-island mound (matches buildIslandMesh silhouette!)
  const makeContouredMound = (
    topR: number,
    botR: number,
    height: number,
    lobeSeed: number,
    mat: THREE.Material,
  ) => {
    const geo = new THREE.CylinderGeometry(topR, botR, height, 20);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const d = Math.hypot(vx, vz);
      if (d < 0.001) continue;
      const a = Math.atan2(vz, vx);
      const f =
        1 +
        Math.sin(a * 2 + lobeSeed) * 0.16 +
        Math.cos(a * 3 - lobeSeed * 1.2) * 0.11 +
        Math.sin(a * 5 + lobeSeed * 0.7) * 0.06;
      pos.setX(i, vx * f);
      pos.setZ(i, vz * f);
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    return mesh;
  };

  // 1. Wide organic turquoise shoal water halo
  const shoalGeo = new THREE.ShapeGeometry(makeOrganicShape(1.65, 0.2, 2.2, 0.72, 1.3));
  const shoal = new THREE.Mesh(shoalGeo, mats.shoalMat);
  shoal.rotation.x = -Math.PI / 2;
  shoal.position.y = -0.17;
  g.add(shoal);

  // 2. Scalloped white shoreline foam contour
  const foamGeo = new THREE.ShapeGeometry(makeOrganicShape(0.68, 0.14, 1.35, 0.56, 0.95));
  const foam = new THREE.Mesh(
    foamGeo,
    new THREE.MeshBasicMaterial({
      color: 0xe6faff,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  foam.rotation.x = -Math.PI / 2;
  foam.position.y = 0.06;
  g.add(foam);

  // 3. Flat organic wet-sand rock base ribbon (no sharp vertical bridge walls)
  const ledgeGeo = new THREE.ShapeGeometry(makeOrganicShape(0.4, 0.16, 1.15, 0.52, 0.78));
  const ledge = new THREE.Mesh(ledgeGeo, mats.rockMat);
  ledge.rotation.x = -Math.PI / 2;
  ledge.position.y = 0.09;
  ledge.receiveShadow = true;
  g.add(ledge);

  // 4. Flat scalloped sandy spit sheet seamlessly fusing both island beaches
  const sandSheetGeo = new THREE.ShapeGeometry(makeOrganicShape(0.08, 0.22, 1.1, 0.48, 0.62));
  const sandSheet = new THREE.Mesh(sandSheetGeo, mats.sandMat);
  sandSheet.rotation.x = -Math.PI / 2;
  sandSheet.position.y = 0.24;
  sandSheet.receiveShadow = true;
  g.add(sandSheet);

  // 5. Chain of overlapping sloped sandy beach mounds matching the islands' tapered shores!
  const beachLobeCount = Math.max(5, Math.ceil(exposedSpan / 1.55) + 2);
  for (let i = 0; i < beachLobeCount; i++) {
    const t = i / (beachLobeCount - 1);
    const z = zStart - 0.6 + t * (exposedSpan + 1.2);
    const u = (z + halfL) / totalLen;
    const cx = getCenterX(u) + (rng() - 0.5) * 0.42;
    const endBoost = Math.pow(Math.abs(t * 2 - 1), 1.6) * 0.75;
    const baseR = halfW * (0.72 + rng() * 0.34) + endBoost;
    const moundH = 0.72 + rng() * 0.28 + endBoost * 0.25;
    const mound = makeContouredMound(baseR * 0.72, baseR * 1.08, moundH, seed + i * 2.13, mats.sandMat);
    mound.position.set(cx, 0.06 + moundH * 0.35, z);
    mound.scale.set(0.95 + rng() * 0.22, 1, 1.12 + rng() * 0.32);
    mound.rotation.y = rng() * Math.PI * 2;
    g.add(mound);
  }

  // 6. Irregular grassy knolls rising on the flanks and flaring smoothly into both islands
  //    (dips lower near the narrowest center like a genuine coastal tombolo / sandbar!)
  const grassLobeCount = Math.max(4, Math.ceil(exposedSpan / 2.2) + 2);
  for (let i = 0; i < grassLobeCount; i++) {
    const t = i / (grassLobeCount - 1);
    const z = zStart - 0.4 + t * (exposedSpan + 0.8);
    const u = (z + halfL) / totalLen;
    const distFromMid = Math.abs(t * 2 - 1); // 0 in middle, 1 at island joins
    // Occasionally leave a sandy gap/saddle near the very center for natural realism
    if (distFromMid < 0.2 && rng() > 0.45) continue;

    const cx = getCenterX(u) + (rng() - 0.5) * 0.36;
    const topR = halfW * (0.42 + distFromMid * 0.36 + rng() * 0.2);
    const botR = topR * (1.28 + rng() * 0.14);
    const hillH = 0.85 + distFromMid * 1.1 + rng() * 0.42;
    const knoll = makeContouredMound(topR, botR, hillH, seed + 50 + i * 3.17, mats.grassMat);
    knoll.position.set(cx, 0.32 + hillH * 0.38, z);
    knoll.scale.set(0.9 + rng() * 0.25, 1, 1.05 + rng() * 0.35);
    knoll.rotation.y = rng() * Math.PI * 2;
    knoll.castShadow = true;
    g.add(knoll);
  }

  // 7. Natural asymmetric shoreline boulders & sea pebbles (no straight rows!)
  const rockCount = Math.max(6, Math.floor(exposedSpan / 1.15));
  for (let i = 0; i < rockCount; i++) {
    const t = rng();
    const z = zStart + 0.4 + t * Math.max(0.5, exposedSpan - 0.8);
    const u = (z + halfL) / totalLen;
    const side = rng() > 0.5 ? 1 : -1;
    const outDist = halfW * (0.55 + rng() * 0.56);
    const rock = new THREE.Mesh(mats.geos.rock, mats.rockMat);
    const sc = 0.35 + rng() * 0.52;
    rock.scale.set(sc * (0.95 + rng() * 0.45), sc * (0.48 + rng() * 0.38), sc * (0.8 + rng() * 0.4));
    rock.position.set(getCenterX(u) + side * outDist, 0.28 + rng() * 0.24, z);
    rock.rotation.set(rng() * 1.4, rng() * Math.PI * 2, rng() * 0.8);
    rock.castShadow = true;
    g.add(rock);
  }

  // 8. Natural coastal vegetation clusters matching each map theme
  const shrubMat =
    theme === 'tropical'
      ? mats.palmLeafMat
      : theme === 'medieval'
        ? mats.pineLeafMat
        : mats.oliveLeafMat;
  const altShrubMat =
    theme === 'tropical'
      ? mats.oakLightMat
      : theme === 'medieval'
        ? mats.oakLeafMat
        : mats.cypressLeafMat;

  const bushCount = Math.max(4, Math.floor(exposedSpan / 1.65));
  for (let i = 0; i < bushCount; i++) {
    const t = 0.1 + rng() * 0.8;
    const z = zStart + t * exposedSpan;
    const u = (z + halfL) / totalLen;
    const cx = getCenterX(u) + (rng() - 0.5) * halfW * 0.72;
    const distFromMid = Math.abs(t * 2 - 1);
    const baseY = 0.88 + distFromMid * 0.46;

    const bush = new THREE.Mesh(mats.geos.rock, i % 2 === 0 ? shrubMat : altShrubMat);
    const sc = 0.32 + rng() * 0.3;
    bush.scale.set(sc * (1.1 + rng() * 0.3), sc * (0.72 + rng() * 0.32), sc * (1.0 + rng() * 0.3));
    bush.position.set(cx, baseY, z);
    bush.rotation.set(rng() * 0.4, rng() * Math.PI * 2, rng() * 0.4);
    bush.castShadow = true;
    g.add(bush);

    if (theme === 'tropical' && rng() > 0.45) {
      const coral = new THREE.Mesh(mats.geos.rock, mats.coralMats[i % mats.coralMats.length]);
      coral.scale.set(0.24, 0.12, 0.24);
      coral.position.set(
        getCenterX(u) + (rng() > 0.5 ? 1 : -1) * (halfW * (0.78 + rng() * 0.2)),
        0.52,
        z + (rng() - 0.5) * 0.4,
      );
      g.add(coral);
    } else if (theme === 'greek' && rng() > 0.4) {
      const blossom = new THREE.Mesh(mats.geos.sphere8, mats.bougainvilleaMat);
      blossom.scale.setScalar(0.18 + rng() * 0.08);
      blossom.position.set(cx + (rng() - 0.5) * 0.25, baseY + sc * 0.72, z);
      g.add(blossom);
    }
  }

  // 9. One or two tiny crooked coastal trees nestled on the wider ends (purely natural silhouette!)
  [0.14, 0.86].forEach((endT, idx) => {
    if (exposedSpan < 6.0 && idx === 1) return;
    const z = zStart + endT * exposedSpan;
    const u = (z + halfL) / totalLen;
    const tx = getCenterX(u) + (idx === 0 ? -1 : 1) * (halfW * 0.26);
    const tree =
      theme === 'tropical'
        ? buildPalmTree(rng, mats)
        : theme === 'medieval'
          ? buildPineTree(rng, mats)
          : idx === 0
            ? buildCypressTree(rng, mats)
            : buildOliveTree(rng, mats);
    tree.position.set(tx, 1.18, z);
    tree.scale.setScalar(theme === 'greek' && idx === 1 ? 0.62 : 0.72);
    g.add(tree);
  });

  // 10. Small driftwood log (tropical) or mossy stone outcrop (medieval/greek) near shoreline
  const midU = ((zStart + zEnd) * 0.5 + halfL) / totalLen;
  if (theme === 'tropical') {
    const log = new THREE.Mesh(mats.geos.cyl8, mats.darkWoodMat);
    log.scale.set(0.12, 1.25, 0.12);
    log.position.set(getCenterX(midU) + (rng() > 0.5 ? 1 : -1) * halfW * 0.45, 0.66, (zStart + zEnd) * 0.5);
    log.rotation.set(Math.PI / 2 - 0.1, rng() * Math.PI, 0.12);
    g.add(log);
  } else {
    const outcrop = new THREE.Mesh(mats.geos.rock, mats.rockMat);
    outcrop.scale.set(0.72, 0.58, 0.62);
    outcrop.position.set(getCenterX(midU) + (rng() > 0.5 ? 1 : -1) * halfW * 0.42, 0.74, (zStart + zEnd) * 0.5);
    outcrop.rotation.set(0.25, rng() * Math.PI, 0.18);
    outcrop.castShadow = true;
    g.add(outcrop);
  }

  return g;
}

// ---------------------------------------------------------------------------
// Port Harbor Pier + Bell + Cleats + Ropes + Per-Player Visit Lanterns
// ---------------------------------------------------------------------------

export interface PortRig {
  id: string;
  group: THREE.Group;
  ringMesh: THREE.Mesh;
  innerGlow: THREE.Mesh;
  badge: THREE.Sprite;
  badgeStateKey: string;
  beaconMesh: THREE.Mesh;
  visitLanterns: THREE.Mesh[];
  index: number;
  dispose: () => void;
}

export function buildPortRig(
  port: PortDef,
  index: number,
  mats: ThemeMaterials,
  parentIsland?: IslandDef,
): PortRig {
  const group = new THREE.Group();
  group.position.set(port.x, 0, port.z);

  const pierGroup = new THREE.Group();
  const pierFrontZ = 0.7;
  let pierYaw = port.pierAngle;
  let pierBackZ = -3.9;

  if (parentIsland) {
    const dx = port.x - parentIsland.x;
    const dz = port.z - parentIsland.z;
    const distToCenter = Math.hypot(dx, dz);
    if (distToCenter > 0.1) {
      pierYaw = Math.atan2(dx, dz);
      const shoreAngle = Math.atan2(dz, dx);
      const shoreR = getIslandContourRadius(shoreAngle, parentIsland);
      // Anchor deck securely inside the island's sculpted shoreline so it never floats
      const anchorBackDist = distToCenter - shoreR * 0.72;
      pierBackZ = -Math.max(3.9, anchorBackDist);
    }
  }

  const pierLen = pierFrontZ - pierBackZ;
  pierGroup.rotation.y = pierYaw;

  const deck = new THREE.Mesh(mats.geos.box, mats.woodDeckMat);
  deck.scale.set(1.85, 0.24, pierLen);
  deck.position.set(0, 0.48, pierBackZ + pierLen * 0.5);
  deck.receiveShadow = true;
  pierGroup.add(deck);

  // Subtle cross-beams beneath deck along the full span
  const beamCount = Math.max(2, Math.floor(pierLen / 2.2));
  for (let i = 0; i < beamCount; i++) {
    const bz = pierBackZ + 0.55 + (i / Math.max(1, beamCount - 1)) * (pierLen - 0.9);
    const beam = new THREE.Mesh(mats.geos.box, mats.darkWoodMat);
    beam.scale.set(1.98, 0.14, 0.18);
    beam.position.set(0, 0.34, bz);
    pierGroup.add(beam);
  }

  // Evenly spaced wooden pilings & sagging mooring ropes reaching all the way to shore
  const postStartZ = pierBackZ + 0.55;
  const postEndZ = 0.25;
  const postSpan = postEndZ - postStartZ;
  const postSteps = Math.max(2, Math.round(postSpan / 1.85));
  const postZs: number[] = [];
  for (let s = 0; s <= postSteps; s++) {
    postZs.push(postStartZ + (s / postSteps) * postSpan);
  }

  [-0.78, 0.78].forEach((px) => {
    for (let s = 0; s < postZs.length; s++) {
      const pz = postZs[s];
      const post = new THREE.Mesh(mats.geos.pierPost, mats.darkWoodMat);
      post.position.set(px, 0.42, pz);
      pierGroup.add(post);

      if (s < postZs.length - 1) {
        const nextZ = postZs[s + 1];
        const rope = new THREE.CatmullRomCurve3([
          new THREE.Vector3(px, 0.92, pz),
          new THREE.Vector3(px, 0.74, (pz + nextZ) * 0.5),
          new THREE.Vector3(px, 0.92, nextZ),
        ]);
        pierGroup.add(new THREE.Mesh(new THREE.TubeGeometry(rope, 5, 0.032, 4, false), mats.ropeMat));
      }
    }
  });

  // Iron mooring T-cleats at pier tip
  [-0.55, 0.55].forEach((cx) => {
    const cleat = new THREE.Mesh(mats.geos.box, mats.ironMat);
    cleat.scale.set(0.28, 0.08, 0.1);
    cleat.position.set(cx, 0.65, 0.42);
    pierGroup.add(cleat);
  });

  // Golden harbor bell suspended under timber A-frame
  const bellPostL = new THREE.Mesh(mats.geos.cyl8, mats.darkWoodMat);
  bellPostL.scale.set(0.1, 1.35, 0.1);
  bellPostL.position.set(-0.78, 1.25, -0.5);
  const bellBar = new THREE.Mesh(mats.geos.box, mats.darkWoodMat);
  bellBar.scale.set(0.42, 0.08, 0.08);
  bellBar.position.set(-0.62, 1.88, -0.5);
  const bell = new THREE.Mesh(mats.geos.cone8, mats.goldMat);
  bell.scale.set(0.32, 0.3, 0.32);
  bell.position.set(-0.5, 1.66, -0.5);
  pierGroup.add(bellPostL, bellBar, bell);

  const pierBarrel = new THREE.Mesh(mats.geos.barrel, mats.darkWoodMat);
  pierBarrel.position.set(-0.5, 0.82, -2.55);
  pierGroup.add(pierBarrel);

  const awningRoof = new THREE.Mesh(
    mats.geos.box,
    index % 2 === 0 ? mats.awningRedMat : mats.awningBlueMat,
  );
  awningRoof.scale.set(1.15, 0.08, 1.05);
  awningRoof.position.set(0.15, 1.65, -2.4);
  awningRoof.rotation.z = -0.14;
  pierGroup.add(awningRoof);

  const lanternPost = new THREE.Mesh(mats.geos.cyl8, mats.darkWoodMat);
  lanternPost.scale.set(0.12, 1.9, 0.12);
  lanternPost.position.set(0.78, 1.4, 0.25);
  pierGroup.add(lanternPost);
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const beaconMesh = new THREE.Mesh(mats.geos.sphere8, beaconMat);
  beaconMesh.scale.setScalar(0.48);
  beaconMesh.position.set(0.78, 2.42, 0.25);
  pierGroup.add(beaconMesh);

  const visitLanterns: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const lMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.35,
    });
    const orb = new THREE.Mesh(mats.geos.sphere8, lMat);
    orb.scale.setScalar(0.32);
    orb.position.set(-0.78 + i * 0.28, 0.72, 0.65);
    orb.visible = false;
    pierGroup.add(orb);
    visitLanterns.push(orb);
  }
  group.add(pierGroup);

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ringMesh = new THREE.Mesh(
    new THREE.RingGeometry(port.captureRadius - 0.55, port.captureRadius, 32),
    ringMat,
  );
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.14;
  group.add(ringMesh);

  const innerGlowMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const innerGlow = new THREE.Mesh(new THREE.CircleGeometry(port.captureRadius - 0.55, 32), innerGlowMat);
  innerGlow.rotation.x = -Math.PI / 2;
  innerGlow.position.y = 0.12;
  group.add(innerGlow);

  const badgeTex = createPortBadgeTexture(index, false, false);
  const badgeMat = new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthTest: false });
  const badge = new THREE.Sprite(badgeMat);
  badge.scale.set(2.8, 2.8, 1);
  badge.position.set(0, 3.6, 0);
  badge.renderOrder = 18;
  group.add(badge);

  const dispose = () => {
    badgeMat.map?.dispose();
    badgeMat.dispose();
    ringMat.dispose();
    innerGlowMat.dispose();
    beaconMat.dispose();
    ringMesh.geometry.dispose();
    innerGlow.geometry.dispose();
    visitLanterns.forEach((l) => (l.material as THREE.Material).dispose());
  };

  return {
    id: port.id,
    group,
    ringMesh,
    innerGlow,
    badge,
    badgeStateKey: 'unvisited|false',
    beaconMesh,
    visitLanterns,
    index,
    dispose,
  };
}

export function buildBoostBuoy(boost: BoostDef): THREE.Group {
  const g = new THREE.Group();
  g.position.set(boost.x, 0.12, boost.z);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(boost.radius * 0.45, 0.24, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x0284c7, emissiveIntensity: 0.45, roughness: 0.35 }),
  );
  ring.rotation.x = Math.PI / 2;
  g.add(ring);

  const spinner = new THREE.Group();
  spinner.name = 'spinner';
  const finMat = new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 0.65, roughness: 0.25 });
  const finGeo = new THREE.ConeGeometry(0.45, 1.35, 4);
  for (let i = 0; i < 3; i++) {
    const fin = new THREE.Mesh(finGeo, finMat);
    const a = (i * Math.PI * 2) / 3;
    fin.position.set(Math.cos(a) * 1.15, 0.55, Math.sin(a) * 1.15);
    fin.rotation.y = -a;
    fin.rotation.z = -Math.PI / 2;
    spinner.add(fin);
  }
  g.add(spinner);
  return g;
}

export function buildWhirlpoolMesh(wp: WhirlpoolDef, mats: ThemeMaterials): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(wp.radius * 2.2, wp.radius * 2.2),
    new THREE.MeshBasicMaterial({ map: mats.whirlpoolTex, transparent: true, opacity: 0.86, depthWrite: false }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(wp.x, 0.1, wp.z);
  return mesh;
}

export function buildMerchantRaft(mats: ThemeMaterials): THREE.Group {
  const g = new THREE.Group();
  for (let i = -2; i <= 2; i++) {
    const log = new THREE.Mesh(mats.geos.cyl8, mats.darkWoodMat);
    log.scale.set(0.56, 3.6, 0.56);
    log.rotation.x = Math.PI / 2;
    log.position.set(i * 0.52, 0.12, 0);
    g.add(log);
  }
  const deck = new THREE.Mesh(mats.geos.box, mats.woodDeckMat);
  deck.scale.set(2.6, 0.18, 2.8);
  deck.position.y = 0.34;
  g.add(deck);
  const crate = new THREE.Mesh(mats.geos.box, mats.woodDeckMat);
  crate.scale.set(0.95, 0.8, 0.95);
  crate.position.set(-0.4, 0.82, -0.35);
  crate.castShadow = true;
  g.add(crate);
  const awning = new THREE.Mesh(mats.geos.cone8, mats.awningRedMat);
  awning.scale.set(2.9, 0.92, 2.9);
  awning.position.set(0.15, 1.8, 0.2);
  awning.castShadow = true;
  g.add(awning);
  const pole = new THREE.Mesh(mats.geos.cyl8, mats.darkWoodMat);
  pole.scale.set(0.12, 1.6, 0.12);
  pole.position.set(0.15, 1.0, 0.2);
  g.add(pole);
  return g;
}

export function buildSeagull(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const wingGeo = new THREE.PlaneGeometry(0.95, 0.28);
  const leftW = new THREE.Mesh(wingGeo, mat);
  leftW.position.x = -0.45;
  leftW.name = 'leftW';
  const rightW = new THREE.Mesh(wingGeo, mat);
  rightW.position.x = 0.45;
  rightW.name = 'rightW';
  g.add(leftW, rightW);
  return g;
}

export function buildCloud(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  const blobs: Array<[number, number, number, number]> = [
    [0, 0, 0, 2.2],
    [-1.8, -0.3, 0.3, 1.55],
    [1.9, -0.25, -0.2, 1.65],
    [0.5, 0.55, 0.4, 1.4],
  ];
  for (const [x, y, z, r] of blobs) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat);
    m.position.set(x, y, z);
    m.scale.y = 0.65;
    g.add(m);
  }
  return g;
}

export function buildDolphin(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3b82a6, roughness: 0.25, metalness: 0.15 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.35 });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.1, 6, 8), bodyMat);
  torso.rotation.x = Math.PI / 2;
  g.add(torso);
  const belly = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.95), bellyMat);
  belly.position.y = -0.18;
  g.add(belly);
  const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.45, 5), bodyMat);
  dorsal.position.set(0, 0.32, -0.05);
  dorsal.rotation.x = -0.35;
  g.add(dorsal);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.08, 0.32), bodyMat);
  tail.position.set(0, 0, -0.85);
  g.add(tail);
  return g;
}

export function buildDistantArchipelago(theme: MapTheme): THREE.Group {
  const g = new THREE.Group();
  const color = theme === 'tropical' ? 0x4b938c : theme === 'medieval' ? 0x5c7280 : 0x6b93b8;
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.95, metalness: 0 });
  const peaks: Array<[number, number, number, number]> = [
    [-86, -68, 15, 11],
    [-42, -78, 19, 13],
    [14, -84, 16, 10],
    [68, -74, 21, 14],
    [98, -32, 14, 9],
    [-98, -18, 13, 8],
  ];
  for (const [x, z, r, h] of peaks) {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(r, h, 8), mat);
    hill.position.set(x, h * 0.42 - 1.5, z);
    g.add(hill);
  }
  return g;
}
