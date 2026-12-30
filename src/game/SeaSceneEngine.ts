import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { LevelDef, MapTheme, RoomEvent, RoomSnapshot } from '../../shared/gameTypes';
import {
  buildBoostBuoy,
  buildBreakwaterMesh,
  buildCloud,
  buildDistantArchipelago,
  buildDolphin,
  buildIslandMesh,
  buildIsthmusMesh,
  buildMerchantRaft,
  buildPortRig,
  buildSeagull,
  buildShipRig,
  buildWhirlpoolMesh,
  createThemeMaterials,
  type IslandAnimHandle,
  type PortRig,
  type ShipRig,
  type ThemeMaterials,
} from './models';
import {
  createCompassRoseTexture,
  createNameplateTexture,
  createPortBadgeTexture,
  createSoftCircleTexture,
  setTextureMaxAnisotropy,
} from './textures';

const MAX_WAKE = 160;
const MAX_CONFETTI = 180;
const WHITECAP_COUNT = 44;

interface WakeSlot {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  baseScale: number;
}

interface ConfettiSlot {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  colorHex: number;
}

interface WhitecapItem {
  x: number;
  z: number;
  phase: number;
  speed: number;
  scale: number;
}

interface ThemePalette {
  sky: number;
  fog: number;
  water: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
}

const THEME_PALETTES: Record<MapTheme, ThemePalette> = {
  tropical: {
    sky: 0x67c7f0,
    fog: 0x89d6f4,
    water: 0x0ea5c6,
    sunColor: 0xfff4d6,
    sunIntensity: 2.35,
    hemiSky: 0xb7ecff,
    hemiGround: 0x1b7a8c,
    hemiIntensity: 1.05,
  },
  medieval: {
    sky: 0x8cb4cc,
    fog: 0xa4c3d6,
    water: 0x1e667e,
    sunColor: 0xffdeb0,
    sunIntensity: 2.15,
    hemiSky: 0xc2d8eb,
    hemiGround: 0x3b4d54,
    hemiIntensity: 0.98,
  },
  greek: {
    sky: 0x4aa3eb,
    fog: 0x79bdf2,
    water: 0x0f68bf,
    sunColor: 0xfff1cc,
    sunIntensity: 2.45,
    hemiSky: 0xc2e2ff,
    hemiGround: 0x265985,
    hemiIntensity: 1.02,
  },
};

