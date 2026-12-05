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
  HapjeongSubwayMap,
  DroppedItem,
} from './dungeon.js';
import { Player } from './player.js';
import { QuestManager } from './questManager.js';
import { StatueOfGodBoss, KasakaBoss } from './boss.js';
import { createHapjeongEnemies } from './enemy.js';
import {
  SceneManager,
  unlockChapterProgress,
  unlockAllChaptersTemp,
} from './sceneManager.js';
import { InventoryManager } from './inventory.js';
import { AllyTeam } from './ally.js';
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
  const statueBossData = gameData.bosses?.find((b) => b.id === 'boss_statue_of_god');
  const kasakaBossData = gameData.bosses?.find((b) => b.id === 'boss_kasaka');

  const familyHospital = new FamilyHospitalRoomMap();
  const streetPlaza = new StreetPlazaMap();
  const portalPlaza = new PortalPlazaMap();
  const prologueCave = new PrologueCaveMap();
  const doubleDungeon = new Dungeon();
  const hospitalRoom = new HospitalRoomMap();
  const hospitalCorridor = new HospitalCorridorMap();
  const hospitalYard = new HospitalYardMap();
  const penaltyMap = new DesertPenaltyMap();
  const hapjeongZone1 = new HapjeongSubwayMap('zone1');
  const hapjeongZone2 = new HapjeongSubwayMap('zone2');
  const hapjeongZone3 = new HapjeongSubwayMap('zone3');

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

  const camera = new Camera(canvas.width, canvas.height);
  camera.snapTo(player, activeMap.width, activeMap.height);

  const input = new InputHandler(canvas);
  const sceneManager = new SceneManager();
  const allyTeam = new AllyTeam();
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
    onUseDungeonKey: () => {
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

  let statueHallReached = false;
  let hiddenGateTriggered = false;
  let chapter3Eligible = false;
  let chapter3KeyGranted = false;
  let chapter3PortalOpen = false;
  let hapjeongEnemies = { zone1: [], zone2: [] };
  let hapjeongZone1Cleared = false;
  let hapjeongAlphaDefeated = false;
  let hapjeongBossIntroPlayed = false;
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

    sceneManager.setRedTint(0.45);
    sceneManager.triggerShake(14, 0.7);

    sceneManager.startBlackCaptionSequence(
      1.2,
      1.4,
      0.9,
      '[Kích hoạt hình phạt: Hầm Ngục Sa Mạc — Sống sót 2:00]',
      () => {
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
      () => {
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
      }
    );
  };

  const finishPenaltySuccess = () => {
    penaltyBannerEl?.classList.add('hidden');
    hud.setDailyWarning(null);
    sceneManager.startFadeOut(0.9, () => {
      currentScene = 'hospital_room';
      activeMap = hospitalRoom;
      vfx.clear();
      player.x = hospitalRoom.spawnPoint.x;
      player.y = hospitalRoom.spawnPoint.y;
      player.restoreFull();
      camera.snapTo(player, activeMap.width, activeMap.height);
      dailyTimeLeft = 300;
      penaltyTriggered = false;
      sceneManager.startFadeIn(0.9, () => {
        grantDailyRewardChest({ fromPenalty: true });
      });
    });
  };

  const enterHapjeongZone = (nextScene, mapObj, customSpawn = null, onEntered = null) => {
    if (sceneManager.isTransitioning()) return;
    hud.setInteractPrompt(false);
    sceneManager.startFadeOut(0.45, () => {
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
      sceneManager.startFadeIn(0.45, () => {
        onEntered?.();
      });
    });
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

  let portalReadyToEnter = false;

  const enterPrologueCave = () => {
    if (!portalReadyToEnter || sceneManager.isTransitioning()) return;
    portalReadyToEnter = false;
    portalEnterWrapEl?.classList.add('hidden');
    hud.setInteractPrompt(false);

    sceneManager.startBlackCaptionSequence(
      1.5,
      1.3,
      0.9,
      'Hầm ngục Hạng E — Chuyến đột kích thường lệ...',
      () => {
        currentScene = 'prologue_cave';
        activeMap = prologueCave;
        player.x = prologueCave.spawnPoint.x;
        player.y = prologueCave.spawnPoint.y;
        player.restoreFull();
        camera.snapTo(player, activeMap.width, activeMap.height);
        allyTeam.placeFormation(player.x, player.y - 40, 'follow_combat');
        hudAllowed = true;
        questManager.startQuest('quest_prologue_raid');
        syncHudVisibility();
      },
      () => {
        dialogueUI.triggerDialogueByEvent('prologue_cave_start');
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
    chapter3Eligible = false;
    chapter3KeyGranted = false;
    chapter3PortalOpen = false;
    hospitalYard.portalActive = false;
    hapjeongEnemies = { zone1: [], zone2: [] };
    hapjeongZone1Cleared = false;
    hapjeongAlphaDefeated = false;
    hapjeongBossIntroPlayed = false;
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
    hitStopTimer = 0;
    playerWaterSplashCd = 0;

    boss.active = false;
    kasakaBoss.stop();
    doubleDungeon.resetExploration();
    penaltyMap.reset();

    inventory.resetToLoadout(starterItems, equipIds);
    player.resetForNewSession(jinWooData, gameData.game_settings, inventory.getEquipmentBonuses());
    questManager.reset();
    panels.resetTraining();
    panels.closeAll();
    dialogueUI.clearQueue();
    dialogueUI.clearNotification();
    vfx.clear();
    sceneManager.clearDelayedEvents();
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
          '[KHỞI ĐẦU CHƯƠNG 3] Sẵn sàng chiến đấu! Đánh thường [J]/Click · Trảm Kích [Q] · Né [Space] · Hồi máu [1]',
          'important',
          4200
        );
        dialogueUI.triggerDialogueById('dialogue_hapjeong_enter_zone1');
      }
    );
  };

  // Dev console helper to temporarily unlock all 3 chapters for testing
  window.unlockAllChapters = () => {
    unlockAllChaptersTemp();
    charSelectUI.renderChapters(true);
    console.info('[DEV] Đã mở khóa tạm cả 3 chương.');
    return 3;
  };

  // Start at Scene 0: Character Selection (HUD hidden)
  hud.setSystemVisible(false);
  allyTeam.setMode('hidden');
  charSelectUI.show({
    onStart: (chosenChapter = 1) => {
      if (chosenChapter === 3) {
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
      dialogueUI.showNotification('[DEV] Đã mở khóa tạm thời Chương 1, 2 và 3!', 'important', 3000);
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
      vfx.spawnPixelExplosion(player.x, player.y, 220, '#ef4444', '#ffffff');
    },
    onBeamImpact: (hz) => {
      sceneManager.triggerShake(6, 0.45);
      if (hz.kind === 'beam') {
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
      vfx.spawnPixelSparks(bx - 36, by, '#64748b', 18, 1.25);
      vfx.spawnPixelSparks(bx + 36, by, '#0f172a', 18, 1.25);
      dialogueUI.triggerDialogueById('dialogue_double_dungeon_boss_stands');
    },
    onScriptedNearDeath: () => {
      questManager.completeObjective('obj_reach_ending');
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
      currentScene === 'hapjeong_boss_room'
    ) {
      activeMap.update?.(dt, vfx);
    }

    if (!isModalPaused && !sceneManager.isTransitioning() && currentScene !== 'profile' && currentScene !== 'char_select') {
      if (panels.isOpen()) {
        if (panels.activePanel === 'training' && input.consumeDash()) {
          panels.advanceTrainingRep();
        }
        input.consumeInteract();
        input.consumeAttack();
      } else if (dialogueUI.isOpen()) {
        if (input.consumeDash()) {
          dialogueUI.advance();
        }
        input.consumeInteract();
        input.consumeAttack();
      } else if (hospitalReactionLock || penaltyIntroLock) {
        input.consumeInteract();
        input.consumeAttack();
        input.consumeDash();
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
        allyTeam.update(dt, player, [], null, vfx);
        if (allyTeam.haveAllGathered() || altarGatherTimer >= 4.5) {
          altarCutsceneStage = 'idle';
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
      } else if (currentScene === 'portal_plaza') {
        if (portalReadyToEnter && input.consumeInteract()) {
          enterPrologueCave();
        }
      } else if (currentScene !== 'street_plaza' && !player.isExercising && hitStopTimer <= 0) {
        player.update(dt, input, activeMap, camera);

        if (playerWaterSplashCd > 0) playerWaterSplashCd -= dt;
        if (player.isMoving && playerWaterSplashCd <= 0 && activeMap.isNearWaterSplash?.(player.x, player.y)) {
          playerWaterSplashCd = 0.25;
          vfx.spawnWaterSplash(player.x, player.y + 8, 3);
        }

        if (input.consumeUsePotion()) {
          if (inventory.useConsumable('item_small_health_potion', player)) {
            ddPotionTutDone = true;
            vfx.spawnPixelSparks(player.x, player.y - 16, '#34d399', 12, 1.1);
            dialogueUI.showNotification('Đã dùng Bình máu nhỏ (+50 HP).', 'success', 2200);
          } else if ((inventory.items.get('item_small_health_potion') || 0) > 0 && player.hp >= player.maxHp) {
            dialogueUI.showNotification('HP đã đầy, không cần dùng Bình máu.', 'important', 1800);
          }
        }

        const hapjeongTargets =
          currentScene === 'hapjeong_zone1'
            ? hapjeongEnemies.zone1
            : currentScene === 'hapjeong_zone2'
              ? hapjeongEnemies.zone2
              : currentScene === 'hapjeong_boss_room' && kasakaBoss.active && !kasakaBoss.dissolving
                ? [kasakaBoss]
                : [];

        if (input.consumeHeavySlash()) {
          const targetList =
            currentScene === 'prologue_cave'
              ? prologueCave.enemies
              : currentScene === 'desert_penalty'
                ? penaltyMap.getTargetableEnemies()
                : hapjeongTargets;
          const hsRes = player.performHeavySlash(targetList, vfx, activeMap);
          if (hsRes.status === 'no_mp') {
            dialogueUI.showNotificationById('system_insufficient_mp', 2500);
          } else if (hsRes.hits > 0) {
            hitStopTimer = hsRes.hitStop || 0.05;
            sceneManager.triggerShake(6, 0.16);
          }
        }

        if (currentScene === 'prologue_cave') {
          if (input.consumeAttack()) {
            player.performWeakAttack(prologueCave.enemies, vfx);
          }
          prologueCave.updateEnemies(dt, player, vfx, allyTeam.allies);
          allyTeam.update(dt, player, prologueCave.enemies, null, vfx);
        } else if (currentScene === 'desert_penalty') {
          if (input.consumeAttack()) {
            player.performWeakAttack(penaltyMap.getTargetableEnemies(), vfx);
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
          if (input.consumeAttack()) {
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
          if (input.consumeAttack()) {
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
        } else if (currentScene === 'double_dungeon') {
          allyTeam.update(
            dt,
            player,
            [],
            {
              x: doubleDungeon.sealedDoorPos.x,
              y: doubleDungeon.sealedDoorPos.y - 45,
            },
            vfx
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
      }
      if (
        !hiddenGateTriggered &&
        prologueCave.allGoblinsCleared() &&
        prologueCave.isNearHiddenGate(player.x, player.y)
      ) {
        hiddenGateTriggered = true;
        questManager.completeObjective('obj_enter_hidden_gate');
        dialogueUI.triggerDialogueByEvent('prologue_hidden_gate', {
          onClose: () => {
            sceneManager.startFadeOut(0.85, () => {
              enterDoubleDungeon();
              sceneManager.startFadeIn(0.85);
            });
          },
        });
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
            sceneManager.startFadeOut(0.75, () => {
              currentScene = 'hospital_yard';
              activeMap = hospitalYard;
              vfx.clear();
              player.x = hospitalYard.exitDoor.x;
              player.y = hospitalYard.exitDoor.y - 52;
              player.restoreFull();
              camera.snapTo(player, activeMap.width, activeMap.height);
              sceneManager.startFadeIn(0.75, () => {
                dialogueUI.showNotification(
                  'Hoàn thành Hầm Ngục Tức Thời — Ga Hapjeong!',
                  'success',
                  4200
                );
              });
            });
          }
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
        currentScene === 'hapjeong_zone1'
          ? true
          : currentScene === 'hapjeong_zone2'
            ? hapjeongAlphaDefeated
            : kasakaBoss.defeated;
      activeMap.renderFloor(ctx, camera, timeSec, hapjeongClearedFlag);
      vfx.renderFloor(ctx, camera);

      if (currentScene === 'double_dungeon' && boss.active) {
        boss.renderFloorTelegraphs(ctx, camera);
      } else if (currentScene === 'hapjeong_zone1' || currentScene === 'hapjeong_zone2') {
        const list = currentScene === 'hapjeong_zone1' ? hapjeongEnemies.zone1 : hapjeongEnemies.zone2;
        for (const e of list) e.renderFloorTelegraph(ctx, camera);
      } else if (currentScene === 'hapjeong_boss_room' && kasakaBoss.active) {
        kasakaBoss.renderFloorTelegraphs(ctx, camera, timeSec);
      }

      const hapjeongEnemyRenderables =
        currentScene === 'hapjeong_zone1' || currentScene === 'hapjeong_zone2'
          ? (currentScene === 'hapjeong_zone1' ? hapjeongEnemies.zone1 : hapjeongEnemies.zone2)
              .filter((e) => !e.dead)
              .map((e) => ({ baseY: e.y + 12, draw: (c, cam, t) => e.draw(c, cam, t) }))
          : [];

      const droppedRenderables =
        currentScene === 'hapjeong_boss_room'
          ? droppedItems
              .filter((d) => !d.collected)
              .map((d) => ({
                baseY: d.y + 8,
                draw: (c, cam, t) => d.draw(c, cam, t, d.canPickup(player.x, player.y)),
              }))
          : [];

      const renderables = [
        ...activeMap.getYSortRenderables(
          currentScene === 'double_dungeon' ? Math.max(boss.getEyeGlow(), altarEyeFlare) : 0
        ),
        ...(currentScene === 'double_dungeon' && boss.active ? boss.getYSortRenderables() : []),
        ...(currentScene === 'hapjeong_boss_room' && kasakaBoss.active ? kasakaBoss.getYSortRenderables() : []),
        ...hapjeongEnemyRenderables,
        ...droppedRenderables,
        ...allyTeam.getYSortRenderables(),
        { baseY: player.y + 12, draw: (c, cam) => player.render(c, cam) },
      ];
      renderables.sort((a, b) => a.baseY - b.baseY);
      for (const item of renderables) {
        item.draw(ctx, camera, timeSec);
      }

      activeMap.renderLighting(ctx, camera, player);

      if (currentScene === 'double_dungeon' && boss.active) {
        boss.renderAirBeams(ctx, camera);
      }

      vfx.render(ctx, camera);

      if (debugHitboxMode && typeof activeMap.renderDebugOverlay === 'function') {
        activeMap.renderDebugOverlay(ctx, camera, input.getMouseWorld(camera));
      }

      ctx.restore();
    }

    sceneManager.renderOverlay(ctx, canvas.width, canvas.height);

    hud.update(player);
    hud.updatePotionSlot(inventory.items.get('item_small_health_potion') || 0);
    const activeHudBoss =
      currentScene === 'double_dungeon'
        ? boss
        : currentScene === 'hapjeong_boss_room'
          ? kasakaBoss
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
