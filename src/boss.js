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
    this.phase3EscapePaused = false;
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
    this.phase3EscapePaused = false;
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
      if (!allyTeam.redshirts || allyTeam.redshirts.length === 0) {
        allyTeam.spawnDoubleDungeonRedshirts?.(this.dungeon.centerX, this.dungeon.centerY + 260);
      }
      for (const a of [...(allyTeam.allies || []), ...(allyTeam.redshirts || [])]) {
        a.hidden = false;
        a.fallen = false;
        a.fled = false;
        a.escaped = false;
        a.injured = false;
        a.fleeTimer = 0;
      }
      allyTeam.setMode('flee');
    }

    // Spawn 8 Living Guardian Statue bodies directly off their pedestals with wide spread
    this.guardians = this.dungeon.subStatues.map((st, idx) => {
      vfx?.spawnPixelSparks(st.x, st.y, '#94a3b8', 14, 1.15);
      const hunterAllyIdx = idx <= 1 ? 0 : idx <= 3 ? 1 : idx === 4 ? 2 : -1;
      const coreAllyIdx = idx >= 5 ? idx - 5 : -1;
      return {
        id: st.id,
        x: st.x,
        y: st.y,
        radius: 26,
        drawHeight: st.drawHeight || 148,
        facing: st.x > this.dungeon.centerX ? -1 : 1,
        hunterAllyIdx,
        coreAllyIdx,
        state: 'chase', // 'chase' | 'windup' | 'strike' | 'recover'
        stateTimer: 0,
        stateMaxTimer: 0,
        cooldown: 0.4 + (idx % 4) * 0.38,
        walkTime: idx * 0.7,
        prevStepCycle: 0,
        attackKind: idx % 2 === 0 ? 'fan' : 'circle',
        flankAngle: ((idx / 7) - 0.5) * 2.25,
        aimAngle: 0,
        lungeX: 0,
        lungeY: 0,
        strikeImpactFired: false,
        isMoving: true,
        targetType: 'redshirt',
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

    // Update Living Guardian Statues (anti-clumping pursuit of NPCs in Phase 1-2; altar encirclement in Phase 3)
    if (!this.scriptedTriggered) {
      const chaseSpeed = this.phaseIndex === 0 ? 156 : this.phaseIndex === 1 ? 186 : 145;
      const windupDur = 0.42;
      const allies = allyTeam?.allies || [];
      const redshirts = (allyTeam?.redshirts || []).filter((r) => !r.hidden);
      const standingReds = redshirts.filter((r) => !r.fallen);
      const standingCores = allies.filter((a) => !a.fallen && !a.fled);
      let activeWindups = this.guardians.filter((g) => g.state === 'windup').length;
      const extraFatigueAt = {
        raid_hunter_1: 1.0,
        raid_hunter_2: 3.6,
        raid_hunter_3: 6.4,
      };

      for (let gi = 0; gi < this.guardians.length; gi++) {
        const g = this.guardians[gi];
        if (g.cooldown > 0) g.cooldown = Math.max(0, g.cooldown - dt);

        if (this.phaseIndex === 2 && (this.standingBoss.active || this.phase3EscapePaused)) {
          // Coordinated Phase 3 encirclement around Altar / Jin-Woo without clumping
          const focusCenter = this.phase3EscapePaused ? this.dungeon.altarCenter : player;
          const ringRadius = this.phase3EscapePaused
            ? 250
            : Math.max(125, 270 - this.phaseTimer * 22);
          const ang = (gi / this.guardians.length) * Math.PI * 2 + (this.phase3EscapePaused ? 0 : this.phaseTimer * 0.25);
          const tx = focusCenter.x + Math.cos(ang) * ringRadius;
          const ty = focusCenter.y + Math.sin(ang) * ringRadius;
          const dx = tx - g.x;
          const dy = ty - g.y;
          const dist = Math.hypot(dx, dy);
          if (Math.abs(focusCenter.x - g.x) > 4) g.facing = focusCenter.x >= g.x ? 1 : -1;
          if (dist > 14) {
            const p3Speed = this.phase3EscapePaused ? 115 : chaseSpeed;
            g.x += (dx / dist) * p3Speed * dt;
            g.y += (dy / dist) * p3Speed * dt;
            g.walkTime += dt;
            g.isMoving = true;
            this._emitGuardianFootstep(g, callbacks, vfx);
          } else {
            g.isMoving = false;
          }
          continue;
        }

        // Phase 1-2 Target Priority: Chase ONLY NPCs (extra hunters first, then pressure core 3 heroes), NEVER chase Jin-Woo!
        let targetEntity = null;
        let targetType = 'redshirt';
        if (g.hunterAllyIdx >= 0 && redshirts[g.hunterAllyIdx] && !redshirts[g.hunterAllyIdx].fallen) {
          targetEntity = redshirts[g.hunterAllyIdx];
          targetType = 'redshirt';
        } else if (g.coreAllyIdx >= 0 && allies[g.coreAllyIdx] && !allies[g.coreAllyIdx].fallen) {
          targetEntity = allies[g.coreAllyIdx];
          targetType = 'core_ally';
        } else if (standingReds.length > 0) {
          targetEntity = standingReds[gi % standingReds.length];
          targetType = 'redshirt';
        } else if (standingCores.length > 0) {
          targetEntity = standingCores[gi % standingCores.length];
          targetType = 'core_ally';
        } else {
          targetEntity = player;
          targetType = 'player';
        }
        g.targetType = targetType;

        if (g.state === 'chase') {
          const dx = targetEntity.x - g.x;
          const dy = targetEntity.y - g.y;
          const dist = Math.hypot(dx, dy);
          if (Math.abs(dx) > 3) g.facing = dx >= 0 ? 1 : -1;

          const triggerRange = 80;
          if (dist <= triggerRange && g.cooldown <= 0 && activeWindups < 3) {
            g.state = 'windup';
            g.stateMaxTimer = windupDur;
            g.stateTimer = windupDur;
            g.aimAngle = Math.atan2(dy, dx);
            g.isMoving = false;
            g.lungeX = 0;
            g.lungeY = 0;
            activeWindups += 1;

            this.hazards.push(
              g.attackKind === 'fan'
                ? {
                    kind: 'fan',
                    x: g.x,
                    y: g.y,
                    r: 112,
                    angle: g.aimAngle,
                    spread: Math.PI * 0.48,
                    warnTimer: g.stateTimer,
                    warnMax: g.stateTimer,
                    activeTimer: 0.22,
                    damage: 18 + Math.floor(Math.random() * 4),
                    hitApplied: false,
                  }
                : {
                    kind: 'circle',
                    x: g.x + Math.cos(g.aimAngle) * 42,
                    y: g.y + Math.sin(g.aimAngle) * 42,
                    r: 82,
                    warnTimer: g.stateTimer,
                    warnMax: g.stateTimer,
                    activeTimer: 0.22,
                    damage: 18 + Math.floor(Math.random() * 4),
                    hitApplied: false,
                  }
            );
          } else if (dist > 34) {
            let steerX = dx;
            let steerY = dy;
            // Spread guardians out around the target in distinct arcs so they never clump into one ball
            if (dist < 220 && dist > triggerRange) {
              const angFromTarget = Math.atan2(g.y - targetEntity.y, g.x - targetEntity.x);
              const flankTx = targetEntity.x + Math.cos(angFromTarget + g.flankAngle) * 72;
              const flankTy = targetEntity.y + Math.sin(angFromTarget + g.flankAngle) * 72;
              steerX = flankTx - g.x;
              steerY = flankTy - g.y;
            }
            const steerDist = Math.hypot(steerX, steerY) || 1;
            let speed = chaseSpeed;
            if (targetType === 'redshirt' && this.phaseIndex === 1) {
              const fatAt = extraFatigueAt[targetEntity.id] ?? 3.5;
              speed = this.phaseTimer >= fatAt ? chaseSpeed * 1.45 : chaseSpeed * 1.05;
            } else if (targetType === 'core_ally') {
              speed = chaseSpeed * 0.92;
            }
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
            if (targetType === 'redshirt' && !targetEntity.fallen) {
              const fatAt = extraFatigueAt[targetEntity.id] ?? 3.5;
              if (this.phaseIndex === 1 && this.phaseTimer >= fatAt && Math.hypot(targetEntity.x - g.x, targetEntity.y - g.y) <= 130) {
                allyTeam?.strikeAllyDown(targetEntity, vfx);
                callbacks.onGuardianSlashImpact?.(targetEntity.x, targetEntity.y);
              } else {
                vfx?.spawnPixelSparks(ix, iy, '#94a3b8', 8, 1.0);
                callbacks.onGuardianSlashImpact?.(ix, iy);
              }
            } else if (targetType === 'core_ally') {
              if (this.phaseIndex === 1 && targetEntity.role === 'leader' && !targetEntity.injured && this.phaseTimer >= 3.0) {
                allyTeam?.triggerSongInjury(vfx);
              }
              callbacks.onGuardianSlashImpact?.(ix, iy);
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
            g.cooldown = this.phaseIndex === 0 ? 0.95 : 0.72;
          }
        }
      }

      // 3-pass anti-clumping separation between guardians (minSep = 118px)
      const minSep = 118;
      for (let pass = 0; pass < 3; pass++) {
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

      // Clamp guardians inside hall boundaries and clear of closed stone door
      for (const g of this.guardians) {
        this.dungeon.resolveCollision(g);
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

    if (this.phaseIndex === 0 && this.phaseTimer >= 6.5) {
      callbacks.onObjectiveComplete?.('obj_survive_beam');
      this.phaseIndex = 1;
      this.phaseTimer = 0;
    } else if (this.phaseIndex === 1) {
      const redshirts = (allyTeam?.redshirts || []).filter((r) => !r.hidden);
      if (this.phaseTimer >= 10.2) {
        for (const r of redshirts) {
          if (!r.fallen) {
            allyTeam?.strikeAllyDown(r, vfx);
            callbacks.onGuardianSlashImpact?.(r.x, r.y);
          }
        }
      }
      const allExtrasFallen = redshirts.length === 0 || redshirts.every((r) => r.fallen);
      if ((allExtrasFallen && this.phaseTimer >= 8.2) || this.phaseTimer >= 11.2) {
        callbacks.onObjectiveComplete?.('obj_survive_statues');
        this.phaseIndex = 2;
        this.phaseTimer = 0;
        this.hazards = [];
        for (const g of this.guardians) {
          g.state = 'chase';
          g.stateTimer = 0;
          g.lungeX = 0;
          g.lungeY = 0;
        }
        if (callbacks.onPhase3AltarEscapeStart) {
          this.phase3EscapePaused = true;
          callbacks.onPhase3AltarEscapeStart();
        } else {
          this.resumePhase3FinalStand(callbacks);
        }
      }
    } else if (this.phaseIndex === 2 && !this.phase3EscapePaused && !this.scriptedTriggered) {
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

  resumePhase3FinalStand(callbacks = {}) {
    if (!this.active) return;
    this.phase3EscapePaused = false;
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

/**
 * Boss 2 (Chapter 3 — Hapjeong Subway): Kasaka, Swamp Sovereign
 * Colossal 24-segment physical Follow-the-Leader Serpent Chain:
 *   - Head (index 0): kasaka_head.png (slither) <-> kasaka_head_open.png (lunge, spit, slam roar)
 *   - Body (index 1..22): kasaka_body_seg.png — tightly overlapping muscular scale rings (taper 0.9 -> 1.1 -> 0.45)
 *   - Tail (index 23): kasaka_tail.png — spiked tail tip with anti-upside-down flip
 *   - Heavy shadows (0.55), purple-magenta eye radial glow, venom mist, proximity micro-shake & anti-corner steering
 *   - Multi-segment hitbox (+20% bonus on Head) & tail-to-head chain explosion on defeat
 */
const KASAKA_SEGMENT_SPRITES = {
  head: './assets/sprites/kasaka_head.png?v=11',
  headOpen: './assets/sprites/kasaka_head_open.png?v=11',
  body: './assets/sprites/kasaka_body_seg.png?v=11',
  tail: './assets/sprites/kasaka_tail.png?v=11',
};

const HEAD_EYE_NORM = { x: 0.7037, y: 0.4438 };

function normalizeAngleDiff(target, current) {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function makeWhiteFlashCanvas(img) {
  try {
    const c = document.createElement('canvas');
    c.width = img.naturalWidth || img.width;
    c.height = img.naturalHeight || img.height;
    const cctx = c.getContext('2d');
    cctx.imageSmoothingEnabled = false;
    cctx.drawImage(img, 0, 0);
    cctx.globalCompositeOperation = 'source-in';
    cctx.fillStyle = '#ffffff';
    cctx.fillRect(0, 0, c.width, c.height);
    return c;
  } catch {
    return null;
  }
}

export class KasakaBoss {
  constructor(bossData, map) {
    this.data = bossData;
    this.map = map;
    this.name = bossData?.name_vi || 'Kẻ Thống Trị Đầm Lầy — Rắn Lam Độc Kasaka';
    this.rank = bossData?.rank || 'C';
    this.maxHp = bossData?.stats?.hp ?? 650;
    this.hp = this.maxHp;
    this.prevHp = this.maxHp;

    this.x = map?.bossSpawnPoint?.x ?? 688;
    this.y = map?.bossSpawnPoint?.y ?? 420;
    this.radius = 52;
    this.wallRadius = 40;
    this.facing = 1;

    this.active = false;
    this.defeated = false;
    this.dissolving = false;
    this.dissolveTimer = 0;
    this.nextExplodeIdx = 23;
    this.explodeTickCd = 0;

    this.state = 'slither'; // 'slither' | 'lunge_windup' | 'lunge_strike' | 'spit_windup' | 'slam_windup' | 'slam_strike'
    this.stateTimer = 0;
    this.stateMaxTimer = 0;
    this.skillCooldown = 1.6;
    this.skillCycleIdx = 0;
    this.headAngle = Math.PI * 0.5;
    this.aimAngle = Math.PI * 0.5;
    this.headLift = 0;
    this.mouthOpenTimer = 0;
    this.spacingMul = 1;
    this.slamCenter = { x: this.x, y: this.y };
    this.slamStartAngle = 0;
    this.lungeHitApplied = false;
    this.slamHitApplied = false;
    this.hitFlash = 0;
    this.gatherCd = 0;
    this.splashCd = 0;
    this.slitherTime = 0;
    this.slitherDustCd = 0;
    this.slitherTrailCd = 0;
    this.venomMistCd = 0;
    this.proximityShakeCd = 0;
    this.paralyzeTimer = 0;
    this.bleedTimer = 0;
    this.bleedDps = 0;
    this.bleedTickCd = 0;

    this.segments = [];
    this.afterimages = [];
    this.projectiles = [];
    this.poisonPools = [];
    this.poolTickCd = 0;

    this.sprites = {};
    this.whiteSprites = {};
    for (const [key, url] of Object.entries(KASAKA_SEGMENT_SPRITES)) {
      const img = new Image();
      img.onload = () => {
        this.whiteSprites[key] = makeWhiteFlashCanvas(img);
      };
      img.src = url;
      this.sprites[key] = img;
    }

    this._initSegments(this.x, this.y);
  }

  _initSegments(spawnX, spawnY) {
    this.segments = [];
    const total = 24;
    for (let i = 0; i < total; i++) {
      let scale = 1.0;
      if (i === 1) scale = 0.9;
      else if (i === 2) scale = 0.98;
      else if (i === 3) scale = 1.05;
      else if (i >= 4 && i <= 8) scale = 1.1; // Thick muscular front 1/3 torso
      else if (i >= 9 && i <= 22) {
        scale = 1.1 - ((i - 8) / 14) * 0.65; // Smoothly tapers down to 0.45
      } else if (i === 23) {
        scale = 0.56;
      }

      // Tightly overlap (~38-44% of scaled segment width) to eliminate gaps/beads
      const spacing =
        i === 0
          ? 0
          : i === 1
            ? 50
            : i === 23
              ? 28
              : Math.round(46 * scale);
      const radius = i === 0 ? 52 : i === 23 ? 24 : Math.round(38 * scale);
      const sx = spawnX - i * 18;
      const sy = spawnY - 30 + Math.sin(i * 0.45) * 44;
      this.segments.push({
        x: Math.max(326, Math.min(1050, sx)),
        y: Math.max(298, Math.min(634, sy)),
        angle: 0,
        scale,
        spacing,
        radius,
        exploded: false,
      });
    }
    this.x = this.segments[0].x;
    this.y = this.segments[0].y;
    this.headAngle = 0.25;
    this._solveChain(1.0);
  }

  _clampSegment(seg) {
    seg.x = Math.max(326, Math.min(1050, seg.x));
    seg.y = Math.max(298, Math.min(634, seg.y));
  }

  _resolveHeadCollision(head) {
    const collider = { x: head.x, y: head.y, radius: this.wallRadius };
    this.map?.resolveCollision?.(collider);
    head.x = Math.max(334, Math.min(1042, collider.x));
    head.y = Math.max(304, Math.min(626, collider.y));
  }

  _solveChain(spacingMul = 1.0) {
    if (this.segments.length === 0) return;
    this.segments[0].angle = this.headAngle;
    for (let i = 1; i < this.segments.length; i++) {
      const prev = this.segments[i - 1];
      const curr = this.segments[i];
      const dx = prev.x - curr.x;
      const dy = prev.y - curr.y;
      const angle = Math.atan2(dy, dx);
      curr.angle = angle;
      const targetDist = curr.spacing * spacingMul;
      curr.x = prev.x - Math.cos(angle) * targetDist;
      curr.y = prev.y - Math.sin(angle) * targetDist;
      this._clampSegment(curr);
    }
    this.x = this.segments[0].x;
    this.y = this.segments[0].y;
    this.facing = Math.cos(this.headAngle) >= 0 ? 1 : -1;
  }

  isMouthOpen() {
    return (
      this.state === 'lunge_windup' ||
      this.state === 'lunge_strike' ||
      this.state === 'spit_windup' ||
      this.state === 'slam_windup' ||
      this.state === 'slam_strike' ||
      this.mouthOpenTimer > 0
    );
  }

  findHitSegment(px, py, attackRange, attackAngle = null, checkArc = false) {
    if (!this.active || this.dissolving || this.hp <= 0) return null;

    const testSegment = (i) => {
      const seg = this.segments[i];
      if (!seg || seg.exploded) return null;
      const dx = seg.x - px;
      const dy = seg.y - py;
      const dist = Math.hypot(dx, dy);
      if (dist > attackRange + seg.radius) return null;
      if (checkArc && attackAngle !== null) {
        const diff = Math.abs(normalizeAngleDiff(Math.atan2(dy, dx), attackAngle));
        if (diff > 1.65 && dist > seg.radius + 32) return null;
      }
      return { index: i, seg, isHead: i === 0, dist };
    };

    const headHit = testSegment(0);
    if (headHit) return headHit;

    let best = null;
    for (let i = 1; i < this.segments.length; i++) {
      const cand = testSegment(i);
      if (cand && (!best || cand.dist < best.dist)) {
        best = cand;
      }
    }
    return best;
  }

  start() {
    this.hp = this.maxHp;
    this.prevHp = this.maxHp;
    const spawnX = this.map?.bossSpawnPoint?.x ?? 688;
    const spawnY = this.map?.bossSpawnPoint?.y ?? 420;
    this.active = true;
    this.defeated = false;
    this.dissolving = false;
    this.dissolveTimer = 0;
    this.nextExplodeIdx = 23;
    this.explodeTickCd = 0;
    this.state = 'slither';
    this.stateTimer = 0;
    this.stateMaxTimer = 0;
    this.skillCooldown = 1.5;
    this.skillCycleIdx = 0;
    this.headLift = 0;
    this.mouthOpenTimer = 0;
    this.spacingMul = 1;
    this.gatherCd = 0;
    this.splashCd = 0;
    this.slitherTime = 0;
    this.slitherDustCd = 0;
    this.slitherTrailCd = 0;
    this.venomMistCd = 0;
    this.proximityShakeCd = 0;
    this.paralyzeTimer = 0;
    this.bleedTimer = 0;
    this.bleedDps = 0;
    this.bleedTickCd = 0;
    this.afterimages = [];
    this.projectiles = [];
    this.poisonPools = [];
    this.hitFlash = 0;
    this._initSegments(spawnX, spawnY);
  }

  stop() {
    this.active = false;
    this.afterimages = [];
    this.projectiles = [];
    this.poisonPools = [];
  }

  getPhaseLabel() {
    return this.hp <= this.maxHp * 0.55
      ? 'Phase 2: Venomous Frenzy'
      : 'Phase 1: Swamp Sovereign';
  }

  update(dt, player, vfx, callbacks = {}) {
    if (!this.active) return;

    if (this.hp < this.prevHp) {
      this.hitFlash = 0.16;
      this.prevHp = this.hp;
    }
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.mouthOpenTimer > 0) this.mouthOpenTimer = Math.max(0, this.mouthOpenTimer - dt);
    if (this.paralyzeTimer > 0) {
      this.paralyzeTimer = Math.max(0, this.paralyzeTimer - dt);
      if (Math.random() < 0.25) {
        const s = this.segments[Math.floor(Math.random() * 8)] || this;
        vfx?.spawnPixelSparks(s.x, s.y - 14, '#5eead4', 2, 0.7);
      }
    }
    if (this.bleedTimer > 0 && !this.dissolving && this.hp > 0) {
      this.bleedTimer = Math.max(0, this.bleedTimer - dt);
      this.bleedTickCd -= dt;
      if (this.bleedTickCd <= 0) {
        this.bleedTickCd = 0.6;
        const bleedDmg = Math.max(1, Math.round((this.bleedDps || 8) * 0.6));
        this.hp = Math.max(0, this.hp - bleedDmg);
        this.hitFlash = Math.max(this.hitFlash, 0.08);
        const h = this.segments[0] || this;
        vfx?.spawnVenomHitParticles(h.x, h.y - 16, 4);
        vfx?.spawnFloatingText(h.x, h.y - 42, `-${bleedDmg} Độc`, '#2dd4bf', 12);
      }
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].alpha -= dt * 3.4;
      if (this.afterimages[i].alpha <= 0) this.afterimages.splice(i, 1);
    }

    // Sequential tail-to-head chain explosion on defeat (23 -> 0)
    if (this.dissolving) {
      this.dissolveTimer += dt;
      this.explodeTickCd -= dt;
      if (this.explodeTickCd <= 0 && this.nextExplodeIdx >= 0) {
        this.explodeTickCd = 0.065;
        const idx = this.nextExplodeIdx;
        this.nextExplodeIdx -= 1;
        const seg = this.segments[idx];
        if (seg) {
          seg.exploded = true;
          const isHead = idx === 0;
          vfx?.spawnPixelExplosion(seg.x, seg.y - 10, isHead ? 96 : 48, '#38bdf8', '#a855f7');
          vfx?.spawnPixelSparks(seg.x, seg.y - 10, '#c084fc', isHead ? 26 : 10, isHead ? 1.55 : 1.05);
          if (isHead) {
            vfx?.playFx('dark_explosion', seg.x, seg.y - 12, { scale: 1.7 });
            vfx?.spawnPixelShockwave(seg.x, seg.y, 195, '#38bdf8', '#a855f7');
          }
          callbacks.onShake?.(isHead ? 19 : 5.5, isHead ? 0.5 : 0.14);
        }
      }
      if (this.nextExplodeIdx < 0 && this.explodeTickCd <= -0.18) {
        this.x = this.segments[0].x;
        this.y = this.segments[0].y;
        this.dissolving = false;
        this.active = false;
        this.defeated = true;
        this.projectiles = [];
        this.poisonPools = [];
        callbacks.onVictory?.();
      }
      return;
    }

    if (this.hp <= 0) {
      this.dissolving = true;
      this.dissolveTimer = 0;
      this.nextExplodeIdx = this.segments.length - 1;
      this.explodeTickCd = 0;
      this.afterimages = [];
      return;
    }

    const enraged = this.hp <= this.maxHp * 0.55;
    const head = this.segments[0];
    const dx = player.x - head.x;
    const dy = player.y - head.y;
    const dist = Math.hypot(dx, dy);

    // Continuous venom vapor/droplets around Kasaka's jaws
    this.venomMistCd -= dt;
    if (this.venomMistCd <= 0) {
      this.venomMistCd = this.isMouthOpen() ? 0.065 : 0.13;
      const jawX = head.x + Math.cos(this.headAngle) * 58;
      const jawY = head.y + Math.sin(this.headAngle) * 58 - this.headLift + 6;
      vfx?.spawnVenomMist(jawX, jawY, this.isMouthOpen() ? 3 : 2);
    }

    // Update venom projectiles & 3.5s bubbling poison pools
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;

      const hitPlayer = Math.hypot(player.x - pr.x, player.y - pr.y) <= player.radius + pr.r;
      if (hitPlayer) {
        if (player.takeDamage(16, 0, false)) {
          vfx?.spawnFloatingText(player.x, player.y - 30, '-16', '#a855f7');
        }
      }
      if (hitPlayer || pr.life <= 0) {
        const px = Math.max(316, Math.min(1060, pr.x));
        const py = Math.max(296, Math.min(638, pr.y));
        this.poisonPools.push({
          x: px,
          y: py,
          r: 46,
          life: 3.5,
          maxLife: 3.5,
        });
        vfx?.playFx('acid_splash', px, py - 4, { scale: 1.05 });
        vfx?.playFx('toxic_puddle', px, py, { scale: 0.9, duration: 3.5, layer: 'floor' });
        vfx?.spawnPixelSparks(pr.x, pr.y, '#84cc16', 8, 0.9);
        this.projectiles.splice(i, 1);
      }
    }

    if (this.poolTickCd > 0) this.poolTickCd -= dt;
    let poolHurt = false;
    for (let i = this.poisonPools.length - 1; i >= 0; i--) {
      const pl = this.poisonPools[i];
      pl.life -= dt;
      if (pl.life <= 0) {
        this.poisonPools.splice(i, 1);
        continue;
      }
      if (this.poolTickCd <= 0 && Math.hypot(player.x - pl.x, player.y - pl.y) <= pl.r + player.radius * 0.5) {
        poolHurt = true;
      }
    }
    if (poolHurt) {
      this.poolTickCd = 0.65;
      if (player.takeDamage(8, 0, false)) {
        vfx?.spawnFloatingText(player.x, player.y - 30, '-8 Độc', '#4ade80');
      }
    }

    const paralyzeMul = this.paralyzeTimer > 0 ? 0.55 : 1;

    if (this.state === 'slither') {
      this.headLift = Math.max(0, this.headLift - dt * 28);
      this.spacingMul += (1.0 - this.spacingMul) * Math.min(1, dt * 8);
      this.slitherTime += dt * paralyzeMul;

      // Steer toward player with anti-wall / anti-corner-pillar avoidance inside concrete island
      let targetAngle = Math.atan2(dy, dx);
      if (head.x < 400 || head.x > 976 || head.y < 368 || head.y > 572) {
        const toCenter = Math.atan2(465 - head.y, 688 - head.x);
        targetAngle += normalizeAngleDiff(toCenter, targetAngle) * 0.68;
      }

      const turnRate = (enraged ? 4.0 : 3.2) * paralyzeMul;
      const diff = normalizeAngleDiff(targetAngle, this.headAngle);
      this.headAngle += Math.max(-turnRate * dt, Math.min(turnRate * dt, diff));

      const slitherFreq = enraged ? 5.6 : 4.4;
      const slitherForce = enraged ? 105 : 82;
      const forwardSpd = (dist > 125 ? (enraged ? 182 : 150) : (enraged ? 124 : 102)) * paralyzeMul;
      const perpAngle = this.headAngle + Math.PI * 0.5;
      const lateralSpd = Math.sin(this.slitherTime * slitherFreq) * slitherForce * paralyzeMul;

      const vx = Math.cos(this.headAngle) * forwardSpd + Math.cos(perpAngle) * lateralSpd;
      const vy = Math.sin(this.headAngle) * forwardSpd + Math.sin(perpAngle) * lateralSpd;

      head.x += vx * dt;
      this._resolveHeadCollision(head);
      head.y += vy * dt;
      this._resolveHeadCollision(head);

      this._solveChain(this.spacingMul);

      // Heavy belly concrete dust, damp slither trails & proximity micro-shake
      this.slitherTrailCd -= dt;
      if (this.slitherTrailCd <= 0) {
        this.slitherTrailCd = 0.13;
        const midA = this.segments[6];
        const midB = this.segments[13];
        if (midA) vfx?.spawnSlitherTrail(midA.x, midA.y + 10, 74, midA.angle);
        if (midB) vfx?.spawnSlitherTrail(midB.x, midB.y + 10, 56, midB.angle);
      }
      this.slitherDustCd -= dt;
      if (this.slitherDustCd <= 0) {
        this.slitherDustCd = 0.14;
        for (const idx of [5, 11, 17]) {
          const sg = this.segments[idx];
          if (sg) vfx?.spawnSlitherDust(sg.x, sg.y + 10, sg.angle);
        }
      }
      this.proximityShakeCd -= dt;
      if (dist < 220 && this.proximityShakeCd <= 0) {
        this.proximityShakeCd = 0.18;
        callbacks.onShake?.(1.6, 0.12);
      }

      this.splashCd -= dt;
      if (this.splashCd <= 0 && this.map?.isNearWaterSplash?.(head.x, head.y)) {
        this.splashCd = 0.35;
        vfx?.spawnWaterSplash(head.x, head.y + 10, 5);
      }

      this.skillCooldown -= dt;
      if (this.skillCooldown <= 0) {
        const skills = ['lunge', 'spit', 'slam'];
        const nextSkill =
          (dist <= 185 || enraged) && Math.random() < 0.45
            ? 'slam'
            : skills[this.skillCycleIdx % 3];
        this.skillCycleIdx += 1;
        this.aimAngle = Math.atan2(dy, dx);

        if (nextSkill === 'lunge') {
          this.state = 'lunge_windup';
          this.stateMaxTimer = 0.5;
          this.stateTimer = 0.5;
          this.lungeHitApplied = false;
        } else if (nextSkill === 'spit') {
          this.state = 'spit_windup';
          this.stateMaxTimer = 0.55;
          this.stateTimer = 0.55;
          this.gatherCd = 0.05;
        } else {
          this.state = 'slam_windup';
          this.stateMaxTimer = 0.6;
          this.stateTimer = 0.6;
          this.slamHitApplied = false;
          this.slamCenter = { x: head.x, y: head.y };
          this.slamStartAngle = this.headAngle;
        }
      }
    } else if (this.state === 'lunge_windup') {
      this.stateTimer -= dt;
      this.aimAngle = Math.atan2(dy, dx);
      this.headAngle += normalizeAngleDiff(this.aimAngle, this.headAngle) * Math.min(1, dt * 10);
      const p = 1 - Math.max(0, this.stateTimer / (this.stateMaxTimer || 0.5));
      this.spacingMul = 1.0 - p * 0.32;
      this._solveChain(this.spacingMul);

      if (this.stateTimer <= 0) {
        this.state = 'lunge_strike';
        this.stateTimer = 0.25;
        this.spacingMul = 1.04;
        this.lungeHitApplied = false;
        callbacks.onShake?.(10, 0.25);
      }
    } else if (this.state === 'lunge_strike') {
      this.stateTimer -= dt;
      this.headAngle = this.aimAngle;
      const spd = 760;
      const subDt = dt / 3;
      const vx = Math.cos(this.aimAngle) * spd;
      const vy = Math.sin(this.aimAngle) * spd;
      for (let s = 0; s < 3; s++) {
        head.x += vx * subDt;
        this._resolveHeadCollision(head);
        head.y += vy * subDt;
        this._resolveHeadCollision(head);
        this._solveChain(1.0);
      }

      if (Math.random() < 0.7) {
        vfx?.spawnSlitherDust(head.x, head.y + 12, this.headAngle);
      }

      this.afterimages.push({
        alpha: 0.62,
        segs: this.segments.map((sg) => ({ x: sg.x, y: sg.y, angle: sg.angle, scale: sg.scale })),
      });
      if (this.afterimages.length > 3) this.afterimages.shift();

      if (!this.lungeHitApplied && Math.hypot(player.x - head.x, player.y - head.y) <= head.radius + player.radius + 26) {
        this.lungeHitApplied = true;
        const snoutX = head.x + Math.cos(this.headAngle) * 56;
        const snoutY = head.y + Math.sin(this.headAngle) * 56;
        vfx?.spawnFangBite(snoutX, snoutY - 8, this.aimAngle, '#38bdf8');
        callbacks.onShake?.(12, 0.28);
        if (player.takeDamage(26, 0, false)) {
          vfx?.spawnFloatingText(player.x, player.y - 32, '-26', '#ef4444', 15);
        }
      }

      if (this.stateTimer <= 0) {
        this.state = 'slither';
        this.spacingMul = 1.0;
        this.skillCooldown = enraged ? 1.2 : 1.65;
      }
    } else if (this.state === 'spit_windup') {
      this.stateTimer -= dt;
      this.slitherTime += dt * 0.6;
      this.aimAngle = Math.atan2(dy, dx);
      this.headAngle += normalizeAngleDiff(this.aimAngle, this.headAngle) * Math.min(1, dt * 11);
      this.headLift = Math.min(12, this.headLift + dt * 32);

      for (let i = 4; i < this.segments.length; i++) {
        const sg = this.segments[i];
        sg.x += Math.sin(this.slitherTime * 4 + i * 0.5) * 14 * dt;
        sg.y += Math.cos(this.slitherTime * 4 + i * 0.5) * 10 * dt;
      }
      this._solveChain(1.0);

      this.gatherCd -= dt;
      if (this.gatherCd <= 0) {
        this.gatherCd = 0.085;
        const mouthX = head.x + Math.cos(this.headAngle) * 62;
        const mouthY = head.y + Math.sin(this.headAngle) * 62 - this.headLift;
        vfx?.spawnVenomGather(mouthX, mouthY, 5);
      }

      if (this.stateTimer <= 0) {
        const mouthX = head.x + Math.cos(this.headAngle) * 62;
        const mouthY = head.y + Math.sin(this.headAngle) * 62 - this.headLift;
        const speed = enraged ? 370 : 335;
        for (const off of [-0.42, -0.21, 0, 0.21, 0.42]) {
          const ang = this.aimAngle + off;
          this.projectiles.push({
            x: mouthX,
            y: mouthY,
            vx: Math.cos(ang) * speed,
            vy: Math.sin(ang) * speed,
            r: 10,
            life: 1.5,
          });
        }
        vfx?.playFx('acid_splash', mouthX, mouthY, { angle: this.aimAngle, scale: 1.15 });
        vfx?.spawnPixelSparks(mouthX, mouthY, '#a855f7', 12, 1.15);
        this.mouthOpenTimer = 0.28;
        this.state = 'slither';
        this.skillCooldown = enraged ? 1.35 : 1.8;
      }
    } else if (this.state === 'slam_windup') {
      this.stateTimer -= dt;
      const progress = 1 - Math.max(0, this.stateTimer / (this.stateMaxTimer || 0.6));
      this.slitherTime += dt * 2;
      for (let i = 0; i < this.segments.length; i++) {
        const sg = this.segments[i];
        const ang = this.slamStartAngle + i * 0.34 + progress * 2.3;
        const rCoil = (22 + i * 4.8) * (1 - progress * 0.25);
        const tx = this.slamCenter.x + Math.cos(ang) * rCoil;
        const ty = this.slamCenter.y + Math.sin(ang) * rCoil * 0.72;
        sg.x += (tx - sg.x) * Math.min(1, dt * 10);
        sg.y += (ty - sg.y) * Math.min(1, dt * 10);
        this._clampSegment(sg);
      }
      this._solveChain(0.76);
      this.headAngle += dt * 4.5;

      if (this.stateTimer <= 0) {
        this.state = 'slam_strike';
        this.stateMaxTimer = 0.34;
        this.stateTimer = 0.34;
        vfx?.playFx('ground_pound', head.x, head.y + 8, { scale: 1.55 });
        vfx?.playFx('ground_slam', head.x, head.y + 8, { scale: 1.45, layer: 'floor' });
        vfx?.spawnTailWhipArc(head.x, head.y, this.headAngle - 0.5, 192);
        vfx?.spawnPixelShockwave(head.x, head.y, 198, '#38bdf8', '#a855f7');
        vfx?.spawnGravityDebris(head.x, head.y, ['#64748b', '#94a3b8', '#38bdf8', '#bae6fd'], 26);
        callbacks.onShake?.(18, 0.48);

        if (!this.slamHitApplied) {
          this.slamHitApplied = true;
          if (Math.hypot(player.x - head.x, player.y - head.y) <= 180 + player.radius * 0.5) {
            if (player.takeDamage(30, 0, false)) {
              vfx?.spawnFloatingText(player.x, player.y - 34, '-30', '#ef4444', 16);
            }
          }
        }
      }
    } else if (this.state === 'slam_strike') {
      this.stateTimer -= dt;
      const whipSpin = dt * 16;
      for (let i = 10; i < this.segments.length; i++) {
        const sg = this.segments[i];
        const rx = sg.x - head.x;
        const ry = sg.y - head.y;
        const r = Math.max(58 + i * 5, Math.hypot(rx, ry));
        const nextA = Math.atan2(ry, rx) + whipSpin;
        sg.x = head.x + Math.cos(nextA) * r;
        sg.y = head.y + Math.sin(nextA) * r * 0.78;
        this._clampSegment(sg);
      }
      this._solveChain(1.0);

      if (this.stateTimer <= 0) {
        this.state = 'slither';
        this.spacingMul = 1.0;
        this.skillCooldown = enraged ? 1.35 : 1.8;
      }
    }
  }

  renderFloorTelegraphs(ctx, camera, time = 0) {
    if (!this.active) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const ox = -Math.round(camera.x);
    const oy = -Math.round(camera.y);
    const blink = Math.floor(performance.now() / 100) % 2 === 0;
    const head = this.segments[0] || this;

    // 3.5s Bubbling Purple-Green Pixel Poison Pools
    for (const pl of this.poisonPools) {
      const alpha = Math.min(1, pl.life / 0.6) * 0.85;
      const cx = Math.round(ox + pl.x);
      const cy = Math.round(oy + pl.y);
      ctx.save();
      ctx.globalAlpha = alpha;
      for (let dy = -22; dy <= 22; dy += 6) {
        for (let dx = -44; dx <= 44; dx += 6) {
          if ((dx * dx) / (44 * 44) + (dy * dy) / (22 * 22) > 1) continue;
          ctx.fillStyle = ((dx + dy) & 4) === 0 ? '#6b21a8' : '#15803d';
          ctx.fillRect(cx + dx, cy + dy, 6, 6);
        }
      }
      for (let b = 0; b < 4; b++) {
        const bx = cx - 20 + b * 14;
        const by = cy - Math.round((time * 24 + b * 7) % 16);
        ctx.fillStyle = b % 2 === 0 ? '#a3e635' : '#c084fc';
        ctx.fillRect(bx, by, 4, 4);
      }
      ctx.restore();
    }

    // Venom Lunge jagged pixel lane ahead of Head
    if (this.state === 'lunge_windup') {
      const sx = ox + Math.round(head.x);
      const sy = oy + Math.round(head.y);
      const cosA = Math.cos(this.aimAngle);
      const sinA = Math.sin(this.aimAngle);
      const perpX = -sinA;
      const perpY = cosA;
      for (let d = 32; d <= 265; d += 8) {
        for (const lat of [-22, -10, 0, 10, 22]) {
          const px = Math.round((sx + cosA * d + perpX * lat) / 4) * 4;
          const py = Math.round((sy + sinA * d + perpY * lat) / 4) * 4;
          ctx.fillStyle = Math.abs(lat) === 22
            ? blink ? '#fecaca' : '#ef4444'
            : 'rgba(220, 38, 38, 0.34)';
          ctx.fillRect(px - 2, py - 2, 4, 4);
        }
      }
    }

    // Tail Slam pixel-hatched circle telegraph
    if (this.state === 'slam_windup') {
      const cx = ox + Math.round(head.x);
      const cy = oy + Math.round(head.y);
      const rMax = 180;
      const progress = 1 - this.stateTimer / (this.stateMaxTimer || 0.6);
      const rProg = rMax * progress;
      const step = 8;
      for (let dy = -rMax; dy <= rMax; dy += step) {
        for (let dx = -rMax; dx <= rMax; dx += step) {
          const d = Math.hypot(dx, dy);
          if (d > rMax) continue;
          const px = Math.round((cx + dx) / step) * step;
          const py = Math.round((cy + dy) / step) * step;
          const isHatch = ((Math.floor(px / step) + Math.floor(py / step)) & 1) === 0;
          if (d <= rProg) {
            ctx.fillStyle = isHatch ? 'rgba(239, 68, 68, 0.42)' : 'rgba(220, 38, 38, 0.18)';
            ctx.fillRect(px, py, step, step);
          } else if (isHatch) {
            ctx.fillStyle = blink ? 'rgba(220, 38, 38, 0.28)' : 'rgba(185, 28, 28, 0.14)';
            ctx.fillRect(px, py, step, step);
          }
        }
      }
      ctx.fillStyle = blink ? '#fecaca' : '#ef4444';
      for (let i = 0; i < 42; i++) {
        const a = (i / 42) * Math.PI * 2;
        const px = Math.round((cx + Math.cos(a) * rMax) / 4) * 4;
        const py = Math.round((cy + Math.sin(a) * rMax) / 4) * 4;
        ctx.fillRect(px - 2, py - 2, 4, 4);
      }
    }

    // Pixel Venom Orbs in flight
    for (const pr of this.projectiles) {
      const bx = ox + Math.round(pr.x / 4) * 4;
      const by = oy + Math.round(pr.y / 4) * 4;
      ctx.fillStyle = '#9333ea';
      ctx.fillRect(bx - 6, by - 6, 12, 12);
      ctx.fillStyle = '#a3e635';
      ctx.fillRect(bx - 4, by - 4, 8, 8);
    }

    ctx.restore();
  }

  _getSegmentDrawDims(key, scale) {
    const img = this.sprites[key];
    if (!img || !img.complete || img.naturalHeight <= 0) return null;
    const aspect = img.naturalWidth / img.naturalHeight;
    const baseH = key === 'head' || key === 'headOpen' ? 164 : key === 'tail' ? 78 : 70;
    const drawH = Math.round(baseH * scale);
    const drawW = Math.round(drawH * aspect);
    return { img, drawW, drawH };
  }

  _drawSegmentSprite(ctx, sx, sy, key, angle, scale, flashWhite = false, eyeGlowIntensity = 0) {
    const dims = this._getSegmentDrawDims(key, scale);
    if (!dims) return;
    const { img, drawW, drawH } = dims;
    const isHead = key === 'head' || key === 'headOpen';
    const anchorX = isHead ? 0.36 : key === 'tail' ? 0.82 : 0.5;
    const anchorY = isHead ? 0.48 : key === 'tail' ? 0.54 : 0.5;
    const ox = -Math.round(drawW * anchorX);
    const oy = -Math.round(drawH * anchorY);

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(angle);
    if (Math.cos(angle) < 0) {
      ctx.scale(1, -1); // Keep eyes, horns, fangs, and dorsal spines facing upward
    }
    ctx.drawImage(img, ox, oy, drawW, drawH);

    // Purple-magenta radial eye glow on Head
    if (isHead && eyeGlowIntensity > 0) {
      const ex = ox + Math.round(drawW * HEAD_EYE_NORM.x);
      const ey = oy + Math.round(drawH * HEAD_EYE_NORM.y);
      const glowR = Math.round(22 + eyeGlowIntensity * 18);
      const grad = ctx.createRadialGradient(ex, ey, 2, ex, ey, glowR);
      grad.addColorStop(0, `rgba(240, 171, 252, ${Math.min(1, 0.55 + eyeGlowIntensity * 0.45)})`);
      grad.addColorStop(0.45, `rgba(217, 70, 239, ${0.42 + eyeGlowIntensity * 0.35})`);
      grad.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ex, ey, glowR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (flashWhite && this.whiteSprites[key]) {
      ctx.globalAlpha *= 0.85;
      ctx.drawImage(this.whiteSprites[key], ox, oy, drawW, drawH);
    }
    ctx.restore();
  }

  getYSortRenderables() {
    if (!this.active) return [];
    const head = this.segments[0] || this;
    return [
      {
        baseY: head.y + 34,
        draw: (ctx, camera, time) => {
          const prevSmooth = ctx.imageSmoothingEnabled;
          ctx.imageSmoothingEnabled = false;
          const flashOn = this.hitFlash > 0 && !this.dissolving;
          const headKey = this.isMouthOpen() ? 'headOpen' : 'head';
          const lastIdx = this.segments.length - 1;

          // 1. Heavy dark elliptical ground shadows (alpha ~0.55) wider than each segment
          for (let i = lastIdx; i >= 0; i--) {
            const sg = this.segments[i];
            if (sg.exploded) continue;
            const key = i === 0 ? headKey : i === lastIdx ? 'tail' : 'body';
            const dims = this._getSegmentDrawDims(key, sg.scale);
            const sx = Math.round(sg.x - camera.x);
            const sy = Math.round(sg.y - camera.y) + (i === 0 ? 28 : 20);
            const rw = dims ? Math.round(dims.drawW * (i === 0 ? 0.38 : 0.46)) : Math.round(52 * sg.scale);
            const rh = dims ? Math.round(dims.drawH * (i === 0 ? 0.22 : 0.36)) : Math.round(24 * sg.scale);
            ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
            ctx.beginPath();
            ctx.ellipse(sx, sy, rw, rh, 0, 0, Math.PI * 2);
            ctx.fill();
          }

          // 2. Cyan-blue full-chain afterimages during Venom Lunge
          for (const ghost of this.afterimages) {
            ctx.save();
            ctx.globalAlpha = ghost.alpha * 0.34;
            for (let i = ghost.segs.length - 1; i >= 0; i--) {
              const gsg = ghost.segs[i];
              const key = i === 0 ? 'headOpen' : i === ghost.segs.length - 1 ? 'tail' : 'body';
              this._drawSegmentSprite(
                ctx,
                Math.round(gsg.x - camera.x),
                Math.round(gsg.y - camera.y),
                key,
                gsg.angle,
                gsg.scale,
                false,
                0
              );
            }
            ctx.restore();
          }

          // 3. Draw in REVERSE order: Tail (23) -> Body (22..1) -> Head (0)
          const vibX = this.state.endsWith('_windup') && !this.dissolving ? Math.round(Math.sin(time * 46) * 2) : 0;
          const eyeGlow = this.dissolving
            ? 0
            : this.state.endsWith('_windup') || this.state === 'lunge_strike'
              ? 0.95 + Math.sin(time * 20) * 0.2
              : 0.42 + Math.sin(time * 4.5) * 0.12;

          for (let i = lastIdx; i >= 0; i--) {
            const sg = this.segments[i];
            if (sg.exploded) continue;
            const key = i === 0 ? headKey : i === lastIdx ? 'tail' : 'body';
            const sx = Math.round(sg.x - camera.x) + (i === 0 ? vibX : 0);
            const sy = Math.round(sg.y - camera.y) - (i === 0 ? Math.round(this.headLift) : 0);
            this._drawSegmentSprite(ctx, sx, sy, key, sg.angle, sg.scale, flashOn, i === 0 ? eyeGlow : 0);
          }

          ctx.imageSmoothingEnabled = prevSmooth;
        },
      },
    ];
  }
}

/**
 * Chapter 4 Boss — Giant Venom Spider (boss_giant_spider) using 3 bottom-center
 * synchronized pixel sprites (spider_boss_idle, spider_boss_slam, spider_boss_spit),
 * parabolic Leap Crush with ground shadow separation, Twin Foreleg Cleave,
 * Sticky Web Slow (3 web + 3 acid bolts -> toxic puddles), and <55% HP Summon.
 */
const SPIDER_BOSS_URLS = {
  idle: './assets/sprites/spider_boss_idle.png?v=4',
  slam: './assets/sprites/spider_boss_slam.png?v=4',
  spit: './assets/sprites/spider_boss_spit.png?v=4',
};
let spiderBossCache = null;

function getSpiderBossSprites() {
  if (spiderBossCache) return spiderBossCache;
  spiderBossCache = {};
  for (const [k, url] of Object.entries(SPIDER_BOSS_URLS)) {
    const img = new Image();
    img.src = url;
    spiderBossCache[k] = img;
  }
  return spiderBossCache;
}

export class SpiderBoss {
  constructor(bossData, dungeonMap) {
    this.data = bossData;
    this.dungeon = dungeonMap;
    this.name = bossData?.name_vi || 'Kẻ Canh Giữ Hang Tinh Thể — Nhện Độc Khổng Lồ';
    this.rank = bossData?.rank || 'C';
    this.maxHp = bossData?.stats?.hp ?? 1250;
    this.hp = this.maxHp;
    this.prevHp = this.maxHp;
    this.damage = bossData?.stats?.attack ?? 28;
    this.expReward = bossData?.rewards?.exp ?? 550;

    this.x = dungeonMap?.bossSpawnPoint?.x ?? 688;
    this.y = dungeonMap?.bossSpawnPoint?.y ?? 315;
    this.radius = 68;
    this.drawHeight = 204; // ~3.8x Jin-Woo
    this.moveSpeed = 122;
    this.facing = 1;

    this.active = false;
    this.sleeping = true;
    this.defeated = false;
    this.dissolving = false;
    this.dissolveTimer = 0;

    this.state = 'sleep'; // 'sleep' | 'chase' | 'leap_windup' | 'leap_air' | 'cleave_windup' | 'cleave_dash' | 'spit_windup' | 'recover'
    this.stateTimer = 0;
    this.attackCd = 1.1;
    this.attackIndex = 0;
    this.summonedWave = false;

    this.heightOffset = 0;
    this.leapStart = { x: this.x, y: this.y };
    this.leapTarget = { x: this.x, y: this.y };
    this.leapDuration = 0.72;
    this.leapElapsed = 0;

    this.cleaveChain = 0;
    this.cleaveAngle = 0;
    this.cleaveHit = false;

    this.crawlTime = 0;
    this.dustCd = 0;
    this.hitFlash = 0;
    this.paralyzeTimer = 0;
    this.bleedTimer = 0;
    this.bleedDps = 0;
    this.bleedTickCd = 0;

    this.projectiles = [];
    this.acidPools = [];
    this.afterimages = [];
  }

  reset(map = this.dungeon) {
    if (map) this.dungeon = map;
    this.x = this.dungeon?.bossSpawnPoint?.x ?? 688;
    this.y = this.dungeon?.bossSpawnPoint?.y ?? 315;
    this.hp = this.maxHp;
    this.prevHp = this.maxHp;
    this.active = false;
    this.sleeping = true;
    this.defeated = false;
    this.dissolving = false;
    this.dissolveTimer = 0;
    this.state = 'sleep';
    this.stateTimer = 0;
    this.attackCd = 1.1;
    this.attackIndex = 0;
    this.summonedWave = false;
    this.heightOffset = 0;
    this.hitFlash = 0;
    this.paralyzeTimer = 0;
    this.bleedTimer = 0;
    this.projectiles = [];
    this.acidPools = [];
    this.afterimages = [];
  }

  awaken() {
    this.sleeping = false;
    this.active = true;
    this.defeated = false;
    this.state = 'chase';
    this.attackCd = 0.85;
  }

  getPhaseLabel() {
    if (this.hp < this.maxHp * 0.55) {
      return 'Giai đoạn 2: Cuồng Nộ Hang Tinh Thể (Triệu hồi Nhện Con)';
    }
    return 'Giai đoạn 1: Quái Vật Canh Giữ Hang Tinh Thể';
  }

  update(dt, player, activeMap, vfx, sceneManager, callbacks = {}) {
    if (activeMap) this.dungeon = activeMap;
    if (!this.active && !this.sleeping) return;

    if (this.hp < this.prevHp) {
      this.hitFlash = 0.14;
      this.prevHp = this.hp;
    }
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.paralyzeTimer > 0) {
      this.paralyzeTimer = Math.max(0, this.paralyzeTimer - dt);
      if (Math.random() < 0.25) {
        vfx?.spawnPixelSparks(this.x + (Math.random() - 0.5) * 80, this.y - 40, '#5eead4', 2, 0.6);
      }
    }
    if (this.bleedTimer > 0 && this.hp > 0) {
      this.bleedTimer = Math.max(0, this.bleedTimer - dt);
      this.bleedTickCd -= dt;
      if (this.bleedTickCd <= 0) {
        this.bleedTickCd = 0.6;
        const bleedDmg = Math.max(2, Math.round((this.bleedDps || 8) * 0.6));
        this.hp = Math.max(0, this.hp - bleedDmg);
        vfx?.spawnVenomHitParticles(this.x, this.y - 36, 5);
        vfx?.spawnFloatingText(this.x, this.y - 95, `-${bleedDmg} Độc`, '#2dd4bf', 13);
      }
    }

    // Update projectiles (webs & acid)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      if (Math.hypot(player.x - pr.x, player.y - pr.y) <= player.radius + 16) {
        if (pr.kind === 'web') {
          player.applyWebSlow?.(1.5);
          vfx?.spawnFloatingText(player.x, player.y - 36, 'TRÓI TƠ (-65% Tốc) [Space]', '#f8fafc', 13);
          vfx?.spawnPixelSparks(player.x, player.y, '#e2e8f0', 8, 0.8);
          if (player.takeDamage(10, 0, false)) {
            callbacks.onPlayerHit?.(this);
          }
        } else {
          vfx?.playFx('acid_splash', pr.x, pr.y, { scale: 0.9 });
          this._spawnAcidPool(pr.x, pr.y, vfx);
          if (player.takeDamage(18, 0, false)) {
            vfx?.spawnFloatingText(player.x, player.y - 30, '-18 Axit', '#4ade80');
            callbacks.onPlayerHit?.(this);
          }
        }
        this.projectiles.splice(i, 1);
      } else if (pr.life <= 0) {
        if (pr.kind === 'acid') {
          vfx?.playFx('acid_splash', pr.x, pr.y, { scale: 0.78 });
          this._spawnAcidPool(pr.x, pr.y, vfx);
        }
        this.projectiles.splice(i, 1);
      }
    }

    // Update bubbling toxic puddles
    for (let i = this.acidPools.length - 1; i >= 0; i--) {
      const pool = this.acidPools[i];
      pool.life -= dt;
      pool.tickCd -= dt;
      if (pool.tickCd <= 0 && Math.hypot(player.x - pool.x, player.y - pool.y) <= pool.radius) {
        pool.tickCd = 0.55;
        if (player.takeDamage(9, 0, false)) {
          vfx?.spawnFloatingText(player.x, player.y - 28, '-9 Độc', '#4ade80', 12);
          callbacks.onPlayerHit?.(this);
        }
      }
      if (pool.life <= 0) this.acidPools.splice(i, 1);
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].alpha -= dt * 3.5;
      if (this.afterimages[i].alpha <= 0) this.afterimages.splice(i, 1);
    }

    if (this.sleeping) return;

    // Handle defeat dissolve
    if (this.hp <= 0 && !this.dissolving && !this.defeated) {
      this.dissolving = true;
      this.dissolveTimer = 1.15;
      this.projectiles = [];
      this.acidPools = [];
      vfx?.playFx('dark_explosion', this.x, this.y - 24, { scale: 1.5 });
      vfx?.playFx('plasma_explosion', this.x, this.y - 28, { scale: 1.35 });
      sceneManager?.triggerShake?.(16, 0.65);
      vfx?.spawnGravityDebris(this.x, this.y - 30, ['#a855f7', '#38bdf8', '#e0f2fe', '#c084fc'], 28);
      return;
    }

    if (this.dissolving) {
      this.dissolveTimer -= dt;
      if (this.dissolveTimer <= 0) {
        this.dissolving = false;
        this.defeated = true;
        this.active = false;
        callbacks.onDeath?.(this);
      }
      return;
    }

    if (!player) return;

    // Phase 2 (< 55% HP): Summon Spiderlings once
    if (!this.summonedWave && this.hp <= this.maxHp * 0.55) {
      this.summonedWave = true;
      vfx?.spawnFloatingText(this.x, this.y - 125, 'TRIỆU HỒI ĐÀN NHỆN!', '#c084fc', 16);
      vfx?.playFx('plasma_explosion', this.x, this.y - 30, { scale: 1.0 });
      callbacks.onSummonSpiders?.(this);
    }

    if (this.attackCd > 0) this.attackCd = Math.max(0, this.attackCd - dt);
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy);

    if (this.state === 'chase') {
      if (Math.abs(dx) > 6) this.facing = dx >= 0 ? 1 : -1;

      if (this.attackCd <= 0) {
        const moveChoice = this.attackIndex % 3;
        this.attackIndex += 1;
        if (moveChoice === 0) {
          // Skill 1: Parabolic Leap Crush
          this.state = 'leap_windup';
          this.stateTimer = 0.62;
          this.leapStart = { x: this.x, y: this.y };
          this.leapTarget = { x: player.x, y: player.y };
          // Clamp leap target softly within arena bounds
          this.leapTarget.x = Math.max(295, Math.min(1080, this.leapTarget.x));
          this.leapTarget.y = Math.max(185, Math.min(495, this.leapTarget.y));
        } else if (moveChoice === 1) {
          // Skill 2: Twin Foreleg Cleave
          this.state = 'cleave_windup';
          this.stateTimer = 0.48;
          this.cleaveChain = 2;
          this.cleaveAngle = Math.atan2(dy, dx);
          this.cleaveHit = false;
        } else {
          // Skill 3: Web + Acid Volley
          this.state = 'spit_windup';
          this.stateTimer = 0.55;
        }
        return;
      }

      const mul = this.paralyzeTimer > 0 ? 0.45 : 1;
      if (dist > 72) {
        this.x += (dx / (dist || 1)) * this.moveSpeed * mul * dt;
        activeMap?.resolveCollision?.(this);
        this.y += (dy / (dist || 1)) * this.moveSpeed * mul * dt;
        activeMap?.resolveCollision?.(this);
        this.crawlTime += dt;
        this.dustCd -= dt;
        if (this.dustCd <= 0) {
          this.dustCd = 0.16;
          vfx?.spawnGravityDebris(this.x + (Math.random() - 0.5) * 60, this.y + 4, ['#475569', '#64748b'], 3);
        }
      }
    } else if (this.state === 'leap_windup') {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this.state = 'leap_air';
        this.leapElapsed = 0;
        this.leapDuration = 0.68;
      }
    } else if (this.state === 'leap_air') {
      this.leapElapsed += dt;
      const t = Math.min(1, this.leapElapsed / this.leapDuration);
      this.x = this.leapStart.x + (this.leapTarget.x - this.leapStart.x) * t;
      this.y = this.leapStart.y + (this.leapTarget.y - this.leapStart.y) * t;
      this.heightOffset = Math.sin(t * Math.PI) * 165;
      if (t >= 1) {
        this.heightOffset = 0;
        activeMap?.resolveCollision?.(this);
        vfx?.playFx('ground_slam', this.x, this.y + 8, { scale: 1.55 });
        vfx?.spawnPixelShockwave(this.x, this.y + 4, 145, '#a855f7', '#38bdf8');
        sceneManager?.triggerShake?.(15, 0.42);
        if (Math.hypot(player.x - this.x, player.y - this.y) <= 135) {
          if (player.takeDamage(Math.round(this.damage * 1.15), 0, false)) {
            vfx?.spawnFloatingText(player.x, player.y - 34, `-${Math.round(this.damage * 1.15)} ĐẬP SÀN!`, '#ef4444', 16);
            callbacks.onPlayerHit?.(this);
          }
        }
        this.state = 'recover';
        this.stateTimer = 0.65;
        this.attackCd = 1.65;
      }
    } else if (this.state === 'cleave_windup') {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this.state = 'cleave_dash';
        this.stateTimer = 0.22;
        this.cleaveHit = false;
        this.cleaveAngle = Math.atan2(player.y - this.y, player.x - this.x);
      }
    } else if (this.state === 'cleave_dash') {
      this.stateTimer -= dt;
      const subDt = dt / 3;
      for (let s = 0; s < 3; s++) {
        this.x += Math.cos(this.cleaveAngle) * 520 * subDt;
        activeMap?.resolveCollision?.(this);
        this.y += Math.sin(this.cleaveAngle) * 520 * subDt;
        activeMap?.resolveCollision?.(this);
      }
      this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, alpha: 0.55 });
      if (this.afterimages.length > 4) this.afterimages.shift();

      if (!this.cleaveHit && Math.hypot(player.x - this.x, player.y - this.y) <= this.radius + player.radius + 32) {
        this.cleaveHit = true;
        vfx?.playFx('claw_swipe', player.x, player.y - 10, { angle: this.cleaveAngle, scale: 1.25 });
        if (player.takeDamage(this.damage, 0, false)) {
          vfx?.spawnFloatingText(player.x, player.y - 34, `-${this.damage} CÀO BỔ`, '#ef4444', 15);
          callbacks.onPlayerHit?.(this);
        }
      }
      if (this.stateTimer <= 0) {
        this.cleaveChain -= 1;
        if (this.cleaveChain > 0) {
          this.state = 'cleave_windup';
          this.stateTimer = 0.25;
        } else {
          this.state = 'recover';
          this.stateTimer = 0.55;
          this.attackCd = 1.5;
        }
      }
    } else if (this.state === 'spit_windup') {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        const baseAng = Math.atan2(player.y - this.y, player.x - this.x);
        const spreads = [-0.36, 0, 0.36];
        for (const off of spreads) {
          const wa = baseAng + off;
          this.projectiles.push({
            kind: 'web',
            x: this.x,
            y: this.y - 30,
            vx: Math.cos(wa) * 340,
            vy: Math.sin(wa) * 340,
            life: 1.65,
          });
        }
        for (const off of [-0.22, 0.08, 0.42]) {
          const aa = baseAng + off;
          this.projectiles.push({
            kind: 'acid',
            x: this.x,
            y: this.y - 30,
            vx: Math.cos(aa) * 280,
            vy: Math.sin(aa) * 280,
            life: 1.35,
          });
        }
        vfx?.spawnVenomMist(this.x, this.y - 30, 10);
        this.state = 'recover';
        this.stateTimer = 0.6;
        this.attackCd = 1.85;
      }
    } else if (this.state === 'recover') {
      this.animFrame = 2;
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this.state = 'chase';
      }
    }
  }

  _spawnAcidPool(x, y, vfx) {
    if (this.acidPools.length > 6) this.acidPools.shift();
    this.acidPools.push({ x, y, radius: 52, life: 4.0, tickCd: 0.25 });
    vfx?.playFx('toxic_puddle', x, y, { scale: 0.9, duration: 3.8, layer: 'floor' });
  }

  renderFloorTelegraphs(ctx, camera) {
    if ((!this.active && !this.sleeping) || this.hp <= 0) return;
    ctx.save();
    if (this.state === 'leap_windup' || this.state === 'leap_air') {
      const tx = Math.round(this.leapTarget.x - camera.x);
      const ty = Math.round(this.leapTarget.y - camera.y);
      ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.9)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(tx, ty, 128, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (this.state === 'cleave_windup') {
      const sx = Math.round(this.x - camera.x);
      const sy = Math.round(this.y - camera.y);
      ctx.translate(sx, sy);
      ctx.rotate(this.cleaveAngle);
      ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
      ctx.fillRect(0, -40, 220, 80);
      ctx.strokeStyle = '#fca5a5';
      ctx.strokeRect(0, -40, 220, 80);
    }
    ctx.restore();
  }

  getYSortRenderables() {
    if (!this.active && !this.sleeping) return [];
    const sprites = getSpiderBossSprites();
    return [
      {
        baseY: this.y + 18,
        draw: (ctx, camera, time) => {
          const prevSmooth = ctx.imageSmoothingEnabled;
          ctx.imageSmoothingEnabled = false;
          const sx = Math.round(this.x - camera.x);
          const sy = Math.round(this.y - camera.y);

          // 1. Ground shadow separated dynamically by jump heightOffset
          const heightScale = Math.max(0.45, 1 - this.heightOffset / 240);
          ctx.fillStyle = `rgba(0, 0, 0, ${0.58 * heightScale})`;
          ctx.beginPath();
          ctx.ellipse(sx, sy + 10, Math.round(86 * heightScale), Math.round(28 * heightScale), 0, 0, Math.PI * 2);
          ctx.fill();

          const poseKey =
            this.state === 'leap_windup' ||
            this.state === 'leap_air' ||
            this.state === 'cleave_windup' ||
            this.state === 'cleave_dash'
              ? 'slam'
              : this.state === 'spit_windup'
                ? 'spit'
                : 'idle';
          const sprite = sprites[poseKey] || sprites.idle;

          // Afterimages during twin cleave dash
          if (sprites.slam && sprites.slam.complete && sprites.slam.naturalHeight > 0) {
            const aspect = sprites.slam.naturalWidth / sprites.slam.naturalHeight;
            const dh = this.drawHeight;
            const dw = Math.round(dh * aspect);
            for (const g of this.afterimages) {
              ctx.save();
              ctx.globalAlpha = g.alpha * 0.42;
              ctx.drawImage(
                sprites.slam,
                Math.round(g.x - camera.x - dw / 2),
                Math.round(g.y - camera.y - dh + 18),
                dw,
                dh
              );
              ctx.restore();
            }
          }

          if (sprite && sprite.complete && sprite.naturalHeight > 0) {
            const aspect = sprite.naturalWidth / sprite.naturalHeight;
            const dh = this.drawHeight;
            const dw = Math.round(dh * aspect);
            let tilt = 0;
            let squashX = 1;
            let squashY = 1;
            if (this.sleeping) {
              squashY = 0.94 + Math.sin(time * 2.2) * 0.025;
              squashX = 1.04 - Math.sin(time * 2.2) * 0.02;
            } else if (this.state === 'chase') {
              tilt = Math.sin(this.crawlTime * 15) * 0.07; // ~±4 deg
              squashY = 1 + Math.sin(this.crawlTime * 15 * 2) * 0.03;
              squashX = 1 / squashY;
            } else if (this.state === 'leap_windup') {
              squashY = 0.86;
              squashX = 1.12;
            }

            ctx.save();
            ctx.translate(sx, Math.round(sy + 18 - this.heightOffset));
            ctx.rotate(tilt);
            ctx.scale(squashX, squashY);
            if (this.dissolving) ctx.globalAlpha = Math.max(0, this.dissolveTimer / 1.15);
            else if (this.hitFlash > 0) ctx.globalAlpha = 0.58;
            ctx.drawImage(sprite, -Math.round(dw / 2), -dh, dw, dh);
            ctx.restore();
          }

          // Projectiles (white webs & green acid bolts)
          for (const pr of this.projectiles) {
            const px = Math.round(pr.x - camera.x);
            const py = Math.round(pr.y - camera.y);
            if (pr.kind === 'web') {
              ctx.fillStyle = '#e2e8f0';
              ctx.fillRect(px - 8, py - 3, 16, 6);
              ctx.fillRect(px - 3, py - 8, 6, 16);
            } else {
              ctx.fillStyle = '#4ade80';
              ctx.fillRect(px - 6, py - 6, 12, 12);
              ctx.fillStyle = '#a855f7';
              ctx.fillRect(px - 3, py - 3, 6, 6);
            }
          }

          ctx.imageSmoothingEnabled = prevSmooth;
        },
      },
    ];
  }
}

