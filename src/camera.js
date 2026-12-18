/**
 * Smooth 2D follow camera clamped to map boundaries and centered when
 * the active map is smaller than the viewport.
 */
export class Camera {
  constructor(viewportWidth, viewportHeight) {
    this.x = 0;
    this.y = 0;
    this.width = viewportWidth;
    this.height = viewportHeight;
    this.smoothSpeed = 8;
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

  update(target, mapWidth, mapHeight, dt, _isDialogueOpen = false, customSpeed = null) {
    const spd = customSpeed ?? this.smoothSpeed;
    const factor = 1 - Math.exp(-spd * dt);
    const desiredX = target.x - this.width / 2;
    const desiredY = target.y - this.height / 2;

    this.x += (desiredX - this.x) * factor;
    this.y += (desiredY - this.y) * factor;
    this._clamp(mapWidth, mapHeight);
  }

  _clamp(mapWidth, mapHeight) {
    if (mapWidth < this.width) {
      this.x = -(this.width - mapWidth) / 2;
    } else {
      this.x = Math.max(0, Math.min(this.x, mapWidth - this.width));
    }

    if (mapHeight < this.height) {
      this.y = -(this.height - mapHeight) / 2;
    } else {
      this.y = Math.max(0, Math.min(this.y, mapHeight - this.height));
    }
  }
}
