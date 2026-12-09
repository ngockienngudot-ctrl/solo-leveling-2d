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
        vfx?.playFx('claw_swipe', player.x, player.y - 8, { angle: this.aimAngle, scale: 1.1 });
        vfx?.playFx('hit_spark', player.x, player.y - 10, { scale: 1.05 });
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

// Chapter 4 — Crystal Tunnel Spiders + Hwang Dong-Suk PvP Squad
const SPIDER_MINION_URLS = {
  melee: './assets/sprites/spider_minion_melee.png?v=4',
  toxic: './assets/sprites/spider_minion_toxic.png?v=4',
};
let spiderMinionCache = null;

function getSpiderMinionSprites() {
  if (spiderMinionCache) return spiderMinionCache;
  spiderMinionCache = {};
  for (const [k, url] of Object.entries(SPIDER_MINION_URLS)) {
    const img = new Image();
    img.src = url;
    spiderMinionCache[k] = img;
  }
  return spiderMinionCache;
}

class SpiderBaseEnemy {
  constructor(x, y, kind = 'melee') {
    this.kind = kind;
    this.name = kind === 'toxic' ? 'Nhện Độc Tinh Thể' : 'Nhện Hang Cận Chiến';
    this.x = x;
    this.y = y;
    this.maxHp = kind === 'toxic' ? 88 : 105;
    this.hp = this.maxHp;
    this.prevHp = this.maxHp;
    this.damage = kind === 'toxic' ? 14 : 15;
    this.expReward = kind === 'toxic' ? 42 : 36;
    this.radius = kind === 'toxic' ? 22 : 20;
    this.drawHeight = kind === 'toxic' ? 68 : 62;
    this.moveSpeed = kind === 'toxic' ? 105 : 155;
    this.facing = 1;
    this.cooldown = 0.6 + Math.random() * 0.6;
    this.walkTime = Math.random() * 4;
    this.hitFlash = 0;
    this.paralyzeTimer = 0;
    this.bleedTimer = 0;
    this.bleedDps = 0;
    this.bleedTickCd = 0;
    this.expGranted = false;
  }

  get dead() {
    return this.hp <= 0;
  }

  _tickStatus(dt, vfx, callbacks) {
    if (this.hp < this.prevHp) {
      this.hitFlash = 0.16;
      this.prevHp = this.hp;
    }
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.paralyzeTimer > 0) {
      this.paralyzeTimer = Math.max(0, this.paralyzeTimer - dt);
      if (Math.random() < 0.22) {
        vfx?.spawnPixelSparks(this.x + (Math.random() - 0.5) * 20, this.y - 20, '#5eead4', 2, 0.5);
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
        vfx?.spawnFloatingText(this.x, this.y - 34, `-${bleedDmg} Độc`, '#2dd4bf', 12);
      }
    }
    if (this.hp <= 0) {
      if (!this.expGranted) {
        this.expGranted = true;
        vfx?.playFx('hit_spark', this.x, this.y - 10, { scale: 1.0 });
        vfx?.spawnGravityDebris(this.x, this.y - 8, ['#4c1d95', '#38bdf8', '#94a3b8'], 12);
        callbacks.onDeath?.(this);
      }
      return true;
    }
    return false;
  }

  _drawSpiderCore(ctx, camera, time, sprite, extraPulse = 0) {
    if (this.hp <= 0) return;
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    const sx = Math.round(this.x - camera.x);
    const sy = Math.round(this.y - camera.y);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(sx - 22, sy + 2, 44, 10);

    if (sprite && sprite.complete && sprite.naturalHeight > 0) {
      const aspect = sprite.naturalWidth / sprite.naturalHeight;
      const dh = this.drawHeight;
      const dw = Math.round(dh * aspect);
      const tilt = Math.sin(this.walkTime * 14) * 0.06;
      const bob = -Math.abs(Math.sin(this.walkTime * 12)) * 3;
      ctx.save();
      ctx.translate(sx, Math.round(sy + 8 + bob));
      ctx.rotate(tilt);
      ctx.scale(this.facing, 1);
      if (this.hitFlash > 0) ctx.globalAlpha = 0.58;
      ctx.drawImage(sprite, -Math.round(dw / 2), -dh, dw, dh);
      if (extraPulse > 0) {
        ctx.globalAlpha = extraPulse * 0.65;
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(-10, -Math.round(dh * 0.68), 20, 14);
      }
      ctx.restore();
    }

    const barW = 46;
    const barY = sy - this.drawHeight - 8;
    ctx.fillStyle = '#090b10';
    ctx.fillRect(sx - Math.floor(barW / 2) - 1, barY - 1, barW + 2, 7);
    ctx.fillStyle = this.kind === 'toxic' ? '#a855f7' : '#ef4444';
    ctx.fillRect(sx - Math.floor(barW / 2), barY, Math.round(barW * (this.hp / this.maxHp)), 5);
    ctx.imageSmoothingEnabled = prevSmooth;
  }
}