// Pre-allocated zero-GC scratch helpers
const _dummy = new THREE.Object3D();
const _zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
const _tmpColor = new THREE.Color();
const _confettiColors = [0xfbbf24, 0x34d399, 0xf43f5e, 0x38bdf8, 0xfef08a, 0xa78bfa];

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class SeaSceneEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private disposed = false;
  private frameId = 0;
  private lastTime = 0;
  private elapsedSec = 0;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private waterMesh: THREE.Mesh;
  private waterUniforms = { uTime: { value: 0 } };
  private waterMat: THREE.MeshStandardMaterial;
  private compassMesh: THREE.Mesh;
  private compassTex: THREE.CanvasTexture;

  private levelGroup = new THREE.Group();
  private shipsGroup = new THREE.Group();
  private skyLifeGroup = new THREE.Group();

  private currentLevel: LevelDef | null = null;
  private themeMats: ThemeMaterials | null = null;
  private islandAnims: IslandAnimHandle[] = [];
  private portRigs: PortRig[] = [];
  private boostBuoys: THREE.Group[] = [];
  private whirlpools: THREE.Mesh[] = [];
  private raftMeshes = new Map<string, THREE.Group>();
  private shipRigs = new Map<string, ShipRig>();
  private shipTargets = new Map<
    string,
    { x: number; z: number; angle: number; roll: number; speed: number; boost: number }
  >();

  // High-performance InstancedMesh pools (zero GC, 3 draw calls total!)
  private wakeTex: THREE.CanvasTexture;
  private wakeInstanced: THREE.InstancedMesh;
  private wakeSlots: WakeSlot[] = [];
  private wakeCursor = 0;

  private confettiInstanced: THREE.InstancedMesh;
  private confettiSlots: ConfettiSlot[] = [];
  private confettiCursor = 0;

  private whitecapInstanced: THREE.InstancedMesh;
  private whitecaps: WhitecapItem[] = [];

  private wakeSpawnTimers = new Map<string, number>();

  private seagulls: Array<{
    group: THREE.Group;
    cx: number;
    cz: number;
    r: number;
    speed: number;
    phase: number;
    y: number;
  }> = [];
  private clouds: Array<{ group: THREE.Group; speed: number; baseZ: number }> = [];
  private dolphins: Array<{
    group: THREE.Group;
    cx: number;
    cz: number;
    r: number;
    speed: number;
    phase: number;
  }> = [];

  private latestSnapshot: RoomSnapshot | null = null;
  private onContextLostCb?: () => void;
  private onContextRestoredCb?: () => void;

  private readonly _camTargetPos = new THREE.Vector3(0, 48, 48);
  private readonly _camLook = new THREE.Vector3(0, 0, -2);

  constructor(
    container: HTMLElement,
    opts?: { onContextLost?: () => void; onContextRestored?: () => void },
  ) {
    this.container = container;
    this.onContextLostCb = opts?.onContextLost;
    this.onContextRestoredCb = opts?.onContextRestored;
    this.isSoftwareGl = detectSoftwareGl();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(THEME_PALETTES.tropical.sky);
    this.scene.fog = new THREE.Fog(THEME_PALETTES.tropical.fog, 95, 220);

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.5, 420);
    this.camera.position.set(0, 50, 52);
    this.camera.lookAt(0, 0, -2);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.75));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(w, h);
    container.appendChild(this.renderer.domElement);

    setTextureMaxAnisotropy(this.renderer.capabilities.getMaxAnisotropy());

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.hemiLight = new THREE.HemisphereLight(
      THEME_PALETTES.tropical.hemiSky,
      THEME_PALETTES.tropical.hemiGround,
      THEME_PALETTES.tropical.hemiIntensity,
    );
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(
      THEME_PALETTES.tropical.sunColor,
      THEME_PALETTES.tropical.sunIntensity,
    );
    this.sunLight.position.set(38, 62, 34);
    this.sunLight.castShadow = !this.isSoftwareGl;
    // Crisp 1024 shadow map with tight bounds -> ~2.5x lower GPU cost than 2048!
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 165;
    const d = 58;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0006;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);

    const rim = new THREE.DirectionalLight(0xbbe7ff, 0.42);
    rim.position.set(-45, 28, -42);
    this.scene.add(rim);

    // Animated PBR ocean surface extending smoothly to horizon
    const waterSegs = this.isSoftwareGl ? 32 : 56;
    const waterGeo = new THREE.PlaneGeometry(420, 420, waterSegs, waterSegs);
    waterGeo.rotateX(-Math.PI / 2);
    this.waterMat = new THREE.MeshStandardMaterial({
      color: THEME_PALETTES.tropical.water,
      roughness: 0.24,
      metalness: 0.14,
      envMapIntensity: 0.9,
    });
    this.waterMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.waterUniforms.uTime;
      shader.vertexShader = `uniform float uTime;\nvarying float vWaveH;\n` + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float w1 = sin(transformed.x * 0.11 + uTime * 1.15) * 0.22;
         float w2 = cos(transformed.z * 0.14 + uTime * 0.92) * 0.18;
         float w3 = sin((transformed.x + transformed.z) * 0.08 - uTime * 1.35) * 0.12;
         float wh = w1 + w2 + w3;
         transformed.y += wh;
         vWaveH = wh;`,
      );
      shader.fragmentShader = `varying float vWaveH;\n` + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         float crest = smoothstep(0.22, 0.50, vWaveH);
         diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.97, 1.0), crest * 0.34);`,
      );
    };
    this.waterMesh = new THREE.Mesh(waterGeo, this.waterMat);
    this.waterMesh.receiveShadow = true;
    this.scene.add(this.waterMesh);

    // Subtle etched golden nautical compass rose floating right under the bay surface
    this.compassTex = createCompassRoseTexture();
    const compassGeo = new THREE.PlaneGeometry(34, 34);
    compassGeo.rotateX(-Math.PI / 2);
    this.compassMesh = new THREE.Mesh(
      compassGeo,
      new THREE.MeshBasicMaterial({
        map: this.compassTex,
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    this.compassMesh.position.set(0, 0.18, 4);
    this.scene.add(this.compassMesh);

    // Initialize InstancedMesh Wake Foam Pool (1 draw call for up to 160 ripples!)
    this.wakeTex = createSoftCircleTexture('rgba(240, 252, 255, 0.72)');
    const wakeGeo = new THREE.PlaneGeometry(1.25, 1.25);
    wakeGeo.rotateX(-Math.PI / 2);
    this.wakeInstanced = new THREE.InstancedMesh(
      wakeGeo,
      new THREE.MeshBasicMaterial({
        map: this.wakeTex,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      }),
      MAX_WAKE,
    );
    this.wakeInstanced.frustumCulled = false;
    for (let i = 0; i < MAX_WAKE; i++) {
      this.wakeInstanced.setMatrixAt(i, _zeroMatrix);
      this.wakeSlots.push({ active: false, life: 0, maxLife: 0.6, x: 0, y: 0.12, z: 0, vx: 0, vz: 0, baseScale: 1 });
    }
    this.wakeInstanced.instanceMatrix.needsUpdate = true;
    this.scene.add(this.wakeInstanced);

    // Initialize InstancedMesh Confetti Pool (1 draw call for up to 180 confetti pieces!)
    const confGeo = new THREE.BoxGeometry(0.45, 0.45, 0.12);
    this.confettiInstanced = new THREE.InstancedMesh(
      confGeo,
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
      MAX_CONFETTI,
    );
    this.confettiInstanced.frustumCulled = false;
    for (let i = 0; i < MAX_CONFETTI; i++) {
      this.confettiInstanced.setMatrixAt(i, _zeroMatrix);
      _tmpColor.setHex(_confettiColors[i % _confettiColors.length]);
      this.confettiInstanced.setColorAt(i, _tmpColor);
      this.confettiSlots.push({
        active: false,
        life: 0,
        maxLife: 1,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        colorHex: _confettiColors[i % _confettiColors.length],
      });
    }
    this.confettiInstanced.instanceMatrix.needsUpdate = true;
    if (this.confettiInstanced.instanceColor) this.confettiInstanced.instanceColor.needsUpdate = true;
    this.scene.add(this.confettiInstanced);

    // Initialize InstancedMesh Ocean Whitecap Sparkles (1 draw call!)
    const capGeo = new THREE.PlaneGeometry(2.2, 0.34);
    capGeo.rotateX(-Math.PI / 2);
    this.whitecapInstanced = new THREE.InstancedMesh(
      capGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
      WHITECAP_COUNT,
    );
    this.whitecapInstanced.frustumCulled = false;
    for (let i = 0; i < WHITECAP_COUNT; i++) {
      const a = (i * 2.39996) % (Math.PI * 2);
      const r = 12 + ((i * 19.7) % 58);
      this.whitecaps.push({
        x: Math.cos(a) * r,
        z: Math.sin(a) * r * 0.65,
        phase: i * 0.85,
        speed: 0.65 + (i % 5) * 0.14,
        scale: 0.6 + (i % 4) * 0.32,
      });
    }
    this.scene.add(this.whitecapInstanced);

    this.scene.add(this.levelGroup);
    this.scene.add(this.shipsGroup);
    this.scene.add(this.skyLifeGroup);

    this.initSkyLife();

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored, false);
    window.addEventListener('resize', this.handleResize);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTime = performance.now();
    this.startLoop();
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.onContextLostCb?.();
  };

  private handleContextRestored = () => {
    this.onContextRestoredCb?.();
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.currentLevel) this.updateCameraFraming(this.currentLevel);
  };

  private initSkyLife() {
    for (let i = 0; i < 6; i++) {
      const g = buildSeagull();
      const cx = (i - 2.5) * 14;
      const cz = i % 2 === 0 ? -10 : 8;
      const y = 11 + (i % 3) * 2.5;
      g.position.set(cx, y, cz);
      this.skyLifeGroup.add(g);
      this.seagulls.push({ group: g, cx, cz, r: 7 + (i % 3) * 3.5, speed: 0.45 + (i % 2) * 0.16, phase: i * 1.3, y });
    }

    for (let i = 0; i < 5; i++) {
      const c = buildCloud();
      const baseZ = -48 - (i % 2) * 14;
      c.position.set(-70 + i * 36, 19 + (i % 3) * 3, baseZ);
      c.scale.setScalar(1.3 + (i % 2) * 0.45);
      this.skyLifeGroup.add(c);
      this.clouds.push({ group: c, speed: 1.4 + (i % 3) * 0.4, baseZ });
    }

    const dSpecs = [
      { cx: -26, cz: 22, r: 6.5, speed: 0.72, phase: 0 },
      { cx: 28, cz: 20, r: 7.2, speed: 0.64, phase: 2.1 },
    ];
    for (const ds of dSpecs) {
      const dGroup = buildDolphin();
      this.skyLifeGroup.add(dGroup);
      this.dolphins.push({ group: dGroup, ...ds });
    }
  }

  private applyTheme(theme: MapTheme) {
    const pal = THEME_PALETTES[theme];
    (this.scene.background as THREE.Color).setHex(pal.sky);
    (this.scene.fog as THREE.Fog).color.setHex(pal.fog);
    this.waterMat.color.setHex(pal.water);
    this.sunLight.color.setHex(pal.sunColor);
    this.sunLight.intensity = pal.sunIntensity;
    this.hemiLight.color.setHex(pal.hemiSky);
    this.hemiLight.groundColor.setHex(pal.hemiGround);
    this.hemiLight.intensity = pal.hemiIntensity;
  }

  private updateCameraFraming(level: LevelDef) {
    const aspect = this.camera.aspect;
    const baseDist = aspect < 1.35 ? 1.28 : aspect < 1.6 ? 1.1 : 1.0;
    const span = Math.max(level.worldHalfW * 0.96, level.worldHalfH * 1.48);
    this._camTargetPos.set(0, span * 0.94 * baseDist, span * 0.98 * baseDist);
    this._camLook.set(0, -1, 1.5);
  }

  public loadLevel(level: LevelDef, isCalmBonus = false) {
    if (
      this.currentLevel &&
      this.currentLevel.id === level.id &&
      this.whirlpools.length === (isCalmBonus ? 0 : level.whirlpools.length)
    ) {
      return;
    }

    const sharedMats = this.themeMats?.sharedMatSet ?? new Set<THREE.Material>();
    const sharedGeos = this.themeMats?.sharedGeoSet ?? new Set<THREE.BufferGeometry>();

    this.portRigs.forEach((p) => p.dispose());
    this.portRigs = [];
    this.islandAnims = [];
    this.boostBuoys = [];
    this.whirlpools = [];
    this.raftMeshes.clear();

    this.levelGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry && !sharedGeos.has(mesh.geometry)) {
          mesh.geometry.dispose();
        }
        const matsArr = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        matsArr.forEach((m) => {
          if (m && !sharedMats.has(m)) {
            m.dispose();
          }
        });
      }
    });
    while (this.levelGroup.children.length > 0) {
      this.levelGroup.remove(this.levelGroup.children[0]);
    }
    this.themeMats?.dispose();

    this.currentLevel = level;
    this.applyTheme(level.theme);
    this.updateCameraFraming(level);
    this.camera.position.copy(this._camTargetPos);
    this.camera.lookAt(this._camLook);

    const mats = createThemeMaterials(level.theme);
    this.themeMats = mats;

    // Scenic distant archipelago horizon ring
    this.levelGroup.add(buildDistantArchipelago(level.theme));

    // Sea boundary marker buoys (using pooled mats & geos!)
    const hw = level.worldHalfW;
    const hh = level.worldHalfH;
    const addBuoy = (bx: number, bz: number) => {
      const b = new THREE.Group();
      const base = new THREE.Mesh(mats.geos.cyl8, mats.buoyRedMat);
      base.scale.set(1.0, 0.44, 1.0);
      base.position.y = 0.08;
      const top = new THREE.Mesh(mats.geos.cone8, mats.buoyWhiteMat);
      top.scale.set(0.64, 0.72, 0.64);
      top.position.y = 0.62;
      b.add(base, top);
      b.position.set(bx, 0, bz);
      this.levelGroup.add(b);
    };
    for (let x = -hw; x <= hw; x += 18) {
      addBuoy(x, -hh);
      addBuoy(x, hh);
    }
    for (let z = -hh + 14; z < hh; z += 14) {
      addBuoy(-hw, z);
      addBuoy(hw, z);
    }

    for (const isl of level.islands) {
      const { group, anim } = buildIslandMesh(isl, level.theme, mats);
      this.levelGroup.add(group);
      this.islandAnims.push(anim);
    }

    if (level.isthmuses) {
      for (const ist of level.isthmuses) {
        const a = level.islands.find((i) => i.id === ist.islandA);
        const b = level.islands.find((i) => i.id === ist.islandB);
        if (a && b) {
          this.levelGroup.add(buildIsthmusMesh(a, b, ist, level.theme, mats));
        }
      }
    }

    level.ports.forEach((port, idx) => {
      const parentIsland = level.islands.find((i) => i.id === port.islandId);
      const rig = buildPortRig(port, idx + 1, mats, parentIsland);
      this.levelGroup.add(rig.group);
      this.portRigs.push(rig);
    });

    if (level.breakwaters) {
      for (const bw of level.breakwaters) {
        this.levelGroup.add(buildBreakwaterMesh(bw, mats));
      }
    }

    for (const boost of level.boosts) {
      const g = buildBoostBuoy(boost);
      this.levelGroup.add(g);
      this.boostBuoys.push(g);
    }

    if (!isCalmBonus) {
      for (const wp of level.whirlpools) {
        const mesh = buildWhirlpoolMesh(wp, mats);
        this.levelGroup.add(mesh);
        this.whirlpools.push(mesh);
      }
    }

    for (const raft of level.rafts) {
      const mesh = buildMerchantRaft(mats);
      mesh.position.set(raft.x1, 0, raft.z1);
      this.levelGroup.add(mesh);
      this.raftMeshes.set(raft.id, mesh);
    }
  }

  public syncSnapshot(snapshot: RoomSnapshot, level: LevelDef) {
    this.latestSnapshot = snapshot;
    const isCalmBonus = snapshot.isDailyMode && snapshot.dailyChallenge.modifier === 'calm_bonus';
    this.loadLevel(level, isCalmBonus);

    const seen = new Set<string>();
    const totalPorts = level.ports.length;

    for (const p of snapshot.players) {
      seen.add(p.id);
      let rig = this.shipRigs.get(p.id);
      if (!rig) {
        rig = buildShipRig(p, totalPorts);
        rig.root.position.set(p.x, 0, p.z);
        rig.root.rotation.y = p.angle;
        this.shipsGroup.add(rig.root);
        this.shipRigs.set(p.id, rig);
      } else {
        const nextKey = `${p.name}|${p.color}|${p.visitedPortIds.length}|${totalPorts}`;
        if (rig.labelKey !== nextKey) {
          const oldMap = rig.nameplate.material.map;
          rig.nameplate.material.map = createNameplateTexture(p.name, p.color, p.visitedPortIds.length, totalPorts);
          rig.nameplate.material.needsUpdate = true;
          oldMap?.dispose();
          rig.labelKey = nextKey;
        }
      }

      if (p.nextTargetPortId) {
        const targetPort = level.ports.find((pt) => pt.id === p.nextTargetPortId);
        if (targetPort) {
          rig.compassRing.visible = true;
          rig.compassRing.rotation.y = Math.atan2(targetPort.x - p.x, targetPort.z - p.z);
        } else {
          rig.compassRing.visible = false;
        }
      } else {
        rig.compassRing.visible = false;
      }

      this.shipTargets.set(p.id, {
        x: p.x,
        z: p.z,
        angle: p.angle,
        roll: p.rollAngle,
        speed: p.speed,
        boost: p.boostTimer,
      });
    }

    for (const [id, rig] of this.shipRigs.entries()) {
      if (!seen.has(id)) {
        this.shipsGroup.remove(rig.root);
        rig.dispose();
        this.shipRigs.delete(id);
        this.shipTargets.delete(id);
        this.wakeSpawnTimers.delete(id);
      }
    }

    for (const rPos of snapshot.raftPositions) {
      const mesh = this.raftMeshes.get(rPos.id);
      if (mesh) {
        mesh.position.x = rPos.x;
        mesh.position.z = rPos.z;
        mesh.rotation.y = rPos.angle;
      }
    }

    const isGoldenOrder = snapshot.isDailyMode && snapshot.dailyChallenge.modifier === 'golden_order';
    const focusPlayer = snapshot.players[0] ?? null;
    for (const pr of this.portRigs) {
      for (let slot = 0; slot < pr.visitLanterns.length; slot++) {
        const orb = pr.visitLanterns[slot];
        const p = snapshot.players[slot];
        if (p && p.visitedPortIds.includes(pr.id)) {
          orb.visible = true;
          const m = orb.material as THREE.MeshStandardMaterial;
          m.color.set(p.color);
          m.emissive.set(p.color);
          m.emissiveIntensity = 1.4;
        } else {
          orb.visible = false;
        }
      }

      const visitedByAll =
        snapshot.players.length > 0 && snapshot.players.every((p) => p.visitedPortIds.includes(pr.id));
      const visitedByFocus = focusPlayer ? focusPlayer.visitedPortIds.includes(pr.id) : false;
      const isNextTarget = Boolean(isGoldenOrder && focusPlayer && focusPlayer.nextTargetPortId === pr.id);
      const showVisited = snapshot.players.length <= 1 ? visitedByFocus : visitedByAll;
      const stateKey = `${showVisited ? 'v' : 'u'}|${isNextTarget}`;
      if (pr.badgeStateKey !== stateKey) {
        const mat = pr.badge.material;
        const oldMap = mat.map;
        mat.map = createPortBadgeTexture(pr.index, showVisited, isNextTarget);
        mat.needsUpdate = true;
        oldMap?.dispose();
        pr.badgeStateKey = stateKey;

        const ringMat = pr.ringMesh.material as THREE.MeshBasicMaterial;
        const innerMat = pr.innerGlow.material as THREE.MeshBasicMaterial;
        const beaconMat = pr.beaconMesh.material as THREE.MeshStandardMaterial;
        if (showVisited) {
          ringMat.color.setHex(0x10b981);
          innerMat.color.setHex(0x6ee7b7);
          beaconMat.color.setHex(0x34d399);
          beaconMat.emissive.setHex(0x059669);
        } else if (isNextTarget) {
          ringMat.color.setHex(0xf97316);
          innerMat.color.setHex(0xfed7aa);
          beaconMat.color.setHex(0xfb923c);
          beaconMat.emissive.setHex(0xea580c);
        } else {
          ringMat.color.setHex(0xfbbf24);
          innerMat.color.setHex(0xfef08a);
          beaconMat.color.setHex(0xffd166);
          beaconMat.emissive.setHex(0xf59e0b);
        }
      }
    }

    for (const ev of snapshot.events) {
      this.handleEventFX(ev);
    }
  }

  private handleEventFX(ev: RoomEvent) {
    if (ev.type === 'port_visited' && typeof ev.x === 'number' && typeof ev.z === 'number') {
      this.spawnConfettiBurst(ev.x, ev.z, 26);
    } else if (ev.type === 'finish' && typeof ev.x === 'number' && typeof ev.z === 'number') {
      this.spawnConfettiBurst(ev.x, ev.z, 44);
    } else if (ev.type === 'boost' && typeof ev.x === 'number' && typeof ev.z === 'number') {
      this.spawnSplashBurst(ev.x, ev.z, 12);
    }
  }

  private spawnConfettiBurst(x: number, z: number, count: number) {
    for (let i = 0; i < count; i++) {
      const slot = this.confettiSlots[this.confettiCursor];
      this.confettiCursor = (this.confettiCursor + 1) % MAX_CONFETTI;
      const a = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 5.8;
      slot.active = true;
      slot.life = 0;
      slot.maxLife = 1.0 + Math.random() * 0.55;
      slot.x = x;
      slot.y = 1.5;
      slot.z = z;
      slot.vx = Math.cos(a) * spd;
      slot.vy = 6.5 + Math.random() * 5.5;
      slot.vz = Math.sin(a) * spd;
      slot.rx = Math.random() * Math.PI;
      slot.ry = Math.random() * Math.PI;
    }
  }

  private spawnSplashBurst(x: number, z: number, count: number) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const spd = 3.2 + Math.random() * 2.2;
      this.spawnWake(x, z, 1.1, Math.cos(a) * spd, Math.sin(a) * spd);
    }
  }

  private spawnWake(x: number, z: number, baseScale: number, vx = 0, vz = 0) {
    const slot = this.wakeSlots[this.wakeCursor];
    this.wakeCursor = (this.wakeCursor + 1) % MAX_WAKE;
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 0.68;
    slot.x = x;
    slot.y = 0.12;
    slot.z = z;
    slot.vx = vx;
    slot.vz = vz;
    slot.baseScale = baseScale;
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 6);
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this.elapsedSec += dt;

      this.update(dt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    this.frameId = requestAnimationFrame(tick);
  }

  private update(dt: number) {
    const t = this.elapsedSec;
    this.waterUniforms.uTime.value = t;

    const isLobby = !this.latestSnapshot || this.latestSnapshot.phase === 'lobby';
    const swayX = isLobby ? Math.sin(t * 0.22) * 3.8 : 0;
    const swayZ = isLobby ? Math.cos(t * 0.16) * 1.8 : 0;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this._camTargetPos.x + swayX, 2.2, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this._camTargetPos.y, 2.2, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this._camTargetPos.z + swayZ, 2.2, dt);
    this.camera.lookAt(this._camLook);

    for (const anim of this.islandAnims) {
      const fScale = 1 + Math.sin(t * 1.45 + anim.foamPhase) * 0.04;
      anim.foamRing.scale.set(fScale, fScale, 1);
      for (const beam of anim.beams) beam.rotation.y += dt * 0.85;
      for (const blades of anim.blades) blades.rotation.z -= dt * 1.15;
      for (const banner of anim.banners) banner.rotation.y = Math.sin(t * 3.6) * 0.22;
    }

    for (let i = 0; i < this.portRigs.length; i++) {
      const pr = this.portRigs[i];
      const pulse = 1 + Math.sin(t * 2.6 + i * 0.8) * 0.045;
      pr.ringMesh.scale.set(pulse, pulse, 1);
      pr.badge.position.y = 3.55 + Math.sin(t * 2.2 + i) * 0.24;
    }

    for (const b of this.boostBuoys) {
      const spinner = b.getObjectByName('spinner');
      if (spinner) spinner.rotation.y += dt * 2.2;
    }
    for (const wp of this.whirlpools) {
      wp.rotation.z -= dt * 1.85;
    }

    for (const gull of this.seagulls) {
      const a = t * gull.speed + gull.phase;
      gull.group.position.set(
        gull.cx + Math.cos(a) * gull.r,
        gull.y + Math.sin(t * 1.5 + gull.phase) * 0.5,
        gull.cz + Math.sin(a) * gull.r,
      );
      gull.group.rotation.y = -a;
      const flap = Math.sin(t * 6.5 + gull.phase) * 0.42;
      const lw = gull.group.getObjectByName('leftW');
      const rw = gull.group.getObjectByName('rightW');
      if (lw) lw.rotation.z = flap;
      if (rw) rw.rotation.z = -flap;
    }

    for (const c of this.clouds) {
      c.group.position.x += c.speed * dt;
      if (c.group.position.x > 95) c.group.position.x = -95;
    }

    for (const d of this.dolphins) {
      const a = t * d.speed + d.phase;
      const arc = Math.sin(t * 2.1 + d.phase);
      const y = arc * 2.1 - 0.65;
      d.group.position.set(d.cx + Math.cos(a) * d.r, y, d.cz + Math.sin(a) * d.r);
      d.group.rotation.y = -a;
      d.group.rotation.x = -Math.cos(t * 2.1 + d.phase) * 0.72;
      d.group.visible = y > -1.35;
    }

    // Update ocean whitecap sparkles (single InstancedMesh draw call!)
    for (let i = 0; i < WHITECAP_COUNT; i++) {
      const wc = this.whitecaps[i];
      const pulse = Math.max(0, Math.sin(t * wc.speed + wc.phase));
      const sx = wc.scale * (0.4 + pulse * 0.9);
      _dummy.position.set(wc.x + Math.sin(t * 0.4 + wc.phase) * 0.8, 0.16 + pulse * 0.24, wc.z);
      _dummy.rotation.set(0, 0.15, 0);
      _dummy.scale.set(sx, 1, pulse * 0.9);
      _dummy.updateMatrix();
      this.whitecapInstanced.setMatrixAt(i, _dummy.matrix);
    }
    this.whitecapInstanced.instanceMatrix.needsUpdate = true;

    // Ships interpolation & wake spawning
    for (const [id, rig] of this.shipRigs.entries()) {
      const tgt = this.shipTargets.get(id);
      if (!tgt) continue;

      rig.root.position.x = THREE.MathUtils.damp(rig.root.position.x, tgt.x, 12, dt);
      rig.root.position.z = THREE.MathUtils.damp(rig.root.position.z, tgt.z, 12, dt);

      let diff = tgt.angle - rig.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      rig.root.rotation.y += diff * Math.min(1, 11 * dt);

      const bob = Math.sin(t * 2.8 + rig.root.position.x * 0.25) * 0.14;
      rig.body.position.y = bob;
      rig.body.rotation.z = THREE.MathUtils.damp(rig.body.rotation.z, tgt.roll, 8, dt);
      rig.body.rotation.x = Math.sin(t * 2.2 + rig.root.position.z * 0.2) * 0.045 - (tgt.boost > 0 ? 0.08 : 0);

      rig.flag.rotation.y = Math.PI / 2 + Math.sin(t * 6.2 + rig.root.position.x) * 0.28;

      const foamMat = rig.bowFoam.material as THREE.MeshBasicMaterial;
      const targetFoam = Math.min(0.82, Math.max(0, (tgt.speed - 2.2) / 10));
      foamMat.opacity = THREE.MathUtils.damp(foamMat.opacity, targetFoam, 8, dt);
      const foamScale = 0.8 + targetFoam * 0.55;
      rig.bowFoam.scale.set(foamScale, 1, foamScale);

      const haloMat = rig.boostHalo.material as THREE.MeshBasicMaterial;
      const targetHalo = tgt.boost > 0 ? 0.72 + Math.sin(t * 10) * 0.2 : 0;
      haloMat.opacity = THREE.MathUtils.damp(haloMat.opacity, targetHalo, 10, dt);
      if (tgt.boost > 0) {
        const hs = 1 + Math.sin(t * 8) * 0.08;
        rig.boostHalo.scale.set(hs, hs, 1);
      }

      if (tgt.speed > 1.8) {
        const timer = (this.wakeSpawnTimers.get(id) ?? 0) + dt;
        const interval = tgt.boost > 0 ? 0.05 : 0.09;
        if (timer >= interval) {
          this.wakeSpawnTimers.set(id, 0);
          const backX = rig.root.position.x - Math.sin(rig.root.rotation.y) * 1.55;
          const backZ = rig.root.position.z - Math.cos(rig.root.rotation.y) * 1.55;
          this.spawnWake(backX, backZ, tgt.boost > 0 ? 1.45 : 0.95);
        } else {
          this.wakeSpawnTimers.set(id, timer);
        }
      }
    }

    // Update InstancedMesh Wake Pool (zero GC!)
    let wakeDirty = false;
    for (let i = 0; i < MAX_WAKE; i++) {
      const s = this.wakeSlots[i];
      if (!s.active) continue;
      wakeDirty = true;
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        this.wakeInstanced.setMatrixAt(i, _zeroMatrix);
        continue;
      }
      s.x += s.vx * dt;
      s.z += s.vz * dt;
      const p = s.life / s.maxLife;
      const sc = s.baseScale * (0.9 + p * 1.8) * (1 - p * 0.65);
      _dummy.position.set(s.x, s.y, s.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(sc, 1, sc);
      _dummy.updateMatrix();
      this.wakeInstanced.setMatrixAt(i, _dummy.matrix);
    }
    if (wakeDirty) this.wakeInstanced.instanceMatrix.needsUpdate = true;

    // Update InstancedMesh Confetti Pool (zero GC!)
    let confDirty = false;
    for (let i = 0; i < MAX_CONFETTI; i++) {
      const c = this.confettiSlots[i];
      if (!c.active) continue;
      confDirty = true;
      c.life += dt;
      if (c.life >= c.maxLife) {
        c.active = false;
        this.confettiInstanced.setMatrixAt(i, _zeroMatrix);
        continue;
      }
      c.vy -= 14 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.z += c.vz * dt;
      c.rx += dt * 7;
      c.ry += dt * 5;
      const p = c.life / c.maxLife;
      const sc = Math.max(0.05, 1 - p * 0.85);
      _dummy.position.set(c.x, c.y, c.z);
      _dummy.rotation.set(c.rx, c.ry, 0);
      _dummy.scale.set(sc, sc, sc);
      _dummy.updateMatrix();
      this.confettiInstanced.setMatrixAt(i, _dummy.matrix);
    }
    if (confDirty) this.confettiInstanced.instanceMatrix.needsUpdate = true;
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    const sharedMats = this.themeMats?.sharedMatSet ?? new Set<THREE.Material>();
    const sharedGeos = this.themeMats?.sharedGeoSet ?? new Set<THREE.BufferGeometry>();
    this.portRigs.forEach((p) => p.dispose());
    this.shipRigs.forEach((s) => s.dispose());
    const disposeGroup = (group: THREE.Group, skipShared: boolean) => {
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry && (!skipShared || !sharedGeos.has(mesh.geometry))) {
            mesh.geometry.dispose();
          }
          const matsArr = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          matsArr.forEach((m) => {
            if (m && (!skipShared || !sharedMats.has(m))) m.dispose();
          });
        }
      });
    };
    disposeGroup(this.levelGroup, true);
    disposeGroup(this.skyLifeGroup, false);
    this.themeMats?.dispose();
    this.scene.environment?.dispose();
    this.sunLight.shadow.map?.dispose();
    this.compassTex.dispose();
    this.compassMesh.geometry.dispose();
    (this.compassMesh.material as THREE.Material).dispose();
    this.wakeTex.dispose();
    this.wakeInstanced.geometry.dispose();
    (this.wakeInstanced.material as THREE.Material).dispose();
    this.confettiInstanced.geometry.dispose();
    (this.confettiInstanced.material as THREE.Material).dispose();
    this.whitecapInstanced.geometry.dispose();
    (this.whitecapInstanced.material as THREE.Material).dispose();
    this.waterMesh.geometry.dispose();
    this.waterMat.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
