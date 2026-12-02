/**
 * Double Dungeon 2D tile map, collision queries, and atmospheric lighting.
 * Tile legend:
 *   0 = Dark stone floor
 *   1 = Dungeon wall
 *   2 = Stone pillar / statue base
 *   3 = Ancient Altar (altar_room landmark)
 */
const MAP_LAYOUT = [
  '1111111111111111111111111111111111',
  '1000000000110000000000110000000001',
  '1000000000110000000000110000000001',
  '1002000200110020000020110000330001',
  '1000000000000000000000000000330001',
  '1000000000000000000000000000000001',
  '1000000000000000000000000000000001',
  '1002000200110020000020110020000201',
  '1000000000110000000000110000000001',
  '1111001111110000000000111110011111',
  '1000000000000000000000000000000001',
  '1000000000000020000020000000000001',
  '1000000000000000000000000000000001',
  '1000000000000000000000000000000001',
  '1000000000000020000020000000000001',
  '1000000000000000000000000000000001',
  '1111001111110000000000111110011111',
  '1000000000110000000000110000000001',
  '1002000200110020000020110020000201',
  '1000000000000000000000000000000001',
  '1000000000000000000000000000000001',
  '1000000000000000000000000000000001',
  '1002000200110020000020110000000001',
  '1000000000110000000000110000000001',
  '1000000000110000000000110000000001',
  '1111111111111111111111111111111111',
];

export class Dungeon {
  constructor(tileSize = 48) {
    this.tileSize = tileSize;
    this.rows = MAP_LAYOUT.length;
    this.cols = MAP_LAYOUT[0].length;
    this.width = this.cols * this.tileSize;
    this.height = this.rows * this.tileSize;

    this.grid = MAP_LAYOUT.map((row) => row.split('').map(Number));
    this.spawnPoint = { x: 5 * this.tileSize, y: 5.5 * this.tileSize };

    // Dim flickering braziers placed in key dungeon areas
    this.braziers = [
      { x: 2.5 * tileSize, y: 2.5 * tileSize, color: 'rgba(86, 178, 255, 0.35)', radius: 140 },
      { x: 8.5 * tileSize, y: 2.5 * tileSize, color: 'rgba(86, 178, 255, 0.35)', radius: 140 },
      { x: 13.5 * tileSize, y: 5.5 * tileSize, color: 'rgba(120, 190, 255, 0.4)', radius: 170 },
      { x: 20.5 * tileSize, y: 5.5 * tileSize, color: 'rgba(120, 190, 255, 0.4)', radius: 170 },
      { x: 13.5 * tileSize, y: 19.5 * tileSize, color: 'rgba(120, 190, 255, 0.4)', radius: 170 },
      { x: 20.5 * tileSize, y: 19.5 * tileSize, color: 'rgba(120, 190, 255, 0.4)', radius: 170 },
      { x: 29 * tileSize, y: 4 * tileSize, color: 'rgba(162, 107, 255, 0.45)', radius: 185 },
    ];

    this.lightCanvas = document.createElement('canvas');
    this.lightCtx = this.lightCanvas.getContext('2d');
  }

