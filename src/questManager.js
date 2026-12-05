/**
 * Quest lifecycle manager synced with /data/quests.json and SystemHUD.
 * Handles active -> completed -> next_quest transitions and objective tracking.
 */
export class QuestManager {
  constructor(questsData, hud) {
    this.quests = questsData || [];
    this.hud = hud;
    this.activeQuest = null;
    this.completedQuests = new Set();
    this.objectiveState = new Map();
  }

  startQuest(questId) {
    const quest = this.quests.find((q) => q.id === questId);
    if (!quest) {
      console.warn(`Không tìm thấy nhiệm vụ: ${questId}`);
      return null;
    }

    this.activeQuest = quest;
    this.objectiveState.clear();
    for (const obj of quest.objectives || []) {
      this.objectiveState.set(obj.id, false);
    }
    this.hud.setQuest(quest);
    return quest;
  }

  getActiveQuestId() {
    return this.activeQuest?.id ?? null;
  }

  reset() {
    this.activeQuest = null;
    this.completedQuests.clear();
    this.objectiveState.clear();
  }

  isObjectiveCompleted(objectiveId) {
    return this.objectiveState.get(objectiveId) === true;
  }

  completeObjective(objectiveId) {
    if (!this.activeQuest || !this.objectiveState.has(objectiveId)) {
      return false;
    }
    if (this.objectiveState.get(objectiveId)) {
      return false;
    }
    this.objectiveState.set(objectiveId, true);
    this.hud.completeObjective(objectiveId);
    return true;
  }

  areAllObjectivesCompleted() {
    if (!this.activeQuest) return false;
    for (const done of this.objectiveState.values()) {
      if (!done) return false;
    }
    return true;
  }

  completeActiveQuest(autoAdvance = true) {
    if (!this.activeQuest) return null;
    const finished = this.activeQuest;
    this.completedQuests.add(finished.id);

    if (autoAdvance && finished.next_quest) {
      return this.startQuest(finished.next_quest);
    }
    return finished;
  }
}
