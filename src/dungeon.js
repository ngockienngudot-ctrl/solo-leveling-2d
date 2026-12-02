/**
 * Double Dungeon 2.5D circular arena (2600x2600) using assets/maps/double_dungeon.jpg,
 * circular boundary + sealed carpet gate, 12 perimeter sub-statues, Statue of God monument,
 * and glowing 3-rules altar at (0.5*W, 0.20*H).
 */
export class Dungeon {
  constructor() {
    this.width = 2600;
    this.height = 2600;
    this.centerX = this.width * 0.5;
    this.centerY = this.height * 0.5;
    this.arenaRadius = this.width * 0.465; // ~1209px

    this.doorSealed = false;
    this.statuesAwakened = false;

    // Key story coordinates
    this.spawnPoint = { x: this.width * 0.5, y: this.height * 0.88 };
    this.altarCenter = { x: this.width * 0.5, y: this.height * 0.2 };
    this.statueOfGodPos = { x: this.width * 0.5, y: this.height * 0.1 };
    this.statueBaseRadius = 64;

    // Statue eye positions in world space (synced with sprite draw size)
    this.statueDrawHeight = 256;
    this.statueEyesOffset = { leftX: -32, rightX: 32, y: -118 };

    // 12 sub-statues placed on the 12 stone pedestals around the circular wall
    const pedestalRadius = this.width * 0.415;
    const anglesDeg = [-114, -139, -163, 162, 139, 116, -66, -41, -17, 18, 41, 64];
    this.subStatues = anglesDeg.map((deg) => {
      const rad = (deg * Math.PI) / 180;
      return {
        x: this.centerX + Math.cos(rad) * pedestalRadius,
        y: this.centerY + Math.sin(rad) * pedestalRadius,
        baseRadius: 22,
        drawHeight: 126,
      };
    });

    // Load map background & Statue of God pixel sprite
    this.mapImage = new Image();
    this.mapLoaded = false;
    this.mapImage.onload = () => {
      this.mapLoaded = true;
    };
    this.mapImage.src = './assets/maps/double_dungeon.jpg';

    this.statueSprite = new Image();
    this.statueLoaded = false;
    this.statueSprite.onload = () => {
      this.statueLoaded = true;
    };
    this.statueSprite.src = './assets/sprites/statue_of_god.png';

    this.lightCanvas = document.createElement('canvas');
    this.lightCtx = this.lightCanvas.getContext('2d');
  }

  sealHallDoor() {
    this.doorSealed = true;
  }

  unsealHallDoor() {
    this.doorSealed = false;
  }

  getZoneAt(_worldX, worldY) {
    if (worldY < this.height * 0.72) return 'statue_hall';
    return 'entry_hall';
  }

  isNearAltar(worldX, worldY, maxDist = 115) {
    const dx = worldX - this.altarCenter.x;
    const dy = worldY - this.altarCenter.y;
    return dx * dx + dy * dy <= maxDist * maxDist;
  }

  getStatueEyePositions() {
    const baseY = this.statueOfGodPos.y + 30;
    return [
      {
        x: this.statueOfGodPos.x + this.statueEyesOffset.leftX,
        y: baseY + this.statueEyesOffset.y,
      },
      {
        x: this.statueOfGodPos.x + this.statueEyesOffset.rightX,
        y: baseY + this.statueEyesOffset.y,
      },
    ];
  }

  /**
   * Resolve circular arena wall, bottom carpet corridor, and statue base hitboxes.
   */
  resolveCollision(entity) {
    const r = entity.radius;

    // 1. Circular outer wall with optional open purple-carpet entrance at 6 o'clock
    const dx = entity.x - this.centerX;
    const dy = entity.y - this.centerY;
    const dist = Math.hypot(dx, dy);
    const maxR = this.arenaRadius - r;

    const inCarpetCorridor =
      !this.doorSealed &&
      dy > 0 &&
      Math.abs(dx) <= 125 - r &&
      entity.y <= this.height - 40 - r;

    if (dist > maxR && !inCarpetCorridor) {
      if (dist > 0.0001) {
        entity.x = this.centerX + (dx / dist) * maxR;
        entity.y = this.centerY + (dy / dist) * maxR;
      }
    }

    // Clamp inside world bounds
    entity.x = Math.max(r, Math.min(this.width - r, entity.x));
    entity.y = Math.max(r, Math.min(this.height - 40 - r, entity.y));

    // 2. Statue of God foot base collision
    this._pushOutCircle(entity, this.statueOfGodPos.x, this.statueOfGodPos.y + 10, this.statueBaseRadius);

    // 3. 12 Sub-statue foot base collisions
    for (const st of this.subStatues) {
      this._pushOutCircle(entity, st.x, st.y, st.baseRadius);
    }
  }

