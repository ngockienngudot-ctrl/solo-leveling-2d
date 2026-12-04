/**
 * Hunter Ally NPCs (Leader, Fighter, Healer) with soft separation, combat ranges,
 * pixel VFX (slash, shield knockback, heal ring, magic bolt), and Double Dungeon panic.
 */
export class AllyTeam {
  constructor() {
    this.allies = [
      this._createAlly('leader', './assets/sprites/hunter_leader.png', 50, -68, 36, 'Cửa đóng chặt rồi!'),
      this._createAlly('fighter', './assets/sprites/hunter_fighter.png', 46, 68, 34, 'Tượng đá... nó vừa nhúc nhích!'),
      this._createAlly('healer', './assets/sprites/hunter_healer.png', 46, -24, 92, 'Chạy mau!'),
    ];
    this.mode = 'portal'; // 'portal' | 'follow_combat' | 'double_dungeon_follow' | 'double_dungeon_wander' | 'double_dungeon_gather' | 'flee' | 'hidden'
    this.renderScale = 1;
    this.gatherTarget = null;
    this.healTimer = 0;
    this.boltTimer = 0;
    this.burstParticles = [];
  }

  _createAlly(role, spriteSrc, drawHeight, offsetX, offsetY, panicLine) {
    const img = new Image();
    const unit = {
      role,
      x: 0,
      y: 0,
      radius: 14,
      hp: 100,
      maxHp: 100,
      facing: 1,
      drawHeight,
      offsetX,
      offsetY,
      panicLine,
      bubbleText: '',
      bubbleTimer: 0,
      alertExclamationTimer: 0,
      speed: role === 'fighter' ? 255 : 235,
      attackCooldown: 0,
      lungeX: 0,
      lungeY: 0,
      lungeTimer: 0,
      isMoving: false,
      walkTime: 0,
      wanderX: 0,
      wanderY: 0,
      wanderWait: 0,
      fled: false,
      fallen: false,
      fleeTimer: 0,
      sprite: img,
      spriteLoaded: false,
    };
    img.onload = () => {
      unit.spriteLoaded = true;
    };
    img.src = spriteSrc;
    return unit;
  }

  placeFormation(anchorX, anchorY, mode = 'portal', scale = 1) {
    this.mode = mode;
    this.renderScale = scale;
    this.burstParticles = [];
    const compactX = mode === 'portal' && scale > 1.5 ? 1.15 : scale;
    const compactY = mode === 'portal' ? (scale > 1.5 ? 0.22 : 0.35 * scale) : scale;
    for (const a of this.allies) {
      a.x = anchorX + a.offsetX * compactX;
      if (mode === 'double_dungeon_enter') {
        // Keep all 3 allies (especially Healer) tightly behind Jin-Woo so they clear the closing door by >100px
        const entryY = a.role === 'healer' ? 22 : -8;
        a.y = anchorY + entryY;
      } else {
        a.y = anchorY + a.offsetY * compactY;
      }
      a.hp = a.maxHp;
      a.facing = a.offsetX >= 0 ? -1 : 1;
      a.isMoving = false;
      a.walkTime = 0;
      a.wanderX = a.x;
      a.wanderY = a.y;
      a.wanderWait = 0.2 + Math.random() * 0.8;
      a.fled = false;
      a.fallen = false;
      a.fleeTimer = 0;
      a.bubbleText = '';
      a.bubbleTimer = 0;
      a.alertExclamationTimer = 0;
      a.lungeTimer = 0;
      a.attackCooldown = 0.35;
    }
  }

  setGatherTarget(target) {
    this.gatherTarget = target ? { x: target.x, y: target.y } : null;
  }

  haveAllGathered() {
    if (!this.gatherTarget) return false;
    for (const a of this.allies) {
      const tx = this.gatherTarget.x + a.offsetX * 1.15;
      const ty = this.gatherTarget.y + 44 + Math.abs(a.offsetY) * 0.35;
      if (Math.hypot(tx - a.x, ty - a.y) > 24) {
        return false;
      }
    }
    return true;
  }

  showAlertExclamation(role = 'fighter', duration = 3.0) {
    for (const a of this.allies) {
      if (a.role === role) {
        a.alertExclamationTimer = duration;
      }
    }
  }

  setMode(mode) {
    this.mode = mode;
    if (mode === 'flee') {
      for (const a of this.allies) {
        a.bubbleText = a.panicLine;
        a.bubbleTimer = 2.4;
        a.fleeTimer = 0;
      }
    }
  }

