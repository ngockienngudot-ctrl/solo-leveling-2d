/**
 * System HUD controller: updates HP, Stamina, Level, Dash cooldown,
 * and renders the opening quest box from /data/quests.json.
 */
export class SystemHUD {
  constructor(openingQuest) {
    this.levelEl = document.getElementById('hud-level');
    this.playerNameEl = document.getElementById('hud-player-name');
    this.hpTextEl = document.getElementById('hud-hp-text');
    this.hpBarEl = document.getElementById('hud-hp-bar');
    this.staminaTextEl = document.getElementById('hud-stamina-text');
    this.staminaBarEl = document.getElementById('hud-stamina-bar');
    this.dashStatusEl = document.getElementById('hud-dash-status');
    this.dashBarEl = document.getElementById('hud-dash-bar');

    this.questTitleEl = document.getElementById('hud-quest-title');
    this.questDescEl = document.getElementById('hud-quest-desc');
    this.questObjectivesEl = document.getElementById('hud-quest-objectives');

    this.objectiveNodes = new Map();
    this._renderOpeningQuest(openingQuest);
  }

  _renderOpeningQuest(quest) {
    if (!quest) {
      this.questTitleEl.textContent = 'Không tìm thấy nhiệm vụ';
      this.questDescEl.textContent = 'Kiểm tra lại dữ liệu /data/quests.json.';
      return;
    }

    this.questTitleEl.textContent = quest.title_vi || quest.title;
    this.questDescEl.textContent = quest.description;
    this.questObjectivesEl.innerHTML = '';

    for (const obj of quest.objectives || []) {
      const li = document.createElement('li');
      li.className = 'quest-objective';
      li.textContent = obj.description;
      this.questObjectivesEl.appendChild(li);
      this.objectiveNodes.set(obj.id, li);
    }
  }

  completeObjective(objectiveId) {
    const node = this.objectiveNodes.get(objectiveId);
    if (node) {
      node.classList.add('completed');
    }
  }

  update(player) {
    if (this.playerNameEl.textContent !== player.name) {
      this.playerNameEl.textContent = player.name;
    }
    this.levelEl.textContent = `LV. ${player.level}`;

    const hpPct = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
    this.hpBarEl.style.width = `${hpPct}%`;
    this.hpTextEl.textContent = `${Math.ceil(player.hp)} / ${player.maxHp}`;

    const stamPct = Math.max(0, Math.min(100, (player.stamina / player.maxStamina) * 100));
    this.staminaBarEl.style.width = `${stamPct}%`;
    this.staminaTextEl.textContent = `${Math.floor(player.stamina)} / ${player.maxStamina}`;

    const cooldownRatio =
      player.dashCooldownMax > 0
        ? Math.max(0, Math.min(1, 1 - player.dashCooldown / player.dashCooldownMax))
        : 1;
    if (this.dashBarEl) {
      this.dashBarEl.style.width = `${cooldownRatio * 100}%`;
    }

    if (player.dashCooldown > 0) {
      this.dashStatusEl.textContent = `Hồi chiêu: ${player.dashCooldown.toFixed(1)}s`;
      this.dashStatusEl.className = 'dash-cooldown';
    } else if (player.stamina < player.dashCost) {
      this.dashStatusEl.textContent = 'Thiếu thể lực';
      this.dashStatusEl.className = 'dash-cooldown';
    } else {
      this.dashStatusEl.textContent = 'Sẵn sàng';
      this.dashStatusEl.className = 'dash-ready';
    }
  }
}
