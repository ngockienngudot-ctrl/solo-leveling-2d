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
    this.hpDelayEl = document.getElementById('hud-hp-delay');
    this.mpTextEl = document.getElementById('hud-mp-text');
    this.mpBarEl = document.getElementById('hud-mp-bar');
    this.expStripEl = document.getElementById('hud-exp-strip');
    this.expTextEl = document.getElementById('hud-exp-text');
    this.expBarEl = document.getElementById('hud-exp-bar');

    this.questPanelEl = document.getElementById('quest-panel');
    this.questToggleBarEl = document.getElementById('quest-toggle-bar');
    this.questSummaryEl = document.getElementById('hud-quest-summary');
    this.questMiniTimerEl = document.getElementById('hud-quest-mini-timer');
    this.questTitleEl = document.getElementById('hud-quest-title');
    this.questDescEl = document.getElementById('hud-quest-desc');
    this.questObjectivesEl = document.getElementById('hud-quest-objectives');
    this.questTimerEl = document.getElementById('hud-quest-timer');
    this.questExpanded = false;
    this.questFlashTimer = null;

    if (this.questToggleBarEl) {
      this.questToggleBarEl.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleQuestExpanded();
      });
    }
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Tab' && !e.repeat) {
        if (this.hudOverlayEl && !this.hudOverlayEl.classList.contains('hud-hidden')) {
          e.preventDefault();
          this.toggleQuestExpanded();
        }
      }
    });

    this.hotbarEl = document.getElementById('skill-hotbar');
    this.slotAttackEl = document.getElementById('slot-attack');
    this.slotAttackCdEl = document.getElementById('hotbar-j-cd');
    this.slotAttackTxtEl = document.getElementById('hotbar-j-txt');
    this.slotDodgeEl = document.getElementById('slot-dodge');
    this.slotDodgeCdEl = document.getElementById('hotbar-dodge-cd');
    this.slotDodgeTxtEl = document.getElementById('hotbar-dodge-txt');
    this.slotHeavyEl = document.getElementById('slot-heavy-slash');
    this.slotHeavyCdEl = document.getElementById('hotbar-q-cd');
    this.slotHeavyTxtEl = document.getElementById('hotbar-q-txt');
    this.slotDashStrikeEl = document.getElementById('slot-dash-strike');
    this.slotDashStrikeCdEl = document.getElementById('hotbar-u-cd');
    this.slotDashStrikeTxtEl = document.getElementById('hotbar-u-txt');
    this.dashStrikeHintEl = document.getElementById('hud-u-hint');
    this.slotPotionEl = document.getElementById('slot-potion');
    this.slotPotionQtyEl = document.getElementById('hotbar-potion-qty');
    this._wasDashCooling = false;
    this._wasHeavyCooling = false;
    this._wasDashStrikeCooling = false;

    this.bossContainerEl = document.getElementById('boss-bar-container');
    this.bossNameRankEl = document.getElementById('boss-name-rank');
    this.bossRankBadgeEl = document.getElementById('boss-rank-badge');
    this.bossPhaseEl = document.getElementById('boss-phase-label');
    this.bossHpDelayEl = document.getElementById('boss-hp-delay');
    this.bossHpBarEl = document.getElementById('boss-hp-bar');
    this.bossHpTextEl = document.getElementById('boss-hp-text');

    this._prevPlayerHpPct = 100;
    this._prevBossHpPct = 100;
    this._lastBossKey = null;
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

  toggleQuestExpanded(forceState = null) {
    this.questExpanded = forceState !== null ? Boolean(forceState) : !this.questExpanded;
    if (this.questPanelEl) {
      this.questPanelEl.classList.toggle('collapsed', !this.questExpanded);
    }
    if (this.questToggleBarEl) {
      this.questToggleBarEl.setAttribute('aria-expanded', this.questExpanded ? 'true' : 'false');
    }
  }

  triggerQuestFlash() {
    if (!this.questPanelEl) return;
    this.questPanelEl.classList.remove('quest-bar-flash');
    void this.questPanelEl.offsetWidth;
    this.questPanelEl.classList.add('quest-bar-flash');
    if (this.questFlashTimer) clearTimeout(this.questFlashTimer);
    this.questFlashTimer = setTimeout(() => {
      this.questPanelEl?.classList.remove('quest-bar-flash');
      this.questFlashTimer = null;
    }, 1000);
  }

  _syncQuestSummary() {
    if (!this.questSummaryEl) return;
    const nodes = Array.from(this.questObjectivesEl?.querySelectorAll('.quest-objective') || []);
    const activeObj = nodes.find((n) => !n.classList.contains('completed'));
    if (activeObj) {
      this.questSummaryEl.textContent = `• ${activeObj.textContent.trim()}`;
    } else if (nodes.length > 0) {
      this.questSummaryEl.textContent = '• Đã hoàn thành tất cả mục tiêu!';
    } else {
      this.questSummaryEl.textContent = `• ${this.questTitleEl?.textContent || 'Đang theo dõi'}`;
    }
  }

  setQuestTimer(secondsLeft, isUrgent = false) {
    if (!this.questTimerEl) return;
    if (secondsLeft === null || secondsLeft === undefined) {
      this.questTimerEl.classList.add('hidden');
      this.questMiniTimerEl?.classList.add('hidden');
      return;
    }
    const s = Math.max(0, Math.ceil(secondsLeft));
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    const urgentFlag = isUrgent || s <= 60;
    this.questTimerEl.textContent = `⏳ Thời gian còn lại: ${mm}:${ss}`;
    this.questTimerEl.classList.toggle('urgent', urgentFlag);
    this.questTimerEl.classList.remove('hidden');
    if (this.questMiniTimerEl) {
      this.questMiniTimerEl.textContent = `${mm}:${ss}`;
      this.questMiniTimerEl.classList.toggle('urgent', urgentFlag);
      this.questMiniTimerEl.classList.remove('hidden');
    }
  }

  setQuest(quest) {
    this.objectiveNodes.clear();
    this._renderOpeningQuest(quest);
    this._syncQuestSummary();
    this.triggerQuestFlash();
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

  _setDelayedBar(el, newPct, prevPct, snap = false) {
    if (!el) return;
    if (snap || newPct >= prevPct) {
      el.classList.add('no-delay');
      el.style.width = `${newPct}%`;
      void el.offsetWidth;
      el.classList.remove('no-delay');
    } else {
      el.classList.remove('no-delay');
      el.style.width = `${newPct}%`;
    }
  }

  updateBoss(boss) {
    if (!this.bossContainerEl) return;
    const isActive = Boolean(boss && boss.active);
    document.body.classList.toggle('boss-hud-active', isActive);
    if (!isActive) {
      this._lastBossKey = null;
      this.bossContainerEl.classList.add('hidden');
      return;
    }
    this.bossContainerEl.classList.remove('hidden');

    const rawName = boss.name || 'Boss';
    const shortName = rawName.includes('—') ? rawName.split('—').pop().trim() : rawName;
    if (this.bossNameRankEl) {
      this.bossNameRankEl.textContent = shortName.toUpperCase();
    }
    if (this.bossRankBadgeEl) {
      this.bossRankBadgeEl.textContent = `[RANK ${boss.rank || 'UNKNOWN'}]`;
    }
    if (this.bossPhaseEl) {
      const rawPhase = boss.getPhaseLabel?.() || '';
      this.bossPhaseEl.textContent = rawPhase.includes(':') ? rawPhase.split(':')[0].trim() : rawPhase;
    }

    const pct = boss.maxHp > 0 ? Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100)) : 0;
    const bossKey = `${rawName}:${boss.maxHp}`;
    const isNewBoss = this._lastBossKey !== bossKey;
    this._lastBossKey = bossKey;

    if (this.bossHpBarEl) {
      this.bossHpBarEl.style.width = `${pct}%`;
    }
    this._setDelayedBar(this.bossHpDelayEl, pct, this._prevBossHpPct, isNewBoss);
    this._prevBossHpPct = pct;

    if (this.bossHpTextEl) {
      this.bossHpTextEl.textContent = `${Math.ceil(boss.hp)} / ${boss.maxHp}`;
    }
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
      this._syncQuestSummary();
      this.triggerQuestFlash();
    }
  }

  updateObjectiveText(objectiveId, text) {
    const node = this.objectiveNodes.get(objectiveId);
    if (node) {
      node.textContent = text;
      this._syncQuestSummary();
    }
  }

  _pulseHotbarClass(el, className) {
    if (!el) return;
    el.classList.remove(className);
    void el.offsetWidth;
    el.classList.add(className);
  }

  triggerSkillCast(slotName) {
    const map = {
      attack: this.slotAttackEl,
      dodge: this.slotDodgeEl,
      heavy_slash: this.slotHeavyEl,
      dash_strike: this.slotDashStrikeEl,
      potion: this.slotPotionEl,
    };
    this._pulseHotbarClass(map[slotName], 'slot-cast-pulse');
  }

  _renderCooldownSlot(cdEl, txtEl, ratio, secLeft, wasCooling, slotEl) {
    const r = Math.max(0, Math.min(1, ratio));
    if (cdEl) cdEl.style.height = `${r * 100}%`;
    if (txtEl) txtEl.textContent = secLeft > 0 ? `${secLeft.toFixed(1)}s` : '';
    const isCooling = secLeft > 0;
    if (wasCooling && !isCooling) {
      this._pulseHotbarClass(slotEl, 'slot-ready-flash');
    }
    return isCooling;
  }

  update(player) {
    if (this.playerNameEl.textContent !== player.name) {
      this.playerNameEl.textContent = player.name;
    }
    this.levelEl.textContent = `LV. ${player.level}`;

    const hpPct = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
    this.hpBarEl.style.width = `${hpPct}%`;
    this._setDelayedBar(this.hpDelayEl, hpPct, this._prevPlayerHpPct, false);
    this._prevPlayerHpPct = hpPct;
    this.hpTextEl.textContent = `${Math.ceil(player.hp)} / ${player.maxHp}`;

    const mpPct = player.maxMp > 0 ? Math.max(0, Math.min(100, (player.mp / player.maxMp) * 100)) : 0;
    this.mpBarEl.style.width = `${mpPct}%`;
    this.mpTextEl.textContent = `${Math.floor(player.mp)} / ${player.maxMp}`;

    const requiredExp = player.getRequiredExp();
    const expPct = requiredExp > 0 ? Math.max(0, Math.min(100, (player.exp / requiredExp) * 100)) : 0;
    this.expBarEl.style.width = `${expPct}%`;
    const expNumText = `${Math.floor(player.exp)} / ${requiredExp}`;
    if (this.expTextEl) {
      this.expTextEl.textContent = `EXP ${expNumText}`;
    }
    if (this.expStripEl) {
      this.expStripEl.title = `EXP: ${expNumText}`;
    }

    // Update Skill Hotbar slots
    if (this.slotAttackCdEl) {
      const aRatio = player.attackCooldown > 0 ? Math.min(1, player.attackCooldown / 0.36) : 0;
      this.slotAttackCdEl.style.height = `${aRatio * 100}%`;
      if (this.slotAttackTxtEl) this.slotAttackTxtEl.textContent = '';
    }

    const dRatio = player.dashCooldownMax > 0 ? player.dashCooldown / player.dashCooldownMax : 0;
    this._wasDashCooling = this._renderCooldownSlot(
      this.slotDodgeCdEl,
      this.slotDodgeTxtEl,
      dRatio,
      player.dashCooldown,
      this._wasDashCooling,
      this.slotDodgeEl
    );

    if (this.slotHeavyEl && this.slotHeavyCdEl && this.slotHeavyTxtEl) {
      const unlocked = player.level >= player.heavySlashUnlockLevel;
      this.slotHeavyEl.classList.toggle('locked', !unlocked);
      if (!unlocked) {
        this.slotHeavyCdEl.style.height = '100%';
        this.slotHeavyTxtEl.textContent = `LV.${player.heavySlashUnlockLevel}`;
        this._wasHeavyCooling = false;
      } else {
        const qRatio =
          player.heavySlashCooldownMax > 0
            ? player.heavySlashCooldown / player.heavySlashCooldownMax
            : 0;
        this._wasHeavyCooling = this._renderCooldownSlot(
          this.slotHeavyCdEl,
          this.slotHeavyTxtEl,
          qRatio,
          player.heavySlashCooldown,
          this._wasHeavyCooling,
          this.slotHeavyEl
        );
      }
    }

    const dashStrikeUnlocked = player.level >= (player.dashStrikeUnlockLevel ?? 3);
    if (this.dashStrikeHintEl) {
      this.dashStrikeHintEl.classList.toggle('hidden', !dashStrikeUnlocked);
    }
    if (this.slotDashStrikeEl && this.slotDashStrikeCdEl && this.slotDashStrikeTxtEl) {
      this.slotDashStrikeEl.classList.toggle('hidden', !dashStrikeUnlocked);
      this.slotDashStrikeEl.classList.toggle('locked', !dashStrikeUnlocked);
      if (!dashStrikeUnlocked) {
        this.slotDashStrikeCdEl.style.height = '0%';
        this.slotDashStrikeTxtEl.textContent = '';
        this._wasDashStrikeCooling = false;
      } else {
        const uRatio =
          player.dashStrikeCooldownMax > 0
            ? player.dashStrikeCooldown / player.dashStrikeCooldownMax
            : 0;
        this._wasDashStrikeCooling = this._renderCooldownSlot(
          this.slotDashStrikeCdEl,
          this.slotDashStrikeTxtEl,
          uRatio,
          player.dashStrikeCooldown,
          this._wasDashStrikeCooling,
          this.slotDashStrikeEl
        );
      }
    }
  }
}
