import { unlockChapterProgress, recordIgrisDefeated, recordShadowMonarchAwakened } from './sceneManager.js?v=37';
import { ContractMap, FortressHallMap, IgrisThroneRoomMap } from './dungeon.js?v=37';
import { FortressEnemy, SummonerMageEnemy } from './enemy.js?v=37';
import { BloodRedIgrisBoss } from './boss.js?v=37';
import { SHADOW_MONARCH_PALETTE } from './vfx.js?v=37';

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

const MAGE_SPOTS = [
  [420, 500],
  [1820, 500],
  [380, 770],
  [1860, 770],
  [520, 1020],
  [1720, 1020],
  [1120, 480],
];
const HORDE_TYPES = ['heavy_knight', 'heavy_knight', 'fortress_archer', 'fortress_assassin'];

const WAVE_SPAWN_SLOTS = [
  [820, 540],
  [1420, 540],
  [1120, 470],
  [650, 650],
  [1590, 650],
  [680, 505],
  [1560, 505],
  [920, 435],
  [1320, 435],
  [760, 770],
  [1480, 770],
];

/**
 * Chapter 8 — Scene 1/3 & 2/3:
 * Refusal of 30B Won building -> Home Job Change Modal & Crimson-Purple Gate ->
 * Magnified 2240x1260 Knight Fortress Hall (3 waves + Knight Killer armor mechanic) ->
 * Giant 2240x1260 Throne Room, Silent Empty-Throne Boss Intro & 2-Phase Blood-Red Igris Fight.
 */
export class ChapterEight {
  constructor(services) {
    Object.assign(this, services);
    this.text = this.config.text;
    this.mode = null;
    this.map = null;
    this.enemies = [];
    this.waveIndex = 0;
    this.wavePendingTimer = 0;
    this.waveSpawnStarted = false;
    this.armorHintShown = false;
    this.jobGateOpen = false;
    this.jobGatePos = { x: 688, y: 525 };
    this.modalOpen = false;
    this.cutsceneLock = false;
    this.jinHoActor = null;
    this.refusalEmoteTimer = 0;
    this.refusalCalmShown = false;
    this.boss = null;
    this.throneStage = 'idle';
    this.throneTimer = 0;
    this.cameraFocus = null;
    this.cameraSpeed = null;
    this.igrisVictoryHandled = false;
    this.throneMap = null;
    this.mages = [];
    this.fallenKnights = [];
    this.survivalElapsed = 0;
    this.loopholeTriggered = false;
    this.ariseAttempt = 0;
    this.smokeFxCd = 0;
  }

  get locked() {
    const throneCutscene =
      this.mode === 'throne' &&
      ['walk_in', 'pan_throne', 'igris_descend', 'igris_point', 'twist_intro', 'loophole_cutscene', 'class_promotion'].includes(
        this.throneStage
      );
    return !['home', 'fortress', 'throne'].includes(this.mode) || !!this.modalOpen || !!this.cutsceneLock || throneCutscene;
  }

  get targets() {
    if (this.mode === 'fortress') return this.enemies.filter((e) => !e.dead);
    if (this.mode === 'throne') {
      if (this.throneStage === 'fight' && this.boss?.active && !this.boss.isDead) {
        return [this.boss];
      }
      if (this.throneStage === 'survive_horde' || this.throneStage === 'hunt_mages') {
        return [...this.mages.filter((m) => !m.dead), ...this.enemies.filter((e) => !e.dead)];
      }
      if (this.throneStage === 'desert_loophole') {
        return this.penaltyMap?.getTargetableEnemies?.() || [];
      }
    }
    return [];
  }

  isHandlingAriseRitual() {
    return this.mode === 'throne' && this.throneStage === 'arise_ritual';
  }

  get hudBoss() {
    return this.mode === 'throne' && this.boss && this.boss.active && !this.boss.isDead ? this.boss : null;
  }

  getCameraTarget() {
    if (this.mode === 'throne' && this.cameraFocus) {
      return { target: this.cameraFocus, speed: this.cameraSpeed };
    }
    return null;
  }

  _hideChapter7Widgets() {
    document.body.classList.remove('contract-active');
    document.getElementById('gym-hint')?.classList.add('hidden');
    this.hud.gymButton?.classList.add('hidden');
    this.hud.gymPanel?.classList.add('hidden');
    this.hud.renderMinimap?.(null, false);
  }

  start({ fromChapter7 = false, skipIntro = false } = {}) {
    this.fromChapter7 = fromChapter7;
    this.mode = null;
    this.enemies = [];
    this.waveIndex = 0;
    this.wavePendingTimer = 0;
    this.waveSpawnStarted = false;
    this.armorHintShown = false;
    this.jobGateOpen = false;
    this.modalOpen = false;
    this.cutsceneLock = false;
    this.jinHoActor = null;
    this.refusalEmoteTimer = 0;
    this.refusalCalmShown = false;
    this.boss = null;
    this.throneStage = 'idle';
    this.throneTimer = 0;
    this.cameraFocus = null;
    this.cameraSpeed = null;
    this.igrisVictoryHandled = false;
    this.throneMap = null;
    this.mages = [];
    this.fallenKnights = [];
    this.survivalElapsed = 0;
    this.loopholeTriggered = false;
    this.ariseAttempt = 0;
    this.smokeFxCd = 0;
    this._setClockBanner(false);
    this.shadowArmy?.clear?.();
    this._hideChapter7Widgets();
    unlockChapterProgress(8);
    if (!skipIntro) this.startRefusalScene();
  }

