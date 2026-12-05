/**
 * Chapter 3 — Steel-Fanged Lycans & Alpha Lycan Mini-Boss with 3 synchronized pixel poses:
 *   - Patrol / Chase: lycan_wolf.png
 *   - Wind-up (0.45s): lycan_crouch.png + crimson pixel lunge lane telegraph
 *   - Pounce (0.22s): lycan_pounce.png + 3 dark-crimson afterimages + 3-claw pixel slash
 */
const LYCAN_SPRITE_URLS = {
  wolf: './assets/sprites/lycan_wolf.png?v=7',
  crouch: './assets/sprites/lycan_crouch.png?v=7',
  pounce: './assets/sprites/lycan_pounce.png?v=7',
};

let lycanSpritesCache = null;

function getLycanSprites() {
  if (lycanSpritesCache) return lycanSpritesCache;
  lycanSpritesCache = {};
  for (const [key, url] of Object.entries(LYCAN_SPRITE_URLS)) {
    const img = new Image();
    img.src = url;
    lycanSpritesCache[key] = img;
  }
  return lycanSpritesCache;
}

export class LycanEnemy {
  constructor(x, y, options = {}) {
    this.isAlpha = Boolean(options.isAlpha);
    this.name = this.isAlpha ? 'SÓI RĂNG THÉP ĐẦU ĐÀN' : 'Sói Răng Thép';
    this.x = x;
    this.y = y;
    this.homeX = x;
    this.homeY = y;

    this.maxHp = options.hp ?? (this.isAlpha ? 240 : 75);
    this.hp = this.maxHp;
    this.prevHp = this.maxHp;
    this.damage = options.damage ?? (this.isAlpha ? 19 : 12);
    this.expReward = options.expReward ?? (this.isAlpha ? 120 : 35);
    this.radius = this.isAlpha ? 30 : 20;
    this.drawHeight = this.isAlpha ? 100 : 62;
    this.moveSpeed = this.isAlpha ? 158 : 138;

    this.facing = 1; // +1 = face right, -1 = face left (native sprite faces left)
    this.state = 'patrol'; // 'patrol' | 'chase' | 'windup' | 'pounce' | 'recover'
    this.stateTimer = 0;
    this.cooldown = 0.6 + Math.random() * 0.6;
    this.aimAngle = 0;
    this.pounceHitApplied = false;
    this.pounceChainLeft = 0;

    this.walkTime = Math.random() * 4;
    this.splashCd = 0;
    this.hitFlash = 0;
    this.afterimages = [];
    this.expGranted = false;
    this.paralyzeTimer = 0;
    this.bleedTimer = 0;
    this.bleedDps = 0;
    this.bleedTickCd = 0;
  }

  get dead() {
    return this.hp <= 0;
  }

