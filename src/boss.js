/**
 * Boss Statue of God (boss_statue_of_god) encounter for Chapter 1 (ZERO lasers):
 * - Phase 1–2: Statue of God smiles on throne while 8 temple_statue_body guardians
 *   step off their permanent pedestals with heavy stomping walks (±3.5° tilt, stone dust),
 *   strike down the 3 fleeing allies, and hunt Jin-Woo with red floor fan/circle swings.
 * - Phase 3: Statue of God stands up from the throne (statue_of_god_standing.png), leaving
 *   the empty stone throne behind, and marches heavily down the carpet with all guardians
 *   to deliver the scripted unavoidable blow bringing Jin-Woo to 1 HP -> System Awakening.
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

    this.phaseTimer = 0;
    this.criticalDialogueTriggered = false;
    this.scriptedTriggered = false;
    this.scriptedChargeTimer = 0;
    this.debrisTimer = 0;

    this.guardians = [];
    this.hazards = [];
    this.standingBoss = {
      active: false,
      x: 750,
      y: 420,
      drawHeight: 335,
      scaleY: 1,
      riseTimer: 0,
      stepTimer: 0,
      walkTime: 0,
      state: 'rising', // 'rising' | 'marching'
    };
  }

  start(allyTeam = null, vfx = null) {
    this.active = true;
    this.finished = false;
    this.phaseIndex = 0;
    this.phaseTimer = 0;
    this.criticalDialogueTriggered = false;
    this.scriptedTriggered = false;
    this.scriptedChargeTimer = 0;
    this.debrisTimer = 0;
    this.hazards = [];
    this.standingBoss.active = false;

    this.dungeon.sealHallDoor();
    this.dungeon.bossSmiling = true;
    this.dungeon.bossDepartedThrone = false;
    this.dungeon.statuesAwakened = true;
    this.dungeon.statuesDeparted = true;
    this.dungeon.statuesShaking = false;

    if (allyTeam) {
      for (const a of allyTeam.allies) {
        a.fallen = false;
        a.fled = false;
        a.fleeTimer = 0;
      }
      allyTeam.setMode('flee');
    }

    // Spawn 8 Living Guardian Statue bodies directly off their pedestals
    this.guardians = this.dungeon.subStatues.map((st, idx) => {
      vfx?.spawnPixelSparks(st.x, st.y, '#94a3b8', 14, 1.15);
      return {
        id: st.id,
        x: st.x,
        y: st.y,
        radius: 26,
        drawHeight: st.drawHeight || 148,
        facing: st.x > this.dungeon.centerX ? -1 : 1,
        hunterAllyIdx: idx === 2 ? 0 : idx === 3 ? 1 : idx === 7 ? 2 : -1,
        state: 'chase', // 'chase' | 'windup' | 'strike' | 'recover'
        stateTimer: 0,
        stateMaxTimer: 0,
        cooldown: 0.45 + (idx % 3) * 0.45,
        walkTime: idx * 0.7,
        prevStepCycle: 0,
        attackKind: idx % 2 === 0 ? 'fan' : 'circle',
        flankAngle: ((idx % 4) - 1.5) * 0.55,
        aimAngle: 0,
        lungeX: 0,
        lungeY: 0,
        strikeImpactFired: false,
        isMoving: true,
        targetType: 'player',
      };
    });
  }

  stop() {
    this.active = false;
    this.guardians = [];
    this.hazards = [];
    this.standingBoss.active = false;
  }

  getCurrentPhase() {
    return this.phases[this.phaseIndex] || this.phases[0];
  }

  getPhaseLabel() {
    if (this.phaseIndex === 0) return 'Phase 1: Divine Awakening';
    if (this.phaseIndex === 1) return 'Phase 2: Pursuit of the Statues';
    return 'Phase 3: Last Stand';
  }

  getEyeGlow() {
    if (!this.active && !this.dungeon.bossSmiling) return 0;
    if (this.scriptedTriggered) return 1;
    return this.dungeon.bossSmiling ? 0.85 : 0;
  }

  update(dt, player, callbacks, allyTeam = null, vfx = null) {
    if (!this.active || this.finished) return;

    this.phaseTimer += dt;
    this.debrisTimer -= dt;

    if (this.debrisTimer <= 0) {
      this.debrisTimer = this.scriptedTriggered ? 0.16 : 0.48;
      callbacks.onDebrisSpawn?.(player);
    }

    if (this.scriptedTriggered) {
      this.scriptedChargeTimer += dt;
      callbacks.onScriptedChargeTick?.(Math.min(1, this.scriptedChargeTimer / 1.5), player);
    }

    // Phase 3 Standing Giant Boss March
    if (this.standingBoss.active && !this.scriptedTriggered) {
      const sb = this.standingBoss;
      if (sb.state === 'rising') {
        sb.riseTimer += dt;
        const p = Math.min(1, sb.riseTimer / 0.8);
        sb.scaleY = p < 0.65 ? 0.75 + (p / 0.65) * 0.4 : 1.15 - ((p - 0.65) / 0.35) * 0.15;
        if (p >= 1) {
          sb.state = 'marching';
          sb.scaleY = 1;
        }
      } else if (sb.state === 'marching') {
        const dx = player.x - sb.x;
        const dy = player.y - sb.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 4) {
          const speed = 78;
          sb.x += (dx / dist) * speed * dt;
          sb.y += (dy / dist) * speed * dt;
        }
        sb.walkTime += dt;
        sb.stepTimer -= dt;
        if (sb.stepTimer <= 0) {
          sb.stepTimer = 0.68;
          callbacks.onBossStep?.(sb.x, sb.y);
          vfx?.spawnPixelSparks(sb.x - 28, sb.y + 8, '#64748b', 10, 1.0);
          vfx?.spawnPixelSparks(sb.x + 28, sb.y + 8, '#1e293b', 10, 1.1);
        }
      }
    }

    // Update Living Guardian Statues (heavy stomping pursuit; encirclement in Phase 3)
    if (!this.scriptedTriggered) {
      const chaseSpeed = this.phaseIndex === 0 ? 152 : this.phaseIndex === 1 ? 182 : 168;
      const windupDur = 0.45;
      const allies = allyTeam?.allies || [];
      let activeWindupsOnPlayer = this.guardians.filter(
        (g) => g.state === 'windup' && g.targetType === 'player'
      ).length;

      for (let gi = 0; gi < this.guardians.length; gi++) {
        const g = this.guardians[gi];
        if (g.cooldown > 0) g.cooldown = Math.max(0, g.cooldown - dt);

        if (this.phaseIndex === 2 && this.standingBoss.active) {
          // Coordinated Phase 3 encirclement closing in around Jin-Woo alongside the standing Boss
          const ringRadius = Math.max(125, 270 - this.phaseTimer * 22);
          const ang = (gi / this.guardians.length) * Math.PI * 2 + this.phaseTimer * 0.25;
          const tx = player.x + Math.cos(ang) * ringRadius;
          const ty = player.y + Math.sin(ang) * ringRadius;
          const dx = tx - g.x;
          const dy = ty - g.y;
          const dist = Math.hypot(dx, dy);
          if (Math.abs(player.x - g.x) > 4) g.facing = player.x >= g.x ? 1 : -1;
          if (dist > 14) {
            g.x += (dx / dist) * chaseSpeed * dt;
            g.y += (dy / dist) * chaseSpeed * dt;
            g.walkTime += dt;
            g.isMoving = true;
            this._emitGuardianFootstep(g, callbacks, vfx);
          } else {
            g.isMoving = false;
          }
          continue;
        }

        let targetEntity = player;
        let targetType = 'player';
        if (g.hunterAllyIdx >= 0 && allies[g.hunterAllyIdx] && !allies[g.hunterAllyIdx].fallen) {
          targetEntity = allies[g.hunterAllyIdx];
          targetType = 'ally';
        } else {
          const standingAlly = allies.find((a) => !a.fallen);
          if (standingAlly && g.hunterAllyIdx >= 0) {
            targetEntity = standingAlly;
            targetType = 'ally';
          }
        }
        g.targetType = targetType;

        if (g.state === 'chase') {
          const dx = targetEntity.x - g.x;
          const dy = targetEntity.y - g.y;
          const dist = Math.hypot(dx, dy);
          if (Math.abs(dx) > 3) g.facing = dx >= 0 ? 1 : -1;

          const triggerRange = targetType === 'ally' ? 68 : 114;
          if (
            dist <= triggerRange &&
            g.cooldown <= 0 &&
            (targetType === 'ally' || activeWindupsOnPlayer < 2)
          ) {
            g.state = 'windup';
            g.stateMaxTimer = targetType === 'ally' ? 0.32 : windupDur;
            g.stateTimer = g.stateMaxTimer;
            g.aimAngle = Math.atan2(dy, dx);
            g.isMoving = false;
            g.lungeX = 0;
            g.lungeY = 0;

            if (targetType === 'player') {
              activeWindupsOnPlayer += 1;
              this.hazards.push(
                g.attackKind === 'fan'
                  ? {
                      kind: 'fan',
                      x: g.x,
                      y: g.y,
                      r: 128,
                      angle: g.aimAngle,
                      spread: Math.PI * 0.52,
                      warnTimer: g.stateTimer,
                      warnMax: g.stateTimer,
                      activeTimer: 0.22,
                      damage: 24 + Math.floor(Math.random() * 5),
                      hitApplied: false,
                    }
                  : {
                      kind: 'circle',
                      x: g.x + Math.cos(g.aimAngle) * 42,
                      y: g.y + Math.sin(g.aimAngle) * 42,
                      r: 92,
                      warnTimer: g.stateTimer,
                      warnMax: g.stateTimer,
                      activeTimer: 0.22,
                      damage: 26 + Math.floor(Math.random() * 5),
                      hitApplied: false,
                    }
              );
            }
          } else if (dist > 32) {
            let steerX = dx;
            let steerY = dy;
            // Spread out to flanked slots near Jin-Woo to avoid stacking onto a single tile
            if (targetType === 'player' && dist < 185 && dist > triggerRange) {
              const angFromPlayer = Math.atan2(g.y - targetEntity.y, g.x - targetEntity.x);
              const flankTx = targetEntity.x + Math.cos(angFromPlayer + g.flankAngle) * 78;
              const flankTy = targetEntity.y + Math.sin(angFromPlayer + g.flankAngle) * 78;
              steerX = flankTx - g.x;
              steerY = flankTy - g.y;
            }
            const steerDist = Math.hypot(steerX, steerY) || 1;
            const speed = targetType === 'ally' ? chaseSpeed * 1.48 : chaseSpeed;
            g.x += (steerX / steerDist) * speed * dt;
            g.y += (steerY / steerDist) * speed * dt;
            g.walkTime += dt;
            g.isMoving = true;
            this._emitGuardianFootstep(g, callbacks, vfx);
          } else {
            g.isMoving = false;
          }
        } else if (g.state === 'windup') {
          g.stateTimer -= dt;
          if (g.stateTimer <= 0) {
            g.state = 'strike';
            g.stateMaxTimer = 0.16;
            g.stateTimer = 0.16;
            g.strikeImpactFired = false;

            vfx?.spawnGreatswordCrescent(
              g.x + Math.cos(g.aimAngle) * 18,
              g.y - 26 + Math.sin(g.aimAngle) * 12,
              g.aimAngle,
              g.attackKind === 'fan' ? 120 : 90,
              g.attackKind === 'fan' ? Math.PI * 0.65 : Math.PI * 1.15
            );
          }
        } else if (g.state === 'strike') {
          g.stateTimer -= dt;
          const sp = Math.min(1, 1 - g.stateTimer / (g.stateMaxTimer || 0.16));
          const lungeEase = 1 - Math.pow(1 - sp, 2);
          g.lungeX = Math.cos(g.aimAngle) * 20 * lungeEase;
          g.lungeY = Math.sin(g.aimAngle) * 20 * lungeEase;

          if (!g.strikeImpactFired && sp >= 0.55) {
            g.strikeImpactFired = true;
            const ix = g.x + Math.cos(g.aimAngle) * 68;
            const iy = g.y + Math.sin(g.aimAngle) * 68;
            if (targetType === 'ally' && !targetEntity.fallen) {
              allyTeam?.strikeAllyDown(targetEntity, vfx);
              callbacks.onGuardianSlashImpact?.(targetEntity.x, targetEntity.y);
            } else if (targetType === 'player') {
              callbacks.onGuardianSlashImpact?.(ix, iy);
            }
          }

          if (g.stateTimer <= 0) {
            g.state = 'recover';
            g.stateMaxTimer = 0.35;
            g.stateTimer = 0.35;
            g.attackKind = g.attackKind === 'fan' ? 'circle' : 'fan';
          }
        } else if (g.state === 'recover') {
          g.stateTimer -= dt;
          const elapsed = (g.stateMaxTimer || 0.35) - g.stateTimer;
          const rp = elapsed <= 0.15 ? 1 : Math.max(0, 1 - (elapsed - 0.15) / 0.2);
          g.lungeX = Math.cos(g.aimAngle) * 20 * rp;
          g.lungeY = Math.sin(g.aimAngle) * 20 * rp;
          if (g.stateTimer <= 0) {
            g.lungeX = 0;
            g.lungeY = 0;
            g.state = 'chase';
            g.cooldown = this.phaseIndex === 0 ? 1.05 : 0.78;
          }
        }
      }

      // 2-pass anti-clumping separation between guardians (minSep = 84px)
      const minSep = 84;
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < this.guardians.length; i++) {
          for (let j = i + 1; j < this.guardians.length; j++) {
            const a = this.guardians[i];
            const b = this.guardians[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dist = Math.hypot(dx, dy);
            if (dist < minSep) {
              const nx = dist > 0.01 ? dx / dist : 1;
              const ny = dist > 0.01 ? dy / dist : 0;
              const overlap = minSep - dist;
              const aBusy = a.state === 'windup' || a.state === 'strike';
              const bBusy = b.state === 'windup' || b.state === 'strike';
              let aShare = 0.5;
              let bShare = 0.5;
              if (aBusy && !bBusy) {
                aShare = 0.25;
                bShare = 0.75;
              } else if (!aBusy && bBusy) {
                aShare = 0.75;
                bShare = 0.25;
              }
              a.x -= nx * overlap * aShare;
              a.y -= ny * overlap * aShare;
              b.x += nx * overlap * bShare;
              b.y += ny * overlap * bShare;
            }
          }
        }
      }

      // Clamp guardians above closed stone door
      for (const g of this.guardians) {
        g.x = Math.max(170, Math.min(this.dungeon.width - 170, g.x));
        g.y = Math.max(410, Math.min(this.dungeon.doorColliderTopY - 26, g.y));
      }
    }

    // Update active floor telegraphs & impacts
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
          if (player.takeDamage(hz.damage, minHp, false)) {
            vfx?.spawnFloatingText(player.x, player.y - 30, `-${hz.damage}`, '#ef4444');
          }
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

    if (this.phaseIndex === 0 && this.phaseTimer >= 10.0) {
      callbacks.onObjectiveComplete?.('obj_survive_beam');
      this.phaseIndex = 1;
      this.phaseTimer = 0;
    } else if (this.phaseIndex === 1 && this.phaseTimer >= 12.0) {
      callbacks.onObjectiveComplete?.('obj_survive_statues');
      this.phaseIndex = 2;
      this.phaseTimer = 0;
      this.hazards = [];
      this.dungeon.bossDepartedThrone = true;
      this.standingBoss = {
        active: true,
        x: this.dungeon.statueOfGodPos.x,
        y: this.dungeon.statueOfGodPos.y + 18,
        drawHeight: 335,
        scaleY: 0.75,
        riseTimer: 0,
        stepTimer: 0.55,
        walkTime: 0,
        state: 'rising',
      };
      callbacks.onBossStandUp?.(this.standingBoss.x, this.standingBoss.y);
    } else if (this.phaseIndex === 2 && !this.scriptedTriggered) {
      const distBoss = this.standingBoss.active
        ? Math.hypot(player.x - this.standingBoss.x, player.y - this.standingBoss.y)
        : 9999;
      if (player.hp <= 1) {
        this.finished = true;
        this.active = false;
        this.hazards = [];
        callbacks.onScriptedNearDeath?.();
      } else if (distBoss <= 240 || this.phaseTimer >= 7.0) {
        this.scriptedTriggered = true;
        this.scriptedChargeTimer = 0;
        this.hazards = [
          {
            kind: 'arena_blast',
            x: player.x,
            y: player.y,
            r: 420,
            warnTimer: 1.5,
            warnMax: 1.5,
            activeTimer: 0.45,
            damage: 999,
            hitApplied: false,
          },
        ];
      }
    }
  }

  _emitGuardianFootstep(g, callbacks, vfx) {
    const cycle = Math.floor((g.walkTime * 4.0) / Math.PI);
    if (cycle !== g.prevStepCycle) {
      g.prevStepCycle = cycle;
      vfx?.spawnPixelSparks(g.x, g.y + 8, '#64748b', 5, 0.7);
      callbacks.onGuardianStep?.();
    }
  }

  _checkHit(hz, player) {
    if (hz.kind === 'fan') {
      const dx = player.x - hz.x;
      const dy = player.y - hz.y;
      const dist = Math.hypot(dx, dy);
      if (dist > hz.r + player.radius * 0.65) return false;
      const ang = Math.atan2(dy, dx);
      let diff = ang - hz.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      return Math.abs(diff) <= hz.spread * 0.5;
    }

    if (hz.kind === 'circle' || hz.kind === 'arena_blast') {
      const dx = player.x - hz.x;
      const dy = player.y - hz.y;
      return dx * dx + dy * dy <= (hz.r + player.radius * 0.7) ** 2;
    }

    return false;
  }

  _getRigPoseForState(state, progress, walkTime, isMoving, facing, drawW, drawH) {
    const lerp = (a, b, t) => a + (b - a) * t;
    const readyHandX = drawW * 0.35;
    const readyHandY = -drawH * 0.44;
    const readySwordDeg = 26 + (isMoving ? Math.sin(walkTime * 4.0) * 5 : 0);
    const windupSwordDeg = facing >= 0 ? -135 : -140;
    const strikeEndDeg = windupSwordDeg + 200;

    if (state === 'windup') {
      const ease = 1 - (1 - progress) * (1 - progress);
      return {
        bodyDeg: -10 * ease,
        liftY: -6 * ease,
        handX: lerp(readyHandX, drawW * 0.04, ease),
        handY: lerp(readyHandY, -drawH * 0.82, ease),
        swordDeg: lerp(26, windupSwordDeg, ease),
      };
    }

    if (state === 'strike') {
      const sweepEase = 1 - Math.pow(1 - progress, 3);
      return {
        bodyDeg: lerp(-10, 20, sweepEase),
        liftY: -6 * (1 - sweepEase),
        handX: lerp(drawW * 0.04, drawW * 0.38, sweepEase),
        handY: lerp(-drawH * 0.82, -drawH * 0.24, sweepEase),
        swordDeg: lerp(windupSwordDeg, strikeEndDeg, sweepEase),
      };
    }

    if (state === 'recover') {
      const elapsed = progress * 0.35;
      if (elapsed <= 0.15) {
        return {
          bodyDeg: 20,
          liftY: 0,
          handX: drawW * 0.38,
          handY: -drawH * 0.24,
          swordDeg: strikeEndDeg,
        };
      }
      const t = Math.min(1, (elapsed - 0.15) / 0.2);
      const smooth = t * t * (3 - 2 * t);
      return {
        bodyDeg: lerp(20, 0, smooth),
        liftY: 0,
        handX: lerp(drawW * 0.38, readyHandX, smooth),
        handY: lerp(-drawH * 0.24, readyHandY, smooth),
        swordDeg: lerp(strikeEndDeg, 26, smooth),
      };
    }

    return {
      bodyDeg: isMoving ? Math.sin(walkTime * 4.0) * 3.5 : 0,
      liftY: 0,
      handX: readyHandX,
      handY: readyHandY,
      swordDeg: readySwordDeg,
    };
  }

  getYSortRenderables() {
    if (!this.active) return [];
    const bodySprite = this.dungeon.subStatueNoSwordLoaded
      ? this.dungeon.subStatueNoSwordSprite
      : this.dungeon.subStatueBodySprite;
    const bodyLoaded = this.dungeon.subStatueNoSwordLoaded || this.dungeon.subStatueBodyLoaded;
    const useSeparateSword = this.dungeon.subStatueNoSwordLoaded && this.dungeon.subStatueSwordLoaded;
    const swordSprite = this.dungeon.subStatueSwordSprite;

    const items = this.guardians.map((g) => ({
      baseY: g.y + 14,
      draw: (ctx, camera, time) => {
        const sx = Math.round(g.x + g.lungeX - camera.x);
        const sy = Math.round(g.y + g.lungeY - camera.y);
        if (sx < -180 || sy < -260 || sx > camera.width + 180 || sy > camera.height + 260) {
          return;
        }

        const prevSmooth = ctx.imageSmoothingEnabled;
        ctx.imageSmoothingEnabled = false;
        const stepDrop = g.isMoving ? Math.abs(Math.cos(g.walkTime * 4.0)) * 2.0 : 0;

        // Stepped pixel shadow under guardian
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.fillRect(sx - 28, sy + 6, 56, 10);
        ctx.fillRect(sx - 20, sy + 2, 40, 16);

        if (g.state === 'windup') {
          ctx.fillStyle = 'rgba(239, 68, 68, 0.9)';
          for (let k = 0; k < 16; k++) {
            const a = (k / 16) * Math.PI * 2;
            const bx = Math.round((sx + Math.cos(a) * 40) / 4) * 4;
            const by = Math.round((sy + 8 + Math.sin(a) * 16) / 4) * 4;
            ctx.fillRect(bx - 2, by - 2, 4, 4);
          }
        }

        if (bodyLoaded && bodySprite.naturalHeight > 0) {
          const aspect = bodySprite.naturalWidth / bodySprite.naturalHeight;
          const drawH = g.drawHeight;
          const drawW = Math.round(drawH * aspect);
          const stateDur =
            g.stateMaxTimer ||
            (g.state === 'windup' ? 0.45 : g.state === 'strike' ? 0.16 : 0.35);
          const stateProg = Math.max(0, Math.min(1, 1 - g.stateTimer / stateDur));
          const pose = this._getRigPoseForState(
            g.state,
            stateProg,
            g.walkTime,
            g.isMoving,
            g.facing,
            drawW,
            drawH
          );

          ctx.save();
          ctx.translate(sx, Math.round(sy + stepDrop + pose.liftY));
          ctx.rotate(((pose.bodyDeg * Math.PI) / 180) * g.facing);
          ctx.scale(g.facing, 1);
          ctx.drawImage(bodySprite, Math.round(-drawW / 2), Math.round(-drawH + 8), drawW, drawH);

          // Glowing red eyes attached to head transform (flare fiercely on windup/strike)
          const isSlashing = g.state === 'windup' || g.state === 'strike';
          const pulse = isSlashing ? 1 : 0.78 + Math.sin(time * 12 + g.x) * 0.22;
          const eyeY = Math.round(-drawH + 8 + drawH * 0.125);
          if (isSlashing) {
            ctx.fillStyle = 'rgba(255, 42, 42, 0.92)';
            ctx.fillRect(-9, eyeY - 1, 8, 6);
            ctx.fillRect(1, eyeY - 1, 8, 6);
            ctx.fillStyle = '#fecaca';
            ctx.fillRect(-7, eyeY + 1, 4, 2);
            ctx.fillRect(3, eyeY + 1, 4, 2);
          } else {
            ctx.fillStyle = `rgba(239, 68, 68, ${pulse})`;
            ctx.fillRect(-7, eyeY, 5, 4);
            ctx.fillRect(2, eyeY, 5, 4);
          }

          // 2D Weapon Rig: Draw Greatsword anchored at hilt pivot (0.5 * W, 0.85 * H)
          if (useSeparateSword && swordSprite.naturalHeight > 0) {
            const swordH = Math.round(drawH * 0.9);
            const swordW = Math.round(swordH * (swordSprite.naturalWidth / swordSprite.naturalHeight));
            const pivotX = swordW * 0.5;
            const pivotY = swordH * 0.85;

            if (g.state === 'strike') {
              const trailAlphas = [0.16, 0.3, 0.48];
              for (let idx = 3; idx >= 1; idx--) {
                const trailSp = Math.max(0, stateProg - idx * 0.14);
                const tp = this._getRigPoseForState(
                  'strike',
                  trailSp,
                  g.walkTime,
                  g.isMoving,
                  g.facing,
                  drawW,
                  drawH
                );
                ctx.save();
                ctx.globalAlpha = trailAlphas[3 - idx];
                ctx.translate(Math.round(tp.handX), Math.round(tp.handY));
                ctx.rotate((tp.swordDeg * Math.PI) / 180);
                ctx.drawImage(
                  swordSprite,
                  Math.round(-pivotX),
                  Math.round(-pivotY),
                  swordW,
                  swordH
                );
                ctx.restore();
              }
            }

            ctx.save();
            ctx.globalAlpha = 1;
            ctx.translate(Math.round(pose.handX), Math.round(pose.handY));
            ctx.rotate((pose.swordDeg * Math.PI) / 180);
            ctx.drawImage(swordSprite, Math.round(-pivotX), Math.round(-pivotY), swordW, swordH);
            ctx.restore();
          }

          ctx.restore();
        }

        ctx.imageSmoothingEnabled = prevSmooth;
      },
    }));

    // Phase 3 Standing Giant Statue of God marching down the carpet
    if (this.standingBoss.active) {
      const sb = this.standingBoss;
      items.push({
        baseY: sb.y + 28,
        draw: (ctx, camera, time) => {
          const sx = Math.round(sb.x - camera.x);
          const sy = Math.round(sb.y - camera.y);
          const prevSmooth = ctx.imageSmoothingEnabled;
          ctx.imageSmoothingEnabled = false;
          const tilt = sb.state === 'marching' ? Math.sin(sb.walkTime * 3.8) * (3.0 * Math.PI / 180) : 0;

          ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
          ctx.beginPath();
          ctx.ellipse(sx, sy + 14, 88, 28, 0, 0, Math.PI * 2);
          ctx.fill();

          const sprite = this.dungeon.statueStandingSprite;
          if (this.dungeon.statueStandingLoaded && sprite.naturalHeight > 0) {
            const aspect = sprite.naturalWidth / sprite.naturalHeight;
            const drawH = sb.drawHeight;
            const drawW = Math.round(drawH * aspect);
            ctx.save();
            ctx.translate(sx, sy + 10);
            ctx.rotate(tilt);
            ctx.scale(1, sb.scaleY);
            ctx.drawImage(sprite, Math.round(-drawW / 2), Math.round(-drawH), drawW, drawH);
            ctx.restore();
          }

          // Blazing red eyes
          const glow = 0.75 + Math.sin(time * 9) * 0.25;
          for (const exOff of [-10, 10]) {
            const ex = sx + exOff;
            const ey = sy - Math.round(sb.drawHeight * sb.scaleY) + 64;
            const grad = ctx.createRadialGradient(ex, ey, 2, ex, ey, 18);
            grad.addColorStop(0, `rgba(255, 60, 60, ${glow})`);
            grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(ex, ey, 18, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.imageSmoothingEnabled = prevSmooth;
        },
      });
    }

    return items;
  }

  renderFloorTelegraphs(ctx, camera) {
    if (!this.active) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const blink = Math.floor(performance.now() / 110) % 2 === 0;

    for (const hz of this.hazards) {
      const isWarning = hz.warnTimer > 0;
      const progress = isWarning ? 1 - hz.warnTimer / hz.warnMax : 1;

      if (hz.kind === 'fan') {
        const cx = Math.round(hz.x - camera.x);
        const cy = Math.round(hz.y - camera.y);
        const startA = hz.angle - hz.spread * 0.5;
        const endA = hz.angle + hz.spread * 0.5;
        const step = 6;
        const rMax = hz.r;
        const rProg = hz.r * progress;

        // Diagonal pixel-hatched interior
        for (let dy = -rMax; dy <= rMax; dy += step) {
          for (let dx = -rMax; dx <= rMax; dx += step) {
            const dist = Math.hypot(dx, dy);
            if (dist > rMax || dist < 8) continue;
            let diff = Math.atan2(dy, dx) - hz.angle;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            if (Math.abs(diff) > hz.spread * 0.5) continue;

            const px = Math.round((cx + dx) / step) * step;
            const py = Math.round((cy + dy) / step) * step;
            const isHatch = ((Math.floor(px / step) + Math.floor(py / step)) & 1) === 0;
            if (!isWarning) {
              ctx.fillStyle = isHatch ? 'rgba(254, 202, 202, 0.72)' : 'rgba(239, 68, 68, 0.65)';
              ctx.fillRect(px, py, step, step);
            } else if (dist <= rProg) {
              ctx.fillStyle = isHatch ? 'rgba(239, 68, 68, 0.45)' : 'rgba(220, 38, 38, 0.2)';
              ctx.fillRect(px, py, step, step);
            } else if (isHatch) {
              ctx.fillStyle = blink ? 'rgba(220, 38, 38, 0.3)' : 'rgba(185, 28, 28, 0.18)';
              ctx.fillRect(px, py, step, step);
            }
          }
        }

        // Sharp 4x4 pixel border along radial rays and outer arc
        ctx.fillStyle = isWarning ? (blink ? '#fecaca' : '#ef4444') : '#ffffff';
        for (const edgeAng of [startA, endA]) {
          for (let d = 6; d <= rMax; d += 6) {
            const bx = Math.round((cx + Math.cos(edgeAng) * d) / 4) * 4;
            const by = Math.round((cy + Math.sin(edgeAng) * d) / 4) * 4;
            ctx.fillRect(bx - 2, by - 2, 4, 4);
          }
        }
        const arcSteps = 22;
        for (let i = 0; i <= arcSteps; i++) {
          const a = startA + (i / arcSteps) * hz.spread;
          const ax = Math.round((cx + Math.cos(a) * rMax) / 4) * 4;
          const ay = Math.round((cy + Math.sin(a) * rMax) / 4) * 4;
          ctx.fillRect(ax - 2, ay - 2, 4, 4);
        }
      } else if (hz.kind === 'circle' || hz.kind === 'arena_blast') {
        const cx = Math.round(hz.x - camera.x);
        const cy = Math.round(hz.y - camera.y);
        const step = hz.kind === 'arena_blast' ? 14 : 6;
        const rMax = hz.r;
        const rProg = hz.r * progress;

        for (let dy = -rMax; dy <= rMax; dy += step) {
          for (let dx = -rMax; dx <= rMax; dx += step) {
            const dist = Math.hypot(dx, dy);
            if (dist > rMax) continue;
            const px = Math.round((cx + dx) / step) * step;
            const py = Math.round((cy + dy) / step) * step;
            const isHatch = ((Math.floor(px / step) + Math.floor(py / step)) & 1) === 0;
            if (!isWarning) {
              ctx.fillStyle = isHatch ? 'rgba(254, 202, 202, 0.72)' : 'rgba(239, 68, 68, 0.65)';
              ctx.fillRect(px, py, step, step);
            } else if (dist <= rProg) {
              ctx.fillStyle = isHatch ? 'rgba(239, 68, 68, 0.42)' : 'rgba(220, 38, 38, 0.2)';
              ctx.fillRect(px, py, step, step);
            } else if (isHatch) {
              ctx.fillStyle = blink ? 'rgba(220, 38, 38, 0.28)' : 'rgba(185, 28, 28, 0.16)';
              ctx.fillRect(px, py, step, step);
            }
          }
        }

        // Sharp 4x4 pixel perimeter ring
        ctx.fillStyle = isWarning ? (blink ? '#fecaca' : '#ef4444') : '#ffffff';
        const ringSteps = hz.kind === 'arena_blast' ? 64 : 34;
        for (let i = 0; i < ringSteps; i++) {
          const a = (i / ringSteps) * Math.PI * 2;
          const px = Math.round((cx + Math.cos(a) * rMax) / 4) * 4;
          const py = Math.round((cy + Math.sin(a) * rMax) / 4) * 4;
          ctx.fillRect(px - 2, py - 2, 4, 4);
        }
      }
    }
    ctx.restore();
  }

  renderAirBeams(_ctx, _camera) {
    // Eye-laser beams intentionally removed; combat uses living guardian statues + standing Boss.
  }
}
