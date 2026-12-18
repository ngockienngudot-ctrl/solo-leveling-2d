import { startMarch, advanceMarch, drawGuardian, drawGiant } from './statueMotion.js';
import { drawElements } from './elements.js?v=33';
import { ContractEnemy } from './enemy.js?v=37';
import { updateGuardianTargets } from './enemy.js?v=37';
import { getCartenonHunters, isActiveCartenonHunter } from './sceneManager.js?v=37';

/**
 * Boss Statue of God (boss_statue_of_god) encounter for Chapter 1 (ZERO lasers):
 * - Phase 1–2: Statue of God smiles on throne while 8 temple_statue_body guardians
 *   step off their permanent pedestals and pursue the party with short, low strides,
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
      rise: 1,
      riseTimer: 0,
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
    this.dungeon.wakeTime = null;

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
        march: startMarch(st, idx),
        attackKind: idx % 2 === 0 ? 'fan' : 'circle',
        flankAngle: ((idx / 7) - 0.5) * 2.25,
        aimAngle: 0,
        lungeX: 0,
        lungeY: 0,
        strikeImpactFired: false,
        isMoving: true,
        target: null,
        retargetAt: 0,
        attackTarget: null,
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

  _updatePursuit(player, allyTeam) {
    updateGuardianTargets(this.guardians, player, getCartenonHunters(allyTeam),
      this.phaseTimer, this.phases[1].guardian_targeting);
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
      // End the last stride before the final scripted scene.
      for (const g of this.guardians) advanceMarch(g, dt, () => {});
      if (this.standingBoss.active) advanceMarch(this.standingBoss, dt, () => {});
      this.scriptedChargeTimer += dt;
      callbacks.onScriptedChargeTick?.(Math.min(1, this.scriptedChargeTimer / 1.5), player);
    }

    // Phase 3 Standing Giant Boss March
    if (this.standingBoss.active && !this.scriptedTriggered) {
      const sb = this.standingBoss;
      if (sb.state === 'rising') {
        sb.riseTimer += dt;
        const p = Math.min(1, sb.riseTimer / 0.8);
        sb.rise = p * p * (3 - 2 * p);
        if (p >= 1) {
          sb.state = 'marching';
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
        advanceMarch(sb, dt, (x, y) => {
          callbacks.onBossStep?.(x, y);
          vfx?.spawnPixelSparks(x, y, '#64748b', 14, 1.15);
        });
      }
    }

    // A new telegraph should retain its entire warning time on its first frame.
    const previousHazardCount = this.hazards.length;
    // Phase 1 follows the scripted party. Phase 2 uses independent pursuit timers.
    if (!this.scriptedTriggered) {
      if (this.phaseIndex === 1) this._updatePursuit(player, allyTeam);
      const chaseSpeed = this.phaseIndex === 0 ? 156 : this.phaseIndex === 1 ? 186 : 145;
      const windupDur = 0.42;
      const openingHunters = this.phaseIndex === 0 ? getCartenonHunters(allyTeam) : [];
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
            g.isMoving = true;
          } else {
            g.isMoving = false;
          }
          continue;
        }

        if (this.phaseIndex === 0) {
          const assigned = allyTeam?.redshirts?.[g.hunterAllyIdx] ?? allyTeam?.allies?.[g.coreAllyIdx];
          g.target = isActiveCartenonHunter(assigned) ? assigned
            : openingHunters.length ? openingHunters[gi % openingHunters.length] : player;
          g.targetType = g.target === player ? 'player' : g.target.role === 'redshirt' ? 'redshirt' : 'core_ally';
        }

        if (g.state === 'chase') {
          const targetEntity = g.target;
          const targetType = g.targetType;
          const dx = targetEntity.x - g.x;
          const dy = targetEntity.y - g.y;
          const dist = Math.hypot(dx, dy);
          if (Math.abs(dx) > 3) g.facing = dx >= 0 ? 1 : -1;

          const triggerRange = 80;
          if (dist <= triggerRange && g.cooldown <= 0 && activeWindups < 3) {
            g.state = 'windup';
            // A new pursuit never redirects a swing already shown on the floor.
            g.attackTarget = targetEntity;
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
            if (this.phaseIndex === 1 && targetEntity === player && dist > triggerRange) {
              // A head-on chase can stall against the altar. Step tangentially
              // around its rim until the direct path opens or the player is in reach.
              const rx = g.x - this.dungeon.altarCenter.x;
              const ry = g.y - this.dungeon.altarCenter.y;
              const radius = Math.hypot(rx, ry);
              if (radius < triggerRange && rx * dx + ry * dy < -0.7 * radius * dist) {
                const side = Math.sign(rx * dy - ry * dx) || (gi % 2 ? 1 : -1);
                steerX = -side * ry;
                steerY = side * rx;
              }
            } else if (targetType !== 'player' && dist < 220 && dist > triggerRange) {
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
            g.isMoving = true;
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
            const targetEntity = g.attackTarget;
            const ix = g.x + Math.cos(g.aimAngle) * 68;
            const iy = g.y + Math.sin(g.aimAngle) * 68;
            if (targetEntity?.role === 'redshirt' && isActiveCartenonHunter(targetEntity)) {
              const fatAt = extraFatigueAt[targetEntity.id] ?? 3.5;
              if (this.phaseIndex === 1 && this.phaseTimer >= fatAt && Math.hypot(targetEntity.x - g.x, targetEntity.y - g.y) <= 130) {
                allyTeam?.strikeAllyDown(targetEntity, vfx);
                this._updatePursuit(player, allyTeam);
                callbacks.onGuardianSlashImpact?.(targetEntity.x, targetEntity.y);
              } else {
                vfx?.spawnPixelSparks(ix, iy, '#94a3b8', 8, 1.0);
                callbacks.onGuardianSlashImpact?.(ix, iy);
              }
            } else {
              if (this.phaseIndex === 1 && isActiveCartenonHunter(targetEntity) &&
                  targetEntity.role === 'leader' && !targetEntity.injured && this.phaseTimer >= 3.0) {
                allyTeam?.triggerSongInjury(vfx);
              }
              callbacks.onGuardianSlashImpact?.(ix, iy);
            }
          }

          if (g.stateTimer <= 0) {
            g.state = 'recover';
            g.attackTarget = null;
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
        advanceMarch(g, dt, (x, y) => {
          vfx?.spawnPixelSparks(x, y, '#8295ae', 2, 0.35);
        });
      }
    }

    // Update active floor telegraphs & impacts
    for (let i = previousHazardCount - 1; i >= 0; i--) {
      const hz = this.hazards[i];
      if (hz.warnTimer > 0) {
        hz.warnTimer = Math.max(0, hz.warnTimer - dt);
        if (hz.warnTimer > 0) continue;
      }

      if (!hz.hitApplied) {
        hz.hitApplied = true;
        if (hz.kind === 'arena_blast') {
          const dmg = Math.max(1, player.hp - 1);
          player.takeDamage(dmg, 1, true, this, true);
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
          if (player.takeDamage(hz.damage, minHp, false, this, false)) {
            vfx?.spawnFloatingText(player.x, player.y - 30, `-${player.lastDamageTaken}`, '#ef4444');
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
      this._updatePursuit(player, allyTeam);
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
          g.target = null;
          g.targetType = null;
          g.attackTarget = null;
          g.retargetAt = 0;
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
      rise: 0,
      riseTimer: 0,
      state: 'rising',
    };
    this.standingBoss.march = startMarch(this.standingBoss, 0, true);
    callbacks.onBossStandUp?.(this.standingBoss.x, this.standingBoss.y);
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

  _getRigPoseForState(state, progress, swing, facing, drawW, drawH) {
    const lerp = (a, b, t) => a + (b - a) * t;
    const readyHandX = drawW * 0.39 + swing * 2;
    const readyHandY = -drawH * 0.40 - Math.abs(swing) * 1.5;
    const readySwordDeg = 26 + swing * 2.5;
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
      bodyDeg: 0,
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
        const m = g.march;
        const entry = Math.min(1, m.age / 0.32);
        const ease = entry * entry * (3 - 2 * entry);
        const sx = Math.round(m.originX + (g.x - m.originX) * ease + g.lungeX - camera.x);
        const sy = Math.round(m.originY + (g.y - m.originY) * ease + g.lungeY - camera.y);
        const swing = m.side * Math.cos(m.phase * Math.PI) * m.weight * g.facing;
        if (sx < -180 || sy < -260 || sx > camera.width + 180 || sy > camera.height + 260) {
          return;
        }

        const prevSmooth = ctx.imageSmoothingEnabled;
        ctx.imageSmoothingEnabled = false;

        ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + 8, 32, 9, 0, 0, Math.PI * 2);
        ctx.fill();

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
            swing,
            g.facing,
            drawW,
            drawH
          );

          ctx.save();
          ctx.translate(sx, sy - (1 - ease) * 10);
          if (this.dungeon.subStatueNoSwordLoaded) {
            drawGuardian(ctx, bodySprite, g, pose, time);
          } else {
            ctx.drawImage(bodySprite, Math.round(-drawW / 2), -drawH + 8, drawW, drawH);
          }
          ctx.scale(g.facing, 1);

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
                  swing,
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

          ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
          ctx.beginPath();
          ctx.ellipse(sx, sy + 14, 88, 28, 0, 0, Math.PI * 2);
          ctx.fill();

          const sprite = this.dungeon.statueStandingSprite;
          if (this.dungeon.statueStandingLoaded && sprite.naturalHeight > 0) {
            ctx.save();
            ctx.translate(sx, sy + 10);
            drawGiant(ctx, sprite, sb, time);
            ctx.restore();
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
      this.hitFlash = 0.08;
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
        if (player.takeDamage(16, 0, false, this, false)) {
          vfx?.spawnFloatingText(player.x, player.y - 30, `-${player.lastDamageTaken}`, '#a855f7');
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
      if (player.takeDamage(8, 0, false, this, false)) {
        vfx?.spawnFloatingText(player.x, player.y - 30, `-${player.lastDamageTaken} Độc`, '#4ade80');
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
        if (player.takeDamage(26, 0, false, this, true)) {
          vfx?.spawnFloatingText(player.x, player.y - 32, `-${player.lastDamageTaken}`, '#ef4444', 15);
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
            if (player.takeDamage(30, 0, false, this, true)) {
              vfx?.spawnFloatingText(player.x, player.y - 34, `-${player.lastDamageTaken}`, '#ef4444', 16);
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


export class ContractBoss extends ContractEnemy {
  constructor(def, config, stage, x, y) {
    super(def,config,stage,x,y,true);
    this.config=config;
    this.rank='C';
    this.tag=config.text.element+' '+def.element;
    this.index=0;
    this.fields=[];
    this.recovery=0;
    this.elapsed=0;
    this.cadence=1;
    this.facing=-1;
    this.bvx=0;
    this.bvy=0;
    this.gaitDist=0;
    this.gaitStep=0;
    this.rockAngle=0;
    this.plantSquash=0;
    this.strikeOvershoot=0;
    this.attackAngle=0;
    this.paceTimer=0.55;
    this.strafeDir=Math.random()<0.5?1:-1;
    this.leap=null;
    this.leapZ=0;
    this.barrageFollowup=null;
  }

  get active() {return !this.dead;}
  get isFrostYeti() {return this.def.id==='frost_yeti';}
  get isEnraged() {return this.hp<this.maxHp*(this.isFrostYeti?0.55:0.5);}
  get frame() {
    return this.warning?2:(this.slide||this.leap)?1:this.recovery>0?3:this.moving?this.gaitStep:0;
  }
  getPhaseLabel() {
    if(this.warning?.isBarrageFinisher) return 'Nhảy Vồ Tuyệt Đỉnh';
    return this.warning?this.skills[this.warning.kind][0]:this.isFrostYeti&&this.isEnraged?this.tag+' · Cuồng Nộ':this.tag;
  }
  nextSkill() {
    return this.def.skills[this.index % (this.isEnraged?3:2)];
  }

  _yetiPoints(p, count=5, spread=128) {
    const lx=p.x+(p.vx||0)*0.24, ly=p.y+(p.vy||0)*0.24;
    const pts=[[Math.round(lx),Math.round(ly)]];
    for(let i=1;i<count;i++){
      const ang=(i/(count-1))*Math.PI*2+this.elapsed*0.9;
      const rad=spread*(i%2===0?0.78:1);
      pts.push([Math.round(lx+Math.cos(ang)*rad),Math.round(ly+Math.sin(ang)*rad)]);
    }
    return pts.map(([px,py])=>[
      Math.max(185,Math.min(1191,px))-p.x,
      Math.max(175,Math.min(605,py))-p.y,
    ]);
  }

  warn(kind,p,vfx=null,map=null) {
    super.warn(kind,p);
    const w=this.warning;
    w.tx=p.x; w.ty=p.y;
    w.gap=Math.max(245,Math.min(550,p.y));
    w.dir=p.x<688?1:-1;
    this.attackAngle=w.angle;
    if(kind==='thunder'){
      const pts=[[0,0],[-95,0],[95,0],[0,-95],[0,95],[-86,-86],[86,-86],[86,86]];
      w.points=pts.map(([dx,dy])=>[
        Math.max(155,Math.min(1221,Math.round(p.x+dx)))-p.x,
        Math.max(165,Math.min(615,Math.round(p.y+dy)))-p.y,
      ]);
    }
    if(kind==='vortex'){
      const pts=[[0,0],[-145,-70],[145,70]];
      w.points=pts.map(([dx,dy])=>[
        Math.max(185,Math.min(1191,Math.round(p.x+dx)))-p.x,
        Math.max(175,Math.min(605,Math.round(p.y+dy)))-p.y,
      ]);
    }
    if(this.isFrostYeti && kind==='freeze'){
      w.fan=[-0.68,-0.34,0,0.34,0.68];
    }
    if(this.isFrostYeti && kind==='breath'){
      w.blizzardNova=true;
    }
    if(kind==='rain'){
      if(this.isFrostYeti){
        w.points=this._yetiPoints(p,6,138);
        const dist=Math.hypot(p.x-this.x,p.y-this.y);
        if(dist<115 && map){
          const ka=dist>1?Math.atan2(p.y-this.y,p.x-this.x):0;
          p.applyKnockback?.(ka,36,map);
        }
        vfx?.playFx?.('snowflake_burst',this.x,this.y+8,{scale:1.25});
      } else {
        const count=this.config.effects.rain||6;
        w.points=[];
        for(let i=0;i<count;i++){
          const a=w.angle+i*2.4, d=i===0?0:54+(i%3)*24;
          w.points.push([Math.round(Math.cos(a)*d),Math.round(Math.sin(a)*d)]);
        }
      }
    }
    if(kind==='rock'){
      const count=this.isEnraged?8:7;
      const leadX=(p.vx||0)*0.24, leadY=(p.vy||0)*0.24;
      const pts=[[Math.round(leadX),Math.round(leadY)]];
      for(let i=1;i<count;i++){
        const ra=w.angle+((i-1)/(count-1))*Math.PI*1.85-0.4;
        const rad=82+(i%3)*22;
        pts.push([Math.round(leadX+Math.cos(ra)*rad),Math.round(leadY+Math.sin(ra)*rad)]);
      }
      w.points=pts.map(([dx,dy])=>[
        Math.max(125,Math.min(1251,Math.round(p.x+dx)))-p.x,
        Math.max(145,Math.min(625,Math.round(p.y+dy)))-p.y,
      ]);
    }
    if(this.def.id==='storm_minotaur') vfx?.playFx?.('lightning_charge',this.x,this.y+12,{scale:0.9,speed:1.9});
  }

  field(kind,x,y,duration,props={}) {
    this.fields.push({kind,x,y,duration,age:0,angle:0,r:18,...props});
  }

  hitAt(x,y,p,map,vfx,scene,force=13,mult=1) {
    const a=Math.atan2(p.y-y,p.x-x);
    if(!p.takeDamage(Math.round(this.damage*mult),0,false,this,mult>=1))return false;
    p.applyKnockback(a,force,map);
    vfx?.spawnFloatingText?.(p.x,p.y-34,'-'+playerDamageText(p),'#ff8899',15);
    vfx?.spawnPixelSparks?.(p.x,p.y-8,this.def.color,12,1.2);
    return true;
  }

  impact(w,p,map,vfx,scene) {
    const {kind,x,y,tx,ty,angle,range}=w,fx=this.config.effects;
    if(!w.isBarrageFinisher) this.index++;
    this.recovery=.25;
    this.strikeOvershoot=1;
    this.attackAngle=angle;
    this.moving=false;
    const ring=(r,delay=0)=>this.field('ring',x,y,.58,{r,age:-delay});
    if(kind==='charge'||kind==='bolt'){
      this.slide={angle,range,elapsed:0,duration:kind==='bolt'?.28:.56,hit:false,arcDist:0,zigzagsLeft:kind==='bolt'?1:0,kind};
      if(kind==='bolt') vfx?.playFx?.('spark_arc',x,y+10,{angle,scale:0.85,speed:1.7});
      return;
    }
    vfx?.spawnPixelSparks?.(x,y-14,this.def.color,18,1.4);
    scene?.triggerShake?.(4,.14);
    this.field('echo',x,y,.25,{r:72});
    switch(kind){
      case 'slam':
        ring(range*0.88,0);
        ring(range*1.24,0.36);
        vfx?.playFx?.('ground_slam',x,y+10,{scale:1.75});
        vfx?.playFx?.('mana_burst',x,y+10,{scale:1.45});
        for(let i=0;i<12;i++){
          const sa=angle+i*Math.PI/6;
          vfx?.playFx?.('earth_spike',x+Math.cos(sa)*range*0.92,y+Math.sin(sa)*range*0.92+8,{scale:0.68,delay:i*0.025});
        }
        break;
      case 'freeze':
        if(this.isFrostYeti){
          scene?.triggerShake?.(8.5,0.28);
          scene?.triggerFlash?.(0.22,'125, 211, 252');
          for(const off of (w.fan||[-0.68,-0.34,0,0.34,0.68])){
            const ra=angle+off;
            this.field('ice_fissure',x,y,0.6,{r:range,angle:ra});
            for(let step=0;step<6;step++){
              const dist=42+step*50;
              vfx?.playFx?.('ice_shatter',x+Math.cos(ra)*dist,y+Math.sin(ra)*dist+10,{scale:0.92,delay:step*0.032});
            }
          }
          break;
        }
        ring(range);
        vfx?.playFx?.('ice_shatter',x,y+10,{scale:1.55});
        vfx?.playFx?.('snowflake_burst',x,y+8,{scale:1.4});
        break;
      case 'burst':
        vfx?.playFx?.('mana_burst',x,y+10,{scale:1.55});
        for(let i=0;i<fx.shards;i++){
          this.field('shard',x,y,1.9,{angle:angle+i*Math.PI*2/fx.shards,speed:275,r:12});
          this.field('shard',x,y,1.9,{angle:angle+(i+0.5)*Math.PI*2/fx.shards,speed:295,r:12,age:-0.34});
        }
        break;
      case 'breath':
        if(this.isFrostYeti && w.isBarrageFinisher){
          this.leap={
            sx:x,
            sy:y,
            tx:Math.max(185,Math.min(1191,Math.round(tx))),
            ty:Math.max(175,Math.min(605,Math.round(ty))),
            elapsed:0,
            duration:0.38,
            peak:138,
            r:108,
          };
          this.recovery=0;
          break;
        }
        if(this.isFrostYeti){
          scene?.triggerShake?.(7.5,0.24);
          scene?.triggerFlash?.(0.2,'186, 230, 253');
          ring(225,0);
          vfx?.playFx?.('snowflake_burst',x,y+8,{scale:1.85});
          for(let k=0;k<6;k++){
            const ba=angle+k*Math.PI/3;
            vfx?.playFx?.('ice_shatter',x+Math.cos(ba)*125,y+Math.sin(ba)*125+10,{scale:1.0,delay:k*0.03});
          }
          for(let k=0;k<8;k++){
            this.field('ice_shard',x,y,1.85,{angle:angle+k*Math.PI/4,speed:290,r:16,spin:0.45});
          }
          break;
        }
        this.field(kind,x,y,.82,{angle,r:range});break;
      case 'rain': {
        const pts=w.points?.length?w.points:[[0,0]];
        if(this.isFrostYeti){
          pts.forEach(([dx,dy],i)=>this.field('pillar',tx+dx,ty+dy,0.78,{r:50,age:-i*0.055,shatterAt:0.48}));
          this.barrageFollowup={stage:1,timer:0.68};
        } else {
          pts.forEach(([dx,dy],i)=>this.field('pillar',tx+dx,ty+dy,.86,{r:46,age:-i*.22}));
        }
        break;
      }
      case 'thunder':
        for(const [dx,dy] of w.points) {
          this.field('thunder',tx+dx,ty+dy,.32,{r:45});
          vfx?.playFx?.('lightning_strike',tx+dx,ty+dy+10,{scale:1.25});
          vfx?.playFx?.('zap_hit',tx+dx,ty+dy,{scale:1.0});
        }
        break;
      case 'vortex':
        for(const [dx,dy] of w.points)this.field('vortex',tx+dx,ty+dy,fx.vortexSeconds,{r:112});
        break;
      case 'orbs':
        for(let k=0;k<3;k++){
          const oa=angle+k*Math.PI*2/3;
          this.field('orb',x+Math.cos(oa)*66,y+Math.sin(oa)*66,fx.orbSeconds,{speed:108,zapCd:0.25+k*0.12});
        }
        break;
      case 'trident':
        for(const d of [-.56,-.28,0,.28,.56])this.field('wave',x,y,1.75,{angle:angle+d,speed:345,r:34});
        if(this.isEnraged){
          for(const d of [-.42,-.14,.14,.42])this.field('wave',x,y,1.75,{angle:angle+d,speed:365,r:34,age:-0.28});
        }
        break;
      case 'flood':
        this.field(kind,w.dir===1?160:1216,y,1.75,{gap:w.gap,dir:w.dir,halfW:46,gapHalf:60,waveDist:0});
        this.field(kind,w.dir===1?1216:160,y,1.75,{gap:Math.max(245,Math.min(545,768-w.gap)),dir:-w.dir,halfW:46,gapHalf:60,age:-0.95,waveDist:0});
        vfx?.playFx?.('wave_crash',w.dir===1?320:1056,y,{scale:1.5,flipX:w.dir<0});
        break;
      case 'rift':
        scene?.triggerShake?.(9,.3);
        for(let i=0;i<5;i++){
          const ra=angle+i*2*Math.PI/5;
          this.field('rift',x,y,fx.riftSeconds,{r:range,angle:ra});
          for(let step=0;step<7;step++){
            const dist=36+step*38;
            vfx?.playFx?.('flame_pillar',x+Math.cos(ra)*dist,y+Math.sin(ra)*dist+10,{scale:1.02,delay:step*0.032});
          }
        }
        break;
      case 'rock': {
        const pts=w.points?.length?w.points:[[0,0]];
        pts.forEach(([dx,dy],idx)=>{
          const mtx=Math.max(125,Math.min(1251,Math.round(tx+dx)));
          const mty=Math.max(145,Math.min(625,Math.round(ty+dy)));
          this.field('rock',mtx-135,mty-215,0.44,{
            age:-idx*0.11,
            tx:mtx,
            ty:mty,
            ox:mtx-135,
            oy:mty-215,
            r:58,
            isLast:idx===pts.length-1,
          });
        });
        break;
      }
      case 'rage':
        for(let i=0;i<3;i++)ring(range*(.78+i*.24),i*.52);
        for(let k=0;k<8;k++){
          this.field('shard',x,y,1.7,{angle:k*Math.PI/4,speed:280,r:13});
          this.field('shard',x,y,1.7,{angle:(k+0.5)*Math.PI/4,speed:295,r:13,age:-0.52});
        }
        this.cooldown=2.0;break;
    }
  }

  updateSlide(dt,p,map,vfx,scene) {
    const s=this.slide, ease=u=>1-(1-Math.min(1,u/s.duration))**2;
    const step=(ease(s.elapsed+dt)-ease(s.elapsed))*s.range;
    s.elapsed+=dt;
    s.arcDist=(s.arcDist||0)+step;
    if(this.def.id==='storm_minotaur' && s.arcDist>=70){
      s.arcDist-=70;
      vfx?.playFx?.('spark_arc',this.x,this.y+8,{angle:s.angle,scale:0.75,speed:1.7});
    }
    const n=Math.max(1,Math.ceil(step/7));
    this.field('trail',this.x,this.y,.16,{r:22});
    for(let i=0;i<n;i++){
      this.move(Math.cos(s.angle)*step/n,Math.sin(s.angle)*step/n,map);
      if(!s.hit && Math.hypot(p.x-this.x,p.y-this.y)<42){
        this.hitAt(this.x,this.y,p,map,vfx,scene,29);
        if(this.def.id==='storm_minotaur') vfx?.playFx?.('zap_hit',p.x,p.y-8,{scale:1.0});
        s.hit=true;
      }
    }
    if(s.elapsed>=s.duration){
      if(s.zigzagsLeft>0){
        const za=Math.atan2(p.y-this.y,p.x-this.x)+(this.facing>0?0.12:-0.12);
        this.facing=Math.cos(za)>=0?1:-1;
        vfx?.playFx?.('lightning_charge',this.x,this.y+10,{scale:0.9,speed:1.9});
        vfx?.playFx?.('spark_arc',this.x,this.y+10,{angle:za,scale:0.85,speed:1.8});
        scene?.triggerShake?.(4.5,0.14);
        this.slide={angle:za,range:Math.round(s.range*0.9),elapsed:0,duration:0.28,hit:false,arcDist:0,zigzagsLeft:0,kind:s.kind};
        return;
      }
      this.slide=null;
      this.recovery=.25;
      this.strikeOvershoot=1;
      this.cooldown=.82;
      this.field('echo',this.x,this.y,.25,{r:84});
      if(this.def.id==='storm_minotaur') vfx?.playFx?.('spark_arc',this.x,this.y+10,{scale:0.85,speed:1.7});
      else if(this.def.id==='mana_golem') vfx?.playFx?.('ground_slam',this.x,this.y+10,{scale:1.2});
      scene?.triggerShake?.(4,.15);
    }
  }

  updateFields(dt,p,map,vfx,scene) {
    const fx=this.config.effects;
    for(const f of this.fields.slice()){
      f.age+=dt;
      if(f.age<0)continue;
      const u=Math.min(1,f.age/f.duration);
      let hit=false,force=12,damage=1;
      if(f.speed){
        if(f.kind==='ice_shard'&&f.spin) f.angle+=f.spin*dt;
        if(f.kind==='orb'){
          f.angle=Math.atan2(p.y-f.y,p.x-f.x);
          f.zapCd=(f.zapCd??0.4)-dt;
          if(f.zapCd<=0){
            f.zapCd=0.45;
            vfx?.playFx?.('spark_arc',f.x,f.y+4,{angle:f.angle,scale:0.55,speed:1.9});
          }
        }
        f.x+=Math.cos(f.angle)*f.speed*dt;
        f.y+=Math.sin(f.angle)*f.speed*dt;
        hit=Math.hypot(p.x-f.x,p.y-f.y)<f.r+10;
        if(f.kind==='wave')force=62;
        if(hit&&f.kind!=='orb') {
          if(f.kind==='wave') vfx?.playFx?.('water_splash',f.x,f.y+8,{scale:0.9});
          if(f.kind==='ice_shard') vfx?.playFx?.('ice_shatter',f.x,f.y+6,{scale:0.65});
          f.age=f.duration;
        }
      }
      const dx=p.x-f.x,dy=p.y-f.y,d=Math.hypot(dx,dy);
      if(f.kind==='ring'){
        hit=Math.abs(d-f.r*u)<24;
        if(this.def.id==='magma_ogre' && !f.started){
          f.started=true;
          this.recovery=.25;
          this.strikeOvershoot=1;
          vfx?.playFx?.('fire_ring',f.x,f.y+10,{scale:Math.max(1.0,f.r/120)});
          vfx?.playFx?.('flame_pillar',f.x,f.y+10,{scale:0.95});
          vfx?.spawnPixelSparks?.(f.x,f.y,this.def.color,26,1.4);
          scene?.triggerShake?.(5,.16);
        }
      } else if(f.kind==='breath'){
        const a=f.angle+(u-.5)*1.15;
        hit=d<f.r && Math.cos(Math.atan2(dy,dx)-a)>Math.cos(.36);
        if(u===1)for(const offset of [-.6,0,.6]){
          const x=f.x+Math.cos(f.angle+offset)*128,y=f.y+Math.sin(f.angle+offset)*128;
          if(map.canStand(x,y,24)&&Math.hypot(p.x-x,p.y-y)>39){
            const block={x:x-16,y:y-12,w:32,h:24};
            map.colliders.push(block);
            map.fields?.clear();
            this.field('ice',x,y,fx.iceSeconds,{block});
            vfx?.playFx?.('ice_spikes',x,y+10,{scale:0.7});
          }
        }
      } else if(f.kind==='thunder'||f.kind==='pillar'){
        const shAt=f.shatterAt??0.6;
        if(f.kind==='pillar' && !f.iciclePlayed && !this.isFrostYeti) {
          f.iciclePlayed=true;
          vfx?.playFx?.('icicle_fall',f.x,f.y+10,{scale:1.1});
        }
        if(f.kind==='pillar' && f.age>=shAt && !f.shatterPlayed) {
          f.shatterPlayed=true;
          vfx?.playFx?.('ice_shatter',f.x,f.y+10,{scale:this.isFrostYeti?1.05:0.85});
          if(this.isFrostYeti) scene?.triggerShake?.(3.2,0.1);
        }
        hit=d<f.r && (f.kind==='thunder'||f.age>=shAt);
      } else if(f.kind==='ice_fissure'){
        const along=dx*Math.cos(f.angle)+dy*Math.sin(f.angle);
        hit=along>=0&&along<f.r&&Math.abs(dx*Math.sin(f.angle)-dy*Math.cos(f.angle))<22;
        damage=1.12;force=16;
      } else if(f.kind==='vortex' && d<f.r && !p.isDashing && !p.isDashStriking){
        if(d>4)p.applyKnockback(Math.atan2(-dy,-dx),135*dt,map);
        hit=true; damage=.36;force=0;
      } else if(f.kind==='flood'){
        const stepX=f.dir*600*dt;
        f.x+=stepX;
        f.waveDist=(f.waveDist||0)+Math.abs(stepX);
        if(f.waveDist>=120){
          f.waveDist-=120;
          vfx?.playFx?.('wave_crash',f.x,f.gap-105,{scale:1.25,flipX:f.dir<0});
          vfx?.playFx?.('wave_crash',f.x,f.gap+125,{scale:1.25,flipX:f.dir<0});
        }
        hit=Math.abs(p.x-f.x)<(f.halfW||46)&&Math.abs(p.y-f.gap)>(f.gapHalf||60);
        force=48;
      } else if(f.kind==='rift'){
        const along=dx*Math.cos(f.angle)+dy*Math.sin(f.angle);
        hit=along>=0&&along<f.r&&Math.abs(dx*Math.sin(f.angle)-dy*Math.cos(f.angle))<19;
        damage=.54;
      } else if(f.kind==='rock'){
        const uFall=u*u*0.55+u*0.45;
        f.x=f.ox+(f.tx-f.ox)*uFall; f.y=f.oy+(f.ty-f.oy)*uFall;
        if(u<0.95 && Math.random()<0.75) vfx?.spawnPixelSparks?.(f.x,f.y,'#fb923c',2,0.65);
        if(u===1){
          hit=Math.hypot(p.x-f.tx,p.y-f.ty)<f.r;
          vfx?.playFx?.(f.isLast?'big_explosion':'small_explosion',f.tx,f.ty+6,{scale:f.isLast?1.08:1.12});
          this.field('echo',f.tx,f.ty,0.28,{r:f.r});
          vfx?.spawnPixelSparks?.(f.tx,f.ty,'#ff7e37',18,1.5);
          scene?.triggerShake?.(6,0.2);
        }
      }
      if(hit && !f.hit && this.hitAt(f.x,f.y,p,map,vfx,scene,force,damage)){
        if(['ring','ice_fissure','pillar','ice_shard'].includes(f.kind)&&this.def.id==='frost_yeti')p.frostTime=fx.slowSeconds;
        if(f.kind==='orb') vfx?.playFx?.('zap_hit',p.x,p.y-8,{scale:0.95});
        f.hit=!['vortex','rift','orb'].includes(f.kind);
      }
      if(u===1 && f.block){
        map.colliders=map.colliders.filter(b=>b!==f.block);
        map.fields?.clear();
      }
    }
    this.fields=this.fields.filter(f=>f.age<f.duration);
  }

  update(dt,p,map,vfx,scene) {
    if(this.dead)return;
    this.elapsed+=dt;
    this.hitFlash=Math.max(0,this.hitFlash-dt);
    this.cooldown=Math.max(0,this.cooldown-dt);
    this.plantSquash=Math.max(0,this.plantSquash-dt/0.12);
    this.strikeOvershoot=Math.max(0,this.strikeOvershoot-dt/0.25);
    if (this.bleedTimer>0) {
      this.bleedTimer-=dt;
      this.bleedTickCd=(this.bleedTickCd||0)-dt;
      if (this.bleedTickCd<=0) {
        this.hp=Math.max(0,this.hp-this.bleedDps);
        this.bleedTickCd=1;
        if (this.dead) return;
      }
    }
    const prevX=this.x, prevY=this.y;
    const fric=Math.exp(-11*dt);
    if(this.paralyzeTimer>0){
      this.paralyzeTimer-=dt;
      this.bvx*=fric; this.bvy*=fric;
    } else if(this.leap){
      const lp=this.leap;
      lp.elapsed+=dt;
      const u=Math.min(1,lp.elapsed/lp.duration);
      this.x=lp.sx+(lp.tx-lp.sx)*u;
      this.y=lp.sy+(lp.ty-lp.sy)*u;
      this.leapZ=Math.sin(u*Math.PI)*lp.peak;
      if(Math.random()<0.65) vfx?.spawnPixelSparks?.(this.x,this.y-this.leapZ,'#bae6fd',2,0.55);
      if(u>=1){
        map.resolveCollision(this);
        this.leap=null;
        this.leapZ=0;
        this.recovery=0.26;
        this.strikeOvershoot=1;
        this.cooldown=this.def.delay*this.cadence*(this.isEnraged?0.76:1);
        scene?.triggerShake?.(9,0.28);
        vfx?.playFx?.('snowflake_burst',this.x,this.y+8,{scale:1.8});
        vfx?.playFx?.('ice_shatter',this.x,this.y+10,{scale:1.35});
        this.field('echo',this.x,this.y,0.3,{r:lp.r});
        if(Math.hypot(p.x-this.x,p.y-this.y)<=lp.r){
          if(this.hitAt(this.x,this.y,p,map,vfx,scene,24,1.2)){
            p.frostTime=this.config.effects.slowSeconds;
          }
        }
        for(let k=0;k<8;k++){
          const sa=(k*Math.PI)/4+0.2;
          this.field('ice_shard',this.x+Math.cos(sa)*32,this.y+Math.sin(sa)*32,1.65,{angle:sa,speed:320,r:14});
        }
      }
    } else if(this.slide){
      this.bvx*=fric; this.bvy*=fric;
      this.updateSlide(dt,p,map,vfx,scene);
    } else if(this.barrageFollowup){
      this.bvx*=fric; this.bvy*=fric;
      if(Math.abs(p.x-this.x)>4) this.facing=p.x>this.x?1:-1;
      this.recovery=Math.max(0,this.recovery-dt);
      this.barrageFollowup.timer-=dt;
      if(this.barrageFollowup.timer<=0){
        if(this.barrageFollowup.stage===1){
          const pts=this._yetiPoints(p,6,132);
          pts.forEach(([dx,dy],i)=>this.field('pillar',p.x+dx,p.y+dy,0.78,{r:50,age:-i*0.055,shatterAt:0.48}));
          this.recovery=0.22;
          this.strikeOvershoot=0.7;
          this.barrageFollowup={stage:2,timer:0.56};
        } else {
          this.barrageFollowup=null;
          this.recovery=0;
          this.cooldown=0;
          this.warn('breath',p,vfx,map);
          this.warning.blizzardNova=false;
          this.warning.leapTarget=true;
          this.warning.tx=Math.max(185,Math.min(1191,Math.round(p.x)));
          this.warning.ty=Math.max(175,Math.min(605,Math.round(p.y)));
          this.warning.max=this.warning.left=0.46;
          this.warning.fastLeap=true;
          this.warning.isBarrageFinisher=true;
        }
      }
    } else if(this.recovery>0){
      this.recovery-=dt;
      this.bvx*=fric; this.bvy*=fric;
    } else if(this.warning){
      this.bvx*=fric; this.bvy*=fric;
      this.warning.left-=dt;
      if(this.warning.left<=0){
        const w=this.warning;
        this.warning=null;
        this.cooldown=(this.isFrostYeti&&(w.kind==='rain'||w.isBarrageFinisher))
          ? 0
          : this.def.delay*this.cadence*(this.isFrostYeti&&this.isEnraged?0.76:1);
        this.impact(w,p,map,vfx,scene);
      }
    } else if(!p.isStealthed){
      const distance=Math.hypot(p.x-this.x,p.y-this.y);
      const kind=this.nextSkill(distance);
      const reach=this.skills[kind][1];
      if(Math.abs(p.x-this.x)>4) this.facing=p.x>this.x?1:-1;
      if(!this.cooldown && distance<=reach*.88){
        this.warn(kind,p,vfx,map);
      } else {
        this.paceTimer-=dt;
        if(this.paceTimer<=0){
          this.strafeDir*=-1;
          this.paceTimer=1.1+Math.random()*0.7;
        }
        const chaseSpd=this.speed*(this.isFrostYeti&&this.isEnraged?1.16:1);
        let tvx=0, tvy=0;
        if(this.cooldown>0 && distance<245 && distance>95){
          const a=Math.atan2(p.y-this.y,p.x-this.x)+this.strafeDir*1.15;
          tvx=Math.cos(a)*chaseSpd*0.64;
          tvy=Math.sin(a)*chaseSpd*0.64;
        } else if(distance>this.radius+25){
          const wp=map.waypoint(this,p);
          const dx=wp.x-this.x, dy=wp.y-this.y, dl=Math.hypot(dx,dy)||1;
          tvx=(dx/dl)*chaseSpd;
          tvy=(dy/dl)*chaseSpd;
        }
        const blend=1-Math.exp(-8.5*dt);
        this.bvx+=(tvx-this.bvx)*blend;
        this.bvy+=(tvy-this.bvy)*blend;
        const bx=this.x, by=this.y;
        this.move(this.bvx*dt,this.bvy*dt,map);
        if(Math.hypot(this.x-bx,this.y-by)<Math.hypot(this.bvx,this.bvy)*dt*0.25 && this.cooldown>0){
          this.strafeDir*=-1;
        }
      }
    } else {
      this.bvx*=fric; this.bvy*=fric;
    }
    if(this.dead)return;
    const stepMoved=Math.hypot(this.x-prevX,this.y-prevY);
    this.moving=stepMoved>0.35 && !this.warning && !this.slide && !this.leap && !this.barrageFollowup && this.recovery<=0;
    if(this.moving){
      this.gaitDist+=stepMoved;
      const heavy=this.def.id==='mana_golem'||this.def.id==='magma_ogre'||this.isFrostYeti;
      const stride=this.isFrostYeti?32:heavy?34:29;
      if(this.gaitDist>=stride){
        this.gaitDist-=stride;
        this.gaitStep^=1;
        this.plantSquash=1;
        vfx?.spawnPixelSparks?.(this.x+(this.gaitStep?12:-12),this.y+10,this.isFrostYeti?'#e0f2fe':this.def.color,3,0.48);
        if(heavy){
          scene?.triggerShake?.(this.isFrostYeti?1.2:1.1,0.07);
        }
      }
    }
    const maxRock=this.isFrostYeti?0.05:0.045;
    const targetRock=this.moving?(this.gaitStep?maxRock:-maxRock):0;
    this.rockAngle+=(targetRock-this.rockAngle)*Math.min(1,14*dt);
    this.updateFields(dt,p,map,vfx,scene);
  }

  drawWarning(ctx,cam,vfx=null) { if(!this.dead)drawElements(ctx,cam,this,vfx); }

  draw(ctx,cam) {
    if(this.dead||!this.image.naturalWidth)return;
    const h=this.def.height,sw=this.image.naturalWidth/4,sh=this.image.naturalHeight,w=Math.round(h*sw/sh);
    let ox=0, oy=0;
    if(this.warning){
      const wp=Math.max(0,Math.min(1,1-this.warning.left/this.warning.max));
      const pull=Math.sin(wp*Math.PI*0.5)*5;
      ox=-Math.cos(this.attackAngle)*pull;
      oy=-Math.sin(this.attackAngle)*pull;
    } else if(this.strikeOvershoot>0){
      const push=this.strikeOvershoot*8;
      ox=Math.cos(this.attackAngle)*push;
      oy=Math.sin(this.attackAngle)*push;
    }
    const airLift=Math.round(this.leapZ||0);
    const sx=Math.round(this.x-cam.x+ox), sy=Math.round(this.y-cam.y+11+oy-airLift);
    const shScale=this.leap?Math.max(0.5,1-0.45*(airLift/(this.leap.peak||132))):1;
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    ctx.fillStyle=`rgba(2, 6, 23, ${(0.52*shScale).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(Math.round(this.x-cam.x),Math.round(this.y-cam.y+12),Math.round(w*0.34*shScale),Math.round(13*shScale),0,0,Math.PI*2);
    ctx.fill();
    if(this.isFrostYeti && this.isEnraged){
      const cx=Math.round(this.x-cam.x), cy=Math.round(this.y-cam.y+4-airLift);
      for(let i=0;i<8;i++){
        const a=this.elapsed*4.2+i*(Math.PI/4);
        const px=Math.round(cx+Math.cos(a)*46), py=Math.round(cy-38+Math.sin(a)*20);
        ctx.fillStyle=i%2===0?'#e0f2fe':'#38bdf8';
        ctx.fillRect(px-2,py-2,4,4);
      }
    }
    ctx.translate(sx,sy);
    if(this.rockAngle) ctx.rotate(this.rockAngle);
    const breath=(this.frame===0 && !this.moving)?1+.014*Math.sin(this.elapsed*3):1;
    const sqX=1+0.045*this.plantSquash;
    const sqY=(1-0.045*this.plantSquash)*breath;
    ctx.scale(-this.facing*sqX,sqY);
    if(this.warning){
      ctx.shadowColor=this.def.color;
      ctx.shadowBlur=9+16*(1-this.warning.left/this.warning.max);
    }
    if(this.hitFlash>0)ctx.filter='brightness(0) invert(1)';
    ctx.drawImage(this.image,this.frame*sw,0,sw,sh,-Math.round(w/2),-h,w,h);
    if(this.warning?.kind==='burst'){
      ctx.fillStyle='#d9ffff';ctx.beginPath();ctx.arc(0,-h*.43,6+8*(1-this.warning.left/this.warning.max),0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
  }
}

function playerDamageText(p) {
  return p.lastDamageTaken ?? 0;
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
      this.hitFlash = 0.08;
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
          if (player.takeDamage(10, 0, false, this, false)) {
            callbacks.onPlayerHit?.(this);
          }
        } else {
          vfx?.playFx('acid_splash', pr.x, pr.y, { scale: 0.9 });
          this._spawnAcidPool(pr.x, pr.y, vfx);
          if (player.takeDamage(18, 0, false, this, true)) {
            vfx?.spawnFloatingText(player.x, player.y - 30, `-${player.lastDamageTaken} Axit`, '#4ade80');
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
        if (player.takeDamage(9, 0, false, this, false)) {
          vfx?.spawnFloatingText(player.x, player.y - 28, `-${player.lastDamageTaken} Độc`, '#4ade80', 12);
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
          if (player.takeDamage(Math.round(this.damage * 1.15), 0, false, this, true)) {
            vfx?.spawnFloatingText(player.x, player.y - 34, `-${player.lastDamageTaken} ĐẬP SÀN!`, '#ef4444', 16);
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
        if (player.takeDamage(this.damage, 0, false, this, true)) {
          vfx?.spawnFloatingText(player.x, player.y - 34, `-${player.lastDamageTaken} CÀO BỔ`, '#ef4444', 15);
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
            else if (this.hitFlash > 0) ctx.filter = 'brightness(0) invert(1)';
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
    this.hitFlash = 0.08;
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
        if (player.takeDamage(10, 0, false, this, false)) {
          vfx?.spawnFloatingText(player.x, player.y - 30, `-${player.lastDamageTaken}`, '#f97316');
          callbacks.onPlayerHit?.(player.lastDamageTaken);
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
        if (player.takeDamage(16, 0, false, this, false)) {
          vfx?.spawnFloatingText(player.x, player.y - 34, `-${player.lastDamageTaken}`, '#f97316');
          callbacks.onPlayerHit?.(player.lastDamageTaken);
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
        if (player.takeDamage(dmg, 0, false, this, true)) {
          player.x += this.lungeDir.x * 28;
          player.y += this.lungeDir.y * 28;
          map?.resolveCollision?.(player);
          vfx?.spawnFloatingText(player.x, player.y - 32, `-${player.lastDamageTaken}`, '#ef4444');
          vfx?.playFx('crit_hit', player.x, player.y - 10, { scale: 1.2 });
          callbacks.onPlayerHit?.(player.lastDamageTaken);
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
          if (player.takeDamage(dmg, 0, false, this, true)) {
            vfx?.spawnFloatingText(player.x, player.y - 32, `-${player.lastDamageTaken}`, '#fb923c');
            callbacks.onPlayerHit?.(player.lastDamageTaken);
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
          if (player.takeDamage(dmg, 0, false, this, true)) {
            const ka = Math.atan2(player.y - this.y, player.x - this.x);
            player.x += Math.cos(ka) * 36;
            player.y += Math.sin(ka) * 36;
            map?.resolveCollision?.(player);
            vfx?.spawnFloatingText(player.x, player.y - 34, `-${player.lastDamageTaken}`, '#ef4444');
            callbacks.onPlayerHit?.(player.lastDamageTaken);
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
            else if (this.hitFlash > 0) ctx.filter = 'brightness(0) invert(1)';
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


/**
 * Chapter 6 Boss: B-Rank Assassin Kang Tae-Shik (boss_kang_taeshik).
 * Smooth lerp velocity, axis-separated sliding, crisp purple-crimson assassin telegraphs,
 * 4 distinct assassin moves, stealth-aware targeting, and instant 0 HP death cleanup.
 */