  getTile(col, row) {
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) {
      return 1;
    }
    return this.grid[row][col];
  }

  isSolidTile(col, row) {
    return this.getTile(col, row) !== 0;
  }

  getZoneAt(worldX, worldY) {
    const col = Math.floor(worldX / this.tileSize);
    if (col >= 24) return 'altar_room';
    if (col >= 12) return 'statue_hall';
    return 'entry_hall';
  }

  render(ctx, camera, time) {
    const ts = this.tileSize;
    const startCol = Math.max(0, Math.floor(camera.x / ts));
    const endCol = Math.min(this.cols - 1, Math.floor((camera.x + camera.width) / ts));
    const startRow = Math.max(0, Math.floor(camera.y / ts));
    const endRow = Math.min(this.rows - 1, Math.floor((camera.y + camera.height) / ts));

    for (let row = startRow; row <= endRow; row++) {
      for (let col = startCol; col <= endCol; col++) {
        const tile = this.grid[row][col];
        const sx = Math.floor(col * ts - camera.x);
        const sy = Math.floor(row * ts - camera.y);

        this._drawFloorTile(ctx, sx, sy, col, row);
        if (tile === 1) {
          this._drawWallTile(ctx, sx, sy);
        } else if (tile === 2) {
          this._drawPillarTile(ctx, sx, sy);
        } else if (tile === 3) {
          this._drawAltarTile(ctx, sx, sy, time);
        }
      }
    }

    // Draw brazier props
    for (const b of this.braziers) {
      const bx = b.x - camera.x;
      const by = b.y - camera.y;
      if (bx < -40 || by < -40 || bx > camera.width + 40 || by > camera.height + 40) {
        continue;
      }
      ctx.fillStyle = '#2a3140';
      ctx.beginPath();
      ctx.arc(bx, by, 7, 0, Math.PI * 2);
      ctx.fill();

      const pulse = 3.5 + Math.sin(time * 7 + b.x) * 1.1;
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(bx, by, pulse + 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#bfe8ff';
      ctx.beginPath();
      ctx.arc(bx, by, pulse * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawFloorTile(ctx, x, y, col, row) {
    const ts = this.tileSize;
    const checker = (col + row) % 2 === 0;
    ctx.fillStyle = checker ? '#12161f' : '#151a24';
    ctx.fillRect(x, y, ts, ts);

    // Subtle stone grout border
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, ts - 1, ts - 1);

    // Occasional subtle floor crack/rune accent
    if ((col * 17 + row * 31) % 11 === 0) {
      ctx.strokeStyle = 'rgba(70, 110, 160, 0.08)';
      ctx.beginPath();
      ctx.moveTo(x + 10, y + 14);
      ctx.lineTo(x + 22, y + 26);
      ctx.lineTo(x + 34, y + 22);
      ctx.stroke();
    }
  }

  _drawWallTile(ctx, x, y) {
    const ts = this.tileSize;
    ctx.fillStyle = '#1f2533';
    ctx.fillRect(x, y, ts, ts);

    // Top stone bevel
    ctx.fillStyle = '#2b3346';
    ctx.fillRect(x, y, ts, 10);

    // Bottom shadow lip
    ctx.fillStyle = '#0c0f16';
    ctx.fillRect(x, y + ts - 6, ts, 6);

    ctx.strokeStyle = '#090b10';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, ts - 1, ts - 1);
  }

  _drawPillarTile(ctx, x, y) {
    const ts = this.tileSize;
    ctx.fillStyle = '#252c3b';
    ctx.fillRect(x + 6, y + 6, ts - 12, ts - 12);
    ctx.fillStyle = '#364057';
    ctx.fillRect(x + 10, y + 8, ts - 20, ts - 22);
    ctx.strokeStyle = '#53658a';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 6.5, y + 6.5, ts - 13, ts - 13);
  }

  _drawAltarTile(ctx, x, y, time) {
    const ts = this.tileSize;
    ctx.fillStyle = '#1f1d2e';
    ctx.fillRect(x + 4, y + 4, ts - 8, ts - 8);

    const glow = 0.35 + Math.sin(time * 2.5) * 0.15;
    ctx.strokeStyle = `rgba(147, 112, 255, ${glow})`;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 6, y + 6, ts - 12, ts - 12);
  }

  /**
   * Renders dark dungeon atmosphere with soft visibility around player & braziers.
   */
  renderLighting(ctx, camera, player, time) {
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

    // Darkness veil
    lctx.fillStyle = 'rgba(4, 6, 12, 0.78)';
    lctx.fillRect(0, 0, camera.width, camera.height);

    // Cut out soft light pools
    lctx.globalCompositeOperation = 'destination-out';

    const px = player.x - camera.x;
    const py = player.y - camera.y;
    const playerRadius = 210;
    const pGrad = lctx.createRadialGradient(px, py, 24, px, py, playerRadius);
    pGrad.addColorStop(0, 'rgba(0, 0, 0, 1)');
    pGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.65)');
    pGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    lctx.fillStyle = pGrad;
    lctx.beginPath();
    lctx.arc(px, py, playerRadius, 0, Math.PI * 2);
    lctx.fill();

    for (const b of this.braziers) {
      const bx = b.x - camera.x;
      const by = b.y - camera.y;
      const flicker = b.radius + Math.sin(time * 6 + b.x) * 8;
      if (
        bx < -flicker ||
        by < -flicker ||
        bx > camera.width + flicker ||
        by > camera.height + flicker
      ) {
        continue;
      }
      const bGrad = lctx.createRadialGradient(bx, by, 10, bx, by, flicker);
      bGrad.addColorStop(0, 'rgba(0, 0, 0, 0.92)');
      bGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      lctx.fillStyle = bGrad;
      lctx.beginPath();
      lctx.arc(bx, by, flicker, 0, Math.PI * 2);
      lctx.fill();
    }

    ctx.drawImage(this.lightCanvas, 0, 0);
  }
}
