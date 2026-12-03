
import * as THREE from 'three';

export class Player {
  mesh: THREE.Mesh;

  // Lane positions
  private lanes = [-3, 0, 3];
  private currentLane = 1;

  // Movement settings
  private moveSpeed = 10;

  // Jump physics
  private velocityY = 0;
  private gravity = 22;
  private jumpForce = 9;
  private isGrounded = true;

  // Animation
  private animationTime = 0;

  constructor(scene: THREE.Scene) {
    const geometry = new THREE.BoxGeometry(1, 2, 1);

    const material = new THREE.MeshStandardMaterial({
      color: 0x0066ff,
      roughness: 0.5
    });

    this.mesh = new THREE.Mesh(geometry, material);

    this.mesh.position.set(0, 1, 0);
    this.mesh.castShadow = true;

    scene.add(this.mesh);
  }

  moveLeft() {
    if (this.currentLane > 0) {
      this.currentLane--;
    }
  }

  moveRight() {
    if (this.currentLane < 2) {
      this.currentLane++;
    }
  }

  jump() {
    if (this.isGrounded) {
      this.velocityY = this.jumpForce;
      this.isGrounded = false;
    }
  }

  update(deltaTime: number) {
    this.animationTime += deltaTime;

    // Smooth lane movement
    const targetX = this.lanes[this.currentLane];

    this.mesh.position.x = THREE.MathUtils.damp(
      this.mesh.position.x,
      targetX,
      this.moveSpeed,
      deltaTime
    );

    // Jump physics
    if (!this.isGrounded) {
      this.velocityY -= this.gravity * deltaTime;

      this.mesh.position.y +=
        this.velocityY * deltaTime;

      this.mesh.rotation.z = 0;

      if (this.mesh.position.y <= 1) {
        this.mesh.position.y = 1;
        this.velocityY = 0;
        this.isGrounded = true;
      }
    } else {
      // Running animation
      this.mesh.position.y =
        1 + Math.abs(Math.sin(this.animationTime * 10)) * 0.08;

      // Slight body rotation
      this.mesh.rotation.z =
        Math.sin(this.animationTime * 10) * 0.04;
    }
  }

  reset() {
    this.currentLane = 1;

    this.mesh.position.set(0, 1, 0);
    this.mesh.rotation.set(0, 0, 0);

    this.velocityY = 0;
    this.isGrounded = true;
    this.animationTime = 0;
  }
}
