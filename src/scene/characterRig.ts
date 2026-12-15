import * as THREE from 'three';
import { CHARACTER_MAP } from '../domain/characters';
import type { CharacterId } from '../domain/types';

export type CharacterMood = 'idle' | 'cheer' | 'stun';

/**
 * Unified interface for character 3D rigs (ADR 0002).
 * Procedural Low-Poly builders and future .glb/.gltf loaders both implement this contract.
 */
export interface CharacterRig {
  characterId: CharacterId;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  setActiveHighlight(active: boolean): void;
  setMood(mood: CharacterMood): void;
  updateIdle(elapsed: number, isActive: boolean): void;
}

function makeMat(color: number, roughness = 0.55, metalness = 0.05): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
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
  const eyeMat = makeMat(options.eyeColor ?? 0x1e1e24, 0.25);
  const eyeGeo = new THREE.SphereGeometry(0.065, 10, 10);
  const eyeY = options.eyeY ?? 0.02;
  const eyeZ = options.eyeZ ?? 0.44;
  const spacing = options.eyeSpacing ?? 0.19;

  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-spacing, eyeY, eyeZ);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(spacing, eyeY, eyeZ);
  headGroup.add(leftEye, rightEye);

  if (options.cheekColor !== undefined) {
    const cheekMat = makeMat(options.cheekColor, 0.7);
    const cheekGeo = new THREE.SphereGeometry(0.07, 8, 8);
    cheekGeo.scale(1.2, 0.7, 0.4);
    const lc = new THREE.Mesh(cheekGeo, cheekMat);
    lc.position.set(-spacing - 0.1, eyeY - 0.09, eyeZ - 0.02);
    const rc = new THREE.Mesh(cheekGeo, cheekMat);
    rc.position.set(spacing + 0.1, eyeY - 0.09, eyeZ - 0.02);
    headGroup.add(lc, rc);
  }

  if (options.noseColor !== undefined) {
    const noseMat = makeMat(options.noseColor, 0.4);
    const noseGeo = new THREE.SphereGeometry(0.055, 8, 8);
    noseGeo.scale(1.3, 0.85, 0.8);
    const nose = new THREE.Mesh(noseGeo, noseMat);
    nose.position.set(0, eyeY - 0.05, eyeZ + 0.03);
    headGroup.add(nose);
  }
}

function buildCinnamoroll(bodyGroup: THREE.Group): void {
  const white = makeMat(0xffffff, 0.45);
  const skyBlue = makeMat(0x5bb8ff, 0.4);

  // Chubby body
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 12), white);
  torso.position.y = 0.36;
  torso.scale.set(1, 0.95, 0.92);
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Sky-blue festive scarf
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.07, 8, 16), skyBlue);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.62;
  bodyGroup.add(scarf);

  // Head
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.96;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 14), white);
  head.scale.set(1.12, 0.92, 0.96);
  head.castShadow = true;
  headGroup.add(head);

  // Signature long floppy ears
  const earGeo = new THREE.CapsuleGeometry(0.14, 0.56, 6, 10);
  const leftEar = new THREE.Mesh(earGeo, white);
  leftEar.position.set(-0.68, -0.05, -0.02);
  leftEar.rotation.z = 1.05;
  leftEar.castShadow = true;

  const rightEar = new THREE.Mesh(earGeo, white);
  rightEar.position.set(0.68, -0.05, -0.02);
  rightEar.rotation.z = -1.05;
  rightEar.castShadow = true;
  headGroup.add(leftEar, rightEar);

  addEyesAndCheeks(headGroup, {
    eyeColor: 0x3b9eff,
    cheekColor: 0xffa6c9,
    eyeSpacing: 0.21,
  });

  // Curled cinnamon tail
  const tail = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.06, 8, 12), white);
  tail.position.set(0, 0.34, -0.36);
  bodyGroup.add(tail, headGroup);
}

function buildPompompurin(bodyGroup: THREE.Group): void {
  const yellow = makeMat(0xffd95e, 0.5);
  const brown = makeMat(0x6b3d1e, 0.55);

  // Round pudding body
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.44, 16, 14), yellow);
  torso.position.y = 0.44;
  torso.scale.set(1.08, 0.98, 1.0);
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Head seamlessly rounded
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.0;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 14), yellow);
  head.scale.set(1.06, 0.92, 0.98);
  head.castShadow = true;
  headGroup.add(head);

  // Floppy yellow ears
  const earGeo = new THREE.CapsuleGeometry(0.11, 0.26, 6, 8);
  const le = new THREE.Mesh(earGeo, yellow);
  le.position.set(-0.48, -0.02, 0);
  le.rotation.z = 0.45;
  const re = new THREE.Mesh(earGeo, yellow);
  re.position.set(0.48, -0.02, 0);
  re.rotation.z = -0.45;
  headGroup.add(le, re);

  // Iconic brown beret + stem
  const beret = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.35, 0.11, 14), brown);
  beret.position.y = 0.42;
  beret.rotation.z = -0.08;
  beret.castShadow = true;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 8), brown);
  stem.position.set(0.02, 0.51, 0);
  headGroup.add(beret, stem);

  addEyesAndCheeks(headGroup, {
    eyeColor: 0x3b2212,
    noseColor: 0x4f2c16,
    cheekColor: 0xffa07a,
  });

  bodyGroup.add(headGroup);
}

