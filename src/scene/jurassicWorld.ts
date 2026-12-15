import * as THREE from 'three';
import type { BiomeZoneId, Tile, TileType } from '../domain/types';

export interface TileVisualInfo {
  index: number;
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  tile: Tile;
}

export interface JurassicWorldBuild {
  group: THREE.Group;
  tileVisuals: TileVisualInfo[];
  helicopterRotor: THREE.Group;
  pteranodons: THREE.Group[];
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
  roughness = 0.7,
  metalness = 0.05,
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

/**
 * Generates a scenic winding island path with gentle elevation changes across the 5 biomes.
 */
function computePathPoint(i: number, total: number): THREE.Vector3 {
  const t = i / total;
  // Smooth multi-turn S-winding trail advancing along -Z while meandering in X
  const stepSpacing = total === 300 ? 2.55 : 2.75;
  const forward = i * stepSpacing;

  const wave1 = Math.sin(t * Math.PI * 5.0) * 28;
  const wave2 = Math.cos(t * Math.PI * 2.5) * 14;
  const x = wave1 + wave2;
  const z = -forward * 0.62 + Math.sin(t * Math.PI * 8.0) * 7;

  // Gentle hills rising into the volcano zone and leveling at the helipad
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
  const g = new THREE.Group();
  const red = makeMat(0xe62222, 0.35, 0.1, 0xff2200, 0.45);
  const gold = makeMat(0xffd24c, 0.3, 0.4);

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), red);
  body.scale.set(1, 1.15, 1);
  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.12, 10), gold);
  topCap.position.y = 0.48;
  const botCap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 10), gold);
  botCap.position.y = -0.48;
  const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.03, 0.45, 6), red);
  tassel.position.y = -0.75;

  g.add(body, topCap, botCap, tassel);
  return g;
}

function createJurassicGate(
  origin: THREE.Vector3,
  tangent: THREE.Vector3,
  lanterns: THREE.Group[]
): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(origin);
  g.lookAt(origin.clone().add(tangent));

  const stone = makeMat(0x524c44, 0.85);
  const wood = makeMat(0x6e3d1e, 0.8);
  const fire = makeMat(0xff8c1a, 0.3, 0, 0xff5500, 0.85);

  const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 7.2, 1.4), stone);
  leftPillar.position.set(-4.2, 3.6, 0);
  leftPillar.castShadow = true;

  const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 7.2, 1.4), stone);
  rightPillar.position.set(4.2, 3.6, 0);
  rightPillar.castShadow = true;

  const archBeam = new THREE.Mesh(new THREE.BoxGeometry(10.6, 1.5, 1.7), wood);
  archBeam.position.set(0, 7.3, 0);
  archBeam.castShadow = true;

  // Festive golden sign plate
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 1.2, 0.35),
    makeMat(0xd41c24, 0.4, 0.1, 0x660000, 0.2)
  );
  sign.position.set(0, 8.2, 0.8);

  // Torches
  for (const sx of [-4.2, 4.2]) {
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.0, 8), fire);
    flame.position.set(sx, 7.8, 0);
    g.add(flame);
  }

  // Lunar New Year red lanterns hanging from the Jurassic arch!
  for (const lx of [-2.4, 0, 2.4]) {
    const lantern = createRedLantern();
    lantern.position.set(lx, 5.9, 0.6);
    lanterns.push(lantern);
    g.add(lantern);
  }

  g.add(leftPillar, rightPillar, archBeam, sign);
  return g;
}

function createPalmTree(): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = makeMat(0x7c5333, 0.85);
  const leafMat = makeMat(0x2d8a4e, 0.7);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, 4.5, 7), trunkMat);
  trunk.position.y = 2.25;
  trunk.rotation.z = (Math.random() - 0.5) * 0.18;
  trunk.castShadow = true;
  g.add(trunk);

  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.6, 5), leafMat);
    frond.position.set(Math.cos(angle) * 1.1, 4.5, Math.sin(angle) * 1.1);
    frond.rotation.z = -Math.PI / 2.6;
    frond.rotation.y = -angle;
    frond.castShadow = true;
    g.add(frond);
  }

  return g;
}

