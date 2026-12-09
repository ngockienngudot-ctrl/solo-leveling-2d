/**
 * Chapter 1 Hunter Allies (7-Member Synchronized Chibi Raid Squad):
 * - Named Canon Heroes (Song Chi-Yul [Fire Mage], Kim Sang-Shik [Sword], Lee Joo-Hee [Healer])
 * - 3 Extra Chibi Hunters (raid_hunter_1/2/3: Axe, Blue Jacket, Red Cloak) visible from Street/Portal,
 *   splitting in Goblin Cave so combat stays crisp 4vN, reuniting after clear, entering Temple Corridor
 *   & Double Dungeon together, fleeing/falling sequentially in Phase 2 while Core 3 retreat to Altar.
 */
export class AllyTeam {
  constructor() {
    this.allies = [
      this._createAlly('leader', './assets/sprites/song_chiyul.png?v=14', 47, -68, 36, 'Hãy tập trung tại bệ thờ!', {
        id: 'song_chiyul',
        name: 'Song Chi-Yul',
        isNamedHero: true,
      }),
      this._createAlly('fighter', './assets/sprites/kim_sangshik.png?v=14', 46, 68, 34, 'Lui về phía bệ thờ mau!', {
        id: 'kim_sangshik',
        name: 'Kim Sang-Shik',
        isNamedHero: true,
      }),
      this._createAlly('healer', './assets/sprites/lee_joohee.png?v=14', 42, -24, 92, 'Anh Jin-Woo, cẩn thận!!', {
        id: 'lee_joohee',
        name: 'Lee Joo-Hee',
        isNamedHero: true,
      }),
    ];
    this.redshirts = [
      this._createAlly('redshirt', './assets/sprites/raid_hunter_1.png?v=15', 46, -72, 64, 'Cửa đá đóng chặt rồi!! Không mở được!', {
        id: 'raid_hunter_1',
        name: 'Thợ Săn Rìu',
        isNamedHero: false,
      }),
      this._createAlly('redshirt', './assets/sprites/raid_hunter_2.png?v=15', 45, 72, 62, 'Tượng đá... chúng sống dậy thật rồi!!', {
        id: 'raid_hunter_2',
        name: 'Thợ Săn Áo Xanh',
        isNamedHero: false,
      }),
      this._createAlly('redshirt', './assets/sprites/raid_hunter_3.png?v=15', 43, 28, 88, 'Cứu tôi với! Chạy mau lên!!', {
        id: 'raid_hunter_3',
        name: 'Nữ Thợ Săn Áo Đỏ',
        isNamedHero: false,
      }),
    ];
    this.mode = 'portal'; // 'portal' | 'follow_combat' | 'double_dungeon_follow' | 'double_dungeon_wander' | 'double_dungeon_gather' | 'flee' | 'retreat_to_altar' | 'kim_flee' | 'song_carry_joohee' | 'hidden'
    this.extraMode = 'with_team'; // 'with_team' | 'split_running_out' | 'split_away' | 'returning' | 'hidden'
    this.renderScale = 1;
    this.gatherTarget = null;
    this.splitTarget = null;
    this.reunionTarget = null;
    this.altarRetreatCenter = null;
    this.healTimer = 0;
    this.boltTimer = 0;
    this.fireCastTimer = 0;
    this.healerWorriedSpoken = false;
    this.songJoinedDuo = false;
    this.burstParticles = [];
  }