export class KangTaeShikBoss {
  constructor(bossData, dungeonMap) {
    this.data = bossData;
    this.map = dungeonMap;
    this.name = bossData?.name_vi || bossData?.name || 'Kang Tae-Shik';
    this.rank = bossData?.rank || 'B';
    this.maxHp = bossData?.stats?.hp ?? 2250;
    this.hp = this.maxHp;
    this.baseAttack = bossData?.stats?.attack ?? 38;
    this.baseSpeed = bossData?.stats?.move_speed ?? 205;

    this.sprite = new Image();
    this.spriteLoaded = false;
    this.sprite.onload = () => {
      this.spriteLoaded = true;
    };
    this.sprite.src = './assets/sprites/kang_taeshik.png?v=19';

    this.radius = 22;
    this.drawHeight = 50;
    this.isHuman = true;
    this.reset(dungeonMap);
  }

  reset(dungeonMap = this.map) {
    this.map = dungeonMap || this.map;
    this.x = Math.round(this.map.width * 0.5);
    this.y = Math.round(this.map.height * 0.45);
    this.hp = this.maxHp;
    this.active = false;
    this.isDead = false;
    this.defeated = false;
    this.phase2 = false;
    this.facing = 1;
    this.state = 'dormant';
    this.stateTimer = 0;
    this.stateMax = 0;
    this.attackCd = 0.6;
    this.attackPattern = 0;
    this.aimAngle = Math.PI * 0.5;
    this.vx = 0;
    this.vy = 0;
    this.strafeDir = 1;
    this.strafeTimer = 1.4;
    this.walkTime = 0;
    this.hitFlash = 0;
    this.statusTimer = 0;
    this.bleedDps = 0;
    this.bleedTick = 0;
    this.auraCd = 0;
    this.dashDir = { x: 0, y: 1 };
    this.dashHitDone = false;
    this.dashChainLeft = 0;
    this.flurryCount = 0;
    this.flurryCd = 0;
    this.stepDustCd = 0;
    this.stalkX = this.x;
    this.stalkY = this.y;
    this.lastKnownX = this.x;
    this.lastKnownY = this.y;
    this.confusedTimer = 0;
    this.afterimages = [];
    this.daggers = [];
    this.dissolving = false;
    this.dissolveTimer = 0;
    this.collapseTimer = 0;
    this.corpse = null;
    this.spriteAlpha = 1;
  }