function buildHelloKitty(bodyGroup: THREE.Group): void {
  const white = makeMat(0xffffff, 0.45);
  const red = makeMat(0xee2e42, 0.4);
  const blue = makeMat(0x2d6cdf, 0.5);

  // Overalls body
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.55, 14), blue);
  torso.position.y = 0.34;
  torso.castShadow = true;
  const shirt = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), red);
  shirt.position.y = 0.54;
  shirt.scale.set(1.05, 0.5, 0.95);
  bodyGroup.add(torso, shirt);

  // Oval head
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.98;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 14), white);
  head.scale.set(1.16, 0.9, 0.94);
  head.castShadow = true;
  headGroup.add(head);

  // Cat ears
  const earGeo = new THREE.ConeGeometry(0.15, 0.28, 8);
  const le = new THREE.Mesh(earGeo, white);
  le.position.set(-0.32, 0.38, 0);
  le.rotation.z = 0.32;
  const re = new THREE.Mesh(earGeo, white);
  re.position.set(0.32, 0.38, 0);
  re.rotation.z = -0.32;
  headGroup.add(le, re);

  // Iconic red bow on right/viewer-left ear
  const bowCenter = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), red);
  bowCenter.position.set(0.28, 0.36, 0.2);
  const bowL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), red);
  bowL.position.set(0.16, 0.39, 0.19);
  bowL.scale.set(1.2, 0.85, 0.7);
  const bowR = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), red);
  bowR.position.set(0.4, 0.32, 0.19);
  bowR.scale.set(1.2, 0.85, 0.7);
  headGroup.add(bowCenter, bowL, bowR);

  // Whiskers
  const whiskerMat = makeMat(0x222222);
  const whiskerGeo = new THREE.BoxGeometry(0.18, 0.022, 0.022);
  for (const side of [-1, 1]) {
    for (let i = -1; i <= 1; i++) {
      const w = new THREE.Mesh(whiskerGeo, whiskerMat);
      w.position.set(side * 0.48, -0.02 + i * 0.07, 0.24);
      w.rotation.z = side * i * 0.12;
      headGroup.add(w);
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
  const white = makeMat(0xffffff, 0.45);
  const black = makeMat(0x1f1d28, 0.5);
  const purple = makeMat(0x9b5de5, 0.45);
  const pink = makeMat(0xff69b4, 0.4);

  // Body
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.35, 0.54, 14), black);
  torso.position.y = 0.34;
  torso.castShadow = true;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.07, 8, 12), purple);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.6;
  bodyGroup.add(torso, collar);

  // Hooded head
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.98;
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 14), black);
  hood.scale.set(1.08, 0.94, 0.98);
  hood.castShadow = true;
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.39, 14, 12), white);
  face.position.set(0, -0.04, 0.13);
  face.scale.set(1.06, 0.85, 0.85);
  headGroup.add(hood, face);

  // Jester pointy ears with pink bobbles
  const earGeo = new THREE.ConeGeometry(0.14, 0.52, 8);
  const le = new THREE.Mesh(earGeo, black);
  le.position.set(-0.34, 0.54, 0);
  le.rotation.z = 0.35;
  const re = new THREE.Mesh(earGeo, black);
  re.position.set(0.34, 0.54, 0);
  re.rotation.z = -0.35;
  const bobbleGeo = new THREE.SphereGeometry(0.085, 10, 10);
  const lb = new THREE.Mesh(bobbleGeo, pink);
  lb.position.set(-0.44, 0.78, 0);
  const rb = new THREE.Mesh(bobbleGeo, pink);
  rb.position.set(0.44, 0.78, 0);

  // Pink skull emblem on forehead
  const emblem = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), pink);
  emblem.position.set(0, 0.25, 0.44);
  emblem.scale.set(1.1, 0.95, 0.5);
  headGroup.add(le, re, lb, rb, emblem);

  addEyesAndCheeks(headGroup, {
    eyeColor: 0x1a1a1a,
    noseColor: 0xff69b4,
    eyeY: -0.04,
    eyeZ: 0.46,
    eyeSpacing: 0.18,
  });

  // Imp tail
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.3, 6), black);
  tail.position.set(0, 0.3, -0.38);
  tail.rotation.x = -0.9;
  bodyGroup.add(tail, headGroup);
}

