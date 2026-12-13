import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  PlacedStructure,
  TERRA_BIOMES,
  TERRA_FOODS,
  TERRA_FOOD_MAP,
  TERRA_ITEMS,
  TERRA_ITEM_MAP,
  TERRA_MONSTERS,
  TERRA_MONSTER_MAP,
  TERRA_RECIPES,
  TERRA_TOOL_TIERS,
  TERRA_WEAPONS,
  TERRA_WEAPON_MAP,
  TerraBiomeId,
  TerraCategory,
  TerraCraftSave,
  TerraFoodId,
  TerraFoodSpec,
  TerraItemId,
  TerraMonsterId,
  TerraRarity,
  TerraRecipe,
  TerraWeaponId,
  TerraWeaponSpec,
  TimePhase,
  createDefaultTerraSave,
  formatGameClock,
  getTimePhase,
  loadTerraCraftSave,
  saveTerraCraftSave,
} from './types';
import {
  TerraFoodIconSvg,
  TerraItemIconSvg,
  TerraMonsterIconSvg,
  TerraStructureIconSvg,
  TerraWeaponIconSvg,
} from './IndexArt';
import {
  FOOD_MERCHANT_POS,
  FOOD_MERCHANT_TALK_POS,
  TRADERS_ISLAND_CENTER,
  TRADERS_ISLAND_RADIUS,
  buildMonsterMesh,
  buildPlaceableStructureMesh,
  buildTradersIslandAndBridge,
} from './entities3d';
import { terraAudio } from './audio';

export interface TerraCraftGameProps {
  lang: 'ar' | 'en';
  sfxEnabled?: boolean;
  onExit: () => void;
}

type ModalTab = 'index' | 'monsters' | 'workshop' | 'backpack' | 'merchant' | 'map' | 'guide';
type PlayerZone = 'main' | 'bridge' | 'traders';

interface MapSnapshot {
  zone: PlayerZone;
  heroX: number;
  heroZ: number;
  heroRotY: number;
  nodes: Array<{ x: number; z: number; color: string; rare: boolean }>;
  monsters: Array<{ x: number; z: number; color: string }>;
  structures: Array<{ x: number; z: number; kind: PlacedStructure['kind'] }>;
}

interface NodeRuntime {
  id: number;
  itemId: TerraItemId;
  biome: TerraBiomeId;
  x: number;
  y: number;
  z: number;
  radius: number;
  maxHp: number;
  hp: number;
  active: boolean;
  respawnTimer: number;
  hitShake: number;
  mesh: THREE.Group;
  baseScale: number;
  spinTarget?: THREE.Object3D;
}

interface MonsterRuntime {
  id: number;
  monsterId: TerraMonsterId;
  biome: TerraBiomeId;
  x: number;
  z: number;
  rotY: number;
  homeX: number;
  homeZ: number;
  hp: number;
  maxHp: number;
  radius: number;
  hoverBaseY: number;
  hitFlash: number;
  attackCd: number;
  patrolAngle: number;
  patrolTimer: number;
  mesh: THREE.Group;
  wings?: [THREE.Object3D, THREE.Object3D];
  animPart?: THREE.Object3D;
}

interface ParticleRuntime {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  rotSpeed: number;
}

interface LootOrbRuntime {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
}

interface StructureRuntime {
  id: string;
  kind: PlacedStructure['kind'];
  x: number;
  z: number;
  group: THREE.Group;
  animPart?: THREE.Object3D;
}

interface TargetHudInfo {
  kind: 'node' | 'monster';
  itemId?: TerraItemId;
  monsterId?: TerraMonsterId;
  hp: number;
  maxHp: number;
  locked: boolean;
  requiredToolTier: number;
}

interface DiscoveryBanner {
  kind: 'item' | 'monster';
  itemId?: TerraItemId;
  monsterId?: TerraMonsterId;
  discoveredCount: number;
  totalCount: number;
}

interface FloatingNotice {
  id: number;
  text: string;
  tone: 'emerald' | 'amber' | 'rose' | 'sky' | 'purple';
}

// Reusable scratch vectors (avoid per-frame allocations)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _colorScratch = new THREE.Color();
const _skyDay = new THREE.Color(0x9bd7f2);
const _skySunset = new THREE.Color(0xd96b43);
const _skyNight = new THREE.Color(0x0c1530);
const _fogDay = new THREE.Color(0xa4dbf3);
const _fogSunset = new THREE.Color(0xc9694b);
const _fogNight = new THREE.Color(0x0d1736);
const _sunDay = new THREE.Color(0xfff4d6);
const _sunSunset = new THREE.Color(0xff9b54);
const _sunNight = new THREE.Color(0x88b4ff);

const ISLAND_RADIUS = 43;
const PLAY_LIMIT_RADIUS = 40.2;
const HERO_MAX_HP = 100;
// 1 in-game hour = 24 real seconds (200% slower than 8s -> 3x longer; full 24h cycle = 576s)
const HOURS_PER_SECOND = 1 / 24;

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function getBiomeAt(x: number, z: number): TerraBiomeId {
  if (x < 0 && z < 0) return 'forest';
  if (x >= 0 && z < 0) return 'highlands';
  if (x >= 0 && z >= 0) return 'dunes';
  return 'sanctuary';
}

function getGroundHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  if (r > ISLAND_RADIUS + 4) return -2.6;
  const plazaBlend = THREE.MathUtils.smoothstep(r, 5.5, 11.5);
  const wave1 = Math.sin(x * 0.11) * Math.cos(z * 0.11) * 0.65;
  const wave2 = Math.sin((x + z) * 0.065) * 0.45;

  let biomeLift = 0;
  if (x > 2 && z < -2) {
    const highWeight =
      THREE.MathUtils.smoothstep(x, 0, 14) * THREE.MathUtils.smoothstep(-z, 0, 14);
    biomeLift += highWeight * (1.25 + Math.sin(x * 0.17) * 0.35);
  } else if (x > 2 && z > 2) {
    const duneWeight =
      THREE.MathUtils.smoothstep(x, 0, 12) * THREE.MathUtils.smoothstep(z, 0, 12);
    biomeLift += duneWeight * (0.4 + Math.sin(x * 0.14 - z * 0.09) * 0.55);
  } else if (x < -2 && z > 2) {
    const sancWeight =
      THREE.MathUtils.smoothstep(-x, 0, 12) * THREE.MathUtils.smoothstep(z, 0, 12);
    biomeLift += sancWeight * 0.55;
  }

  let h = 0.28 + plazaBlend * (wave1 + wave2 + biomeLift);
  if (r > ISLAND_RADIUS - 6.5) {
    const shoreT = THREE.MathUtils.smoothstep(r, ISLAND_RADIUS - 6.5, ISLAND_RADIUS + 3.5);
    h = THREE.MathUtils.lerp(h, -2.5, shoreT);
  }
  return h;
}

function getPlayerZone(x: number, z: number): PlayerZone {
  if (Math.hypot(x - TRADERS_ISLAND_CENTER.x, z - TRADERS_ISLAND_CENTER.z) <= 23.2) {
    return 'traders';
  }
  if (x >= 35.4 && x <= 57.5 && Math.abs(z) <= 3.6) {
    return 'bridge';
  }
  return 'main';
}

function getWorldGroundHeight(x: number, z: number): number {
  if (Math.hypot(x - TRADERS_ISLAND_CENTER.x, z - TRADERS_ISLAND_CENTER.z) <= 23.8) {
    return 0.54;
  }
  if (x >= 35.0 && x <= 57.5 && Math.abs(z) <= 3.2) {
    return 0.56;
  }
  let h = getGroundHeight(x, z);
  // Smoothly blend east-coast approach ramp onto the Sea Bridge deck
  if (x > 30.5 && Math.abs(z) <= 4.2) {
    const bx = THREE.MathUtils.smoothstep(x, 30.5, 35.6);
    const bz = 1 - THREE.MathUtils.smoothstep(Math.abs(z), 2.5, 4.2);
    h = THREE.MathUtils.lerp(h, 0.56, bx * bz);
  }
  return h;
}

function clampHeroToIslands(x: number, z: number): { x: number; z: number } {
  const onMain = Math.hypot(x, z) <= PLAY_LIMIT_RADIUS;
  const onBridge = x >= 34.5 && x <= 58.0 && Math.abs(z) <= 2.35;
  const onTraders =
    Math.hypot(x - TRADERS_ISLAND_CENTER.x, z - TRADERS_ISLAND_CENTER.z) <= TRADERS_ISLAND_RADIUS;

  if (onMain || onBridge || onTraders) {
    return { x, z };
  }

  // Keep player smoothly inside the wooden bridge railings when crossing the sea
  if (x >= 34.5 && x <= 58.0 && Math.abs(z) <= 6.5) {
    return { x, z: THREE.MathUtils.clamp(z, -2.35, 2.35) };
  }

  if (x > 46.5) {
    const dx = x - TRADERS_ISLAND_CENTER.x;
    const dz = z - TRADERS_ISLAND_CENTER.z;
    const d = Math.hypot(dx, dz) || 1;
    return {
      x: TRADERS_ISLAND_CENTER.x + (dx / d) * TRADERS_ISLAND_RADIUS,
      z: TRADERS_ISLAND_CENTER.z + (dz / d) * TRADERS_ISLAND_RADIUS,
    };
  }

  const r = Math.hypot(x, z) || 1;
  return {
    x: (x / r) * PLAY_LIMIT_RADIUS,
    z: (z / r) * PLAY_LIMIT_RADIUS,
  };
}

function getNodeMaxHp(minToolTier: number): number {
  return [3, 5, 8, 12, 18, 26][minToolTier] ?? 4;
}

function createMaterial(
  color: string | number,
  opts?: {
    roughness?: number;
    metalness?: number;
    emissive?: string | number;
    emissiveIntensity?: number;
    transparent?: boolean;
    opacity?: number;
    flatShading?: boolean;
  }
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts?.roughness ?? 0.78,
    metalness: opts?.metalness ?? 0.08,
    emissive: opts?.emissive !== undefined ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: opts?.emissiveIntensity ?? 0,
    transparent: opts?.transparent ?? false,
    opacity: opts?.opacity ?? 1,
    flatShading: opts?.flatShading ?? true,
  });
}

function enableShadows(obj: THREE.Object3D, cast = true, receive = true) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

function buildTerrainMesh(): THREE.Mesh {
  const segs = 76;
  const size = 100;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);

  const cForest = new THREE.Color(0x3a8b4c);
  const cForestDeep = new THREE.Color(0x286b3a);
  const cHighlands = new THREE.Color(0x697687);
  const cHighlandsRock = new THREE.Color(0x4e5968);
  const cDunes = new THREE.Color(0xdcb064);
  const cDunesWarm = new THREE.Color(0xc59348);
  const cSanctuary = new THREE.Color(0x41305e);
  const cSanctuaryDeep = new THREE.Color(0x2e2148);
  const cPlaza = new THREE.Color(0xb6bcc6);
  const cSand = new THREE.Color(0xe6c88a);
  const cSeabed = new THREE.Color(0x1b5e7a);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getGroundHeight(x, z);
    pos.setY(i, y);

    const r = Math.hypot(x, z);
    const noise = Math.sin(x * 0.31) * Math.cos(z * 0.27) * 0.5 + 0.5;

    const wxNeg = THREE.MathUtils.smoothstep(-x, -4.5, 4.5);
    const wxPos = 1 - wxNeg;
    const wzNeg = THREE.MathUtils.smoothstep(-z, -4.5, 4.5);
    const wzPos = 1 - wzNeg;

    const wForest = wxNeg * wzNeg;
    const wHigh = wxPos * wzNeg;
    const wDunes = wxPos * wzPos;
    const wSanc = wxNeg * wzPos;

    const fCol = _colorScratch.copy(cForest).lerp(cForestDeep, noise * 0.55);
    const rSum =
      fCol.r * wForest +
      THREE.MathUtils.lerp(cHighlands.r, cHighlandsRock.r, noise * 0.5) * wHigh +
      THREE.MathUtils.lerp(cDunes.r, cDunesWarm.r, noise * 0.5) * wDunes +
      THREE.MathUtils.lerp(cSanctuary.r, cSanctuaryDeep.r, noise * 0.5) * wSanc;
    const gSum =
      fCol.g * wForest +
      THREE.MathUtils.lerp(cHighlands.g, cHighlandsRock.g, noise * 0.5) * wHigh +
      THREE.MathUtils.lerp(cDunes.g, cDunesWarm.g, noise * 0.5) * wDunes +
      THREE.MathUtils.lerp(cSanctuary.g, cSanctuaryDeep.g, noise * 0.5) * wSanc;
    const bSum =
      fCol.b * wForest +
      THREE.MathUtils.lerp(cHighlands.b, cHighlandsRock.b, noise * 0.5) * wHigh +
      THREE.MathUtils.lerp(cDunes.b, cDunesWarm.b, noise * 0.5) * wDunes +
      THREE.MathUtils.lerp(cSanctuary.b, cSanctuaryDeep.b, noise * 0.5) * wSanc;

    const col = new THREE.Color(rSum, gSum, bSum);

    if (r < 8.5) {
      const plazaFactor = 1 - THREE.MathUtils.smoothstep(r, 5.2, 8.5);
      col.lerp(cPlaza, plazaFactor);
    }
    if (r > ISLAND_RADIUS - 7.5) {
      const beachFactor = THREE.MathUtils.smoothstep(r, ISLAND_RADIUS - 7.5, ISLAND_RADIUS - 2.2);
      col.lerp(cSand, beachFactor * 0.85);
    }
    if (y < -0.5) {
      const seaFactor = THREE.MathUtils.smoothstep(-y, 0.5, 2.2);
      col.lerp(cSeabed, seaFactor);
    }

    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.02,
    flatShading: true,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

function buildCentralPlaza(): THREE.Group {
  const group = new THREE.Group();

  const dais = new THREE.Mesh(
    new THREE.CylinderGeometry(5.6, 6.2, 0.32, 8),
    createMaterial(0x94a3b8, { roughness: 0.82 })
  );
  dais.position.y = 0.22;
  group.add(dais);

  const innerRing = new THREE.Mesh(
    new THREE.CylinderGeometry(4.2, 4.4, 0.36, 8),
    createMaterial(0xcbd5e1, { roughness: 0.72 })
  );
  innerRing.position.y = 0.24;
  group.add(innerRing);

  const emblem = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.35, 0.4, 6),
    createMaterial(0x0ea5e9, {
      roughness: 0.28,
      metalness: 0.35,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
    })
  );
  emblem.position.y = 0.25;
  group.add(emblem);

  const benchGroup = new THREE.Group();
  benchGroup.position.set(0, 0.42, -3.5);

  const tableTop = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.22, 1.15),
    createMaterial(0x92400e, { roughness: 0.8 })
  );
  tableTop.position.y = 0.95;
  benchGroup.add(tableTop);

  const legMat = createMaterial(0x78350f, { roughness: 0.85 });
  for (const lx of [-0.9, 0.9]) {
    for (const lz of [-0.42, 0.42]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.95, 0.2), legMat);
      leg.position.set(lx, 0.47, lz);
      benchGroup.add(leg);
    }
  }

  const anvilBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.36, 0.35, 6),
    createMaterial(0x334155, { roughness: 0.45, metalness: 0.75 })
  );
  anvilBase.position.set(-0.5, 1.22, 0);
  benchGroup.add(anvilBase);

  const anvilTop = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.22, 0.36),
    createMaterial(0x475569, { roughness: 0.38, metalness: 0.82 })
  );
  anvilTop.position.set(-0.5, 1.46, 0);
  benchGroup.add(anvilTop);

  const lantern = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.22, 0),
    createMaterial(0xfde047, {
      roughness: 0.2,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.85,
    })
  );
  lantern.position.set(0.65, 1.28, 0.1);
  benchGroup.add(lantern);

  group.add(benchGroup);

  const banners: Array<{ x: number; z: number; color: number }> = [
    { x: -4.2, z: -4.2, color: 0x22c55e },
    { x: 4.2, z: -4.2, color: 0x94a3b8 },
    { x: 4.2, z: 4.2, color: 0xf59e0b },
    { x: -4.2, z: 4.2, color: 0xa855f7 },
  ];
  const poleMat = createMaterial(0x78350f, { roughness: 0.85 });
  for (const b of banners) {
    const post = new THREE.Group();
    post.position.set(b.x, 0.38, b.z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 2.3, 6), poleMat);
    pole.position.y = 1.15;
    post.add(pole);

    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.26, 0),
      createMaterial(b.color, {
        roughness: 0.25,
        metalness: 0.3,
        emissive: b.color,
        emissiveIntensity: 0.55,
      })
    );
    gem.position.y = 2.45;
    post.add(gem);
    group.add(post);
  }

  enableShadows(group, true, true);
  return group;
}

function buildDistantScenery(): {
  group: THREE.Group;
  clouds: THREE.Group[];
  sunMesh: THREE.Mesh;
  moonMesh: THREE.Mesh;
  starPoints: THREE.Points;
} {
  const group = new THREE.Group();
  const clouds: THREE.Group[] = [];
  const rand = seededRand(4242);

  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2 + rand() * 0.22;
    const dist = 128 + rand() * 26;
    const peakH = 12 + rand() * 16;
    const peakR = 10 + rand() * 8;

    const peakGroup = new THREE.Group();
    peakGroup.position.set(26 + Math.cos(angle) * dist, -1.6, Math.sin(angle) * dist);

    const mountain = new THREE.Mesh(
      new THREE.ConeGeometry(peakR, peakH, 6),
      createMaterial(i % 2 === 0 ? 0x5c7c93 : 0x6b8aa1, { roughness: 0.92 })
    );
    mountain.position.y = peakH * 0.45;
    mountain.rotation.y = rand() * Math.PI;
    peakGroup.add(mountain);

    if (peakH > 17) {
      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(peakR * 0.38, peakH * 0.36, 6),
        createMaterial(0xeef6fc, { roughness: 0.85 })
      );
      cap.position.y = peakH * 0.77;
      cap.rotation.y = mountain.rotation.y;
      peakGroup.add(cap);
    }
    group.add(peakGroup);
  }

  const cloudMat = createMaterial(0xf8fafc, { roughness: 0.95, metalness: 0 });
  for (let i = 0; i < 14; i++) {
    const cg = new THREE.Group();
    const angle = (i / 14) * Math.PI * 2;
    const dist = 30 + rand() * 66;
    cg.position.set(24 + Math.cos(angle) * dist, 21 + rand() * 9, Math.sin(angle) * dist);
    cg.userData.orbitRadius = dist;
    cg.userData.orbitAngle = angle;
    cg.userData.orbitSpeed = 0.006 + rand() * 0.008;

    for (let p = 0; p < 3; p++) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(1.7 + rand() * 1.1, 0), cloudMat);
      puff.position.set((p - 1) * 1.9, (p === 1 ? 0.55 : 0) + rand() * 0.3, (rand() - 0.5) * 1.1);
      puff.scale.set(1.3, 0.72, 1.0);
      cg.add(puff);
    }
    group.add(cg);
    clouds.push(cg);
  }

  // Sun & Moon sky bodies
  const sunMesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(5.2, 1),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  group.add(sunMesh);

  const moonMesh = new THREE.Mesh(
    new THREE.IcosahedronGeometry(4.0, 1),
    new THREE.MeshBasicMaterial({ color: 0xe0e7ff })
  );
  group.add(moonMesh);

  // Starfield dome (visible at Sunset & Night)
  const starCount = 240;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = rand() * Math.PI * 0.42;
    const rad = 125;
    starPositions[i * 3] = Math.cos(theta) * Math.sin(phi) * rad;
    starPositions[i * 3 + 1] = Math.cos(phi) * rad + 10;
    starPositions[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * rad;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xf8fafc,
    size: 1.4,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const starPoints = new THREE.Points(starGeo, starMat);
  group.add(starPoints);

  return { group, clouds, sunMesh, moonMesh, starPoints };
}

