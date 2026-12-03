/**
 * System UI Panels: [C] Character Status, [I] Inventory, [K] Skill Menu,
 * and Daily Training Mini-Challenge modal.
 */
export class SystemPanels {
  constructor(gameData, player, inventory, onQuestReward) {
    this.gameData = gameData;
    this.player = player;
    this.inventory = inventory;
    this.onQuestReward = onQuestReward;

    this.activePanel = null; // 'status' | 'inventory' | 'skills' | 'training' | null
    this.activeInvTab = 'equipment';

    this.panelEls = {
      status: document.getElementById('panel-status'),
      inventory: document.getElementById('panel-inventory'),
      skills: document.getElementById('panel-skills'),
      training: document.getElementById('panel-training'),
    };

    // Status DOM
    this.statusMetaEl = document.getElementById('status-meta-row');
    this.statusPointsEl = document.getElementById('status-points-badge');
    this.statusListEl = document.getElementById('status-attr-list');
    this.statusDerivedEl = document.getElementById('status-derived-list');

    // Inventory DOM
    this.invListEl = document.getElementById('inventory-list');
    this.invTabs = document.querySelectorAll('.inv-tab');
    this.invTabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeInvTab = btn.dataset.tab;
        this.renderInventory();
      });
    });

    // Skills DOM
    this.skillListEl = document.getElementById('skills-list');

    // Close buttons
    document.querySelectorAll('[data-close-panel]').forEach((btn) => {
      btn.addEventListener('click', () => this.closeAll());
    });

    // Daily Training state
    this.trainingContainerEl = document.getElementById('training-exercises');
    this.trainingBtnEl = document.getElementById('btn-training-rep');
    this.trainingCompleted = false;
    this.trainingExercises = [
      { id: 'obj_pushups', label: 'Chống đẩy', current: 0, target: 100, step: 25, unit: 'lần' },
      { id: 'obj_situps', label: 'Gập bụng', current: 0, target: 100, step: 25, unit: 'lần' },
      { id: 'obj_squats', label: 'Squat', current: 0, target: 100, step: 25, unit: 'lần' },
      { id: 'obj_running', label: 'Chạy bộ', current: 0, target: 10, step: 2.5, unit: 'km' },
    ];
    this.trainingIndex = 0;

    if (this.trainingBtnEl) {
      this.trainingBtnEl.addEventListener('click', () => this.advanceTrainingRep());
    }
  }

  isOpen() {
    return this.activePanel !== null;
  }

  toggle(panelName) {
    if (this.activePanel === panelName) {
      this.closeAll();
      return;
    }
    this.open(panelName);
  }

  open(panelName) {
    this.closeAll();
    const el = this.panelEls[panelName];
    if (!el) return;
    this.activePanel = panelName;
    el.classList.remove('hidden');

    if (panelName === 'status') this.renderStatus();
    else if (panelName === 'inventory') this.renderInventory();
    else if (panelName === 'skills') this.renderSkills();
    else if (panelName === 'training') this.renderTraining();
  }

  closeAll() {
    this.activePanel = null;
    for (const el of Object.values(this.panelEls)) {
      el?.classList.add('hidden');
    }
  }

  renderStatus() {
    const p = this.player;
    this.statusMetaEl.innerHTML = `
      <span>Cấp: <strong>LV. ${p.level}</strong></span>
      <span>EXP: <strong>${Math.floor(p.exp)} / ${p.getRequiredExp()}</strong></span>
      <span>Gold: <strong>${p.gold} G</strong></span>
    `;
    this.statusPointsEl.textContent = `Điểm cộng: ${p.statPoints}`;

    const statDefs = this.gameData.stats || {};
    this.statusListEl.innerHTML = '';
    for (const key of ['str', 'vit', 'agi', 'int', 'per']) {
      const def = statDefs[key] || { name: key.toUpperCase(), name_vi: key.toUpperCase() };
      const row = document.createElement('div');
      row.className = 'attr-row';
      row.innerHTML = `
        <div class="attr-info">
          <span class="attr-code">${key.toUpperCase()}</span>
          <span class="attr-name">${def.name_vi || def.name}</span>
        </div>
        <div class="attr-actions">
          <span class="attr-val">${p.stats[key]}</span>
          <button type="button" class="stat-plus-btn" data-stat="${key}" ${
            p.statPoints <= 0 ? 'disabled' : ''
          }>+</button>
        </div>
      `;
      row.querySelector('.stat-plus-btn').addEventListener('click', () => {
        if (p.allocateStat(key, this.inventory.getEquipmentBonuses())) {
          this.renderStatus();
        }
      });
      this.statusListEl.appendChild(row);
    }

    this.statusDerivedEl.innerHTML = `
      <div><span>HP Tối đa</span><strong>${p.maxHp}</strong></div>
      <div><span>MP Tối đa</span><strong>${p.maxMp}</strong></div>
      <div><span>Tấn công</span><strong>${p.attack}</strong></div>
      <div><span>Phòng thủ</span><strong>${p.defense}</strong></div>
      <div><span>Tỷ lệ chí mạng</span><strong>${(p.criticalChance * 100).toFixed(1)}%</strong></div>
    `;
  }

  renderInventory() {
    this.invTabs.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === this.activeInvTab);
    });

    const grouped = this.inventory.getItemsByCategory();
    const list = grouped[this.activeInvTab] || [];
    this.invListEl.innerHTML = '';

    if (list.length === 0) {
      this.invListEl.innerHTML = `<div class="empty-note">Không có vật phẩm nào trong mục này.</div>`;
      return;
    }

    for (const item of list) {
      const card = document.createElement('div');
      card.className = `inv-item ${item.isEquipped ? 'equipped' : ''}`;

      let actionHtml = '';
      if (item.type === 'weapon' || item.type === 'armor') {
        actionHtml = `<button type="button" class="mini-btn">${
          item.isEquipped ? 'Tháo' : 'Trang bị'
        }</button>`;
      } else if (item.type === 'consumable') {
        actionHtml = `<button type="button" class="mini-btn">Dùng</button>`;
      }

      card.innerHTML = `
        <div class="inv-item-main">
          <div class="inv-item-title">
            <span>${item.name_vi || item.name}</span>
            <span class="inv-qty">x${item.quantity}</span>
          </div>
          <div class="inv-item-desc">${item.description}</div>
        </div>
        ${actionHtml}
      `;

      const btn = card.querySelector('.mini-btn');
      if (btn) {
        btn.addEventListener('click', () => {
          if (item.type === 'consumable') {
            this.inventory.useConsumable(item.id, this.player);
          } else {
            this.inventory.toggleEquip(item.id, this.player);
          }
          this.renderInventory();
          if (this.activePanel === 'status') this.renderStatus();
        });
      }

      this.invListEl.appendChild(card);
    }
  }

  renderSkills() {
    const skills = this.gameData.skills || [];
    this.skillListEl.innerHTML = '';

    for (const sk of skills) {
      let unlocked = Boolean(sk.unlocked_by_default);
      let lockReason = '';
      if (!unlocked) {
        if (sk.unlock_level) {
          unlocked = this.player.level >= sk.unlock_level;
          if (!unlocked) lockReason = `Mở khóa ở LV. ${sk.unlock_level}`;
        } else if (sk.unlock_condition) {
          unlocked = false;
          lockReason = 'Mở khóa theo cốt truyện';
        }
      }

      const row = document.createElement('div');
      row.className = `skill-card ${unlocked ? 'unlocked' : 'locked'}`;
      row.innerHTML = `
        <div class="skill-top">
          <span class="skill-name">${sk.name_vi || sk.name}</span>
          <span class="skill-badge ${unlocked ? 'badge-open' : 'badge-lock'}">${
            unlocked ? 'Đã mở khóa' : lockReason
          }</span>
        </div>
        <div class="skill-desc">${sk.description}</div>
        <div class="skill-meta">MP: ${sk.mp_cost ?? 0} · Hồi chiêu: ${sk.cooldown ?? 0}s</div>
      `;
      this.skillListEl.appendChild(row);
    }
  }

  renderTraining() {
    this.trainingContainerEl.innerHTML = '';
    this.trainingExercises.forEach((ex, idx) => {
      const pct = Math.min(100, (ex.current / ex.target) * 100);
      const isCurrent = idx === this.trainingIndex && !this.trainingCompleted;
      const done = ex.current >= ex.target;
      const row = document.createElement('div');
      row.className = `training-row ${isCurrent ? 'active' : ''} ${done ? 'done' : ''}`;
      row.innerHTML = `
        <div class="training-label">
          <span>${ex.label}</span>
          <span>${ex.current} / ${ex.target} ${ex.unit}</span>
        </div>
        <div class="bar-track"><div class="bar-fill mp-fill" style="width:${pct}%"></div></div>
      `;
      this.trainingContainerEl.appendChild(row);
    });

    if (this.trainingCompleted) {
      this.trainingBtnEl.textContent = 'ĐÃ HOÀN THÀNH!';
      this.trainingBtnEl.disabled = true;
    } else {
      const cur = this.trainingExercises[this.trainingIndex];
      this.trainingBtnEl.textContent = `TẬP: ${cur.label.toUpperCase()} [Space / Click]`;
      this.trainingBtnEl.disabled = false;
    }
  }

  advanceTrainingRep() {
    if (this.trainingCompleted || this.activePanel !== 'training') return;

    const ex = this.trainingExercises[this.trainingIndex];
    ex.current = Math.min(ex.target, ex.current + ex.step);

    if (ex.current >= ex.target) {
      this.onQuestReward?.onExerciseDone?.(ex.id);
      if (this.trainingIndex < this.trainingExercises.length - 1) {
        this.trainingIndex += 1;
      } else {
        this.trainingCompleted = true;
        this.renderTraining();
        setTimeout(() => {
          this.closeAll();
          this.onQuestReward?.onAllTrainingDone?.();
        }, 350);
        return;
      }
    }
    this.renderTraining();
  }
}