  startRefusalScene() {
    this.hud.setInteractPrompt(false);
    this.input.clearQueued();
    this.dialogue.clearNotification();
    const apply = () => {
      this.mode = 'refusal';
      this._hideChapter7Widgets();
      // The contract can still write to the HUD until the map switch.
      this.quest.startQuest('quest_job_change');
      this.vfx.clear();
      this.map = new ContractMap('hub', this.config7, null, 'c_rank_gate_staging_industrial');
      this.jinHoActor = this.map.addActor('jin', 762, 488, -1, false);
      this.map.addActor('han', 610, 514, 1, false);
      this.map.addActor('one', 402, 540, 1, true);
      this.map.addActor('two', 462, 566, 1, true);
      this.map.addActor('three', 512, 534, -1, true);
      Object.assign(this.player, {
        x: 688,
        y: 493,
        facing: 1,
        lunge: null,
        afterimages: [],
        isMoving: false,
        isSitting: false,
        isExercising: false,
        renderScale: 1,
        dashTimer: 0,
        isDashStriking: false,
      });
      this.mount(this.map);
    };
    const done = () => {
      this.input.clearQueued();
      this.refusalEmoteTimer = 0;
      this.refusalCalmShown = false;
      if (this.jinHoActor) {
        this.vfx.showEmote(this.jinHoActor, 'SHOCK', 2.4);
      }
      this.dialogue.triggerDialogueByEvent('c8_refuse_building', {
        onClose: () => {
          this.startHomeJobScene();
        },
      });
    };
    this.scene.startBlackCaptionSequence(0.32, 0.62, 0.35, this.text.refusal, apply, done);
  }

  startHomeJobScene() {
    this.hud.setInteractPrompt(false);
    this.input.clearQueued();
    this.dialogue.clearNotification();
    const apply = () => {
      this.mode = 'home';
      this._hideChapter7Widgets();
      this.vfx.clear();
      this.jinHoActor = null;
      this.jobGateOpen = false;
      this.modalOpen = false;
      this.map = new ContractMap('home', this.config7, this.terrain.home, 'jinwoo_apartment');
      const tp = this.terrain.home?.homeTalkPoint || { x: 688, y: 490 };
      Object.assign(this.player, {
        x: tp.x,
        y: tp.y,
        facing: -1,
        lunge: null,
        afterimages: [],
        isMoving: false,
        isSitting: false,
        isExercising: false,
        renderScale: 1,
        dashTimer: 0,
        isDashStriking: false,
      });
      this.mount(this.map);
    };
    const done = () => {
      this.input.clearQueued();
      this.dialogue.triggerDialogueByEvent('c8_home_before_job', {
        onClose: () => {
          this.modalOpen = true;
          this.input.clearQueued();
          this.player.isMoving = false;
          this.scene.triggerShake(7.5, 0.28);
          this.scene.triggerFlash(0.42, '139, 92, 246');
          this.dialogue.showJobChangeModal(this.text.jobModalTag, this.text.jobModalBody, () => {
            this.modalOpen = false;
            this.jobGateOpen = true;
            this.hud.updateObjectiveText('obj_enter_fortress', this.text.gateObjective);
            this.jobGatePos = { x: 688, y: 525 };
            this.vfx.spawnPixelSparks(this.jobGatePos.x, this.jobGatePos.y - 10, '#a855f7', 26, 1.45);
            this.vfx.spawnPixelSparks(this.jobGatePos.x, this.jobGatePos.y - 16, '#fb7185', 14, 1.2);
            this.dialogue.showNotification(
              'Cổng Chuyển Chức đỏ-tím đã mở giữa căn hộ! Lại gần nhấn [E / F] để bước vào.',
              'important',
              4500
            );
          });
        },
      });
    };
    this.scene.startBlackCaptionSequence(0.28, 0.52, 0.32, this.text.home, apply, done);
  }

  enterFortressHall() {
    this.hud.setInteractPrompt(false);
    this.input.clearQueued();
    this.vfx.playFx?.('warp_out', this.player.x, this.player.y + 8, { scale: 0.92 });
    this.vfx.spawnPixelSparks(this.player.x, this.player.y - 10, '#a855f7', 22, 1.35);

    const apply = () => {
      this.mode = 'fortress';
      this.quest.completeObjective('obj_enter_fortress');
      this._hideChapter7Widgets();
      this.vfx.clear();
      this.jobGateOpen = false;
      this.enemies = [];
      this.waveIndex = 0;
      this.wavePendingTimer = 0;
      this.waveSpawnStarted = false;
      this.armorHintShown = false;
      this.map = new FortressHallMap();
      Object.assign(this.player, {
        x: this.map.spawnPoint.x,
        y: this.map.spawnPoint.y,
        facing: 1,
        lunge: null,
        afterimages: [],
        isMoving: false,
        isSitting: false,
        isExercising: false,
        renderScale: 1,
        dashTimer: 0,
        isDashStriking: false,
      });
      this.mount(this.map);
    };

    const done = () => {
      this.input.clearQueued();
      this.vfx.spawnPixelSparks(this.player.x, this.player.y - 10, '#a855f7', 18, 1.15);
      this.dialogue.triggerDialogueByEvent('c8_fortress_enter', {
        onClose: () => {
          this._spawnWave(0);
        },
      });
    };

    this.scene.startPortalTransition(this.text.fortress, apply, done, { style: 'crimson_purple' });
  }

  _findWalkableSpawn(baseX, baseY) {
    if (this.map?.canStand(baseX, baseY, 20)) return { x: baseX, y: baseY };
    for (let r = 36; r <= 240; r += 36) {
      for (let a = 0; a < 8; a++) {
        const ang = (a / 8) * Math.PI * 2;
        const tx = Math.round(baseX + Math.cos(ang) * r);
        const ty = Math.round(baseY + Math.sin(ang) * r);
        if (this.map?.canStand(tx, ty, 20)) return { x: tx, y: ty };
      }
    }
    return { x: 1120, y: 620 };
  }

