/**
 * Sung Jin-Woo player entity: 8-way movement, mouse aiming, Spacebar Dodge (invulnerability + cooldown),
 * stats synced from /data/quests.json, axis-separated circle-vs-tile collision, and pixel sprite rendering.
 */
export class Player {
  constructor(x, y, characterData, dodgeSkillData, gameSettings) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.radius = 14;
    this.angle = 0;
    this.facing = 1; // 1 = right, -1 = left

    // Core progression & attributes synced from /data/quests.json
    this.name = characterData?.name ?? 'Sung Jin-Woo';
    this.level = gameSettings?.starting_level ?? characterData?.starting_level ?? 1;
    this.exp = gameSettings?.starting_exp ?? 0;
    this.gold = gameSettings?.starting_gold ?? 0;
    this.statPoints = 0;
    this.statPointsPerLevel = gameSettings?.stat_points_per_level ?? 5;

    const expCfg = gameSettings?.exp_formula;
    this.expBase = expCfg?.base ?? 100;
    this.expIncreasePerLevel = expCfg?.increase_per_level ?? 50;

    const startStats = characterData?.starting_stats ?? {};
    this.baseStats = {
      str: startStats.str ?? 10,
      vit: startStats.vit ?? 10,
      agi: startStats.agi ?? 10,
      int: startStats.int ?? 10,
      per: startStats.per ?? 10,
    };
    this.stats = { ...this.baseStats };

    this.growth = characterData?.growth ?? {
      hp_per_vit: 10,
      mp_per_int: 5,
      attack_per_str: 2,
      defense_per_vit: 0.5,
      critical_per_per: 0.002,
    };
    this.defaultCritChance = gameSettings?.combat?.default_critical_chance ?? 0.05;

    const derived = characterData?.derived_stats ?? {};
    this.baseDerived = {
      hp_base: derived.hp_base ?? 100,
      mp_base: derived.mp_base ?? 50,
      attack_base: derived.attack_base ?? 10,
      defense_base: derived.defense_base ?? 2,
      move_speed_base: derived.move_speed_base ?? 100,
    };

    this.maxHp = this.baseDerived.hp_base;
    this.hp = this.maxHp;
    this.maxMp = this.baseDerived.mp_base;
    this.mp = this.maxMp;
    this.attack = this.baseDerived.attack_base;
    this.defense = this.baseDerived.defense_base;
    this.criticalChance = this.defaultCritChance;
    this.moveSpeed = this.baseDerived.move_speed_base * 2.6; // px/s scaled for 2600x2600 arena

    // Dodge (skill_dodge) synced from /data/quests.json
    this.dashMpCost = dodgeSkillData?.mp_cost ?? 0;
    this.dashCooldownMax = dodgeSkillData?.cooldown ?? 2.0;
    this.dashDurationMax = dodgeSkillData?.duration ?? 0.25;
    this.dashGrantsInvulnerability = dodgeSkillData?.invulnerability ?? true;
    this.dashSpeed = 760;
    this.dashCooldown = 0;
    this.dashTimer = 0;
    this.dashDir = { x: 1, y: 0 };

    // Heavy Slash (skill_heavy_slash) defaults synced with quests.json
    this.heavySlashMpCost = 15;
    this.heavySlashCooldownMax = 5.0;
    this.heavySlashMultiplier = 2.5;
    this.heavySlashUnlockLevel = 2;
    this.heavySlashCooldown = 0;

    // Dash Strike [U] (skill_dash_strike) defaults synced with quests.json
    this.dashStrikeMpCost = 12;
    this.dashStrikeCooldownMax = 6.0;
    this.dashStrikeMultiplier = 1.8;
    this.dashStrikeUnlockLevel = 3;
    this.dashStrikeCooldown = 0;
    this.isDashStriking = false;
    this.dashStrikeTimer = 0;
    this.dashStrikeDuration = 0.18;
    this.dashStrikeSpeed = 1080;
    this.dashStrikeDir = { x: 1, y: 0 };
    this.dashStrikeAngle = 0;
    this.dashStrikeAfterimageCd = 0;

    this.isMoving = false;
    this.walkTime = 0;
    this.isExercising = false;
    this.exerciseBob = 0;
    this.hitInvulnTimer = 0;
    this.hitFlashTimer = 0;
    this.attackCooldown = 0;
    this.slashTimer = 0;
    this.comboStep = 0;
    this.comboResetTimer = 0;
    this.equipStrBonus = 0;
    this.equipAgiBonus = 0;
    this.equipPerBonus = 0;
    this.equipMaxHpBonus = 0;
    this.equippedWeaponId = null;
    this.weaponEffects = [];
    this.onStairs = false;
    this.isSitting = false;
    this.afterimages = [];
    this.emote = null;
    this.webSlowTimer = 0;
    this.startledTimer = 0;
    this.startledDuration = 0.42;
    this.startledStepDx = 0;

