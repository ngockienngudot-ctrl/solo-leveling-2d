/**
 * Inventory & Equipment manager synced with /data/quests.json items.
 */
export class InventoryManager {
  constructor(itemsData, initialEquipmentIds = []) {
    this.catalog = new Map();
    for (const item of itemsData || []) {
      this.catalog.set(item.id, item);
    }

    // Map<itemId, quantity>
    this.items = new Map();
    // Equipped slots by type: { weapon: itemId | null, armor: itemId | null, accessory: itemId | null }
    this.equipped = {
      weapon: null,
      armor: null,
      accessory: null,
    };

    for (const id of initialEquipmentIds) {
      this.addItem(id, 1);
      const def = this.catalog.get(id);
      if (def && (def.type === 'weapon' || def.type === 'armor' || def.type === 'accessory')) {
        this.equipped[def.type] = id;
      }
    }
  }

  resetToLoadout(itemEntries = [], equipIds = []) {
    this.items.clear();
    this.equipped.weapon = null;
    this.equipped.armor = null;
    this.equipped.accessory = null;

    for (const entry of itemEntries) {
      if (typeof entry === 'string') {
        this.addItem(entry, 1);
      } else if (entry && entry.id) {
        this.addItem(entry.id, entry.quantity ?? 1);
      }
    }
    for (const id of equipIds) {
      const def = this.catalog.get(id);
      if (def && (def.type === 'weapon' || def.type === 'armor' || def.type === 'accessory')) {
        if ((this.items.get(id) || 0) <= 0) {
          this.addItem(id, 1);
        }
        this.equipped[def.type] = id;
      }
    }
  }

  addItem(itemId, quantity = 1) {
    if (!this.catalog.has(itemId) || quantity <= 0) return;
    const current = this.items.get(itemId) || 0;
    const limit = this.catalog.get(itemId).stack_limit ?? 99;
    this.items.set(itemId, Math.min(limit, current + quantity));
  }

  removeItem(itemId, quantity = 1) {
    const current = this.items.get(itemId) || 0;
    if (current <= quantity) {
      this.items.delete(itemId);
    } else {
      this.items.set(itemId, current - quantity);
    }
  }

  getEquipmentBonuses() {
    let attack = 0;
    let defense = 0;
    let critical = 0;
    let str = 0;
    let agi = 0;
    let per = 0;
    let maxHp = 0;
    let specialEffects = [];

    for (const slot of ['weapon', 'armor', 'accessory']) {
      const id = this.equipped[slot];
      if (!id) continue;
      const def = this.catalog.get(id);
      if (def?.stats) {
        attack += def.stats.attack ?? 0;
        defense += def.stats.defense ?? 0;
        critical += def.stats.critical_chance ?? 0;
        str += def.stats.str ?? 0;
        agi += def.stats.agi ?? 0;
        per += def.stats.per ?? 0;
        maxHp += def.stats.max_hp ?? 0;
      }
      if (slot === 'weapon' && Array.isArray(def?.special_effects)) {
        specialEffects = def.special_effects;
      }
    }
    return {
      attack,
      defense,
      critical,
      str,
      agi,
      per,
      maxHp,
      weaponId: this.equipped.weapon || null,
      accessoryId: this.equipped.accessory || null,
      specialEffects,
    };
  }

  toggleEquip(itemId, player) {
    const def = this.catalog.get(itemId);
    if (!def || (def.type !== 'weapon' && def.type !== 'armor' && def.type !== 'accessory')) return false;
    if ((def.level_requirement ?? 1) > player.level) return false;

    if (this.equipped[def.type] === itemId) {
      this.equipped[def.type] = null;
    } else {
      this.equipped[def.type] = itemId;
    }
    player.recalculateStats(this.getEquipmentBonuses());
    return true;
  }

  useConsumable(itemId, player) {
    const def = this.catalog.get(itemId);
    if (!def || def.type !== 'consumable') return false;
    const qty = this.items.get(itemId) || 0;
    if (qty <= 0) return false;

    const eff = def.effect;
    if (!eff) return false;

    if (eff.type === 'restore_hp') {
      if (player.hp >= player.maxHp) return false;
      player.hp = Math.min(player.maxHp, player.hp + eff.value);
    } else if (eff.type === 'restore_mp') {
      if (player.mp >= player.maxMp) return false;
      player.mp = Math.min(player.maxMp, player.mp + eff.value);
    } else {
      return false;
    }

    this.removeItem(itemId, 1);
    return true;
  }

  getItemsByCategory() {
    const categories = {
      equipment: [],
      consumables: [],
      materials: [],
    };

    for (const [id, quantity] of this.items.entries()) {
      const def = this.catalog.get(id);
      if (!def) continue;
      const entry = {
        ...def,
        quantity,
        isEquipped: this.equipped[def.type] === id,
      };
      if (def.type === 'weapon' || def.type === 'armor' || def.type === 'accessory') {
        categories.equipment.push(entry);
      } else if (def.type === 'consumable' || def.type === 'chest' || def.type === 'key') {
        categories.consumables.push(entry);
      } else {
        categories.materials.push(entry);
      }
    }
    return categories;
  }

  getAllItems() {
    const list = [];
    for (const [id, quantity] of this.items.entries()) {
      const def = this.catalog.get(id);
      if (!def) continue;
      list.push({
        ...def,
        quantity,
        isEquipped: this.equipped[def.type] === id,
      });
    }
    const typePriority = { chest: 4, key: 3 };
    const rarityScore = { rare: 3, uncommon: 2, common: 1 };
    list.sort((a, b) => {
      const ta = typePriority[a.type] || 0;
      const tb = typePriority[b.type] || 0;
      if (ta !== tb) return tb - ta;
      if (a.isEquipped !== b.isEquipped) return a.isEquipped ? -1 : 1;
      const ra = rarityScore[a.rarity] || 0;
      const rb = rarityScore[b.rarity] || 0;
      if (ra !== rb) return rb - ra;
      return (a.name_vi || a.name).localeCompare(b.name_vi || b.name);
    });
    return list;
  }
}
