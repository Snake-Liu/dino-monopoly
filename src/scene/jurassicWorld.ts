import * as THREE from 'three';
import type { BiomeZoneId, Tile, TileType } from '../domain/types';

export interface TileVisualInfo {
  index: number;
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  tile: Tile;
}

export interface AnimatedDino {
  group: THREE.Group;
  head: THREE.Object3D;
  phase: number;
}

export interface AnimatedPteranodon {
  group: THREE.Group;
  leftWing: THREE.Object3D;
  rightWing: THREE.Object3D;
  orbitCenter: THREE.Vector3;
  radius: number;
  speed: number;
  phase: number;
  height: number;
}

export interface JurassicWorldBuild {
  group: THREE.Group;
  tileVisuals: TileVisualInfo[];
  helicopterRotor: THREE.Group;
  pteranodons: AnimatedPteranodon[];
  dinos: AnimatedDino[];
  lanterns: THREE.Group[];
  centerPoint: THREE.Vector3;
  boundingRadius: number;
}

const TILE_COLORS: Record<TileType, number> = {
  normal: 0xe9e4d4,
  chance: 0xffc83d,
  fate: 0xb95cff,
  boost: 0x2de1a2,
  mud: 0x6c4a32,
  shortcut: 0xff7b29,
};

const BIOME_NORMAL_TILE_COLORS: Record<BiomeZoneId, number> = {
  gate: 0xe8dcc2,
  meadow: 0xd8f0b8,
  jungle: 0x8ec99c,
  volcano: 0x6f5b5b,
  helipad: 0xb9c7d4,
};

function makeMat(
  color: number,
  roughness = 0.55,
  metalness = 0.04,
  emissive = 0x000000,
  emissiveIntensity = 0
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive,
    emissiveIntensity,
  });
}

function makeSmoothMat(color: number, roughness = 0.42, clearcoat = 0.18): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    metalness: 0.02,
    clearcoat,
    clearcoatRoughness: 0.45,
  });
}

function computePathPoint(i: number, total: number): THREE.Vector3 {
  const t = i / total;
  const stepSpacing = total === 300 ? 2.55 : 2.75;
  const forward = i * stepSpacing;

  const wave1 = Math.sin(t * Math.PI * 5.0) * 28;
  const wave2 = Math.cos(t * Math.PI * 2.5) * 14;
  const x = wave1 + wave2;
  const z = -forward * 0.62 + Math.sin(t * Math.PI * 8.0) * 7;

  let y = Math.sin(t * Math.PI * 6) * 0.9 + 0.5;
  if (t > 0.65 && t < 0.94) {
    const v = (t - 0.65) / 0.29;
    y += Math.sin(v * Math.PI) * 5.5;
  } else if (t >= 0.94) {
    y = 2.6;
  }

  return new THREE.Vector3(x, y, z);
}

function createRedLantern(): THREE.Group {
  const lantern = new THREE.Group();
  const red = makeMat(0xe62222, 0.3, 0.1, 0xff2200, 0.45);
  const gold = makeMat(0xffd24c, 0.28, 0.45);

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 18), red);
  body.scale.set(1, 1.15, 1);
  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.12, 20), gold);
  topCap.position.y = 0.48;
  const botCap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 20), gold);
  botCap.position.y = -0.48;
  const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.03, 0.45, 12), red);
  tassel.position.y = -0.75;

  lantern.add(body, topCap, botCap, tassel);
  return lantern;
}

function createJurassicGate(
  origin: THREE.Vector3,
  tangent: THREE.Vector3,
  lanterns: THREE.Group[]
): THREE.Group {
  const gate = new THREE.Group();
  gate.position.copy(origin);
  gate.lookAt(origin.clone().add(tangent));

  const stone = makeMat(0x5a534a, 0.8);
  const wood = makeMat(0x754222, 0.72);
  const fire = makeMat(0xff8c1a, 0.25, 0, 0xff5500, 0.95);

  const leftPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.92, 7.2, 20), stone);
  leftPillar.position.set(-4.2, 3.6, 0);
  leftPillar.castShadow = true;

  const rightPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.92, 7.2, 20), stone);
  rightPillar.position.set(4.2, 3.6, 0);
  rightPillar.castShadow = true;

  const archBeam = new THREE.Mesh(new THREE.CapsuleGeometry(0.78, 9.2, 12, 20), wood);
  archBeam.rotation.z = Math.PI / 2;
  archBeam.position.set(0, 7.3, 0);
  archBeam.castShadow = true;

  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 1.2, 0.35),
    makeMat(0xd41c24, 0.35, 0.12, 0x660000, 0.22)
  );
  sign.position.set(0, 8.2, 0.75);

  for (const sx of [-4.2, 4.2]) {
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 14), fire);
    flame.scale.set(0.85, 1.4, 0.85);
    flame.position.set(sx, 7.9, 0);
    gate.add(flame);
  }

  for (const lx of [-2.4, 0, 2.4]) {
    const lantern = createRedLantern();
    lantern.position.set(lx, 5.9, 0.6);
    lanterns.push(lantern);
    gate.add(lantern);
  }

  gate.add(leftPillar, rightPillar, archBeam, sign);
  return gate;
}

