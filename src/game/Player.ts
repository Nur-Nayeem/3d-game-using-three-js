import * as THREE from 'three';

export class Player {
  readonly mesh: THREE.Group;

  private readonly lanes = [-3, 0, 3];
  private currentLane = 1;
  private readonly moveSpeed = 12;
  private readonly gravity = 25;
  private readonly jumpForce = 10.5;
  private readonly body = new THREE.Group();
  private readonly leftLeg = new THREE.Group();
  private readonly rightLeg = new THREE.Group();
  private readonly leftArm = new THREE.Group();
  private readonly rightArm = new THREE.Group();
  private readonly groundY = 0.06;
  private velocityY = 0;
  private isGrounded = true;
  private animationTime = 0;

  constructor(scene: THREE.Scene) {
    this.mesh = new THREE.Group();
    this.mesh.position.set(0, this.groundY, 0);

    const skin = new THREE.MeshStandardMaterial({ color: 0xf2b28d, roughness: 0.72 });
    const jacket = new THREE.MeshStandardMaterial({ color: 0xff6b35, roughness: 0.62 });
    const pants = new THREE.MeshStandardMaterial({ color: 0x18294a, roughness: 0.82 });
    const shoes = new THREE.MeshStandardMaterial({ color: 0xf7f2e8, roughness: 0.58 });
    const hair = new THREE.MeshStandardMaterial({ color: 0x33251f, roughness: 0.92 });
    const accent = new THREE.MeshStandardMaterial({ color: 0x28c7be, roughness: 0.48 });

    const torso = this.shadowMesh(new THREE.CapsuleGeometry(0.43, 0.62, 5, 10), jacket);
    torso.position.y = 1.35;
    this.body.add(torso);

    const bib = this.shadowMesh(new THREE.BoxGeometry(0.5, 0.46, 0.075), accent);
    bib.position.set(0, 1.34, 0.395);
    this.body.add(bib);

    const head = this.shadowMesh(new THREE.SphereGeometry(0.32, 14, 12), skin);
    head.position.y = 2.08;
    this.body.add(head);

    const hairCap = this.shadowMesh(new THREE.SphereGeometry(0.325, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), hair);
    hairCap.position.y = 2.12;
    this.body.add(hairCap);

    const fringe = this.shadowMesh(new THREE.BoxGeometry(0.37, 0.12, 0.13), hair);
    fringe.position.set(0, 2.05, 0.24);
    this.body.add(fringe);

    this.leftLeg.position.set(-0.2, 0.72, 0);
    this.rightLeg.position.set(0.2, 0.72, 0);
    for (const leg of [this.leftLeg, this.rightLeg]) {
      const lower = this.shadowMesh(new THREE.CapsuleGeometry(0.14, 0.47, 3, 7), pants);
      lower.position.y = -0.27;
      leg.add(lower);
      const shoe = this.shadowMesh(new THREE.BoxGeometry(0.3, 0.16, 0.43), shoes);
      shoe.position.set(0, -0.58, 0.11);
      leg.add(shoe);
      this.mesh.add(leg);
    }

    this.leftArm.position.set(-0.48, 1.6, 0);
    this.rightArm.position.set(0.48, 1.6, 0);
    for (const arm of [this.leftArm, this.rightArm]) {
      const sleeve = this.shadowMesh(new THREE.CapsuleGeometry(0.13, 0.48, 3, 7), jacket);
      sleeve.position.y = -0.25;
      sleeve.rotation.z = arm === this.leftArm ? -0.12 : 0.12;
      arm.add(sleeve);
      const hand = this.shadowMesh(new THREE.SphereGeometry(0.14, 10, 8), skin);
      hand.position.y = -0.53;
      arm.add(hand);
      this.mesh.add(arm);
    }

    this.mesh.add(this.body);
    this.mesh.traverse((object) => {
      if (object instanceof THREE.Mesh) object.castShadow = true;
    });
    scene.add(this.mesh);
  }

  private shadowMesh(geometry: THREE.BufferGeometry, material: THREE.Material) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  moveLeft() {
    if (this.currentLane > 0) this.currentLane--;
  }

  moveRight() {
    if (this.currentLane < this.lanes.length - 1) this.currentLane++;
  }

  jump() {
    if (!this.isGrounded) return;
    this.velocityY = this.jumpForce;
    this.isGrounded = false;
  }

  update(deltaTime: number) {
    const dt = Math.min(Math.max(deltaTime, 0), 0.05);
    this.animationTime += dt;

    const targetX = this.lanes[this.currentLane];
    const lateralError = targetX - this.mesh.position.x;
    this.mesh.position.x += lateralError * (1 - Math.exp(-this.moveSpeed * dt));
    this.mesh.rotation.y = THREE.MathUtils.clamp(-lateralError * 0.075, -0.22, 0.22);

    if (!this.isGrounded) {
      this.velocityY -= this.gravity * dt;
      this.mesh.position.y += this.velocityY * dt;
      if (this.mesh.position.y <= this.groundY) {
        this.mesh.position.y = this.groundY;
        this.velocityY = 0;
        this.isGrounded = true;
      }
    }

    const stride = this.isGrounded ? Math.sin(this.animationTime * 13) : 0.35;
    const bounce = this.isGrounded ? Math.abs(Math.sin(this.animationTime * 13)) * 0.055 : 0;
    this.body.position.y = bounce;
    this.body.rotation.z = this.isGrounded ? Math.sin(this.animationTime * 13) * 0.035 : -this.velocityY * 0.012;
    this.leftLeg.rotation.x = stride * 0.62;
    this.rightLeg.rotation.x = -stride * 0.62;
    this.leftArm.rotation.x = -stride * 0.48;
    this.rightArm.rotation.x = stride * 0.48;
  }

  reset() {
    this.currentLane = 1;
    this.mesh.position.set(0, this.groundY, 0);
    this.mesh.rotation.set(0, 0, 0);
    this.body.position.set(0, 0, 0);
    this.leftLeg.rotation.set(0, 0, 0);
    this.rightLeg.rotation.set(0, 0, 0);
    this.leftArm.rotation.set(0, 0, 0);
    this.rightArm.rotation.set(0, 0, 0);
    this.velocityY = 0;
    this.isGrounded = true;
    this.animationTime = 0;
  }
}
