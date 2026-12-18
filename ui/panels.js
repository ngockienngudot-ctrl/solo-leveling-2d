/**
 * System UI Panels: [C] Character Status, [I] Split Inventory Grid + Detail,
 * [K] Skill Menu, and Daily Training Mini-Challenge modal.
 */
function svgPixelUri(rects) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">${rects}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const PIXEL_ITEM_ICONS = {
  item_random_gift_box: './assets/sprites/system_chest.png?v=9',
  item_kasaka_venom_fang: './assets/sprites/kasaka_venom_fang.png?v=8',
  item_hapjeong_key: './assets/sprites/dungeon_key.png?v=9',
  item_demon_castle_key: './assets/sprites/demon_castle_key.png?v=16',
  item_demon_castle_entry_key: './assets/sprites/demon_castle_key.png?v=16',
  item_gatekeeper_necklace: './assets/sprites/gatekeeper_necklace.png?v=17',
  item_stealth_rune_stone: './assets/sprites/stealth_rune_stone.png?v=19',
  item_rusty_dagger: svgPixelUri(
    '<rect x="11" y="2" width="3" height="2" fill="#94a3b8"/><rect x="9" y="4" width="3" height="2" fill="#cbd5e1"/><rect x="7" y="6" width="3" height="2" fill="#94a3b8"/><rect x="5" y="8" width="3" height="2" fill="#64748b"/><rect x="4" y="7" width="1" height="4" fill="#78350f"/><rect x="3" y="10" width="3" height="2" fill="#92400e"/><rect x="2" y="12" width="2" height="2" fill="#451a03"/>'
  ),
  item_old_clothes: svgPixelUri(
    '<rect x="5" y="2" width="6" height="2" fill="#475569"/><rect x="3" y="4" width="10" height="3" fill="#64748b"/><rect x="2" y="5" width="2" height="4" fill="#475569"/><rect x="12" y="5" width="2" height="4" fill="#475569"/><rect x="4" y="7" width="8" height="7" fill="#334155"/><rect x="7" y="4" width="2" height="4" fill="#1e293b"/>'
  ),
  item_small_health_potion: svgPixelUri(
    '<rect x="6" y="1" width="4" height="2" fill="#b45309"/><rect x="5" y="3" width="6" height="2" fill="#e2e8f0"/><rect x="4" y="5" width="8" height="2" fill="#dc2626"/><rect x="3" y="7" width="10" height="6" fill="#ef4444"/><rect x="4" y="13" width="8" height="2" fill="#991b1b"/><rect x="5" y="8" width="2" height="3" fill="#fca5a5"/>'
  ),
  item_small_mana_potion: svgPixelUri(
    '<rect x="6" y="1" width="4" height="2" fill="#b45309"/><rect x="5" y="3" width="6" height="2" fill="#e2e8f0"/><rect x="4" y="5" width="8" height="2" fill="#0284c7"/><rect x="3" y="7" width="10" height="6" fill="#38bdf8"/><rect x="4" y="13" width="8" height="2" fill="#0369a1"/><rect x="5" y="8" width="2" height="3" fill="#bae6fd"/>'
  ),
  item_goblin_fang: svgPixelUri(
    '<rect x="4" y="11" width="3" height="3" fill="#e2e8f0"/><rect x="6" y="9" width="3" height="3" fill="#f8fafc"/><rect x="8" y="6" width="3" height="4" fill="#cbd5e1"/><rect x="10" y="3" width="2" height="4" fill="#f8fafc"/><rect x="11" y="2" width="1" height="2" fill="#94a3b8"/>'
  ),
  item_hobgoblin_axe: svgPixelUri(
    '<rect x="7" y="2" width="2" height="12" fill="#78350f"/><rect x="3" y="2" width="5" height="5" fill="#94a3b8"/><rect x="2" y="3" width="2" height="4" fill="#e2e8f0"/><rect x="9" y="3" width="3" height="3" fill="#64748b"/>'
  ),
  item_red_knight_helmet: svgPixelUri(
    '<rect x="8" y="1" width="5" height="2" fill="#ef4444"/><rect x="11" y="3" width="3" height="2" fill="#dc2626"/><rect x="5" y="3" width="5" height="2" fill="#b91c1c"/><rect x="4" y="5" width="8" height="4" fill="#991b1b"/><rect x="3" y="7" width="10" height="6" fill="#7f1d1d"/><rect x="5" y="8" width="2" height="2" fill="#fde68a"/><rect x="9" y="8" width="2" height="2" fill="#fde68a"/><rect x="7" y="8" width="2" height="4" fill="#0f172a"/><rect x="4" y="13" width="8" height="2" fill="#450a0a"/>'
  ),
  item_hearthstone: svgPixelUri(
    '<rect x="7" y="1" width="2" height="2" fill="#bae6fd"/><rect x="5" y="3" width="6" height="3" fill="#38bdf8"/><rect x="4" y="6" width="8" height="5" fill="#0284c7"/><rect x="6" y="6" width="4" height="4" fill="#e0f2fe"/><rect x="5" y="11" width="6" height="3" fill="#7c3aed"/><rect x="7" y="14" width="2" height="1" fill="#c084fc"/>'
  ),
};