function createLowPolyDino(kind: 'brachio' | 'raptor' | 'trex'): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'brachio') {
    const mat = makeMat(0x6dbb63, 0.65);
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.8, 3.6), mat);
    body.position.y = 2.6;
    body.castShadow = true;
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.85, 5.2, 0.9), mat);
    neck.position.set(0, 5.4, 1.6);
    neck.rotation.x = 0.25;
    neck.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 1.4), mat);
    head.position.set(0, 7.8, 2.3);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.65, 3.2, 6), mat);
    tail.position.set(0, 2.2, -3.0);
    tail.rotation.x = -Math.PI / 2.3;
    for (const [lx, lz] of [
      [-0.7, 1.1],
      [0.7, 1.1],
      [-0.7, -1.1],
      [0.7, -1.1],
    ]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.4, 0.55), mat);
      leg.position.set(lx, 1.2, lz);
      g.add(leg);
    }
    g.add(body, neck, head, tail);
  } else if (kind === 'raptor') {
    const mat = makeMat(0x2a8f6a, 0.6);
    const stripe = makeMat(0x164a38, 0.6);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 1.9), mat);
    body.position.y = 1.45;
    body.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.6, 1.2), stripe);
    head.position.set(0, 2.1, 1.25);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.28, 2.2, 5), mat);
    tail.position.set(0, 1.5, -1.9);
    tail.rotation.x = -Math.PI / 2;
    for (const lx of [-0.32, 0.32]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.2, 0.35), mat);
      leg.position.set(lx, 0.6, -0.1);
      g.add(leg);
    }
    g.add(body, head, tail);
  } else {
    // T-Rex
    const mat = makeMat(0xa84832, 0.65);
    const belly = makeMat(0xd99b66, 0.7);
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.4, 3.8), mat);
    body.position.y = 3.2;
    body.rotation.x = -0.15;
    body.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.6, 2.5), mat);
    head.position.set(0, 4.9, 2.4);
    head.castShadow = true;
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.45, 2.0), belly);
    jaw.position.set(0, 3.9, 2.5);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.9, 4.5, 6), mat);
    tail.position.set(0, 2.9, -3.7);
    tail.rotation.x = -Math.PI / 2.1;
    for (const lx of [-0.8, 0.8]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.8, 1.0), mat);
      leg.position.set(lx, 1.4, -0.2);
      g.add(leg);
    }
    g.add(body, head, jaw, tail);
  }
  return g;
}

function createPteranodon(): THREE.Group {
  const g = new THREE.Group();
  const mat = makeMat(0xd97d3a, 0.6);
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.6, 5), mat);
  body.rotation.x = Math.PI / 2;
  const wingGeo = new THREE.BoxGeometry(2.6, 0.08, 0.85);
  const lw = new THREE.Mesh(wingGeo, mat);
  lw.position.set(-1.3, 0.1, 0);
  lw.rotation.z = 0.2;
  const rw = new THREE.Mesh(wingGeo, mat);
  rw.position.set(1.3, 0.1, 0);
  rw.rotation.z = -0.2;
  g.add(body, lw, rw);
  return g;
}

function createVolcano(pos: THREE.Vector3): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(pos);
  const rock = makeMat(0x3a2e2e, 0.9);
  const lava = makeMat(0xff4e11, 0.3, 0, 0xff3b00, 1.2);

  const cone = new THREE.Mesh(new THREE.ConeGeometry(16, 22, 10, 1, true), rock);
  cone.position.y = 11;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 6.2, 4, 10), rock);
  rim.position.y = 20;
  const magma = new THREE.Mesh(new THREE.CircleGeometry(4.2, 12), lava);
  magma.rotation.x = -Math.PI / 2;
  magma.position.y = 21.8;

  g.add(cone, rim, magma);
  return g;
}

function createHelipadAndChopper(pos: THREE.Vector3): {
  group: THREE.Group;
  rotor: THREE.Group;
} {
  const g = new THREE.Group();
  g.position.copy(pos);

  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(5.8, 6.2, 0.6, 24),
    makeMat(0x4b5563, 0.75)
  );
  pad.position.y = -0.25;
  pad.receiveShadow = true;

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(4.4, 4.9, 28),
    new THREE.MeshBasicMaterial({ color: 0xffd700, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;

  // Yellow "H" marking
  const hMat = new THREE.MeshBasicMaterial({ color: 0xffd700 });
  const hL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 3.2), hMat);
  hL.position.set(-1.1, 0.08, 0);
  const hR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 3.2), hMat);
  hR.position.set(1.1, 0.08, 0);
  const hM = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, 0.45), hMat);
  hM.position.set(0, 0.08, 0);

  // Rescue Helicopter parked slightly behind finish center
  const chopper = new THREE.Group();
  chopper.position.set(0, 1.4, -3.2);
  const hull = new THREE.Mesh(
    new THREE.SphereGeometry(1.4, 12, 10),
    makeMat(0x2563eb, 0.4, 0.2)
  );
  hull.scale.set(1.0, 0.85, 1.45);
  hull.castShadow = true;
  const tailBoom = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.3, 3.2, 8),
    makeMat(0xf59e0b, 0.4)
  );
  tailBoom.rotation.x = Math.PI / 2;
  tailBoom.position.set(0, 0.15, -2.5);

  const rotor = new THREE.Group();
  rotor.position.set(0, 1.35, 0);
  const bladeMat = makeMat(0x1f2937, 0.5);
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.08, 0.28), bladeMat);
  const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 5.2), bladeMat);
  rotor.add(b1, b2);

  chopper.add(hull, tailBoom, rotor);
  g.add(pad, ring, hL, hR, hM, chopper);

  return { group: g, rotor };
}

