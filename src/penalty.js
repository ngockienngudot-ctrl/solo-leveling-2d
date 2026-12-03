/**
 * Desert Penalty Zone (2600x2600) with mirrored seamless tiling of assets/maps/desert_sand_tile.png,
 * seeded desert props (boulders, cracks, scorched bushes, bones/skulls), perimeter cliffs,
 * warm amber/red sandstorm tint, and Giant Desert Worm swarm AI.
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
    this.sinkholes = [];
    this.sinkingCorpses = [];
    this.spawnTimer = 0;
    this.targetWormCount = 6;
    this.survivalTimeLeft = 120;

    // Fast diagonal sandstorm pixel particles
    this.sandParticles = Array.from({ length: 95 }, () => ({
      x: Math.random() * 1400,
      y: Math.random() * 900,
      vx: -480 - Math.random() * 280,
      vy: 110 + Math.random() * 110,
      size: Math.random() > 0.5 ? 4 : 3,
    }));
  }

  reset() {
    this.enemies = [];
    this.sinkholes = [];
    this.sinkingCorpses = [];
    this.spawnTimer = 0.4;
    this.survivalTimeLeft = 120;
  }

  getInnerBounds(r) {
    return {
      minX: this.wallThickness + r,
      maxX: this.width - this.wallThickness - r,
      minY: this.wallThickness + r,
      maxY: this.height - this.wallThickness - r,
    };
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

  update(dt, player, vfx) {
    this.survivalTimeLeft = Math.max(0, this.survivalTimeLeft - dt);

    for (const p of this.sandParticles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.x < -10) p.x += 1420;
      if (p.y > 920) p.y -= 920;
    }

    const totalPending = this.enemies.length + this.sinkholes.length;
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && totalPending < this.targetWormCount) {
      this.spawnTimer = 1.6;
      const ang = Math.random() * Math.PI * 2;
      const dist = 240 + Math.random() * 220;
      const sx = Math.max(140, Math.min(this.width - 140, player.x + Math.cos(ang) * dist));
      const sy = Math.max(140, Math.min(this.height - 140, player.y + Math.sin(ang) * dist));
      this.sinkholes.push({ x: sx, y: sy, timer: 1.0, maxTimer: 1.0 });
    }

    for (let i = this.sinkholes.length - 1; i >= 0; i--) {
      const sh = this.sinkholes[i];
      sh.timer -= dt;
      if (sh.timer <= 0) {
        this.sinkholes.splice(i, 1);
        this.enemies.push({
          x: sh.x,
          y: sh.y,
          hp: 90,
          prevHp: 90,
          maxHp: 90,
          radius: 34,
          facing: sh.x > player.x ? -1 : 1,
          atkCd: 0.6,
          lungeTimer: 0,
          lungeX: 0,
          lungeY: 0,
          hitFlash: 0,
          walkTime: Math.random() * 5,
        });
        vfx?.spawnPixelSparks(sh.x, sh.y, '#d97706', 12, 1.1);
      }
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const w = this.enemies[i];
      if (w.hp < w.prevHp) {
        w.hitFlash = 0.18;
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

      if (w.atkCd > 0) w.atkCd -= dt;

      const dx = player.x - w.x;
      const dy = player.y - w.y;
      const dist = Math.hypot(dx, dy);
      if (Math.abs(dx) > 4) {
        w.facing = dx >= 0 ? 1 : -1;
      }

      const speed = 132;
      if (dist > 46) {
        w.x += (dx / dist) * speed * dt;
        w.y += (dy / dist) * speed * dt;
        w.walkTime += dt;
      } else if (w.atkCd <= 0) {
        w.atkCd = 1.45;
        const ang = Math.atan2(dy, dx);
        w.lungeX = Math.cos(ang) * 18;
        w.lungeY = Math.sin(ang) * 18;
        w.lungeTimer = 0.18;
        vfx?.spawnGoblinSlash(w.x, w.y - 10, ang);
        const dmg = 15 + Math.floor(Math.random() * 6);
        if (player.takeDamage(dmg, 0, false)) {
          vfx?.spawnFloatingText(player.x, player.y - 30, `-${dmg}`, '#ef4444');
        }
      }
    }

    for (let i = this.sinkingCorpses.length - 1; i >= 0; i--) {
      this.sinkingCorpses[i].timer -= dt;
      if (this.sinkingCorpses[i].timer <= 0) {
        this.sinkingCorpses.splice(i, 1);
      }
    }
  }

  renderFloor(ctx, camera) {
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

    // Emerging sand sinkholes
    for (const sh of this.sinkholes) {
      const prog = 1 - sh.timer / sh.maxTimer;
      const r = 18 + prog * 28;
      ctx.fillStyle = 'rgba(120, 53, 15, 0.72)';
      ctx.beginPath();
      ctx.ellipse(sh.x, sh.y, r, r * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.stroke();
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
          ctx.fillStyle = 'rgba(69, 26, 3, 0.4)';
          ctx.beginPath();
          ctx.ellipse(sx, sy + rock.r * 0.5, rock.r, rock.r * 0.45, 0, 0, Math.PI * 2);
          ctx.fill();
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
          const ratio = c.timer / c.maxTimer;
          const prevSmooth = ctx.imageSmoothingEnabled;
          ctx.imageSmoothingEnabled = false;
          if (this.wormLoaded && this.wormSprite.naturalHeight > 0) {
            const drawH = 160;
            const drawW = Math.round(drawH * (this.wormSprite.naturalWidth / this.wormSprite.naturalHeight));
            ctx.save();
            ctx.globalAlpha = ratio;
            ctx.translate(sx, Math.round(sy + (1 - ratio) * 40));
            ctx.scale(c.facing, ratio);
            ctx.drawImage(this.wormSprite, -drawW / 2, -drawH + 14, drawW, drawH);
            ctx.restore();
          }
          ctx.imageSmoothingEnabled = prevSmooth;
        },
      });
    }

    for (const w of this.enemies) {
      items.push({
        baseY: w.y + 14,
        draw: (ctx, camera) => {
          const lx = w.lungeTimer > 0 ? w.lungeX : 0;
          const ly = w.lungeTimer > 0 ? w.lungeY : 0;
          const sx = Math.round(w.x + lx - camera.x);
          const sy = Math.round(w.y + ly - camera.y);
          const bob = Math.abs(Math.sin(w.walkTime * 7)) * -4;
          const prevSmooth = ctx.imageSmoothingEnabled;
          ctx.imageSmoothingEnabled = false;

          ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
          ctx.beginPath();
          ctx.ellipse(sx, sy + 12, 46, 16, 0, 0, Math.PI * 2);
          ctx.fill();

          if (this.wormLoaded && this.wormSprite.naturalHeight > 0) {
            const drawH = 160;
            const drawW = Math.round(drawH * (this.wormSprite.naturalWidth / this.wormSprite.naturalHeight));
            ctx.save();
            ctx.translate(sx, Math.round(sy + bob));
            ctx.scale(w.facing, 1);
            if (w.hitFlash > 0) ctx.globalAlpha = 0.65;
            ctx.drawImage(this.wormSprite, -drawW / 2, -drawH + 14, drawW, drawH);
            ctx.restore();

            if (w.hitFlash > 0) {
              ctx.fillStyle = 'rgba(239, 68, 68, 0.4)';
              ctx.beginPath();
              ctx.arc(sx, sy - 60, 48, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          ctx.fillStyle = '#0f172a';
          ctx.fillRect(sx - 34, sy - 164, 68, 6);
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(sx - 34, sy - 164, 68 * (w.hp / w.maxHp), 6);

          ctx.imageSmoothingEnabled = prevSmooth;
        },
      });
    }

    return items;
  }

  renderLighting(ctx, camera) {
    // Warm amber/reddish sandstorm overlay + fast diagonal pixel sand streaks
    ctx.fillStyle = 'rgba(194, 65, 12, 0.22)';
    ctx.fillRect(0, 0, camera.width, camera.height);

    ctx.fillStyle = 'rgba(254, 215, 170, 0.62)';
    for (const p of this.sandParticles) {
      ctx.fillRect(Math.round(p.x % camera.width), Math.round(p.y % camera.height), p.size * 2, p.size);
    }
  }
}
