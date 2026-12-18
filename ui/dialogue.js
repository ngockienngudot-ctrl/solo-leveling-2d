/**
 * System Notification, Strict FIFO Dialogue Queue, Defeat Retry, and System Awakening UI
 * synced with /data/quests.json.
 */
export class DialogueSystem {
  constructor(gameData) {
    this.dialogues = gameData.dialogues || [];
    this.systemMessages = gameData.system_messages || [];
    this.speakers = this._buildSpeakerMap(gameData);

    this.notifEl = document.getElementById('system-notification');
    this.notifTagEl = this.notifEl?.querySelector('.notif-tag') || null;
    this.notifIconEl = document.getElementById('system-notification-icon');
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

    this.batches = [];
    this.currentQueue = [];
    this.currentOnClose = null;
    this.active = false;
    this.onStateChange = null;

    this.dialogueBoxEl.addEventListener('click', (e) => {
      e.stopPropagation();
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

  clearQueue() {
    this.batches = [];
    this.currentQueue = [];
    this.currentOnClose = null;
    this.active = false;
    this.dialogueBoxEl.classList.add('hidden');
    this.rulesEl.classList.add('hidden');
    this.rulesEl.innerHTML = '';
    this.onStateChange?.(false);
  }

  clearNotification() {
    if (this.notifTimer) {
      clearTimeout(this.notifTimer);
      this.notifTimer = null;
    }
    if (this.notifEl) {
      this.notifEl.classList.add('hidden');
    }
  }

  showNotificationById(messageId, durationMs = 3500) {
    const msg = this.systemMessages.find((m) => m.id === messageId);
    if (msg) {
      this.showNotification(msg.text, msg.type, durationMs);
    }
  }

  showNotification(text, type = 'important', durationMs = 3500, iconSrc = null, customTag = null) {
    if (this.notifTimer) {
      clearTimeout(this.notifTimer);
    }
    this.notifEl.className = `system-notification notif-${type}${iconSrc ? ' notif-with-icon' : ''}`;
    if (this.notifTagEl) {
      this.notifTagEl.textContent = customTag || '[ THÔNG BÁO HỆ THỐNG ]';
    }
    if (this.notifIconEl) {
      if (iconSrc) {
        this.notifIconEl.src = iconSrc;
        this.notifIconEl.classList.remove('hidden');
      } else {
        this.notifIconEl.removeAttribute('src');
        this.notifIconEl.classList.add('hidden');
      }
    }
    this.notifTextEl.textContent = text;
    this.notifEl.classList.remove('hidden');

    this.notifTimer = setTimeout(() => {
      this.notifEl.classList.add('hidden');
      this.notifTimer = null;
    }, durationMs);
  }

  showSkillUnlockNotification(skillName, keyLabel = '[R]', iconSrc = './assets/icons/skill_stealth.png?v=19') {
    this.showNotification(
      `Đã hấp thụ Đá Kỹ Năng! Mở khóa chiêu thức mới: ${skillName} ${keyLabel}`,
      'skill-unlock',
      4800,
      iconSrc,
      '[ MỞ KHÓA KỸ NĂNG MỚI ]'
    );
  }

  triggerDialogueById(dialogueId, options = {}) {
    const entry = this.dialogues.find((d) => d.id === dialogueId);
    if (!entry) return false;
    this.enqueue([{ ...entry, rules: options.rules || null }], options.onClose || null);
    return true;
  }

  showCustomDialogue(speakerName, text, onClose = null) {
    this.enqueue([{ speaker_id: 'civilian', speakerName, text }], onClose);
  }

  triggerDialogueByEvent(triggerName, options = {}) {
    const matches = this.dialogues.filter((d) => d.trigger === triggerName);
    if (matches.length === 0) return false;
    this.enqueue(matches, options.onClose || null);
    return true;
  }

  enqueue(entries, onClose = null) {
    if (!entries || entries.length === 0) return;
    if (this.active) {
      this.batches.push({ entries: [...entries], onClose });
      return;
    }
    this.currentQueue = [...entries];
    this.currentOnClose = onClose;
    this.advance();
  }

  advance() {
    if (this.currentQueue.length === 0) {
      const finishedCb = this.currentOnClose;
      this.currentOnClose = null;

      if (finishedCb) {
        finishedCb();
      }

      // If callback or pending batches queued another dialogue, run it next
      if (this.currentQueue.length === 0 && this.batches.length > 0) {
        const nextBatch = this.batches.shift();
        this.currentQueue = nextBatch.entries;
        this.currentOnClose = nextBatch.onClose;
      }

      if (this.currentQueue.length === 0) {
        this.active = false;
        this.dialogueBoxEl.classList.add('hidden');
        this.rulesEl.classList.add('hidden');
        this.rulesEl.innerHTML = '';
        this.onStateChange?.(false);
        return;
      }
    }

    const next = this.currentQueue.shift();
    const wasActive = this.active;
    this.active = true;
    if (!wasActive) {
      this.onStateChange?.(true);
    }

    const speakerName = next.speakerName || this.speakers.get(next.speaker_id) || next.speaker_id;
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

  showDefeatModal(onRetry, description) {
    const desc = this.defeatModalEl.querySelector('.modal-desc');
    desc.dataset.original ??= desc.textContent;
    desc.textContent = description ?? desc.dataset.original;
    const failMsg = this.systemMessages.find((m) => m.id === 'system_quest_failed');
    this.defeatTitleEl.textContent = failMsg?.text || '[Nhiệm vụ thất bại.]';
    this.showNotificationById('system_quest_failed', 4000);
    this.defeatModalEl.classList.remove('hidden');
    this.btnRetryEl.focus({ preventScroll:true });

    this.btnRetryEl.onclick = () => {
      this.defeatModalEl.classList.add('hidden');
      onRetry?.();
    };
  }

  showAwakeningModal(onAccept) {
    const tagEl = this.awakeningModalEl.querySelector('.modal-tag');
    if (tagEl) tagEl.textContent = '[ CỬA SỔ HỆ THỐNG ]';
    this.awakeningModalEl.classList.remove('job-change-theme');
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

  showJobChangeModal(tagText, bodyText, onAccept) {
    this.dismissJobChangeModal?.();
    const tagEl = this.awakeningModalEl.querySelector('.modal-tag');
    if (tagEl) tagEl.textContent = tagText || '[ THÔNG BÁO HỆ THỐNG ]';
    this.awakeningModalEl.classList.add('job-change-theme');
    this.awakeningTextEl.textContent = bodyText || '';
    this.awakeningModalEl.classList.remove('hidden');
    this.btnAcceptEl.focus({ preventScroll: true });

    this.dismissJobChangeModal = () => {
      window.removeEventListener('keydown', onKey);
      this.btnAcceptEl.onclick = null;
      this.dismissJobChangeModal = null;
      this.awakeningModalEl.classList.add('hidden');
      this.awakeningModalEl.classList.remove('job-change-theme');
      if (tagEl) tagEl.textContent = '[ CỬA SỔ HỆ THỐNG ]';
    };
    const confirm = () => {
      this.dismissJobChangeModal();
      onAccept?.();
    };
    const onKey = (e) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        confirm();
      }
    };
    window.addEventListener('keydown', onKey);
    this.btnAcceptEl.onclick = confirm;
  }
}
