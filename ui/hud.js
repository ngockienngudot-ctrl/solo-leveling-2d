/**
 * System HUD controller: updates HP, MP, EXP, Level, Dodge cooldown,
 * and renders the opening quest box from /data/quests.json.
 */
export class SystemHUD {
  constructor(openingQuest) {
    this.hudOverlayEl = document.getElementById('hud-overlay');
    this.controlsHintEl = document.querySelector('.controls-hint');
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
    this.questTimerEl = document.getElementById('hud-quest-timer');

    this.hotbarEl = document.getElementById('skill-hotbar');
    this.slotDodgeCdEl = document.getElementById('hotbar-dodge-cd');
    this.slotDodgeTxtEl = document.getElementById('hotbar-dodge-txt');
    this.slotHeavyEl = document.getElementById('slot-heavy-slash');
    this.slotHeavyCdEl = document.getElementById('hotbar-q-cd');
    this.slotHeavyTxtEl = document.getElementById('hotbar-q-txt');
    this.slotPotionEl = document.getElementById('slot-potion');
    this.slotPotionQtyEl = document.getElementById('hotbar-potion-qty');

    this.bossContainerEl = document.getElementById('boss-bar-container');
    this.bossNameRankEl = document.getElementById('boss-name-rank');
    this.bossPhaseEl = document.getElementById('boss-phase-label');
    this.bossHpBarEl = document.getElementById('boss-hp-bar');
    this.bossHpTextEl = document.getElementById('boss-hp-text');
    this.interactPromptEl = document.getElementById('interact-prompt');
    this.tutorialPromptEl = document.getElementById('tutorial-prompt');
    this.dailyWarningEl = document.getElementById('daily-warning-banner');
    this.dailyWarningTextEl = document.getElementById('daily-warning-text');
    this.invHintEl = document.getElementById('hud-inv-hint');

    this.objectiveNodes = new Map();
    if (openingQuest) {
      this.setQuest(openingQuest);
    }
  }

  setSystemVisible(visible) {
    if (this.hudOverlayEl) {
      this.hudOverlayEl.classList.toggle('hud-hidden', !visible);
    }
    if (this.controlsHintEl) {
      this.controlsHintEl.classList.toggle('hud-hidden', !visible);
    }
    if (this.hotbarEl) {
      this.hotbarEl.classList.toggle('hud-hidden', !visible);
    }
    if (!visible && this.tutorialPromptEl) {
      this.tutorialPromptEl.classList.add('hidden');
    }
  }

  setQuestTimer(secondsLeft, isUrgent = false) {
    if (!this.questTimerEl) return;
    if (secondsLeft === null || secondsLeft === undefined) {
      this.questTimerEl.classList.add('hidden');
      return;
    }
    const s = Math.max(0, Math.ceil(secondsLeft));
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    this.questTimerEl.textContent = `⏳ Thời gian còn lại: ${mm}:${ss}`;
    this.questTimerEl.classList.toggle('urgent', isUrgent || s <= 60);
    this.questTimerEl.classList.remove('hidden');
  }

  setQuest(quest) {
    this.objectiveNodes.clear();
    this._renderOpeningQuest(quest);
  }

  setInteractPrompt(visible, text = null) {
    if (!this.interactPromptEl) return;
    if (text) {
      this.interactPromptEl.textContent = text;
    }
    this.interactPromptEl.classList.toggle('hidden', !visible);
  }

  setTutorialPrompt(visible, htmlText = '') {
    if (!this.tutorialPromptEl) return;
    if (visible && htmlText) {
      if (this.tutorialPromptEl.innerHTML !== htmlText) {
        this.tutorialPromptEl.innerHTML = htmlText;
      }
      this.tutorialPromptEl.classList.remove('hidden');
    } else {
      this.tutorialPromptEl.classList.add('hidden');
    }
  }

  setDailyWarning(secondsLeft) {
    if (!this.dailyWarningEl || !this.dailyWarningTextEl) return;
    if (secondsLeft === null || secondsLeft === undefined || secondsLeft > 60) {
      this.dailyWarningEl.classList.add('hidden');
      this.dailyWarningEl.classList.remove('urgent-fast');
      return;
    }
    const s = Math.max(0, Math.ceil(secondsLeft));
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    const text = `Cảnh báo: Chỉ còn ${mm}:${ss} để hoàn thành Nhiệm vụ hàng ngày!`;
    if (this.dailyWarningTextEl.textContent !== text) {
      this.dailyWarningTextEl.textContent = text;
    }
    this.dailyWarningEl.classList.toggle('urgent-fast', s < 15);
    this.dailyWarningEl.classList.remove('hidden');
  }

  setInventoryAlert(active) {
    if (!this.invHintEl) return;
    this.invHintEl.classList.toggle('inv-alert-pulse', Boolean(active));
  }

  updatePotionSlot(qty) {
    if (!this.slotPotionEl) return;
    if (qty > 0) {
      this.slotPotionEl.classList.remove('hidden');
      if (this.slotPotionQtyEl) {
        this.slotPotionQtyEl.textContent = `x${qty}`;
      }
    } else {
      this.slotPotionEl.classList.add('hidden');
    }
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

  updateObjectiveText(objectiveId, text) {
    const node = this.objectiveNodes.get(objectiveId);
    if (node) {
      node.textContent = text;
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

    // Update Skill Hotbar slots
    if (this.slotDodgeCdEl && this.slotDodgeTxtEl) {
      const dRatio = player.dashCooldownMax > 0 ? player.dashCooldown / player.dashCooldownMax : 0;
      this.slotDodgeCdEl.style.height = `${Math.max(0, Math.min(1, dRatio)) * 100}%`;
      this.slotDodgeTxtEl.textContent = player.dashCooldown > 0 ? `${player.dashCooldown.toFixed(1)}s` : '';
    }

    if (this.slotHeavyEl && this.slotHeavyCdEl && this.slotHeavyTxtEl) {
      const unlocked = player.level >= player.heavySlashUnlockLevel;
      this.slotHeavyEl.classList.toggle('locked', !unlocked);
      if (!unlocked) {
        this.slotHeavyCdEl.style.height = '100%';
        this.slotHeavyTxtEl.textContent = `LV.${player.heavySlashUnlockLevel}`;
      } else {
        const qRatio =
          player.heavySlashCooldownMax > 0
            ? player.heavySlashCooldown / player.heavySlashCooldownMax
            : 0;
        this.slotHeavyCdEl.style.height = `${Math.max(0, Math.min(1, qRatio)) * 100}%`;
        this.slotHeavyTxtEl.textContent =
          player.heavySlashCooldown > 0 ? `${player.heavySlashCooldown.toFixed(1)}s` : '';
      }
    }
  }
}
