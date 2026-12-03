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
} from './dungeon.js';
import { Player } from './player.js';
import { QuestManager } from './questManager.js';
import { StatueOfGodBoss } from './boss.js';
import { SceneManager } from './sceneManager.js';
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
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  const resizeCanvas = () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  };
  resizeCanvas();

  const gameData = await loadGameData();
  const playerCharId = gameData.metadata?.player_character_id ?? 'char_sung_jinwoo';
  const jinWooData = gameData.characters?.find((c) => c.id === playerCharId);
  const dodgeSkillData = gameData.skills?.find((s) => s.id === 'skill_dodge');
  const heavySlashData = gameData.skills?.find((s) => s.id === 'skill_heavy_slash');
  const statueBossData = gameData.bosses?.find((b) => b.id === 'boss_statue_of_god');

  const familyHospital = new FamilyHospitalRoomMap();
  const streetPlaza = new StreetPlazaMap();
  const portalPlaza = new PortalPlazaMap();
  const prologueCave = new PrologueCaveMap();
  const doubleDungeon = new Dungeon();
  const hospitalRoom = new HospitalRoomMap();
  const hospitalCorridor = new HospitalCorridorMap();
  const hospitalYard = new HospitalYardMap();
  const penaltyMap = new DesertPenaltyMap();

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

  const syncHudVisibility = () => {
    const visible = hudAllowed && !dialogueUI.isOpen() && !isModalPaused && !sceneManager.isTransitioning();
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

      const lvlRes = player.gainExp(rewards.exp ?? 0, inventory.getEquipmentBonuses());
      dialogueUI.showNotificationById('system_quest_complete', 4000);

      questManager.completeActiveQuest(false);
      questManager.startQuest('quest_goblin_cave');

      if (lvlRes.leveledUp) {
        dialogueUI.triggerDialogueById('dialogue_system_002');
        dialogueUI.triggerDialogueById('dialogue_goblin_001');
      }
    },
  });

  const boss = new StatueOfGodBoss(statueBossData, doubleDungeon);

  let statueHallReached = false;
  let hiddenGateTriggered = false;
  let chapter3PromptShown = false;
  let ddExploreTutDone = false;
  let ddDodgeTutDone = false;
  let ddPotionTutShown = false;
  let ddPotionTutDone = false;
  let ddPrevHp = 100;

  const dailyExercises = [
    { id: 'obj_pushups', label: 'Chống đẩy', count: 0, target: 100 },
    { id: 'obj_situps', label: 'Gập bụng', count: 0, target: 100 },
    { id: 'obj_squats', label: 'Squat', count: 0, target: 100 },
  ];
  let dailyStrengthIdx = 0;
  let dailyRunningKm = 0;
  let dailyCompleted = false;
  let dailyTimeLeft = 300; // 5-minute countdown
  let dailyOneMinWarned = false;
  let penaltyTriggered = false;

  const startPenaltyQuest = () => {
    if (penaltyTriggered) return;
    penaltyTriggered = true;
    player.isExercising = false;
    panels.closeAll();
    dialogueUI.clearQueue();
    dialogueUI.clearNotification();
    hud.setInteractPrompt(false);
    hud.setTutorialPrompt(false);
    hud.setQuestTimer(null);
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
        camera.snapTo(player, activeMap.width, activeMap.height);
      },
      () => {
        isModalPaused = false;
        hudAllowed = true;
        penaltyBannerEl?.classList.remove('hidden');
        syncHudVisibility();
        dialogueUI.showNotification(
          '[Bạn đã không hoàn thành nhiệm vụ.] Sinh tồn 2 phút trong Hầm Ngục Sa Mạc!',
          'danger',
          4000
        );
      }
    );
  };

  const finishPenaltySuccess = () => {
    penaltyBannerEl?.classList.add('hidden');
    sceneManager.startFadeOut(0.9, () => {
      currentScene = 'hospital_room';
      activeMap = hospitalRoom;
      vfx.clear();
      player.x = hospitalRoom.spawnPoint.x;
      player.y = hospitalRoom.spawnPoint.y;
      player.restoreFull();
      camera.snapTo(player, activeMap.width, activeMap.height);
      dailyTimeLeft = 300;
      dailyOneMinWarned = false;
      penaltyTriggered = false;
      sceneManager.startFadeIn(0.9, () => {
        dialogueUI.showNotification('Bạn đã sống sót qua Hầm Ngục Phạt!', 'success', 4000);
      });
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
    dailyCompleted = true;
    player.isExercising = false;
    hud.setQuestTimer(null);

    const dailyQuest = gameData.quests?.find((q) => q.id === 'quest_daily_training');
    const rewards = dailyQuest?.rewards || { exp: 100, gold: 50, items: [] };

    player.gold += rewards.gold ?? 0;
    for (const rewardItem of rewards.items || []) {
      inventory.addItem(rewardItem.item_id, rewardItem.quantity ?? 1);
    }

    const lvlRes = player.gainExp(rewards.exp ?? 0, inventory.getEquipmentBonuses());
    dialogueUI.showNotificationById('system_quest_complete', 4000);

    questManager.completeActiveQuest(false);
    questManager.startQuest('quest_goblin_cave');

    if (lvlRes.leveledUp) {
      dialogueUI.triggerDialogueById('dialogue_system_002');
      dialogueUI.triggerDialogueById('dialogue_goblin_001');
    }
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

    if ((inventory.items.get('item_small_health_potion') || 0) < 1) {
      inventory.addItem('item_small_health_potion', 1);
    }

    player.x = doubleDungeon.spawnPoint.x;
    player.y = doubleDungeon.spawnPoint.y;
    player.renderScale = 1;
    player.restoreFull();
    ddPrevHp = player.hp;
    camera.snapTo(player, activeMap.width, activeMap.height);
    allyTeam.placeFormation(player.x, player.y, 'double_dungeon_wander', 1);
    hudAllowed = true;
    isModalPaused = false;
    questManager.startQuest('quest_double_dungeon_enter');
    syncHudVisibility();
    sceneManager.triggerShake(8, 0.35);
    dialogueUI.showNotification('RẦM! Cánh cửa đá phía sau vừa đóng sầm lại!', 'warning', 3200);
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
      player.renderScale = 1.85;
      camera.snapTo(player, activeMap.width, activeMap.height);
      allyTeam.placeFormation(streetPlaza.teamPoint.x, streetPlaza.teamPoint.y, 'portal', 1.85);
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

  // Start at Scene 0: Character Selection (HUD hidden)
  hud.setSystemVisible(false);
  allyTeam.setMode('hidden');
  charSelectUI.show({
    onStart: enterFamilyHospital,
    onSkip: enterDoubleDungeon,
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
      allyTeam.placeFormation(streetPlaza.teamPoint.x, streetPlaza.teamPoint.y, 'portal');
      camera.snapTo(player, activeMap.width, activeMap.height);
    }
  });

  const openAwakeningModal = () => {
    sceneManager.setRedTint(0);
    dialogueUI.showAwakeningModal(() => {
      dialogueUI.showNotificationById('system_player_activation', 4000);
      hudAllowed = false;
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
                questManager.completeActiveQuest(true); // -> quest_daily_training
                dialogueUI.triggerDialogueById('dialogue_system_001');
                syncHudVisibility();
              });
            },
          });
        });
      });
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
        boss.start();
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
          doubleDungeon.centerX + (Math.random() - 0.5) * 480,
          doubleDungeon.centerY - 420,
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
    else if (toggleKey === 'KeyI') panels.toggle('inventory');
    else if (toggleKey === 'KeyK') panels.toggle('skills');
    else if (toggleKey === 'Escape') panels.closeAll();
  }

  let lastTime = performance.now();

  function gameLoop(now) {
    const rawDt = (now - lastTime) / 1000;
    lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0), MAX_DT);
    const timeSec = now / 1000;

    sceneManager.update(dt);
    vfx.update(dt);
    handlePanelHotkeys();

    if (currentScene === 'hospital_room') {
      hospitalRoom.update(dt);
    } else if (currentScene === 'hospital_corridor') {
      hospitalCorridor.update(dt);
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
      } else if (currentScene === 'portal_plaza') {
        if (portalReadyToEnter && input.consumeInteract()) {
          enterPrologueCave();
        }
      } else if (currentScene !== 'street_plaza' && !player.isExercising) {
        player.update(dt, input, activeMap, camera);

        if (input.consumeUsePotion()) {
          if (inventory.useConsumable('item_small_health_potion', player)) {
            ddPotionTutDone = true;
            vfx.spawnPixelSparks(player.x, player.y - 16, '#34d399', 12, 1.1);
            dialogueUI.showNotification('Đã dùng Bình máu nhỏ (+50 HP).', 'success', 2200);
          } else if ((inventory.items.get('item_small_health_potion') || 0) > 0 && player.hp >= player.maxHp) {
            dialogueUI.showNotification('HP đã đầy, không cần dùng Bình máu.', 'important', 1800);
          }
        }

        if (input.consumeHeavySlash()) {
          const targetList =
            currentScene === 'prologue_cave'
              ? prologueCave.enemies
              : currentScene === 'desert_penalty'
                ? penaltyMap.enemies
                : [];
          const hsRes = player.performHeavySlash(targetList, vfx);
          if (hsRes.status === 'no_mp') {
            dialogueUI.showNotificationById('system_insufficient_mp', 2500);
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
            player.performWeakAttack(penaltyMap.enemies, vfx);
          }
          penaltyMap.update(dt, player, vfx);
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
        } else if (currentScene === 'double_dungeon') {
          allyTeam.update(
            dt,
            player,
            [],
            {
              x: doubleDungeon.centerX,
              y: doubleDungeon.centerY + doubleDungeon.arenaRadius - 30,
            },
            vfx
          );
          if (boss.active) {
            boss.update(dt, player, bossCallbacks);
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
      const canInteract = inspectingQuest && !dialogueUI.isOpen() && !panels.isOpen();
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
            allyTeam.setGatherTarget(doubleDungeon.altarCenter);
            allyTeam.setMode('double_dungeon_gather');
            dialogueUI.triggerDialogueById('dialogue_double_dungeon_call_team');
            dialogueUI.triggerDialogueById('dialogue_double_dungeon_003', {
              rules: THREE_RULES,
              onClose: () => {
                questManager.completeActiveQuest(true); // -> quest_double_dungeon_survive
                allyTeam.setMode('flee');
                boss.start();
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

      if (isDailyActive && !penaltyTriggered) {
        dailyTimeLeft = Math.max(0, dailyTimeLeft - dt);
        hud.setQuestTimer(dailyTimeLeft, dailyTimeLeft <= 60);
        if (!dailyOneMinWarned && dailyTimeLeft <= 60) {
          dailyOneMinWarned = true;
          dialogueUI.showNotification('Cảnh báo: Chỉ còn 1 phút để hoàn thành Nhiệm vụ hằng ngày!', 'warning', 3500);
        }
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

        if (currentScene === 'hospital_room') {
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
          } else {
            hud.setInteractPrompt(false);
          }
        } else if (currentScene === 'hospital_yard') {
          const nearCorridorDoor =
            !dialogueUI.isOpen() && !panels.isOpen() && hospitalYard.isNearCorridorDoor(player.x, player.y);
          const isGoblinReady = questManager.getActiveQuestId() === 'quest_goblin_cave';
          const nearExit =
            isGoblinReady &&
            !dialogueUI.isOpen() &&
            !panels.isOpen() &&
            hospitalYard.isNearExitDoor(player.x, player.y);

          if (nearCorridorDoor) {
            hud.setInteractPrompt(true, 'Nhấn [F] hoặc [E] để vào Hành lang');
            if (input.consumeInteract()) {
              transitionHospitalSubmap('hospital_corridor', hospitalCorridor, hospitalCorridor.fromYardSpawn);
            }
          } else if (nearExit) {
            hud.setInteractPrompt(true, 'Cửa ra Chương 3: Hang động Goblin (Nhấn [F] / [E])');
            if (input.consumeInteract() && !chapter3PromptShown) {
              chapter3PromptShown = true;
              dialogueUI.showNotification('Chương 3: Hang động Goblin sẽ mở ở chặng tiếp theo!', 'important', 4000);
            }
          } else {
            hud.setInteractPrompt(false);
          }
        }
      }
    }

    // Render world
    ctx.fillStyle = '#060911';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (currentScene !== 'profile' && currentScene !== 'char_select') {
      const shake = sceneManager.getShakeOffset();
      const streetDialogueOffsetY = currentScene === 'street_plaza' && dialogueUI.isOpen() ? -55 : 0;
      ctx.save();
      ctx.translate(shake.x, shake.y + streetDialogueOffsetY);

      activeMap.renderFloor(ctx, camera, timeSec);

      if (currentScene === 'double_dungeon' && boss.active) {
        boss.renderFloorTelegraphs(ctx, camera);
      }

      const renderables = [
        ...activeMap.getYSortRenderables(currentScene === 'double_dungeon' ? boss.getEyeGlow() : 0),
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

      ctx.restore();
    }

    sceneManager.renderOverlay(ctx, canvas.width, canvas.height);

    hud.update(player);
    hud.updatePotionSlot(inventory.items.get('item_small_health_potion') || 0);
    hud.updateBoss(
      currentScene === 'double_dungeon' && !dialogueUI.isOpen() && !isModalPaused ? boss : null
    );
    requestAnimationFrame(gameLoop);
  }

  requestAnimationFrame(gameLoop);
}

init().catch((err) => {
  console.error('Lỗi khởi tạo game:', err);
});
