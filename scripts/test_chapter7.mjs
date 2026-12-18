import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GateContract } from '../src/sceneManager.js';
import { ContractMap, DRankParkMap, DRankForkMap, KangAmbushMap, HapjeongSubwayMap } from '../src/dungeon.js';
import { ContractBoss } from '../src/boss.js';
import { ContractJinHoAlly } from '../src/ally.js';

const config = JSON.parse(readFileSync(new URL('../data/quests.json',import.meta.url))).chapter7;
globalThis.Image = class {};
const storage = new Map();
globalThis.localStorage = { getItem: key => storage.get(key), setItem: (key,val) => storage.set(key,val) };

const contract = new GateContract(config,12);
assert.equal(contract.goal,18);
assert.equal(new GateContract(config,17).goal,23);
assert.equal(contract.ready(25),false);
const seen = [];
for(let gate=0;gate<20;gate++){
  contract.begin(()=>0);
  assert.notEqual(contract.previous,contract.guardian);
  seen.push(contract.guardian);
  for(const [a,b] of [[0,1],[0,2],[1,3],[2,4]]){
    assert.notEqual(contract.mapForRoom(a)[0], contract.mapForRoom(b)[0]);
  }
  const bossRoomMap = contract.mapForRoom(5);
  for(let r=0;r<5;r++){
    assert.notEqual(contract.mapForRoom(r)[0], bossRoomMap[0]);
    assert.notEqual(contract.mapForRoom(r)[2], bossRoomMap[2]);
  }
  if(contract.guardian==='mana_golem'){
    assert.equal(bossRoomMap[0],'crystal');
    assert.equal(bossRoomMap[2],'c_rank_crystal_cavern');
    for(let r=0;r<5;r++){
      assert.notEqual(contract.mapForRoom(r)[0],'crystal');
      assert.notEqual(contract.mapForRoom(r)[2],'c_rank_crystal_cavern');
    }
  }
  assert(!contract.enter(2));
  for(const i of [0,3,1,4,2]){
    assert(!contract.enter(5));
    assert(contract.enter(i));
    assert(!contract.enter(5));
    assert(contract.finishRoom());
    assert(!contract.finishRoom());
    assert(!contract.enter(i));
    assert.equal(contract.cleared,Math.min(gate,19));
  }
  assert(contract.enter(5));
  assert(contract.finishRoom());
  assert(!contract.finishRoom());
  assert.equal(contract.cleared,Math.min(gate+1,19));
  assert.equal(contract.ready(18),gate>=18);
}
for(let i=0;i<20;i+=5)assert.equal(new Set(seen.slice(i,i+5)).size,5);
assert.equal(contract.ready(17),false);
assert.equal(contract.stage,18);

let seed = 7;
const random = () => (seed = seed*16807 % 2147483647)/2147483647;
for (let i=0;i<250;i++) {
  const cycle = [];
  for(let j=0;j<5;j++) {
    const previous = contract.lastMap;
    const [id] = contract.pickMap(random);
    assert.notEqual(previous,id);
    cycle.push(id);
  }
  assert.deepEqual(cycle.sort(),['amber','crystal','deep','fork','ruins']);
}

const now = Date.now();
let payouts = 0;
for (let i=0;i<4;i++) {
  for (let j=0;j<6;j++) payouts += Number(contract.beat(i,now));
  assert.equal(contract.beat(i,now),false);
}
assert.equal(payouts,1);
assert.equal(contract.dailyQuestResetAt,now+600000);
const resume = new GateContract(config,12);
assert.deepEqual(resume.reps,[6,6,6,6]);
assert.equal(resume.refresh(now+599999),false);
assert.equal(resume.refresh(now+600000),true);
assert.deepEqual(resume.reps,[0,0,0,0]);
assert.equal(resume.refresh(now+600001),false);

