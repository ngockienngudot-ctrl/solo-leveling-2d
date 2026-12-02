/**
 * Boss Statue of God (boss_statue_of_god) survival encounter for Chapter 1.
 * Attacks originate from the Statue's eyes (Phase 1), 12 perimeter sub-statues (Phase 2),
 * and random circular blasts inside the 2600x2600 hall (Phase 3).
 */
export class StatueOfGodBoss {
  constructor(bossData, dungeon) {
    this.data = bossData;
    this.dungeon = dungeon;
    this.name = bossData?.name_vi || bossData?.name || 'Tượng Thần';
    this.rank = bossData?.rank || 'UNKNOWN';
    this.maxHp = bossData?.stats?.hp ?? 1000;
    this.hp = this.maxHp;
    this.phases = bossData?.phases || [];

    this.active = false;
    this.finished = false;
    this.phaseIndex = 0;

    this.cooldownTimer = 0;
    this.phaseTimer = 0;
    this.beamsSurvived = 0;
    this.criticalDialogueTriggered = false;

    // Active hazards:
    //   beam: { kind: 'beam', y, h, xLeft, xRight, warnTimer, warnMax, activeTimer, damage, hitApplied }
    //   line: { kind: 'line', x1, y1, x2, y2, width, warnTimer, warnMax, activeTimer, damage, hitApplied }
    //   circle: { kind: 'circle', x, y, r, warnTimer, warnMax, activeTimer, damage, hitApplied }
    this.hazards = [];
  }

  start() {
    this.active = true;
    this.finished = false;
    this.phaseIndex = 0;
    this.cooldownTimer = 0.9;
    this.phaseTimer = 0;
    this.beamsSurvived = 0;
    this.criticalDialogueTriggered = false;
    this.hazards = [];
    this.dungeon.sealHallDoor();
    this.dungeon.statuesAwakened = false;
  }

  stop() {
    this.active = false;
    this.hazards = [];
  }

  getCurrentPhase() {
    return this.phases[this.phaseIndex] || this.phases[0];
  }

  getPhaseLabel() {
    const phase = this.getCurrentPhase();
    return `Phase ${this.phaseIndex + 1}: ${phase?.name || ''}`;
  }

  getEyeGlow() {
    if (!this.active || this.phaseIndex !== 0) return 0;
    let maxGlow = 0;
    for (const hz of this.hazards) {
      if (hz.kind === 'beam') {
        const g = hz.warnTimer > 0 ? 1 - hz.warnTimer / hz.warnMax : 1;
        if (g > maxGlow) maxGlow = g;
      }
    }
    return maxGlow;
  }

  update(dt, player, callbacks) {
    if (!this.active || this.finished) return;

    this.phaseTimer += dt;
    this.cooldownTimer -= dt;

    const currentPhase = this.getCurrentPhase();
    const attackCfg = currentPhase?.attacks?.[0];

    if (this.cooldownTimer <= 0 && attackCfg) {
      this._spawnPhaseAttack(this.phaseIndex, attackCfg, player);
      this.cooldownTimer = attackCfg.cooldown ?? 4.0;
    }

    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const hz = this.hazards[i];
      if (hz.warnTimer > 0) {
        hz.warnTimer = Math.max(0, hz.warnTimer - dt);
        continue;
      }

      if (!hz.hitApplied) {
        hz.hitApplied = true;
        if (this._checkHit(hz, player)) {
          const minHp = this.phaseIndex === 2 ? 1 : 0;
          player.takeDamage(hz.damage, minHp);
        }
        if (this.phaseIndex === 0 && hz.kind === 'beam') {
          this.beamsSurvived += 1;
        }
      }

      hz.activeTimer -= dt;
      if (hz.activeTimer <= 0) {
        this.hazards.splice(i, 1);
      }
    }

    if (!this.criticalDialogueTriggered && player.hp < player.maxHp * 0.3) {
      this.criticalDialogueTriggered = true;
      callbacks.onPlayerCritical?.();
    }

    if (this.phaseIndex < 2 && player.hp <= 0) {
      this.active = false;
      callbacks.onDefeat?.();
      return;
    }

