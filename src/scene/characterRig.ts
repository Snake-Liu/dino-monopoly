import * as THREE from 'three';
import { CHARACTER_MAP } from '../domain/characters';
import type { CharacterId } from '../domain/types';

export type CharacterMood = 'idle' | 'cheer' | 'stun';

/**
 * Unified interface for character 3D rigs (ADR 0002).
 * Procedural smooth vinyl-style builders and future .glb/.gltf loaders both implement this contract.
 */
export interface CharacterRig {
  characterId: CharacterId;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  setActiveHighlight(active: boolean): void;
  setMood(mood: CharacterMood): void;
  updateIdle(elapsed: number, isActive: boolean): void;
}

function makeVinylMat(
  color: number,
  roughness = 0.36,
  clearcoat = 0.28
): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    metalness: 0.02,
    clearcoat,
    clearcoatRoughness: 0.35,
  });
}

function addCuteLimbs(
  bodyGroup: THREE.Group,
  armMat: THREE.Material,
  footMat: THREE.Material,
  armY = 0.45,
  armX = 0.36
): void {
  const armGeo = new THREE.CapsuleGeometry(0.085, 0.14, 10, 16);
  const leftArm = new THREE.Mesh(armGeo, armMat);
  leftArm.position.set(-armX, armY, 0.06);
  leftArm.rotation.z = 0.55;
  leftArm.castShadow = true;

  const rightArm = new THREE.Mesh(armGeo, armMat);
  rightArm.position.set(armX, armY, 0.06);
  rightArm.rotation.z = -0.55;
  rightArm.castShadow = true;

  const footGeo = new THREE.SphereGeometry(0.125, 20, 16);
  footGeo.scale(1.0, 0.72, 1.3);
  const leftFoot = new THREE.Mesh(footGeo, footMat);
  leftFoot.position.set(-0.17, 0.09, 0.08);
  leftFoot.castShadow = true;

  const rightFoot = new THREE.Mesh(footGeo, footMat);
  rightFoot.position.set(0.17, 0.09, 0.08);
  rightFoot.castShadow = true;

  bodyGroup.add(leftArm, rightArm, leftFoot, rightFoot);
}

function addEyesAndCheeks(
  headGroup: THREE.Group,
  options: {
    eyeColor?: number;
    eyeY?: number;
    eyeZ?: number;
    eyeSpacing?: number;
    cheekColor?: number;
    noseColor?: number;
  } = {}
): void {
  const eyeMat = makeVinylMat(options.eyeColor ?? 0x1a1a22, 0.12, 0.85);
  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const eyeGeo = new THREE.SphereGeometry(0.068, 18, 16);
  const dotGeo = new THREE.SphereGeometry(0.022, 10, 10);
  const eyeY = options.eyeY ?? 0.02;
  const eyeZ = options.eyeZ ?? 0.43;
  const spacing = options.eyeSpacing ?? 0.19;

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(side * spacing, eyeY, eyeZ);
    eye.scale.set(0.95, 1.12, 0.75);

    const catchlight = new THREE.Mesh(dotGeo, catchlightMat);
    catchlight.position.set(side * spacing - 0.02, eyeY + 0.028, eyeZ + 0.048);
    headGroup.add(eye, catchlight);
  }

  if (options.cheekColor !== undefined) {
    const cheekMat = makeVinylMat(options.cheekColor, 0.6, 0.1);
    const cheekGeo = new THREE.SphereGeometry(0.075, 16, 14);
    cheekGeo.scale(1.3, 0.72, 0.4);
    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(cheekGeo, cheekMat);
      cheek.position.set(side * (spacing + 0.11), eyeY - 0.09, eyeZ - 0.02);
      headGroup.add(cheek);
    }
  }

  if (options.noseColor !== undefined) {
    const noseMat = makeVinylMat(options.noseColor, 0.28, 0.4);
    const noseGeo = new THREE.SphereGeometry(0.055, 16, 14);
    noseGeo.scale(1.35, 0.82, 0.8);
    const nose = new THREE.Mesh(noseGeo, noseMat);
    nose.position.set(0, eyeY - 0.05, eyeZ + 0.035);
    headGroup.add(nose);
  }
}

