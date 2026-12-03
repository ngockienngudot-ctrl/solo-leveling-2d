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
    // Equipped slots by type: { weapon: itemId | null, armor: itemId | null }
    this.equipped = {
      weapon: null,
      armor: null,
    };

    for (const id of initialEquipmentIds) {
      this.addItem(id, 1);
      const def = this.catalog.get(id);
      if (def && (def.type === 'weapon' || def.type === 'armor')) {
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

    for (const slot of ['weapon', 'armor']) {
      const id = this.equipped[slot];
      if (!id) continue;
      const def = this.catalog.get(id);
      if (!def?.stats) continue;
      attack += def.stats.attack ?? 0;
      defense += def.stats.defense ?? 0;
      critical += def.stats.critical_chance ?? 0;
    }
    return { attack, defense, critical };
  }

  toggleEquip(itemId, player) {
    const def = this.catalog.get(itemId);
    if (!def || (def.type !== 'weapon' && def.type !== 'armor')) return false;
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
      if (def.type === 'weapon' || def.type === 'armor') {
        categories.equipment.push(entry);
      } else if (def.type === 'consumable') {
        categories.consumables.push(entry);
      } else {
        categories.materials.push(entry);
      }
    }
    return categories;
  }
}