function buildResourceNodeMesh(
  itemId: TerraItemId,
  rand: () => number
): { group: THREE.Group; radius: number; spinTarget?: THREE.Object3D } {
  const g = new THREE.Group();
  let radius = 1.05;
  let spinTarget: THREE.Object3D | undefined;

  if (itemId === 'oak_wood') {
    radius = 1.25;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.42, 2.2, 6),
      createMaterial(0x7c4a21, { roughness: 0.88 })
    );
    trunk.position.y = 1.05;
    g.add(trunk);

    const leafColors = [0x22c55e, 0x16a34a, 0x4ade80];
    const crownSpecs = [
      { x: 0, y: 2.55, z: 0, r: 1.22 },
      { x: 0.55, y: 2.2, z: 0.35, r: 0.82 },
      { x: -0.5, y: 2.25, z: -0.35, r: 0.78 },
    ];
    crownSpecs.forEach((c, idx) => {
      const crown = new THREE.Mesh(
        new THREE.DodecahedronGeometry(c.r, 0),
        createMaterial(leafColors[idx], { roughness: 0.82 })
      );
      crown.position.set(c.x, c.y, c.z);
      crown.scale.set(1, 0.85, 1);
      g.add(crown);
    });
  } else if (itemId === 'pine_resin') {
    radius = 1.15;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.34, 2.0, 6),
      createMaterial(0x6b3e1b, { roughness: 0.86 })
    );
    trunk.position.y = 1.0;
    g.add(trunk);

    const pineMat = createMaterial(0x14532d, { roughness: 0.82 });
    const layers = [
      { y: 2.0, r: 1.15, h: 1.45 },
      { y: 2.9, r: 0.9, h: 1.3 },
      { y: 3.65, r: 0.62, h: 1.1 },
    ];
    for (const l of layers) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(l.r, l.h, 6), pineMat);
      cone.position.y = l.y;
      g.add(cone);
    }
    const sapMat = createMaterial(0xf59e0b, {
      roughness: 0.2,
      emissive: 0xd97706,
      emissiveIntensity: 0.55,
    });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      const drop = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), sapMat);
      drop.position.set(Math.cos(a) * 0.33, 0.75 + i * 0.28, Math.sin(a) * 0.33);
      g.add(drop);
    }
  } else if (itemId === 'forest_berry') {
    radius = 0.95;
    const bushMat = createMaterial(0x15803d, { roughness: 0.85 });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), bushMat);
      puff.position.set(Math.cos(a) * 0.34, 0.52 + (i === 0 ? 0.14 : 0), Math.sin(a) * 0.34);
      g.add(puff);
    }
    const berryMat = createMaterial(0xf43f5e, {
      roughness: 0.3,
      emissive: 0xbe123c,
      emissiveIntensity: 0.35,
    });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 0), berryMat);
      b.position.set(Math.cos(a) * 0.65, 0.65 + (i % 2) * 0.25, Math.sin(a) * 0.65);
      g.add(b);
    }
  } else if (itemId === 'golden_lotus') {
    radius = 0.9;
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.88, 0.92, 0.14, 7),
      createMaterial(0x16a34a, { roughness: 0.78 })
    );
    pad.position.y = 0.1;
    g.add(pad);

    const petalMat = createMaterial(0xfacc15, {
      roughness: 0.25,
      metalness: 0.25,
      emissive: 0xca8a04,
      emissiveIntensity: 0.45,
    });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 4), petalMat);
      petal.position.set(Math.cos(a) * 0.35, 0.42, Math.sin(a) * 0.35);
      petal.rotation.z = -Math.cos(a) * 0.6;
      petal.rotation.x = Math.sin(a) * 0.6;
      g.add(petal);
    }
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      createMaterial(0xfef08a, { roughness: 0.15, emissive: 0xfde047, emissiveIntensity: 0.9 })
    );
    core.position.y = 0.62;
    g.add(core);
    spinTarget = core;
  } else if (itemId === 'cactus_fiber') {
    radius = 0.95;
    const cactusMat = createMaterial(0x16a34a, { roughness: 0.82 });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 2.25, 7), cactusMat);
    stem.position.y = 1.12;
    g.add(stem);

    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.9, 6), cactusMat);
    armL.position.set(-0.55, 1.35, 0);
    armL.rotation.z = 0.32;
    g.add(armL);

    const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.75, 6), cactusMat);
    armR.position.set(0.52, 1.1, 0.12);
    armR.rotation.z = -0.38;
    g.add(armR);

    const flower = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 0),
      createMaterial(0xfb7185, { roughness: 0.35, emissive: 0xe11d48, emissiveIntensity: 0.3 })
    );
    flower.position.y = 2.34;
    g.add(flower);
  } else if (itemId === 'glow_shroom') {
    radius = 0.95;
    const stemMat = createMaterial(0xe0f2fe, { roughness: 0.7 });
    const capMat = createMaterial(0x06b6d4, {
      roughness: 0.22,
      emissive: 0x0891b2,
      emissiveIntensity: 0.7,
    });
    const shrooms = [
      { x: 0, z: 0, s: 1.0 },
      { x: 0.55, z: 0.25, s: 0.6 },
      { x: -0.45, z: -0.25, s: 0.52 },
    ];
    for (const sh of shrooms) {
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16 * sh.s, 0.24 * sh.s, 1.1 * sh.s, 6),
        stemMat
      );
      stem.position.set(sh.x, 0.55 * sh.s, sh.z);
      g.add(stem);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.72 * sh.s, 0.58 * sh.s, 7), capMat);
      cap.position.set(sh.x, 1.2 * sh.s, sh.z);
      g.add(cap);
    }
  } else if (
    itemId === 'river_stone' ||
    itemId === 'coal_chunk' ||
    itemId === 'raw_copper' ||
    itemId === 'iron_ore' ||
    itemId === 'pure_gold' ||
    itemId === 'obsidian_core'
  ) {
    radius = 1.15;
    const rockColors: Record<string, number> = {
      river_stone: 0x7c8a9b,
      coal_chunk: 0x475569,
      raw_copper: 0x6b6058,
      iron_ore: 0x64748b,
      pure_gold: 0xa17c46,
      obsidian_core: 0x1e1b4b,
    };
    const nuggetSpecs: Record<
      string,
      { color: number; metalness: number; emissive?: number; emInt?: number }
    > = {
      river_stone: { color: 0x94a3b8, metalness: 0.05 },
      coal_chunk: { color: 0x0f172a, metalness: 0.25 },
      raw_copper: { color: 0xea580c, metalness: 0.72, emissive: 0x9a3412, emInt: 0.22 },
      iron_ore: { color: 0xe2e8f0, metalness: 0.85, emissive: 0x94a3b8, emInt: 0.18 },
      pure_gold: { color: 0xfacc15, metalness: 0.9, emissive: 0xca8a04, emInt: 0.35 },
      obsidian_core: { color: 0x9333ea, metalness: 0.5, emissive: 0x7e22ce, emInt: 0.65 },
    };

    const rockMat = createMaterial(rockColors[itemId], {
      roughness: itemId === 'obsidian_core' ? 0.35 : 0.86,
      metalness: itemId === 'obsidian_core' ? 0.3 : 0.08,
    });
    const mainRock = new THREE.Mesh(new THREE.IcosahedronGeometry(0.92, 0), rockMat);
    mainRock.position.y = 0.68;
    mainRock.scale.set(1.15, 0.82, 1.0);
    g.add(mainRock);

    const sideRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 0), rockMat);
    sideRock.position.set(0.62, 0.38, 0.32);
    g.add(sideRock);

    const ns = nuggetSpecs[itemId];
    const nugMat = createMaterial(ns.color, {
      roughness: 0.28,
      metalness: ns.metalness,
      emissive: ns.emissive ?? 0x000000,
      emissiveIntensity: ns.emInt ?? 0,
    });
    const nuggetCount = itemId === 'river_stone' ? 2 : 5;
    for (let i = 0; i < nuggetCount; i++) {
      const a = (i / nuggetCount) * Math.PI * 2 + rand() * 0.4;
      const nug = new THREE.Mesh(new THREE.OctahedronGeometry(0.25 + rand() * 0.08, 0), nugMat);
      nug.position.set(Math.cos(a) * 0.72, 0.65 + (i % 2) * 0.35, Math.sin(a) * 0.68);
      nug.rotation.set(rand(), rand(), rand());
      g.add(nug);
    }
  } else if (itemId === 'starlight_prism') {
    radius = 1.25;
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 1.15, 0.6, 6),
      createMaterial(0x1e1b4b, { roughness: 0.5, metalness: 0.4 })
    );
    ped.position.y = 0.3;
    g.add(ped);

    const prismGroup = new THREE.Group();
    prismGroup.position.y = 1.7;

    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.68, 0),
      createMaterial(0x22d3ee, {
        roughness: 0.12,
        metalness: 0.65,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.85,
      })
    );
    core.scale.set(0.85, 1.35, 0.85);
    prismGroup.add(core);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.07, 6, 18),
      createMaterial(0xf0abfc, {
        roughness: 0.2,
        metalness: 0.6,
        emissive: 0xd946ef,
        emissiveIntensity: 0.7,
      })
    );
    ring.rotation.x = Math.PI * 0.38;
    prismGroup.add(ring);

    g.add(prismGroup);
    spinTarget = prismGroup;
  } else {
    radius = 1.05;
    const gemPalette: Record<string, { color: number; emissive: number; base: number }> = {
      amber_shard: { color: 0xf59e0b, emissive: 0xd97706, base: 0xa17c46 },
      sky_quartz: { color: 0x38bdf8, emissive: 0x0284c7, base: 0x64748b },
      amethyst_crystal: { color: 0xa855f7, emissive: 0x7e22ce, base: 0x3b2c59 },
      emerald_gem: { color: 0x10b981, emissive: 0x059669, base: 0x475569 },
      magma_ruby: { color: 0xf43f5e, emissive: 0xe11d48, base: 0x292524 },
    };
    const pal = gemPalette[itemId] ?? gemPalette.sky_quartz;

    const base = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.75, 0),
      createMaterial(pal.base, { roughness: 0.86 })
    );
    base.position.y = 0.35;
    base.scale.set(1.2, 0.58, 1.1);
    g.add(base);

    const crystalMat = createMaterial(pal.color, {
      roughness: 0.16,
      metalness: 0.32,
      emissive: pal.emissive,
      emissiveIntensity: 0.6,
    });
    const shardSpecs = [
      { x: 0, z: 0, h: 1.65, r: 0.3, tiltX: 0.06, tiltZ: -0.05 },
      { x: 0.42, z: 0.2, h: 1.18, r: 0.22, tiltX: 0.18, tiltZ: -0.35 },
      { x: -0.4, z: 0.18, h: 1.12, r: 0.21, tiltX: 0.22, tiltZ: 0.34 },
      { x: 0.12, z: -0.42, h: 1.0, r: 0.2, tiltX: -0.34, tiltZ: -0.1 },
      { x: -0.25, z: -0.32, h: 0.88, r: 0.18, tiltX: -0.28, tiltZ: 0.28 },
    ];
    for (const s of shardSpecs) {
      const shard = new THREE.Mesh(new THREE.ConeGeometry(s.r, s.h, 5), crystalMat);
      shard.position.set(s.x, 0.4 + s.h * 0.45, s.z);
      shard.rotation.set(s.tiltX, rand() * Math.PI, s.tiltZ);
      g.add(shard);
    }
  }

  enableShadows(g, true, true);
  return { group: g, radius, spinTarget };
}

function buildHeroRig(): {
  root: THREE.Group;
  body: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  toolGroup: THREE.Group;
  toolHead: THREE.Mesh;
  toolMat: THREE.MeshStandardMaterial;
  weaponGroup: THREE.Group;
  weaponBlade: THREE.Mesh;
  weaponMat: THREE.MeshStandardMaterial;
  slashArc: THREE.Mesh;
} {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const legMat = createMaterial(0x1e293b, { roughness: 0.85 });
  const leftLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.32, 4, 6), legMat);
  leftLeg.position.set(-0.2, 0.34, 0);
  body.add(leftLeg);

  const rightLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.32, 4, 6), legMat);
  rightLeg.position.set(0.2, 0.34, 0);
  body.add(rightLeg);

  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.42, 0.86, 7),
    createMaterial(0x0f766e, { roughness: 0.72 })
  );
  torso.position.y = 0.96;
  body.add(torso);

  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.41, 0.42, 0.16, 7),
    createMaterial(0x78350f, { roughness: 0.8 })
  );
  belt.position.y = 0.72;
  body.add(belt);

  const pack = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.62, 0.32),
    createMaterial(0x92400e, { roughness: 0.82 })
  );
  pack.position.set(0, 1.0, -0.34);
  body.add(pack);

  const packGem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.12, 0),
    createMaterial(0x38bdf8, { roughness: 0.2, emissive: 0x0284c7, emissiveIntensity: 0.7 })
  );
  packGem.position.set(0, 1.15, -0.52);
  body.add(packGem);

  const head = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.36, 1),
    createMaterial(0xf6c9a5, { roughness: 0.75 })
  );
  head.position.y = 1.66;
  body.add(head);

  const eyeMat = createMaterial(0x0f172a, { roughness: 0.3 });
  for (const ex of [-0.12, 0.12]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), eyeMat);
    eye.position.set(ex, 1.7, 0.32);
    body.add(eye);
  }

  const hatBrim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.6, 0.09, 8),
    createMaterial(0xb45309, { roughness: 0.78 })
  );
  hatBrim.position.y = 1.94;
  body.add(hatBrim);

  const hatCrown = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.38, 0.32, 7),
    createMaterial(0x92400e, { roughness: 0.78 })
  );
  hatCrown.position.y = 2.12;
  body.add(hatCrown);

  const hatBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.385, 0.39, 0.09, 7),
    createMaterial(0xfacc15, { roughness: 0.35, metalness: 0.5 })
  );
  hatBand.position.y = 2.01;
  body.add(hatBand);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.46, 1.25, 0);
  const leftArmMesh = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.11, 0.42, 4, 6),
    createMaterial(0x14b8a6, { roughness: 0.75 })
  );
  leftArmMesh.position.y = -0.22;
  leftArm.add(leftArmMesh);
  body.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.46, 1.25, 0);
  const rightArmMesh = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.11, 0.42, 4, 6),
    createMaterial(0x14b8a6, { roughness: 0.75 })
  );
  rightArmMesh.position.y = -0.22;
  rightArm.add(rightArmMesh);

  // Gathering Tool
  const toolGroup = new THREE.Group();
  toolGroup.position.set(0.02, -0.45, 0.22);
  toolGroup.rotation.x = Math.PI * 0.36;

  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.06, 1.05, 6),
    createMaterial(0x78350f, { roughness: 0.82 })
  );
  handle.position.y = 0.38;
  toolGroup.add(handle);

  const toolMat = createMaterial(0xa16207, { roughness: 0.38, metalness: 0.45 });
  const toolHead = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.18, 0.16), toolMat);
  toolHead.position.y = 0.86;
  toolGroup.add(toolHead);
  rightArm.add(toolGroup);

  // Combat Weapon (swaps in when fighting or holding an equipped weapon)
  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(0.02, -0.45, 0.24);
  weaponGroup.rotation.x = Math.PI * 0.42;
  weaponGroup.visible = false;

  const wGrip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.055, 0.45, 6),
    createMaterial(0x78350f, { roughness: 0.8 })
  );
  wGrip.position.y = 0.18;
  weaponGroup.add(wGrip);

  const wGuard = new THREE.Mesh(
    new THREE.BoxGeometry(0.44, 0.1, 0.14),
    createMaterial(0xf59e0b, { roughness: 0.35, metalness: 0.7 })
  );
  wGuard.position.y = 0.42;
  weaponGroup.add(wGuard);

  const weaponMat = createMaterial(0xe2e8f0, { roughness: 0.25, metalness: 0.8 });
  const weaponBlade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.32, 0.08), weaponMat);
  weaponBlade.position.y = 1.1;
  weaponGroup.add(weaponBlade);
  rightArm.add(weaponGroup);

  body.add(rightArm);

  // Combat slash arc visual flash
  const slashArc = new THREE.Mesh(
    new THREE.RingGeometry(1.1, 2.35, 18, 1, -Math.PI * 0.45, Math.PI * 0.9),
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  slashArc.rotation.x = -Math.PI / 2;
  slashArc.rotation.z = Math.PI / 2;
  slashArc.position.set(0, 1.15, 0.45);
  slashArc.visible = false;
  root.add(slashArc);

  enableShadows(root, true, true);
  return {
    root,
    body,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    toolGroup,
    toolHead,
    toolMat,
    weaponGroup,
    weaponBlade,
    weaponMat,
    slashArc,
  };
}

function getRarityLabel(rarity: TerraRarity, lang: 'ar' | 'en'): { label: string; cls: string } {
  const map: Record<TerraRarity, { ar: string; en: string; cls: string }> = {
    common: { ar: 'شائع', en: 'Common', cls: 'bg-slate-700/80 text-slate-200 border-slate-500/40' },
    uncommon: {
      ar: 'غير شائع',
      en: 'Uncommon',
      cls: 'bg-emerald-950/90 text-emerald-300 border-emerald-500/45',
    },
    rare: { ar: 'نادر', en: 'Rare', cls: 'bg-sky-950/90 text-sky-300 border-sky-400/45' },
    epic: {
      ar: 'ملحمي',
      en: 'Epic',
      cls: 'bg-fuchsia-950/90 text-fuchsia-300 border-fuchsia-400/50',
    },
    legendary: {
      ar: 'أسطوري',
      en: 'Legendary',
      cls: 'bg-amber-950/90 text-amber-300 border-amber-400/60',
    },
  };
  return { label: lang === 'ar' ? map[rarity].ar : map[rarity].en, cls: map[rarity].cls };
}

function canAffordCost(save: TerraCraftSave, cost: Partial<Record<TerraItemId, number>>): boolean {
  for (const [id, qty] of Object.entries(cost)) {
    const owned = save.inventory[id as TerraItemId] ?? 0;
    if (owned < (qty ?? 0)) return false;
  }
  return true;
}

