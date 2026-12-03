/**
 * Boss Statue of God (boss_statue_of_god) survival encounter for Chapter 1.
 * Phase 1: Horizontal & diagonal eye beams + pedestal shockwave.
 * Phase 2: 12 perimeter sub-statues + pedestal shockwave.
 * Phase 3: Divine Blasts + Scripted unavoidable full-arena blast at 10s (forces 1 HP).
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
    this.phase1Turn = 0;
    this.phase2Turn = 0;
    this.criticalDialogueTriggered = false;
    this.scriptedTriggered = false;
    this.scriptedChargeTimer = 0;
    this.debrisTimer = 0;

    this.hazards = [];
  }

  start() {
    this.active = true;
    this.finished = false;
    this.phaseIndex = 0;
    this.cooldownTimer = 0.9;
    this.phaseTimer = 0;
    this.beamsSurvived = 0;
    this.phase1Turn = 0;
    this.phase2Turn = 0;
    this.criticalDialogueTriggered = false;
    this.scriptedTriggered = false;
    this.scriptedChargeTimer = 0;
    this.debrisTimer = 0;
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
    if (!this.active) return 0;
    if (this.scriptedTriggered) return 1;
    if (this.phaseIndex !== 0) return 0;
    let maxGlow = 0;
    for (const hz of this.hazards) {
      if (hz.kind === 'beam' || hz.kind === 'diag_beam') {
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
    this.debrisTimer -= dt;

    if (this.debrisTimer <= 0) {
      this.debrisTimer = this.scriptedTriggered ? 0.16 : 0.48;
      callbacks.onDebrisSpawn?.(player);
    }

    if (this.scriptedTriggered) {
      this.scriptedChargeTimer += dt;
      callbacks.onScriptedChargeTick?.(this.scriptedChargeTimer / 1.9, player);
    }

    const currentPhase = this.getCurrentPhase();
    const attackCfg = currentPhase?.attacks?.[0];

    if (!this.scriptedTriggered && this.cooldownTimer <= 0 && attackCfg) {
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
        if (hz.kind === 'arena_blast') {
          const dmg = Math.max(1, player.hp - 1);
          player.takeDamage(dmg, 1, true);
          player.hp = 1;
          callbacks.onScriptedBlastImpact?.();
          this.finished = true;
          this.active = false;
          this.hazards = [];
          callbacks.onScriptedNearDeath?.();
          return;
        }

        if (this._checkHit(hz, player)) {
          const minHp = this.phaseIndex === 2 ? 1 : 0;
          player.takeDamage(hz.damage, minHp, false);
        }

        if (this.phaseIndex === 0 && (hz.kind === 'beam' || hz.kind === 'diag_beam')) {
          this.beamsSurvived += 1;
          callbacks.onBeamImpact?.(hz);
          if (this.beamsSurvived === 1) {
            callbacks.onFirstBeamImpact?.();
          }
        } else if (hz.kind === 'circle' || hz.kind === 'line') {
          callbacks.onExplosionImpact?.(hz);
        }
      }

      hz.activeTimer -= dt;
      if (hz.activeTimer <= 0) {
        this.hazards.splice(i, 1);
      }
    }

    if (!this.criticalDialogueTriggered && player.hp < player.maxHp * 0.3 && player.hp > 1) {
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
    } else if (this.phaseIndex === 2 && !this.scriptedTriggered) {
      if (player.hp <= 1) {
        this.finished = true;
        this.active = false;
        this.hazards = [];
        callbacks.onScriptedNearDeath?.();
      } else if (this.phaseTimer >= 10.0) {
        this.scriptedTriggered = true;
        this.scriptedChargeTimer = 0;
        this.hazards = [
          {
            kind: 'arena_blast',
            x: this.dungeon.centerX,
            y: this.dungeon.centerY,
            r: this.dungeon.arenaRadius,
            warnTimer: 1.9,
            warnMax: 1.9,
            activeTimer: 0.45,
            damage: 999,
            hitApplied: false,
          },
        ];
      }
    }
  }

  _spawnPhaseAttack(phaseIdx, cfg, player) {
    const warn = cfg.warning_duration ?? 1.2;
    const damage = cfg.damage ?? 30;
    const cx = this.dungeon.centerX;
    const cy = this.dungeon.centerY;
    const arenaR = this.dungeon.arenaRadius;

    if (phaseIdx === 0) {
      if (this.phase1Turn % 2 === 0) {
        // Horizontal sweep across hall
        const bandH = 140;
        const targetY = Math.max(cy - arenaR * 0.65, Math.min(cy + arenaR * 0.72, player.y));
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
      } else {
        // Diagonal eye sweep from Statue of God toward player + circular pedestal shockwave
        const eyes = this.dungeon.getStatueEyePositions();
        const midEyeX = (eyes[0].x + eyes[1].x) * 0.5;
        const midEyeY = eyes[0].y;
        const ang = Math.atan2(player.y - midEyeY, player.x - midEyeX);
        this.hazards.push({
          kind: 'diag_beam',
          x1: midEyeX,
          y1: midEyeY,
          x2: midEyeX + Math.cos(ang) * arenaR * 1.9,
          y2: midEyeY + Math.sin(ang) * arenaR * 1.9,
          width: 110,
          warnTimer: warn,
          warnMax: warn,
          activeTimer: 0.45,
          damage,
          hitApplied: false,
        });
        this.hazards.push({
          kind: 'circle',
          x: this.dungeon.statueOfGodPos.x,
          y: this.dungeon.statueOfGodPos.y + 40,
          r: 360,
          warnTimer: warn,
          warnMax: warn,
          activeTimer: 0.38,
          damage: Math.round(damage * 0.75),
          hitApplied: false,
        });
      }
      this.phase1Turn += 1;
    } else if (phaseIdx === 1) {
      // 4 sub-statues around perimeter fire inward wave lanes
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
          width: 46,
          warnTimer: warn,
          warnMax: warn,
          activeTimer: 0.38,
          damage,
          hitApplied: false,
        });
      }
      // Every second wave also drops a pedestal shockwave
      if (this.phase2Turn % 2 === 1) {
        this.hazards.push({
          kind: 'circle',
          x: cx,
          y: cy,
          r: 220,
          warnTimer: warn,
          warnMax: warn,
          activeTimer: 0.4,
          damage,
          hitApplied: false,
        });
      }
      this.phase2Turn += 1;
    } else if (phaseIdx === 2) {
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
    if (hz.kind === 'line' || hz.kind === 'diag_beam') {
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

  renderFloorTelegraphs(ctx, camera) {
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    const blink = Math.floor(performance.now() / 120) % 2 === 0;

    for (const hz of this.hazards) {
      const isWarning = hz.warnTimer > 0;
      const progress = isWarning ? 1 - hz.warnTimer / hz.warnMax : 1;

      ctx.save();
      if (hz.kind === 'beam') {
        const rx = Math.round(hz.xLeft - camera.x);
        const ry = Math.round(hz.y - camera.y);
        const rw = Math.round(hz.xRight - hz.xLeft);
        if (isWarning) {
          // Dashed pixel warning band + diagonal pixel checker stripes
          ctx.fillStyle = blink ? 'rgba(220, 38, 38, 0.24)' : 'rgba(185, 28, 28, 0.14)';
          ctx.fillRect(rx, ry, rw, hz.h);

          ctx.fillStyle = 'rgba(248, 113, 113, 0.28)';
          for (let sx = 0; sx < rw; sx += 24) {
            for (let sy = 0; sy < hz.h; sy += 24) {
              if (((sx + sy) / 24) % 2 === 0) {
                ctx.fillRect(rx + sx, ry + sy, 12, 12);
              }
            }
          }

          ctx.setLineDash([10, 6]);
          ctx.strokeStyle = blink ? '#fca5a5' : '#ef4444';
          ctx.lineWidth = 3;
          ctx.strokeRect(rx, ry, rw, hz.h);
          ctx.setLineDash([]);

          // Progress bar border
          ctx.fillStyle = 'rgba(239, 68, 68, 0.45)';
          ctx.fillRect(rx, ry + hz.h - 6, Math.round(rw * progress), 6);
        } else {
          // Stepped pixel laser floor scorch
          this._drawPixelLaserLine(ctx, rx, ry + hz.h * 0.5, rx + rw, ry + hz.h * 0.5, 44);
        }
      } else if (hz.kind === 'line' || hz.kind === 'diag_beam') {
        const sx1 = Math.round(hz.x1 - camera.x);
        const sy1 = Math.round(hz.y1 - camera.y);
        const sx2 = Math.round(hz.x2 - camera.x);
        const sy2 = Math.round(hz.y2 - camera.y);
        if (isWarning) {
          ctx.setLineDash([10, 8]);
          ctx.strokeStyle = blink ? 'rgba(248, 113, 113, 0.85)' : 'rgba(220, 38, 38, 0.55)';
          ctx.lineWidth = hz.width;
          ctx.beginPath();
          ctx.moveTo(sx1, sy1);
          ctx.lineTo(sx2, sy2);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.strokeStyle = 'rgba(254, 202, 202, 0.85)';
          ctx.lineWidth = Math.max(4, Math.round((hz.width * progress * 0.45) / 4) * 4);
          ctx.beginPath();
          ctx.moveTo(sx1, sy1);
          ctx.lineTo(sx2, sy2);
          ctx.stroke();
        } else {
          this._drawPixelLaserLine(ctx, sx1, sy1, sx2, sy2, 34);
        }
      } else if (hz.kind === 'circle' || hz.kind === 'arena_blast') {
        const cx = Math.round(hz.x - camera.x);
        const cy = Math.round(hz.y - camera.y);
        if (isWarning) {
          ctx.fillStyle = blink ? 'rgba(220, 38, 38, 0.24)' : 'rgba(185, 28, 28, 0.14)';
          ctx.beginPath();
          ctx.arc(cx, cy, hz.r, 0, Math.PI * 2);
          ctx.fill();

          // Pixel-stepped warning ring
          ctx.fillStyle = blink ? '#fca5a5' : '#ef4444';
          const steps = 28;
          for (let i = 0; i < steps; i++) {
            if (i % 2 === 1) continue;
            const a = (i / steps) * Math.PI * 2;
            const px = Math.round((cx + Math.cos(a) * hz.r) / 4) * 4;
            const py = Math.round((cy + Math.sin(a) * hz.r) / 4) * 4;
            ctx.fillRect(px - 2, py - 2, 5, 5);
          }

          // Expanding inner stepped ring
          const ir = hz.r * progress;
          ctx.fillStyle = 'rgba(248, 113, 113, 0.65)';
          for (let i = 0; i < 20; i++) {
            const a = (i / 20) * Math.PI * 2;
            const px = Math.round((cx + Math.cos(a) * ir) / 4) * 4;
            const py = Math.round((cy + Math.sin(a) * ir) / 4) * 4;
            ctx.fillRect(px - 2, py - 2, 4, 4);
          }
        } else {
          // Stepped pixel blast flash
          for (const [rScale, col] of [
            [1.0, 'rgba(220, 38, 38, 0.75)'],
            [0.65, 'rgba(251, 146, 60, 0.85)'],
            [0.32, 'rgba(254, 240, 138, 0.95)'],
          ]) {
            const rr = hz.r * rScale;
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(cx, cy, rr, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();
    }
    ctx.imageSmoothingEnabled = prevSmooth;
  }

  _drawPixelLaserLine(ctx, x1, y1, x2, y2, baseWidth) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 1) return;
    const nx = -dy / len;
    const ny = dx / len;
    const step = 12;
    const jitterTick = Math.floor(performance.now() / 40);

    for (let d = 0; d <= len; d += step) {
      const t = d / len;
      const bx = x1 + dx * t;
      const by = y1 + dy * t;
      const jag = ((d / step + jitterTick) % 3 - 1) * 4;

      // Layer 1: Jagged dark purple outer border (4px grid)
      const w1 = baseWidth + 10 + Math.abs(jag);
      ctx.fillStyle = '#581c87';
      ctx.fillRect(
        Math.round((bx + nx * jag - w1 * 0.5) / 4) * 4,
        Math.round((by + ny * jag - w1 * 0.5) / 4) * 4,
        Math.round(w1 / 4) * 4,
        Math.round(w1 / 4) * 4
      );

      // Layer 2: Dark crimson body
      const w2 = Math.round((baseWidth * 0.78) / 4) * 4;
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(
        Math.round((bx - w2 * 0.5) / 4) * 4,
        Math.round((by - w2 * 0.5) / 4) * 4,
        w2,
        w2
      );

      // Layer 3: Bright crimson inner body
      const w3 = Math.round((baseWidth * 0.48) / 4) * 4;
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(
        Math.round((bx - w3 * 0.5) / 4) * 4,
        Math.round((by - w3 * 0.5) / 4) * 4,
        w3,
        w3
      );

      // Layer 4: Swirling/flickering bright white-gold magical core
      const coreJit = Math.sin(d * 0.08 + jitterTick) * 4;
      const w4 = 8;
      ctx.fillStyle = (d / step + jitterTick) % 2 === 0 ? '#ffffff' : '#fef08a';
      ctx.fillRect(
        Math.round((bx + nx * coreJit - w4 * 0.5) / 4) * 4,
        Math.round((by + ny * coreJit - w4 * 0.5) / 4) * 4,
        w4,
        w4
      );
    }
  }

  renderAirBeams(ctx, camera) {
    const eyes = this.dungeon.getStatueEyePositions();
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    for (const hz of this.hazards) {
      if ((hz.kind !== 'beam' && hz.kind !== 'diag_beam') || hz.warnTimer > 0) continue;

      const targetX = hz.kind === 'beam' ? this.dungeon.centerX - camera.x : hz.x2 - camera.x;
      const targetY = hz.kind === 'beam' ? hz.y + hz.h * 0.5 - camera.y : hz.y2 - camera.y;

      for (const eye of eyes) {
        const ex = Math.round(eye.x - camera.x);
        const ey = Math.round(eye.y - camera.y);
        this._drawPixelLaserLine(ctx, ex, ey, targetX, targetY, 24);
      }
    }

    ctx.imageSmoothingEnabled = prevSmooth;
  }
}