  _spawnWave(idx) {
    const waves = this.config.waves || [];
    const wave = waves[idx] || [];
    this.waveIndex = idx;
    this.waveSpawnStarted = true;
    this.wavePendingTimer = 0;
    this.enemies = [];

    for (let i = 0; i < wave.length; i++) {
      const type = wave[i];
      const slot = WAVE_SPAWN_SLOTS[i % WAVE_SPAWN_SLOTS.length];
      const pos = this._findWalkableSpawn(slot[0], slot[1]);
      const enemy = new FortressEnemy(type, pos.x, pos.y, {
        onNormalWeaponDeflect: () => this._triggerArmorHint(),
      });
      this.enemies.push(enemy);
      this.vfx.spawnPixelSparks(pos.x, pos.y - 10, '#818cf8', 10, 1.0);
    }

    this.hud.updateObjectiveText(
      'obj_clear_fortress',
      this.text.waveObjective.replace('{wave}', idx + 1).replace('{total}', waves.length).replace('{count}', wave.length)
    );
    this.dialogue.showNotification(
      `[ ĐỢT ${idx + 1} / ${waves.length} ] Quân đoàn Thiết Giáp Pháo Đài xuất hiện!`,
      'important',
      3200
    );
  }

  _triggerArmorHint() {
    if (this.armorHintShown || this.dialogue.isOpen()) return;
    this.armorHintShown = true;
    this.input.clearQueued();
    this.dialogue.triggerDialogueByEvent('c8_armor_hint');
  }

  tickVisuals(dt) {
    if (this.mode === 'refusal' && this.jinHoActor) {
      this.refusalEmoteTimer += dt;
      if (!this.refusalCalmShown && this.refusalEmoteTimer >= 3.2) {
        this.refusalCalmShown = true;
        this.vfx.showEmote(this.jinHoActor, 'CALM', 2.4);
      }
    }
  }

  _setClockBanner(show, tagText = '[ HÌNH PHẠT — SINH TỒN ]', sec = 0) {
    if (!this.penaltyBannerEl) return;
    const tagEl = this.penaltyBannerEl.querySelector('.modal-tag');
    if (tagEl) tagEl.textContent = tagText;
    if (this.penaltyClockEl) {
      const s = Math.max(0, Math.floor(sec));
      this.penaltyClockEl.textContent = `00:${String(s).padStart(2, '0')}`;
    }
    this.penaltyBannerEl.classList.toggle('hidden', !show);
  }

  _recordFallenKnight(e) {
    if (!e || e.corpseRecorded) return;
    e.corpseRecorded = true;
    this.fallenKnights.push({
      x: e.x,
      y: e.y,
      facing: e.facing || 1,
      rot: (e.facing || 1) >= 0 ? -Math.PI / 2 : Math.PI / 2,
      img: e.image,
      drawHeight: e.drawHeight || 58,
    });
  }

  _spawnHordeUnitNearMage(mage) {
    const type = HORDE_TYPES[(mage.id + this.enemies.length) % HORDE_TYPES.length];
    const ang = Math.atan2(this.player.y - mage.y, this.player.x - mage.x) + (Math.random() - 0.5) * 1.1;
    const pos = this._findWalkableSpawn(
      Math.round(mage.x + Math.cos(ang) * 72),
      Math.round(mage.y + Math.sin(ang) * 72)
    );
    const unit = new FortressEnemy(type, pos.x, pos.y, {});
    this.enemies.push(unit);
    this.vfx.spawnPixelSparks(pos.x, pos.y - 12, '#f43f5e', 8, 0.95);
    return unit;
  }

  startTwistSequence() {
    if (this.mode !== 'throne') return;
    this.throneStage = 'twist_intro';
    this.mages = [];
    this.enemies = [];
    this.fallenKnights = [];
    this.survivalElapsed = 0;
    this.loopholeTriggered = false;
    this.ariseAttempt = 0;
    this.scene.triggerShake(16, 0.55);
    this.scene.triggerFlash(0.42, '220, 38, 38');

    for (let i = 0; i < MAGE_SPOTS.length; i++) {
      const [mx, my] = MAGE_SPOTS[i];
      const m = new SummonerMageEnemy(i, mx, my, i);
      this.mages.push(m);
      this.vfx.spawnPixelSparks(m.portalX, m.portalY, '#f43f5e', 16, 1.3);
    }

    this.dialogue.showNotification(
      '[ NHIỆM VỤ CHUYỂN CHỨC THỰC SỰ BẮT ĐẦU: HÃY SỐNG SÓT CÀNG LÂU CÀNG TỐT! ]',
      'danger',
      6500
    );
    this.dialogue.triggerDialogueByEvent('c8_twist_hearthstone', {
      onClose: () => {
        this.beginSurviveHorde();
      },
    });
  }

  beginSurviveHorde() {
    this.throneStage = 'survive_horde';
    this.survivalElapsed = 0;
    this.loopholeTriggered = false;
    this.enemies = [];
    for (let i = 0; i < 12; i++) {
      this._spawnHordeUnitNearMage(this.mages[i % this.mages.length]);
    }
    this._setClockBanner(true, '[ NHIỆM VỤ CHUYỂN CHỨC — SINH TỒN ]', 0);
  }

  enterDesertLoophole() {
    this._setClockBanner(false);
    this.hud.setInteractPrompt(false);
    this.input.clearQueued();
    this.vfx.playFx?.('warp_out', this.player.x, this.player.y + 8, { scale: 1.05 });

    const apply = () => {
      this.throneMap = this.map;
      this.penaltyMap.reset();
      this.penaltyMap.survivalTimeLeft = 15;
      this.penaltyMap.furyActive = true;
      this.penaltyMap.targetWormCount = 7;
      this.map = this.penaltyMap;
      this.throneStage = 'desert_loophole';
      this.quest.completeObjective('obj_survive_horde');
      Object.assign(this.player, {
        x: this.penaltyMap.spawnPoint.x,
        y: this.penaltyMap.spawnPoint.y,
        lunge: null,
        afterimages: [],
        isMoving: false,
      });
      this.mount(this.penaltyMap);
      this._setClockBanner(true, '[ VÙNG TRỪNG PHẠT — SINH TỒN ]', 15);
    };

    const done = () => {
      this.input.clearQueued();
      this.dialogue.showNotification(
        'Vùng Trừng Phạt Sa Mạc: Né Rết Khổng Lồ trong 15 giây để hồi phục 100% trạng thái!',
        'important',
        4000
      );
    };

    this.scene.startPortalTransition('00:00 — Vùng Trừng Phạt Sa Mạc', apply, done, { style: 'red' });
  }