  update(dt, player, activeMap, vfx, callbacks = {}) {
    if (this.hp < this.prevHp) {
      this.hitFlash = 0.16;
      this.prevHp = this.hp;
    }
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.splashCd > 0) this.splashCd = Math.max(0, this.splashCd - dt);
    if (this.paralyzeTimer > 0) {
      this.paralyzeTimer = Math.max(0, this.paralyzeTimer - dt);
      if (Math.random() < 0.22) {
        vfx?.spawnPixelSparks(this.x + (Math.random() - 0.5) * 24, this.y - 24, '#5eead4', 2, 0.5);
      }
    }
    if (this.bleedTimer > 0 && this.hp > 0) {
      this.bleedTimer = Math.max(0, this.bleedTimer - dt);
      this.bleedTickCd -= dt;
      if (this.bleedTickCd <= 0) {
        this.bleedTickCd = 0.6;
        const bleedDmg = Math.max(1, Math.round((this.bleedDps || 8) * 0.6));
        this.hp = Math.max(0, this.hp - bleedDmg);
        vfx?.spawnVenomHitParticles(this.x, this.y - 16, 4);
        vfx?.spawnFloatingText(this.x, this.y - 36, `-${bleedDmg} Độc`, '#2dd4bf', 12);
      }
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].alpha -= dt * 3.8;
      if (this.afterimages[i].alpha <= 0) this.afterimages.splice(i, 1);
    }

    if (this.hp <= 0) {
      if (!this.expGranted) {
        this.expGranted = true;
        vfx?.spawnGravityDebris(
          this.x,
          this.y - 10,
          this.isAlpha ? ['#ef4444', '#f87171', '#94a3b8'] : ['#7f1d1d', '#94a3b8', '#475569'],
          this.isAlpha ? 18 : 12
        );
        callbacks.onDeath?.(this);
      }
      return;
    }

    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy);

    if (this.state === 'patrol' || this.state === 'chase') {
      if (Math.abs(dx) > 4) this.facing = dx >= 0 ? 1 : -1;
      const aggroRange = this.isAlpha ? 480 : 380;
      const pounceTrigger = this.isAlpha ? 205 : 175;

      if (dist <= pounceTrigger && this.cooldown <= 0) {
        this.state = 'windup';
        this.stateTimer = 0.45;
        this.aimAngle = Math.atan2(dy, dx);
        this.pounceHitApplied = false;
        this.pounceChainLeft = this.isAlpha ? 1 : 0;
        return;
      }

      const paralyzeMul = this.paralyzeTimer > 0 ? 0.42 : 1;
      if (dist <= aggroRange && dist > 36) {
        this.state = 'chase';
        const nx = dx / (dist || 1);
        const ny = dy / (dist || 1);
        this.x += nx * this.moveSpeed * paralyzeMul * dt;
        activeMap?.resolveCollision?.(this);
        this.y += ny * this.moveSpeed * paralyzeMul * dt;
        activeMap?.resolveCollision?.(this);
        this.walkTime += dt;

        if (this.splashCd <= 0 && activeMap?.isNearWaterSplash?.(this.x, this.y)) {
          this.splashCd = 0.28;
          vfx?.spawnWaterSplash(this.x, this.y + 8, 3);
        }
      } else {
        this.state = 'patrol';
      }
    } else if (this.state === 'windup') {
      this.stateTimer -= dt;
      if (Math.abs(dx) > 4) this.facing = dx >= 0 ? 1 : -1;
      if (this.stateTimer <= 0) {
        this.state = 'pounce';
        this.stateTimer = 0.22;
        this.pounceHitApplied = false;
        vfx?.spawnGravityDebris(this.x, this.y + 6, ['#64748b', '#94a3b8'], 6);
      }
    } else if (this.state === 'pounce') {
      this.stateTimer -= dt;
      const pounceSpeed = this.isAlpha ? 640 : 560;
      const subDt = dt / 3;
      const vx = Math.cos(this.aimAngle) * pounceSpeed;
      const vy = Math.sin(this.aimAngle) * pounceSpeed;
      for (let s = 0; s < 3; s++) {
        this.x += vx * subDt;
        activeMap?.resolveCollision?.(this);
        this.y += vy * subDt;
        activeMap?.resolveCollision?.(this);
      }

      this.afterimages.push({
        x: this.x,
        y: this.y,
        facing: this.facing,
        alpha: 0.55,
      });
      if (this.afterimages.length > 3) {
        this.afterimages.shift();
      }

      if (!this.pounceHitApplied && Math.hypot(player.x - this.x, player.y - this.y) <= this.radius + player.radius + 18) {
        this.pounceHitApplied = true;
        vfx?.spawnClawSlash(player.x, player.y - 8, this.aimAngle, '#ef4444');
        if (player.takeDamage(this.damage, 0, false)) {
          vfx?.spawnFloatingText(player.x, player.y - 30, `-${this.damage}`, '#ef4444');
          callbacks.onPlayerHit?.(this);
        }
      }

      if (this.stateTimer <= 0) {
        if (this.pounceChainLeft > 0) {
          this.pounceChainLeft -= 1;
          this.state = 'windup';
          this.stateTimer = 0.28;
          this.aimAngle = Math.atan2(player.y - this.y, player.x - this.x);
          this.pounceHitApplied = false;
        } else {
          this.state = 'recover';
          this.stateTimer = 0.65;
          this.cooldown = this.isAlpha ? 1.15 : 1.5;
        }
      }
    } else if (this.state === 'recover') {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this.state = 'chase';
      }
    }
  }

  renderFloorTelegraph(ctx, camera) {
    if (this.hp <= 0 || this.state !== 'windup') return;
    const sx = Math.round(this.x - camera.x);
    const sy = Math.round(this.y - camera.y);
    const len = this.isAlpha ? 150 : 126;
    const blink = Math.floor(performance.now() / 90) % 2 === 0;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const cosA = Math.cos(this.aimAngle);
    const sinA = Math.sin(this.aimAngle);
    const perpX = -sinA;
    const perpY = cosA;

    for (let d = 18; d <= len; d += 8) {
      const cx = sx + cosA * d;
      const cy = sy + sinA * d;
      for (const lat of [-10, -4, 4, 10]) {
        const px = Math.round((cx + perpX * lat) / 4) * 4;
        const py = Math.round((cy + perpY * lat) / 4) * 4;
        ctx.fillStyle = Math.abs(lat) === 10
          ? blink ? '#fecaca' : '#ef4444'
          : 'rgba(220, 38, 38, 0.36)';
        ctx.fillRect(px - 2, py - 2, 4, 4);
      }
    }
    ctx.restore();
  }

  draw(ctx, camera, time = 0) {
    if (this.hp <= 0) return;
    const sprites = getLycanSprites();
    const spriteKey =
      this.state === 'windup' ? 'crouch' : this.state === 'pounce' ? 'pounce' : 'wolf';
    const sprite = sprites[spriteKey] || sprites.wolf;

    const sx = Math.round(this.x - camera.x);
    const sy = Math.round(this.y - camera.y);
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    // Ground pixel shadow + Alpha aura
    const shW = this.isAlpha ? 68 : 42;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.fillRect(sx - Math.floor(shW / 2), sy + 2, shW, 10);

    if (this.isAlpha) {
      const auraPulse = 0.55 + Math.sin(time * 6) * 0.25;
      ctx.fillStyle = `rgba(220, 38, 38, ${0.42 * auraPulse})`;
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2 + time * 1.5;
        const ax = Math.round((sx + Math.cos(a) * 38) / 4) * 4;
        const ay = Math.round((sy + 4 + Math.sin(a) * 16) / 4) * 4;
        ctx.fillRect(ax - 2, ay - 2, 4, 4);
      }
    }

    // Pounce dark-crimson afterimages
    const pounceSprite = sprites.pounce;
    if (pounceSprite && pounceSprite.complete && pounceSprite.naturalHeight > 0) {
      const aspect = pounceSprite.naturalWidth / pounceSprite.naturalHeight;
      const drawH = this.drawHeight;
      const drawW = Math.round(drawH * aspect);
      for (const ghost of this.afterimages) {
        const gx = Math.round(ghost.x - camera.x);
        const gy = Math.round(ghost.y - camera.y);
        ctx.save();
        ctx.globalAlpha = ghost.alpha * 0.48;
        ctx.translate(gx, gy + 8);
        ctx.scale(-ghost.facing, 1);
        ctx.drawImage(pounceSprite, -Math.round(drawW / 2), -drawH, drawW, drawH);
        ctx.restore();
      }
    }

    if (sprite && sprite.complete && sprite.naturalHeight > 0) {
      const aspect = sprite.naturalWidth / sprite.naturalHeight;
      const drawH = this.drawHeight;
      const drawW = Math.round(drawH * aspect);
      let bobY = 0;
      let vibX = 0;
      if (this.state === 'chase') {
        bobY = -Math.abs(Math.sin(this.walkTime * 13)) * 5;
      } else if (this.state === 'windup') {
        vibX = Math.round(Math.sin(time * 48) * 2);
      }

      ctx.save();
      ctx.translate(sx + vibX, Math.round(sy + 8 + bobY));
      ctx.scale(-this.facing, 1);
      if (this.hitFlash > 0) ctx.globalAlpha = 0.6;
      ctx.drawImage(sprite, -Math.round(drawW / 2), -drawH, drawW, drawH);
      ctx.restore();
    }

    // Health bar (Alpha gets wider bar + title tag)
    const barW = this.isAlpha ? 92 : 48;
    const barH = this.isAlpha ? 7 : 5;
    const barY = sy - this.drawHeight - (this.isAlpha ? 12 : 6);
    ctx.fillStyle = '#090b10';
    ctx.fillRect(sx - Math.floor(barW / 2) - 1, barY - 1, barW + 2, barH + 2);
    ctx.fillStyle = this.isAlpha ? '#dc2626' : '#ef4444';
    ctx.fillRect(sx - Math.floor(barW / 2), barY, Math.round(barW * (this.hp / this.maxHp)), barH);
    if (this.isAlpha) {
      ctx.font = 'bold 10px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fecaca';
      ctx.fillText(this.name, sx, barY - 4);
    }

    ctx.imageSmoothingEnabled = prevSmooth;
  }
}

export function createHapjeongEnemies(zoneId, map) {
  const w = map?.width || 1376;
  const h = map?.height || 768;
  if (zoneId === 'zone1') {
    return [
      new LycanEnemy(Math.round(w * 0.2), Math.round(h * 0.36)),
      new LycanEnemy(Math.round(w * 0.8), Math.round(h * 0.36)),
      new LycanEnemy(Math.round(w * 0.5), Math.round(h * 0.32)),
      new LycanEnemy(Math.round(w * 0.76), Math.round(h * 0.7)),
    ];
  }
  if (zoneId === 'zone2') {
    return [
      new LycanEnemy(Math.round(w * 0.18), Math.round(h * 0.44)),
      new LycanEnemy(Math.round(w * 0.24), Math.round(h * 0.64)),
      new LycanEnemy(Math.round(w * 0.78), Math.round(h * 0.44)),
      new LycanEnemy(Math.round(w * 0.76), Math.round(h * 0.64)),
      new LycanEnemy(Math.round(w * 0.5), Math.round(h * 0.26), { isAlpha: true }),
    ];
  }
  return [];
}
