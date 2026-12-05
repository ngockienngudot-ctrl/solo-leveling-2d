/**
 * Manages screen transitions (fade out/in, eyelid wake-up), screen shake, damage flash,
 * and sequential Chapter Unlock persistence via localStorage (`sl_unlocked_chapter`).
 */
const CHAPTER_STORAGE_KEY = 'sl_unlocked_chapter';
let devUnlockOverride = null;

function clampChapter(num) {
  const parsed = Number.parseInt(num, 10);
  if (Number.isNaN(parsed)) return 1;
  return Math.max(1, Math.min(3, parsed));
}

function readStoredChapter() {
  try {
    return clampChapter(localStorage.getItem(CHAPTER_STORAGE_KEY) || 1);
  } catch {
    return 1;
  }
}

export function getUnlockedChapter() {
  const stored = readStoredChapter();
  return Math.max(stored, devUnlockOverride || 1);
}

export function unlockChapterProgress(chapterNum) {
  const target = clampChapter(chapterNum);
  const stored = readStoredChapter();
  const next = Math.max(stored, target);
  if (next > stored) {
    try {
      localStorage.setItem(CHAPTER_STORAGE_KEY, String(next));
    } catch {
      // Ignore storage quota / privacy mode errors cleanly
    }
  }
  return {
    unlocked: next > stored,
    current: Math.max(next, devUnlockOverride || 1),
  };
}

export function unlockAllChaptersTemp() {
  devUnlockOverride = 3;
  return 3;
}

export function resetChapterProgress() {
  devUnlockOverride = null;
  try {
    localStorage.setItem(CHAPTER_STORAGE_KEY, '1');
  } catch {
    // Ignore storage restriction cleanly
  }
  return 1;
}

export class SceneManager {
  constructor() {
    this.fadeAlpha = 0;
    this.fadeMode = 'none'; // 'none' | 'fade_out' | 'hold_black' | 'fade_in' | 'eyelid_in'
    this.fadeTimer = 0;
    this.fadeDuration = 0.8;
    this.fadeCaption = '';
    this.onFadeComplete = null;

    this.shakeTimer = 0;
    this.shakeDuration = 0;
    this.shakeIntensity = 0;

    this.flashAlpha = 0;
    this.flashColor = '239, 68, 68';

    this.dizzyTimer = 0;
    this.dizzyDuration = 0;
    this.onDizzyComplete = null;
    this.redTintAlpha = 0;
    this.pendingEvents = [];
  }

  scheduleDelay(seconds, callback) {
    this.pendingEvents.push({ timer: Math.max(0, seconds), callback });
  }

  clearDelayedEvents() {
    this.pendingEvents = [];
  }

  setRedTint(alpha) {
    this.redTintAlpha = Math.max(0, Math.min(0.65, alpha));
  }

  startDizzy(duration = 2.0, onComplete = null) {
    this.dizzyDuration = duration;
    this.dizzyTimer = duration;
    this.onDizzyComplete = onComplete;
  }

  isDizzy() {
    return this.dizzyTimer > 0;
  }

  startFadeOut(duration = 0.8, onComplete = null, caption = '') {
    this.fadeMode = 'fade_out';
    this.fadeDuration = duration;
    this.fadeTimer = 0;
    this.fadeAlpha = 0;
    this.fadeCaption = caption;
    this.onFadeComplete = onComplete;
  }

  startBlackCaptionSequence(fadeOutDur = 1.5, holdDur = 1.3, fadeInDur = 1.0, caption = '', onMidpoint = null, onDone = null) {
    this.startFadeOut(
      fadeOutDur,
      () => {
        onMidpoint?.();
        this.fadeMode = 'hold_black';
        this.fadeDuration = holdDur;
        this.fadeTimer = 0;
        this.fadeAlpha = 1;
        this.fadeCaption = caption;
        this.onFadeComplete = () => {
          this.fadeMode = 'fade_in';
          this.fadeDuration = fadeInDur;
          this.fadeTimer = 0;
          this.fadeAlpha = 1;
          this.fadeCaption = '';
          this.onFadeComplete = onDone;
        };
      },
      caption
    );
  }

  startFadeIn(duration = 0.9, onComplete = null) {
    this.fadeMode = 'fade_in';
    this.fadeDuration = duration;
    this.fadeTimer = 0;
    this.fadeAlpha = 1;
    this.fadeCaption = '';
    this.onFadeComplete = onComplete;
  }

  startEyelidWakeIn(duration = 1.6, onComplete = null) {
    this.fadeMode = 'eyelid_in';
    this.fadeDuration = duration;
    this.fadeTimer = 0;
    this.fadeAlpha = 1;
    this.fadeCaption = '';
    this.onFadeComplete = onComplete;
  }

  triggerShake(intensity = 16, duration = 0.55) {
    this.shakeIntensity = intensity;
    this.shakeDuration = duration;
    this.shakeTimer = duration;
  }

  triggerFlash(alpha = 0.75, rgb = '239, 68, 68') {
    this.flashAlpha = alpha;
    this.flashColor = rgb;
  }

  isTransitioning() {
    return this.fadeMode !== 'none';
  }