function buildCinnamoroll(bodyGroup: THREE.Group): void {
  const white = makeVinylMat(0xffffff, 0.34, 0.3);
  const skyBlue = makeVinylMat(0x5bb8ff, 0.32, 0.4);

  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.36, 28, 24), white);
  torso.position.y = 0.4;
  torso.scale.set(1.02, 0.94, 0.94);
  torso.castShadow = true;
  bodyGroup.add(torso);
  addCuteLimbs(bodyGroup, white, white, 0.46, 0.35);

  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.068, 16, 28), skyBlue);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.65;
  bodyGroup.add(scarf);

  const headGroup = new THREE.Group();
  headGroup.position.y = 1.0;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 32, 28), white);
  head.scale.set(1.14, 0.92, 0.96);
  head.castShadow = true;
  headGroup.add(head);

  // Smooth sweeping long floppy ears
  const earGeo = new THREE.CapsuleGeometry(0.145, 0.56, 14, 22);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, white);
    ear.position.set(side * 0.72, -0.06, -0.02);
    ear.rotation.z = side * -1.08;
    ear.rotation.y = side * -0.15;
    ear.scale.set(1.0, 1.0, 0.72);
    ear.castShadow = true;
    headGroup.add(ear);
  }

  addEyesAndCheeks(headGroup, {
    eyeColor: 0x2b95ff,
    cheekColor: 0xffa6c9,
    eyeSpacing: 0.21,
  });

  // Plump cinnamon-roll tail
  const tail = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.062, 14, 24), white);
  tail.position.set(0, 0.36, -0.36);
  bodyGroup.add(tail, headGroup);
}

function buildPompompurin(bodyGroup: THREE.Group): void {
  const yellow = makeVinylMat(0xffd95e, 0.38, 0.25);
  const brown = makeVinylMat(0x6b3d1e, 0.35, 0.35);

  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.45, 32, 26), yellow);
  torso.position.y = 0.46;
  torso.scale.set(1.08, 0.98, 1.0);
  torso.castShadow = true;
  bodyGroup.add(torso);
  addCuteLimbs(bodyGroup, yellow, yellow, 0.52, 0.44);

  const headGroup = new THREE.Group();
  headGroup.position.y = 1.03;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.45, 32, 26), yellow);
  head.scale.set(1.06, 0.92, 0.98);
  head.castShadow = true;
  headGroup.add(head);

  const earGeo = new THREE.CapsuleGeometry(0.11, 0.26, 12, 18);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, yellow);
    ear.position.set(side * 0.48, -0.02, 0);
    ear.rotation.z = side * -0.45;
    ear.castShadow = true;
    headGroup.add(ear);
  }

  // Smooth caramel beret + stem
  const beret = new THREE.Mesh(new THREE.SphereGeometry(0.35, 28, 20), brown);
  beret.position.y = 0.42;
  beret.scale.set(1.0, 0.32, 1.0);
  beret.rotation.z = -0.07;
  beret.castShadow = true;
  const stem = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.09, 8, 12), brown);
  stem.position.set(0.02, 0.53, 0);
  headGroup.add(beret, stem);

  addEyesAndCheeks(headGroup, {
    eyeColor: 0x3b2212,
    noseColor: 0x4f2c16,
    cheekColor: 0xffa07a,
  });

  bodyGroup.add(headGroup);
}

function buildHelloKitty(bodyGroup: THREE.Group): void {
  const white = makeVinylMat(0xffffff, 0.34, 0.32);
  const red = makeVinylMat(0xee2e42, 0.3, 0.4);
  const blue = makeVinylMat(0x2d6cdf, 0.38, 0.25);
  const gold = makeVinylMat(0xffd23f, 0.3, 0.4);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.52, 28), blue);
  torso.position.y = 0.38;
  torso.castShadow = true;
  const shirt = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 18), red);
  shirt.position.y = 0.57;
  shirt.scale.set(1.05, 0.52, 0.95);
  // Overalls yellow buttons
  const btnGeo = new THREE.SphereGeometry(0.042, 14, 12);
  for (const sx of [-0.12, 0.12]) {
    const btn = new THREE.Mesh(btnGeo, gold);
    btn.position.set(sx, 0.48, 0.29);
    bodyGroup.add(btn);
  }
  bodyGroup.add(torso, shirt);
  addCuteLimbs(bodyGroup, white, white, 0.48, 0.35);

  const headGroup = new THREE.Group();
  headGroup.position.y = 1.01;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 32, 28), white);
  head.scale.set(1.18, 0.9, 0.94);
  head.castShadow = true;
  headGroup.add(head);

  const earGeo = new THREE.ConeGeometry(0.155, 0.28, 20);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, white);
    ear.position.set(side * 0.33, 0.37, 0);
    ear.rotation.z = side * -0.32;
    ear.castShadow = true;
    headGroup.add(ear);
  }

  // Sculpted glossy red bow
  const bowCenter = new THREE.Mesh(new THREE.SphereGeometry(0.085, 18, 16), red);
  bowCenter.position.set(0.29, 0.36, 0.21);
  const bowLoopGeo = new THREE.SphereGeometry(0.12, 18, 16);
  bowLoopGeo.scale(1.25, 0.85, 0.72);
  const bowLeft = new THREE.Mesh(bowLoopGeo, red);
  bowLeft.position.set(0.16, 0.4, 0.2);
  const bowRight = new THREE.Mesh(bowLoopGeo, red);
  bowRight.position.set(0.42, 0.32, 0.2);
  headGroup.add(bowCenter, bowLeft, bowRight);

  // Smooth rounded whiskers
  const whiskerMat = makeVinylMat(0x222222, 0.3);
  const whiskerGeo = new THREE.CapsuleGeometry(0.012, 0.16, 6, 8);
  whiskerGeo.rotateZ(Math.PI / 2);
  for (const side of [-1, 1]) {
    for (let i = -1; i <= 1; i++) {
      const whisker = new THREE.Mesh(whiskerGeo, whiskerMat);
      whisker.position.set(side * 0.5, -0.02 + i * 0.072, 0.24);
      whisker.rotation.z = side * i * 0.12;
      headGroup.add(whisker);
    }
  }

  addEyesAndCheeks(headGroup, {
    eyeColor: 0x1a1a1a,
    noseColor: 0xffd23f,
    eyeSpacing: 0.22,
  });

  bodyGroup.add(headGroup);
}

