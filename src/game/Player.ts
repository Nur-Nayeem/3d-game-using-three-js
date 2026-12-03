import * as THREE from 'three';

export class Player {
  readonly mesh: THREE.Group;
  private readonly visual = new THREE.Group();

  private readonly lanes = [-3, 0, 3];
  private currentLane = 1;
  private readonly moveSpeed = 19;
  private readonly gravity = 25;
  private readonly jumpForce = 12;
  private readonly body = new THREE.Group();
  private readonly leftLeg = new THREE.Group();
  private readonly rightLeg = new THREE.Group();
  private readonly leftKnee = new THREE.Group();
  private readonly rightKnee = new THREE.Group();
  private readonly leftFoot = new THREE.Group();
  private readonly rightFoot = new THREE.Group();
  private readonly leftArm = new THREE.Group();
  private readonly rightArm = new THREE.Group();
  private readonly leftElbow = new THREE.Group();
  private readonly rightElbow = new THREE.Group();
  private readonly groundY = 0.06;
  private velocityY = 0;
  private isGrounded = true;
  private animationTime = 0;
  private difficultyScale = 1;

  constructor(scene: THREE.Scene) {
    this.mesh = new THREE.Group();
    this.mesh.position.set(0, this.groundY, 0);

    // === Materials matching 2nd image ===
    const skin = new THREE.MeshStandardMaterial({ color: 0xe8b48a, roughness: 0.75, flatShading: false });
    const tank = new THREE.MeshStandardMaterial({ color: 0x1a2332, roughness: 0.7, flatShading: false }); // dark navy
    const pants = new THREE.MeshStandardMaterial({ color: 0xf0e6d4, roughness: 0.8, flatShading: false }); // cream / beige
    const hair = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.85, flatShading: false });
    const red = new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.6, flatShading: false }); // headband + wristband
    const eye = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.4 });

    // ====================== TORSO / TANK TOP ======================
    // Main torso (slightly tapered)
    const torso = this.shadowMesh(new THREE.CapsuleGeometry(0.30, 0.55, 12, 20), tank);
    torso.position.y = 1.38;
    torso.scale.set(1.05, 1, 0.85);
    this.body.add(torso);

    // Slight waist pinch for more natural shape
    const waist = this.shadowMesh(new THREE.CylinderGeometry(0.27, 0.31, 0.18, 16), tank);
    waist.position.y = 1.08;
    waist.scale.z = 0.82;
    this.body.add(waist);

    // Soft shoulder / armhole feel
    for (const side of [-1, 1]) {
      const armhole = this.shadowMesh(new THREE.SphereGeometry(0.09, 12, 10), tank);
      armhole.position.set(side * 0.32, 1.62, 0);
      armhole.scale.set(0.7, 1.1, 0.85);
      this.body.add(armhole);
    }

    // ====================== NECK + HEAD ======================
    const neck = this.shadowMesh(new THREE.CylinderGeometry(0.11, 0.13, 0.18, 12), skin);
    neck.position.y = 1.72;
    this.body.add(neck);

    const head = this.shadowMesh(new THREE.SphereGeometry(0.265, 24, 18), skin);
    head.scale.set(0.92, 1.05, 0.95);
    head.position.y = 2.02;
    this.body.add(head);

    // ====================== HAIR (messy short style) ======================
    // Base hair cap
    const hairCap = this.shadowMesh(new THREE.SphereGeometry(0.28, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), hair);
    hairCap.scale.set(0.98, 1.05, 1.02);
    hairCap.position.y = 2.08;
    this.body.add(hairCap);

    // Spiky / messy locks on top and back
    const spikes = [
      { x: 0, y: 2.28, z: -0.05, sx: 0.9, sy: 1.3, sz: 0.7, rx: -0.3 },
      { x: 0.12, y: 2.25, z: -0.08, sx: 0.7, sy: 1.1, sz: 0.6, rx: -0.25 },
      { x: -0.12, y: 2.25, z: -0.08, sx: 0.7, sy: 1.1, sz: 0.6, rx: -0.25 },
      { x: 0.18, y: 2.18, z: 0.02, sx: 0.55, sy: 0.9, sz: 0.5, rx: 0.1 },
      { x: -0.18, y: 2.18, z: 0.02, sx: 0.55, sy: 0.9, sz: 0.5, rx: 0.1 },
      { x: 0, y: 2.12, z: -0.22, sx: 1.1, sy: 0.85, sz: 0.7, rx: -0.4 }, // back
    ];
    for (const s of spikes) {
      const spike = this.shadowMesh(new THREE.SphereGeometry(0.12, 10, 8), hair);
      spike.position.set(s.x, s.y, s.z);
      spike.scale.set(s.sx, s.sy, s.sz);
      spike.rotation.x = s.rx;
      this.body.add(spike);
    }

    // Red headband
    const headband = this.shadowMesh(new THREE.TorusGeometry(0.255, 0.038, 8, 24), red);
    headband.position.y = 2.12;
    headband.rotation.x = Math.PI / 2;
    headband.scale.set(1, 0.95, 1);
    this.body.add(headband);

    // Ears
    for (const side of [-1, 1]) {
      const ear = this.shadowMesh(new THREE.SphereGeometry(0.06, 10, 8), skin);
      ear.scale.set(0.65, 1, 0.7);
      ear.position.set(side * 0.25, 2.0, 0.02);
      this.body.add(ear);
    }

    // Simple face (front-facing)
    for (const side of [-1, 1]) {
      const eyeWhite = this.shadowMesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff }));
      eyeWhite.scale.set(0.75, 1, 0.35);
      eyeWhite.position.set(side * 0.1, 2.05, 0.24);
      this.body.add(eyeWhite);

      const pupil = this.shadowMesh(new THREE.SphereGeometry(0.022, 8, 6), eye);
      pupil.position.set(side * 0.098, 2.045, 0.26);
      this.body.add(pupil);
    }

    const nose = this.shadowMesh(new THREE.SphereGeometry(0.035, 8, 6), skin);
    nose.scale.set(0.7, 0.6, 0.75);
    nose.position.set(0, 1.98, 0.26);
    this.body.add(nose);

    // ====================== BAGGY PANTS ======================
    // Upper pants (baggy)
    const upperPants = this.shadowMesh(new THREE.CylinderGeometry(0.34, 0.38, 0.38, 18), pants);
    upperPants.position.y = 0.92;
    upperPants.scale.set(1, 1, 0.9);
    this.body.add(upperPants);

    // Extra volume / folds for baggy look
    for (const side of [-1, 1]) {
      const fold = this.shadowMesh(new THREE.SphereGeometry(0.18, 12, 10), pants);
      fold.position.set(side * 0.22, 0.85, 0.05);
      fold.scale.set(0.9, 1.2, 0.85);
      this.body.add(fold);
    }

    // ====================== LEGS ======================
    this.leftLeg.position.set(-0.17, 0.95, 0);
    this.rightLeg.position.set(0.17, 0.95, 0);

    const legParts = [
      { leg: this.leftLeg, knee: this.leftKnee, foot: this.leftFoot },
      { leg: this.rightLeg, knee: this.rightKnee, foot: this.rightFoot }
    ];

    for (const { leg, knee, foot } of legParts) {
      // Upper leg (baggy)
      const upper = this.shadowMesh(new THREE.CapsuleGeometry(0.16, 0.32, 10, 16), pants);
      upper.scale.set(1.15, 1, 1.1);
      upper.position.y = -0.22;
      leg.add(upper);

      // Knee joint
      knee.position.y = -0.48;
      leg.add(knee);

      const kneeBall = this.shadowMesh(new THREE.SphereGeometry(0.13, 14, 12), pants);
      kneeBall.scale.set(1.05, 0.85, 1);
      knee.add(kneeBall);

      // Lower leg (still baggy but tapering a bit)
      const lower = this.shadowMesh(new THREE.CapsuleGeometry(0.13, 0.34, 10, 14), pants);
      lower.scale.set(1.2, 1, 1.15);
      lower.position.y = -0.22;
      knee.add(lower);

      // Extra baggy volume near ankle
      const ankleBag = this.shadowMesh(new THREE.SphereGeometry(0.14, 12, 10), pants);
      ankleBag.position.y = -0.38;
      ankleBag.scale.set(1.1, 0.7, 1.15);
      knee.add(ankleBag);

      // Foot (bare)
      foot.position.y = -0.42;
      knee.add(foot);

      const footMesh = this.shadowMesh(new THREE.SphereGeometry(0.13, 14, 12), skin);
      footMesh.scale.set(0.9, 0.55, 1.45);
      footMesh.position.set(0, -0.02, 0.08);
      foot.add(footMesh);

      // Simple toes suggestion
      const toe = this.shadowMesh(new THREE.SphereGeometry(0.07, 10, 8), skin);
      toe.scale.set(1.3, 0.5, 0.8);
      toe.position.set(0, -0.04, 0.18);
      foot.add(toe);

      this.visual.add(leg);
    }

    // ====================== ARMS ======================
    this.leftArm.position.set(-0.36, 1.62, 0);
    this.rightArm.position.set(0.36, 1.62, 0);

    const armParts = [
      { arm: this.leftArm, elbow: this.leftElbow, isLeft: true },
      { arm: this.rightArm, elbow: this.rightElbow, isLeft: false }
    ];

    for (const { arm, elbow, isLeft } of armParts) {
      const sign = isLeft ? -1 : 1;

      // Shoulder
      const shoulder = this.shadowMesh(new THREE.SphereGeometry(0.11, 14, 12), skin);
      shoulder.position.set(sign * 0.03, -0.02, 0);
      arm.add(shoulder);

      // Upper arm
      const upperArm = this.shadowMesh(new THREE.CapsuleGeometry(0.09, 0.32, 10, 14), skin);
      upperArm.position.set(sign * 0.06, -0.24, 0);
      upperArm.rotation.z = sign * -0.15;
      arm.add(upperArm);

      // Elbow
      elbow.position.set(sign * 0.08, -0.42, 0.02);
      arm.add(elbow);

      const elbowBall = this.shadowMesh(new THREE.SphereGeometry(0.08, 12, 10), skin);
      elbow.add(elbowBall);

      // Forearm
      const forearm = this.shadowMesh(new THREE.CapsuleGeometry(0.07, 0.30, 10, 14), skin);
      forearm.position.set(sign * 0.02, -0.18, 0.03);
      elbow.add(forearm);

      // Red wristband (only left arm like the reference)
      if (isLeft) {
        const wristband = this.shadowMesh(new THREE.CylinderGeometry(0.085, 0.085, 0.09, 12), red);
        wristband.position.set(sign * 0.03, -0.34, 0.03);
        elbow.add(wristband);
      }

      // Hand
      const hand = this.shadowMesh(new THREE.SphereGeometry(0.075, 14, 12), skin);
      hand.scale.set(0.9, 1.1, 0.65);
      hand.position.set(sign * 0.02, -0.36, 0.04);
      elbow.add(hand);

      // Thumb
      const thumb = this.shadowMesh(new THREE.CapsuleGeometry(0.025, 0.07, 6, 8), skin);
      thumb.position.set(sign * 0.07, -0.33, 0.07);
      thumb.rotation.z = sign * -0.6;
      elbow.add(thumb);

      this.body.add(arm);
    }

    // Final assembly
    this.visual.rotation.y = Math.PI; // face away from camera
    this.visual.add(this.body);
    this.mesh.add(this.visual);

    this.mesh.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });

    scene.add(this.mesh);
  }

  private shadowMesh(geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  // ===== Movement & Animation (unchanged) =====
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

    const targetX = this.lanes[this.currentLane];
    const lateralError = targetX - this.mesh.position.x;
    this.mesh.position.x += lateralError * (1 - Math.exp(-this.moveSpeed * this.difficultyScale * dt));
    this.mesh.rotation.y = THREE.MathUtils.clamp(-lateralError * 0.075, -0.22, 0.22);

    if (!this.isGrounded) {
      this.velocityY -= this.gravity * this.difficultyScale * dt;
      this.mesh.position.y += this.velocityY * dt;
      if (this.mesh.position.y <= this.groundY) {
        this.mesh.position.y = this.groundY;
        this.velocityY = 0;
        this.isGrounded = true;
      }
    }

    const phase = this.animationTime * 14;
    const stride = this.isGrounded ? Math.sin(phase) : 0.12;
    const leftLift = Math.max(0, Math.sin(phase));
    const rightLift = Math.max(0, Math.sin(phase + Math.PI));
    const bounce = this.isGrounded ? (0.025 + Math.abs(Math.sin(phase)) * 0.04) : 0;

    this.body.position.y = bounce;
    this.body.rotation.x = this.isGrounded ? 0.22 + stride * 0.04 : 0.18;
    this.body.rotation.y = this.isGrounded ? Math.sin(phase) * 0.03 : 0;
    this.body.rotation.z = this.isGrounded ? Math.sin(phase + Math.PI / 2) * 0.03 : -this.velocityY * 0.006;

    this.leftLeg.rotation.x = stride * 0.7;
    this.rightLeg.rotation.x = -stride * 0.7;

    const leftRecovery = Math.max(0, -Math.sin(phase));
    const rightRecovery = Math.max(0, -Math.sin(phase + Math.PI));

    this.leftKnee.rotation.x = leftLift * 0.8 + leftRecovery * 0.2;
    this.rightKnee.rotation.x = rightLift * 0.8 + rightRecovery * 0.2;
    this.leftFoot.rotation.x = -leftLift * 0.28 + leftRecovery * 0.15;
    this.rightFoot.rotation.x = -rightLift * 0.28 + rightRecovery * 0.15;

    this.leftArm.rotation.x = -stride * 0.75;
    this.rightArm.rotation.x = stride * 0.75;
    this.leftArm.rotation.z = -0.1;
    this.rightArm.rotation.z = 0.1;

    this.leftElbow.rotation.x = 0.18 + leftLift * 0.16;
    this.rightElbow.rotation.x = 0.18 + rightLift * 0.16;
    this.leftElbow.rotation.z = -0.1 + leftLift * 0.15;
    this.rightElbow.rotation.z = 0.1 - rightLift * 0.15;
  }

  reset() {
    this.currentLane = 1;
    this.mesh.position.set(0, this.groundY, 0);
    this.mesh.rotation.set(0, 0, 0);
    this.body.position.set(0, 0, 0);
    this.leftLeg.rotation.set(0, 0, 0);
    this.rightLeg.rotation.set(0, 0, 0);
    this.leftKnee.rotation.set(0, 0, 0);
    this.rightKnee.rotation.set(0, 0, 0);
    this.leftFoot.rotation.set(0, 0, 0);
    this.rightFoot.rotation.set(0, 0, 0);
    this.leftArm.rotation.set(0, 0, 0);
    this.rightArm.rotation.set(0, 0, 0);
    this.leftElbow.rotation.set(0, 0, 0);
    this.rightElbow.rotation.set(0, 0, 0);
    this.velocityY = 0;
    this.isGrounded = true;
    this.animationTime = 0;
  }
}