export function TerraCraftGame({ lang, sfxEnabled = true, onExit }: TerraCraftGameProps) {
  const isAr = lang === 'ar';
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [save, setSave] = useState<TerraCraftSave>(() => loadTerraCraftSave());
  const saveRef = useRef<TerraCraftSave>(save);
  useEffect(() => {
    saveRef.current = save;
    saveTerraCraftSave(save);
  }, [save]);

  const [soundOn, setSoundOn] = useState<boolean>(sfxEnabled);
  const soundOnRef = useRef(soundOn);
  useEffect(() => {
    soundOnRef.current = soundOn;
    terraAudio.enabled = soundOn;
  }, [soundOn]);

  const [playerZone, setPlayerZone] = useState<PlayerZone>('main');
  const playerZoneRef = useRef<PlayerZone>('main');

  const [currentBiome, setCurrentBiome] = useState<TerraBiomeId>('forest');
  const [heroHp, setHeroHp] = useState<number>(HERO_MAX_HP);
  const heroHpRef = useRef<number>(HERO_MAX_HP);

  const [hunger, setHunger] = useState<number>(() => Math.round(save.hunger));
  const hungerRef = useRef<number>(save.hunger);
  const [energy, setEnergy] = useState<number>(() => Math.round(save.energy));
  const energyRef = useRef<number>(save.energy);

  const [clockHour, setClockHour] = useState<number>(() => save.timeOfDay);
  const [dayCount, setDayCount] = useState<number>(() => save.dayCount);
  const timeOfDayRef = useRef<number>(save.timeOfDay);
  const dayCountRef = useRef<number>(save.dayCount);
  const [activeMonstersCount, setActiveMonstersCount] = useState<number>(0);

  const [nearBed, setNearBed] = useState<boolean>(false);
  const [nearMerchant, setNearMerchant] = useState<boolean>(false);
  const [sleepingOverlay, setSleepingOverlay] = useState<boolean>(false);

  const [targetHud, setTargetHud] = useState<TargetHudInfo | null>(null);
  const [activeModal, setActiveModal] = useState<ModalTab | null>(null);
  const activeModalRef = useRef<ModalTab | null>(null);
  const [mapSnapshot, setMapSnapshot] = useState<MapSnapshot>({
    zone: 'main',
    heroX: 0,
    heroZ: 3.2,
    heroRotY: Math.PI,
    nodes: [],
    monsters: [],
    structures: [],
  });
  useEffect(() => {
    activeModalRef.current = activeModal;
  }, [activeModal]);

  const [indexFilter, setIndexFilter] = useState<'all' | TerraCategory>('all');
  const [discoveryBanner, setDiscoveryBanner] = useState<DiscoveryBanner | null>(null);
  const [notices, setNotices] = useState<FloatingNotice[]>([]);
  const [confirmReset, setConfirmReset] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  // Mobile virtual joystick state
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const joyInputRef = useRef<{ x: number; z: number }>({ x: 0, z: 0 });
  const joyPointerIdRef = useRef<number | null>(null);
  const joyOriginRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Refs bridging UI buttons to Three.js loop
  const harvestRequestRef = useRef(false);
  const attackRequestRef = useRef(false);
  const cameraNudgeRef = useRef(0);
  const teleportPlazaRef = useRef(false);
  const pendingStructureRef = useRef<PlacedStructure | null>(null);
  const clearStructuresRef = useRef(false);
  const despawnAllMonstersRef = useRef(false);

  const pushNotice = useCallback((text: string, tone: FloatingNotice['tone'] = 'emerald') => {
    const id = Date.now() + Math.floor(Math.random() * 999);
    setNotices((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setNotices((prev) => prev.filter((n) => n.id !== id));
    }, 2600);
  }, []);

  const showItemDiscovery = useCallback((itemId: TerraItemId, discoveredCount: number) => {
    setDiscoveryBanner({
      kind: 'item',
      itemId,
      discoveredCount,
      totalCount: TERRA_ITEMS.length,
    });
    window.setTimeout(() => {
      setDiscoveryBanner((cur) => (cur && cur.kind === 'item' && cur.itemId === itemId ? null : cur));
    }, 3600);
  }, []);

  const showMonsterDiscovery = useCallback((monsterId: TerraMonsterId, discoveredCount: number) => {
    setDiscoveryBanner({
      kind: 'monster',
      monsterId,
      discoveredCount,
      totalCount: TERRA_MONSTERS.length,
    });
    window.setTimeout(() => {
      setDiscoveryBanner((cur) =>
        cur && cur.kind === 'monster' && cur.monsterId === monsterId ? null : cur
      );
    }, 3800);
  }, []);

  // STRICT NIGHT-ONLY SLEEPING RULE (ONLY allowed at Night 21:00–05:59, NEVER at Sunset/Maghrib or Morning/Day!)
  const attemptSleepInBed = useCallback(() => {
    const phase = getTimePhase(timeOfDayRef.current);
    if (phase === 'morning') {
      if (soundOnRef.current) terraAudio.playLocked();
      pushNotice(
        isAr
          ? 'لا يمكنك النوم في الصباح أو النهار! النوم في الليل فقط (من 21:00)'
          : 'You cannot sleep in the Morning/Day! Sleep is Night-only (after 21:00)',
        'rose'
      );
      return;
    }
    if (phase === 'sunset') {
      if (soundOnRef.current) terraAudio.playLocked();
      pushNotice(
        isAr
          ? 'لا يمكنك النوم في وقت المغرب! انتظر دخول الليل (21:00)'
          : 'You cannot sleep at Sunset/Maghrib! Wait until Night (21:00)',
        'amber'
      );
      return;
    }

    // Night (21:00–05:59) -> Allowed!
    if (soundOnRef.current) terraAudio.playSleepMorning();
    setSleepingOverlay(true);
    const nextDay = dayCountRef.current + 1;
    dayCountRef.current = nextDay;
    timeOfDayRef.current = 6.0;
    setDayCount(nextDay);
    setClockHour(6.0);
    heroHpRef.current = HERO_MAX_HP;
    setHeroHp(HERO_MAX_HP);
    energyRef.current = 100;
    setEnergy(100);
    hungerRef.current = Math.max(hungerRef.current, 45);
    setHunger(Math.round(hungerRef.current));
    despawnAllMonstersRef.current = true;

    const updated: TerraCraftSave = {
      ...saveRef.current,
      dayCount: nextDay,
      timeOfDay: 6.0,
      energy: 100,
      hunger: Math.round(hungerRef.current),
    };
    saveRef.current = updated;
    setSave(updated);

    window.setTimeout(() => {
      setSleepingOverlay(false);
      pushNotice(
        isAr
          ? `صباح الخير! بدأ اليوم ${nextDay} وتمت استعادة صحتك وطاقتك بالكامل`
          : `Good Morning! Day ${nextDay} has begun & HP + Energy restored`,
        'sky'
      );
    }, 950);
  }, [isAr, pushNotice]);

  const attemptSleepRef = useRef(attemptSleepInBed);
  useEffect(() => {
    attemptSleepRef.current = attemptSleepInBed;
  }, [attemptSleepInBed]);

  const handleEatBerry = useCallback(() => {
    const cur = saveRef.current;
    const count = cur.inventory.forest_berry ?? 0;
    if (count <= 0) return;
    if (heroHpRef.current >= HERO_MAX_HP && hungerRef.current >= 98 && energyRef.current >= 98) {
      pushNotice(
        isAr ? 'صحتك وطاقتك وشبعك مكتملة بالفعل' : 'HP, Hunger & Energy are already full',
        'sky'
      );
      return;
    }
    const nextHp = Math.min(HERO_MAX_HP, heroHpRef.current + 20);
    const nextHunger = Math.min(100, hungerRef.current + 12);
    const nextEnergy = Math.min(100, energyRef.current + 10);
    heroHpRef.current = nextHp;
    hungerRef.current = nextHunger;
    energyRef.current = nextEnergy;
    setHeroHp(nextHp);
    setHunger(Math.round(nextHunger));
    setEnergy(Math.round(nextEnergy));

    const updated: TerraCraftSave = {
      ...cur,
      inventory: { ...cur.inventory, forest_berry: count - 1 },
      hunger: Math.round(nextHunger),
      energy: Math.round(nextEnergy),
    };
    saveRef.current = updated;
    setSave(updated);
    if (soundOnRef.current) terraAudio.playEat();
    pushNotice(
      isAr ? '+12 جوع · +10 طاقة · +20 صحة من التوت' : '+12 Hunger · +10 Energy · +20 HP from Berry',
      'emerald'
    );
  }, [isAr, pushNotice]);

  const handleTradeFood = useCallback(
    (food: TerraFoodSpec) => {
      if (playerZoneRef.current !== 'traders') {
        if (soundOnRef.current) terraAudio.playLocked();
        pushNotice(
          isAr
            ? 'اعبر الجسر الشرقي إلى جزيرة التجار أولاً لمقايضة الموارد بالطعام!'
            : 'Cross the east bridge to Traders Island first to trade resources for food!',
          'amber'
        );
        return;
      }
      const cur = saveRef.current;
      if (!canAffordCost(cur, food.cost)) {
        if (soundOnRef.current) terraAudio.playLocked();
        pushNotice(
          isAr ? 'الموارد غير كافية لهذه المقايضة' : 'Not enough resources for this trade',
          'rose'
        );
        return;
      }

      const nextInventory = { ...cur.inventory };
      for (const [id, qty] of Object.entries(food.cost)) {
        const key = id as TerraItemId;
        nextInventory[key] = Math.max(0, (nextInventory[key] ?? 0) - (qty ?? 0));
      }
      const nextFoodInv = {
        ...cur.foodInventory,
        [food.id]: (cur.foodInventory[food.id] ?? 0) + 1,
      };
      const updated: TerraCraftSave = {
        ...cur,
        inventory: nextInventory,
        foodInventory: nextFoodInv,
        xp: cur.xp + 12,
      };
      saveRef.current = updated;
      setSave(updated);
      if (soundOnRef.current) terraAudio.playTrade();
      pushNotice(
        isAr ? `تمت المقايضة: +1 ${food.nameAr}!` : `Traded: +1 ${food.nameEn}!`,
        'emerald'
      );
    },
    [isAr, pushNotice]
  );

  const handleEatFood = useCallback(
    (foodId: TerraFoodId) => {
      const cur = saveRef.current;
      const owned = cur.foodInventory[foodId] ?? 0;
      if (owned <= 0) return;
      if (hungerRef.current >= 99 && energyRef.current >= 99 && heroHpRef.current >= HERO_MAX_HP) {
        pushNotice(
          isAr ? 'أنت شبعان وطاقتك وصحتك مكتملة بالفعل' : 'Hunger, Energy & HP are already full',
          'sky'
        );
        return;
      }
      const spec = TERRA_FOOD_MAP[foodId];
      const nextHunger = Math.min(100, hungerRef.current + spec.hungerRestore);
      const nextEnergy = Math.min(100, energyRef.current + spec.energyRestore);
      const nextHp = Math.min(HERO_MAX_HP, heroHpRef.current + spec.hpRestore);
      hungerRef.current = nextHunger;
      energyRef.current = nextEnergy;
      heroHpRef.current = nextHp;
      setHunger(Math.round(nextHunger));
      setEnergy(Math.round(nextEnergy));
      setHeroHp(nextHp);

      const updated: TerraCraftSave = {
        ...cur,
        foodInventory: { ...cur.foodInventory, [foodId]: owned - 1 },
        hunger: Math.round(nextHunger),
        energy: Math.round(nextEnergy),
      };
      saveRef.current = updated;
      setSave(updated);
      if (soundOnRef.current) terraAudio.playEat();
      pushNotice(
        isAr
          ? `تناولت ${spec.nameAr} (+${spec.hungerRestore} جوع · +${spec.energyRestore} طاقة)`
          : `Ate ${spec.nameEn} (+${spec.hungerRestore} Hunger · +${spec.energyRestore} Energy)`,
        'emerald'
      );
    },
    [isAr, pushNotice]
  );

  const hasAffordableWorkshopItem = useMemo(() => {
    const toolOk = TERRA_RECIPES.some(
      (r) =>
        r.unlocksToolTier !== undefined &&
        r.unlocksToolTier === save.toolTier + 1 &&
        canAffordCost(save, r.cost)
    );
    const weaponOk = TERRA_WEAPONS.some(
      (w) => !save.unlockedWeapons.includes(w.id) && canAffordCost(save, w.cost)
    );
    return toolOk || weaponOk;
  }, [save]);

  const handleCraftWeapon = useCallback(
    (weapon: TerraWeaponSpec) => {
      const cur = saveRef.current;
      if (cur.unlockedWeapons.includes(weapon.id)) {
        const updated: TerraCraftSave = { ...cur, weaponId: weapon.id };
        saveRef.current = updated;
        setSave(updated);
        pushNotice(
          isAr ? `تم تجهيز: ${weapon.nameAr}` : `Equipped: ${weapon.nameEn}`,
          'sky'
        );
        return;
      }
      if (!canAffordCost(cur, weapon.cost)) {
        if (soundOnRef.current) terraAudio.playLocked();
        pushNotice(isAr ? 'الموارد غير كافية لصنع السلاح' : 'Not enough resources for this weapon', 'rose');
        return;
      }

      const nextInventory = { ...cur.inventory };
      for (const [id, qty] of Object.entries(weapon.cost)) {
        const key = id as TerraItemId;
        nextInventory[key] = Math.max(0, (nextInventory[key] ?? 0) - (qty ?? 0));
      }

      const updated: TerraCraftSave = {
        ...cur,
        inventory: nextInventory,
        unlockedWeapons: [...cur.unlockedWeapons, weapon.id],
        weaponId: weapon.id,
        xp: cur.xp + weapon.tier * 25,
      };
      saveRef.current = updated;
      setSave(updated);
      if (soundOnRef.current) terraAudio.playCraft();
      pushNotice(
        isAr ? `تم صنع وتجهيز: ${weapon.nameAr}!` : `Crafted & Equipped: ${weapon.nameEn}!`,
        'amber'
      );
    },
    [isAr, pushNotice]
  );

  const handleCraftRecipe = useCallback(
    (recipe: TerraRecipe) => {
      if (recipe.placeableKind && playerZoneRef.current !== 'main') {
        if (soundOnRef.current) terraAudio.playLocked();
        pushNotice(
          isAr
            ? 'البناء متاح في الجزيرة الرئيسية فقط! عد عبر الجسر للبناء'
            : 'Building is only allowed on the Main Island! Walk back across the bridge to build',
          'amber'
        );
        return;
      }
      const cur = saveRef.current;
      if (recipe.unlocksToolTier !== undefined && cur.toolTier >= recipe.unlocksToolTier) return;
      if (recipe.unlocksToolTier !== undefined && recipe.unlocksToolTier > cur.toolTier + 1) {
        pushNotice(
          isAr ? 'طوّر الأداة السابقة أولاً!' : 'Upgrade the previous tool tier first!',
          'amber'
        );
        return;
      }
      if (!canAffordCost(cur, recipe.cost)) {
        if (soundOnRef.current) terraAudio.playLocked();
        pushNotice(isAr ? 'الموارد غير كافية بعد' : 'Not enough resources yet', 'rose');
        return;
      }

      const nextInventory = { ...cur.inventory };
      for (const [id, qty] of Object.entries(recipe.cost)) {
        const key = id as TerraItemId;
        nextInventory[key] = Math.max(0, (nextInventory[key] ?? 0) - (qty ?? 0));
      }

      const nextTotal = { ...cur.totalCollected };
      const nextDiscovered = [...cur.discovered];
      let newlyDiscovered: TerraItemId | null = null;

      if (recipe.unlocksToolTier !== undefined || recipe.resultId === 'sky_beacon') {
        nextTotal[recipe.resultId] = (nextTotal[recipe.resultId] ?? 0) + 1;
        if (!nextDiscovered.includes(recipe.resultId)) {
          nextDiscovered.push(recipe.resultId);
          newlyDiscovered = recipe.resultId;
        }
      }

      let nextStructures = cur.structures;
      let newStructure: PlacedStructure | null = null;
      if (recipe.placeableKind) {
        newStructure = {
          id: `st_${Date.now()}_${Math.floor(Math.random() * 999)}`,
          kind: recipe.placeableKind,
          x: 0,
          z: 0,
          rotY: 0,
        };
        pendingStructureRef.current = newStructure;
        nextStructures = [...cur.structures.slice(-49), newStructure];
      }

      const itemSpec = TERRA_ITEM_MAP[recipe.resultId];
      const nextToolTier =
        recipe.unlocksToolTier !== undefined
          ? Math.max(cur.toolTier, recipe.unlocksToolTier)
          : cur.toolTier;

      const updated: TerraCraftSave = {
        ...cur,
        inventory: nextInventory,
        totalCollected: nextTotal,
        discovered: nextDiscovered,
        toolTier: nextToolTier,
        xp: cur.xp + (itemSpec?.xpValue ?? 40),
        structures: nextStructures,
      };
      saveRef.current = updated;
      setSave(updated);

      if (soundOnRef.current) {
        if (newlyDiscovered) terraAudio.playDiscovery();
        else terraAudio.playCraft();
      }
      if (newlyDiscovered) {
        showItemDiscovery(newlyDiscovered, nextDiscovered.length);
      }

      if (recipe.placeableKind) {
        setActiveModal(null);
        pushNotice(
          isAr ? `تم بناء ${recipe.nameAr.replace(/^[^:]+:\s*/, '')}!` : `Built ${recipe.nameEn}!`,
          'sky'
        );
      } else {
        pushNotice(
          isAr ? `تمت الترقية: ${itemSpec.nameAr}!` : `Upgraded to ${itemSpec.nameEn}!`,
          'amber'
        );
      }
    },
    [isAr, pushNotice, showItemDiscovery]
  );

  const handleResetProgress = useCallback(() => {
    const fresh = createDefaultTerraSave();
    saveRef.current = fresh;
    setSave(fresh);
    dayCountRef.current = fresh.dayCount;
    timeOfDayRef.current = fresh.timeOfDay;
    setDayCount(fresh.dayCount);
    setClockHour(fresh.timeOfDay);
    heroHpRef.current = HERO_MAX_HP;
    setHeroHp(HERO_MAX_HP);
    hungerRef.current = 100;
    setHunger(100);
    energyRef.current = 100;
    setEnergy(100);
    clearStructuresRef.current = true;
    despawnAllMonstersRef.current = true;
    teleportPlazaRef.current = true;
    setConfirmReset(false);
    setActiveModal(null);
    pushNotice(isAr ? 'تم بدء جزيرة جديدة' : 'Started a fresh island', 'sky');
  }, [isAr, pushNotice]);

  // Main Three.js Engine
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const probeCanvas = document.createElement('canvas');
    const probeGl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    let isSoftwareGl = false;
    if (probeGl) {
      const dbg = probeGl.getExtension('WEBGL_debug_renderer_info');
      const rName = dbg ? String(probeGl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
      isSoftwareGl = /SwiftShader|llvmpipe|Software|Mesa/i.test(rName);
    }

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 560);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    const skyColor = new THREE.Color(0x9bd7f2);
    const fogColor = new THREE.Color(0xa4dbf3);
    scene.background = skyColor;
    const fog = new THREE.FogExp2(fogColor.getHex(), 0.0044);
    scene.fog = fog;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(
      48,
      (container.clientWidth || 800) / (container.clientHeight || 560),
      0.3,
      420
    );

    const hemiLight = new THREE.HemisphereLight(0xa5e1ff, 0x3b4d3b, 0.72);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff4d6, 2.2);
    sunLight.position.set(36, 54, 28);
    if (!isSoftwareGl) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.camera.near = 10;
      sunLight.shadow.camera.far = 160;
      const d = 48;
      sunLight.shadow.camera.left = -d;
      sunLight.shadow.camera.right = d;
      sunLight.shadow.camera.top = d;
      sunLight.shadow.camera.bottom = -d;
      sunLight.shadow.bias = -0.0008;
    }
    scene.add(sunLight);
    scene.add(sunLight.target);

    const rimLight = new THREE.DirectionalLight(0xfde68a, 0.42);
    rimLight.position.set(-34, 22, -32);
    scene.add(rimLight);

    // One unified open-ocean 3D world: Main Resource Island + Sea Bridge + Traders' Island
    const terrain = buildTerrainMesh();
    scene.add(terrain);

    const ocean = new THREE.Mesh(
      new THREE.CircleGeometry(280, 56),
      new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        roughness: 0.22,
        metalness: 0.18,
        transparent: true,
        opacity: 0.88,
      })
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(26, -1.1, 0);
    scene.add(ocean);

    const plaza = buildCentralPlaza();
    scene.add(plaza);

    // Seamless Traders' Island ("جزيرة التجار") + Wooden Sea Bridge directly East of Main Island
    const tradersIsland = buildTradersIslandAndBridge();
    scene.add(tradersIsland.root);

    const { group: sceneryGroup, clouds, sunMesh, moonMesh, starPoints } = buildDistantScenery();
    scene.add(sceneryGroup);

    // Hero Explorer
    const hero = buildHeroRig();
    const heroPos = { x: 0, z: 3.2, rotY: Math.PI };
    hero.root.position.set(heroPos.x, getWorldGroundHeight(heroPos.x, heroPos.z), heroPos.z);
    scene.add(hero.root);

    let lastRenderedToolTier = -1;
    let lastRenderedWeaponId: TerraWeaponId | null | undefined = undefined;
    let combatPoseTimer = 0;

    const syncHeroGearAppearance = (tier: number, wId: TerraWeaponId | null) => {
      if (tier !== lastRenderedToolTier) {
        lastRenderedToolTier = tier;
        const spec = TERRA_TOOL_TIERS[tier] ?? TERRA_TOOL_TIERS[0];
        hero.toolMat.color.set(spec.headColor);
        hero.toolMat.metalness = tier >= 2 ? 0.8 : 0.25;
        hero.toolMat.roughness = tier >= 2 ? 0.24 : 0.55;
        if (spec.glowColor) {
          hero.toolMat.emissive.set(spec.glowColor);
          hero.toolMat.emissiveIntensity = 0.55;
        } else {
          hero.toolMat.emissive.set(0x000000);
          hero.toolMat.emissiveIntensity = 0;
        }
        const s = 1 + tier * 0.08;
        hero.toolHead.scale.set(s, s, s);
      }

      if (wId !== lastRenderedWeaponId) {
        lastRenderedWeaponId = wId;
        if (wId) {
          const wSpec = TERRA_WEAPON_MAP[wId];
          hero.weaponMat.color.set(wSpec.bladeColor);
          hero.weaponMat.metalness = wSpec.tier >= 3 ? 0.85 : 0.35;
          hero.weaponMat.roughness = wSpec.tier >= 3 ? 0.2 : 0.5;
          if (wSpec.glowColor) {
            hero.weaponMat.emissive.set(wSpec.glowColor);
            hero.weaponMat.emissiveIntensity = 0.65;
          } else {
            hero.weaponMat.emissive.set(0x000000);
            hero.weaponMat.emissiveIntensity = 0;
          }
          const lenScale = wSpec.id === 'copper_spear' || wSpec.id === 'gold_halberd' ? 1.38 : 1 + wSpec.tier * 0.06;
          const widthScale = wSpec.id === 'stone_axe' ? 1.85 : 1.0;
          hero.weaponBlade.scale.set(widthScale, lenScale, 1);
          (hero.slashArc.material as THREE.MeshBasicMaterial).color.set(wSpec.accentColor);
        }
      }
    };
    syncHeroGearAppearance(saveRef.current.toolTier, saveRef.current.weaponId);

    // Ground target ring
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
    });
    const targetRing = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.32, 24), ringMat);
    targetRing.rotation.x = -Math.PI / 2;
    targetRing.visible = false;
    scene.add(targetRing);

    // Spawn 84 resource nodes across all 4 biomes
    const nodePlan: Array<{
      itemId: TerraItemId;
      biome: TerraBiomeId;
      count: number;
      minR: number;
      maxR: number;
    }> = [
      { itemId: 'oak_wood', biome: 'forest', count: 8, minR: 9.5, maxR: 35 },
      { itemId: 'pine_resin', biome: 'forest', count: 5, minR: 13, maxR: 36 },
      { itemId: 'forest_berry', biome: 'forest', count: 5, minR: 9, maxR: 30 },
      { itemId: 'river_stone', biome: 'forest', count: 4, minR: 9, maxR: 28 },
      { itemId: 'golden_lotus', biome: 'forest', count: 3, minR: 22, maxR: 37 },
      { itemId: 'emerald_gem', biome: 'forest', count: 3, minR: 25, maxR: 38 },
      { itemId: 'river_stone', biome: 'highlands', count: 3, minR: 9.5, maxR: 22 },
      { itemId: 'coal_chunk', biome: 'highlands', count: 5, minR: 11, maxR: 30 },
      { itemId: 'raw_copper', biome: 'highlands', count: 5, minR: 12, maxR: 34 },
      { itemId: 'iron_ore', biome: 'highlands', count: 5, minR: 18, maxR: 37 },
      { itemId: 'sky_quartz', biome: 'highlands', count: 4, minR: 23, maxR: 38 },
      { itemId: 'cactus_fiber', biome: 'dunes', count: 6, minR: 10, maxR: 35 },
      { itemId: 'amber_shard', biome: 'dunes', count: 5, minR: 13, maxR: 35 },
      { itemId: 'pure_gold', biome: 'dunes', count: 4, minR: 22, maxR: 38 },
      { itemId: 'glow_shroom', biome: 'sanctuary', count: 5, minR: 10, maxR: 32 },
      { itemId: 'amethyst_crystal', biome: 'sanctuary', count: 5, minR: 13, maxR: 35 },
      { itemId: 'obsidian_core', biome: 'sanctuary', count: 3, minR: 22, maxR: 37 },
      { itemId: 'magma_ruby', biome: 'sanctuary', count: 3, minR: 25, maxR: 38 },
      { itemId: 'starlight_prism', biome: 'sanctuary', count: 3, minR: 28, maxR: 38.5 },
    ];

    const rand = seededRand(202604);
    const nodes: NodeRuntime[] = [];
    const clickableMeshes: THREE.Object3D[] = [...tradersIsland.clickables];
    let nextNodeId = 1;

    const biomeAngles: Record<TerraBiomeId, [number, number]> = {
      forest: [Math.PI + 0.14, Math.PI * 1.5 - 0.14],
      highlands: [Math.PI * 1.5 + 0.14, Math.PI * 2 - 0.14],
      dunes: [0.14, Math.PI * 0.5 - 0.14],
      sanctuary: [Math.PI * 0.5 + 0.14, Math.PI - 0.14],
    };

    for (const plan of nodePlan) {
      const [aMin, aMax] = biomeAngles[plan.biome];
      const spec = TERRA_ITEM_MAP[plan.itemId];
      for (let i = 0; i < plan.count; i++) {
        let px = 0;
        let pz = 0;
        let placed = false;
        for (let attempt = 0; attempt < 40; attempt++) {
          const angle = aMin + rand() * (aMax - aMin);
          const dist = plan.minR + rand() * (plan.maxR - plan.minR);
          const tx = Math.cos(angle) * dist;
          const tz = Math.sin(angle) * dist;
          // Keep bridge entrance corridor clear on East Coast
          if (tx > 29 && Math.abs(tz) < 5.0) continue;
          let clear = true;
          for (const existing of nodes) {
            if (Math.hypot(existing.x - tx, existing.z - tz) < 3.45) {
              clear = false;
              break;
            }
          }
          if (clear) {
            px = tx;
            pz = tz;
            placed = true;
            break;
          }
        }
        if (!placed) continue;

        const py = getGroundHeight(px, pz);
        const built = buildResourceNodeMesh(plan.itemId, rand);
        const baseScale = 0.92 + rand() * 0.2;
        built.group.position.set(px, py, pz);
        built.group.rotation.y = rand() * Math.PI * 2;
        built.group.scale.setScalar(baseScale);

        const nodeId = nextNodeId++;
        built.group.traverse((child) => {
          child.userData.clickKind = 'node';
          child.userData.nodeId = nodeId;
          if ((child as THREE.Mesh).isMesh) clickableMeshes.push(child);
        });
        scene.add(built.group);

        const maxHp = getNodeMaxHp(spec.minToolTier);
        nodes.push({
          id: nodeId,
          itemId: plan.itemId,
          biome: plan.biome,
          x: px,
          y: py,
          z: pz,
          radius: built.radius * baseScale,
          maxHp,
          hp: maxHp,
          active: true,
          respawnTimer: 0,
          hitShake: 0,
          mesh: built.group,
          baseScale,
          spinTarget: built.spinTarget,
        });
      }
    }

    // Structures runtime (House, Bed, Campfire, Lantern, Totem, Beacon)
    const structuresRuntime: StructureRuntime[] = [];
    const spawnStructureInScene = (st: PlacedStructure) => {
      const built = buildPlaceableStructureMesh(st.kind);
      const sy = getGroundHeight(st.x, st.z);
      built.group.position.set(st.x, sy, st.z);
      built.group.rotation.y = st.rotY;
      built.group.traverse((child) => {
        if (st.kind === 'bed') {
          child.userData.clickKind = 'bed';
          child.userData.structureId = st.id;
          if ((child as THREE.Mesh).isMesh) clickableMeshes.push(child);
        }
      });
      scene.add(built.group);
      structuresRuntime.push({
        id: st.id,
        kind: st.kind,
        x: st.x,
        z: st.z,
        group: built.group,
        animPart: built.animPart,
      });
    };
    for (const st of saveRef.current.structures) {
      spawnStructureInScene(st);
    }

    // Active Dusk & Night Monsters runtime
    const monsters: MonsterRuntime[] = [];
    let nextMonsterRuntimeId = 1;
    let monsterSpawnTimer = 0;

    const removeMonsterFromScene = (idx: number) => {
      const m = monsters[idx];
      scene.remove(m.mesh);
      // Clean clickable refs belonging to this monster
      for (let i = clickableMeshes.length - 1; i >= 0; i--) {
        if (clickableMeshes[i].userData.monsterRuntimeId === m.id) {
          clickableMeshes.splice(i, 1);
        }
      }
      m.mesh.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) mesh.material.forEach((mm) => mm.dispose());
          else mesh.material?.dispose();
        }
      });
      monsters.splice(idx, 1);
    };

    const spawnBiomeMonster = (phase: TimePhase) => {
      if (monsters.length >= 8) return;
      // Pick one of the 8 monsters (prefer biomes & ensure all 8 appear across dusk/night)
      const candidates = TERRA_MONSTERS.filter((m) =>
        phase === 'sunset' ? m.id !== 'obsidian_drake' : true
      );
      // Slight preference toward monster types not yet currently spawned
      const activeTypes = new Set(monsters.map((m) => m.monsterId));
      const missing = candidates.filter((c) => !activeTypes.has(c.id));
      const pool = missing.length > 0 ? missing : candidates;
      const spec = pool[Math.floor(Math.random() * pool.length)];

      const [aMin, aMax] = biomeAngles[spec.biome];
      const angle = aMin + Math.random() * (aMax - aMin);
      const dist = 14 + Math.random() * 22;
      const sx = Math.cos(angle) * dist;
      const sz = Math.sin(angle) * dist;

      // Avoid spawning right on top of hero, bridge mouth, or inside a house safe zone
      if (sx > 30 && Math.abs(sz) < 5.5) return;
      if (Math.hypot(sx - heroPos.x, sz - heroPos.z) < 8) return;
      for (const st of structuresRuntime) {
        if (st.kind === 'house' && Math.hypot(sx - st.x, sz - st.z) < 8) return;
      }

      const built = buildMonsterMesh(spec.id);
      const sy = getGroundHeight(sx, sz) + built.hoverBaseY;
      built.group.position.set(sx, sy, sz);

      const runtimeId = nextMonsterRuntimeId++;
      built.group.traverse((child) => {
        child.userData.clickKind = 'monster';
        child.userData.monsterRuntimeId = runtimeId;
        if ((child as THREE.Mesh).isMesh) clickableMeshes.push(child);
      });
      scene.add(built.group);

      monsters.push({
        id: runtimeId,
        monsterId: spec.id,
        biome: spec.biome,
        x: sx,
        z: sz,
        rotY: Math.random() * Math.PI * 2,
        homeX: sx,
        homeZ: sz,
        hp: spec.maxHp,
        maxHp: spec.maxHp,
        radius: built.radius,
        hoverBaseY: built.hoverBaseY,
        hitFlash: 0,
        attackCd: 0.6,
        patrolAngle: Math.random() * Math.PI * 2,
        patrolTimer: 2 + Math.random() * 3,
        mesh: built.group,
        wings: built.wings,
        animPart: built.animPart,
      });
    };

    // Particles & Loot Orbs
    const particles: ParticleRuntime[] = [];
    const lootOrbs: LootOrbRuntime[] = [];
    const particleGeo = new THREE.OctahedronGeometry(0.14, 0);
    const orbGeo = new THREE.OctahedronGeometry(0.22, 0);

    const spawnBurst = (x: number, y: number, z: number, colorHex: string, count: number) => {
      const mat = createMaterial(colorHex, {
        roughness: 0.35,
        emissive: colorHex,
        emissiveIntensity: 0.35,
      });
      for (let i = 0; i < count; i++) {
        const m = new THREE.Mesh(particleGeo, mat);
        m.position.set(x, y + 0.7, z);
        const a = Math.random() * Math.PI * 2;
        const spd = 2.2 + Math.random() * 3.8;
        scene.add(m);
        particles.push({
          mesh: m,
          vx: Math.cos(a) * spd,
          vy: 3.4 + Math.random() * 3.6,
          vz: Math.sin(a) * spd,
          life: 0,
          maxLife: 0.55 + Math.random() * 0.3,
          rotSpeed: (Math.random() - 0.5) * 12,
        });
      }
    };

    const spawnLootOrbs = (x: number, y: number, z: number, colorHex: string, count: number) => {
      const mat = createMaterial(colorHex, {
        roughness: 0.15,
        metalness: 0.35,
        emissive: colorHex,
        emissiveIntensity: 0.7,
      });
      for (let i = 0; i < count; i++) {
        const m = new THREE.Mesh(orbGeo, mat);
        const a = Math.random() * Math.PI * 2;
        const spd = 2.4 + Math.random() * 2.0;
        m.position.set(x, y + 0.9, z);
        scene.add(m);
        lootOrbs.push({
          mesh: m,
          x,
          y: y + 0.9,
          z,
          vx: Math.cos(a) * spd,
          vy: 4.5 + Math.random() * 1.8,
          vz: Math.sin(a) * spd,
          age: 0,
        });
      }
    };

    // Input & camera state
    const keys = new Set<string>();
    let cameraYaw = 0.25;
    let cameraPitch = 0.62;
    let isDragging = false;
    let dragMoved = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let activeDragPointerId: number | null = null;
    let autoTargetNode: NodeRuntime | null = null;
    let autoTargetMonster: MonsterRuntime | null = null;

    let swingTimer = 0;
    let slashTimer = 0;
    let harvestCooldown = 0;
    let attackCooldown = 0;
    let walkCycle = 0;

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'm') {
        setActiveModal((cur) => (cur === 'map' ? null : 'map'));
        return;
      }
      if (k === 'h') {
        setActiveModal((cur) => (cur === 'guide' ? null : 'guide'));
        return;
      }
      if (activeModalRef.current) {
        if (e.key === 'Escape') setActiveModal(null);
        return;
      }
      keys.add(k);
      if (k === 'f') {
        attackRequestRef.current = true;
      } else if (k === ' ' || k === 'e' || k === 'enter') {
        if (
          Math.hypot(
            heroPos.x - FOOD_MERCHANT_TALK_POS.x,
            heroPos.z - FOOD_MERCHANT_TALK_POS.z
          ) <= 5.4
        ) {
          setActiveModal('merchant');
          return;
        }
        if (playerZoneRef.current !== 'main') return;
        // Smart action: if a monster is right next to player, attack; else harvest
        const closeMonster = monsters.find(
          (m) => Math.hypot(m.x - heroPos.x, m.z - heroPos.z) <= 4.8
        );
        if (closeMonster) attackRequestRef.current = true;
        else harvestRequestRef.current = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    const onWindowBlur = () => {
      keys.clear();
      joyInputRef.current = { x: 0, z: 0 };
      setJoyKnob({ x: 0, y: 0 });
      isDragging = false;
      activeDragPointerId = null;
    };

    const onCanvasPointerDown = (e: PointerEvent) => {
      if (activeModalRef.current) return;
      isDragging = true;
      dragMoved = false;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      activeDragPointerId = e.pointerId;
    };
    const onCanvasPointerMove = (e: PointerEvent) => {
      if (!isDragging || e.pointerId !== activeDragPointerId) return;
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      if (Math.hypot(dx, dy) > 7) dragMoved = true;
      if (dragMoved) {
        cameraYaw -= dx * 0.0068;
        cameraPitch = THREE.MathUtils.clamp(cameraPitch + dy * 0.0042, 0.36, 0.92);
        dragStartX = e.clientX;
        dragStartY = e.clientY;
      }
    };
    const onCanvasPointerUp = (e: PointerEvent) => {
      if (e.pointerId !== activeDragPointerId) return;
      const wasTap = isDragging && !dragMoved;
      isDragging = false;
      activeDragPointerId = null;

      if (wasTap && !activeModalRef.current) {
        const rect = renderer.domElement.getBoundingClientRect();
        _ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        _raycaster.setFromCamera(_ndc, camera);
        const hits = _raycaster.intersectObjects(clickableMeshes, false);
        if (hits.length > 0) {
          const ud = hits[0].object.userData;
          if (ud.clickKind === 'merchant') {
            if (Math.hypot(heroPos.x - FOOD_MERCHANT_POS.x, heroPos.z - FOOD_MERCHANT_POS.z) <= 10.5) {
              setActiveModal('merchant');
            } else {
              pushNotice(
                isAr
                  ? 'اقترب من تاجر الطعام في جزيرة التجار للتحدث معه'
                  : 'Walk closer to the Food Merchant on Traders Island to talk',
                'amber'
              );
            }
            return;
          }
          if (ud.clickKind === 'future_merchant') {
            pushNotice(
              isAr
                ? 'موقع متجر محجوز في جزيرة التجار لتاجر جديد سيُضاف لاحقاً!'
                : 'Reserved bazaar plot on Traders Island for a future merchant!',
              'sky'
            );
            return;
          }
          if (ud.clickKind === 'bed') {
            attemptSleepRef.current();
            return;
          }
          if (ud.clickKind === 'monster') {
            const foundM = monsters.find((m) => m.id === ud.monsterRuntimeId);
            if (foundM) {
              autoTargetMonster = foundM;
              autoTargetNode = null;
              if (Math.hypot(foundM.x - heroPos.x, foundM.z - heroPos.z) <= 5.2) {
                attackRequestRef.current = true;
              }
              return;
            }
          }
          if (ud.clickKind === 'node') {
            const foundN = nodes.find((n) => n.id === ud.nodeId && n.active);
            if (foundN) {
              autoTargetNode = foundN;
              autoTargetMonster = null;
              if (Math.hypot(foundN.x - heroPos.x, foundN.z - heroPos.z) <= 4.6) {
                harvestRequestRef.current = true;
              }
            }
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    renderer.domElement.addEventListener('pointerdown', onCanvasPointerDown);
    window.addEventListener('pointermove', onCanvasPointerMove);
    window.addEventListener('pointerup', onCanvasPointerUp);
    window.addEventListener('pointercancel', onCanvasPointerUp);

    const performHarvestOn = (node: NodeRuntime) => {
      if (playerZoneRef.current !== 'main') return;
      if (energyRef.current < 4) {
        if (soundOnRef.current) terraAudio.playLocked();
        pushNotice(
          isAr
            ? 'طاقتك منخفضة! تناول طعاماً من التاجر أو استرح قليلاً'
            : 'Low Energy! Eat food from the Merchant or rest briefly',
          'amber'
        );
        return;
      }

      const spec = TERRA_ITEM_MAP[node.itemId];
      const curSave = saveRef.current;

      combatPoseTimer = 0;
      heroPos.rotY = Math.atan2(node.x - heroPos.x, node.z - heroPos.z);
      swingTimer = 0.28;
      harvestCooldown = 0.32;

      if (curSave.toolTier < spec.minToolTier) {
        node.hitShake = 0.18;
        if (soundOnRef.current) terraAudio.playLocked();
        const reqTool = TERRA_TOOL_TIERS[spec.minToolTier];
        pushNotice(
          isAr
            ? `يحتاج إلى ${reqTool.nameAr} (من الورشة)`
            : `Requires ${reqTool.nameEn} (craft in Workshop)`,
          'rose'
        );
        return;
      }

      energyRef.current = Math.max(0, energyRef.current - 4);
      const power = TERRA_TOOL_TIERS[curSave.toolTier]?.power ?? 1;
      node.hp = Math.max(0, node.hp - power);
      node.hitShake = 0.24;

      if (soundOnRef.current) {
        if (spec.category === 'flora') terraAudio.playChop();
        else if (spec.category === 'gem') terraAudio.playCrystal();
        else terraAudio.playMine();
      }
      spawnBurst(node.x, node.y, node.z, spec.color, node.hp <= 0 ? 11 : 5);

      if (node.hp <= 0) {
        node.active = false;
        node.respawnTimer = 14 + Math.random() * 7;
        node.mesh.visible = false;
        if (autoTargetNode?.id === node.id) autoTargetNode = null;

        const yieldQty = curSave.toolTier >= spec.minToolTier + 2 ? 2 : 1;
        spawnLootOrbs(node.x, node.y, node.z, spec.accent, yieldQty + 1);

        const nextInventory = {
          ...curSave.inventory,
          [node.itemId]: (curSave.inventory[node.itemId] ?? 0) + yieldQty,
        };
        const nextTotal = {
          ...curSave.totalCollected,
          [node.itemId]: (curSave.totalCollected[node.itemId] ?? 0) + yieldQty,
        };
        const nextDiscovered = [...curSave.discovered];
        const isFirstDiscovery = !nextDiscovered.includes(node.itemId);
        if (isFirstDiscovery) nextDiscovered.push(node.itemId);

        const updated: TerraCraftSave = {
          ...curSave,
          inventory: nextInventory,
          totalCollected: nextTotal,
          discovered: nextDiscovered,
          xp: curSave.xp + spec.xpValue * yieldQty,
          harvestCount: curSave.harvestCount + 1,
        };
        saveRef.current = updated;
        setSave(updated);

        if (soundOnRef.current) {
          window.setTimeout(() => {
            if (!soundOnRef.current) return;
            if (isFirstDiscovery) terraAudio.playDiscovery();
            else terraAudio.playPickup();
          }, 110);
        }

        if (isFirstDiscovery) {
          showItemDiscovery(node.itemId, nextDiscovered.length);
        } else {
          pushNotice(
            `+${yieldQty} ${isAr ? spec.nameAr : spec.nameEn}`,
            spec.rarity === 'legendary' || spec.rarity === 'epic' ? 'amber' : 'emerald'
          );
        }
      }
    };

    const performCombatStrike = (preferredMonster?: MonsterRuntime | null) => {
      if (playerZoneRef.current !== 'main') {
        pushNotice(
          isAr ? 'جزيرة التجار والجسر منطقة آمنة بلا وحوش!' : 'Traders Island & Bridge are peaceful safe zones!',
          'sky'
        );
        return;
      }
      const curSave = saveRef.current;
      const weapon = curSave.weaponId ? TERRA_WEAPON_MAP[curSave.weaponId] : null;
      // STRICT RULE: Pickaxe / Gathering Tool CANNOT kill or damage monsters — requires a crafted combat Weapon!
      if (!weapon) {
        swingTimer = 0.22;
        attackCooldown = 0.45;
        if (soundOnRef.current) terraAudio.playLocked();
        pushNotice(
          isAr
            ? 'المعول للتجميع فقط ولا يقتل الوحوش! اصنع سلاحاً من الورشة للقتال'
            : 'Pickaxe is for gathering only and cannot kill monsters! Craft a Weapon in Workshop',
          'rose'
        );
        return;
      }
      if (energyRef.current < 5) {
        if (soundOnRef.current) terraAudio.playLocked();
        pushNotice(
          isAr
            ? 'طاقتك منخفضة للقتال! تناول طعاماً من التاجر أو استرح'
            : 'Energy too low to fight! Eat food from the Merchant or rest',
          'amber'
        );
        return;
      }

      energyRef.current = Math.max(0, energyRef.current - 5);
      const dmg = weapon.damage;
      const reach = weapon.range;
      attackCooldown = weapon.cooldown;
      swingTimer = 0.26;
      slashTimer = 0.16;
      combatPoseTimer = 3.5;

      if (soundOnRef.current) terraAudio.playSlash();

      // Hit closest monster (or preferred monster) within reach + splash arc
      let target = preferredMonster ?? null;
      if (!target || !monsters.includes(target)) {
        let bestDist = reach + 1.1;
        for (const m of monsters) {
          const d = Math.hypot(m.x - heroPos.x, m.z - heroPos.z);
          if (d < bestDist) {
            bestDist = d;
            target = m;
          }
        }
      }

      if (target) {
        const d = Math.hypot(target.x - heroPos.x, target.z - heroPos.z);
        heroPos.rotY = Math.atan2(target.x - heroPos.x, target.z - heroPos.z);
        if (d <= reach + target.radius) {
          target.hp -= dmg;
          target.hitFlash = 0.22;
          // Knockback away from hero
          if (d > 0.01) {
            target.x += ((target.x - heroPos.x) / d) * 1.15;
            target.z += ((target.z - heroPos.z) / d) * 1.15;
          }
          const mSpec = TERRA_MONSTER_MAP[target.monsterId];
          spawnBurst(target.x, getGroundHeight(target.x, target.z) + 0.6, target.z, mSpec.accentColor, 8);

          if (target.hp <= 0) {
            const mIdx = monsters.indexOf(target);
            const dropId = mSpec.drops[Math.floor(Math.random() * mSpec.drops.length)];
            const dropSpec = TERRA_ITEM_MAP[dropId];
            const mx = target.x;
            const mz = target.z;
            const my = getGroundHeight(mx, mz);

            if (autoTargetMonster?.id === target.id) autoTargetMonster = null;
            if (mIdx >= 0) removeMonsterFromScene(mIdx);

            spawnBurst(mx, my + 0.6, mz, mSpec.primaryColor, 14);
            spawnLootOrbs(mx, my, mz, dropSpec.accent, 2);

            const latest = saveRef.current;
            const nextInv = { ...latest.inventory, [dropId]: (latest.inventory[dropId] ?? 0) + 1 };
            const nextTot = {
              ...latest.totalCollected,
              [dropId]: (latest.totalCollected[dropId] ?? 0) + 1,
            };
            const nextDiscItems = latest.discovered.includes(dropId)
              ? latest.discovered
              : [...latest.discovered, dropId];
            const isNewMonster = !latest.discoveredMonsters.includes(mSpec.id);
            const nextDiscMonsters = isNewMonster
              ? [...latest.discoveredMonsters, mSpec.id]
              : latest.discoveredMonsters;
            const nextDefeated = {
              ...latest.monstersDefeated,
              [mSpec.id]: (latest.monstersDefeated[mSpec.id] ?? 0) + 1,
            };

            const updated: TerraCraftSave = {
              ...latest,
              inventory: nextInv,
              totalCollected: nextTot,
              discovered: nextDiscItems,
              discoveredMonsters: nextDiscMonsters,
              monstersDefeated: nextDefeated,
              xp: latest.xp + mSpec.xpValue,
            };
            saveRef.current = updated;
            setSave(updated);

            if (soundOnRef.current) {
              if (isNewMonster) terraAudio.playDiscovery();
              else terraAudio.playMonsterDefeat();
            }

            if (isNewMonster) {
              showMonsterDiscovery(mSpec.id, nextDiscMonsters.length);
            } else {
              pushNotice(
                isAr
                  ? `هزمت ${mSpec.nameAr}! (+1 ${dropSpec.nameAr})`
                  : `Defeated ${mSpec.nameEn}! (+1 ${dropSpec.nameEn})`,
                'purple'
              );
            }
          }
        }
      }
    };

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 560;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObs = new ResizeObserver(handleResize);
    resizeObs.observe(container);

    let rafId = 0;
    let timeoutId = 0;
    let stopped = false;
    let lastTime = performance.now();
    let hudTickAccum = 0;
    let timeSaveAccum = 0;
    let hpRegenAccum = 0;
    let starveAccum = 0;
    let starveNoticeCd = 0;
    let lastBiomeReported: TerraBiomeId = 'forest';
    let lastTargetKey = '';
    let lastPhase: TimePhase = getTimePhase(timeOfDayRef.current);
    let lastNearBed = false;
    let lastNearMerchant = false;
    let lastZoneReported: PlayerZone = 'main';
    let greetedTradersIsland = false;

    const scheduleNext = (fn: () => void) => {
      if (stopped) return;
      if (isSoftwareGl) {
        const gl = renderer.getContext();
        const gl2 = gl as WebGL2RenderingContext;
        if (typeof gl2.fenceSync === 'function') {
          const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          if (sync) gl2.deleteSync(sync);
        }
        timeoutId = window.setTimeout(fn, 68);
      } else {
        rafId = window.requestAnimationFrame(fn);
      }
    };

    const tick = () => {
      if (stopped) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.008, (now - lastTime) / 1000));
      lastTime = now;
      const tSec = now * 0.001;

      const curZone = getPlayerZone(heroPos.x, heroPos.z);
      playerZoneRef.current = curZone;
      const onMainIsland = curZone === 'main';
      const onTradersIsland = curZone === 'traders';

      syncHeroGearAppearance(saveRef.current.toolTier, saveRef.current.weaponId);

      // Show weapon in hand ONLY if player owns a weapon and recently fought / monsters are active on Main Island
      const showWeapon =
        onMainIsland &&
        Boolean(saveRef.current.weaponId) &&
        (combatPoseTimer > 0 || monsters.length > 0);
      hero.weaponGroup.visible = showWeapon;
      hero.toolGroup.visible = !showWeapon;
      if (combatPoseTimer > 0) combatPoseTimer = Math.max(0, combatPoseTimer - dt);

      // Advance Day / Sunset (Maghrib) / Night clock (paused while modal is open)
      if (!activeModalRef.current) {
        let nextH = timeOfDayRef.current + dt * HOURS_PER_SECOND;
        if (nextH >= 24) {
          nextH -= 24;
          dayCountRef.current += 1;
          setDayCount(dayCountRef.current);
        }
        timeOfDayRef.current = nextH;
      }

      const curHour = timeOfDayRef.current;
      const curPhase = getTimePhase(curHour);

      // Phase transition announcements
      if (curPhase !== lastPhase) {
        if (curPhase === 'sunset') {
          if (soundOnRef.current) terraAudio.playDuskWarning();
          pushNotice(
            isAr
              ? 'دخل وقت المغرب (18:00)! الوحوش بدأت تظهر في الجزيرة!'
              : 'Sunset (18:00)! Monsters are emerging across the island!',
            'amber'
          );
          // Immediately spawn 3 starter dusk monsters across biomes
          for (let i = 0; i < 3; i++) spawnBiomeMonster('sunset');
        } else if (curPhase === 'night') {
          pushNotice(
            isAr
              ? 'دخل الليل (21:00) — يمكنك الآن النوم في السرير أو قتال وحوش الليل!'
              : 'Nightfall (21:00) — You can now sleep in a Bed or battle Night monsters!',
            'purple'
          );
        } else if (curPhase === 'morning') {
          despawnAllMonstersRef.current = true;
          pushNotice(
            isAr ? 'أشرق الصباح (06:00)! اختفت الوحوش بأمان' : 'Sunrise (06:00)! Night monsters have vanished',
            'sky'
          );
        }
        lastPhase = curPhase;
      }

      // Dynamic Sky, Fog, Sun/Moon & Lighting transitions across Morning -> Sunset -> Night
      let nightWeight = 0;
      let sunsetWeight = 0;
      if (curHour >= 17 && curHour < 19.5) {
        sunsetWeight = THREE.MathUtils.smoothstep(curHour, 17, 18.4);
      } else if (curHour >= 19.5 && curHour < 21.5) {
        const t = THREE.MathUtils.smoothstep(curHour, 19.5, 21.2);
        sunsetWeight = 1 - t;
        nightWeight = t;
      } else if (curHour >= 21.5 || curHour < 5.2) {
        nightWeight = 1;
      } else if (curHour >= 5.2 && curHour < 6.8) {
        const t = THREE.MathUtils.smoothstep(curHour, 5.2, 6.8);
        nightWeight = 1 - t;
        sunsetWeight = Math.sin(t * Math.PI) * 0.65;
      }

      skyColor.copy(_skyDay).lerp(_skySunset, sunsetWeight).lerp(_skyNight, nightWeight);
      fogColor.copy(_fogDay).lerp(_fogSunset, sunsetWeight).lerp(_fogNight, nightWeight);
      fog.color.copy(fogColor);

      sunLight.color.copy(_sunDay).lerp(_sunSunset, sunsetWeight).lerp(_sunNight, nightWeight);
      sunLight.intensity = THREE.MathUtils.lerp(2.2, 0.72, nightWeight);
      hemiLight.intensity = THREE.MathUtils.lerp(0.76, 0.36, nightWeight);

      // Orbit Sun & Moon cleanly across sky arc
      const sunAngle = ((curHour - 6) / 24) * Math.PI * 2;
      sunMesh.position.set(Math.cos(sunAngle) * 105, Math.sin(sunAngle) * 78 + 4, -42);
      sunMesh.visible = sunMesh.position.y > -8;
      moonMesh.position.set(-Math.cos(sunAngle) * 105, -Math.sin(sunAngle) * 78 + 4, -42);
      moonMesh.visible = moonMesh.position.y > -8;
      (starPoints.material as THREE.PointsMaterial).opacity = Math.min(1, nightWeight * 0.95 + sunsetWeight * 0.25);

      // Handle structure clearing
      if (clearStructuresRef.current) {
        clearStructuresRef.current = false;
        for (const st of structuresRuntime) scene.remove(st.group);
        structuresRuntime.length = 0;
      }

      // Handle newly built 3D structure placement (Main Island only)
      if (pendingStructureRef.current && onMainIsland) {
        const pending = pendingStructureRef.current;
        pendingStructureRef.current = null;
        const placeDist = pending.kind === 'house' ? 4.4 : 2.7;
        let sx = heroPos.x + Math.sin(heroPos.rotY) * placeDist;
        let sz = heroPos.z + Math.cos(heroPos.rotY) * placeDist;
        const sr = Math.hypot(sx, sz);
        if (sr > PLAY_LIMIT_RADIUS - 2.5) {
          sx = (sx / sr) * (PLAY_LIMIT_RADIUS - 2.5);
          sz = (sz / sr) * (PLAY_LIMIT_RADIUS - 2.5);
        }
        pending.x = sx;
        pending.z = sz;
        pending.rotY = heroPos.rotY + Math.PI;
        spawnStructureInScene(pending);
        spawnBurst(sx, getGroundHeight(sx, sz), sz, '#fde047', 16);

        const updatedSave: TerraCraftSave = {
          ...saveRef.current,
          structures: saveRef.current.structures.map((s) =>
            s.id === pending.id ? { ...s, x: sx, z: sz, rotY: pending.rotY } : s
          ),
        };
        saveRef.current = updatedSave;
        setSave(updatedSave);
      }

      // Handle despawning all monsters (at Sunrise or Sleep)
      if (despawnAllMonstersRef.current) {
        despawnAllMonstersRef.current = false;
        autoTargetMonster = null;
        while (monsters.length > 0) {
          const m = monsters[monsters.length - 1];
          spawnBurst(m.x, getGroundHeight(m.x, m.z) + 0.6, m.z, '#fde047', 6);
          removeMonsterFromScene(monsters.length - 1);
        }
      }

      // Spawn monsters continuously during Sunset (Maghrib) & Night on Main Island!
      if ((curPhase === 'sunset' || curPhase === 'night') && !activeModalRef.current) {
        monsterSpawnTimer -= dt;
        if (monsterSpawnTimer <= 0) {
          monsterSpawnTimer = curPhase === 'night' ? 4.8 : 6.2;
          spawnBiomeMonster(curPhase);
        }
      }

      if (teleportPlazaRef.current) {
        teleportPlazaRef.current = false;
        heroPos.x = 0;
        heroPos.z = 3.2;
        heroPos.rotY = Math.PI;
        autoTargetNode = null;
        autoTargetMonster = null;
        spawnBurst(0, 0.5, 3.2, '#38bdf8', 10);
      }

      // Camera rotation
      if (keys.has('q')) cameraYaw += 1.8 * dt;
      if (keys.has('r')) cameraYaw -= 1.8 * dt;
      if (cameraNudgeRef.current !== 0) {
        cameraYaw += cameraNudgeRef.current * 0.42;
        cameraNudgeRef.current = 0;
      }

      // Hero movement
      let moveRight = 0;
      let moveForward = 0;
      if (!activeModalRef.current) {
        if (keys.has('w') || keys.has('arrowup')) moveForward += 1;
        if (keys.has('s') || keys.has('arrowdown')) moveForward -= 1;
        if (keys.has('d') || keys.has('arrowright')) moveRight += 1;
        if (keys.has('a') || keys.has('arrowleft')) moveRight -= 1;
        moveRight += joyInputRef.current.x;
        moveForward += -joyInputRef.current.z;
      }

      const manualMag = Math.hypot(moveRight, moveForward);
      if (manualMag > 0.08) {
        autoTargetNode = null;
        autoTargetMonster = null;
      }

      let vx = 0;
      let vz = 0;
      const moveSpeed = energyRef.current < 10 ? 6.4 : 10.6;

      if (manualMag > 0.08) {
        const norm = Math.min(1, manualMag);
        const nr = (moveRight / manualMag) * norm;
        const nf = (moveForward / manualMag) * norm;
        const forwardX = -Math.sin(cameraYaw);
        const forwardZ = -Math.cos(cameraYaw);
        const rightX = Math.cos(cameraYaw);
        const rightZ = -Math.sin(cameraYaw);
        vx = (forwardX * nf + rightX * nr) * moveSpeed;
        vz = (forwardZ * nf + rightZ * nr) * moveSpeed;
      } else if (onMainIsland && autoTargetMonster && monsters.includes(autoTargetMonster) && !activeModalRef.current) {
        const dx = autoTargetMonster.x - heroPos.x;
        const dz = autoTargetMonster.z - heroPos.z;
        const dist = Math.hypot(dx, dz);
        const weapon = saveRef.current.weaponId ? TERRA_WEAPON_MAP[saveRef.current.weaponId] : null;
        const reach = (weapon ? weapon.range : 3.2) + autoTargetMonster.radius - 0.5;
        if (dist > reach) {
          vx = (dx / dist) * moveSpeed;
          vz = (dz / dist) * moveSpeed;
        } else if (attackCooldown <= 0) {
          performCombatStrike(autoTargetMonster);
        }
      } else if (onMainIsland && autoTargetNode && autoTargetNode.active && !activeModalRef.current) {
        const dx = autoTargetNode.x - heroPos.x;
        const dz = autoTargetNode.z - heroPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > autoTargetNode.radius + 1.55) {
          vx = (dx / dist) * moveSpeed;
          vz = (dz / dist) * moveSpeed;
        } else if (harvestCooldown <= 0) {
          performHarvestOn(autoTargetNode);
        }
      }

      const movingSpeed = Math.hypot(vx, vz);
      if (movingSpeed > 0.15) {
        let nextX = heroPos.x + vx * dt;
        let nextZ = heroPos.z + vz * dt;

        if (nextX < 44) {
          for (const n of nodes) {
            if (!n.active) continue;
            const dx = nextX - n.x;
            const dz = nextZ - n.z;
            const minDist = n.radius + 0.58;
            const d = Math.hypot(dx, dz);
            if (d < minDist && d > 0.001) {
              nextX = n.x + (dx / d) * minDist;
              nextZ = n.z + (dz / d) * minDist;
            }
          }
          // Soft collision around solid House walls (so player walks up to porch/bed smoothly)
          for (const st of structuresRuntime) {
            if (st.kind !== 'house') continue;
            const dx = nextX - st.x;
            const dz = nextZ - st.z;
            const minDist = 2.6;
            const d = Math.hypot(dx, dz);
            if (d < minDist && d > 0.001) {
              nextX = st.x + (dx / d) * minDist;
              nextZ = st.z + (dz / d) * minDist;
            }
          }
        } else {
          // Soft collisions on Traders' Island: Food Merchant stall & central crystal pedestal
          if (
            Math.abs(nextX - FOOD_MERCHANT_POS.x) < 3.45 &&
            nextZ < -8.0 &&
            nextZ > -13.0
          ) {
            nextZ = -8.0;
          }
          const pdx = nextX - TRADERS_ISLAND_CENTER.x;
          const pdz = nextZ - TRADERS_ISLAND_CENTER.z;
          const pd = Math.hypot(pdx, pdz);
          if (pd < 1.9 && pd > 0.001) {
            nextX = TRADERS_ISLAND_CENTER.x + (pdx / pd) * 1.9;
            nextZ = TRADERS_ISLAND_CENTER.z + (pdz / pd) * 1.9;
          }
        }

        const clamped = clampHeroToIslands(nextX, nextZ);
        heroPos.x = clamped.x;
        heroPos.z = clamped.z;

        const targetAngle = Math.atan2(vx, vz);
        let diff = targetAngle - heroPos.rotY;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        heroPos.rotY += diff * Math.min(1, dt * 13);
        walkCycle += dt * 11;
      }

      // Live Hunger & Energy Bars Simulation
      if (!activeModalRef.current) {
        const hungerDrain = onTradersIsland ? 0.08 : 0.36;
        hungerRef.current = Math.max(0, hungerRef.current - hungerDrain * dt);

        if (movingSpeed > 0.2) {
          energyRef.current = Math.max(0, energyRef.current - 0.85 * dt);
        } else {
          const restRegen = hungerRef.current > 15 ? 7.5 : 2.8;
          energyRef.current = Math.min(100, energyRef.current + restRegen * dt);
        }

        if (hungerRef.current >= 65 && heroHpRef.current < HERO_MAX_HP) {
          hpRegenAccum += dt;
          if (hpRegenAccum >= 1.2) {
            hpRegenAccum = 0;
            heroHpRef.current = Math.min(HERO_MAX_HP, heroHpRef.current + 1);
            setHeroHp(heroHpRef.current);
          }
        } else {
          hpRegenAccum = 0;
        }

        if (hungerRef.current <= 0) {
          starveAccum += dt;
          starveNoticeCd = Math.max(0, starveNoticeCd - dt);
          if (starveAccum >= 1.5) {
            starveAccum = 0;
            if (heroHpRef.current > 10) {
              heroHpRef.current = Math.max(10, heroHpRef.current - 2);
              setHeroHp(heroHpRef.current);
            }
            if (starveNoticeCd <= 0) {
              starveNoticeCd = 9;
              pushNotice(
                isAr
                  ? 'أنت جائع جداً! اعبر الجسر الشرقي إلى جزيرة التجار لشراء الطعام'
                  : 'Starving! Cross the east bridge to Traders Island to trade for food',
                'amber'
              );
            }
          }
        } else {
          starveAccum = 0;
        }
      }

      const heroGroundY = getWorldGroundHeight(heroPos.x, heroPos.z);
      hero.root.position.set(heroPos.x, heroGroundY, heroPos.z);
      hero.root.rotation.y = heroPos.rotY;

      // Keep sun shadow frustum centered near the hero across both islands!
      sunLight.position.set(heroPos.x + 36, 54, heroPos.z + 28);
      sunLight.target.position.set(heroPos.x, 0, heroPos.z);
      sunLight.target.updateMatrixWorld();

      if (movingSpeed > 0.2) {
        const swing = Math.sin(walkCycle) * 0.55;
        hero.leftLeg.rotation.x = swing;
        hero.rightLeg.rotation.x = -swing;
        hero.leftArm.rotation.x = -swing * 0.7;
        hero.body.position.y = Math.abs(Math.sin(walkCycle)) * 0.09;
      } else {
        hero.leftLeg.rotation.x *= 0.82;
        hero.rightLeg.rotation.x *= 0.82;
        hero.leftArm.rotation.x *= 0.82;
        hero.body.position.y = Math.sin(tSec * 2.5) * 0.03;
      }

      if (harvestCooldown > 0) harvestCooldown = Math.max(0, harvestCooldown - dt);
      if (attackCooldown > 0) attackCooldown = Math.max(0, attackCooldown - dt);

      if (swingTimer > 0) {
        swingTimer = Math.max(0, swingTimer - dt);
        const phase = 1 - swingTimer / 0.28;
        hero.rightArm.rotation.x = -Math.sin(phase * Math.PI) * 1.65;
      } else {
        hero.rightArm.rotation.x = movingSpeed > 0.2 ? Math.sin(walkCycle) * 0.35 : -0.15;
      }

      if (slashTimer > 0) {
        slashTimer = Math.max(0, slashTimer - dt);
        hero.slashArc.visible = true;
        const p = 1 - slashTimer / 0.16;
        hero.slashArc.scale.setScalar(0.8 + p * 0.55);
        (hero.slashArc.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.82;
      } else {
        hero.slashArc.visible = false;
      }

      // Animate Traders' Island (Food Merchant NPC, lanterns, beacon, future plot crystals)
      tradersIsland.merchantNpc.position.y = 0.54 + Math.sin(tSec * 2.2) * 0.04;
      for (const ap of tradersIsland.animParts) {
        ap.rotation.y += dt * 1.9;
      }

      // Update Resource Nodes on Main Island
      let nearestNode: NodeRuntime | null = null;
      let nearestNodeDist = 5.2;
      for (const n of nodes) {
        if (!n.active) {
          n.respawnTimer -= dt;
          if (n.respawnTimer <= 0) {
            n.active = true;
            n.hp = n.maxHp;
            n.mesh.visible = true;
            n.mesh.scale.setScalar(n.baseScale);
          }
          continue;
        }
        if (n.spinTarget) {
          n.spinTarget.rotation.y += dt * 1.4;
          n.spinTarget.position.y =
            n.itemId === 'starlight_prism'
              ? 1.7 + Math.sin(tSec * 2.5) * 0.14
              : 0.62 + Math.sin(tSec * 2.8) * 0.05;
        }
        if (n.hitShake > 0) {
          n.hitShake = Math.max(0, n.hitShake - dt);
          const s = n.baseScale * (1 + Math.sin(n.hitShake * 45) * 0.12);
          n.mesh.scale.set(s, n.baseScale * (1 - Math.sin(n.hitShake * 45) * 0.1), s);
        } else {
          n.mesh.scale.setScalar(n.baseScale);
        }
        if (onMainIsland) {
          const d = Math.hypot(n.x - heroPos.x, n.z - heroPos.z);
          if (d < nearestNodeDist) {
            nearestNodeDist = d;
            nearestNode = n;
          }
        }
      }

      // Update Monsters AI & Animations (strictly stays on Main Island; Bridge & Traders' Island are SAFE!)
      let nearestMonster: MonsterRuntime | null = null;
      let nearestMonsterDist = 7.5;
      const heroNearHouse =
        onMainIsland &&
        structuresRuntime.some(
          (st) => st.kind === 'house' && Math.hypot(heroPos.x - st.x, heroPos.z - st.z) < 6.4
        );
      const heroInPlaza = onMainIsland && Math.hypot(heroPos.x, heroPos.z) < 6.5;
      const heroSafeFromMonsters = !onMainIsland || heroPos.x > 35.5 || heroNearHouse || heroInPlaza;

      for (const m of monsters) {
        const spec = TERRA_MONSTER_MAP[m.monsterId];
        if (m.attackCd > 0) m.attackCd = Math.max(0, m.attackCd - dt);
        if (m.hitFlash > 0) {
          m.hitFlash = Math.max(0, m.hitFlash - dt);
          const s = 1 + Math.sin(m.hitFlash * 40) * 0.14;
          m.mesh.scale.setScalar(s);
        } else {
          m.mesh.scale.setScalar(1);
        }

        const dxHero = heroPos.x - m.x;
        const dzHero = heroPos.z - m.z;
        const dHero = Math.hypot(dxHero, dzHero);
        if (onMainIsland && dHero < nearestMonsterDist) {
          nearestMonsterDist = dHero;
          nearestMonster = m;
        }

        if (!activeModalRef.current) {
          let mx = 0;
          let mz = 0;
          if (dHero < 14.5 && !heroSafeFromMonsters) {
            // Chase hero
            if (dHero > m.radius + 1.0) {
              mx = (dxHero / dHero) * spec.speed;
              mz = (dzHero / dHero) * spec.speed;
            } else if (m.attackCd <= 0) {
              // Monster strikes hero!
              m.attackCd = 1.25;
              const nextHp = Math.max(0, heroHpRef.current - spec.damage);
              heroHpRef.current = nextHp;
              setHeroHp(nextHp);
              if (soundOnRef.current) terraAudio.playHurt();
              spawnBurst(heroPos.x, heroGroundY + 0.8, heroPos.z, '#f43f5e', 7);
              if (nextHp <= 0) {
                // Safe respawn in central plaza
                heroHpRef.current = HERO_MAX_HP;
                setHeroHp(HERO_MAX_HP);
                teleportPlazaRef.current = true;
                pushNotice(
                  isAr
                    ? 'أصبت بضربة قوية! تم إرجاعك للساحة الآمنة بصحة كاملة'
                    : 'Knocked out! Returned safely to the Plaza with full HP',
                  'rose'
                );
              }
            }
            m.rotY = Math.atan2(dxHero, dzHero);
          } else {
            // Patrol calmly around biome home
            m.patrolTimer -= dt;
            if (m.patrolTimer <= 0) {
              m.patrolTimer = 2.4 + Math.random() * 2.8;
              m.patrolAngle = Math.random() * Math.PI * 2;
            }
            mx = Math.cos(m.patrolAngle) * spec.speed * 0.42;
            mz = Math.sin(m.patrolAngle) * spec.speed * 0.42;
            m.rotY = Math.atan2(mx, mz);
          }

          let nextMx = m.x + mx * dt;
          let nextMz = m.z + mz * dt;

          // Keep monsters out of central safe plaza, bridge entrance, & player-built Houses!
          const rPlaza = Math.hypot(nextMx, nextMz);
          if (rPlaza < 7.2 && rPlaza > 0.01) {
            nextMx = (nextMx / rPlaza) * 7.2;
            nextMz = (nextMz / rPlaza) * 7.2;
          }
          if (nextMx > 33.5 && Math.abs(nextMz) < 5.0) {
            nextMx = 33.5;
          }
          for (const st of structuresRuntime) {
            if (st.kind !== 'house') continue;
            const dHx = nextMx - st.x;
            const dHz = nextMz - st.z;
            const dH = Math.hypot(dHx, dHz);
            if (dH < 6.4 && dH > 0.01) {
              nextMx = st.x + (dHx / dH) * 6.4;
              nextMz = st.z + (dHz / dH) * 6.4;
            }
          }
          const rLim = Math.hypot(nextMx, nextMz);
          if (rLim > PLAY_LIMIT_RADIUS - 1) {
            nextMx = (nextMx / rLim) * (PLAY_LIMIT_RADIUS - 1);
            nextMz = (nextMz / rLim) * (PLAY_LIMIT_RADIUS - 1);
          }

          m.x = nextMx;
          m.z = nextMz;
        }

        const my = getGroundHeight(m.x, m.z) + m.hoverBaseY + (m.hoverBaseY > 0 ? Math.sin(tSec * 3.5 + m.id) * 0.18 : 0);
        m.mesh.position.set(m.x, my, m.z);
        m.mesh.rotation.y = m.rotY;

        if (m.wings) {
          const flap = Math.sin(tSec * 9.5 + m.id) * 0.55;
          m.wings[0].rotation.z = flap;
          m.wings[1].rotation.z = -flap;
        }
        if (m.animPart) {
          m.animPart.rotation.y += dt * 1.8;
        }
      }

      // Process player attack or harvest / talk requests
      if (attackRequestRef.current) {
        attackRequestRef.current = false;
        if (attackCooldown <= 0) {
          performCombatStrike(autoTargetMonster ?? nearestMonster);
        }
      }
      if (harvestRequestRef.current) {
        harvestRequestRef.current = false;
        if (
          Math.hypot(
            heroPos.x - FOOD_MERCHANT_TALK_POS.x,
            heroPos.z - FOOD_MERCHANT_TALK_POS.z
          ) <= 5.4
        ) {
          setActiveModal('merchant');
        } else if (onMainIsland && harvestCooldown <= 0) {
          const target =
            autoTargetNode &&
            autoTargetNode.active &&
            Math.hypot(autoTargetNode.x - heroPos.x, autoTargetNode.z - heroPos.z) <= 5.2
              ? autoTargetNode
              : nearestNode;
          if (target) {
            performHarvestOn(target);
          } else {
            swingTimer = 0.24;
            harvestCooldown = 0.28;
          }
        }
      }

      // Update ground target highlight ring (prioritizes targeted/close monster, then node)
      const focusMonster = onMainIsland
        ? autoTargetMonster && monsters.includes(autoTargetMonster)
          ? autoTargetMonster
          : nearestMonster && nearestMonsterDist <= 5.8
            ? nearestMonster
            : null
        : null;
      const focusNode = onMainIsland && !focusMonster
        ? autoTargetNode && autoTargetNode.active
          ? autoTargetNode
          : nearestNode
        : null;

      if (focusMonster) {
        targetRing.visible = true;
        targetRing.position.set(
          focusMonster.x,
          getGroundHeight(focusMonster.x, focusMonster.z) + 0.15,
          focusMonster.z
        );
        const pulse = 1 + Math.sin(tSec * 8) * 0.08;
        targetRing.scale.setScalar(focusMonster.radius * 0.95 * pulse);
        ringMat.color.set(0xf43f5e);
      } else if (focusNode) {
        const spec = TERRA_ITEM_MAP[focusNode.itemId];
        const isLocked = saveRef.current.toolTier < spec.minToolTier;
        targetRing.visible = true;
        targetRing.position.set(focusNode.x, focusNode.y + 0.14, focusNode.z);
        const pulse = 1 + Math.sin(tSec * 6) * 0.07;
        targetRing.scale.setScalar(focusNode.radius * 0.92 * pulse);
        ringMat.color.set(isLocked ? 0xf43f5e : 0x34d399);
      } else {
        targetRing.visible = false;
      }

      // Animate placed structures
      for (const st of structuresRuntime) {
        if (!st.animPart) continue;
        if (st.kind === 'campfire') {
          const f = 0.92 + Math.sin(tSec * 14) * 0.14;
          st.animPart.scale.set(1, f, 1);
          st.animPart.rotation.y += dt * 1.2;
        } else {
          st.animPart.rotation.y += dt * 1.5;
        }
      }

      // Animate drifting clouds centered across both islands
      for (const cg of clouds) {
        cg.userData.orbitAngle += cg.userData.orbitSpeed * dt;
        const r = cg.userData.orbitRadius as number;
        const a = cg.userData.orbitAngle as number;
        cg.position.x = 24 + Math.cos(a) * r;
        cg.position.z = Math.sin(a) * r;
      }

      // Particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          scene.remove(p.mesh);
          particles.splice(i, 1);
          continue;
        }
        p.vy -= 13.5 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.rotation.x += p.rotSpeed * dt;
        p.mesh.rotation.y += p.rotSpeed * dt;
        p.mesh.scale.setScalar(1 - p.life / p.maxLife);
      }

      // Loot orbs
      for (let i = lootOrbs.length - 1; i >= 0; i--) {
        const o = lootOrbs[i];
        o.age += dt;
        if (o.age < 0.24) {
          o.vy -= 14 * dt;
          o.x += o.vx * dt;
          o.y += o.vy * dt;
          o.z += o.vz * dt;
        } else {
          const tx = heroPos.x;
          const ty = heroGroundY + 1.1;
          const tz = heroPos.z;
          const pull = Math.min(1, dt * 11);
          o.x += (tx - o.x) * pull;
          o.y += (ty - o.y) * pull;
          o.z += (tz - o.z) * pull;
          if (Math.hypot(tx - o.x, ty - o.y, tz - o.z) < 0.55 || o.age > 1.3) {
            scene.remove(o.mesh);
            lootOrbs.splice(i, 1);
            continue;
          }
        }
        o.mesh.position.set(o.x, o.y, o.z);
        o.mesh.rotation.y += dt * 5;
      }

      // 3rd-person orbit camera
      const camDist = 14.5;
      const horiz = Math.cos(cameraPitch) * camDist;
      _vecA.set(
        heroPos.x + Math.sin(cameraYaw) * horiz,
        heroGroundY + Math.sin(cameraPitch) * camDist + 1.6,
        heroPos.z + Math.cos(cameraYaw) * horiz
      );
      camera.position.lerp(_vecA, Math.min(1, dt * 7.5));
      _vecB.set(heroPos.x, heroGroundY + 1.15, heroPos.z);
      camera.lookAt(_vecB);

      // Throttled HUD sync (~8 Hz)
      hudTickAccum += dt;
      timeSaveAccum += dt;
      if (hudTickAccum >= 0.12) {
        hudTickAccum = 0;
        setClockHour(timeOfDayRef.current);
        setActiveMonstersCount(monsters.length);
        setHunger(Math.round(hungerRef.current));
        setEnergy(Math.round(energyRef.current));

        if (curZone !== lastZoneReported) {
          lastZoneReported = curZone;
          setPlayerZone(curZone);
          if (curZone === 'traders' && !greetedTradersIsland) {
            greetedTradersIsland = true;
            pushNotice(
              isAr
                ? 'مرحباً بك في جزيرة التجار! هنا تاجر الطعام ومواقع للتجار القادمين'
                : 'Welcome to Traders Island! Meet the Food Merchant & reserved plots for future traders',
              'amber'
            );
          }
        }

        if (onMainIsland) {
          const bNow = getBiomeAt(heroPos.x, heroPos.z);
          if (bNow !== lastBiomeReported) {
            lastBiomeReported = bNow;
            setCurrentBiome(bNow);
          }
        }

        // Check proximity to Bed (Main Island) & Food Merchant NPC (Traders' Island)
        const isNearAnyBed =
          onMainIsland &&
          structuresRuntime.some(
            (st) => st.kind === 'bed' && Math.hypot(heroPos.x - st.x, heroPos.z - st.z) <= 4.6
          );
        if (isNearAnyBed !== lastNearBed) {
          lastNearBed = isNearAnyBed;
          setNearBed(isNearAnyBed);
        }

        const isNearMerchantNpc =
          Math.hypot(
            heroPos.x - FOOD_MERCHANT_TALK_POS.x,
            heroPos.z - FOOD_MERCHANT_TALK_POS.z
          ) <= 5.2;
        if (isNearMerchantNpc !== lastNearMerchant) {
          lastNearMerchant = isNearMerchantNpc;
          setNearMerchant(isNearMerchantNpc);
        }

        if (focusMonster) {
          const key = `m_${focusMonster.id}_${focusMonster.hp}`;
          if (key !== lastTargetKey) {
            lastTargetKey = key;
            setTargetHud({
              kind: 'monster',
              monsterId: focusMonster.monsterId,
              hp: Math.max(0, focusMonster.hp),
              maxHp: focusMonster.maxHp,
              locked: false,
              requiredToolTier: 0,
            });
          }
        } else if (focusNode) {
          const spec = TERRA_ITEM_MAP[focusNode.itemId];
          const locked = saveRef.current.toolTier < spec.minToolTier;
          const key = `n_${focusNode.id}_${focusNode.hp}_${locked}`;
          if (key !== lastTargetKey) {
            lastTargetKey = key;
            setTargetHud({
              kind: 'node',
              itemId: focusNode.itemId,
              hp: focusNode.hp,
              maxHp: focusNode.maxHp,
              locked,
              requiredToolTier: spec.minToolTier,
            });
          }
        } else if (lastTargetKey !== '') {
          lastTargetKey = '';
          setTargetHud(null);
        }

        // Refresh live Dual-Island Map snapshot whenever Map modal is open
        if (activeModalRef.current === 'map') {
          setMapSnapshot({
            zone: curZone,
            heroX: heroPos.x,
            heroZ: heroPos.z,
            heroRotY: heroPos.rotY,
            nodes: nodes
              .filter((n) => n.active)
              .map((n) => {
                const spec = TERRA_ITEM_MAP[n.itemId];
                return {
                  x: n.x,
                  z: n.z,
                  color: spec.color,
                  rare: spec.rarity === 'epic' || spec.rarity === 'legendary',
                };
              }),
            monsters: monsters.map((m) => ({
              x: m.x,
              z: m.z,
              color: TERRA_MONSTER_MAP[m.monsterId].accentColor,
            })),
            structures: structuresRuntime.map((st) => ({ x: st.x, z: st.z, kind: st.kind })),
          });
        }
      }

      // Persist timeOfDay, hunger & energy every ~5 seconds
      if (timeSaveAccum >= 5) {
        timeSaveAccum = 0;
        saveTerraCraftSave({
          ...saveRef.current,
          timeOfDay: timeOfDayRef.current,
          dayCount: dayCountRef.current,
          hunger: Math.round(hungerRef.current),
          energy: Math.round(energyRef.current),
        });
      }

      renderer.render(scene, camera);
      scheduleNext(tick);
    };

    scheduleNext(tick);

    return () => {
      stopped = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timeoutId);
      resizeObs.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      renderer.domElement.removeEventListener('pointerdown', onCanvasPointerDown);
      window.removeEventListener('pointermove', onCanvasPointerMove);
      window.removeEventListener('pointerup', onCanvasPointerUp);
      window.removeEventListener('pointercancel', onCanvasPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      saveTerraCraftSave({
        ...saveRef.current,
        timeOfDay: timeOfDayRef.current,
        dayCount: dayCountRef.current,
        hunger: Math.round(hungerRef.current),
        energy: Math.round(energyRef.current),
      });

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material?.dispose();
        }
      });
      particleGeo.dispose();
      orbGeo.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, [isAr, pushNotice, showItemDiscovery, showMonsterDiscovery]);

  // Mobile virtual joystick handlers
  const updateJoyFromPoint = (clientX: number, clientY: number) => {
    const maxR = 38;
    const dx = clientX - joyOriginRef.current.x;
    const dy = clientY - joyOriginRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const nx = dist > 0.01 ? (dx / dist) * (clamped / maxR) : 0;
    const ny = dist > 0.01 ? (dy / dist) * (clamped / maxR) : 0;
    joyInputRef.current = { x: nx, z: ny };
    setJoyKnob({ x: nx * maxR, y: ny * maxR });
  };
  const handleJoyStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerIdRef.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    joyOriginRef.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoyFromPoint(e.clientX, e.clientY);
  };
  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerIdRef.current) return;
    e.stopPropagation();
    updateJoyFromPoint(e.clientX, e.clientY);
  };
  const handleJoyEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerIdRef.current) return;
    e.stopPropagation();
    joyPointerIdRef.current = null;
    joyInputRef.current = { x: 0, z: 0 };
    setJoyKnob({ x: 0, y: 0 });
  };

  const currentBiomeInfo = TERRA_BIOMES[currentBiome];
  const currentWeaponSpec = save.weaponId ? TERRA_WEAPON_MAP[save.weaponId] : null;
  const currentPhase = getTimePhase(clockHour);
  const discoveredSet = useMemo(() => new Set<TerraItemId>(save.discovered), [save.discovered]);
  const discoveredMonstersSet = useMemo(
    () => new Set<TerraMonsterId>(save.discoveredMonsters),
    [save.discoveredMonsters]
  );
  const totalBagCount = useMemo(
    () => Object.values(save.inventory).reduce((sum, n) => sum + (n ?? 0), 0),
    [save.inventory]
  );
  const ownedFoods = useMemo(
    () => TERRA_FOODS.filter((f) => (save.foodInventory[f.id] ?? 0) > 0),
    [save.foodInventory]
  );
  const totalFoodCount = useMemo(
    () => ownedFoods.reduce((sum, f) => sum + (save.foodInventory[f.id] ?? 0), 0),
    [ownedFoods, save.foodInventory]
  );
  const berryCount = save.inventory.forest_berry ?? 0;

  const filteredIndexItems = useMemo(() => {
    if (indexFilter === 'all') return TERRA_ITEMS;
    return TERRA_ITEMS.filter((item) => item.category === indexFilter);
  }, [indexFilter]);

  const backpackEntries = useMemo(
    () => TERRA_ITEMS.filter((item) => (save.inventory[item.id] ?? 0) > 0),
    [save.inventory]
  );

  const indexPct = Math.round((save.discovered.length / TERRA_ITEMS.length) * 100);
  const monsterIndexPct = Math.round((save.discoveredMonsters.length / TERRA_MONSTERS.length) * 100);

  const phaseBadge =
    currentPhase === 'morning'
      ? {
          label: isAr ? 'الصباح والنهار' : 'Morning / Day',
          cls: 'bg-sky-950 text-sky-200 border-sky-400/45',
        }
      : currentPhase === 'sunset'
        ? {
            label: isAr ? 'المغرب · وحوش!' : 'Sunset · Monsters!',
            cls: 'bg-orange-950 text-orange-200 border-orange-400/60',
          }
        : {
            label: isAr ? 'الليل · نوم متاح' : 'Night · Sleep OK',
            cls: 'bg-indigo-950 text-indigo-200 border-indigo-400/60',
          };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="relative w-full h-[100dvh] bg-[#091828] text-white overflow-hidden select-none flex flex-col"
    >
      {/* Top HUD Header — 100% visible on mobile & desktop, solid dark surface */}
      <header className="relative z-20 shrink-0 bg-[#0b1628] border-b border-emerald-400/25 px-2.5 sm:px-4 py-1.5 sm:py-2 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onExit}
            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-bold text-slate-100 transition-colors cursor-pointer"
          >
            {isAr ? '← خروج' : '← Exit'}
          </button>

          {/* Live Time Clock & Day/Maghrib/Night Phase */}
          <div
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] sm:text-xs font-black whitespace-nowrap ${phaseBadge.cls}`}
          >
            <span>{isAr ? `اليوم ${dayCount}` : `Day ${dayCount}`}</span>
            <span className="font-num tracking-wider">{formatGameClock(clockHour)}</span>
            <span>· {phaseBadge.label}</span>
          </div>

          {/* Hero HP Bar */}
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-900 border border-rose-500/35 text-[11px] font-black whitespace-nowrap">
            <span className="text-rose-400">{isAr ? 'الصحة' : 'HP'}</span>
            <div className="w-12 sm:w-16 h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-rose-500 transition-all"
                style={{ width: `${Math.max(0, (heroHp / HERO_MAX_HP) * 100)}%` }}
              />
            </div>
            <span className="font-num text-rose-200">{heroHp}</span>
          </div>

          {/* Hero Hunger Bar */}
          <div
            className={`flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-900 border text-[11px] font-black whitespace-nowrap ${
              hunger <= 25 ? 'border-amber-400 animate-pulse' : 'border-amber-500/40'
            }`}
          >
            <span className="text-amber-400">{isAr ? 'الجوع' : 'Hunger'}</span>
            <div className="w-12 sm:w-16 h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all ${hunger <= 25 ? 'bg-red-500' : 'bg-amber-400'}`}
                style={{ width: `${Math.max(0, Math.min(100, hunger))}%` }}
              />
            </div>
            <span className="font-num text-amber-200">{hunger}</span>
          </div>

          {/* Hero Energy Bar */}
          <div
            className={`flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-900 border text-[11px] font-black whitespace-nowrap ${
              energy <= 20 ? 'border-cyan-300' : 'border-cyan-500/40'
            }`}
          >
            <span className="text-cyan-300">{isAr ? 'الطاقة' : 'Energy'}</span>
            <div className="w-12 sm:w-16 h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all ${energy <= 20 ? 'bg-orange-400' : 'bg-cyan-400'}`}
                style={{ width: `${Math.max(0, Math.min(100, energy))}%` }}
              />
            </div>
            <span className="font-num text-cyan-200">{energy}</span>
          </div>

          {/* Current Island / Zone / Biome Pill */}
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#10233d] border border-white/15 text-[11px] font-bold text-emerald-200 whitespace-nowrap">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{
                backgroundColor:
                  playerZone === 'traders'
                    ? '#f59e0b'
                    : playerZone === 'bridge'
                      ? '#38bdf8'
                      : currentBiomeInfo.accent,
              }}
            />
            <span>
              {playerZone === 'traders'
                ? isAr
                  ? 'جزيرة التجار · منطقة آمنة'
                  : 'Traders Island · Safe'
                : playerZone === 'bridge'
                  ? isAr
                    ? 'جسر جزيرة التجار'
                    : 'Traders Bridge'
                  : isAr
                    ? currentBiomeInfo.nameAr
                    : currentBiomeInfo.nameEn}
            </span>
            {playerZone === 'main' && activeMonstersCount > 0 && (
              <span className="text-rose-300 font-num">
                · {isAr ? `${activeMonstersCount} وحش` : `${activeMonstersCount} mobs`}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">

          {/* Quick Eat Owned Merchant Food or Forest Berry */}
          {ownedFoods.length > 0 && (hunger < 92 || energy < 92 || heroHp < HERO_MAX_HP) ? (
            <button
              type="button"
              onClick={() => handleEatFood(ownedFoods[0].id)}
              className="px-2 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-black cursor-pointer whitespace-nowrap"
            >
              {isAr
                ? `أكل ${ownedFoods[0].nameAr.split(' ')[0]} (${totalFoodCount})`
                : `Eat (${totalFoodCount})`}
            </button>
          ) : berryCount > 0 && (heroHp < HERO_MAX_HP || hunger < 90 || energy < 90) ? (
            <button
              type="button"
              onClick={handleEatBerry}
              className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-black cursor-pointer whitespace-nowrap"
            >
              {isAr ? `أكل توت (${berryCount})` : `Eat Berry (${berryCount})`}
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => setActiveModal((cur) => (cur === 'guide' ? null : 'guide'))}
            className={`px-2.5 py-1 rounded-lg border text-[11px] sm:text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
              activeModal === 'guide'
                ? 'bg-indigo-400 text-slate-950 border-indigo-200'
                : 'bg-indigo-950/90 hover:bg-indigo-900 text-indigo-200 border-indigo-400/50'
            }`}
          >
            {isAr ? 'شرح اللعبة' : 'Guide'}
          </button>

          <button
            type="button"
            onClick={() => setActiveModal((cur) => (cur === 'map' ? null : 'map'))}
            className={`px-2.5 py-1 rounded-lg border text-[11px] sm:text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
              activeModal === 'map'
                ? 'bg-teal-400 text-slate-950 border-teal-200'
                : 'bg-teal-950/90 hover:bg-teal-900 text-teal-200 border-teal-400/50'
            }`}
          >
            {isAr ? 'الخريطة' : 'Map'}
          </button>

          <button
            type="button"
            onClick={() => setActiveModal((cur) => (cur === 'index' ? null : 'index'))}
            className={`px-2.5 py-1 rounded-lg border text-[11px] sm:text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
              activeModal === 'index'
                ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                : 'bg-emerald-950/90 hover:bg-emerald-900 text-emerald-200 border-emerald-400/45'
            }`}
          >
            {isAr
              ? `اندكس الموارد ${save.discovered.length}/${TERRA_ITEMS.length}`
              : `Items ${save.discovered.length}/${TERRA_ITEMS.length}`}
          </button>

          <button
            type="button"
            onClick={() => setActiveModal((cur) => (cur === 'monsters' ? null : 'monsters'))}
            className={`px-2.5 py-1 rounded-lg border text-[11px] sm:text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
              activeModal === 'monsters'
                ? 'bg-fuchsia-400 text-slate-950 border-fuchsia-200'
                : 'bg-fuchsia-950/90 hover:bg-fuchsia-900 text-fuchsia-200 border-fuchsia-400/45'
            }`}
          >
            {isAr
              ? `اندكس الوحوش ${save.discoveredMonsters.length}/${TERRA_MONSTERS.length}`
              : `Monsters ${save.discoveredMonsters.length}/${TERRA_MONSTERS.length}`}
          </button>

          <button
            type="button"
            onClick={() => setActiveModal((cur) => (cur === 'workshop' ? null : 'workshop'))}
            className={`relative px-2.5 py-1 rounded-lg border text-[11px] sm:text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
              activeModal === 'workshop'
                ? 'bg-amber-400 text-slate-950 border-amber-200'
                : 'bg-amber-950/90 hover:bg-amber-900 text-amber-200 border-amber-400/45'
            }`}
          >
            {isAr ? 'الورشة والأسلحة' : 'Workshop'}
            {hasAffordableWorkshopItem && (
              <span className="absolute -top-1 -end-1 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#0b1628]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveModal((cur) => (cur === 'backpack' ? null : 'backpack'))}
            className={`px-2 py-1 rounded-lg border text-[11px] sm:text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
              activeModal === 'backpack'
                ? 'bg-sky-400 text-slate-950 border-sky-200'
                : 'bg-slate-800 hover:bg-slate-700 text-sky-200 border-sky-400/35'
            }`}
          >
            {isAr ? `الحقيبة (${totalBagCount})` : `Bag (${totalBagCount})`}
          </button>

          <button
            type="button"
            onClick={() => {
              teleportPlazaRef.current = true;
            }}
            className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-[11px] font-bold text-slate-200 cursor-pointer whitespace-nowrap"
          >
            {isAr ? 'الساحة' : 'Plaza'}
          </button>

          <button
            type="button"
            onClick={() => setSoundOn((v) => !v)}
            className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-[11px] font-bold text-slate-200 cursor-pointer whitespace-nowrap"
          >
            {soundOn ? (isAr ? 'صوت' : 'SFX') : isAr ? 'كتم' : 'Mute'}
          </button>
        </div>
      </header>

      {/* Main 3D Viewport Stage */}
      <div className="relative flex-1 min-h-0">
        <div ref={mountRef} className="w-full h-full touch-none cursor-grab active:cursor-grabbing" />

        {/* Night-to-Morning Sleep Transition Overlay */}
        {sleepingOverlay && (
          <div className="absolute inset-0 z-30 bg-[#050a18]/95 flex flex-col items-center justify-center text-center p-6">
            <div className="text-2xl sm:text-3xl font-black text-indigo-200 mb-2">
              {isAr ? 'تصبح على خير...' : 'Sweet Dreams...'}
            </div>
            <div className="text-sm sm:text-base font-bold text-amber-300">
              {isAr
                ? `يشرق صباح اليوم ${dayCount} وتُستعاد صحتك بالكامل`
                : `Day ${dayCount} dawns — HP fully restored!`}
            </div>
          </div>
        )}

        {contextLost && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#091526]/95 p-4 text-center">
            <div className="max-w-sm rounded-xl border border-amber-400/40 bg-[#10223b] p-5">
              <p className="text-sm font-bold text-amber-200 mb-3">
                {isAr
                  ? 'تم إيقاف عرض الرسومات ثلاثية الأبعاد مؤقتاً.'
                  : '3D graphics context was interrupted.'}
              </p>
              <button
                type="button"
                onClick={onExit}
                className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 font-black text-xs cursor-pointer"
              >
                {isAr ? 'العودة لصالة الألعاب' : 'Return to Hub'}
              </button>
            </div>
          </div>
        )}

        {/* Discovery Celebration Banner (Items or Monsters) */}
        {discoveryBanner && (
          <div className="pointer-events-none absolute top-3 inset-x-0 z-20 flex justify-center px-3">
            <div
              className={`flex items-center gap-3 rounded-xl border-2 bg-[#131d33] px-4 py-2.5 shadow-2xl max-w-md ${
                discoveryBanner.kind === 'monster' ? 'border-fuchsia-400' : 'border-amber-300'
              }`}
            >
              <div className="w-11 h-11 rounded-lg bg-[#0b1526] border border-white/20 flex items-center justify-center shrink-0">
                {discoveryBanner.kind === 'monster' && discoveryBanner.monsterId ? (
                  <TerraMonsterIconSvg monsterId={discoveryBanner.monsterId} size={36} />
                ) : discoveryBanner.itemId ? (
                  <TerraItemIconSvg itemId={discoveryBanner.itemId} size={36} />
                ) : null}
              </div>
              <div className="min-w-0">
                <div
                  className={`text-[11px] font-black tracking-wide ${
                    discoveryBanner.kind === 'monster' ? 'text-fuchsia-300' : 'text-amber-300'
                  }`}
                >
                  {discoveryBanner.kind === 'monster'
                    ? isAr
                      ? `اكتشاف وحش جديد في اندكس الوحوش! (${discoveryBanner.discoveredCount}/${discoveryBanner.totalCount})`
                      : `NEW MONSTER INDEX ENTRY! (${discoveryBanner.discoveredCount}/${discoveryBanner.totalCount})`
                    : isAr
                      ? `اكتشاف جديد في الاندكس! (${discoveryBanner.discoveredCount}/${discoveryBanner.totalCount})`
                      : `NEW INDEX DISCOVERY! (${discoveryBanner.discoveredCount}/${discoveryBanner.totalCount})`}
                </div>
                <div className="text-sm sm:text-base font-black text-white truncate">
                  {discoveryBanner.kind === 'monster' && discoveryBanner.monsterId
                    ? isAr
                      ? TERRA_MONSTER_MAP[discoveryBanner.monsterId].nameAr
                      : TERRA_MONSTER_MAP[discoveryBanner.monsterId].nameEn
                    : discoveryBanner.itemId
                      ? isAr
                        ? TERRA_ITEM_MAP[discoveryBanner.itemId].nameAr
                        : TERRA_ITEM_MAP[discoveryBanner.itemId].nameEn
                      : ''}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Target Info Bar (Monster HP or Resource Node HP) */}
        {targetHud && !discoveryBanner && (
          <div className="pointer-events-none absolute top-3 inset-x-0 z-10 flex justify-center px-3">
            <div
              className={`flex items-center gap-2.5 rounded-xl border bg-[#0c192d]/95 px-3.5 py-2 shadow-xl max-w-sm w-full ${
                targetHud.kind === 'monster' ? 'border-rose-400/60' : 'border-white/20'
              }`}
            >
              <div className="w-9 h-9 rounded-lg bg-[#142642] border border-white/15 flex items-center justify-center shrink-0">
                {targetHud.kind === 'monster' && targetHud.monsterId ? (
                  <TerraMonsterIconSvg monsterId={targetHud.monsterId} size={30} />
                ) : targetHud.itemId ? (
                  <TerraItemIconSvg itemId={targetHud.itemId} size={28} />
                ) : null}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-black text-white truncate">
                    {targetHud.kind === 'monster' && targetHud.monsterId
                      ? isAr
                        ? TERRA_MONSTER_MAP[targetHud.monsterId].nameAr
                        : TERRA_MONSTER_MAP[targetHud.monsterId].nameEn
                      : targetHud.itemId
                        ? isAr
                          ? TERRA_ITEM_MAP[targetHud.itemId].nameAr
                          : TERRA_ITEM_MAP[targetHud.itemId].nameEn
                        : ''}
                  </span>
                  {targetHud.kind === 'node' && targetHud.locked ? (
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-rose-950 text-rose-200 border border-rose-500/50 whitespace-nowrap">
                      {isAr
                        ? `يحتاج: ${TERRA_TOOL_TIERS[targetHud.requiredToolTier].nameAr}`
                        : `Needs: ${TERRA_TOOL_TIERS[targetHud.requiredToolTier].nameEn}`}
                    </span>
                  ) : (
                    <span
                      className={`text-[11px] font-bold tabular-nums ${
                        targetHud.kind === 'monster' ? 'text-rose-300' : 'text-emerald-300'
                      }`}
                    >
                      {targetHud.hp}/{targetHud.maxHp}
                    </span>
                  )}
                </div>
                <div className="mt-1.5 h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-150 ${
                      targetHud.kind === 'monster' || targetHud.locked
                        ? 'bg-rose-500'
                        : 'bg-emerald-400'
                    }`}
                    style={{ width: `${Math.max(4, (targetHud.hp / targetHud.maxHp) * 100)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Interactive Food Merchant NPC Prompt (on Traders' Island) */}
        {nearMerchant && !activeModal && (
          <div className="absolute bottom-28 sm:bottom-32 inset-x-0 z-20 flex justify-center px-3">
            <div className="rounded-xl border-2 border-amber-400/80 bg-[#1a1308] px-4 py-2.5 shadow-2xl flex flex-wrap items-center justify-center gap-3">
              <div className="flex items-center gap-2.5">
                <TerraFoodIconSvg foodId="royal_feast" size={34} />
                <div>
                  <div className="text-xs sm:text-sm font-black text-amber-200">
                    {isAr ? 'تاجر الطعام — جزيرة التجار' : 'Food Merchant — Traders Island'}
                  </div>
                  <div className="text-[11px] font-bold text-amber-100/85">
                    {isAr
                      ? 'أهلاً بك في جزيرة التجار! استبدل موارد جزيرتك بأشهى الأطعمة لرفع الجوع والطاقة'
                      : 'Welcome to Traders Island! Trade your island resources for fresh meals to refill Hunger & Energy'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal('merchant')}
                className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black transition-colors cursor-pointer"
              >
                {isAr ? 'مقايضة الموارد بالطعام' : 'Trade Resources for Food'}
              </button>
            </div>
          </div>
        )}

        {/* Interactive Bed Sleep Prompt (when standing near any placed 3D Bed) */}
        {nearBed && !activeModal && (
          <div className="absolute bottom-28 sm:bottom-32 inset-x-0 z-20 flex justify-center px-3">
            <div className="rounded-xl border-2 border-indigo-400/70 bg-[#0d1730] px-4 py-2.5 shadow-2xl flex flex-wrap items-center justify-center gap-3">
              <div className="flex items-center gap-2">
                <TerraStructureIconSvg kind="bed" size={32} />
                <div>
                  <div className="text-xs sm:text-sm font-black text-white">
                    {isAr ? 'سرير النوم' : 'Sleeping Bed'}
                  </div>
                  <div className="text-[11px] font-bold text-indigo-200">
                    {currentPhase === 'night'
                      ? isAr
                        ? 'الوقت الآن ليل — يمكنك النوم حتى الصباح!'
                        : 'It is Night — ready to sleep until Morning!'
                      : currentPhase === 'sunset'
                        ? isAr
                          ? 'الوقت مغرب — النوم متاح في الليل فقط (بعد 21:00)'
                          : 'It is Sunset — sleep is Night-only (after 21:00)'
                        : isAr
                          ? 'الوقت صباح/نهار — النوم متاح في الليل فقط (بعد 21:00)'
                          : 'It is Morning/Day — sleep is Night-only (after 21:00)'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={attemptSleepInBed}
                className={`px-4 py-2 rounded-lg text-xs font-black transition-colors cursor-pointer ${
                  currentPhase === 'night'
                    ? 'bg-indigo-400 hover:bg-indigo-300 text-slate-950'
                    : 'bg-slate-700 hover:bg-slate-600 text-slate-200'
                }`}
              >
                {isAr ? 'نوم حتى الصباح' : 'Sleep till Morning'}
              </button>
            </div>
          </div>
        )}

        {/* Floating Notices */}
        {notices.length > 0 && (
          <div className="pointer-events-none absolute top-20 inset-x-0 z-20 flex flex-col items-center gap-1.5 px-3">
            {notices.map((n) => (
              <div
                key={n.id}
                className={`px-3 py-1 rounded-lg border text-xs font-extrabold shadow-lg text-center max-w-md ${
                  n.tone === 'amber'
                    ? 'bg-amber-950/95 border-amber-400/55 text-amber-200'
                    : n.tone === 'rose'
                      ? 'bg-rose-950/95 border-rose-400/55 text-rose-200'
                      : n.tone === 'sky'
                        ? 'bg-sky-950/95 border-sky-400/55 text-sky-200'
                        : n.tone === 'purple'
                          ? 'bg-fuchsia-950/95 border-fuchsia-400/55 text-fuchsia-200'
                          : 'bg-emerald-950/95 border-emerald-400/55 text-emerald-200'
                }`}
              >
                {n.text}
              </div>
            ))}
          </div>
        )}

        {/* Bottom Controls: Virtual Joystick (left) + Attack & Gather Buttons (right) */}
        <div className="pointer-events-none absolute bottom-3 inset-x-3 z-10 flex items-end justify-between gap-2">
          {/* Touch Virtual Joystick */}
          <div
            onPointerDown={handleJoyStart}
            onPointerMove={handleJoyMove}
            onPointerUp={handleJoyEnd}
            onPointerCancel={handleJoyEnd}
            className="pointer-events-auto relative w-24 h-24 sm:w-28 sm:h-28 rounded-full border-2 border-white/25 bg-[#0b172a]/85 touch-none flex items-center justify-center shadow-xl"
            aria-label={isAr ? 'عصا الحركة' : 'Move Joystick'}
          >
            <div className="w-9 h-9 rounded-full border border-white/15 bg-white/5" />
            <div
              className="absolute w-11 h-11 rounded-full bg-emerald-400 border-2 border-emerald-100 shadow-lg"
              style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
            />
          </div>

          {/* Desktop Controls Hint */}
          <div className="hidden lg:flex items-center gap-2 rounded-xl border border-white/15 bg-[#0b172a]/90 px-3.5 py-2 text-[11px] font-bold text-slate-200">
            <span>{isAr ? 'WASD للحركة' : 'WASD Move'}</span>
            <span className="text-slate-500">·</span>
            <span>{isAr ? 'Space تجميع' : 'Space Gather'}</span>
            <span className="text-slate-500">·</span>
            <span>{isAr ? 'F قتال الوحوش' : 'F Attack'}</span>
            <span className="text-slate-500">·</span>
            <span>{isAr ? 'اسحب لتدوير الكاميرا' : 'Drag Orbit'}</span>
          </div>

          {/* Right Action Cluster: Camera + Attack + Gather */}
          <div className="pointer-events-auto flex items-end gap-2">
            <div className="flex flex-col gap-1.5">
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    cameraNudgeRef.current = 1;
                  }}
                  className="w-9 h-9 rounded-lg bg-[#0d1c33]/92 hover:bg-slate-800 border border-white/20 text-sm font-black text-white cursor-pointer"
                >
                  ↺
                </button>
                <button
                  type="button"
                  onClick={() => {
                    cameraNudgeRef.current = -1;
                  }}
                  className="w-9 h-9 rounded-lg bg-[#0d1c33]/92 hover:bg-slate-800 border border-white/20 text-sm font-black text-white cursor-pointer"
                >
                  ↻
                </button>
              </div>
              <div className="rounded-lg bg-[#0b172a]/90 border border-white/15 px-2 py-1 text-center text-[10px] font-bold text-amber-200 truncate max-w-[92px]">
                {currentWeaponSpec
                  ? isAr
                    ? currentWeaponSpec.nameAr
                    : currentWeaponSpec.nameEn
                  : isAr
                    ? 'بلا سلاح'
                    : 'No Weapon'}
              </div>
            </div>

            {/* Attack Button — Requires a crafted Weapon (Pickaxe does NOT kill monsters!) */}
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                attackRequestRef.current = true;
              }}
              className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl active:scale-95 border-2 font-black text-xs sm:text-sm shadow-2xl flex flex-col items-center justify-center gap-0.5 cursor-pointer touch-none ${
                currentWeaponSpec
                  ? 'bg-rose-500 hover:bg-rose-400 border-rose-200 text-white'
                  : 'bg-slate-800 hover:bg-slate-700 border-rose-400/45 text-rose-200'
              }`}
            >
              <span className="text-sm sm:text-base leading-none">{isAr ? 'قتال' : 'Attack'}</span>
              <span className="text-[9.5px] font-extrabold opacity-90">
                {currentWeaponSpec ? 'F' : isAr ? 'بلا سلاح' : 'No Wpn'}
              </span>
            </button>

            {/* Gather / Interact Button */}
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                harvestRequestRef.current = true;
              }}
              className="w-18 h-18 sm:w-20 sm:h-20 rounded-2xl bg-emerald-500 hover:bg-emerald-400 active:scale-95 border-2 border-emerald-200 text-slate-950 font-black text-xs sm:text-sm shadow-2xl flex flex-col items-center justify-center gap-0.5 cursor-pointer touch-none"
            >
              <span className="text-sm sm:text-base leading-none">
                {nearMerchant || playerZone === 'traders'
                  ? isAr
                    ? 'تفاعل'
                    : 'Talk'
                  : isAr
                    ? 'تجميع'
                    : 'Gather'}
              </span>
              <span className="text-[10px] font-extrabold text-emerald-950/90">Space</span>
            </button>
          </div>
        </div>
      </div>

      {/* 5-Tab Modal: Merchant Food Trade / Resource Index / Monster Index / Workshop / Backpack */}
      {activeModal && (
        <div className="fixed inset-0 z-40 bg-[#050d1a]/90 flex items-center justify-center p-2.5 sm:p-5">
          <div className="w-full max-w-4xl max-h-[88dvh] rounded-2xl border border-emerald-400/35 bg-[#0c182c] shadow-2xl flex flex-col overflow-hidden">
            {/* Modal Tabs Header */}
            <div className="shrink-0 px-3.5 sm:px-5 py-3 bg-[#091222] border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {activeModal === 'merchant' ? (
                  <span className="px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-black bg-orange-400 text-slate-950">
                    {isAr ? 'تاجر الطعام — جزيرة التجار' : "Food Merchant — Traders' Island"}
                  </span>
                ) : null}
                <button
                  type="button"
                  onClick={() => setActiveModal('guide')}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-black transition-colors cursor-pointer ${
                    activeModal === 'guide'
                      ? 'bg-indigo-400 text-slate-950'
                      : 'bg-slate-800 text-indigo-200 hover:bg-slate-700'
                  }`}
                >
                  {isAr ? 'شرح اللعبة' : 'Guide'}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModal('map')}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-black transition-colors cursor-pointer ${
                    activeModal === 'map'
                      ? 'bg-teal-400 text-slate-950'
                      : 'bg-slate-800 text-teal-200 hover:bg-slate-700'
                  }`}
                >
                  {isAr ? 'الخريطة' : 'Map'}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModal('index')}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-black transition-colors cursor-pointer ${
                    activeModal === 'index'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {isAr
                    ? `اندكس الموارد (${save.discovered.length}/${TERRA_ITEMS.length})`
                    : `Items (${save.discovered.length}/${TERRA_ITEMS.length})`}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModal('monsters')}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-black transition-colors cursor-pointer ${
                    activeModal === 'monsters'
                      ? 'bg-fuchsia-400 text-slate-950'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {isAr
                    ? `اندكس الوحوش (${save.discoveredMonsters.length}/${TERRA_MONSTERS.length})`
                    : `Monsters (${save.discoveredMonsters.length}/${TERRA_MONSTERS.length})`}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModal('workshop')}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-black transition-colors cursor-pointer ${
                    activeModal === 'workshop'
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {isAr ? 'الورشة والأسلحة والبناء' : 'Workshop, Weapons & Build'}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModal('backpack')}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-black transition-colors cursor-pointer ${
                    activeModal === 'backpack'
                      ? 'bg-sky-400 text-slate-950'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {isAr ? `الحقيبة (${totalBagCount})` : `Bag (${totalBagCount})`}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-white/15 text-xs font-extrabold text-white cursor-pointer"
              >
                {isAr ? 'إغلاق ✕' : 'Close ✕'}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 sm:p-5">
              {/* TAB: GAME GUIDE / HOW TO PLAY */}
              {activeModal === 'guide' && (
                <div className="flex flex-col gap-3.5">
                  <div className="rounded-xl border border-indigo-400/40 bg-[#121e38] p-4">
                    <div className="text-base sm:text-lg font-black text-indigo-200">
                      {isAr ? 'دليل وشرح لعبة TerraCraft 3D' : 'TerraCraft 3D — How to Play'}
                    </div>
                    <p className="text-xs sm:text-sm text-slate-200/90 mt-1 leading-relaxed">
                      {isAr
                        ? 'استكشف جزيرة ثلاثية الأبعاد تضم 4 مناطق طبيعية، اجمع الموارد وطوّر المعول لإكمال الاندكس، اصنع الأسلحة لقتال وحوش المغرب والليل، ابنِ بيتك وسريرك، واعبر الجسر الشرقي إلى جزيرة التجار لمقايضة الموارد بالطعام.'
                        : "Explore a 3D island with 4 biomes, gather resources and upgrade your pickaxe to complete the Index, craft weapons to battle Dusk & Night monsters, build your house and bed, and cross the east bridge to Traders' Island to trade resources for food."}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {/* 1. Controls */}
                    <div className="rounded-xl border border-sky-400/30 bg-[#0e1b30] p-3.5 flex flex-col gap-1.5">
                      <div className="text-sm font-black text-sky-300">
                        {isAr ? '1. التحكم والحركة' : '1. Controls & Movement'}
                      </div>
                      <ul className="text-xs text-slate-200 space-y-1.5 leading-relaxed">
                        <li>
                          {isAr
                            ? '• الحركة: مفاتيح WASD أو الأسهم، أو عصا التحكم اليسرى على الجوال.'
                            : '• Move: WASD / Arrow keys, or the touch joystick on mobile.'}
                        </li>
                        <li>
                          {isAr
                            ? '• الكاميرا: اسحب الشاشة لتدوير الكاميرا، أو استخدم Q و R أو أزرار التدوير.'
                            : '• Camera: Drag anywhere to orbit, or use Q / R and the rotate buttons.'}
                        </li>
                        <li>
                          {isAr
                            ? '• التجميع والتفاعل: اضغط على المورد مباشرة أو زر التجميع (Space / E).'
                            : '• Gather & Interact: Tap a resource/NPC or press Gather (Space / E).'}
                        </li>
                        <li>
                          {isAr
                            ? '• القتال والخريطة: زر قتال (F) لمهاجمة الوحوش، وزر الخريطة (M) لعرض الجزيرتين.'
                            : '• Combat & Map: Press Attack (F) for monsters, and Map (M) to view both islands.'}
                        </li>
                      </ul>
                    </div>

                    {/* 2. Gathering & Resource Index */}
                    <div className="rounded-xl border border-emerald-400/30 bg-[#0e1b30] p-3.5 flex flex-col gap-1.5">
                      <div className="text-sm font-black text-emerald-300">
                        {isAr ? '2. تجميع الموارد واندكس الموارد' : '2. Gathering & Resource Index'}
                      </div>
                      <ul className="text-xs text-slate-200 space-y-1.5 leading-relaxed">
                        <li>
                          {isAr
                            ? '• تضم الجزيرة 4 مناطق: غابة الزمرد، جبال المعادن، صحراء الكهرمان، وكهف البلورات.'
                            : '• 4 Biomes: Emerald Forest, Iron Highlands, Amber Dunes, and Crystal Cave.'}
                        </li>
                        <li>
                          {isAr
                            ? '• كلما طوّرت المعول من الورشة، تمكنت من كسر معادن وجواهر أندر (6 مستويات).'
                            : '• Upgrade your Pickaxe in the Workshop (6 tiers) to mine rarer ores and gems.'}
                        </li>
                        <li>
                          {isAr
                            ? '• كل مورد جديد تجمعه يُسجَّل تلقائياً في اندكس الموارد (19 مورداً).'
                            : '• Every new resource is recorded in your Resource Index (19 total).'}
                        </li>
                      </ul>
                    </div>

                    {/* 3. Weapons & Monsters */}
                    <div className="rounded-xl border border-rose-400/35 bg-[#0e1b30] p-3.5 flex flex-col gap-1.5">
                      <div className="text-sm font-black text-rose-300">
                        {isAr ? '3. الأسلحة والوحوش واندكس الوحوش' : '3. Weapons & Monster Index'}
                      </div>
                      <ul className="text-xs text-slate-200 space-y-1.5 leading-relaxed">
                        <li>
                          {isAr
                            ? '• تبدأ الوحوش بالظهور عند دخول وقت المغرب (18:00) وتزداد في الليل (21:00)، وتختفي عند الفجر (06:00).'
                            : '• Monsters emerge at Sunset/Maghrib (18:00), intensify at Night (21:00), and vanish at Sunrise (06:00).'}
                        </li>
                        <li className="text-amber-200 font-bold">
                          {isAr
                            ? '• مهم جداً: المعول للتجميع فقط ولا يقتل الوحوش! اصنع سلاحاً من «الورشة والأسلحة» لتقاتل الوحوش.'
                            : '• Important: Your Pickaxe cannot kill monsters! Craft a Weapon in the Workshop to fight.'}
                        </li>
                        <li>
                          {isAr
                            ? '• عند هزيمة أي وحش جديد يُفتح ملفه في اندكس الوحوش (8 وحوش) وتسقط منه موارد نادرة.'
                            : '• Defeating each new monster unlocks its entry in the Monster Index (8 total) and drops rare loot.'}
                        </li>
                      </ul>
                    </div>

                    {/* 4. Building House, Bed & Night-Only Sleep */}
                    <div className="rounded-xl border border-violet-400/35 bg-[#0e1b30] p-3.5 flex flex-col gap-1.5">
                      <div className="text-sm font-black text-violet-300">
                        {isAr ? '4. بناء البيت والسرير وقواعد النوم' : '4. House, Bed & Sleep Rules'}
                      </div>
                      <ul className="text-xs text-slate-200 space-y-1.5 leading-relaxed">
                        <li>
                          {isAr
                            ? '• من «الورشة والأسلحة والبناء» يمكنك بناء بيت خشبي وسرير نوم وموقد وفانوس ومنارة.'
                            : '• Craft and place a Wooden House, Sleeping Bed, Campfire, Lantern, and Sky Beacon.'}
                        </li>
                        <li>
                          {isAr
                            ? '• البيت الخشبي والساحة الوسطى وجزيرة التجار مناطق آمنة لا تقترب منها الوحوش.'
                            : "• Your House, Central Plaza, and Traders' Island are safe zones where monsters never attack."}
                        </li>
                        <li className="text-indigo-200 font-bold">
                          {isAr
                            ? '• النوم في السرير متاح في الليل فقط (من 21:00 حتى 05:59) وليس في الصباح أو المغرب، ويعيد صحتك وطاقتك لليوم التالي.'
                            : '• Sleeping in a Bed is Night-only (21:00–05:59), never in Morning or Sunset, and restores HP & Energy.'}
                        </li>
                      </ul>
                    </div>

                    {/* 5. Traders' Island, Hunger & Energy */}
                    <div className="rounded-xl border border-amber-400/35 bg-[#0e1b30] p-3.5 flex flex-col gap-1.5 md:col-span-2">
                      <div className="text-sm font-black text-amber-300">
                        {isAr ? '5. جزيرة التجار، الجوع، والطاقة' : "5. Traders' Island, Hunger & Energy"}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-200 leading-relaxed">
                        <div>
                          {isAr
                            ? '• اعبر الجسر الخشبي شرق الجزيرة الرئيسية للوصول إلى جزيرة التجار الآمنة. تحدّث مع «تاجر الطعام» لمقايضة مواردك بأطعمة ترفع الجوع والطاقة والصحة.'
                            : "• Cross the east wooden bridge to reach the safe Traders' Island. Talk to the Food Merchant to trade resources for meals that refill Hunger, Energy, and HP."}
                        </div>
                        <div>
                          {isAr
                            ? '• راقب شريط الجوع وشريط الطاقة في الأعلى: انخفاض الطاقة يبطئ الحركة ويمنع التجميع والقتال، بينما الشبع فوق 65% يعالج صحتك تلقائياً. افتح «الخريطة» دائماً لمعرفة طريق الجسر والتاجر.'
                            : '• Watch your Hunger and Energy bars: low Energy slows movement and blocks actions, while Hunger above 65% regenerates HP. Open the Map anytime to find the bridge and Food Merchant.'}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB: UNIFIED LIVE DUAL-ISLAND SEA MAP (MAIN ISLAND + BRIDGE + TRADERS' ISLAND) */}
              {activeModal === 'map' && (
                <div className="flex flex-col gap-4">
                  <div className="w-full rounded-2xl border border-teal-400/40 bg-[#082238] p-2.5 shadow-inner relative">
                    <svg viewBox="-48 -47 154 94" className="w-full aspect-[154/94] rounded-xl bg-[#0b3556]">
                      <defs>
                        <clipPath id="terra-island-clip">
                          <circle cx="0" cy="0" r="42.5" />
                        </clipPath>
                      </defs>

                      {/* Ocean ripple rings around Main Island & Traders' Island */}
                      <circle cx="0" cy="0" r="45.8" fill="none" stroke="#38bdf8" strokeOpacity="0.18" strokeWidth="0.6" />
                      <circle cx="76" cy="0" r="26.8" fill="none" stroke="#38bdf8" strokeOpacity="0.22" strokeWidth="0.6" />

                      {/* Main Island Beach & 4 Biome Quadrants */}
                      <circle cx="0" cy="0" r="43.5" fill="#e6c88a" />
                      <g clipPath="url(#terra-island-clip)">
                        <rect x="-44" y="-44" width="44" height="44" fill="#2d7a42" />
                        <rect x="0" y="-44" width="44" height="44" fill="#5a687a" />
                        <rect x="0" y="0" width="44" height="44" fill="#cfa054" />
                        <rect x="-44" y="0" width="44" height="44" fill="#3c2b5c" />
                        <line x1="-44" y1="0" x2="44" y2="0" stroke="#ffffff" strokeOpacity="0.16" strokeWidth="0.45" strokeDasharray="1.8 1.8" />
                        <line x1="0" y1="-44" x2="0" y2="44" stroke="#ffffff" strokeOpacity="0.16" strokeWidth="0.45" strokeDasharray="1.8 1.8" />
                      </g>

                      {/* Main Island Biome Labels */}
                      <text x="-21" y="-26" textAnchor="middle" fill="#dcfce7" fontSize="3.4" fontWeight="900">
                        {isAr ? 'غابة الزمرد' : 'Emerald Forest'}
                      </text>
                      <text x="20" y="-26" textAnchor="middle" fill="#e2e8f0" fontSize="3.4" fontWeight="900">
                        {isAr ? 'جبال المعادن' : 'Iron Highlands'}
                      </text>
                      <text x="20" y="29" textAnchor="middle" fill="#fef3c7" fontSize="3.4" fontWeight="900">
                        {isAr ? 'صحراء الكهرمان' : 'Amber Dunes'}
                      </text>
                      <text x="-21" y="29" textAnchor="middle" fill="#e9d5ff" fontSize="3.4" fontWeight="900">
                        {isAr ? 'كهف البلورات' : 'Crystal Cave'}
                      </text>

                      {/* Central Safe Plaza */}
                      <circle cx="0" cy="0" r="6.1" fill="#94a3b8" stroke="#e2e8f0" strokeWidth="0.6" />
                      <circle cx="0" cy="0" r="1.4" fill="#0ea5e9" />

                      {/* Wooden Sea Bridge connecting Main Island (East) -> Traders' Island */}
                      <rect x="35" y="-2.9" width="22.8" height="5.8" rx="0.8" fill="#92400e" stroke="#fde047" strokeWidth="0.55" />
                      {[38, 41.5, 45, 48.5, 52, 55.5].map((bx) => (
                        <line key={bx} x1={bx} y1="-2.6" x2={bx} y2="2.6" stroke="#78350f" strokeWidth="0.45" />
                      ))}
                      <text x="46.5" y="-4.8" textAnchor="middle" fill="#fef08a" fontSize="2.7" fontWeight="900">
                        {isAr ? 'جسر التجار' : 'Bridge'}
                      </text>

                      {/* Traders' Island ("جزيرة التجار") at (76, 0) */}
                      <circle cx="76" cy="0" r="24.2" fill="#e2bb70" />
                      <circle cx="76" cy="0" r="20.6" fill="#2f8f5b" />
                      <circle cx="76" cy="0" r="14.2" fill="#d6c7b2" stroke="#f59e0b" strokeOpacity="0.45" strokeWidth="0.5" />
                      {/* Woven Bazaar Cross Paths */}
                      <rect x="74.2" y="-12.2" width="3.6" height="24.4" rx="0.5" fill="#b91c1c" fillOpacity="0.85" />
                      <rect x="64.0" y="-1.8" width="24.0" height="3.6" rx="0.5" fill="#b91c1c" fillOpacity="0.85" />
                      <circle cx="76" cy="0" r="1.9" fill="#38bdf8" stroke="#fef08a" strokeWidth="0.45" />

                      {/* Traders' Island Palms */}
                      {[
                        [63.5, -13.5],
                        [88.5, -13.5],
                        [92.8, -6.8],
                        [92.8, 6.8],
                        [63.5, 13.5],
                        [88.5, 13.5],
                      ].map(([px, pz], idx) => (
                        <circle key={idx} cx={px} cy={pz} r="1.5" fill="#15803d" stroke="#86efac" strokeWidth="0.35" />
                      ))}

                      {/* Food Merchant Stall & Prominent Golden Badge at (76, -10.4) */}
                      <g transform={`translate(${FOOD_MERCHANT_POS.x}, ${FOOD_MERCHANT_POS.z})`}>
                        <circle cx="0" cy="0" r="5.0" fill="#f59e0b" fillOpacity="0.24" stroke="#fde047" strokeWidth="0.45" strokeDasharray="1.3 1.0" />
                        <rect x="-3.4" y="-1.8" width="6.8" height="3.6" rx="0.6" fill="#dc2626" stroke="#fef08a" strokeWidth="0.55" />
                        <circle cx="0" cy="0" r="1.25" fill="#facc15" stroke="#0f172a" strokeWidth="0.35" />
                        <rect x="-12.5" y="-9.6" width="25.0" height="5.2" rx="1.6" fill="#1a1205" fillOpacity="0.94" stroke="#f59e0b" strokeWidth="0.45" />
                        <text x="0" y="-6.0" textAnchor="middle" fill="#fef08a" fontSize="2.8" fontWeight="900">
                          {isAr ? 'تاجر الطعام' : 'Food Merchant'}
                        </text>
                      </g>

                      {/* 3 Reserved Plots for Future Merchants on Traders' Island */}
                      {[
                        { x: 87.2, z: 0, color: '#38bdf8' },
                        { x: 76, z: 10.8, color: '#c084fc' },
                        { x: 84.2, z: 8.2, color: '#34d399' },
                      ].map((fp, idx) => (
                        <g key={idx} transform={`translate(${fp.x}, ${fp.z})`}>
                          <rect
                            x="-2.4"
                            y="-1.7"
                            width="4.8"
                            height="3.4"
                            rx="0.5"
                            fill="#0f172a"
                            fillOpacity="0.72"
                            stroke={fp.color}
                            strokeWidth="0.45"
                            strokeDasharray="1.0 0.7"
                          />
                          <circle cx="0" cy="0" r="0.85" fill={fp.color} />
                        </g>
                      ))}

                      {/* Traders' Island Title Banner */}
                      <text x="76" y="31.5" textAnchor="middle" fill="#fde68a" fontSize="3.8" fontWeight="900">
                        {isAr ? 'جزيرة التجار (آمنة)' : "Traders' Island (Safe)"}
                      </text>
                      <text x="76" y="36.2" textAnchor="middle" fill="#94a3b8" fontSize="2.55" fontWeight="800">
                        {isAr ? 'تاجر الطعام + 3 مواقع لتجار قادمين' : 'Food Merchant + 3 future trader plots'}
                      </text>

                      {/* Active Resource Nodes on Main Island */}
                      {mapSnapshot.nodes.map((n, idx) => (
                        <circle
                          key={idx}
                          cx={n.x}
                          cy={n.z}
                          r={n.rare ? 1.15 : 0.72}
                          fill={n.color}
                          stroke={n.rare ? '#fef08a' : '#091526'}
                          strokeWidth={n.rare ? 0.35 : 0.2}
                        />
                      ))}

                      {/* Placed 3D Structures (Houses, Beds, Beacons, etc.) */}
                      {mapSnapshot.structures.map((st, idx) =>
                        st.kind === 'house' ? (
                          <g key={idx} transform={`translate(${st.x}, ${st.z})`}>
                            <polygon points="0,-2.4 2.2,-0.4 2.2,2.0 -2.2,2.0 -2.2,-0.4" fill="#d97706" stroke="#fef3c7" strokeWidth="0.45" />
                          </g>
                        ) : st.kind === 'bed' ? (
                          <g key={idx} transform={`translate(${st.x}, ${st.z})`}>
                            <rect x="-1.7" y="-1.1" width="3.4" height="2.2" rx="0.5" fill="#6366f1" stroke="#e0e7ff" strokeWidth="0.4" />
                          </g>
                        ) : (
                          <circle key={idx} cx={st.x} cy={st.z} r="1.1" fill="#38bdf8" stroke="#ffffff" strokeWidth="0.35" />
                        )
                      )}

                      {/* Active Dusk / Night Monsters */}
                      {mapSnapshot.monsters.map((m, idx) => (
                        <polygon
                          key={idx}
                          points={`${m.x},${m.z - 2.0} ${m.x + 1.8},${m.z + 1.5} ${m.x - 1.8},${m.z + 1.5}`}
                          fill="#f43f5e"
                          stroke="#ffe4e6"
                          strokeWidth="0.4"
                        />
                      ))}

                      {/* Player Live Position + Facing Arrow across BOTH Islands & Bridge */}
                      <g
                        transform={`translate(${mapSnapshot.heroX}, ${mapSnapshot.heroZ}) rotate(${(-mapSnapshot.heroRotY * 180) / Math.PI})`}
                      >
                        <circle cx="0" cy="0" r="3.6" fill="#34d399" fillOpacity="0.3" />
                        <polygon points="0,2.8 -2.1,-2.1 0,-1.0 2.1,-2.1" fill="#10b981" stroke="#ffffff" strokeWidth="0.55" />
                      </g>

                      {/* Compass Markers */}
                      <text x="29" y="-42.6" textAnchor="middle" fill="#94a3b8" fontSize="3.2" fontWeight="900">
                        {isAr ? 'شمال' : 'N'}
                      </text>
                      <text x="29" y="45.2" textAnchor="middle" fill="#94a3b8" fontSize="3.2" fontWeight="900">
                        {isAr ? 'جنوب' : 'S'}
                      </text>
                    </svg>
                  </div>

                  {/* Map Info & Legend Panel */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="rounded-xl border border-teal-400/35 bg-[#10223b] p-3.5">
                      <div className="text-sm sm:text-base font-black text-teal-200">
                        {isAr ? 'خريطة البحر — الجزيرة الرئيسية وجزيرة التجار' : "Sea Map — Main Island & Traders' Island"}
                      </div>
                      <div className="text-xs text-slate-300 mt-1">
                        {isAr
                          ? 'اعبر الجسر الخشبي شرق الجزيرة الرئيسية للوصول مباشرةً إلى جزيرة التجار الآمنة حيث يوجد تاجر الطعام و3 مواقع مخصصة للتجار القادمين.'
                          : "Walk east across the wooden Sea Bridge to reach the safe Traders' Island, home to the Food Merchant and 3 reserved stalls for future merchants."}
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-2 text-[11px] font-black">
                        <span className="px-2 py-1 rounded-lg bg-[#091628] border border-white/10 text-emerald-300 font-num">
                          X: {Math.round(mapSnapshot.heroX)} · Z: {Math.round(mapSnapshot.heroZ)}
                        </span>
                        <span className="px-2 py-1 rounded-lg bg-[#091628] border border-white/10 text-sky-200">
                          {mapSnapshot.zone === 'traders'
                            ? isAr
                              ? 'جزيرة التجار'
                              : "Traders' Island"
                            : mapSnapshot.zone === 'bridge'
                              ? isAr
                                ? 'جسر التجار'
                                : "Traders' Bridge"
                              : isAr
                                ? currentBiomeInfo.nameAr
                                : currentBiomeInfo.nameEn}
                        </span>
                      </div>
                    </div>

                    {/* Legend */}
                    <div className="rounded-xl border border-white/10 bg-[#0e1b30] p-3.5 flex flex-col gap-2">
                      <div className="text-xs font-black text-slate-200 mb-0.5">
                        {isAr ? 'مفتاح الخريطة' : 'Map Legend'}
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs font-bold text-slate-200">
                        <div className="flex items-center gap-2">
                          <span className="w-3 h-3 rounded-full bg-emerald-400 border border-white shrink-0" />
                          <span>{isAr ? 'موقعك واتجاهك' : 'Your Position'}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="w-3 h-2.5 rounded-sm bg-red-600 border border-yellow-200 shrink-0" />
                          <span>{isAr ? 'تاجر الطعام' : 'Food Merchant'}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="w-3 h-2.5 rounded-sm bg-slate-900 border border-dashed border-sky-400 shrink-0" />
                          <span>{isAr ? 'مواقع تجار قادمين' : 'Future Traders'}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="w-3 h-3 rounded-sm bg-amber-600 border border-amber-100 shrink-0" />
                          <span>{isAr ? 'بيتك والسرير' : 'House & Bed'}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-yellow-300 border border-white shrink-0" />
                          <span>{isAr ? 'موارد وجواهر نادرة' : 'Rare Resources'}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="w-0 h-0 border-l-[6px] border-r-[6px] border-b-[10px] border-l-transparent border-r-transparent border-b-rose-500 shrink-0" />
                          <span>{isAr ? 'وحوش المغرب والليل' : 'Dusk/Night Monsters'}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 0: FOOD MERCHANT MARKET (ON TRADERS' ISLAND) */}
              {activeModal === 'merchant' && (
                <div className="flex flex-col gap-4">
                  <div className="rounded-xl border border-amber-400/45 bg-[#1b150b] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-sm sm:text-base font-black text-amber-200">
                        {isAr ? 'تاجر الطعام — جزيرة التجار' : "Food Merchant — Traders' Island"}
                      </div>
                      <div className="text-xs text-amber-100/80 mt-0.5">
                        {playerZone === 'traders'
                          ? isAr
                            ? 'أهلاً بك في جزيرة التجار! استبدل الأخشاب والصخور والمعادن بوجبات ترفع الجوع والطاقة والصحة.'
                            : "Welcome to Traders' Island! Trade timber, stone & ores for meals restoring Hunger, Energy & HP."
                          : isAr
                            ? 'اعبر الجسر الشرقي إلى جزيرة التجار للتحدث مع تاجر الطعام والمقايضة.'
                            : "Cross the east wooden bridge to Traders' Island to trade with the Food Merchant."}
                      </div>
                    </div>
                  </div>

                  {/* Quick Status & Owned Food Pantry inside Merchant Modal */}
                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-xl bg-[#102038] border border-rose-500/30 p-2.5">
                      <div className="text-[11px] font-bold text-rose-300">{isAr ? 'الصحة' : 'HP'}</div>
                      <div className="text-base font-black text-white font-num">{heroHp}/100</div>
                    </div>
                    <div className="rounded-xl bg-[#102038] border border-amber-500/35 p-2.5">
                      <div className="text-[11px] font-bold text-amber-300">{isAr ? 'الجوع' : 'Hunger'}</div>
                      <div className="text-base font-black text-white font-num">{hunger}/100</div>
                    </div>
                    <div className="rounded-xl bg-[#102038] border border-cyan-500/35 p-2.5">
                      <div className="text-[11px] font-bold text-cyan-300">{isAr ? 'الطاقة' : 'Energy'}</div>
                      <div className="text-base font-black text-white font-num">{energy}/100</div>
                    </div>
                  </div>

                  {ownedFoods.length > 0 && (
                    <div className="rounded-xl border border-emerald-400/35 bg-[#0d1f2d] p-3">
                      <div className="text-xs font-black text-emerald-300 mb-2">
                        {isAr ? 'طعامك الجاهز للأكل الآن' : 'Your Ready-to-Eat Food'}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {ownedFoods.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => handleEatFood(f.id)}
                            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-950/90 hover:bg-emerald-900 border border-emerald-400/50 text-xs font-black text-emerald-100 cursor-pointer"
                          >
                            <TerraFoodIconSvg foodId={f.id} size={22} />
                            <span>
                              {isAr ? f.nameAr : f.nameEn} (×{save.foodInventory[f.id] ?? 0})
                            </span>
                            <span className="text-emerald-300">{isAr ? '· أكل' : '· Eat'}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 6 Tradeable Foods Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {TERRA_FOODS.map((food) => {
                      const affordable = canAffordCost(save, food.cost);
                      const onTraders = playerZone === 'traders';
                      const ownedQty = save.foodInventory[food.id] ?? 0;

                      return (
                        <div
                          key={food.id}
                          className="rounded-xl border border-amber-400/30 bg-[#131d31] p-3.5 flex flex-col justify-between gap-3"
                        >
                          <div className="flex items-start gap-3">
                            <div className="w-14 h-14 rounded-xl bg-[#091324] border border-amber-400/25 flex items-center justify-center shrink-0">
                              <TerraFoodIconSvg foodId={food.id} size={44} />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-black text-white">
                                  {isAr ? food.nameAr : food.nameEn}
                                </span>
                                {ownedQty > 0 && (
                                  <span className="px-2 py-0.5 rounded bg-emerald-950 border border-emerald-400/40 text-[10px] font-black text-emerald-300 tabular-nums">
                                    ×{ownedQty}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-300 mt-0.5">
                                {isAr ? food.descAr : food.descEn}
                              </p>
                              <div className="flex flex-wrap gap-1.5 mt-1.5 text-[10.5px] font-black">
                                <span className="px-1.5 py-0.5 rounded bg-amber-950/90 text-amber-300 border border-amber-500/40">
                                  +{food.hungerRestore} {isAr ? 'جوع' : 'Hunger'}
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-cyan-950/90 text-cyan-300 border border-cyan-500/40">
                                  +{food.energyRestore} {isAr ? 'طاقة' : 'Energy'}
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-rose-950/90 text-rose-300 border border-rose-500/40">
                                  +{food.hpRestore} {isAr ? 'صحة' : 'HP'}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            {Object.entries(food.cost).map(([id, qty]) => {
                              const item = TERRA_ITEM_MAP[id as TerraItemId];
                              const have = save.inventory[id as TerraItemId] ?? 0;
                              const enough = have >= (qty ?? 0);
                              return (
                                <span
                                  key={id}
                                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-bold ${
                                    enough
                                      ? 'bg-emerald-950/80 border-emerald-500/40 text-emerald-200'
                                      : 'bg-slate-900 border-rose-500/35 text-rose-200'
                                  }`}
                                >
                                  <span>{isAr ? item.nameAr : item.nameEn}</span>
                                  <span className="tabular-nums">
                                    {have}/{qty}
                                  </span>
                                </span>
                              );
                            })}
                          </div>

                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={!onTraders || !affordable}
                              onClick={() => handleTradeFood(food)}
                              className={`flex-1 py-2 rounded-lg text-xs font-black transition-colors ${
                                onTraders && affordable
                                  ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                                  : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                              }`}
                            >
                              {!onTraders
                                ? isAr
                                  ? 'زُر جزيرة التجار للمقايضة'
                                  : "Visit Traders' Island to trade"
                                : affordable
                                  ? isAr
                                    ? 'مقايضة الآن'
                                    : 'Trade Now'
                                  : isAr
                                    ? 'الموارد غير كافية'
                                    : 'Not enough resources'}
                            </button>
                            {ownedQty > 0 && (
                              <button
                                type="button"
                                onClick={() => handleEatFood(food.id)}
                                className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black cursor-pointer"
                              >
                                {isAr ? 'تناول' : 'Eat'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              {/* TAB 1: 24-ITEM RESOURCE INDEX */}
              {activeModal === 'index' && (
                <div className="flex flex-col gap-4">
                  <div className="rounded-xl border border-emerald-400/30 bg-[#10223b] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-sm sm:text-base font-black text-white">
                        {isAr
                          ? `اندكس الموارد: ${save.discovered.length} من ${TERRA_ITEMS.length}`
                          : `Resource Index: ${save.discovered.length} of ${TERRA_ITEMS.length}`}
                      </div>
                      <div className="text-xs text-slate-300 mt-0.5">
                        {isAr
                          ? 'استكشف المناطق الـ 4 وطوّر أدواتك لفتح جميع الموارد الغامضة.'
                          : 'Explore all 4 island biomes and upgrade tools to discover every resource.'}
                      </div>
                    </div>
                    <div className="w-full sm:w-48">
                      <div className="flex justify-between text-xs font-black text-emerald-300 mb-1 tabular-nums">
                        <span>{indexPct}%</span>
                        <span>
                          {save.discovered.length}/{TERRA_ITEMS.length}
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-emerald-400 to-amber-300 transition-all"
                          style={{ width: `${indexPct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'all', ar: 'الكل (24)', en: 'All (24)' },
                        { id: 'flora', ar: 'نباتات وأخشاب (6)', en: 'Flora (6)' },
                        { id: 'ore', ar: 'معادن وصخور (6)', en: 'Ores (6)' },
                        { id: 'gem', ar: 'جواهر وبلورات (6)', en: 'Gems (6)' },
                        { id: 'craft', ar: 'مصنوعات وأدوات (6)', en: 'Crafted (6)' },
                      ] as const
                    ).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setIndexFilter(cat.id)}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-extrabold transition-colors cursor-pointer ${
                          indexFilter === cat.id
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                            : 'bg-slate-900/80 border-white/10 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {isAr ? cat.ar : cat.en}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {filteredIndexItems.map((item) => {
                      const unlocked = discoveredSet.has(item.id);
                      const rarity = getRarityLabel(item.rarity, lang);
                      const biomeName =
                        item.biome === 'workshop'
                          ? isAr
                            ? 'الورشة'
                            : 'Workshop'
                          : isAr
                            ? TERRA_BIOMES[item.biome].nameAr
                            : TERRA_BIOMES[item.biome].nameEn;
                      const reqTool = TERRA_TOOL_TIERS[item.minToolTier];
                      const collected = save.totalCollected[item.id] ?? 0;

                      return (
                        <div
                          key={item.id}
                          className={`rounded-xl border p-3 flex gap-3 ${
                            unlocked
                              ? 'bg-[#102038] border-emerald-400/35'
                              : 'bg-[#091221] border-white/10 opacity-85'
                          }`}
                        >
                          <div className="w-14 h-14 rounded-xl border border-white/15 bg-[#0b1629] flex items-center justify-center shrink-0">
                            <TerraItemIconSvg itemId={item.id} locked={!unlocked} size={44} />
                          </div>
                          <div className="min-w-0 flex-1 flex flex-col justify-between gap-1">
                            <div>
                              <div className="flex items-center justify-between gap-1.5">
                                <h3 className="text-sm font-black text-white truncate">
                                  {unlocked
                                    ? isAr
                                      ? item.nameAr
                                      : item.nameEn
                                    : isAr
                                      ? 'مورد غامض ؟؟؟'
                                      : 'Mystery ???'}
                                </h3>
                                <span
                                  className={`px-1.5 py-0.5 rounded border text-[10px] font-extrabold shrink-0 ${rarity.cls}`}
                                >
                                  {rarity.label}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
                                {unlocked
                                  ? isAr
                                    ? item.descAr
                                    : item.descEn
                                  : isAr
                                    ? `الموقع: ${biomeName} · الأداة: ${reqTool.nameAr}`
                                    : `Biome: ${biomeName} · Tool: ${reqTool.nameEn}`}
                              </p>
                            </div>
                            <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 pt-1 border-t border-white/5">
                              <span>{biomeName}</span>
                              {unlocked ? (
                                <span className="text-emerald-300 tabular-nums">
                                  {isAr ? `تم جمع: ${collected}` : `Collected: ${collected}`}
                                </span>
                              ) : (
                                <span className="text-amber-300/80">
                                  {isAr ? `المستوى ${item.minToolTier}` : `Tier ${item.minToolTier}`}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 2: 8-MONSTER DUSK & NIGHT INDEX */}
              {activeModal === 'monsters' && (
                <div className="flex flex-col gap-4">
                  <div className="rounded-xl border border-fuchsia-400/35 bg-[#1b1233] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-sm sm:text-base font-black text-white">
                        {isAr
                          ? `اندكس الوحوش: ${save.discoveredMonsters.length} من ${TERRA_MONSTERS.length} وحش`
                          : `Monster Index: ${save.discoveredMonsters.length} of ${TERRA_MONSTERS.length} Beasts`}
                      </div>
                      <div className="text-xs text-fuchsia-200/85 mt-0.5">
                        {isAr
                          ? 'تظهر الوحوش فور دخول وقت المغرب (18:00) وتستمر طوال الليل — اهزم كل وحش لإضافته إلى الاندكس!'
                          : 'Monsters emerge at Sunset (18:00) and roam through the Night — defeat each species to record it!'}
                      </div>
                    </div>
                    <div className="w-full sm:w-48">
                      <div className="flex justify-between text-xs font-black text-fuchsia-300 mb-1 tabular-nums">
                        <span>{monsterIndexPct}%</span>
                        <span>
                          {save.discoveredMonsters.length}/{TERRA_MONSTERS.length}
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-fuchsia-400 to-rose-400 transition-all"
                          style={{ width: `${monsterIndexPct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {TERRA_MONSTERS.map((m) => {
                      const unlocked = discoveredMonstersSet.has(m.id);
                      const rarity = getRarityLabel(m.rarity, lang);
                      const biomeName = isAr
                        ? TERRA_BIOMES[m.biome].nameAr
                        : TERRA_BIOMES[m.biome].nameEn;
                      const kills = save.monstersDefeated[m.id] ?? 0;

                      return (
                        <div
                          key={m.id}
                          className={`rounded-xl border p-3.5 flex gap-3 ${
                            unlocked
                              ? 'bg-[#171430] border-fuchsia-400/40'
                              : 'bg-[#0b1122] border-white/10 opacity-85'
                          }`}
                        >
                          <div className="w-16 h-16 rounded-xl border border-white/15 bg-[#0a0f20] flex items-center justify-center shrink-0">
                            <TerraMonsterIconSvg monsterId={m.id} locked={!unlocked} size={50} />
                          </div>
                          <div className="min-w-0 flex-1 flex flex-col justify-between gap-1.5">
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <h3 className="text-sm font-black text-white truncate">
                                  {unlocked
                                    ? isAr
                                      ? m.nameAr
                                      : m.nameEn
                                    : isAr
                                      ? 'وحش غير مكتشف ؟؟؟'
                                      : 'Unknown Beast ???'}
                                </h3>
                                <span
                                  className={`px-1.5 py-0.5 rounded border text-[10px] font-extrabold shrink-0 ${rarity.cls}`}
                                >
                                  {rarity.label}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
                                {unlocked
                                  ? isAr
                                    ? m.descAr
                                    : m.descEn
                                  : isAr
                                    ? `يظهر في ${biomeName} وقت المغرب والليل — اهزمه لاكتشافه!`
                                    : `Spawns in ${biomeName} at Sunset & Night — defeat it to unlock!`}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-bold pt-1.5 border-t border-white/10">
                              <span className="text-slate-300">
                                {biomeName} · {isAr ? `صحة ${m.maxHp} · هجوم ${m.damage}` : `HP ${m.maxHp} · ATK ${m.damage}`}
                              </span>
                              {unlocked ? (
                                <span className="text-fuchsia-300 tabular-nums">
                                  {isAr ? `هزمته: ${kills}` : `Defeated: ${kills}`}
                                </span>
                              ) : (
                                <span className="text-amber-300/80">
                                  {isAr ? 'المغرب والليل' : 'Sunset & Night'}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 3: WORKSHOP, WEAPONS & 3D BUILDING (INCLUDING HOUSE & NIGHT-ONLY BED) */}
              {activeModal === 'workshop' && (
                <div className="flex flex-col gap-6">
                  {/* Section A: 3D Island Building (House, Bed, Campfire, Lantern, Totem, Beacon) */}
                  <div>
                    <h3 className="text-sm font-black text-sky-300 mb-2.5">
                      {isAr
                        ? 'بناء البيت والسرير والمنشآت 3D في موقعك'
                        : 'Build 3D House, Night-Only Bed & Structures'}
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {TERRA_RECIPES.filter((r) => r.placeableKind !== undefined).map((recipe) => {
                        const affordable = canAffordCost(save, recipe.cost);
                        const isHomeItem = recipe.placeableKind === 'house' || recipe.placeableKind === 'bed';
                        return (
                          <div
                            key={recipe.id}
                            className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 ${
                              isHomeItem
                                ? 'border-indigo-400/50 bg-[#121e3b]'
                                : 'border-sky-400/30 bg-[#102038]'
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <div className="w-12 h-12 rounded-xl bg-[#091324] border border-white/15 flex items-center justify-center shrink-0">
                                <TerraStructureIconSvg kind={recipe.placeableKind!} size={38} />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="text-sm font-black text-white">
                                  {isAr ? recipe.nameAr : recipe.nameEn}
                                </div>
                                <p className="text-[11px] text-slate-300 mt-0.5">
                                  {isAr ? recipe.descAr : recipe.descEn}
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                              {Object.entries(recipe.cost).map(([id, qty]) => {
                                const item = TERRA_ITEM_MAP[id as TerraItemId];
                                const have = save.inventory[id as TerraItemId] ?? 0;
                                const enough = have >= (qty ?? 0);
                                return (
                                  <span
                                    key={id}
                                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-bold ${
                                      enough
                                        ? 'bg-emerald-950/80 border-emerald-500/40 text-emerald-200'
                                        : 'bg-slate-900 border-rose-500/35 text-rose-200'
                                    }`}
                                  >
                                    <span>{isAr ? item.nameAr : item.nameEn}</span>
                                    <span className="tabular-nums">
                                      {have}/{qty}
                                    </span>
                                  </span>
                                );
                              })}
                            </div>

                            <button
                              type="button"
                              disabled={!affordable}
                              onClick={() => handleCraftRecipe(recipe)}
                              className={`w-full py-2 rounded-lg text-xs font-black transition-colors ${
                                affordable
                                  ? 'bg-sky-400 hover:bg-sky-300 text-slate-950 cursor-pointer'
                                  : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                              }`}
                            >
                              {affordable
                                ? isAr
                                  ? 'بناء في موقعك 3D'
                                  : 'Place 3D Build Here'
                                : isAr
                                  ? 'الموارد غير كافية'
                                  : 'Not enough resources'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Section B: 6 Craftable Combat Weapons */}
                  <div>
                    <h3 className="text-sm font-black text-rose-300 mb-2.5">
                      {isAr ? 'الأسلحة القتالية (لقتال وحوش المغرب والليل)' : 'Combat Weapons (Fight Dusk & Night Monsters)'}
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {TERRA_WEAPONS.map((w) => {
                        const owned = save.unlockedWeapons.includes(w.id);
                        const equipped = save.weaponId === w.id;
                        const affordable = canAffordCost(save, w.cost);

                        return (
                          <div
                            key={w.id}
                            className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 ${
                              equipped
                                ? 'bg-rose-950/40 border-rose-400/70'
                                : owned
                                  ? 'bg-[#132036] border-emerald-400/40'
                                  : 'bg-[#101c30] border-white/15'
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <div className="w-12 h-12 rounded-xl bg-[#091324] border border-white/15 flex items-center justify-center shrink-0">
                                <TerraWeaponIconSvg weaponId={w.id} size={38} />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-sm font-black text-white">
                                    {isAr ? w.nameAr : w.nameEn}
                                  </span>
                                  <span className="text-[11px] font-black text-rose-300 whitespace-nowrap">
                                    {isAr ? `ضرر ${w.damage}` : `DMG ${w.damage}`}
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-300 mt-0.5">
                                  {isAr ? w.descAr : w.descEn}
                                </p>
                              </div>
                            </div>

                            {!owned && (
                              <div className="flex flex-wrap gap-1.5">
                                {Object.entries(w.cost).map(([id, qty]) => {
                                  const item = TERRA_ITEM_MAP[id as TerraItemId];
                                  const have = save.inventory[id as TerraItemId] ?? 0;
                                  const enough = have >= (qty ?? 0);
                                  return (
                                    <span
                                      key={id}
                                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-bold ${
                                        enough
                                          ? 'bg-emerald-950/80 border-emerald-500/40 text-emerald-200'
                                          : 'bg-slate-900 border-rose-500/35 text-rose-200'
                                      }`}
                                    >
                                      <span>{isAr ? item.nameAr : item.nameEn}</span>
                                      <span className="tabular-nums">
                                        {have}/{qty}
                                      </span>
                                    </span>
                                  );
                                })}
                              </div>
                            )}

                            <button
                              type="button"
                              disabled={!owned && !affordable}
                              onClick={() => handleCraftWeapon(w)}
                              className={`w-full py-2 rounded-lg text-xs font-black transition-colors ${
                                equipped
                                  ? 'bg-rose-500/30 text-rose-200 cursor-default'
                                  : owned
                                    ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 cursor-pointer'
                                    : affordable
                                      ? 'bg-rose-500 hover:bg-rose-400 text-white cursor-pointer'
                                      : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                              }`}
                            >
                              {equipped
                                ? isAr
                                  ? 'مجهّز حالياً ✓'
                                  : 'Equipped ✓'
                                : owned
                                  ? isAr
                                    ? 'تجهيز السلاح'
                                    : 'Equip Weapon'
                                  : affordable
                                    ? isAr
                                      ? 'صناعة السلاح وتجهيزه'
                                      : 'Craft & Equip Weapon'
                                    : isAr
                                      ? 'اجمع الموارد المطلوبة'
                                      : 'Gather required resources'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Section C: Tool Upgrades */}
                  <div>
                    <h3 className="text-sm font-black text-amber-300 mb-2.5">
                      {isAr ? 'ترقية أدوات التجميع' : 'Harvesting Tool Upgrades'}
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {TERRA_RECIPES.filter((r) => r.unlocksToolTier !== undefined).map((recipe) => {
                        const tier = recipe.unlocksToolTier!;
                        const owned = save.toolTier >= tier;
                        const isNext = tier === save.toolTier + 1;
                        const affordable = canAffordCost(save, recipe.cost);

                        return (
                          <div
                            key={recipe.id}
                            className={`rounded-xl border p-3.5 flex flex-col justify-between gap-3 ${
                              owned
                                ? 'bg-emerald-950/35 border-emerald-400/40'
                                : isNext
                                  ? 'bg-[#12243f] border-amber-400/55'
                                  : 'bg-[#0b1629] border-white/10 opacity-75'
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <div className="w-12 h-12 rounded-xl bg-[#091324] border border-white/15 flex items-center justify-center shrink-0">
                                <TerraItemIconSvg itemId={recipe.resultId} size={38} />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="text-sm font-black text-white">
                                  {isAr ? recipe.nameAr : recipe.nameEn}
                                </div>
                                <p className="text-[11px] text-slate-300 mt-0.5">
                                  {isAr ? recipe.descAr : recipe.descEn}
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                              {Object.entries(recipe.cost).map(([id, qty]) => {
                                const item = TERRA_ITEM_MAP[id as TerraItemId];
                                const have = save.inventory[id as TerraItemId] ?? 0;
                                const enough = have >= (qty ?? 0);
                                return (
                                  <span
                                    key={id}
                                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-bold ${
                                      owned || enough
                                        ? 'bg-emerald-950/80 border-emerald-500/40 text-emerald-200'
                                        : 'bg-slate-900 border-rose-500/35 text-rose-200'
                                    }`}
                                  >
                                    <span>{isAr ? item.nameAr : item.nameEn}</span>
                                    <span className="tabular-nums">
                                      {have}/{qty}
                                    </span>
                                  </span>
                                );
                              })}
                            </div>

                            <button
                              type="button"
                              disabled={owned || !isNext || !affordable}
                              onClick={() => handleCraftRecipe(recipe)}
                              className={`w-full py-2 rounded-lg text-xs font-black transition-colors ${
                                owned
                                  ? 'bg-emerald-900/60 text-emerald-300 cursor-default'
                                  : isNext && affordable
                                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                                    : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                              }`}
                            >
                              {owned
                                ? isAr
                                  ? 'تمت الترقية ✓'
                                  : 'Unlocked ✓'
                                : !isNext
                                  ? isAr
                                    ? 'طوّر المستوى السابق أولاً'
                                    : 'Upgrade previous tier first'
                                  : affordable
                                    ? isAr
                                      ? 'صناعة وترقية الآن'
                                      : 'Craft & Upgrade Now'
                                    : isAr
                                      ? 'اجمع الموارد المطلوبة'
                                      : 'Gather required resources'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: BACKPACK & STATS */}
              {activeModal === 'backpack' && (
                <div className="flex flex-col gap-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="rounded-xl bg-[#10223b] border border-white/10 p-3">
                      <div className="text-[11px] text-slate-400 font-bold">
                        {isAr ? 'اندكس الموارد' : 'Items Index'}
                      </div>
                      <div className="text-lg font-black text-emerald-300 tabular-nums">
                        {save.discovered.length}/{TERRA_ITEMS.length}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#10223b] border border-white/10 p-3">
                      <div className="text-[11px] text-slate-400 font-bold">
                        {isAr ? 'اندكس الوحوش' : 'Monsters Index'}
                      </div>
                      <div className="text-lg font-black text-fuchsia-300 tabular-nums">
                        {save.discoveredMonsters.length}/{TERRA_MONSTERS.length}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#10223b] border border-white/10 p-3">
                      <div className="text-[11px] text-slate-400 font-bold">
                        {isAr ? 'منشآت مبنية' : '3D Builds'}
                      </div>
                      <div className="text-lg font-black text-sky-300 tabular-nums">
                        {save.structures.length}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#10223b] border border-white/10 p-3">
                      <div className="text-[11px] text-slate-400 font-bold">
                        {isAr ? 'اليوم الحالي' : 'Current Day'}
                      </div>
                      <div className="text-lg font-black text-amber-300 tabular-nums">
                        {isAr ? `اليوم ${dayCount}` : `Day ${dayCount}`}
                      </div>
                    </div>
                  </div>

                  {/* Food Pantry in Backpack */}
                  <div className="rounded-xl border border-amber-400/35 bg-[#161a24] p-3.5 flex flex-col gap-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs sm:text-sm font-black text-amber-300">
                        {isAr ? `مخزون الطعام (${totalFoodCount})` : `Food Pantry (${totalFoodCount})`}
                      </div>
                    </div>

                    {ownedFoods.length === 0 ? (
                      <div className="text-xs text-slate-300 font-bold">
                        {isAr
                          ? 'لا يوجد طعام بعد — اعبر الجسر الشرقي إلى جزيرة التجار لمقايضة مواردك بالطعام!'
                          : "No traded food yet — cross the east bridge to Traders' Island to trade resources for food!"}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                        {ownedFoods.map((f) => (
                          <div
                            key={f.id}
                            className="rounded-lg border border-amber-400/25 bg-[#0f172a] p-2.5 flex items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <TerraFoodIconSvg foodId={f.id} size={30} />
                              <div className="min-w-0">
                                <div className="text-xs font-black text-white truncate">
                                  {isAr ? f.nameAr : f.nameEn}
                                </div>
                                <div className="text-[10px] font-bold text-amber-300">
                                  ×{save.foodInventory[f.id] ?? 0} · +{f.hungerRestore} {isAr ? 'جوع' : 'H'} · +{f.energyRestore}{' '}
                                  {isAr ? 'طاقة' : 'E'}
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleEatFood(f.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-black cursor-pointer shrink-0"
                            >
                              {isAr ? 'تناول' : 'Eat'}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {berryCount > 0 && (
                      <button
                        type="button"
                        onClick={handleEatBerry}
                        className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-black cursor-pointer self-start"
                      >
                        {isAr
                          ? `تناول توت الغابة (+12 جوع · +10 طاقة · +20 صحة) — لديك ${berryCount}`
                          : `Eat Forest Berry (+12 Hunger · +10 Energy · +20 HP) — Owned: ${berryCount}`}
                      </button>
                    )}
                  </div>

                  {backpackEntries.length === 0 ? (
                    <div className="rounded-xl border border-white/10 bg-[#0a1425] p-8 text-center text-sm text-slate-300 font-bold">
                      {isAr
                        ? 'حقيبتك فارغة حالياً — اجمع الأخشاب والصخور من الجزيرة!'
                        : 'Your backpack is empty — gather trees & rocks across the island!'}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                      {backpackEntries.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-xl border border-white/15 bg-[#102038] p-3 flex items-center gap-2.5"
                        >
                          <div className="w-10 h-10 rounded-lg bg-[#091324] border border-white/10 flex items-center justify-center shrink-0">
                            <TerraItemIconSvg itemId={item.id} size={32} />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-black text-white truncate">
                              {isAr ? item.nameAr : item.nameEn}
                            </div>
                            <div className="text-sm font-black text-emerald-300 tabular-nums">
                              ×{save.inventory[item.id] ?? 0}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-slate-400">
                      {isAr
                        ? 'تُحفظ مواردك وأسلحتك ومنشآتك واندكس الوحوش تلقائياً في هذا الجهاز.'
                        : 'Resources, weapons, builds & Monster Index auto-save locally.'}
                    </span>
                    {!confirmReset ? (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(true)}
                        className="px-3 py-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-900 border border-rose-500/40 text-xs font-bold text-rose-200 cursor-pointer"
                      >
                        {isAr ? 'إعادة ضبط الجزيرة' : 'Reset Island'}
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleResetProgress}
                          className="px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-xs font-black text-white cursor-pointer"
                        >
                          {isAr ? 'تأكيد المسح' : 'Confirm Reset'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 text-xs font-bold text-slate-200 cursor-pointer"
                        >
                          {isAr ? 'إلغاء' : 'Cancel'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