/**
 * Chapter 5 Boss — Cerberus, Gatekeeper of Hell [RANK S] (boss_cerberus):
 * Uses assets/sprites/cerberus_boss.png?v=16 with 4 attacks & Phase 2 Rage (<50% HP):
 *  1) Triple Fang Lunge (0.4s red telegraph -> fiery lunge + knockback; Phase 2 drops 3 burning fire pools).
 *  2) Hellfire Breath (0.55s fan telegraph -> pixelfx fire/fire-breath cone + burning DoT).
 *  3) Magma Stomp (0.5s circle telegraph -> pixelfx fire/fire-ring + ground_slam + knockback).
 *  4) Phase 2: Rage (+100% Damage & Speed, blazing aura, faster cooldowns, burning trail).
 */
export class CerberusBoss {
  constructor(bossData, dungeonMap) {
    this.data = bossData;
    this.map = dungeonMap;
    this.name = bossData?.name_vi || bossData?.name || 'Cerberus — Người Gác Cổng Địa Ngục';
    this.rank = bossData?.rank || 'S';
    this.maxHp = bossData?.stats?.hp ?? 1500;
    this.hp = this.maxHp;
    this.baseAttack = bossData?.stats?.attack ?? 36;
    this.baseSpeed = bossData?.stats?.move_speed ?? 148;

    this.sprite = new Image();
    this.spriteLoaded = false;
    this.sprite.onload = () => {
      this.spriteLoaded = true;
    };
    this.sprite.src = './assets/sprites/cerberus_boss.png?v=16';

    this.runSheet = new Image();
    this.runSheetLoaded = false;
    this.runSheet.onload = () => {
      this.runSheetLoaded = true;
    };
    this.runSheet.src = './assets/sprites/cerberus_run_sheet.png?v=18';

    this.radius = 58;
    this.drawHeight = 188;
    this.reset(dungeonMap);
  }

