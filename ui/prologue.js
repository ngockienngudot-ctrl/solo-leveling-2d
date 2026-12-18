import {
  getUnlockedChapter,
  resetChapterProgress,
  unlockAllChaptersTemp,
} from '../src/sceneManager.js?v=37';

const CHAPTER_SUBTITLES = {
  7: { unlocked: 'Cổng hạng C & Phòng tập', locked: 'Khóa — Hoàn thành Chương 6' },
  8: { unlocked: 'Pháo Đài & Igris', locked: 'Khóa — Hoàn thành Chương 7' },
  1: { unlocked: 'Mở đầu · Đột kích Hạng E', locked: '' },
  2: { unlocked: 'Phòng bệnh & Nhiệm vụ ngày', locked: 'Khóa — Hoàn thành Chương 1' },
  3: { unlocked: 'Hầm Ngục Tức Thời Hạng E', locked: 'Khóa — Hoàn thành Chương 2' },
  4: { unlocked: 'Đột kích Cổng C & Phản bội', locked: 'Khóa — Hoàn thành Chương 3' },
  5: { unlocked: 'Quán Cà Phê & Boss Cerberus', locked: 'Khóa — Hoàn thành Chương 4' },
  6: { unlocked: 'Cổng D & Kang Tae-Shik', locked: 'Khóa — Hoàn thành Chương 5' },
};

/**
 * Scene 0: Character Selection screen (CHỌN THỢ SĂN + Chọn Chương Khởi Đầu)
 * & Hunter Association Profile screen.
 */
export class CharacterSelectUI {
  constructor() {
    this.screenEl = document.getElementById('character-select-screen');
    this.btnStartEl = document.getElementById('btn-start-journey');
    this.btnSkipEl = document.getElementById('btn-charselect-skip');
    this.btnResetEl = document.getElementById('btn-reset-progress');
    this.chapterCards = Array.from(document.querySelectorAll('#chapter-select-grid .chapter-card'));
    this.selectedChapter = 1;
    this._onKeyDown = null;
  }

  renderChapters(autoSelectHighest = false) {
    const unlocked = Math.min(8, getUnlockedChapter());
    if (autoSelectHighest || this.selectedChapter > unlocked || this.selectedChapter < 1) {
      this.selectedChapter = unlocked;
    }

    for (const card of this.chapterCards) {
      const ch = Number.parseInt(card.dataset.chapter || '1', 10);
      const isLocked = ch > unlocked;
      const isSelected = !isLocked && ch === this.selectedChapter;

      card.classList.toggle('locked', isLocked);
      card.classList.toggle('selected', isSelected);
      card.disabled = isLocked;
      card.setAttribute('aria-checked', isSelected ? 'true' : 'false');
      card.setAttribute('aria-disabled', isLocked ? 'true' : 'false');

      const lockEl = card.querySelector('.chapter-lock');
      if (lockEl) {
        lockEl.classList.toggle('hidden', !isLocked);
      }
      const subEl = card.querySelector('.chapter-sub');
      if (subEl && CHAPTER_SUBTITLES[ch]) {
        subEl.textContent = isLocked ? CHAPTER_SUBTITLES[ch].locked : CHAPTER_SUBTITLES[ch].unlocked;
      }
    }
  }

  show({ onStart, onSkip, onDevUnlock, onResetProgress }) {
    if (!this.screenEl) return;
    this.screenEl.classList.remove('hidden');
    this.renderChapters(true);

    for (const card of this.chapterCards) {
      card.onclick = () => {
        const ch = Number.parseInt(card.dataset.chapter || '1', 10);
        if (ch > getUnlockedChapter()) return;
        this.selectedChapter = ch;
        this.renderChapters(false);
      };
    }

    if (this.btnResetEl) {
      this.btnResetEl.onclick = () => {
        const confirmed = window.confirm(
          'Bạn có chắc muốn đặt lại tiến độ mở khóa chương về Chương 1?'
        );
        if (!confirmed) return;
        resetChapterProgress();
        this.renderChapters(true);
        onResetProgress?.();
      };
    }

    if (this._onKeyDown) {
      window.removeEventListener('keydown', this._onKeyDown);
    }
    this._onKeyDown = (e) => {
      if (this.screenEl.classList.contains('hidden')) return;
      if (e.ctrlKey && e.shiftKey && (e.code === 'KeyU' || e.key?.toLowerCase() === 'u')) {
        e.preventDefault();
        unlockAllChaptersTemp();
        this.renderChapters(true);
        onDevUnlock?.();
      }
    };
    window.addEventListener('keydown', this._onKeyDown);

    if (this.btnStartEl) {
      this.btnStartEl.onclick = () => {
        const chosen = Math.min(this.selectedChapter, getUnlockedChapter());
        this.hide();
        onStart?.(chosen);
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
    if (this._onKeyDown) {
      window.removeEventListener('keydown', this._onKeyDown);
      this._onKeyDown = null;
    }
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