export class SpiderMeleeEnemy extends SpiderBaseEnemy {
  constructor(x, y) {
    super(x, y, 'melee');
    this.lungeTimer = 0;
    this.lungeAngle = 0;
    this.lungeHit = false;
  }

  update(dt, player, activeMap, vfx, callbacks = {}) {
    if (this._tickStatus(dt, vfx, callbacks)) return;
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy);
    if (Math.abs(dx) > 4) this.facing = dx >= 0 ? 1 : -1;

    if (this.lungeTimer > 0) {
      this.lungeTimer -= dt;
      const sp = 360 * (this.paralyzeTimer > 0 ? 0.45 : 1);
      this.x += Math.cos(this.lungeAngle) * sp * dt;
      activeMap?.resolveCollision?.(this);
      this.y += Math.sin(this.lungeAngle) * sp * dt;
      activeMap?.resolveCollision?.(this);
      if (!this.lungeHit && Math.hypot(player.x - this.x, player.y - this.y) <= this.radius + player.radius + 16) {
        this.lungeHit = true;
        vfx?.playFx('claw_swipe', player.x, player.y - 8, { angle: this.lungeAngle, scale: 0.85 });
        if (player.takeDamage(this.damage, 0, false)) {
          vfx?.spawnFloatingText(player.x, player.y - 30, `-${this.damage}`, '#ef4444');
          callbacks.onPlayerHit?.(this);
        }
      }
      return;
    }

    if (dist <= 62 && this.cooldown <= 0) {
      this.lungeTimer = 0.22;
      this.lungeAngle = Math.atan2(dy, dx);
      this.lungeHit = false;
      this.cooldown = 1.25;
      return;
    }

    if (dist <= 520 && dist > 28) {
      const mul = this.paralyzeTimer > 0 ? 0.42 : 1;
      this.x += (dx / dist) * this.moveSpeed * mul * dt;
      activeMap?.resolveCollision?.(this);
      this.y += (dy / dist) * this.moveSpeed * mul * dt;
      activeMap?.resolveCollision?.(this);
      this.walkTime += dt;
    }
  }

  renderFloorTelegraph() {}

  draw(ctx, camera, time) {
    const sp = getSpiderMinionSprites().melee;
    this._drawSpiderCore(ctx, camera, time, sp, 0);
  }
}

export class SpiderToxicEnemy extends SpiderBaseEnemy {
  constructor(x, y) {
    super(x, y, 'toxic');
    this.chargeTimer = 0;
    this.spits = [];
  }

  update(dt, player, activeMap, vfx, callbacks = {}) {
    for (let i = this.spits.length - 1; i >= 0; i--) {
      const sp = this.spits[i];
      sp.life -= dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      if (Math.hypot(player.x - sp.x, player.y - sp.y) <= player.radius + 14) {
        vfx?.playFx('acid_splash', sp.x, sp.y, { scale: 0.72 });
        if (player.takeDamage(this.damage, 0, false)) {
          vfx?.spawnFloatingText(player.x, player.y - 30, `-${this.damage} Axit`, '#4ade80');
          callbacks.onPlayerHit?.(this);
        }
        this.spits.splice(i, 1);
      } else if (sp.life <= 0) {
        vfx?.playFx('acid_splash', sp.x, sp.y, { scale: 0.55 });
        this.spits.splice(i, 1);
      }
    }

    if (this._tickStatus(dt, vfx, callbacks)) return;
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy);
    if (Math.abs(dx) > 4) this.facing = dx >= 0 ? 1 : -1;

