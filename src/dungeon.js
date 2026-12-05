/**
 * Double Dungeon 2.5D grand hall (1500x2000) using assets/maps/double_dungeon_clean.png,
 * oval walkable interior, animated open->closed south stone door, 8 perimeter temple statues,
 * 2-phase giant Statue of God (calm -> smile), and central rune altar at (750, 1000).
 */
export class Dungeon {
  constructor() {
    this.width = 1500;
    this.height = 2000;
    this.centerX = 750;
    this.centerY = 1000;
    this.arenaRx = 610;
    this.arenaRy = 770;
    this.arenaRadius = 680; // Reference span for telegraphs

    this.doorSealed = false;
    this.doorInspected = false;
    this.altarUnlocked = false;
    this.bossSmiling = false;
    this.bossDepartedThrone = false;
    this.statuesAwakened = false;
    this.statuesShaking = false;
    this.statuesDeparted = false;

    // Key story coordinates aligned to double_dungeon_clean.png (1500x2000)
    this.spawnPoint = { x: 750, y: 1705 };
    this.sealedDoorPos = { x: 750, y: 1875 };
    this.doorColliderTopY = 1724;
    this.altarCenter = { x: 750, y: 1000 };
    this.statueOfGodPos = { x: 750, y: 405 };
    this.statueBaseRadius = 96;
    this.statueDrawHeight = 285; // ~6.2x Jin-Woo's 46px height

    // 8 symmetric sub-statues along the curved walls (clear of braziers, carpet & altar)
    const coords = [
      { x: 365, y: 515, role: null },
      { x: 235, y: 865, role: 'weapon' },
      { x: 245, y: 1155, role: null },
      { x: 385, y: 1490, role: null },
      { x: 1135, y: 515, role: null },
      { x: 1265, y: 865, role: 'instrument' },
      { x: 1255, y: 1155, role: null },
      { x: 1115, y: 1490, role: null },
    ];
    this.subStatues = coords.map((pt, idx) => ({
      id: `sub_statue_${idx}`,
      x: pt.x,
      y: pt.y,
      baseRadius: 32,
      drawHeight: 148, // ~3.22x Jin-Woo's 46px height
      pedestalW: 94,
      inspectable: pt.role !== null,
      inspectRole: pt.role,
      inspected: false,
    }));

    // Load clean grand hall, doors, 3-state Statue of God, and split sub-statues (?v=4 cache bust)
    this.mapImage = new Image();
    this.mapLoaded = false;
    this.mapImage.onload = () => {
      this.mapLoaded = true;
    };
    this.mapImage.src = './assets/maps/double_dungeon_clean.png?v=4';

    this.doorOpenSprite = new Image();
    this.doorOpenLoaded = false;
    this.doorOpenSprite.onload = () => {
      this.doorOpenLoaded = true;
    };
    this.doorOpenSprite.src = './assets/sprites/temple_door_open.png?v=4';

    this.doorClosedSprite = new Image();
    this.doorClosedLoaded = false;
    this.doorClosedSprite.onload = () => {
      this.doorClosedLoaded = true;
    };
    this.doorClosedSprite.src = './assets/sprites/double_dungeon_door.png?v=4';

    this.statueCalmSprite = new Image();
    this.statueCalmLoaded = false;
    this.statueCalmSprite.onload = () => {
      this.statueCalmLoaded = true;
    };
    this.statueCalmSprite.src = './assets/sprites/statue_of_god_calm.png?v=4';

    this.statueSmileSprite = new Image();
    this.statueSmileLoaded = false;
    this.statueSmileSprite.onload = () => {
      this.statueSmileLoaded = true;
    };
    this.statueSmileSprite.src = './assets/sprites/statue_of_god_smile.png?v=4';

    this.statueStandingSprite = new Image();
    this.statueStandingLoaded = false;
    this.statueStandingSprite.onload = () => {
      this.statueStandingLoaded = true;
    };
    this.statueStandingSprite.src = './assets/sprites/statue_of_god_standing.png?v=4';

    this.subStatuePedestalSprite = new Image();
    this.subStatuePedestalLoaded = false;
    this.subStatuePedestalSprite.onload = () => {
      this.subStatuePedestalLoaded = true;
    };
    this.subStatuePedestalSprite.src = './assets/sprites/temple_statue_pedestal.png?v=6';

    this.subStatueBodySprite = new Image();
    this.subStatueBodyLoaded = false;
    this.subStatueBodySprite.onload = () => {
      this.subStatueBodyLoaded = true;
    };
    this.subStatueBodySprite.src = './assets/sprites/temple_statue_body.png?v=6';

    this.subStatueNoSwordSprite = new Image();
    this.subStatueNoSwordLoaded = false;
    this.subStatueNoSwordSprite.onload = () => {
      this.subStatueNoSwordLoaded = true;
    };
    this.subStatueNoSwordSprite.src = './assets/sprites/temple_statue_body_nosword.png?v=6';

    this.subStatueSwordSprite = new Image();
    this.subStatueSwordLoaded = false;
    this.subStatueSwordSprite.onload = () => {
      this.subStatueSwordLoaded = true;
    };
    this.subStatueSwordSprite.src = './assets/sprites/temple_statue_sword.png?v=6';

    this.lightCanvas = document.createElement('canvas');
    this.lightCtx = this.lightCanvas.getContext('2d');
  }

  resetExploration() {
    this.doorSealed = false; // Starts OPEN during entrance walk-in!
    this.doorInspected = false;
    this.altarUnlocked = false;
    this.bossSmiling = false;
    this.bossDepartedThrone = false;
    this.statuesAwakened = false;
    this.statuesShaking = false;
    this.statuesDeparted = false;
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
    if (worldY < 1450) return 'statue_hall';
    return 'entry_hall';
  }

