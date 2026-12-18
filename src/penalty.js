/**
 * Desert Penalty Zone (2600x2600) with mirrored seamless tiling of assets/maps/desert_sand_tile.png,
 * seeded desert props, Quicksand slow zones, perimeter cliffs, Sandstorm Fury (< 1:00),
 * and 5-State Burrow & Ambush Giant Desert Worm AI:
 *   UNDERGROUND -> TELEGRAPH -> ERUPT -> SURFACE_ATTACK -> SUBMERGE
 */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class DesertPenaltyMap {
  constructor() {
    this.width = 2600;
    this.height = 2600;
    this.wallThickness = 88;
    this.spawnPoint = { x: 1300, y: 1300 };

    this.bgImage = new Image();
    this.bgLoaded = false;
    this.bgImage.onload = () => {
      this.bgLoaded = true;
    };
    this.bgImage.src = './assets/maps/desert_sand_tile.png';

    this.wormSprite = new Image();
    this.wormLoaded = false;
    this.wormSprite.onload = () => {
      this.wormLoaded = true;
    };
    this.wormSprite.src = './assets/sprites/desert_worm.png';

    // Seeded deterministic desert props
    const rand = mulberry32(20261202);
    this.boulders = [];
    for (let i = 0; i < 24; i++) {
      const bx = 180 + rand() * (this.width - 360);
      const by = 180 + rand() * (this.height - 360);
      if (Math.hypot(bx - this.spawnPoint.x, by - this.spawnPoint.y) < 200) continue;
      this.boulders.push({ x: bx, y: by, r: 22 + Math.floor(rand() * 14) });
    }

    // Seeded Quicksand slow pools (-35% player speed)
    this.quicksands = [];
    for (let i = 0; i < 8; i++) {
      const qx = 260 + rand() * (this.width - 520);
      const qy = 260 + rand() * (this.height - 520);
      if (Math.hypot(qx - this.spawnPoint.x, qy - this.spawnPoint.y) < 240) continue;
      this.quicksands.push({ x: qx, y: qy, r: 76 + Math.floor(rand() * 20) });
    }

    this.cracks = Array.from({ length: 42 }, () => ({
      x: 130 + rand() * (this.width - 260),
      y: 130 + rand() * (this.height - 260),
      len: 28 + rand() * 34,
      ang: rand() * Math.PI,
    }));

    this.bushes = Array.from({ length: 30 }, () => ({
      x: 130 + rand() * (this.width - 260),
      y: 130 + rand() * (this.height - 260),
    }));

    this.bones = Array.from({ length: 18 }, () => ({
      x: 150 + rand() * (this.width - 300),
      y: 150 + rand() * (this.height - 300),
      isSkull: rand() > 0.55,
    }));

    this.enemies = [];
    this.projectiles = [];
    this.sandTrails = [];
    this.fadingPits = [];
    this.sinkingCorpses = [];
    this.spawnTimer = 0.25;
    this.targetWormCount = 5;
    this.survivalTimeLeft = 120;
    this.furyActive = false;
    this.introShowcaseActive = false;

    // Fast diagonal sandstorm pixel particles
    this.sandParticles = Array.from({ length: 120 }, () => ({
      x: Math.random() * 1400,
      y: Math.random() * 900,
      vx: -500 - Math.random() * 300,
      vy: 115 + Math.random() * 115,
      size: Math.random() > 0.45 ? 4 : 3,
    }));
  }

  reset() {
    this.enemies = [];
    this.projectiles = [];
    this.sandTrails = [];
    this.fadingPits = [];
    this.sinkingCorpses = [];
    this.spawnTimer = 0.25;
    this.targetWormCount = 5;
    this.survivalTimeLeft = 120;
    this.furyActive = false;
    this.introShowcaseActive = false;
  }

  startIntroShowcase(player, vfx) {
    this.introShowcaseActive = true;
    this.survivalTimeLeft = 120;
    this.enemies = [];
    this.projectiles = [];

    const spots = [
      { x: player.x - 235, y: player.y - 95, facing: 1, timer: 0.45, role: 'ambush' },
      { x: player.x + 245, y: player.y - 75, facing: -1, timer: 0.78, role: 'spitter' },
    ];
    for (let i = 0; i < spots.length; i++) {
      const sp = spots[i];
      const wx = Math.max(150, Math.min(this.width - 150, sp.x));
      const wy = Math.max(150, Math.min(this.height - 150, sp.y));
      this.enemies.push({
        x: wx,
        y: wy,
        hp: 90,
        prevHp: 90,
        maxHp: 90,
        radius: 34,
        facing: sp.facing,
        role: sp.role,
        state: 'TELEGRAPH',
        stateTimer: sp.timer,
        stateMaxTimer: sp.timer,
        targetX: player.x,
        targetY: player.y,
        trailCd: 0.08,
        eruptHitApplied: true,
        surfaceAtkFired: false,
        emergeProgress: 0,
        dustCd: 0.04,
        lungeTimer: 0,
        lungeX: 0,
        lungeY: 0,
        hitFlash: 0,
        swayTime: i * 1.3,
        isShowcase: true,
      });
      vfx?.spawnSandDustUp(wx, wy, 3);
    }
  }

  endIntroShowcase() {
    this.introShowcaseActive = false;
    for (const w of this.enemies) {
      w.isShowcase = false;
      if (w.state === 'INTRO_ROAR') {
        w.state = 'SURFACE_ATTACK';
        w.stateMaxTimer = 1.6;
        w.stateTimer = 1.6;
        w.surfaceAtkFired = false;
        w.emergeProgress = 1;
      }
    }
  }

  getInnerBounds(r) {
    return {
      minX: this.wallThickness + r,
      maxX: this.width - this.wallThickness - r,
      minY: this.wallThickness + r,
      maxY: this.height - this.wallThickness - r,
    };
  }

  getSpeedMultiplier(x, y) {
    for (const qs of this.quicksands) {
      if (Math.hypot(x - qs.x, y - qs.y) <= qs.r) {
        return 0.65; // -35% move speed in Quicksand
      }
    }
    return 1;
  }

  getTargetableEnemies() {
    return this.enemies.filter(
      (w) => w.state === 'ERUPT' || w.state === 'SURFACE_ATTACK' || w.state === 'SUBMERGE'
    );
  }

  resolveCollision(entity) {
    const b = this.getInnerBounds(entity.radius);
    entity.x = Math.max(b.minX, Math.min(b.maxX, entity.x));
    entity.y = Math.max(b.minY, Math.min(b.maxY, entity.y));

    for (const rock of this.boulders) {
      const dx = entity.x - rock.x;
      const dy = entity.y - rock.y;
      const dist = Math.hypot(dx, dy);
      const minD = entity.radius + rock.r;
      if (dist < minD) {
        if (dist > 0.0001) {
          entity.x = rock.x + (dx / dist) * minD;
          entity.y = rock.y + (dy / dist) * minD;
        } else {
          entity.y = rock.y + minD;
        }
      }
    }
  }

  _spawnBurrowingWorm(player, index) {
    const ang = Math.random() * Math.PI * 2;
    const dist = 250 + Math.random() * 210;
    const sx = Math.max(140, Math.min(this.width - 140, player.x + Math.cos(ang) * dist));
    const sy = Math.max(140, Math.min(this.height - 140, player.y + Math.sin(ang) * dist));

    return {
      x: sx,
      y: sy,
      hp: 90,
      prevHp: 90,
      maxHp: 90,
      radius: 34,
      facing: sx > player.x ? -1 : 1,
      role: index % 2 === 0 ? 'ambush' : 'spitter',
      state: 'UNDERGROUND', // 'UNDERGROUND' | 'TELEGRAPH' | 'ERUPT' | 'SURFACE_ATTACK' | 'SUBMERGE'
      stateTimer: 1.1 + Math.random() * 1.1,
      stateMaxTimer: 1.6,
      targetX: player.x,
      targetY: player.y,
      trailCd: 0.08,
      eruptHitApplied: false,
      surfaceAtkFired: false,
      emergeProgress: 0,
      dustCd: 0.05,
      lungeTimer: 0,
      lungeX: 0,
      lungeY: 0,
      hitFlash: 0,
      swayTime: Math.random() * 5,
    };
  }

  _fillPixelOval(ctx, cx, cy, rx, ry, step, color) {
    const gx = Math.round(cx / step) * step;
    const gy = Math.round(cy / step) * step;
    ctx.fillStyle = color;
    for (let dy = -ry; dy <= ry; dy += step) {
      for (let dx = -rx; dx <= rx; dx += step) {
        if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1) {
          ctx.fillRect(Math.round(gx + dx), Math.round(gy + dy), step, step);
        }
      }
    }
  }

  _strokePixelRing(ctx, cx, cy, rx, ry, step, color, segments = 36, dashed = false) {
    ctx.fillStyle = color;
    for (let i = 0; i < segments; i++) {
      if (dashed && i % 3 === 2) continue;
      const a = (i / segments) * Math.PI * 2;
      const px = Math.round((cx + Math.cos(a) * rx) / step) * step;
      const py = Math.round((cy + Math.sin(a) * ry) / step) * step;
      ctx.fillRect(px - Math.floor(step / 2), py - Math.floor(step / 2), step, step);
    }
  }

  _drawPixelCraterBack(ctx, sx, footY) {
    // Dark inner sand pit & rear cracked rim behind the emerging worm
    this._fillPixelOval(ctx, sx, footY + 2, 42, 14, 4, '#290f02');
    this._fillPixelOval(ctx, sx, footY, 34, 10, 4, '#451a03');
    ctx.fillStyle = '#78350f';
    for (let i = -36; i <= 36; i += 6) {
      const rx = Math.round((sx + i) / 4) * 4;
      const ry = Math.round((footY - 12 + (Math.abs(i) / 36) * 6) / 4) * 4;
      ctx.fillRect(rx - 2, ry, 6, 4);
    }
  }

  _drawPixelCraterFront(ctx, sx, footY) {
    // Jagged foreground sand lip & cracks drawn OVER worm's ground base
    const rimOffsets = [
      { dx: -40, dy: 0, w: 8, h: 6, c: '#78350f' },
      { dx: -32, dy: 4, w: 10, h: 6, c: '#b45309' },
      { dx: -22, dy: 6, w: 12, h: 6, c: '#d97706' },
      { dx: -10, dy: 8, w: 20, h: 6, c: '#f59e0b' },
      { dx: 10, dy: 6, w: 12, h: 6, c: '#d97706' },
      { dx: 22, dy: 4, w: 10, h: 6, c: '#b45309' },
      { dx: 32, dy: 0, w: 8, h: 6, c: '#78350f' },
      { dx: -28, dy: 8, w: 8, h: 4, c: '#451a03' },
      { dx: -6, dy: 12, w: 12, h: 4, c: '#451a03' },
      { dx: 18, dy: 8, w: 8, h: 4, c: '#451a03' },
      { dx: -18, dy: 2, w: 6, h: 4, c: '#fde68a' },
      { dx: 12, dy: 2, w: 6, h: 4, c: '#fde68a' },
    ];
    for (const seg of rimOffsets) {
      ctx.fillStyle = seg.c;
      const px = Math.round((sx + seg.dx) / 4) * 4;
      const py = Math.round((footY + seg.dy) / 4) * 4;
      ctx.fillRect(px, py, seg.w, seg.h);
    }
  }

  update(dt, player, vfx, onFuryStart = null) {
    if (this.introShowcaseActive) {
      this.survivalTimeLeft = 120;
      for (const p of this.sandParticles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.x < -12) p.x += 1420;
        if (p.y > 920) p.y -= 920;
      }
      for (const w of this.enemies) {
        if (w.state === 'TELEGRAPH') {
          w.stateTimer -= dt;
          w.dustCd -= dt;
          if (w.dustCd <= 0) {
            w.dustCd = 0.06;
            vfx?.spawnSandDustUp(w.x, w.y, 3);
          }
          if (Math.abs(player.x - w.x) > 4) {
            w.facing = player.x >= w.x ? 1 : -1;
          }
          if (w.stateTimer <= 0) {
            w.state = 'ERUPT';
            w.stateMaxTimer = 0.35;
            w.stateTimer = 0.35;
            w.emergeProgress = 0;
            vfx?.playFx('earth_spike', w.x, w.y + 4, { scale: 1.15, layer: 'floor' });
            vfx?.playFx('dirt_explosion', w.x, w.y - 6, { scale: 1.35 });
            vfx?.spawnGravityDebris(
              w.x,
              w.y,
              ['#5c2d16', '#92400e', '#d97706', '#fde68a'],
              18
            );
          }
        } else if (w.state === 'ERUPT') {
          w.stateTimer -= dt;
          const p = Math.min(1, 1 - w.stateTimer / w.stateMaxTimer);
          w.emergeProgress = 1 - Math.pow(1 - p, 3);
          if (w.stateTimer <= 0) {
            w.state = 'INTRO_ROAR';
            w.emergeProgress = 1;
          }
        } else if (w.state === 'INTRO_ROAR') {
          w.swayTime += dt;
          if (Math.abs(player.x - w.x) > 4) {
            w.facing = player.x >= w.x ? 1 : -1;
          }
        }
      }
      return;
    }

    this.survivalTimeLeft = Math.max(0, this.survivalTimeLeft - dt);

    // Final minute: Sandstorm Fury
    if (!this.furyActive && this.survivalTimeLeft <= 60) {
      this.furyActive = true;
      this.targetWormCount = 6;
      onFuryStart?.();
    }

    const stormSpeedMul = this.furyActive ? 1.35 : 1;
    for (const p of this.sandParticles) {
      p.x += p.vx * stormSpeedMul * dt;
      p.y += p.vy * stormSpeedMul * dt;
      if (p.x < -12) p.x += 1420;
      if (p.y > 920) p.y -= 920;
    }

    // Spawn burrowing worms up to active target count (4-6 simultaneously)
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.enemies.length < this.targetWormCount) {
      this.spawnTimer = 1.15;
      this.enemies.push(this._spawnBurrowingWorm(player, this.enemies.length));
    }

    const burrowSpeed = this.furyActive ? 258 : 215; // +20% during Sandstorm Fury
    const telegraphDur = this.furyActive ? 0.5 : 0.65;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const w = this.enemies[i];
      if (w.hp < w.prevHp) {
        w.hitFlash = 0.08;
        w.prevHp = w.hp;
      }
      if (w.hitFlash > 0) w.hitFlash = Math.max(0, w.hitFlash - dt);
      if (w.lungeTimer > 0) w.lungeTimer = Math.max(0, w.lungeTimer - dt);

      if (w.hp <= 0) {
        this.sinkingCorpses.push({ x: w.x, y: w.y, facing: w.facing, timer: 0.6, maxTimer: 0.6 });
        vfx?.spawnPixelSparks(w.x, w.y, '#b45309', 14, 1.0);
        this.enemies.splice(i, 1);
        continue;
      }

      if (w.state === 'UNDERGROUND') {
        // Predict ahead of Jin-Woo's current velocity vector to intercept his path
        const leadTime = w.role === 'ambush' ? 0.72 : 0.35;
        const desiredDist = w.role === 'spitter' ? 210 : 12;
        let tx = player.x + (player.vx || 0) * leadTime;
        let ty = player.y + (player.vy || 0) * leadTime;
        if (w.role === 'spitter') {
          const angFromPlayer = Math.atan2(w.y - player.y, w.x - player.x);
          tx = player.x + Math.cos(angFromPlayer) * desiredDist;
          ty = player.y + Math.sin(angFromPlayer) * desiredDist;
        }
        w.targetX = Math.max(130, Math.min(this.width - 130, tx));
        w.targetY = Math.max(130, Math.min(this.height - 130, ty));

        const dx = w.targetX - w.x;
        const dy = w.targetY - w.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 8) {
          w.x += (dx / dist) * burrowSpeed * dt;
          w.y += (dy / dist) * burrowSpeed * dt;
        }

        w.trailCd -= dt;
        if (w.trailCd <= 0) {
          w.trailCd = 0.085;
          this.sandTrails.push({
            x: w.x + (Math.random() - 0.5) * 14,
            y: w.y + (Math.random() - 0.5) * 10,
            r: 12 + Math.random() * 8,
            timer: 0.45,
            maxTimer: 0.45,
          });
          vfx?.spawnGravityDebris(
            w.x - (dx / (dist || 1)) * 12,
            w.y - (dy / (dist || 1)) * 8,
            ['#78350f', '#b45309', '#f59e0b', '#fde68a'],
            2
          );
        }

        w.stateTimer -= dt;
        if (w.stateTimer <= 0 || dist <= 36) {
          w.state = 'TELEGRAPH';
          w.stateMaxTimer = telegraphDur;
          w.stateTimer = telegraphDur;
          w.emergeProgress = 0;
          w.dustCd = 0.04;
        }
      } else if (w.state === 'TELEGRAPH') {
        w.stateTimer -= dt;
        w.dustCd -= dt;
        if (w.dustCd <= 0) {
          w.dustCd = 0.06;
          vfx?.spawnSandDustUp(w.x, w.y, 3);
        }
        if (Math.abs(player.x - w.x) > 4) {
          w.facing = player.x >= w.x ? 1 : -1;
        }
        if (w.stateTimer <= 0) {
          w.state = 'ERUPT';
          w.stateMaxTimer = 0.32;
          w.stateTimer = 0.32;
          w.eruptHitApplied = false;
          w.emergeProgress = 0;
          vfx?.playFx('earth_spike', w.x, w.y + 4, { scale: 1.15, layer: 'floor' });
          vfx?.playFx('dirt_explosion', w.x, w.y - 6, { scale: 1.35 });
          vfx?.spawnGravityDebris(
            w.x,
            w.y,
            ['#5c2d16', '#92400e', '#d97706', '#fde68a'],
            18
          );
        }
      } else if (w.state === 'ERUPT') {
        w.stateTimer -= dt;
        const p = Math.min(1, 1 - w.stateTimer / w.stateMaxTimer);
        w.emergeProgress = 1 - Math.pow(1 - p, 3);

        if (!w.eruptHitApplied) {
          w.eruptHitApplied = true;
          const distToPlayer = Math.hypot(player.x - w.x, player.y - w.y);
          if (distToPlayer <= 66) {
            const dmg = 18 + Math.floor(Math.random() * 5);
            if (player.takeDamage(dmg, 0, false)) {
              vfx?.spawnFloatingText(player.x, player.y - 32, `-${player.lastDamageTaken}`, '#ef4444');
            }
          }
        }

        if (w.stateTimer <= 0) {
          w.state = 'SURFACE_ATTACK';
          w.stateMaxTimer = 1.8;
          w.stateTimer = 1.8;
          w.surfaceAtkFired = false;
          w.emergeProgress = 1;
        }
      } else if (w.state === 'SURFACE_ATTACK') {
        // Rooted in crater swaying in place (never walks on surface)
        w.swayTime += dt;
        w.stateTimer -= dt;
        const dx = player.x - w.x;
        const dy = player.y - w.y;
        const dist = Math.hypot(dx, dy);
        if (Math.abs(dx) > 4) {
          w.facing = dx >= 0 ? 1 : -1;
        }

        if (!w.surfaceAtkFired && w.stateTimer <= w.stateMaxTimer - 0.55) {
          w.surfaceAtkFired = true;
          const baseAng = Math.atan2(dy, dx);
          if (dist <= 150) {
            // Short lunge bite with red claw slash
            w.lungeX = Math.cos(baseAng) * 26;
            w.lungeY = Math.sin(baseAng) * 20;
            w.lungeTimer = 0.22;
            vfx?.spawnGoblinSlash(w.x, w.y - 14, baseAng);
            if (dist <= 105) {
              const dmg = 16 + Math.floor(Math.random() * 5);
              if (player.takeDamage(dmg, 0, false)) {
                vfx?.spawnFloatingText(player.x, player.y - 32, `-${player.lastDamageTaken}`, '#ef4444');
              }
            }
          } else {
            // 3-way fan acid/sand spit projectiles
            const speed = this.furyActive ? 405 : 360;
            for (const offset of [-0.24, 0, 0.24]) {
              const ang = baseAng + offset;
              this.projectiles.push({
                x: w.x + Math.cos(ang) * 24,
                y: w.y - 26 + Math.sin(ang) * 16,
                vx: Math.cos(ang) * speed,
                vy: Math.sin(ang) * speed,
                r: 8,
                life: 2.2,
                dmg: 14,
              });
            }
            vfx?.spawnPixelSparks(w.x, w.y - 28, '#84cc16', 10, 0.9);
          }
        }

        if (w.stateTimer <= 0) {
          w.state = 'SUBMERGE';
          w.stateMaxTimer = 0.38;
          w.stateTimer = 0.38;
          vfx?.spawnGravityDebris(w.x, w.y, ['#78350f', '#b45309', '#f59e0b'], 8);
        }
      } else if (w.state === 'SUBMERGE') {
        w.stateTimer -= dt;
        const rem = Math.max(0, w.stateTimer / w.stateMaxTimer);
        w.emergeProgress = rem * rem;
        if (w.stateTimer <= 0) {
          this.fadingPits.push({ x: w.x, y: w.y, timer: 2.2, maxTimer: 2.2 });
          w.state = 'UNDERGROUND';
          w.stateMaxTimer = 1.4 + Math.random() * 1.1;
          w.stateTimer = w.stateMaxTimer;
          w.emergeProgress = 0;
        }
      }
    }

    // Update acid/sand spit projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;
      if (
        pr.life <= 0 ||
        pr.x < this.wallThickness ||
        pr.x > this.width - this.wallThickness ||
        pr.y < this.wallThickness ||
        pr.y > this.height - this.wallThickness
      ) {
        this.projectiles.splice(i, 1);
        continue;
      }
      let hitRock = false;
      for (const rock of this.boulders) {
        if (Math.hypot(pr.x - rock.x, pr.y - rock.y) <= rock.r + pr.r) {
          hitRock = true;
          break;
        }
      }
      if (hitRock) {
        vfx?.spawnPixelSparks(pr.x, pr.y, '#84cc16', 6, 0.7);
        this.projectiles.splice(i, 1);
        continue;
      }
      if (Math.hypot(pr.x - player.x, pr.y - player.y) <= player.radius + pr.r) {
        if (player.takeDamage(pr.dmg, 0, false)) {
          vfx?.spawnFloatingText(player.x, player.y - 30, `-${player.lastDamageTaken}`, '#ef4444');
        }
        vfx?.spawnPixelSparks(pr.x, pr.y, '#a3e635', 8, 0.85);
        this.projectiles.splice(i, 1);
      }
    }

    for (let i = this.sandTrails.length - 1; i >= 0; i--) {
      this.sandTrails[i].timer -= dt;
      if (this.sandTrails[i].timer <= 0) this.sandTrails.splice(i, 1);
    }

    for (let i = this.fadingPits.length - 1; i >= 0; i--) {
      this.fadingPits[i].timer -= dt;
      if (this.fadingPits[i].timer <= 0) this.fadingPits.splice(i, 1);
    }

    for (let i = this.sinkingCorpses.length - 1; i >= 0; i--) {
      this.sinkingCorpses[i].timer -= dt;
      if (this.sinkingCorpses[i].timer <= 0) this.sinkingCorpses.splice(i, 1);
    }
  }

  renderFloor(ctx, camera, time = 0) {
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    const tileSize = 520; // 5x5 mirrored seamless grid across 2600x2600
    if (this.bgLoaded && this.bgImage.naturalWidth > 0) {
      const startCol = Math.max(0, Math.floor(camera.x / tileSize));
      const endCol = Math.min(4, Math.floor((camera.x + camera.width) / tileSize));
      const startRow = Math.max(0, Math.floor(camera.y / tileSize));
      const endRow = Math.min(4, Math.floor((camera.y + camera.height) / tileSize));

      for (let row = startRow; row <= endRow; row++) {
        for (let col = startCol; col <= endCol; col++) {
          const sx = Math.round(col * tileSize - camera.x);
          const sy = Math.round(row * tileSize - camera.y);
          const flipX = col % 2 === 1 ? -1 : 1;
          const flipY = row % 2 === 1 ? -1 : 1;

          ctx.save();
          ctx.translate(sx + (flipX === -1 ? tileSize : 0), sy + (flipY === -1 ? tileSize : 0));
          ctx.scale(flipX, flipY);
          ctx.drawImage(this.bgImage, 0, 0, tileSize, tileSize);
          ctx.restore();
        }
      }
    } else {
      ctx.fillStyle = '#d99b52';
      ctx.fillRect(0, 0, camera.width, camera.height);
    }

    const ox = -Math.round(camera.x);
    const oy = -Math.round(camera.y);
    ctx.save();
    ctx.translate(ox, oy);

    // Quicksand slow pools (-35% speed, stepped pixel ovals + rotating pixel swirl blocks)
    for (const qs of this.quicksands) {
      this._fillPixelOval(ctx, qs.x, qs.y, qs.r, qs.r, 6, 'rgba(120, 53, 15, 0.42)');
      const rot = time * 1.5 + qs.x;
      for (const [ringRatio, col, cnt] of [
        [0.72, '#b45309', 14],
        [0.42, '#78350f', 9],
      ]) {
        ctx.fillStyle = col;
        const dir = ringRatio > 0.5 ? 1 : -1.3;
        for (let s = 0; s < cnt; s++) {
          const a = rot * dir + (s / cnt) * Math.PI * 1.4;
          const px = Math.round((qs.x + Math.cos(a) * qs.r * ringRatio) / 4) * 4;
          const py = Math.round((qs.y + Math.sin(a) * qs.r * ringRatio) / 4) * 4;
          ctx.fillRect(px - 2, py - 2, 4, 4);
        }
      }
    }

    // Dry earth cracks
    ctx.strokeStyle = 'rgba(120, 53, 15, 0.45)';
    ctx.lineWidth = 2;
    for (const cr of this.cracks) {
      ctx.beginPath();
      ctx.moveTo(cr.x, cr.y);
      ctx.lineTo(cr.x + Math.cos(cr.ang) * cr.len, cr.y + Math.sin(cr.ang) * cr.len);
      ctx.stroke();
    }

    // Scorched dry bushes
    for (const b of this.bushes) {
      ctx.fillStyle = '#451a03';
      ctx.fillRect(b.x - 8, b.y - 4, 16, 8);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(b.x - 5, b.y - 8, 10, 6);
    }

    // Small white bones & skulls
    for (const bn of this.bones) {
      ctx.fillStyle = '#f1f5f9';
      if (bn.isSkull) {
        ctx.fillRect(bn.x - 5, bn.y - 5, 10, 8);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(bn.x - 3, bn.y - 2, 2, 2);
        ctx.fillRect(bn.x + 1, bn.y - 2, 2, 2);
      } else {
        ctx.fillRect(bn.x - 7, bn.y - 2, 14, 4);
      }
    }

    // Dark rocky perimeter cliff walls sealing all 4 sides of 2600x2600
    const wt = this.wallThickness;
    ctx.fillStyle = '#451a03';
    ctx.fillRect(0, 0, this.width, wt);
    ctx.fillRect(0, this.height - wt, this.width, wt);
    ctx.fillRect(0, 0, wt, this.height);
    ctx.fillRect(this.width - wt, 0, wt, this.height);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(wt - 12, wt - 12, this.width - (wt - 12) * 2, 12);
    ctx.fillRect(wt - 12, this.height - wt, this.width - (wt - 12) * 2, 12);

    // Temporary fading craters after submerge (pixel blocks)
    for (const pit of this.fadingPits) {
      const alpha = (pit.timer / pit.maxTimer) * 0.7;
      ctx.save();
      ctx.globalAlpha = alpha;
      this._fillPixelOval(ctx, pit.x, pit.y + 6, 38, 16, 4, '#451a03');
      this._strokePixelRing(ctx, pit.x, pit.y + 6, 38, 16, 4, '#78350f', 24, true);
      ctx.restore();
    }

    // Underground trembling pixel sand mounds trail
    for (const tr of this.sandTrails) {
      const alpha = tr.timer / tr.maxTimer;
      const jitterX = Math.round((Math.random() - 0.5) * 4);
      const bx = Math.round((tr.x + jitterX) / 4) * 4;
      const by = Math.round(tr.y / 4) * 4;
      ctx.save();
      ctx.globalAlpha = alpha * 0.85;
      ctx.fillStyle = '#78350f';
      ctx.fillRect(bx - 12, by - 4, 24, 8);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(bx - 8, by - 8, 16, 6);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(bx - 4, by - 8, 6, 4);
      ctx.restore();
    }

    // Worm UNDERGROUND trembling mounds & TELEGRAPH pixel sinkhole warnings
    const blink = Math.floor(time * 12) % 2 === 0;
    for (const w of this.enemies) {
      if (w.state === 'UNDERGROUND') {
        // Active burrowing pixel dirt mound cluster bobbing on surface
        const jx = Math.round(Math.sin(time * 28 + w.x) * 2) * 2;
        const baseX = Math.round((w.x + jx) / 4) * 4;
        const baseY = Math.round(w.y / 4) * 4;
        for (let col = -4; col <= 4; col++) {
          const bob = Math.round(Math.sin(time * 22 + col * 1.1) * 2) * 2;
          const px = baseX + col * 4;
          const h = 12 - Math.abs(col) * 2;
          ctx.fillStyle = '#5c2d16';
          ctx.fillRect(px, baseY - Math.floor(h / 2) + bob, 4, h);
          ctx.fillStyle = col % 2 === 0 ? '#d97706' : '#92400e';
          ctx.fillRect(px, baseY - Math.floor(h / 2) + bob - 4, 4, 4);
        }
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(baseX - 4, baseY - 10, 4, 4);
        ctx.fillRect(baseX + 4, baseY - 8, 4, 4);
      } else if (w.state === 'TELEGRAPH') {
        const prog = 1 - w.stateTimer / w.stateMaxTimer;
        // Cracked dark sand core
        this._fillPixelOval(ctx, w.x, w.y + 4, 24, 12, 4, 'rgba(69, 26, 3, 0.78)');
        // 6 radiating jagged pixel crack lines
        ctx.fillStyle = '#451a03';
        for (let k = 0; k < 6; k++) {
          const ang = (k / 6) * Math.PI * 2 + 0.25;
          for (let dist = 12; dist <= 44; dist += 6) {
            const zig = ((dist / 6) % 2 === 0 ? 2 : -2);
            const cx = Math.round((w.x + Math.cos(ang) * dist + Math.sin(ang) * zig) / 4) * 4;
            const cy = Math.round((w.y + Math.sin(ang) * dist * 0.78) / 4) * 4;
            ctx.fillRect(cx - 2, cy - 2, 4, 4);
          }
        }
        // Blinking stepped red-orange pixel warning perimeter + expanding inner pixel ring
        this._strokePixelRing(
          ctx,
          w.x,
          w.y,
          58,
          46,
          4,
          blink ? '#ef4444' : '#f97316',
          44,
          true
        );
        const innerR = 16 + prog * 42;
        this._strokePixelRing(
          ctx,
          w.x,
          w.y,
          innerR,
          innerR * 0.78,
          4,
          blink ? '#fde68a' : '#dc2626',
          32,
          false
        );
      }
    }

    // Fast acid/sand spit pixel projectiles
    for (const pr of this.projectiles) {
      ctx.fillStyle = '#4d7c0f';
      ctx.fillRect(Math.round(pr.x - 6), Math.round(pr.y - 6), 12, 12);
      ctx.fillStyle = '#bef264';
      ctx.fillRect(Math.round(pr.x - 4), Math.round(pr.y - 4), 8, 8);
    }

    ctx.restore();
    ctx.imageSmoothingEnabled = prevSmooth;
  }

  getYSortRenderables() {
    const items = [];

    for (const rock of this.boulders) {
      items.push({
        baseY: rock.y + rock.r * 0.6,
        draw: (ctx, camera) => {
          const sx = Math.round(rock.x - camera.x);
          const sy = Math.round(rock.y - camera.y);
          this._fillPixelOval(
            ctx,
            sx,
            sy + rock.r * 0.5,
            rock.r,
            rock.r * 0.45,
            4,
            'rgba(69, 26, 3, 0.42)'
          );
          ctx.fillStyle = '#5c2d16';
          ctx.fillRect(sx - rock.r, sy - rock.r * 0.8, rock.r * 2, rock.r * 1.4);
          ctx.fillStyle = '#7c3f21';
          ctx.fillRect(sx - rock.r + 4, sy - rock.r * 0.8 + 4, rock.r * 1.4, rock.r * 0.6);
        },
      });
    }

    for (const c of this.sinkingCorpses) {
      items.push({
        baseY: c.y + 12,
        draw: (ctx, camera) => {
          const sx = Math.round(c.x - camera.x);
          const sy = Math.round(c.y - camera.y);
          const footY = Math.round(sy + 10);
          const ratio = c.timer / c.maxTimer;
          const prevSmooth = ctx.imageSmoothingEnabled;
          ctx.imageSmoothingEnabled = false;
          if (this.wormLoaded && this.wormSprite.naturalHeight > 0) {
            const drawH = 160;
            const drawW = Math.round(drawH * (this.wormSprite.naturalWidth / this.wormSprite.naturalHeight));
            this._drawPixelCraterBack(ctx, sx, footY);
            ctx.save();
            ctx.beginPath();
            ctx.rect(sx - drawW, footY - drawH - 24, drawW * 2, drawH + 24);
            ctx.clip();
            ctx.globalAlpha = ratio;
            ctx.translate(sx, footY + Math.round((1 - ratio) * drawH));
            ctx.scale(c.facing, 1);
            ctx.drawImage(this.wormSprite, -Math.round(drawW / 2), -drawH, drawW, drawH);
            ctx.restore();
            this._drawPixelCraterFront(ctx, sx, footY);
          }
          ctx.imageSmoothingEnabled = prevSmooth;
        },
      });
    }

    for (const w of this.enemies) {
      if (w.state === 'UNDERGROUND' || w.state === 'TELEGRAPH') continue;
      items.push({
        baseY: w.y + 14,
        draw: (ctx, camera) => {
          const lx = w.lungeTimer > 0 ? w.lungeX : 0;
          const ly = w.lungeTimer > 0 ? w.lungeY : 0;
          const sx = Math.round(w.x + lx - camera.x);
          const sy = Math.round(w.y + ly - camera.y);
          const footY = Math.round(sy + 10);
          const swayX =
            w.state === 'SURFACE_ATTACK' || w.state === 'INTRO_ROAR'
              ? Math.sin(w.swayTime * 6.5) * 4
              : 0;
          const prevSmooth = ctx.imageSmoothingEnabled;
          ctx.imageSmoothingEnabled = false;

          if (this.wormLoaded && this.wormSprite.naturalHeight > 0 && w.emergeProgress > 0.02) {
            const drawH = 160;
            const drawW = Math.round(drawH * (this.wormSprite.naturalWidth / this.wormSprite.naturalHeight));
            const offsetY = Math.round((1 - w.emergeProgress) * drawH);

            this._drawPixelCraterBack(ctx, sx, footY);

            // Ground-level horizontal clip at footY: worm rises strictly out of the sand pit without vertical squash
            ctx.save();
            ctx.beginPath();
            ctx.rect(sx - drawW, footY - drawH - 36, drawW * 2, drawH + 36);
            ctx.clip();
            ctx.translate(Math.round(sx + swayX), footY + offsetY);
            ctx.scale(w.facing, 1);
            if (w.hitFlash > 0) ctx.filter = 'brightness(0) invert(1)';
            ctx.drawImage(this.wormSprite, -Math.round(drawW / 2), -drawH, drawW, drawH);

            if (w.hitFlash > 0) {
              ctx.globalAlpha = 0.52;
              ctx.fillStyle = '#ef4444';
              const bodyVisH = Math.max(12, Math.round(drawH * w.emergeProgress));
              for (let fy = -bodyVisH; fy < -12; fy += 12) {
                ctx.fillRect(-30, fy - offsetY, 60, 6);
              }
            }
            ctx.restore();

            // Draw front crater rim OVER worm ground entry
            this._drawPixelCraterFront(ctx, sx, footY);
          }

          if (w.emergeProgress > 0.35) {
            const barY = footY - Math.round(160 * w.emergeProgress) - 10;
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(sx - 34, barY, 68, 6);
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(sx - 34, barY, Math.round(68 * (w.hp / w.maxHp)), 6);
          }

          ctx.imageSmoothingEnabled = prevSmooth;
        },
      });
    }

    return items;
  }

  renderLighting(ctx, camera) {
    // Warm amber/crimson sandstorm overlay (thickens in final minute Sandstorm Fury)
    ctx.fillStyle = this.furyActive ? 'rgba(153, 27, 27, 0.30)' : 'rgba(194, 65, 12, 0.22)';
    ctx.fillRect(0, 0, camera.width, camera.height);

    ctx.fillStyle = this.furyActive ? 'rgba(254, 202, 202, 0.76)' : 'rgba(254, 215, 170, 0.62)';
    for (const p of this.sandParticles) {
      ctx.fillRect(
        Math.round(p.x % camera.width),
        Math.round(p.y % camera.height),
        p.size * (this.furyActive ? 3 : 2),
        p.size
      );
    }
  }
}
