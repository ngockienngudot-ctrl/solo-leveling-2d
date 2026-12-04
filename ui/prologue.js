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
    this._animDone = false;
    this._stampPlayed = false;
    this._timers = [];
    this._onKeyDown = null;
    this._onScreenClick = null;
  }

  _playStampSound() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const actx = new AudioCtx();
      const now = actx.currentTime;

      // Deep stamp thud
      const osc = actx.createOscillator();
      const gain = actx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.19);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
      osc.connect(gain);
      gain.connect(actx.destination);
      osc.start(now);
      osc.stop(now + 0.22);

      // Crisp mechanical stamp snap
      const bufSize = Math.floor(actx.sampleRate * 0.08);
      const buf = actx.createBuffer(1, bufSize, actx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
      }
      const noise = actx.createBufferSource();
      noise.buffer = buf;
      const filter = actx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, now);
      const nGain = actx.createGain();
      nGain.gain.setValueAtTime(0.18, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(actx.destination);
      noise.start(now);
    } catch {
      // Ignore audio autoplay restriction cleanly
    }
  }

  _clearSequence() {
    for (const tid of this._timers) {
      clearTimeout(tid);
    }
    this._timers = [];
    if (this._onKeyDown) {
      window.removeEventListener('keydown', this._onKeyDown);
      this._onKeyDown = null;
    }
    if (this._onScreenClick && this.screenEl) {
      this.screenEl.removeEventListener('click', this._onScreenClick);
      this._onScreenClick = null;
    }
  }

  _finishAnimationImmediately() {
    if (this._animDone) return;
    this._animDone = true;
    for (const tid of this._timers) {
      clearTimeout(tid);
    }
    this._timers = [];
    this.screenEl?.classList.add('dossier-instant');
    if (this.btnContinueEl) {
      this.btnContinueEl.disabled = false;
    }
    if (!this._stampPlayed) {
      this._stampPlayed = true;
      this._playStampSound();
    }
  }

  show({ onContinue, onSkip }) {
    if (!this.screenEl) return;
    this._clearSequence();

    this.screenEl.classList.remove('hidden', 'dossier-animate', 'dossier-instant');
    // Force reflow so re-opening restarts keyframes cleanly
    void this.screenEl.offsetWidth;
    this.screenEl.classList.add('dossier-animate');

    this._animDone = false;
    this._stampPlayed = false;
    if (this.btnContinueEl) {
      this.btnContinueEl.disabled = true;
    }

    this._timers.push(
      setTimeout(() => {
        if (!this._stampPlayed) {
          this._stampPlayed = true;
          this._playStampSound();
        }
      }, 1460)
    );

    this._timers.push(
      setTimeout(() => {
        this._animDone = true;
        if (this.btnContinueEl) {
          this.btnContinueEl.disabled = false;
        }
      }, 1680)
    );

    this._onScreenClick = (e) => {
      if (e.target && e.target.closest('#btn-prologue-skip')) {
        return;
      }
      if (!this._animDone) {
        e.stopPropagation();
        this._finishAnimationImmediately();
      }
    };
    this.screenEl.addEventListener('click', this._onScreenClick);

    this._onKeyDown = (e) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (!this._animDone) {
          this._finishAnimationImmediately();
        } else {
          this.hide();
          onContinue?.();
        }
      }
    };
    window.addEventListener('keydown', this._onKeyDown);

    if (this.btnContinueEl) {
      this.btnContinueEl.onclick = () => {
        if (!this._animDone) {
          this._finishAnimationImmediately();
          return;
        }
        this.hide();
        onContinue?.();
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
    this._clearSequence();
    this.screenEl?.classList.remove('dossier-animate', 'dossier-instant');
    this.screenEl?.classList.add('hidden');
  }
}