    if (this.chargeTimer > 0) {
      this.chargeTimer -= dt;
      if (this.chargeTimer <= 0) {
        const ang = Math.atan2(dy, dx);
        this.spits.push({
          x: this.x,
          y: this.y - 16,
          vx: Math.cos(ang) * 320,
          vy: Math.sin(ang) * 320,
          life: 1.5,
        });
        vfx?.spawnVenomMist(this.x, this.y - 16, 4);
        this.cooldown = 2.1;
      }
      return;
    }

    if (dist <= 360 && this.cooldown <= 0) {
      this.chargeTimer = 0.45;
      return;
    }

    const mul = this.paralyzeTimer > 0 ? 0.42 : 1;
    if (dist > 250 && dist <= 560) {
      this.x += (dx / dist) * this.moveSpeed * mul * dt;
      activeMap?.resolveCollision?.(this);
      this.y += (dy / dist) * this.moveSpeed * mul * dt;
      activeMap?.resolveCollision?.(this);
      this.walkTime += dt;
    } else if (dist < 140) {
      this.x -= (dx / (dist || 1)) * this.moveSpeed * 0.7 * mul * dt;
      activeMap?.resolveCollision?.(this);
      this.y -= (dy / (dist || 1)) * this.moveSpeed * 0.7 * mul * dt;
      activeMap?.resolveCollision?.(this);
      this.walkTime += dt;
    }
  }

  renderFloorTelegraph() {}

  draw(ctx, camera, time) {
    const pulse = this.chargeTimer > 0 ? 0.6 + Math.sin(time * 28) * 0.4 : 0;
    const sp = getSpiderMinionSprites().toxic;
    this._drawSpiderCore(ctx, camera, time, sp, pulse);

    for (const s of this.spits) {
      const px = Math.round(s.x - camera.x);
      const py = Math.round(s.y - camera.y);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(px - 6, py - 6, 12, 12);
      ctx.fillStyle = '#a855f7';
      ctx.fillRect(px - 3, py - 3, 6, 6);
    }
  }
}

export function createCrystalTunnelSpiders(map) {
  const w = map?.width || 1376;
  const h = map?.height || 768;
  return [
    new SpiderMeleeEnemy(Math.round(w * 0.24), Math.round(h * 0.54)),
    new SpiderMeleeEnemy(Math.round(w * 0.76), Math.round(h * 0.54)),
    new SpiderMeleeEnemy(Math.round(w * 0.50), Math.round(h * 0.44)),
    new SpiderMeleeEnemy(Math.round(w * 0.34), Math.round(h * 0.63)),
    new SpiderMeleeEnemy(Math.round(w * 0.66), Math.round(h * 0.63)),
    new SpiderToxicEnemy(Math.round(w * 0.20), Math.round(h * 0.48)),
    new SpiderToxicEnemy(Math.round(w * 0.80), Math.round(h * 0.48)),
    new SpiderToxicEnemy(Math.round(w * 0.50), Math.round(h * 0.31)),
  ];
}