function buildKuromi(bodyGroup: THREE.Group): void {
  const white = makeVinylMat(0xffffff, 0.34, 0.32);
  const black = makeVinylMat(0x1f1d28, 0.34, 0.38);
  const purple = makeVinylMat(0x9b5de5, 0.36, 0.3);
  const pink = makeVinylMat(0xff69b4, 0.3, 0.4);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.35, 0.52, 28), black);
  torso.position.y = 0.38;
  torso.castShadow = true;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.072, 14, 24), purple);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.62;
  bodyGroup.add(torso, collar);
  addCuteLimbs(bodyGroup, white, white, 0.48, 0.34);

  const headGroup = new THREE.Group();
  headGroup.position.y = 1.01;
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.48, 32, 28), black);
  hood.scale.set(1.08, 0.94, 0.98);
  hood.castShadow = true;
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.39, 28, 24), white);
  face.position.set(0, -0.04, 0.13);
  face.scale.set(1.06, 0.85, 0.85);
  headGroup.add(hood, face);

  const earGeo = new THREE.ConeGeometry(0.145, 0.54, 20);
  const bobbleGeo = new THREE.SphereGeometry(0.09, 18, 16);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, black);
    ear.position.set(side * 0.34, 0.55, 0);
    ear.rotation.z = side * -0.35;
    ear.castShadow = true;
    const bobble = new THREE.Mesh(bobbleGeo, pink);
    bobble.position.set(side * 0.44, 0.8, 0);
    headGroup.add(ear, bobble);
  }

  // Pink skull emblem on forehead
  const emblem = new THREE.Mesh(new THREE.SphereGeometry(0.098, 18, 16), pink);
  emblem.position.set(0, 0.25, 0.44);
  emblem.scale.set(1.12, 0.96, 0.5);
  headGroup.add(emblem);

  addEyesAndCheeks(headGroup, {
    eyeColor: 0x1a1a1a,
    noseColor: 0xff69b4,
    eyeY: -0.04,
    eyeZ: 0.46,
    eyeSpacing: 0.18,
  });

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.34, 14), black);
  tail.position.set(0, 0.32, -0.38);
  tail.rotation.x = -0.9;
  bodyGroup.add(tail, headGroup);
}

function buildMyMelody(bodyGroup: THREE.Group): void {
  const white = makeVinylMat(0xffffff, 0.34, 0.32);
  const pink = makeVinylMat(0xff85b3, 0.35, 0.3);
  const yellow = makeVinylMat(0xffe066, 0.3, 0.4);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.39, 0.58, 28), pink);
  torso.position.y = 0.38;
  torso.castShadow = true;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.055, 14, 24), white);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.64;
  bodyGroup.add(torso, collar);
  addCuteLimbs(bodyGroup, white, white, 0.48, 0.34);

  const headGroup = new THREE.Group();
  headGroup.position.y = 1.01;
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.48, 32, 28), pink);
  hood.scale.set(1.06, 0.94, 0.98);
  hood.castShadow = true;
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.38, 28, 24), white);
  face.position.set(0, -0.05, 0.14);
  face.scale.set(1.04, 0.84, 0.84);
  headGroup.add(hood, face);

  const earGeo = new THREE.CapsuleGeometry(0.115, 0.44, 14, 20);
  const leftEar = new THREE.Mesh(earGeo, pink);
  leftEar.position.set(-0.22, 0.65, 0);
  leftEar.rotation.z = 0.14;
  leftEar.castShadow = true;
  const rightEar = new THREE.Mesh(earGeo, pink);
  rightEar.position.set(0.28, 0.57, 0.05);
  rightEar.rotation.z = -0.55;
  rightEar.rotation.x = 0.25;
  rightEar.castShadow = true;

  // Multi-petal daisy flower on hood
  const flowerGroup = new THREE.Group();
  flowerGroup.position.set(-0.28, 0.32, 0.33);
  const petalGeo = new THREE.SphereGeometry(0.055, 14, 12);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const petal = new THREE.Mesh(petalGeo, white);
    petal.position.set(Math.cos(a) * 0.065, Math.sin(a) * 0.065, 0);
    flowerGroup.add(petal);
  }
  const flowerCore = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 12), yellow);
  flowerCore.position.z = 0.03;
  flowerGroup.add(flowerCore);
  headGroup.add(leftEar, rightEar, flowerGroup);

  addEyesAndCheeks(headGroup, {
    eyeColor: 0x1a1a1a,
    noseColor: 0xffd23f,
    cheekColor: 0xffb3cf,
    eyeY: -0.05,
    eyeZ: 0.46,
    eyeSpacing: 0.17,
  });

  // Cute round bunny tail
  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 16), white);
  tail.position.set(0, 0.28, -0.38);
  bodyGroup.add(tail, headGroup);
}

