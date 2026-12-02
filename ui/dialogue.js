/**
 * System Notification & Dialogue Box controller synced with /data/quests.json.
 */
export class DialogueSystem {
  constructor(gameData) {
    this.dialogues = gameData.dialogues || [];
    this.systemMessages = gameData.system_messages || [];
    this.speakers = this._buildSpeakerMap(gameData);

    this.notifEl = document.getElementById('system-notification');
    this.notifTextEl = document.getElementById('system-notification-text');
    this.notifTimer = null;

    this.dialogueBoxEl = document.getElementById('dialogue-box');
    this.speakerEl = document.getElementById('dialogue-speaker');
    this.textEl = document.getElementById('dialogue-text');

    this.queue = [];
    this.active = false;

    this.dialogueBoxEl.addEventListener('click', () => {
      this.advance();
    });
  }

  _buildSpeakerMap(gameData) {
    const map = new Map();
    for (const npc of gameData.npcs || []) {
      map.set(npc.id, npc.name_vi || npc.name);
    }
    for (const char of gameData.characters || []) {
      map.set(char.id, char.name);
    }
    if (!map.has('system')) {
      map.set('system', map.get('npc_system') || 'Hệ Thống');
    }
    return map;
  }

  isOpen() {
    return this.active;
  }

  showNotificationById(messageId, durationMs = 3500) {
    const msg = this.systemMessages.find((m) => m.id === messageId);
    if (msg) {
      this.showNotification(msg.text, msg.type, durationMs);
    }
  }

  showNotification(text, type = 'important', durationMs = 3500) {
    if (this.notifTimer) {
      clearTimeout(this.notifTimer);
    }
    this.notifEl.className = `system-notification notif-${type}`;
    this.notifTextEl.textContent = text;
    this.notifEl.classList.remove('hidden');

    this.notifTimer = setTimeout(() => {
      this.notifEl.classList.add('hidden');
      this.notifTimer = null;
    }, durationMs);
  }

  triggerDialogueById(dialogueId) {
    const entry = this.dialogues.find((d) => d.id === dialogueId);
    if (!entry) return false;
    this.enqueue([entry]);
    return true;
  }

  triggerDialogueByEvent(triggerName) {
    const matches = this.dialogues.filter((d) => d.trigger === triggerName);
    if (matches.length === 0) return false;
    this.enqueue(matches);
    return true;
  }

  enqueue(entries) {
    this.queue.push(...entries);
    if (!this.active) {
      this.advance();
    }
  }

  advance() {
    if (this.queue.length === 0) {
      this.active = false;
      this.dialogueBoxEl.classList.add('hidden');
      return;
    }

    const next = this.queue.shift();
    this.active = true;
    const speakerName = this.speakers.get(next.speaker_id) || next.speaker_id;
    this.speakerEl.textContent = speakerName;
    this.textEl.textContent = next.text;
    this.dialogueBoxEl.classList.remove('hidden');
  }
}