  returnFromDesertLoophole() {
    this._setClockBanner(false);
    this.input.clearQueued();
    this.player.restoreFull();
    this.player.refreshAllCooldowns();
    this.dialogue.showNotification(
      '[ HOÀN THÀNH HÌNH PHẠT — KÍCH HOẠT HỒI PHỤC TRẠNG THÁI! ] (100% HP/MP & Hồi chiêu)',
      'success',
      5000
    );

    const apply = () => {
      this.map = this.throneMap || new IgrisThroneRoomMap();
      this.throneStage = 'hunt_mages';
      Object.assign(this.player, {
        x: 1120,
        y: 760,
        lunge: null,
        afterimages: [],
        isMoving: false,
      });
      this.mount(this.map);
      this.player.restoreFull();
      this.player.refreshAllCooldowns();
    };

    const done = () => {
      this.input.clearQueued();
      const killed = this.mages.filter((m) => m.dead).length;
      this.quest.completeObjective('obj_survive_desert');
      this._updateMageObjective(killed);
      this.vfx.spawnPixelSparks(this.player.x, this.player.y - 12, '#38bdf8', 22, 1.4);
      this.dialogue.showNotification(
        `Đã quay lại Phòng Ngai Vàng! Tiêu diệt 7 Pháp Sư Triệu Hồi (${killed}/7) đang ẩn ở các góc!`,
        'important',
        4800
      );
    };

    this.scene.startPortalTransition('Quay Lại Phòng Ngai Vàng — Phản Công!', apply, done, { style: 'crimson_purple' });
  }

  _updateMageObjective(killed) {
    this.hud.updateObjectiveText('obj_hunt_mages',
      this.text.mageObjective.replace('{count}', killed).replace('{total}', this.mages.length));
  }

  startClassPromotion() {
    this.throneStage = 'class_promotion';
    this.input.clearQueued();
    this.player.isMoving = false;
    this.modalOpen = true;

    this.dialogue.showJobChangeModal(
      '[ NHIỆM VỤ CHUYỂN CHỨC HOÀN TẤT! ]',
      'Ghi nhận điểm thưởng vượt mức tối đa từ thời gian sinh tồn và tiêu diệt toàn bộ nguồn triệu hồi.',
      () => {
        this.scene.triggerShake(7, 0.25);
        this.dialogue.showJobChangeModal(
          '[ CHỨC NGHIỆP ĐẠT ĐƯỢC: PHÁP SƯ CHIÊU HỒN (NECROMANCER) ]',
          'Chức nghiệp ẩn hạng đặc biệt vừa mở khóa — nhưng Hệ Thống đang tiếp tục tính toán điểm thưởng vượt ngưỡng...',
          () => {
            this.dialogue.triggerDialogueByEvent('c8_necro_pause', {
              onClose: () => {
                this.scene.triggerShake(18, 0.62);
                this.scene.triggerFlash(0.58, '168, 85, 247');
                this.dialogue.showJobChangeModal(
                  '[ ĐIỂM THƯỞNG VƯỢT NGƯỠNG — THĂNG CẤP CHỨC NGHIỆP ẨN: HOÀNG ĐẾ BÓNG TỐI (SHADOW MONARCH)! ]',
                  'Cộng thưởng: +10 INT · +150 MAX MP · Mở khóa kỹ năng độc quyền [G] ARISE — Trích Xuất Bóng Tối!',
                  () => {
                    this.modalOpen = false;
                    this.player.promoteToShadowMonarch(this.inventory.getEquipmentBonuses());
                    this.dialogue.showSkillUnlockNotification(
                      'ARISE — Trích Xuất Bóng Tối',
                      '[G]',
                      './assets/icons/skill_arise.png?v=31'
                    );
                    this.throneStage = 'arise_ritual';
                    this.ariseAttempt = 0;
                    this.smokeFxCd = 0;
                  }
                );
              },
            });
          }
        );
      }
    );
  }

  _handleAriseRitualPress() {
    if (!this.boss?.corpse) return;
    if (distance(this.player, this.boss.corpse) > 165) {
      this.dialogue.showNotification('Hãy bước lại gần xác Igris hơn để dùng khẩu lệnh [G] ARISE!', 'important', 2200);
      return;
    }

    const c = this.boss.corpse;
    this.ariseAttempt += 1;
    if (this.ariseAttempt === 1) {
      this.vfx.playFx?.('dark_explosion', c.x, c.y, { scale: 1.45, palette: SHADOW_MONARCH_PALETTE });
      this.vfx.playFx?.('shadow_tendrils', c.x, c.y, { scale: 1.15, palette: SHADOW_MONARCH_PALETTE });
      this.scene.triggerShake(8, 0.25);
      this.scene.triggerFlash(0.25, '124, 58, 237');
      this.dialogue.showNotification('[ TRÍCH XUẤT THẤT BẠI (Còn 2 lần thử) ] — Lặp lại khẩu lệnh [G]!', 'danger', 3200);
      return;
    }
    if (this.ariseAttempt === 2) {
      this.vfx.playFx?.('dark_explosion', c.x, c.y, { scale: 1.75, palette: SHADOW_MONARCH_PALETTE });
      this.vfx.playFx?.('hex_sigil', c.x, c.y - 6, { scale: 1.35, palette: SHADOW_MONARCH_PALETTE });
      this.vfx.playFx?.('shadow_flames', c.x, c.y + 4, { scale: 1.4, palette: SHADOW_MONARCH_PALETTE });
      this.scene.triggerShake(12, 0.34);
      this.scene.triggerFlash(0.34, '139, 92, 246');
      this.dialogue.showNotification('[ TRÍCH XUẤT THẤT BẠI (Còn 1 lần thử) ] — Hào quang xác Igris đang rung chuyển dữ dội!', 'danger', 3200);
      return;
    }

    this.hud.setInteractPrompt(false);
    this.cutsceneLock = true;
    this.dialogue.triggerDialogueByEvent('c8_arise_command', {
      onClose: () => {
        const corpsePos = { x: c.x, y: c.y };
        this.boss.corpse = null;
        this.cutsceneLock = false;
        this.throneStage = 'monarch_done';
        this.scene.triggerShake(18, 0.55);
        this.scene.triggerFlash(0.65, '168, 85, 247');
        this.vfx.playFx?.('dark_explosion', corpsePos.x, corpsePos.y, { scale: 2.35, palette: SHADOW_MONARCH_PALETTE });
        this.vfx.playFx?.('hex_sigil', corpsePos.x, corpsePos.y - 10, { scale: 1.65, palette: SHADOW_MONARCH_PALETTE });
        this.vfx.spawnPixelSparks(corpsePos.x, corpsePos.y - 16, '#c084fc', 36, 1.5);
        this.shadowArmy?.summonShowcase(this.player, corpsePos, this.vfx);
        this.quest.completeObjective('obj_unlock_shadow');
        this.quest.completeActiveQuest(true);
        recordShadowMonarchAwakened();
        this.dialogue.showNotification(
          '[ TRÍCH XUẤT THÀNH CÔNG! KỴ SĨ BÓNG TỐI IGRIS ĐÃ GIA NHẬP QUÂN ĐOÀN! ]',
          'success',
          6500
        );
        this.dialogue.triggerDialogueByEvent('c8_shadow_monarch_end');
      },
    });
  }