function createPalmTree(): THREE.Group {
  const tree = new THREE.Group();
  const trunkMat = makeMat(0x7c5333, 0.82);
  const leafMat = makeSmoothMat(0x2e9453, 0.55, 0.1);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.4, 4.6, 14), trunkMat);
  trunk.position.y = 2.3;
  trunk.rotation.z = (Math.random() - 0.5) * 0.16;
  trunk.castShadow = true;
  tree.add(trunk);

  const frondGeo = new THREE.SphereGeometry(0.75, 14, 10);
  frondGeo.scale(1.9, 0.22, 0.62);
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2;
    const frond = new THREE.Mesh(frondGeo, leafMat);
    frond.position.set(Math.cos(angle) * 1.25, 4.55, Math.sin(angle) * 1.25);
    frond.rotation.y = -angle;
    frond.rotation.z = -0.32;
    frond.castShadow = true;
    tree.add(frond);
  }

  return tree;
}

function addDinoEyes(
  head: THREE.Group,
  x: number,
  y: number,
  z: number,
  irisColor = 0xffd166,
  radius = 0.14
): void {
  const irisMat = makeSmoothMat(irisColor, 0.2, 0.6);
  const pupilMat = makeSmoothMat(0x111111, 0.1, 0.8);
  const irisGeo = new THREE.SphereGeometry(radius, 14, 12);
  const pupilGeo = new THREE.SphereGeometry(radius * 0.55, 10, 10);

  for (const side of [-1, 1]) {
    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.position.set(side * x, y, z);
    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(side * (x + radius * 0.45), y, z + radius * 0.55);
    head.add(iris, pupil);
  }
}

