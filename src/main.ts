
import * as THREE from 'three';
import './style.css';

import { World } from './game/World';
import { Road } from './game/Road';
import { Player } from './game/Player';
import { Obstacles } from './game/Obstacles';
import { Coins } from './game/Coins';
import { GameUI } from './game/GameUI';
import { checkCollision } from './game/Collision';
import { MobileControls } from './game/MobileControls';

// Initialize game objects
const world = new World();

const road = new Road();
const player = new Player(world.scene);
const obstacles = new Obstacles(world.scene);
const coins = new Coins(world.scene);

world.scene.add(road.group);

// Game variables
const clock = new THREE.Timer();
clock.connect(document);

let score = 0;
const savedHighestScore = Number(localStorage.getItem('sunset-run-high-score') ?? 0);
let highestScore = Number.isFinite(savedHighestScore) ? savedHighestScore : 0;
let gameSpeed = 12;
let gameOver = false;
let paused = false;

// UI
const ui = new GameUI(
  () => restartGame(),
  () => togglePause(false)
);

// Keyboard controls
window.addEventListener('keydown', (event) => {
  if (gameOver) return;

  // Pause / Resume
  if (event.key === 'Escape') {
    togglePause();
    return;
  }

  // Ignore movement when paused
  if (paused) return;

  if (
    event.key === 'ArrowLeft' ||
    event.key.toLowerCase() === 'a'
  ) {
    event.preventDefault();
    player.moveLeft();
  }

  if (
    event.key === 'ArrowRight' ||
    event.key.toLowerCase() === 'd'
  ) {
    event.preventDefault();
    player.moveRight();
  }

  if (
    event.code === 'Space' ||
    event.key === 'ArrowUp'
  ) {
    event.preventDefault();
    player.jump();
  }
});
// Collision detection
function checkGameCollisions() {
  const playerMesh = player.mesh;

  // Obstacle collision
  for (const obstacle of obstacles.getObstacles()) {
    if (checkCollision(playerMesh, obstacle)) {
      endGame();
      return;
    }
  }

  // Coin collection
  for (const coin of coins.getCoins()) {
    if (!coin.visible || coin.userData.collected) continue;

    if (checkCollision(playerMesh, coin)) {
      coins.collect(coin);
      score += 1;
    }
  }
}

// End game
function endGame() {
  gameOver = true;
  highestScore = Math.max(highestScore, score);
  localStorage.setItem('sunset-run-high-score', String(highestScore));
  ui.showGameOver(score, highestScore);
}

// Restart game
function restartGame() {
  score = 0;
  gameSpeed = 12;

  gameOver = false;
  paused = false;

  player.reset();
  obstacles.reset();
  coins.reset();

  clock.reset();

  ui.updateScore(score);
  ui.hideGameOver();
  ui.hidePause();
}

function togglePause(force?: boolean) {
  if (gameOver) return;

  paused = force ?? !paused;

  if (paused) {
    ui.showPause();
  } else {
    ui.hidePause();
  }
}


new MobileControls(world.renderer.domElement, {
  left: () => {
    if (!gameOver && !paused) {
      player.moveLeft();
    }
  },

  right: () => {
    if (!gameOver && !paused) {
      player.moveRight();
    }
  },

  jump: () => {
    if (!gameOver && !paused) {
      player.jump();
    }
  },

  pause: () => {
    togglePause();
  }
});

// Main animation loop

function animate() {
  requestAnimationFrame(animate);

  clock.update();
  const deltaTime = Math.min(Math.max(clock.getDelta(), 0), 0.05);

  if (!gameOver && !paused) {
    gameSpeed = Math.min(12 + Math.floor(score / 20), 24);

    player.update(deltaTime, gameSpeed);

    world.update(deltaTime, gameSpeed);

    road.update(deltaTime, gameSpeed);

    obstacles.update(deltaTime, gameSpeed);

    coins.update(deltaTime, gameSpeed);

    checkGameCollisions();

    ui.updateScore(score);
  }

  world.render();
}


animate();

// Responsive screen
window.addEventListener('resize', () => {
  world.resize();
});