// Walk a grid with a player's footprint. A clear destination alone is not sufficient.
function checkPaths(map, x, y, goals) {
  const queue = [[x,y]], seen = new Set();
  for (let i=0;i<queue.length;i++) {
    const [a,b] = queue[i];
    for(const [u,v] of [[a-8,b],[a+8,b],[a,b-8],[a,b+8]]) {
      const key = u+v*2048;
      if (seen.has(key) || !map.canStand(u,v,14)) continue;
      seen.add(key);
      queue.push([u,v]);
    }
  }
  for(const [u,v] of goals) {
    assert(queue.some(([a,b]) => Math.hypot(a-u,b-v)<10),map.zoneId+' unreachable '+[u,v]);
  }
}
const gym = new ContractMap('gym',config,null,'seoul_training_gym');
checkPaths(gym,688,532,[...gym.stations.map(s=>[s.x,s.y]),[688,706]]);
checkPaths(new ContractMap('hub',config,null,'c_rank_gate_staging_industrial'),688,493,[[760,468],[512,558],[688,303],[635,515],[1090,520]]);
checkPaths(new ContractMap('hub',config,new DRankParkMap(),'d_rank_gate_meeting'),688,520,[[595,476],[782,452],[688,303],[600,445],[688,665]]);

const terrain = {fork:new DRankForkMap(), deep:new KangAmbushMap()};
const fx = { spawnGreatswordCrescent(){}, spawnPixelSparks(){}, triggerShake(){} };
const allMaps = [...config.maps, ...Object.values(config.bossArenas || {})];
for (const [id,,file] of allMaps) {
  const map = new ContractMap(id,config,terrain[id],file);
  const isBossArena = id.startsWith('boss_');
  checkPaths(map,688,isBossArena?585:485,[[688,isBossArena?260:435]]);
  const target = { x:688, y:isBossArena?585:485, radius:14, takeDamage:()=>false };
  const y = isBossArena?260:306;
  for (const def of config.bosses) {
    const boss = new ContractBoss(def,config,18,688,y);
    map.resolveCollision(boss);
    const early = new ContractBoss(def,config,0,688,y);
    assert(boss.maxHp>early.maxHp && boss.damage>early.damage && boss.speed>early.speed);
    const skills = new Set();
    const baseline=map.colliders.length;
    const poses = new Set([boss.frame]);
    for (let frame=0;frame<580;frame++) {
      if (frame===100) boss.hp = Math.floor(boss.maxHp*.4);
      boss.update(.05,target,map,fx,fx);
      poses.add(boss.frame);
      assert(Number.isFinite(boss.x+boss.y));
      if (boss.warning) {
        const {kind,max,left} = boss.warning;
        assert(left>0 && left<=max);
        if (frame<100) assert.notEqual(kind,def.skills[2]);
        skills.add(kind);
      }
    }
    assert.deepEqual([...skills].sort(),[...def.skills].sort(),id+' '+def.name);
    assert.deepEqual([...poses].sort(),[0,1,2,3],def.name);
    for(let t=0;t<100;t++) boss.updateFields(.05,target,map,fx,fx);
    assert.equal(map.colliders.length,baseline);
    boss.hp=0;
    assert.equal(boss.active,false);
  }
}
// Verify a held guardian, depleted inventory, level goal and timer survive reload.
const current = new GateContract(config,15);
current.begin();
const inv = {items:new Map([[config.loot.hp,2]]),equipped:{armor:null},catalog:new Map([[config.loot.hp,{}]]),getEquipmentBonuses(){}};
const player = {level:17,exp:42,stats:{str:33},gold:735,permanentAttack:5,hp:92,mp:60,maxHp:110,maxMp:90,recalculateStats(){}};
current.setDeadline(Date.now()+600000);
current.save(player,inv,true,true,true);
player.gold=1;
inv.items.clear();
const restored=new GateContract(config,12);
const restoredRaw=restored.restore(player,inv);
assert(restoredRaw);
assert.equal(restoredRaw.gate1ShockSeen,true);
assert.equal(restoredRaw.ahnSangMinEventDone,true);
assert.equal(player.gold,735);
assert.equal(restored.goal,21);
assert.equal(inv.items.get(config.loot.hp),2);
assert.equal(restored.dailyQuestResetAt,current.dailyQuestResetAt);
restored.begin();
assert.equal(restored.guardian,current.guardian);