  awaken() {
    this.active = true;
    this.isDead = false;
    this.defeated = false;
    this.vx = 0;
    this.vy = 0;
    this.state = 'chase';
    this.attackCd = 0.55;
    this.spriteAlpha = 1;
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
    return this.phase2
      ? 'Giai đoạn 2: Sát Thủ Nghiêm Túc — Tàng Hình'
      : 'Giai đoạn 1: Khinh Thường';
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
    if (!this.phase2 && this.hp > 0 && this.hp <= this.maxHp * 0.55) {
      this.phase2 = true;
      this.state = 'phase2_burst';
      this.stateMax = 0.85;
      this.stateTimer = 0.85;
      this.spriteAlpha = 1;
      this.daggers = [];
      this.dashChainLeft = 0;
      this.flurryCount = 0;
      const awayAng = Math.atan2(this.y - this.lastKnownY, this.x - this.lastKnownX);
      this.vx = Math.cos(awayAng) * 260;
      this.vy = Math.sin(awayAng) * 260;
      vfx?.spawnFloatingText(this.x, this.y - 54, 'SÁT Ý BÙNG NỔ!!', '#e11d48', 16);
      vfx?.spawnPixelSparks(this.x, this.y - 16, '#a855f7', 24, 1.4);
      vfx?.spawnPixelSparks(this.x, this.y - 16, '#e11d48', 18, 1.25);
      callbacks.onCameraShake?.(10, 0.28);
      callbacks.onPhase2?.(this);
    }

    if (this.hp <= 0 && !this.isDead) {
      this.hp = 0;
      this.isDead = true;
      this.state = 'CORPSE';
      this.stateTimer = 0;
      this.stateMax = 0;
      this.vx = 0;
      this.vy = 0;
      this.dissolving = false;
      this.collapseTimer = 0.25;
      this.corpse = {
        x: this.x,
        y: this.y,
        facing: this.facing,
        rot: this.facing >= 0 ? Math.PI * 0.48 : -Math.PI * 0.48,
      };
      this.daggers = [];
      this.afterimages = [];
      this.dashChainLeft = 0;
      this.bleedDps = 0;
      this.spriteAlpha = 1;
      vfx?.spawnPixelSparks(this.x, this.y - 14, '#a855f7', 26, 1.4);
      vfx?.spawnPixelSparks(this.x, this.y - 14, '#f8fafc', 16, 1.1);
      callbacks.onCameraShake?.(12, 0.3);
    }
  }

