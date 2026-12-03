/**
 * Smooth 2D follow camera clamped to map boundaries, with gentle upward framing
 * offset when Dialogue Box is open so characters stay clearly visible.
 */
export class Camera {
  constructor(viewportWidth, viewportHeight) {
    this.x = 0;
    this.y = 0;
    this.width = viewportWidth;
    this.height = viewportHeight;
    this.smoothSpeed = 8;
    this.dialogueOffsetY = 0;
  }

  resize(viewportWidth, viewportHeight) {
    this.width = viewportWidth;
    this.height = viewportHeight;
  }

  snapTo(target, mapWidth, mapHeight) {
    this.x = target.x - this.width / 2;
    this.y = target.y - this.height / 2;
    this._clamp(mapWidth, mapHeight);
  }

  update(target, mapWidth, mapHeight, dt, isDialogueOpen = false) {
    const desiredOffset = isDialogueOpen ? 64 : 0;
    const factor = 1 - Math.exp(-this.smoothSpeed * dt);
    this.dialogueOffsetY += (desiredOffset - this.dialogueOffsetY) * factor;

    const desiredX = target.x - this.width / 2;
    const desiredY = target.y - this.height / 2 + this.dialogueOffsetY;

    this.x += (desiredX - this.x) * factor;
    this.y += (desiredY - this.y) * factor;
    this._clamp(mapWidth, mapHeight);
  }

  _clamp(mapWidth, mapHeight) {
    const maxX = Math.max(0, mapWidth - this.width);
    const maxY = Math.max(0, mapHeight - this.height);
    this.x = Math.max(0, Math.min(this.x, maxX));
    this.y = Math.max(0, Math.min(this.y, maxY));
  }
}
