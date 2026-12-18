import { InputHandler } from './input.js';
import { ChapterSeven } from './chapter7.js?v=37';
import { ChapterEight } from './chapter8.js?v=37';
import { Camera } from './camera.js';
import {
  Dungeon,
  FamilyHospitalRoomMap,
  StreetPlazaMap,
  HospitalRoomMap,
  HospitalCorridorMap,
  HospitalYardMap,
  PortalPlazaMap,
  PrologueCaveMap,
  TempleCorridorMap,
  HapjeongSubwayMap,
  Chapter4Map,
  SeoulCafeMap,
  DemonCastleMap,
  DRankParkMap,
  DRankForkMap,
  KangAmbushMap,
  DroppedItem,
} from './dungeon.js?v=37';
import { Player } from './player.js?v=37';
import { QuestManager } from './questManager.js';
import { StatueOfGodBoss, KasakaBoss, SpiderBoss, CerberusBoss, KangTaeShikBoss } from './boss.js?v=37';
import {
  createHapjeongEnemies,
  createCrystalTunnelSpiders,
  createHwangPvpSquad,
} from './enemy.js?v=37';
import {
  SceneManager,
  unlockChapterProgress,
  unlockAllChaptersTemp,
  recordCartenonSurvivors,
  grantDungeonRewards,
} from './sceneManager.js?v=37';
import { InventoryManager } from './inventory.js';
import { AllyTeam, Chapter4RaidTeam, ShadowArmyManager } from './ally.js?v=37';
import { VFXManager } from './vfx.js?v=37';
import { DesertPenaltyMap } from './penalty.js';
import { SystemHUD } from '../ui/hud.js?v=37';
import { DialogueSystem } from '../ui/dialogue.js?v=37';
import { SystemPanels } from '../ui/panels.js';
import { CharacterSelectUI, PrologueProfileUI } from '../ui/prologue.js?v=37';

const MAX_DT = 0.05; // Cap dt to prevent wall tunneling on tab switch

const THREE_RULES = [
  '1. Kính thờ Thần (Worship the God).',
  '2. Tạ ơn Thần (Praise the God).',
  '3. Chứng minh lòng tin (Prove Your Faith).',
];

async function loadGameData() {
  const response = await fetch('./data/quests.json');
  if (!response.ok) {
    throw new Error(`Không thể tải /data/quests.json (HTTP ${response.status})`);
  }
  return response.json();
}