export class HwangBossEnemy {
  constructor(x, y) {
    this.name = 'Hwang Dong-Suk';
    this.rank = 'C (Kẻ Phản Bội)';
    this.active = true;
    this.x = x;
    this.y = y;
    this.maxHp = 540;
    this.hp = this.maxHp;
    this.prevHp = this.maxHp;
    this.radius = 20;
    this.drawHeight = 60;
    this.facing = 1;
    this.moveSpeed = 148;
    this.state = 'chase'; // 'chase' | 'windup_rush' | 'rush' | 'windup_cleave' | 'recover'
    this.stateTimer = 0;
    this.cooldown = 0.8;
    this.aimAngle = 0;
    this.hitApplied = false;
    this.walkTime = 0;
    this.hitFlash = 0;
    this.paralyzeTimer = 0;
    this.bleedTimer = 0;
    this.bleedDps = 0;
    this.bleedTickCd = 0;
    this.expReward = 260;
    this.expGranted = false;

    this.sprite = new Image();
    this.spriteLoaded = false;
    this.sprite.onload = () => {
      this.spriteLoaded = true;
    };
    this.sprite.src = './assets/sprites/hwang_dongsuk.png?v=4';
  }

  get dead() {
    return this.hp <= 0;
  }

  getPhaseLabel() {
    return this.state === 'windup_cleave'
      ? 'Chiêu thức: Bổ Rìu Diện Rộng'
      : this.state === 'windup_rush' || this.state === 'rush'
        ? 'Chiêu thức: Húc Khiên Lao Tới'
        : 'Nhiệm Vụ Khẩn Cấp — Hạ Gục Kẻ Phản Bội';
  }

  update(dt, player, activeMap, vfx, callbacks = {}) {
    if (this.hp < this.prevHp) {
      this.hitFlash = 0.16;
      this.prevHp = this.hp;
    }
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.paralyzeTimer > 0) this.paralyzeTimer = Math.max(0, this.paralyzeTimer - dt);
    if (this.bleedTimer > 0 && this.hp > 0) {
      this.bleedTimer = Math.max(0, this.bleedTimer - dt);
      this.bleedTickCd -= dt;
      if (this.bleedTickCd <= 0) {
        this.bleedTickCd = 0.6;
        const bd = 8;
        this.hp = Math.max(0, this.hp - bd);
        vfx?.spawnFloatingText(this.x, this.y - 36, `-${bd} Độc`, '#2dd4bf', 12);
      }
    }

