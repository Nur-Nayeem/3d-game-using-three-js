
export class GameUI {
  private scoreElement: HTMLDivElement;
  private overlay: HTMLDivElement;
  private pauseOverlay: HTMLDivElement;

  constructor(
    onRestart: () => void,
    onResume: () => void
  ) {
    // Score
    this.scoreElement = document.createElement('div');

    this.scoreElement.className = 'score';
    this.scoreElement.textContent = 'Score: 0';

    document.body.appendChild(this.scoreElement);

    // Game over overlay
    this.overlay = document.createElement('div');
    this.overlay.className = 'game-over';

    const title = document.createElement('h1');
    title.textContent = 'GAME OVER';

    const restart = document.createElement('button');
    restart.textContent = 'RESTART';

    restart.addEventListener('click', onRestart);

    this.overlay.append(title, restart);
    document.body.appendChild(this.overlay);

    // Pause overlay
    this.pauseOverlay = document.createElement('div');
    this.pauseOverlay.className = 'game-over';

    const pauseTitle = document.createElement('h1');
    pauseTitle.textContent = 'PAUSED';
    pauseTitle.style.color = '#60a5fa';

    const resume = document.createElement('button');
    resume.textContent = 'RESUME';

    resume.addEventListener('click', onResume);

    this.pauseOverlay.append(pauseTitle, resume);

    document.body.appendChild(this.pauseOverlay);

    this.pauseOverlay.style.display = 'none';
  }

  updateScore(score: number) {
    this.scoreElement.textContent =
      `Score: ${Math.floor(score)}`;
  }

  showGameOver() {
    this.overlay.style.display = 'flex';
  }

  hideGameOver() {
    this.overlay.style.display = 'none';
  }

  showPause() {
    this.pauseOverlay.style.display = 'flex';
  }

  hidePause() {
    this.pauseOverlay.style.display = 'none';
  }
}
