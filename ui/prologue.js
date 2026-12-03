/**
 * Scene 0: Character Selection screen (CHỌN THỢ SĂN) & Hunter Association Profile screen.
 */
export class CharacterSelectUI {
  constructor() {
    this.screenEl = document.getElementById('character-select-screen');
    this.btnStartEl = document.getElementById('btn-start-journey');
    this.btnSkipEl = document.getElementById('btn-charselect-skip');
  }

  show({ onStart, onSkip }) {
    if (!this.screenEl) return;
    this.screenEl.classList.remove('hidden');

    if (this.btnStartEl) {
      this.btnStartEl.onclick = () => {
        this.hide();
        onStart?.();
      };
    }

    if (this.btnSkipEl) {
      this.btnSkipEl.onclick = () => {
        this.hide();
        onSkip?.();
      };
    }
  }

  hide() {
    this.screenEl?.classList.add('hidden');
  }
}

export class PrologueProfileUI {
  constructor() {
    this.screenEl = document.getElementById('hunter-profile-screen');
    this.btnContinueEl = document.getElementById('btn-prologue-continue');
    this.btnSkipEl = document.getElementById('btn-prologue-skip');
  }

  show({ onContinue, onSkip }) {
    if (!this.screenEl) return;
    this.screenEl.classList.remove('hidden');

    this.btnContinueEl.onclick = () => {
      this.hide();
      onContinue?.();
    };

    this.btnSkipEl.onclick = () => {
      this.hide();
      onSkip?.();
    };
  }

  hide() {
    this.screenEl?.classList.add('hidden');
  }
}
