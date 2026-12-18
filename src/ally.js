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
        baseY: a.fallen ? -5000 + a.y : a.y + 12,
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
        ctx.filter = 'brightness(0.68) saturate(0.55)';
        ctx.globalAlpha = 0.88;
        ctx.drawImage(a.sprite, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.filter = 'none';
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

/**
 * Chapter 7 dungeon companion: Yoo Jin-Ho follows Sung Jin-Woo across branch rooms (01-3B)
 * and Boss arenas (06) with canon rear-guard support, 90%-mitigated immortal HP, and celebration run.
 */
export class ContractJinHoAlly {
  constructor(x, y) {
    this.id = 'c7_jinho';
    this.name = 'Yoo Jin-Ho';
    this.x = x;
    this.y = y;
    this.radius = 14;
    this.drawHeight = 49;
    this.maxHp = 500;
    this.hp = 500;
    this.facing = -1;
    this.walkTime = 0;
    this.isMoving = false;
    this.attackCd = 1.0;
    this.emoteCd = 0.8;
    this.bubbleText = '';
    this.bubbleTimer = 0;
    this.celebrateHop = 0;
    this.mode = 'follow';
    this.onReachedPlayer = null;
    this.pixelEmote = null;
    this.guardBracing = false;
    this.sprite = new Image();
    this.spriteLoaded = false;
    this.sprite.onload = () => {
      this.spriteLoaded = true;
    };
    this.sprite.src = './assets/sprites/yoo_jinho.png?v=4';
  }

  takeDamage(rawAmount = 0) {
    const reduced = Math.max(1, Math.round(rawAmount * 0.1));
    const floorHp = Math.round(this.maxHp * 0.3);
    this.hp = Math.max(floorHp, this.hp - reduced);
    return reduced;
  }

  move(dx, dy, map) {
    this.x += dx;
    map.resolveCollision(this);
    this.y += dy;
    map.resolveCollision(this);
  }

  celebrateTo(player, onDone = null) {
    this.mode = 'celebrate_walk';
    // Keep the conversation reachable even if the spot beside the player is blocked.
    this.celebrateTimeLeft = Math.hypot(player.x - this.x, player.y - this.y) / 240 + 1;
    this.onReachedPlayer = onDone;
    this.guardBracing = false;
    this.facing = player.x >= this.x ? 1 : -1;
  }

  _stepToward(tx, ty, speed, dt, map) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 6) {
      this.isMoving = false;
      return true;
    }
    this.isMoving = true;
    this.walkTime += dt;
    if (Math.abs(dx) > 3) this.facing = dx >= 0 ? 1 : -1;
    const wp = map.waypoint ? map.waypoint(this, { x: tx, y: ty, radius: this.radius }) : { x: tx, y: ty };
    const wx = wp.x - this.x;
    const wy = wp.y - this.y;
    const wl = Math.hypot(wx, wy) || 1;
    const step = Math.min(dist, speed * dt);
    this.move((wx / wl) * step, (wy / wl) * step, map);
    return false;
  }

  update(dt, player, map, enemies, boss, vfx, roomDone, isBossRoom) {
    this.attackCd = Math.max(0, this.attackCd - dt);
    this.emoteCd = Math.max(0, this.emoteCd - dt);
    this.bubbleTimer = Math.max(0, this.bubbleTimer - dt);
    this.celebrateHop = Math.max(0, this.celebrateHop - dt);
    this.hp = Math.min(this.maxHp, this.hp + 25 * dt);

    if (this.mode === 'celebrate_walk') {
      const tx = player.x + (player.x > 688 ? -56 : 56);
      const ty = Math.min(640, player.y + 8);
      const arrived = this._stepToward(tx, ty, 240, dt, map) || Math.hypot(tx - this.x, ty - this.y) <= 22;
      this.celebrateTimeLeft -= dt;
      if (arrived || this.celebrateTimeLeft <= 0) {
        this.isMoving = false;
        this.facing = player.x >= this.x ? 1 : -1;
        this.celebrateHop = 0.36;
        this.mode = 'follow';
        const cb = this.onReachedPlayer;
        this.onReachedPlayer = null;
        cb?.();
      }
      return;
    }

    if (isBossRoom && boss && !boss.dead) {
      this.guardBracing = true;
      let tx = boss.x > 688 ? 440 : 936;
      let ty = 585;
      const distBoss = Math.hypot(boss.x - this.x, boss.y - this.y);
      if (distBoss < 200) {
        tx = boss.x > 688 ? 390 : 986;
        ty = boss.y < 430 ? 600 : 280;
      }
      this._stepToward(tx, ty, 225, dt, map);
      this.facing = boss.x >= this.x ? 1 : -1;
      if ((boss.warning || boss.leap) && this.emoteCd <= 0) {
        this.emoteCd = 3.8;
        const intense = boss.isEnraged || boss.leap || boss.warning?.kind === 'rain' || boss.warning?.kind === 'flood';
        vfx?.showEmote?.(this, intense ? 'SHOCK' : 'SWEAT', 1.8);
        this.bubbleText = intense ? 'Cẩn thận anh Jin-Woo ơi!!' : 'Chiêu đó lớn quá... cố lên anh!';
        this.bubbleTimer = 2.1;
      }
      return;
    }

    this.guardBracing = false;
    const distP = Math.hypot(player.x - this.x, player.y - this.y);
    if (distP > 130) {
      this._stepToward(player.x, player.y, 215, dt, map);
    } else if (distP < 82) {
      const awayX = this.x - player.x;
      const awayY = this.y - player.y;
      const len = Math.hypot(awayX, awayY) || 1;
      this.isMoving = true;
      this.walkTime += dt;
      this.move((awayX / len) * 135 * dt, (awayY / len) * 135 * dt, map);
    } else {
      this.isMoving = false;
      if (Math.abs(player.x - this.x) > 8) this.facing = player.x >= this.x ? 1 : -1;
    }

    if (!roomDone && this.attackCd <= 0 && enemies?.length) {
      const target = enemies.find((e) => !e.dead && !e.isBossUnit && Math.hypot(e.x - this.x, e.y - this.y) <= 68);
      if (target) {
        const chip = Math.max(8, Math.round(target.maxHp * 0.045));
        if (target.hp > chip * 2) {
          target.hp -= chip;
          target.hitFlash = 0.08;
          const a = Math.atan2(target.y - this.y, target.x - this.x);
          this.facing = Math.cos(a) >= 0 ? 1 : -1;
          vfx?.spawnSlashArc?.(this.x, this.y - 6, a, 32, '#93c5fd');
          vfx?.spawnFloatingText?.(target.x, target.y - 28, '-' + chip, '#93c5fd', 12);
          if (Math.random() < 0.35 && this.bubbleTimer <= 0) {
            this.bubbleText = 'Em bọc hậu cho anh!';
            this.bubbleTimer = 1.6;
          }
          this.attackCd = 2.2;
        }
      }
    }
  }

  draw(ctx, camera, timeSec = 0) {
    const sx = Math.round(this.x - camera.x);
    const sy = Math.round(this.y - camera.y);
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    const hopY = this.celebrateHop > 0 ? -Math.sin((1 - this.celebrateHop / 0.36) * Math.PI) * 11 : 0;
    const walkBob = this.isMoving ? -Math.abs(Math.sin(this.walkTime * 11)) * 3 : 0;
    const totalBob = hopY + walkBob;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 11, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (this.guardBracing) {
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.42)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(sx, sy + 9, 17, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (this.spriteLoaded && this.sprite.naturalHeight > 0) {
      const dw = Math.round(this.drawHeight * (this.sprite.naturalWidth / this.sprite.naturalHeight));
      ctx.save();
      ctx.translate(sx, Math.round(sy - 8 + totalBob));
      ctx.scale(this.facing, 1);
      ctx.drawImage(this.sprite, -Math.round(dw / 2), -Math.round(this.drawHeight / 2), dw, this.drawHeight);
      ctx.restore();
    }

    // Compact name label + green immortal HP bar (above sprite)
    if (!this.pixelEmote) {
      ctx.save();
      ctx.font = 'bold 10px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      const nw = Math.ceil(ctx.measureText(this.name).width);
      ctx.fillStyle = 'rgba(2, 6, 23, 0.8)';
      ctx.fillRect(sx - Math.round(nw / 2) - 4, sy - this.drawHeight - 4, nw + 8, 13);
      ctx.fillStyle = '#fde047';
      ctx.fillText(this.name, sx, sy - this.drawHeight + 6);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(sx - 16, sy - this.drawHeight - 9, 32, 3);
      ctx.fillStyle = '#34d399';
      ctx.fillRect(sx - 16, sy - this.drawHeight - 9, Math.round(32 * Math.max(0.3, this.hp / this.maxHp)), 3);
      ctx.restore();
    }

    if (this.bubbleTimer > 0 && this.bubbleText) {
      const by = sy - this.drawHeight - (this.pixelEmote ? 28 : 18);
      ctx.save();
      ctx.font = 'bold 10px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      const tw = Math.ceil(ctx.measureText(this.bubbleText).width);
      ctx.fillStyle = 'rgba(8, 18, 36, 0.92)';
      ctx.fillRect(sx - Math.round(tw / 2) - 6, by - 12, tw + 12, 16);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx - Math.round(tw / 2) - 6, by - 12, tw + 12, 16);
      ctx.fillStyle = '#fef08a';
      ctx.fillText(this.bubbleText, sx, by);
      ctx.restore();
    }

    ctx.imageSmoothingEnabled = prevSmooth;
  }
}