  _createAlly(role, spriteSrc, drawHeight, offsetX, offsetY, panicLine, extra = {}) {
    const img = new Image();
    const unit = {
      id: extra.id || role,
      name: extra.name || role,
      isNamedHero: Boolean(extra.isNamedHero),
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
      escaped: false,
      fallen: false,
      hidden: false,
      injured: false,
      emoteCd: 0.4 + Math.random() * 1.6,
      evadeAngle: (Math.random() - 0.5) * Math.PI,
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

  getAllActiveUnits() {
    return [...this.allies, ...this.redshirts.filter((r) => !r.hidden)];
  }

  clearRedshirts() {
    this.extraMode = 'hidden';
    for (const r of this.redshirts) {
      r.hidden = true;
    }
  }

  spawnDoubleDungeonRedshirts(anchorX, anchorY) {
    this.extraMode = 'with_team';
    const offsets = [
      { dx: -102, dy: -10 },
      { dx: 102, dy: -10 },
      { dx: 24, dy: 34 },
    ];
    this.redshirts.forEach((r, idx) => {
      const off = offsets[idx] || { dx: 0, dy: 24 };
      r.hidden = false;
      r.fallen = false;
      r.fled = false;
      r.escaped = false;
      r.injured = false;
      r.x = anchorX + off.dx;
      r.y = anchorY + off.dy;
      r.wanderX = r.x;
      r.wanderY = r.y;
      r.fleeTimer = 0;
    });
  }

  startCaveSplit(exitPoint) {
    this.extraMode = 'split_running_out';
    this.splitTarget = exitPoint ? { x: exitPoint.x, y: exitPoint.y } : null;
    for (let i = 0; i < this.redshirts.length; i++) {
      const r = this.redshirts[i];
      r.hidden = false;
      r.fallen = false;
      r.fled = false;
      r.escaped = false;
      r.bubbleText = i === 0 ? 'Đi dọn nhánh phải thôi!' : '';
      r.bubbleTimer = i === 0 ? 2.2 : 0;
    }
  }

  startCaveReunion(entryPoint, gatherAnchor) {
    this.extraMode = 'returning';
    this.reunionTarget = { x: gatherAnchor.x, y: gatherAnchor.y };
    const spawnOffsets = [
      { dx: 0, dy: -26 },
      { dx: 22, dy: 2 },
      { dx: 8, dy: 28 },
    ];
    this.redshirts.forEach((r, idx) => {
      const sp = spawnOffsets[idx] || { dx: 0, dy: 0 };
      r.hidden = false;
      r.fallen = false;
      r.fled = false;
      r.escaped = false;
      r.x = entryPoint.x + sp.dx;
      r.y = entryPoint.y + sp.dy;
      r.facing = -1;
      r.isMoving = true;
      r.bubbleText = idx === 0 ? 'Nhánh bên kia sạch bóng rồi!' : '';
      r.bubbleTimer = idx === 0 ? 2.4 : 0;
    });
  }

  haveExtrasReturned() {
    if (this.extraMode === 'with_team') return true;
    if (this.extraMode !== 'returning' || !this.reunionTarget) return false;
    const slots = [
      { dx: -68, dy: 14 },
      { dx: 68, dy: 14 },
      { dx: 0, dy: 34 },
    ];
    for (let i = 0; i < this.redshirts.length; i++) {
      const r = this.redshirts[i];
      const sl = slots[i] || { dx: 0, dy: 24 };
      if (Math.hypot(this.reunionTarget.x + sl.dx - r.x, this.reunionTarget.y + sl.dy - r.y) > 28) {
        return false;
      }
    }
    this.extraMode = 'with_team';
    return true;
  }

  getFallTargetableRedshirts() {
    return this.redshirts.filter((r) => !r.fallen && !r.fled && !r.hidden);
  }

  triggerSongInjury(vfx = null) {
    const song = this.allies.find((a) => a.role === 'leader');
    if (!song || song.injured) return;
    song.injured = true;
    song.bubbleText = 'Á— cánh tay tôi!!';
    song.bubbleTimer = 2.6;
    if (vfx) {
      vfx.spawnPixelSparks(song.x, song.y - 10, '#fca5a5', 12, 1.1);
      vfx.spawnPixelSparks(song.x, song.y - 10, '#ef4444', 8, 0.9);
      vfx.showEmote?.(song, 'SHOCK', 1.8);
    }
  }

  startAltarRetreat(altarCenter) {
    this.altarRetreatCenter = { x: altarCenter.x, y: altarCenter.y };
    this.mode = 'retreat_to_altar';
    for (const a of this.allies) {
      a.fallen = false;
      a.fled = false;
      a.escaped = false;
      a.bubbleText = a.role === 'leader' ? 'Mau lùi vào giữa Tế Đàn!!' : '';
      a.bubbleTimer = a.role === 'leader' ? 2.2 : 0;
    }
  }

  haveCoreReachedAltar() {
    if (!this.altarRetreatCenter) return true;
    const spots = {
      leader: { x: this.altarRetreatCenter.x - 54, y: this.altarRetreatCenter.y + 24 },
      healer: { x: this.altarRetreatCenter.x + 36, y: this.altarRetreatCenter.y + 32 },
      fighter: { x: this.altarRetreatCenter.x + 28, y: this.altarRetreatCenter.y + 84 },
    };
    for (const a of this.allies) {
      const sp = spots[a.role];
      if (sp && Math.hypot(sp.x - a.x, sp.y - a.y) > 20) return false;
    }
    return true;
  }

  placeAtAltarEscapeFormation(altarCenter) {
    const [song, kim, joohee] = this.allies;
    this.mode = 'double_dungeon_altar_idle';
    if (song) {
      song.x = altarCenter.x - 54;
      song.y = altarCenter.y + 24;
      song.facing = 1;
      song.isMoving = false;
      song.fallen = false;
      song.fled = false;
      song.escaped = false;
    }
    if (joohee) {
      joohee.x = altarCenter.x + 36;
      joohee.y = altarCenter.y + 32;
      joohee.facing = -1;
      joohee.isMoving = false;
      joohee.fallen = false;
      joohee.fled = false;
      joohee.escaped = false;
    }
    if (kim) {
      kim.x = altarCenter.x + 28;
      kim.y = altarCenter.y + 84;
      kim.facing = 1;
      kim.isMoving = false;
      kim.fallen = false;
      kim.fled = false;
      kim.escaped = false;
    }
  }

  startKimEscape(doorPos) {
    this.mode = 'kim_flee';
    const kim = this.allies.find((a) => a.role === 'fighter');
    if (kim) {
      kim.fled = false;
      kim.escaped = false;
      kim.fleeTimer = 0;
      kim.bubbleText = 'Tôi còn vợ con ở nhà! Xin lỗi!';
      kim.bubbleTimer = 2.8;
      kim.alertExclamationTimer = 0;
      kim.targetDoor = doorPos;
    }
  }

  hasKimEscaped() {
    const kim = this.allies.find((a) => a.role === 'fighter');
    return Boolean(kim && kim.escaped);
  }

  startSongCarryJooHee(doorPos) {
    this.mode = 'song_carry_joohee';
    this.songJoinedDuo = false;
    const song = this.allies.find((a) => a.role === 'leader');
    const joohee = this.allies.find((a) => a.role === 'healer');
    if (song) {
      song.fled = false;
      song.escaped = false;
      song.targetDoor = doorPos;
    }
    if (joohee) {
      joohee.fled = false;
      joohee.escaped = false;
      joohee.targetDoor = doorPos;
      joohee.bubbleText = 'Anh Jin-Woo... nhất định phải sống nhé!!';
      joohee.bubbleTimer = 2.6;
    }
  }

  haveDuoEscaped() {
    const song = this.allies.find((a) => a.role === 'leader');
    const joohee = this.allies.find((a) => a.role === 'healer');
    return Boolean(song?.escaped && joohee?.escaped);
  }

  placeFormation(anchorX, anchorY, mode = 'portal', scale = 1) {
    this.mode = mode;
    this.extraMode = 'with_team';
    this.splitTarget = null;
    this.reunionTarget = null;
    this.altarRetreatCenter = null;
    this.renderScale = scale;
    this.healerWorriedSpoken = false;
    this.songJoinedDuo = false;
    this.burstParticles = [];

    const streetOffsets = {
      song_chiyul: { dx: -76, dy: 8, facing: -1 },
      lee_joohee: { dx: 4, dy: 12, facing: -1 },
      kim_sangshik: { dx: 82, dy: 8, facing: -1 },
      raid_hunter_1: { dx: 150, dy: -14, facing: -1 },
      raid_hunter_2: { dx: 212, dy: 10, facing: -1 },
      raid_hunter_3: { dx: 42, dy: -26, facing: -1 },
    };
    const portalOffsets = {
      song_chiyul: { dx: -72, dy: -12, facing: 1 },
      kim_sangshik: { dx: 72, dy: -12, facing: -1 },
      lee_joohee: { dx: -36, dy: 26, facing: 1 },
      raid_hunter_1: { dx: -134, dy: 12, facing: 1 },
      raid_hunter_2: { dx: 134, dy: 12, facing: -1 },
      raid_hunter_3: { dx: 42, dy: 26, facing: -1 },
    };
    const corridorOffsets = {
      song_chiyul: { dx: -48, dy: 26 },
      kim_sangshik: { dx: 48, dy: 26 },
      lee_joohee: { dx: -20, dy: 54 },
      raid_hunter_1: { dx: 44, dy: 60 },
      raid_hunter_2: { dx: -50, dy: 86 },
      raid_hunter_3: { dx: 24, dy: 90 },
    };
    const caveOffsets = {
      song_chiyul: { dx: -46, dy: -18 },
      kim_sangshik: { dx: 46, dy: -18 },
      lee_joohee: { dx: -18, dy: 14 },
      raid_hunter_1: { dx: -82, dy: 18 },
      raid_hunter_2: { dx: 82, dy: 18 },
      raid_hunter_3: { dx: 36, dy: 30 },
    };
    const ddEnterOffsets = {
      song_chiyul: { dx: -58, dy: -8 },
      kim_sangshik: { dx: 58, dy: -8 },
      lee_joohee: { dx: -22, dy: 18 },
      raid_hunter_1: { dx: -94, dy: 14 },
      raid_hunter_2: { dx: 94, dy: 14 },
      raid_hunter_3: { dx: 28, dy: 24 },
    };

    for (const a of [...this.allies, ...this.redshirts]) {
      if (mode === 'portal' && scale > 1.5) {
        const off = streetOffsets[a.id] || { dx: a.offsetX, dy: a.offsetY, facing: -1 };
        a.x = anchorX + off.dx * scale * 0.52;
        a.y = anchorY + off.dy * scale * 0.42;
        a.facing = off.facing;
      } else if (mode === 'portal') {
        const off = portalOffsets[a.id] || { dx: a.offsetX, dy: a.offsetY, facing: 1 };
        a.x = anchorX + off.dx;
        a.y = anchorY + off.dy;
        a.facing = off.facing;
      } else if (mode === 'double_dungeon_enter') {
        const off = ddEnterOffsets[a.id] || { dx: a.offsetX * 0.7, dy: 16 };
        a.x = anchorX + off.dx;
        a.y = anchorY + off.dy;
        a.facing = off.dx <= 0 ? 1 : -1;
      } else if (mode === 'double_dungeon_follow') {
        const off = corridorOffsets[a.id] || { dx: a.offsetX * 0.65, dy: 45 };
        a.x = anchorX + off.dx;
        a.y = anchorY + off.dy;
        a.facing = off.dx <= 0 ? 1 : -1;
      } else if (mode === 'follow_combat') {
        const off = caveOffsets[a.id] || { dx: a.offsetX, dy: a.offsetY };
        a.x = anchorX + off.dx;
        a.y = anchorY + off.dy;
        a.facing = off.dx >= 0 ? -1 : 1;
      } else {
        a.x = anchorX + a.offsetX * scale;
        a.y = anchorY + a.offsetY * scale;
        a.facing = a.offsetX >= 0 ? -1 : 1;
      }
      a.hp = a.maxHp;
      a.isMoving = false;
      a.walkTime = 0;
      a.wanderX = a.x;
      a.wanderY = a.y;
      a.wanderWait = 0.2 + Math.random() * 0.8;
      a.fled = false;
      a.escaped = false;
      a.fallen = false;
      a.hidden = false;
      a.injured = false;
      a.fleeTimer = 0;
      a.emoteCd = 0.4 + Math.random() * 1.4;
      a.bubbleText = '';
      a.bubbleTimer = 0;
      a.alertExclamationTimer = 0;
      a.lungeTimer = 0;
      a.attackCooldown = 0.35;
    }
  }

  _getGatherSlot(unit, target) {
    const slots = {
      song_chiyul: { dx: -82, dy: 18 },
      kim_sangshik: { dx: 82, dy: 18 },
      lee_joohee: { dx: -52, dy: 60 },
      raid_hunter_1: { dx: -96, dy: -26 },
      raid_hunter_2: { dx: 96, dy: -26 },
      raid_hunter_3: { dx: 52, dy: 60 },
    };
    const sl = slots[unit.id] || { dx: unit.offsetX, dy: 40 };
    return { x: target.x + sl.dx, y: target.y + sl.dy };
  }

  setGatherTarget(target) {
    this.gatherTarget = target ? { x: target.x, y: target.y } : null;
  }

  haveAllGathered() {
    if (!this.gatherTarget) return false;
    for (const u of this.getAllActiveUnits()) {
      const slot = this._getGatherSlot(u, this.gatherTarget);
      if (Math.hypot(slot.x - u.x, slot.y - u.y) > 24) {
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
      for (const r of this.redshirts) {
        r.bubbleText = r.panicLine;
        r.bubbleTimer = 2.4;
        r.fleeTimer = 0;
      }
    }
  }

  strikeAllyDown(ally, vfx = null) {
    // Only unnamed background redshirts fall in Double Dungeon; Song Chi-Yul, Kim Sang-Shik, and Lee Joo-Hee always survive!
    if (!ally || ally.fallen || ally.isNamedHero) return;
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
    for (const r of this.redshirts) {
      this.strikeAllyDown(r, vfx);
    }
  }

  update(dt, player, enemies = [], fleeTarget = null, vfx = null, activeMap = null, callbacks = {}) {
    if (this.mode === 'hidden' || this.mode === 'portal') {
      return;
    }

    for (const a of [...this.allies, ...this.redshirts]) {
      if (a.bubbleTimer > 0) a.bubbleTimer = Math.max(0, a.bubbleTimer - dt);
      if (a.alertExclamationTimer > 0) a.alertExclamationTimer = Math.max(0, a.alertExclamationTimer - dt);
      if (a.lungeTimer > 0) a.lungeTimer = Math.max(0, a.lungeTimer - dt);
    }

    if (this.mode === 'double_dungeon_altar_idle') {
      return;
    }

    if (this.mode === 'kim_flee') {
      const kim = this.allies.find((a) => a.role === 'fighter');
      const door = kim?.targetDoor || fleeTarget;
      if (kim && door && !kim.escaped) {
        const tx = door.x + 12;
        const ty = door.y - 32;
        const dist = Math.hypot(tx - kim.x, ty - kim.y);
        if (dist <= 22 || kim.y >= door.y - 42) {
          kim.escaped = true;
          kim.fled = true;
          kim.isMoving = false;
        } else {
          this._moveToward(kim, tx, ty, 305, dt);
        }
      }
      return;
    }

    if (this.mode === 'song_carry_joohee') {
      const song = this.allies.find((a) => a.role === 'leader');
      const joohee = this.allies.find((a) => a.role === 'healer');
      const door = song?.targetDoor || fleeTarget;
      if (song && joohee && door) {
        if (!this.songJoinedDuo) {
          const jx = joohee.x - 18;
          const jy = joohee.y;
          if (Math.hypot(jx - song.x, jy - song.y) <= 16) {
            this.songJoinedDuo = true;
          } else {
            this._moveToward(song, jx, jy, 240, dt);
          }
          return;
        }
        const tx = door.x;
        const ty = door.y - 32;
        for (const [unit, offX] of [
          [song, -15],
          [joohee, 15],
        ]) {
          if (unit.escaped) continue;
          const d = Math.hypot(tx + offX - unit.x, ty - unit.y);
          if (d <= 22 || unit.y >= door.y - 42) {
            unit.escaped = true;
            unit.fled = true;
            unit.isMoving = false;
          } else {
            this._moveToward(unit, tx + offX, ty, 225, dt);
          }
        }
      }
      return;
    }

    if (this.mode === 'double_dungeon_enter') {
      for (const a of [...this.allies, ...this.redshirts]) {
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
      const roamUnits = this.getAllActiveUnits();
      for (const a of roamUnits) {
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
        activeMap?.resolveCollision?.(a);
      }
      this._applySoftSeparation(player, [], roamUnits);
      return;
    }

    if (this.mode === 'double_dungeon_gather' && this.gatherTarget) {
      const gatherUnits = this.getAllActiveUnits();
      for (const a of gatherUnits) {
        const slot = this._getGatherSlot(a, this.gatherTarget);
        const dist = Math.hypot(slot.x - a.x, slot.y - a.y);
        if (dist > 14) {
          this._moveToward(a, slot.x, slot.y, 280, dt);
        } else {
          a.isMoving = false;
          a.walkTime = 0;
          a.facing = a.x <= this.gatherTarget.x ? 1 : -1;
        }
        activeMap?.resolveCollision?.(a);
      }
      this._applySoftSeparation(player, [], gatherUnits);
      return;
    }

    if (this.mode === 'double_dungeon_follow') {
      const followUnits = this.getAllActiveUnits();
      const followSlots = {
        song_chiyul: { dx: -48, dy: 26 },
        kim_sangshik: { dx: 48, dy: 26 },
        lee_joohee: { dx: -20, dy: 54 },
        raid_hunter_1: { dx: 44, dy: 60 },
        raid_hunter_2: { dx: -50, dy: 86 },
        raid_hunter_3: { dx: 24, dy: 90 },
      };
      for (const a of followUnits) {
        const sl = followSlots[a.id] || { dx: a.offsetX, dy: Math.abs(a.offsetY) };
        const tx = player.x + sl.dx;
        const ty = player.y + sl.dy;
        const dist = Math.hypot(tx - a.x, ty - a.y);
        if (dist > 18) {
          this._moveToward(a, tx, ty, Math.max(a.speed, player.moveSpeed * 0.98), dt);
        } else {
          a.isMoving = false;
          a.walkTime = 0;
          a.facing = player.facing;
        }
        activeMap?.resolveCollision?.(a);
      }
      this._applySoftSeparation(player, [], followUnits);
      if (activeMap?.resolveCollision) {
        for (const a of followUnits) activeMap.resolveCollision(a);
      }
      return;
    }

    if (this.mode === 'retreat_to_altar' && this.altarRetreatCenter) {
      const spots = {
        leader: { x: this.altarRetreatCenter.x - 54, y: this.altarRetreatCenter.y + 24 },
        healer: { x: this.altarRetreatCenter.x + 36, y: this.altarRetreatCenter.y + 32 },
        fighter: { x: this.altarRetreatCenter.x + 28, y: this.altarRetreatCenter.y + 84 },
      };
      for (const a of this.allies) {
        if (a.fallen || a.fled) continue;
        const sp = spots[a.role] || { x: this.altarRetreatCenter.x + a.offsetX, y: this.altarRetreatCenter.y + 30 };
        const dist = Math.hypot(sp.x - a.x, sp.y - a.y);
        if (dist > 14) {
          this._moveToward(a, sp.x, sp.y, 225, dt);
        } else {
          a.isMoving = false;
          a.facing = a.x <= this.altarRetreatCenter.x ? 1 : -1;
        }
        activeMap?.resolveCollision?.(a);
      }
      return;
    }

    if (this.mode === 'flee' && fleeTarget) {
      const guardians = callbacks?.guardians || [];
      const phaseIndex = callbacks?.phaseIndex ?? 0;
      const phaseTimer = callbacks?.phaseTimer ?? 0;
      const fleeUnits = this.getAllActiveUnits();
      const extraFatigueAt = {
        raid_hunter_1: 1.2,
        raid_hunter_2: 4.0,
        raid_hunter_3: 6.8,
      };

      for (const u of fleeUnits) {
        if (u.fallen || u.fled || u.hidden) continue;
        u.fleeTimer += dt;
        u.emoteCd = (u.emoteCd || 0) - dt;
        if (u.emoteCd <= 0) {
          u.emoteCd = 2.2 + Math.random() * 1.6;
          vfx?.showEmote?.(u, Math.random() < 0.5 ? 'SHOCK' : 'SWEAT', 1.35);
        }

        // Dynamic evasion steering away from Guardian Statues while keeping within the hall
        let evadeX = 0;
        let evadeY = 0;
        for (const g of guardians) {
          const dx = u.x - g.x;
          const dy = u.y - g.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 260 && dist > 0.5) {
            const weight = ((260 - dist) / 260) * (g.state === 'windup' ? 2.4 : 1.3);
            evadeX += (dx / dist) * weight;
            evadeY += (dy / dist) * weight;
            if (g.state === 'windup') {
              // Strafe perpendicular to statue greatsword swing
              const side = Math.sin(u.evadeAngle) >= 0 ? 1 : -1;
              evadeX += (-dy / dist) * 0.9 * side;
              evadeY += (dx / dist) * 0.9 * side;
            }
          }
        }

        // Gentle inward pull if too close to outer walls/door/throne so hunters keep kiting around the arena
        const cx = 750;
        const cy = 1040;
        const dcX = cx - u.x;
        const dcY = cy - u.y;
        const distCenter = Math.hypot(dcX, dcY);
        if (distCenter > 370) {
          const pull = (distCenter - 370) / 140;
          evadeX += (dcX / distCenter) * pull;
          evadeY += (dcY / distCenter) * pull;
        }
        if (Math.hypot(evadeX, evadeY) < 0.15) {
          u.evadeAngle += dt * 1.4;
          evadeX += Math.cos(u.evadeAngle) * 0.7;
          evadeY += Math.sin(u.evadeAngle) * 0.7;
        }

        const dirLen = Math.hypot(evadeX, evadeY) || 1;
        let spd = u.isNamedHero ? 250 : 232;
        if (!u.isNamedHero && phaseIndex === 1) {
          const fatigueStart = extraFatigueAt[u.id] ?? 3.5;
          if (phaseTimer >= fatigueStart) {
            spd = 86;
          }
        }
        const tx = u.x + (evadeX / dirLen) * 60;
        const ty = u.y + (evadeY / dirLen) * 60;
        this._moveToward(u, tx, ty, spd, dt);
        activeMap?.resolveCollision?.(u);
        u.x = Math.max(220, Math.min(1280, u.x));
        u.y = Math.max(495, Math.min(1655, u.y));
      }
      this._applySoftSeparation(player, [], fleeUnits);
      if (activeMap?.resolveCollision) {
        for (const u of fleeUnits) {
          if (!u.fallen && !u.hidden) activeMap.resolveCollision(u);
        }
      }
      return;
    }

    if (this.mode === 'follow_combat') {
      // Handle Goblin Cave wing split/reunion animation for the 3 extra hunters while core 4 fight cleanly
      if (this.extraMode === 'split_running_out' && this.splitTarget) {
        let anyRunning = false;
        for (let i = 0; i < this.redshirts.length; i++) {
          const r = this.redshirts[i];
          if (r.hidden) continue;
          const tx = this.splitTarget.x;
          const ty = this.splitTarget.y + (i - 1) * 26;
          if (Math.hypot(tx - r.x, ty - r.y) <= 22 || r.x >= this.splitTarget.x - 10) {
            r.hidden = true;
            r.isMoving = false;
          } else {
            this._moveToward(r, tx, ty, 265, dt);
            anyRunning = true;
          }
        }
        if (!anyRunning) {
          this.extraMode = 'split_away';
        }
      } else if (this.extraMode === 'returning' && this.reunionTarget) {
        const slots = [
          { dx: -68, dy: 14 },
          { dx: 68, dy: 14 },
          { dx: 0, dy: 34 },
        ];
        for (let i = 0; i < this.redshirts.length; i++) {
          const r = this.redshirts[i];
          const sl = slots[i] || { dx: 0, dy: 24 };
          const tx = this.reunionTarget.x + sl.dx;
          const ty = this.reunionTarget.y + sl.dy;
          if (Math.hypot(tx - r.x, ty - r.y) <= 18) {
            r.isMoving = false;
            r.walkTime = 0;
            r.facing = r.x <= this.reunionTarget.x ? 1 : -1;
          } else {
            this._moveToward(r, tx, ty, 245, dt);
            activeMap?.resolveCollision?.(r);
          }
        }
      } else if (this.extraMode === 'with_team') {
        const introOffsets = {
          raid_hunter_1: { dx: -82, dy: 18 },
          raid_hunter_2: { dx: 82, dy: 18 },
          raid_hunter_3: { dx: 36, dy: 30 },
        };
        for (const r of this.redshirts) {
          const off = introOffsets[r.id] || { dx: r.offsetX, dy: 20 };
          const tx = player.x + off.dx;
          const ty = player.y + off.dy;
          if (Math.hypot(tx - r.x, ty - r.y) > 20) {
            this._moveToward(r, tx, ty, 220, dt);
          } else {
            r.isMoving = false;
            r.facing = r.x <= player.x ? 1 : -1;
          }
          activeMap?.resolveCollision?.(r);
        }
      }

      const aliveEnemies = enemies.filter((e) => e.hp > 0);
      const allyPool = aliveEnemies.filter((e) => e.aggroRole !== 'player_hunter');
      const preferredTargets = allyPool.length > 0 ? allyPool : aliveEnemies;
      if (this.healTimer > 0) this.healTimer -= dt;
      if (this.boltTimer > 0) this.boltTimer -= dt;
      if (this.fireCastTimer > 0) this.fireCastTimer -= dt;

      for (const a of this.allies) {
        if (a.attackCooldown > 0) a.attackCooldown -= dt;

        if (a.role === 'healer') {
          const playerNeedsHeal = player.hp < player.maxHp * 0.75;
          const injuredAlly = this.allies.find((u) => u.hp < u.maxHp);
          let desiredX = player.x - 36;
          let desiredY = player.y + 110;
          let moveSpd = a.speed * 0.92;

          if (playerNeedsHeal) {
            desiredX = player.x - 34;
            desiredY = player.y + 30;
            moveSpd = a.speed * 1.15;
          } else if (aliveEnemies.length > 0) {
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
            this._moveToward(a, desiredX, desiredY, moveSpd, dt);
          } else {
            a.isMoving = false;
            a.walkTime = 0;
          }

          const healTarget = playerNeedsHeal ? player : injuredAlly;
          if (healTarget && this.healTimer <= 0) {
            const distToTarget = Math.hypot(healTarget.x - a.x, healTarget.y - a.y);
            if (healTarget !== player || distToTarget <= 125) {
              this.healTimer = 2.6;
              const rawAmt = healTarget === player ? 26 : 10;
              const healAmt = Math.min(rawAmt, Math.max(0, Math.round(healTarget.maxHp - healTarget.hp)));
              healTarget.hp = Math.min(healTarget.maxHp, healTarget.hp + healAmt);
              vfx?.spawnHealEffect(healTarget.x, healTarget.y, healAmt || rawAmt);
              if (healTarget === player) {
                a.facing = player.x >= a.x ? 1 : -1;
                a.bubbleText = 'Anh Jin-Woo, anh lại bị thương nữa rồi! Để em chữa cho...';
                a.bubbleTimer = 3.4;
                if (!this.healerWorriedSpoken) {
                  this.healerWorriedSpoken = true;
                  callbacks?.onHealerCare?.(a);
                }
              }
            }
          } else if (!playerNeedsHeal && !injuredAlly && preferredTargets.length > 0 && this.boltTimer <= 0) {
            const target = this._findNearest(a, preferredTargets);
            const dist = Math.hypot(target.x - a.x, target.y - a.y);
            if (dist <= 320) {
              this.boltTimer = 2.4;
              a.facing = target.x >= a.x ? 1 : -1;
              vfx?.spawnMagicBolt(a.x, a.y - 10, target, 4, (hitTarget, dmg) => {
                hitTarget.hp = Math.max(0, hitTarget.hp - dmg);
                vfx.spawnFloatingText(hitTarget.x, hitTarget.y - 28, `-${dmg}`, '#c084fc');
              });
            }
          }
          continue;
        }

        // Song Chi-Yul (C-Rank Fire Mage) & Kim Sang-Shik (Short Sword)
        if (preferredTargets.length > 0) {
          const target = this._findNearest(a, preferredTargets);
          const dist = Math.hypot(target.x - a.x, target.y - a.y);

          if (a.role === 'leader') {
            // Song Chi-Yul keeps comfortable caster distance (115-240px) and shoots fire magic
            const dx = target.x - a.x;
            const dy = target.y - a.y;
            a.facing = dx >= 0 ? 1 : -1;
            if (dist > 235) {
              this._moveToward(a, target.x, target.y, a.speed * 0.85, dt);
            } else if (dist < 95) {
              const awayAng = Math.atan2(a.y - target.y, a.x - target.x);
              this._moveToward(a, a.x + Math.cos(awayAng) * 55, a.y + Math.sin(awayAng) * 55, a.speed * 0.85, dt);
            } else {
              a.isMoving = false;
              a.walkTime = 0;
            }
            if (dist <= 290 && this.fireCastTimer <= 0) {
              this.fireCastTimer = 1.65;
              const ang = Math.atan2(dy, dx);
              const dmg = 6;
              vfx?.playFx('fireball', a.x + Math.cos(ang) * 16, a.y - 8, { angle: ang, scale: 0.72 });
              vfx?.spawnMagicBolt(a.x, a.y - 10, target, dmg, (hitTarget, d) => {
                hitTarget.hp = Math.max(0, hitTarget.hp - d);
                vfx.spawnPixelSparks(hitTarget.x, hitTarget.y - 10, '#fb923c', 8, 1.1);
                vfx.spawnFloatingText(hitTarget.x, hitTarget.y - 28, `-${d}`, '#fb923c');
              });
            }
          } else {
            // Kim Sang-Shik: melee short-sword slash (balanced 5 DMG)
            if (dist > 46) {
              this._moveToward(a, target.x, target.y, a.speed * 0.88, dt);
            } else {
              a.isMoving = false;
              a.facing = target.x >= a.x ? 1 : -1;
              if (a.attackCooldown <= 0) {
                const ang = Math.atan2(target.y - a.y, target.x - a.x);
                a.lungeX = Math.cos(ang) * 9;
                a.lungeY = Math.sin(ang) * 9;
                a.lungeTimer = 0.14;
                a.attackCooldown = 1.4;
                const dmg = 5;
                target.hp = Math.max(0, target.hp - dmg);
                vfx?.spawnPixelSlash(a.x, a.y - 6, ang, '#f8fafc', '#cbd5e1', 34);
                vfx?.spawnPixelSparks(target.x, target.y - 6, '#e2e8f0', 6);
                vfx?.spawnFloatingText(target.x, target.y - 28, `-${dmg}`, '#fde047');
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
      if (activeMap?.resolveCollision) {
        for (const a of this.allies) activeMap.resolveCollision(a);
        for (const e of aliveEnemies) activeMap.resolveCollision(e);
      }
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

  _applySoftSeparation(player, enemies, units = this.allies) {
    const minSep = 36;
    for (let i = 0; i < units.length; i++) {
      if (units[i].fallen || units[i].hidden) continue;
      for (let j = i + 1; j < units.length; j++) {
        if (units[j].fallen || units[j].hidden) continue;
        this._pushApart(units[i], units[j], minSep);
      }
      this._pushApart(units[i], player, minSep, 0.8);
      for (const e of enemies) {
        this._pushApart(units[i], e, minSep, 0.5);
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
    for (const a of [...this.allies, ...this.redshirts]) {
      if (a.fled || a.hidden) continue;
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

/**
 * Chapter 4 Raid Team (Hwang Dong-Suk, Yoo Jin-Ho, and 4 Squad Members):
 * - Construction Site assembly -> Crystal Tunnel co-op combat (pixelfx VFX + colliders)
 * - Spider Boss Room betrayal retreat, Jin-Ho pounding collapsed rocks, and Hwang return recoil.
 */
export class Chapter4RaidTeam {
  constructor() {
    this.mode = 'hidden';
    this.members = [
      this._makeMember('hwang', 'Hwang Dong-Suk', './assets/sprites/hwang_dongsuk.png?v=4', 54, 1, 'leader'),
      this._makeMember('jinho', 'Yoo Jin-Ho', './assets/sprites/yoo_jinho.png?v=4', 50, 1, 'tank'),
      this._makeMember('sub_mage', 'Pháp Sư (Nhóm Hwang)', './assets/sprites/hunter_healer.png', 48, 1, 'mage'),
      this._makeMember('sub_archer', 'Cung Thủ (Nhóm Hwang)', './assets/sprites/hunter_leader.png', 48, 1, 'archer'),
      this._makeMember('sub_sword1', 'Kiếm Sĩ 1 (Nhóm Hwang)', './assets/sprites/hunter_fighter.png', 48, 1, 'swordsman'),
      this._makeMember('sub_sword2', 'Kiếm Sĩ 2 (Nhóm Hwang)', './assets/sprites/hunter_fighter.png', 48, 1, 'swordsman'),
    ];
    this.projectiles = [];
    this.recoilTimer = 0;
  }

  _makeMember(id, name, spriteSrc, drawHeight, facing, combatRole) {
    const img = new Image();
    const m = {
      id,
      name,
      combatRole,
      x: 0,
      y: 0,
      radius: 14,
      drawHeight,
      renderScale: 1,
      facing,
      speed: id === 'hwang' ? 185 : 175,
      attackCd: 0.4 + Math.random() * 0.5,
      walkTime: Math.random() * 4,
      isMoving: false,
      visible: true,
      targetX: null,
      targetY: null,
      emoteHopTimer: 0,
      emoteHopDuration: 0.28,
      sprite: img,
      spriteLoaded: false,
    };
    img.onload = () => {
      m.spriteLoaded = true;
    };
    img.src = spriteSrc;
    return m;
  }

  getMember(id) {
    return this.members.find((m) => m.id === id) || null;
  }

  getHwangAndSquad() {
    return this.members.filter((m) => m.id !== 'jinho');
  }

  setMode(mode, mapWidth = 1376, mapHeight = 768) {
    this.mode = mode;
    this.projectiles = [];
    if (mode === 'hidden') {
      for (const m of this.members) m.visible = false;
      return;
    }

    for (const m of this.members) {
      m.visible = true;
      m.targetX = null;
      m.targetY = null;
    }

    if (mode === 'gate_idle') {
      const spots = {
        hwang: [0.495, 0.36, 1],
        jinho: [0.425, 0.43, 1],
        sub_mage: [0.565, 0.38, -1],
        sub_archer: [0.605, 0.45, -1],
        sub_sword1: [0.44, 0.33, 1],
        sub_sword2: [0.555, 0.32, -1],
      };
      for (const m of this.members) {
        const [nx, ny, fac] = spots[m.id];
        m.x = Math.round(mapWidth * nx);
        m.y = Math.round(mapHeight * ny);
        m.facing = fac;
      }
    } else if (mode === 'tunnel_coop') {
      const spots = {
        hwang: [0.49, 0.72, 1],
        jinho: [0.44, 0.79, 1],
        sub_mage: [0.56, 0.79, -1],
        sub_archer: [0.55, 0.72, -1],
        sub_sword1: [0.45, 0.71, 1],
        sub_sword2: [0.52, 0.68, -1],
      };
      for (const m of this.members) {
        const [nx, ny, fac] = spots[m.id];
        m.x = Math.round(mapWidth * nx);
        m.y = Math.round(mapHeight * ny);
        m.facing = fac;
      }
    } else if (mode === 'boss_intro') {
      const spots = {
        hwang: [0.555, 0.62, -1],
        jinho: [0.435, 0.61, 1],
        sub_mage: [0.625, 0.67, -1],
        sub_archer: [0.375, 0.67, 1],
        sub_sword1: [0.47, 0.72, 1],
        sub_sword2: [0.585, 0.73, -1],
      };
      for (const m of this.members) {
        const [nx, ny, fac] = spots[m.id];
        m.x = Math.round(mapWidth * nx);
        m.y = Math.round(mapHeight * ny);
        m.facing = fac;
      }
    } else if (mode === 'hwang_betray_retreat') {
      for (const m of this.members) {
        if (m.id === 'jinho') continue;
        m.targetX = Math.round(mapWidth * 0.5 + (Math.random() - 0.5) * 38);
        m.targetY = Math.round(mapHeight * 0.89);
      }
    } else if (mode === 'jinho_bang_door') {
      const j = this.getMember('jinho');
      for (const m of this.members) {
        if (m.id !== 'jinho') m.visible = false;
      }
      if (j) {
        j.visible = true;
        j.targetX = Math.round(mapWidth * 0.495);
        j.targetY = Math.round(mapHeight * 0.592);
      }
    } else if (mode === 'jinho_safe_corner') {
      const j = this.getMember('jinho');
      for (const m of this.members) {
        if (m.id !== 'jinho') m.visible = false;
      }
      if (j) {
        j.visible = true;
        j.targetX = Math.round(mapWidth * 0.255);
        j.targetY = Math.round(mapHeight * 0.57);
      }
    } else if (mode === 'hwang_return_enter') {
      const starts = {
        hwang: [0.50, 0.78],
        sub_sword1: [0.45, 0.80],
        sub_sword2: [0.55, 0.80],
        sub_archer: [0.46, 0.84],
        sub_mage: [0.54, 0.84],
      };
      const targets = {
        hwang: [0.50, 0.535],
        sub_sword1: [0.365, 0.565],
        sub_sword2: [0.635, 0.565],
        sub_archer: [0.425, 0.625],
        sub_mage: [0.575, 0.625],
      };
      for (const m of this.members) {
        if (m.id === 'jinho') {
          m.visible = true;
          continue;
        }
        const [sx, sy] = starts[m.id];
        const [tx, ty] = targets[m.id];
        m.x = Math.round(mapWidth * sx);
        m.y = Math.round(mapHeight * sy);
        m.targetX = Math.round(mapWidth * tx);
        m.targetY = Math.round(mapHeight * ty);
      }
    } else if (mode === 'jinho_celebrate') {
      const j = this.getMember('jinho');
      for (const m of this.members) {
        m.visible = m.id === 'jinho';
        m.targetX = null;
        m.targetY = null;
      }
      if (j) {
        j.celebrateTimer = 0;
        j.celebrateSparkleCd = 0.05;
        j.celebrateEmoteCd = 2.6;
      }
    }
  }

  triggerRecoilAllHwang(vfx) {
    for (const m of this.members) {
      if (m.id === 'jinho' || !m.visible) continue;
      m.y += 14;
      vfx?.showEmote?.(m, 'SHOCK', 2.4);
    }
  }

  update(dt, player, enemies = [], activeMap = null, vfx = null) {
    if (this.mode === 'hidden') return;

    // Update raid team ranged projectiles (fireballs/arrows in crystal tunnel)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      if (pr.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      const hitTarget = enemies.find((e) => !e.dead && Math.hypot(e.x - pr.x, e.y - pr.y) <= (e.radius || 22) + 14);
      if (hitTarget) {
        hitTarget.hp = Math.max(0, hitTarget.hp - pr.damage);
        hitTarget.hitFlash = 0.14;
        if (pr.kind === 'fireball') {
          vfx?.playFx('small_explosion', hitTarget.x, hitTarget.y - 6, { scale: 0.75 });
        } else {
          vfx?.playFx('hit_spark', hitTarget.x, hitTarget.y - 8, { angle: pr.angle, scale: 0.9 });
        }
        vfx?.spawnFloatingText(hitTarget.x, hitTarget.y - 26, `-${pr.damage}`, '#fde047', 12);
        this.projectiles.splice(i, 1);
      }
    }

    const slots = {
      hwang: [-54, -46],
      jinho: [52, -32],
      sub_mage: [-72, 24],
      sub_archer: [72, 24],
      sub_sword1: [-36, -68],
      sub_sword2: [40, -68],
    };

    for (const m of this.members) {
      if (!m.visible) continue;
      if (m.emoteHopTimer > 0) m.emoteHopTimer = Math.max(0, m.emoteHopTimer - dt);
      if (m.attackCd > 0) m.attackCd = Math.max(0, m.attackCd - dt);

      if (this.mode === 'gate_idle') {
        m.facing = player.x >= m.x ? 1 : -1;
        m.isMoving = false;
        continue;
      }

      if (m.targetX !== null && m.targetY !== null) {
        const dx = m.targetX - m.x;
        const dy = m.targetY - m.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 6) {
          const step = Math.min(dist, (this.mode === 'hwang_betray_retreat' ? 235 : 175) * dt);
          m.x += (dx / dist) * step;
          m.y += (dy / dist) * step;
          m.facing = dx >= 0 ? 1 : -1;
          m.isMoving = true;
          m.walkTime += dt;
        } else {
          m.isMoving = false;
          if (this.mode === 'hwang_betray_retreat' && m.id !== 'jinho') {
            m.visible = false;
          }
        }
        continue;
      }

      if (this.mode === 'boss_intro' || this.mode === 'hwang_return_enter') {
        m.isMoving = false;
        m.facing = player.x >= m.x ? 1 : -1;
        continue;
      }

      if (this.mode === 'jinho_celebrate' && m.id === 'jinho') {
        m.celebrateTimer = (m.celebrateTimer || 0) + dt;
        const preferredX = player.x - 54;
        const tx = preferredX >= 290 ? preferredX : player.x + 54;
        const ty = player.y + 6;
        const dx = tx - m.x;
        const dy = ty - m.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 16) {
          const step = Math.min(dist, 195 * dt);
          m.x += (dx / dist) * step;
          activeMap?.resolveCollision?.(m);
          m.y += (dy / dist) * step;
          activeMap?.resolveCollision?.(m);
          m.isMoving = true;
          m.walkTime += dt;
        } else {
          m.isMoving = false;
        }
        m.facing = player.x >= m.x ? 1 : -1;

        const highEnergy = m.celebrateTimer < 4.5;
        m.celebrateSparkleCd = (m.celebrateSparkleCd ?? 0) - dt;
        if (m.celebrateSparkleCd <= 0) {
          vfx?.spawnCelebrationSparkles?.(m.x, m.y - 16, highEnergy ? 7 : 4);
          m.celebrateSparkleCd = highEnergy ? 0.32 : 0.95;
        }
        m.celebrateEmoteCd = (m.celebrateEmoteCd ?? 0) - dt;
        if (m.celebrateEmoteCd <= 0) {
          vfx?.showEmote?.(m, highEnergy ? 'CELEBRATE' : 'HAPPY', 2.0);
          m.celebrateEmoteCd = highEnergy ? 2.2 : 3.2;
        }
        continue;
      }

      if (this.mode === 'tunnel_coop') {
        const alive = enemies.filter((e) => !e.dead && e.hp > 0);
        let nearest = null;
        let bestD = Infinity;
        for (const e of alive) {
          const d = Math.hypot(e.x - m.x, e.y - m.y);
          if (d < bestD) {
            bestD = d;
            nearest = e;
          }
        }

        const isRanged = m.combatRole === 'mage' || m.combatRole === 'archer';
        const desiredRange = isRanged ? 200 : 48;

        if (nearest && bestD < 430) {
          m.facing = nearest.x >= m.x ? 1 : -1;
          if (bestD > desiredRange + 8) {
            const dx = nearest.x - m.x;
            const dy = nearest.y - m.y;
            m.x += (dx / bestD) * m.speed * dt;
            activeMap?.resolveCollision?.(m);
            m.y += (dy / bestD) * m.speed * dt;
            activeMap?.resolveCollision?.(m);
            m.isMoving = true;
            m.walkTime += dt;
          } else {
            m.isMoving = false;
          }

          if (m.attackCd <= 0 && bestD <= desiredRange + 36) {
            const ang = Math.atan2(nearest.y - m.y, nearest.x - m.x);
            if (isRanged) {
              m.attackCd = m.combatRole === 'mage' ? 1.55 : 1.25;
              const spd = m.combatRole === 'mage' ? 300 : 390;
              this.projectiles.push({
                kind: m.combatRole === 'mage' ? 'fireball' : 'arrow',
                x: m.x,
                y: m.y - 12,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                angle: ang,
                damage: m.combatRole === 'mage' ? 16 : 12,
                life: 1.4,
              });
              vfx?.playFx(m.combatRole === 'mage' ? 'fireball' : 'arrow', m.x, m.y - 12, {
                angle: ang,
                scale: 0.72,
              });
            } else {
              m.attackCd = m.id === 'hwang' ? 1.25 : m.id === 'jinho' ? 1.45 : 1.1;
              const dmg = m.id === 'hwang' ? 18 : m.id === 'jinho' ? 10 : 14;
              nearest.hp = Math.max(0, nearest.hp - dmg);
              nearest.hitFlash = 0.14;
              if (m.id === 'hwang') {
                vfx?.playFx('hammer_smash', nearest.x, nearest.y - 6, {
                  angle: ang,
                  scale: 0.72,
                });
              } else if (m.id === 'jinho') {
                vfx?.playFx('shield_block', m.x + Math.cos(ang) * 20, m.y - 6, {
                  flipX: m.facing < 0,
                  scale: 0.75,
                });
              } else {
                vfx?.playFx('sword_slash', m.x + Math.cos(ang) * 20, m.y - 8, {
                  angle: ang,
                  scale: 0.75,
                });
              }
              vfx?.spawnFloatingText(nearest.x, nearest.y - 26, `-${dmg}`, '#bae6fd', 12);
            }
          }
        } else {
          // Follow behind/around Jin-Woo cleanly
          const [ox, oy] = slots[m.id] || [0, -40];
          const tx = player.x + ox;
          const ty = player.y + oy;
          const dx = tx - m.x;
          const dy = ty - m.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 22) {
            m.facing = dx >= 0 ? 1 : -1;
            m.x += (dx / dist) * m.speed * dt;
            activeMap?.resolveCollision?.(m);
            m.y += (dy / dist) * m.speed * dt;
            activeMap?.resolveCollision?.(m);
            m.isMoving = true;
            m.walkTime += dt;
          } else {
            m.isMoving = false;
            m.facing = player.facing;
          }
        }
      }
    }
  }

  getYSortRenderables() {
    if (this.mode === 'hidden') return [];
    const list = [];
    for (const m of this.members) {
      if (!m.visible) continue;
      list.push({
        baseY: m.y + 12,
        draw: (ctx, camera) => this._drawMember(ctx, camera, m),
      });
    }
    return list;
  }

  _drawMember(ctx, camera, m) {
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    const sx = Math.round(m.x - camera.x);
    const sy = Math.round(m.y - camera.y);

    let bob = 0;
    if (this.mode === 'jinho_celebrate' && m.id === 'jinho') {
      const ct = m.celebrateTimer || 0;
      const highEnergy = ct < 4.5;
      bob = -Math.abs(Math.sin(ct * (highEnergy ? 9.5 : 5.8))) * (highEnergy ? 14 : 7);
    } else if (m.emoteHopTimer > 0) {
      const hp = 1 - m.emoteHopTimer / (m.emoteHopDuration || 0.28);
      bob -= Math.sin(hp * Math.PI) * 12;
    } else if (m.isMoving) {
      bob = -Math.abs(Math.sin(m.walkTime * 11)) * 3;
    } else if (this.mode === 'jinho_bang_door' && m.id === 'jinho') {
      bob = Math.abs(Math.sin(performance.now() * 0.018)) * -4;
    }

    const shadowW = Math.max(8, 13 - Math.abs(bob) * 0.25);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 12, shadowW, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (m.spriteLoaded && m.sprite.naturalHeight > 0) {
      const aspect = m.sprite.naturalWidth / m.sprite.naturalHeight;
      const dh = m.drawHeight;
      const dw = Math.round(dh * aspect);
      ctx.save();
      ctx.translate(sx, Math.round(sy - 8 + bob));
      ctx.scale(m.facing, 1);
      ctx.drawImage(m.sprite, -Math.round(dw / 2), -Math.round(dh / 2), dw, dh);
      ctx.restore();
    }

    if (
      this.mode === 'gate_idle' ||
      this.mode === 'boss_intro' ||
      this.mode === 'hwang_return_enter' ||
      this.mode === 'jinho_celebrate' ||
      m.id === 'jinho' ||
      m.id === 'hwang'
    ) {
      const labelY = sy - m.drawHeight + 1 + Math.round(bob * 0.7);
      ctx.font = 'bold 10.5px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#090b10';
      ctx.fillText(m.name, sx + 1, labelY + 1);
      ctx.fillStyle = m.id === 'hwang' ? '#fca5a5' : m.id === 'jinho' ? '#fde047' : '#cbd5e1';
      ctx.fillText(m.name, sx, labelY);
    }

    ctx.imageSmoothingEnabled = prevSmooth;
  }
}