function createSmoothDino(
  kind: 'brachio' | 'triceratops' | 'raptor' | 'trex',
  phase: number
): AnimatedDino {
  const dino = new THREE.Group();
  const headPivot = new THREE.Group();

  if (kind === 'brachio') {
    const bodyMat = makeSmoothMat(0x6ec468, 0.42, 0.2);
    const bellyMat = makeSmoothMat(0xb6e89e, 0.5, 0.1);

    // Smooth plump torso + belly
    const torso = new THREE.Mesh(new THREE.SphereGeometry(1.65, 28, 22), bodyMat);
    torso.scale.set(0.92, 0.85, 1.45);
    torso.position.set(0, 2.7, 0);
    torso.castShadow = true;

    const belly = new THREE.Mesh(new THREE.SphereGeometry(1.3, 24, 18), bellyMat);
    belly.scale.set(0.85, 0.65, 1.35);
    belly.position.set(0, 2.25, 0.1);

    // Graceful curved multi-segment neck
    const neck = new THREE.Mesh(new THREE.CapsuleGeometry(0.52, 4.6, 14, 20), bodyMat);
    neck.position.set(0, 5.2, 1.85);
    neck.rotation.x = 0.28;
    neck.castShadow = true;

    // Sculpted crest head
    headPivot.position.set(0, 7.6, 2.65);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.66, 24, 18), bodyMat);
    skull.scale.set(0.9, 0.85, 1.35);
    const crest = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 14), bodyMat);
    crest.position.set(0, 0.42, -0.05);
    addDinoEyes(headPivot, 0.46, 0.16, 0.35, 0x222222, 0.12);
    headPivot.add(skull, crest);

    // Smooth tapered tail
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.78, 4.2, 20), bodyMat);
    tail.position.set(0, 2.2, -3.5);
    tail.rotation.x = -Math.PI / 2.25;
    tail.castShadow = true;

    const legGeo = new THREE.CapsuleGeometry(0.38, 1.85, 10, 16);
    for (const [lx, lz] of [
      [-0.85, 1.15],
      [0.85, 1.15],
      [-0.85, -1.15],
      [0.85, -1.15],
    ]) {
      const leg = new THREE.Mesh(legGeo, bodyMat);
      leg.position.set(lx, 1.2, lz);
      leg.castShadow = true;
      dino.add(leg);
    }
    dino.add(torso, belly, neck, tail, headPivot);
  } else if (kind === 'triceratops') {
    const bodyMat = makeSmoothMat(0x52a88c, 0.44, 0.18);
    const frillMat = makeSmoothMat(0x3b826d, 0.42, 0.2);
    const hornMat = makeSmoothMat(0xfef3c7, 0.3, 0.35);

    const torso = new THREE.Mesh(new THREE.SphereGeometry(1.45, 28, 22), bodyMat);
    torso.scale.set(1.0, 0.82, 1.4);
    torso.position.set(0, 1.75, 0);
    torso.castShadow = true;

    headPivot.position.set(0, 2.0, 2.1);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.88, 24, 20), bodyMat);
    skull.scale.set(0.95, 0.85, 1.35);
    const frill = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.15, 0.28, 24), frillMat);
    frill.rotation.x = Math.PI / 2.6;
    frill.position.set(0, 0.55, -0.45);
    frill.castShadow = true;

    // 3 smooth ivory horns
    const bigHornGeo = new THREE.ConeGeometry(0.16, 1.25, 16);
    for (const sx of [-0.48, 0.48]) {
      const horn = new THREE.Mesh(bigHornGeo, hornMat);
      horn.position.set(sx, 0.42, 0.72);
      horn.rotation.x = 1.15;
      headPivot.add(horn);
    }
    const noseHorn = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.65, 16), hornMat);
    noseHorn.position.set(0, 0.18, 1.18);
    noseHorn.rotation.x = 0.7;

    addDinoEyes(headPivot, 0.64, 0.15, 0.35, 0x222222, 0.12);
    headPivot.add(skull, frill, noseHorn);

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.65, 2.8, 18), bodyMat);
    tail.position.set(0, 1.5, -2.7);
    tail.rotation.x = -Math.PI / 2.2;

    const legGeo = new THREE.CapsuleGeometry(0.35, 1.0, 10, 16);
    for (const [lx, lz] of [
      [-0.85, 0.95],
      [0.85, 0.95],
      [-0.85, -0.95],
      [0.85, -0.95],
    ]) {
      const leg = new THREE.Mesh(legGeo, bodyMat);
      leg.position.set(lx, 0.85, lz);
      leg.castShadow = true;
      dino.add(leg);
    }
    dino.add(torso, tail, headPivot);
  } else if (kind === 'raptor') {
    const bodyMat = makeSmoothMat(0x2d9b72, 0.4, 0.22);
    const stripeMat = makeSmoothMat(0x16523d, 0.42, 0.2);

    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.72, 24, 18), bodyMat);
    torso.scale.set(0.85, 0.82, 1.55);
    torso.position.set(0, 1.55, 0);
    torso.castShadow = true;

    const neck = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.75, 10, 16), bodyMat);
    neck.position.set(0, 2.0, 0.92);
    neck.rotation.x = 0.55;

    headPivot.position.set(0, 2.38, 1.38);
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.45, 22, 18), stripeMat);
    snout.scale.set(0.8, 0.75, 1.48);
    addDinoEyes(headPivot, 0.28, 0.1, 0.16, 0xfbbf24, 0.09);
    headPivot.add(snout);

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.34, 2.8, 18), bodyMat);
    tail.position.set(0, 1.55, -2.15);
    tail.rotation.x = -Math.PI / 2;

    const legGeo = new THREE.CapsuleGeometry(0.2, 0.95, 10, 16);
    for (const lx of [-0.36, 0.36]) {
      const leg = new THREE.Mesh(legGeo, bodyMat);
      leg.position.set(lx, 0.72, -0.1);
      leg.castShadow = true;
      dino.add(leg);
    }
    dino.add(torso, neck, tail, headPivot);
  } else {
    // Smooth Sculpted T-Rex!
    const bodyMat = makeSmoothMat(0xb84a33, 0.42, 0.22);
    const bellyMat = makeSmoothMat(0xe7b685, 0.5, 0.12);
    const toothMat = makeSmoothMat(0xffffff, 0.2, 0.4);

    const torso = new THREE.Mesh(new THREE.SphereGeometry(1.55, 30, 24), bodyMat);
    torso.scale.set(0.95, 1.05, 1.48);
    torso.position.set(0, 3.3, 0);
    torso.rotation.x = -0.2;
    torso.castShadow = true;

    const belly = new THREE.Mesh(new THREE.SphereGeometry(1.18, 24, 18), bellyMat);
    belly.scale.set(0.85, 0.9, 1.32);
    belly.position.set(0, 2.95, 0.35);

    // Tiny adorable T-Rex arms
    const armGeo = new THREE.CapsuleGeometry(0.16, 0.45, 8, 12);
    for (const sx of [-0.95, 0.95]) {
      const arm = new THREE.Mesh(armGeo, bodyMat);
      arm.position.set(sx, 3.3, 1.45);
      arm.rotation.x = 0.85;
      dino.add(arm);
    }

    headPivot.position.set(0, 4.95, 2.25);
    const upperJaw = new THREE.Mesh(new THREE.SphereGeometry(1.05, 28, 22), bodyMat);
    upperJaw.scale.set(0.95, 0.8, 1.45);
    upperJaw.castShadow = true;

    const lowerJaw = new THREE.Mesh(new THREE.SphereGeometry(0.85, 22, 16), bellyMat);
    lowerJaw.scale.set(0.88, 0.45, 1.25);
    lowerJaw.position.set(0, -0.62, 0.15);

    // Cute white teeth row
    const toothGeo = new THREE.ConeGeometry(0.1, 0.28, 10);
    for (let i = -2; i <= 2; i++) {
      const tooth = new THREE.Mesh(toothGeo, toothMat);
      tooth.position.set(i * 0.28, -0.45, 1.15 - Math.abs(i) * 0.15);
      tooth.rotation.x = Math.PI;
      headPivot.add(tooth);
    }

    addDinoEyes(headPivot, 0.78, 0.25, 0.42, 0xfbbf24, 0.18);
    headPivot.add(upperJaw, lowerJaw);

    const tail = new THREE.Mesh(new THREE.ConeGeometry(1.02, 5.2, 22), bodyMat);
    tail.position.set(0, 2.85, -3.9);
    tail.rotation.x = -Math.PI / 2.15;
    tail.castShadow = true;

    const legGeo = new THREE.CapsuleGeometry(0.52, 1.9, 12, 18);
    for (const lx of [-0.88, 0.88]) {
      const leg = new THREE.Mesh(legGeo, bodyMat);
      leg.position.set(lx, 1.45, -0.15);
      leg.castShadow = true;
      dino.add(leg);
    }
    dino.add(torso, belly, tail, headPivot);
  }

  return { group: dino, head: headPivot, phase };
}