  jumpToThroneForQA(stage) {
    this.quest.startQuest('quest_job_change');
    this.quest.completeObjective('obj_enter_fortress');
    this.quest.completeObjective('obj_clear_fortress');
    if (stage === 'fight') return this.enterThroneRoom();

    // Mount directly. enterThroneRoom schedules a second map and a living boss.
    this.vfx.clear();
    this.map = new IgrisThroneRoomMap();
    this.throneMap = this.map;
    this.mode = 'throne';
    this.boss = new BloodRedIgrisBoss(this.config.igris, 1120, 548);
    this.boss.hp = 0;
    this.boss.isDead = true;
    this.boss.active = false;
    this.boss.corpse = { x: 1120, y: 548, facing: -1, rot: Math.PI / 2 };
    this.igrisVictoryHandled = true;
    this.quest.completeObjective('obj_defeat_commander');
    for (const id of ['item_red_knight_helmet', 'item_hearthstone']) {
      if (!this.inventory.items.has(id)) this.inventory.addItem(id, 1);
    }
    Object.assign(this.player, {
      x: 1120, y: stage === 'twist' ? 740 : 640, lunge: null, afterimages: [],
      isMoving: false, isSitting: false, isExercising: false, dashTimer: 0, isDashStriking: false,
    });
    this.mount(this.map);
    if (stage === 'twist') return this.startTwistSequence();

    this.quest.completeObjective('obj_survive_horde');
    this.quest.completeObjective('obj_survive_desert');
    this.quest.completeObjective('obj_hunt_mages');
    this.fallenKnights = [
      { x: 960, y: 690, facing: 1, rot: -Math.PI / 2, img: null, drawHeight: 58 },
      { x: 1280, y: 690, facing: -1, rot: Math.PI / 2, img: null, drawHeight: 58 },
      { x: 1105, y: 840, facing: 1, rot: -Math.PI / 2, img: null, drawHeight: 58 },
    ];
    if (!this.player.ariseUnlocked) this.player.promoteToShadowMonarch(this.inventory.getEquipmentBonuses());
    this.throneStage = 'arise_ritual';
    this.ariseAttempt = 0;
  }

