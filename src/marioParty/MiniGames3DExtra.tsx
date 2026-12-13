import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { partyAudio } from './audio';
import { ArrowGlyphSvg } from './MiniGameArt';
import type { MiniGamePlayProps } from './MiniGamesArcadeCanvas';
import {
  MARIO_MINI_GAME_MAP,
  mulberry32,
  PARTY_CHARACTER_MAP,
  type MarioMiniGameId,
  type PartyCharacterId,
} from './types';

export const EXTRA_3D_GAME_IDS = new Set<MarioMiniGameId>([
  'snow_slalom_3d',
  'volcano_climb_3d',
  'galaxy_orbit_3d',
  'cannon_island_3d',
  'coin_coaster_3d',
  'pyramid_roll_3d',
  'hex_drop_3d',
  'laser_vault_3d',
  'airship_wing_3d',
  'bowling_shell_3d',
]);

export function isExtra3DGame(id: MarioMiniGameId): boolean {
  return EXTRA_3D_GAME_IDS.has(id);
}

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
    return false;
  }
}

function makeStripeTexture(
  c1: string,
  c2: string,
  stripes = 8,
  anisotropy = 4
): THREE.CanvasTexture {
  const size = 256;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d')!;
  const step = size / stripes;
  for (let y = 0; y < stripes; y++) {
    for (let x = 0; x < stripes; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? c1 : c2;
      ctx.fillRect(x * step, y * step, step, step);
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  return tex;
}

function makeWoodPlankTexture(anisotropy = 4): THREE.CanvasTexture {
  const size = 256;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d')!;
  const colors = ['#d99b52', '#c8873c', '#e0a960', '#bd7d34'];
  const w = size / 8;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(i * w, 0, w, size);
    ctx.fillStyle = 'rgba(70,35,10,0.22)';
    ctx.fillRect(i * w, 0, 2, size);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  return tex;
}

function makeContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.5)');
  grad.addColorStop(0.65, 'rgba(0,0,0,0.2)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Composite Mario Hero 3D (bottom-center pivoted at y=0) */
function buildHero3D(
  characterId: PartyCharacterId,
  shadowTex: THREE.Texture,
  variant: 'run' | 'ski' | 'cart' | 'wing' = 'run'
): THREE.Group {
  const spec = PARTY_CHARACTER_MAP[characterId];
  const root = new THREE.Group();

  const primaryMat = new THREE.MeshStandardMaterial({ color: spec.primary, roughness: 0.34, metalness: 0.14 });
  const secondaryMat = new THREE.MeshStandardMaterial({ color: spec.secondary, roughness: 0.6, metalness: 0.05 });
  const accentMat = new THREE.MeshStandardMaterial({ color: spec.accent, roughness: 0.22, metalness: 0.8 });
  const skinMat = new THREE.MeshStandardMaterial({ color: spec.skin, roughness: 0.55 });
  const bootMat = new THREE.MeshStandardMaterial({ color: '#5c2d0c', roughness: 0.45, metalness: 0.12 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.15 });

  if (variant !== 'wing') {
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(variant === 'cart' ? 2.1 : 1.5, variant === 'cart' ? 2.6 : 1.5),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.55 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.025;
    root.add(shadow);
  }

  let bodyY = 0;
  if (variant === 'ski') {
    const skiMat = new THREE.MeshStandardMaterial({ color: spec.accent, roughness: 0.25, metalness: 0.5 });
    for (const sx of [-0.26, 0.26]) {
      const ski = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 1.9), skiMat);
      ski.position.set(sx, 0.04, -0.05);
      ski.castShadow = true;
      root.add(ski);
    }
    bodyY = 0.06;
  } else if (variant === 'cart') {
    const metalMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.35, metalness: 0.78 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.25, metalness: 0.85 });
    const tub = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.72, 1.95), metalMat);
    tub.position.set(0, 0.52, 0);
    tub.castShadow = true;
    root.add(tub);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.14, 2.04), trimMat);
    rim.position.set(0, 0.88, 0);
    root.add(rim);
    const wheelMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5, metalness: 0.65 });
    for (const [wx, wz] of [[-0.78, -0.62], [0.78, -0.62], [-0.78, 0.62], [0.78, 0.62]]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.18, 12), wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.24, wz);
      root.add(w);
    }
    bodyY = 0.55;
  } else if (variant === 'wing') {
    const plane = new THREE.Group();
    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 2.2, 14), primaryMat);
    fuselage.rotation.x = Math.PI / 2;
    fuselage.position.y = 0.55;
    fuselage.castShadow = true;
    plane.add(fuselage);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 0.78), whiteMat);
    wing.position.set(0, 0.62, -0.1);
    wing.castShadow = true;
    plane.add(wing);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.22, 0.11, 0.22), accentMat);
    stripe.position.set(0, 0.62, -0.1);
    plane.add(stripe);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.36), primaryMat);
    tail.position.set(0, 0.75, 0.92);
    plane.add(tail);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.55, 0.42), accentMat);
    fin.position.set(0, 0.96, 0.92);
    plane.add(fin);
    const prop = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.12, 0.06), accentMat);
    prop.position.set(0, 0.55, -1.16);
    prop.name = 'propeller';
    plane.add(prop);
    root.add(plane);
    bodyY = 0.42;
  }

  const hero = new THREE.Group();
  hero.position.y = bodyY;

  if (variant === 'run' || variant === 'ski') {
    for (const sx of [-0.22, 0.22]) {
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.42), bootMat);
      boot.position.set(sx, 0.11, -0.04);
      boot.castShadow = true;
      hero.add(boot);
    }
  }

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.68, 14), secondaryMat);
  torso.position.y = 0.56;
  torso.castShadow = true;
  hero.add(torso);

  for (const sx of [-0.48, 0.48]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.24, 5, 8), primaryMat);
    arm.position.set(sx, 0.6, -0.04);
    arm.rotation.z = sx < 0 ? 0.36 : -0.36;
    hero.add(arm);
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), whiteMat);
    glove.position.set(sx * 1.06, 0.44, -0.12);
    hero.add(glove);
  }

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.37, 16, 14), skinMat);
  head.position.y = 1.18;
  head.castShadow = true;
  hero.add(head);

  for (const sx of [-0.12, 0.12]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), eyeMat);
    eye.position.set(sx, 1.22, -0.34);
    hero.add(eye);
  }

  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.4, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
    primaryMat
  );
  cap.position.y = 1.24;
  cap.castShadow = true;
  hero.add(cap);

  const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.07, 12), primaryMat);
  visor.scale.set(1, 1, 0.72);
  visor.position.set(0, 1.38, -0.3);
  hero.add(visor);

  root.add(hero);
  return root;
}

function buildStar3D(scale = 1): THREE.Group {
  const grp = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: '#fde047',
    emissive: '#f59e0b',
    emissiveIntensity: 0.48,
    roughness: 0.16,
    metalness: 0.86,
  });
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.55 * scale, 0), mat);
  core.castShadow = true;
  grp.add(core);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7 * scale, 0.07 * scale, 8, 20), mat);
  grp.add(ring);
  return grp;
}

function buildCoin3D(): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({
    color: '#facc15',
    emissive: '#92400e',
    emissiveIntensity: 0.25,
    roughness: 0.18,
    metalness: 0.92,
  });
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.12, 16), mat);
  coin.rotation.x = Math.PI / 2;
  coin.castShadow = true;
  return coin;
}

function buildShell3D(color = '#16a34a', scale = 1): THREE.Group {
  const grp = new THREE.Group();
  const shellMat = new THREE.MeshStandardMaterial({ color, roughness: 0.22, metalness: 0.28 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#fef9c3', roughness: 0.48 });
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.62 * scale, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
    shellMat
  );
  dome.position.y = 0.22 * scale;
  dome.castShadow = true;
  grp.add(dome);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.6 * scale, 0.12 * scale, 8, 20), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.22 * scale;
  grp.add(rim);
  return grp;
}

function buildPineTree3D(): THREE.Group {
  const grp = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.28, 0.9, 8),
    new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.85 })
  );
  trunk.position.y = 0.45;
  grp.add(trunk);
  const leafMat = new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.72 });
  const snowMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.65 });
  const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.05, 1.5, 8), leafMat);
  c1.position.y = 1.45;
  c1.castShadow = true;
  grp.add(c1);
  const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.25, 8), leafMat);
  c2.position.y = 2.25;
  c2.castShadow = true;
  grp.add(c2);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.6, 8), snowMat);
  cap.position.y = 2.85;
  grp.add(cap);
  return grp;
}

function buildSlalomGate3D(isBlue: boolean): THREE.Group {
  const grp = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({
    color: isBlue ? '#38bdf8' : '#ef4444',
    emissive: isBlue ? '#0284c7' : '#b91c1c',
    emissiveIntensity: 0.35,
    roughness: 0.3,
  });
  const bannerMat = new THREE.MeshStandardMaterial({
    color: '#facc15',
    emissive: '#d97706',
    emissiveIntensity: 0.45,
    roughness: 0.25,
  });
  for (const sx of [-1.45, 1.45]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.5, 8), poleMat);
    pole.position.set(sx, 1.25, 0);
    grp.add(pole);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.06), poleMat);
    flag.position.set(sx * 0.82, 2.2, 0);
    grp.add(flag);
  }
  const arch = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.2, 0.14), bannerMat);
  arch.position.set(0, 2.5, 0);
  grp.add(arch);
  return grp;
}

