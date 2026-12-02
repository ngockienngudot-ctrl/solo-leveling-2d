/**
 * System Notification, Dialogue Box, Defeat Retry, and System Awakening UI
 * synced with /data/quests.json.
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
    this.rulesEl = document.getElementById('dialogue-rules');

    this.defeatModalEl = document.getElementById('defeat-modal');
    this.defeatTitleEl = document.getElementById('defeat-title');
    this.btnRetryEl = document.getElementById('btn-retry');

    this.awakeningModalEl = document.getElementById('awakening-modal');
    this.awakeningTextEl = document.getElementById('awakening-text');
    this.btnAcceptEl = document.getElementById('btn-accept-player');

    this.queue = [];
    this.active = false;
    this.onQueueComplete = null;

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

  triggerDialogueById(dialogueId, options = {}) {
    const entry = this.dialogues.find((d) => d.id === dialogueId);
    if (!entry) return false;
    this.enqueue([{ ...entry, rules: options.rules || null }], options.onClose);
    return true;
  }

  triggerDialogueByEvent(triggerName, options = {}) {
    const matches = this.dialogues.filter((d) => d.trigger === triggerName);
    if (matches.length === 0) return false;
    this.enqueue(matches, options.onClose);
    return true;
  }

  enqueue(entries, onClose = null) {
    if (onClose) {
      this.onQueueComplete = onClose;
    }
    this.queue.push(...entries);
    if (!this.active) {
      this.advance();
    }
  }

  advance() {
    if (this.queue.length === 0) {
      this.active = false;
      this.dialogueBoxEl.classList.add('hidden');
      this.rulesEl.classList.add('hidden');
      this.rulesEl.innerHTML = '';
      if (this.onQueueComplete) {
        const cb = this.onQueueComplete;
        this.onQueueComplete = null;
        cb();
      }
      return;
    }

    const next = this.queue.shift();
    this.active = true;
    const speakerName = this.speakers.get(next.speaker_id) || next.speaker_id;
    this.speakerEl.textContent = speakerName;
    this.textEl.textContent = next.text;

    if (next.rules && next.rules.length > 0) {
      this.rulesEl.innerHTML = '';
      for (const rule of next.rules) {
        const li = document.createElement('li');
        li.textContent = rule;
        this.rulesEl.appendChild(li);
      }
      this.rulesEl.classList.remove('hidden');
    } else {
      this.rulesEl.classList.add('hidden');
      this.rulesEl.innerHTML = '';
    }

    this.dialogueBoxEl.classList.remove('hidden');
  }

  showDefeatModal(onRetry) {
    const failMsg = this.systemMessages.find((m) => m.id === 'system_quest_failed');
    this.defeatTitleEl.textContent = failMsg?.text || '[Nhiệm vụ thất bại.]';
    this.showNotificationById('system_quest_failed', 4000);
    this.defeatModalEl.classList.remove('hidden');

    this.btnRetryEl.onclick = () => {
      this.defeatModalEl.classList.add('hidden');
      onRetry?.();
    };
  }

  showAwakeningModal(onAccept) {
    const finalDlg = this.dialogues.find((d) => d.id === 'dialogue_double_dungeon_005');
    this.awakeningTextEl.textContent =
      finalDlg?.text ||
      '[Bạn đã đáp ứng đủ điều kiện.] [Bạn có muốn trở thành Người Chơi không?]';
    this.awakeningModalEl.classList.remove('hidden');

    this.btnAcceptEl.onclick = () => {
      this.awakeningModalEl.classList.add('hidden');
      onAccept?.();
    };
  }
}