    if (this.phaseIndex === 0 && this.beamsSurvived >= 2) {
      callbacks.onObjectiveComplete?.('obj_survive_beam');
      this.phaseIndex = 1;
      this.phaseTimer = 0;
      this.cooldownTimer = 0.8;
      this.hazards = [];
      this.dungeon.statuesAwakened = true;
    } else if (this.phaseIndex === 1 && this.phaseTimer >= 12.0) {
      callbacks.onObjectiveComplete?.('obj_survive_statues');
      this.phaseIndex = 2;
      this.phaseTimer = 0;
      this.cooldownTimer = 0.8;
      this.hazards = [];
    } else if (this.phaseIndex === 2 && (this.phaseTimer >= 10.0 || player.hp <= 1)) {
      this.finished = true;
      this.active = false;
      this.hazards = [];
      callbacks.onFinalScene?.();
    }
  }

  _spawnPhaseAttack(phaseIdx, cfg, player) {
    const warn = cfg.warning_duration ?? 1.2;
    const damage = cfg.damage ?? 30;
    const cx = this.dungeon.centerX;
    const cy = this.dungeon.centerY;
    const arenaR = this.dungeon.arenaRadius;

    if (phaseIdx === 0) {
      // Phase 1: Horizontal beam sweeping across the circular hall from Statue eyes
      const bandH = 140;
      const targetY = Math.max(
        cy - arenaR * 0.65,
        Math.min(cy + arenaR * 0.72, player.y)
      );
      const dy = targetY - cy;
      const halfSpan = Math.sqrt(Math.max(40000, arenaR * arenaR - dy * dy));
      this.hazards.push({
        kind: 'beam',
        y: targetY - bandH / 2,
        h: bandH,
        xLeft: cx - halfSpan,
        xRight: cx + halfSpan,
        warnTimer: warn,
        warnMax: warn,
        activeTimer: 0.45,
        damage,
        hitApplied: false,
      });
    } else if (phaseIdx === 1) {
      // Phase 2: 4 sub-statues around the circular perimeter fire inward wave lanes
      const sorted = [...this.dungeon.subStatues].sort((a, b) => {
        const da = Math.hypot(a.x - player.x, a.y - player.y);
        const db = Math.hypot(b.x - player.x, b.y - player.y);
        return da - db;
      });
      const chosen = sorted.slice(0, 4);
      for (const st of chosen) {
        const ang = Math.atan2(player.y - st.y, player.x - st.x);
        const length = arenaR * 1.45;
        this.hazards.push({
          kind: 'line',
          x1: st.x,
          y1: st.y,
          x2: st.x + Math.cos(ang) * length,
          y2: st.y + Math.sin(ang) * length,
          width: 44,
          warnTimer: warn,
          warnMax: warn,
          activeTimer: 0.38,
          damage,
          hitApplied: false,
        });
      }
    } else if (phaseIdx === 2) {
      // Phase 3: Random Divine Blast circles inside the circular hall (plus 1 near player)
      for (let k = 0; k < 4; k++) {
        let bx = player.x;
        let by = player.y;
        if (k > 0) {
          const rDist = Math.sqrt(Math.random()) * (arenaR - 180);
          const rAng = Math.random() * Math.PI * 2;
          bx = cx + Math.cos(rAng) * rDist;
          by = cy + Math.sin(rAng) * rDist;
        }
        this.hazards.push({
          kind: 'circle',
          x: bx,
          y: by,
          r: 135,
          warnTimer: warn,
          warnMax: warn,
          activeTimer: 0.48,
          damage,
          hitApplied: false,
        });
      }
    }
  }

  _checkHit(hz, player) {
    if (hz.kind === 'beam') {
      const closestX = Math.max(hz.xLeft, Math.min(player.x, hz.xRight));
      const closestY = Math.max(hz.y, Math.min(player.y, hz.y + hz.h));
      const dx = player.x - closestX;
      const dy = player.y - closestY;
      return dx * dx + dy * dy <= player.radius * player.radius;
    }
    if (hz.kind === 'line') {
      const dist = this._pointToSegmentDist(player.x, player.y, hz.x1, hz.y1, hz.x2, hz.y2);
      return dist <= hz.width * 0.5 + player.radius;
    }
    const dx = player.x - hz.x;
    const dy = player.y - hz.y;
    const sumR = hz.r + player.radius;
    return dx * dx + dy * dy <= sumR * sumR;
  }

  _pointToSegmentDist(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  /**
   * Floor warning telegraphs drawn underneath Y-sorted entities.
   */
  renderFloorTelegraphs(ctx, camera) {
    for (const hz of this.hazards) {
      const isWarning = hz.warnTimer > 0;
      const progress = isWarning ? 1 - hz.warnTimer / hz.warnMax : 1;

      ctx.save();
      if (hz.kind === 'beam') {
        const rx = hz.xLeft - camera.x;
        const ry = hz.y - camera.y;
        const rw = hz.xRight - hz.xLeft;
        if (isWarning) {
          ctx.fillStyle = `rgba(239, 68, 68, ${0.18 + progress * 0.24})`;
          ctx.fillRect(rx, ry, rw, hz.h);
          ctx.strokeStyle = 'rgba(248, 113, 113, 0.9)';
          ctx.lineWidth = 2;
          ctx.strokeRect(rx, ry, rw, hz.h);
          ctx.fillStyle = 'rgba(239, 68, 68, 0.3)';
          ctx.fillRect(rx, ry + hz.h * (1 - progress) * 0.5, rw, hz.h * progress);
        } else {
          ctx.fillStyle = 'rgba(254, 240, 138, 0.72)';
          ctx.fillRect(rx, ry, rw, hz.h);
        }
      } else if (hz.kind === 'line') {
        const sx1 = hz.x1 - camera.x;
        const sy1 = hz.y1 - camera.y;
        const sx2 = hz.x2 - camera.x;
        const sy2 = hz.y2 - camera.y;
        ctx.lineCap = 'round';
        if (isWarning) {
          ctx.strokeStyle = `rgba(239, 68, 68, ${0.24 + progress * 0.3})`;
          ctx.lineWidth = hz.width;
          ctx.beginPath();
          ctx.moveTo(sx1, sy1);
          ctx.lineTo(sx2, sy2);
          ctx.stroke();

          ctx.strokeStyle = 'rgba(252, 165, 165, 0.85)';
          ctx.lineWidth = Math.max(4, hz.width * progress * 0.45);
          ctx.stroke();
        } else {
          ctx.strokeStyle = 'rgba(254, 202, 202, 0.88)';
          ctx.lineWidth = hz.width;
          ctx.beginPath();
          ctx.moveTo(sx1, sy1);
          ctx.lineTo(sx2, sy2);
          ctx.stroke();
        }
      } else if (hz.kind === 'circle') {
        const cx = hz.x - camera.x;
        const cy = hz.y - camera.y;
        if (isWarning) {
          ctx.fillStyle = `rgba(239, 68, 68, ${0.16 + progress * 0.26})`;
          ctx.beginPath();
          ctx.arc(cx, cy, hz.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(248, 113, 113, 0.92)';
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.fillStyle = 'rgba(239, 68, 68, 0.3)';
          ctx.beginPath();
          ctx.arc(cx, cy, hz.r * progress, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(254, 215, 170, 0.85)';
          ctx.beginPath();
          ctx.arc(cx, cy, hz.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  /**
   * Draws active laser beams from the Statue of God's eyes above the scene.
   */
  renderAirBeams(ctx, camera) {
    const eyes = this.dungeon.getStatueEyePositions();
    for (const hz of this.hazards) {
      if (hz.kind !== 'beam' || hz.warnTimer > 0) continue;

      const targetX = this.dungeon.centerX - camera.x;
      const targetY = hz.y + hz.h * 0.5 - camera.y;

      ctx.save();
      for (const eye of eyes) {
        const ex = eye.x - camera.x;
        const ey = eye.y - camera.y;
        ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(targetX, targetY);
        ctx.stroke();

        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(targetX, targetY);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}