  strikeAllyDown(ally, vfx = null) {
    if (!ally || ally.fallen) return;
    ally.fallen = true;
    ally.isMoving = false;
    ally.bubbleText = '';
    ally.bubbleTimer = 0;
    ally.alertExclamationTimer = 0;
    if (vfx) {
      vfx.spawnPixelSparks(ally.x, ally.y - 8, '#dc2626', 14, 1.15);
      vfx.spawnPixelSparks(ally.x, ally.y - 8, '#fca5a5', 8, 0.85);
    }
  }

  triggerBeamCollapse(vfx = null) {
    if (this.mode !== 'flee') return;
    for (const a of this.allies) {
      this.strikeAllyDown(a, vfx);
    }
  }

  update(dt, player, enemies = [], fleeTarget = null, vfx = null) {
    if (this.mode === 'hidden' || this.mode === 'portal') {
      return;
    }

    for (const a of this.allies) {
      if (a.bubbleTimer > 0) a.bubbleTimer = Math.max(0, a.bubbleTimer - dt);
      if (a.alertExclamationTimer > 0) a.alertExclamationTimer = Math.max(0, a.alertExclamationTimer - dt);
      if (a.lungeTimer > 0) a.lungeTimer = Math.max(0, a.lungeTimer - dt);
    }

    if (this.mode === 'double_dungeon_enter') {
      for (const a of this.allies) {
        a.y -= 150 * dt;
        a.facing = a.offsetX <= 0 ? 1 : -1;
        a.isMoving = true;
        a.walkTime += dt;
      }
      return;
    }

    if (this.mode === 'double_dungeon_wander') {
      const centerX = 750;
      const centerY = 1000;
      for (const a of this.allies) {
        if (a.wanderWait > 0) {
          a.wanderWait -= dt;
          a.isMoving = false;
          continue;
        }
        const dist = Math.hypot(a.wanderX - a.x, a.wanderY - a.y);
        if (dist < 22) {
          a.isMoving = false;
          a.wanderWait = 1.2 + Math.random() * 1.8;
          const ang = Math.random() * Math.PI * 2;
          a.wanderX = centerX + Math.cos(ang) * (160 + Math.random() * 300);
          a.wanderY = Math.max(520, Math.min(1580, centerY + Math.sin(ang) * (180 + Math.random() * 340)));
        } else {
          this._moveToward(a, a.wanderX, a.wanderY, 130, dt);
        }
      }
      this._applySoftSeparation(player, []);
      return;
    }

    if (this.mode === 'double_dungeon_gather' && this.gatherTarget) {
      for (const a of this.allies) {
        const tx = this.gatherTarget.x + a.offsetX * 1.15;
        const ty = this.gatherTarget.y + 44 + Math.abs(a.offsetY) * 0.35;
        const dist = Math.hypot(tx - a.x, ty - a.y);
        if (dist > 14) {
          this._moveToward(a, tx, ty, 275, dt);
        } else {
          a.isMoving = false;
          a.walkTime = 0;
          a.facing = a.x <= this.gatherTarget.x ? 1 : -1;
        }
      }
      this._applySoftSeparation(player, []);
      return;
    }

    if (this.mode === 'double_dungeon_follow') {
      for (const a of this.allies) {
        const tx = player.x + a.offsetX;
        const ty = player.y + Math.abs(a.offsetY);
        const dist = Math.hypot(tx - a.x, ty - a.y);
        if (dist > 18) {
          this._moveToward(a, tx, ty, Math.max(a.speed, player.moveSpeed * 0.98), dt);
        } else {
          a.isMoving = false;
          a.walkTime = 0;
          a.facing = player.facing;
        }
      }
      this._applySoftSeparation(player, []);
      return;
    }

    if (this.mode === 'flee' && fleeTarget) {
      for (const a of this.allies) {
        if (a.fallen) continue;
        a.fleeTimer += dt;
        if (a.fleeTimer < 0.35) {
          a.isMoving = false;
          continue;
        }
        const tx = fleeTarget.x + a.offsetX * 1.25;
        const ty = Math.min(1665, fleeTarget.y);
        const dist = Math.hypot(tx - a.x, ty - a.y);
        if (dist < 22) {
          // Trapped against the sealed stone door — shake & wait for pursuing statues
          a.isMoving = false;
          a.facing = a.offsetX >= 0 ? -1 : 1;
        } else {
          this._moveToward(a, tx, ty, a.speed * 1.28, dt);
        }
      }
      return;
    }

    if (this.mode === 'follow_combat') {
      const aliveEnemies = enemies.filter((e) => e.hp > 0);
      if (this.healTimer > 0) this.healTimer -= dt;
      if (this.boltTimer > 0) this.boltTimer -= dt;

      for (const a of this.allies) {
        if (a.attackCooldown > 0) a.attackCooldown -= dt;

        if (a.role === 'healer') {
          // Healer keeps safe 130-150px distance behind Jin-Woo / away from Goblins
          let desiredX = player.x - 36;
          let desiredY = player.y + 132;
          if (aliveEnemies.length > 0) {
            const nearest = this._findNearest(a, aliveEnemies);
            const nd = Math.hypot(nearest.x - a.x, nearest.y - a.y);
            if (nd < 125) {
              const awayAng = Math.atan2(a.y - nearest.y, a.x - nearest.x);
              desiredX = a.x + Math.cos(awayAng) * 60;
              desiredY = a.y + Math.sin(awayAng) * 60;
            }
          }
          const dForm = Math.hypot(desiredX - a.x, desiredY - a.y);
          if (dForm > 18) {
            this._moveToward(a, desiredX, desiredY, a.speed * 0.9, dt);
          } else {
            a.isMoving = false;
            a.walkTime = 0;
          }

          // Healer prioritizes anyone injured (Jin-Woo or allies), otherwise fires magic bolt
          const injuredAlly = this.allies.find((u) => u.hp < u.maxHp);
          const healTarget = player.hp < player.maxHp ? player : injuredAlly;

          if (healTarget && this.healTimer <= 0) {
            this.healTimer = 1.9;
            const healAmt = 10;
            healTarget.hp = Math.min(healTarget.maxHp, healTarget.hp + healAmt);
            vfx?.spawnHealEffect(healTarget.x, healTarget.y, healAmt);
          } else if (!healTarget && aliveEnemies.length > 0 && this.boltTimer <= 0) {
            const target = this._findNearest(a, aliveEnemies);
            const dist = Math.hypot(target.x - a.x, target.y - a.y);
            if (dist <= 340) {
              this.boltTimer = 1.45;
              a.facing = target.x >= a.x ? 1 : -1;
              vfx?.spawnMagicBolt(a.x, a.y - 10, target, 10, (hitTarget, dmg) => {
                hitTarget.hp = Math.max(0, hitTarget.hp - dmg);
                vfx.spawnFloatingText(hitTarget.x, hitTarget.y - 28, `-${dmg}`, '#c084fc');
              });
            }
          }
          continue;
        }

        // Leader & Fighter melee combat (~42-48px range)
        if (aliveEnemies.length > 0) {
          const target = this._findNearest(a, aliveEnemies);
          const dist = Math.hypot(target.x - a.x, target.y - a.y);

          if (dist > 46) {
            this._moveToward(a, target.x, target.y, a.speed, dt);
          } else {
            a.isMoving = false;
            a.facing = target.x >= a.x ? 1 : -1;
            if (a.attackCooldown <= 0) {
              const ang = Math.atan2(target.y - a.y, target.x - a.x);
              a.lungeX = Math.cos(ang) * 9;
              a.lungeY = Math.sin(ang) * 9;
              a.lungeTimer = 0.14;

              if (a.role === 'fighter') {
                a.attackCooldown = 0.72;
                const dmg = 14;
                target.hp = Math.max(0, target.hp - dmg);
                vfx?.spawnPixelSlash(a.x, a.y - 6, ang, '#f8fafc', '#38bdf8', 36);
                vfx?.spawnPixelSparks(target.x, target.y - 6, '#7dd3fc', 7);
                vfx?.spawnFloatingText(target.x, target.y - 28, `-${dmg}`, '#fde047');
              } else {
                // Leader: Shield Bash shockwave + knockback
                a.attackCooldown = 0.95;
                const dmg = 11;
                target.hp = Math.max(0, target.hp - dmg);
                target.x += Math.cos(ang) * 24;
                target.y += Math.sin(ang) * 24;
                vfx?.spawnShieldShockwave(a.x, a.y - 6, ang);
                vfx?.spawnFloatingText(target.x, target.y - 28, `-${dmg}`, '#7dd3fc');
              }
            }
          }
        } else {
          const tx = player.x + a.offsetX;
          const ty = player.y + a.offsetY;
          const dist = Math.hypot(tx - a.x, ty - a.y);
          if (dist > 18) {
            this._moveToward(a, tx, ty, a.speed, dt);
          } else {
            a.isMoving = false;
            a.walkTime = 0;
          }
        }
      }

      this._applySoftSeparation(player, aliveEnemies);
    }
  }

