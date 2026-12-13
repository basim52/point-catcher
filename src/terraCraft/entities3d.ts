import * as THREE from 'three';
import { TERRA_MONSTER_MAP, type PlaceableKind, type TerraMonsterId } from './types';

function makeMat(
  color: string | number,
  opts?: {
    roughness?: number;
    metalness?: number;
    emissive?: string | number;
    emissiveIntensity?: number;
    transparent?: boolean;
    opacity?: number;
  }
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts?.roughness ?? 0.78,
    metalness: opts?.metalness ?? 0.1,
    emissive: opts?.emissive !== undefined ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: opts?.emissiveIntensity ?? 0,
    transparent: opts?.transparent ?? false,
    opacity: opts?.opacity ?? 1,
    flatShading: true,
  });
}

function setShadows(obj: THREE.Object3D) {
  obj.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
}

export interface BuiltMonsterMesh {
  group: THREE.Group;
  radius: number;
  hoverBaseY: number;
  wings?: [THREE.Object3D, THREE.Object3D];
  animPart?: THREE.Object3D;
}

/** Builds a distinctive multi-part stylized 3D model for each of the 8 Dusk & Night Monsters */
export function buildMonsterMesh(monsterId: TerraMonsterId): BuiltMonsterMesh {
  const spec = TERRA_MONSTER_MAP[monsterId];
  const g = new THREE.Group();
  let radius = 1.05;
  let hoverBaseY = 0;
  let wings: [THREE.Object3D, THREE.Object3D] | undefined;
  let animPart: THREE.Object3D | undefined;

  const bodyMat = makeMat(spec.primaryColor, { roughness: 0.72, metalness: 0.15 });
  const accentMat = makeMat(spec.accentColor, {
    roughness: 0.35,
    metalness: 0.3,
    emissive: spec.accentColor,
    emissiveIntensity: 0.35,
  });
  const eyeMat = makeMat(spec.eyeColor, {
    roughness: 0.15,
    emissive: spec.eyeColor,
    emissiveIntensity: 1.0,
  });

  if (monsterId === 'thorn_stalker') {
    radius = 1.0;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 1.55, 6), bodyMat);
    torso.position.y = 0.85;
    g.add(torso);

    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), bodyMat);
    head.position.y = 1.75;
    g.add(head);

    for (let i = 0; i < 3; i++) {
      const thorn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.55, 4), accentMat);
      thorn.position.set((i - 1) * 0.25, 2.25, -0.05);
      thorn.rotation.z = (1 - i) * 0.32;
      g.add(thorn);
    }
    for (const sx of [-0.62, 0.62]) {
      const arm = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.0, 5), accentMat);
      arm.position.set(sx, 1.1, 0.22);
      arm.rotation.x = Math.PI * 0.38;
      g.add(arm);
    }
    for (const ex of [-0.16, 0.16]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), eyeMat);
      eye.position.set(ex, 1.78, 0.4);
      g.add(eye);
    }
  } else if (monsterId === 'dusk_wolf') {
    radius = 1.05;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.64, 1.45), bodyMat);
    body.position.set(0, 0.72, 0);
    g.add(body);

    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.4, 0), bodyMat);
    head.position.set(0, 1.02, 0.84);
    g.add(head);

    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.45, 5), accentMat);
    snout.position.set(0, 0.94, 1.24);
    snout.rotation.x = Math.PI / 2;
    g.add(snout);

    for (const ex of [-0.2, 0.2]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.34, 4), accentMat);
      ear.position.set(ex, 1.38, 0.76);
      g.add(ear);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 6), eyeMat);
      eye.position.set(ex * 0.75, 1.08, 1.16);
      g.add(eye);
    }
    for (const lx of [-0.26, 0.26]) {
      for (const lz of [-0.48, 0.48]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.64, 5), bodyMat);
        leg.position.set(lx, 0.32, lz);
        g.add(leg);
      }
    }
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.65, 5), accentMat);
    tail.position.set(0, 0.92, -0.92);
    tail.rotation.x = -0.8;
    g.add(tail);
    animPart = tail;
  } else if (monsterId === 'granite_golem') {
    radius = 1.35;
    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.92, 0), bodyMat);
    torso.position.y = 1.45;
    torso.scale.set(1.2, 1.0, 0.9);
    g.add(torso);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), accentMat);
    core.position.set(0, 1.42, 0.72);
    g.add(core);
    animPart = core;

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.56, 0.64), bodyMat);
    head.position.set(0, 2.32, 0.15);
    g.add(head);

    for (const ex of [-0.18, 0.18]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.1), eyeMat);
      eye.position.set(ex, 2.34, 0.47);
      g.add(eye);
    }
    for (const sx of [-1.12, 1.12]) {
      const fist = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), bodyMat);
      fist.position.set(sx, 1.15, 0.22);
      g.add(fist);
    }
    for (const lx of [-0.44, 0.44]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.78, 0.45), bodyMat);
      leg.position.set(lx, 0.39, 0);
      g.add(leg);
    }
  } else if (monsterId === 'quartz_wyvern') {
    radius = 1.1;
    hoverBaseY = 1.5;
    const torso = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 0), bodyMat);
    torso.scale.set(0.85, 0.9, 1.45);
    g.add(torso);

    const leftWing = new THREE.Group();
    leftWing.position.set(-0.45, 0.1, 0);
    const lwMesh = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.09, 0.78), accentMat);
    lwMesh.position.x = -0.7;
    leftWing.add(lwMesh);
    g.add(leftWing);

    const rightWing = new THREE.Group();
    rightWing.position.set(0.45, 0.1, 0);
    const rwMesh = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.09, 0.78), accentMat);
    rwMesh.position.x = 0.7;
    rightWing.add(rwMesh);
    g.add(rightWing);
    wings = [leftWing, rightWing];

    for (const ex of [-0.18, 0.18]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), eyeMat);
      eye.position.set(ex, 0.14, 0.74);
      g.add(eye);
    }
  } else if (monsterId === 'amber_scorpion') {
    radius = 1.15;
    const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), bodyMat);
    body.position.set(0, 0.52, 0);
    body.scale.set(1.15, 0.62, 1.35);
    g.add(body);

    for (const sx of [-0.62, 0.62]) {
      const pincer = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.85, 5), accentMat);
      pincer.position.set(sx, 0.56, 0.95);
      pincer.rotation.x = Math.PI * 0.45;
      pincer.rotation.z = sx > 0 ? 0.3 : -0.3;
      g.add(pincer);
    }

    const tailGroup = new THREE.Group();
    tailGroup.position.set(0, 0.65, -0.75);
    const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.75, 5), bodyMat);
    seg1.position.set(0, 0.35, -0.15);
    seg1.rotation.x = -0.35;
    tailGroup.add(seg1);
    const seg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.72, 5), bodyMat);
    seg2.position.set(0, 0.92, 0.08);
    seg2.rotation.x = 0.6;
    tailGroup.add(seg2);
    const stinger = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), accentMat);
    stinger.position.set(0, 1.18, 0.48);
    tailGroup.add(stinger);
    g.add(tailGroup);
    animPart = tailGroup;

    for (const ex of [-0.22, 0.22]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 6, 6), eyeMat);
      eye.position.set(ex, 0.72, 0.88);
      g.add(eye);
    }
  } else if (monsterId === 'sunfire_scarab') {
    radius = 1.25;
    const shell = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), bodyMat);
    shell.position.set(0, 0.75, 0);
    shell.scale.set(1.15, 0.78, 1.35);
    g.add(shell);

    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.95, 5), accentMat);
    crest.position.set(0, 1.22, 0.95);
    crest.rotation.x = 0.55;
    g.add(crest);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 1.75), accentMat);
    stripe.position.set(0, 1.38, -0.05);
    g.add(stripe);

    for (const ex of [-0.32, 0.32]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), eyeMat);
      eye.position.set(ex, 0.88, 1.08);
      g.add(eye);
    }
  } else if (monsterId === 'amethyst_wraith') {
    radius = 1.15;
    hoverBaseY = 0.8;
    const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.78, 1.95, 6), bodyMat);
    cloak.position.y = 0.95;
    g.add(cloak);

    const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), bodyMat);
    head.position.y = 1.85;
    g.add(head);

    const crownRing = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 5, 12), accentMat);
    crownRing.position.y = 2.35;
    crownRing.rotation.x = Math.PI / 2;
    g.add(crownRing);
    animPart = crownRing;

    for (const ex of [-0.16, 0.16]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.095, 6, 6), eyeMat);
      eye.position.set(ex, 1.88, 0.38);
      g.add(eye);
    }
  } else {
    // obsidian_drake (Apex Night Boss)
    radius = 1.65;
    hoverBaseY = 0.6;
    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 0), bodyMat);
    torso.position.set(0, 1.35, 0);
    torso.scale.set(1.05, 0.9, 1.48);
    g.add(torso);

    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.58, 0), bodyMat);
    head.position.set(0, 2.05, 1.25);
    g.add(head);

    for (const hx of [-0.32, 0.32]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.72, 5), accentMat);
      horn.position.set(hx, 2.6, 1.05);
      horn.rotation.x = -0.35;
      horn.rotation.z = hx > 0 ? -0.35 : 0.35;
      g.add(horn);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), eyeMat);
      eye.position.set(hx * 0.72, 2.12, 1.72);
      g.add(eye);
    }

    const leftWing = new THREE.Group();
    leftWing.position.set(-0.92, 1.65, 0.1);
    const lwMesh = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.12, 1.15), accentMat);
    lwMesh.position.x = -1.05;
    leftWing.add(lwMesh);
    g.add(leftWing);

    const rightWing = new THREE.Group();
    rightWing.position.set(0.92, 1.65, 0.1);
    const rwMesh = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.12, 1.15), accentMat);
    rwMesh.position.x = 1.05;
    rightWing.add(rwMesh);
    g.add(rightWing);
    wings = [leftWing, rightWing];

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.5, 5), accentMat);
    tail.position.set(0, 1.1, -1.75);
    tail.rotation.x = -Math.PI * 0.42;
    g.add(tail);
    animPart = tail;
  }

  setShadows(g);
  return { group: g, radius, hoverBaseY, wings, animPart };
}

