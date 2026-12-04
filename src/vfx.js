/**
 * Pixel-grid VFX Manager (3x3 / 4x4 px blocks, crisp stepped arcs, projectiles,
 * healing circles, explosions, and floating damage/heal numbers).
 */
export class VFXManager {
  constructor() {
    this.slashes = [];
    this.particles = [];
    this.bolts = [];
    this.healRings = [];
    this.explosions = [];
    this.floatingTexts = [];
    this.debris = [];
    this.lightnings = [];
    this.crescents = [];
  }

  clear() {
    this.slashes = [];
    this.particles = [];
    this.bolts = [];
    this.healRings = [];
    this.explosions = [];
    this.floatingTexts = [];
    this.debris = [];
    this.lightnings = [];
    this.crescents = [];
  }

  spawnCeilingDebris(x, y, count = 6) {
    for (let i = 0; i < count; i++) {
      const tx = x + (Math.random() - 0.5) * 140;
      const ty = y + (Math.random() - 0.5) * 80;
      this.debris.push({
        x: tx,
        y: ty - 110 - Math.random() * 60,
        targetY: ty,
        vy: 240 + Math.random() * 90,
        size: 4 + (i % 3) * 2,
        color: i % 2 === 0 ? '#475569' : '#334155',
      });
    }
  }

