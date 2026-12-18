// Run with Node 22.12+ from the project root.
import assert from 'node:assert/strict';
import { clearFrame, createFrame, createFx, painterFor } from '../Game-effect-main/src/core/fx.js';
import * as tendrils from '../Game-effect-main/src/fx/shadow/shadow-tendrils.js';

const frame = createFrame(144, 144);
const painter = painterFor(frame);
const line = painter.line;
let calls = 0;
// Catch invalid geometry at the source even when Painter safely skips it.
painter.line = function (x0, y0, x1, y1, ...args) {
  assert.ok([x0, y0, x1, y1].every(Number.isFinite), 'Invalid ARISE line endpoint');
  calls++;
  return line.call(this, x0, y0, x1, y1, ...args);
};

// Each seed produced a non-finite endpoint during the first G animation.
for (const seed of [9, 11, 13]) {
  const fx = createFx(tendrils, { x: 72, y: 100, seed });
  const before = calls;
  for (let i = 0; i < 180; i++) {
    fx.update(1.25 / 60);
    clearFrame(frame);
    fx.draw(frame);
  }
  assert.ok(calls > before, `Missing ARISE lines for seed ${seed}`);
}

// Fail immediately if an invalid line reaches rasterization, without hanging the test.
painter.put = () => assert.fail('Invalid line reached the pixel loop');
line.call(painter, NaN, -3, NaN, -3, 1);
line.call(painter, 0, 0, Infinity, 0, 1);
console.log('Chapter 8 ARISE passed (3 seeds, 540 frames, invalid endpoints skipped).');