  tick(dt) {
    if (this.mode === 'throne') {
      if (this.throneStage === 'arise_ritual') {
        if (this.boss?.corpse) {
          this.smokeFxCd -= dt;
          if (this.smokeFxCd <= 0) {
            this.smokeFxCd = 0.55;
            this.vfx.playFx?.('shadow_flames', this.boss.corpse.x, this.boss.corpse.y + 4, {
              scale: 0.95,
              palette: SHADOW_MONARCH_PALETTE,
            });
            this.vfx.spawnPixelSparks(this.boss.corpse.x, this.boss.corpse.y - 8, '#a855f7', 6, 1.0);
          }
        }
        if (this.input.consumeArise()) {
          this._handleAriseRitualPress();
        }
        return;
      }

      if (this.throneStage === 'monarch_done') return;

      if (this.throneStage === 'desert_loophole') {
        if (this.input.consumeAttack(true)) {
          const res = this.player.performComboAttack(this.targets, this.vfx, this.map);
          if (res.hits > 0 || this.player.attackCooldown > 0) this.hud.triggerSkillCast('attack');
        }
        this.penaltyMap.update(dt, this.player, this.vfx);
        this._setClockBanner(true, '[ VÙNG TRỪNG PHẠT — SINH TỒN ]', Math.ceil(Math.max(0, this.penaltyMap.survivalTimeLeft)));
        if (this.player.hp <= 0) {
          this.player.restoreFull();
          this.player.x = this.penaltyMap.spawnPoint.x;
          this.player.y = this.penaltyMap.spawnPoint.y;
          this.penaltyMap.reset();
          this.penaltyMap.survivalTimeLeft = 15;
          this.penaltyMap.furyActive = true;
          this.penaltyMap.targetWormCount = 7;
          this.dialogue.showNotification('Sâu Sa Mạc áp đảo! Bắt đầu lại 15 giây Vùng Trừng Phạt!', 'danger', 3200);
          return;
        }
        if (this.penaltyMap.survivalTimeLeft <= 0) {
          this.returnFromDesertLoophole();
        }
        return;
      }

      if (this.throneStage === 'survive_horde' || this.throneStage === 'hunt_mages') {
        if (this.input.consumeAttack(true)) {
          const res = this.player.performComboAttack(this.targets, this.vfx, this.map);
          if (res.hits > 0 || this.player.attackCooldown > 0) this.hud.triggerSkillCast('attack');
        }

        const livingHordeCount = this.enemies.filter((e) => !e.dead).length;
        for (const m of this.mages) {
          m.update(dt, this.player, this.map, this.vfx, this.scene, {
            paused: false,
            onSummon: (caster) => {
              if (this.enemies.filter((e) => !e.dead).length < 14) {
                this._spawnHordeUnitNearMage(caster);
              }
            },
          });
        }
        for (const e of this.enemies) {
          e.update(dt, this.player, this.map, this.vfx, this.scene);
          if (e.dead && !e.deadDispatched) {
            e.deadDispatched = true;
            this._recordFallenKnight(e);
            this.awardExp?.(45);
          }
        }
        // Soft 68px horde separation
        const alive = this.enemies.filter((e) => !e.dead);
        for (let i = 0; i < alive.length; i++) {
          for (let j = i + 1; j < alive.length; j++) {
            const a = alive[i], b = alive[j];
            const dx = b.x - a.x, dy = b.y - a.y;
            const d = Math.hypot(dx, dy);
            if (d > 0.01 && d < 68) {
              const push = ((68 - d) / 68) * 76 * dt;
              a.move(-(dx / d) * push, -(dy / d) * push, this.map);
              b.move((dx / d) * push, (dy / d) * push, this.map);
            }
          }
        }

        if (this.throneStage === 'survive_horde') {
          this.survivalElapsed += dt;
          this._setClockBanner(true, '[ NHIỆM VỤ CHUYỂN CHỨC — SINH TỒN ]', this.survivalElapsed);
          const lowHpTrigger = this.player.hp <= this.player.maxHp * 0.25;
          if ((this.survivalElapsed >= 30 || lowHpTrigger) && !this.loopholeTriggered) {
            this.loopholeTriggered = true;
            if (this.player.hp <= 0) this.player.hp = Math.max(15, Math.round(this.player.maxHp * 0.12));
            this.throneStage = 'loophole_cutscene';
            this._setClockBanner(true, '[ THẤT BẠI NHIỆM VỤ HÀNG NGÀY ]', 0);
            this.dialogue.showNotification(
              '[ THẤT BẠI NHIỆM VỤ HÀNG NGÀY — CHUYỂN ĐẾN VÙNG TRỪNG PHẠT! ]',
              'danger',
              4500
            );
            this.dialogue.triggerDialogueByEvent('c8_daily_loophole', {
              onClose: () => {
                this.enterDesertLoophole();
              },
            });
            return;
          }
        }

        if (this.throneStage === 'hunt_mages') {
          const killed = this.mages.filter((m) => m.dead).length;
          this._updateMageObjective(killed);
          if (killed >= this.mages.length) {
            for (const e of alive) {
              e.hp = 0;
              e.deadDispatched = true;
              this._recordFallenKnight(e);
              this.vfx.spawnPixelSparks(e.x, e.y - 10, '#a855f7', 8, 1.1);
            }
            this.enemies = [];
            this.vfx.playQuestComplete();
            this.quest.completeObjective('obj_hunt_mages');
            this.startClassPromotion();
            return;
          }
        }

        if (this.player.hp <= 0) {
          this.player.restoreFull();
          this.player.x = 1120;
          this.player.y = 860;
          this.input.clearQueued();
          if (this.throneStage === 'hunt_mages') {
            this.dialogue.showNotification('Trận chiến khốc liệt... Hồi phục tại trung tâm Phòng Ngai Vàng!', 'danger', 3400);
          }
        }
        return;
      }

      if (this.throneStage !== 'fight' || !this.boss || !this.map) return;

      if (this.input.consumeAttack(true)) {
        const res = this.player.performComboAttack(this.targets, this.vfx, this.map);
        if (res.hits > 0 || this.player.attackCooldown > 0) {
          this.hud.triggerSkillCast('attack');
        }
      }

      this.boss.update(dt, this.player, this.map, this.vfx, this.scene, (sec) => {
        this.onHitStop?.(sec);
      });

      if (this.player.hp <= 0) {
        this.player.restoreFull();
        this.player.x = 1120;
        this.player.y = 860;
        this.input.clearQueued();
        this.boss.resetForRetry(1120, 548);
        this.dialogue.showNotification(this.text.igrisRetry, 'danger', 3800);
        return;
      }

      if (this.boss.isDead && !this.igrisVictoryHandled) {
        this.igrisVictoryHandled = true;
        this.throneStage = 'victory';
        this.quest.completeObjective('obj_defeat_commander');
        this.inventory.addItem('item_red_knight_helmet', 1);
        this.inventory.addItem('item_hearthstone', 1);
        this.hud.setInventoryAlert(true);
        this.awardExp?.(1200);
        recordIgrisDefeated();
        this.vfx.playQuestComplete();
        this.scene.triggerShake(8, 0.28);
        this.dialogue.showNotification(this.text.igrisLoot, 'success', 6200);
        this.dialogue.triggerDialogueByEvent('c8_igris_defeated', {
          onClose: () => {
            this.startTwistSequence();
          },
        });
      }
      return;
    }

    if (this.mode !== 'fortress' || !this.map) return;

    if (this.input.consumeAttack(true)) {
      const res = this.player.performComboAttack(this.targets, this.vfx, this.map);
      if (res.hits > 0 || this.player.attackCooldown > 0) {
        this.hud.triggerSkillCast('attack');
      }
    }

    for (const e of this.enemies) {
      e.update(dt, this.player, this.map, this.vfx, this.scene);
      if (e.dead && !e.deadDispatched) {
        e.deadDispatched = true;
        this.vfx.spawnPixelSparks(e.x, e.y - 12, '#a855f7', 14, 1.1);
        this.awardExp?.(e.type === 'heavy_knight' ? 85 : 60);
      }
    }

    // Soft 72px crowd separation between active fortress enemies
    const alive = this.targets;
    for (let i = 0; i < alive.length; i++) {
      for (let j = i + 1; j < alive.length; j++) {
        const a = alive[i];
        const b = alive[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.01 && d < 72) {
          const push = ((72 - d) / 72) * 82 * dt;
          const nx = dx / d;
          const ny = dy / d;
          a.move(-nx * push, -ny * push, this.map);
          b.move(nx * push, ny * push, this.map);
        }
      }
    }

    if (this.player.hp <= 0) {
      this.player.restoreFull();
      this.player.x = this.map.spawnPoint.x;
      this.player.y = this.map.spawnPoint.y;
      this.input.clearQueued();
      this.dialogue.showNotification(this.text.retry, 'danger', 3800);
      this._spawnWave(0);
      return;
    }

    if (this.waveSpawnStarted && !this.map.gateUnlocked && this.enemies.length > 0 && alive.length === 0) {
      if (this.wavePendingTimer <= 0) {
        this.wavePendingTimer = 0.95;
      } else {
        this.wavePendingTimer -= dt;
        if (this.wavePendingTimer <= 0) {
          const totalWaves = this.config.waves?.length || 3;
          if (this.waveIndex + 1 < totalWaves) {
            this._spawnWave(this.waveIndex + 1);
          } else {
            this.quest.completeObjective('obj_clear_fortress');
            this.map.gateUnlocked = true;
            this.vfx.playQuestComplete();
            this.scene.triggerShake(7.5, 0.25);
            this.scene.triggerFlash(0.36, '168, 85, 247');
            this.dialogue.showNotification(
              '[ ĐẠI SẢNH PHÁO ĐÀI ĐÃ SẠCH QUÂN ĐOÀN! ] Cánh cổng sắt khổng lồ phía trên đã mở — lại gần nhấn [E / F]!',
              'success',
              5600
            );
          }
        }
      }
    }
  }