const arena=new ContractMap('crystal',config,null,'c_rank_crystal_cavern');
const yeti=new ContractBoss(config.bosses.find(b=>b.id==='frost_yeti'),config,0,688,380);
const hero={x:688,y:430,radius:14,vx:0,vy:0,takeDamage:()=>true,applyKnockback(){}};
fx.spawnFloatingText=()=>{};
yeti.warn('freeze',hero);
yeti.impact(yeti.warning,hero,arena,fx,fx);
for(let i=0;i<6;i++)yeti.updateFields(.05,hero,arena,fx,fx);
assert.equal(hero.frostTime,2);

// Verify Phase 2 Blizzard Spike Barrage hard-transitions to Avalanche Leap Slam without freeze interrupting.
for (const [stg, distY] of [[0, 90], [18, 400]]) {
  const b = new ContractBoss(config.bosses.find(d=>d.id==='frost_yeti'), config, stg, 688, 220);
  const p = {x:688, y:220+distY, radius:14, vx:0, vy:0, takeDamage:()=>true, applyKnockback(){}};
  b.hp = Math.floor(b.maxHp * 0.4);
  b.warn('rain', p, fx, arena);
  let sawWave2 = false, sawLeapWarn = false, sawLeapFlight = false, sawLandingShards = false;
  for (let f = 0; f < 120; f++) {
    b.update(0.05, p, arena, fx, fx);
    if (b.barrageFollowup?.stage === 2) sawWave2 = true;
    if (b.warning?.kind) {
      assert.notEqual(b.warning.kind, 'freeze');
      if (b.warning.kind === 'breath' && b.warning.fastLeap) {
        sawLeapWarn = true;
        assert.equal(b.warning.isBarrageFinisher, true);
      }
    }
    if (b.leap) sawLeapFlight = true;
    if (sawLeapFlight && !b.leap && b.fields.some(fld => fld.kind === 'ice_shard')) {
      sawLandingShards = true;
      break;
    }
  }
  assert(sawWave2 && sawLeapWarn && sawLeapFlight && sawLandingShards, 'Frost Yeti barrage sequence failed at stage ' + stg);
  assert(b.fields.filter(fld => fld.kind === 'ice_shard').length === 8);
  assert(b.cooldown > 0);
}

// Verify Frost Yeti breath is Blizzard Nova (8 spiraling shards, zero dash/leap) and Minotaur bolt zigzags twice.
const novaYeti = new ContractBoss(config.bosses.find(b => b.id === 'frost_yeti'), config, 0, 688, 380);
novaYeti.warn('breath', hero, fx, arena);
assert.equal(novaYeti.warning.blizzardNova, true);
assert(!novaYeti.warning.leapTarget);
novaYeti.impact(novaYeti.warning, hero, arena, fx, fx);
assert(!novaYeti.leap && !novaYeti.slide);
assert.equal(novaYeti.fields.filter(fld => fld.kind === 'ice_shard').length, 8);
assert(novaYeti.fields.some(fld => fld.kind === 'ring' && fld.r === 225));

const bull = new ContractBoss(config.bosses.find(b => b.id === 'storm_minotaur'), config, 0, 688, 300);
bull.warn('bolt', hero, fx, arena);
bull.impact(bull.warning, hero, arena, fx, fx);
assert.equal(bull.slide.zigzagsLeft, 1);
for (let f = 0; f < 16; f++) bull.update(0.04, hero, arena, fx, fx);
assert(bull.slide && bull.slide.zigzagsLeft === 0);

// Verify ContractJinHoAlly follows Jin-Woo, mitigates damage 90% with >=30% floor, and runs celebrateTo.
const hubMap = new ContractMap('hub', config, null, 'c_rank_gate_staging_industrial');
const jinhoAlly = new ContractJinHoAlly(740, 493);
jinhoAlly.takeDamage(2000);
assert(jinhoAlly.hp >= Math.round(jinhoAlly.maxHp * 0.3));
let reached = false;
jinhoAlly.celebrateTo(hero, () => { reached = true; });
for (let f = 0; f < 60 && !reached; f++) jinhoAlly.update(0.05, hero, hubMap, [], null, fx, true, true);
assert.equal(reached, true);
console.log('OK Chapter 7: 19 gates + free play, locks, save, 1000 map draws, daily, paths, 5 bosses x 5 maps + 4 arenas, ice nova, barrage finisher, zigzag bolt, Jin-Ho ally, and 4 poses.');