  isNearSealedDoor(worldX, worldY, maxDist = 118) {
    const dx = worldX - this.sealedDoorPos.x;
    const dy = worldY - (this.doorColliderTopY - 24);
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

  isNearAltar(worldX, worldY, maxDist = 145) {
    const dx = worldX - this.altarCenter.x;
    const dy = worldY - this.altarCenter.y;
    return dx * dx + dy * dy <= maxDist * maxDist;
  }

  /**
   * Resolve oval arena wall, Statue of God throne dais, central Altar, and sub-statue pedestals.
   */
  resolveCollision(entity) {
    const r = entity.radius;

    // 1. Oval hall perimeter wall
    const rx = this.arenaRx - r;
    const ry = this.arenaRy - r;
    const nx = (entity.x - this.centerX) / rx;
    const ny = (entity.y - this.centerY) / ry;
    const normSq = nx * nx + ny * ny;
    if (normSq > 1) {
      const inv = 1 / Math.sqrt(normSq);
      entity.x = this.centerX + nx * inv * rx;
      entity.y = this.centerY + ny * inv * ry;
    }

    entity.x = Math.max(130 + r, Math.min(this.width - 130 - r, entity.x));
    const maxDoorY = this.doorSealed ? this.doorColliderTopY - r : this.sealedDoorPos.y - 32 - r;
    entity.y = Math.max(310 + r, Math.min(maxDoorY, entity.y));

    // 2. Statue of God throne dais collision
    this._pushOutCircle(entity, this.statueOfGodPos.x, this.statueOfGodPos.y + 8, this.statueBaseRadius);

    // 3. Central 3-Rules Altar pedestal collision
    this._pushOutCircle(entity, this.altarCenter.x, this.altarCenter.y - 2, 36);

    // 4. Sub-Statue pedestal collisions (heavy when statue is on pedestal, light when empty pedestal remains)
    const pedRadius = this.statuesDeparted ? 22 : 32;
    for (const st of this.subStatues) {
      this._pushOutCircle(entity, st.x, st.y, pedRadius);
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
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    if (this.mapLoaded && this.mapImage.naturalWidth > 0) {
      ctx.drawImage(
        this.mapImage,
        -Math.round(camera.x),
        -Math.round(camera.y),
        this.width,
        this.height
      );
    } else {
      ctx.fillStyle = '#0e131e';
      ctx.fillRect(0, 0, camera.width, camera.height);
    }

    // South stone doorway aligned cleanly to the clean archway slot (open -> slams shut)
    const gateX = Math.round(this.sealedDoorPos.x - camera.x);
    const gateY = Math.round(this.sealedDoorPos.y - camera.y);
    const doorSprite = this.doorSealed ? this.doorClosedSprite : this.doorOpenSprite;
    const doorReady = this.doorSealed ? this.doorClosedLoaded : this.doorOpenLoaded;
    const doorDrawW = 296;
    const doorDrawH = 256;
    if (doorReady && doorSprite.naturalHeight > 0) {
      ctx.drawImage(
        doorSprite,
        Math.round(gateX - doorDrawW / 2),
        Math.round(gateY - doorDrawH + 109),
        doorDrawW,
        doorDrawH
      );
    }

    if (this.doorSealed && !this.doorInspected) {
      const pulse = 0.55 + Math.sin(time * 5) * 0.25;
      ctx.save();
      ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(gateX, Math.round(this.doorColliderTopY - 24 - camera.y), 70, 22, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Glowing blue Instant Dungeon portal outside Hospital south iron gate
    if (this.portalActive) {
      const px = Math.round(ox + this.exitDoor.x);
      const py = Math.round(oy + this.exitDoor.y - 34);
      const pulse = 0.72 + Math.sin(time * 5) * 0.25;
      ctx.save();
      // Stepped pixel outer glow
      for (const [rx, ry, col] of [
        [44, 18, `rgba(37, 99, 235, ${0.42 * pulse})`],
        [34, 13, `rgba(56, 189, 248, ${0.65 * pulse})`],
        [22, 8, `rgba(224, 242, 254, ${0.85 * pulse})`],
      ]) {
        ctx.fillStyle = col;
        for (let dy = -ry; dy <= ry; dy += 4) {
          for (let dx = -rx; dx <= rx; dx += 4) {
            if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1) {
              ctx.fillRect(px + dx, py + dy, 4, 4);
            }
          }
        }
      }
      // Rising pixel portal spire + swirling sparks
      for (let i = 0; i < 8; i++) {
        const lift = ((time * 38 + i * 9) % 52);
        const sx = px + Math.round(Math.sin(time * 4 + i * 1.1) * 26);
        const sy = Math.round(py - lift);
        ctx.fillStyle = i % 2 === 0 ? '#7dd3fc' : '#bae6fd';
        ctx.fillRect(sx - 2, sy - 2, 4, 4);
      }
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#090b10';
      ctx.fillText('CỔNG XANH — GA HAPJEONG', px + 1, py - 24);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText('CỔNG XANH — GA HAPJEONG', px, py - 25);
      ctx.restore();
    }

    ctx.imageSmoothingEnabled = prevSmooth;
  }

  /**
   * Returns Y-sortable renderables for Altar, Statue of God, and static Sub-Statues.
   */
  getYSortRenderables(bossEyeGlow = 0) {
    const items = [];

    // 3-Rules Altar at center rune circle (750, 1000)
    items.push({
      baseY: this.altarCenter.y + 12,
      draw: (ctx, camera, time) => this._drawAltar(ctx, camera, time),
    });

    // Giant 2-Phase Statue of God on top dais (hidden once Boss stands up in Phase 3)
    if (!this.bossDepartedThrone) {
      items.push({
        baseY: this.statueOfGodPos.y + 30,
        draw: (ctx, camera, time) => this._drawStatueOfGod(ctx, camera, time, bossEyeGlow),
      });
    }

    // 8 Pedestals ALWAYS stay permanently on the floor; Statue bodies stand on them until Phase 2 departure
    for (const st of this.subStatues) {
      items.push({
        baseY: st.y + 18,
        draw: (ctx, camera, time) => this._drawSubStatuePedestal(ctx, st, camera, time),
      });
      if (!this.statuesDeparted) {
        items.push({
          baseY: st.y + 19,
          draw: (ctx, camera, time) => this._drawSubStatueBody(ctx, st, camera, time),
        });
      }
    }

    return items;
  }

  _drawAltar(ctx, camera, time) {
    const ax = Math.round(this.altarCenter.x - camera.x);
    const ay = Math.round(this.altarCenter.y - camera.y);
    if (ax < -120 || ay < -120 || ax > camera.width + 120 || ay > camera.height + 120) {
      return;
    }

    const pulse = 0.55 + Math.sin(time * 3.2) * 0.25;
    ctx.save();
    if (this.altarUnlocked) {
      const aura = ctx.createRadialGradient(ax, ay, 10, ax, ay, 72);
      aura.addColorStop(0, `rgba(56, 189, 248, ${0.46 * pulse})`);
      aura.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(ax, ay, 72, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(125, 211, 252, ${0.72 + Math.sin(time * 4) * 0.24})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ax, ay, 52 + Math.sin(time * 3.5) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Compact carved stone lectern at the center of the rune circle
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = this.altarUnlocked ? '#7dd3fc' : '#475569';
    ctx.lineWidth = 2;
    ctx.fillRect(ax - 18, ay - 22, 36, 30);
    ctx.strokeRect(ax - 18, ay - 22, 36, 30);

    ctx.fillStyle = this.altarUnlocked
      ? `rgba(125, 211, 252, ${pulse + 0.25})`
      : 'rgba(148, 163, 184, 0.4)';
    ctx.fillRect(ax - 11, ay - 15, 22, 3);
    ctx.fillRect(ax - 9, ay - 9, 18, 3);
    ctx.fillRect(ax - 11, ay - 3, 22, 3);
    ctx.restore();
  }

  _drawStatueOfGod(ctx, camera, time, bossEyeGlow) {
    const sx = Math.round(this.statueOfGodPos.x - camera.x);
    const baseY = Math.round(this.statueOfGodPos.y - camera.y);
    if (sx < -280 || baseY < -360 || sx > camera.width + 280 || baseY > camera.height + 280) {
      return;
    }

    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(sx, baseY + 12, 92, 26, 0, 0, Math.PI * 2);
    ctx.fill();

    const useSmile = this.bossSmiling && this.statueSmileLoaded && this.statueSmileSprite.naturalHeight > 0;
    const sprite = useSmile ? this.statueSmileSprite : this.statueCalmSprite;
    const loaded = useSmile ? this.statueSmileLoaded : this.statueCalmLoaded;

    if (loaded && sprite.naturalHeight > 0) {
      const aspect = sprite.naturalWidth / sprite.naturalHeight;
      const drawH = this.statueDrawHeight;
      const drawW = Math.round(drawH * aspect);
      ctx.drawImage(
        sprite,
        Math.round(sx - drawW / 2),
        Math.round(baseY - drawH + 14),
        drawW,
        drawH
      );
    }

    // Subtle crimson aura glow around Statue of God eyes in Phase 2
    if (this.bossSmiling || bossEyeGlow > 0.1) {
      const glow = Math.min(1, 0.55 + Math.sin(time * 5) * 0.2 + bossEyeGlow * 0.35);
      for (const exOff of [-9, 9]) {
        const ex = sx + exOff;
        const ey = baseY - this.statueDrawHeight + 52;
        const grad = ctx.createRadialGradient(ex, ey, 1, ex, ey, 14);
        grad.addColorStop(0, `rgba(255, 60, 60, ${glow})`);
        grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(ex, ey, 14, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Glowing blue Instant Dungeon portal outside Hospital south iron gate
    if (this.portalActive) {
      const px = Math.round(ox + this.exitDoor.x);
      const py = Math.round(oy + this.exitDoor.y - 34);
      const pulse = 0.72 + Math.sin(time * 5) * 0.25;
      ctx.save();
      // Stepped pixel outer glow
      for (const [rx, ry, col] of [
        [44, 18, `rgba(37, 99, 235, ${0.42 * pulse})`],
        [34, 13, `rgba(56, 189, 248, ${0.65 * pulse})`],
        [22, 8, `rgba(224, 242, 254, ${0.85 * pulse})`],
      ]) {
        ctx.fillStyle = col;
        for (let dy = -ry; dy <= ry; dy += 4) {
          for (let dx = -rx; dx <= rx; dx += 4) {
            if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1) {
              ctx.fillRect(px + dx, py + dy, 4, 4);
            }
          }
        }
      }
      // Rising pixel portal spire + swirling sparks
      for (let i = 0; i < 8; i++) {
        const lift = ((time * 38 + i * 9) % 52);
        const sx = px + Math.round(Math.sin(time * 4 + i * 1.1) * 26);
        const sy = Math.round(py - lift);
        ctx.fillStyle = i % 2 === 0 ? '#7dd3fc' : '#bae6fd';
        ctx.fillRect(sx - 2, sy - 2, 4, 4);
      }
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#090b10';
      ctx.fillText('CỔNG XANH — GA HAPJEONG', px + 1, py - 24);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText('CỔNG XANH — GA HAPJEONG', px, py - 25);
      ctx.restore();
    }

    ctx.imageSmoothingEnabled = prevSmooth;
  }

  _drawSubStatuePedestal(ctx, st, camera, time) {
    const sx = Math.round(st.x - camera.x);
    const sy = Math.round(st.y - camera.y);
    if (sx < -140 || sy < -160 || sx > camera.width + 140 || sy > camera.height + 160) {
      return;
    }

    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    ctx.translate(sx, sy);

    // Dark elliptical shadow beneath pedestal
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 48, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    if (st.inspectable && !st.inspected && !this.statuesAwakened) {
      const ringPulse = 0.45 + Math.sin(time * 4 + st.x) * 0.25;
      ctx.strokeStyle = `rgba(56, 189, 248, ${ringPulse})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 10, 56, 22, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (this.subStatuePedestalLoaded && this.subStatuePedestalSprite.naturalWidth > 0) {
      const pedW = st.pedestalW || 94;
      const pedH = Math.round(
        pedW * (this.subStatuePedestalSprite.naturalHeight / this.subStatuePedestalSprite.naturalWidth)
      );
      ctx.drawImage(this.subStatuePedestalSprite, Math.round(-pedW / 2), Math.round(-pedH * 0.45), pedW, pedH);
    }

    ctx.restore();
    // Glowing blue Instant Dungeon portal outside Hospital south iron gate
    if (this.portalActive) {
      const px = Math.round(ox + this.exitDoor.x);
      const py = Math.round(oy + this.exitDoor.y - 34);
      const pulse = 0.72 + Math.sin(time * 5) * 0.25;
      ctx.save();
      // Stepped pixel outer glow
      for (const [rx, ry, col] of [
        [44, 18, `rgba(37, 99, 235, ${0.42 * pulse})`],
        [34, 13, `rgba(56, 189, 248, ${0.65 * pulse})`],
        [22, 8, `rgba(224, 242, 254, ${0.85 * pulse})`],
      ]) {
        ctx.fillStyle = col;
        for (let dy = -ry; dy <= ry; dy += 4) {
          for (let dx = -rx; dx <= rx; dx += 4) {
            if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1) {
              ctx.fillRect(px + dx, py + dy, 4, 4);
            }
          }
        }
      }
      // Rising pixel portal spire + swirling sparks
      for (let i = 0; i < 8; i++) {
        const lift = ((time * 38 + i * 9) % 52);
        const sx = px + Math.round(Math.sin(time * 4 + i * 1.1) * 26);
        const sy = Math.round(py - lift);
        ctx.fillStyle = i % 2 === 0 ? '#7dd3fc' : '#bae6fd';
        ctx.fillRect(sx - 2, sy - 2, 4, 4);
      }
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#090b10';
      ctx.fillText('CỔNG XANH — GA HAPJEONG', px + 1, py - 24);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText('CỔNG XANH — GA HAPJEONG', px, py - 25);
      ctx.restore();
    }

    ctx.imageSmoothingEnabled = prevSmooth;
  }

  _drawSubStatueBody(ctx, st, camera, time) {
    const sx = Math.round(st.x - camera.x);
    const sy = Math.round(st.y - camera.y);
    if (sx < -140 || sy < -220 || sx > camera.width + 140 || sy > camera.height + 220) {
      return;
    }

    const shakeX = this.statuesShaking ? Math.sin(time * 48 + st.x) * 3 : 0;
    const drawH = st.drawHeight;
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    ctx.save();
    ctx.translate(Math.round(sx + shakeX), sy);

    if (this.subStatueBodyLoaded && this.subStatueBodySprite.naturalHeight > 0) {
      const aspect = this.subStatueBodySprite.naturalWidth / this.subStatueBodySprite.naturalHeight;
      const drawW = Math.round(drawH * aspect);
      const mirrorX = st.x > this.centerX ? -1 : 1;
      ctx.save();
      ctx.scale(mirrorX, 1);
      // Standing flush on top of the octagonal pedestal deck
      ctx.drawImage(this.subStatueBodySprite, Math.round(-drawW / 2), Math.round(-drawH - 2), drawW, drawH);
      ctx.restore();
    }

    if (this.statuesAwakened) {
      const pulse = 0.75 + Math.sin(time * 10 + st.x) * 0.25;
      ctx.fillStyle = `rgba(239, 68, 68, ${pulse})`;
      ctx.fillRect(-7, -drawH + 22, 5, 4);
      ctx.fillRect(2, -drawH + 22, 5, 4);
    }

    ctx.restore();
    // Glowing blue Instant Dungeon portal outside Hospital south iron gate
    if (this.portalActive) {
      const px = Math.round(ox + this.exitDoor.x);
      const py = Math.round(oy + this.exitDoor.y - 34);
      const pulse = 0.72 + Math.sin(time * 5) * 0.25;
      ctx.save();
      // Stepped pixel outer glow
      for (const [rx, ry, col] of [
        [44, 18, `rgba(37, 99, 235, ${0.42 * pulse})`],
        [34, 13, `rgba(56, 189, 248, ${0.65 * pulse})`],
        [22, 8, `rgba(224, 242, 254, ${0.85 * pulse})`],
      ]) {
        ctx.fillStyle = col;
        for (let dy = -ry; dy <= ry; dy += 4) {
          for (let dx = -rx; dx <= rx; dx += 4) {
            if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1) {
              ctx.fillRect(px + dx, py + dy, 4, 4);
            }
          }
        }
      }
      // Rising pixel portal spire + swirling sparks
      for (let i = 0; i < 8; i++) {
        const lift = ((time * 38 + i * 9) % 52);
        const sx = px + Math.round(Math.sin(time * 4 + i * 1.1) * 26);
        const sy = Math.round(py - lift);
        ctx.fillStyle = i % 2 === 0 ? '#7dd3fc' : '#bae6fd';
        ctx.fillRect(sx - 2, sy - 2, 4, 4);
      }
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#090b10';
      ctx.fillText('CỔNG XANH — GA HAPJEONG', px + 1, py - 24);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText('CỔNG XANH — GA HAPJEONG', px, py - 25);
      ctx.restore();
    }

    ctx.imageSmoothingEnabled = prevSmooth;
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
const civilianSpriteCache = new Map();

function getCivilianSprite(variant) {
  if (civilianSpriteCache.has(variant)) {
    return civilianSpriteCache.get(variant);
  }
  const entry = { img: new Image(), loaded: false };
  entry.img.onload = () => {
    entry.loaded = true;
  };
  entry.img.src = `./assets/sprites/civ_${variant}.png`;
  civilianSpriteCache.set(variant, entry);
  return entry;
}

class CivilianNPC {
  constructor({ variant, name, x, y, bounds, speed = 32, line = '...' }) {
    this.variant = variant;
    this.name = name;
    this.x = x;
    this.y = y;
    this.radius = 12;
    this.bounds = bounds; // { minX, maxX, minY, maxY }
    this.speed = speed;
    this.line = line;
    this.drawHeight = 46;
    this.facing = Math.random() > 0.5 ? 1 : -1;
    this.isMoving = false;
    this.walkTime = Math.random() * 5;
    this.waitTimer = 0.8 + Math.random() * 2.0;
    this.targetX = x;
    this.targetY = y;
    this.spriteEntry = getCivilianSprite(variant);
  }

  update(dt, colliders = null) {
    if (this.waitTimer > 0) {
      this.waitTimer -= dt;
      this.isMoving = false;
      if (this.waitTimer <= 0) {
        const b = this.bounds;
        this.targetX = b.minX + Math.random() * Math.max(10, b.maxX - b.minX);
        this.targetY = b.minY + Math.random() * Math.max(10, b.maxY - b.minY);
        this.isMoving = true;
      }
      return;
    }

    const dx = this.targetX - this.x;
    const dy = this.targetY - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= 6) {
      this.isMoving = false;
      this.waitTimer = 1.5 + Math.random() * 2.0;
      return;
    }

    const prevX = this.x;
    const prevY = this.y;
    const step = Math.min(dist, this.speed * dt);
    this.x += (dx / dist) * step;
    if (colliders) {
      resolveBoxObstacles(this, this.bounds, colliders);
    }
    this.y += (dy / dist) * step;
    if (colliders) {
      resolveBoxObstacles(this, this.bounds, colliders);
    }
    if (Math.hypot(this.x - prevX, this.y - prevY) < 0.08) {
      this.isMoving = false;
      this.waitTimer = 1.0 + Math.random() * 1.5;
      return;
    }
    if (Math.abs(dx) > 0.4) {
      this.facing = dx >= 0 ? 1 : -1;
    }
    this.isMoving = true;
    this.walkTime += dt;
  }

  draw(ctx, camera) {
    const sx = Math.round(this.x - camera.x);
    const sy = Math.round(this.y - camera.y);
    if (sx < -60 || sy < -80 || sx > camera.width + 60 || sy > camera.height + 60) {
      return;
    }

    const prev = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    const bob = this.isMoving ? Math.abs(Math.sin(this.walkTime * 9)) * -2.5 : 0;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 12, 12, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (this.spriteEntry.loaded && this.spriteEntry.img.naturalHeight > 0) {
      const aspect = this.spriteEntry.img.naturalWidth / this.spriteEntry.img.naturalHeight;
      const drawH = this.drawHeight;
      const drawW = Math.round(drawH * aspect);
      ctx.save();
      ctx.translate(sx, Math.round(sy - 8 + bob));
      ctx.scale(this.facing, 1);
      ctx.drawImage(this.spriteEntry.img, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();
    }

    ctx.imageSmoothingEnabled = prev;
  }
}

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

    this.civilians = [
      new CivilianNPC({
        variant: 3,
        name: 'Bệnh nhân nội trú',
        x: 320,
        y: 255,
        bounds: { minX: 180, maxX: 560, minY: 220, maxY: 390 },
        speed: 28,
        line: 'Cảm giác đi dạo dọc hành lang thế này dễ chịu hơn nằm một chỗ nhiều.',
      }),
      new CivilianNPC({
        variant: 2,
        name: 'Người nhà bệnh nhân',
        x: 520,
        y: 210,
        bounds: { minX: 360, maxX: 600, minY: 200, maxY: 330 },
        speed: 30,
        line: 'Bác sĩ bảo kết quả kiểm tra sáng nay ổn rồi, mừng quá.',
      }),
      new CivilianNPC({
        variant: 5,
        name: 'Khách thăm bệnh',
        x: 920,
        y: 245,
        bounds: { minX: 790, maxX: 1140, minY: 205, maxY: 395 },
        speed: 34,
        line: 'Cậu thanh niên phòng bên hồi phục nhanh thật đấy.',
      }),
      new CivilianNPC({
        variant: 8,
        name: 'Bệnh nhân cao tuổi',
        x: 1080,
        y: 345,
        bounds: { minX: 880, maxX: 1260, minY: 270, maxY: 410 },
        speed: 24,
        line: 'Trời ngoài sân hôm nay nắng đẹp, ra ngoài hít thở chút đi cháu.',
      }),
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
    for (const civ of this.civilians) {
      civ.update(dt, this.obstacles);
    }
  }

  getNearbyCivilian(x, y, maxDist = 66) {
    for (const civ of this.civilians) {
      if (Math.hypot(x - civ.x, y - civ.y) <= maxDist) {
        return civ;
      }
    }
    return null;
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
      ...this.civilians.map((civ) => ({
        baseY: civ.y + 12,
        draw: (ctx, camera) => civ.draw(ctx, camera),
      })),
    ];
  }

  renderLighting(_ctx, _camera, _player) {}
}

/**
 * Hospital Map 3: HOSPITAL_YARD (1600 x 900 px)
 * Uses assets/maps/hospital_yard.png directly with aligned top glass doors,
 * bottom Chapter 3 iron gate, 4 running checkpoints on the red track,
 * inner fence boundary clamping, and strolling civilian NPCs.
 */
export class HospitalYardMap {
  constructor() {
    this.width = 1600;
    this.height = 900;

    this.fromCorridorSpawn = { x: 800, y: 185 };
    this.corridorDoor = { x: 800, y: 142, w: 120, h: 30 };
    this.exitDoor = { x: 800, y: 832, w: 130, h: 36 };
    this.portalActive = false;

    this.bgImage = new Image();
    this.bgLoaded = false;
    this.bgImage.onload = () => {
      this.bgLoaded = true;
    };
    this.bgImage.src = './assets/maps/hospital_yard.png';

    this.checkpoints = [
      { id: 0, x: 290, y: 265, label: 'Mốc 1' },
      { id: 1, x: 1310, y: 265, label: 'Mốc 2' },
      { id: 2, x: 1310, y: 765, label: 'Mốc 3' },
      { id: 3, x: 290, y: 765, label: 'Mốc 4' },
    ];
    this.activeCheckpoint = 0;

    // Hard hitboxes matching trees, benches, and flowerbeds in hospital_yard.png (1600x900)
    // Leaves the red-clay running track and central walkway (x = 742..858) completely unobstructed
    this.colliders = [
      { x: 495, y: 270, w: 62, h: 52 },  // Upper-left tree trunk
      { x: 350, y: 555, w: 66, h: 56 },  // Lower-left tree trunk
      { x: 555, y: 315, w: 145, h: 105 }, // Upper-left flowerbed
      { x: 625, y: 465, w: 94, h: 36 },  // Mid-left stone bench
      { x: 710, y: 345, w: 32, h: 74 },  // Left walkway bench 1
      { x: 710, y: 565, w: 32, h: 74 },  // Left walkway bench 2
      { x: 1030, y: 295, w: 64, h: 54 }, // Upper-right tree trunk
      { x: 1205, y: 355, w: 54, h: 52 }, // Right pine trunk
      { x: 1185, y: 585, w: 64, h: 56 }, // Lower-right tree trunk
      { x: 895, y: 315, w: 128, h: 98 }, // Upper-right flowerbed
      { x: 878, y: 465, w: 94, h: 36 },  // Mid-right stone bench
      { x: 856, y: 345, w: 32, h: 74 },  // Right walkway bench 1
      { x: 856, y: 565, w: 32, h: 74 },  // Right walkway bench 2
      { x: 895, y: 565, w: 255, h: 120 }, // Lower-right fenced flowerbed
      { x: 920, y: 138, w: 84, h: 32 },  // Top-right bench beside wall
    ];

    this.civilians = [
      new CivilianNPC({
        variant: 1,
        name: 'Người nhà bệnh nhân',
        x: 740,
        y: 360,
        bounds: { minX: 730, maxX: 870, minY: 250, maxY: 680 },
        speed: 30,
        line: 'Khuôn viên bệnh viện này thoáng mát thật.',
      }),
      new CivilianNPC({
        variant: 2,
        name: 'Cô gái đi dạo',
        x: 680,
        y: 520,
        bounds: { minX: 620, maxX: 760, minY: 440, maxY: 640 },
        speed: 28,
        line: 'Mấy luống hoa ở đây nở rộ đẹp quá nhỉ!',
      }),
      new CivilianNPC({
        variant: 3,
        name: 'Bệnh nhân tập đi',
        x: 360,
        y: 235,
        bounds: { minX: 250, maxX: 640, minY: 205, maxY: 310 },
        speed: 34,
        line: 'Cậu chạy nhanh thật đấy! Nhớ giữ sức nhé!',
      }),
      new CivilianNPC({
        variant: 4,
        name: 'Nhân viên y tế',
        x: 880,
        y: 410,
        bounds: { minX: 820, maxX: 1020, minY: 240, maxY: 560 },
        speed: 32,
        line: 'Nhớ uống đủ nước sau khi tập luyện đấy nhé.',
      }),
      new CivilianNPC({
        variant: 6,
        name: 'Nữ sinh thăm bệnh',
        x: 1180,
        y: 740,
        bounds: { minX: 920, maxX: 1340, minY: 710, maxY: 790 },
        speed: 36,
        line: 'Đường chạy đất đỏ quanh sân nhìn chuyên nghiệp ghê.',
      }),
      new CivilianNPC({
        variant: 8,
        name: 'Ông lão hóng mát',
        x: 920,
        y: 525,
        bounds: { minX: 840, maxX: 990, minY: 465, maxY: 615 },
        speed: 24,
        line: 'Ngồi ghế đá hóng gió một lát thấy khỏe hẳn ra.',
      }),
    ];
  }

  getInnerBounds(r) {
    return {
      minX: 95 + r,
      maxX: 1505 - r,
      minY: 142 + r,
      maxY: 828 - r,
    };
  }

  resolveCollision(entity) {
    resolveBoxObstacles(entity, this.getInnerBounds(entity.radius), this.colliders);
  }

  update(dt) {
    for (const civ of this.civilians) {
      civ.update(dt, this.colliders);
    }
  }

  getNearbyCivilian(x, y, maxDist = 66) {
    for (const civ of this.civilians) {
      if (Math.hypot(x - civ.x, y - civ.y) <= maxDist) {
        return civ;
      }
    }
    return null;
  }

  checkRunningCheckpoint(x, y) {
    const cp = this.checkpoints[this.activeCheckpoint];
    if (!cp) return false;
    if (Math.hypot(x - cp.x, y - cp.y) <= 74) {
      this.activeCheckpoint = (this.activeCheckpoint + 1) % this.checkpoints.length;
      return this.activeCheckpoint === 0;
    }
    return false;
  }

  isNearCorridorDoor(x, y) {
    return Math.hypot(x - this.corridorDoor.x, y - this.corridorDoor.y) <= 72;
  }

  isNearExitDoor(x, y) {
    return Math.hypot(x - this.exitDoor.x, y - this.exitDoor.y) <= 78;
  }

  renderFloor(ctx, camera, time) {
    const ox = -Math.round(camera.x);
    const oy = -Math.round(camera.y);
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    if (this.bgLoaded && this.bgImage.naturalWidth > 0) {
      ctx.drawImage(this.bgImage, ox, oy, this.width, this.height);
    } else {
      ctx.fillStyle = '#226640';
      ctx.fillRect(ox, oy, this.width, this.height);
    }

    // Subtle glowing running checkpoint beacon on the red track
    const cp = this.checkpoints[this.activeCheckpoint];
    if (cp) {
      const pulse = 0.55 + Math.sin(time * 5) * 0.3;
      const cx = ox + cp.x;
      const cy = oy + cp.y;
      ctx.save();
      ctx.fillStyle = `rgba(56, 189, 248, ${pulse * 0.32})`;
      ctx.beginPath();
      ctx.arc(cx, cy, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CHẠY TỚI ĐÂY', cx, cy + 4);
      ctx.restore();
    }

    // Glowing blue Instant Dungeon portal outside Hospital south iron gate
    if (this.portalActive) {
      const px = Math.round(ox + this.exitDoor.x);
      const py = Math.round(oy + this.exitDoor.y - 34);
      const pulse = 0.72 + Math.sin(time * 5) * 0.25;
      ctx.save();
      // Stepped pixel outer glow
      for (const [rx, ry, col] of [
        [44, 18, `rgba(37, 99, 235, ${0.42 * pulse})`],
        [34, 13, `rgba(56, 189, 248, ${0.65 * pulse})`],
        [22, 8, `rgba(224, 242, 254, ${0.85 * pulse})`],
      ]) {
        ctx.fillStyle = col;
        for (let dy = -ry; dy <= ry; dy += 4) {
          for (let dx = -rx; dx <= rx; dx += 4) {
            if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1) {
              ctx.fillRect(px + dx, py + dy, 4, 4);
            }
          }
        }
      }
      // Rising pixel portal spire + swirling sparks
      for (let i = 0; i < 8; i++) {
        const lift = ((time * 38 + i * 9) % 52);
        const sx = px + Math.round(Math.sin(time * 4 + i * 1.1) * 26);
        const sy = Math.round(py - lift);
        ctx.fillStyle = i % 2 === 0 ? '#7dd3fc' : '#bae6fd';
        ctx.fillRect(sx - 2, sy - 2, 4, 4);
      }
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#090b10';
      ctx.fillText('CỔNG XANH — GA HAPJEONG', px + 1, py - 24);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText('CỔNG XANH — GA HAPJEONG', px, py - 25);
      ctx.restore();
    }

    ctx.imageSmoothingEnabled = prevSmooth;
  }

  getYSortRenderables() {
    return this.civilians.map((civ) => ({
      baseY: civ.y + 12,
      draw: (ctx, camera) => civ.draw(ctx, camera),
    }));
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

    // Glowing blue Instant Dungeon portal outside Hospital south iron gate
    if (this.portalActive) {
      const px = Math.round(ox + this.exitDoor.x);
      const py = Math.round(oy + this.exitDoor.y - 34);
      const pulse = 0.72 + Math.sin(time * 5) * 0.25;
      ctx.save();
      // Stepped pixel outer glow
      for (const [rx, ry, col] of [
        [44, 18, `rgba(37, 99, 235, ${0.42 * pulse})`],
        [34, 13, `rgba(56, 189, 248, ${0.65 * pulse})`],
        [22, 8, `rgba(224, 242, 254, ${0.85 * pulse})`],
      ]) {
        ctx.fillStyle = col;
        for (let dy = -ry; dy <= ry; dy += 4) {
          for (let dx = -rx; dx <= rx; dx += 4) {
            if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1) {
              ctx.fillRect(px + dx, py + dy, 4, 4);
            }
          }
        }
      }
      // Rising pixel portal spire + swirling sparks
      for (let i = 0; i < 8; i++) {
        const lift = ((time * 38 + i * 9) % 52);
        const sx = px + Math.round(Math.sin(time * 4 + i * 1.1) * 26);
        const sy = Math.round(py - lift);
        ctx.fillStyle = i % 2 === 0 ? '#7dd3fc' : '#bae6fd';
        ctx.fillRect(sx - 2, sy - 2, 4, 4);
      }
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#090b10';
      ctx.fillText('CỔNG XANH — GA HAPJEONG', px + 1, py - 24);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText('CỔNG XANH — GA HAPJEONG', px, py - 25);
      ctx.restore();
    }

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
    // Place characters clearly on sidewalk (~64% height), well above bottom 85px dialogue
    this.spawnPoint.x = Math.round(viewportW * 0.25);
    this.spawnPoint.y = Math.round(viewportH * 0.64);
    this.teamPoint.x = Math.round(viewportW * 0.54);
    this.teamPoint.y = Math.round(viewportH * 0.64);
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
      // Slight zoom toward sidewalk/lower street so 2.75x characters match ~1/2 lamp height
      const scale = Math.max(vw / imgW, vh / imgH) * 1.18;
      const dw = Math.ceil(imgW * scale);
      const dh = Math.ceil(imgH * scale);
      const dx = Math.round((vw - dw) / 2);
      const dy = Math.round(vh * 0.69 - dh * 0.90);
      ctx.drawImage(this.bgImage, dx, dy, dw, dh);

      const bgBottom = dy + dh;
      if (bgBottom < vh + 80) {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, bgBottom, vw, vh - bgBottom + 100);
        // Divider dashes
        ctx.fillStyle = '#94a3b8';
        for (let rx = 24; rx < vw; rx += 76) {
          ctx.fillRect(rx, Math.round(vh * 0.75), 42, 5);
        }
      }
    }

    // Pixel cargo van / truck scaled to match 2.75x characters on upper road beside team
    const truckX = Math.round(vw * 0.80);
    const truckY = Math.round(vh * 0.65);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.fillRect(truckX - 118, truckY + 18, 236, 22);
    // Cargo box
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(truckX - 110, truckY - 92, 152, 108);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.strokeRect(truckX - 110, truckY - 92, 152, 108);
    // Cab
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(truckX + 42, truckY - 62, 66, 78);
    ctx.strokeRect(truckX + 42, truckY - 62, 66, 78);
    // Cab window
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(truckX + 56, truckY - 48, 40, 28);
    // Wheels
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(truckX - 80, truckY + 8, 32, 24);
    ctx.fillRect(truckX + 54, truckY + 8, 32, 24);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(truckX - 72, truckY + 14, 16, 12);
    ctx.fillRect(truckX + 62, truckY + 14, 16, 12);

    // Glowing blue Instant Dungeon portal outside Hospital south iron gate
    if (this.portalActive) {
      const px = Math.round(ox + this.exitDoor.x);
      const py = Math.round(oy + this.exitDoor.y - 34);
      const pulse = 0.72 + Math.sin(time * 5) * 0.25;
      ctx.save();
      // Stepped pixel outer glow
      for (const [rx, ry, col] of [
        [44, 18, `rgba(37, 99, 235, ${0.42 * pulse})`],
        [34, 13, `rgba(56, 189, 248, ${0.65 * pulse})`],
        [22, 8, `rgba(224, 242, 254, ${0.85 * pulse})`],
      ]) {
        ctx.fillStyle = col;
        for (let dy = -ry; dy <= ry; dy += 4) {
          for (let dx = -rx; dx <= rx; dx += 4) {
            if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1) {
              ctx.fillRect(px + dx, py + dy, 4, 4);
            }
          }
        }
      }
      // Rising pixel portal spire + swirling sparks
      for (let i = 0; i < 8; i++) {
        const lift = ((time * 38 + i * 9) % 52);
        const sx = px + Math.round(Math.sin(time * 4 + i * 1.1) * 26);
        const sy = Math.round(py - lift);
        ctx.fillStyle = i % 2 === 0 ? '#7dd3fc' : '#bae6fd';
        ctx.fillRect(sx - 2, sy - 2, 4, 4);
      }
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#090b10';
      ctx.fillText('CỔNG XANH — GA HAPJEONG', px + 1, py - 24);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText('CỔNG XANH — GA HAPJEONG', px, py - 25);
      ctx.restore();
    }

    ctx.imageSmoothingEnabled = prevSmooth;
  }

  getYSortRenderables() {
    return [];
  }

  renderLighting() {}
}

/**
 * Chapter 3 — Abandoned Hapjeong Subway Station (Instant Dungeon, 1376x768 per zone).
 * Includes normalized 2.5D colliders, stairZones, foregroundZones (pillar upper occlusion),
 * portals, ambient tunnel wind/flicker (Zone 1 & 2) and flowing water/drips (Zone 3),
 * plus [F9] Hitbox Debug mode.
 */
export class HapjeongSubwayMap {
  constructor(zoneId = 'zone1') {
    this.zoneId = zoneId;
    this.width = 1376;
    this.height = 768;

    const imgName = zoneId === 'zone3' ? 'hapjeong_boss_room.png' : `hapjeong_${zoneId}.png`;
    this.bgImage = new Image();
    this.bgLoaded = false;
    this.bgImage.onload = () => {
      this.bgLoaded = true;
    };
    this.bgImage.src = `./assets/maps/${imgName}?v=7`;

    this.debugMouseWorld = { x: 0, y: 0 };
    this.flickerTimer = 0;
    this.flickerLevel = 1;
    this.dripTimer = 0.65;

    // Ambient tunnel wind streaks, dust motes, and paper/leaf scraps (Zone 1 & 2)
    this.windStreaks = Array.from({ length: 16 }, (_, i) => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      len: 22 + (i % 4) * 7,
      vy: 150 + (i % 5) * 28,
      vx: -18 + (i % 3) * 16,
      alpha: 0.16 + (i % 3) * 0.08,
    }));

    this.dustMotes = Array.from({ length: 28 }, (_, i) => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      vy: 28 + (i % 4) * 10,
      vx: (Math.random() - 0.5) * 18,
      size: i % 3 === 0 ? 3 : 2,
    }));

    this.paperScraps = Array.from({ length: 6 }, (_, i) => ({
      x: 160 + i * 200,
      y: Math.random() * this.height,
      vy: 52 + i * 7,
      phase: i * 1.4,
    }));

    // Flowing water shimmer streaks for flooded Boss Room (Zone 3)
    this.waterStreaks = Array.from({ length: 68 }, (_, i) => ({
      x: (i * 97) % this.width,
      y: (i * 61) % this.height,
      len: 14 + (i % 4) * 6,
      speed: 24 + (i % 4) * 7,
    }));

    const defs = this._getZoneDefinitions(zoneId);
    this.spawnPoint = {
      x: Math.round(defs.spawn.nx * this.width),
      y: Math.round(defs.spawn.ny * this.height),
    };
    this.bossSpawnPoint = defs.bossSpawn
      ? {
          x: Math.round(defs.bossSpawn.nx * this.width),
          y: Math.round(defs.bossSpawn.ny * this.height),
        }
      : null;

    this.colliders = defs.colliders.map((r) => this._toPxRect(r));
    this.stairZones = defs.stairZones.map((r) => this._toPxRect(r));
    this.foregroundZones = defs.foregroundZones.map((r) => ({
      ...this._toPxRect(r),
      baseY: Math.round((r.baseY ?? r.ny + r.nh) * this.height),
    }));
    this.puddleZones = defs.puddleZones.map((r) => this._toPxRect(r));
    this.portals = defs.portals.map((p) => ({
      ...this._toPxRect(p),
      id: p.id,
      targetScene: p.targetScene,
      requiresBossClear: Boolean(p.requiresBossClear),
      activeOnBossDefeat: Boolean(p.activeOnBossDefeat),
      label: p.label,
      cx: Math.round((p.nx + p.nw * 0.5) * this.width),
      cy: Math.round((p.ny + p.nh * 0.5) * this.height),
    }));
  }

  _toPxRect(r) {
    return {
      x: Math.round(r.nx * this.width),
      y: Math.round(r.ny * this.height),
      w: Math.round(r.nw * this.width),
      h: Math.round(r.nh * this.height),
    };
  }

  _getZoneDefinitions(zoneId) {
    if (zoneId === 'zone1') {
      return {
        spawn: { nx: 0.5, ny: 0.9 },
        colliders: [
          // Outer walls & stair railings
          { nx: 0.0, ny: 0.0, nw: 0.05, nh: 1.0 },
          { nx: 0.95, ny: 0.0, nw: 0.05, nh: 1.0 },
          { nx: 0.0, ny: 0.0, nw: 0.405, nh: 0.25 },
          { nx: 0.595, ny: 0.0, nw: 0.405, nh: 0.25 },
          { nx: 0.39, ny: 0.0, nw: 0.22, nh: 0.14 },
          { nx: 0.0, ny: 0.87, nw: 0.422, nh: 0.13 },
          { nx: 0.578, ny: 0.87, nw: 0.422, nh: 0.13 },
          { nx: 0.415, ny: 0.81, nw: 0.022, nh: 0.19 },
          { nx: 0.563, ny: 0.81, nw: 0.022, nh: 0.19 },
          { nx: 0.4, ny: 0.97, nw: 0.2, nh: 0.04 },
          // Broken ticket machines & turnstiles/fences
          { nx: 0.0, ny: 0.65, nw: 0.07, nh: 0.23 },
          { nx: 0.855, ny: 0.42, nw: 0.095, nh: 0.16 },
          { nx: 0.12, ny: 0.44, nw: 0.065, nh: 0.13 },
          { nx: 0.22, ny: 0.48, nw: 0.06, nh: 0.08 },
          { nx: 0.325, ny: 0.46, nw: 0.08, nh: 0.08 },
          { nx: 0.42, ny: 0.44, nw: 0.145, nh: 0.13 },
          { nx: 0.565, ny: 0.49, nw: 0.1, nh: 0.09 },
          { nx: 0.785, ny: 0.5, nw: 0.08, nh: 0.09 },
          // Concrete pillar bases only (bottom ~30% so players walk behind pillar tops!)
          { nx: 0.27, ny: 0.765, nw: 0.056, nh: 0.1 },
          { nx: 0.674, ny: 0.765, nw: 0.056, nh: 0.1 },
          { nx: 0.27, ny: 0.42, nw: 0.054, nh: 0.08 },
          { nx: 0.674, ny: 0.42, nw: 0.054, nh: 0.08 },
        ],
        stairZones: [{ nx: 0.435, ny: 0.84, nw: 0.13, nh: 0.13 }],
        foregroundZones: [
          { nx: 0.266, ny: 0.52, nw: 0.064, nh: 0.245, baseY: 0.82 },
          { nx: 0.67, ny: 0.52, nw: 0.064, nh: 0.245, baseY: 0.82 },
          { nx: 0.266, ny: 0.215, nw: 0.062, nh: 0.205, baseY: 0.46 },
          { nx: 0.67, ny: 0.215, nw: 0.062, nh: 0.205, baseY: 0.46 },
        ],
        puddleZones: [
          { nx: 0.26, ny: 0.66, nw: 0.17, nh: 0.1 },
          { nx: 0.68, ny: 0.32, nw: 0.16, nh: 0.11 },
        ],
        portals: [
          {
            id: 'to_zone2',
            nx: 0.445,
            ny: 0.145,
            nw: 0.11,
            nh: 0.11,
            targetScene: 'hapjeong_zone2',
            label: 'Bước vào Sân Ga (Zone 2)',
          },
        ],
      };
    }

    if (zoneId === 'zone2') {
      return {
        spawn: { nx: 0.2, ny: 0.78 },
        colliders: [
          // Platform track edges blocking falling onto rail pit except bridges & north tunnel ledge
          { nx: 0.315, ny: 0.295, nw: 0.37, nh: 0.06 },
          { nx: 0.31, ny: 0.445, nw: 0.38, nh: 0.245 },
          { nx: 0.31, ny: 0.855, nw: 0.38, nh: 0.145 },
          // Outer walls, debris, and back of tunnel
          { nx: 0.0, ny: 0.0, nw: 0.065, nh: 1.0 },
          { nx: 0.06, ny: 0.6, nw: 0.06, nh: 0.15 },
          { nx: 0.935, ny: 0.0, nw: 0.065, nh: 1.0 },
          { nx: 0.86, ny: 0.85, nw: 0.14, nh: 0.15 },
          { nx: 0.0, ny: 0.0, nw: 0.405, nh: 0.215 },
          { nx: 0.595, ny: 0.0, nw: 0.405, nh: 0.215 },
          { nx: 0.4, ny: 0.0, nw: 0.2, nh: 0.17 },
          { nx: 0.0, ny: 0.96, nw: 1.0, nh: 0.04 },
          // Pillar base colliders
          { nx: 0.13, ny: 0.84, nw: 0.055, nh: 0.09 },
          { nx: 0.195, ny: 0.55, nw: 0.048, nh: 0.075 },
          { nx: 0.272, ny: 0.305, nw: 0.032, nh: 0.05 },
          { nx: 0.815, ny: 0.84, nw: 0.055, nh: 0.09 },
          { nx: 0.755, ny: 0.55, nw: 0.048, nh: 0.075 },
          { nx: 0.696, ny: 0.305, nw: 0.032, nh: 0.05 },
        ],
        stairZones: [
          { nx: 0.31, ny: 0.355, nw: 0.38, nh: 0.09 },
          { nx: 0.31, ny: 0.69, nw: 0.38, nh: 0.165 },
        ],
        foregroundZones: [
          { nx: 0.126, ny: 0.58, nw: 0.064, nh: 0.26, baseY: 0.89 },
          { nx: 0.192, ny: 0.27, nw: 0.055, nh: 0.28, baseY: 0.59 },
          { nx: 0.268, ny: 0.16, nw: 0.045, nh: 0.17, baseY: 0.37 },
          { nx: 0.812, ny: 0.58, nw: 0.064, nh: 0.26, baseY: 0.89 },
          { nx: 0.752, ny: 0.27, nw: 0.055, nh: 0.28, baseY: 0.59 },
          { nx: 0.688, ny: 0.16, nw: 0.045, nh: 0.17, baseY: 0.37 },
        ],
        puddleZones: [
          { nx: 0.24, ny: 0.47, nw: 0.08, nh: 0.06 },
          { nx: 0.66, ny: 0.45, nw: 0.09, nh: 0.06 },
          { nx: 0.86, ny: 0.66, nw: 0.08, nh: 0.16 },
        ],
        portals: [
          {
            id: 'back_to_zone1',
            nx: 0.16,
            ny: 0.89,
            nw: 0.09,
            nh: 0.07,
            targetScene: 'hapjeong_zone1',
            label: 'Quay lại Sảnh soát vé (Zone 1)',
          },
          {
            id: 'to_boss_room',
            nx: 0.445,
            ny: 0.195,
            nw: 0.11,
            nh: 0.09,
            targetScene: 'hapjeong_boss_room',
            requiresBossClear: true,
            label: 'Bước vào Phòng Boss (Zone 3)',
          },
        ],
      };
    }

    // zone3: Flooded Kasaka Boss Room
    return {
      spawn: { nx: 0.5, ny: 0.8 },
      bossSpawn: { nx: 0.5, ny: 0.5 },
      colliders: [
        { nx: 0.0, ny: 0.0, nw: 0.208, nh: 1.0 },
        { nx: 0.798, ny: 0.0, nw: 0.202, nh: 1.0 },
        { nx: 0.0, ny: 0.0, nw: 1.0, nh: 0.335 },
        { nx: 0.0, ny: 0.882, nw: 1.0, nh: 0.118 },
        { nx: 0.2, ny: 0.33, nw: 0.07, nh: 0.1 },
        { nx: 0.73, ny: 0.33, nw: 0.07, nh: 0.1 },
      ],
      stairZones: [{ nx: 0.44, ny: 0.81, nw: 0.12, nh: 0.075 }],
      foregroundZones: [],
      puddleZones: [],
      portals: [
        {
          id: 'exit_hapjeong',
          nx: 0.45,
          ny: 0.35,
          nw: 0.1,
          nh: 0.08,
          targetScene: 'hospital_yard',
          activeOnBossDefeat: true,
          label: 'Cổng Thoát Xanh — Trở về Thành phố',
        },
      ],
    };
  }

  getInnerBounds(r) {
    return {
      minX: 16 + r,
      maxX: this.width - 16 - r,
      minY: 16 + r,
      maxY: this.height - 16 - r,
    };
  }

  resolveCollision(entity) {
    const r = entity.radius || 14;
    const b = this.getInnerBounds(r);
    entity.x = Math.max(b.minX, Math.min(b.maxX, entity.x));
    entity.y = Math.max(b.minY, Math.min(b.maxY, entity.y));

    for (const box of this.colliders) {
      const nearestX = Math.max(box.x, Math.min(entity.x, box.x + box.w));
      const nearestY = Math.max(box.y, Math.min(entity.y, box.y + box.h));
      const dx = entity.x - nearestX;
      const dy = entity.y - nearestY;
      const distSq = dx * dx + dy * dy;
      if (distSq < r * r) {
        if (distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          entity.x += (dx / dist) * (r - dist);
          entity.y += (dy / dist) * (r - dist);
        } else {
          // Center inside AABB: push out toward nearest edge
          const leftPen = entity.x - box.x;
          const rightPen = box.x + box.w - entity.x;
          const topPen = entity.y - box.y;
          const botPen = box.y + box.h - entity.y;
          const minPen = Math.min(leftPen, rightPen, topPen, botPen);
          if (minPen === topPen) entity.y = box.y - r;
          else if (minPen === botPen) entity.y = box.y + box.h + r;
          else if (minPen === leftPen) entity.x = box.x - r;
          else entity.x = box.x + box.w + r;
        }
      }
    }
  }

  isOnStairs(x, y) {
    for (const st of this.stairZones) {
      if (x >= st.x && x <= st.x + st.w && y >= st.y && y <= st.y + st.h) {
        return true;
      }
    }
    return false;
  }

  isNearWaterSplash(x, y) {
    for (const pz of this.puddleZones) {
      if (x >= pz.x && x <= pz.x + pz.w && y >= pz.y && y <= pz.y + pz.h) {
        return true;
      }
    }
    if (this.zoneId === 'zone3') {
      // Near perimeter of the concrete island (within 32px of deep flooded water)
      return x < 322 || x > 1062 || y < 292 || y > 646;
    }
    return false;
  }

  getActivePortalNear(x, y, zoneCleared = false) {
    for (const p of this.portals) {
      if (p.requiresBossClear && !zoneCleared) continue;
      if (p.activeOnBossDefeat && !zoneCleared) continue;
      if (Math.hypot(x - p.cx, y - p.cy) <= 68) {
        return p;
      }
    }
    return null;
  }

  update(dt, vfx = null) {
    if (this.zoneId === 'zone1' || this.zoneId === 'zone2') {
      this.flickerTimer += dt;
      if (this.flickerTimer > 0.14) {
        this.flickerTimer = 0;
        const r = Math.random();
        this.flickerLevel = r < 0.1 ? 0.45 : r < 0.25 ? 0.72 : 1.0;
      }

      for (const w of this.windStreaks) {
        w.x += w.vx * dt;
        w.y += w.vy * dt;
        if (w.y > this.height + 24) {
          w.y = -32;
          w.x = Math.random() * this.width;
        }
      }

      for (const d of this.dustMotes) {
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.y > this.height + 10) {
          d.y = -10;
          d.x = Math.random() * this.width;
        }
      }

      for (const sc of this.paperScraps) {
        sc.phase += dt * 4.5;
        sc.x += Math.sin(sc.phase) * 28 * dt;
        sc.y += sc.vy * dt;
        if (sc.y > this.height + 12) {
          sc.y = -14;
          sc.x = 120 + Math.random() * (this.width - 240);
        }
      }
    } else if (this.zoneId === 'zone3') {
      for (const ws of this.waterStreaks) {
        ws.y += ws.speed * dt;
        if (ws.y > this.height + 10) {
          ws.y = -20;
        }
      }

      this.dripTimer -= dt;
      if (this.dripTimer <= 0) {
        this.dripTimer = 0.55 + Math.random() * 0.5;
        // Spawn water drip ripple strictly in the flooded water outside the center concrete island
        const onLeft = Math.random() < 0.5;
        const rx = onLeft ? 95 + Math.random() * 175 : 1110 + Math.random() * 175;
        const ry = 210 + Math.random() * 480;
        vfx?.spawnWaterRipple(rx, ry, 24);
      }
    }
  }

  renderFloor(ctx, camera, time, zoneCleared = false) {
    const ox = -Math.round(camera.x);
    const oy = -Math.round(camera.y);
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    if (this.bgLoaded && this.bgImage.naturalWidth > 0) {
      ctx.drawImage(this.bgImage, ox, oy, this.width, this.height);
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(ox, oy, this.width, this.height);
    }

    // Zone 1-2 puddle water ripples + subtle shimmer
    for (const pz of this.puddleZones) {
      ctx.fillStyle = 'rgba(125, 211, 252, 0.24)';
      const shimmerX = Math.round(ox + pz.x + 12 + ((time * 22) % Math.max(20, pz.w - 30)));
      const shimmerY = Math.round(oy + pz.y + pz.h * 0.45);
      ctx.fillRect(shimmerX, shimmerY, 16, 2);
    }

    // Zone 3 flowing underground water ripples & island edge shimmer
    if (this.zoneId === 'zone3') {
      ctx.save();
      for (const ws of this.waterStreaks) {
        // Skip center concrete island so water only flows in submerged areas
        if (ws.x > 292 && ws.x < 1094 && ws.y > 262 && ws.y < 672) continue;
        const sx = Math.round(ox + ws.x);
        const sy = Math.round(oy + ws.y);
        ctx.fillStyle = 'rgba(125, 211, 252, 0.28)';
        ctx.fillRect(sx, sy, 2, ws.len);
        ctx.fillStyle = 'rgba(224, 242, 254, 0.35)';
        ctx.fillRect(sx, sy + Math.floor(ws.len * 0.4), 2, 4);
      }
      // Subtle shimmering water pixels along concrete island edges
      ctx.fillStyle = 'rgba(186, 230, 253, 0.32)';
      for (let i = 0; i < 14; i++) {
        const offset = Math.round((time * 24 + i * 28) % 390);
        ctx.fillRect(ox + 286, oy + 275 + offset, 3, 6);
        ctx.fillRect(ox + 1096, oy + 275 + offset, 3, 6);
      }
      ctx.restore();
    }

    // Portal floor beacons
    for (const p of this.portals) {
      if (p.requiresBossClear && !zoneCleared) continue;
      if (p.activeOnBossDefeat && !zoneCleared) continue;

      const px = ox + p.cx;
      const py = oy + p.cy;
      const isGreenExit = Boolean(p.activeOnBossDefeat);
      const pulse = 0.65 + Math.sin(time * 5) * 0.3;
      const mainCol = isGreenExit ? `rgba(52, 211, 153, ${0.55 * pulse})` : `rgba(56, 189, 248, ${0.55 * pulse})`;
      const coreCol = isGreenExit ? '#a7f3d0' : '#e0f2fe';

      ctx.save();
      ctx.fillStyle = mainCol;
      ctx.fillRect(px - 34, py - 14, 68, 28);
      ctx.fillStyle = coreCol;
      ctx.fillRect(px - 20, py - 8, 40, 16);
      for (let i = 0; i < 6; i++) {
        const lift = (time * 32 + i * 7) % 36;
        ctx.fillRect(px - 22 + i * 8, Math.round(py - lift), 3, 4);
      }
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#090b10';
      ctx.fillText(p.label, px + 1, py - 24);
      ctx.fillStyle = isGreenExit ? '#6ee7b7' : '#7dd3fc';
      ctx.fillText(p.label, px, py - 25);
      ctx.restore();
    }

    ctx.imageSmoothingEnabled = prevSmooth;
  }

  getYSortRenderables() {
    const items = [];
    for (const fg of this.foregroundZones) {
      items.push({
        baseY: fg.baseY,
        draw: (ctx, camera) => {
          if (!this.bgLoaded || this.bgImage.naturalWidth === 0) return;
          const prevSmooth = ctx.imageSmoothingEnabled;
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(
            this.bgImage,
            fg.x,
            fg.y,
            fg.w,
            fg.h,
            Math.round(fg.x - camera.x),
            Math.round(fg.y - camera.y),
            fg.w,
            fg.h
          );
          ctx.imageSmoothingEnabled = prevSmooth;
        },
      });
    }
    return items;
  }

  renderLighting(ctx, camera) {
    if (this.zoneId !== 'zone1' && this.zoneId !== 'zone2') return;
    const ox = -Math.round(camera.x);
    const oy = -Math.round(camera.y);
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.save();

    // Subtle broken fluorescent light flicker in tunnel corners
    if (this.flickerLevel < 0.99) {
      ctx.fillStyle = `rgba(186, 230, 253, ${(1 - this.flickerLevel) * 0.14})`;
      ctx.fillRect(ox + 160, oy + 72, 220, 140);
      ctx.fillRect(ox + 960, oy + 72, 240, 150);
    }

    // Thin pixel wind streaks blowing out of the subway tunnel
    for (const w of this.windStreaks) {
      ctx.fillStyle = `rgba(226, 232, 240, ${w.alpha})`;
      ctx.fillRect(Math.round(ox + w.x), Math.round(oy + w.y), 2, w.len);
    }

    // Floating dust motes
    ctx.fillStyle = 'rgba(203, 213, 225, 0.36)';
    for (const d of this.dustMotes) {
      ctx.fillRect(Math.round(ox + d.x), Math.round(oy + d.y), d.size, d.size);
    }

    // Small drifting paper scraps / dry leaves
    ctx.fillStyle = 'rgba(148, 163, 184, 0.52)';
    for (const sc of this.paperScraps) {
      ctx.fillRect(Math.round(ox + sc.x), Math.round(oy + sc.y), 4, 3);
    }

    ctx.restore();
    ctx.imageSmoothingEnabled = prevSmooth;
  }

  renderDebugOverlay(ctx, camera, mouseWorld = { x: 0, y: 0 }) {
    const ox = -Math.round(camera.x);
    const oy = -Math.round(camera.y);
    ctx.save();
    ctx.lineWidth = 2;
    ctx.font = 'bold 11px "Consolas", monospace';

    const drawBoxes = (arr, strokeCol, fillCol, tag) => {
      ctx.strokeStyle = strokeCol;
      ctx.fillStyle = fillCol;
      for (const b of arr) {
        ctx.fillRect(ox + b.x, oy + b.y, b.w, b.h);
        ctx.strokeRect(ox + b.x, oy + b.y, b.w, b.h);
      }
      if (arr.length > 0 && tag) {
        ctx.fillStyle = strokeCol;
        ctx.fillText(tag, ox + arr[0].x + 4, oy + arr[0].y + 13);
      }
    };

    drawBoxes(this.colliders, '#ef4444', 'rgba(239, 68, 68, 0.18)', 'COLLIDER');
    drawBoxes(this.stairZones, '#facc15', 'rgba(250, 204, 21, 0.22)', 'STAIR');
    drawBoxes(this.foregroundZones, '#a855f7', 'rgba(168, 85, 247, 0.20)', 'FG_2.5D');
    drawBoxes(this.portals, '#38bdf8', 'rgba(56, 189, 248, 0.24)', 'PORTAL');

    const nx = Math.max(0, Math.min(1, mouseWorld.x / this.width));
    const ny = Math.max(0, Math.min(1, mouseWorld.y / this.height));
    const banner = `[DEBUG F9] ${this.zoneId.toUpperCase()} | Mouse nx=${nx.toFixed(3)}, ny=${ny.toFixed(3)} (${Math.round(mouseWorld.x)}, ${Math.round(mouseWorld.y)}) | Đỏ:Collider Vàng:Bậc Tím:CheKhuất2.5D Xanh:Portal`;
    ctx.fillStyle = 'rgba(7, 14, 29, 0.88)';
    ctx.fillRect(16, camera.height - 68, Math.min(camera.width - 32, 740), 26);
    ctx.strokeStyle = '#38bdf8';
    ctx.strokeRect(16, camera.height - 68, Math.min(camera.width - 32, 740), 26);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillText(banner, 24, camera.height - 51);
    ctx.restore();
  }
}

export class DroppedItem {
  constructor(x, y, itemDef, spriteUrl, options = {}) {
    this.itemDef = itemDef;
    this.startX = x;
    this.startY = y;
    this.x = x;
    this.y = y;

    const bounds = options.bounds || { minX: 340, maxX: 1036, minY: 330, maxY: 610 };
    const rawLandX = x + (options.offsetX ?? 34);
    const rawLandY = y + (options.offsetY ?? 28);
    this.landX = Math.max(bounds.minX, Math.min(bounds.maxX, rawLandX));
    this.landY = Math.max(bounds.minY, Math.min(bounds.maxY, rawLandY));

    this.z = 0;
    this.age = 0;
    this.state = 'arc'; // 'arc' | 'bounce' | 'idle' | 'magnet'
    this.stateTimer = 0;
    this.collected = false;
    this.magnetTarget = null;
    this.sparkCd = 0;
    this.onCollected = options.onCollected || null;

    this.sprite = new Image();
    this.spriteLoaded = false;
    this.sprite.onload = () => {
      this.spriteLoaded = true;
    };
    this.sprite.src = spriteUrl;
  }

  canPickup(playerX, playerY) {
    return (
      this.state === 'idle' &&
      !this.collected &&
      Math.hypot(playerX - this.x, playerY - this.y) <= 95
    );
  }

  startMagnet(player) {
    if (this.state !== 'idle' || this.collected) return;
    this.state = 'magnet';
    this.magnetTarget = player;
  }

  update(dt, vfx = null) {
    if (this.collected) return;
    this.age += dt;

    if (this.state === 'arc') {
      const dur = 0.55;
      this.stateTimer += dt;
      const t = Math.min(1, this.stateTimer / dur);
      this.x = this.startX + (this.landX - this.startX) * t;
      this.y = this.startY + (this.landY - this.startY) * t;
      this.z = 4 * 68 * t * (1 - t);
      if (t >= 1) {
        this.state = 'bounce';
        this.stateTimer = 0;
        this.z = 0;
        vfx?.spawnPixelSparks(this.x, this.y, '#2dd4bf', 8, 0.85);
      }
    } else if (this.state === 'bounce') {
      const dur = 0.24;
      this.stateTimer += dt;
      const t = Math.min(1, this.stateTimer / dur);
      this.z = 4 * 16 * t * (1 - t);
      if (t >= 1) {
        this.state = 'idle';
        this.stateTimer = 0;
        this.z = 8;
        vfx?.spawnPixelSparks(this.x, this.y - 6, '#38bdf8', 10, 0.75);
      }
    } else if (this.state === 'idle') {
      this.z = 10 + Math.sin(this.age * 3.4) * 5;
      this.sparkCd -= dt;
      if (this.sparkCd <= 0) {
        this.sparkCd = 0.22;
        vfx?.particles?.push({
          kind: 'square',
          x: this.x + (Math.random() - 0.5) * 24,
          y: this.y - 2,
          vx: (Math.random() - 0.5) * 8,
          vy: -(38 + Math.random() * 28),
          size: 3,
          color: Math.random() > 0.45 ? '#2dd4bf' : '#7dd3fc',
          life: 0.75,
          maxLife: 0.75,
        });
      }
    } else if (this.state === 'magnet' && this.magnetTarget) {
      const tx = this.magnetTarget.x;
      const ty = this.magnetTarget.y - 12;
      const dx = tx - this.x;
      const dy = ty - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 20) {
        this.collected = true;
        this.onCollected?.(this);
        return;
      }
      const spd = 700;
      const step = Math.min(dist, spd * dt);
      this.x += (dx / dist) * step;
      this.y += (dy / dist) * step;
      this.z = Math.max(2, this.z * 0.85);
    }
  }

  draw(ctx, camera, time = 0, isPlayerNear = false) {
    if (this.collected) return;
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    const sx = Math.round(this.x - camera.x);
    const sy = Math.round(this.y - camera.y);
    const itemY = Math.round(sy - this.z - 12);

    // Ground pixel shadow + pulsing cyan-teal loot ring
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.fillRect(sx - 18, sy - 3, 36, 7);

    if (this.state === 'idle' || this.state === 'bounce') {
      const pulse = 0.65 + Math.sin(time * 5.2) * 0.3;
      const steps = 16;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2 + time * 1.4;
        const rx = Math.round((sx + Math.cos(a) * 24) / 3) * 3;
        const ry = Math.round((sy + Math.sin(a) * 10) / 3) * 3;
        ctx.fillStyle = i % 2 === 0 ? `rgba(45, 212, 191, ${0.85 * pulse})` : `rgba(56, 189, 248, ${0.75 * pulse})`;
        ctx.fillRect(rx - 1, ry - 1, 3, 3);
      }

      // Slim vertical cyan-teal loot beam
      ctx.save();
      ctx.globalAlpha = 0.24 * pulse;
      ctx.fillStyle = '#06b6d4';
      ctx.fillRect(sx - 12, sy - 236, 24, 236);
      ctx.globalAlpha = 0.42 * pulse;
      ctx.fillStyle = '#2dd4bf';
      ctx.fillRect(sx - 5, sy - 236, 10, 236);
      ctx.globalAlpha = 0.72 * pulse;
      ctx.fillStyle = '#ccfbf1';
      ctx.fillRect(sx - 1, sy - 236, 2, 236);
      ctx.restore();
    }

    // Crisp weapon sprite
    if (this.spriteLoaded && this.sprite.naturalWidth > 0) {
      const drawW = 50;
      const drawH = Math.max(12, Math.round(drawW * (this.sprite.naturalHeight / this.sprite.naturalWidth)));
      ctx.save();
      ctx.translate(sx, itemY);
      ctx.rotate(-0.18);
      ctx.drawImage(this.sprite, -Math.round(drawW / 2), -Math.round(drawH / 2), drawW, drawH);
      ctx.restore();
    } else {
      ctx.fillStyle = '#2dd4bf';
      ctx.fillRect(sx - 14, itemY - 5, 28, 10);
    }

    // Floating System pickup label when landed & idle
    if (this.state === 'idle') {
      const labelText = `[ ${this.itemDef?.name_vi || 'Nanh Độc Kasaka'} ] - Nhấn [E] để nhặt`;
      ctx.save();
      ctx.font = 'bold 11.5px "Segoe UI", sans-serif';
      const tw = Math.ceil(ctx.measureText(labelText).width);
      const boxW = tw + 18;
      const boxH = 22;
      const bx = sx - Math.round(boxW / 2);
      const by = itemY - 38;
      ctx.fillStyle = 'rgba(5, 11, 24, 0.9)';
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeStyle = isPlayerNear ? '#5eead4' : '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx + 0.5, by + 0.5, boxW - 1, boxH - 1);
      ctx.fillStyle = isPlayerNear ? '#99f6e4' : '#e0f2fe';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labelText, sx, by + boxH / 2);
      ctx.restore();
    }

    ctx.imageSmoothingEnabled = prevSmooth;
  }
}
