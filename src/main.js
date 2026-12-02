import { InputHandler } from './input.js';
import { Camera } from './camera.js';
import { Dungeon } from './dungeon.js';
import { Player } from './player.js';
import { QuestManager } from './questManager.js';
import { StatueOfGodBoss } from './boss.js';
import { SystemHUD } from '../ui/hud.js';
import { DialogueSystem } from '../ui/dialogue.js';

const MAX_DT = 0.05; // Cap dt to prevent wall tunneling on tab switch

const THREE_RULES = [
  '1. Worship the God.',
  '2. Praise the God.',
  '3. Prove Your Faith.',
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
  const statueBossData = gameData.bosses?.find((b) => b.id === 'boss_statue_of_god');

  const dungeon = new Dungeon();
  const player = new Player(
    dungeon.spawnPoint.x,
    dungeon.spawnPoint.y,
    jinWooData,
    dodgeSkillData,
    gameData.game_settings
  );
  const camera = new Camera(canvas.width, canvas.height);
  camera.snapTo(player, dungeon.width, dungeon.height);

  const input = new InputHandler(canvas);
  const hud = new SystemHUD(null);
  const questManager = new QuestManager(gameData.quests, hud);
  const dialogueUI = new DialogueSystem(gameData);
  const boss = new StatueOfGodBoss(statueBossData, dungeon);

  questManager.startQuest('quest_double_dungeon_enter');

  window.addEventListener('resize', () => {
    resizeCanvas();
    camera.resize(canvas.width, canvas.height);
  });

  let lastTime = performance.now();
  let statueHallReached = false;
  let isModalPaused = false;

  const bossCallbacks = {
    onObjectiveComplete: (objId) => {
      questManager.completeObjective(objId);
    },
    onPlayerCritical: () => {
      dialogueUI.triggerDialogueById('dialogue_double_dungeon_004');
    },
    onDefeat: () => {
      isModalPaused = true;
      dialogueUI.showDefeatModal(() => {
        player.restoreFull();
        boss.start();
        isModalPaused = false;
      });
    },
    onFinalScene: () => {
      questManager.completeObjective('obj_reach_ending');
      isModalPaused = true;
      dialogueUI.showAwakeningModal(() => {
        questManager.completeActiveQuest(true); // -> quest_daily_training
        dialogueUI.showNotificationById('system_player_activation', 4500);
        player.restoreFull();
        dungeon.unsealHallDoor();
        dungeon.statuesAwakened = false;
        isModalPaused = false;
      });
    },
  };

  function gameLoop(now) {
    const rawDt = (now - lastTime) / 1000;
    lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0), MAX_DT);
    const timeSec = now / 1000;

    if (!isModalPaused) {
      if (dialogueUI.isOpen()) {
        if (input.consumeDash()) {
          dialogueUI.advance();
        }
        input.consumeInteract();
      } else {
        player.update(dt, input, dungeon, camera);
        if (boss.active) {
          boss.update(dt, player, bossCallbacks);
        }
      }
    }

    camera.update(player, dungeon.width, dungeon.height, dt);

    // Objective 1: Walk past purple carpet (y < 0.72 * H) into Statue Hall
    if (!statueHallReached && dungeon.getZoneAt(player.x, player.y) === 'statue_hall') {
      statueHallReached = true;
      questManager.completeObjective('obj_enter_temple');
      dialogueUI.triggerDialogueById('dialogue_double_dungeon_001');
      dialogueUI.triggerDialogueById('dialogue_double_dungeon_002');
    }

    // Objective 2: Inspect Altar at (0.5 * W, 0.20 * H)
    const inspectingQuest = questManager.getActiveQuestId() === 'quest_double_dungeon_enter';
    const canInspectAltar =
      inspectingQuest &&
      !questManager.isObjectiveCompleted('obj_inspect_altar') &&
      !dialogueUI.isOpen() &&
      dungeon.isNearAltar(player.x, player.y);

    hud.setInteractPrompt(canInspectAltar);

    if (canInspectAltar && input.consumeInteract()) {
      hud.setInteractPrompt(false);
      questManager.completeObjective('obj_inspect_altar');
      dialogueUI.triggerDialogueById('dialogue_double_dungeon_003', {
        rules: THREE_RULES,
        onClose: () => {
          questManager.completeActiveQuest(true); // -> quest_double_dungeon_survive
          boss.start();
        },
      });
    }

    ctx.fillStyle = '#060911';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 1. Map floor
    dungeon.renderFloor(ctx, camera, timeSec);

    // 2. Boss floor warning telegraphs
    if (boss.active) {
      boss.renderFloorTelegraphs(ctx, camera);
    }

    // 3. Y-Sorted 2.5D entities (Altar, Statue of God, 12 Sub-Statues, Sung Jin-Woo)
    const renderables = dungeon.getYSortRenderables(boss.getEyeGlow());
    renderables.push({
      baseY: player.y + 12,
      draw: (c, cam) => player.render(c, cam),
    });
    renderables.sort((a, b) => a.baseY - b.baseY);
    for (const item of renderables) {
      item.draw(ctx, camera, timeSec);
    }

    // 4. Subtle vignette & player light aura
    dungeon.renderLighting(ctx, camera, player);

    // 5. Boss eye laser beams above darkness
    if (boss.active) {
      boss.renderAirBeams(ctx, camera);
    }

    hud.update(player);
    hud.updateBoss(boss);
    requestAnimationFrame(gameLoop);
  }

  requestAnimationFrame(gameLoop);
}

init().catch((err) => {
  console.error('Lỗi khởi tạo game:', err);
});
