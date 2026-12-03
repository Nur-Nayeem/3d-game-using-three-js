
export class GameUI {
  private scoreElement: HTMLDivElement;
  private overlay: HTMLDivElement;
  private pauseOverlay: HTMLDivElement;
  private finalScoreElement: HTMLParagraphElement;

  constructor(
    onRestart: () => void,
    onResume: () => void
  ) {
    // Score
    this.scoreElement = document.createElement('div');

    this.scoreElement.className = 'score';
    this.scoreElement.textContent = '000000';

    document.body.appendChild(this.scoreElement);

    // Game over overlay
    this.overlay = document.createElement('div');
    this.overlay.className = 'game-over';

    const title = document.createElement('h1');
    title.textContent = 'RUN ENDED';

    this.finalScoreElement = document.createElement('p');
    this.finalScoreElement.className = 'final-score';

    const restart = document.createElement('button');
    restart.textContent = 'RUN AGAIN';

    restart.addEventListener('click', onRestart);

    this.overlay.append(title, this.finalScoreElement, restart);
    document.body.appendChild(this.overlay);

    // Pause overlay
    this.pauseOverlay = document.createElement('div');
    this.pauseOverlay.className = 'game-over';

    const pauseTitle = document.createElement('h1');
    pauseTitle.textContent = 'TAKE A BREATHER';
    pauseTitle.style.color = '#60a5fa';

    const resume = document.createElement('button');
    resume.textContent = 'KEEP RUNNING';

    resume.addEventListener('click', onResume);

    this.pauseOverlay.append(pauseTitle, resume);

    document.body.appendChild(this.pauseOverlay);

    this.pauseOverlay.style.display = 'none';
  }

  updateScore(score: number) {
    this.scoreElement.textContent =
      `${Math.floor(score).toString().padStart(6, '0')}`;
  }

  showGameOver(score: number, highestScore: number) {
    this.finalScoreElement.innerHTML = `YOUR SCORE <strong>${score}</strong><br>HIGHEST SCORE <strong>${highestScore}</strong>`;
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
