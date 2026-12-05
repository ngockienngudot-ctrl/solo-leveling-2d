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
    this.attackQueued = false;
    this.heavySlashQueued = false;
    this.usePotionQueued = false;
    this.skipRunningQueued = false;
    this.debugToggleQueued = false;
    this.panelToggleQueued = null;

    this._onKeyDown = (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) {
          this.dashQueued = true;
        }
      } else if ((e.code === 'KeyF' || e.code === 'KeyE') && !e.repeat) {
        this.interactQueued = true;
      } else if (e.code === 'KeyJ' && !e.repeat) {
        this.attackQueued = true;
      } else if (e.code === 'KeyQ' && !e.repeat) {
        this.heavySlashQueued = true;
      } else if ((e.code === 'Digit1' || e.code === 'Numpad1') && !e.repeat) {
        this.usePotionQueued = true;
      } else if (e.code === 'F9' && !e.repeat) {
        e.preventDefault();
        this.debugToggleQueued = true;
      } else if (e.key === '?' && !e.repeat) {
        this.skipRunningQueued = true;
      } else if (
        (e.code === 'KeyC' || e.code === 'KeyI' || e.code === 'KeyK' || e.code === 'Escape') &&
        !e.repeat
      ) {
        this.panelToggleQueued = e.code;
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

    this._onMouseDown = (e) => {
      if (e.button === 0) {
        this.attackQueued = true;
      }
    };

    this._onBlur = () => {
      this.keys.clear();
      this.dashQueued = false;
      this.interactQueued = false;
      this.attackQueued = false;
      this.heavySlashQueued = false;
      this.usePotionQueued = false;
      this.skipRunningQueued = false;
      this.debugToggleQueued = false;
      this.panelToggleQueued = null;
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    this.canvas.addEventListener('mousemove', this._onMouseMove);
    this.canvas.addEventListener('mousedown', this._onMouseDown);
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

  consumeAttack() {
    if (this.attackQueued) {
      this.attackQueued = false;
      return true;
    }
    return false;
  }

  consumeHeavySlash() {
    if (this.heavySlashQueued) {
      this.heavySlashQueued = false;
      return true;
    }
    return false;
  }

  consumeUsePotion() {
    if (this.usePotionQueued) {
      this.usePotionQueued = false;
      return true;
    }
    return false;
  }

  consumeSkipRunning() {
    if (this.skipRunningQueued) {
      this.skipRunningQueued = false;
      return true;
    }
    return false;
  }

  consumeDebugToggle() {
    if (this.debugToggleQueued) {
      this.debugToggleQueued = false;
      return true;
    }
    return false;
  }

  consumePanelToggle() {
    const code = this.panelToggleQueued;
    this.panelToggleQueued = null;
    return code;
  }

  getMouseWorld(camera) {
    return {
      x: this.mouseScreen.x + camera.x,
      y: this.mouseScreen.y + camera.y,
    };
  }
}