export function getItemIconSrc(item) {
  if (!item) return PIXEL_ITEM_ICONS.item_rusty_dagger;
  if (item.icon) return item.icon;
  return PIXEL_ITEM_ICONS[item.id] || PIXEL_ITEM_ICONS.item_goblin_fang;
}

export class SystemPanels {
  constructor(gameData, player, inventory, onQuestReward) {
    this.gameData = gameData;
    this.player = player;
    this.inventory = inventory;
    this.onQuestReward = onQuestReward;

    this.activePanel = null;
    this.shopMode = 'buy';
    this.shopCategory = 'weapon';
    this.activeInvTab = 'all';
    this.selectedItemId = null;

    this.panelEls = {
      status: document.getElementById('panel-status'),
      shop: document.getElementById('panel-shop'),
      inventory: document.getElementById('panel-inventory'),
      skills: document.getElementById('panel-skills'),
      training: document.getElementById('panel-training'),
    };

    // Status DOM
    this.statusMetaEl = document.getElementById('status-meta-row');
    this.statusPointsEl = document.getElementById('status-points-badge');
    this.statusListEl = document.getElementById('status-attr-list');
    this.statusDerivedEl = document.getElementById('status-derived-list');
    this.shopFeedback = document.getElementById('shop-feedback');
    this.panelEls.shop.addEventListener('click', event => this.handleShopClick(event));

    // Inventory DOM
    this.invGridEl = document.getElementById('inventory-grid');
    this.invDetailEl = document.getElementById('inventory-detail');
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

  resetTraining() {
    this.trainingCompleted = false;
    this.trainingIndex = 0;
    for (const ex of this.trainingExercises) {
      ex.current = 0;
    }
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
    else if (panelName === 'shop') {
      this.shopMode = 'buy';
      this.renderShop();
    }
    else if (panelName === 'inventory') this.renderInventory();
    else if (panelName === 'skills') this.renderSkills();
    else if (panelName === 'training') this.renderTraining();
  }

  closeAll() {
    clearTimeout(this.feedbackTimer);
    this.shopFeedback.textContent = '';
    this.activePanel = null;
    for (const el of Object.values(this.panelEls)) {
      el?.classList.add('hidden');
    }
  }

  renderStatus() {
    const p = this.player;
    const isMonarch = p.jobTitle === 'Hoàng Đế Bóng Tối';
    this.statusMetaEl.innerHTML = `
      <span>Chức nghiệp: <strong class="${isMonarch ? 'job-title-monarch' : ''}">${p.jobTitle || 'Thợ Săn'}</strong></span>
      <span>Cấp: <strong>LV. ${p.level}</strong></span>
      <span>EXP: <strong>${Math.floor(p.exp)} / ${p.getRequiredExp()}</strong></span>
      <strong class="wallet">${p.gold.toLocaleString('vi-VN')} GOLD</strong>
      <button type="button" id="open-shop" title="Mở nhanh [B]">[ 🛒 CỬA HÀNG HỆ THỐNG ]</button>
    `;
    this.statusMetaEl.querySelector('#open-shop').onclick = () => this.open('shop');
    this.statusPointsEl.textContent = `Điểm cộng: ${p.statPoints}`;

    const statDefs = this.gameData.stats || {};
    this.statusListEl.innerHTML = '';
    const bonusMap = {
      str: p.equipStrBonus || 0,
      agi: p.equipAgiBonus || 0,
      per: p.equipPerBonus || 0,
    };
    for (const key of ['str', 'vit', 'agi', 'int', 'per']) {
      const def = statDefs[key] || { name: key.toUpperCase(), name_vi: key.toUpperCase() };
      const bonus = bonusMap[key] || 0;
      const row = document.createElement('div');
      row.className = 'attr-row';
      row.innerHTML = `
        <div class="attr-info">
          <span class="attr-code">${key.toUpperCase()}</span>
          <span class="attr-name">${def.name_vi || def.name}</span>
        </div>
        <div class="attr-actions">
          <span class="attr-val">${p.stats[key]}${
            bonus > 0
              ? ` <span style="color:#34d399;font-size:11.5px">(+${bonus})</span>`
              : ''
          }</span>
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
      <div><span>Tốc độ chạy</span><strong>${Math.round(p.moveSpeed)}</strong></div>
    `;
  }

  handleShopClick(event) {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    const { panel, mode, category, trade } = button.dataset;
    if (panel) return this.open(panel);
    if (mode) this.shopMode = mode;
    if (category) this.shopCategory = category;
    if (!mode && !category && !trade) return;
    clearTimeout(this.feedbackTimer);
    this.shopFeedback.textContent = '';
    if (trade) {
      const result = this.inventory.trade(this.shopMode, trade, this.player);
      const message = this.gameData.system_messages.find(m => m.id === result);
      if (message.type === 'success') this.onQuestReward.onTrade();
      this.shopFeedback.dataset.type = message.type;
      this.shopFeedback.textContent = message.text;
      this.feedbackTimer = setTimeout(() => { this.shopFeedback.textContent = ''; }, 2100);
    }
    this.renderShop();
    if (trade) this.panelEls.shop.querySelector(`[data-trade="${trade}"]`)?.focus({ preventScroll: true });
  }

  renderShop() {
    const root = this.panelEls.shop;
    const selling = this.shopMode === 'sell';
    root.querySelector('#shop-wallet').textContent = `${this.player.gold.toLocaleString('vi-VN')} GOLD`;
    root.querySelector('.shop-tabs').classList.toggle('hidden', selling);
    for (const btn of root.querySelectorAll('[data-mode], [data-category]')) {
      btn.setAttribute('aria-pressed', btn.dataset.mode === this.shopMode || btn.dataset.category === this.shopCategory);
    }
    const list = selling
      ? this.inventory.getItemsByCategory().materials.filter(i => i.type === 'material' && i.sell_price > 0)
      : [...this.inventory.catalog.values()].filter(i => i.type === this.shopCategory && i.buy_price > 0);
    const items = root.querySelector('#shop-items');
    items.innerHTML = list.map(item => {
      const qty = this.inventory.items.get(item.id) || 0;
      const full = !selling && qty >= (item.stack_limit ?? 99);
      const price = selling ? item.sell_price : item.buy_price;
      const stats = item.stats || {};
      const values = [
        stats.attack && `+${stats.attack} ATK`,
        stats.defense && `+${stats.defense} DEF`,
        stats.max_hp && `+${stats.max_hp} HP tối đa`,
      ].filter(Boolean);
      const note = item.special_effects?.map(e => `${e.name} · ${e.desc}`).join(' ') || item.description;
      return `<article class="shop-row rarity-${item.rarity}">
        <div class="shop-icon"><img src="${getItemIconSrc(item)}" alt="" /></div>
        <div class="shop-info">
          <small>HẠNG ${item.rank} <span>Đang có ×${qty}</span></small>
          <h3 title="${item.name}">${item.name_vi}</h3>
          ${values.length ? `<strong>${values.join('　')}</strong>` : ''}
          <p>${note}</p>
        </div>
        <div class="shop-price">
          <strong>${price.toLocaleString('vi-VN')} G</strong>
          <button data-trade="${item.id}" ${full ? 'disabled' : ''}>
            ${selling ? 'BÁN' : full ? item.stack_limit === 1 ? 'ĐÃ CÓ' : 'ĐÃ ĐẦY' : 'MUA'}
          </button>
        </div>
      </article>`;
    }).join('');
    if (!list.length) {
      const empty = this.gameData.system_messages.find(m => m.id === 'shop_empty');
      items.innerHTML = `<div class="empty-note">${empty.text}</div>`;
    }
  }

  renderInventory() {
    const slots = document.getElementById('equipped-slots');
    slots.innerHTML = '';
    for (const [slot, label] of Object.entries({ weapon: 'Vũ khí', armor: 'Giáp', helmet: 'Mũ giáp', accessory: 'Phụ kiện' })) {
      const item = this.inventory.catalog.get(this.inventory.equipped[slot]);
      const button = document.createElement('button');
      button.disabled = !item;
      button.dataset.equipment = slot;
      button.innerHTML = `${item ? `<img src="${getItemIconSrc(item)}" alt="">` : ''}
        <span><small>${label}</small>${item?.name_vi || 'Trống'}</span>`;
      button.onclick = () => {
        this.activeInvTab = 'equipment';
        this.selectedItemId = item.id;
        this.renderInventory();
      };
      slots.appendChild(button);
    }
    this.invTabs.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === this.activeInvTab);
    });

