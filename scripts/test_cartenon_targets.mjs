// Run with Node.js 22.12+ from the project root. No browser or npm packages required.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { StatueOfGodBoss } from '../src/boss.js';
import { Dungeon } from '../src/dungeon.js';
import { updateGuardianTargets } from '../src/enemy.js';
import { getCartenonHunters } from '../src/sceneManager.js';

const data = JSON.parse(readFileSync(new URL('../data/quests.json', import.meta.url), 'utf8'));
const bossData = data.bosses.find(b => b.id === 'boss_statue_of_god');
const config = bossData.phases[1].guardian_targeting;
const player = { x: 0, y: 0 };
const hunters = Array.from({ length: 6 }, (_, i) => ({ x: i, y: 0, hp: 100 }));
const guards = [90, 20, 70, 60, 50, 40, 30, 10].map(x => ({ x, y: 0 }));
const npcOnly = () => 0.99;

// All eight roll for NPCs. Only the two nearest should be reassigned to the player.
updateGuardianTargets(guards, player, hunters, 0, config, npcOnly);
assert.deepEqual(guards.filter(g => g.target === player).map(g => g.x), [20, 10]);
for (const h of hunters) assert.ok(guards.filter(g => g.target === h).length <= 2);
const guard = guards[0];
const original = guard.target;
const deadline = guard.retargetAt;
assert.ok(deadline >= 2.5 && deadline <= 4);
updateGuardianTargets(guards, player, hunters, deadline - 0.01, config, () => 0);
assert.equal(guard.target, original);
updateGuardianTargets(guards, player, hunters, deadline, config, () => 0);
assert.ok(guards.every(g => g.target === player));

// Exclude fallen, hidden and escaped hunters in the same tick, even before timeout.
const team = { redshirts: hunters.slice(0, 3), allies: hunters.slice(3) };
updateGuardianTargets(guards, player, hunters, 9, config, npcOnly);
guard.target.fallen = true;
const active = getCartenonHunters(team);
assert.equal(active.length, 5);
updateGuardianTargets(guards, player, active, 9.1, config, npcOnly);
assert.ok(guards.every(g => !g.target.fallen));
guard.target.x = guard.x + config.break_distance_px + 1;
updateGuardianTargets(guards, player, active, 9.2, config, () => 0);
assert.equal(guard.target, player);
[{ hidden: true }, { fled: true }, { escaped: true }, { hp: 0 }, { fallen: true }]
  .forEach((flags, i) => Object.assign(active[i], flags));
assert.equal(getCartenonHunters(team).length, 0);
updateGuardianTargets(guards, player, [], 9.3, config, npcOnly);
assert.ok(guards.every(g => g.target === player));

// Keep one player assignment reserved to measure raw weights without the guarantee.
const pool = Array.from({ length: 6 }, () => ({ x: 1, y: 1 }));
const totals = new Map([player, ...pool].map(unit => [unit, 0]));
let seed = 24;
const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
for (let i = 0; i < 10000; i++) {
  guard.retargetAt = 0;
  updateGuardianTargets([guard, guards[1]], player, pool, 0, config, random);
  totals.set(guard.target, totals.get(guard.target) + 1);
}
assert.ok(Math.abs(totals.get(player) - 5000) < 500);
for (const h of pool) assert.ok(Math.abs(totals.get(h) - 5000 / pool.length) < 100);

// Use real hall collisions, with image loading and canvas drawing disabled.
globalThis.Image = class {};
globalThis.document = { createElement: () => ({ getContext: () => ({}) }) };
const boss = new StatueOfGodBoss(bossData, new Dungeon());
const hero = { x: 750, y: 1060, hp: 100, maxHp: 100, radius: 14 };
boss.start();
boss.phaseIndex = 1;
boss.guardians.length = 1;
const statue = boss.guardians[0];
Object.assign(statue, { x: 750, y: 800 });
for (let i = 0; i < 150 && statue.state === 'chase'; i++) boss.update(1 / 60, hero, {});
assert.equal(statue.state, 'windup');
assert.equal(statue.attackTarget, hero);
const hazard = boss.hazards[0];
assert.equal(hazard.warnTimer, 0.42);
assert.ok(boss._checkHit(hazard, hero));
const support = { x: 100, y: 500, target: hero, retargetAt: 10 };
const ally = { x: 800, y: 1100, role: 'leader' };
statue.retargetAt = boss.phaseTimer;
updateGuardianTargets([statue, support], hero, [ally], boss.phaseTimer, config, npcOnly);
assert.equal(statue.target, ally);
assert.equal(statue.attackTarget, hero);
assert.ok(boss._checkHit(hazard, hero));
console.log('Cartenon OK. Player and six NPCs in 10000 rolls:', ...totals.values());
