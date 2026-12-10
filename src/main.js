import { InputHandler } from './input.js';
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
  DroppedItem,
} from './dungeon.js';
import { Player } from './player.js';
import { QuestManager } from './questManager.js';
import { StatueOfGodBoss, KasakaBoss, SpiderBoss, CerberusBoss } from './boss.js';
import {
  createHapjeongEnemies,
  createCrystalTunnelSpiders,
  createHwangPvpSquad,
} from './enemy.js';
import {
  SceneManager,
  unlockChapterProgress,
  unlockAllChaptersTemp,
  recordCartenonSurvivors,
} from './sceneManager.js';
import { InventoryManager } from './inventory.js';
import { AllyTeam, Chapter4RaidTeam } from './ally.js';
import { VFXManager } from './vfx.js';
import { DesertPenaltyMap } from './penalty.js';
import { SystemHUD } from '../ui/hud.js';
import { DialogueSystem } from '../ui/dialogue.js';
import { SystemPanels } from '../ui/panels.js';
import { CharacterSelectUI, PrologueProfileUI } from '../ui/prologue.js';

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
  const statueBossData = gameData.bosses?.find((b) => b.id === 'boss_statue_of_god');
  const kasakaBossData = gameData.bosses?.find((b) => b.id === 'boss_kasaka');
  const spiderBossData = gameData.bosses?.find((b) => b.id === 'boss_giant_spider');
  const cerberusBossData = gameData.bosses?.find((b) => b.id === 'boss_cerberus');

  const familyHospital = new FamilyHospitalRoomMap();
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
  const c4ApartmentMap = new Chapter4Map('apartment');
  const c4GateMap = new Chapter4Map('construction_site');
  const c4TunnelMap = new Chapter4Map('crystal_cave_tunnel');
  const c4BossRoomMap = new Chapter4Map('spider_boss_room');
  const seoulCafeMap = new SeoulCafeMap();
  const demonCastleMap = new DemonCastleMap();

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

  const camera = new Camera(canvas.width, canvas.height);
  camera.snapTo(player, activeMap.width, activeMap.height);

  const input = new InputHandler(canvas);
  const sceneManager = new SceneManager();
  const allyTeam = new AllyTeam();
  const c4RaidTeam = new Chapter4RaidTeam();
  const vfx = new VFXManager();
  const hud = new SystemHUD(null);
  const questManager = new QuestManager(gameData.quests, hud);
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

  const panels = new SystemPanels(gameData, player, inventory, {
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
  });

  const boss = new StatueOfGodBoss(statueBossData, doubleDungeon);
  const kasakaBoss = new KasakaBoss(kasakaBossData, hapjeongZone3);
  const spiderBoss = new SpiderBoss(spiderBossData, c4BossRoomMap);
  const cerberusBoss = new CerberusBoss(cerberusBossData, demonCastleMap);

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
  let droppedItems = [];
  let debugHitboxMode = false;
  let hitStopTimer = 0;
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

  const playSoundTone = (type, startFreq, endFreq, durSec, peakGain = 0.09) => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const actx = new AudioCtx();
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
        dialogueUI.showNotification(
          'Đến bàn góc trên bên phải và nhấn [E] trước ghế trống để ngồi nói chuyện với Yoo Jin-Ho.',
          'important',
          4500
        );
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

  // Dev console helper to temporarily unlock all 4 chapters for testing
  window.unlockAllChapters = () => {
    unlockAllChaptersTemp();
    charSelectUI.renderChapters(true);
    console.info('[DEV] Đã mở khóa tạm cả 4 chương.');
    return 4;
  };
  window.__testQuestComplete = () => vfx.playQuestComplete();
  window.__testPenaltyWarp = () => startPenaltyQuest();
  window.__testPenaltyReturn = () => finishPenaltySuccess();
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
    onStart: (chosenChapter = 1) => {
      if (chosenChapter === 5) {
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
    },
    onSkip: () => {
      resetSessionState();
      enterDoubleDungeon();
    },
    onDevUnlock: () => {
      dialogueUI.showNotification('[DEV] Đã mở khóa tạm thời cả 4 Chương (1–4)!', 'important', 3200);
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
    onGuardianStep: () => {
      sceneManager.triggerShake(2.5, 0.08);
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
    if (
      !toggleKey ||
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
    else if (toggleKey === 'KeyI') {
      hud.setInventoryAlert(false);
      panels.toggle('inventory');
    } else if (toggleKey === 'KeyK') panels.toggle('skills');
    else if (toggleKey === 'Escape') panels.closeAll();
  }

  let lastTime = performance.now();

  function gameLoop(now) {
    const rawDt = (now - lastTime) / 1000;
    lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0), MAX_DT);
    const timeSec = now / 1000;

    if (input.consumeDebugToggle()) {
      debugHitboxMode = !debugHitboxMode;
    }

    sceneManager.update(dt);
    vfx.update(dt);
    player.updateVisualEffects(dt, activeMap);
    handlePanelHotkeys();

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

    if (hitStopTimer > 0) {
      hitStopTimer = Math.max(0, hitStopTimer - dt);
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
      currentScene === 'chapter4_gate' ||
      currentScene === 'chapter4_tunnel' ||
      currentScene === 'chapter4_boss_room' ||
      currentScene === 'chapter5_demon_castle'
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
      } else if (dialogueUI.isOpen()) {
        if (currentScene === 'chapter4_boss_room' && c4BossPhase === 'victory') {
          c4RaidTeam.update(dt, player, [], c4BossRoomMap, vfx);
        }
        if (input.consumeDash()) {
          dialogueUI.advance();
        }
        input.consumeInteract();
        input.consumeAttack();
        input.consumeDashStrike();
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
              doubleDungeon.statuesShaking = true;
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
        input.consumeInteract();
        input.consumeAttack();
        input.consumeDash();
        input.consumeDashStrike();
        if (c5SeatStage === 'walking_to_seat') {
          const tx = seoulCafeMap.seatPos.x;
          const ty = seoulCafeMap.seatPos.y;
          const dx = tx - player.x;
          const dy = ty - player.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 6) {
            const step = Math.min(dist, 195 * dt);
            player.x += (dx / dist) * step;
            player.y += (dy / dist) * step;
            player.isMoving = true;
            player.walkTime += dt;
            if (Math.abs(dx) > 2) player.facing = dx >= 0 ? 1 : -1;
          } else {
            player.x = tx;
            player.y = ty;
            player.isMoving = false;
            player.isSitting = true;
            player.facing = 1;
            seoulCafeMap.jinhoNpc.facing = -1;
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
          const tx = seoulCafeMap.standPos.x;
          const ty = seoulCafeMap.standPos.y;
          const dx = tx - player.x;
          const dy = ty - player.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 6) {
            const step = Math.min(dist, 195 * dt);
            player.x += (dx / dist) * step;
            player.y += (dy / dist) * step;
            player.isMoving = true;
            player.walkTime += dt;
          } else {
            player.x = tx;
            player.y = ty;
            player.isMoving = false;
            player.isSitting = false;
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

        if (input.consumeUsePotion()) {
          if (inventory.useConsumable('item_small_health_potion', player)) {
            ddPotionTutDone = true;
            hud.triggerSkillCast('potion');
            vfx.spawnPixelSparks(player.x, player.y - 16, '#34d399', 12, 1.1);
            dialogueUI.showNotification('Đã dùng Bình máu nhỏ (+50 HP).', 'success', 2200);
          } else if ((inventory.items.get('item_small_health_potion') || 0) > 0 && player.hp >= player.maxHp) {
            dialogueUI.showNotification('HP đã đầy, không cần dùng Bình máu.', 'important', 1800);
          }
        }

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
                : currentScene.startsWith('chapter4_')
                  ? c4Targets
                  : hapjeongTargets;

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

        if (currentScene === 'prologue_cave') {
          if (input.consumeAttack(true) && player.performWeakAttack(prologueCave.enemies, vfx)) {
            hud.triggerSkillCast('attack');
          }
          prologueCave.updateEnemies(dt, player, vfx, allyTeam.allies, {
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
              hitStopTimer = atkRes.hitStop;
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
              hitStopTimer = atkRes.hitStop;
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
                player.gold += 250;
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
              hitStopTimer = atkRes.hitStop;
              if (atkRes.critHit) sceneManager.triggerShake(4.5, 0.12);
            }
          }
          c4RaidTeam.update(dt, player, c4TunnelEnemies, c4TunnelMap, vfx);
          for (const e of c4TunnelEnemies) {
            e.update(dt, player, c4TunnelMap, vfx, {
              onDeath: (deadSp) => awardPlayerExp(deadSp.expReward),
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
                hitStopTimer = atkRes.hitStop;
                if (atkRes.critHit) sceneManager.triggerShake(5.5, 0.14);
              }
            }
          } else {
            input.consumeAttack();
          }

          if (c4BossPhase === 'fight_boss') {
            for (const m of c4BossRoomMinions) {
              m.update(dt, player, c4BossRoomMap, vfx, {
                onDeath: (d) => awardPlayerExp(d.expReward),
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
                inventory.addItem('item_c_rank_mana_crystal', 1);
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
              hitStopTimer = atkRes.hitStop;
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
                player.gold += 850;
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
      }
    }

    camera.update(player, activeMap.width, activeMap.height, dt, dialogueUI.isOpen());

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
      const canAct = !dialogueUI.isOpen() && !panels.isOpen() && c5SeatStage === 'idle';
      const nearCashier = canAct && seoulCafeMap.isNearCashier(player.x, player.y);
      const nearSeat = canAct && !c5MeetingDone && seoulCafeMap.isNearMeetingSeat(player.x, player.y);
      const nearPortal =
        canAct && c5RedPortalOpen ? seoulCafeMap.getActivePortalNear(player.x, player.y, c5RedPortalOpen) : null;

      if (nearSeat) {
        hud.setInteractPrompt(true, 'Nhấn [E] hoặc [F] — Ngồi xuống bàn chuyện với Yoo Jin-Ho');
        if (input.consumeInteract()) {
          hud.setInteractPrompt(false);
          c5SeatStage = 'walking_to_seat';
        }
      } else if (nearCashier) {
        hud.setInteractPrompt(true, 'Nhấn [E] hoặc [F] — Nói chuyện với Thu ngân Quán Cà Phê');
        if (input.consumeInteract()) {
          hud.setInteractPrompt(false);
          dialogueUI.triggerDialogueById('dialogue_c5_cafe_cashier');
        }
      } else if (nearPortal) {
        hud.setInteractPrompt(true, `Nhấn [E] hoặc [F] — ${nearPortal.label}`);
        if (input.consumeInteract()) {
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
          vfx.playQuestComplete();
          dialogueUI.triggerDialogueById('dialogue_c5_ch6_teaser', {
            onClose: () => {
              sceneManager.startBlackCaptionSequence(
                0.75,
                1.6,
                0.75,
                '[ CHƯƠNG 5 HOÀN TẤT — HẸN GẶP LẠI TẠI CHƯƠNG 6: KANG TAE-SHIK ]',
                () => {
                  isModalPaused = true;
                  hudAllowed = false;
                  syncHudVisibility();
                  currentScene = 'char_select';
                  charSelectUI.show({
                    onStart: (chosenChapter = 1) => {
                      if (chosenChapter === 5) startChapter5Bootstrap();
                      else if (chosenChapter === 4) startChapter4Bootstrap();
                      else if (chosenChapter === 3) startChapter3Bootstrap();
                      else if (chosenChapter === 2) {
                        resetSessionState();
                        startHospitalChapter2({ unlockedJustNow: false });
                      } else {
                        resetSessionState();
                        enterFamilyHospital();
                      }
                    },
                    onSkip: () => {
                      resetSessionState();
                      enterDoubleDungeon();
                    },
                    onDevUnlock: () => {
                      dialogueUI.showNotification('[DEV] Đã mở khóa tạm thời cả 5 Chương (1–5)!', 'important', 3200);
                    },
                    onResetProgress: () => {
                      dialogueUI.showNotification('Đã đặt lại tiến độ mở khóa chương về Chương 1.', 'important', 2800);
                    },
                  });
                },
                () => {
                  dialogueUI.showNotification('Chúc mừng! Bạn đã hoàn tất toàn bộ Chương 5!', 'success', 4800);
                }
              );
            },
          });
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
                    : currentScene === 'chapter4_gate'
                      ? c4GateMeetingDone
                      : currentScene === 'chapter4_tunnel'
                        ? c4TunnelCleared
                        : currentScene === 'chapter4_boss_room'
                          ? c4EmergencyDone
                        : currentScene === 'chapter5_interrogation'
                          ? false
                          : currentScene === 'chapter5_cafe'
                            ? c5RedPortalOpen
                            : c5ExitPortalOpen;
      if (currentScene === 'chapter5_cafe') {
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
        } else if (c4BossPhase === 'pvp') {
          for (const e of c4PvpEnemies) e.renderFloorTelegraph?.(ctx, camera);
        }
      } else if (currentScene === 'chapter5_demon_castle' && cerberusBoss.active) {
        cerberusBoss.renderFloorEffects(ctx, camera, timeSec, vfx);
      }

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
        currentScene === 'hapjeong_boss_room' || currentScene === 'chapter5_demon_castle'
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
          timeSec
        ),
        ...(currentScene === 'double_dungeon' && boss.active ? boss.getYSortRenderables() : []),
        ...(currentScene === 'hapjeong_boss_room' && kasakaBoss.active ? kasakaBoss.getYSortRenderables() : []),
        ...(currentScene === 'chapter4_boss_room' ? spiderBoss.getYSortRenderables() : []),
        ...(currentScene === 'chapter5_demon_castle' ? cerberusBoss.getYSortRenderables() : []),
        ...c4EnemyRenderables,
        ...hapjeongEnemyRenderables,
        ...droppedRenderables,
        ...c5ActorRenderables,
        ...allyTeam.getYSortRenderables(),
        ...c4RaidTeam.getYSortRenderables(),
        { baseY: player.y + 12, draw: (c, cam) => player.render(c, cam) },
      ];
      renderables.sort((a, b) => a.baseY - b.baseY);
      for (const item of renderables) {
        item.draw(ctx, camera, timeSec);
      }

      activeMap.renderLighting(ctx, camera, player, allyTeam.getAllActiveUnits(), timeSec);
      activeMap.renderPortalLabels?.(ctx, camera, timeSec, hapjeongClearedFlag);

      if (currentScene === 'double_dungeon' && boss.active) {
        boss.renderAirBeams(ctx, camera);
      }

      vfx.render(ctx, camera);

      if (debugHitboxMode && typeof activeMap.renderDebugOverlay === 'function') {
        activeMap.renderDebugOverlay(ctx, camera, input.getMouseWorld(camera));
      }

      ctx.restore();
    }

    sceneManager.applySpatialWarpEffect(ctx, canvas.width, canvas.height);
    sceneManager.renderOverlay(ctx, canvas.width, canvas.height);
    vfx.renderScreenEffects(ctx, canvas.width, canvas.height);

    hud.update(player);
    hud.updatePotionSlot(inventory.items.get('item_small_health_potion') || 0);
    const activeHudBoss =
      currentScene === 'double_dungeon'
        ? boss
        : currentScene === 'hapjeong_boss_room'
          ? kasakaBoss
          : currentScene === 'chapter5_demon_castle'
            ? (!c5CerberusIntroLock ? cerberusBoss : null)
            : currentScene === 'chapter4_boss_room' && c4BossPhase === 'fight_boss'
              ? spiderBoss
              : currentScene === 'chapter4_boss_room' && c4BossPhase === 'pvp'
                ? c4PvpEnemies.find((e) => e.rank && e.active) || null
                : null;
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