async function init() {
  const gameContainer = document.getElementById('game-container');
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  const resizeCanvas = () => {
    canvas.width = gameContainer?.clientWidth || window.innerWidth;
    canvas.height = gameContainer?.clientHeight || window.innerHeight;
  };
  resizeCanvas();

  const gameData = await loadGameData();
  const playerCharId = gameData.metadata?.player_character_id ?? 'char_sung_jinwoo';
  const jinWooData = gameData.characters?.find((c) => c.id === playerCharId);
  const dodgeSkillData = gameData.skills?.find((s) => s.id === 'skill_dodge');
  const heavySlashData = gameData.skills?.find((s) => s.id === 'skill_heavy_slash');
  const dashStrikeData = gameData.skills?.find((s) => s.id === 'skill_dash_strike');
  const stealthSkillData = gameData.skills?.find((s) => s.id === 'skill_stealth');
  const statueBossData = gameData.bosses?.find((b) => b.id === 'boss_statue_of_god');
  const kasakaBossData = gameData.bosses?.find((b) => b.id === 'boss_kasaka');
  const spiderBossData = gameData.bosses?.find((b) => b.id === 'boss_giant_spider');
  const cerberusBossData = gameData.bosses?.find((b) => b.id === 'boss_cerberus');
  const kangBossData = gameData.bosses?.find((b) => b.id === 'boss_kang_taeshik');

  const sister = gameData.npcs.find(npc => npc.id === 'npc_sister');
  const jinAh = { id: sister.id, name: sister.name_vi, sprite: new Image(), heightRatio: sister.height_ratio };
  jinAh.sprite.src = sister.sprite;
  const familyHospital = new FamilyHospitalRoomMap(jinAh);
  const streetPlaza = new StreetPlazaMap();
  const portalPlaza = new PortalPlazaMap();
  const prologueCave = new PrologueCaveMap();
  const templeCorridor = new TempleCorridorMap();
  const doubleDungeon = new Dungeon();
  const hospitalRoom = new HospitalRoomMap();
  const hospitalCorridor = new HospitalCorridorMap();
  const hospitalYard = new HospitalYardMap();
  const penaltyMap = new DesertPenaltyMap();
  const hapjeongZone1 = new HapjeongSubwayMap('zone1');
  const hapjeongZone2 = new HapjeongSubwayMap('zone2');
  const hapjeongZone3 = new HapjeongSubwayMap('zone3');
  const c4ApartmentMap = new Chapter4Map('apartment', jinAh);
  const c4GateMap = new Chapter4Map('construction_site');
  const c4TunnelMap = new Chapter4Map('crystal_cave_tunnel');
  const c4BossRoomMap = new Chapter4Map('spider_boss_room');
  const seoulCafeMap = new SeoulCafeMap();
  const demonCastleMap = new DemonCastleMap();
  const dRankParkMap = new DRankParkMap();
  const dRankForkMap = new DRankForkMap();
  const kangAmbushMap = new KangAmbushMap();

  const penaltyBannerEl = document.getElementById('penalty-timer-banner');
  const penaltyClockEl = document.getElementById('penalty-clock-text');
  const penaltyGameOverEl = document.getElementById('penalty-gameover-modal');
  const btnPenaltyRetryEl = document.getElementById('btn-penalty-retry');
  const portalEnterWrapEl = document.getElementById('portal-enter-wrap');
  const btnEnterPortalEl = document.getElementById('btn-enter-portal');

  let currentScene = 'char_select'; // 'char_select' | 'family_hospital' | 'street_plaza' | 'profile' | 'portal_plaza' | 'prologue_cave' | 'double_dungeon' | 'hospital_*' | 'desert_penalty'
  let activeMap = familyHospital;

  const inventory = new InventoryManager(gameData.items, jinWooData?.initial_equipment || []);
  const player = new Player(
    activeMap.spawnPoint.x,
    activeMap.spawnPoint.y,
    jinWooData,
    dodgeSkillData,
    gameData.game_settings
  );
  player.recalculateStats(inventory.getEquipmentBonuses());
  player.configureHeavySlash(heavySlashData);
  player.configureDashStrike(dashStrikeData);
  player.configureStealth(stealthSkillData);

  const camera = new Camera(canvas.width, canvas.height);
  camera.snapTo(player, activeMap.width, activeMap.height);

  const input = new InputHandler(canvas);
  const sceneManager = new SceneManager();
  const allyTeam = new AllyTeam();
  const c4RaidTeam = new Chapter4RaidTeam();
  const shadowArmy = new ShadowArmyManager();
  const vfx = new VFXManager();
  const hud = new SystemHUD(null);
  const questManager = new QuestManager(gameData.quests, hud);
  const cafeSeatPrompt = gameData.quests.find(q => q.id === 'quest_chapter5_cerberus')
    ?.objectives.find(obj => obj.id === 'obj_c5_cafe_meet')?.description;
  const dialogueUI = new DialogueSystem(gameData);
  const charSelectUI = new CharacterSelectUI();
  const prologueUI = new PrologueProfileUI();

  let isModalPaused = true;
  let hudAllowed = false;
  let hospitalReactionLock = false;
  let penaltyIntroLock = false;

  try {
    localStorage.removeItem('sl_has_seen_penalty_intro');
  } catch {
    // Ignore storage restrictions cleanly
  }

  const gameState = {
    hasSeenPenaltyIntro: false,
  };

  const markPenaltyIntroSeen = () => {
    gameState.hasSeenPenaltyIntro = true;
  };

  const syncHudVisibility = () => {
    const visible =
      hudAllowed &&
      (!dialogueUI.isOpen() || hospitalReactionLock) &&
      !isModalPaused &&
      !sceneManager.isTransitioning();
    hud.setSystemVisible(visible);
  };

  dialogueUI.onStateChange = () => {
    syncHudVisibility();
  };

  function useItem(itemId) {
    const effect = inventory.catalog.get(itemId)?.effect;
    if (!effect) return;
    const mana = effect.type === 'restore_mp';
    const before = mana ? player.mp : player.hp;
    if (!inventory.useConsumable(itemId, player)) {
      const msg = !inventory.items.get(itemId) ? 'potion_empty' : mana ? 'potion_mp_full' : 'potion_hp_full';
      dialogueUI.showNotificationById(msg, 1600);
      return;
    }
    if (effect.type === 'permanent_attack') {
      playLootPickupSound();
      dialogueUI.showNotificationById('stone_used', 2000);
      return;
    }
    if (!mana) ddPotionTutDone = true;
    hud.triggerSkillCast(mana ? 'mana' : 'potion');
    const color = mana ? '#38bdf8' : '#34d399';
    const amount = Math.round((mana ? player.mp : player.hp) - before);
    vfx.spawnPixelSparks(player.x, player.y - 16, color, 18, 1.1);
    vfx.spawnFloatingText(player.x, player.y - 40, `+${amount} ${mana ? 'MP' : 'HP'}`, color);
  }

  const panels = new SystemPanels(gameData, player, inventory, {
    onTrade: () => playSoundTone('sine', 660, 990, 0.14, 0.065),
    onUseItem: useItem,
    onExerciseDone: (objectiveId) => {
      questManager.completeObjective(objectiveId);
    },
    onAllTrainingDone: () => {
      const dailyQuest = gameData.quests?.find((q) => q.id === 'quest_daily_training');
      const rewards = dailyQuest?.rewards || { exp: 100, gold: 50, items: [] };
      player.gold += rewards.gold ?? 0;
      for (const rewardItem of rewards.items || []) {
        inventory.addItem(rewardItem.item_id, rewardItem.quantity ?? 1);
      }
      grantDailyRewardChest({ fromPenalty: false });
    },
    onOpenChest: () => {
      if ((inventory.items.get('item_random_gift_box') || 0) <= 0) return;
      inventory.removeItem('item_random_gift_box', 1);
      inventory.addItem('item_hapjeong_key', 1);
      playLootPickupSound();
      sceneManager.triggerFlash(0.45, '56, 189, 248');
      vfx.spawnPixelSparks(player.x, player.y - 14, '#38bdf8', 18, 1.25);

      const lvlRes = player.gainExp(50, inventory.getEquipmentBonuses());
      if (lvlRes.leveledUp) {
        vfx.spawnLevelUpPillar(player.x, player.y);
      }

      panels.selectedItemId = 'item_hapjeong_key';
      panels.renderInventory();
      if (panels.activePanel === 'status') panels.renderStatus();
      dialogueUI.showNotification(
        lvlRes.leveledUp
          ? `Nhận được: +50 EXP (LEVEL UP! LV.${lvlRes.newLevel}) & Chìa Khóa Hầm Ngục Tức Thời (Hạng E)!`
          : 'Nhận được: +50 EXP & Chìa Khóa Hầm Ngục Tức Thời (Hạng E)!',
        'success',
        4800,
        './assets/sprites/dungeon_key.png?v=9'
      );
    },
    onUseDungeonKey: (usedItem) => {
      if (usedItem?.id === 'item_demon_castle_key') {
        if ((inventory.items.get('item_demon_castle_key') || 0) <= 0) return;
        inventory.removeItem('item_demon_castle_key', 1);
        panels.closeAll();
        hud.setInventoryAlert(false);
        c5RedPortalOpen = true;
        playLootPickupSound();
        sceneManager.triggerFlash(0.65, '244, 63, 94');
        sceneManager.triggerShake(9, 0.35);
        const portal = seoulCafeMap.portals[0];
        vfx.spawnPixelSparks(portal.cx, portal.portalFootY - 24, '#f43f5e', 24, 1.35);
        dialogueUI.showNotification(
          '[ CHÌA KHÓA HẠNG S ĐÃ KÍCH HOẠT ] Cổng Đỏ Lâu Đài Quỷ vừa mở ngay lối cửa quán cà phê!',
          'important',
          4800,
          './assets/sprites/demon_castle_key.png?v=16'
        );
        return;
      }

      if ((inventory.items.get('item_hapjeong_key') || 0) <= 0) return;
      inventory.removeItem('item_hapjeong_key', 1);
      panels.closeAll();
      hud.setInventoryAlert(false);

      chapter3KeyGranted = true;
      chapter3PortalOpen = true;
      hospitalYard.portalActive = true;
      playLootPickupSound();
      grantChapter3Unlock();

      if (currentScene === 'hospital_yard') {
        sceneManager.triggerFlash(0.65, '56, 189, 248');
        sceneManager.triggerShake(9, 0.35);
        vfx.spawnPixelSparks(hospitalYard.exitDoor.x, hospitalYard.exitDoor.y - 34, '#38bdf8', 22, 1.3);
        dialogueUI.showNotification(
          '[ CHÌA KHÓA ĐÃ KÍCH HOẠT ] Cánh cổng không gian xanh vừa xuất hiện trước Cổng sắt Sân Bệnh Viện!',
          'success',
          4800,
          './assets/sprites/dungeon_key.png?v=9'
        );
      } else {
        sceneManager.triggerFlash(0.35, '56, 189, 248');
        dialogueUI.showNotification(
          '[ CHÌA KHÓA ĐÃ KÍCH HOẠT ] Cánh cổng không gian vừa xuất hiện ngoài Cổng Sân Bệnh Viện! Hãy ra ngoài kiểm tra.',
          'success',
          4800,
          './assets/sprites/dungeon_key.png?v=9'
        );
      }
    },
    onAbsorbRuneStone: (usedItem) => {
      if (usedItem?.id !== 'item_stealth_rune_stone') return;
      if ((inventory.items.get('item_stealth_rune_stone') || 0) <= 0) return;

      inventory.removeItem('item_stealth_rune_stone', 1);
      panels.closeAll();
      hud.setInventoryAlert(false);
      player.unlockStealth();
      c6StealthAbsorbed = true;
      questManager.completeObjective('obj_c6_absorb_stealth');

      playLootPickupSound();
      sceneManager.triggerFlash(0.6, '168, 85, 247');
      sceneManager.triggerShake(7, 0.25);
      vfx.spawnPixelSparks(player.x, player.y - 16, '#a855f7', 24, 1.35);
      vfx.spawnPixelSparks(player.x, player.y - 16, '#38bdf8', 16, 1.15);
        dialogueUI.showSkillUnlockNotification('Tàng Hình', '[R]', './assets/icons/skill_stealth.png?v=19');
      if (currentScene === 'chapter6_ambush') {
        kangAmbushMap.moveWitnessesToSangShik();
        kangAmbushMap.healerBuffBeam = { active: true, mode: 'heal_sangshik', alpha: 0.4 };
      }
      dialogueUI.triggerDialogueById('dialogue_c6_stealth_unlocked', {
        onClose: () => {
          if (currentScene === 'chapter6_ambush') {
            const joohee = kangAmbushMap.getWitness('joohee');
            const song = kangAmbushMap.getWitness('song');
            if (joohee) vfx.showEmote(joohee, 'SWEAT', 2.8);
            if (song) vfx.showEmote(song, 'CALM', 2.6);
            dialogueUI.triggerDialogueByEvent('c6_sangshik_dying', {
              onClose: () => {
                if (currentScene !== 'chapter6_ambush') return;
                if (kangAmbushMap.sangshikDying) {
                  kangAmbushMap.sangshikDying.alive = false;
                }
                if (kangAmbushMap.healerBuffBeam) {
                  kangAmbushMap.healerBuffBeam.mode = 'fade';
                }
                if (song) song.bowed = true;
                if (joohee) joohee.bowed = true;
                c6AmbushStage = 'exit';
                c6ExitPortalOpen = true;
                dialogueUI.showNotification(gameData.chapter7.text.exit, 'success', 4500);
              },
            });
          }
        },
      });
    },
  });

  const boss = new StatueOfGodBoss(statueBossData, doubleDungeon);
  const kasakaBoss = new KasakaBoss(kasakaBossData, hapjeongZone3);
  const spiderBoss = new SpiderBoss(spiderBossData, c4BossRoomMap);
  const cerberusBoss = new CerberusBoss(cerberusBossData, demonCastleMap);
  const kangBoss = new KangTaeShikBoss(kangBossData, kangAmbushMap);
  const goblinRewards = gameData.enemies.find(e => e.id === 'enemy_goblin_scout').rewards;
  const spiderRewards = gameData.enemies.find(e => e.id === 'enemy_crystal_spider').rewards;
  const onSpiderDeath = (spider) => {
    awardPlayerExp(spider.expReward);
    grantDungeonRewards(spiderRewards, player, inventory);
  };

  let statueHallReached = false;
  let hiddenGateTriggered = false;
  let prologueCaveDebateDone = false;
  let healerPostFightHealDone = false;
  let corridorIgnitionLock = false;
  let templeDoorDialogueDone = false;
  let chapter3Eligible = false;
  let chapter3KeyGranted = false;
  let chapter3PortalOpen = false;
  let hapjeongEnemies = { zone1: [], zone2: [] };
  let penaltyWarpLock = false;
  let penaltyWarpAnim = null;
  let hapjeongZone1Cleared = false;
  let hapjeongAlphaDefeated = false;
  let hapjeongBossIntroPlayed = false;
  let hospitalYardCh3Epilogue = false;
  let c4DinnerDone = false;
  let c4PhoneCallPending = false;
  let c4GateMeetingDone = false;
  let c4TunnelEnemies = [];
  let c4TunnelCleared = false;
  let c4BossPhase = 'idle'; // 'idle' | 'betrayal_intro' | 'fight_boss' | 'false_ranker' | 'hwang_return' | 'pvp' | 'victory'
  let c4PvpEnemies = [];
  let c4EmergencyDone = false;
  let c4BossRoomMinions = [];
  let c5InterrogationStage = 'idle'; // 'idle' | 'inspectors_enter' | 'dialogue' | 'inspectors_leave' | 'jinho_invite'
  let c5InterrogationActors = [];
  let c5MeetingDone = false;
  let c5SeatStage = 'idle'; // 'idle' | 'walking_to_seat' | 'seated' | 'standing_up'
  let c5RedPortalOpen = false;
  let c5CerberusAwakened = false;
  let c5CerberusIntroLock = false;
  let c5GateInspected = false;
  let c5ExitPortalOpen = false;
  let c5NecklaceLooted = false;
  let c5HomeTalkDone = false;
  let c5HomePhonePending = false;
  let c6ParkReunionDone = false;
  let c6ForkSplitStage = 'idle'; // 'idle' | 'three_way_active' | 'scream_done'
  let c6ForkScreamDelay = 0;
  let c6AmbushStage = 'intro'; // 'intro' | 'song_vs_kang' | 'fighting' | 'defeated' | 'post_stealth' | 'farewell_done'
  let c6ClashTimer = 0;
  let c6ClashStep = 0;
  let c6SpectatorEmoteCd = 0;
  let c6RuneLooted = false;
  let c6StealthAbsorbed = false;
  let c6ExitPortalOpen = false;
  let droppedItems = [];
  let debugHitboxMode = false;
  let hitStopTimer = 0;
  player.onImpact=(target,angle,pause,source)=>{
    hitStopTimer=Math.max(hitStopTimer,pause);
    sceneManager.kick={angle,life:.17,strength:pause?7:2.5};
    vfx.spawnPixelSparks(target.x,target.y-8,'#fff2bb',pause?10:5,1.35,angle);
    if(target===player && source && !source.def?.skills && source.aimAngle==null && activeMap.resolveCollision) {
      player.applyKnockback(angle,pause?8:4,activeMap);
    }
  };
  let playerWaterSplashCd = 0;

  const grantChapter3Unlock = () => {
    const res = unlockChapterProgress(3);
    if (res.unlocked) {
      playAlertChime();
      dialogueUI.showNotification('[ Đã mở khóa Chương 3 ]', 'success', 4200);
    }
  };

  const grantDailyRewardChest = ({ fromPenalty = false } = {}) => {
    dailyCompleted = true;
    chapter3Eligible = true;
    player.isExercising = false;
    hud.setQuestTimer(null);
    hud.setDailyWarning(null);

    inventory.addItem('item_random_gift_box', 1);
    hud.setInventoryAlert(true);
    playAlertChime();

    if (questManager.getActiveQuestId() === 'quest_daily_training') {
      questManager.completeActiveQuest(false);
    }
    questManager.startQuest('quest_hapjeong_station');

    dialogueUI.showNotification(
      fromPenalty
        ? '[ SỐNG SÓT HẦM NGỤC PHẠT ] Bạn đã nhận được: Rương Quà Ngẫu Nhiên (Đã chuyển vào Kho đồ [I])'
        : '[ HOÀN THÀNH NHIỆM VỤ HÀNG NGÀY ] Bạn đã nhận được: Rương Quà Ngẫu Nhiên (Đã chuyển vào Kho đồ [I])',
      'success',
      5400,
      './assets/sprites/system_chest.png?v=9'
    );
  };

  const awardPlayerExp = (amount) => {
    if (amount <= 0) return;
    const lvlRes = player.gainExp(amount, inventory.getEquipmentBonuses());
    if (lvlRes.leveledUp) {
      vfx.playFx('holy_pillar', player.x, player.y + 6, { scale: 1.25 });
      vfx.spawnLevelUpPillar(player.x, player.y);
      playAlertChime();
      dialogueUI.showNotification(
        `[LEVEL UP! LV.${lvlRes.newLevel}] Hồi đầy 100% HP/MP · +5 Điểm Chỉ Số (Nhấn C)`,
        'success',
        4000
      );
    }
  };
  let ddExploreTutDone = false;
  let ddDodgeTutDone = false;
  let ddPotionTutShown = false;
  let ddPotionTutDone = false;
  let ddPrevHp = 100;
  let ddIntroStage = 'idle'; // 'idle' | 'entering'
  let ddIntroTimer = 0;
  let altarCutsceneStage = 'idle'; // 'idle' | 'gathering'
  let altarGatherTimer = 0;
  let altarEyeFlare = 0;
  let ddEscapeStage = 'idle'; // 'idle' | 'retreat_to_altar' | 'kim_flee' | 'waiting_dialogue' | 'duo_flee'
  let ddEscapeTimer = 0;
  let prologueCaveStage = 'intro'; // 'intro' | 'combat' | 'extras_returning' | 'cleared'
  let prologueReunionTimer = 0;

  let toneContext;
  const playSoundTone = (type, startFreq, endFreq, durSec, peakGain = 0.09) => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const actx = toneContext ??= new AudioCtx();
      if (actx.state === 'suspended') actx.resume().catch(() => {});
      const osc = actx.createOscillator();
      const gain = actx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(startFreq, actx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), actx.currentTime + durSec);
      gain.gain.setValueAtTime(peakGain, actx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + durSec + 0.03);
      osc.connect(gain);
      gain.connect(actx.destination);
      osc.start();
      osc.stop(actx.currentTime + durSec + 0.04);
    } catch {
      // Ignore audio autoplay blocks cleanly
    }
  };

  const playAlertChime = () => playSoundTone('sawtooth', 660, 320, 0.25, 0.09);
  const playDoorSlamSound = () => playSoundTone('triangle', 120, 38, 0.42, 0.22);
  const playAwakeningRoar = () => playSoundTone('sawtooth', 165, 58, 0.72, 0.14);
  const playLootPickupSound = () => {
    playSoundTone('triangle', 587, 880, 0.12, 0.11);
    setTimeout(() => playSoundTone('sine', 880, 1175, 0.18, 0.11), 90);
  };
  const playWarpOutSound = () => {
    playSoundTone('sawtooth', 260, 740, 0.38, 0.085);
    setTimeout(() => playSoundTone('sine', 520, 1280, 0.42, 0.08), 180);
  };
  const playWarpInSound = () => {
    playSoundTone('sine', 1120, 420, 0.36, 0.085);
    setTimeout(() => playSoundTone('triangle', 660, 880, 0.22, 0.08), 260);
  };
  const playPhoneRingSound = () => {
    // Two crisp real-world telephone trills ("Reng... Reng...")
    for (const ringStart of [0, 420]) {
      setTimeout(() => playSoundTone('sine', 880, 1080, 0.08, 0.07), ringStart);
      setTimeout(() => playSoundTone('sine', 1080, 880, 0.08, 0.07), ringStart + 85);
      setTimeout(() => playSoundTone('sine', 880, 1080, 0.09, 0.065), ringStart + 170);
    }
  };
  const playTorchWhooshSound = (pairIdx = 0) => {
    const base = 135 + pairIdx * 28;
    playSoundTone('sawtooth', base, base * 2.1, 0.16, 0.065);
    playSoundTone('triangle', base * 0.7, base * 0.45, 0.22, 0.09);
  };
  const playDashStrikeSound = () => {
    playSoundTone('sawtooth', 420, 960, 0.14, 0.085);
    setTimeout(() => playSoundTone('triangle', 240, 75, 0.18, 0.13), 130);
  };

  const dailyExercises = [
    { id: 'obj_pushups', label: 'Chống đẩy', count: 0, target: 100 },
    { id: 'obj_situps', label: 'Gập bụng', count: 0, target: 100 },
    { id: 'obj_squats', label: 'Squat', count: 0, target: 100 },
  ];
  let dailyStrengthIdx = 0;
  let dailyRunningKm = 0;
  let dailyCompleted = false;
  let dailyTimeLeft = 300; // 5-minute countdown
  let penaltyTriggered = false;

  const runPenaltyWarpTransition = ({ mode = 'to_desert', onSwapMap, onComplete }) => {
    penaltyWarpLock = true;
    input.clearQueued();
    player.resetWarpVisual();

    const isDesert = mode === 'to_desert';
    vfx.playFx('warp_out', player.x, player.y + 10, { scale: 1.55, layer: 'air' });
    playWarpOutSound();
    sceneManager.triggerShake(isDesert ? 12 : 8, 0.65);
    penaltyWarpAnim = { phase: 'out', timer: 0 };

    sceneManager.scheduleDelay(0.95, () => {
      const shiftDur = isDesert ? 0.85 : 0.62;
      const caption = isDesert ? '[ KÍCH HOẠT HÌNH PHẠT — DỊCH CHUYỂN KHÔNG GIAN ]' : '';
      sceneManager.startSpatialWarpShift(shiftDur, {
        caption,
        onPeak: () => {
          onSwapMap?.();
          player.warpAlpha = 0;
        },
        onDone: () => {
          vfx.playFx('warp_in', player.x, player.y + 10, { scale: 1.55, layer: 'air' });
          playWarpInSound();
          penaltyWarpAnim = { phase: 'in', timer: 0 };
          sceneManager.scheduleDelay(1.12, () => {
            player.resetWarpVisual();
            penaltyWarpAnim = null;
            penaltyWarpLock = false;
            input.clearQueued();
            onComplete?.();
          });
        },
      });
    });
  };

  const startPenaltyQuest = () => {
    if (penaltyTriggered) return;
    penaltyTriggered = true;
    hospitalReactionLock = false;
    penaltyIntroLock = false;
    player.isExercising = false;
    player.clearEmote();
    sceneManager.clearDelayedEvents();
    panels.closeAll();
    dialogueUI.clearQueue();
    dialogueUI.clearNotification();
    hud.setInteractPrompt(false);
    hud.setTutorialPrompt(false);
    hud.setQuestTimer(null);
    hud.setDailyWarning(null);
    hud.setInventoryAlert(false);
    penaltyBannerEl?.classList.add('hidden');
    hudAllowed = false;
    syncHudVisibility();

    sceneManager.setRedTint(0.35);

    runPenaltyWarpTransition({
      mode: 'to_desert',
      onSwapMap: () => {
        sceneManager.setRedTint(0);
        currentScene = 'desert_penalty';
        activeMap = penaltyMap;
        vfx.clear();
        penaltyMap.reset();
        player.x = penaltyMap.spawnPoint.x;
        player.y = penaltyMap.spawnPoint.y;
        player.restoreFull();
        hud.setInteractPrompt(false);
        hud.setTutorialPrompt(false);
        hud.setDailyWarning(null);
        camera.snapTo(player, activeMap.width, activeMap.height);
      },
      onComplete: () => {
        isModalPaused = false;
        hudAllowed = true;
        if (penaltyClockEl) penaltyClockEl.textContent = '02:00';
        penaltyBannerEl?.classList.remove('hidden');

        if (!gameState.hasSeenPenaltyIntro) {
          penaltyIntroLock = true;
          penaltyMap.startIntroShowcase(player, vfx);
          player.setEmote('!!', 'startled', 99);
          player.triggerStartledHop(-12);
          playAlertChime();
          syncHudVisibility();

          dialogueUI.triggerDialogueById('dialogue_penalty_intro_001', {
            onClose: () => {
              sceneManager.triggerShake(10, 0.45);
              playAwakeningRoar();
              dialogueUI.triggerDialogueById('dialogue_penalty_intro_002', {
                onClose: () => {
                  markPenaltyIntroSeen();
                  player.clearEmote();
                  penaltyIntroLock = false;
                  penaltyMap.endIntroShowcase();
                  syncHudVisibility();
                  dialogueUI.showNotification(
                    '[Bạn đã không hoàn thành nhiệm vụ.] Sinh tồn 2 phút trong Hầm Ngục Sa Mạc!',
                    'danger',
                    4000
                  );
                },
              });
            },
          });
        } else {
          penaltyIntroLock = false;
          syncHudVisibility();
          dialogueUI.showNotification(
            '[Bạn đã không hoàn thành nhiệm vụ.] Sinh tồn 2 phút trong Hầm Ngục Sa Mạc!',
            'danger',
            4000
          );
        }
      },
    });
  };

  const finishPenaltySuccess = () => {
    if (penaltyWarpLock) return;
    penaltyBannerEl?.classList.add('hidden');
    hud.setDailyWarning(null);
    runPenaltyWarpTransition({
      mode: 'to_hospital',
      onSwapMap: () => {
        currentScene = 'hospital_room';
        activeMap = hospitalRoom;
        vfx.clear();
        player.x = hospitalRoom.spawnPoint.x;
        player.y = hospitalRoom.spawnPoint.y;
        player.restoreFull();
        camera.snapTo(player, activeMap.width, activeMap.height);
        dailyTimeLeft = 300;
        penaltyTriggered = false;
      },
      onComplete: () => {
        vfx.playQuestComplete();
        grantDailyRewardChest({ fromPenalty: true });
      },
    });
  };

  const enterHapjeongZone = (nextScene, mapObj, customSpawn = null, onEntered = null) => {
    if (sceneManager.isTransitioning()) return;
    hud.setInteractPrompt(false);
    sceneManager.startSlashWipe(
      () => {
        currentScene = nextScene;
        activeMap = mapObj;
        vfx.clear();
        const sp = customSpawn || mapObj.spawnPoint;
        player.x = sp.x;
        player.y = sp.y;
        player.facing = 1;
        player.renderScale = 1;
        if (nextScene === 'hapjeong_zone1' && hapjeongEnemies.zone1.length === 0) {
          hapjeongEnemies.zone1 = createHapjeongEnemies('zone1', hapjeongZone1);
        } else if (nextScene === 'hapjeong_zone2' && hapjeongEnemies.zone2.length === 0) {
          hapjeongEnemies.zone2 = createHapjeongEnemies('zone2', hapjeongZone2);
        } else if (nextScene === 'hapjeong_boss_room' && !kasakaBoss.defeated) {
          kasakaBoss.start();
        }
        camera.snapTo(player, activeMap.width, activeMap.height);
      },
      () => {
        onEntered?.();
      }
    );
  };

  const triggerHapjeongDefeat = () => {
    isModalPaused = true;
    syncHudVisibility();
    dialogueUI.showDefeatModal(() => {
      player.restoreFull();
      vfx.clear();
      const sp = activeMap.spawnPoint;
      player.x = sp.x;
      player.y = sp.y;
      if (currentScene === 'hapjeong_boss_room' && !kasakaBoss.defeated) {
        droppedItems = [];
        kasakaBoss.start();
      }
      isModalPaused = false;
      syncHudVisibility();
    });
  };

  const transitionHospitalSubmap = (nextScene, nextMap, spawnPos) => {
    if (sceneManager.isTransitioning()) return;
    player.isExercising = false;
    hud.setInteractPrompt(false);
    sceneManager.startFadeOut(0.35, () => {
      currentScene = nextScene;
      activeMap = nextMap;
      vfx.clear();
      player.x = spawnPos.x;
      player.y = spawnPos.y;
      camera.snapTo(player, activeMap.width, activeMap.height);
      sceneManager.startFadeIn(0.35);
    });
  };

  if (btnPenaltyRetryEl) {
    btnPenaltyRetryEl.onclick = () => {
      penaltyGameOverEl?.classList.add('hidden');
      penaltyMap.reset();
      player.x = penaltyMap.spawnPoint.x;
      player.y = penaltyMap.spawnPoint.y;
      player.restoreFull();
      camera.snapTo(player, activeMap.width, activeMap.height);
      isModalPaused = false;
      syncHudVisibility();
    };
  }

  const finishDailyTraining = () => {
    if (dailyCompleted) return;
    const dailyQuest = gameData.quests?.find((q) => q.id === 'quest_daily_training');
    const rewards = dailyQuest?.rewards || { exp: 100, gold: 50, items: [] };

    player.gold += rewards.gold ?? 0;
    for (const rewardItem of rewards.items || []) {
      inventory.addItem(rewardItem.item_id, rewardItem.quantity ?? 1);
    }
    vfx.playQuestComplete();
    grantDailyRewardChest({ fromPenalty: false });
  };

  const enterDoubleDungeon = () => {
    currentScene = 'double_dungeon';
    activeMap = doubleDungeon;
    vfx.clear();
    sceneManager.setRedTint(0);
    doubleDungeon.resetExploration();
    statueHallReached = false;
    ddExploreTutDone = false;
    ddDodgeTutDone = false;
    ddPotionTutShown = false;
    ddPotionTutDone = false;
    altarCutsceneStage = 'idle';
    altarGatherTimer = 0;
    altarEyeFlare = 0;
    ddEscapeStage = 'idle';
    ddEscapeTimer = 0;

    if ((inventory.items.get('item_small_health_potion') || 0) < 1) {
      inventory.addItem('item_small_health_potion', 1);
    }

    player.x = doubleDungeon.spawnPoint.x;
    player.y = doubleDungeon.spawnPoint.y;
    player.facing = 1;
    player.renderScale = 1;
    player.restoreFull();
    ddPrevHp = player.hp;
    ddIntroStage = 'entering';
    ddIntroTimer = 0.95;
    camera.snapTo(player, activeMap.width, activeMap.height);
    allyTeam.placeFormation(player.x, player.y + 10, 'double_dungeon_enter', 1);
    hudAllowed = true;
    isModalPaused = false;
    questManager.startQuest('quest_double_dungeon_enter');
    syncHudVisibility();
  };

  const updateTempleCorridorState = (dt) => {
    templeCorridor.update(dt, {
      onPairLit: (pairIdx, pairLights) => {
        playTorchWhooshSound(pairIdx);
        sceneManager.triggerShake(pairIdx === 3 ? 6.5 : 2.6, pairIdx === 3 ? 0.34 : 0.16);
        for (const pt of pairLights) {
          vfx.spawnPixelSparks(pt.x, pt.y - 12, '#fde047', 10, 1.0);
          vfx.spawnPixelSparks(pt.x, pt.y - 12, '#fb923c', 6, 0.85);
        }
        if (pairIdx === 3) {
          vfx.showEmote(player, 'SHOCK', 2.4);
          for (const a of allyTeam.getAllActiveUnits()) {
            vfx.showEmote(a, 'SHOCK', 2.5);
          }
        }
      },
      onAllLit: () => {
        corridorIgnitionLock = false;
        input.clearQueued();
        dialogueUI.showNotification(
          'Ánh lửa bừng sáng hé lộ Cánh Cửa Đá Đền Cartenon! Tiến lên bậc thềm nhấn [E].',
          'important',
          3800
        );
      },
    });
  };

  const enterTempleCorridor = () => {
    if (sceneManager.isTransitioning()) return;
    hud.setInteractPrompt(false);
    templeDoorDialogueDone = false;
    corridorIgnitionLock = false;
    sceneManager.startBlackCaptionSequence(
      1.3,
      1.2,
      0.8,
      'Đường hầm sâu hun hút... Dẫn tới một ngôi đền cổ đại.',
      () => {
        currentScene = 'temple_corridor';
        activeMap = templeCorridor;
        templeCorridor.reset();
        vfx.clear();
        player.x = templeCorridor.spawnPoint.x;
        player.y = templeCorridor.spawnPoint.y;
        player.facing = 1;
        player.renderScale = 1;
        player.restoreFull();
        camera.snapTo(player, activeMap.width, activeMap.height);
        allyTeam.placeFormation(player.x, player.y + 18, 'double_dungeon_follow', 1);
        hudAllowed = true;
        isModalPaused = false;
        syncHudVisibility();
      },
      () => {
        const [, , healer] = allyTeam.allies;
        vfx.showEmote(player, 'SWEAT', 2.6);
        for (const a of allyTeam.getAllActiveUnits()) {
          vfx.showEmote(a, 'SWEAT', 2.8);
        }
        if (healer) {
          healer.bubbleText = 'Tối quá... phía trước là cái gì vậy?';
          healer.bubbleTimer = 3.8;
        }
        dialogueUI.showNotification(
          'Lee Joo-Hee: "Tối quá... phía trước là cái gì vậy?"',
          'important',
          3800
        );
      }
    );
  };

  let portalReadyToEnter = false;

  const enterPrologueCave = () => {
    if (!portalReadyToEnter || sceneManager.isTransitioning()) return;
    portalReadyToEnter = false;
    portalEnterWrapEl?.classList.add('hidden');
    hud.setInteractPrompt(false);
    prologueCaveDebateDone = false;
    healerPostFightHealDone = false;
    corridorIgnitionLock = false;
    templeDoorDialogueDone = false;

    sceneManager.startBlackCaptionSequence(
      1.5,
      1.3,
      0.9,
      'Hầm ngục Hạng E — Chuyến đột kích thường lệ...',
      () => {
        currentScene = 'prologue_cave';
        activeMap = prologueCave;
        prologueCave.reset();
        player.x = prologueCave.spawnPoint.x;
        player.y = prologueCave.spawnPoint.y;
        player.facing = 1;
        player.renderScale = 1;
        player.restoreFull();
        camera.snapTo(player, activeMap.width, activeMap.height);
        prologueCaveStage = 'intro';
        prologueReunionTimer = 0;
        allyTeam.placeFormation(player.x, player.y - 40, 'follow_combat', 1);
        hudAllowed = true;
        questManager.startQuest('quest_prologue_raid');
        syncHudVisibility();
      },
      () => {
        dialogueUI.triggerDialogueByEvent('prologue_cave_start', {
          onClose: () => {
            prologueCaveStage = 'combat';
            allyTeam.startCaveSplit({
              x: Math.round(0.92 * prologueCave.width),
              y: Math.round(0.56 * prologueCave.height),
            });
          },
        });
      }
    );
  };

  if (btnEnterPortalEl) {
    btnEnterPortalEl.onclick = () => {
      if (currentScene === 'portal_plaza' && portalReadyToEnter) {
        enterPrologueCave();
      }
    };
  }

  const enterProloguePortal = () => {
    portalReadyToEnter = false;
    portalEnterWrapEl?.classList.add('hidden');
    currentScene = 'portal_plaza';
    activeMap = portalPlaza;
    vfx.clear();
    portalPlaza.syncToViewport(canvas.width, canvas.height);
    player.x = portalPlaza.spawnPoint.x;
    player.y = portalPlaza.spawnPoint.y;
    player.facing = 1;
    player.renderScale = 1;
    camera.snapTo(player, activeMap.width, activeMap.height);
    allyTeam.placeFormation(portalPlaza.spawnPoint.x, portalPlaza.spawnPoint.y - 32, 'portal', 1);
    hudAllowed = false;
    isModalPaused = false;
    syncHudVisibility();

    sceneManager.startFadeIn(0.6, () => {
      dialogueUI.triggerDialogueByEvent('prologue_gate_confirm', {
        onClose: () => {
          portalReadyToEnter = true;
          portalEnterWrapEl?.classList.remove('hidden');
        },
      });
    });
  };

  const enterHunterProfile = () => {
    sceneManager.startFadeOut(0.65, () => {
      currentScene = 'profile';
      allyTeam.setMode('hidden');
      player.renderScale = 1;
      allyTeam.renderScale = 1;
      hudAllowed = false;
      isModalPaused = true;
      syncHudVisibility();
      prologueUI.show({
        onContinue: enterProloguePortal,
        onSkip: enterDoubleDungeon,
      });
      sceneManager.startFadeIn(0.45);
    });
  };

  const enterStreetPlaza = () => {
    hud.setInteractPrompt(false);
    sceneManager.startFadeOut(0.65, () => {
      currentScene = 'street_plaza';
      activeMap = streetPlaza;
      vfx.clear();
      streetPlaza.syncToViewport(canvas.width, canvas.height);
      player.x = streetPlaza.spawnPoint.x;
      player.y = streetPlaza.spawnPoint.y;
      player.facing = 1;
      player.renderScale = 2.75;
      camera.snapTo(player, activeMap.width, activeMap.height);
      allyTeam.placeFormation(streetPlaza.teamPoint.x, streetPlaza.teamPoint.y, 'portal', 2.75);
      hudAllowed = false;
      isModalPaused = false;
      syncHudVisibility();

      sceneManager.startFadeIn(0.65, () => {
        dialogueUI.triggerDialogueByEvent('prologue_recruit', {
          onClose: enterHunterProfile,
        });
      });
    });
  };

  const enterFamilyHospital = () => {
    currentScene = 'family_hospital';
    activeMap = familyHospital;
    vfx.clear();
    allyTeam.setMode('hidden');
    player.x = familyHospital.spawnPoint.x;
    player.y = familyHospital.spawnPoint.y;
    player.facing = 1;
    player.restoreFull();
    camera.snapTo(player, activeMap.width, activeMap.height);
    hudAllowed = false;
    isModalPaused = false;
    syncHudVisibility();

    sceneManager.startFadeIn(0.65, () => {
      dialogueUI.triggerDialogueByEvent('prologue_family', {
        onClose: () => {
          dialogueUI.showNotification('Di chuyển ra cửa [RA PHỐ] và nhấn [E] hoặc [F] để ra ngoài.', 'important', 3500);
        },
      });
    });
  };

  const resetSessionState = (
    starterItems = jinWooData?.initial_equipment || [],
    equipIds = jinWooData?.initial_equipment || []
  ) => {
    gameState.hasSeenPenaltyIntro = false;
    hospitalReactionLock = false;
    penaltyIntroLock = false;
    dailyCompleted = false;
    dailyTimeLeft = 300;
    penaltyTriggered = false;
    dailyStrengthIdx = 0;
    dailyRunningKm = 0;
    for (const ex of dailyExercises) {
      ex.count = 0;
    }

    statueHallReached = false;
    hiddenGateTriggered = false;
    prologueCaveDebateDone = false;
    healerPostFightHealDone = false;
    corridorIgnitionLock = false;
    templeDoorDialogueDone = false;
    chapter3Eligible = false;
    chapter3KeyGranted = false;
    chapter3PortalOpen = false;
    hospitalYard.portalActive = false;
    hapjeongEnemies = { zone1: [], zone2: [] };
    hapjeongZone1Cleared = false;
    hapjeongAlphaDefeated = false;
    hapjeongBossIntroPlayed = false;
    hospitalYardCh3Epilogue = false;
    c4DinnerDone = false;
    c4PhoneCallPending = false;
    c4GateMeetingDone = false;
    c4TunnelEnemies = [];
    c4TunnelCleared = false;
    c4BossPhase = 'idle';
    c4PvpEnemies = [];
    c4EmergencyDone = false;
    c4BossRoomMinions = [];
    c4RaidTeam.setMode('hidden');
    c4BossRoomMap.setEntranceBlocked(false);
    spiderBoss.reset(c4BossRoomMap);
    cerberusBoss.reset(demonCastleMap);
    kangBoss.reset(kangAmbushMap);
    dRankParkMap.reset();
    dRankForkMap.reset();
    kangAmbushMap.reset();
    shadowArmy.clear();
    c5InterrogationStage = 'idle';
    c5InterrogationActors = [];
    c5MeetingDone = false;
    c5SeatStage = 'idle';
    c5RedPortalOpen = false;
    c5CerberusAwakened = false;
    c5CerberusIntroLock = false;
    c5GateInspected = false;
    c5ExitPortalOpen = false;
    c5NecklaceLooted = false;
    c5HomeTalkDone = false;
    c5HomePhonePending = false;
    c6ParkReunionDone = false;
    c6ForkSplitStage = 'idle';
    c6ForkScreamDelay = 0;
    c6AmbushStage = 'intro';
    c6ClashTimer = 0;
    c6ClashStep = 0;
    c6SpectatorEmoteCd = 0;
    c6RuneLooted = false;
    c6StealthAbsorbed = false;
    c6ExitPortalOpen = false;
    droppedItems = [];
    ddExploreTutDone = false;
    ddDodgeTutDone = false;
    ddPotionTutShown = false;
    ddPotionTutDone = false;
    ddPrevHp = 100;
    ddIntroStage = 'idle';
    ddIntroTimer = 0;
    altarCutsceneStage = 'idle';
    altarGatherTimer = 0;
    altarEyeFlare = 0;
    ddEscapeStage = 'idle';
    ddEscapeTimer = 0;
    allyTeam.clearRedshirts();
    hitStopTimer = 0;
    playerWaterSplashCd = 0;
    penaltyWarpLock = false;
    penaltyWarpAnim = null;

    boss.active = false;
    kasakaBoss.stop();
    prologueCave.reset();
    doubleDungeon.resetExploration();
    penaltyMap.reset();

    inventory.resetToLoadout(starterItems, equipIds);
    player.resetForNewSession(jinWooData, gameData.game_settings, inventory.getEquipmentBonuses());
    questManager.reset();
    panels.resetTraining();
    panels.closeAll();
    dialogueUI.clearQueue();
    dialogueUI.clearNotification();
    vfx.clear(false);
    sceneManager.clearDelayedEvents();
    sceneManager.clearSpatialWarp();
    sceneManager.setRedTint(0);
    hud.setInteractPrompt(false);
    hud.setTutorialPrompt(false);
    hud.setQuestTimer(null);
    hud.setDailyWarning(null);
    hud.setInventoryAlert(false);
    penaltyBannerEl?.classList.add('hidden');
    penaltyGameOverEl?.classList.add('hidden');
    portalEnterWrapEl?.classList.add('hidden');
  };

  const startHospitalChapter2 = ({ unlockedJustNow = false } = {}) => {
    hudAllowed = false;
    isModalPaused = true;
    syncHudVisibility();
    hospitalRoom.resetNurseAtBed();
    allyTeam.setMode('hidden');

    sceneManager.startFadeOut(0.85, () => {
      currentScene = 'hospital_room';
      activeMap = hospitalRoom;
      vfx.clear();
      player.x = hospitalRoom.spawnPoint.x;
      player.y = hospitalRoom.spawnPoint.y;
      player.facing = 1;
      player.restoreFull();
      camera.snapTo(player, activeMap.width, activeMap.height);

      sceneManager.startEyelidWakeIn(1.5, () => {
        isModalPaused = false;
        dialogueUI.triggerDialogueByEvent('hospital_wakeup', {
          onClose: () => {
            hospitalRoom.sendNurseToCorner();
            dialogueUI.triggerDialogueById('dialogue_hospital_dizzy_001');
            sceneManager.startDizzy(2.0, () => {
              sceneManager.triggerFlash(0.8, '56, 189, 248');
              hudAllowed = true;
              hospitalReactionLock = true;
              if (questManager.getActiveQuestId()) {
                questManager.completeActiveQuest(false);
              }
              questManager.startQuest('quest_daily_training');
              syncHudVisibility();
              if (unlockedJustNow) {
                playAlertChime();
                dialogueUI.showNotification('[ Đã mở khóa Chương 2 ]', 'success', 4000);
              }
              dialogueUI.triggerDialogueById('dialogue_system_001', {
                onClose: () => {
                  // Beat 1: Startled ("!!" + hop/recoil)
                  player.setEmote('!!', 'startled', 99);
                  player.triggerStartledHop(-16);
                  playAlertChime();
                  sceneManager.triggerShake(4, 0.22);
                  dialogueUI.triggerDialogueById('dialogue_hospital_system_startled', {
                    onClose: () => {
                      // Beat 2: Confused ("??" + brief thinking pause)
                      player.setEmote('??', 'confused', 99);
                      sceneManager.scheduleDelay(0.45, () => {
                        dialogueUI.triggerDialogueById('dialogue_hospital_system_confused', {
                          onClose: () => {
                            player.setEmote('??', 'confused', 0.85);
                            hospitalReactionLock = false;
                            syncHudVisibility();
                          },
                        });
                      });
                    },
                  });
                },
              });
            });
          },
        });
      });
    });
  };

  const startChapter3Bootstrap = () => {
    const starterGear = jinWooData?.initial_equipment || ['item_rusty_dagger', 'item_old_clothes'];
    resetSessionState(
      [
        ...starterGear.map((id) => ({ id, quantity: 1 })),
        { id: 'item_small_health_potion', quantity: 3 },
      ],
      starterGear
    );

    dailyCompleted = true;
    chapter3Eligible = true;
    chapter3KeyGranted = true;
    chapter3PortalOpen = true;
    penaltyTriggered = false;

    player.gainExp(100, inventory.getEquipmentBonuses());
    player.restoreFull();
    allyTeam.setMode('hidden');
    questManager.startQuest('quest_hapjeong_station');
    questManager.completeObjective('obj_hapjeong_enter');

    isModalPaused = true;
    hudAllowed = false;
    syncHudVisibility();

    sceneManager.startBlackCaptionSequence(
      0.55,
      0.85,
      0.7,
      'Hầm Ngục Tức Thời — Ga Tàu Điện Ngầm Hapjeong',
      () => {
        currentScene = 'hapjeong_zone1';
        activeMap = hapjeongZone1;
        vfx.clear();
        hapjeongEnemies.zone1 = createHapjeongEnemies('zone1', hapjeongZone1);
        player.x = hapjeongZone1.spawnPoint.x;
        player.y = hapjeongZone1.spawnPoint.y;
        player.facing = 1;
        player.renderScale = 1;
        camera.snapTo(player, activeMap.width, activeMap.height);
        isModalPaused = false;
        hudAllowed = true;
        syncHudVisibility();
      },
      () => {
        dialogueUI.showNotification(
          '[KHỞI ĐẦU CHƯƠNG 3] Sẵn sàng chiến đấu! Đánh thường [J] · Trảm Kích [Q] · Né [Space] · Hồi máu [1]',
          'important',
          4200
        );
        dialogueUI.triggerDialogueById('dialogue_hapjeong_enter_zone1');
      }
    );
  };

  const triggerBombExplosion = (x, y) => {
    vfx.playFx('big_explosion', x, y, { scale: 1.8 });
    vfx.playFx('dirt_explosion', x, y + 10, { scale: 1.75 });
    sceneManager.triggerFlash(0.75, '251, 146, 60');
    sceneManager.triggerShake(22, 0.72);
    playDoorSlamSound();
    vfx.spawnGravityDebris(x, y - 16, ['#475569', '#64748b', '#94a3b8', '#f97316'], 26);
  };

  const returnToHospitalYardAfterChapter3 = ({ unlockedJustNow = false } = {}) => {
    hudAllowed = true;
    isModalPaused = false;
    allyTeam.setMode('hidden');
    c4RaidTeam.setMode('hidden');
    sceneManager.setRedTint(0);

    sceneManager.startBlackCaptionSequence(
      0.65,
      1.0,
      0.7,
      '[ HẦM NGỤC TỨC THỜI ĐÃ ĐÓNG LẠI ]',
      () => {
        currentScene = 'hospital_yard';
        activeMap = hospitalYard;
        hospitalYard.portalActive = false;
        chapter3PortalOpen = false;
        hospitalYardCh3Epilogue = true;
        vfx.clear();
        player.x = hospitalYard.exitDoor.x;
        player.y = hospitalYard.exitDoor.y - 46;
        player.facing = 1;
        player.renderScale = 1;
        player.restoreFull();
        camera.snapTo(player, activeMap.width, activeMap.height);
        syncHudVisibility();
      },
      () => {
        dialogueUI.showNotification('[ HẦM NGỤC TỨC THỜI ĐÃ ĐÓNG LẠI ]', 'important', 3200);
        dialogueUI.triggerDialogueById('dialogue_hapjeong_return_yard', {
          onClose: () => {
            hospitalYardCh3Epilogue = false;
            enterChapter4Apartment({ unlockedJustNow, fromYard: true });
          },
        });
      }
    );
  };

  const enterChapter4Apartment = ({ unlockedJustNow = false, fromYard = false } = {}) => {
    hudAllowed = true;
    isModalPaused = false;
    c4PhoneCallPending = false;
    allyTeam.setMode('hidden');
    c4RaidTeam.setMode('hidden');
    sceneManager.setRedTint(0);

    const caption = fromYard
      ? 'Xuất viện trở về nhà — Chương 4: Đột Kích Cổng Cấp C'
      : 'Chương 4: Đột Kích Cổng Cấp C — Căn Hộ Nhà Sung Jin-Woo';

    sceneManager.startBlackCaptionSequence(
      0.65,
      1.0,
      0.7,
      caption,
      () => {
        currentScene = 'chapter4_apartment';
        activeMap = c4ApartmentMap;
        vfx.clear();
        player.x = c4ApartmentMap.spawnPoint.x;
        player.y = c4ApartmentMap.spawnPoint.y;
        player.facing = 1;
        player.renderScale = 1.15;
        camera.snapTo(player, activeMap.width, activeMap.height);
        if (questManager.getActiveQuestId() !== 'quest_dungeon_raid') {
          if (questManager.getActiveQuestId()) questManager.completeActiveQuest(false);
          questManager.startQuest('quest_dungeon_raid');
        }
        syncHudVisibility();
      },
      () => {
        if (unlockedJustNow) {
          playAlertChime();
          dialogueUI.showNotification('[ Đã mở khóa Chương 4: Hang Nhện Cấp C ]', 'success', 4200);
        }
        dialogueUI.showNotification(
          'Hãy lại gần bàn ăn nói chuyện & dùng bữa cùng em gái Sung Jin-Ah [E].',
          'important',
          4200
        );
      }
    );
  };

  const enterChapter4Gate = () => {
    hud.setInteractPrompt(false);
    sceneManager.startFadeOut(0.55, () => {
      currentScene = 'chapter4_gate';
      activeMap = c4GateMap;
      vfx.clear();
      c4RaidTeam.setMode('gate_idle', c4GateMap.width, c4GateMap.height);
      player.x = c4GateMap.spawnPoint.x;
      player.y = c4GateMap.spawnPoint.y;
      player.facing = 1;
      player.renderScale = 1;
      camera.snapTo(player, activeMap.width, activeMap.height);
      sceneManager.startFadeIn(0.55, () => {
        dialogueUI.showNotification(
          'Tiến lên gần nhóm Hwang Dong-Suk & Yoo Jin-Ho trước Cổng Cấp C.',
          'important',
          3600
        );
      });
    });
  };

  const enterChapter4Tunnel = () => {
    hud.setInteractPrompt(false);
    sceneManager.startBlackCaptionSequence(
      0.5,
      0.75,
      0.6,
      'Cổng Hầm Ngục Cấp C — Đường Hầm Tinh Thể',
      () => {
        currentScene = 'chapter4_tunnel';
        activeMap = c4TunnelMap;
        vfx.clear();
        c4TunnelEnemies = createCrystalTunnelSpiders(c4TunnelMap);
        c4TunnelCleared = false;
        c4RaidTeam.setMode('tunnel_coop', c4TunnelMap.width, c4TunnelMap.height);
        player.x = c4TunnelMap.spawnPoint.x;
        player.y = c4TunnelMap.spawnPoint.y;
        player.facing = 1;
        camera.snapTo(player, activeMap.width, activeMap.height);
      },
      () => {
        dialogueUI.triggerDialogueById('dialogue_c4_tunnel_enter');
      }
    );
  };

  const enterChapter4BossRoom = () => {
    hud.setInteractPrompt(false);
    sceneManager.startSlashWipe(
      () => {
        currentScene = 'chapter4_boss_room';
        activeMap = c4BossRoomMap;
        vfx.clear();
        c4BossRoomMap.setEntranceBlocked(false);
        spiderBoss.reset(c4BossRoomMap);
        c4BossRoomMinions = [];
        c4PvpEnemies = [];
        c4EmergencyDone = false;
        c4BossPhase = 'betrayal_intro';
        c4RaidTeam.setMode('boss_intro', c4BossRoomMap.width, c4BossRoomMap.height);
        player.x = c4BossRoomMap.spawnPoint.x;
        player.y = c4BossRoomMap.spawnPoint.y;
        player.facing = 1;
        player.renderScale = 1;
        camera.snapTo(player, activeMap.width, activeMap.height);
      },
      () => {
        const hwangNpc = c4RaidTeam.getMember('hwang');
        const jinhoNpc = c4RaidTeam.getMember('jinho');
        dialogueUI.triggerDialogueById('dialogue_c4_boss_sleep', {
          onClose: () => {
            c4RaidTeam.setMode('hwang_betray_retreat', c4BossRoomMap.width, c4BossRoomMap.height);
            sceneManager.scheduleDelay(0.9, () => {
              // BOMB #1: Hwang seals Jin-Woo & Jin-Ho inside Boss Room
              triggerBombExplosion(Math.round(c4BossRoomMap.width * 0.5), Math.round(c4BossRoomMap.height * 0.77));
              c4BossRoomMap.setEntranceBlocked(true);
              c4RaidTeam.setMode('jinho_bang_door', c4BossRoomMap.width, c4BossRoomMap.height);
              vfx.showEmote(jinhoNpc, 'SHOCK', 1.1);

              sceneManager.scheduleDelay(0.45, () => {
                vfx.showEmote(jinhoNpc, 'ANGRY', 3.4);
                dialogueUI.triggerDialogueById('dialogue_c4_jinho_angry', {
                  onClose: () => {
                    vfx.showEmote(player, 'CALM', 2.8);
                    dialogueUI.triggerDialogueById('dialogue_c4_jinwoo_calm', {
                      onClose: () => {
                        spiderBoss.awaken();
                        playAwakeningRoar();
                        sceneManager.triggerShake(16, 0.55);
                        vfx.showEmote(jinhoNpc, 'SHOCK', 2.2);
                        c4RaidTeam.setMode('jinho_safe_corner', c4BossRoomMap.width, c4BossRoomMap.height);
                        dialogueUI.triggerDialogueById('dialogue_c4_boss_awaken', {
                          onClose: () => {
                            c4BossPhase = 'fight_boss';
                          },
                        });
                      },
                    });
                  },
                });
              });
            });
          },
        });
        if (hwangNpc) vfx.showEmote(hwangNpc, 'CALM', 1.8);
      }
    );
  };

  const triggerChapter4Defeat = () => {
    isModalPaused = true;
    sceneManager.setRedTint(0);
    syncHudVisibility();
    dialogueUI.showDefeatModal(() => {
      player.restoreFull();
      player.webSlowTimer = 0;
      vfx.clear();
      const sp = activeMap.spawnPoint;
      player.x = sp.x;
      player.y = sp.y;
      if (currentScene === 'chapter4_boss_room') {
        if (c4BossPhase === 'fight_boss' && !spiderBoss.defeated) {
          spiderBoss.reset(c4BossRoomMap);
          spiderBoss.awaken();
          c4BossRoomMinions = [];
        } else if (c4BossPhase === 'pvp' && !c4EmergencyDone) {
          sceneManager.setRedTint(0.18);
          c4PvpEnemies = createHwangPvpSquad(c4RaidTeam);
        }
      }
      isModalPaused = false;
      syncHudVisibility();
    });
  };

  const enterChapter5Cafe = () => {
    sceneManager.startBlackCaptionSequence(
      0.7,
      1.05,
      0.7,
      '[ QUÁN CÀ PHÊ SEOUL — LỜI MỜI 30 TỶ WON ]',
      () => {
        currentScene = 'chapter5_cafe';
        activeMap = seoulCafeMap;
        vfx.clear();
        allyTeam.setMode('hidden');
        c4RaidTeam.setMode('hidden');
        c5InterrogationActors = [];
        c5InterrogationStage = 'idle';
        c5MeetingDone = false;
        c5SeatStage = 'idle';
        c5RedPortalOpen = false;
        player.isSitting = false;
        player.x = seoulCafeMap.spawnPoint.x;
        player.y = seoulCafeMap.spawnPoint.y;
        player.facing = 1;
        player.renderScale = 1;
        player.restoreFull();
        camera.snapTo(player, activeMap.width, activeMap.height);
        hudAllowed = true;
        isModalPaused = false;
        syncHudVisibility();
      },
      () => {
        questManager.startQuest('quest_chapter5_cerberus');
        dialogueUI.showNotificationById('system_c5_cafe_seat', 4500);
      }
    );
  };

  const makeC5Actor = (id, name, imgUrl, x, y, drawHeight, facing = 1, role = 'inspector') => {
    const img = new Image();
    img.src = imgUrl;
    return {
      id,
      name,
      img,
      x: Math.round(x),
      y: Math.round(y),
      targetX: Math.round(x),
      targetY: Math.round(y),
      facing,
      drawHeight,
      role,
      walkTime: 0,
      moving: false,
      visible: true,
    };
  };

  const startChapter5InterrogationAndEnter = () => {
    sceneManager.startBlackCaptionSequence(
      0.85,
      1.25,
      0.7,
      '[ CHƯƠNG 5 — NGOÀI CỔNG HẠNG C: THẨM VẤN HIỆP HỘI ]',
      () => {
        currentScene = 'chapter5_interrogation';
        activeMap = c4GateMap;
        vfx.clear();
        allyTeam.setMode('hidden');
        c4RaidTeam.setMode('hidden');
        c5InterrogationStage = 'idle';
        player.isSitting = false;
        player.x = Math.round(c4GateMap.width * 0.455);
        player.y = Math.round(c4GateMap.height * 0.50);
        player.facing = 1;
        player.renderScale = 1;
        player.restoreFull();
        c5InterrogationActors = [
          makeC5Actor(
            'jinho_c5_gate',
            'Yoo Jin-Ho',
            './assets/sprites/yoo_jinho.png?v=4',
            c4GateMap.width * 0.545,
            c4GateMap.height * 0.50,
            48,
            -1,
            'jinho'
          ),
          makeC5Actor(
            'inspector_1',
            'Thanh tra Giám sát 1',
            './assets/sprites/civ_1.png?v=1',
            c4GateMap.width * 0.455,
            c4GateMap.height * 0.90,
            46,
            1,
            'inspector'
          ),
          makeC5Actor(
            'inspector_2',
            'Thanh tra Giám sát 2',
            './assets/sprites/civ_4.png?v=1',
            c4GateMap.width * 0.545,
            c4GateMap.height * 0.90,
            46,
            -1,
            'inspector'
          ),
        ];
        c5InterrogationActors[1].targetX = Math.round(c4GateMap.width * 0.455);
        c5InterrogationActors[1].targetY = Math.round(c4GateMap.height * 0.625);
        c5InterrogationActors[1].moving = true;
        c5InterrogationActors[2].targetX = Math.round(c4GateMap.width * 0.545);
        c5InterrogationActors[2].targetY = Math.round(c4GateMap.height * 0.625);
        c5InterrogationActors[2].moving = true;

        camera.snapTo(player, activeMap.width, activeMap.height);
        hudAllowed = true;
        isModalPaused = false;
        syncHudVisibility();
      },
      () => {
        c5InterrogationStage = 'inspectors_enter';
        dialogueUI.showNotification(
          '[ CỔNG HẦM NGỤC CẤP C ĐÃ ĐÓNG ] Đội Giám Sát Hiệp Hội Thợ Săn đang tiến tới...',
          'important',
          3200
        );
      }
    );
  };

  const enterChapter5DemonCastle = () => {
    sceneManager.startBlackCaptionSequence(
      0.75,
      1.2,
      0.8,
      '[ HẦM NGỤC TỨC THỜI HẠNG S — LÂU ĐÀI QUỶ ]',
      () => {
        currentScene = 'chapter5_demon_castle';
        activeMap = demonCastleMap;
        vfx.clear();
        allyTeam.setMode('hidden');
        c4RaidTeam.setMode('hidden');
        player.isSitting = false;
        c5CerberusAwakened = false;
        c5CerberusIntroLock = false;
        c5GateInspected = false;
        c5ExitPortalOpen = false;
        c5NecklaceLooted = false;
        droppedItems = [];
        cerberusBoss.reset(demonCastleMap);
        player.x = demonCastleMap.spawnPoint.x;
        player.y = demonCastleMap.spawnPoint.y;
        player.facing = 1;
        player.renderScale = 1;
        player.restoreFull();
        camera.snapTo(player, activeMap.width, activeMap.height);
        hudAllowed = true;
        isModalPaused = false;
        syncHudVisibility();
      },
      () => {
        dialogueUI.triggerDialogueById('dialogue_c5_castle_enter');
      }
    );
  };

  const triggerChapter5Defeat = () => {
    isModalPaused = true;
    sceneManager.setRedTint(0);
    syncHudVisibility();
    dialogueUI.showDefeatModal(() => {
      player.restoreFull();
      vfx.clear();
      player.x = demonCastleMap.spawnPoint.x;
      player.y = demonCastleMap.spawnPoint.y;
      cerberusBoss.reset(demonCastleMap);
      cerberusBoss.awaken();
      cerberusBoss.beginCombat();
      c5CerberusAwakened = true;
      c5CerberusIntroLock = false;
      isModalPaused = false;
      syncHudVisibility();
    });
  };

  const startChapter6Bootstrap = (contractStart = false) => {
    const startGear = ['item_kasaka_venom_fang', 'item_old_clothes', 'item_gatekeeper_necklace'];
    resetSessionState(
      [
        { id: 'item_rusty_dagger', quantity: 1 },
        { id: 'item_kasaka_venom_fang', quantity: 1 },
        { id: 'item_old_clothes', quantity: 1 },
        { id: 'item_gatekeeper_necklace', quantity: 1 },
        { id: 'item_small_health_potion', quantity: 5 },
        { id: 'item_small_mana_potion', quantity: 2 },
      ],
      startGear
    );
    dailyCompleted = true;
    chapter3Eligible = true;
    chapter3KeyGranted = true;
    chapter3PortalOpen = true;
    if (contractStart) {
      const checkpoint = gameData.chapter7.checkpoint;
      player.gainExp(checkpoint.exp, inventory.getEquipmentBonuses());
      player.stats = { ...checkpoint.stats };
      player.statPoints = checkpoint.points;
      player.recalculateStats(inventory.getEquipmentBonuses());
      player.restoreFull();
      player.unlockStealth();
      for(const prior of [kasakaBossData,spiderBossData,cerberusBossData,kangBossData])
        grantDungeonRewards(prior.rewards, player, inventory, false);
      chapter7.start(true);
      return;
    }
    player.gainExp(2600, inventory.getEquipmentBonuses());
    player.stats = { str: 28, vit: 24, agi: 18, int: 18, per: 16 };
    player.statPoints = 10;
    player.recalculateStats(inventory.getEquipmentBonuses());
    player.restoreFull();
    startChapter6FromAssociationMessage();
  };

  const startChapter8Bootstrap = ({ skipIntro = false } = {}) => {
    const startGear = ['item_kasaka_venom_fang', 'item_shadow_hunter_armor', 'item_gatekeeper_necklace'];
    resetSessionState(
      [
        { id: 'item_knight_killer', quantity: 1 },
        { id: 'item_kasaka_venom_fang', quantity: 1 },
        { id: 'item_shadow_hunter_armor', quantity: 1 },
        { id: 'item_gatekeeper_necklace', quantity: 1 },
        { id: 'item_small_health_potion', quantity: 6 },
        { id: 'item_small_mana_potion', quantity: 4 },
      ],
      startGear
    );
    dailyCompleted = true;
    chapter3Eligible = true;
    chapter3KeyGranted = true;
    chapter3PortalOpen = true;
    const cp = gameData.chapter8.checkpoint;
    player.level = cp.level ?? 18;
    player.exp = cp.exp ?? 0;
    player.gold = cp.gold ?? 2500;
    player.stats = { ...cp.stats };
    player.statPoints = cp.points ?? 10;
    player.unlockStealth();
    player.recalculateStats(inventory.getEquipmentBonuses());
    player.restoreFull();
    chapter8.start({ skipIntro });
  };

  const enterChapter5HomeTransition = () => {
    hud.setInteractPrompt(false);
    sceneManager.startBlackCaptionSequence(
      0.75,
      1.1,
      0.7,
      '[ TRỞ VỀ NHÀ SAU LÂU ĐÀI QUỶ — CĂN HỘ SUNG JIN-WOO ]',
      () => {
        currentScene = 'chapter5_home_epilogue';
        activeMap = c4ApartmentMap;
        vfx.clear();
        allyTeam.setMode('hidden');
        c4RaidTeam.setMode('hidden');
        c5HomeTalkDone = false;
        c5HomePhonePending = false;
        player.isSitting = false;
        player.x = c4ApartmentMap.homeTalkPoint.x;
        player.y = c4ApartmentMap.homeTalkPoint.y;
        player.facing = -1;
        player.renderScale = 1.15;
        camera.snapTo(player, activeMap.width, activeMap.height);
        hudAllowed = true;
        isModalPaused = false;
        syncHudVisibility();
      },
      () => {
        dialogueUI.showNotification(
          'Về tới nhà bình an! Lại gần nói chuyện với em gái Sung Jin-Ah [E].',
          'important',
          4200
        );
      }
    );
  };

  const enterChapter6Park = () => {
    sceneManager.startBlackCaptionSequence(
      0.75,
      1.15,
      0.7,
      '[ CHƯƠNG 6 — CÔNG VIÊN TẬP KẾT CỔNG HẠNG D ]',
      () => {
        currentScene = 'chapter6_park';
        activeMap = dRankParkMap;
        dRankParkMap.reset();
        vfx.clear();
        allyTeam.setMode('hidden');
        c4RaidTeam.setMode('hidden');
        c6ParkReunionDone = false;
        player.isSitting = false;
        player.x = dRankParkMap.spawnPoint.x;
        player.y = dRankParkMap.spawnPoint.y;
        player.facing = 1;
        player.renderScale = 1;
        player.restoreFull();
        camera.snapTo(player, activeMap.width, activeMap.height);
        questManager.startQuest('quest_chapter6_kang');
        hudAllowed = true;
        isModalPaused = false;
        syncHudVisibility();
      },
      () => {
        dialogueUI.showNotification(
          'Tiến vào quảng trường giữa công viên và nhấn [E] gặp tổ đội Đột kích Hạng D!',
          'important',
          4200
        );
      }
    );
  };

  const startChapter6FromAssociationMessage = () => {
    enterChapter6Park();
    sceneManager.scheduleDelay(2.1, () => {
      if (currentScene === 'chapter6_park') {
        playAlertChime();
        dialogueUI.showNotification(
          'Tin nhắn triệu tập mới từ Hiệp Hội Thợ Săn!',
          'association',
          3800,
          null,
          '[ CUỘC GỌI / TIN NHẮN — HIỆP HỘI THỢ SĂN ]'
        );
        dialogueUI.triggerDialogueById('dialogue_c6_assoc_sms');
      }
    });
  };

  const enterChapter6Fork = () => {
    sceneManager.startBlackCaptionSequence(
      0.75,
      1.1,
      0.7,
      '[ HẦM NGỤC HẠNG D — NGÃ BA HANG ĐỘNG GOBLIN ]',
      () => {
        currentScene = 'chapter6_fork';
        activeMap = dRankForkMap;
        dRankForkMap.reset();
        vfx.clear();
        c6ForkSplitStage = 'idle';
        c6ForkScreamDelay = 0;
        player.x = dRankForkMap.spawnPoint.x;
        player.y = dRankForkMap.spawnPoint.y;
        player.facing = 1;
        player.restoreFull();
        camera.snapTo(player, activeMap.width, activeMap.height);
        hudAllowed = true;
        isModalPaused = false;
        syncHudVisibility();
      },
      () => {
        dialogueUI.triggerDialogueByEvent('c6_fork_enter', {
          onClose: () => {
            if (currentScene === 'chapter6_fork') {
              c6ForkSplitStage = 'three_way_active';
              dRankForkMap.startThreeWaySplit();
              dialogueUI.showNotification(
                'Đoàn đã chia 3 hướng! Cùng Song Chi-Yul & Lee Joo-Hee dọn bầy Goblin ở nhánh phải!',
                'important',
                4200
              );
            }
          },
        });
      }
    );
  };

  const enterChapter6Ambush = () => {
    sceneManager.startBlackCaptionSequence(
      0.75,
      1.15,
      0.75,
      '[ NHÁNH HANG CỤT — ÂM MƯU CỦA KANG TAE-SHIK ]',
      () => {
        currentScene = 'chapter6_ambush';
        activeMap = kangAmbushMap;
        kangAmbushMap.reset();
        kangBoss.reset(kangAmbushMap);
        vfx.clear();
        droppedItems = [];
        c6AmbushStage = 'intro';
        c6ClashTimer = 0;
        c6ClashStep = 0;
        c6SpectatorEmoteCd = 1.6;
        c6RuneLooted = false;
        c6StealthAbsorbed = false;
        c6ExitPortalOpen = false;
        player.x = Math.round(kangAmbushMap.width * 0.5);
        player.y = Math.round(kangAmbushMap.height * 0.65);
        player.facing = 1;
        player.restoreFull();
        questManager.completeObjective('obj_c6_enter_ambush');
        camera.snapTo(player, activeMap.width, activeMap.height);
        hudAllowed = true;
        isModalPaused = false;
        syncHudVisibility();
      },
      () => {
        vfx.showEmote(player, 'SHOCK', 2.4);
        const song = kangAmbushMap.getWitness('song');
        const joohee = kangAmbushMap.getWitness('joohee');
        if (song) vfx.showEmote(song, 'SHOCK', 2.4);
        if (joohee) vfx.showEmote(joohee, 'SHOCK', 2.4);

        dialogueUI.triggerDialogueByEvent('c6_ambush_preclash', {
          onClose: () => {
            if (currentScene !== 'chapter6_ambush') return;
            c6AmbushStage = 'song_vs_kang';
            c6ClashTimer = 0;
            c6ClashStep = 0;
            input.clearQueued();
            player.isMoving = false;
          },
        });
      }
    );
  };

  const triggerChapter6Defeat = () => {
    isModalPaused = true;
    sceneManager.setRedTint(0);
    syncHudVisibility();
    dialogueUI.showDefeatModal(() => {
      player.restoreFull();
      vfx.clear();
      player.x = kangAmbushMap.spawnPoint.x;
      player.y = Math.round(kangAmbushMap.height * 0.68);
      kangBoss.reset(kangAmbushMap);
      kangBoss.awaken();
      kangAmbushMap.healerBuffBeam = { active: false, mode: 'buff', alpha: 0 };
      kangAmbushMap.moveWitnessesToCorner();
      c6SpectatorEmoteCd = 1.6;
      c6AmbushStage = 'fighting';
      isModalPaused = false;
      syncHudVisibility();
    });
  };

  const startChapter5Bootstrap = () => {
    const startGear = ['item_kasaka_venom_fang', 'item_old_clothes'];
    resetSessionState(
      [
        { id: 'item_rusty_dagger', quantity: 1 },
        { id: 'item_kasaka_venom_fang', quantity: 1 },
        { id: 'item_old_clothes', quantity: 1 },
        { id: 'item_small_health_potion', quantity: 5 },
      ],
      startGear
    );
    dailyCompleted = true;
    chapter3Eligible = true;
    chapter3KeyGranted = true;
    chapter3PortalOpen = true;
    player.gainExp(1800, inventory.getEquipmentBonuses());
    player.stats = { str: 24, vit: 22, agi: 16, int: 16, per: 14 };
    player.statPoints = 10;
    player.recalculateStats(inventory.getEquipmentBonuses());
    player.restoreFull();
    startChapter5InterrogationAndEnter();
  };

  const startChapter4Bootstrap = () => {
    const startGear = ['item_kasaka_venom_fang', 'item_old_clothes'];
    resetSessionState(
      [
        { id: 'item_rusty_dagger', quantity: 1 },
        { id: 'item_kasaka_venom_fang', quantity: 1 },
        { id: 'item_old_clothes', quantity: 1 },
        { id: 'item_small_health_potion', quantity: 4 },
      ],
      startGear
    );
    dailyCompleted = true;
    chapter3Eligible = true;
    chapter3KeyGranted = true;
    chapter3PortalOpen = true;
    player.gainExp(650, inventory.getEquipmentBonuses());
    player.restoreFull();
    enterChapter4Apartment({ unlockedJustNow: false });
  };

  const chapter8 = new ChapterEight({
    config: gameData.chapter8,
    config7: gameData.chapter7,
    player,
    inventory,
    panels,
    input,
    vfx,
    hud,
    quest: questManager,
    scene: sceneManager,
    dialogue: dialogueUI,
    awardExp: awardPlayerExp,
    penaltyMap,
    shadowArmy,
    penaltyBannerEl,
    penaltyClockEl,
    onHitStop: (sec) => {
      hitStopTimer = Math.max(hitStopTimer, sec || 0);
    },
    terrain: { home: c4ApartmentMap },
    mount(map) {
      currentScene = 'chapter8';
      activeMap = map;
      hitStopTimer = 0;
      player.stealthTimer = 0;
      player.frostTime = 0;
      player.attackCooldown = 0;
      allyTeam.setMode('hidden');
      c4RaidTeam.setMode('hidden');
      if (chapter8.throneStage !== 'monarch_done') {
        shadowArmy.clear();
      }
      droppedItems.length = 0;
      sceneManager.setRedTint(0);
      camera.snapTo(player, map.width, map.height);
      isModalPaused = false;
      hudAllowed = true;
      syncHudVisibility();
    },
  });

  const chapter7 = new ChapterSeven({
    config: gameData.chapter7, player, inventory, panels, input, vfx, hud,
    quest: questManager, scene: sceneManager, dialogue: dialogueUI,
    awardExp: awardPlayerExp, phone: playPhoneRingSound,
    onCompleteChapter7: () => chapter8.start({ fromChapter7: true }),
    terrain: { home:c4ApartmentMap, park:dRankParkMap, hub:null,
      deep:kangAmbushMap, fork:dRankForkMap },
    mount(map) {
      currentScene = 'chapter7';
      activeMap = map;
      hitStopTimer = 0;
      player.stealthTimer = 0;
      player.frostTime = 0;
      player.attackCooldown = 0;
      allyTeam.setMode('hidden');
      c4RaidTeam.setMode('hidden');
      droppedItems.length = 0;
      sceneManager.setRedTint(0);
      camera.snapTo(player, map.width, map.height);
      isModalPaused = false;
      hudAllowed = true;
      syncHudVisibility();
    },
  });

  window.addEventListener('pagehide',()=>{if(currentScene==='chapter7')chapter7.save();});
  const startChapterByNumber = (chosenChapter = 1) => {
    if (chosenChapter === 8) {
      startChapter8Bootstrap();
      return;
    } else if (chosenChapter === 7) {
      startChapter6Bootstrap(true);
    } else if (chosenChapter === 6) {
      startChapter6Bootstrap();
    } else if (chosenChapter === 5) {
      startChapter5Bootstrap();
    } else if (chosenChapter === 4) {
      startChapter4Bootstrap();
    } else if (chosenChapter === 3) {
      startChapter3Bootstrap();
    } else if (chosenChapter === 2) {
      const starterGear = jinWooData?.initial_equipment || ['item_rusty_dagger', 'item_old_clothes'];
      resetSessionState(
        [
          ...starterGear.map((id) => ({ id, quantity: 1 })),
          { id: 'item_small_health_potion', quantity: 1 },
        ],
        starterGear
      );
      startHospitalChapter2({ unlockedJustNow: false });
    } else {
      resetSessionState();
      enterFamilyHospital();
    }
    if (chosenChapter === 7) return;
    if (chosenChapter >= 4) grantDungeonRewards(kasakaBossData.rewards, player, inventory, false);
    if (chosenChapter >= 5) grantDungeonRewards(spiderBossData.rewards, player, inventory, false);
    if (chosenChapter >= 6) grantDungeonRewards(cerberusBossData.rewards, player, inventory, false);
  };

  const showCharacterSelectScreen = () => {
    isModalPaused = true;
    hudAllowed = false;
    syncHudVisibility();
    currentScene = 'char_select';
    charSelectUI.show({
      onStart: startChapterByNumber,
      onSkip: () => {
        resetSessionState();
        enterDoubleDungeon();
      },
      onDevUnlock: () => {
        dialogueUI.showNotification('[DEV] Đã mở khóa tạm thời cả 8 Chương (1–8)!', 'important', 3200);
      },
      onResetProgress: () => {
        dialogueUI.showNotification('Đã đặt lại tiến độ mở khóa chương về Chương 1.', 'important', 2800);
      },
    });
  };

  // Dev console helper to temporarily unlock all 7 chapters for testing
  window.unlockAllChapters = () => {
    const maxCh = unlockAllChaptersTemp();
    charSelectUI.renderChapters(true);
    console.info(`[DEV] Đã mở khóa tạm cả ${maxCh} chương.`);
    return maxCh;
  };
  window.__testQuestComplete = () => vfx.playQuestComplete();
  window.__testPenaltyWarp = () => startPenaltyQuest();
  window.__testPenaltyReturn = () => finishPenaltySuccess();
  const jumpToChapter8 = (stage) => {
    // Finish an in-flight map swap before installing the requested checkpoint.
    if (sceneManager.isTransitioning()) {
      requestAnimationFrame(() => jumpToChapter8(stage));
      return;
    }
    charSelectUI.hide();
    dialogueUI.dismissJobChangeModal?.();
    dialogueUI.clearQueue();
    dialogueUI.clearNotification();
    input.clearQueued();
    panels.closeAll();
    hud.setInteractPrompt(false);
    if (currentScene === 'chapter8') chapter8.start({ skipIntro: true });
    else startChapter8Bootstrap({ skipIntro: true });
    chapter8.jumpToThroneForQA(stage);
  };
  window.__jumpToIgris = () => jumpToChapter8('fight');
  window.__jumpToCh8Twist = () => jumpToChapter8('twist');
  window.__jumpToCh8Arise = () => jumpToChapter8('arise');
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.shiftKey && !e.repeat) {
      if (e.code === 'KeyQ') {
        e.preventDefault();
        vfx.playQuestComplete();
      } else if (e.code === 'KeyP') {
        e.preventDefault();
        if (currentScene === 'desert_penalty') finishPenaltySuccess();
        else if (currentScene.startsWith('hospital_')) startPenaltyQuest();
      }
    }
  });

  // Start at Scene 0: Character Selection (HUD hidden)
  hud.setSystemVisible(false);
  allyTeam.setMode('hidden');
  charSelectUI.show({
    onStart: startChapterByNumber,
    onSkip: () => {
      resetSessionState();
      enterDoubleDungeon();
    },
    onDevUnlock: () => {
      dialogueUI.showNotification('[DEV] Đã mở khóa tạm thời cả 8 Chương (1–8)!', 'important', 3200);
    },
    onResetProgress: () => {
      dialogueUI.showNotification('Đã đặt lại tiến độ mở khóa chương về Chương 1.', 'important', 2800);
    },
  });

  window.addEventListener('resize', () => {
    resizeCanvas();
    camera.resize(canvas.width, canvas.height);
    if (currentScene === 'portal_plaza') {
      portalPlaza.syncToViewport(canvas.width, canvas.height);
      player.x = portalPlaza.spawnPoint.x;
      player.y = portalPlaza.spawnPoint.y;
      allyTeam.placeFormation(portalPlaza.spawnPoint.x, portalPlaza.spawnPoint.y - 32, 'portal');
      camera.snapTo(player, activeMap.width, activeMap.height);
    } else if (currentScene === 'street_plaza') {
      streetPlaza.syncToViewport(canvas.width, canvas.height);
      player.x = streetPlaza.spawnPoint.x;
      player.y = streetPlaza.spawnPoint.y;
      player.renderScale = 2.75;
      allyTeam.placeFormation(streetPlaza.teamPoint.x, streetPlaza.teamPoint.y, 'portal', 2.75);
      camera.snapTo(player, activeMap.width, activeMap.height);
    }
  });

  const openAwakeningModal = () => {
    sceneManager.setRedTint(0);
    dialogueUI.showAwakeningModal(() => {
      const ch2Unlock = unlockChapterProgress(2);
      dialogueUI.showNotificationById('system_player_activation', 4000);
      startHospitalChapter2({ unlockedJustNow: ch2Unlock.unlocked });
    });
  };

  const bossCallbacks = {
    onObjectiveComplete: (objId) => {
      questManager.completeObjective(objId);
    },
    onPlayerCritical: () => {
      dialogueUI.triggerDialogueById('dialogue_double_dungeon_004');
    },
    onDefeat: () => {
      isModalPaused = true;
      sceneManager.setRedTint(0);
      syncHudVisibility();
      dialogueUI.showDefeatModal(() => {
        player.restoreFull();
        boss.start(allyTeam, vfx);
        isModalPaused = false;
        syncHudVisibility();
      });
    },
    onDebrisSpawn: (p) => {
      vfx.spawnCeilingDebris(p.x, p.y, 4);
    },
    onScriptedChargeTick: (progress, p) => {
      sceneManager.setRedTint(progress * 0.52);
      if (Math.random() < 0.28) {
        sceneManager.triggerShake(7, 0.14);
      }
      if (Math.random() < 0.35) {
        vfx.spawnPixelLightning(
          doubleDungeon.statueOfGodPos.x + (Math.random() - 0.5) * 320,
          doubleDungeon.statueOfGodPos.y - 40,
          p.x + (Math.random() - 0.5) * 220,
          p.y + (Math.random() - 0.5) * 160,
          '#fca5a5'
        );
      }
      if (Math.random() < 0.22) {
        vfx.spawnPixelExplosion(
          doubleDungeon.centerX + (Math.random() - 0.5) * 360,
          doubleDungeon.centerY + (Math.random() - 0.5) * 360,
          145,
          '#dc2626',
          '#fca5a5'
        );
      }
    },
    onScriptedBlastImpact: () => {
      sceneManager.setRedTint(0.35);
      sceneManager.triggerShake(22, 0.7);
      sceneManager.triggerFlash(1.0, '255, 225, 225');
      player.hitInvulnTimer = 2.0;
      vfx.playFx('smite', player.x, player.y, { scale: 1.8 });
      vfx.playFx('holy_pillar', player.x, player.y, { scale: 1.55 });
      vfx.spawnPixelExplosion(player.x, player.y, 220, '#ef4444', '#ffffff');
    },
    onBeamImpact: (hz) => {
      sceneManager.triggerShake(6, 0.45);
      if (hz.kind === 'beam') {
        vfx.playFx('lightning_strike', (hz.xLeft + hz.xRight) * 0.5, hz.y + hz.h * 0.5, { scale: 1.3 });
        for (let k = 0; k < 6; k++) {
          const sx = hz.xLeft + Math.random() * (hz.xRight - hz.xLeft);
          vfx.spawnPixelSparks(sx, hz.y + hz.h * 0.5, '#ef4444', 7, 1.25);
        }
      }
    },
    onExplosionImpact: (hz) => {
      const tx = hz.x ?? hz.x2 ?? player.x;
      const ty = hz.y ?? hz.y2 ?? player.y;
      vfx.spawnPixelExplosion(tx, ty, hz.r || 95, '#ea580c', '#fde047');
      vfx.spawnPixelSparks(tx, ty, '#64748b', 10, 1.2);
      sceneManager.triggerShake(6, 0.25);
    },
    onFirstBeamImpact: () => {
      allyTeam.triggerBeamCollapse(vfx);
    },
    onGuardianSlashImpact: (ix, iy) => {
      sceneManager.triggerShake(7.5, 0.22);
      vfx.playFx('earth_spike', ix, iy + 6, { scale: 1.05, layer: 'floor' });
      vfx.playFx('heavy_cleave', ix, iy - 6, { scale: 1.15 });
      vfx.spawnGravityDebris(ix, iy, ['#94a3b8', '#cbd5e1', '#f8fafc', '#ef4444'], 12);
      vfx.spawnPixelSparks(ix, iy, '#fca5a5', 10, 1.2);
    },
    onBossStep: () => {
      sceneManager.triggerShake(11, 0.24);
    },
    onBossStandUp: (bx, by) => {
      sceneManager.triggerShake(22, 0.75);
      sceneManager.triggerFlash(0.5, '239, 68, 68');
      playAwakeningRoar();
      vfx.playFx('holy_pillar', bx, by, { scale: 1.6 });
      vfx.playFx('earth_stomp', bx, by + 12, { scale: 1.35, layer: 'floor' });
      vfx.spawnPixelSparks(bx - 36, by, '#64748b', 18, 1.25);
      vfx.spawnPixelSparks(bx + 36, by, '#0f172a', 18, 1.25);
      dialogueUI.triggerDialogueById('dialogue_double_dungeon_boss_stands');
    },
    onPhase3AltarEscapeStart: () => {
      ddEscapeStage = 'retreat_to_altar';
      ddEscapeTimer = 0;
      allyTeam.startAltarRetreat(doubleDungeon.altarCenter);
      vfx.showEmote(player, 'SHOCK', 1.6);
      for (const a of allyTeam.allies) {
        vfx.showEmote(a, 'SHOCK', 1.6);
      }
      dialogueUI.showNotification(
        'Chỉ còn 4 người sống sót! Mau lùi vào vòng tròn Tế Đàn ở trung tâm!',
        'important',
        3200
      );
    },
    onScriptedNearDeath: () => {
      questManager.completeObjective('obj_reach_ending');
      vfx.playQuestComplete();
      isModalPaused = true;
      syncHudVisibility();
      if (!boss.criticalDialogueTriggered) {
        boss.criticalDialogueTriggered = true;
        dialogueUI.triggerDialogueById('dialogue_double_dungeon_004', {
          onClose: openAwakeningModal,
        });
      } else {
        openAwakeningModal();
      }
    },
  };

  function handlePanelHotkeys() {
    const toggleKey = input.consumePanelToggle();
    if (toggleKey === 'KeyT') {
      if (currentScene === 'chapter7') chapter7.teleport();
      return;
    }
    if (currentScene === 'chapter7' && (chapter7.locked || dialogueUI.isOpen())) return;
    if (currentScene === 'chapter8' && (chapter8.locked || dialogueUI.isOpen())) return;
    if (
      !toggleKey ||
      (currentScene === 'chapter5_cafe' && c5SeatStage !== 'idle') ||
      isModalPaused ||
      sceneManager.isTransitioning() ||
      currentScene === 'char_select' ||
      currentScene === 'family_hospital' ||
      currentScene === 'street_plaza' ||
      currentScene === 'profile' ||
      currentScene === 'portal_plaza'
    ) {
      return;
    }
    if (toggleKey === 'KeyC') panels.toggle('status');
    else if (toggleKey === 'KeyB') panels.toggle('shop');
    else if (toggleKey === 'KeyI') {
      hud.setInventoryAlert(false);
      panels.toggle('inventory');
    } else if (toggleKey === 'KeyK') panels.toggle('skills');
    else if (toggleKey === 'Escape') panels.closeAll();
  }

  let lastTime = performance.now();

  function gameLoop(now) {
    let cafePortalPrompt = false;
    const rawDt = (now - lastTime) / 1000;
    lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0), MAX_DT);
    if(hitStopTimer>0){
      hitStopTimer=Math.max(0,hitStopTimer-rawDt);
      if(hitStopTimer>0){requestAnimationFrame(gameLoop);return;}
    }
    const timeSec = now / 1000;

    if (input.consumeDebugToggle()) {
      debugHitboxMode = !debugHitboxMode;
    }

    sceneManager.update(dt);
    vfx.update(dt);
    player.updateVisualEffects(dt, activeMap);
    handlePanelHotkeys();
    if (panels.isOpen() || isModalPaused || dialogueUI.isOpen() || sceneManager.isTransitioning()) {
      input.consumeUsePotion();
    }

    if (penaltyWarpAnim) {
      penaltyWarpAnim.timer += dt;
      if (penaltyWarpAnim.phase === 'out') {
        const p = Math.max(0, Math.min(1, (penaltyWarpAnim.timer - 0.14) / 0.72));
        player.warpAlpha = 1 - p;
        player.warpScaleY = 1 + p * 0.65;
        player.warpScaleX = 1 - p * 0.45;
        player.warpOffsetY = -p * 18;
      } else if (penaltyWarpAnim.phase === 'in') {
        if (penaltyWarpAnim.timer < 0.2) {
          player.warpAlpha = 0;
        } else {
          const p = Math.min(1, (penaltyWarpAnim.timer - 0.2) / 0.72);
          player.warpAlpha = p;
          player.warpScaleY = 1.4 - p * 0.4;
          player.warpScaleX = 0.7 + p * 0.3;
          player.warpOffsetY = -12 * (1 - p);
        }
      }
    }



    if (currentScene === 'desert_penalty' && penaltyIntroLock) {
      penaltyMap.update(dt, player, vfx);
      if (penaltyClockEl) penaltyClockEl.textContent = '02:00';
    }

    if (currentScene === 'hospital_room') {
      hospitalRoom.update(dt);
    } else if (currentScene === 'hospital_corridor') {
      hospitalCorridor.update(dt);
    } else if (currentScene === 'hospital_yard') {
      hospitalYard.update(dt);
    } else if (
      currentScene === 'hapjeong_zone1' ||
      currentScene === 'hapjeong_zone2' ||
      currentScene === 'hapjeong_boss_room' ||
      currentScene === 'chapter4_apartment' ||
      currentScene === 'chapter5_home_epilogue' ||
      currentScene === 'chapter4_gate' ||
      currentScene === 'chapter4_tunnel' ||
      currentScene === 'chapter4_boss_room' ||
      currentScene === 'chapter5_demon_castle' ||
      currentScene === 'chapter6_park' ||
      currentScene === 'chapter6_ambush'
    ) {
      activeMap.update?.(dt, vfx);
    } else if (currentScene === 'chapter5_cafe') {
      seoulCafeMap.update(dt, player);
    }

    if (!isModalPaused && !sceneManager.isTransitioning() && currentScene !== 'profile' && currentScene !== 'char_select') {
      if (penaltyWarpLock) {
        input.clearQueued();
      } else if (panels.isOpen()) {
        if (panels.activePanel === 'training' && input.consumeDash()) {
          panels.advanceTrainingRep();
        }
        input.consumeInteract();
        input.consumeAttack();
        input.consumeDashStrike();
        input.consumeStealth();
      } else if (dialogueUI.isOpen()) {
        if (currentScene === 'chapter4_boss_room' && c4BossPhase === 'victory') {
          c4RaidTeam.update(dt, player, [], c4BossRoomMap, vfx);
        }
        if (currentScene === 'chapter7') {
          chapter7.tickVisuals(dt);
        } else if (currentScene === 'chapter8') {
          chapter8.tickVisuals(dt);
        }
        if (input.consumeDash()) {
          dialogueUI.advance();
        }
        input.consumeInteract();
        input.consumeAttack();
        input.consumeDashStrike();
        input.consumeStealth();
        input.consumeArise();
      } else if (currentScene === 'chapter7' && chapter7.locked) {
        chapter7.updateLocked(dt);
      } else if (currentScene === 'chapter8' && chapter8.locked) {
        chapter8.updateLocked(dt);
      } else if (currentScene === 'chapter6_ambush' && c6AmbushStage === 'song_vs_kang') {
        input.clearQueued();
        player.isMoving = false;
        c6ClashTimer += dt;
        const song = kangAmbushMap.getWitness('song');
        const joohee = kangAmbushMap.getWitness('joohee');
        const kang = kangAmbushMap.kangIntroActor;

        // Beat 1 (0.0s - 2.6s): Fire Magic Opening + Kang Zic-Zac Counter Daggers
        if (c6ClashStep === 0 && song && joohee && kang) {
          c6ClashStep = 1;
          joohee.targetX = Math.round(kangAmbushMap.width * 0.51);
          joohee.targetY = Math.round(kangAmbushMap.height * 0.71);
          joohee.facing = -1;
          song.targetX = Math.round(kangAmbushMap.width * 0.43);
          song.targetY = Math.round(kangAmbushMap.height * 0.61);
          song.facing = 1;
          kangAmbushMap.healerBuffBeam = { active: true, mode: 'buff', alpha: 0.48 };

          const ang = Math.atan2(kang.y - song.y, kang.x - song.x);
          for (let k = -1; k <= 1; k++) {
            const a = ang + k * 0.14;
            kangAmbushMap.cutsceneFireballs.push({
              x: song.x + Math.cos(a) * 18,
              y: song.y - 8,
              vx: Math.cos(a) * 430,
              vy: Math.sin(a) * 430,
              angle: a,
              age: 0,
              life: 0.78,
            });
          }
          vfx.playFx('fire_breath', song.x + Math.cos(ang) * 14, song.y - 8, {
            angle: ang,
            scale: 1.32,
          });
          playDashStrikeSound();
        } else if (c6ClashStep === 1 && c6ClashTimer >= 0.65 && song && kang) {
          c6ClashStep = 2;
          const evadeLeftX = Math.round(kangAmbushMap.width * 0.34);
          const evadeLeftY = Math.round(kangAmbushMap.height * 0.44);
          for (let g = 0; g < 5; g++) {
            const frac = g / 5;
            kangAmbushMap.cutsceneAfterimages.push({
              x: kang.x + (evadeLeftX - kang.x) * frac,
              y: kang.y + (evadeLeftY - kang.y) * frac,
              facing: -1,
              alpha: 0.82 - g * 0.1,
            });
          }
          kang.x = evadeLeftX;
          kang.y = evadeLeftY;
          kang.facing = 1;
          vfx.spawnPixelSparks(kang.x, kang.y - 10, '#a855f7', 12, 1.0);
          const dAng = Math.atan2(song.y - kang.y, song.x - kang.x);
          for (let k = -1; k <= 1; k++) {
            const a = dAng + k * 0.13;
            kangAmbushMap.cutsceneDaggers.push({
              x: kang.x + Math.cos(a) * 14,
              y: kang.y - 8,
              vx: Math.cos(a) * 510,
              vy: Math.sin(a) * 510,
              angle: a,
              spin: Math.random() * Math.PI * 2,
              age: 0,
              life: 0.56,
            });
          }
        } else if (c6ClashStep === 2 && c6ClashTimer >= 1.5 && song && kang) {
          c6ClashStep = 3;
          const evadeRightX = Math.round(kangAmbushMap.width * 0.64);
          const evadeRightY = Math.round(kangAmbushMap.height * 0.45);
          for (let g = 0; g < 4; g++) {
            const frac = g / 4;
            kangAmbushMap.cutsceneAfterimages.push({
              x: kang.x + (evadeRightX - kang.x) * frac,
              y: kang.y + (evadeRightY - kang.y) * frac,
              facing: 1,
              alpha: 0.8 - g * 0.1,
            });
          }
          kang.x = evadeRightX;
          kang.y = evadeRightY;
          kang.facing = -1;
          vfx.playFx('hit_spark', song.x + 12, song.y - 8, { scale: 0.95 });
          const dAng = Math.atan2(song.y - kang.y, song.x - kang.x);
          for (const k of [-0.1, 0.1]) {
            const a = dAng + k;
            kangAmbushMap.cutsceneDaggers.push({
              x: kang.x + Math.cos(a) * 14,
              y: kang.y - 8,
              vx: Math.cos(a) * 520,
              vy: Math.sin(a) * 520,
              angle: a,
              spin: Math.random() * Math.PI * 2,
              age: 0,
              life: 0.56,
            });
          }
        } else if (c6ClashStep === 3 && c6ClashTimer >= 2.6 && song && kang) {
          // Beat 2 (2.6s - 5.4s): Kang wounds Song Chi-Yul; Lee Joo-Hee shines with holy/heal-aoe & holy/heal!
          c6ClashStep = 4;
          const hitX = song.x + 14;
          const hitY = song.y - 18;
          for (let g = 0; g < 5; g++) {
            const frac = g / 5;
            kangAmbushMap.cutsceneAfterimages.push({
              x: kang.x + (hitX - kang.x) * frac,
              y: kang.y + (hitY - kang.y) * frac,
              facing: -1,
              alpha: 0.86 - g * 0.1,
            });
          }
          kang.x = hitX;
          kang.y = hitY;
          vfx.playFx('sword_slash', song.x, song.y - 6, {
            angle: Math.PI * 0.5,
            scale: 1.25,
            palette: ['#2e054e', '#6b21a8', '#a855f7', '#e11d48', '#fb7185', '#ffffff'],
          });
          vfx.playFx('crit_hit', song.x, song.y - 6, {
            scale: 1.05,
            palette: ['#2e054e', '#7e22ce', '#a855f7', '#e11d48', '#fb7185', '#fda4af', '#fff1f2', '#ffffff'],
          });
          vfx.spawnPixelSparks(song.x, song.y - 12, '#e11d48', 22, 1.3);
          vfx.spawnFloatingText(song.x, song.y - 36, '-84!', '#f43f5e', 16);
          sceneManager.triggerFlash(0.45, '239, 68, 68');
          sceneManager.triggerShake(10, 0.28);
          playDashStrikeSound();
          if (kangAmbushMap.healerBuffBeam) kangAmbushMap.healerBuffBeam.mode = 'fade';
          song.x = Math.round(kangAmbushMap.width * 0.36);
          song.y = Math.round(kangAmbushMap.height * 0.68);
          song.targetX = song.x;
          song.targetY = song.y;
          vfx.showEmote(song, 'SHOCK', 0.9);
          sceneManager.scheduleDelay(0.42, () => vfx.showEmote(song, 'SWEAT', 1.2));
        } else if (c6ClashStep === 4 && c6ClashTimer >= 3.55 && song && joohee && kang) {
          c6ClashStep = 5;
          joohee.targetX = Math.round(kangAmbushMap.width * 0.44);
          joohee.targetY = Math.round(kangAmbushMap.height * 0.70);
          joohee.facing = -1;
          kangAmbushMap.healerBuffBeam = { active: true, mode: 'buff', alpha: 0.72 };
          vfx.playFx('heal_aoe', song.x, song.y + 10, { scale: 0.74, speed: 1.3 });
          vfx.playFx('holy_heal', song.x, song.y + 10, { scale: 1.25, speed: 1.25 });
          vfx.spawnFloatingText(joohee.x, joohee.y - 42, 'Hồi Phục & Cường Hóa [Hạng B]!', '#fde047', 13);
          vfx.spawnFloatingText(song.x, song.y - 34, '+120 HP', '#4ade80', 15);
          vfx.showEmote(song, 'CALM', 1.1);
          song.targetX = Math.round(kangAmbushMap.width * 0.45);
          song.targetY = Math.round(kangAmbushMap.height * 0.60);
          kang.x = Math.round(kangAmbushMap.width * 0.56);
          kang.y = Math.round(kangAmbushMap.height * 0.43);
          kang.facing = -1;
        } else if (c6ClashStep === 5 && c6ClashTimer >= 5.4 && song && kang) {
          // Beat 3 (5.4s - 8.1s): Fire Tornado + 5-Fireball Barrage vs 3 Cross-Arena Assassin Dashes
          c6ClashStep = 6;
          vfx.playFx('fire_tornado', kang.x, kang.y + 10, { scale: 1.24 });
          const baseAng = Math.atan2(kang.y - song.y, kang.x - song.x);
          for (let k = -2; k <= 2; k++) {
            const a = baseAng + k * 0.16;
            kangAmbushMap.cutsceneFireballs.push({
              x: song.x + Math.cos(a) * 18,
              y: song.y - 8,
              vx: Math.cos(a) * 465,
              vy: Math.sin(a) * 465,
              angle: a,
              age: 0,
              life: 0.82,
            });
          }
          sceneManager.triggerShake(6.5, 0.22);
          playDashStrikeSound();
        } else if (c6ClashStep === 6 && c6ClashTimer >= 6.05 && kang) {
          c6ClashStep = 7;
          vfx.spawnFloatingText(kang.x, kang.y - 46, 'Phép hỗ trợ Hạng B phiền phức thật!', '#e9d5ff', 13);
          const d1x = Math.round(kangAmbushMap.width * 0.32);
          const d1y = Math.round(kangAmbushMap.height * 0.48);
          for (let g = 0; g < 5; g++) {
            const frac = g / 5;
            kangAmbushMap.cutsceneAfterimages.push({
              x: kang.x + (d1x - kang.x) * frac,
              y: kang.y + (d1y - kang.y) * frac,
              facing: -1,
              alpha: 0.85 - g * 0.1,
            });
          }
          kang.x = d1x;
          kang.y = d1y;
          kang.facing = 1;
          vfx.playFx('sword_slash', kang.x + 14, kang.y - 6, {
            angle: 0.4,
            scale: 1.0,
            palette: ['#2e054e', '#7e22ce', '#a855f7', '#e11d48', '#ffffff'],
          });
        } else if (c6ClashStep === 7 && c6ClashTimer >= 6.65 && kang) {
          c6ClashStep = 8;
          const d2x = Math.round(kangAmbushMap.width * 0.66);
          const d2y = Math.round(kangAmbushMap.height * 0.52);
          for (let g = 0; g < 5; g++) {
            const frac = g / 5;
            kangAmbushMap.cutsceneAfterimages.push({
              x: kang.x + (d2x - kang.x) * frac,
              y: kang.y + (d2y - kang.y) * frac,
              facing: 1,
              alpha: 0.85 - g * 0.1,
            });
          }
          kang.x = d2x;
          kang.y = d2y;
          kang.facing = -1;
          vfx.playFx('sword_slash', kang.x - 14, kang.y - 6, {
            angle: Math.PI - 0.3,
            flipX: true,
            scale: 1.0,
            palette: ['#2e054e', '#7e22ce', '#a855f7', '#e11d48', '#ffffff'],
          });
        } else if (c6ClashStep === 8 && c6ClashTimer >= 7.25 && kang) {
          c6ClashStep = 9;
          const d3x = Math.round(kangAmbushMap.width * 0.48);
          const d3y = Math.round(kangAmbushMap.height * 0.42);
          for (let g = 0; g < 5; g++) {
            const frac = g / 5;
            kangAmbushMap.cutsceneAfterimages.push({
              x: kang.x + (d3x - kang.x) * frac,
              y: kang.y + (d3y - kang.y) * frac,
              facing: -1,
              alpha: 0.85 - g * 0.1,
            });
          }
          kang.x = d3x;
          kang.y = d3y;
          kang.facing = 1;
          vfx.spawnPixelSparks(kang.x, kang.y - 10, '#e11d48', 14, 1.15);
        } else if (c6ClashStep === 9 && c6ClashTimer >= 8.1 && song && kang) {
          // Beat 4 (8.1s - 10.5s): Kang knocks Song out, lunges at Joo-Hee -> Jin-Woo split-second parry!
          c6ClashStep = 10;
          const strikeX = song.x - 10;
          const strikeY = song.y - 16;
          for (let g = 0; g < 5; g++) {
            const frac = g / 5;
            kangAmbushMap.cutsceneAfterimages.push({
              x: kang.x + (strikeX - kang.x) * frac,
              y: kang.y + (strikeY - kang.y) * frac,
              facing: -1,
              alpha: 0.88 - g * 0.1,
            });
          }
          kang.x = strikeX;
          kang.y = strikeY;
          vfx.playFx('heavy_cleave', song.x, song.y - 8, {
            angle: Math.PI * 0.5,
            scale: 1.08,
            palette: ['#3b0764', '#7e22ce', '#a855f7', '#e11d48', '#ffffff'],
          });
          vfx.spawnPixelSparks(song.x, song.y - 12, '#e11d48', 22, 1.35);
          vfx.spawnFloatingText(song.x, song.y - 34, '-96!', '#f43f5e', 16);
          sceneManager.triggerFlash(0.45, '239, 68, 68');
          sceneManager.triggerShake(10, 0.26);
          playDashStrikeSound();
          if (kangAmbushMap.healerBuffBeam) kangAmbushMap.healerBuffBeam.mode = 'fade';
          song.x = Math.round(kangAmbushMap.width * 0.33);
          song.y = Math.round(kangAmbushMap.height * 0.70);
          song.targetX = song.x;
          song.targetY = song.y;
          vfx.showEmote(song, 'SWEAT', 2.0);
        } else if (c6ClashStep === 10 && c6ClashTimer >= 8.85 && joohee && kang) {
          c6ClashStep = 11;
          const lungeX = joohee.x - 24;
          const lungeY = joohee.y - 22;
          for (let g = 0; g < 5; g++) {
            const frac = g / 5;
            kangAmbushMap.cutsceneAfterimages.push({
              x: kang.x + (lungeX - kang.x) * frac,
              y: kang.y + (lungeY - kang.y) * frac,
              facing: 1,
              alpha: 0.88 - g * 0.1,
            });
          }
          kang.x = lungeX;
          kang.y = lungeY;
          kang.facing = 1;
          vfx.showEmote(joohee, 'SHOCK', 1.8);
          vfx.spawnFloatingText(kang.x, kang.y - 42, 'Diệt Healer trước!', '#fda4af', 14);
        } else if (c6ClashStep === 11 && c6ClashTimer >= 9.3 && joohee && kang) {
          c6ClashStep = 12;
          const parryX = joohee.x - 12;
          const parryY = joohee.y - 24;
          for (let g = 0; g < 4; g++) {
            const frac = g / 4;
            player.afterimages.push({
              x: player.x + (parryX - player.x) * frac,
              y: player.y + (parryY - player.y) * frac,
              facing: player.facing,
              alpha: 0.78 - g * 0.14,
            });
          }
          player.x = parryX;
          player.y = parryY;
          player.angle = -Math.PI * 0.5;
          vfx.playFx('crit_hit', (player.x + kang.x) * 0.5, (player.y + kang.y) * 0.5 - 10, { scale: 1.08 });
          vfx.playFx('shield_block', player.x, player.y - 8, { scale: 1.0 });
          vfx.spawnPixelSparks(player.x, player.y - 18, '#38bdf8', 26, 1.4);
          vfx.spawnPixelSparks(kang.x, kang.y - 10, '#facc15', 20, 1.25);
          vfx.spawnFloatingText(player.x, player.y - 44, 'ĐỠ ĐÒN!!', '#7dd3fc', 17);
          sceneManager.triggerShake(12, 0.3);
          playDashStrikeSound();
          kang.x = Math.round(kangAmbushMap.width * 0.5);
          kang.y = Math.round(kangAmbushMap.height * 0.43);
          kang.facing = 1;
          vfx.showEmote(kang, 'SHOCK', 1.2);
        } else if (c6ClashStep === 12 && c6ClashTimer >= 10.5) {
          c6ClashStep = 13;
          c6AmbushStage = 'intro';
          dialogueUI.triggerDialogueByEvent('c6_ambush_postclash', {
            onClose: () => {
              if (currentScene !== 'chapter6_ambush') return;
              kangAmbushMap.moveWitnessesToCorner();
              if (kangAmbushMap.kangIntroActor) {
                kangAmbushMap.kangIntroActor.visible = false;
              }
              c6AmbushStage = 'fighting';
              c6SpectatorEmoteCd = 1.4;
              kangBoss.awaken();
              playAlertChime();
              sceneManager.triggerFlash(0.68, '239, 68, 68');
              sceneManager.triggerShake(9, 0.32);
              dialogueUI.showNotification(
                '[ NHIỆM VỤ KHẨN CẤP: HẠ GỤC KẺ ĐỊCH — KANG TAE-SHIK (RANK B) ]',
                'danger',
                4600
              );
            },
          });
        }
      } else if (hospitalReactionLock || penaltyIntroLock || corridorIgnitionLock) {
        if (currentScene === 'temple_corridor' && corridorIgnitionLock) {
          player.isMoving = false;
          updateTempleCorridorState(dt);
          allyTeam.update(dt, player, [], null, vfx, activeMap);
        }
        input.consumeInteract();
        input.consumeAttack();
        input.consumeDash();
        input.consumeDashStrike();
        input.consumeStealth();
      } else if (currentScene === 'double_dungeon' && ddIntroStage === 'entering') {
        ddIntroTimer -= dt;
        player.y -= 150 * dt;
        player.isMoving = true;
        player.walkTime += dt;
        input.consumeInteract();
        input.consumeAttack();
        input.consumeDash();
        allyTeam.update(dt, player, [], null, vfx);
        if (ddIntroTimer <= 0) {
          ddIntroStage = 'idle';
          player.isMoving = false;
          doubleDungeon.sealHallDoor();
          sceneManager.triggerShake(18, 0.45);
          playDoorSlamSound();
          vfx.spawnPixelSparks(doubleDungeon.sealedDoorPos.x - 48, doubleDungeon.doorColliderTopY - 8, '#94a3b8', 14, 1.15);
          vfx.spawnPixelSparks(doubleDungeon.sealedDoorPos.x + 48, doubleDungeon.doorColliderTopY - 8, '#94a3b8', 14, 1.15);
          dialogueUI.triggerDialogueById('dialogue_double_dungeon_door_slam', {
            onClose: () => {
              allyTeam.setMode('double_dungeon_wander');
            },
          });
        }
      } else if (currentScene === 'double_dungeon' && altarCutsceneStage === 'gathering') {
        altarGatherTimer += dt;
        player.isMoving = false;
        input.consumeInteract();
        input.consumeAttack();
        input.consumeDash();
        allyTeam.update(dt, player, [], null, vfx, doubleDungeon);
        if (allyTeam.haveAllGathered() || altarGatherTimer >= 4.5) {
          altarCutsceneStage = 'idle';
          vfx.showEmote(player, 'THINK', 2.0);
          for (const u of allyTeam.getAllActiveUnits()) {
            vfx.showEmote(u, 'THINK', 2.2);
          }
          dialogueUI.triggerDialogueById('dialogue_double_dungeon_003', { rules: THREE_RULES });
          dialogueUI.triggerDialogueById('dialogue_double_dungeon_confused_001');
          dialogueUI.triggerDialogueById('dialogue_double_dungeon_confused_002', {
            onClose: () => {
              doubleDungeon.bossSmiling = true;
              doubleDungeon.statuesAwakened = true;
              doubleDungeon.wakeTime = performance.now() / 1000;
              for (const st of doubleDungeon.subStatues) {
                vfx.spawnPixelSparks(st.x, st.y, '#94a3b8', 10, 1.0);
              }
              allyTeam.showAlertExclamation('fighter', 3.4);
              sceneManager.triggerFlash(0.65, '239, 68, 68');
              sceneManager.triggerShake(14, 0.55);
              altarEyeFlare = 1;
              playAwakeningRoar();
              dialogueUI.triggerDialogueById('dialogue_double_dungeon_statue_moves', {
                onClose: () => {
                  altarEyeFlare = 0;
                  questManager.completeActiveQuest(true); // -> quest_double_dungeon_survive
                  boss.start(allyTeam, vfx);
                },
              });
            },
          });
        }
      } else if (currentScene === 'double_dungeon' && ddEscapeStage !== 'idle' && ddEscapeStage !== 'waiting_dialogue') {
        ddEscapeTimer += dt;
        input.consumeInteract();
        input.consumeAttack();
        input.consumeDash();
        input.consumeDashStrike();

        if (ddEscapeStage === 'retreat_to_altar') {
          const tx = doubleDungeon.altarCenter.x;
          const ty = doubleDungeon.altarCenter.y + 18;
          const dx = tx - player.x;
          const dy = ty - player.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 14) {
            const step = Math.min(dist, 215 * dt);
            player.x += (dx / dist) * step;
            player.y += (dy / dist) * step;
            if (Math.abs(dx) > 2) player.facing = dx >= 0 ? 1 : -1;
            player.isMoving = true;
            player.walkTime += dt;
          } else {
            player.isMoving = false;
          }
          allyTeam.update(dt, player, [], doubleDungeon.sealedDoorPos, vfx, doubleDungeon);
          if (boss.active) {
            boss.update(dt, player, bossCallbacks, allyTeam, vfx);
          }

          if ((dist <= 16 && allyTeam.haveCoreReachedAltar()) || ddEscapeTimer >= 2.8) {
            player.x = tx;
            player.y = ty;
            player.isMoving = false;
            camera.snapTo(player, doubleDungeon.width, doubleDungeon.height);
            allyTeam.placeAtAltarEscapeFormation(doubleDungeon.altarCenter);

            doubleDungeon.unsealHallDoor();
            doubleDungeon.altarFlamesLit = 4;
            playDoorSlamSound();
            sceneManager.triggerShake(9, 0.35);
            ddEscapeStage = 'waiting_dialogue';

            const kim = allyTeam.allies.find((a) => a.role === 'fighter');
            vfx.showEmote(kim, 'SHOCK', 1.8);
            sceneManager.scheduleDelay(0.65, () => vfx.showEmote(kim, 'SWEAT', 1.8));
            dialogueUI.triggerDialogueById('dialogue_dd_p3_kim_flee', {
              onClose: () => {
                ddEscapeStage = 'kim_flee';
                ddEscapeTimer = 0;
                allyTeam.startKimEscape(doubleDungeon.sealedDoorPos);
              },
            });
          }
        } else {
          player.isMoving = false;
          allyTeam.update(dt, player, [], doubleDungeon.sealedDoorPos, vfx, doubleDungeon);
          if (boss.active) {
            boss.update(dt, player, bossCallbacks, allyTeam, vfx);
          }

          if (ddEscapeStage === 'kim_flee' && (allyTeam.hasKimEscaped() || ddEscapeTimer >= 3.2)) {
            doubleDungeon.altarFlamesLit = 3;
            vfx.spawnPixelSparks(doubleDungeon.altarCenter.x + 42, doubleDungeon.altarCenter.y + 24, '#38bdf8', 14, 1.0);
            ddEscapeStage = 'waiting_dialogue';
            const [song, , joohee] = allyTeam.allies;
            vfx.showEmote(joohee, 'SWEAT', 2.4);
            vfx.showEmote(song, 'SHOCK', 2.2);
            vfx.showEmote(player, 'CALM', 2.4);
            dialogueUI.triggerDialogueById('dialogue_dd_p3_joohee_cry');
            dialogueUI.triggerDialogueById('dialogue_dd_p3_song_guard');
            dialogueUI.triggerDialogueById('dialogue_dd_p3_jinwoo_resolve', {
              onClose: () => {
                ddEscapeStage = 'duo_flee';
                ddEscapeTimer = 0;
                allyTeam.startSongCarryJooHee(doubleDungeon.sealedDoorPos);
              },
            });
          } else if (ddEscapeStage === 'duo_flee' && (allyTeam.haveDuoEscaped() || ddEscapeTimer >= 4.2)) {
            doubleDungeon.altarFlamesLit = 1;
            vfx.spawnPixelSparks(doubleDungeon.altarCenter.x - 42, doubleDungeon.altarCenter.y - 24, '#38bdf8', 16, 1.0);
            doubleDungeon.sealHallDoor();
            playDoorSlamSound();
            sceneManager.triggerShake(18, 0.45);
            vfx.spawnPixelSparks(doubleDungeon.sealedDoorPos.x - 44, doubleDungeon.doorColliderTopY - 8, '#94a3b8', 14, 1.15);
            vfx.spawnPixelSparks(doubleDungeon.sealedDoorPos.x + 44, doubleDungeon.doorColliderTopY - 8, '#94a3b8', 14, 1.15);
            recordCartenonSurvivors(['song_chiyul', 'lee_joohee', 'kim_sangshik']);
            dialogueUI.showNotification(
              '[ Song Chi-Yul, Lee Joo-Hee và Kim Sang-Shik đã thoát khỏi Đền Cartenon an toàn! ]',
              'success',
              3500
            );
            ddEscapeStage = 'idle';
            boss.resumePhase3FinalStand(bossCallbacks);
          }
        }
      } else if (currentScene === 'chapter5_interrogation') {
        input.consumeInteract();
        input.consumeAttack();
        input.consumeDash();
        input.consumeDashStrike();
        player.isMoving = false;
        const jinhoActor = c5InterrogationActors.find((a) => a.role === 'jinho');
        const inspectors = c5InterrogationActors.filter((a) => a.role === 'inspector');

        if (c5InterrogationStage === 'inspectors_enter') {
          let allArrived = true;
          for (const ins of inspectors) {
            const dx = ins.targetX - ins.x;
            const dy = ins.targetY - ins.y;
            const d = Math.hypot(dx, dy);
            if (d > 4) {
              allArrived = false;
              const step = Math.min(d, 155 * dt);
              ins.x += (dx / d) * step;
              ins.y += (dy / d) * step;
              ins.walkTime += dt;
              ins.moving = true;
            } else {
              ins.x = ins.targetX;
              ins.y = ins.targetY;
              ins.moving = false;
            }
          }
          if (allArrived) {
            c5InterrogationStage = 'dialogue';
            if (inspectors[0]) vfx.showEmote(inspectors[0], 'SHOCK', 1.8);
            dialogueUI.triggerDialogueById('dialogue_c5_inspector_001');
            dialogueUI.triggerDialogueById('dialogue_c5_inspector_002', {
              onClose: () => {
                if (jinhoActor) vfx.showEmote(jinhoActor, 'SWEAT', 2.0);
              },
            });
            dialogueUI.triggerDialogueById('dialogue_c5_inspector_003', {
              onClose: () => {
                c5InterrogationStage = 'inspectors_leave';
                for (const ins of inspectors) {
                  ins.targetY = c4GateMap.height + 36;
                  ins.moving = true;
                }
              },
            });
          }
        } else if (c5InterrogationStage === 'inspectors_leave') {
          let allGone = true;
          for (const ins of inspectors) {
            const dy = ins.targetY - ins.y;
            if (dy > 4) {
              allGone = false;
              ins.y += Math.min(dy, 175 * dt);
              ins.walkTime += dt;
              ins.moving = true;
            } else {
              ins.visible = false;
              ins.moving = false;
            }
          }
          if (allGone) {
            c5InterrogationStage = 'jinho_invite';
            player.facing = 1;
            if (jinhoActor) {
              jinhoActor.facing = -1;
              vfx.showEmote(jinhoActor, 'SWEAT', 1.6);
            }
            dialogueUI.triggerDialogueById('dialogue_c5_inspector_004', {
              onClose: () => {
                c5InterrogationStage = 'idle';
                enterChapter5Cafe();
              },
            });
          }
        }
      } else if (currentScene === 'chapter5_cafe' && c5SeatStage !== 'idle') {
        input.clearQueued();
        if (c5SeatStage === 'walking_to_seat') {
          if (seoulCafeMap.moveToChair(player, dt, false)) {
            player.isMoving = false;
            player.isSitting = true;
            player.facing = seoulCafeMap.seatPos.facing;
            player.angle = 0;
            c5SeatStage = 'seated';
            vfx.showEmote(seoulCafeMap.jinhoNpc, 'CALM', 2.0);
            dialogueUI.triggerDialogueById('dialogue_c5_cafe_jinho_001');
            dialogueUI.triggerDialogueById('dialogue_c5_cafe_jinho_002', {
              onClose: () => vfx.showEmote(player, 'SHOCK', 2.2),
            });
            dialogueUI.triggerDialogueById('dialogue_c5_cafe_jinho_003', {
              onClose: () => vfx.showEmote(player, 'CALM', 2.4),
            });
            dialogueUI.triggerDialogueById('dialogue_c5_cafe_jinho_004');
            dialogueUI.triggerDialogueById('dialogue_c5_cafe_jinho_005', {
              onClose: () => {
                c5SeatStage = 'standing_up';
                player.isSitting = false;
              },
            });
          }
        } else if (c5SeatStage === 'standing_up') {
          if (seoulCafeMap.moveToChair(player, dt, true)) {
            player.isMoving = false;
            c5SeatStage = 'idle';
            if (!c5MeetingDone) {
              c5MeetingDone = true;
              questManager.completeObjective('obj_c5_cafe_meet');
              inventory.addItem('item_demon_castle_key', 1);
              hud.setInventoryAlert(true);
              playAlertChime();
              vfx.spawnPixelSparks(player.x, player.y - 16, '#f43f5e', 16, 1.25);
              dialogueUI.showNotification(
                '[ PHẦN THƯỞNG NHÂN ĐÔI: CHÌA KHÓA HẠNG S: LÂU ĐÀI QUỶ ] (Mở Túi đồ [I] để dùng)',
                'important',
                5000,
                './assets/sprites/demon_castle_key.png?v=16'
              );
              dialogueUI.triggerDialogueById('dialogue_c5_system_key_001');
              dialogueUI.triggerDialogueById('dialogue_c5_system_key_002');
            }
          }
        } else {
          player.isMoving = false;
        }
      } else if (currentScene === 'portal_plaza') {
        if (portalReadyToEnter && input.consumeInteract()) {
          enterPrologueCave();
        }
      } else if (currentScene !== 'street_plaza' && !player.isExercising && hitStopTimer <= 0) {
        const prevDashTimer = player.dashTimer;
        player.update(dt, input, activeMap, camera, vfx);
        if (player.dashTimer > prevDashTimer) {
          hud.triggerSkillCast('dodge');
        }

        if (playerWaterSplashCd > 0) playerWaterSplashCd -= dt;
        if (player.isMoving && playerWaterSplashCd <= 0) {
          if (activeMap.isNearWaterSplash?.(player.x, player.y)) {
            playerWaterSplashCd = 0.25;
            vfx.spawnWaterSplash(player.x, player.y + 8, 3);
          } else if (activeMap.isInSunsetPuddle?.(player.x, player.y)) {
            playerWaterSplashCd = 0.24;
            vfx.spawnSunsetWaterRipple(player.x, player.y + 10);
            playSoundTone('sine', 340, 170, 0.06, 0.05);
          }
        }

        const potionId = input.consumeUsePotion();
        if (potionId) useItem(potionId);

        const c4Targets =
          currentScene === 'chapter4_tunnel'
            ? c4TunnelEnemies
            : currentScene === 'chapter4_boss_room' && c4BossPhase === 'fight_boss'
              ? [...(spiderBoss.active && !spiderBoss.dissolving ? [spiderBoss] : []), ...c4BossRoomMinions]
              : currentScene === 'chapter4_boss_room' && c4BossPhase === 'pvp'
                ? c4PvpEnemies
                : [];

        const hapjeongTargets =
          currentScene === 'hapjeong_zone1'
            ? hapjeongEnemies.zone1
            : currentScene === 'hapjeong_zone2'
              ? hapjeongEnemies.zone2
              : currentScene === 'hapjeong_boss_room' && kasakaBoss.active && !kasakaBoss.dissolving
                ? [kasakaBoss]
                : [];

        const activeSkillTargets =
          currentScene === 'chapter7' ? chapter7.targets :
          currentScene === 'chapter8' ? chapter8.targets :
          currentScene === 'prologue_cave'
            ? prologueCave.enemies
            : currentScene === 'desert_penalty'
              ? penaltyMap.getTargetableEnemies()
              : currentScene === 'chapter5_demon_castle' &&
                  cerberusBoss.active &&
                  !cerberusBoss.isDead &&
                  !cerberusBoss.dissolving &&
                  cerberusBoss.hp > 0
                ? [cerberusBoss]
                : currentScene === 'chapter6_fork'
                  ? dRankForkMap.enemies
                  : currentScene === 'chapter6_ambush' &&
                      kangBoss.active &&
                      !kangBoss.isDead &&
                      !kangBoss.dissolving &&
                      kangBoss.hp > 0
                    ? [kangBoss]
                    : currentScene.startsWith('chapter4_')
                      ? c4Targets
                      : hapjeongTargets;

        if (input.consumeStealth()) {
          const stRes = player.activateStealth(vfx);
          if (stRes.status === 'ok') {
            hud.triggerSkillCast('stealth');
            playSoundTone('sine', 420, 680, 0.08, 0.14);
          } else if (stRes.status === 'no_mp') {
            dialogueUI.showNotificationById('system_insufficient_mp', 2500);
          }
        }

        if (!(currentScene === 'chapter8' && chapter8.isHandlingAriseRitual()) && input.consumeArise()) {
          const arRes = player.activateArise(vfx);
          if (arRes.status === 'ok') {
            hud.triggerSkillCast('arise');
            shadowArmy.summonBattle(player, vfx, player.ariseDurationMax || 20);
            sceneManager.triggerShake(7.5, 0.22);
            sceneManager.triggerFlash(0.32, '139, 92, 246');
            playSoundTone('sawtooth', 160, 85, 0.18, 0.2);
          } else if (arRes.status === 'no_mp') {
            dialogueUI.showNotificationById('system_insufficient_mp', 2500);
          }
        }

        if (input.consumeHeavySlash()) {
          const hsRes = player.performHeavySlash(activeSkillTargets, vfx, activeMap);
          if (hsRes.status === 'ok') {
            hud.triggerSkillCast('heavy_slash');
          }
          if (hsRes.status === 'no_mp') {
            dialogueUI.showNotificationById('system_insufficient_mp', 2500);
          } else if (hsRes.hits > 0) {
            hitStopTimer = hsRes.hitStop || 0.05;
            sceneManager.triggerShake(6, 0.16);
          }
        }

        if (input.consumeDashStrike()) {
          const dsRes = player.startDashStrike(activeSkillTargets, vfx);
          if (dsRes.status === 'ok') {
            hud.triggerSkillCast('dash_strike');
            playDashStrikeSound();
          } else if (dsRes.status === 'no_mp') {
            dialogueUI.showNotificationById('system_insufficient_mp', 2500);
          }
        }

        if (player.isDashStriking) {
          const dsImpact = player.updateDashStrike(dt, activeSkillTargets, activeMap, vfx);
          if (dsImpact?.impacted) {
            sceneManager.triggerShake(dsImpact.hits > 0 ? 7.5 : 4.5, 0.18);
            if (dsImpact.hitStop > 0) {
              hitStopTimer = dsImpact.hitStop;
            }
          }
        }

        if (currentScene === 'chapter7') {
          chapter7.tick(dt);
        } else if (currentScene === 'chapter8') {
          chapter8.tick(dt);
        } else if (currentScene === 'prologue_cave') {
          if (input.consumeAttack(true) && player.performWeakAttack(prologueCave.enemies, vfx)) {
            hud.triggerSkillCast('attack');
          }
          prologueCave.updateEnemies(dt, player, vfx, allyTeam.allies, {
            onDeath: () => grantDungeonRewards(goblinRewards, player, inventory),
            onPlayerHit: () => {
              sceneManager.triggerShake(5.5, 0.16);
            },
          });
          allyTeam.update(dt, player, prologueCave.enemies, null, vfx, activeMap, {
            onHealerCare: () => {
              dialogueUI.showNotification(
                'Lee Joo-Hee: "Anh Jin-Woo, anh lại bị thương nữa rồi! Để em chữa cho..."',
                'success',
                3400
              );
            },
          });
        } else if (currentScene === 'temple_corridor') {
          if (templeCorridor.ignitionStage === 'dark' && player.y < templeCorridor.height * 0.74) {
            corridorIgnitionLock = true;
            input.clearQueued();
            player.isMoving = false;
            templeCorridor.startDominoIgnition();
          }
          updateTempleCorridorState(dt);
          allyTeam.update(dt, player, [], null, vfx, activeMap);
        } else if (currentScene === 'desert_penalty') {
          if (input.consumeAttack(true) && player.performWeakAttack(penaltyMap.getTargetableEnemies(), vfx)) {
            hud.triggerSkillCast('attack');
          }
          penaltyMap.update(dt, player, vfx, () => {
            sceneManager.triggerShake(10, 0.5);
            dialogueUI.showNotification(
              '[CẢNH BÁO] Cơn thịnh nộ bão cát! Sâu Sa Mạc tăng tốc!',
              'danger',
              3800
            );
          });
          if (penaltyClockEl) {
            const s = Math.ceil(penaltyMap.survivalTimeLeft);
            const mm = String(Math.floor(s / 60)).padStart(2, '0');
            const ss = String(s % 60).padStart(2, '0');
            penaltyClockEl.textContent = `${mm}:${ss}`;
          }
          if (player.hp <= 0) {
            isModalPaused = true;
            syncHudVisibility();
            penaltyGameOverEl?.classList.remove('hidden');
          } else if (penaltyMap.survivalTimeLeft <= 0) {
            finishPenaltySuccess();
          }
        } else if (currentScene === 'hapjeong_zone1' || currentScene === 'hapjeong_zone2') {
          if (input.consumeAttack(true) && player.attackCooldown <= 0) {
            hud.triggerSkillCast('attack');
            const atkRes = player.performComboAttack(hapjeongTargets, vfx, activeMap);
            if (atkRes.hits > 0) {
              hitStopTimer = Math.max(hitStopTimer,atkRes.hitStop);
              if (atkRes.critHit) sceneManager.triggerShake(4.5, 0.12);
            }
          }
          const list = currentScene === 'hapjeong_zone1' ? hapjeongEnemies.zone1 : hapjeongEnemies.zone2;
          for (const e of list) {
            e.update(dt, player, activeMap, vfx, {
              onDeath: (deadWolf) => awardPlayerExp(deadWolf.expReward),
              onPlayerHit: (attacker) => sceneManager.triggerShake(attacker.isAlpha ? 9 : 5, 0.2),
            });
          }
          // Soft separation among alive Lycans
          const alive = list.filter((e) => !e.dead);
          for (let i = 0; i < alive.length; i++) {
            for (let j = i + 1; j < alive.length; j++) {
              const dx = alive[j].x - alive[i].x;
              const dy = alive[j].y - alive[i].y;
              const d = Math.hypot(dx, dy);
              const minD = alive[i].radius + alive[j].radius + 10;
              if (d > 0.01 && d < minD) {
                const push = (minD - d) * 0.45;
                alive[i].x -= (dx / d) * push;
                alive[i].y -= (dy / d) * push;
                alive[j].x += (dx / d) * push;
                alive[j].y += (dy / d) * push;
                activeMap.resolveCollision(alive[i]);
                activeMap.resolveCollision(alive[j]);
              }
            }
          }
          if (currentScene === 'hapjeong_zone1' && !hapjeongZone1Cleared && alive.length === 0) {
            hapjeongZone1Cleared = true;
            questManager.completeObjective('obj_hapjeong_zone1');
            dialogueUI.showNotification(
              '[Sảnh soát vé đã sạch bóng quái vật!] Tiến vào hầm dẫn xuống Sân ga (Zone 2).',
              'success',
              3600
            );
          }
          if (currentScene === 'hapjeong_zone2' && !hapjeongAlphaDefeated) {
            const alpha = list.find((e) => e.isAlpha);
            if (alpha && alpha.dead) {
              hapjeongAlphaDefeated = true;
              questManager.completeObjective('obj_hapjeong_alpha');
              dialogueUI.showNotification(
                '[Đã hạ Sói Răng Thép Đầu Đàn!] Cổng vào Phòng Boss (Zone 3) đã mở!',
                'success',
                4000
              );
            }
          }
          if (player.hp <= 0) {
            triggerHapjeongDefeat();
          }
        } else if (currentScene === 'hapjeong_boss_room') {
          if (input.consumeAttack(true) && player.attackCooldown <= 0) {
            hud.triggerSkillCast('attack');
            const atkRes = player.performComboAttack(hapjeongTargets, vfx, activeMap);
            if (atkRes.hits > 0) {
              hitStopTimer = Math.max(hitStopTimer,atkRes.hitStop);
              if (atkRes.critHit) sceneManager.triggerShake(5, 0.14);
            }
          }
          if (kasakaBoss.active) {
            kasakaBoss.update(dt, player, vfx, {
              onShake: (mag, dur) => sceneManager.triggerShake(mag, dur),
              onVictory: () => {
                questManager.completeObjective('obj_hapjeong_kasaka');
                vfx.playQuestComplete();
                awardPlayerExp(300);
                grantDungeonRewards(kasakaBossData.rewards, player, inventory);
                const venomFangDef = gameData.items?.find((it) => it.id === 'item_kasaka_venom_fang');
                const dropSpriteUrl = venomFangDef?.icon || './assets/sprites/kasaka_venom_fang.png?v=8';
                droppedItems.push(
                  new DroppedItem(kasakaBoss.x, kasakaBoss.y, venomFangDef, dropSpriteUrl, {
                    bounds: { minX: 340, maxX: 1036, minY: 330, maxY: 610 },
                    onCollected: (drop) => {
                      const def = drop.itemDef;
                      inventory.addItem(def?.id || 'item_kasaka_venom_fang', 1);
                      playLootPickupSound();
                      vfx.spawnVenomHitParticles(player.x, player.y - 12, 16);
                      dialogueUI.showNotification(
                        `[ ĐÃ NHẬN VẬT PHẨM: ${def?.name_vi || 'Nanh Độc Kasaka'} (Hạng ${def?.rank || 'C'}) ]`,
                        'success',
                        5200,
                        dropSpriteUrl
                      );
                      if (panels.activePanel === 'inventory') {
                        panels.renderInventory();
                      }
                    },
                  })
                );
                playAlertChime();
                dialogueUI.showNotification(
                  '[CHIẾN THẮNG!] Boss Kasaka đã đánh rơi Nanh Độc Kasaka trên sàn đấu!',
                  'important',
                  4200
                );
                dialogueUI.triggerDialogueById('dialogue_hapjeong_victory');
              },
            });
          }
          for (let i = droppedItems.length - 1; i >= 0; i--) {
            droppedItems[i].update(dt, vfx);
            if (droppedItems[i].collected) {
              droppedItems.splice(i, 1);
            }
          }
          if (player.hp <= 0) {
            triggerHapjeongDefeat();
          }
        } else if (currentScene === 'chapter4_gate') {
          c4RaidTeam.update(dt, player, [], c4GateMap, vfx);
          const hwangNpc = c4RaidTeam.getMember('hwang');
          const jinhoNpc = c4RaidTeam.getMember('jinho');
          if (!c4GateMeetingDone && hwangNpc && Math.hypot(player.x - hwangNpc.x, player.y - hwangNpc.y) <= 185) {
            c4GateMeetingDone = true;
            questManager.completeObjective('obj_c4_gate');
            dialogueUI.triggerDialogueById('dialogue_c4_gate_greet_1', {
              onClose: () => {
                vfx.showEmote(hwangNpc, 'CALM', 2.4);
                dialogueUI.triggerDialogueById('dialogue_c4_gate_hwang_scorn', {
                  onClose: () => {
                    vfx.showEmote(jinhoNpc, 'SWEAT', 2.4);
                    dialogueUI.triggerDialogueById('dialogue_c4_gate_jinho_sweat', {
                      onClose: () => {
                        dialogueUI.triggerDialogueById('dialogue_c4_gate_hwang_order', {
                          onClose: () => {
                            dialogueUI.showNotification(
                              'Cả đội đã tập kết! Tiến vào Cổng Hầm Ngục Cấp C phía trên [E].',
                              'success',
                              3600
                            );
                          },
                        });
                      },
                    });
                  },
                });
              },
            });
          }
        } else if (currentScene === 'chapter4_tunnel') {
          if (input.consumeAttack(true) && player.attackCooldown <= 0) {
            hud.triggerSkillCast('attack');
            const atkRes = player.performComboAttack(c4TunnelEnemies, vfx, activeMap);
            if (atkRes.hits > 0) {
              hitStopTimer = Math.max(hitStopTimer,atkRes.hitStop);
              if (atkRes.critHit) sceneManager.triggerShake(4.5, 0.12);
            }
          }
          c4RaidTeam.update(dt, player, c4TunnelEnemies, c4TunnelMap, vfx);
          for (const e of c4TunnelEnemies) {
            e.update(dt, player, c4TunnelMap, vfx, {
              onDeath: onSpiderDeath,
              onPlayerHit: () => sceneManager.triggerShake(5, 0.18),
            });
          }
          const aliveSpiders = c4TunnelEnemies.filter((e) => !e.dead);
          if (!c4TunnelCleared && aliveSpiders.length === 0) {
            c4TunnelCleared = true;
            questManager.completeObjective('obj_c4_tunnel');
            dialogueUI.triggerDialogueById('dialogue_c4_tunnel_cleared');
          }
          if (player.hp <= 0) {
            triggerChapter4Defeat();
          }
        } else if (currentScene === 'chapter4_boss_room') {
          c4RaidTeam.update(dt, player, [], c4BossRoomMap, vfx);
          if (c4BossPhase === 'fight_boss' || c4BossPhase === 'pvp') {
            if (input.consumeAttack(true) && player.attackCooldown <= 0) {
              hud.triggerSkillCast('attack');
              const atkRes = player.performComboAttack(c4Targets, vfx, activeMap);
              if (atkRes.hits > 0) {
                hitStopTimer = Math.max(hitStopTimer,atkRes.hitStop);
                if (atkRes.critHit) sceneManager.triggerShake(5.5, 0.14);
              }
            }
          } else {
            input.consumeAttack();
          }

          if (c4BossPhase === 'fight_boss') {
            for (const m of c4BossRoomMinions) {
              m.update(dt, player, c4BossRoomMap, vfx, {
                onDeath: onSpiderDeath,
                onPlayerHit: () => sceneManager.triggerShake(4.5, 0.16),
              });
            }
            spiderBoss.update(dt, player, c4BossRoomMap, vfx, sceneManager, {
              onPlayerHit: () => sceneManager.triggerShake(9, 0.24),
              onSummonSpiders: () => {
                c4BossRoomMinions.push(
                  createCrystalTunnelSpiders(c4BossRoomMap)[0],
                  createCrystalTunnelSpiders(c4BossRoomMap)[1],
                  createCrystalTunnelSpiders(c4BossRoomMap)[5]
                );
                // Re-anchor summoned spiderlings around the arena center safely
                const spots = [
                  [0.34, 0.34],
                  [0.66, 0.34],
                  [0.50, 0.25],
                ];
                c4BossRoomMinions.slice(-3).forEach((sp, idx) => {
                  sp.x = Math.round(c4BossRoomMap.width * spots[idx][0]);
                  sp.y = Math.round(c4BossRoomMap.height * spots[idx][1]);
                  vfx.playFx('plasma_explosion', sp.x, sp.y, { scale: 0.72 });
                });
              },
              onDeath: () => {
                c4BossRoomMinions = [];
                questManager.completeObjective('obj_c4_boss');
                awardPlayerExp(spiderBoss.expReward);
                grantDungeonRewards(spiderBossData.rewards, player, inventory);
                c4BossPhase = 'false_ranker';
                const jinhoNpc = c4RaidTeam.getMember('jinho');
                const hwangNpc = c4RaidTeam.getMember('hwang');
                vfx.showEmote(jinhoNpc, 'SHOCK', 1.2);
                sceneManager.scheduleDelay(0.6, () => {
                  vfx.showEmote(jinhoNpc, 'THINK', 4.5);
                  dialogueUI.triggerDialogueById('dialogue_c4_jinho_false_ranker', {
                    onClose: () => {
                      c4BossPhase = 'hwang_return';
                      // BOMB #2: Hwang blasts open the collapsed stones to finish off any survivor
                      triggerBombExplosion(Math.round(c4BossRoomMap.width * 0.5), Math.round(c4BossRoomMap.height * 0.77));
                      c4BossRoomMap.setEntranceBlocked(false);
                      c4RaidTeam.setMode('hwang_return_enter', c4BossRoomMap.width, c4BossRoomMap.height);
                      sceneManager.scheduleDelay(1.05, () => {
                        c4RaidTeam.triggerRecoilAllHwang(vfx);
                        sceneManager.triggerShake(8, 0.25);
                        dialogueUI.triggerDialogueById('dialogue_c4_hwang_return_shock', {
                          onClose: () => {
                            vfx.showEmote(hwangNpc, 'ANGRY', 3.0);
                            dialogueUI.triggerDialogueById('dialogue_c4_hwang_kill_intent', {
                              onClose: () => {
                                sceneManager.triggerFlash(0.85, '239, 68, 68');
                                sceneManager.setRedTint(0.2);
                                playAlertChime();
                                dialogueUI.showNotification(
                                  '[ NHIỆM VỤ KHẨN CẤP: HẠ GỤC KẺ ĐỊCH ]',
                                  'danger',
                                  5000
                                );
                                dialogueUI.triggerDialogueById('dialogue_c4_emergency_alert', {
                                  onClose: () => {
                                    c4PvpEnemies = createHwangPvpSquad(c4RaidTeam);
                                    c4RaidTeam.setMode('jinho_safe_corner', c4BossRoomMap.width, c4BossRoomMap.height);
                                    c4BossPhase = 'pvp';
                                  },
                                });
                              },
                            });
                          },
                        });
                      });
                    },
                  });
                });
              },
            });
          } else if (c4BossPhase === 'pvp') {
            for (const e of c4PvpEnemies) {
              e.update(dt, player, c4BossRoomMap, vfx, {
                onDeath: (d) => awardPlayerExp(d.expReward),
                onPlayerHit: () => sceneManager.triggerShake(7.5, 0.22),
              });
            }
            const alivePvp = c4PvpEnemies.filter((e) => !e.dead);
            if (!c4EmergencyDone && alivePvp.length === 0) {
              c4EmergencyDone = true;
              c4BossPhase = 'victory';
              sceneManager.setRedTint(0);
              questManager.completeObjective('obj_c4_emergency');
              vfx.playQuestComplete();
              playAlertChime();
              dialogueUI.showNotification('[ HOÀN THÀNH NHIỆM VỤ KHẨN CẤP ]', 'success', 4600);
              c4RaidTeam.setMode('jinho_celebrate', c4BossRoomMap.width, c4BossRoomMap.height);
              const jinhoNpc = c4RaidTeam.getMember('jinho');
              if (jinhoNpc) {
                vfx.showEmote(jinhoNpc, 'CELEBRATE', 3.2);
                vfx.spawnCelebrationSparkles(jinhoNpc.x, jinhoNpc.y - 16, 10);
              }
              dialogueUI.triggerDialogueById('dialogue_c4_jinho_bigbro');
            }
          }

          if (player.hp <= 0) {
            triggerChapter4Defeat();
          }
        } else if (currentScene === 'chapter5_demon_castle' && c5CerberusIntroLock) {
          input.consumeInteract();
          input.consumeAttack();
          input.consumeDash();
          input.consumeDashStrike();
          input.consumeHeavySlash();
          player.isMoving = false;
          if (cerberusBoss.active) {
            cerberusBoss.update(dt, player, demonCastleMap, vfx, {
              onCameraShake: (mag, dur) => sceneManager.triggerShake(mag, dur),
              onLanded: () => {
                playAwakeningRoar();
                sceneManager.triggerShake(16, 0.48);
                sceneManager.triggerFlash(0.45, '239, 68, 68');
                sceneManager.scheduleDelay(0.24, () => {
                  dialogueUI.showNotification(
                    '[ CẢNH BÁO: KẺ ĐỊCH VƯỢT XA CẤP ĐỘ HIỆN TẠI! ]',
                    'danger',
                    4200
                  );
                  dialogueUI.triggerDialogueById('dialogue_c5_cerberus_alert', {
                    onClose: () => {
                      c5CerberusIntroLock = false;
                      cerberusBoss.beginCombat();
                    },
                  });
                });
              },
            });
          }
        } else if (currentScene === 'chapter5_demon_castle') {
          if (input.consumeAttack(true) && player.attackCooldown <= 0) {
            hud.triggerSkillCast('attack');
            const targets =
              cerberusBoss.active && !cerberusBoss.isDead && !cerberusBoss.dissolving && cerberusBoss.hp > 0
                ? [cerberusBoss]
                : [];
            const atkRes = player.performComboAttack(targets, vfx, demonCastleMap);
            if (atkRes.hits > 0) {
              hitStopTimer = Math.max(hitStopTimer,atkRes.hitStop);
              if (atkRes.critHit) sceneManager.triggerShake(4.8, 0.14);
            }
          }

          if (!c5CerberusAwakened && player.y < demonCastleMap.height * 0.72) {
            c5CerberusAwakened = true;
            c5CerberusIntroLock = true;
            input.clearQueued();
            player.isMoving = false;
            sceneManager.triggerShake(10, 0.35);
            cerberusBoss.awaken();
          }

          if (cerberusBoss.active) {
            cerberusBoss.update(dt, player, demonCastleMap, vfx, {
              onPlayerHit: () => sceneManager.triggerShake(8.5, 0.2),
              onCameraShake: (mag, dur) => sceneManager.triggerShake(mag, dur),
              onDefeated: (bx, by) => {
                vfx.playQuestComplete();
                questManager.completeObjective('obj_c5_defeat_cerberus');
                awardPlayerExp(1100);
                grantDungeonRewards(cerberusBossData.rewards, player, inventory);
                inventory.addItem('item_demon_castle_entry_key', 1);

                const necklaceDef = gameData.items?.find((it) => it.id === 'item_gatekeeper_necklace');
                const dropSpriteUrl = necklaceDef?.icon || './assets/sprites/gatekeeper_necklace.png?v=17';
                droppedItems.push(
                  new DroppedItem(bx, by, necklaceDef, dropSpriteUrl, {
                    bounds: { minX: 280, maxX: 1080, minY: 290, maxY: 600 },
                    onCollected: (drop) => {
                      const def = drop.itemDef;
                      inventory.addItem(def?.id || 'item_gatekeeper_necklace', 1);
                      c5NecklaceLooted = true;
                      hud.setInventoryAlert(true);
                      playLootPickupSound();
                      vfx.spawnPixelSparks(player.x, player.y - 16, '#fb923c', 18, 1.3);
                      dialogueUI.showNotification(
                        `[ ĐÃ NHẬN VẬT PHẨM: ${def?.name_vi || 'Vòng Cổ Người Gác Cổng Địa Ngục'} (Hạng A) ] — Mở Kho đồ [I] để trang bị!`,
                        'success',
                        5400,
                        dropSpriteUrl
                      );
                      if (panels.activePanel === 'inventory') {
                        panels.renderInventory();
                      }
                    },
                  })
                );

                playAlertChime();
                dialogueUI.showNotification(
                  '[CHIẾN THẮNG!] Cerberus đã đánh rơi Vòng Cổ Người Gác Cổng Địa Ngục trên sàn!',
                  'important',
                  4800
                );
                dialogueUI.triggerDialogueById('dialogue_c5_cerberus_defeated');
              },
            });
          }

          for (let i = droppedItems.length - 1; i >= 0; i--) {
            droppedItems[i].update(dt, vfx);
            if (droppedItems[i].collected) {
              droppedItems.splice(i, 1);
            }
          }

          if (player.hp <= 0) {
            triggerChapter5Defeat();
          }
        } else if (currentScene === 'chapter6_fork') {
          if (input.consumeAttack(true) && player.attackCooldown <= 0) {
            hud.triggerSkillCast('attack');
            const atkRes = player.performComboAttack(dRankForkMap.enemies, vfx, dRankForkMap);
            if (atkRes.hits > 0) {
              hitStopTimer = Math.max(hitStopTimer,atkRes.hitStop);
              if (atkRes.critHit) sceneManager.triggerShake(4.2, 0.12);
            }
          }

          dRankForkMap.updateEnemies(dt, player, vfx, [], {
            onPlayerHit: () => sceneManager.triggerShake(5.2, 0.16),
          });

          if (c6ForkSplitStage === 'three_way_active' && dRankForkMap.allGoblinsCleared()) {
            c6ForkSplitStage = 'waiting_scream';
            c6ForkScreamDelay = 0.55;
            questManager.completeObjective('obj_c6_fork_goblins');
          } else if (c6ForkSplitStage === 'waiting_scream') {
            c6ForkScreamDelay -= dt;
            if (c6ForkScreamDelay <= 0) {
              c6ForkSplitStage = 'scream_done';
              sceneManager.triggerShake(10, 0.38);
              sceneManager.triggerFlash(0.45, '239, 68, 68');
              playAlertChime();
              const joohee = dRankForkMap.getAlly('joohee');
              const song = dRankForkMap.getAlly('song');
              if (joohee) vfx.showEmote(joohee, 'SHOCK', 2.6);
              if (song) vfx.showEmote(song, 'SHOCK', 2.6);
              vfx.showEmote(player, 'SHOCK', 2.4);
              dialogueUI.triggerDialogueByEvent('c6_fork_scream', {
                onClose: () => {
                  dialogueUI.showNotification(
                    'Chạy gấp tới nhánh hang trên-trái và nhấn [E] để kiểm tra!',
                    'danger',
                    4500
                  );
                },
              });
            }
          }
        } else if (currentScene === 'chapter6_ambush') {
          if (c6AmbushStage === 'fighting') {
            c6SpectatorEmoteCd -= dt;
            if (c6SpectatorEmoteCd <= 0) {
              c6SpectatorEmoteCd = 3.4;
              const song = kangAmbushMap.getWitness('song');
              const joohee = kangAmbushMap.getWitness('joohee');
              if (song) vfx.showEmote(song, 'SWEAT', 1.8);
              if (joohee) vfx.showEmote(joohee, 'SHOCK', 1.8);
            }
            if (input.consumeAttack(true) && player.attackCooldown <= 0) {
              hud.triggerSkillCast('attack');
              const targets =
                kangBoss.active && !kangBoss.isDead && !kangBoss.dissolving && kangBoss.hp > 0
                  ? [kangBoss]
                  : [];
              const atkRes = player.performComboAttack(targets, vfx, kangAmbushMap);
              if (atkRes.hits > 0) {
                hitStopTimer = Math.max(hitStopTimer,atkRes.hitStop);
                if (atkRes.critHit) sceneManager.triggerShake(4.8, 0.14);
              }
            }

            if (kangBoss.active) {
              kangBoss.update(dt, player, kangAmbushMap, vfx, {
                onPlayerHit: () => sceneManager.triggerShake(7.5, 0.18),
                onCameraShake: (mag, dur) => sceneManager.triggerShake(mag, dur),
                onPhase2: () => {
                  playAlertChime();
                  vfx.showEmote(kangBoss, 'SHOCK', 0.85);
                  dialogueUI.showNotification(
                    'Kang Tae-Shik: "Tên Hạng E này... tốc độ gì thế?! Được lắm, ta sẽ không nương tay nữa!"',
                    'danger',
                    4000,
                    null,
                    '[ GIAI ĐOẠN 2: SÁT THỦ NGHIÊM TÚC — TÀNG HÌNH ]'
                  );
                },
                onDefeated: (bx, by) => {
                  c6AmbushStage = 'defeated';
                  player.bleedTimer = 0;
                  questManager.completeObjective('obj_c6_defeat_kang');
                  awardPlayerExp(1350);
                  player.gold += 1100;

                  const runeDef = gameData.items?.find((it) => it.id === 'item_stealth_rune_stone');
                  const dropSpriteUrl = runeDef?.icon || './assets/sprites/stealth_rune_stone.png?v=19';
                  droppedItems.push(
                    new DroppedItem(bx, by, runeDef, dropSpriteUrl, {
                      drawHeight: 26,
                      beamTheme: 'purple',
                      bounds: { minX: 240, maxX: 1120, minY: 230, maxY: 560 },
                      onCollected: (drop) => {
                        const def = drop.itemDef;
                        inventory.addItem(def?.id || 'item_stealth_rune_stone', 1);
                        c6RuneLooted = true;
                        kangAmbushMap.moveWitnessesToSangShik();
                        kangAmbushMap.healerBuffBeam = { active: true, mode: 'heal_sangshik', alpha: 0.4 };
                        hud.setInventoryAlert(true);
                        playLootPickupSound();
                        vfx.spawnPixelSparks(player.x, player.y - 16, '#a855f7', 20, 1.35);
                        dialogueUI.showNotification(
                          `[ ĐÃ NHẬN VẬT PHẨM: ${def?.name_vi || 'Đá Kỹ Năng: Tàng Hình'} (Hạng B) ] — Mở Kho đồ [I] và nhấn [ SỬ DỤNG / HẤP THỤ ]!`,
                          'important',
                          5600,
                          dropSpriteUrl
                        );
                        if (panels.activePanel === 'inventory') {
                          panels.renderInventory();
                        }
                      },
                    })
                  );

                  playAlertChime();
                  dialogueUI.triggerDialogueById('dialogue_c6_kang_defeat', {
                    onClose: () => {
                      dialogueUI.showNotification(
                        'Kang Tae-Shik đánh rơi [Đá Kỹ Năng: Tàng Hình] trên sàn! Lại gần nhấn [E] để nhặt.',
                        'important',
                        4800
                      );
                    },
                  });
                },
              });
            }

            if (player.hp <= 0) {
              triggerChapter6Defeat();
            }
          } else {
            for (let i = droppedItems.length - 1; i >= 0; i--) {
              droppedItems[i].update(dt, vfx);
              if (droppedItems[i].collected) {
                droppedItems.splice(i, 1);
              }
            }
          }
        } else if (currentScene === 'double_dungeon') {
          allyTeam.update(
            dt,
            player,
            [],
            {
              x: doubleDungeon.sealedDoorPos.x,
              y: doubleDungeon.sealedDoorPos.y - 45,
            },
            vfx,
            doubleDungeon,
            {
              guardians: boss.active ? boss.guardians : [],
              phaseIndex: boss.phaseIndex,
              phaseTimer: boss.phaseTimer,
            }
          );
          if (boss.active) {
            boss.update(dt, player, bossCallbacks, allyTeam, vfx);
          }
        }
        shadowArmy.update(dt, player, activeSkillTargets, activeMap, vfx);
      }
    }

    // Keep Jin-Woo above the hotbar while revealing the giant approaching from the throne.
    let cameraTarget = player;
    if (currentScene === 'double_dungeon' && boss.active && boss.standingBoss.active) {
      const giant = boss.standingBoss;
      const headY = giant.y - giant.drawHeight * (0.76 + 0.24 * giant.rise);
      const roomBelow = Math.max(0, camera.height * 0.5 - 112);
      const rise = Math.min(roomBelow, Math.max(0, (player.y - headY) * 0.5));
      cameraTarget = { x: player.x, y: player.y - rise };
    }
    const ch8Cam = currentScene === 'chapter8' ? chapter8.getCameraTarget() : null;
    if (ch8Cam?.target) cameraTarget = ch8Cam.target;
    camera.update(cameraTarget, activeMap.width, activeMap.height, dt, dialogueUI.isOpen(), ch8Cam?.speed ?? null);

    // Scene 1: Family Hospital Room progression
    if (currentScene === 'family_hospital') {
      const canTalk = !dialogueUI.isOpen() && !sceneManager.isTransitioning();
      const nearExit = canTalk && familyHospital.isNearExitDoor(player.x, player.y);
      const nearSister = canTalk && familyHospital.isNearSister(player.x, player.y);
      if (nearExit) {
        hud.setInteractPrompt(true, 'Nhấn [E] hoặc [F] để mở cửa bước ra phố');
        if (input.consumeInteract()) {
          enterStreetPlaza();
        }
      } else if (nearSister) {
        hud.setInteractPrompt(true, 'Nhấn [E] hoặc [F] để nói chuyện với Sung Jin-Ah');
        if (input.consumeInteract()) {
          hud.setInteractPrompt(false);
          dialogueUI.triggerDialogueById('dialogue_prologue_family_003');
        }
      } else {
        hud.setInteractPrompt(false);
      }
    } else if (currentScene === 'prologue_cave') {
      if (prologueCave.allGoblinsCleared()) {
        questManager.completeObjective('obj_clear_prologue_goblins');
        if (prologueCaveStage === 'combat' && !dialogueUI.isOpen()) {
          prologueCaveStage = 'extras_returning';
          prologueReunionTimer = 0;
          allyTeam.startCaveReunion(
            {
              x: Math.round(0.90 * prologueCave.width),
              y: Math.round(0.56 * prologueCave.height),
            },
            {
              x: Math.max(380, Math.min(960, player.x)),
              y: Math.max(330, Math.min(540, player.y)),
            }
          );
        } else if (prologueCaveStage === 'extras_returning') {
          prologueReunionTimer += dt;
          if (allyTeam.haveExtrasReturned() || prologueReunionTimer >= 2.4) {
            prologueCaveStage = 'cleared';
            prologueCaveDebateDone = true;
            if (!healerPostFightHealDone && player.hp < player.maxHp * 0.75) {
              healerPostFightHealDone = true;
              const healAmt = Math.min(30, Math.max(0, Math.round(player.maxHp - player.hp)));
              player.hp = Math.min(player.maxHp, player.hp + healAmt);
              vfx.spawnHealEffect(player.x, player.y, healAmt || 30);
              dialogueUI.triggerDialogueByEvent('prologue_healer_heal');
            }
            vfx.showEmote(player, 'THINK', 2.6);
            for (const u of allyTeam.getAllActiveUnits()) {
              vfx.showEmote(u, 'THINK', 2.6);
            }
            dialogueUI.triggerDialogueByEvent('prologue_cave_cleared', {
              onClose: () => {
                dialogueUI.showNotification(
                  'Đường hầm bí mật đã mở phía Bắc hang! Tiến lại gần và nhấn [E] để đi sâu vào.',
                  'important',
                  3800
                );
              },
            });
          }
        }
      }
      if (
        !hiddenGateTriggered &&
        prologueCaveDebateDone &&
        !dialogueUI.isOpen() &&
        prologueCave.isNearHiddenGate(player.x, player.y)
      ) {
        hud.setInteractPrompt(true, 'Nhấn [E] hoặc [F] để tiến sâu vào đường hầm bí mật');
        if (input.consumeInteract()) {
          hiddenGateTriggered = true;
          hud.setInteractPrompt(false);
          enterTempleCorridor();
        }
      } else {
        hud.setInteractPrompt(false);
      }
    } else if (currentScene === 'temple_corridor') {
      if (
        !dialogueUI.isOpen() &&
        !corridorIgnitionLock &&
        templeCorridor.ignitionStage === 'lit' &&
        templeCorridor.isNearTempleDoor(player.x, player.y)
      ) {
        if (!templeDoorDialogueDone) {
          templeDoorDialogueDone = true;
          vfx.showEmote(player, 'SHOCK', 2.2);
          for (const u of allyTeam.getAllActiveUnits()) {
            vfx.showEmote(u, 'SHOCK', 2.4);
          }
          dialogueUI.triggerDialogueByEvent('temple_corridor_door');
        } else {
          hud.setInteractPrompt(true, 'Nhấn [E] hoặc [F] để đẩy mở cánh cửa Đền Cartenon');
          if (input.consumeInteract()) {
            hud.setInteractPrompt(false);
            questManager.completeObjective('obj_enter_hidden_gate');
            sceneManager.startSlashWipe(() => {
              enterDoubleDungeon();
            });
          }
        }
      } else {
        hud.setInteractPrompt(false);
      }
    } else if (currentScene === 'double_dungeon') {
      // Chapter 1: Double Dungeon progression
      if (!statueHallReached && doubleDungeon.getZoneAt(player.x, player.y) === 'statue_hall') {
        statueHallReached = true;
        questManager.completeObjective('obj_enter_temple');
        dialogueUI.triggerDialogueById('dialogue_double_dungeon_001');
        dialogueUI.triggerDialogueById('dialogue_double_dungeon_002');
      }

      const inspectingQuest = questManager.getActiveQuestId() === 'quest_double_dungeon_enter';
      const canInteract =
        inspectingQuest &&
        ddIntroStage === 'idle' &&
        altarCutsceneStage === 'idle' &&
        !dialogueUI.isOpen() &&
        !panels.isOpen();
      const canInspectDoor =
        canInteract &&
        !questManager.isObjectiveCompleted('obj_find_exit') &&
        doubleDungeon.isNearSealedDoor(player.x, player.y);
      const nearbyStatue =
        canInteract && !questManager.isObjectiveCompleted('obj_observe_statues')
          ? doubleDungeon.getNearbyInspectableStatue(player.x, player.y)
          : null;
      const preReqsDone =
        questManager.isObjectiveCompleted('obj_find_exit') &&
        questManager.isObjectiveCompleted('obj_observe_statues');
      doubleDungeon.altarUnlocked = preReqsDone;
      const nearAltar =
        canInteract &&
        !questManager.isObjectiveCompleted('obj_inspect_altar') &&
        doubleDungeon.isNearAltar(player.x, player.y);

      if (canInspectDoor) {
        hud.setInteractPrompt(true, 'Nhấn [F] hoặc [E] để kiểm tra cánh cửa đá');
        if (input.consumeInteract()) {
          hud.setInteractPrompt(false);
          doubleDungeon.doorInspected = true;
          ddExploreTutDone = true;
          questManager.completeObjective('obj_find_exit');
          dialogueUI.triggerDialogueById('dialogue_double_dungeon_door_001');
        }
      } else if (nearbyStatue) {
        hud.setInteractPrompt(true, 'Nhấn [F] hoặc [E] để quan sát bức tượng');
        if (input.consumeInteract()) {
          hud.setInteractPrompt(false);
          nearbyStatue.inspected = true;
          ddExploreTutDone = true;
          const count = doubleDungeon.getInspectedStatueCount();
          hud.updateObjectiveText('obj_observe_statues', `Quan sát các bức tượng (${count}/2).`);
          if (count >= 2) {
            questManager.completeObjective('obj_observe_statues');
          }
          dialogueUI.triggerDialogueById(
            count === 1 ? 'dialogue_double_dungeon_statue_001' : 'dialogue_double_dungeon_statue_002'
          );
        }
      } else if (nearAltar) {
        hud.setInteractPrompt(
          true,
          preReqsDone ? 'Nhấn [F] hoặc [E] để kiểm tra phiến đá' : 'Nhấn [F] hoặc [E] để kiểm tra phiến đá (Đang khóa)'
        );
        if (input.consumeInteract()) {
          hud.setInteractPrompt(false);
          if (!preReqsDone) {
            dialogueUI.triggerDialogueById('dialogue_double_dungeon_altar_locked');
          } else {
            ddExploreTutDone = true;
            questManager.completeObjective('obj_inspect_altar');
            dialogueUI.triggerDialogueById('dialogue_double_dungeon_call_team', {
              onClose: () => {
                altarCutsceneStage = 'gathering';
                altarGatherTimer = 0;
                allyTeam.setGatherTarget(doubleDungeon.altarCenter);
                allyTeam.setMode('double_dungeon_gather');
              },
            });
          }
        }
      } else {
        hud.setInteractPrompt(false);
      }

      // Chapter 1 Practical Tutorial Prompts
      const potionQty = inventory.items.get('item_small_health_potion') || 0;
      if (boss.active) {
        if (player.dashTimer > 0) {
          ddDodgeTutDone = true;
        }
        if (player.hp < ddPrevHp && player.hp > 1 && potionQty > 0 && !ddPotionTutDone) {
          ddPotionTutShown = true;
        }
        if (player.hp > ddPrevHp) {
          ddPotionTutDone = true;
        }
      }
      ddPrevHp = player.hp;

      if (dialogueUI.isOpen() || panels.isOpen() || isModalPaused || sceneManager.isTransitioning()) {
        hud.setTutorialPrompt(false);
      } else if (ddPotionTutShown && !ddPotionTutDone && potionQty > 0) {
        hud.setTutorialPrompt(
          true,
          'Nhấn <kbd>1</kbd> (hoặc mở Túi đồ <kbd>I</kbd>) để dùng Bình máu hồi phục!'
        );
      } else if (boss.active && boss.phaseIndex === 0 && !ddDodgeTutDone) {
        hud.setTutorialPrompt(
          true,
          'Quan sát vùng cảnh báo đỏ trên sàn và nhấn <kbd>Space</kbd> để né tránh!'
        );
      } else if (!boss.active && !ddExploreTutDone) {
        hud.setTutorialPrompt(
          true,
          'Di chuyển <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> và nhấn <kbd>E</kbd>/<kbd>F</kbd> để kiểm tra cửa đá phía sau & các bức tượng.'
        );
      } else {
        hud.setTutorialPrompt(false);
      }
    } else if (
      currentScene === 'hospital_room' ||
      currentScene === 'hospital_corridor' ||
      currentScene === 'hospital_yard'
    ) {
      const isDailyActive =
        questManager.getActiveQuestId() === 'quest_daily_training' && !dailyCompleted;
      const strengthDone = dailyStrengthIdx >= dailyExercises.length;

      if (isDailyActive && !penaltyTriggered && !hospitalReactionLock && !sceneManager.isTransitioning()) {
        dailyTimeLeft = Math.max(0, dailyTimeLeft - dt);
        hud.setQuestTimer(dailyTimeLeft, dailyTimeLeft <= 60);
        hud.setDailyWarning(dailyTimeLeft <= 60 ? dailyTimeLeft : null);
        if (input.consumeSkipRunning() && dailyRunningKm < 10) {
          dailyRunningKm = 10;
          questManager.completeObjective('obj_running');
          hud.updateObjectiveText('obj_running', 'Chạy bộ: 10 / 10 km');
          dialogueUI.showNotification('Đã bỏ qua nhiệm vụ chạy 10km!', 'success', 2500);
        }
        if (dailyTimeLeft <= 0) {
          startPenaltyQuest();
        }
      } else {
        hud.setQuestTimer(null);
        hud.setDailyWarning(null);
      }

      if (isDailyActive && player.isExercising && currentScene === 'hospital_room') {
        player.exerciseBob += dt;
        const moveVec = input.getMoveVector();
        if (moveVec.x !== 0 || moveVec.y !== 0) {
          player.isExercising = false;
        } else {
          const curEx = dailyExercises[dailyStrengthIdx];
          hud.setInteractPrompt(
            true,
            `Đang tập ${curEx.label}: ${curEx.count}/${curEx.target} — Nhấn [Space] hoặc [F] để tập (WASD để dừng)`
          );
          if (input.consumeDash() || input.consumeInteract()) {
            curEx.count = Math.min(curEx.target, curEx.count + 25);
            vfx.spawnFloatingText(player.x, player.y - 30, `+25 ${curEx.label}`, '#38bdf8');
            hud.updateObjectiveText(curEx.id, `${curEx.label}: ${curEx.count} / ${curEx.target}`);
            if (curEx.count >= curEx.target) {
              questManager.completeObjective(curEx.id);
              dailyStrengthIdx += 1;
              if (dailyStrengthIdx >= dailyExercises.length) {
                player.isExercising = false;
                if (dailyRunningKm < 10) {
                  dialogueUI.showNotification(
                    'Hoàn thành bài tập tại chỗ! Hãy ra sân ngoài trời chạy bộ 10 vòng.',
                    'important',
                    3500
                  );
                }
              }
            }
          }
        }
      } else {
        if (currentScene === 'hospital_yard' && isDailyActive && dailyRunningKm < 10) {
          if (hospitalYard.checkRunningCheckpoint(player.x, player.y)) {
            dailyRunningKm += 1;
            vfx.spawnFloatingText(player.x, player.y - 30, `+1 km (${dailyRunningKm}/10)`, '#38bdf8');
            hud.updateObjectiveText('obj_running', `Chạy bộ: ${dailyRunningKm} / 10 km`);
            if (dailyRunningKm >= 10) {
              questManager.completeObjective('obj_running');
            }
          }
        }

        if (isDailyActive && questManager.areAllObjectivesCompleted()) {
          finishDailyTraining();
        }

        if (sceneManager.isTransitioning() || penaltyTriggered) {
          hud.setInteractPrompt(false);
        } else if (currentScene === 'hospital_room') {
          const nearTraining =
            isDailyActive &&
            !strengthDone &&
            !dialogueUI.isOpen() &&
            !panels.isOpen() &&
            hospitalRoom.isNearTrainingMat(player.x, player.y);
          const nearNurse =
            !dialogueUI.isOpen() && !panels.isOpen() && hospitalRoom.isNearNurse(player.x, player.y);
          const nearDoor =
            !dialogueUI.isOpen() && !panels.isOpen() && hospitalRoom.isNearDoor(player.x, player.y);

          if (nearTraining) {
            const curEx = dailyExercises[dailyStrengthIdx];
            hud.setInteractPrompt(
              true,
              `Nhấn [F] hoặc [E] để tập ${curEx.label} (${curEx.count}/${curEx.target})`
            );
            if (input.consumeInteract()) {
              player.x = hospitalRoom.trainingMat.x;
              player.y = hospitalRoom.trainingMat.y;
              player.isExercising = true;
            }
          } else if (nearNurse) {
            hud.setInteractPrompt(true, 'Nhấn [F] hoặc [E] để nói chuyện với Y tá');
            if (input.consumeInteract()) {
              hud.setInteractPrompt(false);
              dialogueUI.triggerDialogueById('dialogue_hospital_nurse_chat');
            }
          } else if (nearDoor) {
            hud.setInteractPrompt(true, 'Nhấn [F] hoặc [E] để ra Hành lang');
            if (input.consumeInteract()) {
              transitionHospitalSubmap('hospital_corridor', hospitalCorridor, hospitalCorridor.fromRoomSpawn);
            }
          } else {
            hud.setInteractPrompt(false);
          }
        } else if (currentScene === 'hospital_corridor') {
          const nearDoctor =
            !dialogueUI.isOpen() && !panels.isOpen() && hospitalCorridor.isNearDoctor(player.x, player.y);
          const nearRoomDoor =
            !dialogueUI.isOpen() && !panels.isOpen() && hospitalCorridor.isNearRoomDoor(player.x, player.y);
          const nearYardDoor =
            !dialogueUI.isOpen() && !panels.isOpen() && hospitalCorridor.isNearYardDoor(player.x, player.y);
          const nearCivCorridor =
            !dialogueUI.isOpen() && !panels.isOpen()
              ? hospitalCorridor.getNearbyCivilian(player.x, player.y)
              : null;

          if (nearDoctor) {
            hud.setInteractPrompt(true, 'Nhấn [F] hoặc [E] để nói chuyện với Bác sĩ');
            if (input.consumeInteract()) {
              hud.setInteractPrompt(false);
              hospitalCorridor.doctor.facing = player.x >= hospitalCorridor.doctor.x ? 1 : -1;
              dialogueUI.triggerDialogueById('dialogue_hospital_doctor');
            }
          } else if (nearRoomDoor) {
            hud.setInteractPrompt(true, 'Nhấn [F] hoặc [E] để vào Phòng bệnh');
            if (input.consumeInteract()) {
              transitionHospitalSubmap('hospital_room', hospitalRoom, hospitalRoom.fromCorridorSpawn);
            }
          } else if (nearYardDoor) {
            hud.setInteractPrompt(true, 'Nhấn [F] hoặc [E] để ra Sân ngoài trời');
            if (input.consumeInteract()) {
              transitionHospitalSubmap('hospital_yard', hospitalYard, hospitalYard.fromCorridorSpawn);
            }
          } else if (nearCivCorridor) {
            hud.setInteractPrompt(true, `Nhấn [F] hoặc [E] để nói chuyện với ${nearCivCorridor.name}`);
            if (input.consumeInteract()) {
              hud.setInteractPrompt(false);
              nearCivCorridor.facing = player.x >= nearCivCorridor.x ? 1 : -1;
              dialogueUI.showCustomDialogue(nearCivCorridor.name, nearCivCorridor.line);
            }
          } else {
            hud.setInteractPrompt(false);
          }
        } else if (currentScene === 'hospital_yard' && hospitalYardCh3Epilogue) {
          hud.setInteractPrompt(false);
        } else if (currentScene === 'hospital_yard') {
          const nearCorridorDoor =
            !dialogueUI.isOpen() && !panels.isOpen() && hospitalYard.isNearCorridorDoor(player.x, player.y);
          const nearSouthGate =
            !dialogueUI.isOpen() && !panels.isOpen() && hospitalYard.isNearExitDoor(player.x, player.y);
          const nearExitPortal = nearSouthGate && chapter3PortalOpen && hospitalYard.portalActive;
          const nearCivYard =
            !dialogueUI.isOpen() && !panels.isOpen()
              ? hospitalYard.getNearbyCivilian(player.x, player.y)
              : null;

          if (nearCorridorDoor) {
            hud.setInteractPrompt(true, 'Nhấn [F] hoặc [E] để vào Hành lang');
            if (input.consumeInteract()) {
              transitionHospitalSubmap('hospital_corridor', hospitalCorridor, hospitalCorridor.fromYardSpawn);
            }
          } else if (nearExitPortal) {
            hud.setInteractPrompt(true, 'Nhấn [E] hoặc [F] để bước vào Hầm Ngục Tức Thời — Ga Hapjeong');
            if (input.consumeInteract()) {
              hud.setInteractPrompt(false);
              grantChapter3Unlock();
              playAlertChime();
              sceneManager.startBlackCaptionSequence(
                0.9,
                1.0,
                0.85,
                'Hầm Ngục Tức Thời — Ga Tàu Điện Ngầm Hapjeong',
                () => {
                  currentScene = 'hapjeong_zone1';
                  activeMap = hapjeongZone1;
                  vfx.clear();
                  if (hapjeongEnemies.zone1.length === 0) {
                    hapjeongEnemies.zone1 = createHapjeongEnemies('zone1', hapjeongZone1);
                  }
                  player.x = hapjeongZone1.spawnPoint.x;
                  player.y = hapjeongZone1.spawnPoint.y;
                  player.facing = 1;
                  camera.snapTo(player, activeMap.width, activeMap.height);
                },
                () => {
                  questManager.completeObjective('obj_hapjeong_enter');
                  dialogueUI.triggerDialogueById('dialogue_hapjeong_enter_zone1');
                }
              );
            }
          } else if (nearSouthGate) {
            hud.setInteractPrompt(
              true,
              'Cánh cổng bệnh viện đang đóng... (Cần sử dụng Chìa Khóa Hầm Ngục Tức Thời trong Kho đồ [I])'
            );
          } else if (nearCivYard) {
            hud.setInteractPrompt(true, `Nhấn [F] hoặc [E] để nói chuyện với ${nearCivYard.name}`);
            if (input.consumeInteract()) {
              hud.setInteractPrompt(false);
              nearCivYard.facing = player.x >= nearCivYard.x ? 1 : -1;
              dialogueUI.showCustomDialogue(nearCivYard.name, nearCivYard.line);
            }
          } else {
            hud.setInteractPrompt(false);
          }
        }
      }
    } else if (
      currentScene === 'hapjeong_zone1' ||
      currentScene === 'hapjeong_zone2' ||
      currentScene === 'hapjeong_boss_room'
    ) {
      hud.setDailyWarning(null);
      const zoneCleared =
        currentScene === 'hapjeong_zone1'
          ? true
          : currentScene === 'hapjeong_zone2'
            ? hapjeongAlphaDefeated
            : kasakaBoss.defeated;
      const nearDrop =
        currentScene === 'hapjeong_boss_room' && !dialogueUI.isOpen() && !panels.isOpen() && !isModalPaused
          ? droppedItems.find((d) => d.canPickup(player.x, player.y))
          : null;
      const nearPortal =
        !nearDrop && !dialogueUI.isOpen() && !panels.isOpen() && !isModalPaused
          ? activeMap.getActivePortalNear(player.x, player.y, zoneCleared)
          : null;

      if (nearDrop) {
        hud.setInteractPrompt(
          true,
          `Nhấn [E] để nhặt [ ${nearDrop.itemDef?.name_vi || 'Nanh Độc Kasaka'} ]`
        );
        if (input.consumeInteract()) {
          hud.setInteractPrompt(false);
          nearDrop.startMagnet(player);
        }
      } else if (nearPortal) {
        hud.setInteractPrompt(true, `Nhấn [E] hoặc [F] — ${nearPortal.label}`);
        if (input.consumeInteract()) {
          if (nearPortal.id === 'to_zone2') {
            enterHapjeongZone('hapjeong_zone2', hapjeongZone2);
          } else if (nearPortal.id === 'back_to_zone1') {
            enterHapjeongZone('hapjeong_zone1', hapjeongZone1, {
              x: Math.round(hapjeongZone1.width * 0.5),
              y: Math.round(hapjeongZone1.height * 0.24),
            });
          } else if (nearPortal.id === 'to_boss_room') {
            enterHapjeongZone('hapjeong_boss_room', hapjeongZone3, null, () => {
              if (!hapjeongBossIntroPlayed) {
                hapjeongBossIntroPlayed = true;
                sceneManager.triggerShake(10, 0.45);
                dialogueUI.triggerDialogueById('dialogue_hapjeong_boss_intro');
              }
            });
          } else if (nearPortal.id === 'exit_hapjeong') {
            droppedItems = [];
            inventory.removeItem('item_hapjeong_key', 1);
            hospitalYard.portalActive = false;
            chapter3PortalOpen = false;
            questManager.completeActiveQuest(false);
            const ch4Unlock = unlockChapterProgress(4);
            returnToHospitalYardAfterChapter3({ unlockedJustNow: ch4Unlock.unlocked });
          }
        }
      } else {
        hud.setInteractPrompt(false);
      }
    } else if (currentScene === 'chapter4_apartment') {
      const npc = c4ApartmentMap.jinAhNpc;
      const nearJinAh =
        npc &&
        !dialogueUI.isOpen() &&
        !panels.isOpen() &&
        Math.hypot(player.x - npc.x, player.y - npc.y) <= 84;
      const nearDoor =
        !nearJinAh && !dialogueUI.isOpen() && !panels.isOpen()
          ? c4ApartmentMap.getActivePortalNear(player.x, player.y, c4DinnerDone)
          : null;

      if (nearJinAh && !c4DinnerDone && !c4PhoneCallPending) {
        hud.setInteractPrompt(true, 'Nhấn [E] hoặc [F] — Trò chuyện & Ăn cơm cùng Sung Jin-Ah');
        if (input.consumeInteract()) {
          hud.setInteractPrompt(false);
          vfx.showEmote(npc, 'SHOCK', 2.2);
          dialogueUI.triggerDialogueById('dialogue_c4_jinah_shock', {
            onClose: () => {
              dialogueUI.triggerDialogueById('dialogue_c4_jinwoo_dinner', {
                onClose: () => {
                  player.restoreFull();
                  vfx.spawnHealEffect(player.x, player.y, player.maxHp);
                  c4PhoneCallPending = true;
                  questManager.completeObjective('obj_c4_dinner');
                  playPhoneRingSound();
                  vfx.showEmote(player, 'PHONE', 2.4);
                  sceneManager.scheduleDelay(0.95, () => {
                    dialogueUI.triggerDialogueById('dialogue_c4_phone_call', {
                      onClose: () => {
                        dialogueUI.triggerDialogueById('dialogue_c4_jinwoo_accept_call', {
                          onClose: () => {
                            c4PhoneCallPending = false;
                            c4DinnerDone = true;
                          },
                        });
                      },
                    });
                  });
                },
              });
            },
          });
        }
      } else if (nearDoor) {
        hud.setInteractPrompt(true, `Nhấn [E] hoặc [F] — ${nearDoor.label}`);
        if (input.consumeInteract()) {
          enterChapter4Gate();
        }
      } else {
        hud.setInteractPrompt(false);
      }
    } else if (currentScene === 'chapter4_gate') {
      const nearPortal =
        !dialogueUI.isOpen() && !panels.isOpen()
          ? c4GateMap.getActivePortalNear(player.x, player.y, c4GateMeetingDone)
          : null;
      if (nearPortal) {
        hud.setInteractPrompt(true, `Nhấn [E] hoặc [F] — ${nearPortal.label}`);
        if (input.consumeInteract()) {
          enterChapter4Tunnel();
        }
      } else {
        hud.setInteractPrompt(false);
      }
    } else if (currentScene === 'chapter4_tunnel') {
      const nearPortal =
        !dialogueUI.isOpen() && !panels.isOpen()
          ? c4TunnelMap.getActivePortalNear(player.x, player.y, c4TunnelCleared)
          : null;
      if (nearPortal) {
        hud.setInteractPrompt(true, `Nhấn [E] hoặc [F] — ${nearPortal.label}`);
        if (input.consumeInteract()) {
          enterChapter4BossRoom();
        }
      } else {
        hud.setInteractPrompt(false);
      }
    } else if (currentScene === 'chapter4_boss_room') {
      const nearPortal =
        !dialogueUI.isOpen() && !panels.isOpen()
          ? c4BossRoomMap.getActivePortalNear(player.x, player.y, c4EmergencyDone)
          : null;
      if (nearPortal) {
        hud.setInteractPrompt(true, `Nhấn [E] hoặc [F] — ${nearPortal.label}`);
        if (input.consumeInteract()) {
          questManager.completeObjective('obj_c4_exit');
          questManager.completeActiveQuest(false);
          const ch5Unlock = unlockChapterProgress(5);
          if (ch5Unlock.unlocked) {
            playAlertChime();
            dialogueUI.showNotification('[ Đã mở khóa Chương 5: Lâu Đài Quỷ ]', 'success', 4200);
          }
          startChapter5InterrogationAndEnter();
        }
      } else {
        hud.setInteractPrompt(false);
      }
    } else if (currentScene === 'chapter5_cafe') {
      const canAct = !dialogueUI.isOpen() && !panels.isOpen() && c5SeatStage === 'idle' &&
        !sceneManager.isTransitioning() && !player.isDashing && !player.isDashStriking;
      const interact = input.consumeInteract();
      const nearCashier = canAct && seoulCafeMap.isNearCashier(player.x, player.y);
      const nearSeat = canAct && !c5MeetingDone && seoulCafeMap.isNearMeetingSeat(player.x, player.y);
      const nearPortal =
        canAct && c5RedPortalOpen ? seoulCafeMap.getActivePortalNear(player.x, player.y, c5RedPortalOpen) : null;

      if (nearSeat) {
        hud.setInteractPrompt(true, cafeSeatPrompt);
        if (interact) {
          hud.setInteractPrompt(false);
          dialogueUI.clearNotification();
          c5SeatStage = 'walking_to_seat';
        }
      } else if (nearCashier) {
        hud.setInteractPrompt(true, 'Nhấn [E] hoặc [F] — Nói chuyện với Thu ngân Quán Cà Phê');
        if (interact) {
          hud.setInteractPrompt(false);
          dialogueUI.triggerDialogueById('dialogue_c5_cafe_cashier');
        }
      } else if (nearPortal) {
        hud.setInteractPrompt(true, `Nhấn [E] hoặc [F] — ${nearPortal.label}`);
        cafePortalPrompt = !interact;
        if (interact) {
          hud.setInteractPrompt(false);
          questManager.completeObjective('obj_c5_open_red_gate');
          sceneManager.startSlashWipe(() => {
            enterChapter5DemonCastle();
          });
        }
      } else {
        hud.setInteractPrompt(false);
      }
    } else if (currentScene === 'chapter5_demon_castle') {
      const canAct = !dialogueUI.isOpen() && !panels.isOpen() && !isModalPaused;
      const nearDrop = canAct ? droppedItems.find((d) => d.canPickup(player.x, player.y)) : null;
      const nearGate =
        canAct &&
        cerberusBoss.defeated &&
        c5NecklaceLooted &&
        !c5GateInspected &&
        demonCastleMap.isNearDemonGate(player.x, player.y);
      const nearExit =
        canAct && c5ExitPortalOpen
          ? demonCastleMap.getActivePortalNear(player.x, player.y, c5ExitPortalOpen)
          : null;

      if (nearDrop) {
        hud.setInteractPrompt(
          true,
          `Nhấn [E] để nhặt [ ${nearDrop.itemDef?.name_vi || 'Vòng Cổ Người Gác Cổng Địa Ngục'} ]`
        );
        if (input.consumeInteract()) {
          hud.setInteractPrompt(false);
          nearDrop.startMagnet(player);
        }
      } else if (nearGate) {
        hud.setInteractPrompt(true, 'Nhấn [E] hoặc [F] — Quan sát Cánh Cổng Lâu Đài Quỷ');
        if (input.consumeInteract()) {
          hud.setInteractPrompt(false);
          c5GateInspected = true;
          vfx.showEmote(player, 'THINK', 2.4);
          sceneManager.scheduleDelay(0.9, () => vfx.showEmote(player, 'SWEAT', 2.2));
          dialogueUI.triggerDialogueById('dialogue_c5_gate_retreat', {
            onClose: () => {
              c5ExitPortalOpen = true;
              playAlertChime();
              dialogueUI.showNotification(
                'Cổng Thoát Xanh đã mở ở rìa dưới sân đấu! Bước qua để rút lui.',
                'success',
                4200
              );
            },
          });
        }
      } else if (nearExit) {
        hud.setInteractPrompt(true, `Nhấn [E] hoặc [F] — ${nearExit.label}`);
        if (input.consumeInteract()) {
          hud.setInteractPrompt(false);
          questManager.completeObjective('obj_c5_loot_and_retreat');
          questManager.completeActiveQuest(false);
          const ch6Unlock = unlockChapterProgress(6);
          vfx.playQuestComplete();
          if (ch6Unlock.unlocked) {
            dialogueUI.showNotification('[ Đã mở khóa Chương 6: Sát Thủ Kang Tae-Shik ]', 'success', 3600);
          }
          enterChapter5HomeTransition();
        }
      } else {
        hud.setInteractPrompt(false);
      }
    } else if (currentScene === 'chapter5_home_epilogue') {
      const npc = c4ApartmentMap.jinAhNpc;
      const nearJinAh =
        npc &&
        !dialogueUI.isOpen() &&
        !panels.isOpen() &&
        !isModalPaused &&
        !c5HomeTalkDone &&
        !c5HomePhonePending &&
        Math.hypot(player.x - npc.x, player.y - npc.y) <= 88;
      if (nearJinAh) {
        hud.setInteractPrompt(true, 'Nhấn [E] hoặc [F] — Nói chuyện với em gái Sung Jin-Ah');
        if (input.consumeInteract()) {
          hud.setInteractPrompt(false);
          vfx.showEmote(npc, 'HAPPY', 2.2);
          dialogueUI.triggerDialogueByEvent('c5_home_epilogue', {
            onClose: () => {
              player.restoreFull();
              vfx.spawnHealEffect(player.x, player.y, player.maxHp);
              c5HomePhonePending = true;
              playPhoneRingSound();
              vfx.showEmote(player, 'PHONE', 2.4);
              sceneManager.scheduleDelay(0.95, () => {
                playAlertChime();
                dialogueUI.showNotification(
                  'Cuộc gọi triệu tập khẩn cấp từ Hiệp Hội Thợ Săn!',
                  'association',
                  4200,
                  null,
                  '[ CUỘC GỌI / TIN NHẮN — HIỆP HỘI THỢ SĂN ]'
                );
                dialogueUI.triggerDialogueById('dialogue_c6_assoc_sms', {
                  onClose: () => {
                    c5HomePhonePending = false;
                    c5HomeTalkDone = true;
                    enterChapter6Park();
                  },
                });
              });
            },
          });
        }
      } else {
        hud.setInteractPrompt(false);
      }
    } else if (currentScene === 'chapter6_park') {
      const canAct = !dialogueUI.isOpen() && !panels.isOpen() && !isModalPaused;
      const nearGroup = canAct && !c6ParkReunionDone && dRankParkMap.isNearReunionGroup(player.x, player.y);
      const nearGate =
        canAct && c6ParkReunionDone ? dRankParkMap.getActivePortalNear(player.x, player.y, c6ParkReunionDone) : null;

      if (nearGroup) {
        hud.setInteractPrompt(true, 'Nhấn [E] hoặc [F] — Nói chuyện với tổ đội & Thanh tra Kang Tae-Shik');
        if (input.consumeInteract()) {
          hud.setInteractPrompt(false);
          c6ParkReunionDone = true;
          const joohee = dRankParkMap.getNpc('joohee');
          const sangshik = dRankParkMap.getNpc('sangshik');
          const kang = dRankParkMap.getNpc('kang');
          if (joohee) vfx.showEmote(joohee, 'SHOCK', 2.4);
          sceneManager.scheduleDelay(1.3, () => {
            if (sangshik) vfx.showEmote(sangshik, 'SWEAT', 2.2);
          });
          sceneManager.scheduleDelay(2.4, () => {
            if (kang) vfx.showEmote(kang, 'CALM', 2.2);
          });
          dialogueUI.triggerDialogueByEvent('c6_park_reunion', {
            onClose: () => {
              questManager.completeObjective('obj_c6_park_reunion');
              playAlertChime();
              dialogueUI.showNotification(
                'Cổng Hầm Ngục Hạng D ở phía trên đã sẵn sàng! Bước tới và nhấn [E].',
                'important',
                4200
              );
            },
          });
        }
      } else if (nearGate) {
        hud.setInteractPrompt(true, `Nhấn [E] hoặc [F] — ${nearGate.label}`);
        if (input.consumeInteract()) {
          hud.setInteractPrompt(false);
          enterChapter6Fork();
        }
      } else {
        hud.setInteractPrompt(false);
      }
    } else if (currentScene === 'chapter6_fork') {
      const canAct = !dialogueUI.isOpen() && !panels.isOpen() && !isModalPaused;
      const nearBranch =
        canAct && c6ForkSplitStage === 'scream_done'
          ? dRankForkMap.getActivePortalNear(player.x, player.y, true)
          : null;
      if (nearBranch) {
        hud.setInteractPrompt(true, `Nhấn [E] hoặc [F] — ${nearBranch.label}`);
        if (input.consumeInteract()) {
          hud.setInteractPrompt(false);
          enterChapter6Ambush();
        }
      } else {
        hud.setInteractPrompt(false);
      }
    } else if (currentScene === 'chapter6_ambush') {
      const canAct = !dialogueUI.isOpen() && !panels.isOpen() && !isModalPaused;
      const nearDrop = canAct ? droppedItems.find((d) => d.canPickup(player.x, player.y)) : null;
      const nearExit =
        canAct && c6ExitPortalOpen
          ? kangAmbushMap.getActivePortalNear(player.x, player.y, c6ExitPortalOpen)
          : null;

      if (nearDrop) {
        hud.setInteractPrompt(
          true,
          `Nhấn [E] để nhặt [ ${nearDrop.itemDef?.name_vi || 'Đá Kỹ Năng: Tàng Hình'} ]`
        );
        if (input.consumeInteract()) {
          hud.setInteractPrompt(false);
          nearDrop.startMagnet(player);
        }
      } else if (nearExit) {
        hud.setInteractPrompt(true, `Nhấn [E] hoặc [F] — ${nearExit.label}`);
        if (input.consumeInteract()) {
          hud.setInteractPrompt(false);
          questManager.completeObjective('obj_c6_farewell_exit');
          questManager.completeActiveQuest(false);
          vfx.playQuestComplete();
          c6ExitPortalOpen = false;
          chapter7.start();
        }
      } else {
        hud.setInteractPrompt(false);
      }
    } else if (currentScene === 'desert_penalty') {
      hud.setInteractPrompt(false);
      hud.setTutorialPrompt(false);
      hud.setDailyWarning(null);
    } else {
      hud.setInteractPrompt(false);
      hud.setDailyWarning(null);
    }

    if (currentScene === 'chapter7') {
      chapter7.updateHud(!dialogueUI.isOpen() && !panels.isOpen() && !isModalPaused && !sceneManager.isTransitioning());
    } else if (currentScene === 'chapter8') {
      chapter8.updateHud(!dialogueUI.isOpen() && !panels.isOpen() && !isModalPaused && !sceneManager.isTransitioning());
    }

    // Render world
    ctx.fillStyle = '#060911';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (currentScene !== 'profile' && currentScene !== 'char_select') {
      const shake = sceneManager.getShakeOffset();
      ctx.save();
      ctx.translate(shake.x, shake.y);

      const hapjeongClearedFlag =
        currentScene === 'prologue_cave'
          ? prologueCaveDebateDone
          : currentScene === 'temple_corridor'
            ? true
            : currentScene === 'hapjeong_zone1'
              ? true
              : currentScene === 'hapjeong_zone2'
                ? hapjeongAlphaDefeated
                : currentScene === 'hapjeong_boss_room'
                  ? kasakaBoss.defeated
                  : currentScene === 'chapter4_apartment'
                    ? c4DinnerDone
                    : currentScene === 'chapter5_home_epilogue'
                      ? false
                      : currentScene === 'chapter4_gate'
                      ? c4GateMeetingDone
                      : currentScene === 'chapter4_tunnel'
                        ? c4TunnelCleared
                        : currentScene === 'chapter4_boss_room'
                          ? c4EmergencyDone
                        : currentScene === 'chapter5_interrogation'
                          ? false
                          : currentScene === 'chapter5_cafe'
                            ? c5RedPortalOpen && !cafePortalPrompt
                            : currentScene === 'chapter6_park'
                              ? c6ParkReunionDone
                              : currentScene === 'chapter6_fork'
                                ? c6ForkSplitStage === 'scream_done'
                                : currentScene === 'chapter6_ambush'
                                  ? c6ExitPortalOpen
                                  : c5ExitPortalOpen;
      if (currentScene === 'chapter5_cafe') {
        seoulCafeMap.frameMeeting(ctx, camera);
        seoulCafeMap.renderFloor(ctx, camera, timeSec, !c5MeetingDone && c5SeatStage === 'idle', c5RedPortalOpen, vfx);
      } else {
        activeMap.renderFloor(ctx, camera, timeSec, hapjeongClearedFlag, vfx);
      }
      vfx.renderFloor(ctx, camera);

      if (currentScene === 'prologue_cave') {
        prologueCave.renderFloorTelegraphs(ctx, camera);
      } else if (currentScene === 'double_dungeon' && boss.active) {
        boss.renderFloorTelegraphs(ctx, camera);
      } else if (currentScene === 'hapjeong_zone1' || currentScene === 'hapjeong_zone2') {
        const list = currentScene === 'hapjeong_zone1' ? hapjeongEnemies.zone1 : hapjeongEnemies.zone2;
        for (const e of list) e.renderFloorTelegraph(ctx, camera);
      } else if (currentScene === 'hapjeong_boss_room' && kasakaBoss.active) {
        kasakaBoss.renderFloorTelegraphs(ctx, camera, timeSec);
      } else if (currentScene === 'chapter4_boss_room') {
        if (c4BossPhase === 'fight_boss' && spiderBoss.active) {
          spiderBoss.renderFloorTelegraphs(ctx, camera);
        } else if (c4BossPhase === 'pvp' || c4BossPhase === 'victory') {
          for (const e of c4PvpEnemies) {
            e.renderFloorTelegraph?.(ctx, camera);
            if (e.isHuman && e.dead) e.drawCorpse?.(ctx, camera);
          }
        }
      } else if (currentScene === 'chapter5_demon_castle' && cerberusBoss.active) {
        cerberusBoss.renderFloorEffects(ctx, camera, timeSec, vfx);
      } else if (currentScene === 'chapter6_fork') {
        dRankForkMap.renderFloorTelegraphs(ctx, camera);
      } else if (currentScene === 'chapter6_ambush') {
        kangBoss.renderCorpse?.(ctx, camera);
        if (kangBoss.active) {
          kangBoss.renderFloorEffects(ctx, camera, timeSec);
        }
      } else if (currentScene === 'chapter8') {
        chapter8.renderFloorOverlay(ctx, camera, timeSec);
      }
      shadowArmy.renderFloorEffects(ctx, camera, timeSec);

      const c4EnemyRenderables =
        currentScene === 'chapter4_tunnel'
          ? c4TunnelEnemies
              .filter((e) => !e.dead)
              .map((e) => ({ baseY: e.y + 12, draw: (c, cam, t) => e.draw(c, cam, t) }))
          : currentScene === 'chapter4_boss_room' && c4BossPhase === 'fight_boss'
            ? c4BossRoomMinions
                .filter((e) => !e.dead)
                .map((e) => ({ baseY: e.y + 12, draw: (c, cam, t) => e.draw(c, cam, t) }))
            : currentScene === 'chapter4_boss_room' && c4BossPhase === 'pvp'
              ? c4PvpEnemies
                  .filter((e) => !e.dead)
                  .map((e) => ({ baseY: e.y + 12, draw: (c, cam, t) => e.draw(c, cam, t) }))
              : [];

      const hapjeongEnemyRenderables =
        currentScene === 'hapjeong_zone1' || currentScene === 'hapjeong_zone2'
          ? (currentScene === 'hapjeong_zone1' ? hapjeongEnemies.zone1 : hapjeongEnemies.zone2)
              .filter((e) => !e.dead)
              .map((e) => ({ baseY: e.y + 12, draw: (c, cam, t) => e.draw(c, cam, t) }))
          : [];

      const droppedRenderables =
        currentScene === 'hapjeong_boss_room' ||
        currentScene === 'chapter5_demon_castle' ||
        currentScene === 'chapter6_ambush'
          ? droppedItems
              .filter((d) => !d.collected)
              .map((d) => ({
                baseY: d.y + 8,
                draw: (c, cam, t) => d.draw(c, cam, t, d.canPickup(player.x, player.y)),
              }))
          : [];

      const c5ActorRenderables =
        currentScene === 'chapter5_interrogation'
          ? c5InterrogationActors
              .filter((a) => a.visible)
              .map((a) => ({
                baseY: a.y + 12,
                draw: (c, cam) => {
                  const sx = Math.round(a.x - cam.x);
                  const sy = Math.round(a.y - cam.y);
                  const prevS = c.imageSmoothingEnabled;
                  c.imageSmoothingEnabled = false;
                  c.fillStyle = 'rgba(0,0,0,0.42)';
                  c.beginPath();
                  c.ellipse(sx, sy + 11, 13, 5, 0, 0, Math.PI * 2);
                  c.fill();
                  if (a.img && a.img.complete && a.img.naturalHeight > 0) {
                    const aspect = a.img.naturalWidth / a.img.naturalHeight;
                    const dw = Math.round(a.drawHeight * aspect);
                    const bob = a.moving ? Math.abs(Math.sin(a.walkTime * 11)) * -3.5 : 0;
                    c.save();
                    c.translate(sx, Math.round(sy - 8 + bob));
                    c.scale(a.facing, 1);
                    c.drawImage(a.img, -dw / 2, -a.drawHeight / 2, dw, a.drawHeight);
                    c.restore();
                  }
                  c.font = 'bold 10px "Segoe UI", sans-serif';
                  c.textAlign = 'center';
                  c.fillStyle = 'rgba(2, 6, 23, 0.78)';
                  const nw = Math.ceil(c.measureText(a.name).width);
                  c.fillRect(sx - Math.round(nw / 2) - 4, sy - a.drawHeight - 10, nw + 8, 14);
                  c.fillStyle = a.role === 'jinho' ? '#fde047' : '#cbd5e1';
                  c.fillText(a.name, sx, sy - a.drawHeight);
                  c.imageSmoothingEnabled = prevS;
                },
              }))
          : [];

      const renderables = [
        ...activeMap.getYSortRenderables(
          currentScene === 'double_dungeon' ? Math.max(boss.getEyeGlow(), altarEyeFlare) : 0,
          hapjeongClearedFlag,
          vfx,
          timeSec,
          player
        ),
        ...(currentScene === 'double_dungeon' && boss.active ? boss.getYSortRenderables() : []),
        ...(currentScene === 'hapjeong_boss_room' && kasakaBoss.active ? kasakaBoss.getYSortRenderables() : []),
        ...(currentScene === 'chapter4_boss_room' ? spiderBoss.getYSortRenderables() : []),
        ...(currentScene === 'chapter5_demon_castle' ? cerberusBoss.getYSortRenderables() : []),
        ...(currentScene === 'chapter6_ambush' ? kangBoss.getYSortRenderables() : []),
        ...(currentScene === 'chapter8' ? chapter8.getYSortRenderables() : []),
        ...c4EnemyRenderables,
        ...hapjeongEnemyRenderables,
        ...droppedRenderables,
        ...c5ActorRenderables,
        ...allyTeam.getYSortRenderables(),
        ...c4RaidTeam.getYSortRenderables(),
        ...shadowArmy.getYSortRenderables(),
        { baseY: player.y + 12, draw: (c, cam, time) => player.render(c, cam, time) },
      ];
      renderables.sort((a, b) => a.baseY - b.baseY);
      for (const item of renderables) {
        item.draw(ctx, camera, timeSec);
      }

      activeMap.renderLighting(ctx, camera, player, allyTeam.getAllActiveUnits(), timeSec);
      activeMap.renderPortalLabels?.(ctx, camera, timeSec, hapjeongClearedFlag);
      if (currentScene === 'chapter8') {
        chapter8.renderPortalOverlay(ctx, camera);
      }

      if (currentScene === 'double_dungeon' && boss.active) {
        boss.renderAirBeams(ctx, camera);
      }

      vfx.render(ctx, camera);

      if (debugHitboxMode && typeof activeMap.renderDebugOverlay === 'function') {
        activeMap.renderDebugOverlay(ctx, camera, input.getMouseWorld(camera));
      }

      ctx.restore();
    }

    if (currentScene === 'chapter8') {
      chapter8.renderScreenOverlay(ctx, camera, canvas.width, canvas.height, timeSec);
    }

    sceneManager.applySpatialWarpEffect(ctx, canvas.width, canvas.height);
    sceneManager.renderOverlay(ctx, canvas.width, canvas.height);
    vfx.renderScreenEffects(ctx, canvas.width, canvas.height);

    hud.update(player);
    hud.updatePotionSlots(inventory.items);
    const activeHudBoss =
      currentScene === 'chapter7' ? chapter7.boss :
      currentScene === 'chapter8' ? chapter8.hudBoss :
      currentScene === 'double_dungeon'
        ? boss
        : currentScene === 'hapjeong_boss_room'
          ? kasakaBoss
          : currentScene === 'chapter5_demon_castle'
            ? (!c5CerberusIntroLock ? cerberusBoss : null)
            : currentScene === 'chapter6_ambush'
              ? (c6AmbushStage === 'fighting' ? kangBoss : null)
              : currentScene === 'chapter4_boss_room' && c4BossPhase === 'fight_boss'
              ? spiderBoss
              : currentScene === 'chapter4_boss_room' && c4BossPhase === 'pvp'
                ? c4PvpEnemies.find((e) => e.rank && e.active) || null
                : null;
    document.body.classList.toggle('cafe-active', currentScene === 'chapter5_cafe');
    document.body.classList.toggle('cafe-portal-prompt', cafePortalPrompt);
    hud.updateBoss(
      activeHudBoss && !dialogueUI.isOpen() && !isModalPaused ? activeHudBoss : null
    );
    requestAnimationFrame(gameLoop);
  }

  requestAnimationFrame(gameLoop);
}

init().catch((err) => {
  console.error('Lỗi khởi tạo game:', err);
});
