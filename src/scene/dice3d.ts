import * as THREE from 'three';

function createDiceFaceTexture(value: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Warm ivory background with rounded border
  ctx.fillStyle = '#fffdf7';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#e5dcc8';
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, size - 20, size - 20);

  const pip = (x: number, y: number, r = 24, color = '#1f2937') => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };

  const c = size / 2;
  const lo = 64;
  const hi = size - 64;

  switch (value) {
    case 1:
      pip(c, c, 36, '#e11d48'); // Festive red 1-pip!
      break;
    case 2:
      pip(lo, lo);
      pip(hi, hi);
      break;
    case 3:
      pip(lo, lo);
      pip(c, c);
      pip(hi, hi);
      break;
    case 4:
      pip(lo, lo);
      pip(hi, lo);
      pip(lo, hi);
      pip(hi, hi);
      break;
    case 5:
      pip(lo, lo);
      pip(hi, lo);
      pip(c, c);
      pip(lo, hi);
      pip(hi, hi);
      break;
    case 6:
      pip(lo, lo);
      pip(hi, lo);
      pip(lo, c);
      pip(hi, c);
      pip(lo, hi);
      pip(hi, hi);
      break;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * BoxGeometry material order: +X, -X, +Y, -Y, +Z, -Z
 * Mapping: +X=3, -X=4, +Y=1, -Y=6, +Z=2, -Z=5 (opposite faces sum to 7)
 */
const TARGET_EULER: Record<number, THREE.Euler> = {
  1: new THREE.Euler(0, 0, 0),
  6: new THREE.Euler(Math.PI, 0, 0),
  2: new THREE.Euler(-Math.PI / 2, 0, 0),
  5: new THREE.Euler(Math.PI / 2, 0, 0),
  3: new THREE.Euler(0, 0, Math.PI / 2),
  4: new THREE.Euler(0, 0, -Math.PI / 2),
};

export class Dice3D {
  public readonly mesh: THREE.Mesh;
  private isRolling = false;
  private rollElapsed = 0;
  private rollDuration = 1.35;
  private startEuler = new THREE.Euler();
  private endEuler = new THREE.Euler();
  private basePosition = new THREE.Vector3();
  private resolveRoll: (() => void) | null = null;

  constructor() {
    const faceValues = [3, 4, 1, 6, 2, 5];
    const materials = faceValues.map(
      (v) =>
        new THREE.MeshStandardMaterial({
          map: createDiceFaceTexture(v),
          roughness: 0.35,
          metalness: 0.05,
        })
    );
    const geo = new THREE.BoxGeometry(1.4, 1.4, 1.4);
    this.mesh = new THREE.Mesh(geo, materials);
    this.mesh.castShadow = true;
    this.mesh.visible = false;
  }

  public rollAt(position: THREE.Vector3, value: number): Promise<void> {
    this.basePosition.copy(position);
    this.mesh.position.copy(position);
    this.mesh.position.y += 4.2;
    this.mesh.visible = true;

    const target = TARGET_EULER[value] ?? TARGET_EULER[1];
    this.startEuler.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    this.endEuler.set(
      target.x + Math.PI * 4,
      target.y + Math.PI * 2,
      target.z + Math.PI * 4
    );

    this.isRolling = true;
    this.rollElapsed = 0;

    return new Promise<void>((resolve) => {
      this.resolveRoll = resolve;
    });
  }

  public hide(): void {
    this.mesh.visible = false;
    this.isRolling = false;
    if (this.resolveRoll) {
      const done = this.resolveRoll;
      this.resolveRoll = null;
      done();
    }
  }

  public update(dt: number): void {
    if (!this.isRolling) return;
    this.rollElapsed += dt;
    const t = Math.min(1, this.rollElapsed / this.rollDuration);
    const ease = 1 - Math.pow(1 - t, 3);

    this.mesh.rotation.set(
      THREE.MathUtils.lerp(this.startEuler.x, this.endEuler.x, ease),
      THREE.MathUtils.lerp(this.startEuler.y, this.endEuler.y, ease),
      THREE.MathUtils.lerp(this.startEuler.z, this.endEuler.z, ease)
    );

    // Bouncing arc landing near ground
    const bounce = Math.abs(Math.sin(t * Math.PI * 2.5)) * (1 - t) * 2.8;
    this.mesh.position.set(
      this.basePosition.x,
      this.basePosition.y + 1.0 + bounce,
      this.basePosition.z
    );

    if (t >= 1) {
      this.isRolling = false;
      const done = this.resolveRoll;
      this.resolveRoll = null;
      if (done) {
        window.setTimeout(done, 650);
      }
    }
  }
}