const SHADOW_PAL = ['#090414', '#1e1b4b', '#4c1d95', '#7c3aed', '#a855f7', '#38bdf8', '#e0f2fe'];

/**
 * Shadow Army Manager ([G] ARISE — Shadow Igris 4-frame AI + Shadow Soldiers).
 * Handles both the Throne Room extraction showcase and persistent 20s battle summons across all chapters.
 */
export class ShadowArmyManager {
  constructor() {
    this.units = [];
    this.afterimages = [];
    this.smokeReturns = [];
    this.mode = 'idle'; // 'idle' | 'battle' | 'showcase'
    this.timer = 0;

    this.igrisSheet = new Image();
    this.igrisSheetLoaded = false;
    this.igrisSheet.onload = () => {
      this.igrisSheetLoaded = true;
    };
    this.igrisSheet.src = './assets/sprites/shadow_igris_sheet.png?v=31';

    this.soldierImg = new Image();
    this.soldierLoaded = false;
    this.soldierImg.onload = () => {
      this.soldierLoaded = true;
    };
    this.soldierImg.src = './assets/sprites/fortress_knight.png?v=31';
  }

  clear() {
    this.units = [];
    this.afterimages = [];
    this.smokeReturns = [];
    this.mode = 'idle';
    this.timer = 0;
  }