function buildPochacco(bodyGroup: THREE.Group): void {
  const white = makeVinylMat(0xffffff, 0.34, 0.32);
  const black = makeVinylMat(0x22252b, 0.32, 0.38);
  const red = makeVinylMat(0xff5247, 0.36, 0.3);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.33, 0.5, 28), red);
  torso.position.y = 0.38;
  torso.castShadow = true;
  const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.032, 12, 24), white);
  stripe.rotation.x = Math.PI / 2;
  stripe.position.y = 0.42;
  bodyGroup.add(torso, stripe);
  addCuteLimbs(bodyGroup, white, white, 0.48, 0.34);

  const headGroup = new THREE.Group();
  headGroup.position.y = 1.01;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.45, 32, 28), white);
  head.scale.set(1.04, 0.96, 0.96);
  head.castShadow = true;
  headGroup.add(head);

  const earGeo = new THREE.CapsuleGeometry(0.115, 0.38, 14, 20);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, black);
    ear.position.set(side * 0.45, 0.24, 0);
    ear.rotation.z = side * -0.58;
    ear.castShadow = true;
    headGroup.add(ear);
  }

  const tuftGeo = new THREE.ConeGeometry(0.048, 0.15, 14);
  for (const [tx, rz] of [
    [-0.04, 0.22],
    [0.05, -0.22],
  ]) {
    const tuft = new THREE.Mesh(tuftGeo, black);
    tuft.position.set(tx, 0.47, 0);
    tuft.rotation.z = rz;
    headGroup.add(tuft);
  }

  addEyesAndCheeks(headGroup, {
    eyeColor: 0x1a1a1a,
    noseColor: 0x1a1a1a,
    cheekColor: 0xffb3b3,
    eyeSpacing: 0.18,
  });

  bodyGroup.add(headGroup);
}

export function createProceduralCharacterRig(characterId: CharacterId): CharacterRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  switch (characterId) {
    case 'cinnamoroll':
      buildCinnamoroll(bodyGroup);
      break;
    case 'pompompurin':
      buildPompompurin(bodyGroup);
      break;
    case 'hellokitty':
      buildHelloKitty(bodyGroup);
      break;
    case 'kuromi':
      buildKuromi(bodyGroup);
      break;
    case 'mymelody':
      buildMyMelody(bodyGroup);
      break;
    case 'pochacco':
      buildPochacco(bodyGroup);
      break;
  }

  const profile = CHARACTER_MAP[characterId];
  const ringMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(profile.primaryColor),
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.56, 0.8, 36), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  root.add(ring);

  let isHighlighted = false;
  let mood: CharacterMood = 'idle';

  return {
    characterId,
    root,
    bodyGroup,
    setActiveHighlight(active: boolean) {
      isHighlighted = active;
      ringMat.opacity = active ? 0.88 : 0.0;
    },
    setMood(nextMood: CharacterMood) {
      mood = nextMood;
      if (mood === 'idle') {
        bodyGroup.rotation.z = 0;
      }
    },
    updateIdle(elapsed: number, isActive: boolean) {
      if (mood === 'cheer') {
        bodyGroup.position.y = Math.abs(Math.sin(elapsed * 6.5)) * 0.34;
        bodyGroup.rotation.z = Math.sin(elapsed * 7) * 0.14;
      } else if (mood === 'stun') {
        bodyGroup.position.y = 0;
        bodyGroup.rotation.z = Math.sin(elapsed * 10) * 0.18;
      } else {
        const speed = isActive ? 3.8 : 2.0;
        const amp = isActive ? 0.09 : 0.035;
        bodyGroup.position.y = Math.abs(Math.sin(elapsed * speed)) * amp;
        bodyGroup.rotation.z = 0;
      }
      if (isHighlighted) {
        const s = 1 + Math.sin(elapsed * 4.5) * 0.08;
        ring.scale.set(s, s, 1);
      }
    },
  };
}