    if (this.hp <= 0) {
      this.active = false;
      if (!this.expGranted) {
        this.expGranted = true;
        vfx?.playFx('crit_hit', this.x, this.y - 12, { scale: 1.1 });
        vfx?.spawnGravityDebris(this.x, this.y - 8, ['#ef4444', '#64748b', '#1e293b'], 18);
        callbacks.onDeath?.(this);
      }
      return;
    }

    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy);

    if (this.state === 'chase') {
      if (Math.abs(dx) > 4) this.facing = dx >= 0 ? 1 : -1;
      if (dist <= 95 && this.cooldown <= 0) {
        this.state = 'windup_cleave';
        this.stateTimer = 0.55;
        this.aimAngle = Math.atan2(dy, dx);
        this.hitApplied = false;
        return;
      }
      if (dist >= 120 && dist <= 340 && this.cooldown <= 0) {
        this.state = 'windup_rush';
        this.stateTimer = 0.5;
        this.aimAngle = Math.atan2(dy, dx);
        this.hitApplied = false;
        return;
      }
      const mul = this.paralyzeTimer > 0 ? 0.45 : 1;
      if (dist > 44) {
        this.x += (dx / (dist || 1)) * this.moveSpeed * mul * dt;
        activeMap?.resolveCollision?.(this);
        this.y += (dy / (dist || 1)) * this.moveSpeed * mul * dt;
        activeMap?.resolveCollision?.(this);
        this.walkTime += dt;
      }
    } else if (this.state === 'windup_rush') {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this.state = 'rush';
        this.stateTimer = 0.28;
        this.hitApplied = false;
        vfx?.playFx('shield_block', this.x + Math.cos(this.aimAngle) * 18, this.y - 6, {
          flipX: this.facing < 0,
          scale: 0.9,
        });
      }
    } else if (this.state === 'rush') {
      this.stateTimer -= dt;
      const subDt = dt / 3;
      for (let s = 0; s < 3; s++) {
        this.x += Math.cos(this.aimAngle) * 520 * subDt;
        activeMap?.resolveCollision?.(this);
        this.y += Math.sin(this.aimAngle) * 520 * subDt;
        activeMap?.resolveCollision?.(this);
      }
      if (!this.hitApplied && Math.hypot(player.x - this.x, player.y - this.y) <= 44) {
        this.hitApplied = true;
        vfx?.playFx('blunt_hit', player.x, player.y - 8, { scale: 1.0 });
        if (player.takeDamage(22, 0, false)) {
          vfx?.spawnFloatingText(player.x, player.y - 32, '-22 HÚC KHIÊN', '#ef4444', 14);
          callbacks.onPlayerHit?.(this);
        }
      }
      if (this.stateTimer <= 0) {
        this.state = 'recover';
        this.stateTimer = 0.5;
        this.cooldown = 1.45;
      }
    } else if (this.state === 'windup_cleave') {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        vfx?.playFx('hammer_smash', this.x + Math.cos(this.aimAngle) * 28, this.y - 4, {
          flipX: this.facing < 0,
          scale: 1.15,
        });
        vfx?.playFx('heavy_cleave', this.x + Math.cos(this.aimAngle) * 22, this.y - 8, {
          angle: this.aimAngle,
          scale: 1.1,
        });
        if (Math.hypot(player.x - this.x, player.y - this.y) <= 105) {
          if (player.takeDamage(28, 0, false)) {
            vfx?.spawnFloatingText(player.x, player.y - 34, '-28 BỔ RÌU!', '#ef4444', 15);
            callbacks.onPlayerHit?.(this);
          }
        }
        this.state = 'recover';
        this.stateTimer = 0.55;
        this.cooldown = 1.5;
      }
    } else if (this.state === 'recover') {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) this.state = 'chase';
    }
  }

  renderFloorTelegraph(ctx, camera) {
    if (this.hp <= 0) return;
    const sx = Math.round(this.x - camera.x);
    const sy = Math.round(this.y - camera.y);
    ctx.save();
    if (this.state === 'windup_cleave') {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, 98, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (this.state === 'windup_rush') {
      ctx.translate(sx, sy);
      ctx.rotate(this.aimAngle);
      ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
      ctx.fillRect(0, -18, 175, 36);
      ctx.strokeStyle = '#fca5a5';
      ctx.strokeRect(0, -18, 175, 36);
    }
    ctx.restore();
  }

  draw(ctx, camera) {
    if (this.hp <= 0) return;
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    const sx = Math.round(this.x - camera.x);
    const sy = Math.round(this.y - camera.y);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 12, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    if (this.spriteLoaded && this.sprite.naturalHeight > 0) {
      const aspect = this.sprite.naturalWidth / this.sprite.naturalHeight;
      const dh = this.drawHeight;
      const dw = Math.round(dh * aspect);
      const bob = this.state === 'chase' ? -Math.abs(Math.sin(this.walkTime * 11)) * 3.5 : 0;
      ctx.save();
      ctx.translate(sx, Math.round(sy - 8 + bob));
      ctx.scale(this.facing, 1);
      if (this.hitFlash > 0) ctx.globalAlpha = 0.6;
      ctx.drawImage(this.sprite, -Math.round(dw / 2), -Math.round(dh / 2), dw, dh);
      ctx.restore();
    }

    const barW = 72;
    const barY = sy - this.drawHeight - 10;
    ctx.fillStyle = '#090b10';
    ctx.fillRect(sx - 37, barY - 1, barW + 2, 7);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(sx - 36, barY, Math.round(barW * (this.hp / this.maxHp)), 5);
    ctx.imageSmoothingEnabled = prevSmooth;
  }
}

