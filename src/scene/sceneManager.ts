import * as THREE from 'three';
import type { MatchState, PlayerState, StandingEntry } from '../domain/types';
import { createProceduralCharacterRig, type CharacterRig } from './characterRig';
import { Dice3D } from './dice3d';
import { buildJurassicWorld, type JurassicWorldBuild } from './jurassicWorld';

export type CameraMode = 'follow' | 'overview' | 'podium';

interface FireworkBurst {
  points: THREE.Points;
  velocities: Float32Array;
  age: number;
  maxAge: number;
}

export class SceneManager {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly clock = new THREE.Clock();

  private world: JurassicWorldBuild | null = null;
  private rigs = new Map<string, CharacterRig>();
  private dice = new Dice3D();
  private fireworks: FireworkBurst[] = [];
  private podiumGroup: THREE.Group | null = null;

  private cameraMode: CameraMode = 'follow';
  private focusPlayerId: string | null = null;
  private cameraTarget = new THREE.Vector3();
  private desiredCamPos = new THREE.Vector3(0, 14, 18);

  private animFrameId = 0;
  private elapsed = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    // Cap pixel ratio to 2 for smooth mobile-to-TV mirroring without thermal throttling
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87ceeb);
    this.scene.fog = new THREE.FogExp2(0x87ceeb, 0.0045);

    this.camera = new THREE.PerspectiveCamera(48, 16 / 9, 0.2, 650);
    this.camera.position.set(0, 14, 22);

    this.setupLights();
    this.scene.add(this.dice.mesh);

    this.handleResize();
    window.addEventListener('resize', this.handleResize);
    this.animate();
  }

  private setupLights(): void {
    const hemi = new THREE.HemisphereLight(0xfff8eb, 0x2d5a3c, 1.0);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff1d0, 1.4);
    sun.position.set(45, 70, 35);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0005;
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 260;
    const d = 75;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    this.scene.add(sun);

    // Soft cool rim light so vinyl characters & smooth dinos pop cleanly on TV
    const rim = new THREE.DirectionalLight(0xbae6fd, 0.45);
    rim.position.set(-40, 35, -35);
    this.scene.add(rim);
  }

  private handleResize = (): void => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  };

  public loadMatch(state: MatchState): void {
    // Clean previous world & rigs
    if (this.world) {
      this.scene.remove(this.world.group);
      this.world = null;
    }
    if (this.podiumGroup) {
      this.scene.remove(this.podiumGroup);
      this.podiumGroup = null;
    }
    for (const rig of this.rigs.values()) {
      this.scene.remove(rig.root);
    }
    this.rigs.clear();
    this.clearFireworks();

    this.world = buildJurassicWorld(state.tiles);
    this.scene.add(this.world.group);

    for (const player of state.players) {
      const rig = createProceduralCharacterRig(player.characterId);
      this.rigs.set(player.id, rig);
      this.scene.add(rig.root);
    }

    this.cameraMode = 'follow';
    this.syncAllPlayerPositions(state);
    this.setActivePlayer(state.players[state.currentPlayerIndex]?.id ?? null);
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
  }

  public toggleCameraMode(): CameraMode {
    if (this.cameraMode === 'podium') return 'podium';
    this.cameraMode = this.cameraMode === 'follow' ? 'overview' : 'follow';
    return this.cameraMode;
  }

  public getCameraMode(): CameraMode {
    return this.cameraMode;
  }

  public setActivePlayer(playerId: string | null): void {
    this.focusPlayerId = playerId;
    for (const [id, rig] of this.rigs.entries()) {
      rig.setActiveHighlight(id === playerId);
    }
  }

  public setPlayerMood(playerId: string, mood: 'idle' | 'cheer' | 'stun'): void {
    this.rigs.get(playerId)?.setMood(mood);
  }

  /**
   * Computes peaceful side-by-side offset when multiple characters share the same tile.
   */
  private getSlotPosition(
    tileIndex: number,
    slotIndex: number,
    slotCount: number
  ): THREE.Vector3 {
    if (!this.world) return new THREE.Vector3();
    const clamped = Math.max(0, Math.min(this.world.tileVisuals.length - 1, tileIndex));
    const base = this.world.tileVisuals[clamped].position.clone();
    if (slotCount <= 1) return base;

    const angle = (slotIndex / slotCount) * Math.PI * 2;
    const radius = slotCount === 2 ? 0.55 : 0.72;
    base.x += Math.cos(angle) * radius;
    base.z += Math.sin(angle) * radius;
    return base;
  }

  public syncAllPlayerPositions(state: MatchState): void {
    if (!this.world) return;
    const groups = new Map<number, PlayerState[]>();
    for (const p of state.players) {
      const list = groups.get(p.position) ?? [];
      list.push(p);
      groups.set(p.position, list);
    }

    for (const [tileIdx, playersAtTile] of groups.entries()) {
      const tangent = this.world.tileVisuals[tileIdx]?.tangent ?? new THREE.Vector3(0, 0, -1);
      playersAtTile.forEach((p, idx) => {
        const rig = this.rigs.get(p.id);
        if (!rig) return;
        const pos = this.getSlotPosition(tileIdx, idx, playersAtTile.length);
        rig.root.position.copy(pos);
        rig.root.lookAt(pos.clone().add(tangent));
      });
    }
  }

  public async playDiceRoll(playerId: string, dieValue: number): Promise<void> {
    const rig = this.rigs.get(playerId);
    const origin = rig ? rig.root.position.clone() : new THREE.Vector3();
    origin.y += 1.2;
    await this.dice.rollAt(origin, dieValue);
  }

  public hideDice(): void {
    this.dice.hide();
  }

  public async animateHopPath(
    playerId: string,
    fromTile: number,
    toTile: number,
    onStep?: (stepNum: number) => void
  ): Promise<void> {
    if (!this.world) return;
    const rig = this.rigs.get(playerId);
    if (!rig) return;

    const dir = toTile >= fromTile ? 1 : -1;
    const totalSteps = Math.abs(toTile - fromTile);
    if (totalSteps === 0) return;

    // For large shortcut leaps (> 8 steps), fly in one smooth heroic arc!
    if (totalSteps > 8) {
      const start = this.world.tileVisuals[fromTile].position.clone();
      const end = this.world.tileVisuals[toTile].position.clone();
      const duration = 1250;
      await this.animateArc(rig, start, end, 4.8, duration);
      onStep?.(totalSteps);
      return;
    }

    const stepMs = totalSteps > 4 ? 340 : 420;
    for (let s = 1; s <= totalSteps; s++) {
      const prevIdx = fromTile + (s - 1) * dir;
      const nextIdx = fromTile + s * dir;
      const start = this.world.tileVisuals[prevIdx].position.clone();
      const end = this.world.tileVisuals[nextIdx].position.clone();
      rig.root.lookAt(end.x, rig.root.position.y, end.z);
      onStep?.(s);
      await this.animateArc(rig, start, end, 1.15, stepMs);
    }
  }

  private animateArc(
    rig: CharacterRig,
    start: THREE.Vector3,
    end: THREE.Vector3,
    arcHeight: number,
    durationMs: number
  ): Promise<void> {
    return new Promise((resolve) => {
      const startTime = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / durationMs);
        rig.root.position.lerpVectors(start, end, t);
        rig.root.position.y += Math.sin(t * Math.PI) * arcHeight;
        if (t < 1) {
          requestAnimationFrame(step);
        } else {
          rig.root.position.copy(end);
          resolve();
        }
      };
      requestAnimationFrame(step);
    });
  }

  public showPodiumCelebration(standings: StandingEntry[]): void {
    if (!this.world) return;
    this.cameraMode = 'podium';
    this.dice.hide();

    const finishPos = this.world.tileVisuals[this.world.tileVisuals.length - 1].position.clone();
    const podium = new THREE.Group();
    podium.position.copy(finishPos);

    const heights = [2.2, 1.5, 1.0, 0.55, 0.45, 0.4];
    const colors = [0xffd700, 0xd1d5db, 0xd97706, 0x60a5fa, 0x34d399, 0xf472b6];
    const xOffsets = [0, -2.6, 2.6, -5.0, 5.0, 0];
    const zOffsets = [0.6, 0.8, 0.8, 1.4, 1.4, 2.4];

    standings.forEach((entry, idx) => {
      const rankIdx = Math.min(heights.length - 1, Math.max(0, entry.rank - 1));
      const h = heights[rankIdx] ?? 0.4;
      const col = colors[rankIdx] ?? 0x94a3b8;
      const x = xOffsets[idx] ?? idx * 2;
      const z = zOffsets[idx] ?? 1.5;

      const block = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, h, 2.1),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.4, metalness: 0.15 })
      );
      block.position.set(x, h / 2, z);
      block.castShadow = true;
      block.receiveShadow = true;
      podium.add(block);

      const rig = this.rigs.get(entry.playerId);
      if (rig) {
        rig.root.position.set(finishPos.x + x, finishPos.y + h, finishPos.z + z);
        rig.root.lookAt(finishPos.x + x, finishPos.y + h, finishPos.z + z + 10);
        rig.setActiveHighlight(entry.rank === 1);
        rig.setMood(entry.rank === 1 ? 'cheer' : 'idle');
      }
    });

    this.podiumGroup = podium;
    this.scene.add(podium);

    // Launch festive Lunar New Year fireworks!
    for (let i = 0; i < 6; i++) {
      window.setTimeout(() => {
        if (this.cameraMode === 'podium') {
          this.spawnFirework(
            finishPos.clone().add(
              new THREE.Vector3(
                (Math.random() - 0.5) * 14,
                7 + Math.random() * 6,
                (Math.random() - 0.5) * 8 - 3
              )
            )
          );
        }
      }, i * 520);
    }
  }

  private spawnFirework(center: THREE.Vector3): void {
    const count = 65;
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = center.x;
      positions[i * 3 + 1] = center.y;
      positions[i * 3 + 2] = center.z;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 3 + Math.random() * 6;
      velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
      velocities[i * 3 + 1] = Math.cos(phi) * speed;
      velocities[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const palette = [0xff3b3b, 0xffd700, 0x38bdf8, 0xff70d9, 0x4ade80];
    const mat = new THREE.PointsMaterial({
      color: palette[Math.floor(Math.random() * palette.length)],
      size: 0.45,
      transparent: true,
      opacity: 1,
    });
    const points = new THREE.Points(geo, mat);
    this.scene.add(points);
    this.fireworks.push({ points, velocities, age: 0, maxAge: 1.8 });
  }

  private clearFireworks(): void {
    for (const fw of this.fireworks) {
      this.scene.remove(fw.points);
      fw.points.geometry.dispose();
      (fw.points.material as THREE.Material).dispose();
    }
    this.fireworks = [];
  }

  private updateCamera(dt: number): void {
    const lerpFactor = Math.min(1, dt * 4.5);

    if (this.cameraMode === 'overview' && this.world) {
      const c = this.world.centerPoint;
      const r = this.world.boundingRadius;
      this.desiredCamPos.set(c.x, r * 1.15, c.z + r * 0.92);
      this.camera.position.lerp(this.desiredCamPos, lerpFactor);
      this.cameraTarget.lerp(c, lerpFactor);
      this.camera.lookAt(this.cameraTarget);
      return;
    }

    if (this.cameraMode === 'podium' && this.world) {
      const finish = this.world.tileVisuals[this.world.tileVisuals.length - 1].position;
      const sway = Math.sin(this.elapsed * 0.5) * 3.0;
      this.desiredCamPos.set(finish.x + sway, finish.y + 6.5, finish.z + 13.5);
      this.camera.position.lerp(this.desiredCamPos, lerpFactor);
      this.cameraTarget.lerp(
        new THREE.Vector3(finish.x, finish.y + 2.2, finish.z + 0.5),
        lerpFactor
      );
      this.camera.lookAt(this.cameraTarget);
      return;
    }

    // Follow active player smoothly
    const rig = this.focusPlayerId ? this.rigs.get(this.focusPlayerId) : null;
    if (rig) {
      const p = rig.root.position;
      this.desiredCamPos.set(p.x + 4.5, p.y + 8.8, p.z + 11.5);
      this.camera.position.lerp(this.desiredCamPos, lerpFactor);
      this.cameraTarget.lerp(new THREE.Vector3(p.x, p.y + 1.1, p.z), lerpFactor);
      this.camera.lookAt(this.cameraTarget);
    }
  }

  private animate = (): void => {
    this.animFrameId = requestAnimationFrame(this.animate);
    const dt = Math.min(0.05, this.clock.getDelta());
    this.elapsed += dt;

    // Idle bounce on all characters
    for (const [id, rig] of this.rigs.entries()) {
      rig.updateIdle(this.elapsed, id === this.focusPlayerId);
    }

    // Animate world landmarks
    if (this.world) {
      this.world.helicopterRotor.rotation.y += dt * 14;
      for (const lantern of this.world.lanterns) {
        lantern.rotation.z = Math.sin(this.elapsed * 2.2 + lantern.position.x) * 0.14;
      }
      for (const bird of this.world.pteranodons) {
        const a = this.elapsed * bird.speed + bird.phase;
        const nx = bird.orbitCenter.x + Math.cos(a) * bird.radius;
        const nz = bird.orbitCenter.z + Math.sin(a) * bird.radius;
        bird.group.position.set(nx, bird.height + Math.sin(this.elapsed * 2 + bird.phase) * 0.8, nz);
        bird.group.lookAt(
          bird.orbitCenter.x + Math.cos(a + 0.1) * bird.radius,
          bird.group.position.y,
          bird.orbitCenter.z + Math.sin(a + 0.1) * bird.radius
        );
        const flap = Math.sin(this.elapsed * 6.5 + bird.phase) * 0.42;
        bird.leftWing.rotation.z = flap;
        bird.rightWing.rotation.z = -flap;
      }
      for (const dino of this.world.dinos) {
        dino.head.rotation.y = Math.sin(this.elapsed * 1.4 + dino.phase) * 0.22;
        dino.head.rotation.x = Math.sin(this.elapsed * 2.1 + dino.phase) * 0.08;
      }
    }

    // Update 3D Dice
    this.dice.update(dt);

    // Update fireworks
    for (let i = this.fireworks.length - 1; i >= 0; i--) {
      const fw = this.fireworks[i];
      fw.age += dt;
      const posAttr = fw.points.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let p = 0; p < posAttr.count; p++) {
        fw.velocities[p * 3 + 1] -= 4.2 * dt; // gravity
        posAttr.setXYZ(
          p,
          posAttr.getX(p) + fw.velocities[p * 3] * dt,
          posAttr.getY(p) + fw.velocities[p * 3 + 1] * dt,
          posAttr.getZ(p) + fw.velocities[p * 3 + 2] * dt
        );
      }
      posAttr.needsUpdate = true;
      (fw.points.material as THREE.PointsMaterial).opacity = Math.max(
        0,
        1 - fw.age / fw.maxAge
      );
      if (fw.age >= fw.maxAge) {
        this.scene.remove(fw.points);
        fw.points.geometry.dispose();
        (fw.points.material as THREE.Material).dispose();
        this.fireworks.splice(i, 1);
      }
    }

    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    cancelAnimationFrame(this.animFrameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.dispose();
  }
}
