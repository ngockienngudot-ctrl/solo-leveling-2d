/**
 * System HUD controller: updates HP, MP, EXP, Level, Dodge cooldown,
 * and renders the opening quest box from /data/quests.json.
 */
export class SystemHUD {
  constructor(openingQuest) {
    this.levelEl = document.getElementById('hud-level');
    this.playerNameEl = document.getElementById('hud-player-name');
    this.hpTextEl = document.getElementById('hud-hp-text');
    this.hpBarEl = document.getElementById('hud-hp-bar');
    this.mpTextEl = document.getElementById('hud-mp-text');
    this.mpBarEl = document.getElementById('hud-mp-bar');
    this.expTextEl = document.getElementById('hud-exp-text');
    this.expBarEl = document.getElementById('hud-exp-bar');
    this.dashStatusEl = document.getElementById('hud-dash-status');
    this.dashBarEl = document.getElementById('hud-dash-bar');

    this.questTitleEl = document.getElementById('hud-quest-title');
    this.questDescEl = document.getElementById('hud-quest-desc');
    this.questObjectivesEl = document.getElementById('hud-quest-objectives');

    this.bossContainerEl = document.getElementById('boss-bar-container');
    this.bossNameRankEl = document.getElementById('boss-name-rank');
    this.bossPhaseEl = document.getElementById('boss-phase-label');
    this.bossHpBarEl = document.getElementById('boss-hp-bar');
    this.bossHpTextEl = document.getElementById('boss-hp-text');
    this.interactPromptEl = document.getElementById('interact-prompt');

    this.objectiveNodes = new Map();
    if (openingQuest) {
      this.setQuest(openingQuest);
    }
  }

  setQuest(quest) {
    this.objectiveNodes.clear();
    this._renderOpeningQuest(quest);
  }

  setInteractPrompt(visible) {
    if (!this.interactPromptEl) return;
    this.interactPromptEl.classList.toggle('hidden', !visible);
  }

  updateBoss(boss) {
    if (!this.bossContainerEl) return;
    if (!boss || !boss.active) {
      this.bossContainerEl.classList.add('hidden');
      return;
    }
    this.bossContainerEl.classList.remove('hidden');
    this.bossNameRankEl.textContent = `${boss.name.toUpperCase()} — RANK: ${boss.rank}`;
    this.bossPhaseEl.textContent = boss.getPhaseLabel();
    const pct = boss.maxHp > 0 ? Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100)) : 0;
    this.bossHpBarEl.style.width = `${pct}%`;
    this.bossHpTextEl.textContent = `${Math.ceil(boss.hp)} / ${boss.maxHp}`;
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

    const mpPct = player.maxMp > 0 ? Math.max(0, Math.min(100, (player.mp / player.maxMp) * 100)) : 0;
    this.mpBarEl.style.width = `${mpPct}%`;
    this.mpTextEl.textContent = `${Math.floor(player.mp)} / ${player.maxMp}`;

    const requiredExp = player.getRequiredExp();
    const expPct = requiredExp > 0 ? Math.max(0, Math.min(100, (player.exp / requiredExp) * 100)) : 0;
    this.expBarEl.style.width = `${expPct}%`;
    this.expTextEl.textContent = `${Math.floor(player.exp)} / ${requiredExp}`;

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
    } else if (player.mp < player.dashMpCost) {
      this.dashStatusEl.textContent = 'Không đủ MP';
      this.dashStatusEl.className = 'dash-cooldown';
    } else {
      this.dashStatusEl.textContent = 'Sẵn sàng';
      this.dashStatusEl.className = 'dash-ready';
    }
  }
}
