/**
 * Scene 0A: Hunter Association Profile screen (HỒ SƠ HIỆP HỘI THỢ SĂN).
 */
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