export class HwangSquadEnemy {
  constructor(x, y, role = 'swordsman') {
    this.role = role; // 'mage' | 'archer' | 'swordsman'
    this.name =
      role === 'mage'
        ? 'Pháp Sư (Nhóm Hwang)'
        : role === 'archer'
          ? 'Cung Thủ (Nhóm Hwang)'
          : 'Kiếm Sĩ (Nhóm Hwang)';
    this.x = x;
    this.y = y;
    this.maxHp = role === 'swordsman' ? 145 : 115;
    this.hp = this.maxHp;
    this.prevHp = this.maxHp;
    this.radius = 15;
    this.drawHeight = 48;
    this.facing = 1;
    this.moveSpeed = role === 'swordsman' ? 145 : 108;
    this.cooldown = 0.7 + Math.random() * 0.6;
    this.walkTime = Math.random() * 4;
    this.hitFlash = 0;
    this.paralyzeTimer = 0;
    this.bleedTimer = 0;
    this.bleedDps = 0;
    this.bleedTickCd = 0;
    this.expReward = 70;
    this.expGranted = false;
    this.projectiles = [];

    const spriteUrl =
      role === 'mage'
        ? './assets/sprites/hunter_healer.png'
        : role === 'archer'
          ? './assets/sprites/hunter_leader.png'
          : './assets/sprites/hunter_fighter.png';
    this.sprite = new Image();
    this.spriteLoaded = false;
    this.sprite.onload = () => {
      this.spriteLoaded = true;
    };
    this.sprite.src = spriteUrl;
  }

  get dead() {
    return this.hp <= 0;
  }