function buildMyMelody(bodyGroup: THREE.Group): void {
  const white = makeMat(0xffffff, 0.45);
  const pink = makeMat(0xff85b3, 0.45);
  const yellow = makeMat(0xffe066, 0.4);

  // Pink dress body
  const torso = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.62, 14), pink);
  torso.position.y = 0.36;
  torso.castShadow = true;
  bodyGroup.add(torso);

  const headGroup = new THREE.Group();
  headGroup.position.y = 0.98;
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 14), pink);
  hood.scale.set(1.06, 0.94, 0.98);
  hood.castShadow = true;
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 12), white);
  face.position.set(0, -0.05, 0.14);
  face.scale.set(1.04, 0.84, 0.84);
  headGroup.add(hood, face);

  // Tall bunny ears (one adorably bent)
  const earGeo = new THREE.CapsuleGeometry(0.11, 0.42, 6, 8);
  const le = new THREE.Mesh(earGeo, pink);
  le.position.set(-0.22, 0.64, 0);
  le.rotation.z = 0.14;
  const re = new THREE.Mesh(earGeo, pink);
  re.position.set(0.28, 0.56, 0.05);
  re.rotation.z = -0.55;
  re.rotation.x = 0.25;

  // Cute flower accessory
  const flower = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), white);
  flower.position.set(-0.28, 0.32, 0.32);
  const flowerCore = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), yellow);
  flowerCore.position.set(-0.28, 0.32, 0.41);
  headGroup.add(le, re, flower, flowerCore);

  addEyesAndCheeks(headGroup, {
    eyeColor: 0x1a1a1a,
    noseColor: 0xffd23f,
    cheekColor: 0xffb3cf,
    eyeY: -0.05,
    eyeZ: 0.46,
    eyeSpacing: 0.17,
  });

  bodyGroup.add(headGroup);
}

function buildPochacco(bodyGroup: THREE.Group): void {
  const white = makeMat(0xffffff, 0.45);
  const black = makeMat(0x22252b, 0.5);
  const red = makeMat(0xff5247, 0.45);

  // Sporty red shirt body
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.33, 0.52, 14), red);
  torso.position.y = 0.34;
  torso.castShadow = true;
  bodyGroup.add(torso);

  const headGroup = new THREE.Group();
  headGroup.position.y = 0.98;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 14), white);
  head.scale.set(1.04, 0.96, 0.96);
  head.castShadow = true;
  headGroup.add(head);

  // Tall black floppy puppy ears
  const earGeo = new THREE.CapsuleGeometry(0.11, 0.38, 6, 8);
  const le = new THREE.Mesh(earGeo, black);
  le.position.set(-0.44, 0.24, 0);
  le.rotation.z = 0.58;
  const re = new THREE.Mesh(earGeo, black);
  re.position.set(0.44, 0.24, 0);
  re.rotation.z = -0.58;

  // Little hair tufts on top
  const tuftGeo = new THREE.ConeGeometry(0.05, 0.15, 6);
  const t1 = new THREE.Mesh(tuftGeo, black);
  t1.position.set(-0.04, 0.47, 0);
  t1.rotation.z = 0.2;
  const t2 = new THREE.Mesh(tuftGeo, black);
  t2.position.set(0.05, 0.47, 0);
  t2.rotation.z = -0.2;
  headGroup.add(le, re, t1, t2);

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

  // Active turn glow ring at feet
  const profile = CHARACTER_MAP[characterId];
  const ringMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(profile.primaryColor),
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.78, 24), ringMat);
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
      ringMat.opacity = active ? 0.85 : 0.0;
    },
    setMood(nextMood: CharacterMood) {
      mood = nextMood;
      if (mood === 'idle') {
        bodyGroup.rotation.z = 0;
      }
    },
    updateIdle(elapsed: number, isActive: boolean) {
      if (mood === 'cheer') {
        bodyGroup.position.y = Math.abs(Math.sin(elapsed * 7.5)) * 0.32;
        bodyGroup.rotation.z = Math.sin(elapsed * 8) * 0.14;
      } else if (mood === 'stun') {
        bodyGroup.position.y = 0;
        bodyGroup.rotation.z = Math.sin(elapsed * 12) * 0.18;
      } else {
        const speed = isActive ? 4.2 : 2.2;
        const amp = isActive ? 0.09 : 0.035;
        bodyGroup.position.y = Math.abs(Math.sin(elapsed * speed)) * amp;
        bodyGroup.rotation.z = 0;
      }
      if (isHighlighted) {
        const s = 1 + Math.sin(elapsed * 5) * 0.08;
        ring.scale.set(s, s, 1);
      }
    },
  };
}