  updateLocked(dt) {
    this.input.clearQueued();
    if (this.mode !== 'throne' || !this.map || !this.boss) {
      this.player.isMoving = false;
      return;
    }

    if (this.throneStage === 'walk_in') {
      const target = this.map.introWalkTarget || { x: 1120, y: 815 };
      const dy = target.y - this.player.y;
      const dx = target.x - this.player.x;
      const dist = Math.hypot(dx, dy);
      if (dist <= 6) {
        this.player.x = target.x;
        this.player.y = target.y;
        this.player.isMoving = false;
        this.throneStage = 'pan_throne';
        this.throneTimer = 0.9;
        this.cameraFocus = { x: 1120, y: 430 };
        this.cameraSpeed = 3.2;
      } else {
        const spd = 165;
        this.player.x += (dx / dist) * spd * dt;
        this.player.y += (dy / dist) * spd * dt;
        this.player.facing = 1;
        this.player.isMoving = true;
        this.player.walkTime = (this.player.walkTime || 0) + dt;
        this.cameraFocus = this.player;
        this.cameraSpeed = 6;
      }
      return;
    }

    this.player.isMoving = false;

    if (this.throneStage === 'pan_throne') {
      this.throneTimer -= dt;
      if (this.throneTimer <= 0) {
        this.throneStage = 'igris_descend';
        const seat = this.map.throneSeat || { x: 1120, y: 408 };
        this.boss.setIntroPose(seat.x, seat.y, 0, true, 1);
        this.cameraFocus = { x: 1120, y: 650 };
        this.cameraSpeed = 3.8;
      }
      return;
    }

    if (this.throneStage === 'igris_descend') {
      const dest = this.map.bossIntroPos || { x: 1120, y: 548 };
      const dx = dest.x - this.boss.x;
      const dy = dest.y - this.boss.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 5) {
        this.boss.setIntroPose(dest.x, dest.y, 2, false, 1);
        this.throneStage = 'igris_point';
        this.throneTimer = 0.78;
        this.vfx.spawnPixelSparks(dest.x, dest.y - 36, '#ef4444', 18, 1.3);
        this.scene.triggerShake(10, 0.34);
        this.scene.triggerFlash(0.30, '220, 38, 38');
        this.cameraFocus = { x: 1120, y: 690 };
        this.cameraSpeed = 4.2;
      } else {
        const step = 122 * dt;
        this.boss.advanceIntroWalk((dx / dist) * step, (dy / dist) * step);
      }
      return;
    }