  takeDamage(amount, vfx = null) {
    if (!this.active || this.isDead || this.defeated || this.dissolving) return 0;
    const dmg = Math.max(1, Math.round(amount));
    this.hp = Math.max(0, this.hp - dmg);
    this.hitFlash = 0.08;
    this._checkHealthThresholds(vfx);
    return dmg;
  }

  _spawnDagger(angle, speed = 520) {
    this.daggers.push({
      x: this.x + Math.cos(angle) * 20,
      y: this.y - 10 + Math.sin(angle) * 14,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      angle,
      spin: Math.random() * Math.PI * 2,
      life: 1.45,
      radius: 9,
    });
  }

  _pointBlockedByCollider(wx, wy, map) {
    if (!map?.colliders) return false;
    for (const c of map.colliders) {
      if (wx >= c.x && wx <= c.x + c.w && wy >= c.y && wy <= c.y + c.h) return true;
    }
    return false;
  }

  update(dt, player, dungeonMap, vfx, callbacks = {}) {
    if (!this.active || this.defeated) return;
    const map = dungeonMap || this.map;
    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.statusTimer > 0) this.statusTimer = Math.max(0, this.statusTimer - dt);
    if (this.confusedTimer > 0) this.confusedTimer = Math.max(0, this.confusedTimer - dt);

    // Crucial: catch direct HP mutations immediately every frame
    this._checkHealthThresholds(vfx, callbacks);

