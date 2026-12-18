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
    this.slotStealthEl = document.getElementById('slot-stealth');
    this.slotStealthCdEl = document.getElementById('hotbar-r-cd');
    this.slotStealthTxtEl = document.getElementById('hotbar-r-txt');
    this.stealthHintEl = document.getElementById('hud-r-hint');
    this.slotAriseEl = document.getElementById('slot-arise');
    this.slotAriseCdEl = document.getElementById('hotbar-g-cd');
    this.slotAriseTxtEl = document.getElementById('hotbar-g-txt');
    this.ariseHintEl = document.getElementById('hud-g-hint');
    this.slotPotionEl = document.getElementById('slot-potion');
    this.slotPotionQtyEl = document.getElementById('hotbar-potion-qty');
    this.slotManaEl = document.getElementById('slot-mana');
    this.slotManaQtyEl = document.getElementById('hotbar-mana-qty');
    this._wasDashCooling = false;
    this._wasHeavyCooling = false;
    this._wasDashStrikeCooling = false;
    this._wasStealthCooling = false;
    this._wasAriseCooling = false;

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

  initContract(config, teleport) {
    this.contractText = config.text;
    this.gymButton = document.getElementById('gym-button');
    this.gymButton.onclick = () => { this.gymButton.blur(); teleport(); };
    this.gymPanel = document.getElementById('gym-panel');
    this.minimapEl = document.getElementById('gate-minimap');
    this.minimapKey = '';
    this.gymPanel.innerHTML = '<strong>'+config.text.daily+'</strong><small></small>'+
      config.daily.stations.map(([name])=>`<section><div><span>${name}</span><b></b></div><progress max="1"></progress></section>`).join('')+
      '<footer></footer>';
    this.gymRows = [...this.gymPanel.querySelectorAll('div')];
  }

  updateContract(contract, player, mode, workout, visible, boss) {
    const t = this.contractText;
    const gym = mode==='gym';
    const show = visible;
    document.body.classList.toggle('contract-active',true);
    this.gymButton.classList.toggle('hidden',!show);
    this.gymButton.disabled=!!boss;
    this.gymPanel.classList.toggle('hidden',!gym || !show);
    document.getElementById('gym-hint').classList.toggle('hidden',!show);
    const write=(node,value)=>{ if(node.textContent!==value) node.textContent=value; };
    const left=Math.max(0,Math.ceil((contract.dailyQuestResetAt-Date.now())/1000));
    const pad=n=>String(n).padStart(2,'0');
    const clock=left || Date.now()-contract.lastReset<1000 ?t.wait+' · '+pad(Math.floor(left/60))+':'+pad(left%60):t.ready;
    write(this.gymButton.firstElementChild,gym?t.leave.replace('[E]','[T]'):'[T] '+t.gym);
    write(this.gymButton.lastElementChild,clock);
    write(this.questSummaryEl,`${t.contract}: ${contract.cleared}/${contract.total} Cổng | ${t.level}: Lv.${player.level} / Lv.${contract.goal}`);
    if(mode==='raid' && contract.room!=null) {
      const room=contract.config.rooms[contract.room];
      const extra=player.frostTime>0?t.slow:player.raidSpeed>1?t.buffSpeed:player.raidAttack>1?t.buffAtk:'';
      write(this.gymButton.lastElementChild, room.code+' · '+room.name+(extra?' · '+extra:'')+(left?' · '+clock:''));
    }
    if (!gym) return;
    write(this.gymPanel.querySelector('small'),clock);
    const {beats,stations}=contract.config.daily;
    this.gymRows.forEach((row,i)=>{
      const fraction=contract.reps[i]/beats;
      const total=stations[i][1],km=i===3;
      const val=Number((fraction*total).toFixed(km?1:0));
      write(row.lastElementChild,val+'/'+total+(km?' km':''));
      row.classList.toggle('training',workout?.index===i);
      row.classList.toggle('done',fraction===1);
      const bar = row.nextElementSibling;
      if (bar.value!==fraction) bar.value=fraction;
    });
    write(this.gymPanel.querySelector('footer'),workout?t.training:
      '+'+contract.config.daily.exp+' EXP   ·   +'+contract.config.daily.gold+' G   ·   +'+contract.config.daily.points+' '+t.benefit);
  }

  closeTree() {
    this.minimapEl?.classList.add('hidden');
  }

  renderMinimap(contract, visible) {
    if (!this.minimapEl) return;
    if (!visible || !contract || contract.current == null) {
      this.minimapEl.classList.add('hidden');
      this.minimapKey = '';
      return;
    }
    this.minimapEl.classList.remove('hidden');
    const preCleared = ['0','1','2','3','4'].filter((id) => contract.rooms?.has(Number(id))).length;
    const key = `${contract.cleared}|${contract.current}|${[...(contract.rooms || [])].sort().join(',')}`;
    if (this.minimapKey === key) return;
    this.minimapKey = key;

    const coords = {
      0: [85, 70],
      1: [42, 48],
      2: [128, 48],
      3: [42, 24],
      4: [128, 24],
      5: [85, 11],
    };
    const edges = [
      [0, 1],
      [0, 2],
      [1, 3],
      [2, 4],
      [3, 5],
      [4, 5],
    ];
    const bossReady = preCleared === 5;
    const edgeHtml = edges
      .map(([a, b]) => {
        const [x1, y1] = coords[a];
        const [x2, y2] = coords[b];
        const isBoss = b === 5;
        const cls = isBoss
          ? bossReady
            ? 'mm-edge boss-ready'
            : 'mm-edge'
          : contract.rooms?.has(a) || contract.rooms?.has(b)
            ? 'mm-edge open'
            : 'mm-edge';
        return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cls}" />`;
      })
      .join('');

    const nodesHtml = contract.config.rooms
      .map((room, i) => {
        const [cx, cy] = coords[i];
        const isCur = contract.current === i;
        const isCleared = contract.rooms?.has(i);
        const isOpen = contract.available(i);
        if (i === 5) {
          const cls = bossReady ? 'mm-node boss-ready' : 'mm-node boss-locked';
          const pulse = isCur || bossReady ? `<polygon points="${cx},${cy - 9} ${cx + 9},${cy} ${cx},${cy + 9} ${cx - 9},${cy}" class="mm-pulse boss" />` : '';
          const icon = bossReady ? '☠' : '🔒';
          return `${pulse}<polygon points="${cx},${cy - 6} ${cx + 6},${cy} ${cx},${cy + 6} ${cx - 6},${cy}" class="${cls}" />
            <text x="${cx}" y="${cy + 3}" class="mm-boss-icon">${icon}</text>`;
        }
        const cls = isCur
          ? 'mm-node current'
          : isCleared
            ? 'mm-node cleared'
            : isOpen
              ? 'mm-node open'
              : 'mm-node locked';
        const pulse = isCur ? `<circle cx="${cx}" cy="${cy}" r="6" class="mm-pulse" />` : '';
        const inner = isCleared && !isCur ? `<text x="${cx}" y="${cy + 2.8}" class="mm-check">✓</text>` : '';
        const lblX = i === 0 ? cx + 18 : i === 1 || i === 3 ? cx - 16 : cx + 16;
        return `${pulse}<circle cx="${cx}" cy="${cy}" r="5.5" class="${cls}" />${inner}
          <text x="${lblX}" y="${cy + 3}" class="mm-code ${isCur ? 'active' : ''}">${room.code}</text>`;
      })
      .join('');

    const curRoom = contract.config.rooms[contract.current];
    const foot = curRoom
      ? `${curRoom.code} ${curRoom.name} • Đã dọn ${preCleared}/5`
      : `Đã dọn ${preCleared}/5`;

    // The victory screen still shows the room whose reward was just counted.
    const gateNumber = contract.rooms?.has(5) ? contract.cleared : Math.min(contract.total, contract.cleared + 1);
    this.minimapEl.innerHTML = `
      <div class="minimap-head"><span>Cổng #${gateNumber}</span><span>${preCleared}/5</span></div>
      <svg class="minimap-svg" viewBox="0 0 170 82" aria-hidden="true">${edgeHtml}${nodesHtml}</svg>
      <div class="minimap-footer" title="${foot}">${foot}</div>`;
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

  updatePotionSlots(items) {
    this._updateQuantity(this.slotPotionEl, this.slotPotionQtyEl, items.get('item_small_health_potion') || 0);
    this._updateQuantity(this.slotManaEl, this.slotManaQtyEl, items.get('item_small_mana_potion') || 0);
  }

  _updateQuantity(slot, label, qty) {
    if (label.textContent === `x${qty}` && slot.classList.contains('depleted') === !qty) return;
    label.textContent = `x${qty}`;
    slot.classList.toggle('depleted', !qty);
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
      this.bossRankBadgeEl.textContent = boss.badgeText ? `[${boss.badgeText}]` : `[RANK ${boss.rank || 'UNKNOWN'}]`;
    }
    if (this.bossPhaseEl) {
      const rawPhase = boss.getPhaseLabel?.() || '';
      this.bossPhaseEl.textContent = boss.showFullPhaseLabel
        ? rawPhase
        : rawPhase.includes(':')
          ? rawPhase.split(':')[0].trim()
          : rawPhase;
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
      stealth: this.slotStealthEl,
      arise: this.slotAriseEl,
      potion: this.slotPotionEl,
      mana: this.slotManaEl,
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

    const stealthUnlocked = Boolean(player.stealthUnlocked);
    if (this.stealthHintEl) {
      this.stealthHintEl.classList.toggle('hidden', !stealthUnlocked);
    }
    if (this.slotStealthEl && this.slotStealthCdEl && this.slotStealthTxtEl) {
      this.slotStealthEl.classList.toggle('hidden', !stealthUnlocked);
      this.slotStealthEl.classList.toggle('locked', !stealthUnlocked);
      this.slotStealthEl.classList.toggle('slot-stealth-active', stealthUnlocked && player.isStealthed);
      if (!stealthUnlocked) {
        this.slotStealthCdEl.style.height = '0%';
        this.slotStealthTxtEl.textContent = '';
        this._wasStealthCooling = false;
      } else {
        const rRatio =
          player.stealthCooldownMax > 0
            ? player.stealthCooldown / player.stealthCooldownMax
            : 0;
        this._wasStealthCooling = this._renderCooldownSlot(
          this.slotStealthCdEl,
          this.slotStealthTxtEl,
          rRatio,
          player.stealthCooldown,
          this._wasStealthCooling,
          this.slotStealthEl
        );
      }
    }

    const ariseUnlocked = Boolean(player.ariseUnlocked);
    if (this.ariseHintEl) {
      this.ariseHintEl.classList.toggle('hidden', !ariseUnlocked);
    }
    if (this.slotAriseEl && this.slotAriseCdEl && this.slotAriseTxtEl) {
      this.slotAriseEl.classList.toggle('hidden', !ariseUnlocked);
      this.slotAriseEl.classList.toggle('locked', !ariseUnlocked);
      this.slotAriseEl.classList.toggle('slot-arise-active', ariseUnlocked && player.ariseActiveTimer > 0);
      if (!ariseUnlocked) {
        this.slotAriseCdEl.style.height = '0%';
        this.slotAriseTxtEl.textContent = '';
        this._wasAriseCooling = false;
      } else {
        const gRatio =
          player.ariseCooldownMax > 0
            ? player.ariseCooldown / player.ariseCooldownMax
            : 0;
        this._wasAriseCooling = this._renderCooldownSlot(
          this.slotAriseCdEl,
          this.slotAriseTxtEl,
          gRatio,
          player.ariseCooldown,
          this._wasAriseCooling,
          this.slotAriseEl
        );
      }
    }
  }
}