function createFlappingPteranodon(
  orbitCenter: THREE.Vector3,
  radius: number,
  speed: number,
  phase: number,
  height: number
): AnimatedPteranodon {
  const bird = new THREE.Group();
  const mat = makeSmoothMat(0xe0823d, 0.42, 0.2);

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.1, 10, 16), mat);
  body.rotation.x = Math.PI / 2;

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.95, 12), mat);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.05, 1.05);

  const leftWing = new THREE.Group();
  const wingGeo = new THREE.SphereGeometry(1.15, 16, 12);
  wingGeo.scale(1.45, 0.08, 0.55);
  const lwMesh = new THREE.Mesh(wingGeo, mat);
  lwMesh.position.set(-1.35, 0, 0);
  leftWing.add(lwMesh);

  const rightWing = new THREE.Group();
  const rwMesh = new THREE.Mesh(wingGeo, mat);
  rwMesh.position.set(1.35, 0, 0);
  rightWing.add(rwMesh);

  bird.add(body, beak, leftWing, rightWing);
  return { group: bird, leftWing, rightWing, orbitCenter, radius, speed, phase, height };
}

function createVolcano(pos: THREE.Vector3): THREE.Group {
  const volcano = new THREE.Group();
  volcano.position.copy(pos);
  const rock = makeMat(0x3c3030, 0.85);
  const lava = makeMat(0xff4e11, 0.25, 0, 0xff3b00, 1.35);

  const cone = new THREE.Mesh(new THREE.ConeGeometry(16, 22, 28, 1, true), rock);
  cone.position.y = 11;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 6.2, 4, 24), rock);
  rim.position.y = 20;
  const magma = new THREE.Mesh(new THREE.CircleGeometry(4.2, 24), lava);
  magma.rotation.x = -Math.PI / 2;
  magma.position.y = 21.8;

  volcano.add(cone, rim, magma);
  return volcano;
}

