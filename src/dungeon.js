import { drawCafeGuest } from './cafeSeating.js';
import { drawWakingGuard } from './statueMotion.js';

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
    this.altarFlamesLit = 0;
    this.bossSmiling = false;
    this.bossDepartedThrone = false;
    this.statuesAwakened = false;
    this.wakeTime = null;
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
    this.altarFlamesLit = 0;
    this.bossSmiling = false;
    this.bossDepartedThrone = false;
    this.statuesAwakened = false;
    this.wakeTime = null;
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

    // Glowing arcane/portal Instant Dungeon gate outside Hospital south iron gate
    if (this.portalActive) {
      const px = Math.round(ox + this.exitDoor.x);
      const py = Math.round(oy + this.exitDoor.y - 24);
      if (vfx?.drawPortal) {
        vfx.drawPortal(ctx, camera, this.exitDoor.x, this.exitDoor.y - 4, time, 'blue', 1.35);
      }
      ctx.save();
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      const label = 'CỔNG XANH — GA HAPJEONG';
      const tw = Math.ceil(ctx.measureText(label).width);
      ctx.fillStyle = 'rgba(5, 11, 24, 0.85)';
      ctx.fillRect(px - Math.round(tw / 2) - 8, py - 58, tw + 16, 18);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText(label, px, py - 45);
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

    // Phase 3 Altar blue flames (4 -> 3 -> 1 as named survivors escape)
    if (this.altarFlamesLit > 0) {
      const flameOffsets = [
        [-42, -28],
        [42, -28],
        [-42, 28],
        [42, 28],
      ];
      for (let i = 0; i < Math.min(4, this.altarFlamesLit); i++) {
        const [fxOff, fyOff] = flameOffsets[i];
        const fx = ax + fxOff;
        const fy = ay + fyOff;
        const flick = Math.sin(time * 12 + i * 1.9) * 2.5;
        const fGrad = ctx.createRadialGradient(fx, fy - 4, 2, fx, fy - 4, 24);
        fGrad.addColorStop(0, 'rgba(56, 189, 248, 0.72)');
        fGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = fGrad;
        ctx.beginPath();
        ctx.arc(fx, fy - 4, 24, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(fx - 4, Math.round(fy - 10 + flick * 0.4), 8, 10);
        ctx.fillStyle = '#bae6fd';
        ctx.fillRect(fx - 2, Math.round(fy - 14 + flick * 0.7), 4, 10);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(fx - 1, Math.round(fy - 11 + flick * 0.5), 2, 5);
      }
    }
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

    // Glowing arcane/portal Instant Dungeon gate outside Hospital south iron gate
    if (this.portalActive) {
      const px = Math.round(ox + this.exitDoor.x);
      const py = Math.round(oy + this.exitDoor.y - 24);
      if (vfx?.drawPortal) {
        vfx.drawPortal(ctx, camera, this.exitDoor.x, this.exitDoor.y - 4, time, 'blue', 1.35);
      }
      ctx.save();
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      const label = 'CỔNG XANH — GA HAPJEONG';
      const tw = Math.ceil(ctx.measureText(label).width);
      ctx.fillStyle = 'rgba(5, 11, 24, 0.85)';
      ctx.fillRect(px - Math.round(tw / 2) - 8, py - 58, tw + 16, 18);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText(label, px, py - 45);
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
    // Glowing arcane/portal Instant Dungeon gate outside Hospital south iron gate
    if (this.portalActive) {
      const px = Math.round(ox + this.exitDoor.x);
      const py = Math.round(oy + this.exitDoor.y - 24);
      if (vfx?.drawPortal) {
        vfx.drawPortal(ctx, camera, this.exitDoor.x, this.exitDoor.y - 4, time, 'blue', 1.35);
      }
      ctx.save();
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      const label = 'CỔNG XANH — GA HAPJEONG';
      const tw = Math.ceil(ctx.measureText(label).width);
      ctx.fillStyle = 'rgba(5, 11, 24, 0.85)';
      ctx.fillRect(px - Math.round(tw / 2) - 8, py - 58, tw + 16, 18);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText(label, px, py - 45);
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

    const drawH = st.drawHeight;
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    ctx.save();
    ctx.translate(sx, sy);
    if (this.wakeTime !== null && this.subStatueNoSwordLoaded && this.subStatueSwordLoaded) {
      drawWakingGuard(ctx, this, st, time);
      ctx.restore();
      ctx.imageSmoothingEnabled = prevSmooth;
      return;
    }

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
    // Glowing arcane/portal Instant Dungeon gate outside Hospital south iron gate
    if (this.portalActive) {
      const px = Math.round(ox + this.exitDoor.x);
      const py = Math.round(oy + this.exitDoor.y - 24);
      if (vfx?.drawPortal) {
        vfx.drawPortal(ctx, camera, this.exitDoor.x, this.exitDoor.y - 4, time, 'blue', 1.35);
      }
      ctx.save();
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      const label = 'CỔNG XANH — GA HAPJEONG';
      const tw = Math.ceil(ctx.measureText(label).width);
      ctx.fillStyle = 'rgba(5, 11, 24, 0.85)';
      ctx.fillRect(px - Math.round(tw / 2) - 8, py - 58, tw + 16, 18);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText(label, px, py - 45);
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

  renderFloor(ctx, camera, time, _cleared = false, vfx = null) {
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

    // Glowing arcane/portal Instant Dungeon gate outside Hospital south iron gate
    if (this.portalActive) {
      const px = Math.round(ox + this.exitDoor.x);
      const py = Math.round(oy + this.exitDoor.y - 24);
      if (vfx?.drawPortal) {
        vfx.drawPortal(ctx, camera, this.exitDoor.x, this.exitDoor.y - 4, time, 'blue', 1.35);
      }
      ctx.save();
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      const label = 'CỔNG XANH — GA HAPJEONG';
      const tw = Math.ceil(ctx.measureText(label).width);
      ctx.fillStyle = 'rgba(5, 11, 24, 0.85)';
      ctx.fillRect(px - Math.round(tw / 2) - 8, py - 58, tw + 16, 18);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText(label, px, py - 45);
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
function resolveColliderRects(entity, width, height, colliders) {
  const r = entity.radius || 14;
  entity.x = Math.max(r, Math.min(width - r, entity.x));
  entity.y = Math.max(r, Math.min(height - r, entity.y));

  for (const box of colliders) {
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

function renderZoneDebugOverlay(
  ctx,
  camera,
  zoneId,
  width,
  height,
  { colliders = [], stairZones = [], foregroundZones = [], portals = [] },
  mouseWorld = { x: 0, y: 0 }
) {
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

  drawBoxes(colliders, '#ef4444', 'rgba(239, 68, 68, 0.18)', 'COLLIDER');
  drawBoxes(stairZones, '#facc15', 'rgba(250, 204, 21, 0.22)', 'STAIR');
  drawBoxes(foregroundZones, '#a855f7', 'rgba(168, 85, 247, 0.20)', 'FG_2.5D');
  drawBoxes(portals, '#38bdf8', 'rgba(56, 189, 248, 0.24)', 'PORTAL');

  const nx = Math.max(0, Math.min(1, mouseWorld.x / width));
  const ny = Math.max(0, Math.min(1, mouseWorld.y / height));
  const banner = `[DEBUG F9] ${zoneId.toUpperCase()} | Mouse nx=${nx.toFixed(3)}, ny=${ny.toFixed(3)} (${Math.round(mouseWorld.x)}, ${Math.round(mouseWorld.y)}) | Đỏ:Collider Vàng:CầuThang Tím:CheKhuất2.5D Xanh:Portal`;
  ctx.fillStyle = 'rgba(7, 14, 29, 0.88)';
  ctx.fillRect(16, camera.height - 68, Math.min(camera.width - 32, 820), 26);
  ctx.strokeStyle = '#38bdf8';
  ctx.strokeRect(16, camera.height - 68, Math.min(camera.width - 32, 820), 26);
  ctx.fillStyle = '#e0f2fe';
  ctx.fillText(banner, 24, camera.height - 51);
  ctx.restore();
}

export class PrologueCaveMap {
  constructor() {
    this.zoneId = 'ch1_goblin_cave';
    this.width = 1376;
    this.height = 768;

    this.bgImage = new Image();
    this.bgLoaded = false;
    this.bgImage.onload = () => {
      this.bgLoaded = true;
    };
    this.bgImage.src = './assets/maps/ch1_goblin_cave.png?v=13';

    this.goblinSprite = new Image();
    this.goblinLoaded = false;
    this.goblinSprite.onload = () => {
      this.goblinLoaded = true;
    };
    this.goblinSprite.src = './assets/sprites/goblin_warrior.png?v=13';

    this.spawnPoint = {
      x: Math.round(0.50 * this.width),
      y: Math.round(0.835 * this.height),
    };
    this.hiddenGatePos = {
      x: Math.round(0.50 * this.width),
      y: Math.round(0.22 * this.height),
    };
    this.playerNearGate = false;

    const toPx = (r) => ({
      x: Math.round(r.nx * this.width),
      y: Math.round(r.ny * this.height),
      w: Math.round(r.nw * this.width),
      h: Math.round(r.nh * this.height),
    });

    // Normalized (0.0 -> 1.0) 2.5D colliders: rock walls, props (crates, barrels, spikes), tunnel flank
    this.colliders = [
      { nx: 0.0, ny: 0.0, nw: 0.435, nh: 0.25 },
      { nx: 0.565, ny: 0.0, nw: 0.435, nh: 0.25 },
      { nx: 0.435, ny: 0.0, nw: 0.13, nh: 0.175 },
      { nx: 0.0, ny: 0.0, nw: 0.14, nh: 0.48 },
      { nx: 0.0, ny: 0.48, nw: 0.115, nh: 0.52 },
      { nx: 0.86, ny: 0.0, nw: 0.14, nh: 0.48 },
      { nx: 0.885, ny: 0.48, nw: 0.115, nh: 0.52 },
      { nx: 0.0, ny: 0.865, nw: 0.405, nh: 0.135 },
      { nx: 0.595, ny: 0.865, nw: 0.405, nh: 0.135 },
      { nx: 0.405, ny: 0.945, nw: 0.19, nh: 0.055 },
      // Cave interior props: upper crates/spikes & lower barrels
      { nx: 0.195, ny: 0.248, nw: 0.145, nh: 0.112 },
      { nx: 0.655, ny: 0.248, nw: 0.165, nh: 0.112 },
      { nx: 0.115, ny: 0.675, nw: 0.088, nh: 0.16 },
      { nx: 0.805, ny: 0.68, nw: 0.095, nh: 0.16 },
    ].map(toPx);

    this.stairZones = [{ nx: 0.44, ny: 0.19, nw: 0.12, nh: 0.09 }].map(toPx);
    this.foregroundZones = [];
    this.portals = [
      {
        ...toPx({ nx: 0.435, ny: 0.175, nw: 0.13, nh: 0.11 }),
        id: 'ch1_enter_corridor',
        targetScene: 'temple_corridor',
        requiresClear: true,
        label: '[E] Tiến sâu vào đường hầm bí mật',
        cx: Math.round(0.50 * this.width),
        cy: Math.round(0.225 * this.height),
      },
    ];

    // 4 measured wall torches on ch1_goblin_cave.png
    this.torches = [
      { x: Math.round(0.3532 * this.width), y: Math.round(0.192 * this.height), phase: 0.0, scale: 0.72 },
      { x: Math.round(0.6452 * this.width), y: Math.round(0.194 * this.height), phase: 0.7, scale: 0.72 },
      { x: Math.round(0.0988 * this.width), y: Math.round(0.542 * this.height), phase: 1.3, scale: 0.82 },
      { x: Math.round(0.9016 * this.width), y: Math.round(0.542 * this.height), phase: 1.9, scale: 0.82 },
    ];

    // 3 shallow cave floor puddles (animated ripples + water splash audio/FX)
    this.puddles = [
      { nx: 0.25, ny: 0.415, nw: 0.125, nh: 0.072 },
      { nx: 0.605, ny: 0.422, nw: 0.125, nh: 0.072 },
      { nx: 0.20, ny: 0.635, nw: 0.135, nh: 0.088 },
    ].map(toPx);

    this.enemies = [];
    this.reset();
  }

  reset() {
    this.playerNearGate = false;
    const spots = [
      { id: 'gob_1', nx: 0.365, ny: 0.56, facing: 1 },
      { id: 'gob_2', nx: 0.63, ny: 0.565, facing: -1 },
      { id: 'gob_3', nx: 0.50, ny: 0.47, facing: -1 },
      { id: 'gob_4', nx: 0.36, ny: 0.385, facing: 1 },
      { id: 'gob_5', nx: 0.64, ny: 0.39, facing: -1 },
      { id: 'gob_6', nx: 0.50, ny: 0.325, facing: 1 },
    ];
    this.enemies = spots.map((s, idx) => ({
      id: s.id,
      name: 'Goblin Hang Động',
      aggroRole: idx < 3 ? 'player_hunter' : 'flanker',
      x: Math.round(s.nx * this.width),
      y: Math.round(s.ny * this.height),
      hp: 64,
      prevHp: 64,
      maxHp: 64,
      radius: 15,
      drawHeight: 50,
      atkCd: 0.35 + (idx % 3) * 0.25,
      counterCd: 0,
      reactiveReady: true,
      facing: s.facing,
      walkTime: Math.random() * 2,
      hitFlash: 0,
      lungeTimer: 0,
      lungeX: 0,
      lungeY: 0,
      aiState: 'chase', // 'chase' | 'flank' | 'telegraph' | 'counter_slash' | 'backstep' | 'recover'
      aiTimer: 0,
      aimAngle: 0,
      slashHitApplied: false,
      isCounter: false,
      strafeDir: idx % 2 === 0 ? 1 : -1,
      deathPopped: false,
    }));
  }

  allGoblinsCleared() {
    return this.enemies.every((e) => e.hp <= 0);
  }

  isOnStairs(x, y) {
    for (const st of this.stairZones) {
      if (x >= st.x && x <= st.x + st.w && y >= st.y && y <= st.y + st.h) return true;
    }
    return false;
  }

  isNearWaterSplash(x, y) {
    for (const pz of this.puddles) {
      if (x >= pz.x && x <= pz.x + pz.w && y >= pz.y && y <= pz.y + pz.h) return true;
    }
    return false;
  }

  isNearHiddenGate(x, y) {
    const dx = x - this.hiddenGatePos.x;
    const dy = y - this.hiddenGatePos.y;
    return dx * dx + dy * dy <= 76 * 76;
  }

  resolveCollision(entity) {
    resolveColliderRects(entity, this.width, this.height, this.colliders);
  }

  updateEnemies(dt, player, vfx = null, allies = [], callbacks = {}) {
    this.playerNearGate = this.hiddenGatePos
      ? Math.hypot(player.x - this.hiddenGatePos.x, player.y - this.hiddenGatePos.y) <= 185
      : false;
    const targets = [player, ...allies];

    for (const e of this.enemies) {
      const wasHit = e.hp < e.prevHp;
      if (wasHit) {
        e.hitFlash = 0.08;
        e.prevHp = e.hp;
      }
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.lungeTimer > 0) e.lungeTimer = Math.max(0, e.lungeTimer - dt);

      if (e.hp <= 0) {
        if (!e.deathPopped) {
          e.deathPopped = true;
          callbacks.onDeath?.(e);
          vfx?.spawnGravityDebris(e.x, e.y - 8, ['#4d7c0f', '#84cc16', '#334155'], 12);
          vfx?.playFx('poof', e.x, e.y - 8, { scale: 0.9 });
        }
        continue;
      }
      if (e.atkCd > 0) e.atkCd = Math.max(0, e.atkCd - dt);
      if (e.counterCd > 0) e.counterCd = Math.max(0, e.counterCd - dt);

      const playerDist = Math.hypot(player.x - e.x, player.y - e.y);

      // Reactive Telegraphed Counter Slash when struck near Jin-Woo (not while Jin-Woo is stealthed)
      if (
        !player.isStealthed &&
        wasHit &&
        (e.aiState === 'chase' || e.aiState === 'flank') &&
        playerDist <= 145 &&
        e.counterCd <= 0 &&
        (e.reactiveReady || Math.random() < 0.65)
      ) {
        e.reactiveReady = false;
        e.aiState = 'telegraph';
        e.aiTimer = 0.35;
        e.isCounter = true;
        e.aimAngle = Math.atan2(player.y - e.y, player.x - e.x);
        e.slashHitApplied = false;
        e.counterCd = 1.6;
        e.facing = player.x >= e.x ? 1 : -1;
        vfx?.spawnPixelSparks(e.x, e.y - 16, '#ef4444', 5, 0.7);
        continue;
      }

      // Target split: 'player_hunter' Goblins prioritize Jin-Woo unless Jin-Woo is Stealthed!
      const visibleAllies = allies.filter((u) => !u.dead);
      let target = player.isStealthed ? null : player;
      let bestDist = player.isStealthed ? Infinity : playerDist;
      if (player.isStealthed) {
        for (const u of visibleAllies) {
          const d = Math.hypot(u.x - e.x, u.y - e.y);
          if (d < bestDist) {
            bestDist = d;
            target = u;
          }
        }
      } else if (e.aggroRole !== 'player_hunter') {
        for (const u of targets) {
          if (u === player && player.isStealthed) continue;
          const d = Math.hypot(u.x - e.x, u.y - e.y);
          if (d < bestDist) {
            bestDist = d;
            target = u;
          }
        }
      } else {
        for (const u of visibleAllies) {
          const d = Math.hypot(u.x - e.x, u.y - e.y);
          if (d < 34 && d < bestDist - 24) {
            bestDist = d;
            target = u;
          }
        }
      }

      if (!target) {
        // Player is stealthed and no visible allies exist -> confused wander
        if (e.aiState === 'telegraph') {
          e.aiState = 'chase';
          e.aiTimer = 0;
        }
        e.walkTime += dt * 0.45;
        continue;
      }

      const dx = target.x - e.x;
      const dy = target.y - e.y;

      if (e.aiState === 'chase') {
        if (Math.abs(dx) > 2) e.facing = dx >= 0 ? 1 : -1;
        if (bestDist <= 74 && e.atkCd <= 0) {
          e.aiState = 'telegraph';
          e.aiTimer = 0.35;
          e.isCounter = false;
          e.aimAngle = Math.atan2(dy, dx);
          e.slashHitApplied = false;
        } else if (bestDist > 74 && bestDist <= 170 && Math.random() < dt * 0.7) {
          e.aiState = 'flank';
          e.aiTimer = 0.62;
        } else if (bestDist < 480 && bestDist > 34) {
          const speed = e.aggroRole === 'player_hunter' ? 112 : 98;
          e.x += (dx / (bestDist || 1)) * speed * dt;
          this.resolveCollision(e);
          e.y += (dy / (bestDist || 1)) * speed * dt;
          this.resolveCollision(e);
          e.walkTime += dt;
        }
      } else if (e.aiState === 'flank') {
        if (Math.abs(dx) > 2) e.facing = dx >= 0 ? 1 : -1;
        e.aiTimer -= dt;
        const baseAng = Math.atan2(dy, dx);
        const flankAng = baseAng + e.strafeDir * 1.08;
        const speed = 114;
        e.x += Math.cos(flankAng) * speed * dt;
        this.resolveCollision(e);
        e.y += Math.sin(flankAng) * speed * dt;
        this.resolveCollision(e);
        e.walkTime += dt;
        if (bestDist <= 66 && e.atkCd <= 0) {
          e.aiState = 'telegraph';
          e.aiTimer = 0.35;
          e.isCounter = false;
          e.aimAngle = Math.atan2(dy, dx);
          e.slashHitApplied = false;
        } else if (e.aiTimer <= 0) {
          e.aiState = 'chase';
        }
      } else if (e.aiState === 'telegraph') {
        e.aiTimer -= dt;
        e.facing = Math.cos(e.aimAngle) >= 0 ? 1 : -1;
        if (e.aiTimer <= 0) {
          e.aiState = 'counter_slash';
          e.aiTimer = 0.18;
          e.slashHitApplied = false;
          vfx?.playFx('claw_swipe', e.x + Math.cos(e.aimAngle) * 26, e.y - 6, {
            angle: e.aimAngle,
            scale: 1.05,
          });
          vfx?.spawnGoblinSlash(e.x, e.y - 6, e.aimAngle);
        }
      } else if (e.aiState === 'counter_slash') {
        e.aiTimer -= dt;
        const lungeSpd = e.isCounter ? 345 : 310;
        const stepX = (Math.cos(e.aimAngle) * lungeSpd * dt) / 2;
        const stepY = (Math.sin(e.aimAngle) * lungeSpd * dt) / 2;
        for (let s = 0; s < 2; s++) {
          e.x += stepX;
          this.resolveCollision(e);
          e.y += stepY;
          this.resolveCollision(e);
        }

        if (!e.slashHitApplied) {
          const hitDist = Math.hypot(target.x - e.x, target.y - e.y);
          if (hitDist <= e.radius + (target.radius || 14) + 18) {
            e.slashHitApplied = true;
            if (target === player) {
              const dmg = e.isCounter ? 14 : 11;
              if (player.takeDamage(dmg, 1, false,e)) {
                player.applyKnockback(e.aimAngle, 22, this);
                vfx?.playFx('hit_spark', player.x, player.y - 8, { scale: 1.0 });
                vfx?.spawnFloatingText(player.x, player.y - 30, `-${player.lastDamageTaken}`, '#ef4444');
                callbacks.onPlayerHit?.(e, dmg);
              }
            } else {
              target.hp = Math.max(12, target.hp - 6);
              vfx?.spawnFloatingText(target.x, target.y - 28, '-6', '#ef4444');
            }
          }
        }

        if (e.aiTimer <= 0) {
          e.atkCd = 1.25;
          if (Math.random() < 0.52) {
            e.aiState = 'backstep';
            e.aiTimer = 0.22;
          } else {
            e.aiState = 'recover';
            e.aiTimer = 0.36;
          }
        }
      } else if (e.aiState === 'backstep') {
        e.aiTimer -= dt;
        const retreatSpd = 215;
        e.x -= Math.cos(e.aimAngle) * retreatSpd * dt;
        this.resolveCollision(e);
        e.y -= Math.sin(e.aimAngle) * retreatSpd * dt;
        this.resolveCollision(e);
        e.walkTime += dt;
        if (e.aiTimer <= 0) {
          e.strafeDir = -e.strafeDir;
          e.aiState = 'flank';
          e.aiTimer = 0.55;
        }
      } else if (e.aiState === 'recover') {
        e.aiTimer -= dt;
        if (e.aiTimer <= 0) {
          e.aiState = 'chase';
        }
      }
    }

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
          this.resolveCollision(alive[i]);
          this.resolveCollision(alive[j]);
        }
      }
    }
  }

  renderFloorTelegraphs(ctx, camera) {
    const blink = Math.floor(performance.now() / 75) % 2 === 0;
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    for (const e of this.enemies) {
      if (e.hp <= 0 || e.aiState !== 'telegraph') continue;
      const sx = Math.round(e.x - camera.x);
      const sy = Math.round(e.y - camera.y);
      const cosA = Math.cos(e.aimAngle);
      const sinA = Math.sin(e.aimAngle);
      const perpX = -sinA;
      const perpY = cosA;
      const laneLen = e.isCounter ? 76 : 66;

      ctx.save();
      for (let d = 14; d <= laneLen; d += 7) {
        const cx = sx + cosA * d;
        const cy = sy + sinA * d;
        const halfW = 6 + (d / laneLen) * 8;
        for (let lat = -halfW; lat <= halfW; lat += 6) {
          const px = Math.round((cx + perpX * lat) / 3) * 3;
          const py = Math.round((cy + perpY * lat) / 3) * 3;
          const isEdge = Math.abs(lat) >= halfW - 5 || d >= laneLen - 7;
          ctx.fillStyle = isEdge
            ? blink ? '#fecaca' : '#ef4444'
            : 'rgba(220, 38, 38, 0.36)';
          ctx.fillRect(px - 2, py - 2, 4, 4);
        }
      }
      ctx.restore();
    }
    ctx.imageSmoothingEnabled = prevSmooth;
  }

  renderFloor(ctx, camera, time, zoneCleared = false, vfx = null) {
    const ox = -Math.round(camera.x);
    const oy = -Math.round(camera.y);
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    if (this.bgLoaded && this.bgImage.naturalWidth > 0) {
      ctx.drawImage(this.bgImage, ox, oy, this.width, this.height);
    } else {
      ctx.fillStyle = '#090c12';
      ctx.fillRect(0, 0, camera.width, camera.height);
    }

    // Subtle puddle water light ripples (3 puddles)
    ctx.save();
    for (let i = 0; i < this.puddles.length; i++) {
      const pz = this.puddles[i];
      for (let s = 0; s < 3; s++) {
        const prog = (time * (0.24 + s * 0.07) + i * 0.31 + s * 0.25) % 1;
        const sx = Math.round(ox + pz.x + 16 + prog * Math.max(18, pz.w - 36));
        const sy = Math.round(oy + pz.y + pz.h * (0.3 + s * 0.22));
        ctx.fillStyle = s % 2 === 0 ? 'rgba(186, 230, 253, 0.32)' : 'rgba(125, 211, 252, 0.24)';
        ctx.fillRect(sx, sy, 8 + (s % 2) * 4, 2);
      }
    }
    ctx.restore();

    // Flickering wall torches (fire/torch FX + warm radial light pool)
    for (const tc of this.torches) {
      const tx = ox + tc.x;
      const ty = oy + tc.y;
      const flicker = 0.8 + Math.sin(time * 9.5 + tc.phase * 3.1) * 0.16;
      const glow = ctx.createRadialGradient(tx, ty - 6, 4, tx, ty - 6, 86);
      glow.addColorStop(0, `rgba(251, 146, 60, ${0.26 * flicker})`);
      glow.addColorStop(0.55, `rgba(234, 88, 12, ${0.1 * flicker})`);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(tx, ty - 6, 86, 0, Math.PI * 2);
      ctx.fill();
      if (vfx?.drawWallTorch) {
        vfx.drawWallTorch(ctx, camera, tc.x, tc.y + 8, time + tc.phase, tc.scale);
      }
    }

    // Secret top tunnel beckoning shimmer once Goblin clear & debate ends
    if (zoneCleared) {
      const gx = ox + this.hiddenGatePos.x;
      const gy = oy + this.hiddenGatePos.y;
      const pulse = 0.6 + Math.sin(time * 4.5) * 0.25;
      const seamGlow = ctx.createRadialGradient(gx, gy, 6, gx, gy, 72);
      seamGlow.addColorStop(0, `rgba(56, 189, 248, ${0.42 * pulse})`);
      seamGlow.addColorStop(0.55, `rgba(139, 92, 246, ${0.22 * pulse})`);
      seamGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = seamGlow;
      ctx.beginPath();
      ctx.arc(gx, gy, 72, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.imageSmoothingEnabled = prevSmooth;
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
          const shakeX = e.aiState === 'telegraph' ? (Math.random() - 0.5) * 4 : 0;
          const sx = Math.round(e.x + lx + shakeX - camera.x);
          const sy = Math.round(e.y + ly - camera.y);
          const prevSmooth = ctx.imageSmoothingEnabled;
          ctx.imageSmoothingEnabled = false;

          ctx.fillStyle = 'rgba(0,0,0,0.48)';
          ctx.beginPath();
          ctx.ellipse(sx, sy + 12, 14, 5, 0, 0, Math.PI * 2);
          ctx.fill();

          if (this.goblinLoaded && this.goblinSprite.naturalHeight > 0) {
            const drawH = e.drawHeight;
            const drawW = Math.round(drawH * (this.goblinSprite.naturalWidth / this.goblinSprite.naturalHeight));
            ctx.save();
            ctx.translate(sx, sy - 10 + e.drawHeight/2);
            ctx.rotate(e.aiState==='telegraph'?0:e.facing*.06);
            ctx.scale(e.facing,1+.015*Math.sin(e.walkTime*11));
            ctx.translate(0,-e.drawHeight/2);
            if (e.hitFlash > 0) ctx.filter = 'brightness(0) invert(1)';
            ctx.drawImage(this.goblinSprite, -drawW / 2, -drawH / 2, drawW, drawH);
            ctx.restore();

            if (e.aiState === 'telegraph') {
              ctx.fillStyle = 'rgba(239, 68, 68, 0.34)';
              ctx.beginPath();
              ctx.arc(sx, sy - 10, 20, 0, Math.PI * 2);
              ctx.fill();
              ctx.font = 'bold 13px "Consolas", monospace';
              ctx.textAlign = 'center';
              ctx.fillStyle = '#090d16';
              ctx.fillText('!', sx + 1, sy - 44);
              ctx.fillStyle = e.isCounter ? '#fde047' : '#ef4444';
              ctx.fillText('!', sx, sy - 45);
            } else if (e.hitFlash > 0) {
              ctx.fillStyle = 'rgba(255, 120, 120, 0.42)';
              ctx.beginPath();
              ctx.arc(sx, sy - 10, 18, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Crisp HP bar above Goblin
          ctx.fillStyle = '#090d16';
          ctx.fillRect(sx - 18, sy - 40, 36, 5);
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(sx - 17, sy - 39, Math.round(34 * Math.max(0, e.hp / e.maxHp)), 3);

          ctx.imageSmoothingEnabled = prevSmooth;
        },
      });
    }
    return items;
  }

  renderPortalLabels(ctx, camera, time = 0, zoneCleared = false) {
    if (!zoneCleared || !this.portals?.length) return;
    const ox = -Math.round(camera.x);
    const oy = -Math.round(camera.y);
    for (const p of this.portals) {
      const px = ox + p.cx;
      const py = oy + p.cy;
      const bob = Math.round(Math.sin(time * 5.2) * 3);
      ctx.save();
      ctx.font = 'bold 11.5px "Segoe UI", sans-serif';
      const tw = Math.ceil(ctx.measureText(p.label).width);
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(5, 11, 24, 0.88)';
      ctx.fillRect(px - Math.round(tw / 2) - 8, py - 42 + bob, tw + 16, 18);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px - Math.round(tw / 2) - 8, py - 42 + bob, tw + 16, 18);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText(p.label, px, py - 29 + bob);
      ctx.restore();
    }
  }

  renderLighting(ctx, camera, player) {
    const px = player.x - camera.x;
    const py = player.y - camera.y;
    const grad = ctx.createRadialGradient(px, py, 200, px, py, 640);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(3,5,12,0.44)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, camera.width, camera.height);
  }

  renderDebugOverlay(ctx, camera, mouseWorld = { x: 0, y: 0 }) {
    renderZoneDebugOverlay(
      ctx,
      camera,
      this.zoneId,
      this.width,
      this.height,
      {
        colliders: this.colliders,
        stairZones: this.stairZones,
        foregroundZones: this.foregroundZones,
        portals: this.portals,
      },
      mouseWorld
    );
  }
}

export class TempleCorridorMap {
  constructor() {
    this.zoneId = 'ch1_temple_corridor';
    this.width = 1376;
    this.height = 768;

    this.bgImage = new Image();
    this.bgLoaded = false;
    this.bgImage.onload = () => {
      this.bgLoaded = true;
    };
    this.bgImage.src = './assets/maps/ch1_temple_corridor.png?v=13';

    this.spawnPoint = {
      x: Math.round(0.50 * this.width),
      y: Math.round(0.815 * this.height),
    };
    this.doorInteractPos = {
      x: Math.round(0.50 * this.width),
      y: Math.round(0.355 * this.height),
    };

    const toPx = (r) => ({
      x: Math.round(r.nx * this.width),
      y: Math.round(r.ny * this.height),
      w: Math.round(r.nw * this.width),
      h: Math.round(r.nh * this.height),
    });

    // Normalized (0.0 -> 1.0) 2.5D colliders: stepped inner stone walls, giant pillars, stone door, 8 pedestal bases
    this.colliders = [
      // Left corridor inner walls (blocking outer staircases & alcoves cleanly along perspective edge)
      { nx: 0.0, ny: 0.0, nw: 0.355, nh: 0.36 },
      { nx: 0.0, ny: 0.36, nw: 0.332, nh: 0.21 },
      { nx: 0.0, ny: 0.57, nw: 0.308, nh: 0.19 },
      { nx: 0.0, ny: 0.76, nw: 0.285, nh: 0.24 },
      // Right corridor inner walls
      { nx: 0.645, ny: 0.0, nw: 0.355, nh: 0.36 },
      { nx: 0.668, ny: 0.36, nw: 0.332, nh: 0.21 },
      { nx: 0.692, ny: 0.57, nw: 0.308, nh: 0.19 },
      { nx: 0.715, ny: 0.76, nw: 0.285, nh: 0.24 },
      // 2 giant stone pillars flanking Cartenon Temple door
      { nx: 0.355, ny: 0.0, nw: 0.062, nh: 0.355 },
      { nx: 0.583, ny: 0.0, nw: 0.062, nh: 0.355 },
      // Closed giant stone Cartenon door (stops player right on top of the stairs)
      { nx: 0.415, ny: 0.0, nw: 0.17, nh: 0.292 },
      // Bottom corridor boundary
      { nx: 0.0, ny: 0.945, nw: 1.0, nh: 0.055 },
      // 8 stone candle pedestal bases (4 left, 4 right)
      { nx: 0.350, ny: 0.368, nw: 0.032, nh: 0.044 },
      { nx: 0.335, ny: 0.510, nw: 0.034, nh: 0.046 },
      { nx: 0.313, ny: 0.654, nw: 0.036, nh: 0.048 },
      { nx: 0.284, ny: 0.818, nw: 0.038, nh: 0.050 },
      { nx: 0.618, ny: 0.368, nw: 0.032, nh: 0.044 },
      { nx: 0.631, ny: 0.510, nw: 0.034, nh: 0.046 },
      { nx: 0.651, ny: 0.654, nw: 0.036, nh: 0.048 },
      { nx: 0.678, ny: 0.818, nw: 0.038, nh: 0.050 },
    ].map(toPx);

    this.stairZones = [{ nx: 0.418, ny: 0.292, nw: 0.164, nh: 0.095 }].map(toPx);
    this.foregroundZones = [];
    this.portals = [
      {
        ...toPx({ nx: 0.422, ny: 0.292, nw: 0.156, nh: 0.095 }),
        id: 'ch1_enter_cartenon',
        targetScene: 'double_dungeon',
        requiresClear: false,
        label: '[E] Đẩy mở cánh cửa Đền Cartenon',
        cx: Math.round(0.50 * this.width),
        cy: Math.round(0.325 * this.height),
      },
    ];

    // 8 fire/candle (#015) flames ordered bottom (pairIndex 0) -> top (pairIndex 3)
    this.candles = [
      { pairIndex: 3, x: Math.round(0.3660 * this.width), y: Math.round(0.3739 * this.height), phase: 0.0, scale: 0.78 },
      { pairIndex: 2, x: Math.round(0.3519 * this.width), y: Math.round(0.5150 * this.height), phase: 0.6, scale: 0.84 },
      { pairIndex: 1, x: Math.round(0.3310 * this.width), y: Math.round(0.6582 * this.height), phase: 1.2, scale: 0.90 },
      { pairIndex: 0, x: Math.round(0.3024 * this.width), y: Math.round(0.8229 * this.height), phase: 1.8, scale: 0.96 },
      { pairIndex: 3, x: Math.round(0.6340 * this.width), y: Math.round(0.3739 * this.height), phase: 0.3, scale: 0.78 },
      { pairIndex: 2, x: Math.round(0.6481 * this.width), y: Math.round(0.5150 * this.height), phase: 0.9, scale: 0.84 },
      { pairIndex: 1, x: Math.round(0.6690 * this.width), y: Math.round(0.6582 * this.height), phase: 1.5, scale: 0.90 },
      { pairIndex: 0, x: Math.round(0.6976 * this.width), y: Math.round(0.8229 * this.height), phase: 2.1, scale: 0.96 },
    ];

    // 6 wall torch brackets ordered bottom (pairIndex 0) -> top (pairIndex 3)
    this.wallTorches = [
      { pairIndex: 3, x: Math.round(0.3433 * this.width), y: Math.round(0.382 * this.height), phase: 0.2, scale: 0.72 },
      { pairIndex: 3, x: Math.round(0.6567 * this.width), y: Math.round(0.382 * this.height), phase: 0.8, scale: 0.72 },
      { pairIndex: 2, x: Math.round(0.3169 * this.width), y: Math.round(0.576 * this.height), phase: 1.4, scale: 0.80 },
      { pairIndex: 2, x: Math.round(0.6831 * this.width), y: Math.round(0.576 * this.height), phase: 2.0, scale: 0.80 },
      { pairIndex: 0, x: Math.round(0.2875 * this.width), y: Math.round(0.758 * this.height), phase: 2.5, scale: 0.86 },
      { pairIndex: 0, x: Math.round(0.7125 * this.width), y: Math.round(0.758 * this.height), phase: 3.1, scale: 0.86 },
    ];

    // Offscreen lighting canvas for destination-out vision cones & domino ignition
    this.lightCanvas = document.createElement('canvas');
    this.lightCtx = this.lightCanvas.getContext('2d');

    // Drifting warm ember motes along the sacred corridor
    this.embers = Array.from({ length: 28 }, (_, i) => ({
      x: Math.round((0.30 + ((i * 37) % 40) * 0.01) * this.width),
      y: Math.round(((i * 53) % 100) * 0.01 * this.height),
      vy: -(14 + (i % 4) * 6),
      vx: ((i % 3) - 1) * 7,
      phase: i * 0.75,
      size: i % 3 === 0 ? 3 : 2,
    }));

    this.reset();
  }

  reset() {
    this.ignitionStage = 'dark'; // 'dark' | 'igniting' | 'lit'
    this.ignitionTimer = 0;
    this.litPairs = 0;
    this.darknessAlpha = 0.94;
    this.pairGlow = [0, 0, 0, 0];
    this.pairFlash = [0, 0, 0, 0];
  }

  startDominoIgnition() {
    if (this.ignitionStage !== 'dark') return;
    this.ignitionStage = 'igniting';
    this.ignitionTimer = 0;
    this.litPairs = 0;
  }

  update(dt, callbacks = {}) {
    if (this.litPairs > 0) {
      for (const em of this.embers) {
        em.phase += dt * 2.6;
        em.x += (em.vx + Math.sin(em.phase) * 6) * dt;
        em.y += em.vy * dt;
        if (em.y < 40) {
          em.y = this.height - 20;
          em.x = Math.round((0.30 + Math.random() * 0.40) * this.width);
        }
      }
    }

    if (this.ignitionStage === 'igniting') {
      this.ignitionTimer += dt;
      const ignitionTimes = [0.0, 0.22, 0.44, 0.66];
      while (this.litPairs < 4 && this.ignitionTimer >= ignitionTimes[this.litPairs]) {
        const pairIdx = this.litPairs;
        this.litPairs += 1;
        this.pairFlash[pairIdx] = 0.34;
        const pairLights = [
          ...this.candles.filter((c) => c.pairIndex === pairIdx),
          ...this.wallTorches.filter((wt) => wt.pairIndex === pairIdx),
        ];
        callbacks.onPairLit?.(pairIdx, pairLights);
      }

      for (let i = 0; i < 4; i++) {
        if (i < this.litPairs) {
          this.pairGlow[i] = Math.min(1, this.pairGlow[i] + dt * 4.2);
        }
        if (this.pairFlash[i] > 0) {
          this.pairFlash[i] = Math.max(0, this.pairFlash[i] - dt * 1.1);
        }
      }

      if (this.litPairs >= 4) {
        this.darknessAlpha = Math.max(0.32, this.darknessAlpha - dt * 1.35);
      }

      if (this.ignitionTimer >= 1.2 && this.litPairs >= 4) {
        this.ignitionStage = 'lit';
        this.darknessAlpha = 0.32;
        this.pairGlow = [1, 1, 1, 1];
        callbacks.onAllLit?.();
      }
    } else if (this.ignitionStage === 'lit') {
      this.darknessAlpha = 0.32;
      for (let i = 0; i < 4; i++) {
        this.pairGlow[i] = 1;
        if (this.pairFlash[i] > 0) {
          this.pairFlash[i] = Math.max(0, this.pairFlash[i] - dt * 1.1);
        }
      }
    }
  }

  isOnStairs(x, y) {
    for (const st of this.stairZones) {
      if (x >= st.x && x <= st.x + st.w && y >= st.y && y <= st.y + st.h) return true;
    }
    return false;
  }

  isNearTempleDoor(x, y) {
    const dx = x - this.doorInteractPos.x;
    const dy = y - this.doorInteractPos.y;
    return dx * dx + dy * dy <= 95 * 95;
  }

  resolveCollision(entity) {
    resolveColliderRects(entity, this.width, this.height, this.colliders);
  }

  renderFloor(ctx, camera, time, _zoneCleared = true, vfx = null) {
    const ox = -Math.round(camera.x);
    const oy = -Math.round(camera.y);
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    if (this.bgLoaded && this.bgImage.naturalWidth > 0) {
      ctx.drawImage(this.bgImage, ox, oy, this.width, this.height);
    } else {
      ctx.fillStyle = '#0c101a';
      ctx.fillRect(0, 0, camera.width, camera.height);
    }

    // Warm orange-gold radial glow pools ONLY for ignited candles + wall torches
    for (const c of this.candles) {
      if (c.pairIndex >= this.litPairs) continue;
      const gAmt = this.pairGlow[c.pairIndex] ?? 1;
      const fAmt = this.pairFlash[c.pairIndex] ?? 0;
      const cx = ox + c.x;
      const cy = oy + c.y - 6;
      const flicker = 0.85 + Math.sin(time * 8 + c.phase * 2.7) * 0.15;
      const r = (56 + fAmt * 95) * c.scale * Math.max(0.35, gAmt);
      const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
      glow.addColorStop(0, `rgba(255, 206, 98, ${Math.min(0.65, (0.3 + fAmt * 0.85) * flicker * gAmt)})`);
      glow.addColorStop(0.6, `rgba(249, 115, 22, ${(0.12 + fAmt * 0.35) * flicker * gAmt})`);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const wt of this.wallTorches) {
      if (wt.pairIndex >= this.litPairs) continue;
      const gAmt = this.pairGlow[wt.pairIndex] ?? 1;
      const fAmt = this.pairFlash[wt.pairIndex] ?? 0;
      const tx = ox + wt.x;
      const ty = oy + wt.y;
      const flicker = 0.8 + Math.sin(time * 10 + wt.phase * 3.1) * 0.18;
      const r = (78 + fAmt * 115) * wt.scale * Math.max(0.35, gAmt);
      const glow = ctx.createRadialGradient(tx, ty - 8, 4, tx, ty - 8, r);
      glow.addColorStop(0, `rgba(251, 146, 60, ${Math.min(0.7, (0.34 + fAmt * 0.9) * flicker * gAmt)})`);
      glow.addColorStop(0.55, `rgba(220, 38, 38, ${(0.14 + fAmt * 0.35) * flicker * gAmt})`);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(tx, ty - 8, r, 0, Math.PI * 2);
      ctx.fill();
      if (vfx?.drawWallTorch) {
        vfx.drawWallTorch(ctx, camera, wt.x, wt.y + 8, time + wt.phase, wt.scale);
      }
    }

    // Subtle sacred blue-gold seam glow under Cartenon Temple doors once pair 4 ignites
    if (this.litPairs >= 4) {
      const dx = ox + 0.50 * this.width;
      const dy = oy + 0.275 * this.height;
      const seamPulse = (0.55 + Math.sin(time * 3.2) * 0.25) * (this.pairGlow[3] ?? 1);
      const seam = ctx.createRadialGradient(dx, dy, 6, dx, dy, 92);
      seam.addColorStop(0, `rgba(96, 165, 250, ${0.32 * seamPulse})`);
      seam.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = seam;
      ctx.beginPath();
      ctx.arc(dx, dy, 92, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.imageSmoothingEnabled = prevSmooth;
  }

  getYSortRenderables(_eyeGlow = 0, _cleared = true, vfx = null, time = 0) {
    if (!vfx?.drawCandle || this.litPairs <= 0) return [];
    return this.candles
      .filter((c) => c.pairIndex < this.litPairs)
      .map((c) => ({
        baseY: c.y + 12,
        draw: (ctx, camera, tNow = time) => {
          vfx.drawCandle(ctx, camera, c.x, c.y, tNow + c.phase, c.scale);
        },
      }));
  }

  renderPortalLabels(ctx, camera, time = 0) {
    if (this.ignitionStage !== 'lit' || !this.portals?.length) return;
    const ox = -Math.round(camera.x);
    const oy = -Math.round(camera.y);
    for (const p of this.portals) {
      const px = ox + p.cx;
      const py = oy + p.cy;
      const bob = Math.round(Math.sin(time * 4.8) * 3);
      ctx.save();
      ctx.font = 'bold 11.5px "Segoe UI", sans-serif';
      const tw = Math.ceil(ctx.measureText(p.label).width);
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(5, 11, 24, 0.88)';
      ctx.fillRect(px - Math.round(tw / 2) - 8, py - 46 + bob, tw + 16, 18);
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.78)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px - Math.round(tw / 2) - 8, py - 46 + bob, tw + 16, 18);
      ctx.fillStyle = '#e9d5ff';
      ctx.fillText(p.label, px, py - 33 + bob);
      ctx.restore();
    }
  }

  renderLighting(ctx, camera, player, allies = []) {
    const ox = -Math.round(camera.x);
    const oy = -Math.round(camera.y);
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    const w = Math.max(1, camera.width);
    const h = Math.max(1, camera.height);
    if (this.lightCanvas.width !== w || this.lightCanvas.height !== h) {
      this.lightCanvas.width = w;
      this.lightCanvas.height = h;
    }

    const lctx = this.lightCtx;
    lctx.save();
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, w, h);
    lctx.fillStyle = `rgba(3, 5, 12, ${this.darknessAlpha.toFixed(3)})`;
    lctx.fillRect(0, 0, w, h);

    // Punch out player/ally dim vision cones & domino torch/candle light pools
    lctx.globalCompositeOperation = 'destination-out';
    const punchLight = (lx, ly, r, strength = 0.96) => {
      if (r <= 2) return;
      const grad = lctx.createRadialGradient(lx, ly, r * 0.14, lx, ly, r);
      grad.addColorStop(0, `rgba(0, 0, 0, ${strength})`);
      grad.addColorStop(0.55, `rgba(0, 0, 0, ${(strength * 0.58).toFixed(2)})`);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      lctx.fillStyle = grad;
      lctx.beginPath();
      lctx.arc(lx, ly, r, 0, Math.PI * 2);
      lctx.fill();
    };

    // Small dim halo around Sung Jin-Woo + very weak halos around party behind him
    punchLight(player.x - camera.x, player.y - camera.y - 6, 114, 0.95);
    for (const a of allies) {
      punchLight(a.x - camera.x, a.y - camera.y - 6, 56, 0.58);
    }

    const timeNow = performance.now() * 0.001;
    for (const c of this.candles) {
      if (c.pairIndex >= this.litPairs) continue;
      const gAmt = this.pairGlow[c.pairIndex] ?? 1;
      const fAmt = this.pairFlash[c.pairIndex] ?? 0;
      const wave = 1 + Math.sin(timeNow * 7 + c.phase * 2.5) * 0.06;
      punchLight(ox + c.x, oy + c.y - 12, (132 + fAmt * 110) * c.scale * gAmt * wave, 0.98);
    }

    for (const wt of this.wallTorches) {
      if (wt.pairIndex >= this.litPairs) continue;
      const gAmt = this.pairGlow[wt.pairIndex] ?? 1;
      const fAmt = this.pairFlash[wt.pairIndex] ?? 0;
      const wave = 1 + Math.sin(timeNow * 9 + wt.phase * 3.0) * 0.07;
      punchLight(ox + wt.x, oy + wt.y - 12, (168 + fAmt * 125) * wt.scale * gAmt * wave, 0.98);
    }

    if (this.litPairs >= 4) {
      const revealG = this.pairGlow[3] ?? 1;
      punchLight(ox + 0.50 * this.width, oy + 0.22 * this.height, 265 * revealG, 0.92);
    }
    lctx.restore();

    ctx.drawImage(this.lightCanvas, 0, 0);

    // Warm ignition burst overlay + floating embers once torches ignite
    if (this.litPairs > 0) {
      ctx.save();
      for (let idx = 0; idx < 4; idx++) {
        const fAmt = this.pairFlash[idx];
        if (fAmt <= 0.01) continue;
        for (const item of [...this.candles, ...this.wallTorches]) {
          if (item.pairIndex !== idx) continue;
          const ix = ox + item.x;
          const iy = oy + item.y - 10;
          const flareR = 72 * fAmt + 22;
          const flareGrad = ctx.createRadialGradient(ix, iy, 2, ix, iy, flareR);
          flareGrad.addColorStop(0, `rgba(255, 237, 160, ${(fAmt * 0.85).toFixed(2)})`);
          flareGrad.addColorStop(0.5, `rgba(251, 146, 60, ${(fAmt * 0.42).toFixed(2)})`);
          flareGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = flareGrad;
          ctx.beginPath();
          ctx.arc(ix, iy, flareR, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      for (const em of this.embers) {
        const alpha = 0.25 + 0.45 * (0.5 + Math.sin(em.phase) * 0.5);
        ctx.fillStyle = `rgba(253, 186, 116, ${alpha.toFixed(2)})`;
        ctx.fillRect(Math.round(ox + em.x), Math.round(oy + em.y), em.size, em.size);
      }
      ctx.restore();
    }

    ctx.imageSmoothingEnabled = prevSmooth;
  }

  renderDebugOverlay(ctx, camera, mouseWorld = { x: 0, y: 0 }) {
    renderZoneDebugOverlay(
      ctx,
      camera,
      this.zoneId,
      this.width,
      this.height,
      {
        colliders: this.colliders,
        stairZones: this.stairZones,
        foregroundZones: this.foregroundZones,
        portals: this.portals,
      },
      mouseWorld
    );
  }
}

/**
 * Scene 1: Family Hospital Room (Mother on bed + Sister Sung Jin-Ah + Door to street).
 */
export class FamilyHospitalRoomMap {
  constructor(jinAh) {
    this.width = 760;
    this.height = 540;
    this.topWallH = 92;
    this.sideWall = 36;
    this.bottomWall = 34;

    this.spawnPoint = { x: 246, y: 225 };
    this.bedPos = { x: 148, y: 175 };
    this.sister = { ...jinAh, x: 256, y: 176, radius: 18 };
    this.exitDoor = { x: 610, y: 492, w: 84, h: 24 };

    this.bedSprite = new Image();
    this.bedLoaded = false;
    this.bedSprite.onload = () => {
      this.bedLoaded = true;
    };
    this.bedSprite.src = './assets/sprites/mother_bed.png';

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

    // Glowing arcane/portal Instant Dungeon gate outside Hospital south iron gate
    if (this.portalActive) {
      const px = Math.round(ox + this.exitDoor.x);
      const py = Math.round(oy + this.exitDoor.y - 24);
      if (vfx?.drawPortal) {
        vfx.drawPortal(ctx, camera, this.exitDoor.x, this.exitDoor.y - 4, time, 'blue', 1.35);
      }
      ctx.save();
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      const label = 'CỔNG XANH — GA HAPJEONG';
      const tw = Math.ceil(ctx.measureText(label).width);
      ctx.fillStyle = 'rgba(5, 11, 24, 0.85)';
      ctx.fillRect(px - Math.round(tw / 2) - 8, py - 58, tw + 16, 18);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText(label, px, py - 45);
      ctx.restore();
    }

    ctx.imageSmoothingEnabled = prevSmooth;
  }

  getYSortRenderables(_eye, _cleared, _vfx, _time, player) {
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

    items.push(jinAhRenderable(this.sister, player));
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

    // Glowing arcane/portal Instant Dungeon gate outside Hospital south iron gate
    if (this.portalActive) {
      const px = Math.round(ox + this.exitDoor.x);
      const py = Math.round(oy + this.exitDoor.y - 24);
      if (vfx?.drawPortal) {
        vfx.drawPortal(ctx, camera, this.exitDoor.x, this.exitDoor.y - 4, time, 'blue', 1.35);
      }
      ctx.save();
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      const label = 'CỔNG XANH — GA HAPJEONG';
      const tw = Math.ceil(ctx.measureText(label).width);
      ctx.fillStyle = 'rgba(5, 11, 24, 0.85)';
      ctx.fillRect(px - Math.round(tw / 2) - 8, py - 58, tw + 16, 18);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText(label, px, py - 45);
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

  renderFloor(ctx, camera, time, zoneCleared = false, vfx = null) {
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

    ctx.imageSmoothingEnabled = prevSmooth;
  }

  getYSortRenderables(_eyeGlow = 0, zoneCleared = false, vfx = null, time = 0) {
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

    for (const p of this.portals) {
      if (p.requiresBossClear && !zoneCleared) continue;
      if (p.activeOnBossDefeat && !zoneCleared) continue;
      const isGreenExit = Boolean(p.activeOnBossDefeat);
      items.push({
        baseY: p.cy + 10,
        draw: (ctx, camera, tNow = time) => {
          if (vfx?.drawPortal) {
            vfx.drawPortal(
              ctx,
              camera,
              p.cx,
              p.cy + 16,
              tNow,
              isGreenExit ? 'green' : 'blue',
              isGreenExit ? 1.25 : 1.05
            );
          }
        },
      });
    }
    return items;
  }

  renderPortalLabels(ctx, camera, _time = 0, zoneCleared = false) {
    if (!this.portals?.length) return;
    const ox = -Math.round(camera.x);
    const oy = -Math.round(camera.y);
    for (const p of this.portals) {
      if (p.requiresBossClear && !zoneCleared) continue;
      if (p.activeOnBossDefeat && !zoneCleared) continue;

      const px = ox + p.cx;
      const ly = Math.max(26, oy + p.cy - 33);
      const isGreenExit = Boolean(p.activeOnBossDefeat);
      ctx.save();
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      const tw = Math.ceil(ctx.measureText(p.label).width);
      ctx.fillStyle = 'rgba(5, 11, 24, 0.85)';
      ctx.fillRect(px - Math.round(tw / 2) - 8, ly - 13, tw + 16, 18);
      ctx.textAlign = 'center';
      ctx.fillStyle = isGreenExit ? '#6ee7b7' : '#7dd3fc';
      ctx.fillText(p.label, px, ly);
      ctx.restore();
    }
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
    this.drawHeight = options.drawHeight || null;
    this.beamTheme = options.beamTheme || 'cyan';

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
      const isPurple = this.beamTheme === 'purple';
      const pulse = 0.65 + Math.sin(time * 5.2) * 0.3;
      const steps = 16;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2 + time * 1.4;
        const rx = Math.round((sx + Math.cos(a) * 20) / 3) * 3;
        const ry = Math.round((sy + Math.sin(a) * 9) / 3) * 3;
        ctx.fillStyle = isPurple
          ? i % 2 === 0 ? `rgba(168, 85, 247, ${0.85 * pulse})` : `rgba(56, 189, 248, ${0.75 * pulse})`
          : i % 2 === 0 ? `rgba(45, 212, 191, ${0.85 * pulse})` : `rgba(56, 189, 248, ${0.75 * pulse})`;
        ctx.fillRect(rx - 1, ry - 1, 3, 3);
      }

      // Slim vertical loot beam
      ctx.save();
      ctx.globalAlpha = 0.22 * pulse;
      ctx.fillStyle = isPurple ? '#9333ea' : '#06b6d4';
      ctx.fillRect(sx - 10, sy - 210, 20, 210);
      ctx.globalAlpha = 0.42 * pulse;
      ctx.fillStyle = isPurple ? '#c084fc' : '#2dd4bf';
      ctx.fillRect(sx - 4, sy - 210, 8, 210);
      ctx.globalAlpha = 0.72 * pulse;
      ctx.fillStyle = isPurple ? '#f3e8ff' : '#ccfbf1';
      ctx.fillRect(sx - 1, sy - 210, 2, 210);
      ctx.restore();
    }

    // Crisp weapon / rune stone sprite
    if (this.spriteLoaded && this.sprite.naturalWidth > 0) {
      let drawW = 50;
      let drawH = Math.max(12, Math.round(drawW * (this.sprite.naturalHeight / this.sprite.naturalWidth)));
      if (this.drawHeight) {
        drawH = this.drawHeight;
        drawW = Math.max(12, Math.round(drawH * (this.sprite.naturalWidth / this.sprite.naturalHeight)));
      }
      ctx.save();
      ctx.translate(sx, itemY);
      ctx.rotate(this.drawHeight ? Math.sin(time * 2.5) * 0.08 : -0.18);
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

/**
 * Chapter 4 — 4 Seamless 2.5D Maps using normalized (0.0 -> 1.0) coordinates:
 * - 'apartment': assets/maps/jinwoo_apartment.png (Jin-Ah NPC, dining & call flow)
 * - 'construction_site': assets/maps/construction_site_gate.png (2.5D obstacles + C-Rank Gate swirl)
 * - 'crystal_cave_tunnel': assets/maps/crystal_cave_tunnel.png (30% pillar bases + 70% 2.5D occlusion + crystal glow)
 * - 'spider_boss_room': assets/maps/spider_boss_room.png (Dynamic entrance boulder blockage + C-Rank Exit Gate)
 */
export class Chapter4Map {
  constructor(mapId = 'apartment', jinAh) {
    this.mapId = mapId;
    this.zoneId = `c4_${mapId}`;
    this.width = 1376;
    this.height = 768;

    const FILE_MAP = {
      apartment: 'jinwoo_apartment.png',
      construction_site: 'construction_site_gate.png',
      crystal_cave_tunnel: 'crystal_cave_tunnel.png',
      spider_boss_room: 'spider_boss_room.png',
    };
    this.bgImage = new Image();
    this.bgLoaded = false;
    this.bgImage.onload = () => {
      this.bgLoaded = true;
    };
    this.bgImage.src = `./assets/maps/${FILE_MAP[mapId] || 'jinwoo_apartment.png'}?v=4`;

    this.entranceBlocked = false;
    this.entranceBlockedCollider = null;

    this.caveInSprite = null;
    this.caveInLoaded = false;
    if (mapId === 'spider_boss_room') {
      this.caveInSprite = new Image();
      this.caveInSprite.onload = () => {
        this.caveInLoaded = true;
      };
      this.caveInSprite.src = './assets/sprites/cave_in_rocks.png?v=4';
    }

    this.jinAhNpc = mapId === 'apartment' ? {
      ...jinAh,
      x: Math.round(this.width * 0.332),
      y: Math.round(this.height * 0.535),
      radius: 16,
    } : null;

    // The clear strip between the kitchen wall and the dining cushion.
    if (this.jinAhNpc) {
      this.homeTalkPoint = { x: this.jinAhNpc.x + 50, y: this.jinAhNpc.y };
    }

    // C-Rank Gate pixel vortex particles for construction_site
    this.sunsetMotes = Array.from({ length: 24 }, (_, i) => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      vx: 10 + (i % 3) * 8,
      vy: 6 + (i % 4) * 5,
      size: i % 3 === 0 ? 3 : 2,
    }));
    this.sunsetPuddleZones =
      mapId === 'construction_site'
        ? [
            this._toPxRect({ nx: 0.355, ny: 0.517, nw: 0.295, nh: 0.095 }),
            this._toPxRect({ nx: 0.405, ny: 0.655, nw: 0.135, nh: 0.078 }),
          ]
        : [];
    this.rockDustMotes = Array.from({ length: 16 }, (_, i) => ({
      x: (i - 8) * 14,
      y: Math.random() * 70,
      phase: i * 0.8,
      speed: 14 + (i % 3) * 6,
    }));

    // Glowing cave mana motes for tunnel & boss room
    this.manaMotes = Array.from({ length: 34 }, (_, i) => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      vy: -(12 + (i % 4) * 5),
      vx: (Math.random() - 0.5) * 12,
      phase: i * 0.7,
      col: i % 2 === 0 ? '#7dd3fc' : '#c084fc',
      size: i % 3 === 0 ? 3 : 2,
    }));

    const defs = this._getMapDefinitions(mapId);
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

    this.baseColliders = defs.colliders.map((r) => this._toPxRect(r));
    this.colliders = [...this.baseColliders];
    this.stairZones = (defs.stairZones || []).map((r) => this._toPxRect(r));
    this.foregroundZones = (defs.foregroundZones || []).map((r) => ({
      ...this._toPxRect(r),
      baseY: Math.round((r.baseY ?? r.ny + r.nh) * this.height),
    }));
    this.portals = (defs.portals || []).map((p) => ({
      ...this._toPxRect(p),
      id: p.id,
      targetScene: p.targetScene,
      requiresClear: Boolean(p.requiresClear),
      label: p.label,
      style: p.style || 'blue',
      portalScale: p.portalScale || null,
      labelOffsetY: p.labelOffsetY || null,
      cx: Math.round((p.nx + p.nw * 0.5) * this.width),
      cy: Math.round((p.ny + p.nh * 0.5) * this.height),
      portalFootY: p.portalFootNy
        ? Math.round(p.portalFootNy * this.height)
        : Math.round((p.ny + p.nh * 0.5) * this.height) + 24,
    }));

    if (mapId === 'spider_boss_room') {
      this.blockColliderRect = this._toPxRect({ nx: 0.39, ny: 0.655, nw: 0.22, nh: 0.28 });
    }
  }

  _toPxRect(r) {
    return {
      x: Math.round(r.nx * this.width),
      y: Math.round(r.ny * this.height),
      w: Math.round(r.nw * this.width),
      h: Math.round(r.nh * this.height),
    };
  }

  setEntranceBlocked(blocked) {
    if (this.mapId !== 'spider_boss_room') return;
    this.entranceBlocked = Boolean(blocked);
    this.colliders = this.entranceBlocked
      ? [...this.baseColliders, this.blockColliderRect]
      : [...this.baseColliders];
  }

  _getMapDefinitions(mapId) {
    if (mapId === 'apartment') {
      return {
        spawn: { nx: 0.50, ny: 0.725 },
        colliders: [
          // Outer dark walls & back room/kitchen/TV cabinets
          { nx: 0.0, ny: 0.0, nw: 0.108, nh: 1.0 },
          { nx: 0.875, ny: 0.0, nw: 0.125, nh: 1.0 },
          { nx: 0.0, ny: 0.0, nw: 1.0, nh: 0.345 },
          { nx: 0.298, ny: 0.30, nw: 0.062, nh: 0.068 }, // Fridge bottom edge
          { nx: 0.675, ny: 0.28, nw: 0.165, nh: 0.105 }, // TV stand & bookshelf
          // Left bathroom / sliding door block
          { nx: 0.095, ny: 0.345, nw: 0.202, nh: 0.348 },
          // Center dining table
          { nx: 0.415, ny: 0.445, nw: 0.138, nh: 0.168 },
          // Sofa + small right trash bin
          { nx: 0.655, ny: 0.495, nw: 0.158, nh: 0.145 },
          // Bottom walls, foyer shoe cabinets & SOLID CLOSED WOODEN DOOR (never walk on door!)
          { nx: 0.0, ny: 0.76, nw: 0.388, nh: 0.24 },
          { nx: 0.622, ny: 0.76, nw: 0.378, nh: 0.24 },
          { nx: 0.382, ny: 0.735, nw: 0.045, nh: 0.24 },
          { nx: 0.582, ny: 0.735, nw: 0.045, nh: 0.24 },
          { nx: 0.41, ny: 0.785, nw: 0.18, nh: 0.215 },
        ],
        stairZones: [],
        foregroundZones: [
          { nx: 0.652, ny: 0.488, nw: 0.162, nh: 0.088, baseY: 0.635 },
          { nx: 0.095, ny: 0.36, nw: 0.198, nh: 0.14, baseY: 0.695 },
        ],
        portals: [
          {
            id: 'c4_leave_apartment',
            nx: 0.445,
            ny: 0.71,
            nw: 0.11,
            nh: 0.065,
            targetScene: 'chapter4_gate',
            requiresClear: true,
            label: 'Ra cửa tới Công trường tập kết',
            style: 'mat_arrow',
          },
        ],
      };
    }

    if (mapId === 'construction_site') {
      return {
        spawn: { nx: 0.49, ny: 0.84 },
        colliders: [
          // Top perimeter wire fence & side scaffolding towers
          { nx: 0.0, ny: 0.0, nw: 0.368, nh: 0.16 },
          { nx: 0.632, ny: 0.0, nw: 0.368, nh: 0.16 },
          { nx: 0.365, ny: 0.0, nw: 0.27, nh: 0.075 },
          { nx: 0.0, ny: 0.0, nw: 0.195, nh: 0.42 },
          { nx: 0.805, ny: 0.0, nw: 0.195, nh: 0.42 },
          { nx: 0.0, ny: 0.0, nw: 0.055, nh: 1.0 },
          { nx: 0.945, ny: 0.0, nw: 0.055, nh: 1.0 },
          { nx: 0.0, ny: 0.96, nw: 1.0, nh: 0.04 },
          // Left concrete block & dirt mounds & cement mixer & bricks
          { nx: 0.22, ny: 0.09, nw: 0.08, nh: 0.11 },
          { nx: 0.145, ny: 0.23, nw: 0.235, nh: 0.185 },
          { nx: 0.145, ny: 0.465, nw: 0.145, nh: 0.135 }, // Left gravel pile
          { nx: 0.315, ny: 0.515, nw: 0.078, nh: 0.118 }, // Cement mixer
          { nx: 0.13, ny: 0.625, nw: 0.145, nh: 0.115 }, // Left red brick stack
          { nx: 0.0, ny: 0.66, nw: 0.245, nh: 0.34 }, // Bottom-left platform
          { nx: 0.25, ny: 0.805, nw: 0.185, nh: 0.195 }, // Bottom-center gravel mound
          // Right brick pile, planks, gravel pile, metal pipes, bottom-right scaffolding
          { nx: 0.675, ny: 0.13, nw: 0.135, nh: 0.115 },
          { nx: 0.625, ny: 0.24, nw: 0.155, nh: 0.075 },
          { nx: 0.63, ny: 0.315, nw: 0.225, nh: 0.15 },
          { nx: 0.865, ny: 0.37, nw: 0.135, nh: 0.13 },
          { nx: 0.73, ny: 0.505, nw: 0.13, nh: 0.095 },
          { nx: 0.56, ny: 0.655, nw: 0.145, nh: 0.13 }, // Plank pile
          { nx: 0.64, ny: 0.62, nw: 0.36, nh: 0.38 }, // Bottom-right pipes + dirt + scaffold
          // Flanking concrete/orange jersey barriers leaving central C-Rank Gate lane wide open
          { nx: 0.355, ny: 0.175, nw: 0.085, nh: 0.075 },
          { nx: 0.56, ny: 0.175, nw: 0.085, nh: 0.075 },
        ],
        stairZones: [],
        foregroundZones: [],
        portals: [
          {
            id: 'c4_enter_gate',
            nx: 0.42,
            ny: 0.12,
            nw: 0.16,
            nh: 0.145,
            targetScene: 'chapter4_tunnel',
            requiresClear: true,
            label: 'Bước vào Cổng Hầm Ngục Cấp C',
            style: 'gate_purple',
            portalFootNy: 0.205,
            portalScale: 1.42,
            labelOffsetY: 108,
          },
        ],
      };
    }

    if (mapId === 'crystal_cave_tunnel') {
      return {
        spawn: { nx: 0.50, ny: 0.88 },
        colliders: [
          // Outer cave walls & flanking giant crystal formations
          { nx: 0.0, ny: 0.0, nw: 0.105, nh: 1.0 },
          { nx: 0.895, ny: 0.0, nw: 0.105, nh: 1.0 },
          { nx: 0.0, ny: 0.0, nw: 0.415, nh: 0.355 },
          { nx: 0.585, ny: 0.0, nw: 0.415, nh: 0.355 },
          { nx: 0.405, ny: 0.0, nw: 0.19, nh: 0.14 },
          { nx: 0.0, ny: 0.755, nw: 0.428, nh: 0.245 },
          { nx: 0.572, ny: 0.755, nw: 0.428, nh: 0.245 },
          { nx: 0.415, ny: 0.96, nw: 0.17, nh: 0.04 },
          // Props (minecarts, crates)
          { nx: 0.145, ny: 0.34, nw: 0.11, nh: 0.105 },
          { nx: 0.82, ny: 0.335, nw: 0.095, nh: 0.135 },
          { nx: 0.085, ny: 0.685, nw: 0.078, nh: 0.095 },
          { nx: 0.785, ny: 0.675, nw: 0.125, nh: 0.135 },
          // Central pillars — ONLY bottom ~30% foot colliders so 2.5D walk-behind works!
          { nx: 0.28, ny: 0.395, nw: 0.138, nh: 0.095 },
          { nx: 0.588, ny: 0.395, nw: 0.138, nh: 0.095 },
        ],
        stairZones: [{ nx: 0.435, ny: 0.75, nw: 0.13, nh: 0.21 }],
        foregroundZones: [
          { nx: 0.262, ny: 0.05, nw: 0.155, nh: 0.35, baseY: 0.46 },
          { nx: 0.583, ny: 0.05, nw: 0.155, nh: 0.35, baseY: 0.46 },
        ],
        portals: [
          {
            id: 'c4_to_boss_room',
            nx: 0.435,
            ny: 0.215,
            nw: 0.13,
            nh: 0.125,
            targetScene: 'chapter4_boss_room',
            requiresClear: true,
            label: 'Tiến sâu vào Phòng Boss Hang Tinh Thể',
            style: 'blue',
            portalFootNy: 0.315,
            portalScale: 1.2,
            labelOffsetY: 92,
          },
        ],
      };
    }

    // spider_boss_room
    return {
      spawn: { nx: 0.50, ny: 0.66 },
      bossSpawn: { nx: 0.50, ny: 0.41 },
      colliders: [
        // Top & side cavern crystal walls (keeping oval arena roomy ~ nx 0.19..0.81, ny 0.19..0.71)
        { nx: 0.0, ny: 0.0, nw: 1.0, nh: 0.155 },
        { nx: 0.0, ny: 0.0, nw: 0.185, nh: 1.0 },
        { nx: 0.815, ny: 0.0, nw: 0.185, nh: 1.0 },
        { nx: 0.16, ny: 0.14, nw: 0.19, nh: 0.16 }, // Top-left crystal cluster
        { nx: 0.65, ny: 0.14, nw: 0.19, nh: 0.16 }, // Top-right crystal cluster
        { nx: 0.14, ny: 0.52, nw: 0.11, nh: 0.22 }, // Lower-left rim
        { nx: 0.75, ny: 0.52, nw: 0.11, nh: 0.22 }, // Lower-right rim
        // Bottom arena cliff left & right of southern tunnel archway (nx 0.43..0.57 stays open initially!)
        { nx: 0.0, ny: 0.685, nw: 0.432, nh: 0.315 },
        { nx: 0.568, ny: 0.685, nw: 0.432, nh: 0.315 },
        { nx: 0.41, ny: 0.955, nw: 0.18, nh: 0.045 },
      ],
      stairZones: [],
      foregroundZones: [],
      portals: [
        {
          id: 'c4_exit_gate',
          nx: 0.435,
          ny: 0.225,
          nw: 0.13,
          nh: 0.125,
          targetScene: 'c4_complete',
          requiresClear: true,
          label: 'Bước qua Cổng Thoát Cấp C',
          style: 'green',
          portalFootNy: 0.325,
          portalScale: 1.3,
          labelOffsetY: 98,
        },
      ],
    };
  }

  getInnerBounds(radius = 14) {
    return {
      minX: radius + 8,
      maxX: this.width - radius - 8,
      minY: radius + 8,
      maxY: this.height - radius - 8,
    };
  }

  resolveCollision(entity) {
    const r = entity.radius || 14;
    entity.x = Math.max(r, Math.min(this.width - r, entity.x));
    entity.y = Math.max(r, Math.min(this.height - r, entity.y));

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

  isInSunsetPuddle(x, y) {
    if (!this.sunsetPuddleZones?.length) return false;
    for (const pz of this.sunsetPuddleZones) {
      if (x >= pz.x && x <= pz.x + pz.w && y >= pz.y && y <= pz.y + pz.h) {
        return true;
      }
    }
    return false;
  }

  isOnStairs(x, y) {
    for (const st of this.stairZones) {
      if (x >= st.x && x <= st.x + st.w && y >= st.y && y <= st.y + st.h) {
        return true;
      }
    }
    return false;
  }

  getActivePortalNear(x, y, zoneCleared = false) {
    for (const p of this.portals) {
      if (p.requiresClear && !zoneCleared) continue;
      if (Math.hypot(x - p.cx, y - p.cy) <= 72) {
        return p;
      }
    }
    return null;
  }

  update(dt) {
    if (this.mapId === 'construction_site') {
      for (const m of this.sunsetMotes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.x > this.width + 10) m.x = -10;
        if (m.y > this.height + 10) m.y = -10;
      }
    } else if (this.mapId === 'crystal_cave_tunnel' || this.mapId === 'spider_boss_room') {
      for (const m of this.manaMotes) {
        m.phase += dt * 2.5;
        m.x += (m.vx + Math.sin(m.phase) * 8) * dt;
        m.y += m.vy * dt;
        if (m.y < -12) {
          m.y = this.height + 8;
          m.x = Math.random() * this.width;
        }
      }
    }
  }

  renderFloor(ctx, camera, time, zoneCleared = false, vfx = null) {
    const ox = -Math.round(camera.x);
    const oy = -Math.round(camera.y);
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    if (this.bgLoaded && this.bgImage.naturalWidth > 0) {
      ctx.drawImage(this.bgImage, ox, oy, this.width, this.height);
    } else {
      ctx.fillStyle = '#090d16';
      ctx.fillRect(ox, oy, this.width, this.height);
    }

    // Construction site sunset puddles shimmer & subtle wind ripples
    if (this.mapId === 'construction_site') {
      ctx.save();
      for (let i = 0; i < this.sunsetPuddleZones.length; i++) {
        const pz = this.sunsetPuddleZones[i];
        const shimmerCount = i === 0 ? 5 : 3;
        for (let s = 0; s < shimmerCount; s++) {
          const prog = (time * (0.28 + s * 0.07) + s * 0.23) % 1;
          const sx = Math.round(ox + pz.x + 16 + prog * Math.max(24, pz.w - 44));
          const sy = Math.round(oy + pz.y + pz.h * (0.25 + ((s * 0.21) % 0.55)));
          const len = 10 + ((s + i) % 3) * 6;
          ctx.fillStyle = s % 2 === 0 ? 'rgba(254, 240, 138, 0.52)' : 'rgba(253, 186, 116, 0.42)';
          ctx.fillRect(sx, sy, len, 2);
          const rx = Math.round(ox + pz.x + pz.w * (0.3 + s * 0.14));
          const ry = Math.round(oy + pz.y + pz.h * 0.55 + Math.sin(time * 2 + s) * 3);
          ctx.fillStyle = 'rgba(255, 237, 213, 0.34)';
          ctx.fillRect(rx - 6, ry, 12, 1);
        }
      }
      ctx.restore();
    }

    // Crystal soft floor glow aura in tunnel & boss room
    if (this.mapId === 'crystal_cave_tunnel' || this.mapId === 'spider_boss_room') {
      const pulse = 0.55 + Math.sin(time * 2.8) * 0.2;
      ctx.save();
      ctx.fillStyle = `rgba(96, 165, 250, ${0.06 * pulse})`;
      ctx.fillRect(ox + 180, oy + 150, 1010, 420);
      ctx.restore();
    }

    // Collapsed boulder pile sprite (cave_in_rocks.png) sealing Spider Boss Room south entrance
    if (this.mapId === 'spider_boss_room' && this.entranceBlocked) {
      const bx = ox + Math.round(this.width * 0.5);
      const by = oy + Math.round(this.height * 0.87);
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.beginPath();
      ctx.ellipse(bx, by - 4, 146, 30, 0, 0, Math.PI * 2);
      ctx.fill();

      if (this.caveInLoaded && this.caveInSprite && this.caveInSprite.naturalWidth > 0) {
        const drawW = 294;
        const drawH = Math.round(drawW * (this.caveInSprite.naturalHeight / this.caveInSprite.naturalWidth));
        ctx.drawImage(this.caveInSprite, bx - Math.round(drawW / 2), by - drawH, drawW, drawH);
      } else {
        ctx.fillStyle = '#334155';
        ctx.fillRect(bx - 120, by - 140, 240, 140);
      }

      ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
      for (const rm of this.rockDustMotes) {
        const dy = (time * rm.speed + rm.y) % 70;
        const dx = Math.sin(time * 2 + rm.phase) * 6;
        ctx.fillRect(Math.round(bx + rm.x + dx), Math.round(by - 20 - dy), 3, 3);
      }
      ctx.restore();
    }

    ctx.imageSmoothingEnabled = prevSmooth;
  }

  getYSortRenderables(_eyeGlow = 0, zoneCleared = false, vfx = null, time = 0, player) {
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

    const oxWorld = 0;
    for (const p of this.portals) {
      if (p.requiresClear && !zoneCleared) continue;
      if (p.style === 'mat_arrow') {
        items.push({
          baseY: p.cy - 20,
          draw: (ctx, camera, tNow = time) => {
            const ox = -Math.round(camera.x);
            const oy = -Math.round(camera.y);
            const px = ox + p.cx;
            const py = oy + p.cy;
            const bob = Math.round(Math.sin(tNow * 5.5) * 4);
            const ay = py - 18 + bob;
            ctx.save();
            ctx.fillStyle = '#090b10';
            ctx.fillRect(px - 6, ay - 12, 12, 12);
            ctx.fillRect(px - 10, ay - 2, 20, 4);
            ctx.fillRect(px - 7, ay + 2, 14, 4);
            ctx.fillRect(px - 4, ay + 6, 8, 4);
            ctx.fillStyle = '#4ade80';
            ctx.fillRect(px - 4, ay - 10, 8, 10);
            ctx.fillRect(px - 8, ay - 1, 16, 3);
            ctx.fillRect(px - 5, ay + 2, 10, 3);
            ctx.fillRect(px - 2, ay + 5, 4, 3);
            ctx.restore();
          },
        });
      } else {
        const portalStyle =
          p.style === 'gate_purple' ? 'purple' : p.style === 'green' ? 'green' : 'blue';
        const portalScale =
          p.portalScale || (p.style === 'gate_purple' ? 1.42 : p.style === 'green' ? 1.3 : 1.2);
        const footY = p.portalFootY ?? p.cy + 24;
        items.push({
          baseY: footY - 6 + oxWorld,
          draw: (ctx, camera, tNow = time) => {
            if (vfx?.drawPortal) {
              vfx.drawPortal(ctx, camera, p.cx, footY, tNow, portalStyle, portalScale);
            }
          },
        });
      }
    }

    if (this.jinAhNpc) items.push(jinAhRenderable(this.jinAhNpc, player));
    return items;
  }

  renderPortalLabels(ctx, camera, time = 0, zoneCleared = false) {
    if (!this.portals?.length) return;
    const ox = -Math.round(camera.x);
    const oy = -Math.round(camera.y);
    for (const p of this.portals) {
      if (p.requiresClear && !zoneCleared) continue;
      const px = ox + p.cx;
      const py = oy + p.cy;

      ctx.save();
      ctx.font = 'bold 11.5px "Segoe UI", sans-serif';
      const tw = Math.ceil(ctx.measureText(p.label).width);
      ctx.textAlign = 'center';

      if (p.style === 'mat_arrow') {
        const bob = Math.round(Math.sin(time * 5.5) * 4);
        const ay = py - 18 + bob;
        ctx.fillStyle = 'rgba(5, 11, 24, 0.86)';
        ctx.fillRect(px - Math.round(tw / 2) - 8, ay - 36, tw + 16, 18);
        ctx.fillStyle = '#86efac';
        ctx.fillText(p.label, px, ay - 23);
      } else {
        const portalStyle =
          p.style === 'gate_purple' ? 'purple' : p.style === 'green' ? 'green' : 'blue';
        const footY = p.portalFootY ?? p.cy + 24;
        const rawLy = oy + footY - (p.labelOffsetY || 96);
        const ly = Math.max(26, rawLy);
        ctx.fillStyle = 'rgba(5, 11, 24, 0.86)';
        ctx.fillRect(px - Math.round(tw / 2) - 8, ly - 13, tw + 16, 18);
        ctx.fillStyle =
          portalStyle === 'green' ? '#6ee7b7' : portalStyle === 'purple' ? '#d8b4fe' : '#7dd3fc';
        ctx.fillText(p.label, px, ly);
      }
      ctx.restore();
    }
  }

  renderLighting(ctx, camera) {
    const ox = -Math.round(camera.x);
    const oy = -Math.round(camera.y);
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.save();

    if (this.mapId === 'construction_site') {
      // Warm sunset dusk motes
      ctx.fillStyle = 'rgba(253, 224, 71, 0.34)';
      for (const m of this.sunsetMotes) {
        ctx.fillRect(Math.round(ox + m.x), Math.round(oy + m.y), m.size, m.size);
      }
    } else if (this.mapId === 'crystal_cave_tunnel' || this.mapId === 'spider_boss_room') {
      for (const m of this.manaMotes) {
        ctx.globalAlpha = 0.25 + 0.35 * (0.5 + Math.sin(m.phase) * 0.5);
        ctx.fillStyle = m.col;
        ctx.fillRect(Math.round(ox + m.x), Math.round(oy + m.y), m.size, m.size);
      }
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
    const banner = `[DEBUG F9] ${(this.zoneId || 'map').toUpperCase()} | Mouse nx=${nx.toFixed(3)}, ny=${ny.toFixed(3)} (${Math.round(mouseWorld.x)}, ${Math.round(mouseWorld.y)}) | Đỏ:Collider Tím:CheKhuất2.5D Xanh:Portal`;
    ctx.fillStyle = 'rgba(7, 14, 29, 0.88)';
    ctx.fillRect(16, camera.height - 68, Math.min(camera.width - 32, 740), 26);
    ctx.strokeStyle = '#38bdf8';
    ctx.strokeRect(16, camera.height - 68, Math.min(camera.width - 32, 740), 26);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillText(banner, 24, camera.height - 51);
    ctx.restore();
  }
}

/** Seoul cafe. Seat anchors and table edges follow the 1360 x 765 background. */
export class SeoulCafeMap {
  constructor() {
    this.zoneId = 'seoul_cafe';
    this.width = 1360;
    this.height = 765;

    this.bgImage = new Image();
    this.bgLoaded = false;
    this.bgImage.onload = () => {
      // Only the leaves extend over the walkable aisle behind these planters.
      this.foregroundZones.push(
        this._leafLayer(805, 322, 158, 44),
        this._leafLayer(1187, 313, 141, 46)
      );
      this.bgLoaded = true;
    };
    this.bgImage.src = './assets/maps/seoul_cafe_meeting.png?v=16';

    this.sprites = {};
    for (const [k, url] of Object.entries({
      jinho: './assets/sprites/yoo_jinho.png?v=4',
      barista: './assets/sprites/cafe_barista.png?v=16',
      cust1: './assets/sprites/cafe_customer_1.png?v=16',
      cust2: './assets/sprites/cafe_customer_2.png?v=16',
    })) {
      const img = new Image();
      img.src = url;
      this.sprites[k] = img;
    }

    this.spawnPoint = {
      x: Math.round(0.50 * this.width),
      y: Math.round(0.84 * this.height),
    };
    // The two chairs below the planter face each other across the square table.
    this.seatPos = { x: 832, y: 459, facing: 1 };
    this.standPos = { x: this.seatPos.x, y: 523 };
    this.meetingFocus = 0;

    const toPx = (r) => ({
      x: Math.round(r.nx * this.width),
      y: Math.round(r.ny * this.height),
      w: Math.round(r.nw * this.width),
      h: Math.round(r.nh * this.height),
      ...(r.baseY !== undefined ? { baseY: Math.round(r.baseY * this.height) } : {}),
    });

    this.colliders = [
      // Outer walls & doorway glass facade
      { nx: 0.0, ny: 0.0, nw: 0.032, nh: 1.0 },
      { nx: 0.968, ny: 0.0, nw: 0.032, nh: 1.0 },
      { nx: 0.0, ny: 0.0, nw: 1.0, nh: 0.255 },
      { nx: 0.0, ny: 0.742, nw: 0.422, nh: 0.258 },
      { nx: 0.578, ny: 0.742, nw: 0.422, nh: 0.258 },
      { nx: 0.41, ny: 0.94, nw: 0.18, nh: 0.06 },
      // Barista counter, pastry showcase & potted plant
      { nx: 0.024, ny: 0.23, nw: 0.462, nh: 0.222 },
      { nx: 0.478, ny: 0.23, nw: 0.048, nh: 0.068 },
      // Far-left tree & solo table
      { nx: 0.025, ny: 0.43, nw: 0.065, nh: 0.295 },
      // Two lower-left planter + cafe table clusters
      { nx: 0.145, ny: 0.49, nw: 0.132, nh: 0.205 },
      { nx: 0.295, ny: 0.49, nw: 0.128, nh: 0.205 },
      // Both chairs of the first booth are now ordinary furniture.
      { nx: 0.618, ny: 0.20, nw: 0.102, nh: 0.195 },
      // Booth 2 & Booth 3
      { nx: 0.742, ny: 0.20, nw: 0.108, nh: 0.195 },
      { nx: 0.87, ny: 0.20, nw: 0.105, nh: 0.195 },
      // Right-wing planters & occupied tables
      { nx: 0.592, ny: 0.455, nw: 0.118, nh: 0.19 },
      { nx: 0.735, ny: 0.505, nw: 0.11, nh: 0.172 },
      { nx: 0.875, ny: 0.445, nw: 0.102, nh: 0.23 },
    ].map(toPx);

    this.stairZones = [];
    this.foregroundZones = [
      // Counter front ledge (NPC Cashier stands naturally behind it)
      { nx: 0.025, ny: 0.34, nw: 0.456, nh: 0.11, baseY: 0.452 },
    ].map(toPx);
    // The seated sprites already omit the parts behind the tabletop.
    // Repainting it here would cover the fingers resting on the edge.

    this.portals = [
      {
        id: 'c5_enter_demon_castle',
        ...toPx({ nx: 0.44, ny: 0.77, nw: 0.12, nh: 0.115 }),
        cx: Math.round(0.50 * this.width),
        cy: Math.round(0.84 * this.height),
        portalFootY: Math.round(0.855 * this.height),
        portalScale: 1.28,
        labelOffsetY: 96,
        style: 'red',
        label: 'Bước vào Cổng Đỏ Hạng S — Lâu Đài Quỷ',
      },
    ];

    this.cashierNpc = {
      id: 'cashier',
      x: Math.round(0.270 * this.width),
      y: Math.round(0.326 * this.height),
      interactX: Math.round(0.270 * this.width),
      interactY: Math.round(0.478 * this.height),
      facing: 1,
      drawHeight: 46,
    };

    this.serverNpc = {
      id: 'server',
      x: Math.round(0.505 * this.width),
      y: Math.round(0.49 * this.height),
      facing: 1,
      drawHeight: 46,
      walkTime: 0,
      bubbleText: '',
      bubbleTimer: 0,
      patrolIdx: 0,
      waitTimer: 0.8,
    };
    this.serverPatrol = [
      { x: Math.round(0.495 * this.width), y: Math.round(0.49 * this.height) },
      { x: Math.round(0.555 * this.width), y: Math.round(0.46 * this.height) },
      { x: Math.round(0.540 * this.width), y: Math.round(0.61 * this.height) },
      { x: Math.round(0.485 * this.width), y: Math.round(0.57 * this.height) },
    ];

    this.jinhoNpc = {
      id: 'jinho_cafe',
      spriteKey: 'jinho',
      x: 934,
      y: this.seatPos.y,
      facing: -1,
      drawHeight: 46,
      emote: null,
    };

    this.customers = [
      { spriteKey: 'cust1', x: 937, y: 202, facing: -1, behindTable: true },
      { spriteKey: 'cust2', x: 1252, y: 202, facing: 1, behindTable: true },
      { spriteKey: 'cust2', x: 235, y: 519, facing: 1 },
      { spriteKey: 'cust1', x: 1105, y: 413, facing: -1, behindTable: true },
      { spriteKey: 'cust1', x: 532, y: 519, facing: -1 },
    ];

    this.coffeeCups = [
      { x: 865, y: 435, ph: 0.0 },
      { x: 901, y: 435, ph: 1.4 },
      { x: 940, y: 207, ph: 2.3 },
      { x: 501, y: 490, ph: 0.8 },
      { x: 1105, y: 437, ph: 3.1 },
    ];
  }

  resolveCollision(entity) {
    const r = entity.radius;
    entity.x = Math.max(r + 8, Math.min(this.width - r - 8, entity.x));
    entity.y = Math.max(r + 8, Math.min(this.height - r - 8, entity.y));
    for (const c of this.colliders) {
      this._pushOutAABB(entity, c);
    }
  }

  _pushOutAABB(entity, rect) {
    const closestX = Math.max(rect.x, Math.min(entity.x, rect.x + rect.w));
    const closestY = Math.max(rect.y, Math.min(entity.y, rect.y + rect.h));
    const dx = entity.x - closestX;
    const dy = entity.y - closestY;
    const distSq = dx * dx + dy * dy;
    const r = entity.radius;
    if (distSq >= r * r) return;

    if (distSq > 0.0001) {
      const dist = Math.sqrt(distSq);
      entity.x += (dx / dist) * (r - dist);
      entity.y += (dy / dist) * (r - dist);
    } else {
      const leftPen = Math.abs(entity.x - rect.x);
      const rightPen = Math.abs(rect.x + rect.w - entity.x);
      const topPen = Math.abs(entity.y - rect.y);
      const botPen = Math.abs(rect.y + rect.h - entity.y);
      const minPen = Math.min(leftPen, rightPen, topPen, botPen);
      if (minPen === leftPen) entity.x = rect.x - r;
      else if (minPen === rightPen) entity.x = rect.x + rect.w + r;
      else if (minPen === topPen) entity.y = rect.y - r;
      else entity.y = rect.y + rect.h + r;
    }
  }

  isNearCashier(wx, wy, maxDist = 72) {
    return Math.hypot(wx - this.cashierNpc.interactX, wy - this.cashierNpc.interactY) <= maxDist;
  }

  isNearMeetingSeat(wx, wy) {
    return wx < this.seatPos.x + 48 && Math.hypot(wx - this.seatPos.x, wy - this.seatPos.y) <= 100;
  }

  // Cache the green pixels once. Repainting the entire rectangle would also
  // paint the wooden floor over the player in the gaps between leaves.
  _leafLayer(x, y, w, h) {
    const layer = document.createElement('canvas');
    layer.width = w;
    layer.height = h;
    const ctx = layer.getContext('2d');
    ctx.drawImage(this.bgImage, x, y, w, h, 0, 0, w, h);
    const pixels = ctx.getImageData(0, 0, w, h);
    const rgba = pixels.data;
    for (let i = 0; i < rgba.length; i += 4) {
      if (rgba[i] > rgba[i + 1] + 4) rgba[i + 3] = 0;
    }
    ctx.putImageData(pixels, 0, 0);
    return { x, y, w, h, baseY: y + h, layer };
  }

  // Enter via the aisle below the chair instead of crossing its back or the planter.
  moveToChair(player, dt, leaving) {
    let target = leaving ? this.standPos : this.seatPos;
    if (!leaving && player.x !== this.seatPos.x) {
      target = player.y < this.standPos.y
        ? { x: player.x, y: this.standPos.y }
        : this.standPos;
    }
    const dx = target.x - player.x;
    const dy = target.y - player.y;
    const distance = Math.hypot(dx, dy);
    const step = 195 * dt;
    if (distance <= step) {
      player.x = target.x;
      player.y = target.y;
      return leaving || target === this.seatPos;
    }
    player.isMoving = true;
    player.walkTime += dt;
    player.angle = Math.atan2(dy, dx);
    if (dx) player.facing = Math.sign(dx);
    player.x += dx / distance * step;
    player.y += dy / distance * step;
    return false;
  }

  getActivePortalNear(wx, wy, portalOpen = false) {
    if (!portalOpen) return null;
    const p = this.portals[0];
    if (Math.hypot(wx - p.cx, wy - p.cy) <= 78) return p;
    return null;
  }

  update(dt, player) {
    const focus = player.isSitting ? 1 : 0;
    this.meetingFocus += (focus - this.meetingFocus) * (1 - Math.exp(-7 * dt));
    if (Math.abs(focus - this.meetingFocus) < 0.001) this.meetingFocus = focus;
    const srv = this.serverNpc;
    if (srv.bubbleTimer > 0) srv.bubbleTimer = Math.max(0, srv.bubbleTimer - dt);
    if (srv.waitTimer > 0) {
      srv.waitTimer -= dt;
      return;
    }
    const target = this.serverPatrol[srv.patrolIdx];
    const dx = target.x - srv.x;
    const dy = target.y - srv.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 10) {
      srv.patrolIdx = (srv.patrolIdx + 1) % this.serverPatrol.length;
      srv.waitTimer = 1.8 + Math.random() * 1.4;
      if (player && Math.hypot(player.x - srv.x, player.y - srv.y) < 180 && !srv.bubbleText) {
        srv.bubbleText = 'Cà phê nóng đây ạ!';
        srv.bubbleTimer = 2.4;
      }
    } else {
      const step = Math.min(dist, 68 * dt);
      srv.x += (dx / dist) * step;
      srv.y += (dy / dist) * step;
      srv.walkTime += dt;
      if (Math.abs(dx) > 2) srv.facing = dx >= 0 ? 1 : -1;
    }
  }

  frameMeeting(ctx, camera) {
    const t = this.meetingFocus;
    if (!t) return;
    const zoom = 1 + t * Math.min(1.25, Math.max(0.65, camera.width / 900 - 1, camera.height / 550 - 1));
    const center = (this.seatPos.x + this.jinhoNpc.x) / 2;
    const x = (center - camera.x) * (1 - t) + camera.width * 0.5 * t;
    const y = (this.seatPos.y - camera.y) * (1 - t) + camera.height * 0.46 * t;
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(zoom, zoom);
    ctx.translate(Math.round(camera.x) - center, Math.round(camera.y) - this.seatPos.y);
    ctx.imageSmoothingEnabled = false;
  }

  renderFloor(ctx, camera, time, seatHighlight = false, redPortalOpen = false, vfx = null) {
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    const ox = -Math.round(camera.x);
    const oy = -Math.round(camera.y);

    if (this.bgLoaded && this.bgImage.naturalWidth > 0) {
      ctx.drawImage(this.bgImage, ox, oy, this.width, this.height);
    } else {
      ctx.fillStyle = '#1b1410';
      ctx.fillRect(0, 0, camera.width, camera.height);
    }

    if (seatHighlight) {
      const sx = ox + this.seatPos.x;
      const sy = oy + this.seatPos.y;
      const pulse = 0.55 + Math.sin(time * 5) * 0.25;
      ctx.save();
      ctx.strokeStyle = `rgba(56, 189, 248, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 16, 9, 0, 0, Math.PI * 2);
      ctx.stroke();

      const bob = Math.round(Math.sin(time * 5.2) * 3);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(sx - 4, sy - 42 + bob, 8, 5);
      ctx.fillRect(sx - 2, sy - 37 + bob, 4, 4);
      ctx.restore();
    }

    if (redPortalOpen && vfx?.drawPortal) {
      const p = this.portals[0];
      vfx.drawPortal(ctx, camera, p.cx, p.portalFootY, time, 'red', p.portalScale);
    }

    ctx.imageSmoothingEnabled = prevSmooth;
  }

  _drawSpriteEntity(ctx, camera, sprite, x, y, drawHeight, facing = 1, bob = 0) {
    const sx = Math.round(x - camera.x);
    const sy = Math.round(y - camera.y);
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 11, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (sprite && sprite.complete && sprite.naturalHeight > 0) {
      const aspect = sprite.naturalWidth / sprite.naturalHeight;
      const dw = Math.round(drawHeight * aspect);
      ctx.save();
      ctx.translate(sx, Math.round(sy - 8 + bob));
      ctx.scale(facing, 1);
      ctx.drawImage(sprite, -dw / 2, -drawHeight / 2, dw, drawHeight);
      ctx.restore();
    }
  }

  getYSortRenderables() {
    const items = [];
    // Foreground occlusion slices (2.5D tabletops, counter ledge, chair backs)
    if (this.bgLoaded && this.bgImage.naturalWidth > 0) {
      for (const fg of this.foregroundZones) {
        items.push({
          baseY: fg.baseY,
          draw: (ctx, cam) => {
            const ox = -Math.round(cam.x);
            const oy = -Math.round(cam.y);
            if (fg.layer) ctx.drawImage(fg.layer, ox + fg.x, oy + fg.y);
            else ctx.drawImage(this.bgImage, fg.x, fg.y, fg.w, fg.h, ox + fg.x, oy + fg.y, fg.w, fg.h);
          },
        });
      }
    }

    // Cashier behind bar counter
    items.push({
      baseY: this.cashierNpc.y + 12,
      draw: (ctx, cam) =>
        this._drawSpriteEntity(ctx, cam, this.sprites.barista, this.cashierNpc.x, this.cashierNpc.y, this.cashierNpc.drawHeight, this.cashierNpc.facing),
    });

    // Patrolling Server
    items.push({
      baseY: this.serverNpc.y + 12,
      draw: (ctx, cam) => {
        const s = this.serverNpc;
        const bob = s.waitTimer > 0 ? 0 : Math.abs(Math.sin(s.walkTime * 10)) * -3;
        this._drawSpriteEntity(ctx, cam, this.sprites.barista, s.x, s.y, s.drawHeight, s.facing, bob);
        if (s.bubbleTimer > 0 && s.bubbleText) {
          const sx = Math.round(s.x - cam.x);
          const sy = Math.round(s.y - cam.y) - 42;
          ctx.save();
          ctx.font = 'bold 10.5px "Segoe UI", sans-serif';
          const tw = Math.ceil(ctx.measureText(s.bubbleText).width);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
          ctx.fillRect(sx - Math.round(tw / 2) - 6, sy - 11, tw + 12, 18);
          ctx.fillStyle = '#fde68a';
          ctx.textAlign = 'center';
          ctx.fillText(s.bubbleText, sx, sy + 2);
          ctx.restore();
        }
      },
    });

    for (const guest of [this.jinhoNpc, ...this.customers]) {
      items.push({
        baseY: guest.y + 12,
        draw: (ctx, cam, time) => drawCafeGuest(ctx, cam, guest, this.sprites[guest.spriteKey], time),
      });
    }

    return items;
  }

  renderLighting(ctx, camera, _player, _allies, timeSec = 0) {
    const ox = -Math.round(camera.x);
    const oy = -Math.round(camera.y);
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    // A second coffee, opposite the cup painted into the map.
    if (this.bgLoaded) {
      ctx.drawImage(this.bgImage, 854, 431, 22, 19, ox + 890, oy + 431, 22, 19);
    }
    for (const cup of this.coffeeCups) {
      for (let i = 0; i < 2; i++) {
        const prog = ((timeSec * 0.55 + cup.ph + i * 0.5) % 1);
        const wx = Math.round(ox + cup.x + Math.sin(prog * Math.PI * 2 + cup.ph) * 3);
        const wy = Math.round(oy + cup.y - prog * 18);
        ctx.globalAlpha = (1 - prog) * 0.42;
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(wx, wy, 2, 3);
      }
    }
    ctx.restore();
    ctx.imageSmoothingEnabled = prevSmooth;
  }

  renderPortalLabels(ctx, camera, time, portalOpen = false) {
    if (!portalOpen) return;
    const p = this.portals[0];
    const px = Math.round(p.cx - camera.x);
    const ly = Math.max(26, Math.round(p.portalFootY - camera.y - p.labelOffsetY));
    ctx.save();
    ctx.font = 'bold 11.5px "Segoe UI", sans-serif';
    const tw = Math.ceil(ctx.measureText(p.label).width);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(24, 6, 12, 0.88)';
    ctx.fillRect(px - Math.round(tw / 2) - 8, ly - 13, tw + 16, 18);
    ctx.fillStyle = '#fda4af';
    ctx.fillText(p.label, px, ly);
    ctx.restore();
  }

  renderDebugOverlay(ctx, camera, mouseWorld = { x: 0, y: 0 }) {
    Chapter4Map.prototype.renderDebugOverlay.call(this, ctx, camera, mouseWorld);
  }
}

// Reuse terrain only. The original party, corpses, quest triggers and effects
// from each source chapter never enter a solo instance.
import { weather } from './elements.js?v=33';

export class ContractMap {
  constructor(id, config, terrain, imageName) {
    this.zoneId = id;
    this.width = 1376;
    this.height = 768;
    this.config = config;
    const V27_MAPS = new Set([
      'c_rank_ancient_ruins',
      'c_rank_amber_mine',
      'boss_arena_ice',
      'boss_arena_lightning',
      'boss_arena_water',
      'boss_arena_fire',
    ]);
    const V28_MAPS = new Set(['c_rank_gate_staging_industrial']);
    const mapVer = V28_MAPS.has(imageName) ? '28' : V27_MAPS.has(imageName) ? '27' : '22';
    this.bg = loadSpriteImg('./assets/maps/' + imageName + '.png?v=' + mapVer);
    this.campMatImg = id === 'hub' ? loadSpriteImg('./assets/sprites/raid_camp_mat.png?v=28') : null;
    this.campMatPos = imageName === 'd_rank_gate_meeting' ? { cx: 830, cy: 442, mw: 288 } : { cx: 455, cy: 552, mw: 320 };
    this.chestImg = loadSpriteImg('./assets/sprites/dungeon_chest_sheet.png?v=26');
    this.allyJinHo = null;
    this.chest = null;
    this.colliders = [...(terrain?.colliders ?? [])];
    this.stairZones = terrain?.stairZones ?? [];
    this.foregroundZones = [...(terrain?.foregroundZones ?? [])];
    this.portals = [];
    this.exitPortals = [];
    this.nearPortal = null;
    this.nearHubGate = false;
    this.hubGateLabel = '';
    this.actors = [];
    this.enemies = [];
    this.stations = [];
    this.jinAhNpc = id === 'home' ? terrain.jinAhNpc : null;
    const rect = ([x,y,w,h]) => ({ x:x*this.width, y:y*this.height, w:w*this.width, h:h*this.height });
    const block = (...boxes) => this.colliders.push(...boxes.map(rect));
    const front = (...boxes) => this.foregroundZones.push(...boxes.map(rect));
    const ringArena = (cx, cy, rx, ry, bridge = true) => {
      const yTop = Math.max(0.06, cy - ry);
      const yBot = Math.min(0.94, cy + ry);
      block([0, 0, 1, yTop]);
      const strips = 14;
      const dy = (yBot - yTop) / strips;
      for (let s = 0; s < strips; s++) {
        const y0 = yTop + s * dy;
        const y1 = y0 + dy;
        const yNear = y1 < cy ? y1 : y0 > cy ? y0 : cy;
        const t = Math.min(1, Math.abs(yNear - cy) / ry);
        const span = rx * Math.sqrt(Math.max(0, 1 - t * t));
        let lw = Math.max(0.02, cx - span);
        let rx0 = Math.min(0.98, cx + span);
        if (bridge && y1 > cy + ry * 0.72) {
          lw = Math.min(lw, 0.42);
          rx0 = Math.max(rx0, 0.58);
        }
        block([0, y0, lw, dy + 0.002], [rx0, y0, 1 - rx0, dy + 0.002]);
      }
      if (bridge) {
        block([0, yBot, 0.42, 1 - yBot], [0.58, yBot, 0.42, 1 - yBot], [0.415, 0.935, 0.17, 0.065]);
      } else {
        block([0, yBot, 1, 1 - yBot]);
      }
    };
    if (id === 'gym') {
      block([0,0,1,.342],[0,.34,.046,.55],[.046,.34,.05,.15],[.096,.34,.13,.053],
        [.23,.34,.112,.056],[.339,.34,.067,.07],[.446,.34,.104,.116],[.48,.44,.04,.062],
        [.35,.419,.06,.107],[.594,.34,.064,.19],[.68,.34,.06,.14],[.752,.34,.06,.14],
        [.888,.34,.112,.176],[.934,.51,.066,.218],[.968,.723,.032,.17],
        [.013,.785,.09,.11],[.103,.84,.087,.055],[.579,.777,.135,.119],[.72,.81,.118,.08],
        [.84,.784,.044,.11],[0,.89,.43,.11],[.57,.89,.43,.11],[.43,.981,.14,.019]);
      front([.013,.769,.088,.069],[.615,.746,.1,.091],[.835,.736,.048,.107],[.72,.793,.12,.04]);
      this.stations = config.daily.stations.map(([name,goal,x,y],index) =>
        ({name,goal,index,x:x*this.width,y:y*this.height}));
      this.portals.push(rect([.44,.91,.12,.09]));
      for (const s of this.stations) this.portals.push({x:s.x-48,y:s.y-34,w:96,h:68});
    } else if (id === 'ruins') {
      block([0,0,.44,.225],[.56,0,.44,.225],[.44,0,.12,.11],[0,.22,.215,.14],[.785,.22,.215,.14],
        [0,.34,.105,.50],[.895,.34,.105,.50],[0,.835,.415,.165],[.585,.835,.415,.165],[.415,.94,.17,.06]);
    } else if (id === 'amber') {
      block([0,0,1,.225],[0,.22,.305,.09],[.695,.22,.305,.09],[0,.29,.085,.54],[.915,.29,.085,.54],
        [0,.68,.255,.32],[.745,.68,.255,.32],[0,.875,1,.125]);
    } else if (id === 'boss_ice') {
      ringArena(0.50, 0.51, 0.39, 0.36, true);
    } else if (id === 'boss_lightning') {
      ringArena(0.50, 0.48, 0.365, 0.335, true);
    } else if (id === 'boss_water') {
      ringArena(0.50, 0.495, 0.315, 0.375, true);
    } else if (id === 'boss_fire') {
      ringArena(0.50, 0.51, 0.345, 0.365, false);
    } else if (id === 'crystal') {
      block([0,0,1,.122],[0,0,.406,.255],[.584,0,.416,.255],[0,.25,.188,.163],
        [.812,.25,.188,.163],[0,.41,.111,.49],[.887,.41,.113,.49],
        [0,.85,1,.15],[0,.75,.174,.11],[.826,.75,.174,.11],[.26,.246,.048,.079],
        [.343,.238,.045,.055],[.685,.22,.047,.095],[.75,.27,.052,.106],
        [.175,.31,.07,.07],[.115,.55,.092,.089],[.186,.745,.083,.084],[.748,.733,.052,.098],
        [.43,.795,.139,.08],[.117,.4,.042,.063],[.85,.385,.05,.075]);
      front([.18,.66,.078,.121],[.75,.66,.058,.115],[.68,.174,.061,.089],[.332,.136,.059,.113],
        [.427,.707,.143,.111],[.105,.511,.105,.083]);
    } else if (id === 'hub' || id === 'park') {
      this.portals.push({x:616,y:214,w:144,h:112});
      if (id === 'hub' && imageName === 'c_rank_gate_staging_industrial') {
        block(
          [0, 0, 1, 0.215],
          [0.25, 0.20, 0.11, 0.055],
          [0.64, 0.20, 0.14, 0.055],
          [0, 0, 0.095, 1],
          [0.06, 0.54, 0.06, 0.13],
          [0.905, 0, 0.095, 1],
          [0.86, 0.54, 0.06, 0.11],
          [0.095, 0.385, 0.25, 0.052],
          [0.655, 0.385, 0.25, 0.052],
          [0, 0.84, 1, 0.16]
        );
      }
    }
  }

  addActor(key,x,y,facing=1,seated=false) {
    const [name,file,drawHeight] = this.config.actors[key];
    const ver = file === 'ahn_sangmin' ? '28' : '22';
    const actor = { key, x, y, name, drawHeight, facing, seated,
      sprite:loadSpriteImg('./assets/sprites/'+file+'.png?v='+ver) };
    this.actors.push(actor);
    return actor;
  }

  resolveCollision(entity) {
    resolveColliderRects(entity,this.width,this.height,this.colliders);
  }

  portalSlot(slot) {
    const table = {
      ruins: { top: [688, 172], boss: [688, 172], topLeft: [535, 220], left: [220, 425], right: [1156, 425], bottom: [688, 668] },
      amber: { top: [688, 225], boss: [688, 225], topLeft: [520, 235], left: [195, 345], right: [1180, 345], bottom: [688, 645] },
      crystal: { top: [688, 178], boss: [688, 178], topLeft: [555, 225], left: [290, 465], right: [1086, 465], bottom: [450, 600] },
      fork: { top: [688, 228], boss: [688, 228], topLeft: [500, 232], left: [295, 650], right: [1155, 505], bottom: [688, 675] },
      deep: { top: [688, 225], boss: [688, 225], topLeft: [485, 235], left: [270, 460], right: [1106, 460], bottom: [688, 665] },
      boss_ice: { bottom: [688, 655] },
      boss_lightning: { bottom: [688, 635] },
      boss_water: { bottom: [688, 665] },
      boss_fire: { bottom: [688, 635] },
    };
    const [bx, by] = (table[this.zoneId] && table[this.zoneId][slot]) || [688, 240];
    let x = bx, y = by;
    for (let step = 0; step < 18 && !this.canStand(x, y, 22); step++) {
      x += Math.sign(688 - x) * 14;
      y += Math.sign(430 - y) * 14;
    }
    return { x: Math.round(x), y: Math.round(y) };
  }

  setExitPortals(exits = []) {
    this.exitPortals = exits.map((ex) => {
      const pos = this.portalSlot(ex.slot);
      return { ...ex, x: pos.x, y: pos.y, w: 68, h: 68, radius: 44 };
    });
    this.portals = this.exitPortals.map((ep) => ({
      x: ep.x - 34,
      y: ep.y - 44,
      w: 68,
      h: 68,
      label: ep.label,
    }));
  }

  tickTrap(dt,p,vfx,scene) {
    if(!this.trap)this.trap={x:p.x,y:p.y,age:0};
    const f=this.trap;
    f.age+=dt;
    if(f.age<1.1)return;
    if(Math.hypot(p.x-f.x,p.y-f.y)<52 && p.takeDamage(this.config.effects.trapDamage,0,false,f)){
      scene.triggerShake(4,.12);
    }
    vfx.playFx?.('small_explosion', f.x, f.y, { scale: 0.9 });
    vfx.spawnPixelSparks(f.x,f.y,'#ff9b47',18,1.5);
    this.trap=null;
  }

  // Seek around solid scenery with a shared, cached flood field per body size.
  canStand(x,y,r) {
    return x>=r && x<=this.width-r && y>=r && y<=this.height-r &&
      !this.colliders.some(b => Math.max(b.x-x,0,x-b.x-b.w)**2 + Math.max(b.y-y,0,y-b.y-b.h)**2 < r*r);
  }

  waypoint(unit,target) {
    const r = unit.radius, dx = target.x-unit.x, dy = target.y-unit.y;
    const steps = Math.ceil(Math.hypot(dx,dy)/14);
    let clear = true;
    for (let i=1;i<steps;i++) {
      if (!this.canStand(unit.x+dx*i/steps,unit.y+dy*i/steps,r)) { clear=false; break; }
    }
    if (clear) return target;
    const size=32, cols=Math.ceil(this.width/size);
    this.fields ??= new Map();
    if (!this.fields.has(r)) {
      const cells = new Map();
      for (let y=size/2;y<this.height;y+=size) for (let x=size/2;x<this.width;x+=size) {
        if (this.canStand(x,y,r+1)) cells.set(Math.floor(y/size)*cols+Math.floor(x/size),{x,y});
      }
      for (const [key,p] of cells) p.neighbors=[-1,1,-cols,cols].map(d=>cells.get(key+d)).filter(Boolean);
      this.fields.set(r,{ cells:[...cells.values()], byKey:cells });
    }
    const field=this.fields.get(r);
    const nearest = point => {
      const cx=Math.floor(point.x/size), cy=Math.floor(point.y/size);
      const direct=field.byKey.get(cy*cols+cx);
      if (direct) return direct;
      let best=null, cost=Infinity;
      for (let oy=-1;oy<=1;oy++) for (let ox=-1;ox<=1;ox++) {
        const cand=field.byKey.get((cy+oy)*cols+(cx+ox));
        if (!cand) continue;
        const d=(cand.x-point.x)**2+(cand.y-point.y)**2;
        if (d<cost) { cost=d; best=cand; }
      }
      if (best) return best;
      for (const p of field.cells) {
        const d=(p.x-point.x)**2+(p.y-point.y)**2;
        if (d<cost) { cost=d; best=p; }
      }
      return best;
    };
    const key=Math.floor(target.y/size)*cols+Math.floor(target.x/size);
    if (field.key!==key) {
      field.key=key;
      for (const p of field.cells) p.next=null;
      const root=nearest(target);
      if (!root) return target;
      const queue=[root];
      root.next=root;
      for (let i=0;i<queue.length;i++) for (const n of queue[i].neighbors) {
        if (!n.next) { n.next=queue[i]; queue.push(n); }
      }
    }
    return nearest(unit)?.next ?? target;
  }

  renderFloor(ctx,camera,time,unused,vfx) {
    const x=-Math.round(camera.x), y=-Math.round(camera.y);
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    if (this.bg.naturalWidth) ctx.drawImage(this.bg,x,y,this.width,this.height);
    ctx.translate(x,y);
    if(this.trap){
      const f=this.trap;
      const u=Math.min(1,f.age/1.1);
      ctx.strokeStyle='#fb923c';ctx.lineWidth=2;
      ctx.setLineDash([7,5]);ctx.lineDashOffset=-time*48;
      ctx.beginPath();ctx.arc(f.x,f.y,52,0,Math.PI*2);ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle='rgba(249,115,22,0.14)';
      ctx.beginPath();ctx.arc(f.x,f.y,52*u,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle='#fde047';ctx.lineWidth=1.5;ctx.stroke();
    }
    for (const s of this.stations) {
      const color=s.done?'#6ee7b7':'#7dd3fc';
      ctx.strokeStyle=color;
      ctx.lineWidth=2;
      ctx.beginPath(); ctx.ellipse(s.x,s.y+9,41,15,0,0,Math.PI*2); ctx.stroke();
      ctx.fillStyle='#071c30ea'; ctx.fillRect(s.x-56,s.y-66,112,24);
      ctx.textAlign='center'; ctx.font='bold 12px Segoe UI'; ctx.fillStyle=color;
      ctx.fillText((s.done?'✓ ':'[E] ')+s.name,s.x,s.y-50);
    }
    if (this.zoneId === 'hub' && this.campMatImg?.naturalWidth > 0) {
      const { cx, cy, mw } = this.campMatPos || { cx: 455, cy: 552, mw: 320 };
      const mh = Math.round((mw * this.campMatImg.naturalHeight) / this.campMatImg.naturalWidth);
      const mx = Math.round(cx - mw / 2);
      const my = Math.round(cy - mh / 2);
      ctx.fillStyle = 'rgba(2, 6, 23, 0.28)';
      ctx.beginPath();
      ctx.ellipse(cx, my + mh - 6, Math.round(mw * 0.44), Math.round(mh * 0.18), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(this.campMatImg, mx, my, mw, mh);
    }
    ctx.restore();
    if (this.zoneId==='hub'||this.zoneId==='park') vfx.drawPortal(ctx,camera,688,278,time,'blue',1.55);
    for (const ep of this.exitPortals) {
      vfx?.drawPortal?.(ctx, camera, ep.x, ep.y, time, ep.style, ep.room === 5 ? 1.38 : 1.08);
    }
    for (const e of this.enemies) e.drawWarning(ctx,camera,vfx);
  }

  renderPortalLabels(ctx, camera) {
    ctx.save();
    ctx.font = 'bold 11.5px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    if (this.zoneId === 'hub') {
      const px = Math.round(688 - camera.x);
      const ly = Math.max(24, Math.round(278 - camera.y - 82));
      const lbl = this.nearHubGate && this.hubGateLabel ? this.hubGateLabel : '[ Cổng Hạng C ]';
      const tw = Math.ceil(ctx.measureText(lbl).width);
      ctx.fillStyle = this.nearHubGate ? 'rgba(6, 28, 56, 0.94)' : 'rgba(6, 16, 32, 0.84)';
      ctx.fillRect(px - Math.round(tw / 2) - 8, ly - 13, tw + 16, 18);
      ctx.strokeStyle = this.nearHubGate ? '#7dd3fc' : '#38bdf8';
      ctx.lineWidth = this.nearHubGate ? 1.5 : 1;
      ctx.strokeRect(px - Math.round(tw / 2) - 8, ly - 13, tw + 16, 18);
      ctx.fillStyle = this.nearHubGate ? '#ffffff' : '#bae6fd';
      ctx.fillText(lbl, px, ly);
    }
    if (this.exitPortals?.length) {
      for (const ep of this.exitPortals) {
        const isNear = this.nearPortal === ep;
        const px = Math.round(ep.x - camera.x);
        const ly = Math.max(24, Math.min(camera.height - 16, Math.round(ep.y - camera.y - (ep.room === 5 ? 84 : 68))));
        const lbl = isNear ? `[E / F] Bước vào ${ep.label.replace(/^\[|\]$/g, '')}` : ep.label;
        const tw = Math.ceil(ctx.measureText(lbl).width);
        ctx.fillStyle = ep.room === 5 ? (isNear ? 'rgba(68, 10, 26, 0.95)' : 'rgba(42, 8, 18, 0.9)') : (isNear ? 'rgba(8, 28, 54, 0.95)' : 'rgba(6, 16, 32, 0.88)');
        ctx.fillRect(px - Math.round(tw / 2) - 8, ly - 13, tw + 16, 18);
        ctx.strokeStyle = isNear ? '#ffffff' : (ep.room === 5 ? '#fb7185' : ep.style === 'green' ? '#34d399' : '#38bdf8');
        ctx.lineWidth = isNear ? 1.5 : 1;
        ctx.strokeRect(px - Math.round(tw / 2) - 8, ly - 13, tw + 16, 18);
        ctx.fillStyle = isNear ? '#ffffff' : (ep.room === 5 ? '#fecdd3' : ep.style === 'green' ? '#a7f3d0' : '#e0f2fe');
        ctx.fillText(lbl, px, ly);
      }
    }
    ctx.restore();
  }

  getYSortRenderables(_eye, _cleared, _vfx, time, player) {
    const chestItems = this.chest ? [{
      baseY: this.chest.y + 12,
      draw: (ctx, cam) => {
        const sx = Math.round(this.chest.x - cam.x);
        const sy = Math.round(this.chest.y - cam.y);
        const prev = ctx.imageSmoothingEnabled;
        ctx.imageSmoothingEnabled = false;
        ctx.fillStyle = 'rgba(2, 6, 23, 0.56)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + 6, 32, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        if (this.chestImg?.naturalWidth > 0) {
          const sw = this.chestImg.naturalWidth / 2;
          const sh = this.chestImg.naturalHeight;
          const dh = 62;
          const dw = Math.round((dh * sw) / sh);
          const opened = this.chest.state === 'opened';
          const shaking = this.chest.state === 'opening';
          const shakeX = shaking ? Math.round(Math.sin((time || 0) * 78) * 3) : 0;
          ctx.save();
          ctx.translate(sx + shakeX, sy + 10);
          if (shaking) ctx.scale(1.06, 0.94);
          ctx.drawImage(this.chestImg, opened ? sw : 0, 0, sw, sh, -Math.round(dw / 2), -dh, dw, dh);
          ctx.restore();
        }
        if (this.chest.state === 'closed') {
          const tNow = time || 0;
          for (let i = 0; i < 4; i++) {
            const ph = tNow * 3.4 + i * 1.57;
            if (Math.sin(ph) < -0.15) continue;
            const px = sx + Math.round(Math.cos(ph * 0.7 + i) * 14);
            const py = sy - 18 + Math.round(Math.sin(ph * 1.1) * 6);
            ctx.fillStyle = i % 2 === 0 ? '#e0f2fe' : '#38bdf8';
            ctx.fillRect(px - 1, py - 1, 3, 3);
          }
          const lbl = this.config?.text?.chest || '[E] Mở Rương';
          ctx.font = 'bold 11.5px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          const tw = Math.ceil(ctx.measureText(lbl).width);
          ctx.fillStyle = 'rgba(5, 13, 28, 0.88)';
          ctx.fillRect(sx - Math.round(tw / 2) - 7, sy - 76, tw + 14, 18);
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1;
          ctx.strokeRect(sx - Math.round(tw / 2) - 7, sy - 76, tw + 14, 18);
          ctx.fillStyle = '#bae6fd';
          ctx.fillText(lbl, sx, sy - 63);
        }
        ctx.imageSmoothingEnabled = prev;
      },
    }] : [];
    return [
      ...(this.jinAhNpc ? [jinAhRenderable(this.jinAhNpc, player)] : []),
      ...chestItems,
      ...this.foregroundZones.map(b=>({baseY:b.baseY??b.y+b.h,draw:(ctx,cam)=>{
        if (!this.bg.naturalWidth) return;
        const kx=this.bg.naturalWidth/this.width,ky=this.bg.naturalHeight/this.height;
        ctx.drawImage(this.bg,b.x*kx,b.y*ky,b.w*kx,b.h*ky,b.x-Math.round(cam.x),b.y-Math.round(cam.y),b.w,b.h);
      }})),
      ...this.actors.map(a=>({baseY:a.y+12,draw:(ctx,cam,t)=>{
        const sx = Math.round(a.x - cam.x);
        const sy = Math.round(a.y - cam.y);
        if (a.campSeated) {
          const hop = a.shockHop > 0 ? -Math.sin((1 - a.shockHop / 0.36) * Math.PI) * 10 : 0;
          const sway = Math.sin((t || 0) * 2.2 + (a.x || 0) * 0.05) * 0.7;
          const prevS = ctx.imageSmoothingEnabled;
          ctx.imageSmoothingEnabled = false;
          ctx.fillStyle = 'rgba(2, 6, 23, 0.34)';
          ctx.beginPath();
          ctx.ellipse(sx, sy + 9, 13, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          if (a.sprite?.complete && a.sprite.naturalHeight > 0) {
            const dh = a.drawHeight || 44;
            const dw = Math.round(dh * (a.sprite.naturalWidth / a.sprite.naturalHeight));
            ctx.save();
            ctx.translate(sx, Math.round(sy - 8 + hop + sway));
            ctx.scale(a.facing || 1, 0.94);
            ctx.drawImage(a.sprite, -Math.round(dw / 2), -Math.round(dh / 2), dw, dh);
            ctx.restore();
          }
          if (a.name && !a.pixelEmote) {
            ctx.save();
            ctx.font = 'bold 10px "Segoe UI", sans-serif';
            ctx.textAlign = 'center';
            const nw = Math.ceil(ctx.measureText(a.name).width);
            ctx.fillStyle = 'rgba(2, 6, 23, 0.8)';
            ctx.fillRect(sx - Math.round(nw / 2) - 4, sy - (a.drawHeight || 44) + 2, nw + 8, 14);
            ctx.fillStyle = a.key === 'han' ? '#fde047' : '#e2e8f0';
            ctx.fillText(a.name, sx, sy - (a.drawHeight || 44) + 12);
            ctx.restore();
          }
          ctx.imageSmoothingEnabled = prevS;
        } else if (!a.seated) {
          drawLabeledChibiNpc(ctx,cam,a,t);
        } else {
          drawCafeGuest(ctx,cam,a,a.sprite,t,a.key==='han'?'han':'jinho');
          ctx.save();ctx.textAlign='center';ctx.font='bold 11px Segoe UI';
          if (!a.pixelEmote) {
            ctx.fillStyle='#051020db';ctx.fillRect(a.x-cam.x-50,a.y-cam.y-58,100,17);
            ctx.fillStyle='#a8ecff';ctx.fillText(a.name,a.x-cam.x,a.y-cam.y-46);
          }
          ctx.restore();
        }
        if (a.bubbleTimer > 0 && a.bubbleText) {
          const by = sy - (a.drawHeight || 44) - (a.pixelEmote ? 26 : 16);
          ctx.save();
          ctx.font = 'bold 10px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          const tw = Math.ceil(ctx.measureText(a.bubbleText).width);
          ctx.fillStyle = 'rgba(8, 18, 36, 0.92)';
          ctx.fillRect(sx - Math.round(tw / 2) - 6, by - 12, tw + 12, 16);
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1;
          ctx.strokeRect(sx - Math.round(tw / 2) - 6, by - 12, tw + 12, 16);
          ctx.fillStyle = '#f8fafc';
          ctx.fillText(a.bubbleText, sx, by);
          ctx.restore();
        }
      }})),
      ...(this.allyJinHo ? [{ baseY: this.allyJinHo.y + 12, draw: (ctx, cam, t) => this.allyJinHo.draw(ctx, cam, t) }] : []),
      ...this.enemies.filter(e=>e.hp>0).map(e=>({baseY:e.y+10,draw:(ctx,cam,t)=>e.draw(ctx,cam,t)}))
    ];
  }

  renderLighting(ctx,camera) {
    if(!this.guardian)return;
    ctx.save();
    ctx.translate(-Math.round(camera.x),-Math.round(camera.y));
    weather(ctx,this.guardian);
    ctx.restore();
  }
  renderDebugOverlay(ctx,camera,mouse) {
    renderZoneDebugOverlay(ctx,camera,'C7 '+this.zoneId,this.width,this.height,this,mouse);
  }
}

/**
 * Chapter 5 Scene 2: S-Rank Demon Castle Entrance Arena (demon_castle_entrance.png, 1360x765)
 * - 2.5D perimeter ruins, broken iron fence, demon gate, brazier colliders, and edge foregroundZones.
 * - 5 fire/brazier flames (flameOnly: true) + drifting lava embers + crimson lava glow + Exit Portal.
 */
export class DemonCastleMap {
  constructor() {
    this.zoneId = 'demon_castle_entrance';
    this.width = 1360;
    this.height = 765;

    this.bgImage = new Image();
    this.bgLoaded = false;
    this.bgImage.onload = () => {
      this.bgLoaded = true;
    };
    this.bgImage.src = './assets/maps/demon_castle_entrance.png?v=16';

    this.spawnPoint = {
      x: Math.round(0.50 * this.width),
      y: Math.round(0.76 * this.height),
    };
    this.gateInspectPos = {
      x: Math.round(0.50 * this.width),
      y: Math.round(0.365 * this.height),
    };

    const toPx = (r) => ({
      x: Math.round(r.nx * this.width),
      y: Math.round(r.ny * this.height),
      w: Math.round(r.nw * this.width),
      h: Math.round(r.nh * this.height),
      ...(r.baseY !== undefined ? { baseY: Math.round(r.baseY * this.height) } : {}),
    });

    this.colliders = [
      // Top Demon Castle walls & sealed Iron Gate
      { nx: 0.0, ny: 0.0, nw: 1.0, nh: 0.34 },
      // Side ruined castle walls & lava chasms
      { nx: 0.0, ny: 0.0, nw: 0.165, nh: 1.0 },
      { nx: 0.835, ny: 0.0, nw: 0.165, nh: 1.0 },
      { nx: 0.16, ny: 0.32, nw: 0.095, nh: 0.10 },
      { nx: 0.745, ny: 0.32, nw: 0.095, nh: 0.10 },
      // Bottom perimeter walls & chasms (wide flat arena interior stays open)
      { nx: 0.0, ny: 0.855, nw: 1.0, nh: 0.145 },
      { nx: 0.15, ny: 0.72, nw: 0.125, nh: 0.16 },
      { nx: 0.725, ny: 0.72, nw: 0.125, nh: 0.16 },
      // Stone brazier bases
      { nx: 0.36, ny: 0.305, nw: 0.046, nh: 0.048 },
      { nx: 0.594, ny: 0.305, nw: 0.046, nh: 0.048 },
      { nx: 0.158, ny: 0.445, nw: 0.048, nh: 0.055 },
    ].map(toPx);

    this.stairZones = [];
    this.foregroundZones = [
      // Low bottom wall ledges flanking the center exit (never touching center exit portal!)
      { nx: 0.21, ny: 0.84, nw: 0.13, nh: 0.09, baseY: 0.94 },
      { nx: 0.66, ny: 0.84, nw: 0.13, nh: 0.09, baseY: 0.94 },
    ].map(toPx);

    this.portals = [
      {
        id: 'c5_exit_dungeon',
        ...toPx({ nx: 0.44, ny: 0.71, nw: 0.12, nh: 0.11 }),
        cx: Math.round(0.50 * this.width),
        cy: Math.round(0.775 * this.height),
        portalFootY: Math.round(0.79 * this.height),
        portalScale: 1.25,
        labelOffsetY: 94,
        style: 'green',
        label: 'Bước qua Cổng Thoát — Rút lui cày cấp',
      },
    ];

    this.braziers = [
      { x: Math.round(0.382 * this.width), y: Math.round(0.326 * this.height), scale: 0.56 },
      { x: Math.round(0.616 * this.width), y: Math.round(0.326 * this.height), scale: 0.56 },
      { x: Math.round(0.181 * this.width), y: Math.round(0.472 * this.height), scale: 0.54 },
      { x: Math.round(0.394 * this.width), y: Math.round(0.896 * this.height), scale: 0.60 },
      { x: Math.round(0.605 * this.width), y: Math.round(0.896 * this.height), scale: 0.60 },
    ];

    this.embers = Array.from({ length: 34 }, (_, i) => ({
      x: 160 + ((i * 197) % 1040),
      y: 180 + ((i * 131) % 520),
      vx: 28 + (i % 5) * 14,
      vy: -22 - (i % 4) * 10,
      size: i % 3 === 0 ? 3 : 2,
      phase: i * 0.7,
    }));
  }

  resolveCollision(entity) {
    const r = entity.radius;
    entity.x = Math.max(r + 12, Math.min(this.width - r - 12, entity.x));
    entity.y = Math.max(r + 12, Math.min(this.height - r - 12, entity.y));
    for (const c of this.colliders) {
      SeoulCafeMap.prototype._pushOutAABB.call(this, entity, c);
    }
  }

  isNearDemonGate(wx, wy, maxDist = 115) {
    return Math.hypot(wx - this.gateInspectPos.x, wy - this.gateInspectPos.y) <= maxDist;
  }

  getActivePortalNear(wx, wy, exitOpen = false) {
    if (!exitOpen) return null;
    const p = this.portals[0];
    if (Math.hypot(wx - p.cx, wy - p.cy) <= 78) return p;
    return null;
  }

  update(dt) {
    for (const em of this.embers) {
      em.x += em.vx * dt;
      em.y += em.vy * dt;
      em.phase += dt * 3;
      if (em.x > this.width - 60) em.x = 120;
      if (em.y < 80) em.y = this.height - 60;
    }
  }

  renderFloor(ctx, camera, time, exitOpen = false, vfx = null) {
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    const ox = -Math.round(camera.x);
    const oy = -Math.round(camera.y);

    if (this.bgLoaded && this.bgImage.naturalWidth > 0) {
      ctx.drawImage(this.bgImage, ox, oy, this.width, this.height);
    } else {
      ctx.fillStyle = '#180a08';
      ctx.fillRect(0, 0, camera.width, camera.height);
    }

    // Flickering crimson lava glow at top gate & magma cracks
    const pulse = 0.24 + Math.sin(time * 4.5) * 0.08;
    const g = ctx.createRadialGradient(
      ox + this.width * 0.5,
      oy + this.height * 0.25,
      14,
      ox + this.width * 0.5,
      oy + this.height * 0.25,
      240
    );
    g.addColorStop(0, `rgba(239, 68, 68, ${(pulse + 0.14).toFixed(2)})`);
    g.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(ox + this.width * 0.25, oy + 40, this.width * 0.5, 320);

    if (exitOpen && vfx?.drawPortal) {
      const p = this.portals[0];
      vfx.drawPortal(ctx, camera, p.cx, p.portalFootY, time, 'green', p.portalScale);
    }

    ctx.imageSmoothingEnabled = prevSmooth;
  }

  getYSortRenderables(_bossEye, _cleared, vfx, timeSec = 0) {
    const items = [];
    if (this.bgLoaded && this.bgImage.naturalWidth > 0) {
      for (const fg of this.foregroundZones) {
        items.push({
          baseY: fg.baseY,
          draw: (ctx, cam) => {
            const ox = -Math.round(cam.x);
            const oy = -Math.round(cam.y);
            ctx.drawImage(this.bgImage, fg.x, fg.y, fg.w, fg.h, ox + fg.x, oy + fg.y, fg.w, fg.h);
          },
        });
      }
    }

    for (const br of this.braziers) {
      items.push({
        baseY: br.y + 4,
        draw: (ctx, cam) => {
          vfx?.drawBrazierFlame?.(ctx, cam, br.x, br.y, timeSec, br.scale);
        },
      });
    }
    return items;
  }

  renderLighting(ctx, camera) {
    const ox = -Math.round(camera.x);
    const oy = -Math.round(camera.y);
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    for (const em of this.embers) {
      ctx.globalAlpha = 0.45 + Math.sin(em.phase) * 0.35;
      ctx.fillStyle = em.size > 2 ? '#fb923c' : '#fde047';
      ctx.fillRect(Math.round(ox + em.x), Math.round(oy + em.y), em.size, em.size);
    }
    ctx.restore();
    ctx.imageSmoothingEnabled = prevSmooth;
  }

  renderPortalLabels(ctx, camera, _time, exitOpen = false) {
    if (!exitOpen) return;
    const p = this.portals[0];
    const px = Math.round(p.cx - camera.x);
    const ly = Math.max(26, Math.round(p.portalFootY - camera.y - p.labelOffsetY));
    ctx.save();
    ctx.font = 'bold 11.5px "Segoe UI", sans-serif';
    const tw = Math.ceil(ctx.measureText(p.label).width);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(5, 18, 14, 0.88)';
    ctx.fillRect(px - Math.round(tw / 2) - 8, ly - 13, tw + 16, 18);
    ctx.fillStyle = '#6ee7b7';
    ctx.fillText(p.label, px, ly);
    ctx.restore();
  }

  renderDebugOverlay(ctx, camera, mouseWorld = { x: 0, y: 0 }) {
    Chapter4Map.prototype.renderDebugOverlay.call(this, ctx, camera, mouseWorld);
  }
}

// Jin-Ah uses the same ground line as the player, even in the enlarged apartment scenes.
function jinAhRenderable(npc, player) {
  const playerHeight = Math.round(player.drawHeight * player.renderScale);
  const height = Math.ceil(playerHeight * npc.heightRatio);
  const feet = npc.y - 8 + Math.round(playerHeight / 2);
  npc.drawHeight = height;
  return {
    baseY: npc.y + 12,
    draw(ctx, camera) {
      const image = npc.sprite;
      if (!image?.naturalHeight) return;
      const x = Math.round(npc.x - camera.x);
      const y = Math.round(feet - camera.y);
      const width = Math.round(height * image.naturalWidth / image.naturalHeight);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.ellipse(x, y - 1, width / 2, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(image, x - Math.round(width / 2), y - height, width, height);
      if (!npc.pixelEmote) {
        ctx.font = 'bold 11px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#090b10';
        ctx.fillText(npc.name, x + 1, y - height - 5);
        ctx.fillStyle = '#fbcfe8';
        ctx.fillText(npc.name, x, y - height - 6);
      }
      ctx.restore();
    },
  };
}

const spriteImgCache = new Map();

function loadSpriteImg(src) {
  let img = spriteImgCache.get(src);
  if (img) return img;
  img = new Image();
  img.src = src;
  spriteImgCache.set(src, img);
  return img;
}

function drawLabeledChibiNpc(ctx, camera, npc, timeSec = 0) {
  if (!npc || npc.visible === false || npc.hidden) return;
  const shiver =
    npc.tremble && Math.sin(timeSec * 4.5 + (npc.x || 0) * 0.1) > 0.2
      ? Math.round(Math.sin(timeSec * 48))
      : 0;
  const sx = Math.round(npc.x - camera.x + shiver);
  const sy = Math.round(npc.y - camera.y);
  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 11, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  const img = npc.sprite;
  const dh = npc.drawHeight || 46;
  const bowOffset = npc.bowed ? 2 : 0;
  const bob = npc.isMoving ? Math.abs(Math.sin((npc.walkTime || timeSec) * 11)) * -3.5 : 0;
  if (img && img.complete && img.naturalHeight > 0) {
    const aspect = img.naturalWidth / img.naturalHeight;
    const dw = Math.round(dh * aspect);
    ctx.save();
    ctx.globalAlpha = npc.alpha ?? 1;
    ctx.translate(sx, Math.round(sy - 8 + bob + bowOffset));
    ctx.scale(npc.facing || 1, npc.bowed ? 0.94 : 1);
    ctx.drawImage(img, -Math.round(dw / 2), -Math.round(dh / 2), dw, dh);
    ctx.restore();
  } else {
    ctx.fillStyle = npc.fallbackColor || '#64748b';
    ctx.beginPath();
    ctx.arc(sx, sy - 8, 12, 0, Math.PI * 2);
    ctx.fill();
  }

  if (npc.name && (npc.alpha ?? 1) > 0.2) {
    ctx.save();
    ctx.globalAlpha = npc.alpha ?? 1;
    ctx.font = 'bold 10px "Segoe UI", sans-serif';
    const nw = Math.ceil(ctx.measureText(npc.name).width);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(2, 6, 23, 0.8)';
    ctx.fillRect(sx - Math.round(nw / 2) - 4, sy - dh + 4, nw + 8, 14);
    ctx.fillStyle = npc.nameColor || '#e2e8f0';
    ctx.fillText(npc.name, sx, sy - dh + 14);
    ctx.restore();
  }

  ctx.imageSmoothingEnabled = prevSmooth;
}

/**
 * Chapter 6 Scene 1: D-Rank Gate Gathering Park (assets/maps/d_rank_gate_meeting.png?v=19).
 * 2.5D F9-verified colliders + unobstructed Blue D-Rank Portal + Cartenon survivors & Kang Tae-Shik.
 */
export class DRankParkMap {
  constructor() {
    this.zoneId = 'd_rank_park';
    this.width = 1376;
    this.height = 768;
    this.bgImage = new Image();
    this.bgLoaded = false;
    this.bgImage.onload = () => {
      this.bgLoaded = true;
    };
    this.bgImage.src = './assets/maps/d_rank_gate_meeting.png?v=19';

    const toPx = (r) => ({
      x: Math.round(r.nx * this.width),
      y: Math.round(r.ny * this.height),
      w: Math.round(r.nw * this.width),
      h: Math.round(r.nh * this.height),
      ...(r.baseNy !== undefined ? { baseY: Math.round(r.baseNy * this.height) } : {}),
    });

    this.colliders = [
      // Outer buildings, street borders, and top stairs
      { nx: 0.0, ny: 0.0, nw: 1.0, nh: 0.075 },
      { nx: 0.0, ny: 0.0, nw: 0.095, nh: 0.92 },
      { nx: 0.905, ny: 0.0, nw: 0.095, nh: 0.92 },
      { nx: 0.0, ny: 0.87, nw: 0.142, nh: 0.13 },
      { nx: 0.86, ny: 0.87, nw: 0.14, nh: 0.13 },
      // Bottom outer fence/hedges & avenue cap
      { nx: 0.142, ny: 0.895, nw: 0.298, nh: 0.105 },
      { nx: 0.56, ny: 0.895, nw: 0.30, nh: 0.105 },
      { nx: 0.44, ny: 0.95, nw: 0.12, nh: 0.05 },

      // Upper-left lawn props (fence, tree trunk, bench, road-side iron fence)
      { nx: 0.095, ny: 0.075, nw: 0.20, nh: 0.075 },
      { nx: 0.11, ny: 0.12, nw: 0.085, nh: 0.145 },
      { nx: 0.20, ny: 0.21, nw: 0.065, nh: 0.045 },
      { nx: 0.10, ny: 0.34, nw: 0.16, nh: 0.045 },

      // Upper-right lawn props (fence, tree trunk, bench, road-side iron fence)
      { nx: 0.705, ny: 0.075, nw: 0.20, nh: 0.075 },
      { nx: 0.805, ny: 0.12, nw: 0.085, nh: 0.145 },
      { nx: 0.735, ny: 0.21, nw: 0.065, nh: 0.045 },
      { nx: 0.74, ny: 0.34, nw: 0.16, nh: 0.045 },

      // Lower-left park props ONLY (dirt paths & grass around 0.15..0.44 stay open to walk!)
      { nx: 0.145, ny: 0.56, nw: 0.135, nh: 0.032 },
      { nx: 0.102, ny: 0.61, nw: 0.062, nh: 0.092 },
      { nx: 0.166, ny: 0.635, nw: 0.068, nh: 0.038 },
      { nx: 0.10, ny: 0.78, nw: 0.055, nh: 0.08 },
      { nx: 0.295, ny: 0.72, nw: 0.135, nh: 0.032 },

      // Lower-right park props ONLY (dirt paths & grass around 0.56..0.85 stay open to walk!)
      { nx: 0.72, ny: 0.56, nw: 0.135, nh: 0.032 },
      { nx: 0.836, ny: 0.61, nw: 0.062, nh: 0.092 },
      { nx: 0.766, ny: 0.635, nw: 0.068, nh: 0.038 },
      { nx: 0.845, ny: 0.78, nw: 0.055, nh: 0.08 },
      { nx: 0.57, ny: 0.72, nw: 0.135, nh: 0.032 },

      // Top courtyard side barriers (center 0.44..0.56 stays wide open to D-Rank portal)
      { nx: 0.295, ny: 0.292, nw: 0.145, nh: 0.042 },
      { nx: 0.56, ny: 0.292, nw: 0.145, nh: 0.042 },
    ].map(toPx);

    this.stairZones = [];
    this.foregroundZones = [];

    this.spawnPoint = {
      x: Math.round(0.5 * this.width),
      y: Math.round(0.82 * this.height),
    };

    this.portals = [
      {
        id: 'd_rank_park_gate',
        cx: Math.round(0.5 * this.width),
        cy: Math.round(0.205 * this.height),
        portalFootY: Math.round(0.245 * this.height),
        portalScale: 1.06,
        label: 'Bước vào Cổng Hầm Ngục Hạng D',
        labelOffsetY: 94,
      },
    ];

    this.sprites = {
      song: loadSpriteImg('./assets/sprites/song_chiyul.png'),
      joohee: loadSpriteImg('./assets/sprites/lee_joohee.png'),
      sangshik: loadSpriteImg('./assets/sprites/kim_sangshik.png'),
      kang: loadSpriteImg('./assets/sprites/kang_taeshik.png?v=19'),
      prisoner: loadSpriteImg('./assets/sprites/prisoner_hunter.png'),
      raid1: loadSpriteImg('./assets/sprites/raid_hunter_1.png'),
      raid2: loadSpriteImg('./assets/sprites/raid_hunter_2.png'),
    };

    this.npcs = [];
    this.reset();
  }

  reset() {
    this.npcs = [
      {
        id: 'song',
        name: 'Song Chi-Yul',
        nameColor: '#fdba74',
        sprite: this.sprites.song,
        x: Math.round(0.415 * this.width),
        y: Math.round(0.47 * this.height),
        drawHeight: 46,
        facing: 1,
        walkTime: 0,
        isMoving: false,
      },
      {
        id: 'joohee',
        name: 'Lee Joo-Hee',
        nameColor: '#86efac',
        sprite: this.sprites.joohee,
        x: Math.round(0.465 * this.width),
        y: Math.round(0.53 * this.height),
        drawHeight: 43,
        facing: 1,
        walkTime: 0,
        isMoving: false,
      },
      {
        id: 'sangshik',
        name: 'Kim Sang-Shik',
        nameColor: '#cbd5e1',
        sprite: this.sprites.sangshik,
        x: Math.round(0.375 * this.width),
        y: Math.round(0.55 * this.height),
        drawHeight: 46,
        facing: 1,
        walkTime: 0,
        isMoving: false,
      },
      {
        id: 'raid1',
        name: '[Thợ săn 1]',
        nameColor: '#93c5fd',
        sprite: this.sprites.raid1,
        x: Math.round(0.335 * this.width),
        y: Math.round(0.45 * this.height),
        drawHeight: 46,
        facing: 1,
        walkTime: 0,
        isMoving: false,
      },
      {
        id: 'raid2',
        name: '[Thợ săn 2]',
        nameColor: '#93c5fd',
        sprite: this.sprites.raid2,
        x: Math.round(0.325 * this.width),
        y: Math.round(0.515 * this.height),
        drawHeight: 46,
        facing: 1,
        walkTime: 0,
        isMoving: false,
      },
      {
        id: 'kang',
        name: 'Kang Tae-Shik',
        nameColor: '#c084fc',
        sprite: this.sprites.kang,
        x: Math.round(0.545 * this.width),
        y: Math.round(0.48 * this.height),
        drawHeight: 46,
        facing: -1,
        walkTime: 0,
        isMoving: false,
      },
      {
        id: 'prisoner1',
        name: '[Tù nhân 1]',
        nameColor: '#94a3b8',
        sprite: this.sprites.prisoner,
        x: Math.round(0.605 * this.width),
        y: Math.round(0.45 * this.height),
        drawHeight: 46,
        facing: -1,
        walkTime: 0,
        isMoving: false,
      },
      {
        id: 'prisoner2',
        name: '[Tù nhân 2]',
        nameColor: '#94a3b8',
        sprite: this.sprites.prisoner,
        x: Math.round(0.64 * this.width),
        y: Math.round(0.515 * this.height),
        drawHeight: 46,
        facing: -1,
        walkTime: 0,
        isMoving: false,
      },
      {
        id: 'prisoner3',
        name: '[Tù nhân 3]',
        nameColor: '#94a3b8',
        sprite: this.sprites.prisoner,
        x: Math.round(0.595 * this.width),
        y: Math.round(0.575 * this.height),
        drawHeight: 46,
        facing: -1,
        walkTime: 0,
        isMoving: false,
      },
    ];
  }

  getNpc(id) {
    return this.npcs.find((n) => n.id === id) || null;
  }

  resolveCollision(entity) {
    resolveColliderRects(entity, this.width, this.height, this.colliders);
  }

  isNearReunionGroup(wx, wy) {
    return Math.hypot(wx - Math.round(0.5 * this.width), wy - Math.round(0.52 * this.height)) <= 135;
  }

  getActivePortalNear(wx, wy, gateOpen = false) {
    if (!gateOpen) return null;
    const p = this.portals[0];
    if (Math.hypot(wx - p.cx, wy - p.portalFootY) <= 78) return p;
    return null;
  }

  update() {}

  renderFloor(ctx, camera, time, gateOpen = false, vfx = null) {
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    const ox = -Math.round(camera.x);
    const oy = -Math.round(camera.y);
    if (this.bgLoaded && this.bgImage.naturalWidth > 0) {
      ctx.drawImage(this.bgImage, ox, oy, this.width, this.height);
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, camera.width, camera.height);
    }

    if (vfx?.drawPortal) {
      const p = this.portals[0];
      vfx.drawPortal(
        ctx,
        camera,
        p.cx,
        p.portalFootY,
        time,
        'blue',
        gateOpen ? p.portalScale : p.portalScale * 0.85
      );
    }
    ctx.imageSmoothingEnabled = prevSmooth;
  }

  getYSortRenderables(_eye, _cleared, _vfx, timeSec = 0) {
    return this.npcs.map((npc) => ({
      baseY: npc.y + 12,
      draw: (ctx, cam) => drawLabeledChibiNpc(ctx, cam, npc, timeSec),
    }));
  }

  renderLighting() {}

  renderPortalLabels(ctx, camera, _time, gateOpen = false) {
    if (!gateOpen) return;
    const p = this.portals[0];
    const px = Math.round(p.cx - camera.x);
    const ly = Math.max(24, Math.round(p.portalFootY - camera.y - p.labelOffsetY));
    ctx.save();
    ctx.font = 'bold 11.5px "Segoe UI", sans-serif';
    const tw = Math.ceil(ctx.measureText(p.label).width);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(7, 14, 30, 0.88)';
    ctx.fillRect(px - Math.round(tw / 2) - 8, ly - 13, tw + 16, 18);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText(p.label, px, ly);
    ctx.restore();
  }

  renderDebugOverlay(ctx, camera, mouseWorld = { x: 0, y: 0 }) {
    Chapter4Map.prototype.renderDebugOverlay.call(this, ctx, camera, mouseWorld);
  }
}

/**
 * Chapter 6 Scene 2: D-Rank Goblin Dungeon Fork (assets/maps/d_rank_dungeon_fork.png?v=19).
 * 2.5D F9-verified rock ridges, crates, stairs, pillar foregrounds, flame-only campfires/torches & split sequence.
 */
export class DRankForkMap {
  constructor() {
    this.zoneId = 'd_rank_fork';
    this.width = 1376;
    this.height = 768;
    this.bgImage = new Image();
    this.bgLoaded = false;
    this.bgImage.onload = () => {
      this.bgLoaded = true;
    };
    this.bgImage.src = './assets/maps/d_rank_dungeon_fork.png?v=19';

    this.goblinSprite = loadSpriteImg('./assets/sprites/goblin_warrior.png');

    const toPx = (r) => ({
      x: Math.round(r.nx * this.width),
      y: Math.round(r.ny * this.height),
      w: Math.round(r.nw * this.width),
      h: Math.round(r.nh * this.height),
      ...(r.baseNy !== undefined ? { baseY: Math.round(r.baseNy * this.height) } : {}),
    });

    this.colliders = [
      // Cave perimeter walls (leaving top-left tunnel approach open to portal)
      { nx: 0.0, ny: 0.0, nw: 1.0, nh: 0.215 },
      { nx: 0.0, ny: 0.0, nw: 0.04, nh: 1.0 },
      { nx: 0.955, ny: 0.0, nw: 0.045, nh: 1.0 },
      { nx: 0.0, ny: 0.88, nw: 0.44, nh: 0.12 },
      { nx: 0.56, ny: 0.88, nw: 0.44, nh: 0.12 },
      { nx: 0.44, ny: 0.935, nw: 0.12, nh: 0.065 },
      // Two mid-cave rocky ridges creating branches + stairs corridor
      { nx: 0.04, ny: 0.415, nw: 0.30, nh: 0.17 },
      { nx: 0.64, ny: 0.42, nw: 0.148, nh: 0.165 },
      // Crates, barricades, tents & pillar bases
      { nx: 0.04, ny: 0.25, nw: 0.07, nh: 0.125 },
      { nx: 0.38, ny: 0.25, nw: 0.065, nh: 0.075 },
      { nx: 0.525, ny: 0.255, nw: 0.065, nh: 0.075 },
      { nx: 0.665, ny: 0.285, nw: 0.038, nh: 0.048 },
      { nx: 0.885, ny: 0.23, nw: 0.07, nh: 0.115 },
      { nx: 0.04, ny: 0.625, nw: 0.09, nh: 0.125 },
      { nx: 0.04, ny: 0.775, nw: 0.065, nh: 0.105 },
      { nx: 0.724, ny: 0.70, nw: 0.04, nh: 0.07 },
      { nx: 0.885, ny: 0.61, nw: 0.07, nh: 0.125 },
      // 4 stone campfire rings
      { nx: 0.602, ny: 0.335, nw: 0.034, nh: 0.036 },
      { nx: 0.368, ny: 0.512, nw: 0.034, nh: 0.036 },
      { nx: 0.136, ny: 0.77, nw: 0.034, nh: 0.036 },
      { nx: 0.832, ny: 0.755, nw: 0.034, nh: 0.036 },
    ].map(toPx);

    this.stairZones = [{ nx: 0.795, ny: 0.43, nw: 0.088, nh: 0.158 }].map(toPx);

    // Strictly upper shafts of the 2 stone pillars (zero overlap near top-left tunnel)
    this.foregroundZones = [
      { nx: 0.662, ny: 0.075, nw: 0.044, nh: 0.22, baseNy: 0.31 },
      { nx: 0.722, ny: 0.555, nw: 0.046, nh: 0.16, baseNy: 0.74 },
    ].map(toPx);

    this.spawnPoint = {
      x: Math.round(0.5 * this.width),
      y: Math.round(0.80 * this.height),
    };

    this.portals = [
      {
        id: 'fork_top_left_branch',
        cx: Math.round(0.185 * this.width),
        cy: Math.round(0.245 * this.height),
        portalFootY: Math.round(0.27 * this.height),
        portalScale: 0.92,
        label: 'Tiến vào nhánh hang trên-trái',
        labelOffsetY: 84,
      },
    ];

    this.campfires = [
      { x: Math.round(0.619 * this.width), y: Math.round(0.352 * this.height), phase: 0.1, scale: 0.68 },
      { x: Math.round(0.385 * this.width), y: Math.round(0.528 * this.height), phase: 0.8, scale: 0.68 },
      { x: Math.round(0.153 * this.width), y: Math.round(0.788 * this.height), phase: 1.4, scale: 0.68 },
      { x: Math.round(0.849 * this.width), y: Math.round(0.772 * this.height), phase: 2.1, scale: 0.68 },
    ];

    this.torches = [
      { x: Math.round(0.111 * this.width), y: Math.round(0.162 * this.height), phase: 0.0, scale: 0.68 },
      { x: Math.round(0.444 * this.width), y: Math.round(0.112 * this.height), phase: 0.6, scale: 0.68 },
      { x: Math.round(0.556 * this.width), y: Math.round(0.112 * this.height), phase: 1.2, scale: 0.68 },
      { x: Math.round(0.89 * this.width), y: Math.round(0.162 * this.height), phase: 1.8, scale: 0.68 },
    ];

    this.sprites = {
      song: loadSpriteImg('./assets/sprites/song_chiyul.png'),
      joohee: loadSpriteImg('./assets/sprites/lee_joohee.png'),
      sangshik: loadSpriteImg('./assets/sprites/kim_sangshik.png'),
      kang: loadSpriteImg('./assets/sprites/kang_taeshik.png?v=19'),
      prisoner: loadSpriteImg('./assets/sprites/prisoner_hunter.png'),
      raid1: loadSpriteImg('./assets/sprites/raid_hunter_1.png'),
      raid2: loadSpriteImg('./assets/sprites/raid_hunter_2.png'),
    };

    this.enemies = [];
    this.allies = [];
    this.firebolts = [];
    this.healCooldown = 0;
    this.splitWalking = false;
    this.splitWalkDone = false;
    this.reset();
  }

  reset() {
    this.splitWalking = false;
    this.splitWalkDone = false;
    this.firebolts = [];
    this.healCooldown = 1.5;

    const gobSpots = [
      { id: 'fgob_1', nx: 0.61, ny: 0.56, facing: -1 },
      { id: 'fgob_2', nx: 0.72, ny: 0.63, facing: -1 },
      { id: 'fgob_3', nx: 0.83, ny: 0.62, facing: -1 },
      { id: 'fgob_4', nx: 0.84, ny: 0.48, facing: -1 },
      { id: 'fgob_5', nx: 0.76, ny: 0.34, facing: -1 },
      { id: 'fgob_6', nx: 0.84, ny: 0.30, facing: -1 },
    ];
    this.enemies = gobSpots.map((s, idx) => ({
      id: s.id,
      name: 'Goblin Hang Động',
      aggroRole: idx < 3 ? 'player_hunter' : 'flanker',
      x: Math.round(s.nx * this.width),
      y: Math.round(s.ny * this.height),
      hp: 165,
      prevHp: 165,
      maxHp: 165,
      radius: 15,
      drawHeight: 50,
      atkCd: 0.45 + (idx % 3) * 0.25,
      counterCd: 0,
      reactiveReady: true,
      facing: s.facing,
      walkTime: Math.random() * 2,
      hitFlash: 0,
      lungeTimer: 0,
      lungeX: 0,
      lungeY: 0,
      aiState: 'chase',
      aiTimer: 0,
      aimAngle: 0,
      slashHitApplied: false,
      isCounter: false,
      strafeDir: idx % 2 === 0 ? 1 : -1,
      deathPopped: false,
    }));

    this.allies = [
      {
        id: 'song',
        name: 'Song Chi-Yul',
        nameColor: '#fdba74',
        sprite: this.sprites.song,
        x: Math.round(0.41 * this.width),
        y: Math.round(0.75 * this.height),
        drawHeight: 46,
        facing: 1,
        hp: 400,
        maxHp: 400,
        radius: 14,
        atkCd: 0.7,
        walkTime: 0,
        isMoving: false,
        role: 'mage',
        alpha: 1,
        hidden: false,
      },
      {
        id: 'joohee',
        name: 'Lee Joo-Hee',
        nameColor: '#86efac',
        sprite: this.sprites.joohee,
        x: Math.round(0.45 * this.width),
        y: Math.round(0.83 * this.height),
        drawHeight: 43,
        facing: 1,
        hp: 360,
        maxHp: 360,
        radius: 13,
        atkCd: 1.0,
        walkTime: 0,
        isMoving: false,
        role: 'healer',
        alpha: 1,
        hidden: false,
      },
      {
        id: 'sangshik',
        name: 'Kim Sang-Shik',
        nameColor: '#cbd5e1',
        sprite: this.sprites.sangshik,
        x: Math.round(0.57 * this.width),
        y: Math.round(0.76 * this.height),
        drawHeight: 46,
        facing: -1,
        hp: 380,
        maxHp: 380,
        radius: 14,
        atkCd: 0.8,
        walkTime: 0,
        isMoving: false,
        role: 'melee',
        alpha: 1,
        hidden: false,
      },
      {
        id: 'kang',
        name: 'Kang Tae-Shik',
        nameColor: '#c084fc',
        sprite: this.sprites.kang,
        x: Math.round(0.55 * this.width),
        y: Math.round(0.69 * this.height),
        drawHeight: 46,
        facing: -1,
        hp: 500,
        maxHp: 500,
        radius: 14,
        atkCd: 0.55,
        walkTime: 0,
        isMoving: false,
        role: 'assassin',
        alpha: 1,
        hidden: false,
      },
      {
        id: 'prisoner1',
        name: '[Tù nhân 1]',
        nameColor: '#94a3b8',
        sprite: this.sprites.prisoner,
        x: Math.round(0.62 * this.width),
        y: Math.round(0.71 * this.height),
        drawHeight: 46,
        facing: -1,
        hp: 320,
        maxHp: 320,
        radius: 14,
        atkCd: 0.9,
        walkTime: 0,
        isMoving: false,
        role: 'prisoner',
        alpha: 1,
        hidden: false,
      },
      {
        id: 'prisoner2',
        name: '[Tù nhân 2]',
        nameColor: '#94a3b8',
        sprite: this.sprites.prisoner,
        x: Math.round(0.65 * this.width),
        y: Math.round(0.77 * this.height),
        drawHeight: 46,
        facing: -1,
        hp: 320,
        maxHp: 320,
        radius: 14,
        atkCd: 1.0,
        walkTime: 0,
        isMoving: false,
        role: 'prisoner',
        alpha: 1,
        hidden: false,
      },
      {
        id: 'prisoner3',
        name: '[Tù nhân 3]',
        nameColor: '#94a3b8',
        sprite: this.sprites.prisoner,
        x: Math.round(0.60 * this.width),
        y: Math.round(0.81 * this.height),
        drawHeight: 46,
        facing: -1,
        hp: 320,
        maxHp: 320,
        radius: 14,
        atkCd: 1.1,
        walkTime: 0,
        isMoving: false,
        role: 'prisoner',
        alpha: 1,
        hidden: false,
      },
      {
        id: 'raid1',
        name: '[Thợ săn 1]',
        nameColor: '#93c5fd',
        sprite: this.sprites.raid1,
        x: Math.round(0.49 * this.width),
        y: Math.round(0.67 * this.height),
        drawHeight: 46,
        facing: 1,
        hp: 340,
        maxHp: 340,
        radius: 14,
        atkCd: 1.0,
        walkTime: 0,
        isMoving: false,
        role: 'center_scout',
        alpha: 1,
        hidden: false,
      },
      {
        id: 'raid2',
        name: '[Thợ săn 2]',
        nameColor: '#93c5fd',
        sprite: this.sprites.raid2,
        x: Math.round(0.53 * this.width),
        y: Math.round(0.66 * this.height),
        drawHeight: 46,
        facing: -1,
        hp: 340,
        maxHp: 340,
        radius: 14,
        atkCd: 1.0,
        walkTime: 0,
        isMoving: false,
        role: 'center_scout',
        alpha: 1,
        hidden: false,
      },
    ];
  }

  getAlly(id) {
    return this.allies.find((a) => a.id === id) || null;
  }

  allGoblinsCleared() {
    return this.enemies.every((e) => e.hp <= 0);
  }

  isOnStairs(wx, wy) {
    for (const st of this.stairZones) {
      if (wx >= st.x && wx <= st.x + st.w && wy >= st.y && wy <= st.y + st.h) return true;
    }
    return false;
  }

  resolveCollision(entity) {
    resolveColliderRects(entity, this.width, this.height, this.colliders);
  }

  startSplitWalk() {
    this.splitWalking = true;
    this.splitWalkDone = false;
  }

  startThreeWaySplit() {
    this.splitWalking = true;
    this.splitWalkDone = false;
  }

  updateEnemies(dt, player, vfx = null, _unusedAllies = [], callbacks = {}) {
    const activeAllies = this.allies.filter((a) => !a.hidden);
    PrologueCaveMap.prototype.updateEnemies.call(this, dt, player, vfx, activeAllies, callbacks);

    // Update Song Chi-Yul fireball projectiles
    for (let i = this.firebolts.length - 1; i >= 0; i--) {
      const fb = this.firebolts[i];
      fb.age += dt;
      fb.x += fb.vx * dt;
      fb.y += fb.vy * dt;
      let hit = fb.age > 1.3;
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        if (Math.hypot(e.x - fb.x, e.y - fb.y) <= e.radius + 14) {
          e.hp = Math.max(0, e.hp - fb.dmg);
          e.hitFlash = 0.08;
          vfx?.spawnPixelSparks(e.x, e.y - 10, '#fb923c', 7, 0.9);
          vfx?.spawnFloatingText(e.x, e.y - 30, `-${fb.dmg}`, '#fdba74', 12);
          hit = true;
          break;
        }
      }
      if (hit) this.firebolts.splice(i, 1);
    }

    // Update Allies (fight goblins cleanly; after split, Kang + 3 Prisoners walk into top-left branch)
    if (this.healCooldown > 0) this.healCooldown = Math.max(0, this.healCooldown - dt);
    const livingGobs = this.enemies.filter((e) => e.hp > 0);

    for (const a of this.allies) {
      if (a.hidden) continue;
      if (a.atkCd > 0) a.atkCd = Math.max(0, a.atkCd - dt);

      const isLeftBranchGroup = a.id === 'kang' || a.id.startsWith('prisoner');
      const isCenterBranchGroup = a.id === 'sangshik' || a.id === 'raid1' || a.id === 'raid2';
      if (this.splitWalking && (isLeftBranchGroup || isCenterBranchGroup)) {
        const tx = isLeftBranchGroup ? this.portals[0].cx : Math.round(0.495 * this.width);
        const ty = isLeftBranchGroup ? this.portals[0].cy : Math.round(0.22 * this.height);
        const dx = tx - a.x;
        const dy = ty - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 16) {
          a.isMoving = true;
          a.walkTime += dt;
          if (Math.abs(dx) > 4) a.facing = dx >= 0 ? 1 : -1;
          const spd = a.id === 'kang' ? 165 : 145;
          a.x += (dx / dist) * spd * dt;
          this.resolveCollision(a);
          a.y += (dy / dist) * spd * dt;
          this.resolveCollision(a);
        } else {
          a.isMoving = false;
          a.alpha = Math.max(0, (a.alpha ?? 1) - dt * 2.5);
          if (a.alpha <= 0.02) a.hidden = true;
        }
        continue;
      }

      if (a.id === 'joohee') {
        const dx = player.x - 42 - a.x;
        const dy = player.y + 18 - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 48) {
          a.isMoving = true;
          a.walkTime += dt;
          if (Math.abs(dx) > 4) a.facing = dx >= 0 ? 1 : -1;
          a.x += (dx / dist) * 118 * dt;
          this.resolveCollision(a);
          a.y += (dy / dist) * 118 * dt;
          this.resolveCollision(a);
        } else {
          a.isMoving = false;
        }
        if (player.hp < player.maxHp * 0.75 && this.healCooldown <= 0 && dist < 140) {
          this.healCooldown = 6.5;
          const healAmt = Math.min(35, player.maxHp - player.hp);
          if (healAmt > 0) {
            player.hp += healAmt;
            vfx?.spawnPixelSparks(player.x, player.y - 8, '#4ade80', 12, 1.15);
            vfx?.spawnFloatingText(player.x, player.y - 36, `+${healAmt} HP`, '#4ade80', 14);
          }
        }
        continue;
      }

      if (livingGobs.length === 0) {
        a.isMoving = false;
        continue;
      }

      // Pick nearest living goblin
      let nearest = livingGobs[0];
      let bestD = Math.hypot(nearest.x - a.x, nearest.y - a.y);
      for (const g of livingGobs) {
        const d = Math.hypot(g.x - a.x, g.y - a.y);
        if (d < bestD) {
          bestD = d;
          nearest = g;
        }
      }
      const dx = nearest.x - a.x;
      const dy = nearest.y - a.y;
      if (Math.abs(dx) > 4) a.facing = dx >= 0 ? 1 : -1;

      if (a.id === 'song') {
        if (bestD > 210) {
          a.isMoving = true;
          a.walkTime += dt;
          a.x += (dx / bestD) * 105 * dt;
          this.resolveCollision(a);
          a.y += (dy / bestD) * 105 * dt;
          this.resolveCollision(a);
        } else {
          a.isMoving = false;
        }
        if (bestD < 320 && a.atkCd <= 0) {
          a.atkCd = 1.65;
          const ang = Math.atan2(dy, dx);
          this.firebolts.push({
            x: a.x + Math.cos(ang) * 16,
            y: a.y - 8,
            vx: Math.cos(ang) * 320,
            vy: Math.sin(ang) * 320,
            angle: ang,
            dmg: 16,
            age: 0,
          });
        }
      } else {
        if (bestD > 44) {
          a.isMoving = true;
          a.walkTime += dt;
          const spd = a.id === 'kang' ? 132 : 108;
          a.x += (dx / bestD) * spd * dt;
          this.resolveCollision(a);
          a.y += (dy / bestD) * spd * dt;
          this.resolveCollision(a);
        } else {
          a.isMoving = false;
          if (a.atkCd <= 0) {
            a.atkCd = a.id === 'kang' ? 0.9 : 1.35;
            const dmg = a.id === 'kang' ? 18 : 8;
            nearest.hp = Math.max(0, nearest.hp - dmg);
            nearest.hitFlash = 0.08;
            vfx?.spawnPixelSparks(
              nearest.x,
              nearest.y - 10,
              a.id === 'kang' ? '#c084fc' : '#e2e8f0',
              5,
              0.85
            );
            vfx?.spawnFloatingText(nearest.x, nearest.y - 28, `-${dmg}`, '#cbd5e1', 11);
          }
        }
      }
    }
  }

  getActivePortalNear(wx, wy, open = false) {
    if (!open) return null;
    const p = this.portals[0];
    if (Math.hypot(wx - p.cx, wy - p.portalFootY) <= 78) return p;
    return null;
  }

  renderFloorTelegraphs(ctx, camera) {
    PrologueCaveMap.prototype.renderFloorTelegraphs.call(this, ctx, camera);
  }

  renderFloor(ctx, camera, time, branchOpen = false, vfx = null) {
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    const ox = -Math.round(camera.x);
    const oy = -Math.round(camera.y);
    if (this.bgLoaded && this.bgImage.naturalWidth > 0) {
      ctx.drawImage(this.bgImage, ox, oy, this.width, this.height);
    } else {
      ctx.fillStyle = '#090c12';
      ctx.fillRect(0, 0, camera.width, camera.height);
    }

    if (branchOpen) {
      const p = this.portals[0];
      const pulse = 0.28 + Math.sin(time * 5.2) * 0.1;
      const g = ctx.createRadialGradient(ox + p.cx, oy + p.cy, 6, ox + p.cx, oy + p.cy, 74);
      g.addColorStop(0, `rgba(192, 132, 252, ${pulse.toFixed(2)})`);
      g.addColorStop(1, 'rgba(192, 132, 252, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ox + p.cx, oy + p.cy, 74, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.imageSmoothingEnabled = prevSmooth;
  }

  getYSortRenderables(_eye, _cleared, vfx, timeSec = 0) {
    const items = [];
    if (this.bgLoaded && this.bgImage.naturalWidth > 0) {
      for (const fg of this.foregroundZones) {
        items.push({
          baseY: fg.baseY,
          draw: (ctx, cam) => {
            const ox = -Math.round(cam.x);
            const oy = -Math.round(cam.y);
            ctx.drawImage(this.bgImage, fg.x, fg.y, fg.w, fg.h, ox + fg.x, oy + fg.y, fg.w, fg.h);
          },
        });
      }
    }

    for (const cf of this.campfires) {
      items.push({
        baseY: cf.y + 4,
        draw: (ctx, cam) => {
          vfx?.drawBrazierFlame?.(ctx, cam, cf.x, cf.y, timeSec + cf.phase, cf.scale);
        },
      });
    }

    for (const tc of this.torches) {
      items.push({
        baseY: tc.y + 20,
        draw: (ctx, cam) => {
          vfx?.drawWallTorch?.(ctx, cam, tc.x, tc.y, timeSec + tc.phase, tc.scale);
        },
      });
    }

    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      items.push({
        baseY: e.y + 12,
        draw: (ctx, cam) => {
          const sx = Math.round(e.x - cam.x);
          const sy = Math.round(e.y - cam.y);
          const prevS = ctx.imageSmoothingEnabled;
          ctx.imageSmoothingEnabled = false;
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          ctx.beginPath();
          ctx.ellipse(sx, sy + 11, 13, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          if (this.goblinSprite.complete && this.goblinSprite.naturalHeight > 0) {
            const aspect = this.goblinSprite.naturalWidth / this.goblinSprite.naturalHeight;
            const dw = Math.round(e.drawHeight * aspect);
            ctx.save();
            ctx.translate(sx, sy - 8 + e.drawHeight/2);
            ctx.rotate(e.aiState==='telegraph'?0:e.facing*.06);
            ctx.scale(e.facing,1+.015*Math.sin(e.walkTime*11));
            ctx.translate(0,-e.drawHeight/2);
            if (e.hitFlash > 0) ctx.filter = 'brightness(0) invert(1)';
            ctx.drawImage(this.goblinSprite, -Math.round(dw / 2), -Math.round(e.drawHeight / 2), dw, e.drawHeight);
            if (e.aiState === 'telegraph') {
              ctx.globalAlpha = 0.35;
              ctx.filter = 'sepia(1) saturate(5) hue-rotate(-30deg)';
              ctx.drawImage(this.goblinSprite, -Math.round(dw / 2), -Math.round(e.drawHeight / 2), dw, e.drawHeight);
              ctx.filter = 'none';
            }
            ctx.restore();
          }
          // Goblin overhead HP bar
          const pct = Math.max(0, e.hp / e.maxHp);
          ctx.fillStyle = 'rgba(0,0,0,0.75)';
          ctx.fillRect(sx - 18, sy - 38, 36, 4);
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(sx - 17, sy - 37, Math.round(34 * pct), 2);
          ctx.imageSmoothingEnabled = prevS;
        },
      });
    }

    for (const a of this.allies) {
      if (a.hidden) continue;
      items.push({
        baseY: a.y + 12,
        draw: (ctx, cam) => drawLabeledChibiNpc(ctx, cam, a, timeSec),
      });
    }

    for (const fb of this.firebolts) {
      items.push({
        baseY: fb.y + 12,
        draw: (ctx, cam) => {
          vfx?.spritePlayer?.drawLoopingFx(ctx, cam, 'fireball', fb.x, fb.y, fb.age, {
            angle: fb.angle,
            scale: 0.72,
            light: 1.0,
          });
        },
      });
    }

    return items;
  }

  renderLighting(ctx, camera) {
    const ox = -Math.round(camera.x);
    const oy = -Math.round(camera.y);
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    for (const cf of this.campfires) {
      const glow = ctx.createRadialGradient(ox + cf.x, oy + cf.y, 4, ox + cf.x, oy + cf.y, 92);
      glow.addColorStop(0, 'rgba(251, 146, 60, 0.24)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(ox + cf.x, oy + cf.y, 92, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.imageSmoothingEnabled = prevSmooth;
  }

  renderPortalLabels(ctx, camera, _time, branchOpen = false) {
    if (!branchOpen) return;
    const p = this.portals[0];
    ctx.save();
    ctx.font = 'bold 11.5px "Segoe UI", sans-serif';
    const tw = Math.ceil(ctx.measureText(p.label).width);
    const halfPad = Math.round(tw / 2) + 12;
    const px = Math.max(halfPad, Math.min(camera.width - halfPad, Math.round(p.cx - camera.x)));
    const ly = Math.max(24, Math.round(p.portalFootY - camera.y - p.labelOffsetY));
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(14, 10, 28, 0.9)';
    ctx.fillRect(px - Math.round(tw / 2) - 8, ly - 13, tw + 16, 18);
    ctx.fillStyle = '#e9d5ff';
    ctx.fillText(p.label, px, ly);
    ctx.restore();
  }

  renderDebugOverlay(ctx, camera, mouseWorld = { x: 0, y: 0 }) {
    Chapter4Map.prototype.renderDebugOverlay.call(this, ctx, camera, mouseWorld);
  }
}

/**
 * Chapter 6 Scene 3: Dead-End Chamber — Kang Tae-Shik Boss Arena (assets/maps/kang_ambush_chamber.png?v=19).
 * 2.5D F9-verified arena ring, 3 fallen prisoners, clean wall torches, Cartenon survivors & unobstructed Green Exit Portal.
 */
export class KangAmbushMap {
  constructor() {
    this.zoneId = 'kang_ambush_chamber';
    this.width = 1376;
    this.height = 768;
    this.bgImage = new Image();
    this.bgLoaded = false;
    this.bgImage.onload = () => {
      this.bgLoaded = true;
    };
    this.bgImage.src = './assets/maps/kang_ambush_chamber.png?v=19';

    const toPx = (r) => ({
      x: Math.round(r.nx * this.width),
      y: Math.round(r.ny * this.height),
      w: Math.round(r.nw * this.width),
      h: Math.round(r.nh * this.height),
      ...(r.baseNy !== undefined ? { baseY: Math.round(r.baseNy * this.height) } : {}),
    });

    this.colliders = [
      // Outer cave chamber & stone ring borders
      { nx: 0.0, ny: 0.0, nw: 1.0, nh: 0.22 },
      { nx: 0.0, ny: 0.0, nw: 0.135, nh: 1.0 },
      { nx: 0.865, ny: 0.0, nw: 0.135, nh: 1.0 },
      { nx: 0.0, ny: 0.82, nw: 0.445, nh: 0.18 },
      { nx: 0.555, ny: 0.82, nw: 0.445, nh: 0.18 },
      { nx: 0.445, ny: 0.935, nw: 0.11, nh: 0.065 },
      // Ring corner boulders & pillar bases
      { nx: 0.135, ny: 0.22, nw: 0.08, nh: 0.075 },
      { nx: 0.785, ny: 0.22, nw: 0.08, nh: 0.075 },
      { nx: 0.275, ny: 0.22, nw: 0.036, nh: 0.045 },
      { nx: 0.695, ny: 0.22, nw: 0.038, nh: 0.045 },
      { nx: 0.805, ny: 0.29, nw: 0.04, nh: 0.045 },
      { nx: 0.135, ny: 0.69, nw: 0.046, nh: 0.065 },
      { nx: 0.72, ny: 0.78, nw: 0.046, nh: 0.065 },
    ].map(toPx);

    this.stairZones = [];
    // Lower perimeter pillar tops only (away from northern Exit Portal and center arena)
    this.foregroundZones = [
      { nx: 0.134, ny: 0.525, nw: 0.046, nh: 0.165, baseNy: 0.71 },
      { nx: 0.72, ny: 0.655, nw: 0.046, nh: 0.145, baseNy: 0.82 },
    ].map(toPx);

    this.spawnPoint = {
      x: Math.round(0.5 * this.width),
      y: Math.round(0.80 * this.height),
    };

    this.portals = [
      {
        id: 'c6_exit_portal',
        cx: Math.round(0.5 * this.width),
        cy: Math.round(0.32 * this.height),
        portalFootY: Math.round(0.355 * this.height),
        portalScale: 1.05,
        label: 'Bước qua Cổng Thoát Xanh (Hoàn thành Chương 6)',
        labelOffsetY: 94,
      },
    ];

    this.torches = [
      { x: Math.round(0.153 * this.width), y: Math.round(0.225 * this.height), phase: 0.0, scale: 0.68 },
      { x: Math.round(0.047 * this.width), y: Math.round(0.452 * this.height), phase: 0.5, scale: 0.68 },
      { x: Math.round(0.384 * this.width), y: Math.round(0.095 * this.height), phase: 1.0, scale: 0.68 },
      { x: Math.round(0.618 * this.width), y: Math.round(0.095 * this.height), phase: 1.5, scale: 0.68 },
      { x: Math.round(0.87 * this.width), y: Math.round(0.225 * this.height), phase: 2.0, scale: 0.68 },
      { x: Math.round(0.953 * this.width), y: Math.round(0.458 * this.height), phase: 2.5, scale: 0.68 },
    ];

    this.sprites = {
      song: loadSpriteImg('./assets/sprites/song_chiyul.png'),
      joohee: loadSpriteImg('./assets/sprites/lee_joohee.png'),
      sangshik: loadSpriteImg('./assets/sprites/kim_sangshik.png'),
      kang: loadSpriteImg('./assets/sprites/kang_taeshik.png?v=19'),
      prisoner: loadSpriteImg('./assets/sprites/prisoner_hunter.png'),
      raid1: loadSpriteImg('./assets/sprites/raid_hunter_1.png'),
      raid2: loadSpriteImg('./assets/sprites/raid_hunter_2.png'),
    };

    this.fallenPrisoners = [];
    this.sangshikDying = null;
    this.witnesses = [];
    this.kangIntroActor = null;
    this.cutsceneFireballs = [];
    this.cutsceneDaggers = [];
    this.cutsceneAfterimages = [];
    this.healerBuffBeam = { active: false, mode: 'buff', alpha: 0 };
    this.reset();
  }

  reset() {
    this.cutsceneFireballs = [];
    this.cutsceneDaggers = [];
    this.cutsceneAfterimages = [];
    this.healerBuffBeam = { active: false, mode: 'buff', alpha: 0 };
    this.fallenPrisoners = [
      { x: Math.round(0.36 * this.width), y: Math.round(0.35 * this.height), rot: -Math.PI * 0.46, kind: 'prisoner' },
      { x: Math.round(0.45 * this.width), y: Math.round(0.31 * this.height), rot: Math.PI * 0.48, kind: 'prisoner' },
      { x: Math.round(0.55 * this.width), y: Math.round(0.315 * this.height), rot: -Math.PI * 0.42, kind: 'prisoner' },
      { x: Math.round(0.64 * this.width), y: Math.round(0.355 * this.height), rot: Math.PI * 0.44, kind: 'raid1' },
      { x: Math.round(0.71 * this.width), y: Math.round(0.42 * this.height), rot: -Math.PI * 0.52, kind: 'raid2' },
    ];
    this.sangshikDying = {
      x: Math.round(0.30 * this.width),
      y: Math.round(0.47 * this.height),
      alive: true,
      breathPhase: 0,
    };

    this.kangIntroActor = {
      id: 'kang_intro',
      name: 'Kang Tae-Shik',
      nameColor: '#c084fc',
      sprite: this.sprites.kang,
      x: Math.round(0.5 * this.width),
      y: Math.round(0.45 * this.height),
      drawHeight: 46,
      facing: 1,
      visible: true,
      isMoving: false,
      walkTime: 0,
    };

    this.witnesses = [
      {
        id: 'song',
        name: 'Song Chi-Yul',
        nameColor: '#fdba74',
        sprite: this.sprites.song,
        x: Math.round(0.42 * this.width),
        y: Math.round(0.74 * this.height),
        targetX: Math.round(0.42 * this.width),
        targetY: Math.round(0.74 * this.height),
        drawHeight: 46,
        facing: 1,
        isMoving: false,
        walkTime: 0,
        tremble: false,
        bowed: false,
      },
      {
        id: 'joohee',
        name: 'Lee Joo-Hee',
        nameColor: '#86efac',
        sprite: this.sprites.joohee,
        x: Math.round(0.54 * this.width),
        y: Math.round(0.77 * this.height),
        targetX: Math.round(0.54 * this.width),
        targetY: Math.round(0.77 * this.height),
        drawHeight: 43,
        facing: -1,
        isMoving: false,
        walkTime: 0,
        tremble: false,
        bowed: false,
      },
    ];
  }

  getWitness(id) {
    return this.witnesses.find((w) => w.id === id) || null;
  }

  moveWitnessesToCorner() {
    const targets = {
      song: [0.69, 0.72],
      joohee: [0.79, 0.75],
    };
    for (const w of this.witnesses) {
      const [nx, ny] = targets[w.id];
      w.targetX = Math.round(nx * this.width);
      w.targetY = Math.round(ny * this.height);
      w.tremble = true;
      w.bowed = false;
      w.facing = -1;
    }
  }

  moveWitnessesToSangShik() {
    const base = this.sangshikDying || { x: Math.round(0.30 * this.width), y: Math.round(0.47 * this.height) };
    const song = this.getWitness('song');
    const joohee = this.getWitness('joohee');
    if (joohee) {
      joohee.targetX = Math.round(base.x + 36);
      joohee.targetY = Math.round(base.y + 4);
      joohee.facing = -1;
      joohee.tremble = false;
      joohee.bowed = false;
    }
    if (song) {
      song.targetX = Math.round(base.x - 64);
      song.targetY = Math.round(base.y + 30);
      song.facing = 1;
      song.tremble = false;
      song.bowed = false;
    }
  }

  moveWitnessesToFarewell(anchorX, anchorY) {
    const offsets = {
      song: [-86, -16],
      joohee: [24, -24],
    };
    for (const w of this.witnesses) {
      const [ox, oy] = offsets[w.id];
      w.targetX = Math.max(210, Math.min(this.width - 210, Math.round(anchorX + ox)));
      w.targetY = Math.max(210, Math.min(this.height - 165, Math.round(anchorY + oy)));
      w.tremble = false;
      w.bowed = false;
    }
  }

  isNearFarewellJooHee(wx, wy) {
    const j = this.getWitness('joohee');
    if (!j) return false;
    return Math.hypot(wx - j.x, wy - j.y) <= 95;
  }

  getActivePortalNear(wx, wy, exitOpen = false) {
    if (!exitOpen) return null;
    const p = this.portals[0];
    if (Math.hypot(wx - p.cx, wy - p.portalFootY) <= 78) return p;
    return null;
  }

  resolveCollision(entity) {
    resolveColliderRects(entity, this.width, this.height, this.colliders);
  }

  update(dt) {
    if (this.sangshikDying && this.sangshikDying.alive) {
      this.sangshikDying.breathPhase += dt * 3.2;
    }
    if (this.healerBuffBeam) {
      if (this.healerBuffBeam.active && this.healerBuffBeam.mode !== 'fade') {
        this.healerBuffBeam.alpha = Math.min(1, this.healerBuffBeam.alpha + dt * 4);
      } else {
        this.healerBuffBeam.alpha = Math.max(0, this.healerBuffBeam.alpha - dt * 2.4);
        if (this.healerBuffBeam.alpha <= 0.01) this.healerBuffBeam.active = false;
      }
    }
    for (let i = this.cutsceneFireballs.length - 1; i >= 0; i--) {
      const fb = this.cutsceneFireballs[i];
      fb.age += dt;
      fb.x += fb.vx * dt;
      fb.y += fb.vy * dt;
      if (fb.age >= fb.life) this.cutsceneFireballs.splice(i, 1);
    }
    for (let i = this.cutsceneDaggers.length - 1; i >= 0; i--) {
      const dg = this.cutsceneDaggers[i];
      dg.age += dt;
      dg.x += dg.vx * dt;
      dg.y += dg.vy * dt;
      dg.spin += dt * 24;
      if (dg.age >= dg.life) this.cutsceneDaggers.splice(i, 1);
    }
    for (let i = this.cutsceneAfterimages.length - 1; i >= 0; i--) {
      this.cutsceneAfterimages[i].alpha -= dt * 2.8;
      if (this.cutsceneAfterimages[i].alpha <= 0) this.cutsceneAfterimages.splice(i, 1);
    }
    for (const w of this.witnesses) {
      const dx = w.targetX - w.x;
      const dy = w.targetY - w.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 6) {
        w.isMoving = true;
        w.walkTime += dt;
        if (Math.abs(dx) > 3) w.facing = dx >= 0 ? 1 : -1;
        const step = Math.min(dist, 155 * dt);
        w.x += (dx / dist) * step;
        w.y += (dy / dist) * step;
      } else {
        w.isMoving = false;
      }
    }
  }

  renderFloor(ctx, camera, time, exitOpen = false, vfx = null) {
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    const ox = -Math.round(camera.x);
    const oy = -Math.round(camera.y);
    if (this.bgLoaded && this.bgImage.naturalWidth > 0) {
      ctx.drawImage(this.bgImage, ox, oy, this.width, this.height);
    } else {
      ctx.fillStyle = '#090c12';
      ctx.fillRect(0, 0, camera.width, camera.height);
    }

    // 5 fallen bodies (3 prisoners + 2 center-branch hunters) on northern floor
    for (const fp of this.fallenPrisoners) {
      const sx = Math.round(ox + fp.x);
      const sy = Math.round(oy + fp.y);
      ctx.fillStyle = 'rgba(127, 29, 29, 0.56)';
      ctx.beginPath();
      ctx.ellipse(sx, sy + 5, 22, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      const bodySprite = this.sprites[fp.kind || 'prisoner'] || this.sprites.prisoner;
      if (bodySprite && bodySprite.complete && bodySprite.naturalHeight > 0) {
        const dh = 44;
        const dw = Math.round(dh * (bodySprite.naturalWidth / bodySprite.naturalHeight));
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(fp.rot);
        ctx.filter = 'brightness(0.68) saturate(0.55)';
        ctx.globalAlpha = 0.9;
        ctx.drawImage(bodySprite, -Math.round(dw / 2), -Math.round(dh / 2), dw, dh);
        ctx.filter = 'none';
        ctx.restore();
      }
    }

    // Critically wounded Kim Sang-Shik lying on the western stone floor
    if (this.sangshikDying) {
      const sd = this.sangshikDying;
      const sx = Math.round(ox + sd.x);
      const sy = Math.round(oy + sd.y);
      ctx.fillStyle = sd.alive ? 'rgba(153, 27, 27, 0.55)' : 'rgba(100, 20, 20, 0.48)';
      ctx.beginPath();
      ctx.ellipse(sx, sy + 6, 22, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      const sImg = this.sprites.sangshik;
      if (sImg && sImg.complete && sImg.naturalHeight > 0) {
        const dh = 44;
        const dw = Math.round(dh * (sImg.naturalWidth / sImg.naturalHeight));
        const breathY = sd.alive ? Math.sin(sd.breathPhase) * 1.1 : 0;
        ctx.save();
        ctx.translate(sx, sy + breathY);
        ctx.rotate(-Math.PI * 0.45);
        if (!sd.alive) ctx.filter = 'brightness(0.68) saturate(0.55)';
        ctx.globalAlpha = sd.alive ? 0.96 : 0.88;
        ctx.drawImage(sImg, -Math.round(dw / 2), -Math.round(dh / 2), dw, dh);
        ctx.filter = 'none';
        ctx.restore();
      }
      ctx.save();
      ctx.font = 'bold 10px "Segoe UI", sans-serif';
      const label = sd.alive ? 'Kim Sang-Shik (Thoi thóp)' : 'Kim Sang-Shik';
      const nw = Math.ceil(ctx.measureText(label).width);
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(2, 6, 23, 0.8)';
      ctx.fillRect(sx - Math.round(nw / 2) - 4, sy - 34, nw + 8, 14);
      ctx.fillStyle = sd.alive ? '#fca5a5' : '#94a3b8';
      ctx.fillText(label, sx, sy - 24);
      ctx.restore();
    }

    // PixelFX Studio holy/heal-aoe (#145) + holy/halo (#143) during Lee Joo-Hee support (ZERO tether lines)
    if (this.healerBuffBeam?.active && this.healerBuffBeam.alpha > 0.02) {
      const joohee = this.getWitness('joohee');
      const isSangShik = this.healerBuffBeam.mode === 'heal_sangshik';
      const target = isSangShik ? this.sangshikDying : this.getWitness('song');
      if (target) {
        const ringY = isSangShik ? target.y + 4 : target.y + 2;
        vfx?.drawHealAoe?.(
          ctx,
          camera,
          target.x,
          ringY,
          time,
          isSangShik ? 0.56 : 0.68,
          this.healerBuffBeam.alpha
        );
      }
      if (joohee) {
        vfx?.drawHolyHalo?.(ctx, camera, joohee.x, joohee.y, time, 0.92, this.healerBuffBeam.alpha);
      }
    }

    if (exitOpen && vfx?.drawPortal) {
      const p = this.portals[0];
      vfx.drawPortal(ctx, camera, p.cx, p.portalFootY, time, 'green', p.portalScale);
    }

    ctx.imageSmoothingEnabled = prevSmooth;
  }

  getYSortRenderables(_eye, _cleared, vfx, timeSec = 0) {
    const items = [];
    if (this.bgLoaded && this.bgImage.naturalWidth > 0) {
      for (const fg of this.foregroundZones) {
        items.push({
          baseY: fg.baseY,
          draw: (ctx, cam) => {
            const ox = -Math.round(cam.x);
            const oy = -Math.round(cam.y);
            ctx.drawImage(this.bgImage, fg.x, fg.y, fg.w, fg.h, ox + fg.x, oy + fg.y, fg.w, fg.h);
          },
        });
      }
    }

    for (const tc of this.torches) {
      items.push({
        baseY: tc.y + 20,
        draw: (ctx, cam) => {
          vfx?.drawWallTorch?.(ctx, cam, tc.x, tc.y, timeSec + tc.phase, tc.scale);
        },
      });
    }

    if (this.kangIntroActor && this.kangIntroActor.visible) {
      items.push({
        baseY: this.kangIntroActor.y + 12,
        draw: (ctx, cam) => drawLabeledChibiNpc(ctx, cam, this.kangIntroActor, timeSec),
      });
    }

    for (const w of this.witnesses) {
      items.push({
        baseY: w.y + 12,
        draw: (ctx, cam) => drawLabeledChibiNpc(ctx, cam, w, timeSec),
      });
    }

    for (const ghost of this.cutsceneAfterimages) {
      items.push({
        baseY: ghost.y + 11,
        draw: (ctx, cam) => {
          const img = this.sprites.kang;
          if (!img || !img.complete || img.naturalHeight <= 0) return;
          const dw = Math.round(46 * (img.naturalWidth / img.naturalHeight));
          ctx.save();
          ctx.globalAlpha = ghost.alpha * 0.55;
          ctx.translate(Math.round(ghost.x - cam.x), Math.round(ghost.y - cam.y - 8));
          ctx.scale(ghost.facing || 1, 1);
          ctx.filter = 'hue-rotate(250deg) saturate(2.4)';
          ctx.drawImage(img, -Math.round(dw / 2), -23, dw, 46);
          ctx.filter = 'none';
          ctx.restore();
        },
      });
    }

    for (const fb of this.cutsceneFireballs) {
      items.push({
        baseY: fb.y + 14,
        draw: (ctx, cam) => {
          vfx?.spritePlayer?.drawLoopingFx(ctx, cam, 'fireball', fb.x, fb.y, fb.age, {
            angle: fb.angle,
            scale: 0.92,
            light: 1.05,
          });
        },
      });
    }

    for (const dg of this.cutsceneDaggers) {
      items.push({
        baseY: dg.y + 14,
        draw: (ctx, cam) => {
          const dx = Math.round(dg.x - cam.x);
          const dy = Math.round(dg.y - cam.y);
          ctx.save();
          ctx.translate(dx, dy);
          ctx.rotate(dg.angle + Math.sin(dg.spin) * 0.24);
          ctx.fillStyle = '#a855f7';
          ctx.fillRect(-10, -2, 8, 4);
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(-4, -2, 12, 4);
          ctx.fillStyle = '#e11d48';
          ctx.fillRect(-7, -3, 3, 6);
          ctx.restore();
        },
      });
    }

    return items;
  }

  renderLighting() {}

  renderPortalLabels(ctx, camera, _time, exitOpen = false) {
    if (!exitOpen) return;
    const p = this.portals[0];
    const px = Math.round(p.cx - camera.x);
    const ly = Math.max(24, Math.round(p.portalFootY - camera.y - p.labelOffsetY));
    ctx.save();
    ctx.font = 'bold 11.5px "Segoe UI", sans-serif';
    const tw = Math.ceil(ctx.measureText(p.label).width);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(5, 18, 14, 0.88)';
    ctx.fillRect(px - Math.round(tw / 2) - 8, ly - 13, tw + 16, 18);
    ctx.fillStyle = '#6ee7b7';
    ctx.fillText(p.label, px, ly);
    ctx.restore();
  }

  renderDebugOverlay(ctx, camera, mouseWorld = { x: 0, y: 0 }) {
    Chapter4Map.prototype.renderDebugOverlay.call(this, ctx, camera, mouseWorld);
  }
}

function canStandInRects(width, height, colliders, x, y, r) {
  return (
    x >= r &&
    x <= width - r &&
    y >= r &&
    y <= height - r &&
    !colliders.some(
      (b) => Math.max(b.x - x, 0, x - b.x - b.w) ** 2 + Math.max(b.y - y, 0, y - b.y - b.h) ** 2 < r * r
    )
  );
}

const BLUE_PURPLE_FLAME_PALETTE = ['#1e1b4b', '#4338ca', '#6366f1', '#818cf8', '#c7d2fe', '#ffffff'];

/**
 * Chapter 8 Scene 1: Job Change Gothic Fortress Hall (job_change_fortress_hall.png?v=31)
 * - Magnified 1.63x (2240x1260) for sweeping follow-camera exploration and 3-wave armored combat.
 */
export class FortressHallMap {
  constructor() {
    this.zoneId = 'job_change_fortress_hall';
    this.width = 2240;
    this.height = 1260;
    this.bgImage = loadSpriteImg('./assets/maps/job_change_fortress_hall.png?v=31');

    const toPx = ([nx, ny, nw, nh]) => ({
      x: Math.round(nx * this.width),
      y: Math.round(ny * this.height),
      w: Math.round(nw * this.width),
      h: Math.round(nh * this.height),
    });

    this.colliders = [
      [0, 0, 1, 0.275],       // Top wall & closed giant iron gate
      [0, 0, 0.115, 1],       // Left outer Gothic colonnade wall
      [0.885, 0, 0.115, 1],   // Right outer Gothic colonnade wall
      // 3 Left Knight Statue pedestals
      [0.21, 0.27, 0.068, 0.135],
      [0.135, 0.43, 0.075, 0.185],
      [0.035, 0.72, 0.095, 0.19],
      // 3 Right Knight Statue pedestals
      [0.722, 0.27, 0.068, 0.135],
      [0.79, 0.43, 0.075, 0.185],
      [0.87, 0.72, 0.095, 0.19],
      [0, 0.94, 1, 0.06],     // Bottom southern floor boundary
    ].map(toPx);

    this.stairZones = [];
    this.foregroundZones = [];
    this.spawnPoint = { x: Math.round(0.5 * this.width), y: Math.round(0.855 * this.height) };
    this.gatePos = { x: Math.round(0.5 * this.width), y: Math.round(0.285 * this.height) };
    this.gateUnlocked = false;
    this.portals = [
      {
        x: this.gatePos.x - 110,
        y: this.gatePos.y - 44,
        w: 220,
        h: 112,
        label: '[E / F] Tiến vào Phòng Ngai Vàng',
      },
    ];

    this.braziers = [
      [0.415, 0.205], [0.585, 0.205],
      [0.285, 0.245], [0.715, 0.245],
      [0.225, 0.365], [0.775, 0.365],
      [0.155, 0.535], [0.845, 0.535],
      [0.055, 0.775], [0.945, 0.775],
    ].map(([nx, ny], idx) => ({
      x: Math.round(nx * this.width),
      y: Math.round(ny * this.height),
      phase: idx * 0.7,
    }));
  }

  canStand(x, y, r = 14) {
    return canStandInRects(this.width, this.height, this.colliders, x, y, r);
  }

  resolveCollision(entity) {
    resolveColliderRects(entity, this.width, this.height, this.colliders);
  }

  isNearThroneGate(px, py) {
    return this.gateUnlocked && Math.hypot(px - this.gatePos.x, py - (this.gatePos.y + 24)) <= 125;
  }

  renderFloor(ctx, camera, timeSec = 0, _cleared = false, vfx = null) {
    const ox = -Math.round(camera.x);
    const oy = -Math.round(camera.y);
    const v = vfx?.drawPortal ? vfx : (_cleared?.drawPortal ? _cleared : null);
    const prev = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    if (this.bgImage?.naturalWidth > 0) {
      ctx.drawImage(this.bgImage, ox, oy, this.width, this.height);
    } else {
      ctx.fillStyle = '#090b14';
      ctx.fillRect(0, 0, camera.width, camera.height);
    }
    if (this.gateUnlocked && v?.drawPortal) {
      v.drawPortal(ctx, camera, this.gatePos.x, this.gatePos.y + 18, timeSec, 'crimson_purple', 1.48);
    }
    ctx.imageSmoothingEnabled = prev;
  }

  getYSortRenderables(_eye, _cleared, vfx, timeSec = 0) {
    return this.braziers.map((b) => ({
      baseY: b.y + 16,
      draw: (ctx, cam) => {
        vfx?.drawBrazierFlame?.(ctx, cam, b.x, b.y, timeSec + b.phase, 0.56, BLUE_PURPLE_FLAME_PALETTE);
      },
    }));
  }

  renderLighting(ctx, camera, arg3 = 0, _arg4 = null, arg5 = null) {
    const t = typeof arg3 === 'number' ? arg3 : (typeof arg5 === 'number' ? arg5 : 0);
    ctx.save();
    for (const b of this.braziers) {
      const sx = Math.round(b.x - camera.x);
      const sy = Math.round(b.y - camera.y);
      const pulse = 0.14 + Math.sin(t * 4.5 + b.phase) * 0.03;
      const g = ctx.createRadialGradient(sx, sy, 8, sx, sy, 128);
      g.addColorStop(0, `rgba(129, 140, 248, ${pulse.toFixed(3)})`);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(sx - 130, sy - 130, 260, 260);
    }
    ctx.restore();
  }

  renderPortalLabels(ctx, camera) {
    if (!this.gateUnlocked) return;
    const px = Math.round(this.gatePos.x - camera.x);
    const ly = Math.max(26, Math.round(this.gatePos.y - camera.y - 68));
    const lbl = '[E / F] Tiến vào Phòng Ngai Vàng';
    ctx.save();
    ctx.font = 'bold 12px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    const tw = Math.ceil(ctx.measureText(lbl).width);
    ctx.fillStyle = 'rgba(20, 8, 36, 0.92)';
    ctx.fillRect(px - Math.round(tw / 2) - 9, ly - 14, tw + 18, 20);
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(px - Math.round(tw / 2) - 9, ly - 14, tw + 18, 20);
    ctx.fillStyle = '#f3e8ff';
    ctx.fillText(lbl, px, ly);
    ctx.restore();
  }

  renderDebugOverlay(ctx, camera, mouseWorld = { x: 0, y: 0 }) {
    renderZoneDebugOverlay(ctx, camera, 'Ch8 Fortress Hall (2240x1260)', this.width, this.height, this, mouseWorld);
  }
}

/**
 * Chapter 8 Scene 2+: Igris Crimson Throne Room (igris_throne_room.png?v=31)
 */
/**
 * Chapter 8 Scene 2/3: Blood-Red Commander Igris Throne Room (igris_throne_room.png?v=31)
 * - Magnified 1.63x (2240x1260) for sweeping boss arena visibility with zero center obstacles.
 */
export class IgrisThroneRoomMap {
  constructor() {
    this.zoneId = 'igris_throne_room';
    this.width = 2240;
    this.height = 1260;
    this.bgImage = loadSpriteImg('./assets/maps/igris_throne_room.png?v=31');

    const toPx = ([nx, ny, nw, nh]) => ({
      x: Math.round(nx * this.width),
      y: Math.round(ny * this.height),
      w: Math.round(nw * this.width),
      h: Math.round(nh * this.height),
    });

    this.colliders = [
      [0, 0, 1, 0.34],        // Upper Gothic arches, balustrade, gargoyles & crimson throne dais
      [0, 0, 0.135, 1],       // Left Gothic columns & rubble wall
      [0.865, 0, 0.135, 1],   // Right Gothic columns & rubble wall
      [0, 0.85, 0.21, 0.15],  // Lower-left rubble stones
      [0.79, 0.85, 0.21, 0.15], // Lower-right rubble stones
      [0, 0.94, 1, 0.06],     // Bottom floor edge
    ].map(toPx);

    this.stairZones = [];
    this.foregroundZones = [];
    this.portals = [];
    this.spawnPoint = { x: 1120, y: 1055 };
    this.introWalkTarget = { x: 1120, y: 815 };
    this.throneSeat = { x: 1120, y: 408 };
    this.bossIntroPos = { x: 1120, y: 548 };
    this.throneCenter = { x: 1120, y: 492 };
    this.braziers = [
      [0.43, 0.255], [0.57, 0.255],
      [0.17, 0.445], [0.83, 0.445],
      [0.095, 0.655], [0.905, 0.655],
    ].map(([nx, ny], idx) => ({
      x: Math.round(nx * this.width),
      y: Math.round(ny * this.height),
      phase: idx * 0.9,
    }));
  }

  canStand(x, y, r = 14) {
    return canStandInRects(this.width, this.height, this.colliders, x, y, r);
  }

  resolveCollision(entity) {
    resolveColliderRects(entity, this.width, this.height, this.colliders);
  }

  renderFloor(ctx, camera) {
    const ox = -Math.round(camera.x);
    const oy = -Math.round(camera.y);
    const prev = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    if (this.bgImage?.naturalWidth > 0) {
      ctx.drawImage(this.bgImage, ox, oy, this.width, this.height);
    } else {
      ctx.fillStyle = '#0c080d';
      ctx.fillRect(0, 0, camera.width, camera.height);
    }
    ctx.imageSmoothingEnabled = prev;
  }

  getYSortRenderables(_eye, _cleared, vfx, timeSec = 0) {
    return this.braziers.map((b) => ({
      baseY: b.y + 16,
      draw: (ctx, cam) => {
        vfx?.drawBrazierFlame?.(ctx, cam, b.x, b.y, timeSec + b.phase, 0.56);
      },
    }));
  }

  renderLighting(ctx, camera, arg3 = 0, _arg4 = null, arg5 = null) {
    const t = typeof arg3 === 'number' ? arg3 : (typeof arg5 === 'number' ? arg5 : 0);
    ctx.save();
    for (const b of this.braziers) {
      const sx = Math.round(b.x - camera.x);
      const sy = Math.round(b.y - camera.y);
      const pulse = 0.14 + Math.sin(t * 5 + b.phase) * 0.03;
      const g = ctx.createRadialGradient(sx, sy, 8, sx, sy, 140);
      g.addColorStop(0, `rgba(249, 115, 22, ${pulse.toFixed(3)})`);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(sx - 145, sy - 145, 290, 290);
    }
    ctx.restore();
  }

  renderDebugOverlay(ctx, camera, mouseWorld = { x: 0, y: 0 }) {
    renderZoneDebugOverlay(ctx, camera, 'Ch8 Igris Throne Room (2240x1260)', this.width, this.height, this, mouseWorld);
  }
}