    const grouped = this.inventory.getItemsByCategory();
    const list =
      this.activeInvTab === 'all'
        ? this.inventory.getAllItems()
        : grouped[this.activeInvTab] || [];

    if (!this.invGridEl || !this.invDetailEl) return;

    if (list.length === 0) {
      this.selectedItemId = null;
    } else if (!list.some((it) => it.id === this.selectedItemId)) {
      const priority =
        list.find((it) => it.id === 'item_demon_castle_key') ||
        list.find((it) => it.id === 'item_gatekeeper_necklace') ||
        list.find((it) => it.id === 'item_random_gift_box') ||
        list.find((it) => it.id === 'item_hapjeong_key') ||
        list.find((it) => it.id === 'item_kasaka_venom_fang');
      this.selectedItemId = priority ? priority.id : list[0].id;
    }

    this.invGridEl.innerHTML = '';
    const slotCount = Math.max(12, Math.ceil(list.length / 4) * 4);

    for (let i = 0; i < slotCount; i++) {
      const item = list[i];
      if (!item) {
        const emptySlot = document.createElement('div');
        emptySlot.className = 'inv-slot empty';
        this.invGridEl.appendChild(emptySlot);
        continue;
      }

      const slot = document.createElement('button');
      slot.type = 'button';
      slot.className = `inv-slot rarity-${item.rarity || 'common'} ${
        item.isEquipped ? 'equipped' : ''
      } ${item.id === this.selectedItemId ? 'selected' : ''}`;
      slot.title = item.name_vi || item.name;
      slot.setAttribute('aria-selected', item.id === this.selectedItemId ? 'true' : 'false');

      slot.innerHTML = `
        <img src="${getItemIconSrc(item)}" alt="${item.name_vi || item.name}" class="inv-slot-icon" />
        ${item.isEquipped ? '<span class="inv-slot-eq">E</span>' : ''}
        ${item.quantity > 1 ? `<span class="inv-slot-qty">x${item.quantity}</span>` : ''}
      `;
      slot.addEventListener('click', () => {
        this.selectedItemId = item.id;
        this.renderInventory();
      });
      this.invGridEl.appendChild(slot);
    }