  spawnPixelLightning(x1, y1, x2, y2, color = '#fca5a5') {
    const pts = [{ x: x1, y: y1 }];
    const segs = 6;
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      pts.push({
        x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * 44,
        y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * 44,
      });
    }
    pts.push({ x: x2, y: y2 });
    this.lightnings.push({ pts, color, life: 0.22, maxLife: 0.22 });
  }

  spawnPixelSlash(x, y, angle, color = '#f8fafc', accent = '#38bdf8', radius = 34) {
    this.slashes.push({
      x,
      y,
      angle,
      color,
      accent,
      radius,
      life: 0.2,
      maxLife: 0.2,
      arcSpan: 1.4,
    });
  }

  spawnShieldShockwave(x, y, angle) {
    this.slashes.push({
      x,
      y,
      angle,
      color: '#fde047',
      accent: '#38bdf8',
      radius: 42,
      life: 0.26,
      maxLife: 0.26,
      arcSpan: 1.85,
    });
    this.spawnPixelSparks(x + Math.cos(angle) * 28, y + Math.sin(angle) * 28, '#fde047', 10);
  }

  spawnGoblinSlash(x, y, angle) {
    this.slashes.push({
      x,
      y,
      angle,
      color: '#ef4444',
      accent: '#fca5a5',
      radius: 28,
      life: 0.2,
      maxLife: 0.2,
      arcSpan: 1.2,
    });
  }

  spawnHealEffect(x, y, amount) {
    this.healRings.push({
      x,
      y: y + 10,
      radius: 22,
      life: 0.65,
      maxLife: 0.65,
    });
    for (let i = 0; i < 4; i++) {
      this.particles.push({
        kind: 'plus',
        x: x + (Math.random() - 0.5) * 26,
        y: y - 4 + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 14,
        vy: -36 - Math.random() * 20,
        size: 3,
        color: '#4ade80',
        life: 0.65,
        maxLife: 0.65,
      });
    }
    if (amount > 0) {
      this.spawnFloatingText(x, y - 28, `+${amount}`, '#4ade80');
    }
  }

  spawnMagicBolt(x, y, target, damage, onHit) {
    this.bolts.push({
      x,
      y,
      target,
      speed: 360,
      damage,
      onHit,
      trailTimer: 0,
      life: 1.6,
    });
  }

  spawnPixelSparks(x, y, color = '#38bdf8', count = 8, speedScale = 1) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (55 + Math.random() * 110) * speedScale;
      const life = 0.28 + Math.random() * 0.25;
      this.particles.push({
        kind: 'square',
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: i % 2 === 0 ? 4 : 3,
        color,
        life,
        maxLife: life,
      });
    }
  }

  spawnPixelExplosion(x, y, radius, primary = '#ef4444', secondary = '#fde047') {
    this.explosions.push({
      x,
      y,
      radius,
      primary,
      secondary,
      life: 0.36,
      maxLife: 0.36,
    });
    this.spawnPixelSparks(x, y, primary, 14, 1.4);
    this.spawnPixelSparks(x, y, secondary, 10, 1.1);
  }

  spawnGravityDebris(x, y, colors = ['#78350f', '#b45309', '#f59e0b'], count = 14) {
    for (let i = 0; i < count; i++) {
      const life = 0.42 + Math.random() * 0.28;
      this.particles.push({
        kind: 'gravity_pixel',
        x: x + (Math.random() - 0.5) * 34,
        y: y + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 240,
        vy: -(115 + Math.random() * 145),
        gravity: 540,
        groundY: y + (Math.random() * 18 - 4),
        size: Math.random() > 0.45 ? 6 : 4,
        color: colors[i % colors.length],
        life,
        maxLife: life,
      });
    }
  }

  spawnSandDustUp(x, y, count = 3) {
    const dustColors = ['#fde68a', '#f59e0b', '#b45309'];
    for (let i = 0; i < count; i++) {
      const life = 0.35 + Math.random() * 0.2;
      this.particles.push({
        kind: 'square',
        x: x + (Math.random() - 0.5) * 38,
        y: y + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 24,
        vy: -(42 + Math.random() * 48),
        size: 4,
        color: dustColors[i % dustColors.length],
        life,
        maxLife: life,
      });
    }
  }

  spawnGreatswordCrescent(x, y, angle, radius = 114, arcSpan = Math.PI * 0.65) {
    this.crescents.push({
      x,
      y,
      angle,
      radius,
      arcSpan,
      life: 0.24,
      maxLife: 0.24,
    });
  }

  spawnFloatingText(x, y, text, color = '#f8fafc') {
    this.floatingTexts.push({
      x: x + (Math.random() - 0.5) * 12,
      y,
      vy: -42,
      text,
      color,
      life: 0.75,
      maxLife: 0.75,
    });
  }

  update(dt) {
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }

    for (let i = this.crescents.length - 1; i >= 0; i--) {
      this.crescents[i].life -= dt;
      if (this.crescents[i].life <= 0) this.crescents.splice(i, 1);
    }

    for (let i = this.healRings.length - 1; i >= 0; i--) {
      this.healRings[i].life -= dt;
      if (this.healRings[i].life <= 0) this.healRings.splice(i, 1);
    }

    for (let i = this.explosions.length - 1; i >= 0; i--) {
      this.explosions[i].life -= dt;
      if (this.explosions[i].life <= 0) this.explosions.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      if (p.gravity) {
        p.vy += p.gravity * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.groundY !== undefined && p.y > p.groundY && p.vy > 0) {
        p.y = p.groundY;
        p.vy *= -0.25;
        p.vx *= 0.55;
      }
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.y += d.vy * dt;
      if (d.y >= d.targetY) {
        this.spawnPixelSparks(d.x, d.targetY, '#94a3b8', 4, 0.5);
        this.debris.splice(i, 1);
      }
    }

    for (let i = this.lightnings.length - 1; i >= 0; i--) {
      this.lightnings[i].life -= dt;
      if (this.lightnings[i].life <= 0) this.lightnings.splice(i, 1);
    }

    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt;
      if (b.life <= 0 || !b.target || b.target.hp <= 0) {
        this.bolts.splice(i, 1);
        continue;
      }

      const dx = b.target.x - b.x;
      const dy = b.target.y - b.y;
      const dist = Math.hypot(dx, dy);

      b.trailTimer -= dt;
      if (b.trailTimer <= 0) {
        b.trailTimer = 0.03;
        this.particles.push({
          kind: 'square',
          x: b.x + (Math.random() - 0.5) * 4,
          y: b.y + (Math.random() - 0.5) * 4,
          vx: 0,
          vy: 0,
          size: 3,
          color: Math.random() > 0.5 ? '#c084fc' : '#38bdf8',
          life: 0.22,
          maxLife: 0.22,
        });
      }

      if (dist <= 18) {
        b.onHit?.(b.target, b.damage);
        this.spawnPixelSparks(b.target.x, b.target.y - 6, '#c084fc', 10, 0.9);
        this.bolts.splice(i, 1);
      } else {
        b.x += (dx / dist) * b.speed * dt;
        b.y += (dy / dist) * b.speed * dt;
      }
    }
  }

  render(ctx, camera) {
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    // Pixel Heal Rings
    for (const r of this.healRings) {
      const rx = Math.round(r.x - camera.x);
      const ry = Math.round(r.y - camera.y);
      const alpha = Math.max(0, r.life / r.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#22c55e';
      const steps = 16;
      for (let s = 0; s < steps; s++) {
        const a = (s / steps) * Math.PI * 2;
        const px = Math.round((rx + Math.cos(a) * r.radius) / 3) * 3;
        const py = Math.round((ry + Math.sin(a) * (r.radius * 0.45)) / 3) * 3;
        ctx.fillRect(px, py, 3, 3);
      }
      ctx.restore();
    }

    // Stepped Pixel Slash Arcs
    for (const sl of this.slashes) {
      const sx = Math.round(sl.x - camera.x);
      const sy = Math.round(sl.y - camera.y);
      const alpha = Math.max(0, sl.life / sl.maxLife);
      const steps = 11;
      ctx.save();
      ctx.globalAlpha = alpha;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps - 0.5;
        const a = sl.angle + t * sl.arcSpan;
        const px = Math.round((sx + Math.cos(a) * sl.radius) / 3) * 3;
        const py = Math.round((sy + Math.sin(a) * sl.radius) / 3) * 3;
        ctx.fillStyle = i % 2 === 0 ? sl.color : sl.accent;
        ctx.fillRect(px - 2, py - 2, 4, 4);

        const ix = Math.round((sx + Math.cos(a) * (sl.radius - 5)) / 3) * 3;
        const iy = Math.round((sy + Math.sin(a) * (sl.radius - 5)) / 3) * 3;
        ctx.fillStyle = sl.accent;
        ctx.fillRect(ix - 1, iy - 1, 3, 3);
      }
      ctx.restore();
    }

    // Sweeping Pixel Greatsword Crescent Waves
    for (const cr of this.crescents) {
      const sx = Math.round(cr.x - camera.x);
      const sy = Math.round(cr.y - camera.y);
      const progress = 1 - cr.life / cr.maxLife;
      const alpha = Math.max(0, cr.life / cr.maxLife);
      const head = -0.5 + Math.min(1, progress * 2.1);
      const tail = Math.max(-0.5, head - 0.85);
      const steps = 26;

      ctx.save();
      ctx.globalAlpha = alpha;
      for (let i = 0; i <= steps; i++) {
        const localT = i / steps;
        const a = cr.angle + (tail + (head - tail) * localT) * cr.arcSpan;
        const taper = Math.sin(localT * Math.PI);
        const cosA = Math.cos(a);
        const sinA = Math.sin(a);

        // Outer jagged razor edge
        const outerR = cr.radius + (i % 2 === 0 ? 4 : 0);
        const ox = Math.round((sx + cosA * outerR) / 4) * 4;
        const oy = Math.round((sy + sinA * outerR) / 4) * 4;
        ctx.fillStyle = i % 2 === 0 ? '#f8fafc' : '#bae6fd';
        ctx.fillRect(ox - 2, oy - 2, i % 3 === 0 ? 6 : 4, i % 3 === 0 ? 6 : 4);

        // Mid crescent body
        const midR1 = cr.radius - 6 - Math.round(taper * 8);
        const mx1 = Math.round((sx + cosA * midR1) / 4) * 4;
        const my1 = Math.round((sy + sinA * midR1) / 4) * 4;
        ctx.fillStyle = i % 2 === 0 ? '#ef4444' : '#38bdf8';
        ctx.fillRect(mx1 - 2, my1 - 2, 4, 4);

        const midR2 = cr.radius - 12 - Math.round(taper * 6);
        const mx2 = Math.round((sx + cosA * midR2) / 4) * 4;
        const my2 = Math.round((sy + sinA * midR2) / 4) * 4;
        ctx.fillStyle = i % 2 === 0 ? '#38bdf8' : '#ef4444';
        ctx.fillRect(mx2 - 2, my2 - 2, 4, 4);

        // Inner dark-crimson trail
        if (i % 2 === 0 && taper > 0.35) {
          const innerR = cr.radius - 18;
          const ix = Math.round((sx + cosA * innerR) / 4) * 4;
          const iy = Math.round((sy + sinA * innerR) / 4) * 4;
          ctx.fillStyle = '#991b1b';
          ctx.fillRect(ix - 2, iy - 2, 4, 4);
        }
      }
      ctx.restore();
    }

    // Pixel Magic Bolts
    for (const b of this.bolts) {
      const bx = Math.round((b.x - camera.x) / 3) * 3;
      const by = Math.round((b.y - camera.y) / 3) * 3;
      ctx.fillStyle = '#a855f7';
      ctx.fillRect(bx - 5, by - 5, 10, 10);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(bx - 2, by - 2, 4, 4);
    }

    // Stepped Concentric Pixel Explosions
    for (const ex of this.explosions) {
      const cx = Math.round(ex.x - camera.x);
      const cy = Math.round(ex.y - camera.y);
      const prog = 1 - ex.life / ex.maxLife;
      const curR = ex.radius * (0.35 + prog * 0.65);
      ctx.save();
      ctx.globalAlpha = Math.max(0, ex.life / ex.maxLife);
      for (const [ringR, col] of [
        [curR, ex.primary],
        [curR * 0.62, ex.secondary],
      ]) {
        ctx.fillStyle = col;
        const pts = 24;
        for (let i = 0; i < pts; i++) {
          const a = (i / pts) * Math.PI * 2;
          const px = Math.round((cx + Math.cos(a) * ringR) / 4) * 4;
          const py = Math.round((cy + Math.sin(a) * ringR) / 4) * 4;
          ctx.fillRect(px - 2, py - 2, 4, 4);
        }
      }
      ctx.restore();
    }

    // Square Pixel Particles & '+' Heal Icons
    for (const p of this.particles) {
      const px = Math.round((p.x - camera.x) / 2) * 2;
      const py = Math.round((p.y - camera.y) / 2) * 2;
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      if (p.kind === 'plus') {
        ctx.fillRect(px - 4, py - 1, 9, 3);
        ctx.fillRect(px - 1, py - 4, 3, 9);
      } else {
        ctx.fillRect(px - Math.floor(p.size / 2), py - Math.floor(p.size / 2), p.size, p.size);
      }
      ctx.restore();
    }

    // Falling Ceiling Debris
    for (const d of this.debris) {
      const dx = Math.round((d.x - camera.x) / 2) * 2;
      const dy = Math.round((d.y - camera.y) / 2) * 2;
      const ty = Math.round((d.targetY - camera.y) / 2) * 2;
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(dx - 3, ty - 1, 6, 3);
      ctx.fillStyle = d.color;
      ctx.fillRect(dx - Math.floor(d.size / 2), dy - Math.floor(d.size / 2), d.size, d.size);
    }

    // Pixel Lightning Bolts
    for (const ln of this.lightnings) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ln.life / ln.maxLife);
      ctx.strokeStyle = ln.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ln.pts.forEach((pt, idx) => {
        const px = Math.round((pt.x - camera.x) / 4) * 4;
        const py = Math.round((pt.y - camera.y) / 4) * 4;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.restore();
    }

    // Floating Pixel Damage / Heal Numbers
    ctx.save();
    ctx.font = 'bold 13px "Consolas", "Courier New", monospace';
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      const tx = Math.round(ft.x - camera.x);
      const ty = Math.round(ft.y - camera.y);
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.fillStyle = '#090b10';
      ctx.fillText(ft.text, tx + 1, ty + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, tx, ty);
    }
    ctx.restore();

    ctx.imageSmoothingEnabled = prevSmooth;
  }
}