  update(dt, player, activeMap, vfx, callbacks = {}) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      if (Math.hypot(player.x - pr.x, player.y - pr.y) <= player.radius + 14) {
        if (this.role === 'mage') {
          vfx?.playFx('small_explosion', pr.x, pr.y, { scale: 0.75 });
        } else {
          vfx?.playFx('hit_spark', pr.x, pr.y, { angle: pr.angle, scale: 0.9 });
        }
        if (player.takeDamage(pr.damage, 0, false)) {
          vfx?.spawnFloatingText(player.x, player.y - 30, `-${pr.damage}`, '#ef4444');
          callbacks.onPlayerHit?.(this);
        }
        this.projectiles.splice(i, 1);
      } else if (pr.life <= 0) {
        this.projectiles.splice(i, 1);
      }
    }

    if (this.hp < this.prevHp) {
      this.hitFlash = 0.16;
      this.prevHp = this.hp;
    }
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.paralyzeTimer > 0) this.paralyzeTimer = Math.max(0, this.paralyzeTimer - dt);
    if (this.bleedTimer > 0 && this.hp > 0) {
      this.bleedTimer = Math.max(0, this.bleedTimer - dt);
      this.bleedTickCd -= dt;
      if (this.bleedTickCd <= 0) {
        this.bleedTickCd = 0.6;
        const bd = 7;
        this.hp = Math.max(0, this.hp - bd);
        vfx?.spawnFloatingText(this.x, this.y - 30, `-${bd} Độc`, '#2dd4bf', 11);
      }
    }

    if (this.hp <= 0) {
      if (!this.expGranted) {
        this.expGranted = true;
        vfx?.playFx('hit_spark', this.x, this.y - 8, { scale: 1.0 });
        vfx?.spawnGravityDebris(this.x, this.y - 8, ['#ef4444', '#94a3b8'], 12);
        callbacks.onDeath?.(this);
      }
      return;
    }

    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy);
    if (Math.abs(dx) > 4) this.facing = dx >= 0 ? 1 : -1;

    const mul = this.paralyzeTimer > 0 ? 0.42 : 1;
    if (this.role === 'mage' || this.role === 'archer') {
      if (dist > 280) {
        this.x += (dx / dist) * this.moveSpeed * mul * dt;
        activeMap?.resolveCollision?.(this);
        this.y += (dy / dist) * this.moveSpeed * mul * dt;
        activeMap?.resolveCollision?.(this);
        this.walkTime += dt;
      } else if (dist < 130) {
        this.x -= (dx / (dist || 1)) * this.moveSpeed * 0.75 * mul * dt;
        activeMap?.resolveCollision?.(this);
        this.y -= (dy / (dist || 1)) * this.moveSpeed * 0.75 * mul * dt;
        activeMap?.resolveCollision?.(this);
        this.walkTime += dt;
      }
      if (this.cooldown <= 0 && dist <= 420) {
        const ang = Math.atan2(dy, dx);
        const spd = this.role === 'mage' ? 290 : 380;
        const dmg = this.role === 'mage' ? 16 : 13;
        this.projectiles.push({
          x: this.x,
          y: this.y - 10,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          angle: ang,
          damage: dmg,
          life: 1.6,
        });
        vfx?.playFx(this.role === 'mage' ? 'fireball' : 'arrow', this.x, this.y - 10, {
          angle: ang,
          scale: 0.78,
        });
        this.cooldown = this.role === 'mage' ? 2.2 : 1.75;
      }
    } else {
      if (dist > 44) {
        this.x += (dx / (dist || 1)) * this.moveSpeed * mul * dt;
        activeMap?.resolveCollision?.(this);
        this.y += (dy / (dist || 1)) * this.moveSpeed * mul * dt;
        activeMap?.resolveCollision?.(this);
        this.walkTime += dt;
      }
      if (this.cooldown <= 0 && dist <= 64) {
        const ang = Math.atan2(dy, dx);
        vfx?.playFx('double_slash', player.x, player.y - 6, { angle: ang, scale: 0.8 });
        if (player.takeDamage(14, 0, false)) {
          vfx?.spawnFloatingText(player.x, player.y - 28, '-14', '#ef4444');
          callbacks.onPlayerHit?.(this);
        }
        this.cooldown = 1.45;
      }
    }
  }

  renderFloorTelegraph() {}

  draw(ctx, camera) {
    if (this.hp <= 0) return;
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    const sx = Math.round(this.x - camera.x);
    const sy = Math.round(this.y - camera.y);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 12, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (this.spriteLoaded && this.sprite.naturalHeight > 0) {
      const aspect = this.sprite.naturalWidth / this.sprite.naturalHeight;
      const dh = this.drawHeight;
      const dw = Math.round(dh * aspect);
      const bob = -Math.abs(Math.sin(this.walkTime * 11)) * 2.5;
      ctx.save();
      ctx.translate(sx, Math.round(sy - 8 + bob));
      ctx.scale(this.facing, 1);
      if (this.hitFlash > 0) ctx.globalAlpha = 0.6;
      ctx.drawImage(this.sprite, -Math.round(dw / 2), -Math.round(dh / 2), dw, dh);
      ctx.restore();
    }

    const barW = 42;
    const barY = sy - this.drawHeight - 6;
    ctx.fillStyle = '#090b10';
    ctx.fillRect(sx - 22, barY - 1, barW + 2, 6);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(sx - 21, barY, Math.round(barW * (this.hp / this.maxHp)), 4);

    for (const pr of this.projectiles) {
      const px = Math.round(pr.x - camera.x);
      const py = Math.round(pr.y - camera.y);
      ctx.fillStyle = this.role === 'mage' ? '#fb923c' : '#e2e8f0';
      ctx.fillRect(px - 4, py - 4, 8, 8);
    }

    ctx.imageSmoothingEnabled = prevSmooth;
  }
}

export function createHwangPvpSquad(raidTeam) {
  const h = raidTeam?.getMember('hwang');
  const m = raidTeam?.getMember('sub_mage');
  const a = raidTeam?.getMember('sub_archer');
  const s1 = raidTeam?.getMember('sub_sword1');
  const s2 = raidTeam?.getMember('sub_sword2');
  return [
    new HwangBossEnemy(h ? h.x : 688, h ? h.y : 520),
    new HwangSquadEnemy(s1 ? s1.x : 605, s1 ? s1.y : 550, 'swordsman'),
    new HwangSquadEnemy(s2 ? s2.x : 770, s2 ? s2.y : 550, 'swordsman'),
    new HwangSquadEnemy(a ? a.x : 640, a ? a.y : 590, 'archer'),
    new HwangSquadEnemy(m ? m.x : 740, m ? m.y : 590, 'mage'),
  ];
}