  reset(dungeonMap = this.map) {
    this.map = dungeonMap || this.map;
    this.x = Math.round(this.map.width * 0.50);
    this.y = Math.round(this.map.height * 0.38);
    this.hp = this.maxHp;
    this.active = false;
    this.isDead = false;
    this.defeated = false;
    this.rageTriggered = false;
    this.facing = -1;
    this.state = 'dormant'; // 'dormant' | 'leap_in' | 'intro_roar' | 'chase' | 'lunge_windup' | 'lunge_dash' | 'breath_windup' | 'breath_active' | 'stomp_windup' | 'recover' | 'DEAD'
    this.stateTimer = 0;
    this.stateMax = 0;
    this.attackCd = 0.65;
    this.attackPattern = 0;
    this.aimAngle = Math.PI * 0.5;
    this.heightOffset = 0;
    this.vx = 0;
    this.vy = 0;
    this.strafeDir = 1;
    this.strafeTimer = 1.8;
    this.walkTime = 0;
    this.animFrame = 2;
    this.animTimer = 0;
    this.lastStepFrame = 2;
    this.hitFlash = 0;
    this.statusTimer = 0;
    this.bleedDps = 0;
    this.bleedTick = 0;
    this.breathTick = 0;
    this.breathSecondPulseDone = false;
    this.poolDropCd = 0;
    this.rageAuraCd = 0;
    this.lungeDir = { x: 0, y: 1 };
    this.lungeHitDone = false;
    this.afterimages = [];
    this.firePools = [];
    this.fireballs = [];
    this.dissolving = false;
    this.dissolveTimer = 0;
  }

