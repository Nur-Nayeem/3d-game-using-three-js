interface MobileControlCallbacks {
  left: () => void;
  right: () => void;
  jump: () => void;
  pause: () => void;
}

export class MobileControls {
  private readonly container: HTMLDivElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly callbacks: MobileControlCallbacks;
  private pointerStart: { x: number; y: number; id: number } | null = null;

  constructor(canvas: HTMLCanvasElement, callbacks: MobileControlCallbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;

    this.container = document.createElement('div');
    this.container.className = 'mobile-controls';
    this.container.innerHTML = `
      <div class="swipe-hint">SWIPE  ←  →  ·  ↑ JUMP</div>
      <button class="control-button pause" aria-label="Pause">Ⅱ</button>
    `;
    document.body.appendChild(this.container);

    this.container.querySelector<HTMLButtonElement>('.pause')?.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.callbacks.pause();
    });

    this.canvas.addEventListener('pointerdown', this.onPointerDown, { passive: true });
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointercancel', this.onPointerCancel);
  }

  private onPointerDown = (event: PointerEvent) => {
    if (event.pointerType !== 'touch') return;
    this.pointerStart = { x: event.clientX, y: event.clientY, id: event.pointerId };
  };

  private onPointerUp = (event: PointerEvent) => {
    const start = this.pointerStart;
    this.pointerStart = null;
    if (!start || event.pointerType !== 'touch' || start.id !== event.pointerId) return;

    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    const threshold = 38;

    if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) this.callbacks.left();
      else this.callbacks.right();
    } else if (dy < 0) {
      this.callbacks.jump();
    }
  };

  private onPointerCancel = () => {
    this.pointerStart = null;
  };

  destroy() {
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerCancel);
    this.container.remove();
  }
}