/** Builds all 6 placeable 3D structures including Craftsman House and Night-Only Bed */
export function buildPlaceableStructureMesh(kind: PlaceableKind): {
  group: THREE.Group;
  animPart?: THREE.Object3D;
} {
  const g = new THREE.Group();
  let animPart: THREE.Object3D | undefined;

  if (kind === 'house') {
    // Stone foundation
    const foundation = new THREE.Mesh(
      new THREE.BoxGeometry(4.5, 0.4, 4.1),
      makeMat(0x64748b, { roughness: 0.88 })
    );
    foundation.position.y = 0.2;
    g.add(foundation);

    // Warm timber cabin walls
    const walls = new THREE.Mesh(
      new THREE.BoxGeometry(4.1, 2.55, 3.7),
      makeMat(0x92400e, { roughness: 0.82 })
    );
    walls.position.y = 1.65;
    g.add(walls);

    // Corner support timber beams
    const beamMat = makeMat(0x5c2a0b, { roughness: 0.88 });
    for (const bx of [-2.05, 2.05]) {
      for (const bz of [-1.85, 1.85]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.65, 0.26), beamMat);
        post.position.set(bx, 1.65, bz);
        g.add(post);
      }
    }

    // Pitched faceted terracotta roof
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(3.55, 2.15, 4),
      makeMat(0xc2410c, { roughness: 0.72 })
    );
    roof.position.y = 3.95;
    roof.rotation.y = Math.PI / 4;
    g.add(roof);

    // Stone chimney
    const chimney = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 1.65, 0.65),
      makeMat(0x475569, { roughness: 0.85 })
    );
    chimney.position.set(1.15, 4.05, -0.7);
    g.add(chimney);

    // Front doorway & warm porch lantern
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 1.85, 0.16),
      makeMat(0x451a03, { roughness: 0.85 })
    );
    door.position.set(0, 1.32, 1.85);
    g.add(door);

    const doorKnob = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 6, 6),
      makeMat(0xfacc15, { roughness: 0.25, metalness: 0.8 })
    );
    doorKnob.position.set(0.32, 1.25, 1.97);
    g.add(doorKnob);

    const winMat = makeMat(0xfef08a, {
      roughness: 0.2,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.85,
    });
    for (const wx of [-1.22, 1.22]) {
      const fWin = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.68, 0.14), winMat);
      fWin.position.set(wx, 1.75, 1.85);
      g.add(fWin);
    }
    for (const sx of [-2.06, 2.06]) {
      const sWin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.7, 0.9), winMat);
      sWin.position.set(sx, 1.75, 0);
      g.add(sWin);
    }

    const porchLight = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), winMat);
    porchLight.position.set(0, 2.65, 2.05);
    g.add(porchLight);
    animPart = porchLight;
  } else if (kind === 'bed') {
    const woodMat = makeMat(0x78350f, { roughness: 0.84 });
    // Bed frame
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.3, 2.25), woodMat);
    frame.position.y = 0.34;
    g.add(frame);

    // 4 legs
    for (const lx of [-0.62, 0.62]) {
      for (const lz of [-1.0, 1.0]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.4, 0.16), woodMat);
        leg.position.set(lx, 0.2, lz);
        g.add(leg);
      }
    }

    // Tall headboard + moon crystal
    const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.05, 0.18), woodMat);
    headboard.position.set(0, 0.82, -1.04);
    g.add(headboard);

    const moonGem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      makeMat(0x818cf8, { roughness: 0.2, emissive: 0x6366f1, emissiveIntensity: 0.8 })
    );
    moonGem.position.set(0, 1.48, -1.04);
    g.add(moonGem);
    animPart = moonGem;

    // White mattress & plush pillow
    const mattress = new THREE.Mesh(
      new THREE.BoxGeometry(1.32, 0.26, 2.08),
      makeMat(0xf1f5f9, { roughness: 0.9 })
    );
    mattress.position.y = 0.58;
    g.add(mattress);

    const pillow = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 0.22, 0.52),
      makeMat(0xffffff, { roughness: 0.85 })
    );
    pillow.position.set(0, 0.78, -0.66);
    g.add(pillow);

    // Cozy crimson quilt blanket
    const quilt = new THREE.Mesh(
      new THREE.BoxGeometry(1.36, 0.28, 1.42),
      makeMat(0xe11d48, { roughness: 0.82 })
    );
    quilt.position.set(0, 0.62, 0.34);
    g.add(quilt);

    const quiltTrim = new THREE.Mesh(
      new THREE.BoxGeometry(1.38, 0.1, 0.18),
      makeMat(0xfacc15, { roughness: 0.45, metalness: 0.35 })
    );
    quiltTrim.position.set(0, 0.74, -0.28);
    g.add(quiltTrim);
  } else if (kind === 'campfire') {
    const stoneMat = makeMat(0x64748b, { roughness: 0.85 });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), stoneMat);
      st.position.set(Math.cos(a) * 0.72, 0.18, Math.sin(a) * 0.72);
      g.add(st);
    }
    const logMat = makeMat(0x78350f, { roughness: 0.9 });
    for (let i = 0; i < 3; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 1.1, 5), logMat);
      log.position.y = 0.2;
      log.rotation.z = Math.PI / 2;
      log.rotation.y = (i / 3) * Math.PI;
      g.add(log);
    }
    const flameGroup = new THREE.Group();
    const outerFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.36, 0.95, 5),
      makeMat(0xf97316, { roughness: 0.2, emissive: 0xea580c, emissiveIntensity: 0.95 })
    );
    outerFlame.position.y = 0.62;
    flameGroup.add(outerFlame);

    const innerFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.2, 0.6, 5),
      makeMat(0xfef08a, { roughness: 0.1, emissive: 0xfacc15, emissiveIntensity: 1.0 })
    );
    innerFlame.position.y = 0.55;
    flameGroup.add(innerFlame);
    g.add(flameGroup);
    animPart = flameGroup;
  } else if (kind === 'lantern') {
    const woodMat = makeMat(0x78350f, { roughness: 0.85 });
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.42, 0.3, 6),
      makeMat(0x64748b, { roughness: 0.82 })
    );
    base.position.y = 0.15;
    g.add(base);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.75, 6), woodMat);
    pole.position.y = 1.5;
    g.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.14, 0.14), woodMat);
    arm.position.set(0.32, 2.75, 0);
    g.add(arm);

    const bulb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.3, 0),
      makeMat(0x22d3ee, { roughness: 0.15, emissive: 0x06b6d4, emissiveIntensity: 0.95 })
    );
    bulb.position.set(0.64, 2.38, 0);
    g.add(bulb);
    animPart = bulb;
  } else if (kind === 'totem') {
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.92, 0.55, 6),
      makeMat(0x64748b, { roughness: 0.8 })
    );
    ped.position.y = 0.27;
    g.add(ped);

    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.55, 1.55, 6),
      makeMat(0x475569, { roughness: 0.72 })
    );
    pillar.position.y = 1.25;
    g.add(pillar);

    const goldRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.56, 0.22, 6),
      makeMat(0xfacc15, { roughness: 0.25, metalness: 0.88 })
    );
    goldRing.position.y = 1.98;
    g.add(goldRing);

    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.52, 0),
      makeMat(0x10b981, { roughness: 0.15, metalness: 0.35, emissive: 0x059669, emissiveIntensity: 0.7 })
    );
    gem.position.y = 2.75;
    g.add(gem);
    animPart = gem;
  } else {
    // Sky Beacon
    const tier1 = new THREE.Mesh(
      new THREE.CylinderGeometry(1.35, 1.7, 0.5, 8),
      makeMat(0x1e1b4b, { roughness: 0.45, metalness: 0.45 })
    );
    tier1.position.y = 0.25;
    g.add(tier1);

    const tier2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.22, 0.5, 8),
      makeMat(0xfacc15, { roughness: 0.22, metalness: 0.85 })
    );
    tier2.position.y = 0.72;
    g.add(tier2);

    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.65, 0),
      makeMat(0x38bdf8, { roughness: 0.1, metalness: 0.5, emissive: 0x22d3ee, emissiveIntensity: 1.0 })
    );
    core.position.y = 1.75;
    g.add(core);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.46, 38, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beam.position.y = 20.5;
    g.add(beam);
    animPart = core;
  }

  setShadows(g);
  return { group: g, animPart };
}