  _pushOutCircle(entity, cx, cy, obstacleRadius) {
    const dx = entity.x - cx;
    const dy = entity.y - cy;
    const dist = Math.hypot(dx, dy);
    const minDist = entity.radius + obstacleRadius;
    if (dist < minDist) {
      if (dist > 0.0001) {
        entity.x = cx + (dx / dist) * minDist;
        entity.y = cy + (dy / dist) * minDist;
      } else {
        entity.y = cy + minDist;
      }
    }
  }

  renderFloor(ctx, camera, time) {
    if (this.mapLoaded) {
      ctx.drawImage(
        this.mapImage,
        -Math.round(camera.x),
        -Math.round(camera.y),
        this.width,
        this.height
      );
    } else {
      ctx.fillStyle = '#12161f';
      ctx.fillRect(0, 0, camera.width, camera.height);
    }

    // Sealed red rune barrier across the purple carpet entrance when Boss starts
    if (this.doorSealed) {
      const gateX = this.centerX - camera.x;
      const gateY = this.centerY + this.arenaRadius - 18 - camera.y;
      const pulse = 0.65 + Math.sin(time * 6) * 0.25;
      ctx.save();
      ctx.strokeStyle = `rgba(239, 68, 68, ${pulse})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(gateX - 135, gateY);
      ctx.lineTo(gateX + 135, gateY);
      ctx.stroke();
      ctx.restore();
    }
  }

  /**
   * Returns Y-sortable renderables for Altar, Statue of God, and 12 Sub-Statues.
   */
  getYSortRenderables(bossEyeGlow = 0) {
    const items = [];

    // 3-Rules Altar at (0.5*W, 0.20*H)
    items.push({
      baseY: this.altarCenter.y + 18,
      draw: (ctx, camera, time) => this._drawAltar(ctx, camera, time),
    });

    // Giant Statue of God at 12 o'clock
    items.push({
      baseY: this.statueOfGodPos.y + 34,
      draw: (ctx, camera, time) => this._drawStatueOfGod(ctx, camera, time, bossEyeGlow),
    });

    // 12 Perimeter Sub-Statues
    for (const st of this.subStatues) {
      items.push({
        baseY: st.y + 14,
        draw: (ctx, camera, time) => this._drawSubStatue(ctx, st, camera, time),
      });
    }

    return items;
  }

  _drawAltar(ctx, camera, time) {
    const ax = Math.round(this.altarCenter.x - camera.x);
    const ay = Math.round(this.altarCenter.y - camera.y);
    if (ax < -90 || ay < -90 || ax > camera.width + 90 || ay > camera.height + 90) {
      return;
    }

    const pulse = 0.55 + Math.sin(time * 3.2) * 0.25;
    ctx.save();
    // Glowing rune circle on the floor
    ctx.strokeStyle = `rgba(168, 85, 247, ${pulse})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(ax, ay, 36 + Math.sin(time * 3) * 3, 0, Math.PI * 2);
    ctx.stroke();

    // Stone tablet pedestal
    ctx.fillStyle = '#1e2436';
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 2;
    ctx.fillRect(ax - 20, ay - 16, 40, 28);
    ctx.strokeRect(ax - 20, ay - 16, 40, 28);

    // Glowing golden/cyan inscription lines
    ctx.fillStyle = `rgba(125, 211, 252, ${pulse + 0.2})`;
    ctx.fillRect(ax - 12, ay - 9, 24, 3);
    ctx.fillRect(ax - 10, ay - 2, 20, 3);
    ctx.fillRect(ax - 12, ay + 5, 24, 3);
    ctx.restore();
  }

  _drawStatueOfGod(ctx, camera, time, bossEyeGlow) {
    const sx = Math.round(this.statueOfGodPos.x - camera.x);
    const baseY = Math.round(this.statueOfGodPos.y + 30 - camera.y);
    if (sx < -260 || baseY < -320 || sx > camera.width + 260 || baseY > camera.height + 260) {
      return;
    }

    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    // Large floor shadow beneath throne
    ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
    ctx.beginPath();
    ctx.ellipse(sx, baseY + 12, 118, 38, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pixel-art stone throne / pedestal
    ctx.fillStyle = '#1d2436';
    ctx.strokeStyle = '#4b5b7c';
    ctx.lineWidth = 3;
    ctx.fillRect(sx - 92, baseY - 38, 184, 50);
    ctx.strokeRect(sx - 92, baseY - 38, 184, 50);
    ctx.fillStyle = '#2b354d';
    ctx.fillRect(sx - 76, baseY - 52, 152, 16);

    // Draw Statue of God pixel sprite
    if (this.statueLoaded && this.statueSprite.naturalHeight > 0) {
      const aspect = this.statueSprite.naturalWidth / this.statueSprite.naturalHeight;
      const drawH = this.statueDrawHeight;
      const drawW = Math.round(drawH * aspect);
      ctx.drawImage(
        this.statueSprite,
        Math.round(sx - drawW / 2),
        Math.round(baseY - 24 - drawH),
        drawW,
        drawH
      );
    }

    // Glowing red eyes effect (intensifies when charging/firing Light Beam)
    const baseGlow = 0.45 + Math.sin(time * 3) * 0.15;
    const glowIntensity = Math.min(1, baseGlow + bossEyeGlow * 0.75);
    const eyeRadius = 7 + bossEyeGlow * 10;

    for (const eyeOffset of [this.statueEyesOffset.leftX, this.statueEyesOffset.rightX]) {
      const ex = sx + eyeOffset;
      const ey = baseY + this.statueEyesOffset.y;
      const grad = ctx.createRadialGradient(ex, ey, 2, ex, ey, eyeRadius * 2.2);
      grad.addColorStop(0, `rgba(255, 80, 80, ${glowIntensity})`);
      grad.addColorStop(0.5, `rgba(239, 68, 68, ${glowIntensity * 0.65})`);
      grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ex, ey, eyeRadius * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.imageSmoothingEnabled = prevSmooth;
  }

  _drawSubStatue(ctx, st, camera, time) {
    const sx = Math.round(st.x - camera.x);
    const sy = Math.round(st.y - camera.y);
    if (sx < -100 || sy < -160 || sx > camera.width + 100 || sy > camera.height + 160) {
      return;
    }

    // Shadow cast inward toward center of the hall
    const toCenterAngle = Math.atan2(this.centerY - st.y, this.centerX - st.x);
    const shX = sx + Math.cos(toCenterAngle) * 26;
    const shY = sy + Math.sin(toCenterAngle) * 18;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.beginPath();
    ctx.ellipse(shX, shY + 6, 28, 14, toCenterAngle, 0, Math.PI * 2);
    ctx.fill();

    // 2.5D standing stone guardian body (height ~126px, ~2.7x Jin-Woo)
    const h = st.drawHeight;
    ctx.save();
    ctx.translate(sx, sy);

    // Stone pedestal base
    ctx.fillStyle = '#252d3d';
    ctx.strokeStyle = this.statuesAwakened ? '#ef4444' : '#556687';
    ctx.lineWidth = 2;
    ctx.fillRect(-24, -14, 48, 22);
    ctx.strokeRect(-24, -14, 48, 22);

    // Armored torso / cloak
    ctx.fillStyle = '#333e54';
    ctx.fillRect(-20, -h * 0.72, 40, h * 0.62);
    ctx.strokeRect(-20, -h * 0.72, 40, h * 0.62);

    // Shoulder pauldrons
    ctx.fillStyle = '#414f6b';
    ctx.fillRect(-26, -h * 0.74, 52, 18);
    ctx.strokeRect(-26, -h * 0.74, 52, 18);

    // Helm / head
    ctx.fillStyle = '#3b4761';
    ctx.fillRect(-14, -h * 0.94, 28, 26);
    ctx.strokeRect(-14, -h * 0.94, 28, 26);

    // Glowing eyes when Phase 2 awakens
    if (this.statuesAwakened) {
      const pulse = 0.7 + Math.sin(time * 9 + st.x) * 0.3;
      ctx.fillStyle = `rgba(239, 68, 68, ${pulse})`;
      ctx.fillRect(-8, -h * 0.85, 5, 4);
      ctx.fillRect(3, -h * 0.85, 5, 4);
    }

    ctx.restore();
  }

  /**
   * Subtle vignette & player aura so the detailed map remains crisp and legible.
   */
  renderLighting(ctx, camera, player) {
    if (
      this.lightCanvas.width !== camera.width ||
      this.lightCanvas.height !== camera.height
    ) {
      this.lightCanvas.width = camera.width;
      this.lightCanvas.height = camera.height;
    }

    const lctx = this.lightCtx;
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, camera.width, camera.height);

    // Gentle dungeon darkness (0.42 so floor artwork stays sharp)
    lctx.fillStyle = 'rgba(4, 7, 15, 0.42)';
    lctx.fillRect(0, 0, camera.width, camera.height);

    // Soft visibility pool around Jin-Woo
    lctx.globalCompositeOperation = 'destination-out';
    const px = player.x - camera.x;
    const py = player.y - camera.y;
    const playerRadius = 300;
    const pGrad = lctx.createRadialGradient(px, py, 60, px, py, playerRadius);
    pGrad.addColorStop(0, 'rgba(0, 0, 0, 1)');
    pGrad.addColorStop(0.6, 'rgba(0, 0, 0, 0.7)');
    pGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    lctx.fillStyle = pGrad;
    lctx.beginPath();
    lctx.arc(px, py, playerRadius, 0, Math.PI * 2);
    lctx.fill();

    ctx.drawImage(this.lightCanvas, 0, 0);
  }
}