  awaken() {
    this.active = true;
    this.isDead = false;
    this.defeated = false;
    this.vx = 0;
    this.vy = 0;
    this.state = 'leap_in';
    this.stateMax = 0.58;
    this.stateTimer = 0.58;
    this.heightOffset = 185;
  }

  beginCombat() {
    if (!this.isDead && !this.defeated && !this.dissolving) {
      this.state = 'chase';
      this.attackCd = 0.72;
    }
  }

  _moveWithSliding(dx, dy, map) {
    if (dx !== 0) {
      this.x += dx;
      map?.resolveCollision?.(this);
    }
    if (dy !== 0) {
      this.y += dy;
      map?.resolveCollision?.(this);
    }
  }

  getPhaseLabel() {
    return this.rageTriggered
      ? 'Giai đoạn 2: Cuồng Nộ (+100% Sát thương & Tốc độ)'
      : 'Giai đoạn 1: Người Gác Cổng Địa Ngục';
  }

  applyWeaponEffects(effects = []) {
    if (!this.active || this.isDead || this.defeated || this.dissolving) return;
    for (const ef of effects) {
      if (ef.id === 'paralyze' && Math.random() < (ef.chance ?? 0.35)) {
        this.statusTimer = Math.max(this.statusTimer, (ef.duration ?? 1.2) * 0.55);
      } else if (ef.id === 'bleed') {
        this.bleedDps = Math.max(this.bleedDps, ef.dps ?? 8);
      }
    }
  }