  _makeUnit(role, x, y) {
    return {
      role,
      name: role === 'igris' ? 'Kỵ Sĩ Bóng Tối Igris' : 'Chiến Binh Bóng Tối',
      x,
      y,
      radius: role === 'igris' ? 20 : 15,
      drawHeight: role === 'igris' ? 76 : 56,
      facing: -1,
      speed: role === 'igris' ? 285 : 235,
      gaitDist: 0,
      gaitStep: 0,
      moving: false,
      windup: 0,
      strikeHold: 0,
      cooldown: 0.2,
      leanAngle: 0,
      afterimageCd: 0,
      attackTarget: null,
      offsetAng: Math.random() * Math.PI * 2,
    };
  }

  summonBattle(player, vfx = null, duration = 20) {
    this.units = [];
    this.afterimages = [];
    this.smokeReturns = [];
    this.mode = 'battle';
    this.timer = duration;

    const slots = [
      ['igris', -48, -22],
      ['soldier', 52, -16],
      ['soldier', -36, 42],
    ];
    for (const [role, ox, oy] of slots) {
      const u = this._makeUnit(role, player.x + ox, player.y + oy);
      u.facing = ox < 0 ? -1 : 1;
      this.units.push(u);
      vfx?.playFx?.('shadow_flames', u.x, u.y + 4, { scale: role === 'igris' ? 1.15 : 0.8, palette: SHADOW_PAL });
      vfx?.spawnPixelSparks?.(u.x, u.y - 12, '#a855f7', 12, 1.15);
    }
  }

  summonShowcase(player, igrisPos, vfx = null) {
    this.units = [];
    this.afterimages = [];
    this.smokeReturns = [];
    this.mode = 'showcase';
    this.timer = 0;

    const igris = this._makeUnit('igris', igrisPos.x, igrisPos.y);
    igris.facing = player.x >= igris.x ? 1 : -1;
    this.units.push(igris);
    vfx?.playFx?.('shadow_flames', igris.x, igris.y + 4, { scale: 1.3, palette: SHADOW_PAL });

    const knightOffsets = [
      [-130, -45],
      [135, -35],
      [-15, 118],
    ];
    for (const [ox, oy] of knightOffsets) {
      const sx = player.x + ox;
      const sy = player.y + oy;
      const s = this._makeUnit('soldier', sx, sy);
      s.facing = player.x >= sx ? 1 : -1;
      this.units.push(s);
      vfx?.playFx?.('shadow_flames', sx, sy + 4, { scale: 0.85, palette: SHADOW_PAL });
      vfx?.spawnPixelSparks?.(sx, sy - 10, '#7c3aed', 10, 1.0);
    }
  }