function buildPirateShip3D(isGolden: boolean): THREE.Group {
  const grp = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({
    color: isGolden ? '#facc15' : '#92400e',
    roughness: isGolden ? 0.25 : 0.72,
    metalness: isGolden ? 0.8 : 0.08,
  });
  const sailMat = new THREE.MeshStandardMaterial({
    color: isGolden ? '#fef08a' : '#f8fafc',
    roughness: 0.5,
  });
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.4 });
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.8, 1.2), hullMat);
  hull.position.y = 0.4;
  hull.castShadow = true;
  grp.add(hull);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.4, 8), hullMat);
  mast.position.y = 1.6;
  grp.add(mast);
  const sail = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.3, 0.1), sailMat);
  sail.position.set(0, 1.75, 0.1);
  grp.add(sail);
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.26, 0.12), stripeMat);
  band.position.set(0, 1.75, 0.1);
  grp.add(band);
  return grp;
}

function buildBulletBill3D(): THREE.Group {
  const grp = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.28, metalness: 0.75 });
  const tipMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.2, metalness: 0.85 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fef08a', emissiveIntensity: 0.4 });
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.5, 14), bodyMat);
  cyl.rotation.x = Math.PI / 2;
  grp.add(cyl);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), tipMat);
  nose.position.z = 0.72;
  grp.add(nose);
  for (const sx of [-0.28, 0.28]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), eyeMat);
    eye.position.set(sx, 0.15, 0.45);
    grp.add(eye);
  }
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.38, 0.85, 8),
    new THREE.MeshStandardMaterial({ color: '#fb923c', emissive: '#ef4444', emissiveIntensity: 0.9 })
  );
  flame.rotation.x = -Math.PI / 2;
  flame.position.z = -1.1;
  grp.add(flame);
  return grp;
}

function buildBowlingPin3D(isGolden: boolean): THREE.Group {
  const grp = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: isGolden ? '#facc15' : '#f8fafc',
    emissive: isGolden ? '#d97706' : '#000000',
    emissiveIntensity: isGolden ? 0.35 : 0,
    roughness: 0.25,
    metalness: isGolden ? 0.78 : 0.08,
  });
  const stripeMat = new THREE.MeshStandardMaterial({ color: isGolden ? '#fef08a' : '#ef4444', roughness: 0.3 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.9, 12), bodyMat);
  base.position.y = 0.45;
  base.castShadow = true;
  grp.add(base);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.35, 12), stripeMat);
  neck.position.y = 1.05;
  grp.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), bodyMat);
  head.position.y = 1.38;
  head.castShadow = true;
  grp.add(head);
  return grp;
}