  _checkHealthThresholds(vfx = null, callbacks = {}) {
    if (!this.rageTriggered && this.hp > 0 && this.hp <= this.maxHp * 0.5) {
      this.rageTriggered = true;
      vfx?.spawnFloatingText(this.x, this.y - 148, 'CUỒNG NỘ ĐỊA NGỤC!!', '#ef4444', 16);
      vfx?.playFx('fire_tornado', this.x, this.y + 8, { scale: 1.38 });
      vfx?.playFx('fire_ring', this.x, this.y + 8, { scale: 1.75 });
      vfx?.spawnPixelSparks(this.x, this.y - 40, '#ef4444', 28, 1.45);
      callbacks.onCameraShake?.(11, 0.32);
    }

    if (this.hp <= 0 && !this.isDead) {
      this.hp = 0;
      this.isDead = true;
      this.state = 'DEAD';
      this.stateTimer = 0;
      this.stateMax = 0;
      this.dissolving = true;
      this.dissolveTimer = 0.95;
      this.firePools = [];
      this.afterimages = [];
      this.fireballs = [];
      this.bleedDps = 0;
      vfx?.playFx('big_explosion', this.x, this.y - 40, { scale: 1.75 });
      vfx?.playFx('fire_ring', this.x, this.y + 8, { scale: 1.85 });
      vfx?.spawnPixelSparks(this.x, this.y - 40, '#fb923c', 36, 1.55);
      callbacks.onCameraShake?.(15, 0.4);
    }
  }

