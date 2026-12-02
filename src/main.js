import { InputHandler } from './input.js';
import { Camera } from './camera.js';
import { Dungeon } from './dungeon.js';
import { Player } from './player.js';
import { SystemHUD } from '../ui/hud.js';
import { DialogueSystem } from '../ui/dialogue.js';

const MAX_DT = 0.05; // Cap dt to prevent wall tunneling on tab switch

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
  const openingQuest = gameData.quests?.find((q) => q.id === 'quest_double_dungeon_enter');

  const dungeon = new Dungeon(48);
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
  const hud = new SystemHUD(openingQuest);
  const dialogueUI = new DialogueSystem(gameData);

  window.addEventListener('resize', () => {
    resizeCanvas();
    camera.resize(canvas.width, canvas.height);
  });

  let lastTime = performance.now();
  let statueHallReached = false;

  function gameLoop(now) {
    const rawDt = (now - lastTime) / 1000;
    lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0), MAX_DT);
    const timeSec = now / 1000;

    if (dialogueUI.isOpen()) {
      if (input.consumeDash()) {
        dialogueUI.advance();
      }
    } else {
      player.update(dt, input, dungeon, camera);
    }
    camera.update(player, dungeon.width, dungeon.height, dt);

    // Trigger opening quest objective & dialogue when entering Statue Hall for the first time
    if (!statueHallReached && dungeon.getZoneAt(player.x, player.y) === 'statue_hall') {
      statueHallReached = true;
      hud.completeObjective('obj_enter_temple');
      dialogueUI.triggerDialogueByEvent('enter_statue_hall');
    }

    ctx.fillStyle = '#07090f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    dungeon.render(ctx, camera, timeSec);
    player.render(ctx, camera);
    dungeon.renderLighting(ctx, camera, player, timeSec);

    hud.update(player);
    requestAnimationFrame(gameLoop);
  }

  requestAnimationFrame(gameLoop);
}

init().catch((err) => {
  console.error('Lỗi khởi tạo game:', err);
});
