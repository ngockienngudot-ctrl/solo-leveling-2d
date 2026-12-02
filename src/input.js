/**
 * Handles keyboard (WASD + Space) and mouse input for top-down 2D controls.
 */
export class InputHandler {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouseScreen = { x: canvas.width / 2, y: canvas.height / 2 };
    this.dashQueued = false;
    this.interactQueued = false;

    this._onKeyDown = (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) {
          this.dashQueued = true;
        }
      } else if ((e.code === 'KeyF' || e.code === 'KeyE') && !e.repeat) {
        this.interactQueued = true;
      }
      this.keys.add(e.code);
    };

    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };

    this._onMouseMove = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouseScreen.x = e.clientX - rect.left;
      this.mouseScreen.y = e.clientY - rect.top;
    };

    this._onBlur = () => {
      this.keys.clear();
      this.dashQueued = false;
      this.interactQueued = false;
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    this.canvas.addEventListener('mousemove', this._onMouseMove);
  }

  /**
   * Returns normalized 8-directional movement vector from WASD keys.
   */
  getMoveVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyW')) y -= 1;
    if (this.keys.has('KeyS')) y += 1;
    if (this.keys.has('KeyA')) x -= 1;
    if (this.keys.has('KeyD')) x += 1;

    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.SQRT2;
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  consumeDash() {
    if (this.dashQueued) {
      this.dashQueued = false;
      return true;
    }
    return false;
  }

  consumeInteract() {
    if (this.interactQueued) {
      this.interactQueued = false;
      return true;
    }
    return false;
  }

  getMouseWorld(camera) {
    return {
      x: this.mouseScreen.x + camera.x,
      y: this.mouseScreen.y + camera.y,
    };
  }
}