  takeDamage(amount, vfx = null) {
    if (!this.active || this.isDead || this.defeated || this.dissolving) return 0;
    const dmg = Math.max(1, Math.round(amount));
    this.hp = Math.max(0, this.hp - dmg);
    this.hitFlash = 0.14;
    this._checkHealthThresholds(vfx);
    return dmg;
  }

  _spawnFireball(angle, speed = 340) {
    this.fireballs.push({
      x: this.x + Math.cos(angle) * 44,
      y: this.y - 26 + Math.sin(angle) * 28,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      angle,
      life: 1.8,
      radius: 16,
      age: 0,
    });
  }

  update(dt, player, dungeonMap, vfx, callbacks = {}) {
    if (!this.active || this.defeated) return;
    const map = dungeonMap || this.map;
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.statusTimer > 0) this.statusTimer = Math.max(0, this.statusTimer - dt);

    // Crucial: catch direct HP mutations from Player combo/slash/dashStrike immediately every frame
    this._checkHealthThresholds(vfx, callbacks);

    if (this.isDead || this.dissolving || this.state === 'DEAD' || this.hp <= 0) {
      this.dissolveTimer -= dt;
      if (this.dissolveTimer <= 0) {
        this.dissolving = false;
        this.defeated = true;
        this.active = false;
        callbacks.onDefeated?.(this.x, this.y);
      }
      return;
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].alpha -= dt * 3.4;
      if (this.afterimages[i].alpha <= 0) this.afterimages.splice(i, 1);
    }

    // Phase 2 Rage minimal molten-X scorch fissures on arena floor
    for (let i = this.firePools.length - 1; i >= 0; i--) {
      const fp = this.firePools[i];
      fp.life -= dt;
      fp.tickCd -= dt;
      fp.sparkCd -= dt;
      if (fp.sparkCd <= 0) {
        fp.sparkCd = 0.38;
        vfx?.spawnPixelSparks(fp.x, fp.y - 2, '#fb923c', 2, 0.65);
      }
      if (fp.tickCd <= 0 && Math.hypot(player.x - fp.x, player.y - fp.y) <= fp.r + player.radius) {
        fp.tickCd = 0.55;
        if (player.takeDamage(10, 0, false)) {
          vfx?.spawnFloatingText(player.x, player.y - 30, '-10', '#f97316');
          callbacks.onPlayerHit?.(10);
        }
      }
      if (fp.life <= 0) this.firePools.splice(i, 1);
    }

    // Active Hell Fireballs (fire/fireball)
    for (let i = this.fireballs.length - 1; i >= 0; i--) {
      const fb = this.fireballs[i];
      fb.life -= dt;
      fb.age += dt;
      fb.x += fb.vx * dt;
      fb.y += fb.vy * dt;
      if (Math.hypot(player.x - fb.x, player.y - 8 - fb.y) <= fb.radius + player.radius) {
        if (player.takeDamage(16, 0, false)) {
          vfx?.spawnFloatingText(player.x, player.y - 34, '-16', '#f97316');
          callbacks.onPlayerHit?.(16);
        }
        vfx?.playFx('small_explosion', fb.x, fb.y, { scale: 0.9 });
        this.fireballs.splice(i, 1);
        continue;
      }
      if (fb.life <= 0 || fb.x < 40 || fb.x > map.width - 40 || fb.y < 60 || fb.y > map.height - 40) {
        vfx?.playFx('small_explosion', fb.x, fb.y, { scale: 0.72 });
        this.fireballs.splice(i, 1);
      }
    }

    if (this.bleedDps > 0 && this.hp > 0) {
      this.bleedTick += dt;
      if (this.bleedTick >= 1.0) {
        this.bleedTick = 0;
        const bd = this.takeDamage(this.bleedDps, vfx);
        if (bd > 0) vfx?.spawnFloatingText(this.x + 12, this.y - 98, `-${bd} Xuất huyết`, '#f87171');
        if (this.isDead || this.dissolving) return;
      }
    }

    const rageMult = this.rageTriggered ? 1.45 : 1.0;
    const dmgScale = this.rageTriggered ? 1.55 : 1.0;
    const speedMult = (this.statusTimer > 0 ? 0.55 : 1.0) * rageMult;

    if (this.rageTriggered) {
      this.rageAuraCd -= dt;
      if (this.rageAuraCd <= 0) {
        this.rageAuraCd = 0.14;
        vfx?.spawnPixelSparks(
          this.x + (Math.random() - 0.5) * 96,
          this.y - 44 + (Math.random() - 0.5) * 64,
          Math.random() < 0.5 ? '#ef4444' : '#facc15',
          5,
          1.25
        );
      }
    }

    if (this.state === 'leap_in') {
      this.stateTimer -= dt;
      const p = Math.min(1, 1 - this.stateTimer / (this.stateMax || 0.58));
      this.heightOffset = Math.round(185 * (1 - p * p));
      if (this.stateTimer <= 0) {
        this.heightOffset = 0;
        this.state = 'intro_roar';
        this.vx = 0;
        this.vy = 0;
        vfx?.playFx('ground_slam', this.x, this.y + 8, { scale: 1.75 });
        vfx?.playFx('fire_ring', this.x, this.y + 8, { scale: 1.5 });
        vfx?.spawnPixelSparks(this.x, this.y + 4, '#fb923c', 22, 1.35);
        callbacks.onCameraShake?.(15, 0.42);
        callbacks.onLanded?.();
      }
      return;
    }

    if (this.state === 'intro_roar') {
      this.heightOffset = 0;
      this.animFrame = 2;
      return;
    }

    if (this.attackCd > 0) this.attackCd = Math.max(0, this.attackCd - dt * rageMult);
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy);
    if (this.state !== 'lunge_dash' && Math.abs(dx) > 20) {
      this.facing = dx >= 0 ? -1 : 1; // Facing deadzone prevents rapid sprite flipping
    }

    if (this.state === 'chase') {
      this.strafeTimer -= dt;
      if (this.strafeTimer <= 0) {
        this.strafeTimer = 1.6 + Math.random() * 0.8;
        this.strafeDir *= -1;
      }

      let tvx = 0;
      let tvy = 0;
      if (dist > 0.01) {
        const nx = dx / dist;
        const ny = dy / dist;
        if (dist > 148) {
          // Smooth pursuit toward Jin-Woo
          const moveSpd = this.baseSpeed * speedMult;
          tvx = nx * moveSpd;
          tvy = ny * moveSpd;
        } else {
          // PROWL: Circle predatorily around Jin-Woo while waiting for next strike cooldown
          const prowlSpd = this.baseSpeed * speedMult * 0.72;
          const radialBias = dist > 125 ? 0.35 : dist < 96 ? -0.35 : 0;
          tvx = (-ny * this.strafeDir + nx * radialBias) * prowlSpd;
          tvy = (nx * this.strafeDir + ny * radialBias) * prowlSpd;
        }
      }
      const blend = Math.min(1, dt * 8.5);
      this.vx += (tvx - this.vx) * blend;
      this.vy += (tvy - this.vy) * blend;
      const curSpd = Math.hypot(this.vx, this.vy);
      if (curSpd > 8) {
        this._moveWithSliding(this.vx * dt, this.vy * dt, map);
        this.walkTime += dt * (curSpd / 148);

        // True 4-frame run cycle (~9 FPS Phase 1, ~13 FPS Phase 2 Rage)
        const baseFps = this.rageTriggered ? 13 : 9;
        const spdFactor = Math.max(0.75, Math.min(1.35, curSpd / 135));
        this.animTimer += dt * baseFps * spdFactor;
        const nextFrame = Math.floor(this.animTimer) % 4;
        if (nextFrame !== this.animFrame) {
          this.animFrame = nextFrame;
          if (this.animFrame === 2 && this.lastStepFrame !== 2) {
            // Foot-plant stone dust / ember puff on grounded stride frame 2
            vfx?.spawnPixelSparks(
              this.x + this.facing * 24,
              this.y + 8,
              this.rageTriggered ? '#fb923c' : '#94a3b8',
              3,
              0.75
            );
          }
          this.lastStepFrame = this.animFrame;
        }
      } else {
        this.animFrame = 2;
      }

      if (this.attackCd <= 0 && dist <= 380) {
        this.aimAngle = Math.atan2(dy, dx);
        const choice = this.attackPattern % 3;
        this.attackPattern += 1;
        if (choice === 0) {
          this.state = 'lunge_windup';
          this.stateMax = 0.42;
          this.stateTimer = 0.42;
          this.lungeDir = { x: Math.cos(this.aimAngle), y: Math.sin(this.aimAngle) };
          this.lungeHitDone = false;
        } else if (choice === 1 && dist <= 250) {
          this.state = 'breath_windup';
          this.stateMax = 0.56;
          this.stateTimer = 0.56;
          this.breathSecondPulseDone = false;
        } else {
          this.state = 'stomp_windup';
          this.stateMax = 0.52;
          this.stateTimer = 0.52;
        }
      }
    } else if (this.state === 'lunge_windup') {
      const decay = Math.exp(-dt * 9);
      this.vx *= decay;
      this.vy *= decay;
      this.animFrame = 3; // Crouched roaring coil before pounce
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this.state = 'lunge_dash';
        this.stateMax = 0.30;
        this.stateTimer = 0.30;
        this.poolDropCd = 0;
        vfx?.playFx('claw_swipe', this.x + this.lungeDir.x * 52, this.y - 12 + this.lungeDir.y * 44, {
          angle: this.aimAngle,
          scale: 1.8,
        });
      }
    } else if (this.state === 'lunge_dash') {
      this.stateTimer -= dt;
      const p = Math.min(1, 1 - this.stateTimer / (this.stateMax || 0.30));
      this.animFrame = p < 0.45 ? 0 : 1; // Reached claw extension -> tucked follow-through
      const baseDashSpd = 640 * (this.rageTriggered ? 1.25 : 1.0);
      const spd = baseDashSpd * (1.15 - 0.45 * p * p);
      this.vx = this.lungeDir.x * spd;
      this.vy = this.lungeDir.y * spd;
      this._moveWithSliding(this.vx * dt, this.vy * dt, map);

      // Keep max 3 crisp crimson-orange afterimages along lunge trajectory
      const tilt = Math.max(-0.05, Math.min(0.05, this.lungeDir.y * 0.05 * -this.facing));
      if (this.afterimages.length === 0 || Math.hypot(this.x - this.afterimages[this.afterimages.length - 1].x, this.y - this.afterimages[this.afterimages.length - 1].y) >= 34) {
        this.afterimages.push({
          x: this.x,
          y: this.y,
          facing: this.facing,
          frame: this.animFrame,
          tilt,
          alpha: 0.72,
        });
        if (this.afterimages.length > 3) this.afterimages.shift();
      }

      if (this.rageTriggered) {
        this.poolDropCd -= dt;
        if (this.poolDropCd <= 0) {
          this.poolDropCd = 0.11;
          this.firePools.push({
            x: this.x,
            y: this.y + 8,
            r: 28,
            life: 3.0,
            maxLife: 3.0,
            tickCd: 0.15,
            rot: (Math.random() - 0.5) * 0.45,
            phase: Math.random() * 6.28,
            sparkCd: 0.12,
          });
        }
      }

      if (!this.lungeHitDone && Math.hypot(player.x - this.x, player.y - this.y) <= this.radius + player.radius + 26) {
        this.lungeHitDone = true;
        const dmg = Math.round(20 * dmgScale);
        if (player.takeDamage(dmg, 0, false)) {
          player.x += this.lungeDir.x * 28;
          player.y += this.lungeDir.y * 28;
          map?.resolveCollision?.(player);
          vfx?.spawnFloatingText(player.x, player.y - 32, `-${dmg}`, '#ef4444');
          vfx?.playFx('crit_hit', player.x, player.y - 10, { scale: 1.2 });
          callbacks.onPlayerHit?.(dmg);
        }
      }

      if (this.stateTimer <= 0) {
        if (this.rageTriggered) {
          const toPlayer = Math.atan2(player.y - this.y, player.x - this.x);
          this._spawnFireball(toPlayer - 0.18, 340);
          this._spawnFireball(toPlayer + 0.18, 340);
        }
        // Carry smooth slide inertia into short recover (no sudden mid-air freeze)
        this.vx = this.lungeDir.x * 230;
        this.vy = this.lungeDir.y * 230;
        this.state = 'recover';
        this.stateMax = 0.28;
        this.stateTimer = 0.28;
      }
    } else if (this.state === 'breath_windup') {
      const decay = Math.exp(-dt * 9);
      this.vx *= decay;
      this.vy *= decay;
      this.animFrame = 3;
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this.state = 'breath_active';
        this.stateMax = 0.95;
        this.stateTimer = 0.95;
        this.breathTick = 0;
        const bx = this.x + Math.cos(this.aimAngle) * 44;
        const by = this.y - 34 + Math.sin(this.aimAngle) * 24;
        vfx?.playFx('fire_breath', bx, by, { angle: this.aimAngle, scale: 1.85 });
      }
    } else if (this.state === 'breath_active') {
      this.animFrame = 3;
      this.stateTimer -= dt;
      this.breathTick -= dt;
      if (!this.breathSecondPulseDone && this.stateTimer <= 0.5) {
        this.breathSecondPulseDone = true;
        const bx = this.x + Math.cos(this.aimAngle) * 44;
        const by = this.y - 34 + Math.sin(this.aimAngle) * 24;
        vfx?.playFx('fire_breath', bx, by, { angle: this.aimAngle, scale: 1.85 });
      }
      if (this.breathTick <= 0) {
        this.breathTick = 0.30;
        const pAng = Math.atan2(player.y - this.y, player.x - this.x);
        const angleDiff = Math.abs(Math.atan2(Math.sin(pAng - this.aimAngle), Math.cos(pAng - this.aimAngle)));
        if (dist <= 245 && angleDiff <= 0.46) {
          const dmg = Math.round(12 * dmgScale);
          if (player.takeDamage(dmg, 0, false)) {
            vfx?.spawnFloatingText(player.x, player.y - 32, `-${dmg}`, '#fb923c');
            callbacks.onPlayerHit?.(dmg);
          }
        }
      }
      if (this.stateTimer <= 0) {
        this.state = 'recover';
        this.stateMax = 0.26;
        this.stateTimer = 0.26;
      }
    } else if (this.state === 'stomp_windup') {
      const decay = Math.exp(-dt * 9);
      this.vx *= decay;
      this.vy *= decay;
      this.animFrame = 3;
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        vfx?.playFx('fire_ring', this.x, this.y + 8, { scale: 1.85 });
        vfx?.playFx('fire_tornado', this.x, this.y + 8, { scale: 1.25 });
        vfx?.playFx('ground_slam', this.x, this.y + 8, { scale: 1.6 });
        callbacks.onCameraShake?.(13, 0.32);
        if (dist <= 168 + player.radius) {
          const dmg = Math.round(24 * dmgScale);
          if (player.takeDamage(dmg, 0, false)) {
            const ka = Math.atan2(player.y - this.y, player.x - this.x);
            player.x += Math.cos(ka) * 36;
            player.y += Math.sin(ka) * 36;
            map?.resolveCollision?.(player);
            vfx?.spawnFloatingText(player.x, player.y - 34, `-${dmg}`, '#ef4444');
            callbacks.onPlayerHit?.(dmg);
          }
        }
        this.state = 'recover';
        this.stateMax = 0.30;
        this.stateTimer = 0.30;
      }
    } else if (this.state === 'recover') {
      this.animFrame = 2;
      this.stateTimer -= dt;
      const damp = Math.exp(-dt * 7);
      this.vx *= damp;
      this.vy *= damp;
      if (Math.hypot(this.vx, this.vy) > 6) {
        this._moveWithSliding(this.vx * dt, this.vy * dt, map);
      }
      if (this.stateTimer <= 0) {
        this.state = 'chase';
        this.attackCd = this.rageTriggered ? 0.45 : 0.78;
      }
    }
  }

  renderFloorEffects(ctx, camera, time, vfx = null) {
    if (!this.active || this.isDead || this.dissolving || this.hp <= 0) return;
    const sx = Math.round(this.x - camera.x);
    const sy = Math.round(this.y - camera.y);

    // Phase 2 scorch trail: sleek glowing molten X-claw fissures directly on stone tiles (no bulky flame clumps or flat circles)
    for (const fp of this.firePools) {
      const fx = Math.round(fp.x - camera.x);
      const fy = Math.round(fp.y - camera.y);
      const alpha = Math.min(1, fp.life / 0.85);
      const heatPulse = 0.78 + Math.sin(time * 7 + (fp.phase || 0)) * 0.22;
      const prevSmooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(fp.rot || 0);
      ctx.lineCap = 'square';

      // Minimal dark scorch strokes behind X
      ctx.globalAlpha = alpha * 0.68;
      ctx.strokeStyle = '#120504';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(-14, -8);
      ctx.lineTo(14, 8);
      ctx.moveTo(-14, 8);
      ctx.lineTo(14, -8);
      ctx.stroke();

      // Crimson outer thermal glow
      ctx.globalAlpha = alpha * heatPulse * 0.88;
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-13, -7);
      ctx.lineTo(-2, -1);
      ctx.lineTo(13, 7);
      ctx.moveTo(-13, 7);
      ctx.lineTo(2, -1);
      ctx.lineTo(13, -7);
      ctx.stroke();

      // Crisp molten orange inner X
      ctx.globalAlpha = alpha * heatPulse;
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2;
      ctx.stroke();

      // White-hot / gold center magma intersection pixel + ash specks
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-2, -2, 4, 4);
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(-16, -3, 2, 2);
      ctx.fillRect(14, 2, 2, 2);
      ctx.restore();
      ctx.imageSmoothingEnabled = prevSmooth;
    }

    // Dark Fantasy Pixel Telegraphs (no flat opaque circles or rectangles)
    if (this.state === 'lunge_windup') {
      const prog = Math.min(1, 1 - this.stateTimer / (this.stateMax || 0.42));
      const len = 255;
      const halfW = 36;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(this.aimAngle);
      const laneGrad = ctx.createLinearGradient(0, -halfW, 0, halfW);
      laneGrad.addColorStop(0, 'rgba(239, 68, 68, 0)');
      laneGrad.addColorStop(0.5, `rgba(220, 38, 38, ${(0.24 + prog * 0.22).toFixed(2)})`);
      laneGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = laneGrad;
      ctx.fillRect(10, -halfW, len, halfW * 2);

      // Fiery crisp dashed border rails
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.moveTo(10, -halfW + 4);
      ctx.lineTo(10 + len, -halfW + 4);
      ctx.moveTo(10, halfW - 4);
      ctx.lineTo(10 + len, halfW - 4);
      ctx.stroke();
      ctx.setLineDash([]);

      // Central magma fissure crack + pulsing directional chevrons
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(18, 0);
      for (let seg = 1; seg <= 6; seg++) {
        ctx.lineTo(18 + (len - 24) * (seg / 6), (seg % 2 === 0 ? -5 : 5));
      }
      ctx.stroke();

      for (let k = 0; k < 3; k++) {
        const cx = 36 + (((prog * 220 + k * 75) % (len - 40)));
        ctx.fillStyle = k === 2 ? '#fde047' : '#f97316';
        ctx.beginPath();
        ctx.moveTo(cx + 12, 0);
        ctx.lineTo(cx, -11);
        ctx.lineTo(cx + 4, 0);
        ctx.lineTo(cx, 11);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    } else if (this.state === 'breath_windup') {
      const prog = Math.min(1, 1 - this.stateTimer / (this.stateMax || 0.56));
      const range = 245;
      const span = 0.44;
      ctx.save();
      const coneGrad = ctx.createRadialGradient(sx, sy, 18, sx, sy, range);
      coneGrad.addColorStop(0, `rgba(251, 146, 60, ${(0.34 + prog * 0.24).toFixed(2)})`);
      coneGrad.addColorStop(0.7, 'rgba(220, 38, 38, 0.22)');
      coneGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.arc(sx, sy, range, this.aimAngle - span, this.aimAngle + span);
      ctx.closePath();
      ctx.fill();

      // Glowing crisp edge rays
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2;
      for (const side of [-1, 1]) {
        const a = this.aimAngle + side * span;
        ctx.beginPath();
        ctx.moveTo(sx + Math.cos(a) * 18, sy + Math.sin(a) * 18);
        ctx.lineTo(sx + Math.cos(a) * range, sy + Math.sin(a) * range);
        ctx.stroke();
      }
      // 3 expanding shockwave arcs along breath cone
      for (let w = 0; w < 3; w++) {
        const rp = (prog + w * 0.33) % 1;
        ctx.strokeStyle = `rgba(253, 224, 71, ${((1 - rp) * 0.85).toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, sy, 28 + rp * (range - 32), this.aimAngle - span, this.aimAngle + span);
        ctx.stroke();
      }
      ctx.restore();
    } else if (this.state === 'stomp_windup') {
      const prog = Math.min(1, 1 - this.stateTimer / (this.stateMax || 0.52));
      const rx = 168;
      const ry = 102;
      ctx.save();
      // Subtle magma edge glow (no flat center fill)
      const ringGrad = ctx.createRadialGradient(sx, sy, rx * 0.15, sx, sy, rx);
      ringGrad.addColorStop(0, 'rgba(239, 68, 68, 0.04)');
      ringGrad.addColorStop(0.72, `rgba(220, 38, 38, ${(0.18 + prog * 0.24).toFixed(2)})`);
      ringGrad.addColorStop(1, 'rgba(251, 146, 60, 0.48)');
      ctx.fillStyle = ringGrad;
      ctx.beginPath();
      ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Expanding charge wave inside rune circle
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(sx, sy, Math.max(8, rx * prog), Math.max(5, ry * prog), 0, 0, Math.PI * 2);
      ctx.stroke();

      // Rotating 12-segment crimson pixel rune notches
      const spin = time * 1.8;
      ctx.fillStyle = '#fca5a5';
      for (let i = 0; i < 12; i++) {
        const a = spin + (i / 12) * Math.PI * 2;
        const px = Math.round(sx + Math.cos(a) * rx);
        const py = Math.round(sy + Math.sin(a) * ry);
        ctx.fillRect(px - 3, py - 3, 6, 6);
      }

      // 6 radiating glowing magma cracks
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2;
      for (let c = 0; c < 6; c++) {
        const a = (c / 6) * Math.PI * 2 + 0.3;
        const mx = sx + Math.cos(a + 0.14) * rx * 0.45;
        const my = sy + Math.sin(a + 0.14) * ry * 0.45;
        ctx.beginPath();
        ctx.moveTo(sx + Math.cos(a) * 14, sy + Math.sin(a) * 8);
        ctx.lineTo(mx, my);
        ctx.lineTo(sx + Math.cos(a) * rx * 0.86, sy + Math.sin(a) * ry * 0.86);
        ctx.stroke();
      }
      ctx.restore();
    } else if (this.rageTriggered) {
      // Thin rotating hellfire rune circle tightly around Cerberus paws
      ctx.save();
      ctx.strokeStyle = `rgba(239, 68, 68, ${(0.55 + Math.sin(time * 8) * 0.2).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 6]);
      ctx.lineDashOffset = -time * 28;
      ctx.beginPath();
      ctx.ellipse(sx, sy + 6, 78, 26, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Active flying fireballs (Pixelfx fire/fireball)
    for (const fb of this.fireballs) {
      vfx?.spritePlayer?.drawLoopingFx(ctx, camera, 'fireball', fb.x, fb.y, fb.age, {
        angle: fb.angle,
        scale: 1.05,
        light: 1.1,
      });
    }
  }

  getYSortRenderables() {
    if (!this.active) return [];
    return [
      {
        baseY: this.y + 12,
        draw: (ctx, camera, time) => {
          const sx = Math.round(this.x - camera.x);
          const sy = Math.round(this.y - camera.y);
          const prevSmooth = ctx.imageSmoothingEnabled;
          ctx.imageSmoothingEnabled = false;

          // Ground shadow anchored directly beneath Cerberus's 4 paws
          const shadowScale = Math.max(0.55, 1 - this.heightOffset / 220);
          ctx.fillStyle = 'rgba(0, 0, 0, 0.54)';
          ctx.beginPath();
          ctx.ellipse(
            sx,
            sy + 6,
            Math.round(74 * shadowScale),
            Math.round(21 * shadowScale),
            0,
            0,
            Math.PI * 2
          );
          ctx.fill();

          const useSheet = this.runSheetLoaded && this.runSheet.naturalHeight > 0;
          const useStatic = !useSheet && this.spriteLoaded && this.sprite.naturalHeight > 0;

          if (useSheet || useStatic) {
            const dh = this.drawHeight;
            const fw = useSheet ? Math.round(this.runSheet.naturalWidth / 4) : this.sprite.naturalWidth;
            const fh = useSheet ? this.runSheet.naturalHeight : this.sprite.naturalHeight;
            const dw = Math.round(dh * (fw / fh));

            const drawCerberusFrame = (frameIdx, targetCtx) => {
              if (useSheet) {
                const col = Math.max(0, Math.min(3, frameIdx | 0));
                targetCtx.drawImage(this.runSheet, col * fw, 0, fw, fh, -Math.round(dw / 2), -dh, dw, dh);
              } else {
                targetCtx.drawImage(this.sprite, -Math.round(dw / 2), -dh, dw, dh);
              }
            };

            // Red-orange lunge afterimages along dash trajectory
            for (const g of this.afterimages) {
              ctx.save();
              ctx.globalAlpha = g.alpha * 0.42;
              ctx.translate(Math.round(g.x - camera.x), Math.round(g.y - camera.y + 14));
              ctx.scale(g.facing, 1);
              if (g.tilt) ctx.rotate(g.tilt);
              ctx.filter = 'sepia(1) saturate(4) hue-rotate(-25deg)';
              drawCerberusFrame(g.frame ?? 0, ctx);
              ctx.filter = 'none';
              ctx.restore();
            }

            // Grounded 4-frame animation (NO hop/bobbing!)
            let jitterX = 0;
            let scaleY = 1;
            let tilt = 0;
            const isWindup =
              this.state === 'lunge_windup' ||
              this.state === 'stomp_windup' ||
              this.state === 'breath_windup';
            const speedNow = Math.hypot(this.vx, this.vy);

            if (isWindup) {
              jitterX = Math.round(Math.sin(time * 52) * 2); // +-2px coil vibration, feet planted
            } else if (this.state === 'lunge_dash') {
              tilt = Math.max(-0.05, Math.min(0.05, this.lungeDir.y * 0.05 * -this.facing));
            } else if (speedNow <= 18 && this.heightOffset <= 1) {
              scaleY = 1 + Math.sin(time * 3.4) * 0.015; // Subtle idle breathing anchored at bottom
            }

            ctx.save();
            ctx.translate(
              Math.round(sx + jitterX),
              Math.round(sy + 14 - this.heightOffset)
            );
            ctx.scale(this.facing, scaleY);
            if (tilt) ctx.rotate(tilt);
            if (this.dissolving) ctx.globalAlpha = Math.max(0, this.dissolveTimer / 0.95);
            else if (this.hitFlash > 0) ctx.globalAlpha = 0.56;
            drawCerberusFrame(this.animFrame, ctx);
            if (isWindup) {
              // Crimson flash pulse over mane/eyes while coiling
              ctx.globalAlpha = 0.16 + Math.sin(time * 28) * 0.1;
              ctx.filter = 'brightness(1.6) saturate(3)';
              drawCerberusFrame(this.animFrame, ctx);
              ctx.filter = 'none';
            }
            ctx.restore();
          }
          ctx.imageSmoothingEnabled = prevSmooth;
        },
      },
    ];
  }
}