    if (this.isDead || this.state === 'CORPSE' || this.state === 'DEAD' || this.hp <= 0) {
      this.collapseTimer -= dt;
      if (this.collapseTimer <= 0 && !this.defeated) {
        this.defeated = true;
        this.active = false;
        callbacks.onDefeated?.(this.x, this.y);
      }
      return;
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].alpha -= dt * 3.8;
      if (this.afterimages[i].alpha <= 0) this.afterimages.splice(i, 1);
    }

    // Update flying silver daggers
    for (let i = this.daggers.length - 1; i >= 0; i--) {
      const dg = this.daggers[i];
      dg.life -= dt;
      dg.x += dg.vx * dt;
      dg.y += dg.vy * dt;
      dg.spin += dt * 22;

      if (
        !player.isStealthed &&
        Math.hypot(player.x - dg.x, player.y - 8 - dg.y) <= dg.radius + player.radius
      ) {
        const dmg = this.phase2 ? 22 : 20;
        if (player.takeDamage(dmg, 0, false, this, true)) {
          player.applyKnockback(dg.angle, 14, map);
          if (this.phase2) player.applyBleed(7, 2.6);
          vfx?.spawnPixelSparks(player.x, player.y - 8, '#e11d48', 8, 1.0);
          vfx?.spawnFloatingText(player.x, player.y - 34, `-${player.lastDamageTaken}`, '#f43f5e');
          callbacks.onPlayerHit?.(player.lastDamageTaken);
        }
        this.daggers.splice(i, 1);
        continue;
      }

      if (
        dg.life <= 0 ||
        dg.x < 40 ||
        dg.x > map.width - 40 ||
        dg.y < 40 ||
        dg.y > map.height - 40 ||
        this._pointBlockedByCollider(dg.x, dg.y, map)
      ) {
        vfx?.spawnPixelSparks(dg.x, dg.y, '#cbd5e1', 4, 0.7);
        this.daggers.splice(i, 1);
      }
    }

    if (this.bleedDps > 0 && this.hp > 0) {
      this.bleedTick += dt;
      if (this.bleedTick >= 1.0) {
        this.bleedTick = 0;
        const bd = this.takeDamage(this.bleedDps, vfx);
        if (bd > 0) vfx?.spawnFloatingText(this.x + 8, this.y - 48, `-${bd} Xuất huyết`, '#f87171');
        if (this.isDead || this.dissolving) return;
      }
    }

    const p2SpeedMult = this.phase2 ? 1.28 : 1.0;
    const speedMult = (this.statusTimer > 0 ? 0.55 : 1.0) * p2SpeedMult;

    if (this.phase2 && this.spriteAlpha > 0.3) {
      this.auraCd -= dt;
      if (this.auraCd <= 0) {
        this.auraCd = 0.16;
        vfx?.spawnPixelSparks(
          this.x + (Math.random() - 0.5) * 28,
          this.y - 12 + (Math.random() - 0.5) * 26,
          Math.random() < 0.5 ? '#a855f7' : '#e11d48',
          3,
          0.95
        );
      }
    }

    if (!player.isStealthed) {
      this.lastKnownX = player.x;
      this.lastKnownY = player.y;
    }

    const targetX = player.isStealthed ? this.lastKnownX : player.x;
    const targetY = player.isStealthed ? this.lastKnownY : player.y;
    const dx = targetX - this.x;
    const dy = targetY - this.y;
    const dist = Math.hypot(dx, dy) || 1;
    const facingDeadzone = 20;

    if (this.state === 'phase2_burst') {
      this.stateTimer -= dt;
      this.spriteAlpha = 1;
      const blend = 1 - Math.exp(-6 * dt);
      this.vx += (0 - this.vx) * blend;
      this.vy += (0 - this.vy) * blend;
      this._moveWithSliding(this.vx * dt, this.vy * dt, map);
      if (Math.random() < 0.45) {
        vfx?.spawnPixelSparks(this.x + (Math.random() - 0.5) * 24, this.y - 10, '#a855f7', 2, 0.9);
      }
      if (this.stateTimer <= 0) {
        this.attackPattern = 0;
        this.state = 'stealth_vanish';
        this.stateMax = 0.2;
        this.stateTimer = 0.2;
        vfx?.spawnPixelSparks(this.x, this.y - 10, '#a855f7', 16, 1.2);
      }
      return;
    }

    if (this.state === 'chase') {
      this.spriteAlpha = Math.min(1, this.spriteAlpha + dt * 6);
      if (player.isStealthed) {
        // Kang loses target when Jin-Woo is Stealthed
        if (this.confusedTimer <= 0) this.confusedTimer = 0.9;
        const perp = Math.atan2(dy, dx) + Math.PI * 0.5 * this.strafeDir;
        const desVx = Math.cos(perp) * 82 * speedMult;
        const desVy = Math.sin(perp) * 82 * speedMult;
        const blend = 1 - Math.exp(-7 * dt);
        this.vx += (desVx - this.vx) * blend;
        this.vy += (desVy - this.vy) * blend;
        this._moveWithSliding(this.vx * dt, this.vy * dt, map);
        if (Math.hypot(this.vx, this.vy) > 15) this.walkTime += dt;
        return;
      }

      if (Math.abs(dx) > facingDeadzone) this.facing = dx >= 0 ? 1 : -1;
      this.attackCd -= dt;
      this.strafeTimer -= dt;
      if (this.strafeTimer <= 0) {
        this.strafeTimer = 1.1 + Math.random() * 0.7;
        this.strafeDir = -this.strafeDir;
      }

      const idealDist = 110;
      let radialWeight = 0.95;
      if (dist < idealDist - 24) radialWeight = -0.35;
      else if (dist < idealDist + 26) radialWeight = 0.15;

      const baseAng = Math.atan2(dy, dx);
      const strafeAng = baseAng + this.strafeDir * Math.PI * 0.5;
      const moveX = Math.cos(baseAng) * radialWeight + Math.cos(strafeAng) * 0.58;
      const moveY = Math.sin(baseAng) * radialWeight + Math.sin(strafeAng) * 0.58;
      const mLen = Math.hypot(moveX, moveY) || 1;

      const desVx = (moveX / mLen) * this.baseSpeed * speedMult;
      const desVy = (moveY / mLen) * this.baseSpeed * speedMult;
      const blend = 1 - Math.exp(-9 * dt);
      this.vx += (desVx - this.vx) * blend;
      this.vy += (desVy - this.vy) * blend;
      this._moveWithSliding(this.vx * dt, this.vy * dt, map);
      if (Math.hypot(this.vx, this.vy) > 15) this.walkTime += dt;

      if (this.attackCd <= 0) {
        const moveIdx = this.attackPattern % 3;
        this.attackPattern += 1;
        this.vx *= 0.25;
        this.vy *= 0.25;
        this.aimAngle = Math.atan2(dy, dx);

        if (!this.phase2) {
          // Phase 1 ("Khinh Thường"): strictly NO Stealth — high-tempo Dash Slash, 3-Hit Flurry, 5-Dagger Fan
          if (moveIdx === 0 && dist <= 380) {
            this.state = 'dash_windup';
            this.stateMax = 0.38;
            this.stateTimer = this.stateMax;
            this.dashChainLeft = 0;
          } else if (moveIdx === 1 && dist <= 165) {
            this.state = 'flurry_windup';
            this.stateMax = 0.34;
            this.stateTimer = this.stateMax;
            this.flurryCount = 3;
            this.flurryCd = 0;
          } else {
            this.state = 'fan_windup';
            this.stateMax = 0.40;
            this.stateTimer = this.stateMax;
          }
        } else {
          // Phase 2 ("Sát Thủ Nghiêm Túc"): unlocks & prioritizes Stealth Ambush, Double Dash Slash, 6-Dagger Fan
          if (moveIdx === 0) {
            this.state = 'stealth_vanish';
            this.stateMax = 0.2;
            this.stateTimer = 0.2;
            this.stepDustCd = 0.08;
            vfx?.spawnPixelSparks(this.x, this.y - 10, '#a855f7', 16, 1.2);
          } else if (moveIdx === 1 && dist <= 400) {
            this.state = 'dash_windup';
            this.stateMax = 0.32;
            this.stateTimer = this.stateMax;
            this.dashChainLeft = 1;
          } else {
            this.state = 'fan_windup';
            this.stateMax = 0.36;
            this.stateTimer = this.stateMax;
          }
        }
      }
    } else if (this.state === 'flurry_windup') {
      this.stateTimer -= dt;
      if (!player.isStealthed) {
        this.aimAngle = Math.atan2(player.y - this.y, player.x - this.x);
      }
      if (Math.abs(Math.cos(this.aimAngle)) > 0.15) {
        this.facing = Math.cos(this.aimAngle) >= 0 ? 1 : -1;
      }
      if (this.stateTimer <= 0) {
        this.state = 'flurry_slashes';
        this.flurryCount = 3;
        this.flurryCd = 0;
      }
    } else if (this.state === 'flurry_slashes') {
      this.flurryCd -= dt;
      if (this.flurryCd <= 0 && this.flurryCount > 0) {
        this.flurryCount -= 1;
        this.flurryCd = 0.14;
        if (!player.isStealthed) {
          this.aimAngle = Math.atan2(player.y - this.y, player.x - this.x);
          this.facing = Math.cos(this.aimAngle) >= 0 ? 1 : -1;
        }
        this._moveWithSliding(Math.cos(this.aimAngle) * 26, Math.sin(this.aimAngle) * 26, map);
        this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, alpha: 0.6 });
        vfx?.playFx('sword_slash', this.x + Math.cos(this.aimAngle) * 22, this.y - 8, {
          angle: this.aimAngle + (this.flurryCount % 2 === 0 ? 0.25 : -0.25),
          scale: 0.92,
          palette: ['#3b0764', '#9333ea', '#e11d48', '#f43f5e', '#ffffff'],
        });
        vfx?.spawnPixelSlash(this.x, this.y - 8, this.aimAngle, '#f43f5e', '#a855f7', 52);

        if (!player.isStealthed && Math.hypot(player.x - this.x, player.y - this.y) <= 88) {
          const dmg = 14;
          if (player.takeDamage(dmg, 0, true, this, true)) {
            player.hitInvulnTimer = 0.11;
            player.applyKnockback(this.aimAngle, 12, map);
            vfx?.spawnPixelSparks(player.x, player.y - 10, '#f43f5e', 7, 0.95);
            vfx?.spawnFloatingText(player.x, player.y - 32, `-${player.lastDamageTaken}`, '#fb7185', 14);
            callbacks.onPlayerHit?.(player.lastDamageTaken);
          }
        }
      }
      if (this.flurryCount <= 0 && this.flurryCd <= 0) {
        this.state = 'recover';
        this.stateMax = 0.22;
        this.stateTimer = 0.22;
      }
    } else if (this.state === 'stealth_vanish') {
      this.stateTimer -= dt;
      this.spriteAlpha = Math.max(0.06, this.stateTimer / 0.2);
      if (this.stateTimer <= 0) {
        this.spriteAlpha = 0.06;
        this.state = 'stealth_stalk';
        this.stateMax = 0.56;
        this.stateTimer = 0.56;
        this.stepDustCd = 0.08;
        const flankAng = (player.angle ?? 0) + Math.PI + (Math.random() - 0.5) * 0.55;
        this.stalkX = Math.max(195, Math.min(map.width - 195, targetX + Math.cos(flankAng) * 72));
        this.stalkY = Math.max(185, Math.min(map.height - 165, targetY + Math.sin(flankAng) * 58));
      }
    } else if (this.state === 'stealth_stalk') {
      this.stateTimer -= dt;
      this.stepDustCd -= dt;
      const sx = this.stalkX - this.x;
      const sy = this.stalkY - this.y;
      const sDist = Math.hypot(sx, sy);
      if (sDist > 10) {
        const step = Math.min(sDist, 600 * dt);
        this._moveWithSliding((sx / sDist) * step, (sy / sDist) * step, map);
        if (this.stepDustCd <= 0) {
          this.stepDustCd = 0.1;
          vfx?.spawnPixelSparks(this.x, this.y + 8, '#9333ea', 2, 0.55);
        }
      }
      if (this.stateTimer <= 0) {
        if (player.isStealthed) {
          this.spriteAlpha = 1;
          this.confusedTimer = 1.0;
          this.state = 'recover';
          this.stateMax = 0.28;
          this.stateTimer = 0.28;
        } else {
          this.state = 'stealth_windup';
          this.stateMax = 0.34;
          this.stateTimer = 0.34;
          this.aimAngle = Math.atan2(player.y - this.y, player.x - this.x);
          this.facing = Math.cos(this.aimAngle) >= 0 ? 1 : -1;
        }
      }
    } else if (this.state === 'stealth_windup') {
      this.stateTimer -= dt;
      this.spriteAlpha = 0.24;
      if (this.stateTimer <= 0) {
        this.spriteAlpha = 1;
        this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, alpha: 0.78 });
        if (!player.isStealthed) {
          this.aimAngle = Math.atan2(player.y - this.y, player.x - this.x);
        }
        vfx?.playFx('heavy_cleave', this.x + Math.cos(this.aimAngle) * 22, this.y - 8, {
          angle: this.aimAngle,
          scale: 1.04,
          palette: ['#3b0764', '#7e22ce', '#a855f7', '#e11d48', '#f43f5e', '#ffffff'],
        });
        vfx?.spawnPixelSlash(this.x, this.y - 8, this.aimAngle, '#f43f5e', '#a855f7', 62);

        if (!player.isStealthed && Math.hypot(player.x - this.x, player.y - this.y) <= 98) {
          const dmg = 36;
          if (player.takeDamage(dmg, 0, false, this, true)) {
            player.applyKnockback(this.aimAngle, 28, map);
            player.applyBleed(7, 2.8);
            vfx?.spawnFloatingText(player.x, player.y - 36, `-${player.lastDamageTaken} ÁM SÁT!`, '#f43f5e', 16);
            callbacks.onPlayerHit?.(player.lastDamageTaken);
          }
        }
        this.state = 'recover';
        this.stateMax = 0.22;
        this.stateTimer = 0.22;
      }
    } else if (this.state === 'dash_windup') {
      this.stateTimer -= dt;
      if (!player.isStealthed) {
        this.aimAngle = Math.atan2(player.y - this.y, player.x - this.x);
      }
      if (Math.abs(Math.cos(this.aimAngle)) > 0.15) {
        this.facing = Math.cos(this.aimAngle) >= 0 ? 1 : -1;
      }
      if (this.stateTimer <= 0) {
        this.state = 'dash_slash';
        this.stateMax = 0.20;
        this.stateTimer = 0.20;
        this.dashDir = { x: Math.cos(this.aimAngle), y: Math.sin(this.aimAngle) };
        this.dashHitDone = false;
        this.vx = this.dashDir.x * 940 * speedMult;
        this.vy = this.dashDir.y * 940 * speedMult;
        vfx?.spawnDashStrikeTrail(this.x, this.y, this.aimAngle, false);
        vfx?.playFx('dash_strike', this.x + this.dashDir.x * 26, this.y - 8, {
          angle: this.aimAngle,
          scale: 0.92,
        });
      }
    } else if (this.state === 'dash_slash') {
      this.stateTimer -= dt;
      if (Math.random() < 0.72) {
        this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, alpha: 0.76 });
        if (this.afterimages.length > 5) this.afterimages.shift();
      }
      const subSteps = 3;
      const sx = (this.vx * dt) / subSteps;
      const sy = (this.vy * dt) / subSteps;
      for (let s = 0; s < subSteps; s++) {
        this._moveWithSliding(sx, sy, map);
        if (!this.dashHitDone && !player.isStealthed) {
          if (Math.hypot(player.x - this.x, player.y - this.y) <= this.radius + player.radius + 26) {
            this.dashHitDone = true;
            const dmg = this.phase2 ? 32 : 28;
            if (player.takeDamage(dmg, 0, false, this, true)) {
              player.applyKnockback(this.aimAngle, 28, map);
              if (this.phase2) player.applyBleed(7, 2.6);
              vfx?.playFx('crit_hit', player.x, player.y - 10, { scale: 0.8 });
              vfx?.spawnFloatingText(player.x, player.y - 36, `-${player.lastDamageTaken}`, '#e11d48', 15);
              callbacks.onPlayerHit?.(player.lastDamageTaken);
            }
          }
        }
      }

      if (this.stateTimer <= 0) {
        this.vx *= 0.3;
        this.vy *= 0.3;
        vfx?.spawnPixelSlash(this.x, this.y - 8, this.aimAngle, '#f43f5e', '#a855f7', 52);
        if (this.dashChainLeft > 0 && !player.isStealthed) {
          this.dashChainLeft -= 1;
          this.aimAngle = Math.atan2(player.y - this.y, player.x - this.x);
          this.state = 'dash_windup';
          this.stateMax = 0.24;
          this.stateTimer = 0.24;
        } else {
          this.state = 'recover';
          this.stateMax = 0.26;
          this.stateTimer = 0.26;
        }
      }
    } else if (this.state === 'fan_windup') {
      this.stateTimer -= dt;
      if (!player.isStealthed) {
        this.aimAngle = Math.atan2(player.y - this.y, player.x - this.x);
      }
      if (Math.abs(Math.cos(this.aimAngle)) > 0.15) {
        this.facing = Math.cos(this.aimAngle) >= 0 ? 1 : -1;
      }
      if (this.stateTimer <= 0) {
        const offsets = this.phase2
          ? [-0.5, -0.3, -0.1, 0.1, 0.3, 0.5]
          : [-0.48, -0.24, 0, 0.24, 0.48];
        for (const off of offsets) {
          this._spawnDagger(this.aimAngle + off, this.phase2 ? 600 : 550);
        }
        vfx?.spawnPixelSparks(this.x, this.y - 12, '#c084fc', 12, 1.05);
        this.state = 'recover';
        this.stateMax = this.phase2 ? 0.18 : 0.22;
        this.stateTimer = this.stateMax;
      }
    } else if (this.state === 'recover') {
      this.stateTimer -= dt;
      const blend = 1 - Math.exp(-8 * dt);
      this.vx += (0 - this.vx) * blend;
      this.vy += (0 - this.vy) * blend;
      this._moveWithSliding(this.vx * dt, this.vy * dt, map);
      if (this.stateTimer <= 0) {
        this.state = 'chase';
        this.attackCd = this.phase2 ? 0.4 : 0.52;
      }
    }
  }

  renderFloorEffects(ctx, camera, time) {
    if (!this.active || this.isDead || this.dissolving) return;
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    const sx = Math.round(this.x - camera.x);
    const sy = Math.round(this.y - camera.y);

    // Crisp purple-crimson floor telegraphs (no flat geometric circles/triangles)
    if (this.state === 'dash_windup') {
      const prog = Math.min(1, 1 - this.stateTimer / (this.stateMax || 0.42));
      const len = 210;
      const halfW = 16;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(this.aimAngle);
      const grad = ctx.createLinearGradient(0, 0, len, 0);
      grad.addColorStop(0, `rgba(168, 85, 247, ${(0.38 + prog * 0.24).toFixed(2)})`);
      grad.addColorStop(0.75, 'rgba(225, 29, 72, 0.28)');
      grad.addColorStop(1, 'rgba(225, 29, 72, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(10, -halfW, len, halfW * 2);

      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(10, -halfW + 2);
      ctx.lineTo(10 + len, -halfW + 2);
      ctx.moveTo(10, halfW - 2);
      ctx.lineTo(10 + len, halfW - 2);
      ctx.stroke();
      ctx.setLineDash([]);

      for (let k = 0; k < 3; k++) {
        const cx = 24 + ((prog * 190 + k * 65) % (len - 28));
        ctx.fillStyle = k === 2 ? '#fda4af' : '#c084fc';
        ctx.beginPath();
        ctx.moveTo(cx + 10, 0);
        ctx.lineTo(cx, -8);
        ctx.lineTo(cx + 3, 0);
        ctx.lineTo(cx, 8);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    } else if (this.state === 'flurry_windup') {
      const prog = Math.min(1, 1 - this.stateTimer / (this.stateMax || 0.34));
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(this.aimAngle);
      const grad = ctx.createLinearGradient(0, 0, 96, 0);
      grad.addColorStop(0, `rgba(225, 29, 72, ${(0.42 + prog * 0.32).toFixed(2)})`);
      grad.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(10, -24, 90, 48);
      ctx.strokeStyle = '#fda4af';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(14, -18);
      ctx.lineTo(86, 18);
      ctx.moveTo(14, 18);
      ctx.lineTo(86, -18);
      ctx.stroke();
      ctx.restore();
    } else if (this.state === 'fan_windup') {
      const prog = Math.min(1, 1 - this.stateTimer / (this.stateMax || 0.45));
      const offsets = this.phase2
        ? [-0.5, -0.3, -0.1, 0.1, 0.3, 0.5]
        : [-0.48, -0.24, 0, 0.24, 0.48];
      ctx.save();
      for (const off of offsets) {
        const a = this.aimAngle + off;
        ctx.strokeStyle = `rgba(216, 180, 254, ${(0.35 + prog * 0.55).toFixed(2)})`;
        ctx.lineWidth = prog > 0.72 ? 2.5 : 1.5;
        ctx.setLineDash([8, 6]);
        ctx.lineDashOffset = -time * 48;
        ctx.beginPath();
        ctx.moveTo(sx + Math.cos(a) * 18, sy + Math.sin(a) * 18);
        ctx.lineTo(sx + Math.cos(a) * 280, sy + Math.sin(a) * 280);
        ctx.stroke();
      }
      ctx.restore();
    } else if (this.state === 'stealth_windup') {
      const prog = Math.min(1, 1 - this.stateTimer / (this.stateMax || 0.38));
      const r = 64;
      ctx.save();
      ctx.strokeStyle = `rgba(225, 29, 72, ${(0.45 + prog * 0.45).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 5]);
      ctx.lineDashOffset = time * 40;
      ctx.beginPath();
      ctx.ellipse(sx, sy + 2, r, Math.round(r * 0.65), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#d8b4fe';
      ctx.beginPath();
      ctx.moveTo(sx - 22, sy - 10);
      ctx.lineTo(sx + 22, sy + 14);
      ctx.moveTo(sx + 22, sy - 10);
      ctx.lineTo(sx - 22, sy + 14);
      ctx.stroke();
      ctx.restore();
    } else if (this.phase2) {
      ctx.save();
      ctx.strokeStyle = `rgba(168, 85, 247, ${(0.45 + Math.sin(time * 8) * 0.2).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 5]);
      ctx.lineDashOffset = -time * 26;
      ctx.beginPath();
      ctx.ellipse(sx, sy + 8, 28, 10, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Active spinning silver daggers
    for (const dg of this.daggers) {
      const dx = Math.round(dg.x - camera.x);
      const dy = Math.round(dg.y - camera.y);
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(dg.angle + Math.sin(dg.spin) * 0.25);
      ctx.fillStyle = '#a855f7';
      ctx.fillRect(-10, -2, 8, 4);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-4, -2, 12, 4);
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(-7, -3, 3, 6);
      ctx.restore();
    }

    ctx.imageSmoothingEnabled = prevSmooth;
  }

  renderCorpse(ctx, camera) {
    if (!this.corpse) return;
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    const sx = Math.round(this.corpse.x - camera.x);
    const sy = Math.round(this.corpse.y - camera.y);

    ctx.fillStyle = 'rgba(127, 29, 29, 0.65)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 6, 24, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(185, 28, 28, 0.56)';
    ctx.fillRect(sx - 16, sy + 2, 7, 4);
    ctx.fillRect(sx + 11, sy + 6, 6, 3);

    if (this.spriteLoaded && this.sprite.naturalHeight > 0) {
      const dw = Math.round(this.drawHeight * (this.sprite.naturalWidth / this.sprite.naturalHeight));
      ctx.save();
      ctx.translate(sx, sy + 2);
      ctx.rotate(this.corpse.rot);
      ctx.filter = 'brightness(0.68) saturate(0.55)';
      ctx.globalAlpha = 0.92;
      ctx.drawImage(this.sprite, -Math.round(dw / 2), -Math.round(this.drawHeight / 2), dw, this.drawHeight);
      ctx.filter = 'none';
      ctx.restore();
    }
    ctx.imageSmoothingEnabled = prevSmooth;
  }

  getYSortRenderables() {
    if (!this.active || this.isDead || this.state === 'CORPSE') return [];
    return [
      {
        baseY: this.y + 12,
        draw: (ctx, camera, time) => {
          const sx = Math.round(this.x - camera.x);
          const sy = Math.round(this.y - camera.y);
          const prevSmooth = ctx.imageSmoothingEnabled;
          ctx.imageSmoothingEnabled = false;

          // Afterimages along dash/ambush path
          for (const g of this.afterimages) {
            ctx.save();
            ctx.globalAlpha = g.alpha * 0.52;
            ctx.translate(Math.round(g.x - camera.x), Math.round(g.y - camera.y - 8));
            ctx.scale(g.facing, 1);
            if (this.spriteLoaded && this.sprite.naturalHeight > 0) {
              const dw = Math.round(this.drawHeight * (this.sprite.naturalWidth / this.sprite.naturalHeight));
              ctx.filter = 'hue-rotate(250deg) saturate(2.5)';
              ctx.drawImage(this.sprite, -Math.round(dw / 2), -Math.round(this.drawHeight / 2), dw, this.drawHeight);
              ctx.filter = 'none';
            }
            ctx.restore();
          }

          // Ground shadow
          ctx.fillStyle = `rgba(0, 0, 0, ${(0.45 * this.spriteAlpha).toFixed(2)})`;
          ctx.beginPath();
          ctx.ellipse(sx, sy + 11, 14, 5, 0, 0, Math.PI * 2);
          ctx.fill();

          if (this.spriteLoaded && this.sprite.naturalHeight > 0) {
            const dw = Math.round(this.drawHeight * (this.sprite.naturalWidth / this.sprite.naturalHeight));
            let jx = 0;
            if (
              this.state === 'dash_windup' ||
              this.state === 'fan_windup' ||
              this.state === 'flurry_windup' ||
              this.state === 'stealth_windup'
            ) {
              jx = Math.round(Math.sin(time * 48) * 1.5);
            }
            ctx.save();
            ctx.translate(sx + jx, sy - 8);
            ctx.scale(this.facing, 1);
            let alpha = this.spriteAlpha;
            if (this.dissolving) alpha *= Math.max(0, this.dissolveTimer / 0.72);
            else if (this.hitFlash > 0) ctx.filter='brightness(0) invert(1)';
            ctx.globalAlpha = alpha;
            ctx.drawImage(this.sprite, -Math.round(dw / 2), -Math.round(this.drawHeight / 2), dw, this.drawHeight);
            ctx.restore();
          }

          // Confused "?" bubble if searching for Stealthed Jin-Woo
          if (this.confusedTimer > 0 && !this.isDead && !this.dissolving) {
            ctx.save();
            ctx.fillStyle = '#a855f7';
            ctx.fillRect(sx - 12, sy - 46, 24, 16);
            ctx.fillStyle = '#0f0720';
            ctx.fillRect(sx - 10, sy - 44, 20, 12);
            ctx.font = 'bold 11px Consolas, monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#facc15';
            ctx.fillText('?!', sx, sy - 34);
            ctx.restore();
          }

          ctx.imageSmoothingEnabled = prevSmooth;
        },
      },
    ];
  }
}

const CRIMSON_STEEL_PALETTE = ['#450a0a', '#7f1d1d', '#b91c1c', '#dc2626', '#ef4444', '#fca5a5', '#ffffff'];

function fillCrimsonPixelGridRect(ctx, x, y, w, h, progress, cell = 4) {
  const pulse = 0.24 + Math.sin(progress * Math.PI * 5) * 0.08 + progress * 0.36;
  ctx.fillStyle = `rgba(185, 28, 28, ${Math.min(0.62, pulse).toFixed(3)})`;
  for (let py = y; py < y + h; py += cell) {
    for (let px = x; px < x + w; px += cell) {
      if ((((px + py) / cell) | 0) % 2 === 0) {
        ctx.fillRect(px, py, cell - 1, cell - 1);
      }
    }
  }
  ctx.fillStyle = `rgba(248, 113, 113, ${(0.45 + progress * 0.5).toFixed(3)})`;
  ctx.fillRect(x, y, w, 2);
  ctx.fillRect(x, y + h - 2, w, 2);
  ctx.fillRect(x, y, 2, h);
  ctx.fillRect(x + w - 2, y, 2, h);
}

/**
 * Chapter 8 Scene 2/3 Boss: Blood-Red Commander Igris
 * - 4-frame sheet (assets/sprites/igris_boss_sheet.png?v=31), native facing LEFT (-1).
 * - Distance-based gait (Frames 0 <-> 1), Charge/Point (Frame 2), Heavy Cleave (Frame 3).
 * - Phase 1 (100%->55%): Crimson Dash Cleave, Ruler's Pull + Floor Fissure, 5-Branch Crimson Wave.
 * - Phase 2 (<55%): 0.7s Shockwave Shift -> Zig-Zag Triple Dash, Staggered Waves, 7-X Crimson Judgment.
 */
export class BloodRedIgrisBoss {
  constructor(cfg = {}, x = 1120, y = 408) {
    this.cfg = cfg || {};
    this.name = this.cfg.name || 'Hiệp Sĩ Đỏ Thẫm Igris';
    this.badgeText = this.cfg.badgeText || 'CHỈ HUY QUÂN ĐOÀN';
    this.rank = this.cfg.rank || 'S';
    this.showFullPhaseLabel = true;
    this.isArmored = true;
    this.armored = true;

    this.x = x;
    this.y = y;
    this.radius = 24;
    this.drawHeight = 80; // 1.74x Jin-Woo (46px)
    this.maxHp = this.hp = this.cfg.hp || 8200;
    this.attack = this.cfg.attack || 78;
    this.baseSpeed = this.cfg.speed || 215;
    this.phase2Threshold = this.cfg.phase2Threshold || 0.55;

    this.facing = -1; // target direction (-1 left, 1 right)
    this.visible = false;
    this.active = false;
    this.isDead = false;
    this.corpse = null;

    this.phase = 1;
    this.phase2Triggered = false;
    this.phaseShiftTimer = 0;

    this.hitFlash = 0;
    this.strikeHold = 0;
    this.recovery = 0;
    this.cooldown = 0.75;
    this.skillIndex = 0;
    this.strafeDir = 1;
    this.paceTimer = 0.65;
    this.moving = false;
    this.gaitDist = 0;
    this.gaitStep = 0;
    this.leanAngle = 0;
    this.introFrameOverride = null;

    this.warning = null;
    this.dash = null;
    this.pullState = null;
    this.multiWave = null;
    this.zigzag = null;
    this.judgment = null;
    this.projectiles = [];
    this.fissures = [];
    this.xSlashes = [];
    this.afterimages = [];
    this.auraTimer = 0;

    this.sheet = new Image();
    this.sheetLoaded = false;
    this.sheet.onload = () => {
      this.sheetLoaded = true;
    };
    this.sheet.src = './assets/sprites/igris_boss_sheet.png?v=31';
  }

  get frame() {
    if (this.introFrameOverride !== null) return this.introFrameOverride;
    if (this.warning || this.pullState?.stage === 'windup') return 2;
    if (this.phaseShiftTimer > 0 || this.strikeHold > 0) return 3;
    if (this.dash || this.moving) return this.gaitStep;
    return 0;
  }

  getPhaseLabel() {
    return this.phase === 2
      ? 'Giai đoạn 2: Sát Ý Đỏ Thẫm'
      : 'Giai đoạn 1: Kiếm Thuật & Niệm Lực';
  }

  setIntroPose(x, y, frameOverride = 0, moving = false, facing = 1) {
    this.visible = true;
    this.x = x;
    this.y = y;
    this.facing = facing;
    this.moving = moving;
    this.introFrameOverride = frameOverride;
  }

  advanceIntroWalk(dx, dy) {
    const dist = Math.hypot(dx, dy);
    this.x += dx;
    this.y += dy;
    this.moving = dist > 0.05;
    if (dist > 0.05) {
      this.gaitDist += dist;
      if (this.gaitDist >= 34) {
        this.gaitDist -= 34;
        this.gaitStep = 1 - this.gaitStep;
      }
      this.introFrameOverride = this.gaitStep;
    } else {
      this.introFrameOverride = 0;
    }
  }

  beginCombat() {
    this.visible = true;
    this.active = true;
    this.isDead = false;
    this.corpse = null;
    this.introFrameOverride = null;
    this.moving = false;
    this.cooldown = 0.55;
    this.skillIndex = 0;
  }

  resetForRetry(x = 1120, y = 548) {
    this.x = x;
    this.y = y;
    this.hp = this.maxHp;
    this.phase = 1;
    this.phase2Triggered = false;
    this.phaseShiftTimer = 0;
    this.hitFlash = 0;
    this.strikeHold = 0;
    this.recovery = 0;
    this.cooldown = 0.65;
    this.skillIndex = 0;
    this.warning = null;
    this.dash = null;
    this.pullState = null;
    this.multiWave = null;
    this.zigzag = null;
    this.judgment = null;
    this.projectiles = [];
    this.fissures = [];
    this.xSlashes = [];
    this.afterimages = [];
    this.isDead = false;
    this.corpse = null;
    this.beginCombat();
  }

  move(dx, dy, map) {
    this.x += dx;
    map.resolveCollision(this);
    this.y += dy;
    map.resolveCollision(this);
  }

  applyBleed(dps = 8, duration = 2.4) {
    this.bleedDps = Math.max(this.bleedDps || 0, dps);
    this.bleedTimer = Math.max(this.bleedTimer || 0, duration);
    if (!this.bleedTickCd || this.bleedTickCd <= 0) this.bleedTickCd = 0.7;
  }

  _clearAllHazards() {
    this.warning = null;
    this.dash = null;
    this.pullState = null;
    this.multiWave = null;
    this.zigzag = null;
    this.judgment = null;
    this.projectiles = [];
    this.fissures = [];
    this.xSlashes = [];
    this.afterimages = [];
    this.leanAngle = 0;
  }

  _die(vfx, scene) {
    this.hp = 0;
    this.isDead = true;
    this.active = false;
    this._clearAllHazards();
    this.corpse = {
      x: this.x,
      y: this.y,
      facing: this.facing,
      rot: this.facing >= 0 ? -Math.PI / 2 : Math.PI / 2,
    };
    vfx?.playFx?.('heavy_landing', this.x, this.y + 8, { scale: 1.45, palette: CRIMSON_STEEL_PALETTE });
    vfx?.spawnPixelSparks?.(this.x, this.y - 12, '#dc2626', 28, 1.35);
    scene?.triggerShake?.(10, 0.35);
    scene?.triggerFlash?.(0.35, '220, 38, 38');
  }

  _hitPlayer(player, dmg, angle, kbDist, map, vfx, scene, onHitStop) {
    if (!player.takeDamage(dmg, 0, false, this)) return false;
    if (kbDist > 0) player.applyKnockback(angle, kbDist, map);
    vfx?.spawnFloatingText?.(player.x, player.y - 36, '-' + player.lastDamageTaken, '#ef4444', 17);
    vfx?.playFx?.('crit_hit', player.x, player.y - 10, { scale: 1.15, palette: CRIMSON_STEEL_PALETTE });
    scene?.triggerShake?.(9.5, 0.22);
    scene?.triggerFlash?.(0.24, '220, 38, 38');
    onHitStop?.(0.06);
    return true;
  }

  _startPhase2(player, map, vfx, scene, onHitStop) {
    this.phase2Triggered = true;
    this.phase = 2;
    this._clearAllHazards();
    this.strikeHold = 0;
    this.phaseShiftTimer = 0.7;
    this.cooldown = 0.5;
    this.skillIndex = 0;
    vfx?.playFx?.('ground_slam', this.x, this.y + 4, { scale: 1.65, palette: CRIMSON_STEEL_PALETTE });
    vfx?.spawnPixelSparks?.(this.x, this.y - 12, '#ef4444', 30, 1.5);
    scene?.triggerShake?.(11, 0.36);
    scene?.triggerFlash?.(0.38, '185, 28, 28');
    const dist = Math.hypot(player.x - this.x, player.y - this.y);
    if (dist <= 250) {
      const ang = Math.atan2(player.y - this.y, player.x - this.x);
      this._hitPlayer(player, Math.round(this.attack * 0.9), ang, 64, map, vfx, scene, onHitStop);
    }
  }

  _pickNextSkill(dist) {
    const order =
      this.phase === 2
        ? ['zigzag_triple_dash', 'crimson_wave', 'crimson_judgment']
        : dist > 320
          ? ['crimson_wave', 'crimson_dash_cleave', 'rulers_pull']
          : ['crimson_dash_cleave', 'rulers_pull', 'crimson_wave'];
    const choice = order[this.skillIndex % order.length];
    this.skillIndex += 1;
    return choice;
  }

  _startSkill(kind, player, vfx) {
    const ang = Math.atan2(player.y - this.y, player.x - this.x);
    this.facing = Math.cos(ang) >= 0 ? 1 : -1;
    this.moving = false;

    if (kind === 'crimson_dash_cleave') {
      this.warning = { kind, x: this.x, y: this.y, angle: ang, range: 350, halfW: 42, left: 0.50, max: 0.50 };
      vfx?.spawnPixelSparks?.(this.x, this.y - 18, '#ef4444', 10, 1.0);
    } else if (kind === 'rulers_pull') {
      this.pullState = { stage: 'windup', timer: 0.42, max: 0.42, x: this.x, y: this.y, ringRadius: 360, angle: ang };
      vfx?.spawnPixelSparks?.(this.x, this.y - 16, '#fca5a5', 14, 1.2);
    } else if (kind === 'crimson_wave') {
      this.warning = { kind, x: this.x, y: this.y, angle: ang, spread: 0.52, left: 0.46, max: 0.46 };
    } else if (kind === 'zigzag_triple_dash') {
      this.zigzag = { step: 0, maxSteps: 3 };
      this.warning = { kind: 'zigzag_step', x: this.x, y: this.y, angle: ang, range: 330, halfW: 40, left: 0.28, max: 0.28 };
    } else if (kind === 'crimson_judgment') {
      const cuts = [];
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
        const r = k === 6 ? 18 : 68 + (k % 2) * 44;
        cuts.push({
          x: Math.round(player.x + Math.cos(a) * r),
          y: Math.round(player.y + Math.sin(a) * r),
          rot: a + Math.PI * 0.25,
          triggered: false,
          flash: 0.35,
        });
      }
      this.xSlashes = cuts;
      this.judgment = { stage: 'lock', timer: 0.65, max: 0.65, index: 0, stepCd: 0 };
      vfx?.spawnPixelSparks?.(player.x, player.y - 10, '#ef4444', 18, 1.2);
    }
  }

  _spawnWaveFan(angle, count, speed, dmg, offsetAngle = 0) {
    const spread = 0.54;
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : (i / (count - 1)) * 2 - 1;
      const a = angle + t * spread + offsetAngle;
      this.projectiles.push({
        x: this.x + Math.cos(a) * 34,
        y: this.y + Math.sin(a) * 34,
        angle: a,
        speed,
        dmg,
        radius: 22,
        life: 1.65,
      });
    }
  }

  _executeWarning(w, player, map, vfx, scene, onHitStop) {
    if (w.kind === 'crimson_dash_cleave' || w.kind === 'zigzag_step') {
      const isZig = w.kind === 'zigzag_step';
      const dist = isZig ? 285 : 330;
      this.dash = {
        angle: w.angle,
        elapsed: 0,
        duration: isZig ? 0.13 : 0.16,
        dist,
        dmg: Math.round(this.attack * (isZig ? 1.05 : 1.15)),
        hit: false,
        cleaveAtEnd: true,
        isZig,
      };
      this.leanAngle = Math.cos(w.angle) >= 0 ? 0.09 : -0.09;
      vfx?.spawnPixelSparks?.(this.x, this.y - 10, '#dc2626', 14, 1.25);
      return;
    }

    if (w.kind === 'crimson_wave') {
      const dmg = Math.round(this.attack * 0.85);
      const spd = this.phase === 2 ? 590 : 540;
      this.strikeHold = 0.24;
      vfx?.playFx?.('sword_slash', this.x + Math.cos(w.angle) * 42, this.y - 10, {
        angle: w.angle,
        scale: 1.55,
        palette: CRIMSON_STEEL_PALETTE,
      });
      this._spawnWaveFan(w.angle, 5, spd, dmg, 0);
      if (this.phase === 2) {
        this.multiWave = { timer: 0.28, angle: w.angle, dmg, speed: spd };
      } else {
        this.recovery = 0.34;
        this.cooldown = 1.05;
      }
    }
  }

  update(dt, player, map, vfx, scene, onHitStop) {
    if (this.isDead || !this.active) return;

    this.hitFlash = Math.max(0, this.hitFlash - dt);
    this.strikeHold = Math.max(0, this.strikeHold - dt);

    if (this.bleedTimer > 0) {
      this.bleedTimer -= dt;
      this.bleedTickCd -= dt;
      if (this.bleedTickCd <= 0) {
        this.hp = Math.max(0, this.hp - this.bleedDps);
        this.bleedTickCd = 0.9;
        vfx?.spawnFloatingText?.(this.x, this.y - 78, '-' + Math.round(this.bleedDps), '#f43f5e', 12);
      }
    }

    if (this.hp <= 0) {
      this._die(vfx, scene);
      return;
    }

    // Trigger Phase 2 at < 55% HP
    if (!this.phase2Triggered && this.hp <= this.maxHp * this.phase2Threshold) {
      this._startPhase2(player, map, vfx, scene, onHitStop);
      return;
    }

    // Decay afterimages, fissures, and X-slash flashes
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].alpha -= dt * 3.1;
      if (this.afterimages[i].alpha <= 0) this.afterimages.splice(i, 1);
    }
    for (let i = this.fissures.length - 1; i >= 0; i--) {
      this.fissures[i].life -= dt;
      if (this.fissures[i].life <= 0) this.fissures.splice(i, 1);
    }
    for (let i = this.xSlashes.length - 1; i >= 0; i--) {
      if (this.xSlashes[i].triggered) {
        this.xSlashes[i].flash -= dt;
        if (this.xSlashes[i].flash <= 0) this.xSlashes.splice(i, 1);
      }
    }

    // Update crescent sword-wave projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.x += Math.cos(pr.angle) * pr.speed * dt;
      pr.y += Math.sin(pr.angle) * pr.speed * dt;
      const hitWall = !map.canStand(pr.x, pr.y, 4);
      const hitPlayer = Math.hypot(player.x - pr.x, player.y - pr.y) <= pr.radius + player.radius;
      if (hitPlayer) {
        this._hitPlayer(player, pr.dmg, pr.angle, 24, map, vfx, scene, onHitStop);
      }
      if (hitWall || hitPlayer || pr.life <= 0) {
        vfx?.spawnPixelSparks?.(pr.x, pr.y - 6, '#dc2626', 6, 0.85);
        this.projectiles.splice(i, 1);
      }
    }

    // Phase 2 crimson aura motes
    if (this.phase === 2) {
      this.auraTimer -= dt;
      if (this.auraTimer <= 0) {
        this.auraTimer = 0.14;
        vfx?.spawnPixelSparks?.(
          this.x + (Math.random() - 0.5) * 44,
          this.y - 8 - Math.random() * 54,
          '#ef4444',
          3,
          0.95
        );
      }
    }

    // Multi-wave staggered burst
    if (this.multiWave) {
      this.multiWave.timer -= dt;
      if (this.multiWave.timer <= 0) {
        const mw = this.multiWave;
        this.multiWave = null;
        this.strikeHold = 0.24;
        vfx?.playFx?.('sword_slash', this.x + Math.cos(mw.angle) * 42, this.y - 10, {
          angle: mw.angle,
          scale: 1.55,
          palette: CRIMSON_STEEL_PALETTE,
        });
        this._spawnWaveFan(mw.angle, 5, mw.speed, mw.dmg, 0.11);
        this.recovery = 0.34;
        this.cooldown = 0.82;
      }
    }

    if (this.phaseShiftTimer > 0) {
      this.phaseShiftTimer -= dt;
      return;
    }

    // Crimson Judgment (7 X-slash blitz)
    if (this.judgment) {
      const jg = this.judgment;
      if (jg.stage === 'lock') {
        jg.timer -= dt;
        if (jg.timer <= 0) {
          jg.stage = 'blitz';
          jg.stepCd = 0;
        }
        return;
      }
      jg.stepCd -= dt;
      if (jg.stepCd <= 0) {
        const cut = this.xSlashes[jg.index];
        if (cut) {
          this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, frame: 1, alpha: 0.78 });
          const moveAng = Math.atan2(cut.y - this.y, cut.x - this.x);
          this.facing = Math.cos(moveAng) >= 0 ? 1 : -1;
          this.x = cut.x;
          this.y = cut.y;
          map.resolveCollision(this);
          cut.triggered = true;
          this.strikeHold = 0.12;
          vfx?.playFx?.('double_slash', cut.x, cut.y - 8, {
            angle: cut.rot,
            scale: 1.35,
            palette: CRIMSON_STEEL_PALETTE,
          });
          vfx?.spawnPixelSparks?.(cut.x, cut.y - 10, '#fca5a5', 10, 1.15);
          scene?.triggerShake?.(8.5, 0.16);
          if (Math.hypot(player.x - cut.x, player.y - cut.y) <= 58) {
            this._hitPlayer(player, Math.round(this.attack * 1.05), moveAng, 22, map, vfx, scene, onHitStop);
          }
          jg.index += 1;
          jg.stepCd = 0.085;
        } else {
          this.judgment = null;
          this.recovery = 0.42;
          this.cooldown = 0.92;
        }
      }
      return;
    }

    // Ruler's Pull (Telekinetic pull -> Slam with floor fissure)
    if (this.pullState) {
      const ps = this.pullState;
      ps.timer -= dt;
      if (ps.stage === 'windup') {
        if (ps.timer <= 0) {
          ps.stage = 'pull';
          ps.timer = 0.26;
          ps.max = 0.26;
          vfx?.spawnPixelSparks?.(player.x, player.y - 12, '#ef4444', 14, 1.1);
        }
        return;
      }
      if (ps.stage === 'pull') {
        // [Space] Dash immediately breaks the telekinetic grip!
        if (player.dashTimer <= 0 && Math.hypot(player.x - this.x, player.y - this.y) <= ps.ringRadius) {
          const pullToX = this.x + Math.cos(ps.angle) * 64;
          const pullToY = this.y + Math.sin(ps.angle) * 64;
          const pdx = pullToX - player.x;
          const pdy = pullToY - player.y;
          const plen = Math.hypot(pdx, pdy) || 1;
          if (plen > 24) {
            const pSpd = 660 * dt;
            player.x += (pdx / plen) * pSpd;
            map.resolveCollision(player);
            player.y += (pdy / plen) * pSpd;
            map.resolveCollision(player);
          }
        }
        if (ps.timer <= 0) {
          const slamAng = Math.atan2(player.y - this.y, player.x - this.x);
          this.facing = Math.cos(slamAng) >= 0 ? 1 : -1;
          ps.stage = 'slam_warn';
          ps.angle = slamAng;
          ps.timer = 0.42;
          ps.max = 0.42;
          ps.sx = this.x + Math.cos(slamAng) * 76;
          ps.sy = this.y + Math.sin(slamAng) * 76;
        }
        return;
      }
      if (ps.stage === 'slam_warn') {
        if (ps.timer <= 0) {
          this.strikeHold = 0.28;
          vfx?.playFx?.('ground_slam', ps.sx, ps.sy, { scale: 1.55, palette: CRIMSON_STEEL_PALETTE });
          vfx?.playFx?.('heavy_cleave', ps.sx, ps.sy - 8, {
            angle: ps.angle,
            flipX: Math.cos(ps.angle) < 0,
            scale: 1.55,
            palette: CRIMSON_STEEL_PALETTE,
          });
          this.fissures.push({ x: ps.sx, y: ps.sy, angle: ps.angle, life: 2.8, maxLife: 2.8 });
          scene?.triggerShake?.(11, 0.26);
          if (Math.hypot(player.x - ps.sx, player.y - ps.sy) <= 96) {
            this._hitPlayer(player, Math.round(this.attack * 1.25), ps.angle, 42, map, vfx, scene, onHitStop);
          }
          this.pullState = null;
          this.recovery = 0.36;
          this.cooldown = this.phase === 2 ? 0.78 : 1.05;
        }
        return;
      }
    }

    // Active Dash Cleave
    if (this.dash) {
      const d = this.dash;
      const step = (d.dist / d.duration) * dt;
      d.elapsed += dt;
      if (this.afterimages.length < 6 && Math.floor((d.elapsed / d.duration) * 5) > this.afterimages.length - 1) {
        this.afterimages.push({ x: this.x, y: this.y, facing: this.facing, frame: 1, alpha: 0.75 });
      }
      this.move(Math.cos(d.angle) * step, Math.sin(d.angle) * step, map);
      if (!d.hit && Math.hypot(player.x - this.x, player.y - this.y) <= 78) {
        d.hit = true;
        this._hitPlayer(player, Math.round(d.dmg * 0.72), d.angle, 24, map, vfx, scene, onHitStop);
      }
      if (d.elapsed >= d.duration) {
        this.leanAngle = 0;
        this.strikeHold = 0.26;
        const cx = this.x + Math.cos(d.angle) * 52;
        const cy = this.y + Math.sin(d.angle) * 52;
        vfx?.playFx?.('heavy_cleave', cx, cy - 8, {
          angle: d.angle,
          flipX: Math.cos(d.angle) < 0,
          scale: 1.55,
          palette: CRIMSON_STEEL_PALETTE,
        });
        scene?.triggerShake?.(9, 0.2);
        if (Math.hypot(player.x - cx, player.y - cy) <= 122) {
          this._hitPlayer(player, d.dmg, d.angle, 38, map, vfx, scene, onHitStop);
        }
        const wasZig = d.isZig;
        this.dash = null;
        if (wasZig && this.zigzag) {
          this.zigzag.step += 1;
          if (this.zigzag.step < this.zigzag.maxSteps) {
            const nextAng = Math.atan2(player.y - this.y, player.x - this.x);
            this.facing = Math.cos(nextAng) >= 0 ? 1 : -1;
            this.warning = { kind: 'zigzag_step', x: this.x, y: this.y, angle: nextAng, range: 330, halfW: 40, left: 0.26, max: 0.26 };
            return;
          }
          this.zigzag = null;
        }
        this.recovery = 0.30;
        this.cooldown = this.phase === 2 ? 0.74 : 0.98;
      }
      return;
    }

    // Active windup telegraph
    if (this.warning) {
      this.warning.left -= dt;
      if (this.warning.left <= 0) {
        const w = this.warning;
        this.warning = null;
        this._executeWarning(w, player, map, vfx, scene, onHitStop);
      }
      return;
    }

    if (this.recovery > 0) {
      this.recovery = Math.max(0, this.recovery - dt);
      this.moving = false;
      return;
    }

    // Movement & skill selection
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy) || 1;
    this.facing = dx >= 0 ? 1 : -1;

    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.cooldown <= 0 && !player.isStealthed) {
      const skill = this._pickNextSkill(dist);
      this._startSkill(skill, player, vfx);
      return;
    }

    this.paceTimer -= dt;
    if (this.paceTimer <= 0) {
      this.paceTimer = 0.7 + Math.random() * 0.5;
      this.strafeDir = Math.random() < 0.5 ? 1 : -1;
    }
    const spd = this.baseSpeed * (this.phase === 2 ? 1.3 : 1.0);
    const nx = dx / dist;
    const ny = dy / dist;
    let vx = 0;
    let vy = 0;
    if (dist > 140) {
      vx = (nx * 0.86 - ny * 0.24 * this.strafeDir) * spd;
      vy = (ny * 0.86 + nx * 0.24 * this.strafeDir) * spd;
    } else if (dist > 82) {
      vx = -ny * this.strafeDir * spd * 0.75;
      vy = nx * this.strafeDir * spd * 0.75;
    } else {
      vx = -nx * spd * 0.45;
      vy = -ny * spd * 0.45;
    }

    const prevX = this.x;
    const prevY = this.y;
    this.move(vx * dt, vy * dt, map);
    const moved = Math.hypot(this.x - prevX, this.y - prevY);
    this.moving = moved > 0.2;
    this.leanAngle = this.moving ? (vx >= 0 ? 0.045 : -0.045) : 0;
    if (this.moving) {
      this.gaitDist += moved;
      if (this.gaitDist >= 34) {
        this.gaitDist -= 34;
        this.gaitStep = 1 - this.gaitStep;
        vfx?.spawnPixelSparks?.(this.x, this.y + 8, this.phase === 2 ? '#ef4444' : '#94a3b8', 2, 0.55);
      }
    }
  }

  renderCorpse(ctx, cam) {
    if (!this.corpse || !this.sheetLoaded || !this.sheet.naturalHeight) return;
    const prev = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    const sx = Math.round(this.corpse.x - cam.x);
    const sy = Math.round(this.corpse.y - cam.y);
    const cellW = Math.round(this.sheet.naturalWidth / 4);
    const cellH = this.sheet.naturalHeight;
    const dw = Math.round(this.drawHeight * (cellW / cellH));

    ctx.fillStyle = 'rgba(127, 29, 29, 0.68)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 7, 38, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(sx, sy + 2);
    ctx.rotate(this.corpse.rot);
    ctx.scale(-this.corpse.facing, 1);
    ctx.filter = 'brightness(0.62) saturate(0.75)';
    ctx.globalAlpha = 0.94;
    ctx.drawImage(this.sheet, 0, 0, cellW, cellH, -Math.round(dw / 2), -Math.round(this.drawHeight / 2), dw, this.drawHeight);
    ctx.restore();
    ctx.imageSmoothingEnabled = prev;
  }

  renderFloorEffects(ctx, cam, timeSec = 0) {
    this.renderCorpse(ctx, cam);
    if (this.isDead) return;
    const prev = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    // Stone floor fissures from Ruler's Pull Slam
    for (const f of this.fissures) {
      const fx = Math.round(f.x - cam.x);
      const fy = Math.round(f.y - cam.y);
      const fade = Math.min(1, f.life / 0.8);
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(f.angle);
      ctx.globalAlpha = fade;
      ctx.fillStyle = '#09090b';
      ctx.fillRect(-52, -7, 104, 14);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-46, -3, 92, 6);
      ctx.fillStyle = '#fca5a5';
      ctx.fillRect(-34, -1, 68, 2);
      ctx.restore();
    }

    // Telekinetic Ruler's Pull ring & slam telegraph
    if (this.pullState) {
      const ps = this.pullState;
      if (ps.stage === 'windup' || ps.stage === 'pull') {
        const px = Math.round(this.x - cam.x);
        const py = Math.round(this.y - cam.y);
        const prog = 1 - Math.max(0, ps.timer) / ps.max;
        const r = ps.stage === 'windup' ? ps.ringRadius * (0.45 + prog * 0.55) : ps.ringRadius * (1 - prog * 0.65);
        ctx.save();
        ctx.strokeStyle = ps.stage === 'pull' ? 'rgba(248, 113, 113, 0.92)' : 'rgba(220, 38, 38, 0.72)';
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.ellipse(px, py, r, Math.round(r * 0.68), 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (ps.stage === 'slam_warn') {
        const sx = Math.round(ps.sx - cam.x);
        const sy = Math.round(ps.sy - cam.y);
        const prog = 1 - Math.max(0, ps.timer) / ps.max;
        fillCrimsonPixelGridRect(ctx, sx - 72, sy - 48, 144, 96, prog, 4);
      }
    }

    // Dash / 5-Branch Wave pixel telegraphs
    if (this.warning) {
      const w = this.warning;
      const prog = Math.max(0, Math.min(1, 1 - w.left / w.max));
      if (w.kind === 'crimson_wave') {
        for (let i = 0; i < 5; i++) {
          const t = (i / 4) * 2 - 1;
          const a = w.angle + t * 0.54;
          ctx.save();
          ctx.translate(Math.round(w.x - cam.x), Math.round(w.y - cam.y));
          ctx.rotate(a);
          fillCrimsonPixelGridRect(ctx, 20, -14, 340, 28, prog, 4);
          ctx.restore();
        }
      } else {
        ctx.save();
        ctx.translate(Math.round(w.x - cam.x), Math.round(w.y - cam.y));
        ctx.rotate(w.angle);
        fillCrimsonPixelGridRect(ctx, 0, -w.halfW, w.range, w.halfW * 2, prog, 4);
        ctx.restore();
      }
    }

    // 7 X-Cross Slash locks for Crimson Judgment
    for (const cut of this.xSlashes) {
      const cx = Math.round(cut.x - cam.x);
      const cy = Math.round(cut.y - cam.y);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(cut.rot);
      ctx.globalAlpha = cut.triggered ? Math.min(1, cut.flash * 2.5) : 0.72 + Math.sin(timeSec * 16) * 0.2;
      ctx.fillStyle = cut.triggered ? '#fef2f2' : '#dc2626';
      ctx.fillRect(-46, -4, 92, 8);
      ctx.fillRect(-4, -46, 8, 92);
      ctx.fillStyle = '#fca5a5';
      ctx.fillRect(-42, -1, 84, 2);
      ctx.fillRect(-1, -42, 2, 84);
      ctx.restore();
    }

    // 5-Branch Crescent Sword Wave projectiles
    for (const pr of this.projectiles) {
      const px = Math.round(pr.x - cam.x);
      const py = Math.round(pr.y - cam.y - 8);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(pr.angle);
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(-10, -24, 18, 48);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-4, -22, 14, 44);
      ctx.fillStyle = '#fee2e2';
      ctx.fillRect(4, -18, 6, 36);
      ctx.restore();
    }

    ctx.imageSmoothingEnabled = prev;
  }

  getYSortRenderables() {
    if (!this.visible || this.isDead) return [];
    return [
      {
        baseY: this.y + 12,
        draw: (ctx, cam, t = 0) => {
          if (!this.sheetLoaded || !this.sheet.naturalWidth) return;
          const prev = ctx.imageSmoothingEnabled;
          ctx.imageSmoothingEnabled = false;
          const cellW = Math.round(this.sheet.naturalWidth / 4);
          const cellH = this.sheet.naturalHeight;
          const dw = Math.round(this.drawHeight * (cellW / cellH));

          // Crimson dash afterimages
          for (const g of this.afterimages) {
            const gx = Math.round(g.x - cam.x);
            const gy = Math.round(g.y - cam.y + 12);
            ctx.save();
            ctx.translate(gx, gy);
            ctx.scale(-g.facing, 1);
            ctx.globalAlpha = g.alpha * 0.55;
            ctx.filter = 'brightness(1.25) sepia(1) hue-rotate(-38deg) saturate(4.2)';
            ctx.drawImage(
              this.sheet,
              g.frame * cellW,
              0,
              cellW,
              cellH,
              -Math.round(dw / 2),
              -this.drawHeight,
              dw,
              this.drawHeight
            );
            ctx.restore();
          }

          const sx = Math.round(this.x - cam.x);
          const sy = Math.round(this.y - cam.y + 12);

          // Ground shadow + Phase 2 blood aura ring
          ctx.save();
          if (this.phase === 2) {
            const pulse = 0.24 + Math.sin(t * 7) * 0.08;
            const g = ctx.createRadialGradient(sx, sy - 6, 8, sx, sy - 6, 62);
            g.addColorStop(0, `rgba(220, 38, 38, ${pulse.toFixed(3)})`);
            g.addColorStop(1, 'rgba(220, 38, 38, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.ellipse(sx, sy - 4, 62, 28, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
          ctx.beginPath();
          ctx.ellipse(sx, sy, Math.round(this.drawHeight * 0.34), Math.round(this.drawHeight * 0.1), 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.translate(sx, sy);
          ctx.scale(-this.facing, 1);
          if (this.leanAngle) ctx.rotate(this.leanAngle * (this.facing >= 0 ? -1 : 1));
          if (this.hitFlash > 0) ctx.filter = 'brightness(0) invert(1)';
          else if (this.phase === 2) ctx.filter = 'drop-shadow(0 0 6px rgba(239, 68, 68, 0.72))';

          ctx.drawImage(
            this.sheet,
            this.frame * cellW,
            0,
            cellW,
            cellH,
            -Math.round(dw / 2),
            -this.drawHeight,
            dw,
            this.drawHeight
          );
          ctx.restore();
          ctx.imageSmoothingEnabled = prev;
        },
      },
    ];
  }
}