    if (this.throneStage === 'igris_point') {
      this.throneTimer -= dt;
      if (this.throneTimer <= 0) {
        this.cameraFocus = null;
        this.cameraSpeed = null;
        this.throneStage = 'fight';
        this.boss.beginCombat();
      }
    }
  }

  enterThroneRoom() {
    this.hud.setInteractPrompt(false);
    this.input.clearQueued();
    this.vfx.playFx?.('warp_out', this.player.x, this.player.y + 8, { scale: 0.92 });
    this.vfx.spawnPixelSparks(this.player.x, this.player.y - 10, '#f43f5e', 24, 1.35);

    const apply = () => {
      this.mode = 'throne';
      this._hideChapter7Widgets();
      this.vfx.clear();
      this.enemies = [];
      this.map = new IgrisThroneRoomMap();
      const seat = this.map.throneSeat || { x: 1120, y: 408 };
      this.boss = new BloodRedIgrisBoss(this.config.igris, seat.x, seat.y);
      this.throneStage = 'walk_in';
      this.throneTimer = 0;
      this.igrisVictoryHandled = false;
      this.cameraFocus = this.player;
      this.cameraSpeed = 6;
      Object.assign(this.player, {
        x: this.map.spawnPoint.x,
        y: this.map.spawnPoint.y,
        facing: 1,
        lunge: null,
        afterimages: [],
        isMoving: false,
        isSitting: false,
        isExercising: false,
        renderScale: 1,
        dashTimer: 0,
        isDashStriking: false,
      });
      this.mount(this.map);
    };

    const done = () => {
      this.input.clearQueued();
      this.throneStage = 'walk_in';
    };

    this.scene.startPortalTransition(this.text.throne, apply, done, { style: 'crimson_purple' });
  }

  updateHud(available) {
    if (!available || !this.map) {
      this.hud.setInteractPrompt(false);
      return;
    }
    if (this.mode === 'home' && this.jobGateOpen) {
      if (distance(this.player, this.jobGatePos) < 92) {
        this.hud.setInteractPrompt(true, this.text.gatePrompt);
        if (this.input.consumeInteract()) {
          this.enterFortressHall();
        }
        return;
      }
    }
    if (this.mode === 'fortress' && this.map.isNearThroneGate?.(this.player.x, this.player.y)) {
      this.hud.setInteractPrompt(true, this.text.thronePrompt);
      if (this.input.consumeInteract()) {
        this.enterThroneRoom();
      }
      return;
    }
    if (this.mode === 'throne' && this.throneStage === 'arise_ritual' && this.boss?.corpse) {
      if (distance(this.player, this.boss.corpse) < 165) {
        this.hud.setInteractPrompt(true, '[G] Khẩu lệnh: "ARISE" (Trích Xuất Bóng Tối)');
        return;
      }
    }
    this.hud.setInteractPrompt(false);
  }

  renderFloorOverlay(ctx, cam, timeSec = 0) {
    if (this.mode === 'home' && this.jobGateOpen) {
      this.vfx.drawPortal(ctx, cam, this.jobGatePos.x, this.jobGatePos.y, timeSec, 'crimson_purple', 1.38);
    } else if (this.mode === 'fortress') {
      for (const e of this.enemies) {
        e.drawWarning(ctx, cam);
      }
    } else if (this.mode === 'throne' && this.throneStage !== 'desert_loophole') {
      for (const fk of this.fallenKnights) {
        const sx = Math.round(fk.x - cam.x);
        const sy = Math.round(fk.y - cam.y);
        ctx.save();
        ctx.fillStyle = 'rgba(46, 16, 101, 0.55)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + 5, 22, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        if (fk.img?.naturalWidth > 0) {
          const dw = Math.round(fk.drawHeight * (fk.img.naturalWidth / fk.img.naturalHeight));
          ctx.translate(sx, sy + 2);
          ctx.rotate(fk.rot);
          ctx.filter = 'brightness(0.42) saturate(0.45)';
          ctx.globalAlpha = 0.88;
          ctx.drawImage(fk.img, -Math.round(dw / 2), -Math.round(fk.drawHeight / 2), dw, fk.drawHeight);
        }
        ctx.restore();
      }
      for (const m of this.mages) m.drawWarning(ctx, cam, timeSec, this.vfx);
      for (const e of this.enemies) e.drawWarning(ctx, cam);
      this.boss?.renderFloorEffects(ctx, cam, timeSec);
    }
  }

  getYSortRenderables() {
    if (this.mode === 'throne') {
      if (this.throneStage === 'desert_loophole') return [];
      return [
        ...(this.boss ? this.boss.getYSortRenderables() : []),
        ...this.mages.filter((m) => !m.dead).map((m) => ({ baseY: m.y + 12, draw: (c, cam, t) => m.draw(c, cam, t) })),
        ...this.enemies.filter((e) => !e.dead).map((e) => ({ baseY: e.y + 12, draw: (c, cam, t) => e.draw(c, cam, t) })),
      ];
    }
    if (this.mode !== 'fortress') return [];
    return this.enemies
      .filter((e) => !e.dead)
      .map((e) => ({
        baseY: e.y + 12,
        draw: (c, cam, t) => e.draw(c, cam, t),
      }));
  }

  renderScreenOverlay(ctx, cam, viewW, viewH, timeSec = 0) {
    if (this.mode !== 'throne' || this.throneStage !== 'hunt_mages') return;
    const living = this.mages.filter((m) => !m.dead);
    if (!living.length) return;
    let best = living[0];
    let bestDist = distance(this.player, best);
    for (const m of living) {
      const d = distance(this.player, m);
      if (d < bestDist) {
        bestDist = d;
        best = m;
      }
    }
    const sx = best.x - cam.x;
    const sy = best.y - cam.y;
    if (sx >= 32 && sx <= viewW - 32 && sy >= 32 && sy <= viewH - 32) return;

    const cx = viewW / 2;
    const cy = viewH / 2;
    const ang = Math.atan2(sy - cy, sx - cx);
    const padX = viewW / 2 - 44;
    const padY = viewH / 2 - 44;
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    const scale = Math.min(
      Math.abs(cos) > 0.001 ? padX / Math.abs(cos) : Infinity,
      Math.abs(sin) > 0.001 ? padY / Math.abs(sin) : Infinity
    );
    const ax = Math.round(cx + cos * scale);
    const ay = Math.round(cy + sin * scale);
    const pulse = 0.8 + Math.sin(timeSec * 8) * 0.2;

    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.translate(ax, ay);
    ctx.rotate(ang);
    ctx.fillStyle = '#09040a';
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(-10, -11);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-10, 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-7, -8);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-7, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  renderPortalOverlay(ctx, cam) {
    if (this.mode !== 'home' || !this.jobGateOpen) return;
    const px = Math.round(this.jobGatePos.x - cam.x);
    const ly = Math.max(26, Math.round(this.jobGatePos.y - cam.y - 64));
    const lbl = this.text.gatePrompt;
    ctx.save();
    ctx.font = 'bold 11px "Segoe UI", sans-serif';
    const w = Math.ceil(ctx.measureText(lbl).width) + 20;
    const near = distance(this.player, this.jobGatePos) < 92;
    ctx.fillStyle = near ? 'rgba(30, 14, 52, 0.92)' : 'rgba(14, 10, 26, 0.8)';
    ctx.fillRect(px - Math.round(w / 2), ly - 12, w, 24);
    ctx.strokeStyle = near ? '#c084fc' : 'rgba(192, 132, 252, 0.65)';
    ctx.lineWidth = near ? 1.8 : 1;
    ctx.strokeRect(px - Math.round(w / 2), ly - 12, w, 24);
    ctx.fillStyle = near ? '#fae8ff' : '#d8b4fe';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lbl, px, ly);
    ctx.restore();
  }
}