    const selectedItem = list.find((it) => it.id === this.selectedItemId) || null;
    this._renderItemDetail(selectedItem);
  }

  _renderItemDetail(item) {
    if (!this.invDetailEl) return;
    if (!item) {
      this.invDetailEl.innerHTML = `<div class="empty-note">Chọn một vật phẩm ở bên trái để xem chi tiết & trang bị.</div>`;
      return;
    }

    const rankLabel =
      item.rank === 'Đặc biệt'
        ? 'Đặc biệt'
        : item.rank
          ? `Hạng ${item.rank}`
          : 'Hạng E';
    const categoryLabel =
      item.category_vi ||
      (item.type === 'weapon'
        ? 'Vũ khí - Dao găm'
        : item.type === 'armor'
          ? 'Giáp nhẹ'
          : item.type === 'helmet'
            ? 'Mũ giáp'
            : item.type === 'accessory'
            ? 'Phụ kiện - Vòng cổ'
            : item.type === 'chest'
              ? 'Hộp quà'
              : item.type === 'key'
                ? 'Chìa khóa Hầm ngục'
                : item.type === 'consumable'
                  ? 'Tiêu hao'
                  : 'Nguyên liệu');

    const statRows = [];
    if (item.location_vi) {
      statRows.push(`<div class="inv-stat-line"><span>Địa điểm</span><strong>${item.location_vi}</strong></div>`);
    }
    if (item.stats?.attack) {
      statRows.push(
        `<div class="inv-stat-line"><span>Chỉ số tấn công</span><strong>+${item.stats.attack} ATK</strong></div>`
      );
    }
    if (item.stats?.str) {
      statRows.push(`<div class="inv-stat-line"><span>Sức mạnh thêm</span><strong>+${item.stats.str} STR</strong></div>`);
    }
    if (item.stats?.agi) {
      statRows.push(`<div class="inv-stat-line"><span>Nhanh nhẹn</span><strong>+${item.stats.agi} AGI</strong></div>`);
    }
    if (item.stats?.per) {
      statRows.push(`<div class="inv-stat-line"><span>Giác quan (SEN)</span><strong>+${item.stats.per} SEN</strong></div>`);
    }
    if (item.stats?.max_hp) {
      statRows.push(`<div class="inv-stat-line"><span>Sinh lực tối đa</span><strong>+${item.stats.max_hp} HP</strong></div>`);
    }
    if (item.stats?.defense) {
      statRows.push(`<div class="inv-stat-line"><span>Phòng thủ</span><strong>+${item.stats.defense} DEF</strong></div>`);
    }
    if (item.stats?.critical_chance) {
      statRows.push(
        `<div class="inv-stat-line"><span>Tỷ lệ chí mạng</span><strong>+${Math.round(
          item.stats.critical_chance * 100
        )}% CRIT</strong></div>`
      );
    }
    if (item.effect?.type === 'restore_hp') {
      const heal = item.effect.ratio ? `${item.effect.ratio * 100}% HP tối đa` : `${item.effect.value} HP`;
      statRows.push(`<div class="inv-stat-line"><span>Hồi phục</span><strong>+${heal}</strong></div>`);
    }
    if (item.effect?.type === 'restore_mp') {
      statRows.push(`<div class="inv-stat-line"><span>Hồi phục</span><strong>+${item.effect.value} MP</strong></div>`);
    }

    const effectsHtml =
      Array.isArray(item.special_effects) && item.special_effects.length > 0
        ? `<div class="inv-detail-effects">
            <div class="inv-section-tag">HIỆU ỨNG ĐẶC BIỆT</div>
            ${item.special_effects
              .map(
                (ef) => `
              <div class="inv-effect-row">
                <span class="inv-effect-badge">${ef.name}</span>
                <span class="inv-effect-desc">${ef.desc}</span>
              </div>`
              )
              .join('')}
          </div>`
        : '';

    let actionBtnHtml = '';
    if (item.type === 'weapon' || item.type === 'armor' || item.type === 'helmet' || item.type === 'accessory') {
      actionBtnHtml = `<button type="button" class="system-btn inv-equip-btn ${
        item.isEquipped ? 'is-equipped' : ''
      }" data-inv-action="equip">${item.isEquipped ? '[ ĐANG TRANG BỊ ]' : '[ TRANG BỊ ]'}</button>`;
    } else if (item.type === 'chest') {
      actionBtnHtml = `<button type="button" class="system-btn inv-equip-btn inv-chest-btn" data-inv-action="open_chest">[ MỞ RƯƠNG ]</button>`;
    } else if (item.type === 'key') {
      actionBtnHtml = `<button type="button" class="system-btn inv-equip-btn inv-key-btn" data-inv-action="use_key">[ SỬ DỤNG ]</button>`;
    } else if (item.type === 'rune_stone') {
      actionBtnHtml = `<button type="button" class="system-btn inv-equip-btn inv-chest-btn" data-inv-action="absorb_rune">[ SỬ DỤNG / HẤP THỤ ]</button>`;
    } else if (item.type === 'consumable' || item.effect?.type === 'permanent_attack') {
      actionBtnHtml = `<button type="button" class="system-btn inv-equip-btn" data-inv-action="use">[ SỬ DỤNG ]</button>`;
    }

    this.invDetailEl.innerHTML = `
      <div class="inv-detail-top">
        <div class="inv-detail-preview rarity-${item.rarity || 'common'}">
          <img src="${getItemIconSrc(item)}" alt="${item.name_vi || item.name}" class="inv-detail-img" />
        </div>
        <div class="inv-detail-meta">
          <div class="inv-detail-name rarity-text-${item.rarity || 'common'}">${item.name_vi || item.name}</div>
          <div class="inv-detail-badges">
            <span class="inv-rank-badge rarity-${item.rarity || 'common'}">${rankLabel}</span>
            <span class="inv-cat-badge">${categoryLabel}</span>
          </div>
          <div class="inv-detail-qty">Số lượng: <strong>x${item.quantity}</strong></div>
        </div>
      </div>

      ${statRows.length > 0 ? `<div class="inv-detail-stats">${statRows.join('')}</div>` : ''}
      ${effectsHtml}
      <div class="inv-detail-lore">"${item.description}"</div>
      <div class="inv-detail-actions">${actionBtnHtml}</div>
    `;

    const actionBtn = this.invDetailEl.querySelector('[data-inv-action]');
    if (actionBtn) {
      actionBtn.addEventListener('click', () => {
        const act = actionBtn.dataset.invAction;
        if (act === 'open_chest') {
          this.onQuestReward?.onOpenChest?.(item);
          return;
        }
        if (act === 'use_key') {
          this.onQuestReward?.onUseDungeonKey?.(item);
          return;
        }
        if (act === 'absorb_rune') {
          this.onQuestReward?.onAbsorbRuneStone?.(item);
          return;
        }
        if (act === 'use') {
          this.onQuestReward.onUseItem(item.id);
        } else {
          this.inventory.toggleEquip(item.id, this.player);
        }
        this.renderInventory();
        if (this.activePanel === 'status') this.renderStatus();
      });
    }
  }

  renderSkills() {
    const skills = this.gameData.skills || [];
    this.skillListEl.innerHTML = '';

    for (const sk of skills) {
      let unlocked = Boolean(sk.unlocked_by_default);
      let lockReason = '';
      if (!unlocked) {
        if (sk.id === 'skill_stealth') {
          unlocked = Boolean(this.player.stealthUnlocked);
          if (!unlocked) lockReason = 'Hấp thụ Đá Kỹ Năng';
        } else if (sk.id === 'skill_shadow_extraction') {
          unlocked = Boolean(this.player.ariseUnlocked);
          if (!unlocked) lockReason = 'Hoàn thành Nhiệm vụ Chuyển chức';
        } else if (sk.unlock_level) {
          unlocked = this.player.level >= sk.unlock_level;
          if (!unlocked) lockReason = `Mở khóa ở LV. ${sk.unlock_level}`;
        } else if (sk.unlock_condition) {
          unlocked = false;
          lockReason = 'Mở khóa theo cốt truyện';
        }
      }

      const keyMap = {
        skill_basic_attack: '[J]',
        skill_dodge: '[Space]',
        skill_heavy_slash: '[Q]',
        skill_dash_strike: '[U]',
        skill_stealth: '[R]',
        skill_shadow_extraction: '[G]',
      };
      const keyTag = keyMap[sk.id] ? ` <kbd>${keyMap[sk.id]}</kbd>` : '';
      const row = document.createElement('div');
      row.className = `skill-card ${unlocked ? 'unlocked' : 'locked'}`;
      row.innerHTML = `
        <div class="skill-top">
          <span class="skill-name">${sk.name_vi || sk.name}${keyTag}</span>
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