export function buildJurassicWorld(tiles: Tile[]): JurassicWorldBuild {
  const group = new THREE.Group();
  const total = tiles.length - 1;
  const points = tiles.map((_, i) => computePathPoint(i, total));
  const tileVisuals: TileVisualInfo[] = [];
  const lanterns: THREE.Group[] = [];
  const pteranodons: THREE.Group[] = [];

  // Compute bounds for overview camera & island ground plane
  const box = new THREE.Box3();
  points.forEach((p) => box.expandByPoint(p));
  const centerPoint = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const boundingRadius = Math.max(size.x, size.z) * 0.55;

  // Ocean water plane
  const ocean = new THREE.Mesh(
    new THREE.CircleGeometry(boundingRadius * 2.2, 48),
    makeMat(0x16697a, 0.35, 0.15)
  );
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(centerPoint.x, -1.8, centerPoint.z);
  group.add(ocean);

  // Island base terrain slab
  const island = new THREE.Mesh(
    new THREE.CylinderGeometry(boundingRadius * 1.25, boundingRadius * 1.38, 2.2, 32),
    makeMat(0x3a7d44, 0.9)
  );
  island.position.set(centerPoint.x, -1.2, centerPoint.z);
  island.receiveShadow = true;
  group.add(island);

  // Shared geometries for instanced-feel speed
  const tileGeo = new THREE.CylinderGeometry(1.12, 1.22, 0.36, 8);
  const specialRingGeo = new THREE.TorusGeometry(1.06, 0.09, 6, 16);

  // Build every tile
  for (let i = 0; i <= total; i++) {
    const pos = points[i];
    const nextPos = points[Math.min(total, i + 1)];
    const prevPos = points[Math.max(0, i - 1)];
    const tangent = nextPos.clone().sub(prevPos).normalize();
    const tile = tiles[i];

    tileVisuals.push({ index: i, position: pos, tangent, tile });

    const baseColor =
      tile.type === 'normal' ? BIOME_NORMAL_TILE_COLORS[tile.biome] : TILE_COLORS[tile.type];
    const tileMat = makeMat(baseColor, 0.65);
    const tileMesh = new THREE.Mesh(tileGeo, tileMat);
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

    // Scatter scenic props alongside the track without blocking the path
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
          new THREE.DodecahedronGeometry(1.2 + (i % 3) * 0.5, 0),
          makeMat(0x3b2f2f, 0.9)
        );
        rock.position.copy(propPos);
        rock.position.y += 0.6;
        group.add(rock);
      }
    }

    // Place signature dinosaurs in their biome zones!
    if (i === Math.floor(total * 0.22) || i === Math.floor(total * 0.34)) {
      const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
      const dino = createLowPolyDino('brachio');
      dino.position.copy(pos).addScaledVector(normal, i % 2 === 0 ? 7.5 : -7.5);
      dino.lookAt(pos);
      group.add(dino);
    } else if (i === Math.floor(total * 0.52) || i === Math.floor(total * 0.64)) {
      const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
      const dino = createLowPolyDino('raptor');
      dino.position.copy(pos).addScaledVector(normal, i % 2 === 0 ? 5.5 : -5.5);
      dino.lookAt(pos);
      group.add(dino);
    } else if (i === Math.floor(total * 0.82)) {
      const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
      const trex = createLowPolyDino('trex');
      trex.position.copy(pos).addScaledVector(normal, 8.2);
      trex.lookAt(pos);
      group.add(trex);
    }
  }

  // Landmark 1: Jurassic Park Gate + Lunar New Year Lanterns at Start
  const gate = createJurassicGate(points[0], tileVisuals[0].tangent, lanterns);
  group.add(gate);

  // Landmark 2: Dramatic Volcano beside Zone 4
  const volcanoIdx = Math.floor(total * 0.84);
  const volcanoPos = points[volcanoIdx].clone().add(new THREE.Vector3(-22, -1.5, -8));
  group.add(createVolcano(volcanoPos));

  // Circling Pteranodons above the island
  for (let p = 0; p < 3; p++) {
    const bird = createPteranodon();
    bird.userData = {
      orbitCenter: points[Math.floor(total * (0.28 + p * 0.26))].clone(),
      radius: 14 + p * 4,
      speed: 0.45 + p * 0.12,
      phase: p * 2.1,
      height: 12 + p * 2.5,
    };
    pteranodons.push(bird);
    group.add(bird);
  }

  // Landmark 3: Finish Helipad & Rescue Helicopter
  const finishInfo = createHelipadAndChopper(points[total]);
  group.add(finishInfo.group);

  return {
    group,
    tileVisuals,
    helicopterRotor: finishInfo.rotor,
    pteranodons,
    lanterns,
    centerPoint,
    boundingRadius,
  };
}