export const MiniGames3DExtra: React.FC<MiniGamePlayProps> = ({
  gameId,
  seed,
  durationSec,
  characterId,
  rivalCharacterId,
  lang,
  onLiveUpdate,
}) => {
  const ar = lang === 'ar';
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [hudScore, setHudScore] = useState(0);
  const [hudTime, setHudTime] = useState(durationSec);
  const [hudBanner, setHudBanner] = useState('');

  const keysRef = useRef<Record<string, boolean>>({});
  const actionQueuedRef = useRef(false);
  const touchDragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    dx: number;
    dy: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    dx: 0,
    dy: 0,
    moved: false,
  });
  const [touchStickUi, setTouchStickUi] = useState<{
    x: number;
    y: number;
    dx: number;
    dy: number;
  } | null>(null);

  const onLiveUpdateRef = useRef(onLiveUpdate);
  onLiveUpdateRef.current = onLiveUpdate;

  const spec = MARIO_MINI_GAME_MAP[gameId];

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    setHudScore(0);
    setHudTime(durationSec);
    setHudBanner('');
    keysRef.current = {};
    actionQueuedRef.current = false;

    const isSoftwareGl = detectSoftwareGl();
    const rng = mulberry32(seed || 4242);

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 420;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const shadowTex = makeContactShadowTexture();

    // Per-game sky / lighting theme
    const themeMap: Record<
      string,
      { sky: number; hemiTop: number; hemiBot: number; sun: number; rim: number; fogNear: number; fogFar: number }
    > = {
      snow_slalom_3d: { sky: 0xbae6fd, hemiTop: 0xf8fafc, hemiBot: 0x38bdf8, sun: 0xffffff, rim: 0x7dd3fc, fogNear: 28, fogFar: 98 },
      volcano_climb_3d: { sky: 0x260906, hemiTop: 0xfb923c, hemiBot: 0x450a0a, sun: 0xffedd5, rim: 0xef4444, fogNear: 22, fogFar: 82 },
      galaxy_orbit_3d: { sky: 0x070a1e, hemiTop: 0x818cf8, hemiBot: 0x1e1b4b, sun: 0xe0e7ff, rim: 0xec4899, fogNear: 26, fogFar: 105 },
      cannon_island_3d: { sky: 0x38bdf8, hemiTop: 0xe0f2fe, hemiBot: 0x0e7490, sun: 0xfffbeb, rim: 0x22d3ee, fogNear: 30, fogFar: 110 },
      coin_coaster_3d: { sky: 0x1f1235, hemiTop: 0xfde68a, hemiBot: 0x451a03, sun: 0xffedd5, rim: 0xf59e0b, fogNear: 26, fogFar: 96 },
      pyramid_roll_3d: { sky: 0xf59e0b, hemiTop: 0xfef3c7, hemiBot: 0x78350f, sun: 0xfff7ed, rim: 0xfb923c, fogNear: 28, fogFar: 98 },
      hex_drop_3d: { sky: 0x1e1b4b, hemiTop: 0xc084fc, hemiBot: 0x312e81, sun: 0xfef9c3, rim: 0xec4899, fogNear: 24, fogFar: 90 },
      laser_vault_3d: { sky: 0x090d1a, hemiTop: 0x60a5fa, hemiBot: 0x1e293b, sun: 0xe2e8f0, rim: 0xf43f5e, fogNear: 22, fogFar: 80 },
      airship_wing_3d: { sky: 0x38bdf8, hemiTop: 0xf0f9ff, hemiBot: 0x0369a1, sun: 0xfffbeb, rim: 0xfde047, fogNear: 30, fogFar: 115 },
      bowling_shell_3d: { sky: 0x101c3a, hemiTop: 0xfef3c7, hemiBot: 0x1e293b, sun: 0xfff7ed, rim: 0x38bdf8, fogNear: 28, fogFar: 95 },
    };
    const th = themeMap[gameId] ?? themeMap.snow_slalom_3d;

    scene.background = new THREE.Color(th.sky);
    scene.fog = new THREE.Fog(th.sky, th.fogNear, th.fogFar);

    const camera = new THREE.PerspectiveCamera(56, width / height, 0.2, 180);

    const hemi = new THREE.HemisphereLight(th.hemiTop, th.hemiBot, 0.9);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(th.sun, 1.55);
    sun.position.set(14, 24, 16);
    if (!isSoftwareGl) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.camera.near = 2;
      sun.shadow.camera.far = 75;
      const d = 22;
      sun.shadow.camera.left = -d;
      sun.shadow.camera.right = d;
      sun.shadow.camera.top = d;
      sun.shadow.camera.bottom = -d;
      sun.shadow.bias = -0.0005;
    }
    scene.add(sun);

    const rim = new THREE.DirectionalLight(th.rim, 0.55);
    rim.position.set(-14, 10, -18);
    scene.add(rim);

    // Shared runtime state
    let score = 0;
    let finished = false;
    let lastHudPush = 0;
    let px = 0;
    let py = 0;
    let pz = 0;
    let vx = 0;
    let vy = 0;
    let vz = 0;
    let jumpsLeft = 2;
    let boostTimer = 0;
    let stunTimer = 0;

    const addPoints = (delta: number, banner?: string) => {
      score = Math.max(0, score + delta);
      setHudScore(score);
      if (banner) setHudBanner(banner);
    };

    const heroVariant =
      gameId === 'snow_slalom_3d'
        ? 'ski'
        : gameId === 'coin_coaster_3d'
        ? 'cart'
        : gameId === 'airship_wing_3d' || gameId === 'galaxy_orbit_3d'
        ? 'wing'
        : 'run';

    const playerMesh = buildHero3D(characterId, shadowTex, heroVariant);
    if (gameId !== 'cannon_island_3d' && gameId !== 'bowling_shell_3d') {
      scene.add(playerMesh);
    }

    const rivalMesh = buildHero3D(
      rivalCharacterId ?? (characterId === 'koopa' ? 'wario' : 'koopa'),
      shadowTex,
      heroVariant
    );
    if (
      gameId === 'snow_slalom_3d' ||
      gameId === 'coin_coaster_3d' ||
      gameId === 'pyramid_roll_3d' ||
      gameId === 'hex_drop_3d'
    ) {
      scene.add(rivalMesh);
    }

    // Per-game object pools
    interface Pickup {
      mesh: THREE.Object3D;
      x: number;
      y: number;
      z: number;
      r: number;
      kind: 'coin' | 'star' | 'gate' | 'ring';
      active: boolean;
      respawnAt: number;
    }
    interface Hazard {
      mesh: THREE.Object3D;
      x: number;
      y: number;
      z: number;
      vx: number;
      vy: number;
      vz: number;
      r: number;
      jumpClear: number;
      kind?: string;
    }
    interface Ledge {
      mesh: THREE.Object3D;
      x: number;
      y: number;
      z: number;
      rx: number;
      rz: number;
      isSpring?: boolean;
    }
    interface HexTile {
      mesh: THREE.Mesh;
      mat: THREE.MeshStandardMaterial;
      x: number;
      z: number;
      state: 'solid' | 'warn' | 'gone';
      timer: number;
    }
    interface CannonTarget {
      mesh: THREE.Object3D;
      x: number;
      y: number;
      z: number;
      vx: number;
      kind: 'ship' | 'gold' | 'bomb';
      r: number;
      alive: boolean;
      respawnAt: number;
    }
    interface Projectile {
      mesh: THREE.Mesh;
      x: number;
      y: number;
      z: number;
      vx: number;
      vy: number;
      vz: number;
      life: number;
    }
    interface BowlingPin {
      mesh: THREE.Group;
      baseX: number;
      baseZ: number;
      x: number;
      y: number;
      z: number;
      vx: number;
      vy: number;
      vz: number;
      fallen: boolean;
      isGolden: boolean;
    }

    const pickups: Pickup[] = [];
    const hazards: Hazard[] = [];
    const ledges: Ledge[] = [];
    const hexTiles: HexTile[] = [];
    const scrollProps: THREE.Object3D[] = [];
    const cannonTargets: CannonTarget[] = [];
    const projectiles: Projectile[] = [];
    const bowlingPins: BowlingPin[] = [];

    // Extra game-specific refs
    let cannonBarrel: THREE.Group | null = null;
    let reticleMesh: THREE.Group | null = null;
    let aimX = 0;
    let aimY = 1.6;
    let fireCooldown = 0;

    let volcanoLavaMesh: THREE.Mesh | null = null;
    let maxClimbY = 0;

    let laserLowGroup: THREE.Group | null = null;
    let laserWallGroup: THREE.Group | null = null;
    let laserLowAngle = 0;
    let laserWallAngle = 0;

    let bowlingShell: THREE.Group | null = null;
    let bowlingGuide: THREE.Mesh | null = null;
    let shellState: 'aim' | 'rolling' | 'resetting' = 'aim';
    let shellX = 0;
    let shellZ = 6.5;
    let shellVx = 0;
    let shellVz = 0;
    let resetTimer = 0;
    let pinsDownThisThrow = 0;

    const resetBowlingRack = () => {
      for (const p of bowlingPins) {
        p.x = p.baseX;
        p.y = 0;
        p.z = p.baseZ;
        p.vx = 0;
        p.vy = 0;
        p.vz = 0;
        p.fallen = false;
        p.mesh.position.set(p.x, 0, p.z);
        p.mesh.rotation.set(0, 0, 0);
        p.mesh.visible = true;
      }
    };

    // =====================================================================
    // SCENE SETUP FOR EACH OF THE 10 NEW 3D MINI-GAMES
    // =====================================================================
    if (gameId === 'snow_slalom_3d') {
      const snowTex = makeStripeTexture('#f8fafc', '#e0f2fe', 8, maxAniso);
      snowTex.repeat.set(2, 18);
      const slope = new THREE.Mesh(
        new THREE.BoxGeometry(13.5, 0.5, 130),
        new THREE.MeshStandardMaterial({ map: snowTex, roughness: 0.65 })
      );
      slope.position.set(0, -0.25, -48);
      slope.receiveShadow = true;
      scene.add(slope);

      const outerSnow = new THREE.Mesh(
        new THREE.PlaneGeometry(240, 240),
        new THREE.MeshStandardMaterial({ color: '#bae6fd', roughness: 0.9 })
      );
      outerSnow.rotation.x = -Math.PI / 2;
      outerSnow.position.set(0, -1.6, -45);
      scene.add(outerSnow);

      for (let i = 0; i < 20; i++) {
        const z = 8 - i * 6.5;
        for (const side of [-1, 1]) {
          const tree = buildPineTree3D();
          tree.position.set(side * (7.6 + rng() * 2.2), -0.4, z);
          scene.add(tree);
          scrollProps.push(tree);
        }
      }

      const lanes = [-3.6, 0, 3.6];
      for (let i = 0; i < 12; i++) {
        const lx = lanes[Math.floor(rng() * 3)];
        const z = -14 - i * 9.5;
        const isGate = i % 2 === 0;
        const mesh = isGate ? buildSlalomGate3D(i % 4 === 0) : i % 3 === 1 ? buildStar3D() : buildCoin3D();
        mesh.position.set(lx, isGate ? 0 : 1.05, z);
        scene.add(mesh);
        pickups.push({
          mesh,
          x: lx,
          y: isGate ? 0 : 1.05,
          z,
          r: isGate ? 1.55 : 1.1,
          kind: isGate ? 'gate' : i % 3 === 1 ? 'star' : 'coin',
          active: true,
          respawnAt: 0,
        });
      }

      const sbMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45 });
      for (let i = 0; i < 10; i++) {
        const lx = lanes[Math.floor(rng() * 3)];
        const z = -22 - i * 10.5;
        const isTree = i % 2 === 0;
        const mesh = isTree
          ? buildPineTree3D()
          : new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 12), sbMat);
        mesh.position.set(lx, isTree ? 0 : 0.75, z);
        scene.add(mesh);
        hazards.push({
          mesh,
          x: lx,
          y: isTree ? 0 : 0.75,
          z,
          vx: isTree ? 0 : rng() < 0.5 ? 2.2 : -2.2,
          vy: 0,
          vz: isTree ? 0 : 5,
          r: isTree ? 0.95 : 0.85,
          jumpClear: isTree ? 2.2 : 1.15,
          kind: isTree ? 'pine' : 'snowball',
        });
      }

      pz = 2.6;
      rivalMesh.position.set(3.2, 0, -3);
      camera.position.set(0, 6.2, 11.4);
      camera.lookAt(0, 1.0, -12);
    } else if (gameId === 'volcano_climb_3d') {
      const lavaMat = new THREE.MeshStandardMaterial({
        color: '#ea580c',
        emissive: '#ef4444',
        emissiveIntensity: 0.92,
        roughness: 0.25,
      });
      volcanoLavaMesh = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 0.6, 28), lavaMat);
      volcanoLavaMesh.position.y = -2.2;
      scene.add(volcanoLavaMesh);

      const wallMat = new THREE.MeshStandardMaterial({ color: '#292524', roughness: 0.85, side: THREE.BackSide });
      const craterWall = new THREE.Mesh(new THREE.CylinderGeometry(15.5, 16.5, 68, 24, 1, true), wallMat);
      craterWall.position.y = 26;
      scene.add(craterWall);

      const stoneMat = new THREE.MeshStandardMaterial({ color: '#57534e', roughness: 0.72 });
      const springMat = new THREE.MeshStandardMaterial({
        color: '#f97316',
        emissive: '#ea580c',
        emissiveIntensity: 0.45,
        roughness: 0.3,
      });

      const addLedge = (x: number, y: number, z: number, rx: number, rz: number, isSpring = false) => {
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(rx * 2, 0.55, rz * 2),
          isSpring ? springMat : stoneMat
        );
        mesh.position.set(x, y - 0.28, z);
        mesh.receiveShadow = true;
        mesh.castShadow = true;
        scene.add(mesh);
        ledges.push({ mesh, x, y, z, rx, rz, isSpring });
      };

      addLedge(0, 0, 0, 3.6, 3.6, false);
      for (let i = 1; i <= 18; i++) {
        const ang = i * 0.72;
        const rad = 4.6 + (i % 2) * 1.5;
        const lx = Math.cos(ang) * rad;
        const lz = Math.sin(ang) * rad;
        const ly = i * 1.65;
        const isSpring = i % 4 === 0;
        addLedge(lx, ly, lz, isSpring ? 1.9 : 2.35, isSpring ? 1.9 : 2.35, isSpring);

        const item = i % 2 === 0 ? buildStar3D() : buildCoin3D();
        item.position.set(lx, ly + 1.15, lz);
        scene.add(item);
        pickups.push({
          mesh: item,
          x: lx,
          y: ly + 1.15,
          z: lz,
          r: 1.45,
          kind: i % 2 === 0 ? 'star' : 'coin',
          active: true,
          respawnAt: 0,
        });
      }

      px = 0;
      py = 0.05;
      pz = 0;
      camera.position.set(0, 8.5, 13.5);
      camera.lookAt(0, 1.5, 0);
    } else if (gameId === 'galaxy_orbit_3d' || gameId === 'airship_wing_3d') {
      const isSpace = gameId === 'galaxy_orbit_3d';
      if (isSpace) {
        const starGeo = new THREE.SphereGeometry(0.16, 6, 6);
        const starMat = new THREE.MeshBasicMaterial({ color: '#e0e7ff' });
        for (let i = 0; i < 65; i++) {
          const s = new THREE.Mesh(starGeo, starMat);
          s.position.set((rng() - 0.5) * 70, (rng() - 0.5) * 40 + 4, -5 - rng() * 95);
          scene.add(s);
          scrollProps.push(s);
        }
      } else {
        const cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 });
        for (let i = 0; i < 20; i++) {
          const cl = new THREE.Group();
          for (let k = -1; k <= 1; k++) {
            const p = new THREE.Mesh(new THREE.SphereGeometry(k === 0 ? 2.1 : 1.4, 8, 8), cloudMat);
            p.position.set(k * 1.5, 0, 0);
            cl.add(p);
          }
          cl.position.set((rng() - 0.5) * 45, (rng() - 0.5) * 16 - 2, -10 - rng() * 90);
          scene.add(cl);
          scrollProps.push(cl);
        }
      }

      const ringMat = new THREE.MeshStandardMaterial({
        color: isSpace ? '#38bdf8' : '#facc15',
        emissive: isSpace ? '#6366f1' : '#f59e0b',
        emissiveIntensity: 0.65,
        roughness: 0.2,
        metalness: 0.8,
      });

      for (let i = 0; i < 12; i++) {
        const rx = (rng() - 0.5) * 9.5;
        const ry = 1.5 + (rng() - 0.5) * 5.2;
        const rz = -16 - i * 9.5;
        const isRing = i % 2 === 0;
        const mesh = isRing
          ? new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.22, 10, 26), ringMat)
          : buildStar3D(0.95);
        mesh.position.set(rx, ry, rz);
        scene.add(mesh);
        pickups.push({
          mesh,
          x: rx,
          y: ry,
          z: rz,
          r: isRing ? 2.25 : 1.35,
          kind: isRing ? 'ring' : 'star',
          active: true,
          respawnAt: 0,
        });
      }

      const rockMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.78, metalness: 0.2 });
      for (let i = 0; i < 11; i++) {
        const hx = (rng() - 0.5) * 10.5;
        const hy = 1.5 + (rng() - 0.5) * 5.6;
        const hz = -24 - i * 9.5;
        const mesh = isSpace
          ? new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), rockMat)
          : buildBulletBill3D();
        mesh.position.set(hx, hy, hz);
        scene.add(mesh);
        hazards.push({
          mesh,
          x: hx,
          y: hy,
          z: hz,
          vx: 0,
          vy: 0,
          vz: 0,
          r: 1.05,
          jumpClear: 99,
        });
      }

      px = 0;
      py = 1.6;
      pz = 2.5;
      camera.position.set(0, 4.0, 10.5);
      camera.lookAt(0, 1.8, -14);
    } else if (gameId === 'cannon_island_3d') {
      const sea = new THREE.Mesh(
        new THREE.PlaneGeometry(240, 240),
        new THREE.MeshStandardMaterial({
          color: '#0284c7',
          emissive: '#0c4a6e',
          emissiveIntensity: 0.25,
          roughness: 0.22,
          metalness: 0.35,
        })
      );
      sea.rotation.x = -Math.PI / 2;
      sea.position.y = 0;
      scene.add(sea);

      // Foreground Mario Pirate Cannon
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(10, 0.8, 4),
        new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.8 })
      );
      deck.position.set(0, 0.4, 8.8);
      scene.add(deck);

      cannonBarrel = new THREE.Group();
      cannonBarrel.position.set(0, 1.35, 7.6);
      const barrelMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.58, 2.4, 16),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.32, metalness: 0.82 })
      );
      barrelMesh.rotation.x = Math.PI / 2;
      barrelMesh.position.z = -0.9;
      cannonBarrel.add(barrelMesh);
      const goldBand = new THREE.Mesh(
        new THREE.TorusGeometry(0.45, 0.08, 8, 18),
        new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.2, metalness: 0.9 })
      );
      goldBand.position.z = -1.9;
      cannonBarrel.add(goldBand);
      scene.add(cannonBarrel);

      // Floating 3D Aim Reticle
      reticleMesh = new THREE.Group();
      const retMat = new THREE.MeshBasicMaterial({ color: '#facc15' });
      const retRing = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.07, 8, 24), retMat);
      reticleMesh.add(retRing);
      const retDot = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
      reticleMesh.add(retDot);
      reticleMesh.position.set(0, 1.6, -14);
      scene.add(reticleMesh);

      // Bobbing Pirate Ships, Gold Star Barrels & Red Bob-omb Buoys
      const bombMat = new THREE.MeshStandardMaterial({
        color: '#ef4444',
        emissive: '#b91c1c',
        emissiveIntensity: 0.5,
        roughness: 0.3,
      });
      for (let i = 0; i < 8; i++) {
        const kind: CannonTarget['kind'] = i % 4 === 0 ? 'gold' : i % 4 === 3 ? 'bomb' : 'ship';
        const mesh =
          kind === 'bomb'
            ? new THREE.Mesh(new THREE.SphereGeometry(0.85, 14, 12), bombMat)
            : buildPirateShip3D(kind === 'gold');
        const tx = -11 + i * 3.1;
        const tz = -11 - (i % 3) * 5.2;
        const ty = kind === 'bomb' ? 0.85 : 0.05;
        mesh.position.set(tx, ty, tz);
        scene.add(mesh);
        cannonTargets.push({
          mesh,
          x: tx,
          y: ty,
          z: tz,
          vx: (i % 2 === 0 ? 1 : -1) * (3.2 + (i % 3) * 1.1),
          kind,
          r: kind === 'bomb' ? 1.15 : 1.75,
          alive: true,
          respawnAt: 0,
        });
      }

      camera.position.set(0, 4.8, 12.2);
      camera.lookAt(0, 1.5, -14);
    } else if (gameId === 'coin_coaster_3d') {
      const canyon = new THREE.Mesh(
        new THREE.PlaneGeometry(240, 240),
        new THREE.MeshStandardMaterial({ color: '#29153f', roughness: 0.9 })
      );
      canyon.rotation.x = -Math.PI / 2;
      canyon.position.y = -5.5;
      scene.add(canyon);

      const railMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.25, metalness: 0.88 });
      const tieMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.78 });
      const lanes = [-3.2, 0, 3.2];

      for (const lx of lanes) {
        for (const ox of [-0.52, 0.52]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 130), railMat);
          rail.position.set(lx + ox, 0.05, -48);
          scene.add(rail);
        }
        const deck = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.26, 130), tieMat);
        deck.position.set(lx, -0.15, -48);
        deck.receiveShadow = true;
        scene.add(deck);
      }

      for (let i = 0; i < 16; i++) {
        const lx = lanes[Math.floor(rng() * 3)];
        const z = -14 - i * 7;
        const isStar = i % 4 === 0;
        const mesh = isStar ? buildStar3D() : buildCoin3D();
        mesh.position.set(lx, 1.25, z);
        scene.add(mesh);
        pickups.push({
          mesh,
          x: lx,
          y: 1.25,
          z,
          r: 1.2,
          kind: isStar ? 'star' : 'coin',
          active: true,
          respawnAt: 0,
        });
      }

      const tntMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.45 });
      const barMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.35 });
      for (let i = 0; i < 11; i++) {
        const lx = lanes[Math.floor(rng() * 3)];
        const z = -22 - i * 9.5;
        const grp = new THREE.Group();
        const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.05, 0.9), tntMat);
        box.position.y = 0.55;
        box.castShadow = true;
        grp.add(box);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.26, 0.94), barMat);
        strip.position.y = 0.55;
        grp.add(strip);
        grp.position.set(lx, 0, z);
        scene.add(grp);
        hazards.push({
          mesh: grp,
          x: lx,
          y: 0,
          z,
          vx: 0,
          vy: 0,
          vz: 0,
          r: 1.0,
          jumpClear: 1.2,
        });
      }

      pz = 2.6;
      rivalMesh.position.set(3.2, 0, -2.5);
      camera.position.set(0, 6.2, 11.0);
      camera.lookAt(0, 1.1, -12);
    } else if (gameId === 'pyramid_roll_3d') {
      const sandTex = makeStripeTexture('#d97706', '#b45309', 6, maxAniso);
      sandTex.repeat.set(2, 18);
      const ramp = new THREE.Mesh(
        new THREE.BoxGeometry(11.5, 0.5, 130),
        new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.78 })
      );
      ramp.position.set(0, -0.25, -48);
      ramp.receiveShadow = true;
      scene.add(ramp);

      const desert = new THREE.Mesh(
        new THREE.PlaneGeometry(240, 240),
        new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.92 })
      );
      desert.rotation.x = -Math.PI / 2;
      desert.position.y = -1.8;
      scene.add(desert);

      const obeliskMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.6 });
      const flameMat = new THREE.MeshStandardMaterial({ color: '#fde047', emissive: '#f97316', emissiveIntensity: 0.9 });
      for (let i = 0; i < 16; i++) {
        const z = 8 - i * 8;
        for (const side of [-1, 1]) {
          const pillar = new THREE.Group();
          const col = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.2, 0.9), obeliskMat);
          col.position.y = 1.6;
          pillar.add(col);
          const fire = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), flameMat);
          fire.position.y = 3.55;
          pillar.add(fire);
          pillar.position.set(side * 6.4, 0, z);
          scene.add(pillar);
          scrollProps.push(pillar);
        }
      }

      const lanes = [-3.3, 0, 3.3];
      for (let i = 0; i < 15; i++) {
        const lx = lanes[Math.floor(rng() * 3)];
        const z = -14 - i * 7.2;
        const isStar = i % 4 === 0;
        const mesh = isStar ? buildStar3D() : buildCoin3D();
        mesh.position.set(lx, 1.1, z);
        scene.add(mesh);
        pickups.push({
          mesh,
          x: lx,
          y: 1.1,
          z,
          r: 1.2,
          kind: isStar ? 'star' : 'coin',
          active: true,
          respawnAt: 0,
        });
      }

      const rockMat = new THREE.MeshStandardMaterial({ color: '#78716c', roughness: 0.72, metalness: 0.15 });
      const goldBand = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.25, metalness: 0.82 });
      for (let i = 0; i < 11; i++) {
        const lx = lanes[Math.floor(rng() * 3)];
        const z = -22 - i * 9.5;
        const grp = new THREE.Group();
        const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 0), rockMat);
        boulder.castShadow = true;
        grp.add(boulder);
        const belt = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.12, 6, 16), goldBand);
        grp.add(belt);
        grp.position.set(lx, 1.05, z);
        scene.add(grp);
        hazards.push({
          mesh: grp,
          x: lx,
          y: 1.05,
          z,
          vx: 0,
          vy: 0,
          vz: 7.5,
          r: 1.05,
          jumpClear: 1.45,
          kind: 'boulder',
        });
      }

      pz = 2.6;
      rivalMesh.position.set(-3.1, 0, -2.5);
      camera.position.set(0, 6.2, 11.2);
      camera.lookAt(0, 1.1, -12);
    } else if (gameId === 'hex_drop_3d') {
      const hexGeo = new THREE.CylinderGeometry(1.42, 1.36, 0.45, 6);
      const colors = ['#38bdf8', '#a855f7', '#ec4899', '#22d3ee'];
      let idx = 0;
      for (let q = -3; q <= 3; q++) {
        for (let r = -3; r <= 3; r++) {
          if (Math.abs(q + r) > 3) continue;
          const hx = 2.55 * (q + r * 0.5);
          const hz = 2.22 * r;
          const baseCol = colors[idx++ % colors.length];
          const mat = new THREE.MeshStandardMaterial({
            color: baseCol,
            emissive: baseCol,
            emissiveIntensity: 0.18,
            roughness: 0.28,
            metalness: 0.3,
          });
          const mesh = new THREE.Mesh(hexGeo, mat);
          mesh.position.set(hx, -0.22, hz);
          mesh.receiveShadow = true;
          scene.add(mesh);
          hexTiles.push({ mesh, mat, x: hx, z: hz, state: 'solid', timer: 0 });
        }
      }

      for (let i = 0; i < 10; i++) {
        const tile = hexTiles[(i * 3 + 2) % hexTiles.length];
        const isStar = i < 4;
        const mesh = isStar ? buildStar3D() : buildCoin3D();
        mesh.position.set(tile.x, 1.1, tile.z);
        scene.add(mesh);
        pickups.push({
          mesh,
          x: tile.x,
          y: 1.1,
          z: tile.z,
          r: 1.4,
          kind: isStar ? 'star' : 'coin',
          active: true,
          respawnAt: 0,
        });
      }

      px = 0;
      py = 0.05;
      pz = 0;
      rivalMesh.position.set(2.5, 0, -2.2);
      camera.position.set(0, 13.5, 13.5);
      camera.lookAt(0, 0, 0);
    } else if (gameId === 'laser_vault_3d') {
      const floorTex = makeStripeTexture('#1e293b', '#0f172a', 8, maxAniso);
      const floor = new THREE.Mesh(
        new THREE.CylinderGeometry(10.5, 10.5, 0.6, 32),
        new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.45, metalness: 0.35 })
      );
      floor.position.y = -0.3;
      floor.receiveShadow = true;
      scene.add(floor);

      const core = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 1.3, 3.2, 14),
        new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.28, metalness: 0.82 })
      );
      core.position.y = 1.6;
      scene.add(core);

      // Low sweeping red laser (Jump over!)
      laserLowGroup = new THREE.Group();
      const redLaserMat = new THREE.MeshStandardMaterial({
        color: '#ef4444',
        emissive: '#ef4444',
        emissiveIntensity: 1.2,
        roughness: 0.1,
      });
      const lowBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 19.6, 10), redLaserMat);
      lowBeam.rotation.z = Math.PI / 2;
      lowBeam.position.y = 0.55;
      laserLowGroup.add(lowBeam);
      scene.add(laserLowGroup);

      // Sweeping cyan vertical laser wall (Sidestep!)
      laserWallGroup = new THREE.Group();
      const cyanLaserMat = new THREE.MeshStandardMaterial({
        color: '#22d3ee',
        emissive: '#06b6d4',
        emissiveIntensity: 1.1,
        roughness: 0.1,
      });
      for (const hy of [0.8, 1.75, 2.7]) {
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 9.4, 10), cyanLaserMat);
        beam.rotation.z = Math.PI / 2;
        beam.position.set(5.2, hy, 0);
        laserWallGroup.add(beam);
      }
      scene.add(laserWallGroup);

      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2;
        const r = 3.6 + (i % 2) * 4.2;
        const isStar = i % 3 === 0;
        const mesh = isStar ? buildStar3D() : buildCoin3D();
        const x = Math.cos(ang) * r;
        const z = Math.sin(ang) * r;
        mesh.position.set(x, 1.0, z);
        scene.add(mesh);
        pickups.push({
          mesh,
          x,
          y: 1.0,
          z,
          r: 1.35,
          kind: isStar ? 'star' : 'coin',
          active: true,
          respawnAt: 0,
        });
      }

      px = 0;
      py = 0;
      pz = 5.5;
      camera.position.set(0, 14.0, 14.5);
      camera.lookAt(0, 0.8, 0);
    } else if (gameId === 'bowling_shell_3d') {
      const woodTex = makeWoodPlankTexture(maxAniso);
      woodTex.repeat.set(1, 5);
      const lane = new THREE.Mesh(
        new THREE.BoxGeometry(6.8, 0.4, 28),
        new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.25, metalness: 0.12 })
      );
      lane.position.set(0, -0.2, -3.5);
      lane.receiveShadow = true;
      scene.add(lane);

      const gutterMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65 });
      for (const sx of [-4.0, 4.0]) {
        const g = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 28), gutterMat);
        g.position.set(sx, -0.1, -3.5);
        scene.add(g);
      }

      bowlingGuide = new THREE.Mesh(
        new THREE.PlaneGeometry(0.32, 16),
        new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.55 })
      );
      bowlingGuide.rotation.x = -Math.PI / 2;
      bowlingGuide.position.set(0, 0.03, -2.5);
      scene.add(bowlingGuide);

      bowlingShell = buildShell3D('#16a34a', 1.25);
      bowlingShell.position.set(0, 0, 6.5);
      scene.add(bowlingShell);

      // 10-Pin Triangle Rack (Row 0 has Golden Star King Pin!)
      let pIdx = 0;
      for (let row = 0; row < 4; row++) {
        const count = row + 1;
        for (let col = 0; col < count; col++) {
          const bx = (col - (count - 1) / 2) * 1.15;
          const bz = -10.0 - row * 1.15;
          const isGolden = pIdx === 0;
          const mesh = buildBowlingPin3D(isGolden);
          mesh.position.set(bx, 0, bz);
          scene.add(mesh);
          bowlingPins.push({
            mesh,
            baseX: bx,
            baseZ: bz,
            x: bx,
            y: 0,
            z: bz,
            vx: 0,
            vy: 0,
            vz: 0,
            fallen: false,
            isGolden,
          });
          pIdx++;
        }
      }

      camera.position.set(0, 5.8, 12.8);
      camera.lookAt(0, 0.8, -8);
    }

    // Input listeners (with window blur cleanup to prevent stuck keys!)
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (e.code === 'Space' && !keysRef.current[e.code]) {
        actionQueuedRef.current = true;
      }
      keysRef.current[e.code] = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };
    const onBlur = () => {
      keysRef.current = {};
      touchDragRef.current.active = false;
      touchDragRef.current.dx = 0;
      touchDragRef.current.dy = 0;
    };
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('resize', onResize);

    let disposed = false;
    let frameId = 0;
    const startPerf = performance.now();
    let prevPerf = startPerf;

    const afterDraw = (fn: () => void) => {
      frameId = requestAnimationFrame(() => {
        if (!disposed) frameId = window.setTimeout(fn, 16) as unknown as number;
      });
    };

    const step = (dt: number, elapsed: number) => {
      const k = keysRef.current;
      const td = touchDragRef.current;
      const kbX = (k.ArrowRight || k.KeyD ? 1 : 0) - (k.ArrowLeft || k.KeyA ? 1 : 0);
      const kbZ = (k.ArrowDown || k.KeyS ? 1 : 0) - (k.ArrowUp || k.KeyW ? 1 : 0);
      const moveX = Math.max(-1, Math.min(1, kbX + (td.active ? td.dx : 0)));
      const moveZ = Math.max(-1, Math.min(1, kbZ + (td.active ? td.dy : 0)));

      if (boostTimer > 0) boostTimer = Math.max(0, boostTimer - dt);
      if (stunTimer > 0) stunTimer = Math.max(0, stunTimer - dt);
      if (fireCooldown > 0) fireCooldown = Math.max(0, fireCooldown - dt);

      // Animate standard pickups
      for (const p of pickups) {
        if (!p.active && p.respawnAt > 0 && elapsed >= p.respawnAt) {
          p.active = true;
          p.mesh.visible = true;
        }
        if (p.active && (p.kind === 'coin' || p.kind === 'star')) {
          p.mesh.rotation.y += dt * 3.2;
          p.mesh.position.y = p.y + Math.sin(elapsed * 4 + p.x) * 0.14;
        }
      }

      if (gameId === 'snow_slalom_3d' || gameId === 'coin_coaster_3d' || gameId === 'pyramid_roll_3d') {
        const speed = (stunTimer > 0 ? 11 : 23) + elapsed * 0.35;
        const steerLimit = gameId === 'coin_coaster_3d' ? 3.5 : 4.2;
        px = THREE.MathUtils.clamp(px + moveX * 11.8 * dt, -steerLimit, steerLimit);

        if (actionQueuedRef.current && py <= 0.05) {
          vy = 11.6;
          partyAudio.playJump();
        }
        actionQueuedRef.current = false;

        vy -= 28 * dt;
        py = Math.max(0, py + vy * dt);
        if (py === 0) vy = 0;

        playerMesh.position.set(px, py, pz);
        playerMesh.rotation.z = THREE.MathUtils.damp(playerMesh.rotation.z, -moveX * 0.18, 10, dt);

        if (Math.floor(elapsed * 2) > Math.floor((elapsed - dt) * 2)) {
          addPoints(2);
        }

        for (const sp of scrollProps) {
          sp.position.z += speed * dt;
          if (sp.position.z > 14) sp.position.z -= 128;
        }

        const lanes = gameId === 'snow_slalom_3d' ? [-3.6, 0, 3.6] : gameId === 'coin_coaster_3d' ? [-3.2, 0, 3.2] : [-3.3, 0, 3.3];
        for (const p of pickups) {
          p.z += speed * dt;
          if (p.z > 12) {
            p.z -= 114;
            p.x = lanes[Math.floor(rng() * 3)];
            p.active = true;
            p.mesh.visible = true;
          }
          p.mesh.position.x = p.x;
          p.mesh.position.z = p.z;
          if (p.active && Math.abs(p.x - px) < p.r + 0.35 && Math.abs(p.z - pz) < 1.55) {
            p.active = false;
            if (p.kind !== 'gate') p.mesh.visible = false;
            if (p.kind === 'gate') {
              partyAudio.playStar();
              addPoints(20, ar ? 'بوابة مثالية +20!' : 'CLEAN GATE +20!');
            } else if (p.kind === 'star') {
              partyAudio.playStar();
              addPoints(25, ar ? 'نجمة ذهبية +25!' : 'STAR +25!');
            } else {
              partyAudio.playCoin();
              addPoints(10);
            }
          }
        }

        for (const h of hazards) {
          h.z += (speed + h.vz) * dt;
          if (h.vx !== 0) {
            h.x += h.vx * dt;
            if (h.x > 4.2 || h.x < -4.2) h.vx = -h.vx;
          }
          if (h.kind === 'boulder' || h.kind === 'snowball') {
            h.mesh.rotation.x += dt * 5.2;
          }
          if (h.z > 12) {
            h.z -= 105;
            h.x = lanes[Math.floor(rng() * 3)];
          }
          h.mesh.position.set(h.x, h.y, h.z);
          if (
            stunTimer <= 0 &&
            Math.abs(h.x - px) < h.r + 0.38 &&
            Math.abs(h.z - pz) < 1.15 &&
            py < h.jumpClear
          ) {
            stunTimer = 0.95;
            partyAudio.playHit();
            addPoints(-8, ar ? 'اصطدام! -8' : 'HIT! -8');
          }
        }

        rivalMesh.position.x = Math.sin(elapsed * 1.5 + seed) * 3.1;
        rivalMesh.position.z = -2.2 + Math.cos(elapsed * 0.9) * 1.8;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, px * 0.48, 6, dt);
        camera.lookAt(px * 0.35, 1.1, -12);
      } else if (gameId === 'volcano_climb_3d') {
        vx = THREE.MathUtils.damp(vx, moveX * 9.5, 10, dt);
        vz = THREE.MathUtils.damp(vz, moveZ * 9.5, 10, dt);
        px += vx * dt;
        pz += vz * dt;
        const distR = Math.hypot(px, pz);
        if (distR > 13.5) {
          px = (px / distR) * 13.5;
          pz = (pz / distR) * 13.5;
        }

        if (actionQueuedRef.current && jumpsLeft > 0) {
          vy = jumpsLeft === 2 ? 12.2 : 10.6;
          jumpsLeft--;
          partyAudio.playJump();
        }
        actionQueuedRef.current = false;

        vy -= 26 * dt;
        const prevY = py;
        py += vy * dt;

        for (const l of ledges) {
          if (
            Math.abs(px - l.x) <= l.rx + 0.38 &&
            Math.abs(pz - l.z) <= l.rz + 0.38 &&
            prevY >= l.y - 0.18 &&
            py <= l.y + 0.15 &&
            vy <= 0
          ) {
            py = l.y;
            if (l.isSpring) {
              vy = 16.5;
              jumpsLeft = 1;
              partyAudio.playJump();
              addPoints(8, ar ? 'منصة قفز نارية +8!' : 'LAVA SPRING +8!');
            } else {
              vy = 0;
              jumpsLeft = 2;
            }
          }
        }

        if (py > maxClimbY + 1.2) {
          maxClimbY = py;
          addPoints(10);
        }

        const lavaY = -2.2 + elapsed * 0.35;
        if (volcanoLavaMesh) volcanoLavaMesh.position.y = lavaY;

        if (py < lavaY + 0.4) {
          const safeLedge = ledges.find((l) => l.y > lavaY + 1.5) ?? ledges[0];
          px = safeLedge.x;
          py = safeLedge.y + 1.6;
          pz = safeLedge.z;
          vx = 0;
          vy = 0;
          vz = 0;
          jumpsLeft = 2;
          partyAudio.playHit();
          addPoints(-8, ar ? 'احذر الحمم! -8' : 'LAVA BURN! -8');
        }

        playerMesh.position.set(px, py, pz);
        if (Math.hypot(vx, vz) > 0.5) playerMesh.rotation.y = Math.atan2(-vx, -vz);

        for (const p of pickups) {
          if (!p.active) continue;
          if (Math.hypot(px - p.x, py + 0.8 - p.y, pz - p.z) < p.r) {
            p.active = false;
            p.mesh.visible = false;
            p.respawnAt = elapsed + 4.5;
            if (p.kind === 'star') {
              partyAudio.playStar();
              addPoints(25, ar ? 'نجمة البركان +25!' : 'VOLCANO STAR +25!');
            } else {
              partyAudio.playCoin();
              addPoints(12);
            }
          }
        }

        camera.position.x = THREE.MathUtils.damp(camera.position.x, px * 0.65, 5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, py + 8.5, 5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, pz + 13.5, 5, dt);
        camera.lookAt(px * 0.5, py + 1.2, pz - 1);
      } else if (gameId === 'galaxy_orbit_3d' || gameId === 'airship_wing_3d') {
        if (actionQueuedRef.current && boostTimer <= 0) {
          boostTimer = 1.6;
          partyAudio.playJump();
          addPoints(5, ar ? 'اندفاع تيربو!' : 'TURBO BOOST!');
        }
        actionQueuedRef.current = false;

        const speed = (boostTimer > 0 ? 34 : stunTimer > 0 ? 14 : 23) + elapsed * 0.3;
        px = THREE.MathUtils.clamp(px + moveX * 11.5 * dt, -5.8, 5.8);
        py = THREE.MathUtils.clamp(py - moveZ * 8.5 * dt, -1.2, 5.2);

        playerMesh.position.set(px, py, pz);
        playerMesh.rotation.z = THREE.MathUtils.damp(playerMesh.rotation.z, -moveX * 0.38, 9, dt);
        playerMesh.rotation.x = THREE.MathUtils.damp(playerMesh.rotation.x, -moveZ * 0.25, 9, dt);
        const prop = playerMesh.getObjectByName('propeller');
        if (prop) prop.rotation.z += dt * 28;

        for (const sp of scrollProps) {
          sp.position.z += speed * 0.85 * dt;
          if (sp.position.z > 14) sp.position.z -= 105;
        }

        for (const p of pickups) {
          p.z += speed * dt;
          if (p.z > 10) {
            p.z -= 114;
            p.x = (rng() - 0.5) * 9.5;
            p.y = 1.5 + (rng() - 0.5) * 5.2;
            p.active = true;
            p.mesh.visible = true;
          }
          p.mesh.position.set(p.x, p.y, p.z);
          if (p.active && Math.hypot(px - p.x, py + 0.5 - p.y) < p.r && Math.abs(p.z - pz) < 1.8) {
            p.active = false;
            if (p.kind !== 'ring') p.mesh.visible = false;
            partyAudio.playStar();
            addPoints(25, p.kind === 'ring' ? (ar ? 'حلقة ذهبية +25!' : 'SKY RING +25!') : '+25 ★');
          }
        }

        for (const h of hazards) {
          h.z += (speed + 5) * dt;
          if (gameId === 'galaxy_orbit_3d') {
            h.mesh.rotation.x += dt * 2.2;
            h.mesh.rotation.y += dt * 1.8;
          }
          if (h.z > 10) {
            h.z -= 105;
            h.x = (rng() - 0.5) * 10.5;
            h.y = 1.5 + (rng() - 0.5) * 5.6;
          }
          h.mesh.position.set(h.x, h.y, h.z);
          if (
            stunTimer <= 0 &&
            Math.hypot(px - h.x, py + 0.4 - h.y) < h.r + 0.45 &&
            Math.abs(h.z - pz) < 1.5
          ) {
            stunTimer = 0.9;
            partyAudio.playHit();
            addPoints(-8, ar ? 'اصطدام جوي! -8' : 'HIT! -8');
          }
        }

        camera.position.x = THREE.MathUtils.damp(camera.position.x, px * 0.45, 5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, py + 2.4, 5, dt);
        camera.lookAt(px * 0.3, py + 0.6, -15);
      } else if (gameId === 'cannon_island_3d') {
        aimX = THREE.MathUtils.clamp(aimX + moveX * 14.5 * dt, -11, 11);
        aimY = THREE.MathUtils.clamp(aimY - moveZ * 8.5 * dt, 0.5, 5.2);

        if (reticleMesh) {
          reticleMesh.position.set(aimX, aimY, -14);
          reticleMesh.rotation.z += dt * 2.4;
        }
        if (cannonBarrel) {
          cannonBarrel.rotation.y = Math.atan2(-aimX, 21.5);
          cannonBarrel.rotation.x = Math.atan2(aimY - 1.35, 21.5);
        }

        if (actionQueuedRef.current && fireCooldown <= 0) {
          fireCooldown = 0.24;
          partyAudio.playJump();
          const ball = new THREE.Mesh(
            new THREE.SphereGeometry(0.42, 12, 10),
            new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.25, metalness: 0.85 })
          );
          ball.position.set(0, 1.5, 6.2);
          scene.add(ball);
          const dx = aimX;
          const dy = aimY - 1.5;
          const dz = -20.2;
          const len = Math.hypot(dx, dy, dz) || 1;
          const spd = 42;
          projectiles.push({
            mesh: ball,
            x: 0,
            y: 1.5,
            z: 6.2,
            vx: (dx / len) * spd,
            vy: (dy / len) * spd + 1.5,
            vz: (dz / len) * spd,
            life: 1.4,
          });
        }
        actionQueuedRef.current = false;

        for (const t of cannonTargets) {
          if (!t.alive) {
            if (elapsed >= t.respawnAt) {
              t.alive = true;
              t.mesh.visible = true;
              t.x = (rng() < 0.5 ? -11 : 11);
            }
            continue;
          }
          t.x += t.vx * dt;
          if (t.x > 12 || t.x < -12) t.vx = -t.vx;
          t.mesh.position.set(t.x, t.y + Math.sin(elapsed * 3 + t.z) * 0.22, t.z);
          t.mesh.rotation.y = t.vx > 0 ? Math.PI * 0.15 : -Math.PI * 0.15;
        }

        for (let i = projectiles.length - 1; i >= 0; i--) {
          const b = projectiles[i];
          b.life -= dt;
          b.vy -= 5.5 * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.z += b.vz * dt;
          b.mesh.position.set(b.x, b.y, b.z);

          let hit = false;
          for (const t of cannonTargets) {
            if (!t.alive) continue;
            if (Math.hypot(b.x - t.x, b.y - (t.y + 1.0), b.z - t.z) < t.r + 0.65) {
              t.alive = false;
              t.mesh.visible = false;
              t.respawnAt = elapsed + 2.2;
              hit = true;
              if (t.kind === 'gold') {
                partyAudio.playStar();
                addPoints(35, ar ? 'سفينة الكنز الذهبية +35!' : 'GOLD SHIP +35!');
              } else if (t.kind === 'ship') {
                partyAudio.playCoin();
                addPoints(25, ar ? 'إصابة مباشرة +25!' : 'DIRECT HIT +25!');
              } else {
                partyAudio.playHit();
                addPoints(-10, ar ? 'قنبلة بحرية! -10' : 'BOB-OMB BUOY! -10');
              }
              break;
            }
          }

          if (hit || b.life <= 0 || b.y < -0.5) {
            scene.remove(b.mesh);
            b.mesh.geometry.dispose();
            (b.mesh.material as THREE.Material).dispose();
            projectiles.splice(i, 1);
          }
        }
      } else if (gameId === 'hex_drop_3d') {
        vx = THREE.MathUtils.damp(vx, moveX * 9.8, 11, dt);
        vz = THREE.MathUtils.damp(vz, moveZ * 9.8, 11, dt);
        px += vx * dt;
        pz += vz * dt;

        if (actionQueuedRef.current && py <= 0.08) {
          vy = 10.8;
          partyAudio.playJump();
        }
        actionQueuedRef.current = false;

        vy -= 26 * dt;
        py += vy * dt;

        let supported = false;
        for (const t of hexTiles) {
          if (t.state === 'warn') {
            t.timer -= dt;
            t.mesh.position.y = -0.22 - (0.65 - t.timer) * 0.25;
            if (t.timer <= 0) {
              t.state = 'gone';
              t.timer = 5.0;
              t.mesh.visible = false;
            }
          } else if (t.state === 'gone') {
            t.timer -= dt;
            if (t.timer <= 0) {
              t.state = 'solid';
              t.mesh.position.y = -0.22;
              t.mat.emissiveIntensity = 0.18;
              t.mesh.visible = true;
            }
          }

          if (t.state !== 'gone' && Math.hypot(px - t.x, pz - t.z) < 1.38 && py <= 0.12 && py >= -0.6 && vy <= 0) {
            supported = true;
            if (t.state === 'solid') {
              t.state = 'warn';
              t.timer = 0.65;
              t.mat.emissive.set('#f97316');
              t.mat.emissiveIntensity = 0.85;
            }
          }
        }

        if (supported) {
          py = 0;
          vy = 0;
        }

        if (py < -5.2) {
          const fresh = hexTiles.find((t) => t.state === 'solid') ?? hexTiles[0];
          fresh.state = 'solid';
          fresh.mesh.visible = true;
          fresh.mesh.position.y = -0.22;
          px = fresh.x;
          py = 1.8;
          pz = fresh.z;
          vx = 0;
          vy = 0;
          vz = 0;
          partyAudio.playHit();
          addPoints(-8, ar ? 'سقطت بين السداسيات! -8' : 'FELL THROUGH! -8');
        }

        playerMesh.position.set(px, py, pz);
        if (Math.hypot(vx, vz) > 0.5) playerMesh.rotation.y = Math.atan2(-vx, -vz);

        for (const p of pickups) {
          if (!p.active) continue;
          if (Math.hypot(px - p.x, pz - p.z) < 1.5 && py < 2.2) {
            p.active = false;
            p.mesh.visible = false;
            p.respawnAt = elapsed + 2.6;
            const nxt = hexTiles[Math.floor(rng() * hexTiles.length)];
            p.x = nxt.x;
            p.z = nxt.z;
            p.mesh.position.set(p.x, p.y, p.z);
            if (p.kind === 'star') {
              partyAudio.playStar();
              addPoints(25, ar ? 'نجمة السداسيات +25!' : 'HEX STAR +25!');
            } else {
              partyAudio.playCoin();
              addPoints(12);
            }
          }
        }

        rivalMesh.position.set(Math.cos(elapsed * 1.1) * 4.5, 0.2, Math.sin(elapsed * 1.1) * 4.5);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, px * 0.4, 5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, 13.5 + pz * 0.3, 5, dt);
        camera.lookAt(px * 0.3, 0, pz * 0.3);
      } else if (gameId === 'laser_vault_3d') {
        vx = THREE.MathUtils.damp(vx, moveX * 10.2, 12, dt);
        vz = THREE.MathUtils.damp(vz, moveZ * 10.2, 12, dt);
        px += vx * dt;
        pz += vz * dt;
        const dist = Math.hypot(px, pz);
        if (dist > 9.4) {
          px = (px / dist) * 9.4;
          pz = (pz / dist) * 9.4;
        }
        if (dist < 1.65) {
          const a = Math.atan2(pz, px);
          px = Math.cos(a) * 1.65;
          pz = Math.sin(a) * 1.65;
        }

        if (actionQueuedRef.current && py <= 0.05) {
          vy = 11.4;
          partyAudio.playJump();
        }
        actionQueuedRef.current = false;
        vy -= 28 * dt;
        py = Math.max(0, py + vy * dt);
        if (py === 0) vy = 0;

        playerMesh.position.set(px, py, pz);
        if (Math.hypot(vx, vz) > 0.5) playerMesh.rotation.y = Math.atan2(-vx, -vz);

        laserLowAngle += (1.15 + elapsed * 0.03) * dt;
        laserWallAngle -= (0.72 + elapsed * 0.02) * dt;
        if (laserLowGroup) laserLowGroup.rotation.y = laserLowAngle;
        if (laserWallGroup) laserWallGroup.rotation.y = laserWallAngle;

        // Low laser collision (line through origin at angle laserLowAngle, height 0.55)
        const playerAng = Math.atan2(-pz, px);
        const diffLow = Math.abs(Math.sin(playerAng - laserLowAngle)) * Math.hypot(px, pz);
        const hitLow = diffLow < 0.62 && py < 0.85;

        // Wall laser collision (ray along +X rotated by laserWallAngle)
        const cosW = Math.cos(laserWallAngle);
        const sinW = Math.sin(laserWallAngle);
        const alongW = px * cosW - pz * sinW;
        const perpW = Math.abs(px * sinW + pz * cosW);
        const hitWall = alongW > 1.2 && alongW < 10.0 && perpW < 0.65;

        if (stunTimer <= 0 && (hitLow || hitWall)) {
          stunTimer = 0.85;
          partyAudio.playHit();
          addPoints(-8, ar ? 'ليزر الخزنة! -8' : 'LASER HIT! -8');
        }

        for (const p of pickups) {
          if (!p.active) continue;
          if (Math.hypot(px - p.x, pz - p.z) < 1.45 && py < 2.2) {
            p.active = false;
            p.mesh.visible = false;
            p.respawnAt = elapsed + 2.5;
            const ang = rng() * Math.PI * 2;
            const r = 3.2 + rng() * 5.6;
            p.x = Math.cos(ang) * r;
            p.z = Math.sin(ang) * r;
            p.mesh.position.set(p.x, p.y, p.z);
            if (p.kind === 'star') {
              partyAudio.playStar();
              addPoints(25, ar ? 'نجمة الخزنة +25!' : 'VAULT STAR +25!');
            } else {
              partyAudio.playCoin();
              addPoints(12);
            }
          }
        }

        camera.position.x = THREE.MathUtils.damp(camera.position.x, px * 0.35, 5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, 14.5 + pz * 0.25, 5, dt);
        camera.lookAt(px * 0.25, 0.8, pz * 0.25);
      } else if (gameId === 'bowling_shell_3d') {
        if (shellState === 'aim') {
          shellX = THREE.MathUtils.clamp(shellX + moveX * 6.5 * dt, -2.7, 2.7);
          shellZ = 6.5;
          if (bowlingShell) {
            bowlingShell.position.set(shellX, 0, shellZ);
            bowlingShell.rotation.y += dt * 1.5;
          }
          if (bowlingGuide) {
            bowlingGuide.visible = true;
            bowlingGuide.position.x = shellX;
          }
          if (actionQueuedRef.current) {
            shellState = 'rolling';
            shellVx = moveX * 1.6;
            shellVz = -26;
            pinsDownThisThrow = 0;
            partyAudio.playJump();
            if (bowlingGuide) bowlingGuide.visible = false;
          }
        } else if (shellState === 'rolling') {
          shellX += shellVx * dt;
          shellZ += shellVz * dt;
          if (bowlingShell) {
            bowlingShell.position.set(shellX, 0, shellZ);
            bowlingShell.rotation.y += dt * 18;
          }

          for (const pin of bowlingPins) {
            if (pin.fallen) continue;
            if (Math.hypot(shellX - pin.x, shellZ - pin.z) < 1.15) {
              pin.fallen = true;
              pinsDownThisThrow++;
              const dx = pin.x - shellX;
              pin.vx = dx * 5 + (rng() - 0.5) * 4;
              pin.vy = 4.5 + rng() * 2.5;
              pin.vz = -11 - rng() * 5;
              partyAudio.playCoin();
              addPoints(pin.isGolden ? 20 : 10);
            }
          }

          // Chain pin-to-pin collisions!
          for (const a of bowlingPins) {
            if (!a.fallen) continue;
            for (const b of bowlingPins) {
              if (b.fallen) continue;
              if (Math.hypot(a.x - b.x, a.z - b.z) < 1.0) {
                b.fallen = true;
                pinsDownThisThrow++;
                b.vx = (b.x - a.x) * 6 + (rng() - 0.5) * 3;
                b.vy = 3.8 + rng() * 2;
                b.vz = -8 - rng() * 4;
                addPoints(b.isGolden ? 20 : 10);
              }
            }
          }

          if (shellZ < -16.5) {
            const remaining = bowlingPins.filter((p) => !p.fallen).length;
            if (remaining === 0) {
              partyAudio.playStar();
              addPoints(40, ar ? 'سترايك مذهل! +40' : 'STRIKE! +40');
            } else if (pinsDownThisThrow > 0) {
              setHudBanner(ar ? `أسقطت ${pinsDownThisThrow} دبابيس!` : `Knocked ${pinsDownThisThrow} pins!`);
            }
            shellState = 'resetting';
            resetTimer = 0.7;
          }
        } else {
          resetTimer -= dt;
          if (resetTimer <= 0) {
            const remaining = bowlingPins.filter((p) => !p.fallen).length;
            if (remaining === 0 || pinsDownThisThrow === 0) {
              resetBowlingRack();
            }
            shellState = 'aim';
            shellX = 0;
            shellZ = 6.5;
          }
        }
        actionQueuedRef.current = false;

        // Animate flying fallen pins
        for (const pin of bowlingPins) {
          if (!pin.fallen) continue;
          pin.vy -= 18 * dt;
          pin.x += pin.vx * dt;
          pin.y = Math.max(0, pin.y + pin.vy * dt);
          pin.z += pin.vz * dt;
          pin.mesh.position.set(pin.x, pin.y, pin.z);
          pin.mesh.rotation.x -= dt * 7;
          pin.mesh.rotation.z += dt * 4;
        }
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - prevPerf) / 1000));
      prevPerf = now;
      const elapsed = (now - startPerf) / 1000;
      const remaining = Math.max(0, durationSec - elapsed);

      if (!finished) {
        step(dt, elapsed);
        if (now - lastHudPush > 140) {
          lastHudPush = now;
          setHudTime(Math.ceil(remaining));
          onLiveUpdateRef.current(
            score,
            Math.min(100, Math.round((elapsed / durationSec) * 100)),
            false
          );
        }
        if (remaining <= 0) {
          finished = true;
          setHudTime(0);
          onLiveUpdateRef.current(score, 100, true);
        }
      }

      renderer.render(scene, camera);

      if (!disposed) {
        if (isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('resize', onResize);

      const textures = new Set<THREE.Texture>();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          for (const mat of mats) {
            if (!mat) continue;
            const std = mat as THREE.MeshStandardMaterial;
            if (std.map) textures.add(std.map);
            mat.dispose();
          }
        }
      });
      textures.forEach((t) => t.dispose());
      shadowTex.dispose();
      envRT.dispose();
      renderer.dispose();
      if (container) container.innerHTML = '';
    };
  }, [gameId, seed, durationSec, characterId, rivalCharacterId, ar]);

  const holdKey = (code: string, down: boolean) => {
    keysRef.current[code] = down;
    if (down && code === 'Space') actionQueuedRef.current = true;
  };

  const is4Way =
    gameId === 'volcano_climb_3d' ||
    gameId === 'galaxy_orbit_3d' ||
    gameId === 'cannon_island_3d' ||
    gameId === 'hex_drop_3d' ||
    gameId === 'laser_vault_3d' ||
    gameId === 'airship_wing_3d';

  const actionLabel =
    gameId === 'cannon_island_3d'
      ? ar ? 'أطلق القذيفة!' : 'FIRE!'
      : gameId === 'bowling_shell_3d'
      ? ar ? 'أطلق الصدفة!' : 'BOWL!'
      : gameId === 'galaxy_orbit_3d' || gameId === 'airship_wing_3d'
      ? ar ? 'تيربو!' : 'BOOST!'
      : ar ? 'قفز!' : 'JUMP!';

  return (
    <div className="space-y-2.5">
      {/* Compact Top Solid HUD Strip */}
      <div className="rounded-xl border border-amber-300/35 bg-[#0b1933] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-num text-[11px] font-black px-2 py-0.5 rounded bg-sky-400 text-slate-950 shrink-0">
            3D
          </span>
          <span className="text-xs sm:text-sm font-black text-white truncate">
            {ar ? spec.nameAr : spec.nameEn}
          </span>
        </div>
        {hudBanner && (
          <span className="text-xs font-black text-amber-300 truncate">{hudBanner}</span>
        )}
        <div className="flex items-center gap-4 font-num shrink-0">
          <span className="text-xs sm:text-sm font-black text-amber-300">
            {ar ? 'النقاط' : 'Score'}: {hudScore}
          </span>
          <span className="text-xs sm:text-sm font-black text-sky-300">{hudTime}s</span>
        </div>
      </div>

      {/* Dedicated Isolated WebGL Viewport Container with Direct Touch-Drag & Tap */}
      <div
        className="relative w-full aspect-[16/9] max-h-[450px] rounded-2xl overflow-hidden border-2 border-sky-400/40 bg-[#071126] shadow-2xl touch-none select-none cursor-grab active:cursor-grabbing"
        onPointerDown={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const lx = e.clientX - rect.left;
          const ly = e.clientY - rect.top;
          e.currentTarget.setPointerCapture(e.pointerId);
          touchDragRef.current = {
            active: true,
            pointerId: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            dx: 0,
            dy: 0,
            moved: false,
          };
          setTouchStickUi({ x: lx, y: ly, dx: 0, dy: 0 });
        }}
        onPointerMove={(e) => {
          const td = touchDragRef.current;
          if (!td.active || td.pointerId !== e.pointerId) return;
          const rawX = e.clientX - td.startX;
          const rawY = e.clientY - td.startY;
          if (Math.hypot(rawX, rawY) > 10) td.moved = true;
          const maxR = 46;
          const cx = Math.max(-maxR, Math.min(maxR, rawX));
          const cy = Math.max(-maxR, Math.min(maxR, rawY));
          td.dx = Math.abs(rawX) < 6 ? 0 : cx / maxR;
          td.dy = Math.abs(rawY) < 6 ? 0 : cy / maxR;
          setTouchStickUi((prev) => (prev ? { ...prev, dx: cx, dy: cy } : null));
        }}
        onPointerUp={(e) => {
          const td = touchDragRef.current;
          if (!td.active || td.pointerId !== e.pointerId) return;
          if (!td.moved) actionQueuedRef.current = true;
          touchDragRef.current.active = false;
          touchDragRef.current.pointerId = null;
          touchDragRef.current.dx = 0;
          touchDragRef.current.dy = 0;
          setTouchStickUi(null);
        }}
        onPointerCancel={() => {
          touchDragRef.current.active = false;
          touchDragRef.current.pointerId = null;
          touchDragRef.current.dx = 0;
          touchDragRef.current.dy = 0;
          setTouchStickUi(null);
        }}
      >
        <div ref={mountRef} className="w-full h-full pointer-events-none" />
        {touchStickUi && (
          <div
            style={{ left: touchStickUi.x, top: touchStickUi.y }}
            className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-24 h-24 rounded-full border-2 border-sky-300/80 bg-slate-950/35 flex items-center justify-center"
          >
            <div
              style={{
                transform: `translate(${touchStickUi.dx * 0.58}px, ${
                  is4Way ? touchStickUi.dy * 0.58 : 0
                }px)`,
              }}
              className="w-10 h-10 rounded-full bg-amber-400 border-2 border-white shadow-lg"
            />
          </div>
        )}
      </div>

      {/* Arrow Pad & Touch Action Dock Below Viewport */}
      <div className="rounded-xl border border-white/10 bg-[#0b1933] p-2.5 flex flex-wrap items-center justify-between gap-3">
        <div dir="ltr" className="flex items-center gap-2">
          {is4Way ? (
            <div className="flex flex-col items-center gap-1.5">
              <button
                type="button"
                aria-label="Up"
                onPointerDown={(e) => {
                  e.preventDefault();
                  holdKey('ArrowUp', true);
                }}
                onPointerUp={() => holdKey('ArrowUp', false)}
                onPointerLeave={() => holdKey('ArrowUp', false)}
                onPointerCancel={() => holdKey('ArrowUp', false)}
                className="w-12 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 active:bg-sky-400 active:text-slate-950 text-white border border-white/15 flex items-center justify-center touch-none select-none cursor-pointer shadow"
              >
                <ArrowGlyphSvg dir="up" size={20} />
              </button>
              <div className="flex items-center gap-1.5">
                {(['ArrowLeft', 'ArrowDown', 'ArrowRight'] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    aria-label={code}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      holdKey(code, true);
                    }}
                    onPointerUp={() => holdKey(code, false)}
                    onPointerLeave={() => holdKey(code, false)}
                    onPointerCancel={() => holdKey(code, false)}
                    className="w-12 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 active:bg-sky-400 active:text-slate-950 text-white border border-white/15 flex items-center justify-center touch-none select-none cursor-pointer shadow"
                  >
                    <ArrowGlyphSvg
                      dir={code === 'ArrowLeft' ? 'left' : code === 'ArrowDown' ? 'down' : 'right'}
                      size={20}
                    />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              {(['ArrowLeft', 'ArrowRight'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  aria-label={code}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    holdKey(code, true);
                  }}
                  onPointerUp={() => holdKey(code, false)}
                  onPointerLeave={() => holdKey(code, false)}
                  onPointerCancel={() => holdKey(code, false)}
                  className="w-14 h-12 rounded-xl bg-slate-800 hover:bg-slate-700 active:bg-sky-400 active:text-slate-950 text-white border border-white/15 flex items-center justify-center touch-none select-none cursor-pointer shadow"
                >
                  <ArrowGlyphSvg dir={code === 'ArrowLeft' ? 'left' : 'right'} size={24} />
                </button>
              ))}
            </div>
          )}
        </div>

        <span className="hidden sm:inline text-[11px] font-bold text-sky-200/80">
          {ar ? spec.controlsAr : spec.controlsEn}
        </span>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            holdKey('Space', true);
          }}
          onPointerUp={() => holdKey('Space', false)}
          onPointerLeave={() => holdKey('Space', false)}
          onPointerCancel={() => holdKey('Space', false)}
          className="h-12 px-5 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.97] text-slate-950 font-black text-sm touch-none select-none cursor-pointer flex items-center gap-1.5 shadow-lg"
        >
          <ArrowGlyphSvg dir="up" size={18} />
          <span>{actionLabel}</span>
        </button>
      </div>
    </div>
  );
};
