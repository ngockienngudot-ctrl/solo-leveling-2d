/**
 * Sung Jin-Woo player entity: 8-way movement, mouse aiming, Spacebar Dodge (invulnerability + cooldown),
 * stats synced from /data/quests.json, axis-separated circle-vs-tile collision, and pixel sprite rendering.
 */
export class Player {
  constructor(x, y, characterData, dodgeSkillData, gameSettings) {
    this.x = x;
    this.y = y;
    this.radius = 14;
    this.angle = 0;
    this.facing = 1; // 1 = right, -1 = left

    // Core progression & attributes synced from /data/quests.json
    this.name = characterData?.name ?? 'Sung Jin-Woo';
    this.level = gameSettings?.starting_level ?? characterData?.starting_level ?? 1;
    this.exp = gameSettings?.starting_exp ?? 0;
    this.gold = gameSettings?.starting_gold ?? 0;

    const expCfg = gameSettings?.exp_formula;
    this.expBase = expCfg?.base ?? 100;
    this.expIncreasePerLevel = expCfg?.increase_per_level ?? 50;

    const startStats = characterData?.starting_stats ?? {};
    this.stats = {
      str: startStats.str ?? 10,
      vit: startStats.vit ?? 10,
      agi: startStats.agi ?? 10,
      int: startStats.int ?? 10,
      per: startStats.per ?? 10,
    };

    const derived = characterData?.derived_stats ?? {};
    this.maxHp = derived.hp_base ?? 100;
    this.hp = this.maxHp;
    this.maxMp = derived.mp_base ?? 50;
    this.mp = this.maxMp;
    this.attack = derived.attack_base ?? 10;
    this.defense = derived.defense_base ?? 2;

    const baseMoveStat = derived.move_speed_base ?? 100;
    this.moveSpeed = baseMoveStat * 1.85; // px/s

    // Dodge (skill_dodge) synced from /data/quests.json
    this.dashMpCost = dodgeSkillData?.mp_cost ?? 0;
    this.dashCooldownMax = dodgeSkillData?.cooldown ?? 2.0;
    this.dashDurationMax = dodgeSkillData?.duration ?? 0.25;
    this.dashGrantsInvulnerability = dodgeSkillData?.invulnerability ?? true;
    this.dashSpeed = 540;
    this.dashCooldown = 0;
    this.dashTimer = 0;
    this.dashDir = { x: 1, y: 0 };

    this.isMoving = false;
    this.walkTime = 0;
    this.afterimages = [];

    // Load extracted pixel sprite
    this.sprite = new Image();
    this.spriteLoaded = false;
    this.sprite.onload = () => {
      this.spriteLoaded = true;
    };
    this.sprite.src = './assets/sprites/jinwoo.png';
    this.drawHeight = 46;
  }

  get isDashing() {
    return this.dashTimer > 0;
  }

  get isInvulnerable() {
    return this.dashGrantsInvulnerability && this.isDashing;
  }

  getRequiredExp() {
    return this.expBase + (this.level - 1) * this.expIncreasePerLevel;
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

    // Compute velocity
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
      vx = move.x * this.moveSpeed;
      vy = move.y * this.moveSpeed;
    }

    // Move & resolve collisions on X then Y independently
    this._moveAndCollide(vx * dt, 0, dungeon);
    this._moveAndCollide(0, vy * dt, dungeon);

    // Fade dash afterimages
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].alpha -= dt * 2.8;
      if (this.afterimages[i].alpha <= 0) {
        this.afterimages.splice(i, 1);
      }
    }
  }

  _moveAndCollide(dx, dy, dungeon) {
    this.x += dx;
    this.y += dy;

    const ts = dungeon.tileSize;
    const minCol = Math.floor((this.x - this.radius) / ts);
    const maxCol = Math.floor((this.x + this.radius) / ts);
    const minRow = Math.floor((this.y - this.radius) / ts);
    const maxRow = Math.floor((this.y + this.radius) / ts);

    for (let row = minRow; row <= maxRow; row++) {
      for (let col = minCol; col <= maxCol; col++) {
        if (!dungeon.isSolidTile(col, row)) continue;

        const tileLeft = col * ts;
        const tileRight = tileLeft + ts;
        const tileTop = row * ts;
        const tileBottom = tileTop + ts;

        const closestX = Math.max(tileLeft, Math.min(this.x, tileRight));
        const closestY = Math.max(tileTop, Math.min(this.y, tileBottom));

        const distX = this.x - closestX;
        const distY = this.y - closestY;
        const distSq = distX * distX + distY * distY;

        if (distSq < this.radius * this.radius) {
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const overlap = this.radius - dist;
            this.x += (distX / dist) * overlap;
            this.y += (distY / dist) * overlap;
          } else {
            if (dx > 0) this.x = tileLeft - this.radius;
            else if (dx < 0) this.x = tileRight + this.radius;
            if (dy > 0) this.y = tileTop - this.radius;
            else if (dy < 0) this.y = tileBottom + this.radius;
          }
        }
      }
    }
  }

  _getSpriteDrawSize() {
    if (!this.spriteLoaded || this.sprite.naturalHeight === 0) {
      return { width: 28, height: this.drawHeight };
    }
    const aspect = this.sprite.naturalWidth / this.sprite.naturalHeight;
    return {
      width: Math.round(this.drawHeight * aspect),
      height: this.drawHeight,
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
    if (this.isInvulnerable) {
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

    // Subtle walk bobbing offset (no 360 rotation)
    const bobOffset =
      this.isMoving && !this.isDashing ? Math.abs(Math.sin(this.walkTime * 11)) * -3.5 : 0;

    ctx.save();
    ctx.translate(sx, Math.round(sy - 8 + bobOffset));
    ctx.scale(this.facing, 1);

    if (this.isInvulnerable) {
      ctx.globalAlpha = 0.65;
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
    ctx.imageSmoothingEnabled = prevSmoothing;
  }
}