  _findNearest(unit, list) {
    let best = list[0];
    let bestD = Math.hypot(best.x - unit.x, best.y - unit.y);
    for (const item of list) {
      const d = Math.hypot(item.x - unit.x, item.y - unit.y);
      if (d < bestD) {
        bestD = d;
        best = item;
      }
    }
    return best;
  }

  _applySoftSeparation(player, enemies) {
    const minSep = 36;
    // Separate allies from each other
    for (let i = 0; i < this.allies.length; i++) {
      for (let j = i + 1; j < this.allies.length; j++) {
        this._pushApart(this.allies[i], this.allies[j], minSep);
      }
      // Separate allies from player
      this._pushApart(this.allies[i], player, minSep, 0.8);
      // Separate allies from enemies
      for (const e of enemies) {
        this._pushApart(this.allies[i], e, minSep, 0.5);
      }
    }
  }

  _pushApart(a, b, minDist, ratioA = 0.5) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.01 && dist < minDist) {
      const push = minDist - dist;
      const nx = dx / dist;
      const ny = dy / dist;
      a.x += nx * push * ratioA;
      a.y += ny * push * ratioA;
      b.x -= nx * push * (1 - ratioA);
      b.y -= ny * push * (1 - ratioA);
    }
  }

  _moveToward(unit, tx, ty, speed, dt) {
    const dx = tx - unit.x;
    const dy = ty - unit.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return;
    unit.isMoving = true;
    unit.walkTime += dt;
    if (Math.abs(dx) > 2) {
      unit.facing = dx >= 0 ? 1 : -1;
    }
    const step = Math.min(dist, speed * dt);
    unit.x += (dx / dist) * step;
    unit.y += (dy / dist) * step;
  }

  getYSortRenderables() {
    if (this.mode === 'hidden') return [];
    const items = [];
    for (const a of this.allies) {
      if (a.fled) continue;
      items.push({
        baseY: a.y + 12,
        draw: (ctx, camera) => this._drawAlly(ctx, a, camera),
      });
    }
    return items;
  }

  _drawAlly(ctx, a, camera) {
    const lx = a.lungeTimer > 0 ? a.lungeX : 0;
    const ly = a.lungeTimer > 0 ? a.lungeY : 0;
    const sx = Math.round(a.x + lx - camera.x);
    const sy = Math.round(a.y + ly - camera.y);
    const bob = a.isMoving ? Math.abs(Math.sin(a.walkTime * 11)) * -3.5 : 0;

    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    if (a.fallen) {
      // Dark bloody pool + pixel splatters beneath collapsed teammate
      ctx.fillStyle = 'rgba(127, 29, 29, 0.72)';
      ctx.beginPath();
      ctx.ellipse(sx, sy + 6, 26, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(220, 38, 38, 0.65)';
      ctx.fillRect(sx - 20, sy + 2, 7, 4);
      ctx.fillRect(sx + 14, sy + 7, 8, 4);

      if (a.spriteLoaded && a.sprite.naturalHeight > 0) {
        const aspect = a.sprite.naturalWidth / a.sprite.naturalHeight;
        const drawH = Math.round(a.drawHeight * this.renderScale);
        const drawW = Math.round(drawH * aspect);
        ctx.save();
        ctx.translate(sx, sy + 4);
        ctx.rotate(Math.PI * 0.5 * a.facing);
        ctx.globalAlpha = 0.62;
        ctx.drawImage(a.sprite, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();
      }
      ctx.imageSmoothingEnabled = prevSmooth;
      return;
    }

    const scale = this.renderScale;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 12 * scale, 13 * scale, 5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    if (a.spriteLoaded && a.sprite.naturalHeight > 0) {
      const aspect = a.sprite.naturalWidth / a.sprite.naturalHeight;
      const drawH = Math.round(a.drawHeight * scale);
      const drawW = Math.round(drawH * aspect);
      ctx.save();
      ctx.translate(sx, Math.round(sy - 8 * scale + bob));
      ctx.scale(a.facing, 1);
      ctx.drawImage(a.sprite, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    }

    if (a.alertExclamationTimer > 0) {
      ctx.save();
      const bobAlert = Math.sin(a.alertExclamationTimer * 18) * 2;
      const boxW = 30;
      const boxH = 26;
      const bx = Math.round(sx - boxW / 2);
      const by = Math.round(sy - a.drawHeight * scale - 36 + bobAlert);

      ctx.shadowColor = 'rgba(239, 68, 68, 0.9)';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = '#fecaca';
      ctx.lineWidth = 2;
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeRect(bx, by, boxW, boxH);

      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fef2f2';
      ctx.font = '900 16px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!!', sx, by + boxH / 2 + 1);
      ctx.restore();
    } else if (a.bubbleTimer > 0 && a.bubbleText) {
      ctx.save();
      ctx.font = '600 11px "Segoe UI", sans-serif';
      const padX = 8;
      const textW = ctx.measureText(a.bubbleText).width;
      const boxW = textW + padX * 2;
      const boxH = 22;
      const bx = Math.round(sx - boxW / 2);
      const by = Math.round(sy - a.drawHeight - 22);

      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeRect(bx, by, boxW, boxH);

      ctx.fillStyle = '#fecaca';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(a.bubbleText, sx, by + boxH / 2);
      ctx.restore();
    }

    ctx.imageSmoothingEnabled = prevSmooth;
  }
}