  update(dt) {
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }
    if (this.flashAlpha > 0) {
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.8);
    }
    if (this.dizzyTimer > 0) {
      this.dizzyTimer = Math.max(0, this.dizzyTimer - dt);
      if (this.dizzyTimer === 0 && this.onDizzyComplete) {
        const cb = this.onDizzyComplete;
        this.onDizzyComplete = null;
        cb();
      }
    }

    for (let i = this.pendingEvents.length - 1; i >= 0; i--) {
      this.pendingEvents[i].timer -= dt;
      if (this.pendingEvents[i].timer <= 0) {
        const cb = this.pendingEvents[i].callback;
        this.pendingEvents.splice(i, 1);
        cb?.();
      }
    }

    if (this.fadeMode === 'fade_out') {
      this.fadeTimer += dt;
      this.fadeAlpha = Math.min(1, this.fadeTimer / this.fadeDuration);
      if (this.fadeTimer >= this.fadeDuration) {
        this.fadeMode = 'none';
        const cb = this.onFadeComplete;
        this.onFadeComplete = null;
        cb?.();
      }
    } else if (this.fadeMode === 'hold_black') {
      this.fadeTimer += dt;
      this.fadeAlpha = 1;
      if (this.fadeTimer >= this.fadeDuration) {
        this.fadeMode = 'none';
        const cb = this.onFadeComplete;
        this.onFadeComplete = null;
        cb?.();
      }
    } else if (this.fadeMode === 'fade_in' || this.fadeMode === 'eyelid_in') {
      this.fadeTimer += dt;
      const t = Math.min(1, this.fadeTimer / this.fadeDuration);
      this.fadeAlpha = 1 - t;
      if (t >= 1) {
        this.fadeMode = 'none';
        this.fadeCaption = '';
        const cb = this.onFadeComplete;
        this.onFadeComplete = null;
        cb?.();
      }
    }
  }

  getShakeOffset() {
    let x = 0;
    let y = 0;
    if (this.shakeTimer > 0) {
      const ratio = this.shakeTimer / this.shakeDuration;
      const mag = this.shakeIntensity * ratio;
      x += (Math.random() - 0.5) * 2 * mag;
      y += (Math.random() - 0.5) * 2 * mag;
    }
    if (this.dizzyTimer > 0) {
      const elapsed = this.dizzyDuration - this.dizzyTimer;
      const sway = Math.sin(elapsed * 8.5) * 8;
      const bob = Math.cos(elapsed * 6.5) * 5;
      x += sway;
      y += bob;
    }
    return { x, y };
  }

  renderOverlay(ctx, width, height) {
    if (this.redTintAlpha > 0) {
      ctx.fillStyle = `rgba(127, 29, 29, ${this.redTintAlpha})`;
      ctx.fillRect(0, 0, width, height);
    }

    if (this.dizzyTimer > 0) {
      const elapsed = this.dizzyDuration - this.dizzyTimer;
      const pulse = 0.45 + Math.sin(elapsed * 9) * 0.25;
      const dGrad = ctx.createRadialGradient(
        width / 2,
        height / 2,
        width * 0.16,
        width / 2,
        height / 2,
        width * 0.65
      );
      dGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      dGrad.addColorStop(1, `rgba(6, 10, 20, ${pulse})`);
      ctx.fillStyle = dGrad;
      ctx.fillRect(0, 0, width, height);
    }
    if (this.flashAlpha > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(${this.flashColor}, ${this.flashAlpha * 0.45})`;
      ctx.fillRect(0, 0, width, height);

      // Crimson edge vignette flash
      const grad = ctx.createRadialGradient(
        width / 2,
        height / 2,
        width * 0.2,
        width / 2,
        height / 2,
        width * 0.72
      );
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, `rgba(${this.flashColor}, ${this.flashAlpha})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    if (
      this.fadeMode === 'fade_out' ||
      this.fadeMode === 'hold_black' ||
      this.fadeMode === 'fade_in' ||
      (this.fadeMode === 'none' && this.fadeAlpha > 0)
    ) {
      ctx.fillStyle = `rgba(3, 5, 10, ${this.fadeAlpha})`;
      ctx.fillRect(0, 0, width, height);

      if (this.fadeCaption && this.fadeAlpha > 0.35) {
        ctx.save();
        ctx.fillStyle = `rgba(248, 250, 252, ${Math.min(1, (this.fadeAlpha - 0.3) * 1.5)})`;
        ctx.font = '600 19px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.fadeCaption, width / 2, height / 2);
        ctx.restore();
      }
    } else if (this.fadeMode === 'eyelid_in') {
      const progress = Math.min(1, this.fadeTimer / this.fadeDuration);
      // Smooth ease-out eyelid opening
      const ease = 1 - Math.pow(1 - progress, 2.5);
      const shutterH = Math.ceil((height * 0.52) * (1 - ease));

      ctx.fillStyle = `rgba(3, 5, 10, ${0.85 * (1 - ease)})`;
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = '#03050a';
      ctx.fillRect(0, 0, width, shutterH);
      ctx.fillRect(0, height - shutterH, width, shutterH);
    }
  }
}
