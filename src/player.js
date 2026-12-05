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

    this.isMoving = false;
    this.walkTime = 0;
    this.isExercising = false;
    this.exerciseBob = 0;
    this.hitInvulnTimer = 0;
    this.attackCooldown = 0;
    this.slashTimer = 0;
    this.comboStep = 0;
    this.comboResetTimer = 0;
    this.equipStrBonus = 0;
    this.equippedWeaponId = null;
    this.weaponEffects = [];
    this.onStairs = false;
    this.afterimages = [];
    this.emote = null;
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
  }

  get isDashing() {
    return this.dashTimer > 0;
  }

  get isInvulnerable() {
    return (this.dashGrantsInvulnerability && this.isDashing) || this.hitInvulnTimer > 0;
  }

  getRequiredExp() {
    return this.expBase + (this.level - 1) * this.expIncreasePerLevel;
  }

  recalculateStats(equipBonuses = { attack: 0, defense: 0, critical: 0, str: 0 }) {
    const prevMaxHp = this.maxHp;
    const prevMaxMp = this.maxMp;

    this.equipStrBonus = equipBonuses.str ?? 0;
    this.equippedWeaponId = equipBonuses.weaponId ?? null;
    this.weaponEffects = equipBonuses.specialEffects ?? [];
    const deltaVit = this.stats.vit - this.baseStats.vit;
    const deltaInt = this.stats.int - this.baseStats.int;
    const deltaStr = this.stats.str + this.equipStrBonus - this.baseStats.str;
    const deltaAgi = this.stats.agi - this.baseStats.agi;
    const deltaPer = this.stats.per - this.baseStats.per;

    this.maxHp = Math.round(this.baseDerived.hp_base + deltaVit * (this.growth.hp_per_vit ?? 10));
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
    return true;
  }

  configureHeavySlash(skillData) {
    if (!skillData) return;
    this.heavySlashMpCost = skillData.mp_cost ?? 15;
    this.heavySlashCooldownMax = skillData.cooldown ?? 5.0;
    this.heavySlashMultiplier = skillData.damage_multiplier ?? 2.5;
    this.heavySlashUnlockLevel = skillData.unlock_level ?? 2;
  }

  performHeavySlash(enemies = [], vfx = null, activeMap = null) {
    if (this.level < this.heavySlashUnlockLevel) return { status: 'locked', hits: 0, hitStop: 0 };
    if (this.heavySlashCooldown > 0) return { status: 'cooldown', hits: 0, hitStop: 0 };
    if (this.mp < this.heavySlashMpCost) return { status: 'no_mp', hits: 0, hitStop: 0 };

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

    // Wide cyan-blue (or Venom Fang cyan-teal) pixel Trảm Kích arc
    const hasVenomFang = this.equippedWeaponId === 'item_kasaka_venom_fang';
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

  performComboAttack(enemies = [], vfx = null, activeMap = null) {
    if (this.attackCooldown > 0) return { hits: 0, critHit: false, hitStop: 0 };

    const step = this.comboStep;
    this.attackCooldown = step === 2 ? 0.36 : 0.25;
    this.slashTimer = 0.18;
    this.comboStep = (this.comboStep + 1) % 3;
    this.comboResetTimer = 0.9;

    const dmgMul = [0.95, 1.1, 1.4][step];
    const arcOffset = [0.25, -0.25, 0][step];
    const radius = step === 2 ? 56 : 44;
    const hasVenomFang = this.equippedWeaponId === 'item_kasaka_venom_fang';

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
    this.dashCooldown = 0;
    this.dashTimer = 0;
  }

  resetForNewSession(characterData, gameSettings, equipBonuses = null) {
    this.level = gameSettings?.starting_level ?? characterData?.starting_level ?? 1;
    this.exp = gameSettings?.starting_exp ?? 0;
    this.gold = gameSettings?.starting_gold ?? 0;
    this.statPoints = 0;
    this.stats = { ...this.baseStats };

    this.equipStrBonus = 0;
    this.equippedWeaponId = null;
    this.weaponEffects = [];
    this.heavySlashCooldown = 0;
    this.attackCooldown = 0;
    this.slashTimer = 0;
    this.comboStep = 0;
    this.comboResetTimer = 0;
    this.isMoving = false;
    this.walkTime = 0;
    this.isExercising = false;
    this.exerciseBob = 0;
    this.onStairs = false;
    this.afterimages = [];
    this.emote = null;
    this.startledTimer = 0;
    this.startledStepDx = 0;
    this.facing = 1;
    this.renderScale = 1;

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

  update(dt, input, dungeon, camera) {
    // Aim direction toward mouse cursor in world space + left/right sprite flip
    const mouseWorld = input.getMouseWorld(camera);
    const dxMouse = mouseWorld.x - this.x;
    const dyMouse = mouseWorld.y - this.y;
    this.angle = Math.atan2(dyMouse, dxMouse);
    if (Math.abs(dxMouse) > 2) {
      this.facing = dxMouse >= 0 ? 1 : -1;
    }

    if (this.dashCooldown > 0) {
      this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    }
    if (this.heavySlashCooldown > 0) {
      this.heavySlashCooldown = Math.max(0, this.heavySlashCooldown - dt);
    }
    if (this.hitInvulnTimer > 0) {
      this.hitInvulnTimer = Math.max(0, this.hitInvulnTimer - dt);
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

    const move = input.getMoveVector();
    this.isMoving = move.x !== 0 || move.y !== 0;
    if (this.isMoving && !this.isDashing) {
      this.walkTime += dt;
    } else {
      this.walkTime = 0;
    }

    // Trigger Dodge on Space (mp_cost: 0, cooldown: 2.0s, invulnerability: 0.25s)
    if (
      input.consumeDash() &&
      !this.isDashing &&
      this.dashCooldown <= 0 &&
      this.mp >= this.dashMpCost
    ) {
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
    }

    this.onStairs = typeof dungeon.isOnStairs === 'function' ? dungeon.isOnStairs(this.x, this.y) : false;

    // Compute velocity (with terrain slow on quicksand/stairs)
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
      vx = move.x * this.moveSpeed * speedMul * stairMul;
      vy = move.y * this.moveSpeed * speedMul * stairMul;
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

    // Subtle ground shadow under feet
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 12, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();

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

    // Small aiming ring + directional arrow around character
    ctx.save();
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

    // Subtle walk bobbing or exercise / startled animation offset
    let bobOffset = 0;
    if (this.startledTimer > 0) {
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
    ctx.translate(sx, Math.round(sy - 8 + bobOffset));
    ctx.scale(this.facing, 1);

    if (this.dashGrantsInvulnerability && this.isDashing) {
      ctx.globalAlpha = 0.65;
    } else if (this.hitInvulnTimer > 0 && Math.floor(this.hitInvulnTimer * 18) % 2 === 0) {
      ctx.globalAlpha = 0.35;
    }

    if (this.spriteLoaded) {
      ctx.drawImage(this.sprite, -drawW / 2, -drawH / 2, drawW, drawH);
    } else {
      ctx.fillStyle = '#1e2b42';
      ctx.beginPath();
      ctx.arc(0, 8, this.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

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
