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
    this.doorInspected = false;
    this.altarUnlocked = false;
    this.statuesAwakened = false;

    // Key story coordinates
    this.spawnPoint = { x: this.width * 0.5, y: this.height * 0.88 };
    this.sealedDoorPos = { x: this.centerX, y: this.centerY + this.arenaRadius - 24 };
    this.altarCenter = { x: this.width * 0.5, y: this.height * 0.2 };
    this.statueOfGodPos = { x: this.width * 0.5, y: this.height * 0.1 };
    this.statueBaseRadius = 64;

    // Statue eye positions in world space (synced with sprite draw size)
    this.statueDrawHeight = 256;
    this.statueEyesOffset = { leftX: -32, rightX: 32, y: -118 };

    // 12 sub-statues placed on the 12 stone pedestals around the circular wall
    const pedestalRadius = this.width * 0.415;
    const anglesDeg = [-114, -139, -163, 162, 139, 116, -66, -41, -17, 18, 41, 64];
    this.subStatues = anglesDeg.map((deg, idx) => {
      const rad = (deg * Math.PI) / 180;
      const inspectRole = idx === 3 ? 'weapon' : idx === 9 ? 'instrument' : null;
      return {
        id: `sub_statue_${idx}`,
        x: this.centerX + Math.cos(rad) * pedestalRadius,
        y: this.centerY + Math.sin(rad) * pedestalRadius,
        baseRadius: 22,
        drawHeight: 126,
        inspectable: inspectRole !== null,
        inspectRole,
        inspected: false,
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

  resetExploration() {
    this.doorSealed = true;
    this.doorInspected = false;
    this.altarUnlocked = false;
    this.statuesAwakened = false;
    for (const st of this.subStatues) {
      st.inspected = false;
    }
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

  isNearSealedDoor(worldX, worldY, maxDist = 140) {
    const dx = worldX - this.sealedDoorPos.x;
    const dy = worldY - this.sealedDoorPos.y;
    return dx * dx + dy * dy <= maxDist * maxDist;
  }

  getNearbyInspectableStatue(worldX, worldY, maxDist = 130) {
    for (const st of this.subStatues) {
      if (!st.inspectable || st.inspected) continue;
      const dx = worldX - st.x;
      const dy = worldY - st.y;
      if (dx * dx + dy * dy <= maxDist * maxDist) {
        return st;
      }
    }
    return null;
  }

  getInspectedStatueCount() {
    let count = 0;
    for (const st of this.subStatues) {
      if (st.inspectable && st.inspected) count += 1;
    }
    return count;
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

    // Sealed stone door & glowing barrier across the 6 o'clock entrance
    if (this.doorSealed) {
      const gateX = Math.round(this.sealedDoorPos.x - camera.x);
      const gateY = Math.round(this.sealedDoorPos.y - camera.y);
      const pulse = 0.55 + Math.sin(time * 5) * 0.25;
      ctx.save();

      // Heavy stone door slabs
      ctx.fillStyle = '#1f2937';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 3;
      ctx.fillRect(gateX - 116, gateY - 12, 114, 24);
      ctx.strokeRect(gateX - 116, gateY - 12, 114, 24);
      ctx.fillRect(gateX + 2, gateY - 12, 114, 24);
      ctx.strokeRect(gateX + 2, gateY - 12, 114, 24);

      if (!this.doorInspected) {
        ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(gateX, gateY - 26, 62, 22, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.strokeStyle = `rgba(239, 68, 68, ${pulse})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(gateX - 125, gateY);
        ctx.lineTo(gateX + 125, gateY);
        ctx.stroke();
      }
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
    // Bright glowing rune circle ONLY when prerequisites (door + 2 statues) are complete
    if (this.altarUnlocked) {
      const aura = ctx.createRadialGradient(ax, ay, 8, ax, ay, 54);
      aura.addColorStop(0, `rgba(56, 189, 248, ${0.42 * pulse})`);
      aura.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(ax, ay, 54, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(125, 211, 252, ${0.7 + Math.sin(time * 4) * 0.25})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ax, ay, 38 + Math.sin(time * 3.5) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Stone tablet pedestal
    ctx.fillStyle = '#1e2436';
    ctx.strokeStyle = this.altarUnlocked ? '#93c5fd' : '#475569';
    ctx.lineWidth = 2;
    ctx.fillRect(ax - 20, ay - 16, 40, 28);
    ctx.strokeRect(ax - 20, ay - 16, 40, 28);

    // Inscription lines (dimmed when locked, bright cyan when unlocked)
    ctx.fillStyle = this.altarUnlocked
      ? `rgba(125, 211, 252, ${pulse + 0.2})`
      : 'rgba(148, 163, 184, 0.35)';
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

    // Subtle glowing inspection ring for key story statues before Boss awakens
    if (st.inspectable && !st.inspected && !this.statuesAwakened) {
      const ringPulse = 0.45 + Math.sin(time * 4 + st.x) * 0.25;
      ctx.strokeStyle = `rgba(56, 189, 248, ${ringPulse})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 4, 42, 18, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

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

    // Distinct held prop (greatsword vs musical instrument)
    if (st.inspectRole === 'weapon') {
      ctx.fillStyle = '#64748b';
      ctx.fillRect(22, -h * 0.78, 6, 72);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(16, -h * 0.26, 18, 5);
    } else if (st.inspectRole === 'instrument') {
      ctx.fillStyle = '#a16207';
      ctx.fillRect(-30, -h * 0.72, 14, 28);
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-26, -h * 0.70);
      ctx.lineTo(-26, -h * 0.50);
      ctx.moveTo(-21, -h * 0.70);
      ctx.lineTo(-21, -h * 0.50);
      ctx.stroke();
    }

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

function resolveBoxObstacles(entity, bounds, obstacles) {
  for (let pass = 0; pass < 2; pass++) {
    entity.x = Math.max(bounds.minX, Math.min(bounds.maxX, entity.x));
    entity.y = Math.max(bounds.minY, Math.min(bounds.maxY, entity.y));

    const r = entity.radius;
    for (const box of obstacles) {
      const closestX = Math.max(box.x, Math.min(entity.x, box.x + box.w));
      const closestY = Math.max(box.y, Math.min(entity.y, box.y + box.h));
      const dx = entity.x - closestX;
      const dy = entity.y - closestY;
      const distSq = dx * dx + dy * dy;
      if (distSq < r * r) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const overlap = r - dist;
          entity.x += (dx / dist) * overlap;
          entity.y += (dy / dist) * overlap;
        } else {
          entity.y = box.y + box.h + r;
        }
      }
    }
  }
  entity.x = Math.max(bounds.minX, Math.min(bounds.maxX, entity.x));
  entity.y = Math.max(bounds.minY, Math.min(bounds.maxY, entity.y));
}

function drawNurseSprite(ctx, camera, n, sprite, loaded) {
  const sx = Math.round(n.x - camera.x);
  const sy = Math.round(n.y - camera.y);
  const bob = n.isMoving ? Math.abs(Math.sin((n.walkTime || 0) * 11)) * -3.5 : 0;
  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 12, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (loaded && sprite.naturalHeight > 0) {
    const aspect = sprite.naturalWidth / sprite.naturalHeight;
    const drawH = n.drawHeight || 46;
    const drawW = Math.round(drawH * aspect);
    ctx.save();
    ctx.translate(sx, Math.round(sy - 8 + bob));
    ctx.scale(n.facing || 1, 1);
    ctx.drawImage(sprite, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  }
  ctx.imageSmoothingEnabled = prevSmooth;
}

function drawDoctorSprite(ctx, camera, d, sprite, loaded) {
  const sx = Math.round(d.x - camera.x);
  const sy = Math.round(d.y - camera.y);
  const bob = d.isMoving ? Math.abs(Math.sin((d.walkTime || 0) * 11)) * -3.5 : 0;
  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 12, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (loaded && sprite.naturalHeight > 0) {
    const aspect = sprite.naturalWidth / sprite.naturalHeight;
    const drawH = d.drawHeight || 48;
    const drawW = Math.round(drawH * aspect);
    ctx.save();
    ctx.translate(sx, Math.round(sy - 8 + bob));
    ctx.scale(d.facing || 1, 1);
    ctx.drawImage(sprite, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  }
  ctx.imageSmoothingEnabled = prevSmooth;
}

/**
 * Hospital Map 1: HOSPITAL_ROOM (800 x 600 px)
 * Enclosed 4 walls with baseboards, Jin-Woo's bed, cabinet, IV stand,
 * Training Mat, Nurse NPC, and wooden exit door at bottom center.
 */
export class HospitalRoomMap {
  constructor() {
    this.width = 800;
    this.height = 600;
    this.wallSide = 56;
    this.wallTop = 88;
    this.wallBottom = 56;

    this.spawnPoint = { x: 245, y: 245 };
    this.fromCorridorSpawn = { x: 400, y: 492 };
    this.trainingMat = { x: 545, y: 335, w: 144, h: 100 };
    this.exitDoor = { x: 400, y: 544, w: 96, h: 36 };

    this.nurse = {
      x: 305,
      y: 215,
      targetX: 305,
      targetY: 215,
      facing: -1,
      drawHeight: 46,
      speed: 135,
      isMoving: false,
      walkTime: 0,
    };

    this.nurseSprite = new Image();
    this.nurseLoaded = false;
    this.nurseSprite.onload = () => {
      this.nurseLoaded = true;
    };
    this.nurseSprite.src = './assets/sprites/nurse.png';

    this.obstacles = [
      { x: 96, y: 104, w: 114, h: 184 }, // Hospital bed
      { x: 226, y: 104, w: 54, h: 54 },  // Bedside cabinet
      { x: 405, y: 98, w: 80, h: 40 },   // Medical supply cabinet
      { x: 670, y: 102, w: 46, h: 46 },  // Potted plant
    ];
  }

  getInnerBounds(r) {
    return {
      minX: this.wallSide + r,
      maxX: this.width - this.wallSide - r,
      minY: this.wallTop + r,
      maxY: this.height - this.wallBottom - r,
    };
  }

  resolveCollision(entity) {
    resolveBoxObstacles(entity, this.getInnerBounds(entity.radius), this.obstacles);
  }

  sendNurseToCorner() {
    this.nurse.targetX = 665;
    this.nurse.targetY = 445;
  }

  resetNurseAtBed() {
    this.nurse.x = 305;
    this.nurse.y = 215;
    this.nurse.targetX = 305;
    this.nurse.targetY = 215;
    this.nurse.facing = -1;
    this.nurse.isMoving = false;
  }

  update(dt) {
    const n = this.nurse;
    const dx = n.targetX - n.x;
    const dy = n.targetY - n.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 3) {
      n.isMoving = true;
      n.walkTime += dt;
      if (Math.abs(dx) > 2) n.facing = dx >= 0 ? 1 : -1;
      const step = Math.min(dist, n.speed * dt);
      n.x += (dx / dist) * step;
      n.y += (dy / dist) * step;
    } else {
      n.isMoving = false;
      n.walkTime = 0;
    }
  }

  isNearNurse(x, y) {
    return Math.hypot(x - this.nurse.x, y - this.nurse.y) <= 85;
  }

  isNearTrainingMat(x, y) {
    return Math.hypot(x - this.trainingMat.x, y - this.trainingMat.y) <= 95;
  }

  isNearDoor(x, y) {
    return Math.hypot(x - this.exitDoor.x, y - this.exitDoor.y) <= 56;
  }

  renderFloor(ctx, camera, time) {
    const ox = -Math.round(camera.x);
    const oy = -Math.round(camera.y);
    ctx.save();
    ctx.translate(ox, oy);

    // Outer enclosed walls with crisp baseboards
    ctx.fillStyle = '#b9ccc6';
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.fillStyle = '#e2ece8';
    ctx.fillRect(this.wallSide - 8, 22, this.width - (this.wallSide - 8) * 2, 62);
    ctx.fillStyle = '#8fa9a1';
    ctx.fillRect(this.wallSide, 78, this.width - this.wallSide * 2, 10);

    // Clinical pixel floor tiles
    const tile = 40;
    for (let y = this.wallTop; y < this.height - this.wallBottom; y += tile) {
      for (let x = this.wallSide; x < this.width - this.wallSide; x += tile) {
        const even = ((x / tile + y / tile) | 0) % 2 === 0;
        ctx.fillStyle = even ? '#edf3ef' : '#e0eae5';
        ctx.fillRect(x, y, tile, tile);
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(x + 2, y + 2, tile - 4, 2);
        ctx.strokeStyle = 'rgba(100,125,122,0.2)';
        ctx.strokeRect(x + 0.5, y + 0.5, tile - 1, tile - 1);
      }
    }

    // Window & sunlight
    ctx.fillStyle = '#475569';
    ctx.fillRect(520, 24, 136, 46);
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(526, 28, 58, 38);
    ctx.fillRect(592, 28, 58, 38);
    const sunGrad = ctx.createLinearGradient(588, 88, 540, 320);
    sunGrad.addColorStop(0, 'rgba(254, 249, 195, 0.36)');
    sunGrad.addColorStop(1, 'rgba(254, 249, 195, 0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.moveTo(520, 88);
    ctx.lineTo(656, 88);
    ctx.lineTo(620, 320);
    ctx.lineTo(480, 320);
    ctx.closePath();
    ctx.fill();

    // Medical cabinet
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(405, 98, 80, 40);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.strokeRect(405, 98, 80, 40);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(441, 108, 8, 20);
    ctx.fillRect(435, 114, 20, 8);

    // Dark-patterned Training Mat
    const mat = this.trainingMat;
    const mx = mat.x - mat.w / 2;
    const my = mat.y - mat.h / 2;
    const pulse = 0.65 + Math.sin(time * 3) * 0.2;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(mx, my, mat.w, mat.h);
    ctx.fillStyle = '#334155';
    for (let px = mx + 12; px < mx + mat.w - 14; px += 20) {
      for (let py = my + 12; py < my + mat.h - 14; py += 20) {
        ctx.fillRect(px, py, 8, 8);
      }
    }
    ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(mx, my, mat.w, mat.h);
    ctx.fillStyle = '#bae6fd';
    ctx.font = 'bold 11px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('KHU RÈN LUYỆN', mat.x, mat.y + 4);

    // Wooden exit door to Corridor
    const d = this.exitDoor;
    ctx.fillStyle = '#78350f';
    ctx.fillRect(d.x - d.w / 2, d.y, d.w, d.h);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(d.x - d.w / 2 + 6, d.y + 4, d.w - 12, d.h - 8);
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 2;
    ctx.strokeRect(d.x - d.w / 2, d.y, d.w, d.h);
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 10px Segoe UI, sans-serif';
    ctx.fillText('RA HÀNH LANG', d.x, d.y + 22);

    ctx.restore();
  }

  getYSortRenderables() {
    return [
      {
        baseY: 288,
        draw: (ctx, camera) => {
          const ox = -Math.round(camera.x);
          const oy = -Math.round(camera.y);
          ctx.save();
          ctx.translate(ox, oy);
          ctx.fillStyle = 'rgba(30,41,59,0.16)';
          ctx.fillRect(100, 110, 114, 184);
          ctx.fillStyle = '#64748b';
          ctx.fillRect(96, 104, 114, 184);
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(102, 112, 102, 168);
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(112, 152, 46, 4);
          ctx.fillRect(132, 160, 56, 4);
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(116, 118, 74, 30);
          ctx.fillStyle = '#60a5fa';
          ctx.fillRect(102, 178, 102, 102);
          ctx.fillStyle = '#93c5fd';
          ctx.fillRect(102, 178, 102, 12);
          // IV stand
          ctx.fillStyle = '#64748b';
          ctx.fillRect(214, 172, 4, 82);
          ctx.fillRect(206, 252, 20, 4);
          ctx.fillRect(206, 170, 20, 4);
          ctx.fillStyle = '#bae6fd';
          ctx.fillRect(220, 176, 9, 15);
          // Bedside cabinet
          ctx.fillStyle = '#d6c3a5';
          ctx.fillRect(226, 104, 54, 54);
          ctx.strokeStyle = '#9c8360';
          ctx.strokeRect(226, 104, 54, 54);
          ctx.fillStyle = '#e0f2fe';
          ctx.fillRect(246, 118, 12, 14);
          ctx.restore();
        },
      },
      {
        baseY: 148,
        draw: (ctx, camera) => {
          const ox = -Math.round(camera.x);
          const oy = -Math.round(camera.y);
          ctx.save();
          ctx.translate(ox, oy);
          ctx.fillStyle = '#c2784e';
          ctx.fillRect(680, 122, 26, 24);
          ctx.fillStyle = '#22c55e';
          ctx.fillRect(678, 100, 14, 18);
          ctx.fillRect(694, 102, 14, 16);
          ctx.fillStyle = '#4ade80';
          ctx.fillRect(686, 92, 14, 20);
          ctx.restore();
        },
      },
      {
        baseY: this.nurse.y + 12,
        draw: (ctx, camera) => drawNurseSprite(ctx, camera, this.nurse, this.nurseSprite, this.nurseLoaded),
      },
    ];
  }

  renderLighting(_ctx, _camera, _player) {}
}

/**
 * Hospital Map 2: HOSPITAL_CORRIDOR (1400 x 500 px)
 * Long horizontal hallway with Nurse Reception Counter, rusted metal benches,
 * notice boards, closed patient doors, Doctor NPC (doctor.png), Nurse patrolling,
 * Room return door at top-left, and Double Glass Doors to Yard at bottom-right.
 */
export class HospitalCorridorMap {
  constructor() {
    this.width = 1400;
    this.height = 500;
    this.wallSide = 56;
    this.wallTop = 96;
    this.wallBottom = 56;

    this.fromRoomSpawn = { x: 240, y: 146 };
    this.fromYardSpawn = { x: 1180, y: 392 };
    this.roomDoor = { x: 240, y: 96, w: 88, h: 24 };
    this.yardDoor = { x: 1180, y: 444, w: 120, h: 36 };

    this.doctor = { x: 700, y: 270, facing: -1, drawHeight: 48 };
    this.patrolNurse = { x: 460, y: 310, minX: 340, maxX: 600, dir: 1, speed: 58, walkTime: 0, drawHeight: 46, isMoving: true, facing: 1 };

    this.nurseSprite = new Image();
    this.nurseLoaded = false;
    this.nurseSprite.onload = () => {
      this.nurseLoaded = true;
    };
    this.nurseSprite.src = './assets/sprites/nurse.png';

    this.doctorSprite = new Image();
    this.doctorLoaded = false;
    this.doctorSprite.onload = () => {
      this.doctorLoaded = true;
    };
    this.doctorSprite.src = './assets/sprites/doctor.png';

    this.obstacles = [
      { x: 620, y: 148, w: 160, h: 44 }, // Dark wood Nurse Reception Counter
      { x: 380, y: 156, w: 96, h: 28 },  // Waiting bench 1
      { x: 860, y: 156, w: 96, h: 28 },  // Waiting bench 2
      { x: 1260, y: 110, w: 44, h: 44 }, // Corner plant
    ];
  }

  getInnerBounds(r) {
    return {
      minX: this.wallSide + r,
      maxX: this.width - this.wallSide - r,
      minY: this.wallTop + r,
      maxY: this.height - this.wallBottom - r,
    };
  }

  resolveCollision(entity) {
    resolveBoxObstacles(entity, this.getInnerBounds(entity.radius), this.obstacles);
  }

  update(dt) {
    const n = this.patrolNurse;
    n.walkTime += dt;
    n.x += n.dir * n.speed * dt;
    n.facing = n.dir;
    if (n.x >= n.maxX) {
      n.x = n.maxX;
      n.dir = -1;
    } else if (n.x <= n.minX) {
      n.x = n.minX;
      n.dir = 1;
    }
  }

  isNearDoctor(x, y) {
    return Math.hypot(x - this.doctor.x, y - this.doctor.y) <= 85;
  }

  isNearRoomDoor(x, y) {
    return Math.hypot(x - this.roomDoor.x, y - this.roomDoor.y) <= 58;
  }

  isNearYardDoor(x, y) {
    return Math.hypot(x - this.yardDoor.x, y - this.yardDoor.y) <= 62;
  }

  renderFloor(ctx, camera) {
    const ox = -Math.round(camera.x);
    const oy = -Math.round(camera.y);
    ctx.save();
    ctx.translate(ox, oy);

    ctx.fillStyle = '#b9ccc6';
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.fillStyle = '#dce8e3';
    ctx.fillRect(this.wallSide - 8, 18, this.width - (this.wallSide - 8) * 2, 72);
    ctx.fillStyle = '#8fa9a1';
    ctx.fillRect(this.wallSide, 86, this.width - this.wallSide * 2, 10);

    // Clinical floor tiles
    const tile = 40;
    for (let y = this.wallTop; y < this.height - this.wallBottom; y += tile) {
      for (let x = this.wallSide; x < this.width - this.wallSide; x += tile) {
        const even = ((x / tile + y / tile) | 0) % 2 === 0;
        ctx.fillStyle = even ? '#edf3ef' : '#e0eae5';
        ctx.fillRect(x, y, tile, tile);
        ctx.strokeStyle = 'rgba(100,125,122,0.2)';
        ctx.strokeRect(x + 0.5, y + 0.5, tile - 1, tile - 1);
      }
    }

    // 2.5D Wooden doors along top wall (x=240 is Jin-Woo's room, others closed)
    for (const dx of [240, 520, 960, 1200]) {
      ctx.fillStyle = '#475569';
      ctx.fillRect(dx - 32, 30, 64, 58);
      ctx.fillStyle = dx === 240 ? '#92400e' : '#78350f';
      ctx.fillRect(dx - 26, 36, 52, 50);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(dx + 16, 62, 4, 4);
      if (dx === 240) {
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(dx - 38, 16, 76, 14);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 9px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('PHÒNG JIN-WOO', dx, 26);
      }
    }

    // Notice boards
    for (const nx of [380, 820, 1080]) {
      ctx.fillStyle = '#451a03';
      ctx.fillRect(nx - 28, 36, 56, 36);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(nx - 24, 40, 48, 28);
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(nx - 20, 44, 16, 14);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(nx + 2, 46, 18, 16);
    }

    // Dark-wood Nurse Counter
    ctx.fillStyle = '#451a03';
    ctx.fillRect(620, 148, 160, 44);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(624, 152, 152, 32);
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 10px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('QUẦY Y TÁ', 700, 174);

    // Rusted metal waiting benches
    for (const bx of [380, 860]) {
      ctx.fillStyle = '#475569';
      ctx.fillRect(bx, 156, 96, 28);
      for (let sx = bx + 6; sx < bx + 86; sx += 30) {
        ctx.fillStyle = '#0ea5e9';
        ctx.fillRect(sx, 160, 24, 18);
        ctx.fillStyle = '#9a3412';
        ctx.fillRect(sx + 2, 176, 4, 4);
      }
    }

    // Double Glass Doors to Outdoor Yard (bottom-right)
    const yd = this.yardDoor;
    ctx.fillStyle = '#334155';
    ctx.fillRect(yd.x - yd.w / 2, yd.y, yd.w, yd.h);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(yd.x - yd.w / 2 + 6, yd.y + 4, yd.w / 2 - 10, yd.h - 8);
    ctx.fillRect(yd.x + 4, yd.y + 4, yd.w / 2 - 10, yd.h - 8);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 10px Segoe UI, sans-serif';
    ctx.fillText('RA SÂN NGOÀI TRỜI', yd.x, yd.y + 22);

    ctx.restore();
  }

  getYSortRenderables() {
    return [
      {
        baseY: 154,
        draw: (ctx, camera) => {
          const ox = -Math.round(camera.x);
          const oy = -Math.round(camera.y);
          ctx.save();
          ctx.translate(ox, oy);
          ctx.fillStyle = '#c2784e';
          ctx.fillRect(1268, 128, 26, 24);
          ctx.fillStyle = '#22c55e';
          ctx.fillRect(1266, 106, 14, 18);
          ctx.fillRect(1282, 108, 14, 16);
          ctx.restore();
        },
      },
      {
        baseY: this.patrolNurse.y + 12,
        draw: (ctx, camera) => drawNurseSprite(ctx, camera, this.patrolNurse, this.nurseSprite, this.nurseLoaded),
      },
      {
        baseY: this.doctor.y + 12,
        draw: (ctx, camera) => drawDoctorSprite(ctx, camera, this.doctor, this.doctorSprite, this.doctorLoaded),
      },
    ];
  }

  renderLighting(_ctx, _camera, _player) {}
}

/**
 * Hospital Map 3: HOSPITAL_YARD (1600 x 1000 px)
 * Enclosed 2.5D pointed iron fence courtyard with lush pixel grass, wildflowers,
 * weathered gray pavers, winding red-clay running track (4 corner checkpoints),
 * Corridor return door at top center, and Chapter 3 Iron Gate at bottom center.
 */
export class HospitalYardMap {
  constructor() {
    this.width = 1600;
    this.height = 1000;
    this.wallSide = 64;
    this.wallTop = 84;
    this.wallBottom = 64;

    this.fromCorridorSpawn = { x: 800, y: 138 };
    this.corridorDoor = { x: 800, y: 84, w: 120, h: 24 };
    this.exitDoor = { x: 800, y: 936, w: 140, h: 40 };

    this.checkpoints = [
      { id: 0, x: 240, y: 240, label: 'Mốc 1' },
      { id: 1, x: 1360, y: 245, label: 'Mốc 2' },
      { id: 2, x: 1350, y: 785, label: 'Mốc 3' },
      { id: 3, x: 250, y: 780, label: 'Mốc 4' },
    ];
    this.activeCheckpoint = 0;

    this.trackPoints = [
      { x: 240, y: 240 },
      { x: 540, y: 205 },
      { x: 800, y: 245 },
      { x: 1080, y: 205 },
      { x: 1360, y: 245 },
      { x: 1410, y: 515 },
      { x: 1350, y: 785 },
      { x: 1080, y: 815 },
      { x: 800, y: 775 },
      { x: 520, y: 815 },
      { x: 250, y: 780 },
      { x: 190, y: 510 },
    ];

    this.obstacles = [
      { x: 430, y: 450, w: 48, h: 48 }, // Tree 1 trunk
      { x: 1120, y: 450, w: 48, h: 48 }, // Tree 2 trunk
      { x: 620, y: 485, w: 96, h: 28 }, // Stone bench 1
      { x: 880, y: 485, w: 96, h: 28 }, // Stone bench 2
      { x: 630, y: 878, w: 76, h: 52 }, // Guard booth beside Iron Gate
    ];

    this.trees = [
      { x: 454, y: 462 },
      { x: 1144, y: 462 },
      { x: 130, y: 170 },
      { x: 1470, y: 170 },
      { x: 130, y: 860 },
      { x: 1470, y: 860 },
    ];

    this.wildflowers = Array.from({ length: 48 }, (_, i) => ({
      x: 96 + ((i * 197) % 1400),
      y: 120 + ((i * 131) % 780),
      color: i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#ffffff' : '#f472b6',
    }));
  }

  getInnerBounds(r) {
    return {
      minX: this.wallSide + r,
      maxX: this.width - this.wallSide - r,
      minY: this.wallTop + r,
      maxY: this.height - this.wallBottom - r,
    };
  }

  resolveCollision(entity) {
    resolveBoxObstacles(entity, this.getInnerBounds(entity.radius), this.obstacles);
  }

  checkRunningCheckpoint(x, y) {
    const cp = this.checkpoints[this.activeCheckpoint];
    if (!cp) return false;
    if (Math.hypot(x - cp.x, y - cp.y) <= 68) {
      this.activeCheckpoint = (this.activeCheckpoint + 1) % this.checkpoints.length;
      return this.activeCheckpoint === 0;
    }
    return false;
  }

  isNearCorridorDoor(x, y) {
    return Math.hypot(x - this.corridorDoor.x, y - this.corridorDoor.y) <= 62;
  }

  isNearExitDoor(x, y) {
    return Math.hypot(x - this.exitDoor.x, y - this.exitDoor.y) <= 78;
  }

  renderFloor(ctx, camera, time) {
    const ox = -Math.round(camera.x);
    const oy = -Math.round(camera.y);
    ctx.save();
    ctx.translate(ox, oy);

    // Rich textured grass
    ctx.fillStyle = '#267347';
    ctx.fillRect(0, 0, this.width, this.height);
    for (let y = 0; y < this.height; y += 32) {
      for (let x = 0; x < this.width; x += 32) {
        const h = (x * 19 + y * 29) % 6;
        ctx.fillStyle = h === 0 ? '#2f855a' : h === 1 ? '#226640' : '#2a7b50';
        ctx.fillRect(x, y, 32, 32);
        if (h === 2 || h === 4) {
          ctx.fillStyle = '#38a169';
          ctx.fillRect(x + 6, y + 10, 4, 6);
          ctx.fillRect(x + 18, y + 20, 4, 6);
        }
      }
    }

    // Weathered gray stone walkway connecting Corridor Door <-> Chapter 3 Gate
    for (let y = this.wallTop; y < this.height - this.wallBottom; y += 32) {
      for (let x = 752; x < 848; x += 32) {
        const crack = ((x + y) / 32) % 2 === 0;
        ctx.fillStyle = crack ? '#7c8798' : '#6b7788';
        ctx.fillRect(x, y, 32, 32);
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.fillRect(x + 2, y + 2, 28, 3);
        ctx.strokeStyle = 'rgba(15,23,42,0.28)';
        ctx.strokeRect(x + 0.5, y + 0.5, 31, 31);
      }
    }

    for (const fl of this.wildflowers) {
      ctx.fillStyle = fl.color;
      ctx.fillRect(fl.x, fl.y, 4, 4);
      ctx.fillStyle = '#14532d';
      ctx.fillRect(fl.x - 2, fl.y + 4, 8, 3);
    }

    // Winding Red-Clay Running Track
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const traceTrack = () => {
      ctx.beginPath();
      this.trackPoints.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.closePath();
    };
    traceTrack();
    ctx.strokeStyle = '#1e5e3a';
    ctx.lineWidth = 68;
    ctx.stroke();

    traceTrack();
    ctx.strokeStyle = '#b4532a';
    ctx.lineWidth = 54;
    ctx.stroke();

    traceTrack();
    ctx.strokeStyle = 'rgba(254, 243, 199, 0.52)';
    ctx.setLineDash([12, 14]);
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Active checkpoint beacon
    const cp = this.checkpoints[this.activeCheckpoint];
    if (cp) {
      const pulse = 0.55 + Math.sin(time * 5) * 0.3;
      ctx.fillStyle = `rgba(56, 189, 248, ${pulse * 0.35})`;
      ctx.beginPath();
      ctx.arc(cp.x, cp.y, 40, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CHẠY TỚI ĐÂY', cp.x, cp.y + 4);
    }

    // North Hospital Facade + Return Door to Corridor
    ctx.fillStyle = '#cbd9d3';
    ctx.fillRect(0, 0, this.width, this.wallTop);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, this.wallTop - 10, this.width, 10);
    const cd = this.corridorDoor;
    ctx.fillStyle = '#334155';
    ctx.fillRect(cd.x - cd.w / 2, cd.y - 42, cd.w, 42);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(cd.x - cd.w / 2 + 6, cd.y - 36, cd.w / 2 - 10, 32);
    ctx.fillRect(cd.x + 4, cd.y - 36, cd.w / 2 - 10, 32);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 10px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('VÀO HÀNH LANG', cd.x, cd.y - 16);

    // 2.5D Pointed Iron Fence on West, East, South edges
    ctx.fillStyle = '#64748b';
    ctx.fillRect(this.wallSide - 12, this.wallTop, 12, this.height - this.wallTop - this.wallBottom + 12);
    ctx.fillRect(this.width - this.wallSide, this.wallTop, 12, this.height - this.wallTop - this.wallBottom + 12);
    ctx.fillRect(this.wallSide - 12, this.height - this.wallBottom, this.width - (this.wallSide - 12) * 2, 12);

    for (let x = this.wallSide; x <= this.width - this.wallSide; x += 22) {
      if (Math.abs(x - this.exitDoor.x) <= this.exitDoor.w * 0.5) continue;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x - 2, this.height - this.wallBottom - 22, 4, 22);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x - 1, this.height - this.wallBottom - 26, 2, 5);
    }

    // Guard Booth
    ctx.fillStyle = '#475569';
    ctx.fillRect(630, 878, 76, 52);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(626, 870, 84, 12);
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(644, 890, 48, 20);

    // Chapter 3 Iron Gate
    const ed = this.exitDoor;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(ed.x - ed.w / 2, ed.y, ed.w, ed.h);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(ed.x - ed.w / 2, ed.y, ed.w, ed.h);
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 11px Segoe UI, sans-serif';
    ctx.fillText('CỬA RA CHƯƠNG 3', ed.x, ed.y + 24);

    // Stone benches
    for (const bx of [620, 880]) {
      ctx.fillStyle = '#64748b';
      ctx.fillRect(bx, 485, 96, 28);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(bx + 3, 488, 90, 8);
    }

    ctx.restore();
  }

  getYSortRenderables() {
    const items = [];
    for (const tr of this.trees) {
      items.push({
        baseY: tr.y + 24,
        draw: (ctx, camera) => {
          const sx = Math.round(tr.x - camera.x);
          const sy = Math.round(tr.y - camera.y);
          ctx.fillStyle = 'rgba(15,23,42,0.22)';
          ctx.beginPath();
          ctx.ellipse(sx, sy + 20, 28, 12, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#78350f';
          ctx.fillRect(sx - 10, sy - 10, 20, 30);
          ctx.fillStyle = '#15803d';
          ctx.beginPath();
          ctx.arc(sx, sy - 26, 32, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#22c55e';
          ctx.beginPath();
          ctx.arc(sx - 6, sy - 32, 22, 0, Math.PI * 2);
          ctx.fill();
        },
      });
    }
    return items;
  }

  renderLighting(_ctx, _camera, _player) {}
}

/**
 * Scene 0B: Outdoor grassy staging area in front of the glowing E-Rank Gate Portal
 * using assets/maps/prologue_bg.jpg (pixel-crisp cover background, no dark vignette).
 */
export class PortalPlazaMap {
  constructor() {
    this.width = 960;
    this.height = 680;
    this.spawnPoint = { x: 480, y: 500 };
    this.portalPos = { x: 480, y: 345 };

    this.bgImage = new Image();
    this.bgLoaded = false;
    this.bgImage.onload = () => {
      this.bgLoaded = true;
    };
    this.bgImage.src = './assets/maps/prologue_bg.jpg';

    this.portalSprite = new Image();
    this.portalLoaded = false;
    this.portalSprite.onload = () => {
      this.portalLoaded = true;
    };
    this.portalSprite.src = './assets/sprites/portal_pixel.png';

    this.particles = Array.from({ length: 28 }, (_, i) => ({
      angle: (i / 28) * Math.PI * 2,
      dist: 42 + (i % 6) * 18,
      speed: 0.75 + (i % 4) * 0.28,
      size: 3 + (i % 2),
    }));
  }

  syncToViewport(viewportW, viewportH) {
    this.width = viewportW;
    this.height = viewportH;
    this.portalPos.x = Math.round(viewportW * 0.5);
    this.portalPos.y = Math.round(viewportH * 0.52);
    this.spawnPoint.x = Math.round(viewportW * 0.5);
    this.spawnPoint.y = Math.round(viewportH * 0.74);
  }

  isNearPortal(worldX, worldY, maxDist = 140) {
    const dx = worldX - this.portalPos.x;
    const dy = worldY - this.portalPos.y;
    return dx * dx + dy * dy <= maxDist * maxDist;
  }

  resolveCollision(entity) {
    const r = entity.radius;
    entity.x = Math.max(60 + r, Math.min(this.width - 60 - r, entity.x));
    entity.y = Math.max(this.height * 0.56 + r, Math.min(this.height - 48 - r, entity.y));
  }

  renderFloor(ctx, camera, time) {
    const vw = camera.width;
    const vh = camera.height;
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    if (this.bgLoaded && this.bgImage.naturalWidth > 0) {
      // Draw prologue_bg.jpg in cover mode so it fills viewport without distortion
      const imgW = this.bgImage.naturalWidth;
      const imgH = this.bgImage.naturalHeight;
      const scale = Math.max(vw / imgW, vh / imgH);
      const dw = Math.ceil(imgW * scale);
      const dh = Math.ceil(imgH * scale);
      const dx = Math.round((vw - dw) / 2);
      const dy = Math.round((vh - dh) / 2);
      ctx.drawImage(this.bgImage, dx, dy, dw, dh);
    } else {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(0, 0, vw, vh);
    }

    const px = this.portalPos.x - Math.round(camera.x);
    const py = this.portalPos.y - Math.round(camera.y);

    // Subtle ground shadow & portal glow cast onto the green grass
    const groundGlow = ctx.createRadialGradient(px, py + 76, 12, px, py + 82, 160);
    groundGlow.addColorStop(0, 'rgba(56, 189, 248, 0.45)');
    groundGlow.addColorStop(0.55, 'rgba(139, 92, 246, 0.22)');
    groundGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = groundGlow;
    ctx.beginPath();
    ctx.ellipse(px, py + 82, 150, 44, 0, 0, Math.PI * 2);
    ctx.fill();

    // Render extracted portal_pixel.png with gentle rotation & radiating pixel energy
    const pulse = 1 + Math.sin(time * 3.5) * 0.03;
    if (this.portalLoaded && this.portalSprite.naturalHeight > 0) {
      const size = Math.round(196 * pulse);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(time * 0.25);
      ctx.drawImage(this.portalSprite, -size / 2, -size / 2, size, size);
      ctx.restore();
    }

    // Radiating square pixel mana particles from portal center
    for (const pt of this.particles) {
      const a = pt.angle + time * pt.speed;
      const r = pt.dist + Math.sin(time * 3 + pt.angle) * 12;
      const mx = Math.round(px + Math.cos(a) * r);
      const my = Math.round(py + Math.sin(a) * r);
      ctx.fillStyle = pt.size > 3 ? '#c084fc' : '#7dd3fc';
      ctx.fillRect(mx, my, pt.size, pt.size);
    }

    ctx.imageSmoothingEnabled = prevSmooth;
  }

  getYSortRenderables() {
    return [];
  }

  renderLighting(_ctx, _camera, _player) {
    // Keep outdoor daylight landscape bright and vivid
  }
}

/**
 * Scene 0C: E-Rank Normal Cave leading to the Ancient Hidden Stone Gate.
 * Uses assets/sprites/goblin.png for Goblins with animations & hit flash.
 */
export class PrologueCaveMap {
  constructor() {
    this.width = 960;
    this.height = 1320;
    this.wallMargin = 148;

    this.spawnPoint = { x: 480, y: 1180 };
    this.hiddenGatePos = { x: 480, y: 125 };

    this.goblinSprite = new Image();
    this.goblinLoaded = false;
    this.goblinSprite.onload = () => {
      this.goblinLoaded = true;
    };
    this.goblinSprite.src = './assets/sprites/goblin.png';

    this.doorSprite = new Image();
    this.doorLoaded = false;
    this.doorSprite.onload = () => {
      this.doorLoaded = true;
    };
    this.doorSprite.src = './assets/sprites/double_dungeon_door.png';
    this.playerNearGate = false;

    // Decorative glowing mana crystals & torches along cave walls
    this.crystals = [
      { x: 168, y: 1020, color: '#38bdf8' },
      { x: 792, y: 920, color: '#a855f7' },
      { x: 168, y: 660, color: '#a855f7' },
      { x: 792, y: 540, color: '#38bdf8' },
      { x: 168, y: 310, color: '#38bdf8' },
      { x: 792, y: 270, color: '#a855f7' },
    ];

    // 3 weak Goblins blocking the cave path
    this.enemies = [
      { id: 'gob_1', name: 'Goblin', x: 420, y: 780, hp: 35, prevHp: 35, maxHp: 35, radius: 14, atkCd: 0, facing: -1, walkTime: 0, hitFlash: 0 },
      { id: 'gob_2', name: 'Goblin', x: 540, y: 690, hp: 35, prevHp: 35, maxHp: 35, radius: 14, atkCd: 0, facing: 1, walkTime: 0, hitFlash: 0 },
      { id: 'gob_3', name: 'Goblin', x: 480, y: 510, hp: 35, prevHp: 35, maxHp: 35, radius: 14, atkCd: 0, facing: -1, walkTime: 0, hitFlash: 0 },
    ];
  }

  allGoblinsCleared() {
    return this.enemies.every((e) => e.hp <= 0);
  }

  isNearHiddenGate(x, y) {
    const dx = x - this.hiddenGatePos.x;
    const dy = y - this.hiddenGatePos.y;
    return dx * dx + dy * dy <= 115 * 115;
  }

  updateEnemies(dt, player, vfx = null, allies = []) {
    this.playerNearGate = Math.hypot(player.x - this.hiddenGatePos.x, player.y - this.hiddenGatePos.y) <= 230;
    const targets = [player, ...allies];

    for (const e of this.enemies) {
      if (e.hp < e.prevHp) {
        e.hitFlash = 0.18;
        e.prevHp = e.hp;
      }
      if (e.hitFlash > 0) {
        e.hitFlash = Math.max(0, e.hitFlash - dt);
      }
      if (e.lungeTimer > 0) {
        e.lungeTimer = Math.max(0, e.lungeTimer - dt);
      }
      if (e.hp <= 0) continue;
      if (e.atkCd > 0) e.atkCd -= dt;

      // Melee chaser AI: pursue nearest Hunter (player or ally)
      let target = player;
      let bestDist = Math.hypot(player.x - e.x, player.y - e.y);
      for (const u of targets) {
        const d = Math.hypot(u.x - e.x, u.y - e.y);
        if (d < bestDist) {
          bestDist = d;
          target = u;
        }
      }

      const dx = target.x - e.x;
      const dy = target.y - e.y;
      if (Math.abs(dx) > 2) {
        e.facing = dx >= 0 ? 1 : -1;
      }

      if (bestDist < 360 && bestDist > 34) {
        const speed = 92;
        e.x += (dx / bestDist) * speed * dt;
        e.y += (dy / bestDist) * speed * dt;
        e.walkTime += dt;
      } else if (bestDist <= 38 && e.atkCd <= 0) {
        e.atkCd = 1.25;
        const ang = Math.atan2(dy, dx);
        e.lungeX = Math.cos(ang) * 9;
        e.lungeY = Math.sin(ang) * 9;
        e.lungeTimer = 0.14;
        vfx?.spawnGoblinSlash(e.x, e.y - 6, ang);
        if (target === player) {
          if (player.takeDamage(5, 1, false)) {
            vfx?.spawnFloatingText(player.x, player.y - 28, '-5', '#ef4444');
          }
        } else {
          target.hp = Math.max(10, target.hp - 6);
          vfx?.spawnFloatingText(target.x, target.y - 28, '-6', '#ef4444');
        }
      }
    }

    // Soft separation between alive Goblins
    const alive = this.enemies.filter((e) => e.hp > 0);
    for (let i = 0; i < alive.length; i++) {
      for (let j = i + 1; j < alive.length; j++) {
        const dx = alive[i].x - alive[j].x;
        const dy = alive[i].y - alive[j].y;
        const d = Math.hypot(dx, dy);
        if (d > 0.01 && d < 36) {
          const push = (36 - d) * 0.5;
          alive[i].x += (dx / d) * push;
          alive[i].y += (dy / d) * push;
          alive[j].x -= (dx / d) * push;
          alive[j].y -= (dy / d) * push;
        }
      }
    }
  }

  resolveCollision(entity) {
    const r = entity.radius;
    entity.x = Math.max(this.wallMargin + r, Math.min(this.width - this.wallMargin - r, entity.x));
    entity.y = Math.max(96 + r, Math.min(this.height - 56 - r, entity.y));
  }

  renderFloor(ctx, camera, time) {
    const ox = -Math.round(camera.x);
    const oy = -Math.round(camera.y);
    ctx.save();
    ctx.translate(ox, oy);

    // Deep cave rock background
    ctx.fillStyle = '#090c12';
    ctx.fillRect(0, 0, this.width, this.height);

    // Jagged rocky side walls
    for (let y = 0; y < this.height; y += 36) {
      const jitterL = ((y * 13) % 18) - 6;
      const jitterR = ((y * 19) % 18) - 6;
      ctx.fillStyle = '#181e2b';
      ctx.fillRect(0, y, this.wallMargin + jitterL, 38);
      ctx.fillRect(this.width - this.wallMargin - jitterR, y, this.wallMargin + jitterR, 38);

      ctx.fillStyle = '#263044';
      ctx.fillRect(this.wallMargin + jitterL - 10, y, 10, 38);
      ctx.fillRect(this.width - this.wallMargin - jitterR, y, 10, 38);
    }

    // Natural rough stone cave floor
    const floorW = this.width - this.wallMargin * 2;
    for (let y = 72; y < this.height - 40; y += 48) {
      for (let x = this.wallMargin; x < this.width - this.wallMargin; x += 48) {
        const hash = (x * 31 + y * 17) % 7;
        ctx.fillStyle = hash < 2 ? '#1c2230' : hash < 5 ? '#1f2636' : '#242c3d';
        ctx.fillRect(x, y, 48, 48);
        if (hash === 0) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
          ctx.fillRect(x + 12, y + 18, 10, 6);
        }
      }
    }

    // Glowing magic crystals along the cave walls
    for (const c of this.crystals) {
      const pulse = 0.55 + Math.sin(time * 3.5 + c.y) * 0.25;
      const glow = ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, 65);
      glow.addColorStop(0, c.color === '#38bdf8' ? `rgba(56,189,248,${pulse * 0.45})` : `rgba(168,85,247,${pulse * 0.45})`);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 65, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y - 14);
      ctx.lineTo(c.x + 8, c.y);
      ctx.lineTo(c.x, c.y + 8);
      ctx.lineTo(c.x - 8, c.y);
      ctx.closePath();
      ctx.fill();
    }

    // Ancient Double Dungeon Stone Door sprite at end of cave
    const gx = this.hiddenGatePos.x;
    const gy = this.hiddenGatePos.y;
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    if (this.doorLoaded && this.doorSprite.naturalHeight > 0) {
      const doorH = 210;
      const doorW = Math.round(doorH * (this.doorSprite.naturalWidth / this.doorSprite.naturalHeight));
      ctx.drawImage(this.doorSprite, Math.round(gx - doorW / 2), Math.round(gy - doorH + 56), doorW, doorH);
    }

    // Blue-violet light leaking from the door seam when player approaches
    const leakAlpha = this.playerNearGate ? 0.55 + Math.sin(time * 4) * 0.2 : 0.22;
    const seamGlow = ctx.createRadialGradient(gx, gy + 10, 4, gx, gy + 10, 95);
    seamGlow.addColorStop(0, `rgba(139, 92, 246, ${leakAlpha})`);
    seamGlow.addColorStop(0.5, `rgba(56, 189, 248, ${leakAlpha * 0.5})`);
    seamGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = seamGlow;
    ctx.beginPath();
    ctx.arc(gx, gy + 10, 95, 0, Math.PI * 2);
    ctx.fill();

    ctx.imageSmoothingEnabled = prevSmooth;

    ctx.restore();
  }

  getYSortRenderables() {
    const items = [];
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      items.push({
        baseY: e.y + 12,
        draw: (ctx, camera) => {
          const lx = e.lungeTimer > 0 ? e.lungeX : 0;
          const ly = e.lungeTimer > 0 ? e.lungeY : 0;
          const sx = Math.round(e.x + lx - camera.x);
          const sy = Math.round(e.y + ly - camera.y);
          const bob = Math.abs(Math.sin(e.walkTime * 10)) * -3;
          const prevSmooth = ctx.imageSmoothingEnabled;
          ctx.imageSmoothingEnabled = false;

          // Shadow
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          ctx.beginPath();
          ctx.ellipse(sx, sy + 12, 13, 5, 0, 0, Math.PI * 2);
          ctx.fill();

          if (this.goblinLoaded && this.goblinSprite.naturalHeight > 0) {
            const drawH = 46;
            const drawW = Math.round(drawH * (this.goblinSprite.naturalWidth / this.goblinSprite.naturalHeight));
            ctx.save();
            ctx.translate(sx, Math.round(sy - 8 + bob));
            ctx.scale(e.facing, 1);
            if (e.hitFlash > 0) {
              ctx.globalAlpha = 0.65;
            }
            ctx.drawImage(this.goblinSprite, -drawW / 2, -drawH / 2, drawW, drawH);
            ctx.restore();

            if (e.hitFlash > 0) {
              ctx.fillStyle = 'rgba(255, 120, 120, 0.45)';
              ctx.beginPath();
              ctx.arc(sx, sy - 8, 18, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // HP bar above Goblin
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(sx - 16, sy - 36, 32, 4);
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(sx - 16, sy - 36, 32 * (e.hp / e.maxHp), 4);

          ctx.imageSmoothingEnabled = prevSmooth;
        },
      });
    }
    return items;
  }

  renderLighting(ctx, camera, player) {
    const px = player.x - camera.x;
    const py = player.y - camera.y;
    const grad = ctx.createRadialGradient(px, py, 160, px, py, 540);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(3,5,12,0.5)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, camera.width, camera.height);
  }
}

/**
 * Scene 1: Family Hospital Room (Mother on bed + Sister Sung Jin-Ah + Door to street).
 */
export class FamilyHospitalRoomMap {
  constructor() {
    this.width = 760;
    this.height = 540;
    this.topWallH = 92;
    this.sideWall = 36;
    this.bottomWall = 34;

    this.spawnPoint = { x: 246, y: 225 };
    this.bedPos = { x: 148, y: 175 };
    this.sister = { x: 256, y: 176, radius: 18 };
    this.exitDoor = { x: 610, y: 492, w: 84, h: 24 };

    this.bedSprite = new Image();
    this.bedLoaded = false;
    this.bedSprite.onload = () => {
      this.bedLoaded = true;
    };
    this.bedSprite.src = './assets/sprites/mother_bed.png';

    this.sisterSprite = new Image();
    this.sisterLoaded = false;
    this.sisterSprite.onload = () => {
      this.sisterLoaded = true;
    };
    this.sisterSprite.src = './assets/sprites/sister.png';

    // Tight collision box around Mother's bed body so Jin-Woo can stand right beside the pillow/mattress edge
    this.obstacles = [
      { x: 112, y: 110, w: 72, h: 112 }, // Mother's bed body
      { x: 196, y: 98, w: 36, h: 38 },   // Bedside cabinet + heart-rate monitor
      { x: 465, y: 94, w: 68, h: 42 },   // Dark wood wardrobe
      { x: 562, y: 104, w: 132, h: 50 }, // Small family sofa bench
    ];
  }

  getInnerBounds(r) {
    return {
      minX: this.sideWall + r,
      maxX: this.width - this.sideWall - r,
      minY: this.topWallH + r,
      maxY: this.height - this.bottomWall - r,
    };
  }

  resolveCollision(entity) {
    resolveBoxObstacles(entity, this.getInnerBounds(entity.radius), this.obstacles);
    const dx = entity.x - this.sister.x;
    const dy = entity.y - this.sister.y;
    const dist = Math.hypot(dx, dy);
    const minD = entity.radius + this.sister.radius;
    if (dist < minD) {
      if (dist > 0.0001) {
        entity.x = this.sister.x + (dx / dist) * minD;
        entity.y = this.sister.y + (dy / dist) * minD;
      } else {
        entity.y = this.sister.y + minD;
      }
    }
  }

  isNearSister(worldX, worldY, maxDist = 85) {
    const dx = worldX - this.sister.x;
    const dy = worldY - this.sister.y;
    return dx * dx + dy * dy <= maxDist * maxDist;
  }

  isNearExitDoor(worldX, worldY, maxDist = 82) {
    const dx = worldX - this.exitDoor.x;
    const dy = worldY - this.exitDoor.y;
    return dx * dx + dy * dy <= maxDist * maxDist;
  }

  renderFloor(ctx, camera, time) {
    const ox = -Math.round(camera.x);
    const oy = -Math.round(camera.y);
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = '#090e1a';
    ctx.fillRect(0, 0, camera.width, camera.height);

    // Bright pixel tile floor with warm tile borders
    const tileSize = 48;
    for (let y = this.topWallH; y < this.height - this.bottomWall; y += tileSize) {
      for (let x = this.sideWall; x < this.width - this.sideWall; x += tileSize) {
        const even = (Math.floor(x / tileSize) + Math.floor(y / tileSize)) % 2 === 0;
        const tw = Math.min(tileSize, this.width - this.sideWall - x);
        const th = Math.min(tileSize, this.height - this.bottomWall - y);
        ctx.fillStyle = even ? '#f8f5ec' : '#efeadd';
        ctx.fillRect(ox + x, oy + y, tw, th);
        ctx.strokeStyle = '#dfd6c3';
        ctx.lineWidth = 1;
        ctx.strokeRect(ox + x, oy + y, tw, th);
      }
    }

    // Perimeter 2.5D hospital walls with warm baseboard
    ctx.fillStyle = '#dbe4ee';
    ctx.fillRect(ox, oy, this.width, this.topWallH - 14);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(ox, oy + this.topWallH - 14, this.width, 14);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(ox, oy, this.sideWall, this.height);
    ctx.fillRect(ox + this.width - this.sideWall, oy, this.sideWall, this.height);
    ctx.fillRect(ox, oy + this.height - this.bottomWall, this.width, this.bottomWall);

    // Large sunlit window with soft curtains on top wall
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(ox + 286, oy + 16, 136, 52);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3;
    ctx.strokeRect(ox + 286, oy + 16, 136, 52);
    // Window crossbars
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(ox + 353, oy + 16, 3, 52);
    // Curtains left & right
    ctx.fillStyle = '#93c5fd';
    ctx.fillRect(ox + 280, oy + 14, 24, 58);
    ctx.fillRect(ox + 404, oy + 14, 24, 58);
    ctx.fillStyle = '#60a5fa';
    ctx.fillRect(ox + 286, oy + 14, 5, 58);
    ctx.fillRect(ox + 412, oy + 14, 5, 58);
    // Sunlight cast on floor
    ctx.fillStyle = 'rgba(254, 249, 195, 0.28)';
    ctx.fillRect(ox + 286, oy + this.topWallH, 136, 92);

    // Bedside cabinet + animated heart-rate medical monitor
    ctx.fillStyle = '#78350f';
    ctx.fillRect(ox + 196, oy + 98, 36, 38);
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox + 196, oy + 98, 36, 38);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(ox + 201, oy + 82, 26, 18);
    ctx.strokeStyle = '#475569';
    ctx.strokeRect(ox + 201, oy + 82, 26, 18);
    // Animated ECG green pulse line
    const ecgX = ox + 204 + ((Math.floor(time * 24) % 20));
    ctx.fillStyle = '#34d399';
    ctx.fillRect(ox + 204, oy + 91, 20, 2);
    ctx.fillRect(ecgX, oy + 86, 2, 7);

    // Stainless steel IV stand beside bed (left side)
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(ox + 88, oy + 104, 4, 46);
    ctx.fillRect(ox + 82, oy + 146, 16, 4);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(ox + 80, oy + 108, 8, 12);

    // Dark wood wardrobe (2.5D top + front)
    ctx.fillStyle = '#451a03';
    ctx.fillRect(ox + 465, oy + 94, 68, 42);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(ox + 467, oy + 96, 64, 16);
    ctx.strokeStyle = '#290f02';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox + 465, oy + 94, 68, 42);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(ox + 495, oy + 120, 4, 6);
    ctx.fillRect(ox + 501, oy + 120, 4, 6);

    // Small family sofa bench (for Sung Jin-Ah)
    ctx.fillStyle = '#334155';
    ctx.fillRect(ox + 562, oy + 104, 132, 50);
    ctx.fillStyle = '#475569';
    ctx.fillRect(ox + 568, oy + 108, 120, 14);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(ox + 568, oy + 124, 120, 24);
    ctx.strokeStyle = '#1e293b';
    ctx.strokeRect(ox + 562, oy + 104, 132, 50);

    // Exit door mat at bottom-right
    const doorX = ox + this.exitDoor.x;
    const doorY = oy + this.exitDoor.y;
    const pulse = 0.55 + Math.sin(time * 4) * 0.25;
    ctx.fillStyle = '#78350f';
    ctx.fillRect(doorX - 42, doorY - 4, 84, 24);
    ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(doorX - 46, doorY - 12, 92, 34);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RA PHỐ [E]', doorX, doorY - 18);

    ctx.imageSmoothingEnabled = prevSmooth;
  }

  getYSortRenderables() {
    const items = [];

    // Mother on hospital bed (straight vertical)
    items.push({
      baseY: this.bedPos.y + 42,
      draw: (ctx, camera) => {
        const bx = Math.round(this.bedPos.x - camera.x);
        const by = Math.round(this.bedPos.y - camera.y);
        const prev = ctx.imageSmoothingEnabled;
        ctx.imageSmoothingEnabled = false;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
        ctx.fillRect(bx - 38, by - 58, 76, 114);

        if (this.bedLoaded && this.bedSprite.naturalHeight > 0) {
          const drawH = 128;
          const drawW = Math.round(drawH * (this.bedSprite.naturalWidth / this.bedSprite.naturalHeight));
          ctx.drawImage(this.bedSprite, Math.round(bx - drawW / 2), Math.round(by - drawH / 2), drawW, drawH);
        }
        ctx.imageSmoothingEnabled = prev;
      },
    });

    // Sister Sung Jin-Ah
    items.push({
      baseY: this.sister.y + 12,
      draw: (ctx, camera, time) => {
        const sx = Math.round(this.sister.x - camera.x);
        const sy = Math.round(this.sister.y - camera.y);
        const bob = Math.sin(time * 2.6) * 1.5;
        const prev = ctx.imageSmoothingEnabled;
        ctx.imageSmoothingEnabled = false;

        ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + 13, 14, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        if (this.sisterLoaded && this.sisterSprite.naturalHeight > 0) {
          const drawH = 54;
          const drawW = Math.round(drawH * (this.sisterSprite.naturalWidth / this.sisterSprite.naturalHeight));
          ctx.drawImage(
            this.sisterSprite,
            Math.round(sx - drawW / 2),
            Math.round(sy - drawH + 14 + bob),
            drawW,
            drawH
          );
        }

        ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fce7f3';
        ctx.fillText('Sung Jin-Ah', sx, sy - 44);
        ctx.imageSmoothingEnabled = prev;
      },
    });

    return items;
  }

  renderLighting(ctx, camera) {
    // Warm sunlit family room overlay
    ctx.fillStyle = 'rgba(254, 243, 199, 0.05)';
    ctx.fillRect(0, 0, camera.width, camera.height);
  }
}

/**
 * Scene 2: Outdoor Street / Parking Lot Recruitment using assets/maps/street_bg.jpg.
 */
export class StreetPlazaMap {
  constructor() {
    this.width = 960;
    this.height = 680;
    this.spawnPoint = { x: 260, y: 430 };
    this.teamPoint = { x: 520, y: 430 };

    this.bgImage = new Image();
    this.bgLoaded = false;
    this.bgImage.onload = () => {
      this.bgLoaded = true;
    };
    this.bgImage.src = './assets/maps/street_bg.jpg';
  }

  syncToViewport(viewportW, viewportH) {
    this.width = viewportW;
    this.height = viewportH;
    // Place characters in upper-middle sidewalk/road (~62% height), well above bottom dialogue
    this.spawnPoint.x = Math.round(viewportW * 0.28);
    this.spawnPoint.y = Math.round(viewportH * 0.62);
    this.teamPoint.x = Math.round(viewportW * 0.54);
    this.teamPoint.y = Math.round(viewportH * 0.62);
  }

  resolveCollision(entity) {
    const r = entity.radius;
    entity.x = Math.max(48 + r, Math.min(this.width - 48 - r, entity.x));
    entity.y = Math.max(this.height * 0.54 + r, Math.min(this.height * 0.72 - r, entity.y));
  }

  renderFloor(ctx, camera) {
    const vw = camera.width;
    const vh = camera.height;
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    // Lower road fill below sidewalk
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, vw, vh);

    if (this.bgLoaded && this.bgImage.naturalWidth > 0) {
      const imgW = this.bgImage.naturalWidth;
      const imgH = this.bgImage.naturalHeight;
      const scale = Math.max(vw / imgW, (vh * 0.74) / imgH);
      const dw = Math.ceil(imgW * scale);
      const dh = Math.ceil(imgH * scale);
      const dx = Math.round((vw - dw) / 2);
      // Align sidewalk/upper road around ~64% of viewport height
      const dy = Math.round(vh * 0.66 - dh * 0.90);
      ctx.drawImage(this.bgImage, dx, dy, dw, dh);

      const bgBottom = dy + dh;
      if (bgBottom < vh + 80) {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, bgBottom, vw, vh - bgBottom + 100);
        // Divider dashes
        ctx.fillStyle = '#94a3b8';
        for (let rx = 24; rx < vw; rx += 76) {
          ctx.fillRect(rx, Math.round(vh * 0.72), 42, 5);
        }
      }
    }

    // Pixel cargo van / truck parked on the upper road beside the team
    const truckX = Math.round(vw * 0.78);
    const truckY = Math.round(vh * 0.61);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.fillRect(truckX - 96, truckY + 14, 192, 18);
    // Cargo box
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(truckX - 88, truckY - 64, 126, 76);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.strokeRect(truckX - 88, truckY - 64, 126, 76);
    // Cab
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(truckX + 38, truckY - 44, 54, 56);
    ctx.strokeRect(truckX + 38, truckY - 44, 54, 56);
    // Cab window
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(truckX + 50, truckY - 34, 34, 22);
    // Wheels
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(truckX - 64, truckY + 6, 26, 20);
    ctx.fillRect(truckX + 48, truckY + 6, 26, 20);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(truckX - 58, truckY + 11, 14, 10);
    ctx.fillRect(truckX + 54, truckY + 11, 14, 10);

    ctx.imageSmoothingEnabled = prevSmooth;
  }

  getYSortRenderables() {
    return [];
  }

  renderLighting() {}
}