export const TRADERS_ISLAND_CENTER = { x: 76, z: 0 } as const;
export const TRADERS_ISLAND_RADIUS = 21.2;
export const FOOD_MERCHANT_POS = { x: 76, z: -10.4 } as const;
export const FOOD_MERCHANT_TALK_POS = { x: 76, z: -8.6 } as const;

/**
 * Builds the seamless open-ocean 3D Traders' Island ("جزيرة التجار") at (76, 0)
 * connected to the Main Island's East Coast via a sturdy timber-and-lantern Sea Bridge.
 * Includes the Food Merchant stall + NPC and 3 reserved bazaar plots for future merchants!
 */
export function buildTradersIslandAndBridge(): {
  root: THREE.Group;
  merchantNpc: THREE.Group;
  animParts: THREE.Object3D[];
  clickables: THREE.Object3D[];
} {
  const root = new THREE.Group();
  const animParts: THREE.Object3D[] = [];
  const clickables: THREE.Object3D[] = [];

  const cx = TRADERS_ISLAND_CENTER.x;
  const cz = TRADERS_ISLAND_CENTER.z;

  // =========================================================
  // 1. GRAND WOODEN SEA BRIDGE (x = 35.5 .. 57.5, z = 0)
  // =========================================================
  const bridgeGroup = new THREE.Group();
  const plankMatA = makeMat(0x92400e, { roughness: 0.84 });
  const plankMatB = makeMat(0x78350f, { roughness: 0.86 });
  const stonePierMat = makeMat(0x64748b, { roughness: 0.8 });
  const lanternMat = makeMat(0xfde047, {
    roughness: 0.18,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.95,
  });

  // Main bridge deck beams
  const deckBase = new THREE.Mesh(new THREE.BoxGeometry(23.5, 0.36, 6.2), plankMatB);
  deckBase.position.set(46.5, 0.37, 0);
  bridgeGroup.add(deckBase);

  // Individual cross planks for rich low-poly texture
  for (let i = 0; i < 20; i++) {
    const px = 35.6 + i * 1.15;
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.12, 6.0),
      i % 2 === 0 ? plankMatA : plankMatB
    );
    plank.position.set(px, 0.56, 0);
    bridgeGroup.add(plank);
  }

  // Stone piers + wooden railing posts + glowing lanterns along both sides of the bridge
  for (let i = 0; i < 6; i++) {
    const px = 37.0 + i * 3.8;
    for (const side of [-1, 1]) {
      const pz = side * 2.95;
      const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 2.8, 6), stonePierMat);
      pier.position.set(px, -0.85, pz);
      bridgeGroup.add(pier);

      const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.45, 0.28), plankMatB);
      post.position.set(px, 1.18, pz);
      bridgeGroup.add(post);

      if (i % 2 === 0 || i === 5) {
        const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), lanternMat);
        lamp.position.set(px, 2.08, pz);
        bridgeGroup.add(lamp);
        animParts.push(lamp);
      }
    }
  }

  // Side wooden safety rails
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(22.2, 0.18, 0.2), plankMatA);
    rail.position.set(46.5, 1.45, side * 2.95);
    bridgeGroup.add(rail);
  }

  // Welcoming timber archway at the Traders' Island entrance (x = 56.2)
  const archGroup = new THREE.Group();
  archGroup.position.set(56.2, 0.55, 0);
  for (const az of [-3.0, 3.0]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 4.6, 6), plankMatB);
    col.position.set(0, 2.3, az);
    archGroup.add(col);
  }
  const archBeam = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.65, 7.0), plankMatA);
  archBeam.position.set(0, 4.55, 0);
  archGroup.add(archBeam);
  const archGem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.42, 0),
    makeMat(0xfacc15, { roughness: 0.2, metalness: 0.7, emissive: 0xf59e0b, emissiveIntensity: 0.9 })
  );
  archGem.position.set(0, 5.2, 0);
  archGroup.add(archGem);
  animParts.push(archGem);
  bridgeGroup.add(archGroup);

  root.add(bridgeGroup);

  // =========================================================
  // 2. TRADERS' ISLAND TERRAIN & BAZAAR COURTYARD AT (76, 0)
  // =========================================================
  const islandGroup = new THREE.Group();
  islandGroup.position.set(cx, 0, cz);

  // Sandy beach shelf sloping down into ocean
  const sandBase = new THREE.Mesh(
    new THREE.CylinderGeometry(24.0, 27.5, 3.6, 20),
    makeMat(0xe2be78, { roughness: 0.88 })
  );
  sandBase.position.y = -1.42;
  islandGroup.add(sandBase);

  // Lush oasis grass plateau
  const grassPlate = new THREE.Mesh(
    new THREE.CylinderGeometry(21.4, 22.4, 0.44, 20),
    makeMat(0x2f8f5b, { roughness: 0.85 })
  );
  grassPlate.position.y = 0.26;
  islandGroup.add(grassPlate);

  // Carved sandstone central bazaar plaza (surface cleanly at y = 0.54)
  const bazaarPlaza = new THREE.Mesh(
    new THREE.CylinderGeometry(14.6, 15.4, 0.32, 16),
    makeMat(0xd6c7b2, { roughness: 0.82 })
  );
  bazaarPlaza.position.y = 0.39;
  islandGroup.add(bazaarPlaza);

  // Red & gold woven bazaar pathways leading from center to all 4 cardinal merchant zones
  const carpetMat = makeMat(0xb91c1c, { roughness: 0.86 });
  const trimMat = makeMat(0xf59e0b, { roughness: 0.65 });
  const pathNS = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.06, 18.0), carpetMat);
  pathNS.position.set(0, 0.56, 0);
  islandGroup.add(pathNS);
  const pathEW = new THREE.Mesh(new THREE.BoxGeometry(20.0, 0.06, 4.0), carpetMat);
  pathEW.position.set(-1.5, 0.56, 0);
  islandGroup.add(pathEW);
  const centerTrim = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.6, 0.08, 12), trimMat);
  centerTrim.position.set(0, 0.56, 0);
  islandGroup.add(centerTrim);

  // Central Bazaar Golden Emblem Pedestal at island center (0, 0)
  const emblemBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.45, 0.55, 8),
    makeMat(0x475569, { roughness: 0.72 })
  );
  emblemBase.position.set(0, 0.82, 0);
  islandGroup.add(emblemBase);

  const emblemGem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.45, 0),
    makeMat(0x38bdf8, { roughness: 0.15, metalness: 0.35, emissive: 0x0ea5e9, emissiveIntensity: 0.75 })
  );
  emblemGem.position.set(0, 1.55, 0);
  islandGroup.add(emblemGem);
  animParts.push(emblemGem);

  // =========================================================
  // 3. FOOD MERCHANT STALL & 3D NPC AT NORTH PLOT (0, -10.4)
  // =========================================================
  const stall = new THREE.Group();
  stall.position.set(0, 0.54, -10.4);

  const woodMat = makeMat(0x78350f, { roughness: 0.84 });
  const counter = new THREE.Mesh(new THREE.BoxGeometry(6.0, 1.18, 1.5), woodMat);
  counter.position.set(0, 0.59, 0.95);
  stall.add(counter);

  for (const px of [-2.8, 2.8]) {
    for (const pz of [-1.2, 1.45]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 3.7, 6), woodMat);
      post.position.set(px, 1.85, pz);
      stall.add(post);
    }
  }

  // Striped red & cream bazaar awning roof
  for (let i = 0; i < 5; i++) {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(1.24, 0.24, 3.5),
      makeMat(i % 2 === 0 ? 0xdc2626 : 0xfef3c7, { roughness: 0.72 })
    );
    stripe.position.set((i - 2) * 1.22, 3.72, 0.15);
    stripe.rotation.x = 0.14;
    stall.add(stripe);
  }

  // Food display props on counter (breads, berry juice, golden honey pie, star elixir)
  const breadMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.42, 0.2, 7),
    makeMat(0xd97706, { roughness: 0.75 })
  );
  breadMesh.position.set(-1.85, 1.28, 0.95);
  stall.add(breadMesh);

  const juiceJug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.26, 0.54, 7),
    makeMat(0xe11d48, { roughness: 0.25, emissive: 0xbe123c, emissiveIntensity: 0.28 })
  );
  juiceJug.position.set(-0.8, 1.44, 1.0);
  stall.add(juiceJug);

  const pieMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.36, 0.24, 8),
    makeMat(0xf59e0b, { roughness: 0.45 })
  );
  pieMesh.position.set(0.95, 1.3, 0.95);
  stall.add(pieMesh);

  const elixirBottle = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.28, 0),
    makeMat(0x22d3ee, { roughness: 0.15, emissive: 0x06b6d4, emissiveIntensity: 0.85 })
  );
  elixirBottle.position.set(1.95, 1.46, 0.95);
  stall.add(elixirBottle);
  animParts.push(elixirBottle);

  for (const lx of [-2.6, 2.6]) {
    const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.25, 0), lanternMat);
    lamp.position.set(lx, 3.18, 1.5);
    stall.add(lamp);
    animParts.push(lamp);
  }
  islandGroup.add(stall);

  // Composite 3D Food Merchant NPC behind his stall
  const merchantNpc = new THREE.Group();
  merchantNpc.position.set(0, 0.54, -10.45);

  const robe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.4, 0.58, 1.38, 8),
    makeMat(0x1d4ed8, { roughness: 0.72 })
  );
  robe.position.y = 0.72;
  merchantNpc.add(robe);

  const vest = new THREE.Mesh(
    new THREE.CylinderGeometry(0.44, 0.5, 0.68, 8),
    makeMat(0xf59e0b, { roughness: 0.55, metalness: 0.25 })
  );
  vest.position.y = 1.08;
  merchantNpc.add(vest);

  const mHead = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.37, 1),
    makeMat(0xf1c29b, { roughness: 0.74 })
  );
  mHead.position.y = 1.76;
  merchantNpc.add(mHead);

  const beard = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.36, 6),
    makeMat(0xe2e8f0, { roughness: 0.85 })
  );
  beard.position.set(0, 1.52, 0.26);
  beard.rotation.x = Math.PI;
  merchantNpc.add(beard);

  const turban = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.46, 0),
    makeMat(0xfef3c7, { roughness: 0.75 })
  );
  turban.position.set(0, 2.12, 0);
  turban.scale.set(1.12, 0.72, 1.12);
  merchantNpc.add(turban);

  const turbanGem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.13, 0),
    makeMat(0x10b981, { roughness: 0.15, emissive: 0x059669, emissiveIntensity: 0.8 })
  );
  turbanGem.position.set(0, 2.18, 0.45);
  merchantNpc.add(turbanGem);

  const eyeMat = makeMat(0x0f172a, { roughness: 0.3 });
  for (const ex of [-0.12, 0.12]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.052, 6, 6), eyeMat);
    eye.position.set(ex, 1.8, 0.33);
    merchantNpc.add(eye);
  }

  // Tall glowing golden trade beacon above Food Merchant so he is visible even from across the bridge!
  const tradeEmblem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.45, 0),
    makeMat(0xfacc15, { roughness: 0.16, metalness: 0.72, emissive: 0xf59e0b, emissiveIntensity: 0.9 })
  );
  tradeEmblem.position.set(0, 4.9, 0);
  merchantNpc.add(tradeEmblem);
  animParts.push(tradeEmblem);

  merchantNpc.traverse((c) => {
    c.userData.clickKind = 'merchant';
    if ((c as THREE.Mesh).isMesh) clickables.push(c);
  });
  stall.traverse((c) => {
    c.userData.clickKind = 'merchant';
    if ((c as THREE.Mesh).isMesh) clickables.push(c);
  });
  islandGroup.add(merchantNpc);

  // =========================================================
  // 4. RESERVED FUTURE MERCHANT PLOTS (East, South, South-East)
  // Ready for additional traders the user adds later!
  // =========================================================
  const futurePlots: Array<{ x: number; z: number; rotY: number; bannerColor: number }> = [
    { x: 11.2, z: 0, rotY: -Math.PI / 2, bannerColor: 0x38bdf8 },
    { x: 0, z: 10.8, rotY: Math.PI, bannerColor: 0xa855f7 },
    { x: 8.2, z: 8.2, rotY: -Math.PI * 0.75, bannerColor: 0x10b981 },
  ];
  const padMat = makeMat(0x94a3b8, { roughness: 0.82 });
  for (const fp of futurePlots) {
    const plot = new THREE.Group();
    plot.position.set(fp.x, 0.54, fp.z);
    plot.rotation.y = fp.rotY;

    const pad = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.16, 3.2), padMat);
    pad.position.y = 0.08;
    plot.add(pad);

    for (const px of [-2.2, 2.2]) {
      for (const pz of [-1.2, 1.2]) {
        const cornerPost = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.35, 6), woodMat);
        cornerPost.position.set(px, 0.75, pz);
        plot.add(cornerPost);
      }
    }

    // Wooden sign marker indicating an open merchant stall ready for future traders
    const signPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.8, 6), woodMat);
    signPole.position.set(0, 0.9, 0);
    plot.add(signPole);

    const signGem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      makeMat(fp.bannerColor, {
        roughness: 0.25,
        emissive: fp.bannerColor,
        emissiveIntensity: 0.55,
      })
    );
    signGem.position.set(0, 2.0, 0);
    plot.add(signGem);
    animParts.push(signGem);

    plot.traverse((c) => {
      c.userData.clickKind = 'future_merchant';
      if ((c as THREE.Mesh).isMesh) clickables.push(c);
    });
    islandGroup.add(plot);
  }

  // =========================================================
  // 5. OASIS PALM TREES RINGING TRADERS' ISLAND
  // =========================================================
  const palmPositions = [
    [-12.5, -13.5],
    [12.5, -13.5],
    [16.8, -6.8],
    [16.8, 6.8],
    [-12.5, 13.5],
    [12.5, 13.5],
    [-16.2, -7.2],
    [-16.2, 7.2],
  ];
  const trunkMat = makeMat(0x92400e, { roughness: 0.88 });
  const frondMat = makeMat(0x16a34a, { roughness: 0.8 });
  for (const [px, pz] of palmPositions) {
    const palm = new THREE.Group();
    palm.position.set(px, 0.44, pz);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 4.6, 6), trunkMat);
    trunk.position.y = 2.3;
    trunk.rotation.z = px > 0 ? -0.1 : 0.1;
    palm.add(trunk);

    for (let f = 0; f < 5; f++) {
      const a = (f / 5) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.56, 2.4, 4), frondMat);
      frond.position.set(Math.cos(a) * 0.95, 4.4, Math.sin(a) * 0.95);
      frond.rotation.z = -Math.cos(a) * 1.15;
      frond.rotation.x = Math.sin(a) * 1.15;
      palm.add(frond);
    }
    islandGroup.add(palm);
  }

  root.add(islandGroup);
  setShadows(root);

  return {
    root,
    merchantNpc,
    animParts,
    clickables,
  };
}
