/**
 * Handles pure keyboard controls (WASD/Arrows, [J] Attack, [Q] Heavy Slash, [U] Dash Strike, [R] Stealth, [Space] Dodge, [1]/[2] HP/MP)
 * plus optional mouse tracking for F9 debug coordinates.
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
    this.dashStrikeQueued = false;
    this.stealthQueued = false;
    this.ariseQueued = false;
    this.usePotionQueued = null;
    this.skipRunningQueued = false;
    this.debugToggleQueued = false;
    this.panelToggleQueued = null;

    this._onKeyDown = (e) => {
      // Dev shortcuts have their own listeners and must not queue a skill.
      if (e.ctrlKey && e.shiftKey && (e.code === 'KeyU' || e.code === 'KeyQ')) return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) {
          this.dashQueued = true;
        }
      } else if (
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        e.preventDefault();
      } else if ((e.code === 'KeyF' || e.code === 'KeyE') && !e.repeat) {
        this.interactQueued = true;
      } else if (e.code === 'KeyJ' && !e.repeat) {
        this.attackQueued = true;
      } else if (e.code === 'KeyQ' && !e.repeat) {
        this.heavySlashQueued = true;
      } else if (e.code === 'KeyU' && !e.repeat) {
        this.dashStrikeQueued = true;
      } else if (e.code === 'KeyR' && !e.repeat) {
        this.stealthQueued = true;
      } else if (e.code === 'KeyG' && !e.repeat && !e.ctrlKey && !e.shiftKey) {
        this.ariseQueued = true;
      } else if ((e.code === 'Digit1' || e.code === 'Numpad1') && !e.repeat) {
        this.usePotionQueued = 'item_small_health_potion';
      } else if ((e.code === 'Digit2' || e.code === 'Numpad2') && !e.repeat) {
        this.usePotionQueued = 'item_small_mana_potion';
      } else if (e.code === 'F9' && !e.repeat) {
        e.preventDefault();
        this.debugToggleQueued = true;
      } else if (e.key === '?' && !e.repeat) {
        this.skipRunningQueued = true;
      } else if (
        (e.code === 'KeyC' || e.code === 'KeyT' || e.code === 'KeyB' || e.code === 'KeyI' || e.code === 'KeyK' || e.code === 'Escape') &&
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

    this._onBlur = () => {
      this.keys.clear();
      this.clearQueued();
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    this.canvas.addEventListener('mousemove', this._onMouseMove);
  }

  /**
   * Returns normalized 8-directional movement vector from WASD / Arrow keys.
   */
  getMoveVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;

    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.SQRT2;
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  clearQueued() {
    this.dashQueued = false;
    this.interactQueued = false;
    this.attackQueued = false;
    this.heavySlashQueued = false;
    this.dashStrikeQueued = false;
    this.stealthQueued = false;
    this.ariseQueued = false;
    this.usePotionQueued = null;
    this.skipRunningQueued = false;
    this.debugToggleQueued = false;
    this.panelToggleQueued = null;
  }

  isAttackHeld() {
    return this.keys.has('KeyJ');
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

  consumeAttack(allowHold = false) {
    if (this.attackQueued) {
      this.attackQueued = false;
      return true;
    }
    return Boolean(allowHold && this.isAttackHeld());
  }

  consumeHeavySlash() {
    if (this.heavySlashQueued) {
      this.heavySlashQueued = false;
      return true;
    }
    return false;
  }

  consumeDashStrike() {
    if (this.dashStrikeQueued) {
      this.dashStrikeQueued = false;
      return true;
    }
    return false;
  }

  consumeStealth() {
    if (this.stealthQueued) {
      this.stealthQueued = false;
      return true;
    }
    return false;
  }

  consumeArise() {
    if (this.ariseQueued) {
      this.ariseQueued = false;
      return true;
    }
    return false;
  }

  consumeUsePotion() {
    const itemId = this.usePotionQueued;
    this.usePotionQueued = null;
    return itemId;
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
