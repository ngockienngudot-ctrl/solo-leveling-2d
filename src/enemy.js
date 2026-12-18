// Cartenon, Phase 2. Use simulation time so dialogue and pauses do not consume a pursuit.
export function updateGuardianTargets(guards, player, hunters, now, config, random = Math.random) {
  const counts = new Map(hunters.map(unit => [unit, 0]));
  const pending = [];
  const distance = (g, unit) => Math.hypot(unit.x - g.x, unit.y - g.y);
  const assign = (g, unit) => {
    g.target = unit;
    g.targetType = unit === player ? 'player' : unit.role === 'redshirt' ? 'redshirt' : 'core_ally';
    g.retargetAt = now + config.retarget_min_s + random() * (config.retarget_max_s - config.retarget_min_s);
    g.inPursuitRange = distance(g, unit) <= config.break_distance_px;
  };

  // Reserve valid assignments first. A guard being reassigned must not take a
  // second slot already held by a guard later in the array.
  for (const g of guards) {
    const target = g.target;
    const isPlayer = target === player;
    if (now >= g.retargetAt || (!isPlayer && (!counts.has(target) || counts.get(target) >= config.max_per_npc))) {
      pending.push(g);
      continue;
    }
    // A newly selected distant target can be approached without rolling every frame.
    const close = distance(g, target) <= config.break_distance_px;
    if (g.inPursuitRange && !close) {
      pending.push(g);
      continue;
    }
    g.inPursuitRange = close;
    if (!isPlayer) counts.set(target, counts.get(target) + 1);
  }
  for (const g of pending) {
    const available = hunters.filter(unit => counts.get(unit) < config.max_per_npc);
    if (!available.length || random() < config.player_probability) {
      assign(g, player);
    } else {
      const unit = available[Math.floor(random() * available.length)];
      assign(g, unit);
      counts.set(unit, counts.get(unit) + 1);
    }
  }
  if (!guards.some(g => g.target === player)) {
    const nearest = [...guards].sort((a, b) => distance(a, player) - distance(b, player));
    for (const g of nearest.slice(0, config.pressure_guards)) assign(g, player);
  }
}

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
      this.hitFlash = 0.08;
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
        if (player.takeDamage(this.damage, 0, false, this)) {
          vfx?.spawnFloatingText(player.x, player.y - 30, `-${player.lastDamageTaken}`, '#ef4444');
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
      let vibX = 0;
      if (this.state === 'chase') {
        vibX = this.facing;
      } else if (this.state === 'windup') {
        vibX = Math.round(Math.sin(time * 48) * 2);
      }

      ctx.save();
      ctx.translate(sx + vibX, sy + 8);
      ctx.rotate(this.state==='chase'?this.facing*.06:0);
      ctx.scale(1,1+.015*Math.sin(this.walkTime*12));
      ctx.scale(-this.facing, 1);
      if (this.hitFlash > 0) ctx.filter = 'brightness(0) invert(1)';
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
      this.hitFlash = 0.08;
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
      ctx.save();
      ctx.translate(sx,sy+8);
      ctx.rotate(this.facing*.06);
      ctx.scale(1,1+.015*Math.sin(this.walkTime*12));
      ctx.scale(this.facing, 1);
      if (this.hitFlash > 0) ctx.filter = 'brightness(0) invert(1)';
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
        if (player.takeDamage(this.damage, 0, false, this)) {
          vfx?.spawnFloatingText(player.x, player.y - 30, `-${player.lastDamageTaken}`, '#ef4444');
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
        if (player.takeDamage(this.damage, 0, false, this)) {
          vfx?.spawnFloatingText(player.x, player.y - 30, `-${player.lastDamageTaken} Axit`, '#4ade80');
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
    this.armored = true;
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
    this.isHuman = true;
    this.corpseRot = -Math.PI * 0.48;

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
      this.hitFlash = 0.08;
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
        if (player.takeDamage(22, 0, false, this)) {
          vfx?.spawnFloatingText(player.x, player.y - 32, `-${player.lastDamageTaken} HÚC KHIÊN`, '#ef4444', 14);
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
          if (player.takeDamage(28, 0, false, this)) {
            vfx?.spawnFloatingText(player.x, player.y - 34, `-${player.lastDamageTaken} BỔ RÌU!`, '#ef4444', 15);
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
      ctx.save();
      ctx.translate(sx,sy-8+dh/2);
      ctx.rotate(this.facing*.06);
      ctx.scale(this.facing,1+.015*Math.sin(this.walkTime*11));
      ctx.translate(0,-dh/2);
      if (this.hitFlash > 0) ctx.filter = 'brightness(0) invert(1)';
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

  drawCorpse(ctx, camera) {
    if (this.hp > 0) return;
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    const sx = Math.round(this.x - camera.x);
    const sy = Math.round(this.y - camera.y);

    ctx.fillStyle = 'rgba(127, 29, 29, 0.65)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 6, 26, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(185, 28, 28, 0.58)';
    ctx.fillRect(sx - 18, sy + 2, 7, 4);
    ctx.fillRect(sx + 13, sy + 7, 6, 3);

    if (this.spriteLoaded && this.sprite.naturalHeight > 0) {
      const aspect = this.sprite.naturalWidth / this.sprite.naturalHeight;
      const dh = this.drawHeight;
      const dw = Math.round(dh * aspect);
      ctx.save();
      ctx.translate(sx, sy + 2);
      ctx.rotate(this.corpseRot * this.facing);
      ctx.filter = 'brightness(0.68) saturate(0.55)';
      ctx.globalAlpha = 0.9;
      ctx.drawImage(this.sprite, -Math.round(dw / 2), -Math.round(dh / 2), dw, dh);
      ctx.filter = 'none';
      ctx.restore();
    }
    ctx.imageSmoothingEnabled = prevSmooth;
  }
}

export class HwangSquadEnemy {
  constructor(x, y, role = 'swordsman') {
    this.role = role; // 'mage' | 'archer' | 'swordsman'
    this.armored = role === 'swordsman';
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
    this.isHuman = true;
    this.corpseRot = (Math.random() < 0.5 ? 1 : -1) * Math.PI * 0.47;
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
        if (player.takeDamage(pr.damage, 0, false, this)) {
          vfx?.spawnFloatingText(player.x, player.y - 30, `-${player.lastDamageTaken}`, '#ef4444');
          callbacks.onPlayerHit?.(this);
        }
        this.projectiles.splice(i, 1);
      } else if (pr.life <= 0) {
        this.projectiles.splice(i, 1);
      }
    }

    if (this.hp < this.prevHp) {
      this.hitFlash = 0.08;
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
      this.projectiles = [];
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
        if (player.takeDamage(14, 0, false, this)) {
          vfx?.spawnFloatingText(player.x, player.y - 28, `-${player.lastDamageTaken}`, '#ef4444');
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
      ctx.save();
      ctx.translate(sx,sy-8+dh/2);
      ctx.rotate(this.facing*.06);
      ctx.scale(this.facing,1+.015*Math.sin(this.walkTime*11));
      ctx.translate(0,-dh/2);
      if (this.hitFlash > 0) ctx.filter = 'brightness(0) invert(1)';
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

  drawCorpse(ctx, camera) {
    if (this.hp > 0) return;
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    const sx = Math.round(this.x - camera.x);
    const sy = Math.round(this.y - camera.y);

    ctx.fillStyle = 'rgba(127, 29, 29, 0.62)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 6, 22, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(185, 28, 28, 0.55)';
    ctx.fillRect(sx - 15, sy + 2, 6, 3);
    ctx.fillRect(sx + 11, sy + 6, 5, 3);

    if (this.spriteLoaded && this.sprite.naturalHeight > 0) {
      const aspect = this.sprite.naturalWidth / this.sprite.naturalHeight;
      const dh = this.drawHeight;
      const dw = Math.round(dh * aspect);
      ctx.save();
      ctx.translate(sx, sy + 2);
      ctx.rotate(this.corpseRot);
      ctx.filter = 'brightness(0.68) saturate(0.55)';
      ctx.globalAlpha = 0.88;
      ctx.drawImage(this.sprite, -Math.round(dw / 2), -Math.round(dh / 2), dw, dh);
      ctx.filter = 'none';
      ctx.restore();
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

// Chapter 7. An attack uses the same immutable footprint for drawing and damage.
export class ContractEnemy {
  constructor(def, config, stage, x, y, boss = false) {
    const scale = config.scaling;
    const elite = boss && stage === config.total - 1;
    this.def = def;
    this.name = def.name;
    this.tag = elite ? config.text.elite : config.text.rank;
    this.skills = config.skills;
    this.armored = def.armored;
    this.x=x; this.y=y; this.radius=boss ? 29 : 16;
    this.maxHp = this.hp = Math.round(def.hp * (1 + scale.hp*stage));
    this.damage = Math.round(def.attack * (1 + scale.attack*stage));
    this.speed = def.speed * (1 + scale.speed*stage);
    this.cadence = 1 - stage*scale.delay;
    this.cooldown = 0.45;
    this.warning = null;
    this.hitFlash=0;
    this.facing=1;
    this.vx=0;
    this.vy=0;
    this.stepDist=0;
    this.stepSide=1;
    this.leanAngle=0;
    this.lunge=null;
    this.recoverTimer=0;
    this.isBossUnit=boss;
    this.isWolf = !boss && def.asset === 'lycan_wolf';
    this.isLizard = !boss && def.asset === 'lizardman_warrior';
    this.isMiniBoss = false;
    this.afterimages = [];
    this.pounce = null;
    this.image = new Image();
    this.image.src='./assets/sprites/'+def.asset+(boss?'.png?v=25':'.png?v=22');
  }

  get dead() { return this.hp <= 0; }

  move(dx,dy,map) {
    this.x+=dx; map.resolveCollision(this);
    this.y+=dy; map.resolveCollision(this);
  }

  nextSkill() { return 'strike'; }

  warn(kind,player) {
    const [,range,duration]=this.skills[kind];
    const angle=Math.atan2(player.y-this.y,player.x-this.x);
    const raw=duration*this.cadence;
    const max=this.isBossUnit?raw:Math.max(0.38,Math.min(0.45,raw));
    this.lunge=null;
    this.warning={kind,range,max,left:max,x:this.x,y:this.y,angle};
  }

  hit(player,vfx,scene) {
    if (player.takeDamage(this.damage,0,false,this)) {
      scene?.triggerShake?.(this.radius>20?7:3,0.14);
      vfx?.spawnFloatingText?.(player.x,player.y-34,'-'+player.lastDamageTaken,'#fb7185',16);
      vfx?.spawnPixelSparks?.(player.x,player.y-10,'#ef4444',9,1);
    }
  }

  impact(w,player,map,vfx,scene) {
    const dx=player.x-w.x,dy=player.y-w.y,dist=Math.hypot(dx,dy);
    if (this.isWolf) {
      this.pounce={angle:w.angle,elapsed:0,duration:0.17,dist:105,hit:false};
      vfx?.spawnPixelSparks?.(this.x,this.y-8,'#cbd5e1',6,0.9);
      return;
    }
    this.lunge={angle:w.angle,elapsed:0,duration:0.12,dist:this.isMiniBoss?34:26};
    this.recoverTimer=0.3;
    const dirDot=Math.cos(Math.atan2(dy,dx)-w.angle);
    if (this.isMiniBoss) {
      const hx=w.x+Math.cos(w.angle)*34,hy=w.y+Math.sin(w.angle)*34;
      vfx?.playFx?.('heavy_cleave',hx,hy-8,{angle:w.angle,flipX:Math.cos(w.angle)<0,scale:1.22,palette:['#450a0a','#991b1b','#ef4444','#fb923c','#fde047','#ffffff']});
      vfx?.playFx?.('ground_slam',w.x,w.y+8,{scale:1.15});
      scene?.triggerShake?.(7,0.22);
      if (dist<=w.range+player.radius*.6 && (dirDot>0.1 || dist<36)) this.hit(player,vfx,scene);
      return;
    }
    const hx=w.x+Math.cos(w.angle)*26,hy=w.y+Math.sin(w.angle)*26;
    vfx?.playFx?.('sword_slash',hx,hy-6,{angle:w.angle,flipX:Math.cos(w.angle)<0,scale:this.isLizard?1.08:0.9,palette:this.isLizard?['#064e3b','#059669','#34d399','#a7f3d0','#ffffff']:['#7c2d12','#ea580c','#fb923c','#fed7aa','#ffffff']});
    vfx?.spawnSlashArc?.(w.x,w.y-6,w.angle,w.range*0.72,this.isLizard?'#34d399':'#fb923c');
    if (dist<=w.range+player.radius*.55 && (dirDot>0.2 || dist<28)) {
      this.hit(player,vfx,scene);
      vfx?.playFx?.('hit_spark',player.x,player.y-8,{angle:w.angle,scale:0.9});
    }
  }

  update(dt,player,map,vfx,scene) {
    if (this.dead) return;
    this.advancing=false;
    this.hitFlash=Math.max(0,this.hitFlash-dt);
    this.cooldown=Math.max(0,this.cooldown-dt);
    for (let i=this.afterimages.length-1;i>=0;i--) {
      this.afterimages[i].alpha-=dt*4.5;
      if (this.afterimages[i].alpha<=0) this.afterimages.splice(i,1);
    }
    if (this.pounce) {
      const pn=this.pounce;
      const step=(pn.dist/pn.duration)*dt;
      pn.elapsed+=dt;
      if (this.afterimages.length<3) this.afterimages.push({x:this.x,y:this.y,facing:this.facing,alpha:0.65});
      this.move(Math.cos(pn.angle)*step,Math.sin(pn.angle)*step,map);
      if (!pn.hit && Math.hypot(player.x-this.x,player.y-this.y)<=38) {
        pn.hit=true;
        vfx?.playFx?.('claw_swipe',player.x,player.y-8,{angle:pn.angle,flipX:Math.cos(pn.angle)<0,scale:1.05});
        vfx?.spawnClawSlash?.(player.x,player.y-8,pn.angle);
        this.hit(player,vfx,scene);
      }
      if (pn.elapsed>=pn.duration) {
        if (!pn.hit) vfx?.playFx?.('claw_swipe',this.x+Math.cos(pn.angle)*22,this.y-6,{angle:pn.angle,flipX:Math.cos(pn.angle)<0,scale:0.95});
        this.pounce=null;
        this.recoverTimer=0.25;
      }
      return;
    }
    if (this.lunge) {
      const lg=this.lunge;
      const step=(lg.dist/lg.duration)*dt;
      lg.elapsed+=dt;
      if (this.isMiniBoss && this.afterimages.length<2) this.afterimages.push({x:this.x,y:this.y,facing:this.facing,alpha:0.55});
      this.move(Math.cos(lg.angle)*step,Math.sin(lg.angle)*step,map);
      if (lg.elapsed>=lg.duration) this.lunge=null;
      return;
    }
    if (this.bleedTimer>0) {
      this.bleedTimer-=dt;
      this.bleedTickCd=(this.bleedTickCd||0)-dt;
      if (this.bleedTickCd<=0) {
        this.hp=Math.max(0,this.hp-this.bleedDps);
        this.bleedTickCd=1;
        if (this.dead) return;
      }
    }
    if (this.paralyzeTimer>0) { this.paralyzeTimer-=dt; return; }
    if (this.slide) return this.updateSlide(dt,player,map,vfx,scene);
    if (this.warning) {
      const fric=Math.exp(-14*dt);
      this.vx*=fric; this.vy*=fric;
      this.warning.left-=dt;
      if (this.warning.left<=0) {
        const w=this.warning;
        this.warning=null;
        this.cooldown=this.def.delay*this.cadence;
        this.impact(w,player,map,vfx,scene);
      }
      return;
    }
    if (this.recoverTimer>0) {
      this.recoverTimer=Math.max(0,this.recoverTimer-dt);
      const fric=Math.exp(-12*dt);
      this.vx*=fric; this.vy*=fric;
      this.leanAngle*=fric;
      return;
    }
    if (player.isStealthed) {
      const fric=Math.exp(-10*dt);
      this.vx*=fric; this.vy*=fric;
      this.leanAngle*=fric;
      return;
    }
    const distance=Math.hypot(player.x-this.x,player.y-this.y);
    const kind=this.nextSkill(distance);
    const reach=this.skills[kind][1];
    if (Math.abs(player.x-this.x)>3) this.facing=player.x>this.x?1:-1;
    if (!this.cooldown && distance<=reach*.88) {
      this.warn(kind,player,vfx);
    } else if (distance>this.radius+25) {
      const p=map.waypoint(this,player);
      const dx=p.x-this.x,dy=p.y-this.y,dlen=Math.hypot(dx,dy)||1;
      const surge=distance<175?1.12:1;
      const tvx=(dx/dlen)*this.speed*surge, tvy=(dy/dlen)*this.speed*surge;
      const blend=this.isBossUnit?1:1-Math.exp(-9*dt);
      this.vx+=(tvx-this.vx)*blend;
      this.vy+=(tvy-this.vy)*blend;
      const prevX=this.x, prevY=this.y;
      this.move(this.vx*dt,this.vy*dt,map);
      const moved=Math.hypot(this.x-prevX,this.y-prevY);
      this.advancing=moved>0.2;
      this.stepDist+=moved;
      if (this.stepDist>=26) {
        this.stepDist-=26;
        this.stepSide*=-1;
        vfx?.spawnPixelSparks?.(this.x,this.y+10,'#cbd5e1',2,0.38);
      }
      const spdRatio=Math.min(1,Math.hypot(this.vx,this.vy)/(this.speed||1));
      const targetLean=this.advancing?spdRatio*0.05*this.stepSide:0;
      this.leanAngle+=(targetLean-this.leanAngle)*Math.min(1,14*dt);
    } else {
      const fric=Math.exp(-12*dt);
      this.vx*=fric; this.vy*=fric;
      this.leanAngle*=fric;
    }
  }

  drawWarning(ctx,cam) {
    if (!this.warning || this.dead) return;
    const {range:r,x,y,left,max,angle}=this.warning;
    const progress=Math.max(0,Math.min(1,1-left/max));
    const urgent=progress>0.74 && Math.floor(progress*26)%2===0;
    const prevSmooth=ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled=false;
    ctx.save();
    ctx.translate(Math.round(x-cam.x),Math.round(y-cam.y));
    ctx.rotate(angle);
    if (this.isWolf) {
      const len=112, halfW=11;
      const edgeCol=urgent?'#ffffff':'#fb923c';
      const fillLen=len*progress;
      for (let d=10; d<=len; d+=6) {
        for (let lat=-halfW; lat<=halfW; lat+=5) {
          const px=Math.round(d/3)*3, py=Math.round(lat/3)*3;
          const border=Math.abs(lat)>=halfW-3 || d>=len-6 || d<=14;
          const inner=d<=fillLen;
          ctx.fillStyle=border?edgeCol:inner?(urgent?'rgba(254, 240, 138, 0.72)':'rgba(251, 146, 60, 0.56)'):'rgba(220, 38, 38, 0.24)';
          ctx.fillRect(px-2,py-2,4,4);
        }
      }
      for (const s of [-6,0,6]) {
        const cx=Math.round((len-8-Math.abs(s))/3)*3;
        ctx.fillStyle='#fef08a';
        ctx.fillRect(cx-2,s-2,4,4);
      }
      ctx.restore();
      ctx.imageSmoothingEnabled=prevSmooth;
      return;
    }
    const halfSpan=this.isMiniBoss?0.95:0.74;
    const edgeCol=urgent?'#fffbeb':this.isMiniBoss?'#fbbf24':this.isLizard?'#34d399':'#fb923c';
    const chargeCol=this.isMiniBoss?'rgba(251, 191, 36, 0.62)':this.isLizard?'rgba(52, 211, 153, 0.54)':'rgba(251, 146, 60, 0.56)';
    const baseCol=this.isMiniBoss?'rgba(245, 158, 11, 0.20)':this.isLizard?'rgba(16, 185, 129, 0.18)':'rgba(220, 38, 38, 0.20)';
    const reachFill=Math.max(14,r*progress);
    for (let rad=14; rad<=r; rad+=7) {
      const angStep=6/Math.max(16,rad);
      for (let a=-halfSpan; a<=halfSpan; a+=angStep) {
        const px=Math.round((Math.cos(a)*rad)/3)*3;
        const py=Math.round((Math.sin(a)*rad)/3)*3;
        const isEdge=rad>=r-7 || Math.abs(a)>=halfSpan-angStep*0.95;
        const isTick=!isEdge && Math.abs((Math.round(rad/7)+Math.round((a+halfSpan)*4))%3)===0;
        ctx.fillStyle=isEdge?edgeCol:rad<=reachFill?chargeCol:isTick?baseCol:'rgba(15, 23, 42, 0.22)';
        ctx.fillRect(px-2,py-2,4,4);
      }
    }
    ctx.restore();
    ctx.imageSmoothingEnabled=prevSmooth;
  }

  draw(ctx,cam,t) {
    if (this.dead || !this.image.naturalHeight) return;
    const h=this.def.height,w=Math.round(h*this.image.naturalWidth/this.image.naturalHeight);
    ctx.imageSmoothingEnabled=false;
    for (const g of this.afterimages) {
      ctx.save();
      ctx.translate(Math.round(g.x-cam.x),Math.round(g.y-cam.y+11));
      ctx.scale(g.facing,1);
      ctx.globalAlpha=g.alpha*0.45;
      ctx.drawImage(this.image,-Math.round(w/2),-h,w,h);
      ctx.restore();
    }
    let pullX=0, pullY=0, warnProg=0, urgent=false;
    if (this.warning) {
      warnProg=Math.max(0,Math.min(1,1-this.warning.left/this.warning.max));
      urgent=warnProg>0.72 && Math.floor(warnProg*26)%2===0;
      const pull=Math.sin(warnProg*Math.PI*0.5)*6;
      pullX=-Math.cos(this.warning.angle)*pull;
      pullY=-Math.sin(this.warning.angle)*pull;
    }
    const sx=Math.round(this.x-cam.x+pullX), sy=Math.round(this.y-cam.y+11+pullY);
    ctx.save();
    ctx.translate(sx,sy);
    ctx.imageSmoothingEnabled=false;
    ctx.fillStyle='#02061788';ctx.beginPath();ctx.ellipse(0,0,h*.36,h*.1,0,0,Math.PI*2);ctx.fill();
    if (this.radius<=20) {
      ctx.fillStyle='#0b1223';ctx.fillRect(-33,-h-11,66,5);
      ctx.fillStyle='#fa6373';ctx.fillRect(-32,-h-10,64*this.hp/this.maxHp,3);
      ctx.font='bold 10px Segoe UI';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#090c17';
      const title='['+this.tag+'] '+this.name;
      ctx.strokeText(title,0,-h-15);ctx.fillStyle='#ffe5b4';ctx.fillText(title,0,-h-15);
    }
    if (this.warning && !this.isBossUnit) {
      const bounce=Math.round(Math.sin(Math.min(1,warnProg*3)*Math.PI)*-4);
      const ey=-h-38+bounce;
      ctx.fillStyle='#090c17';
      ctx.fillRect(-6,ey-1,12,18);
      ctx.fillStyle=urgent?'#fde047':'#ef4444';
      ctx.fillRect(-4,ey+1,8,10);
      ctx.fillRect(-4,ey+13,8,3);
      ctx.fillStyle='#ffffff';
      ctx.fillRect(-2,ey+2,3,4);
    }
    ctx.save();
    ctx.scale(this.facing,1);
    if(this.lunge)ctx.rotate(.14);
    else if(this.warning)ctx.rotate(-.11*warnProg);
    else if(this.slide)ctx.rotate(.14);
    else if(this.advancing)ctx.rotate(this.leanAngle);
    ctx.scale(1,1+.014*Math.sin(t*4+this.x*.03));
    if(this.hitFlash>0)ctx.filter='brightness(0) invert(1)';
    ctx.drawImage(this.image,-Math.round(w/2),-h,w,h);
    if (this.warning && !this.isBossUnit) {
      ctx.fillStyle=urgent?'#ffffff':'#ef4444';
      ctx.fillRect(Math.round(w*0.24),-Math.round(h*0.56),4,4);
      ctx.fillStyle='#fde047';
      ctx.fillRect(Math.round(w*0.28),-Math.round(h*0.56)-3,3,3);
    }
    ctx.restore();
    ctx.restore();
  }
}

const FORTRESS_ARCHETYPES = {
  heavy_knight: {
    name: 'Hiệp Sĩ Giáp Nặng',
    tag: 'GIÁP SẮT',
    asset: 'fortress_knight',
    ver: 31,
    drawHeight: 68,
    radius: 20,
    hp: 1150,
    damage: 58,
    speed: 148,
    cooldownMax: 1.35,
    windupTime: 0.56,
    range: 84,
    isArmored: true,
    tint: null,
    tagColor: '#fcd34d',
  },
  fortress_assassin: {
    name: 'Sát Thủ Pháo Đài',
    tag: 'ÁM SÁT',
    asset: 'kang_taeshik',
    ver: 20,
    drawHeight: 48,
    radius: 15,
    hp: 680,
    damage: 50,
    speed: 222,
    cooldownMax: 1.15,
    windupTime: 0.36,
    range: 145,
    isArmored: false,
    tint: 'hue-rotate(25deg) brightness(0.84) saturate(1.25)',
    tagColor: '#c084fc',
  },
  fortress_archer: {
    name: 'Cung Thủ Pháo Đài',
    tag: 'XẠ TIỄN',
    asset: 'raid_hunter_2',
    ver: 22,
    drawHeight: 47,
    radius: 14,
    hp: 590,
    damage: 46,
    speed: 156,
    cooldownMax: 1.65,
    windupTime: 0.55,
    range: 410,
    isArmored: false,
    tint: 'hue-rotate(140deg) saturate(1.3) brightness(0.88)',
    tagColor: '#fda4af',
  },
  fortress_mage: {
    name: 'Pháp Sư Pháo Đài',
    tag: 'MA PHÁP',
    asset: 'song_chiyul',
    ver: 22,
    drawHeight: 48,
    radius: 14,
    hp: 620,
    damage: 52,
    speed: 142,
    cooldownMax: 1.85,
    windupTime: 0.65,
    range: 450,
    isArmored: false,
    tint: 'hue-rotate(245deg) saturate(1.4) brightness(0.9)',
    tagColor: '#a5b4fc',
  },
};

function drawFortressPixelTelegraph(ctx, cam, w, color) {
  const ox = -Math.round(cam.x);
  const oy = -Math.round(cam.y);
  const u = Math.max(0, Math.min(1, 1 - w.left / w.max));
  const urgent = u > 0.74 && Math.floor(u * 24) % 2 === 0;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(ox + w.x), Math.round(oy + w.y));
  ctx.rotate(w.angle);
  if (w.shape === 'cone') {
    const r = w.range;
    const half = 0.85;
    for (let rad = 20; rad <= r; rad += 12) {
      const step = 10 / Math.max(20, rad);
      for (let a = -half; a <= half; a += step) {
        const px = Math.round((Math.cos(a) * rad) / 4) * 4;
        const py = Math.round((Math.sin(a) * rad) / 4) * 4;
        const edge = rad >= r - 12 || Math.abs(a) >= half - step;
        ctx.globalAlpha = edge ? 0.92 : rad <= r * u ? 0.45 : 0.18;
        ctx.fillStyle = urgent && edge ? '#ffffff' : color;
        ctx.fillRect(px - 2, py - 2, 4, 4);
      }
    }
  } else {
    const len = w.range;
    const hw = w.halfW || 14;
    for (let d = 16; d <= len; d += 12) {
      const bx = Math.round(d / 4) * 4;
      const active = d <= len * u;
      for (let lat = -hw; lat <= hw; lat += 8) {
        const by = Math.round(lat / 4) * 4;
        const edge = Math.abs(lat) >= hw - 4 || d >= len - 12;
        ctx.globalAlpha = edge ? 0.9 : active ? 0.48 : 0.18;
        ctx.fillStyle = urgent && edge ? '#ffffff' : color;
        ctx.fillRect(bx - 2, by - 2, 4, 4);
      }
    }
  }
  ctx.restore();
}

/**
 * Chapter 8 Fortress Enemy (Heavy Knight / Shadow Assassin / Archer / Mage)
 */
export class FortressEnemy {
  constructor(type = 'heavy_knight', x = 1120, y = 520, { onNormalWeaponDeflect = null } = {}) {
    const cfg = FORTRESS_ARCHETYPES[type] || FORTRESS_ARCHETYPES.heavy_knight;
    this.type = type;
    this.cfg = cfg;
    this.name = cfg.name;
    this.tag = cfg.tag;
    this.isArmored = cfg.isArmored;
    this.armored = cfg.isArmored;
    this.onNormalWeaponDeflect = onNormalWeaponDeflect;
    this.x = x;
    this.y = y;
    this.radius = cfg.radius;
    this.drawHeight = cfg.drawHeight;
    this.maxHp = this.hp = cfg.hp;
    this.damage = cfg.damage;
    this.speed = cfg.speed;
    this.facing = 1;
    this.hitFlash = 0;
    this.cooldown = 0.4 + Math.random() * 0.6;
    this.warning = null;
    this.lunge = null;
    this.recoverTimer = 0;
    this.cloaked = false;
    this.stealthTimer = type === 'fortress_assassin' ? 1.4 + Math.random() * 1.2 : 0;
    this.stealthCd = type === 'fortress_assassin' ? 4.8 : 0;
    this.stepDist = 0;
    this.stepSide = 1;
    this.leanAngle = 0;
    this.projectiles = [];
    this.afterimages = [];
    this.deadDispatched = false;
    this.image = new Image();
    this.image.src = `./assets/sprites/${cfg.asset}.png?v=${cfg.ver}`;
  }

  get dead() {
    return this.hp <= 0;
  }

  move(dx, dy, map) {
    this.x += dx;
    map.resolveCollision(this);
    this.y += dy;
    map.resolveCollision(this);
  }

  applyBleed(dps = 6, duration = 2.6) {
    this.bleedDps = Math.max(this.bleedDps || 0, dps);
    this.bleedTimer = Math.max(this.bleedTimer || 0, duration);
    if (!this.bleedTickCd || this.bleedTickCd <= 0) this.bleedTickCd = 0.65;
  }

  _fireWarning(player) {
    const angle = Math.atan2(player.y - this.y, player.x - this.x);
    this.facing = Math.cos(angle) >= 0 ? 1 : -1;
    const shape = this.type === 'heavy_knight' ? 'cone' : 'lane';
    const halfW = this.type === 'fortress_assassin' ? 20 : 12;
    this.cloaked = false;
    this.warning = {
      shape,
      x: this.x,
      y: this.y,
      angle,
      range: this.cfg.range,
      halfW,
      left: this.cfg.windupTime,
      max: this.cfg.windupTime,
    };
  }

  _executeAttack(w, player, map, vfx, scene) {
    this.cooldown = this.cfg.cooldownMax;
    this.recoverTimer = 0.28;
    const dx = player.x - w.x;
    const dy = player.y - w.y;
    const dist = Math.hypot(dx, dy);

    if (this.type === 'fortress_archer' || this.type === 'fortress_mage') {
      const isMage = this.type === 'fortress_mage';
      this.projectiles.push({
        x: w.x + Math.cos(w.angle) * 20,
        y: w.y + Math.sin(w.angle) * 20,
        angle: w.angle,
        speed: isMage ? 355 : 470,
        radius: isMage ? 13 : 9,
        life: 1.5,
        isMage,
        damage: this.damage,
      });
      if (isMage) vfx?.playFx?.('arcane_orb', w.x + Math.cos(w.angle) * 18, w.y - 6, { angle: w.angle, scale: 0.7 });
      else vfx?.spawnPixelSparks?.(w.x + Math.cos(w.angle) * 18, w.y - 8, '#fda4af', 6, 0.9);
      return;
    }

    const dashDist = this.type === 'fortress_assassin' ? 128 : 38;
    this.lunge = { angle: w.angle, elapsed: 0, duration: 0.14, dist: dashDist, hit: false };
    if (this.type === 'heavy_knight') {
      vfx?.playFx?.('heavy_cleave', w.x + Math.cos(w.angle) * 34, w.y - 6, {
        angle: w.angle,
        flipX: Math.cos(w.angle) < 0,
        scale: 1.25,
      });
      scene?.triggerShake?.(6.5, 0.18);
      const dirDot = Math.cos(Math.atan2(dy, dx) - w.angle);
      if (dist <= w.range + player.radius * 0.6 && (dirDot > 0.25 || dist < 38)) {
        if (player.takeDamage(this.damage, 0, false, this)) {
          player.applyKnockback(w.angle, 24, map);
          vfx?.spawnFloatingText?.(player.x, player.y - 34, '-' + player.lastDamageTaken, '#fb7185', 16);
        }
      }
    } else {
      vfx?.playFx?.('dagger_flurry', w.x + Math.cos(w.angle) * 28, w.y - 6, { angle: w.angle, scale: 0.95 });
    }
  }

  updateProjectiles(dt, player, map, vfx, scene) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.x += Math.cos(pr.angle) * pr.speed * dt;
      pr.y += Math.sin(pr.angle) * pr.speed * dt;
      const hitWall = !map.canStand(pr.x, pr.y, 4);
      const hitPlayer = Math.hypot(player.x - pr.x, player.y - pr.y) <= pr.radius + player.radius;
      if (hitPlayer) {
        if (player.takeDamage(pr.damage, 0, false, this)) {
          player.applyKnockback(pr.angle, 14, map);
          scene?.triggerShake?.(3.5, 0.12);
          vfx?.spawnFloatingText?.(player.x, player.y - 34, '-' + player.lastDamageTaken, '#fb7185', 15);
          vfx?.spawnPixelSparks?.(pr.x, pr.y, pr.isMage ? '#a855f7' : '#fda4af', 10, 1.1);
        }
        this.projectiles.splice(i, 1);
      } else if (hitWall || pr.life <= 0) {
        vfx?.spawnPixelSparks?.(pr.x, pr.y, pr.isMage ? '#818cf8' : '#cbd5e1', 5, 0.8);
        this.projectiles.splice(i, 1);
      }
    }
  }

  update(dt, player, map, vfx, scene) {
    this.updateProjectiles(dt, player, map, vfx, scene);
    if (this.dead) return;
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.recoverTimer = Math.max(0, this.recoverTimer - dt);

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].alpha -= dt * 4.2;
      if (this.afterimages[i].alpha <= 0) this.afterimages.splice(i, 1);
    }

    if (this.bleedTimer > 0) {
      this.bleedTimer -= dt;
      this.bleedTickCd -= dt;
      if (this.bleedTickCd <= 0) {
        this.hp = Math.max(0, this.hp - this.bleedDps);
        this.bleedTickCd = 1.0;
        if (this.dead) return;
      }
    }

    if (this.lunge) {
      const lg = this.lunge;
      const step = (lg.dist / lg.duration) * dt;
      lg.elapsed += dt;
      if (this.type === 'fortress_assassin' && this.afterimages.length < 4) {
        this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, alpha: 0.6 });
      }
      this.move(Math.cos(lg.angle) * step, Math.sin(lg.angle) * step, map);
      if (this.type === 'fortress_assassin' && !lg.hit && Math.hypot(player.x - this.x, player.y - this.y) <= 36) {
        lg.hit = true;
        if (player.takeDamage(this.damage, 0, false, this)) {
          player.applyKnockback(lg.angle, 18, map);
          scene?.triggerShake?.(4.5, 0.14);
          vfx?.spawnFloatingText?.(player.x, player.y - 34, '-' + player.lastDamageTaken, '#c084fc', 16);
        }
      }
      if (lg.elapsed >= lg.duration) this.lunge = null;
      return;
    }

    if (this.warning) {
      this.warning.left -= dt;
      if (this.warning.left <= 0) {
        const w = this.warning;
        this.warning = null;
        this._executeAttack(w, player, map, vfx, scene);
      }
      return;
    }

    if (player.isStealthed || this.recoverTimer > 0) return;

    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy) || 1;
    this.facing = dx >= 0 ? 1 : -1;

    if (this.type === 'fortress_assassin') {
      if (this.cloaked) {
        this.stealthTimer -= dt;
        if (Math.random() < 0.3) vfx?.spawnPixelSparks?.(this.x, this.y + 8, '#6b21a8', 1, 0.55);
        if (this.stealthTimer <= 0 || dist < 110) this.cloaked = false;
      } else {
        this.stealthCd -= dt;
        if (this.stealthCd <= 0 && dist > 150) {
          this.cloaked = true;
          this.stealthTimer = 1.65;
          this.stealthCd = 5.4;
          vfx?.spawnPixelSparks?.(this.x, this.y - 8, '#9333ea', 8, 1.0);
        }
      }
    }

    const isRanged = this.type === 'fortress_archer' || this.type === 'fortress_mage';
    const wantMin = isRanged ? 230 : 0;
    const triggerDist = isRanged ? this.cfg.range * 0.92 : this.cfg.range * 0.9;

    if (!this.cooldown && dist <= triggerDist && (!isRanged || dist >= 130)) {
      this._fireWarning(player);
      return;
    }

    let vx = 0;
    let vy = 0;
    if (isRanged && dist < wantMin) {
      vx = -(dx / dist) * this.speed * 0.85;
      vy = -(dy / dist) * this.speed * 0.85;
    } else if (!isRanged || dist > this.cfg.range * 0.82) {
      const mul = this.cloaked ? 1.48 : 1.0;
      vx = (dx / dist) * this.speed * mul;
      vy = (dy / dist) * this.speed * mul;
    }
    const prevX = this.x, prevY = this.y;
    this.move(vx * dt, vy * dt, map);
    const moved = Math.hypot(this.x - prevX, this.y - prevY);
    this.stepDist += moved;
    if (this.stepDist >= 26) {
      this.stepDist -= 26;
      this.stepSide *= -1;
      vfx?.spawnPixelSparks?.(this.x, this.y + 9, this.cloaked ? '#7e22ce' : '#94a3b8', 2, 0.45);
    }
    this.leanAngle = moved > 0.2 ? this.stepSide * 0.045 : 0;
  }

  drawWarning(ctx, cam) {
    if (!this.dead && this.warning) {
      const col = this.type === 'heavy_knight' ? '#f59e0b'
        : this.type === 'fortress_assassin' ? '#c084fc'
        : this.type === 'fortress_archer' ? '#fb7185'
        : '#818cf8';
      drawFortressPixelTelegraph(ctx, cam, this.warning, col);
    }
    this.drawProjectiles(ctx, cam);
  }

  drawProjectiles(ctx, cam) {
    if (!this.projectiles.length) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    for (const pr of this.projectiles) {
      const px = Math.round(pr.x - cam.x);
      const py = Math.round(pr.y - cam.y - 8);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(pr.angle);
      if (pr.isMage) {
        ctx.fillStyle = '#4c1d95';
        ctx.fillRect(-10, -10, 20, 20);
        ctx.fillStyle = '#a855f7';
        ctx.fillRect(-7, -7, 14, 14);
        ctx.fillStyle = '#e0e7ff';
        ctx.fillRect(-3, -3, 6, 6);
      } else {
        ctx.fillStyle = '#090c17';
        ctx.fillRect(-15, -3, 30, 6);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(-13, -1, 22, 2);
        ctx.fillStyle = '#fb7185';
        ctx.fillRect(6, -3, 7, 6);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  draw(ctx, cam, t = 0) {
    if (this.dead) return;
    const h = this.drawHeight;
    const nw = this.image.naturalWidth || 48;
    const nh = this.image.naturalHeight || 64;
    const w = Math.round((h * nw) / nh);

    for (const g of this.afterimages) {
      if (!this.image.naturalWidth) continue;
      ctx.save();
      ctx.translate(Math.round(g.x - cam.x), Math.round(g.y - cam.y + 11));
      ctx.scale(g.facing, 1);
      ctx.globalAlpha = g.alpha * 0.45;
      ctx.drawImage(this.image, -Math.round(w / 2), -h, w, h);
      ctx.restore();
    }

    const pull = this.warning ? Math.sin((1 - this.warning.left / this.warning.max) * Math.PI * 0.5) * 6 : 0;
    const sx = Math.round(this.x - cam.x - Math.cos(this.warning?.angle || 0) * pull);
    const sy = Math.round(this.y - cam.y + 11 - Math.sin(this.warning?.angle || 0) * pull);

    ctx.save();
    ctx.translate(sx, sy);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = this.cloaked ? 0.22 : 1;
    ctx.fillStyle = 'rgba(2, 6, 23, 0.5)';
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.round(h * 0.34), Math.round(h * 0.1), 0, 0, Math.PI * 2);
    ctx.fill();

    if (!this.cloaked) {
      ctx.fillStyle = '#0b1223';
      ctx.fillRect(-35, -h - 11, 70, 5);
      ctx.fillStyle = this.isArmored ? '#fbbf24' : '#fb7185';
      ctx.fillRect(-34, -h - 10, Math.round((68 * this.hp) / this.maxHp), 3);
      ctx.font = 'bold 10px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#090c17';
      const title = `[${this.tag}] ${this.name}`;
      ctx.strokeText(title, 0, -h - 15);
      ctx.fillStyle = this.cfg.tagColor;
      ctx.fillText(title, 0, -h - 15);
    }

    if (this.warning) {
      const warnProg = Math.max(0, Math.min(1, 1 - this.warning.left / this.warning.max));
      const bounce = Math.round(Math.sin(Math.min(1, warnProg * 3) * Math.PI) * -4);
      const ey = -h - 38 + bounce;
      ctx.fillStyle = '#090c17';
      ctx.fillRect(-6, ey - 1, 12, 18);
      ctx.fillStyle = warnProg > 0.72 && Math.floor(warnProg * 26) % 2 === 0 ? '#fde047' : '#ef4444';
      ctx.fillRect(-4, ey + 1, 8, 10);
      ctx.fillRect(-4, ey + 13, 8, 3);
    }

    ctx.save();
    ctx.scale(this.facing, 1);
    if (this.lunge) ctx.rotate(0.14);
    else if (this.leanAngle) ctx.rotate(this.leanAngle);
    ctx.scale(1, 1 + 0.015 * Math.sin(t * 4 + this.x * 0.03));
    if (this.hitFlash > 0) ctx.filter = 'brightness(0) invert(1)';
    else if (this.cfg.tint) ctx.filter = this.cfg.tint;
    if (this.image.naturalWidth > 0) {
      ctx.drawImage(this.image, -Math.round(w / 2), -h, w, h);
    }
    ctx.filter = 'none';
    ctx.restore();
    ctx.restore();
  }
}

/**
 * Chapter 8 Scene 3/3: Red Gate Summoner Mage anchored to an active Crimson Gate.
 * - Fires homing red magic orbs + telegraphed crimson AoE curse rings.
 * - Invokes onSummon(this) every 4.5s - 5.5s until killed (slamming its Red Portal shut).
 */
export class SummonerMageEnemy {
  constructor(id, x, y, staggerDelay = 1.2) {
    this.id = id;
    this.x = x;
    this.y = y;
    this.portalX = x;
    this.portalY = Math.max(410, y - 38);
    this.radius = 18;
    this.drawHeight = 56;
    this.name = 'Pháp Sư Triệu Hồi';
    this.tag = 'TRIỆU HỒI';
    this.isSummoner = true;
    this.isArmored = false;
    this.armored = false;
    this.maxHp = this.hp = 950;
    this.facing = x >= 1120 ? -1 : 1;
    this.hitFlash = 0;
    this.attackCooldown = 1.1 + (id % 3) * 0.45;
    this.summonCooldown = 4.6 + staggerDelay * 0.45;
    this.deadDispatched = false;
    this.orbs = [];
    this.curses = [];
    this.image = new Image();
    this.image.src = './assets/sprites/fortress_knight.png?v=31';
  }

  get dead() {
    return this.hp <= 0;
  }

  move(dx, dy, map) {
    this.x += dx;
    map.resolveCollision(this);
    this.y += dy;
    map.resolveCollision(this);
  }

  applyBleed(dps = 6, duration = 2.4) {
    this.bleedDps = Math.max(this.bleedDps || 0, dps);
    this.bleedTimer = Math.max(this.bleedTimer || 0, duration);
    if (!this.bleedTickCd || this.bleedTickCd <= 0) this.bleedTickCd = 0.7;
  }

  update(dt, player, map, vfx, scene, { paused = false, onSummon = null } = {}) {
    // Update orbs & curse circles even briefly after caster hit
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const ob = this.orbs[i];
      ob.life -= dt;
      if (!paused) {
        const want = Math.atan2(player.y - ob.y, player.x - ob.x);
        let diff = want - ob.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        ob.angle += Math.max(-2.1 * dt, Math.min(2.1 * dt, diff));
      }
      ob.x += Math.cos(ob.angle) * ob.speed * dt;
      ob.y += Math.sin(ob.angle) * ob.speed * dt;
      const hitWall = !map.canStand(ob.x, ob.y, 4);
      const hitPlayer = !paused && Math.hypot(player.x - ob.x, player.y - ob.y) <= ob.radius + player.radius;
      if (hitPlayer) {
        if (player.takeDamage(ob.damage, 0, false, this)) {
          player.applyKnockback(ob.angle, 14, map);
          scene?.triggerShake?.(4, 0.14);
          vfx?.spawnFloatingText?.(player.x, player.y - 34, '-' + player.lastDamageTaken, '#f43f5e', 15);
          vfx?.spawnPixelSparks?.(ob.x, ob.y, '#fb7185', 8, 1.0);
        }
        this.orbs.splice(i, 1);
      } else if (hitWall || ob.life <= 0) {
        this.orbs.splice(i, 1);
      }
    }

    for (let i = this.curses.length - 1; i >= 0; i--) {
      const cr = this.curses[i];
      cr.left -= dt;
      if (cr.left <= 0) {
        vfx?.playFx?.('flame_pillar', cr.x, cr.y, { scale: 0.72, palette: ['#450a0a', '#991b1b', '#ef4444', '#fca5a5', '#fff1f2'] });
        vfx?.spawnPixelSparks?.(cr.x, cr.y - 10, '#ef4444', 12, 1.2);
        if (!paused && Math.hypot(player.x - cr.x, player.y - cr.y) <= cr.radius + 8) {
          const ang = Math.atan2(player.y - cr.y, player.x - cr.x);
          if (player.takeDamage(46, 0, false, this)) {
            player.applyKnockback(ang, 22, map);
            scene?.triggerShake?.(6, 0.18);
            vfx?.spawnFloatingText?.(player.x, player.y - 36, '-' + player.lastDamageTaken, '#ef4444', 16);
          }
        }
        this.curses.splice(i, 1);
      }
    }

    if (this.dead) {
      if (!this.deadDispatched) {
        this.deadDispatched = true;
        this.orbs.length = 0;
        this.curses.length = 0;
        vfx?.playFx?.('small_explosion', this.portalX, this.portalY, { scale: 1.15, palette: ['#450a0a', '#b91c1c', '#ef4444', '#fca5a5'] });
        vfx?.spawnPixelSparks?.(this.x, this.y - 16, '#fb7185', 20, 1.3);
      }
      return;
    }

    this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.bleedTimer > 0) {
      this.bleedTimer -= dt;
      this.bleedTickCd -= dt;
      if (this.bleedTickCd <= 0) {
        this.hp = Math.max(0, this.hp - this.bleedDps);
        this.bleedTickCd = 1.0;
        if (this.dead) return;
      }
    }

    if (paused) return;

    this.facing = player.x >= this.x ? 1 : -1;
    this.summonCooldown -= dt;
    if (this.summonCooldown <= 0) {
      this.summonCooldown = 4.6 + Math.random() * 0.9;
      onSummon?.(this);
    }

    this.attackCooldown -= dt;
    if (this.attackCooldown <= 0 && !player.isStealthed) {
      const dist = Math.hypot(player.x - this.x, player.y - this.y);
      if (dist <= 950) {
        this.attackCooldown = 2.4 + Math.random() * 0.9;
        if (Math.random() < 0.62 || this.curses.length >= 1) {
          const ang = Math.atan2(player.y - this.y, player.x - this.x);
          this.orbs.push({
            x: this.x + Math.cos(ang) * 20,
            y: this.y - 12,
            angle: ang,
            speed: 235,
            radius: 11,
            damage: 38,
            life: 3.1,
          });
        } else {
          this.curses.push({
            x: Math.round(player.x + (Math.random() - 0.5) * 32),
            y: Math.round(player.y + (Math.random() - 0.5) * 32),
            radius: 56,
            left: 0.85,
            max: 0.85,
          });
        }
      } else {
        this.attackCooldown = 0.8;
      }
    }
  }

  drawWarning(ctx, cam, timeSec = 0, vfx = null) {
    if (!this.dead) {
      vfx?.drawPortal?.(ctx, cam, this.portalX, this.portalY, timeSec, 'red', 0.94);
      const sx = Math.round(this.x - cam.x);
      const sy = Math.round(this.y - cam.y + 8);
      const pulse = 0.45 + Math.sin(timeSec * 5 + this.id) * 0.2;
      ctx.save();
      ctx.strokeStyle = `rgba(244, 63, 94, ${pulse.toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.ellipse(sx, sy, 28, 11, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Crimson AoE curse circles
    for (const cr of this.curses) {
      const cx = Math.round(cr.x - cam.x);
      const cy = Math.round(cr.y - cam.y);
      const prog = Math.max(0, Math.min(1, 1 - cr.left / cr.max));
      ctx.save();
      ctx.fillStyle = `rgba(220, 38, 38, ${(0.18 + prog * 0.28).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx, cy, cr.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.round(cr.radius * prog), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Homing crimson magic orbs
    ctx.save();
    for (const ob of this.orbs) {
      const ox = Math.round(ob.x - cam.x);
      const oy = Math.round(ob.y - cam.y);
      ctx.fillStyle = '#4c0519';
      ctx.fillRect(ox - 7, oy - 7, 14, 14);
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(ox - 5, oy - 5, 10, 10);
      ctx.fillStyle = '#fff1f2';
      ctx.fillRect(ox - 2, oy - 2, 4, 4);
    }
    ctx.restore();
  }

  draw(ctx, cam, t = 0) {
    if (this.dead) return;
    const h = this.drawHeight;
    const nw = this.image.naturalWidth || 48;
    const nh = this.image.naturalHeight || 64;
    const w = Math.round((h * nw) / nh);
    const sx = Math.round(this.x - cam.x);
    const sy = Math.round(this.y - cam.y + 10);

    ctx.save();
    ctx.translate(sx, sy);
    ctx.imageSmoothingEnabled = false;

    // HP bar + tag
    ctx.fillStyle = '#0b1223';
    ctx.fillRect(-35, -h - 12, 70, 5);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(-34, -h - 11, Math.round((68 * this.hp) / this.maxHp), 3);
    ctx.font = 'bold 10px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#090c17';
    const lbl = '[TRIỆU HỒI] Pháp Sư';
    ctx.strokeText(lbl, 0, -h - 16);
    ctx.fillStyle = '#fda4af';
    ctx.fillText(lbl, 0, -h - 16);

    const floatY = Math.round(Math.sin(t * 4.5 + this.id) * 3);
    ctx.save();
    ctx.translate(0, floatY);
    ctx.scale(this.facing, 1);
    ctx.filter = this.hitFlash > 0
      ? 'brightness(0) invert(1)'
      : 'sepia(1) hue-rotate(-52deg) saturate(4.2) brightness(0.76)';
    if (this.image.naturalWidth > 0) {
      ctx.drawImage(this.image, -Math.round(w / 2), -h, w, h);
    }
    ctx.restore();

    // Glowing crimson hood visor eyes
    ctx.fillStyle = '#fda4af';
    ctx.fillRect(this.facing * 2 - 4, -h + 15 + floatY, 3, 2);
    ctx.fillRect(this.facing * 2 + 2, -h + 15 + floatY, 3, 2);
    ctx.restore();
  }
}
