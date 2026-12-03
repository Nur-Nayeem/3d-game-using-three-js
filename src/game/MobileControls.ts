
interface MobileControlCallbacks {
  left: () => void;
  right: () => void;
  jump: () => void;
  pause: () => void;
}

export class MobileControls {
  private container: HTMLDivElement;

  constructor(callbacks: MobileControlCallbacks) {
    this.container = document.createElement('div');
    this.container.className = 'mobile-controls';

    this.container.innerHTML = `
      <button class="control-button left">◀</button>
      <button class="control-button right">▶</button>
      <button class="control-button jump">JUMP</button>
      <button class="control-button pause">Ⅱ</button>
    `;

    document.body.appendChild(this.container);

    this.addButtonListener('.left', callbacks.left);
    this.addButtonListener('.right', callbacks.right);
    this.addButtonListener('.jump', callbacks.jump);
    this.addButtonListener('.pause', callbacks.pause);
  }

  private addButtonListener(
    selector: string,
    callback: () => void
  ) {
    const button = this.container.querySelector<HTMLButtonElement>(
      selector
    );

    button?.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      callback();
    });
  }

  destroy() {
    this.container.remove();
  }
}