function createFluffyCloud(pos: THREE.Vector3): THREE.Group {
  const cloud = new THREE.Group();
  cloud.position.copy(pos);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  const puffs: Array<[number, number, number, number]> = [
    [0, 0, 0, 2.4],
    [-2.0, -0.3, 0.3, 1.8],
    [2.1, -0.25, -0.2, 1.9],
    [0.6, 0.6, 0.4, 1.7],
  ];
  for (const [x, y, z, r] of puffs) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat);
    puff.position.set(x, y, z);
    cloud.add(puff);
  }
  return cloud;
}

function createHelipadAndChopper(pos: THREE.Vector3): {
  group: THREE.Group;
  rotor: THREE.Group;
} {
  const finishGroup = new THREE.Group();
  finishGroup.position.copy(pos);

  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(5.8, 6.3, 0.6, 40),
    makeMat(0x4b5563, 0.7)
  );
  pad.position.y = -0.25;
  pad.receiveShadow = true;

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(4.4, 4.9, 44),
    new THREE.MeshBasicMaterial({ color: 0xffd700, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;

  const hMat = new THREE.MeshBasicMaterial({ color: 0xffd700 });
  const hLeft = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 3.2), hMat);
  hLeft.position.set(-1.1, 0.08, 0);
  const hRight = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 3.2), hMat);
  hRight.position.set(1.1, 0.08, 0);
  const hMid = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, 0.45), hMat);
  hMid.position.set(0, 0.08, 0);

  const chopper = new THREE.Group();
  chopper.position.set(0, 1.4, -3.2);
  const hull = new THREE.Mesh(
    new THREE.SphereGeometry(1.4, 28, 22),
    makeSmoothMat(0x2563eb, 0.3, 0.45)
  );
  hull.scale.set(1.0, 0.85, 1.45);
  hull.castShadow = true;
  const tailBoom = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.3, 3.2, 16),
    makeSmoothMat(0xf59e0b, 0.35, 0.35)
  );
  tailBoom.rotation.x = Math.PI / 2;
  tailBoom.position.set(0, 0.15, -2.5);

  const rotor = new THREE.Group();
  rotor.position.set(0, 1.35, 0);
  const bladeMat = makeMat(0x1f2937, 0.45);
  const blade1 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.08, 0.28), bladeMat);
  const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 5.2), bladeMat);
  rotor.add(blade1, blade2);

  chopper.add(hull, tailBoom, rotor);
  finishGroup.add(pad, ring, hLeft, hRight, hMid, chopper);

  return { group: finishGroup, rotor };
}

