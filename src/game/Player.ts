import * as THREE from 'three';
import { buildRunner } from './RunnerModel';
import type { RunnerRig } from './RunnerModel';
import { clamp, lerp } from './humanKit';

export class Player {
  readonly mesh: THREE.Group;
  private readonly visual = new THREE.Group();
  private readonly rig: RunnerRig;

  private readonly lanes = [-3, 0, 3];
  private currentLane = 1;
  private readonly moveSpeed = 19;
  private readonly gravity = 25;
  private readonly jumpForce = 12;
  private readonly groundY = 0.06;
  private velocityY = 0;
  private isGrounded = true;
  private animationTime = 0;
  private difficultyScale = 1;
  private airBlend = 0;
  private lateralVelocity = 0;
  private hairPitch = 0.5;
  private hairRoll = 0;

  constructor(scene: THREE.Scene) {
    this.mesh = new THREE.Group();
    this.mesh.position.set(0, this.groundY, 0);

    this.rig = buildRunner();
    // The model faces +Z; turn it so it runs down the track (-Z) away from the camera.
    this.visual.rotation.y = Math.PI;
    this.visual.add(this.rig.root);
    this.mesh.add(this.visual);
    this.mesh.traverse((object) => {
      if (object instanceof THREE.Mesh) object.castShadow = true;
    });
    scene.add(this.mesh);
    this.applyPose(0, 0, 0, 0);
  }

  moveLeft() {
    if (this.currentLane > 0) this.currentLane--;
  }

  moveRight() {
    if (this.currentLane < this.lanes.length - 1) this.currentLane++;
  }

  jump() {
    if (!this.isGrounded) return;
    this.velocityY = this.jumpForce * this.difficultyScale;
    this.isGrounded = false;
  }

  update(deltaTime: number, gameSpeed = 12) {
    const dt = Math.min(Math.max(deltaTime, 0), 0.05);
    this.difficultyScale = Math.min(Math.max(gameSpeed / 12, 1), 1.5);
    this.animationTime += dt * this.difficultyScale;

    const previousX = this.mesh.position.x;
    const targetX = this.lanes[this.currentLane];
    const lateralError = targetX - this.mesh.position.x;
    this.mesh.position.x += lateralError * (1 - Math.exp(-this.moveSpeed * this.difficultyScale * dt));
    this.mesh.rotation.y = clamp(-lateralError * 0.075, -0.22, 0.22);
    this.lateralVelocity = dt > 0 ? (this.mesh.position.x - previousX) / dt : 0;

    if (!this.isGrounded) {
      this.velocityY -= this.gravity * this.difficultyScale * dt;
      this.mesh.position.y += this.velocityY * dt;
      if (this.mesh.position.y <= this.groundY) {
        this.mesh.position.y = this.groundY;
        this.velocityY = 0;
        this.isGrounded = true;
      }
    }

    this.applyPose(dt, this.animationTime * 14, this.isGrounded ? 0 : 1, this.velocityY);
  }

  /**
   * Procedural run cycle. Angles follow real gait: thigh swing with a knee that folds
   * through the recovery phase, counter-rotating pelvis and shoulders, arms pumping at
   * ~80 degrees of elbow flexion, a stable head, and a ponytail that lags the body.
   */
  private applyPose(dt: number, phase: number, airTarget: number, vy: number) {
    const rig = this.rig;
    this.airBlend += (airTarget - this.airBlend) * (1 - Math.exp(-16 * Math.max(dt, 1 / 60)));
    const air = this.airBlend;
    const run = 1 - air;
    const s0 = Math.sin(phase);

    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const phi = phase + (i === 0 ? 0 : Math.PI);
      const s = Math.sin(phi);
      const swing = Math.pow(Math.max(0, Math.cos(phi - 0.1)), 1.4);

      const hipRun = 0.16 + 0.78 * s;
      const kneeRun = 0.32 + 1.25 * swing + 0.1 * Math.max(0, -s);
      const hipAir = i === 0 ? 1.05 : -0.3;
      const kneeAir = i === 0 ? 1.25 : 1.15;
      const hipFlex = lerp(hipAir, hipRun, run);
      const kneeFlex = lerp(kneeAir, kneeRun, run);

      const leg = rig.legs[i];
      leg.hip.rotation.x = -hipFlex;
      leg.hip.rotation.z = side * 0.025;
      leg.knee.rotation.x = kneeFlex;
      leg.ankle.rotation.x = -(kneeFlex - hipFlex) * 0.6 * run + (0.45 + 0.1 * i) * air + 0.22 * Math.max(0, -s) * run;

      const armPhase = phi + Math.PI;
      const sa = Math.sin(armPhase);
      const shoulderRun = 0.12 + 0.72 * sa;
      const elbowRun = 1.38 + 0.28 * sa;
      const shoulderAir = i === 0 ? 1.55 : 0.5;
      const elbowAir = i === 0 ? 0.9 : 0.7;
      const arm = rig.arms[i];
      arm.shoulder.rotation.x = -lerp(shoulderAir, shoulderRun, run);
      arm.shoulder.rotation.z = side * lerp(0.28, 0.1, run);
      arm.elbow.rotation.x = -lerp(elbowAir, elbowRun, run);
      arm.elbow.rotation.z = -side * 0.1;
    }

    const lean = lerp(0.1, 0.22 + 0.025 * Math.cos(phase * 2), run);
    const bounce = run * (0.01 + Math.abs(s0) * 0.05);
    const roll = clamp(this.lateralVelocity * 0.012, -0.2, 0.2);
    rig.root.position.y = bounce;
    rig.root.rotation.x = lean;
    rig.root.rotation.z = roll;

    rig.hips.rotation.y = 0.1 * s0 * run;
    rig.hips.rotation.z = 0.035 * Math.sin(phase + Math.PI / 2) * run;
    rig.chest.rotation.y = -0.15 * s0 * run;
    rig.chest.rotation.x = 0.04 * Math.cos(phase * 2) * run;
    rig.head.rotation.x = -lean * 0.8 + 0.03 * air;
    rig.head.rotation.y = 0.12 * s0 * run;
    rig.head.rotation.z = -roll * 0.5;

    const hairTargetPitch = 0.85 + 0.22 * Math.sin(phase * 2 + 0.9) * run - vy * 0.035 + 0.25 * air;
    const hairTargetRoll = clamp(this.lateralVelocity * 0.04, -0.6, 0.6) + 0.1 * Math.sin(phase + 1.0) * run;
    const k = 1 - Math.exp(-9 * Math.max(dt, 1 / 60));
    this.hairPitch += (hairTargetPitch - this.hairPitch) * k;
    this.hairRoll += (hairTargetRoll - this.hairRoll) * k;
    rig.hair.bend(this.hairPitch, this.hairRoll);
  }

  reset() {
    this.currentLane = 1;
    this.mesh.position.set(0, this.groundY, 0);
    this.mesh.rotation.set(0, 0, 0);
    this.velocityY = 0;
    this.isGrounded = true;
    this.animationTime = 0;
    this.airBlend = 0;
    this.lateralVelocity = 0;
    this.hairPitch = 0.5;
    this.hairRoll = 0;
    this.applyPose(0, 0, 0, 0);
  }
}