  _dissolveToShadow(player, vfx) {
    for (const u of this.units) {
      for (let k = 0; k < 7; k++) {
        this.smokeReturns.push({
          x: u.x + (Math.random() - 0.5) * 18,
          y: u.y - 10 + (Math.random() - 0.5) * 18,
          life: 0.45 + k * 0.03,
          maxLife: 0.65,
        });
      }
      vfx?.spawnPixelSparks?.(u.x, u.y - 12, '#7c3aed', 10, 1.0);
    }
    this.units = [];
    this.afterimages = [];
    this.mode = 'idle';
    this.timer = 0;
  }

  _nearestEnemy(u, targets) {
    let best = null;
    let bestD = Infinity;
    for (const t of targets || []) {
      if (!t || t.dead || t.isDead || t.hp <= 0) continue;
      const d = Math.hypot(t.x - u.x, t.y - u.y);
      if (d < bestD) {
        bestD = d;
        best = t;
      }
    }
    return best ? { target: best, dist: bestD } : null;
  }

  update(dt, player, targets = [], map = null, vfx = null) {
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].alpha -= dt * 3.8;
      if (this.afterimages[i].alpha <= 0) this.afterimages.splice(i, 1);
    }
    for (let i = this.smokeReturns.length - 1; i >= 0; i--) {
      const sm = this.smokeReturns[i];
      sm.life -= dt;
      sm.x += (player.x - sm.x) * Math.min(1, dt * 8.5);
      sm.y += (player.y + 6 - sm.y) * Math.min(1, dt * 8.5);
      if (sm.life <= 0) this.smokeReturns.splice(i, 1);
    }

    if (this.mode === 'idle' || this.units.length === 0) return;

    if (this.mode === 'battle') {
      this.timer -= dt;
      if (this.timer <= 0) {
        this._dissolveToShadow(player, vfx);
        return;
      }
    }

    for (let idx = 0; idx < this.units.length; idx++) {
      const u = this.units[idx];
      u.cooldown = Math.max(0, u.cooldown - dt);
      u.strikeHold = Math.max(0, u.strikeHold - dt);

      if (this.mode === 'showcase') {
        const ang = u.role === 'igris' ? -Math.PI * 0.72 : (idx * 2.1 - 0.8);
        const rad = u.role === 'igris' ? 76 : 112;
        const gx = player.x + Math.cos(ang) * rad;
        const gy = player.y + Math.sin(ang) * rad;
        const dx = gx - u.x;
        const dy = gy - u.y;
        const d = Math.hypot(dx, dy);
        if (d > 14) {
          const step = Math.min(d, u.speed * 0.65 * dt);
          u.x += (dx / d) * step;
          u.y += (dy / d) * step;
          map?.resolveCollision?.(u);
          u.moving = true;
          u.facing = dx >= 0 ? 1 : -1;
          u.gaitDist += step;
          if (u.gaitDist >= 32) {
            u.gaitDist -= 32;
            u.gaitStep = 1 - u.gaitStep;
          }
        } else {
          u.moving = false;
          u.facing = player.facing;
        }
        continue;
      }

      // Windup -> Cleave (Frame 2 -> Frame 3)
      if (u.windup > 0) {
        u.windup -= dt;
        if (u.windup <= 0) {
          u.strikeHold = 0.22;
          u.cooldown = u.role === 'igris' ? 0.75 : 0.95;
          const t = u.attackTarget;
          const ang = t ? Math.atan2(t.y - u.y, t.x - u.x) : (u.facing >= 0 ? 0 : Math.PI);
          u.facing = Math.cos(ang) >= 0 ? 1 : -1;
          const cx = u.x + Math.cos(ang) * (u.role === 'igris' ? 42 : 30);
          const cy = u.y + Math.sin(ang) * (u.role === 'igris' ? 42 : 30);
          vfx?.playFx?.(u.role === 'igris' ? 'double_slash' : 'sword_slash', cx, cy - 8, {
            angle: ang,
            scale: u.role === 'igris' ? 1.35 : 0.95,
            palette: SHADOW_PAL,
          });
          const cleaveR = u.role === 'igris' ? 104 : 76;
          const intVal = player.stats?.int || 10;
          const dmg =
            u.role === 'igris'
              ? Math.round(player.attack * 1.15 + intVal * 3.5)
              : Math.round(player.attack * 0.65 + intVal * 1.6);
          for (const e of targets || []) {
            if (!e || e.dead || e.isDead || e.hp <= 0) continue;
            if (Math.hypot(e.x - cx, e.y - cy) <= cleaveR + (e.radius || 16)) {
              e.hp = Math.max(0, e.hp - dmg);
              e.hitFlash = 0.08;
              if (typeof e.move === 'function' && map) {
                e.move(Math.cos(ang) * 14, Math.sin(ang) * 14, map);
              }
              vfx?.spawnPixelSparks?.(e.x, e.y - 12, '#a855f7', 7, 1.0);
              vfx?.spawnFloatingText?.(e.x, e.y - 32, `-${dmg}`, u.role === 'igris' ? '#c084fc' : '#93c5fd', 14);
            }
          }
          u.attackTarget = null;
        }
        continue;
      }

      const found = this._nearestEnemy(u, targets);
      if (found) {
        const { target, dist } = found;
        const dx = target.x - u.x;
        const dy = target.y - u.y;
        u.facing = dx >= 0 ? 1 : -1;
        const atkDist = (u.role === 'igris' ? 78 : 58) + (target.radius || 16);
        if (dist <= atkDist && u.cooldown <= 0) {
          u.moving = false;
          u.leanAngle = 0;
          u.attackTarget = target;
          u.windup = u.role === 'igris' ? 0.18 : 0.24;
        } else if (dist > atkDist * 0.72) {
          const spd = u.speed;
          const stepX = (dx / dist) * spd * dt;
          const stepY = (dy / dist) * spd * dt;
          const px = u.x, py = u.y;
          u.x += stepX;
          map?.resolveCollision?.(u);
          u.y += stepY;
          map?.resolveCollision?.(u);
          const moved = Math.hypot(u.x - px, u.y - py);
          u.moving = moved > 0.2;
          u.leanAngle = u.moving ? (dx >= 0 ? 0.06 : -0.06) : 0;
          if (u.moving) {
            u.gaitDist += moved;
            if (u.gaitDist >= 32) {
              u.gaitDist -= 32;
              u.gaitStep = 1 - u.gaitStep;
            }
            if (u.role === 'igris') {
              u.afterimageCd -= dt;
              if (u.afterimageCd <= 0) {
                u.afterimageCd = 0.075;
                this.afterimages.push({ x: u.x, y: u.y, facing: u.facing, frame: 1, alpha: 0.65 });
              }
            }
          }
        } else {
          u.moving = false;
          u.leanAngle = 0;
        }
      } else {
        // Orbit / guard Jin-Woo smoothly
        const ang = u.role === 'igris' ? -Math.PI * 0.75 : idx * 2.2;
        const distHome = u.role === 'igris' ? 76 : 108;
        const gx = player.x + Math.cos(ang) * distHome;
        const gy = player.y + Math.sin(ang) * distHome;
        const dx = gx - u.x;
        const dy = gy - u.y;
        const d = Math.hypot(dx, dy);
        if (d > 18) {
          const step = Math.min(d, u.speed * 0.85 * dt);
          u.x += (dx / d) * step;
          u.y += (dy / d) * step;
          map?.resolveCollision?.(u);
          u.moving = true;
          u.facing = dx >= 0 ? 1 : -1;
          u.gaitDist += step;
          if (u.gaitDist >= 32) {
            u.gaitDist -= 32;
            u.gaitStep = 1 - u.gaitStep;
          }
        } else {
          u.moving = false;
          u.facing = player.facing;
          u.leanAngle = 0;
        }
      }
    }
  }

  renderFloorEffects(ctx, cam, timeSec = 0) {
    if (!this.units.length && !this.smokeReturns.length) return;
    ctx.save();
    for (const u of this.units) {
      const ux = Math.round(u.x - cam.x);
      const uy = Math.round(u.y - cam.y + 10);
      const pulse = 0.25 + Math.sin(timeSec * 5 + u.offsetAng) * 0.08;
      ctx.fillStyle = `rgba(124, 58, 237, ${pulse.toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(ux, uy, u.role === 'igris' ? 30 : 20, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const sm of this.smokeReturns) {
      const sx = Math.round(sm.x - cam.x);
      const sy = Math.round(sm.y - cam.y);
      ctx.globalAlpha = Math.max(0, sm.life / sm.maxLife);
      ctx.fillStyle = '#581c87';
      ctx.fillRect(sx - 5, sy - 5, 10, 10);
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(sx - 2, sy - 2, 4, 4);
    }
    ctx.restore();
  }

  getYSortRenderables() {
    if (!this.units.length) return [];
    const list = [];
    for (const g of this.afterimages) {
      list.push({
        baseY: g.y + 8,
        draw: (ctx, cam) => {
          if (!this.igrisSheetLoaded || !this.igrisSheet.naturalWidth) return;
          const prev = ctx.imageSmoothingEnabled;
          ctx.imageSmoothingEnabled = false;
          const cellW = Math.round(this.igrisSheet.naturalWidth / 4);
          const cellH = this.igrisSheet.naturalHeight;
          const dw = Math.round(76 * (cellW / cellH));
          ctx.save();
          ctx.translate(Math.round(g.x - cam.x), Math.round(g.y - cam.y + 12));
          ctx.scale(-g.facing, 1);
          ctx.globalAlpha = g.alpha * 0.45;
          ctx.filter = 'drop-shadow(0 0 6px #a855f7)';
          ctx.drawImage(this.igrisSheet, g.frame * cellW, 0, cellW, cellH, -Math.round(dw / 2), -76, dw, 76);
          ctx.restore();
          ctx.imageSmoothingEnabled = prev;
        },
      });
    }

    for (const u of this.units) {
      list.push({
        baseY: u.y + 12,
        draw: (ctx, cam) => {
          const prev = ctx.imageSmoothingEnabled;
          ctx.imageSmoothingEnabled = false;
          const sx = Math.round(u.x - cam.x);
          const sy = Math.round(u.y - cam.y + 12);

          if (u.role === 'igris') {
            if (this.igrisSheetLoaded && this.igrisSheet.naturalWidth > 0) {
              const cellW = Math.round(this.igrisSheet.naturalWidth / 4);
              const cellH = this.igrisSheet.naturalHeight;
              const dw = Math.round(u.drawHeight * (cellW / cellH));
              const frameIdx = u.windup > 0 ? 2 : u.strikeHold > 0 ? 3 : u.moving ? u.gaitStep : 0;
              ctx.save();
              ctx.translate(sx, sy);
              ctx.scale(-u.facing, 1);
              if (u.leanAngle) ctx.rotate(u.leanAngle * (u.facing >= 0 ? -1 : 1));
              ctx.filter = 'drop-shadow(0 0 6px rgba(168, 85, 247, 0.72))';
              ctx.drawImage(
                this.igrisSheet,
                frameIdx * cellW,
                0,
                cellW,
                cellH,
                -Math.round(dw / 2),
                -u.drawHeight,
                dw,
                u.drawHeight
              );
              ctx.restore();
            }
            ctx.save();
            ctx.font = 'bold 10px "Segoe UI", sans-serif';
            ctx.textAlign = 'center';
            ctx.strokeStyle = '#090414';
            ctx.lineWidth = 3;
            ctx.strokeText(u.name, sx, sy - u.drawHeight - 8);
            ctx.fillStyle = '#c084fc';
            ctx.fillText(u.name, sx, sy - u.drawHeight - 8);
            ctx.restore();
          } else {
            if (this.soldierLoaded && this.soldierImg.naturalWidth > 0) {
              const dw = Math.round(u.drawHeight * (this.soldierImg.naturalWidth / this.soldierImg.naturalHeight));
              ctx.save();
              ctx.translate(sx, sy);
              ctx.scale(u.facing, 1);
              if (u.strikeHold > 0) ctx.rotate(0.14);
              else if (u.moving) ctx.rotate((u.gaitStep ? 1 : -1) * 0.05);
              ctx.globalAlpha = 0.92;
              ctx.filter = 'brightness(0.18) drop-shadow(0 0 5px rgba(139, 92, 246, 0.85))';
              ctx.drawImage(this.soldierImg, -Math.round(dw / 2), -u.drawHeight, dw, u.drawHeight);
              ctx.restore();
            }
            // Shadow Soldier glowing cyan-violet eye slit
            ctx.fillStyle = '#a855f7';
            ctx.fillRect(sx + u.facing * 2 - 4, sy - u.drawHeight + 13, 3, 2);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(sx + u.facing * 2 + 2, sy - u.drawHeight + 13, 3, 2);
          }

          ctx.imageSmoothingEnabled = prev;
        },
      });
    }
    return list;
  }
}