export function buildJurassicWorld(tiles: Tile[]): JurassicWorldBuild {
  const group = new THREE.Group();
  const total = tiles.length - 1;
  const points = tiles.map((_, i) => computePathPoint(i, total));
  const tileVisuals: TileVisualInfo[] = [];
  const lanterns: THREE.Group[] = [];
  const pteranodons: AnimatedPteranodon[] = [];
  const dinos: AnimatedDino[] = [];

  const box = new THREE.Box3();
  points.forEach((p) => box.expandByPoint(p));
  const centerPoint = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const boundingRadius = Math.max(size.x, size.z) * 0.55;

  // Smooth ocean & island base
  const ocean = new THREE.Mesh(
    new THREE.CircleGeometry(boundingRadius * 2.2, 64),
    makeSmoothMat(0x1a7a8f, 0.28, 0.4)
  );
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(centerPoint.x, -1.8, centerPoint.z);
  group.add(ocean);

  const island = new THREE.Mesh(
    new THREE.CylinderGeometry(boundingRadius * 1.25, boundingRadius * 1.38, 2.2, 48),
    makeMat(0x3f8a4b, 0.85)
  );
  island.position.set(centerPoint.x, -1.2, centerPoint.z);
  island.receiveShadow = true;
  group.add(island);

  // Smooth rounded stepping-stone tiles (24 segments)
  const tileGeo = new THREE.CylinderGeometry(1.14, 1.24, 0.36, 24);
  const specialRingGeo = new THREE.TorusGeometry(1.08, 0.085, 10, 28);

  const dinoPlacements: Array<{ ratio: number; kind: 'brachio' | 'triceratops' | 'raptor' | 'trex'; offset: number }> = [
    { ratio: 0.18, kind: 'brachio', offset: 7.8 },
    { ratio: 0.28, kind: 'triceratops', offset: -6.8 },
    { ratio: 0.37, kind: 'brachio', offset: -7.5 },
    { ratio: 0.5, kind: 'raptor', offset: 5.5 },
    { ratio: 0.62, kind: 'raptor', offset: -5.5 },
    { ratio: 0.81, kind: 'trex', offset: 8.2 },
  ];
  const dinoByIndex = new Map(
    dinoPlacements.map((d, idx) => [Math.floor(total * d.ratio), { ...d, phase: idx * 1.3 }])
  );

  for (let i = 0; i <= total; i++) {
    const pos = points[i];
    const nextPos = points[Math.min(total, i + 1)];
    const prevPos = points[Math.max(0, i - 1)];
    const tangent = nextPos.clone().sub(prevPos).normalize();
    const tile = tiles[i];

    tileVisuals.push({ index: i, position: pos, tangent, tile });

    const baseColor =
      tile.type === 'normal' ? BIOME_NORMAL_TILE_COLORS[tile.biome] : TILE_COLORS[tile.type];
    const tileMesh = new THREE.Mesh(tileGeo, makeSmoothMat(baseColor, 0.55, 0.12));
    tileMesh.position.set(pos.x, pos.y - 0.18, pos.z);
    tileMesh.receiveShadow = true;
    tileMesh.castShadow = true;
    group.add(tileMesh);

    if (tile.type !== 'normal') {
      const glowRing = new THREE.Mesh(
        specialRingGeo,
        new THREE.MeshBasicMaterial({ color: TILE_COLORS[tile.type] })
      );
      glowRing.rotation.x = Math.PI / 2;
      glowRing.position.set(pos.x, pos.y + 0.04, pos.z);
      group.add(glowRing);
    }

    if (i > 2 && i < total - 3 && i % 6 === 0) {
      const side = (i / 6) % 2 === 0 ? 1 : -1;
      const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
      const propPos = pos.clone().addScaledVector(normal, side * (4.6 + (i % 4)));
      propPos.y = Math.max(-0.1, pos.y - 0.5);

      if (tile.biome === 'meadow' || tile.biome === 'jungle' || tile.biome === 'gate') {
        const palm = createPalmTree();
        palm.position.copy(propPos);
        palm.scale.setScalar(0.85 + (i % 5) * 0.1);
        group.add(palm);
      } else if (tile.biome === 'volcano') {
        const rock = new THREE.Mesh(
          new THREE.SphereGeometry(1.1 + (i % 3) * 0.45, 14, 10),
          makeMat(0x3b2f2f, 0.88)
        );
        rock.scale.set(1.2, 0.85, 1.1);
        rock.position.copy(propPos);
        rock.position.y += 0.5;
        group.add(rock);
      }
    }

    const dinoSpec = dinoByIndex.get(i);
    if (dinoSpec) {
      const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
      const animated = createSmoothDino(dinoSpec.kind, dinoSpec.phase);
      animated.group.position.copy(pos).addScaledVector(normal, dinoSpec.offset);
      animated.group.lookAt(pos);
      dinos.push(animated);
      group.add(animated.group);
    }
  }

  // Fluffy clouds floating across the Jurassic sky
  for (let c = 0; c < 8; c++) {
    const pt = points[Math.floor((c / 8) * total)];
    const cloud = createFluffyCloud(
      new THREE.Vector3(pt.x + (c % 2 === 0 ? 22 : -22), 22 + (c % 3) * 4, pt.z)
    );
    group.add(cloud);
  }

  // Landmark 1: Jurassic Park Gate + Lunar New Year Lanterns at Start
  const gate = createJurassicGate(points[0], tileVisuals[0].tangent, lanterns);
  group.add(gate);

  // Landmark 2: Dramatic Volcano beside Zone 4
  const volcanoIdx = Math.floor(total * 0.84);
  const volcanoPos = points[volcanoIdx].clone().add(new THREE.Vector3(-22, -1.5, -8));
  group.add(createVolcano(volcanoPos));

  // Flapping Pteranodons circling overhead
  for (let p = 0; p < 3; p++) {
    const bird = createFlappingPteranodon(
      points[Math.floor(total * (0.28 + p * 0.26))].clone(),
      14 + p * 4,
      0.38 + p * 0.1,
      p * 2.1,
      12 + p * 2.5
    );
    pteranodons.push(bird);
    group.add(bird.group);
  }

  // Landmark 3: Finish Helipad & Rescue Helicopter
  const finishInfo = createHelipadAndChopper(points[total]);
  group.add(finishInfo.group);

  return {
    group,
    tileVisuals,
    helicopterRotor: finishInfo.rotor,
    pteranodons,
    dinos,
    lanterns,
    centerPoint,
    boundingRadius,
  };
}