    // Load extracted pixel sprite
    this.sprite = new Image();
    this.spriteLoaded = false;
    this.sprite.onload = () => {
      this.spriteLoaded = true;
    };
    this.sprite.src = './assets/sprites/jinwoo.png';
    this.drawHeight = 46;
    this.renderScale = 1;
    this.resetWarpVisual();
  }

  resetWarpVisual() {
    this.warpAlpha = 1;
    this.warpScaleX = 1;
    this.warpScaleY = 1;
    this.warpOffsetY = 0;
  }

  get isDashing() {
    return this.dashTimer > 0;
  }

  get isInvulnerable() {
    return (this.dashGrantsInvulnerability && this.isDashing) || this.isDashStriking || this.hitInvulnTimer > 0;
  }

  getRequiredExp() {
    return this.expBase + (this.level - 1) * this.expIncreasePerLevel;
  }

  recalculateStats(equipBonuses = { attack: 0, defense: 0, critical: 0, str: 0 }) {
    const prevMaxHp = this.maxHp;
    const prevMaxMp = this.maxMp;

    this.equipStrBonus = equipBonuses.str ?? 0;
    this.equipAgiBonus = equipBonuses.agi ?? 0;
    this.equipPerBonus = equipBonuses.per ?? 0;
    this.equipMaxHpBonus = equipBonuses.maxHp ?? 0;
    this.equippedWeaponId = equipBonuses.weaponId ?? null;
    this.weaponEffects = equipBonuses.specialEffects ?? [];
    const deltaVit = this.stats.vit - this.baseStats.vit;
    const deltaInt = this.stats.int - this.baseStats.int;
    const deltaStr = this.stats.str + this.equipStrBonus - this.baseStats.str;
    const deltaAgi = this.stats.agi + this.equipAgiBonus - this.baseStats.agi;
    const deltaPer = this.stats.per + this.equipPerBonus - this.baseStats.per;

    this.maxHp = Math.round(
      this.baseDerived.hp_base + deltaVit * (this.growth.hp_per_vit ?? 10) + this.equipMaxHpBonus
    );
    this.maxMp = Math.round(this.baseDerived.mp_base + deltaInt * (this.growth.mp_per_int ?? 5));
    this.attack = Math.round(
      this.baseDerived.attack_base + deltaStr * (this.growth.attack_per_str ?? 2) + (equipBonuses.attack ?? 0)
    );
    this.defense = Number(
      (
        this.baseDerived.defense_base +
        deltaVit * (this.growth.defense_per_vit ?? 0.5) +
        (equipBonuses.defense ?? 0)
      ).toFixed(1)
    );
    this.criticalChance = Number(
      (
        this.defaultCritChance +
        deltaPer * (this.growth.critical_per_per ?? 0.002) +
        (equipBonuses.critical ?? 0)
      ).toFixed(4)
    );
    this.moveSpeed = (this.baseDerived.move_speed_base + deltaAgi * 0.5) * 2.6;

    if (this.maxHp > prevMaxHp) {
      this.hp += this.maxHp - prevMaxHp;
    }
    this.hp = Math.min(this.hp, this.maxHp);
    if (this.maxMp > prevMaxMp) {
      this.mp += this.maxMp - prevMaxMp;
    }
    this.mp = Math.min(this.mp, this.maxMp);
  }

  allocateStat(statKey, equipBonuses) {
    if (this.statPoints <= 0 || !(statKey in this.stats)) return false;
    this.statPoints -= 1;
    this.stats[statKey] += 1;
    this.recalculateStats(equipBonuses);
    return true;
  }

  gainExp(amount, equipBonuses) {
    this.exp += amount;
    let levelsGained = 0;
    while (this.exp >= this.getRequiredExp()) {
      this.exp -= this.getRequiredExp();
      this.level += 1;
      this.statPoints += this.statPointsPerLevel;
      levelsGained += 1;
    }
    if (levelsGained > 0) {
      this.recalculateStats(equipBonuses);
      this.restoreFull();
    }
    return {
      leveledUp: levelsGained > 0,
      levelsGained,
      newLevel: this.level,
    };
  }

  takeDamage(amount, minHp = 0, ignoreInvulnerability = false) {
    if (!ignoreInvulnerability && (this.isInvulnerable || this.hp <= minHp)) {
      return false;
    }
    this.hp = Math.max(minHp, this.hp - amount);
    this.hitInvulnTimer = 0.85;
    this.hitFlashTimer = 0.24;
    return true;
  }

  /**
   * Apply collision-safe knockback along angle using 2 sub-steps on independent X/Y axes.
   */
  applyKnockback(angle, force = 22, activeMap = null) {
    const stepX = (Math.cos(angle) * force) / 2;
    const stepY = (Math.sin(angle) * force) / 2;
    for (let i = 0; i < 2; i++) {
      this.x += stepX;
      activeMap?.resolveCollision?.(this);
      this.y += stepY;
      activeMap?.resolveCollision?.(this);
    }
  }

  configureHeavySlash(skillData) {
    if (!skillData) return;
    this.heavySlashMpCost = skillData.mp_cost ?? 15;
    this.heavySlashCooldownMax = skillData.cooldown ?? 5.0;
    this.heavySlashMultiplier = skillData.damage_multiplier ?? 2.5;
    this.heavySlashUnlockLevel = skillData.unlock_level ?? 2;
  }

  configureDashStrike(skillData) {
    if (!skillData) return;
    this.dashStrikeMpCost = skillData.mp_cost ?? 12;
    this.dashStrikeCooldownMax = skillData.cooldown ?? 6.0;
    this.dashStrikeMultiplier = skillData.damage_multiplier ?? 1.8;
    this.dashStrikeUnlockLevel = skillData.unlock_level ?? 3;
  }

  performHeavySlash(enemies = [], vfx = null, activeMap = null) {
    if (this.isDashStriking) return { status: 'busy', hits: 0, hitStop: 0 };
    if (this.level < this.heavySlashUnlockLevel) return { status: 'locked', hits: 0, hitStop: 0 };
    if (this.heavySlashCooldown > 0) return { status: 'cooldown', hits: 0, hitStop: 0 };
    if (this.mp < this.heavySlashMpCost) return { status: 'no_mp', hits: 0, hitStop: 0 };

    this._applySoftAutoAim(enemies, 155);
    this.mp -= this.heavySlashMpCost;
    this.heavySlashCooldown = this.heavySlashCooldownMax;
    this.slashTimer = 0.28;

    // Lunge forward 32px safely through 2 collision-checked sub-steps
    if (activeMap?.resolveCollision) {
      const lx = Math.cos(this.angle) * 16;
      const ly = Math.sin(this.angle) * 16;
      for (let s = 0; s < 2; s++) {
        this.x += lx;
        activeMap.resolveCollision(this);
        this.y += ly;
        activeMap.resolveCollision(this);
      }
    }

    // Wide cyan-blue (or Venom Fang cyan-teal) pixel Trảm Kích arc + pixelfx heavy cleave
    const hasVenomFang = this.equippedWeaponId === 'item_kasaka_venom_fang';
    vfx?.playFx('heavy_cleave', this.x + Math.cos(this.angle) * 26, this.y - 6, {
      angle: this.angle,
      scale: 1.08,
      palette: hasVenomFang
        ? ['#0f2e2b', '#0d9488', '#14b8a6', '#2dd4bf', '#99f6e4', '#ccfbf1', '#ffffff']
        : ['#102042', '#1d4ed8', '#2563eb', '#38bdf8', '#bae6fd', '#e0f2fe', '#ffffff'],
    });
    vfx?.spawnPixelSlash(
      this.x,
      this.y - 6,
      this.angle,
      hasVenomFang ? '#99f6e4' : '#e0f2fe',
      hasVenomFang ? '#14b8a6' : '#38bdf8',
      68
    );
    vfx?.spawnPixelSlash(
      this.x,
      this.y - 6,
      this.angle,
      hasVenomFang ? '#2dd4bf' : '#38bdf8',
      hasVenomFang ? '#06b6d4' : '#7dd3fc',
      54
    );

    const range = 128;
    let hits = 0;
    let critHit = false;

    for (const e of enemies) {
      if (e.hp <= 0) continue;
      const segHit =
        typeof e.findHitSegment === 'function' ? e.findHitSegment(this.x, this.y, range, this.angle, false) : null;
      if (typeof e.findHitSegment === 'function' && !segHit) continue;

      const hx = segHit ? segHit.seg.x : e.x;
      const hy = segHit ? segHit.seg.y : e.y;
      const dx = hx - this.x;
      const dy = hy - this.y;
      const dist = segHit ? segHit.dist : Math.hypot(dx, dy);
      if (!segHit && dist > range + (e.radius || 14)) continue;

      const isCrit = Math.random() < this.criticalChance;
      if (isCrit || segHit?.isHead) critHit = true;
      const headMul = segHit?.isHead ? 1.2 : 1.0;
      const dmg = Math.max(
        1,
        Math.round(this.attack * this.heavySlashMultiplier * (isCrit ? 1.5 : 1) * headMul)
      );
      e.hp = Math.max(0, e.hp - dmg);
      e.hitFlash = 0.16;
      hits += 1;
      if (!segHit && dist > 0.01) {
        e.x += (dx / dist) * 48;
        activeMap?.resolveCollision?.(e);
        e.y += (dy / dist) * 48;
        activeMap?.resolveCollision?.(e);
      }
      if (hasVenomFang) {
        vfx?.spawnVenomHitParticles(hx, hy - 12, 14);
        this._applyWeaponEffects(e, vfx);
      } else {
        vfx?.spawnPixelSparks(hx, hy - 12, '#38bdf8', 14, 1.35);
      }
      vfx?.playFx('crit_hit', hx, hy - 10, { angle: this.angle, scale: 0.72 });
      const isGolden = isCrit || segHit?.isHead;
      vfx?.spawnFloatingText(
        hx,
        hy - 38,
        segHit?.isHead ? `-${dmg} ĐẦU!` : isCrit ? `-${dmg}!` : `-${dmg}`,
        isGolden ? '#facc15' : hasVenomFang ? '#2dd4bf' : '#38bdf8',
        isGolden ? 18 : 15
      );
    }
    return { status: 'ok', hits, critHit, hitStop: hits > 0 ? 0.06 : 0 };
  }

  /**
   * [U] Đột kích (Dash Strike): high-speed lunge + soft auto-aim -> clean moves/dash-strike impact.
   */
  startDashStrike(enemies = [], vfx = null) {
    if (this.level < this.dashStrikeUnlockLevel) return { status: 'locked' };
    if (this.isDashStriking || this.dashStrikeCooldown > 0) return { status: 'cooldown' };
    if (this.mp < this.dashStrikeMpCost) return { status: 'no_mp' };

    this._applySoftAutoAim(enemies, 260);
    this.mp -= this.dashStrikeMpCost;
    this.dashStrikeCooldown = this.dashStrikeCooldownMax;
    this.isDashStriking = true;
    this.dashStrikeTimer = this.dashStrikeDuration;
    this.dashStrikeAngle = this.angle;
    this.dashStrikeDir = { x: Math.cos(this.angle), y: Math.sin(this.angle) };
    if (Math.abs(this.dashStrikeDir.x) > 0.1) {
      this.facing = this.dashStrikeDir.x >= 0 ? 1 : -1;
    }
    this.dashStrikeAfterimageCd = 0.036;
    this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, alpha: 0.65 });

    const hasVenomFang = this.equippedWeaponId === 'item_kasaka_venom_fang';
    vfx?.spawnDashStrikeTrail(this.x, this.y, this.dashStrikeAngle, hasVenomFang);
    return { status: 'ok' };
  }

  updateDashStrike(dt, enemies = [], activeMap = null, vfx = null) {
    if (!this.isDashStriking) return null;

    const hasVenomFang = this.equippedWeaponId === 'item_kasaka_venom_fang';
    this.dashStrikeTimer = Math.max(0, this.dashStrikeTimer - dt);
    this.dashStrikeAfterimageCd -= dt;
    if (this.dashStrikeAfterimageCd <= 0) {
      this.dashStrikeAfterimageCd = 0.04;
      this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, alpha: 0.62 });
      if (this.afterimages.length > 5) this.afterimages.shift();
      vfx?.spawnDashStrikeTrail(this.x, this.y, this.dashStrikeAngle, hasVenomFang);
    }

    const subSteps = 4;
    const stepX = (this.dashStrikeDir.x * this.dashStrikeSpeed * dt) / subSteps;
    const stepY = (this.dashStrikeDir.y * this.dashStrikeSpeed * dt) / subSteps;
    let collided = false;
    let wallBlocked = false;

    for (let s = 0; s < subSteps; s++) {
      const prevX = this.x;
      const prevY = this.y;
      this.x += stepX;
      activeMap?.resolveCollision?.(this);
      this.y += stepY;
      activeMap?.resolveCollision?.(this);
      if (typeof activeMap?.getInnerBounds === 'function') {
        const b = activeMap.getInnerBounds(this.radius);
        this.x = Math.max(b.minX, Math.min(b.maxX, this.x));
        this.y = Math.max(b.minY, Math.min(b.maxY, this.y));
      }

      if (Math.hypot(this.x - prevX, this.y - prevY) < Math.hypot(stepX, stepY) * 0.25) {
        wallBlocked = true;
      }

      for (const e of enemies) {
        if (e.hp <= 0) continue;
        const segHit =
          typeof e.findHitSegment === 'function' ? e.findHitSegment(this.x, this.y, 48, this.dashStrikeAngle, false) : null;
        if (segHit || Math.hypot(e.x - this.x, e.y - this.y) <= this.radius + (e.radius || 14) + 22) {
          collided = true;
          break;
        }
      }
      if (collided || wallBlocked) break;
    }

    if (!collided && !wallBlocked && this.dashStrikeTimer > 0) {
      return { impacted: false, hits: 0 };
    }

    // Impact phase: stop lunge, play extracted moves/dash-strike slash+crit, deal AoE strike damage
    this.isDashStriking = false;
    this.dashStrikeTimer = 0;
    this.slashTimer = 0.24;
    this.vx = 0;
    this.vy = 0;

    vfx?.playDashStrikeImpact(this.x, this.y, this.dashStrikeAngle, hasVenomFang);

    const strikeRange = 98;
    let hits = 0;
    let critHit = false;
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      const segHit =
        typeof e.findHitSegment === 'function' ? e.findHitSegment(this.x, this.y, strikeRange, this.dashStrikeAngle, false) : null;
      if (typeof e.findHitSegment === 'function' && !segHit) continue;

      const hx = segHit ? segHit.seg.x : e.x;
      const hy = segHit ? segHit.seg.y : e.y;
      const dx = hx - this.x;
      const dy = hy - this.y;
      const dist = segHit ? segHit.dist : Math.hypot(dx, dy);
      if (!segHit && dist > strikeRange + (e.radius || 14)) continue;

      const isCrit = Math.random() < this.criticalChance;
      if (isCrit || segHit?.isHead) critHit = true;
      const headMul = segHit?.isHead ? 1.2 : 1.0;
      const dmg = Math.max(
        1,
        Math.round(this.attack * this.dashStrikeMultiplier * (isCrit ? 1.5 : 1) * headMul)
      );
      e.hp = Math.max(0, e.hp - dmg);
      e.hitFlash = 0.18;
      hits += 1;

      if (!segHit && dist > 0.01) {
        const pushAngle = Math.atan2(dy, dx);
        e.x += Math.cos(pushAngle) * 34;
        activeMap?.resolveCollision?.(e);
        e.y += Math.sin(pushAngle) * 34;
        activeMap?.resolveCollision?.(e);
      }

      if (hasVenomFang) {
        vfx?.spawnVenomHitParticles(hx, hy - 12, 12);
        this._applyWeaponEffects(e, vfx);
      } else {
        vfx?.spawnPixelSparks(hx, hy - 12, '#c084fc', 12, 1.25);
      }

      const isGolden = isCrit || segHit?.isHead;
      vfx?.spawnFloatingText(
        hx,
        hy - 36,
        segHit?.isHead ? `-${dmg} ĐẦU!` : isCrit ? `-${dmg}!` : `-${dmg}`,
        isGolden ? '#facc15' : hasVenomFang ? '#2dd4bf' : '#c084fc',
        isGolden ? 18 : 15
      );
    }

    return {
      impacted: true,
      hits,
      critHit,
      hitStop: hits > 0 ? 0.065 : 0,
    };
  }

  _applyWeaponEffects(enemy, vfx) {
    if (!enemy || enemy.hp <= 0 || this.equippedWeaponId !== 'item_kasaka_venom_fang') return;
    if (Math.random() < 0.35) {
      enemy.paralyzeTimer = Math.max(enemy.paralyzeTimer || 0, 1.35);
      vfx?.spawnFloatingText(enemy.x, enemy.y - 54, 'TÊ LIỆT!', '#5eead4', 12);
    }
    enemy.bleedTimer = 3.0;
    enemy.bleedDps = 8;
    if (!enemy.bleedTickCd || enemy.bleedTickCd <= 0) {
      enemy.bleedTickCd = 0.6;
    }
  }

  _applySoftAutoAim(enemies = [], maxRange = 110) {
    if (!enemies || enemies.length === 0) return;
    let bestScore = Infinity;
    let bestTargetX = null;
    let bestTargetY = null;

    for (const e of enemies) {
      if (!e || e.dead || e.hp <= 0) continue;
      const eRadius = e.radius || 16;

      if (Array.isArray(e.segments) && e.segments.length > 0) {
        for (const seg of e.segments) {
          if (!seg || seg.exploded) continue;
          const dx = seg.x - this.x;
          const dy = seg.y - this.y;
          const dist = Math.hypot(dx, dy);
          if (dist > maxRange + (seg.r || 24)) continue;
          let angDiff = Math.atan2(dy, dx) - this.angle;
          while (angDiff > Math.PI) angDiff -= Math.PI * 2;
          while (angDiff < -Math.PI) angDiff += Math.PI * 2;
          if (Math.abs(angDiff) > 2.05 && dist > 68 + (seg.r || 24)) continue;
          const score = dist + Math.abs(angDiff) * 14;
          if (score < bestScore) {
            bestScore = score;
            bestTargetX = seg.x;
            bestTargetY = seg.y;
          }
        }
        continue;
      }

      const dx = e.x - this.x;
      const dy = e.y - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRange + eRadius) continue;

      let angDiff = Math.atan2(dy, dx) - this.angle;
      while (angDiff > Math.PI) angDiff -= Math.PI * 2;
      while (angDiff < -Math.PI) angDiff += Math.PI * 2;

      if (Math.abs(angDiff) > 2.05 && dist > 64 + eRadius) continue;
      const score = dist + Math.abs(angDiff) * 16;
      if (score < bestScore) {
        bestScore = score;
        bestTargetX = e.x;
        bestTargetY = e.y;
      }
    }

    if (bestTargetX !== null && bestTargetY !== null) {
      const dx = bestTargetX - this.x;
      const dy = bestTargetY - this.y;
      if (dx * dx + dy * dy > 4) {
        this.angle = Math.atan2(dy, dx);
        if (Math.abs(dx) > 4) {
          this.facing = dx >= 0 ? 1 : -1;
        }
      }
    }
  }

  performComboAttack(enemies = [], vfx = null, activeMap = null) {
    if (this.attackCooldown > 0) return { hits: 0, critHit: false, hitStop: 0 };

    this._applySoftAutoAim(enemies, 105);
    const step = this.comboStep;
    this.attackCooldown = step === 2 ? 0.36 : 0.25;
    this.slashTimer = 0.18;
    this.comboStep = (this.comboStep + 1) % 3;
    this.comboResetTimer = 0.9;

    const dmgMul = [0.95, 1.1, 1.4][step];
    const arcOffset = [0.25, -0.25, 0][step];
    const radius = step === 2 ? 56 : 44;
    const hasVenomFang = this.equippedWeaponId === 'item_kasaka_venom_fang';

    vfx?.playFx(step === 2 ? 'dagger_flurry' : 'sword_slash', this.x + Math.cos(this.angle) * 18, this.y - 6, {
      angle: this.angle + arcOffset * 0.5,
      scale: step === 2 ? 0.92 : 0.85,
      palette: hasVenomFang
        ? ['#0f2e2b', '#0f766e', '#14b8a6', '#2dd4bf', '#99f6e4', '#ccfbf1', '#ffffff']
        : ['#1e3a8a', '#2563eb', '#38bdf8', '#7dd3fc', '#bae6fd', '#e0f2fe', '#ffffff'],
    });
    vfx?.spawnPixelSlash(
      this.x,
      this.y - 6,
      this.angle + arcOffset,
      hasVenomFang ? '#ccfbf1' : step === 2 ? '#e0f2fe' : '#f8fafc',
      hasVenomFang ? (step === 2 ? '#14b8a6' : '#2dd4bf') : step === 2 ? '#38bdf8' : '#7dd3fc',
      radius
    );

    const range = step === 2 ? 84 : 70;
    const kb = step === 2 ? 32 : 18;
    let hits = 0;
    let critHit = false;

    for (const e of enemies) {
      if (e.hp <= 0) continue;
      const segHit =
        typeof e.findHitSegment === 'function' ? e.findHitSegment(this.x, this.y, range, this.angle, true) : null;
      if (typeof e.findHitSegment === 'function' && !segHit) continue;

      const hx = segHit ? segHit.seg.x : e.x;
      const hy = segHit ? segHit.seg.y : e.y;
      const dx = hx - this.x;
      const dy = hy - this.y;
      const dist = segHit ? segHit.dist : Math.hypot(dx, dy);
      if (!segHit) {
        if (dist > range + (e.radius || 14)) continue;
        let angDiff = Math.atan2(dy, dx) - this.angle;
        while (angDiff > Math.PI) angDiff -= Math.PI * 2;
        while (angDiff < -Math.PI) angDiff += Math.PI * 2;
        if (Math.abs(angDiff) > 1.45 && dist > (e.radius || 14) + 26) continue;
      }

      const isCrit = Math.random() < this.criticalChance;
      if (isCrit || segHit?.isHead) critHit = true;
      const headMul = segHit?.isHead ? 1.2 : 1.0;
      const dmg = Math.max(1, Math.round(this.attack * dmgMul * (isCrit ? 1.65 : 1) * headMul));
      e.hp = Math.max(0, e.hp - dmg);
      e.hitFlash = 0.16;
      hits += 1;

      if (!segHit && dist > 0.01) {
        e.x += (dx / dist) * kb;
        activeMap?.resolveCollision?.(e);
        e.y += (dy / dist) * kb;
        activeMap?.resolveCollision?.(e);
      }

      if (hasVenomFang) {
        vfx?.spawnVenomHitParticles(hx, hy - 10, isCrit || segHit?.isHead ? 14 : 10);
        this._applyWeaponEffects(e, vfx);
      } else {
        vfx?.spawnPixelSparks(hx, hy - 10, isCrit || segHit?.isHead ? '#fde047' : '#38bdf8', isCrit ? 10 : 6, 1.05);
      }
      vfx?.playFx(isCrit || segHit?.isHead ? 'crit_hit' : 'hit_spark', hx, hy - 10, {
        angle: this.angle,
        scale: isCrit ? 0.68 : 0.75,
      });
      const isGolden = isCrit || segHit?.isHead;
      vfx?.spawnFloatingText(
        hx,
        hy - 30,
        segHit?.isHead ? `-${dmg} ĐẦU!` : isCrit ? `-${dmg}!` : `-${dmg}`,
        isGolden ? '#facc15' : hasVenomFang ? '#99f6e4' : '#f8fafc',
        isGolden ? 18 : 13
      );
    }

    return {
      hits,
      critHit,
      hitStop: hits > 0 ? (critHit ? 0.055 : 0.032) : 0,
    };
  }

  performWeakAttack(enemies = [], vfx = null) {
    if (this.attackCooldown > 0) return false;
    this._applySoftAutoAim(enemies, 95);
    this.attackCooldown = 0.45;
    this.slashTimer = 0.18;

    vfx?.spawnPixelSlash(this.x, this.y - 6, this.angle, '#e2e8f0', '#94a3b8', 32);

    const range = 62;
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      const dist = Math.hypot(e.x - this.x, e.y - this.y);
      if (dist <= range) {
        e.hp = Math.max(0, e.hp - 4); // Weak E-Rank damage
        vfx?.spawnPixelSparks(e.x, e.y - 6, '#cbd5e1', 5);
        vfx?.spawnFloatingText(e.x, e.y - 26, '-4', '#e2e8f0');
      }
    }
    return true;
  }

  restoreFull() {
    this.hp = this.maxHp;
    this.mp = this.maxMp;
    this.hitInvulnTimer = 0;
    this.hitFlashTimer = 0;
    this.dashCooldown = 0;
    this.dashTimer = 0;
    this.isDashStriking = false;
    this.dashStrikeTimer = 0;
    this.dashStrikeCooldown = 0;
    this.heavySlashCooldown = 0;
  }

  resetForNewSession(characterData, gameSettings, equipBonuses = null) {
    this.level = gameSettings?.starting_level ?? characterData?.starting_level ?? 1;
    this.exp = gameSettings?.starting_exp ?? 0;
    this.gold = gameSettings?.starting_gold ?? 0;
    this.statPoints = 0;
    this.stats = { ...this.baseStats };

    this.equipStrBonus = 0;
    this.equipAgiBonus = 0;
    this.equipPerBonus = 0;
    this.equipMaxHpBonus = 0;
    this.equippedWeaponId = null;
    this.weaponEffects = [];
    this.heavySlashCooldown = 0;
    this.dashStrikeCooldown = 0;
    this.isDashStriking = false;
    this.dashStrikeTimer = 0;
    this.attackCooldown = 0;
    this.hitInvulnTimer = 0;
    this.hitFlashTimer = 0;
    this.slashTimer = 0;
    this.comboStep = 0;
    this.comboResetTimer = 0;
    this.isMoving = false;
    this.isSitting = false;
    this.walkTime = 0;
    this.isExercising = false;
    this.exerciseBob = 0;
    this.onStairs = false;
    this.afterimages = [];
    this.emote = null;
    this.webSlowTimer = 0;
    this.startledTimer = 0;
    this.startledStepDx = 0;
    this.facing = 1;
    this.renderScale = 1;
    this.resetWarpVisual();

    this.recalculateStats(
      equipBonuses || { attack: 0, defense: 0, critical: 0, str: 0, weaponId: null, specialEffects: [] }
    );
    this.restoreFull();
  }

  setEmote(text, style = 'startled', duration = 3.0) {
    this.emote = { text, style, timer: duration, age: 0 };
  }

  clearEmote() {
    this.emote = null;
  }

  triggerStartledHop(stepBackDx = -16) {
    this.startledDuration = 0.42;
    this.startledTimer = 0.42;
    this.startledStepDx = stepBackDx;
  }

  updateVisualEffects(dt, activeMap = null) {
    if (this.emote) {
      this.emote.age += dt;
      this.emote.timer -= dt;
      if (this.emote.timer <= 0) {
        this.emote = null;
      }
    }

    if (this.startledTimer > 0) {
      const prevElapsed = this.startledDuration - this.startledTimer;
      this.startledTimer = Math.max(0, this.startledTimer - dt);
      const elapsed = this.startledDuration - this.startledTimer;
      if (prevElapsed < 0.26 && this.startledStepDx !== 0) {
        const stepFrac = Math.min(elapsed, 0.26) - prevElapsed;
        this.x += (this.startledStepDx / 0.26) * stepFrac;
        if (typeof activeMap?.resolveCollision === 'function') {
          activeMap.resolveCollision(this);
        }
        if (typeof activeMap?.getInnerBounds === 'function') {
          const b = activeMap.getInnerBounds(this.radius);
          this.x = Math.max(b.minX, Math.min(b.maxX, this.x));
        }
      }
    }
  }

  applyWebSlow(duration = 1.5) {
    this.webSlowTimer = Math.max(this.webSlowTimer, duration);
  }

  update(dt, input, dungeon, _camera, vfx = null) {
    if (this.webSlowTimer > 0) {
      this.webSlowTimer = Math.max(0, this.webSlowTimer - dt);
    }

    if (this.dashCooldown > 0) {
      this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    }
    if (this.heavySlashCooldown > 0) {
      this.heavySlashCooldown = Math.max(0, this.heavySlashCooldown - dt);
    }
    if (this.dashStrikeCooldown > 0) {
      this.dashStrikeCooldown = Math.max(0, this.dashStrikeCooldown - dt);
    }
    if (this.hitInvulnTimer > 0) {
      this.hitInvulnTimer = Math.max(0, this.hitInvulnTimer - dt);
    }
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
    }
    if (this.attackCooldown > 0) {
      this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    }
    if (this.slashTimer > 0) {
      this.slashTimer = Math.max(0, this.slashTimer - dt);
    }
    if (this.comboResetTimer > 0) {
      this.comboResetTimer = Math.max(0, this.comboResetTimer - dt);
      if (this.comboResetTimer === 0) {
        this.comboStep = 0;
      }
    }

    if (this.isDashStriking) {
      this.onStairs = typeof dungeon.isOnStairs === 'function' ? dungeon.isOnStairs(this.x, this.y) : false;
      this.isMoving = false;
      return;
    }

    const move = input.getMoveVector();
    this.isMoving = move.x !== 0 || move.y !== 0;
    if (this.isMoving && !this.isDashing) {
      // Pure 8-directional keyboard aiming
      this.angle = Math.atan2(move.y, move.x);
      if (move.x !== 0) {
        this.facing = move.x > 0 ? 1 : -1;
      }
      this.walkTime += dt;
    } else if (!this.isMoving) {
      this.walkTime = 0;
    }

    // Trigger Dodge on Space (also cuts sticky spiderweb immediately if slowed!)
    if (input.consumeDash()) {
      if (this.webSlowTimer > 0) {
        this.webSlowTimer = 0;
        vfx?.playFx('sword_slash', this.x, this.y - 6, { angle: this.angle, scale: 0.78 });
        vfx?.spawnFloatingText(this.x, this.y - 34, 'CẮT TƠ!', '#e0f2fe', 13);
      }
      if (!this.isDashing && this.dashCooldown <= 0 && this.mp >= this.dashMpCost) {
        if (this.dashMpCost > 0) {
          this.mp -= this.dashMpCost;
        }
        this.dashTimer = this.dashDurationMax;
        this.dashCooldown = this.dashCooldownMax;

        if (this.isMoving) {
          this.dashDir = { x: move.x, y: move.y };
        } else {
          this.dashDir = { x: Math.cos(this.angle), y: Math.sin(this.angle) };
        }
        vfx?.playFx('poof', this.x, this.y + 6, {
          scale: 0.65,
          palette: ['#0c4a6e', '#0369a1', '#0ea5e9', '#38bdf8', '#bae6fd', '#ffffff'],
        });
      }
    }

    this.onStairs = typeof dungeon.isOnStairs === 'function' ? dungeon.isOnStairs(this.x, this.y) : false;

    // Compute velocity (with terrain slow on quicksand/stairs & 65% spiderweb slow)
    let vx = 0;
    let vy = 0;
    if (this.isDashing) {
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      vx = this.dashDir.x * this.dashSpeed;
      vy = this.dashDir.y * this.dashSpeed;
      this.afterimages.push({
        x: this.x,
        y: this.y,
        facing: this.facing,
        alpha: 0.55,
      });
    } else {
      const speedMul =
        typeof dungeon.getSpeedMultiplier === 'function'
          ? dungeon.getSpeedMultiplier(this.x, this.y)
          : 1;
      const stairMul = this.onStairs ? 0.82 : 1;
      const webMul = this.webSlowTimer > 0 ? 0.35 : 1;
      vx = move.x * this.moveSpeed * speedMul * stairMul * webMul;
      vy = move.y * this.moveSpeed * speedMul * stairMul * webMul;
    }
    this.vx = vx;
    this.vy = vy;

    // Sub-stepped axis-separated movement when dashing so player never tunnels through thin colliders
    const subSteps = this.isDashing ? 3 : 1;
    const subDt = dt / subSteps;
    for (let s = 0; s < subSteps; s++) {
      this.x += vx * subDt;
      dungeon.resolveCollision(this);
      this.y += vy * subDt;
      dungeon.resolveCollision(this);
      if (typeof dungeon.getInnerBounds === 'function') {
        const b = dungeon.getInnerBounds(this.radius);
        this.x = Math.max(b.minX, Math.min(b.maxX, this.x));
        this.y = Math.max(b.minY, Math.min(b.maxY, this.y));
      }
    }

    // Fade dash afterimages
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].alpha -= dt * 2.8;
      if (this.afterimages[i].alpha <= 0) {
        this.afterimages.splice(i, 1);
      }
    }
  }

  _getSpriteDrawSize() {
    const h = Math.round(this.drawHeight * this.renderScale);
    if (!this.spriteLoaded || this.sprite.naturalHeight === 0) {
      return { width: Math.round(28 * this.renderScale), height: h };
    }
    const aspect = this.sprite.naturalWidth / this.sprite.naturalHeight;
    return {
      width: Math.round(h * aspect),
      height: h,
    };
  }

  render(ctx, camera) {
    const prevSmoothing = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    const wAlpha = this.warpAlpha ?? 1;
    if (wAlpha <= 0.01) {
      ctx.imageSmoothingEnabled = prevSmoothing;
      return;
    }

    const { width: drawW, height: drawH } = this._getSpriteDrawSize();

    // Draw dash afterimages
    for (const ghost of this.afterimages) {
      const gx = Math.round(ghost.x - camera.x);
      const gy = Math.round(ghost.y - camera.y);
      ctx.save();
      ctx.translate(gx, gy - 8);
      ctx.scale(ghost.facing, 1);
      ctx.globalAlpha = ghost.alpha * 0.55;
      if (this.spriteLoaded) {
        ctx.drawImage(this.sprite, -drawW / 2, -drawH / 2, drawW, drawH);
      } else {
        ctx.fillStyle = 'rgba(96, 175, 255, 0.7)';
        ctx.beginPath();
        ctx.arc(0, 8, this.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    const sx = Math.round(this.x - camera.x);
    const sy = Math.round(this.y - camera.y);

    // Subtle ground shadow under feet (lighter cushion contact shadow when seated at cafe)
    ctx.save();
    ctx.globalAlpha = wAlpha;
    ctx.fillStyle = this.isSitting ? 'rgba(0, 0, 0, 0.24)' : 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + (this.isSitting ? 10 : 12), this.isSitting ? 10 : 13, this.isSitting ? 3.5 : 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Invulnerability aura ring during Dodge
    if (this.dashGrantsInvulnerability && this.isDashing) {
      ctx.save();
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy - 4, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Small aiming ring + directional arrow around character (hidden while seated at cafe)
    if (!this.isSitting) {
      ctx.save();
      ctx.globalAlpha = wAlpha;
      ctx.translate(sx, sy);
      ctx.strokeStyle = 'rgba(102, 217, 255, 0.3)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.stroke();

      ctx.rotate(this.angle);
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      ctx.moveTo(29, 0);
      ctx.lineTo(22, -4.5);
      ctx.lineTo(22, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Subtle walk bobbing, seated pose, or exercise / startled animation offset
    let bobOffset = 0;
    if (this.isSitting) {
      bobOffset = 2;
    } else if (this.startledTimer > 0) {
      const sp = 1 - this.startledTimer / this.startledDuration;
      bobOffset -= Math.sin(sp * Math.PI) * 14;
    } else if (this.isExercising) {
      bobOffset = -Math.abs(Math.sin(this.exerciseBob * 12)) * 7;
    } else if (this.onStairs && this.isMoving && !this.isDashing) {
      bobOffset = Math.sin(this.walkTime * 14) * 2;
    } else if (this.isMoving && !this.isDashing) {
      bobOffset = Math.abs(Math.sin(this.walkTime * 11)) * -3.5;
    }

    ctx.save();
    ctx.translate(sx, Math.round(sy - 8 + bobOffset + (this.warpOffsetY || 0)));
    ctx.scale(this.facing * (this.warpScaleX ?? 1), this.warpScaleY ?? 1);

    let spriteAlpha = wAlpha;
    if (this.dashGrantsInvulnerability && this.isDashing) {
      spriteAlpha *= 0.65;
    } else if (this.hitInvulnTimer > 0 && Math.floor(this.hitInvulnTimer * 18) % 2 === 0) {
      spriteAlpha *= 0.35;
    }
    ctx.globalAlpha = spriteAlpha;

    if (this.spriteLoaded) {
      ctx.drawImage(this.sprite, -drawW / 2, -drawH / 2, drawW, drawH);
    } else {
      ctx.fillStyle = '#1e2b42';
      ctx.beginPath();
      ctx.arc(0, 8, this.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Red hit-flash burst when Jin-Woo takes damage
    if (this.hitFlashTimer > 0) {
      ctx.save();
      const flashAlpha = Math.min(1, this.hitFlashTimer / 0.24) * 0.55;
      ctx.fillStyle = `rgba(239, 68, 68, ${flashAlpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy - 6 + bobOffset, 18 * (this.renderScale || 1), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(254, 202, 202, ${(flashAlpha * 1.35).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    if (this.slashTimer > 0) {
      ctx.save();
      ctx.translate(sx, sy - 4);
      ctx.rotate(this.angle);
      ctx.strokeStyle =
        this.equippedWeaponId === 'item_kasaka_venom_fang'
          ? 'rgba(45, 212, 191, 0.92)'
          : 'rgba(226, 232, 240, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 32, -0.75, 0.75);
      ctx.stroke();
      ctx.restore();
    }

    // Crisp white sticky spiderweb strands around Jin-Woo's feet when slowed
    if (this.webSlowTimer > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
      ctx.fillRect(sx - 16, sy + 6, 32, 3);
      ctx.fillRect(sx - 12, sy + 1, 24, 2);
      ctx.fillRect(sx - 14, sy + 11, 28, 2);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(sx - 6, sy + 3, 12, 2);
      ctx.restore();
    }

    // Crisp pixel-art speech/reaction bubble ("!!" / "??") above Jin-Woo
    if (this.emote) {
      const popT = Math.min(1, this.emote.age / 0.18);
      const popOffset = popT < 1 ? (1 - popT) * 10 : Math.sin(this.emote.age * 6) * 2;
      const bx = sx;
      const by = Math.round(sy - drawH * 0.5 - 30 + bobOffset + popOffset);
      const isStartled = this.emote.style === 'startled';
      const borderCol = isStartled ? '#ef4444' : '#38bdf8';
      const cornerCol = isStartled ? '#facc15' : '#bae6fd';
      const textCol = isStartled ? '#fde047' : '#7dd3fc';
      const shadowCol = isStartled ? '#ef4444' : '#0f172a';

      ctx.save();
      // 34x22 box
      ctx.fillStyle = borderCol;
      ctx.fillRect(bx - 17, by - 11, 34, 22);
      ctx.fillStyle = '#070e1d';
      ctx.fillRect(bx - 15, by - 9, 30, 18);
      // Inner pixel corner highlights
      ctx.fillStyle = cornerCol;
      ctx.fillRect(bx - 15, by - 9, 3, 2);
      ctx.fillRect(bx + 12, by - 9, 3, 2);
      // Downward pixel pointer
      ctx.fillStyle = borderCol;
      ctx.fillRect(bx - 4, by + 11, 8, 2);
      ctx.fillRect(bx - 2, by + 13, 4, 2);
      ctx.fillStyle = '#070e1d';
      ctx.fillRect(bx - 2, by + 11, 4, 2);

      ctx.font = '900 14px "Consolas", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = shadowCol;
      ctx.fillText(this.emote.text, bx + 1, by + 1);
      ctx.fillStyle = textCol;
      ctx.fillText(this.emote.text, bx, by);
      ctx.restore();
    }

    ctx.imageSmoothingEnabled = prevSmoothing;
  }
}
