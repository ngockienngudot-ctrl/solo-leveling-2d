import { GateContract, unlockChapterProgress } from './sceneManager.js?v=37';
import { ContractMap } from './dungeon.js?v=37';
import { ContractEnemy } from './enemy.js?v=37';
import { ContractBoss } from './boss.js?v=37';
import { ContractJinHoAlly } from './ally.js?v=37';

const pick = list => list[Math.floor(Math.random()*list.length)];
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);

export class ChapterSeven {
  constructor(services) {
    Object.assign(this,services);
    this.text=this.config.text;
    this.mode=null;
    this.hud.initContract(this.config,()=>this.teleport());
  }

  get playing() { return ['hub','gym','raid'].includes(this.mode); }
  get waitingForJinHo() { return this.jinHo?.mode === 'celebrate_walk'; }
  get locked() { return !this.playing || !!this.workout || this.tree || this.waitingForJinHo || this.failed || !!this.ahnCutscene || this.relocateTimer>0; }

  start(resume=false) {
    this.walk=null;
    this.contract=new GateContract(this.config,this.player.level);
    this.hanJoined=false;
    this.gate1ShockSeen=false;
    this.ahnSangMinEventDone=false;
    this.ahnCutscene=null;
    this.ahnActor=null;
    this.relocateTimer=0;
    this.pendingSiteIdx=null;
    this.hubSiteIdx=0;
    this.campChatTimer=2.6;
    this.jinHo=null;
    this.failed=false;
    this.tree=false;
    this.resetRaid();
    this.finishing=false;
    this.quest.startQuest('quest_c7_contract');
    unlockChapterProgress(7);
    const saved=resume && this.contract.restore(this.player,this.inventory);
    if(saved) {
      this.hanJoined=saved.hanJoined;
      this.gate1ShockSeen=Boolean(saved.gate1ShockSeen);
      this.ahnSangMinEventDone=Boolean(saved.ahnSangMinEventDone);
      this.hubSiteIdx=this.contract.cleared;
      if(this.contract.completed)this.quest.completeActiveQuest(false);
      return this.hub();
    }
    this.change('park',this.text.park,()=>{
      this.map.addActor('song',620,274);
      this.map.addActor('lee',756,274,-1);
      this.walk='out';
    });
  }

  siteForIndex(idx = 0) {
    const sites = this.config.sites;
    if (!sites?.length) {
      return { image: 'c_rank_gate_staging_industrial', label: 'Khu Công Nghiệp Ngoại Ô Seoul', isPark: false };
    }
    const [image, label] = sites[((idx % sites.length) + sites.length) % sites.length];
    return { image, label, isPark: image === 'd_rank_gate_meeting' };
  }

  change(mode, caption, setup, file, portalStyle = null, travelSub = null) {
    const image = file ?? ({
      park: 'd_rank_gate_meeting', hub: 'c_rank_gate_staging_industrial',
      home: 'jinwoo_apartment', gym: 'seoul_training_gym',
    })[mode];
    const terrain = mode === 'hub'
      ? (image === 'd_rank_gate_meeting' ? this.terrain.park : null)
      : this.terrain[mode];
    this.hud.setInteractPrompt(false);
    this.workout = null;
    this.input.clearQueued();
    this.dialogue.clearNotification();
    const sparkColor = portalStyle === 'red' ? '#fb7185' : portalStyle === 'green' ? '#34d399' : '#38bdf8';
    const applySwitch = () => {
      this.mode = mode;
      this.vfx.clear();
      this.jinHo = null;
      this.ahnActor = null;
      this.ahnCutscene = null;
      this.relocateTimer = 0;
      this.pendingSiteIdx = null;
      this.campMembers = [];
      this.map = new ContractMap(mode, this.config, terrain, image);
      const p = this.player;
      Object.assign(p, {
        x: 688, y: mode === 'park' ? 275 : mode === 'gym' ? 532 : (image === 'd_rank_gate_meeting' ? 520 : 493),
        lunge: null, afterimages: [], isMoving: false, isSitting: false, isExercising: false, renderScale: 1, dashTimer: 0, isDashStriking: false,
      });
      if (mode === 'home') Object.assign(p, terrain.homeTalkPoint);
      this.mount(this.map);
    };
    const finishSwitch = () => {
      this.input.clearQueued();
      if (portalStyle) this.vfx.spawnPixelSparks(this.player.x, this.player.y - 10, sparkColor, 14, 1.05);
      setup?.();
    };
    if (travelSub !== null) {
      this.scene.startSiteTravelTransition(caption, travelSub, applySwitch, finishSwitch);
      return;
    }
    if (portalStyle) {
      this.vfx.playFx?.('warp_out', this.player.x, this.player.y + 8, { scale: 0.9 });
      this.vfx.spawnPixelSparks(this.player.x, this.player.y - 10, sparkColor, 20, 1.4);
      this.scene.startPortalTransition(caption, applySwitch, finishSwitch, { style: portalStyle });
      return;
    }
    this.scene.startBlackCaptionSequence(.24, .48, .29, caption, applySwitch, finishSwitch);
  }

  story(event,done) {
    this.input.clearQueued();
    return this.dialogue.triggerDialogueByEvent(event,{onClose:done});
  }

  home() {
    this.change('home',this.text.home,()=>{
      this.player.facing=-1;
      this.vfx.showEmote(this.player,'SWEAT',1.6);
      this.story('c7_home',()=>{
        this.phone();
        this.vfx.showEmote(this.player,'PHONE',3);
        this.story('c7_call',()=>this.hub(true));
      });
    });
  }

  relocateToNextSite(nextIdx) {
    const nextSite = this.siteForIndex(nextIdx);
    const title = nextIdx < this.contract.total
      ? `[ DI CHUYỂN TỚI CỔNG HẠNG C TIẾP THEO (#${nextIdx + 1} / ${this.contract.total}) ]`
      : '[ DI CHUYỂN TỚI CỔNG HẠNG C TIẾP THEO (CÀY TỰ DO) ]';
    this.hub(false, null, { siteIdx: nextIdx, travelTitle: title, travelSub: nextSite.label });
  }

  startAhnSangMinEvent(isPark, shouldRelocate = false) {
    const startX = isPark ? 688 : 1090;
    const startY = isPark ? 665 : 380;
    const targetX = isPark ? 520 : 605;
    const targetY = isPark ? 426 : 422;
    const ahn = this.map.addActor('ahn', startX, startY, isPark ? 1 : -1, false);
    ahn.nameColor = '#f8fafc';
    ahn.bubbleText = '';
    ahn.bubbleTimer = 0;
    this.ahnActor = ahn;
    this.vfx.showEmote(ahn, 'CALM', 2.0);
    this.ahnCutscene = {
      phase: 'pause',
      timer: 0.45,
      targetX,
      targetY,
      exitX: startX,
      exitY: startY,
      shouldRelocate,
    };
  }

  hub(first = false, portalStyle = null, opts = {}) {
    const siteIdx = opts.siteIdx ?? (opts.afterClear ? Math.max(0, this.contract.cleared - 1) : (this.hubSiteIdx ?? this.contract.cleared));
    this.hubSiteIdx = siteIdx;
    const site = this.siteForIndex(siteIdx);
    const caption = opts.travelTitle || (this.text.hub + ' · ' + site.label);
    this.change('hub', caption, () => {
      const map = this.map;
      const layout = site.isPark
        ? { jin: [595, 476, 1], han: [782, 452, -1], one: [842, 434, -1], two: [895, 464, -1], three: [748, 472, 1] }
        : { jin: [760, 468, -1], han: [512, 558, -1], one: [392, 544, 1], two: [448, 584, 1], three: [554, 586, -1] };
      this.jinHoHub = map.addActor('jin', ...layout.jin, false);
      const r1 = map.addActor('one', ...layout.one, false);
      const r2 = map.addActor('two', ...layout.two, false);
      const r3 = map.addActor('three', ...layout.three, false);
      this.han = map.addActor('han', ...layout.han, false);
      for (const m of [this.han, r1, r2, r3]) {
        m.campSeated = true;
        m.shockHop = 0;
        m.bubbleText = '';
        m.bubbleTimer = 0;
      }
      this.campMembers = [this.han, r1, r2, r3];

      if (!this.hanJoined) {
        this.hanJoined = true;
        this.vfx.showEmote(this.player, 'SHOCK', 2.3);
        const recognize = () => this.story('c7_recognize', () => {
          this.vfx.showEmote(this.player, 'CALM', 2);
          this.story('c7_seat', () => {
            this.save();
            this.dialogue.showNotification(this.text.help);
            this.vfx.showEmote(this.han, 'CALM', 1.6);
          });
        });
        if (first) this.story('c7_hub', recognize); else recognize();
        return;
      }
      if (this.contract.cleared === 1 && !this.gate1ShockSeen) {
        this.gate1ShockSeen = true;
        this.save();
        for (const m of this.campMembers) {
          m.shockHop = 0.36;
          this.vfx.showEmote(m, 'SHOCK', 3.0);
        }
        r1.bubbleText = 'Hả?! Hai người ra rồi sao?!';
        r1.bubbleTimer = 3.2;
        this.han.bubbleText = 'Không một vết xước luôn...?!';
        this.han.bubbleTimer = 3.4;
        this.story('c7_gate1_shock', () => {
          if (opts.afterClear) this.relocateToNextSite(this.contract.cleared);
        });
        return;
      }
      if (this.contract.cleared >= 14 && this.contract.cleared < 19 && !this.ahnSangMinEventDone) {
        this.startAhnSangMinEvent(site.isPark, Boolean(opts.afterClear));
        return;
      }
      if (opts.afterClear && !(this.contract.ready(this.player.level) && !this.contract.completed)) {
        this.han.bubbleText = this.contract.cleared === this.contract.total
          ? this.text.freeCamp
          : this.text.nextCamp.replace('{gate}', this.contract.cleared);
        this.han.bubbleTimer = 1.8;
        this.relocateTimer = 1.05;
        this.pendingSiteIdx = this.contract.cleared;
        return;
      }
      if (!this.contract.completed && this.contract.cleared === this.contract.total &&
          !this.contract.ready(this.player.level)) this.dialogue.showNotification(this.text.need);
    }, site.image, portalStyle, opts.travelSub ?? null);
  }

  teleport() {
    if (!this.playing || this.scene.isTransitioning() || this.tree || this.waitingForJinHo || this.failed ||
        this.dialogue.isOpen() || this.panels.isOpen()) return;
    if (this.boss?.active) return this.dialogue.showNotification(this.text.busy);
    this.workout=null;
    this.player.isExercising=false;
    if (this.mode==='gym') return this.hub(false, 'green');
    this.resetRaid();
    this.change('gym', this.text.gym, null, null, 'blue');
  }

  get targets() { return this.map?.enemies || []; }

  save() {
    if (!this.contract || !this.playing || this.failed || this.player.hp<=0) return;
    if (!this.contract.save(this.player,this.inventory,this.hanJoined,this.gate1ShockSeen,this.ahnSangMinEventDone) && !this.warned) {
      this.warned=true;
      this.dialogue.showNotification(this.text.saveError);
    }
  }

  resetRaid(keepJinHo = false) {
    this.player.raidAttack=1;
    this.player.raidSpeed=1;
    this.player.frostTime=0;
    this.buff='';
    this.roomDone=false;
    this.chest=false;
    this.boss=null;
    this.portalGrace=0;
    if (!keepJinHo) {
      this.jinHo = null;
      if (this.map) this.map.allyJinHo = null;
    }
    this.hud.closeTree();
  }

  enterGate() {
    this.contract.begin();
    this.enterRoom(0, null, null, 'blue');
  }

  exitLabel(ex) {
    const rooms = this.config.rooms;
    const target = rooms[ex.room];
    const done = this.contract.rooms?.has(ex.room);
    if (ex.room === 5) return '[★ 06: Sảnh Boss Nguyên Tố]';
    const arrows = { left: '← ', right: '→ ', top: '↑ ', topLeft: '↖ ', bottom: '↓ Về ' };
    return `[${arrows[ex.slot] || ''}${target.code}: ${target.name}${done ? ' ✓' : ''}]`;
  }

  openRoomPortals() {
    const c = this.contract;
    if (!this.map || c.current == null || c.current === 5) return;
    const exits = c.exitsFrom(c.current).map((ex) => ({
      ...ex,
      style: ex.room === 5 ? 'red' : c.rooms.has(ex.room) ? 'green' : 'blue',
      label: this.exitLabel(ex),
    }));
    this.map.setExitPortals(exits);
  }

  enterRoom(i, fromRoom = null, fromSlot = null, portalStyle = null) {
    const c = this.contract;
    const cleared = c.rooms?.has(i);
    if (cleared ? !c.revisit(i) : !c.enter(i)) return;
    this.tree = false;
    this.hud.closeTree();
    const [id, name, file] = c.mapForRoom(i);
    const room = this.config.rooms[i];
    const style = portalStyle || (i === 5 ? 'red' : cleared ? 'green' : 'blue');
    this.change(id, room.code + ' · ' + room.name + '  /  ' + name, () => {
      this.mode = 'raid';
      this.portalGrace = 0.85;
      const defaultY = i === 5 ? 585 : 485;
      this.player.x = 688;
      this.player.y = defaultY;
      if (fromRoom !== null && i < fromRoom) {
        const backPortal = c.exitsFrom(i).find((ex) => ex.room === fromRoom);
        if (backPortal) {
          const pt = this.map.portalSlot(backPortal.slot);
          const dx = 688 - pt.x, dy = 420 - pt.y;
          const dist = Math.hypot(dx, dy) || 1;
          this.player.x = Math.round(pt.x + (dx / dist) * 84);
          this.player.y = Math.round(pt.y + (dy / dist) * 84);
        }
      } else if (fromRoom !== null && i > fromRoom) {
        const southPortal = this.map.portalSlot('bottom');
        if (Math.hypot(this.player.x - southPortal.x, this.player.y - southPortal.y) < 76) {
          this.player.x = southPortal.x;
          this.player.y = Math.max(240, southPortal.y - 84);
        }
      }
      this.map.resolveCollision(this.player);
      this.jinHo = new ContractJinHoAlly(this.player.x + 56, Math.min(640, this.player.y + 18));
      this.map.resolveCollision(this.jinHo);
      this.map.allyJinHo = this.jinHo;

      if (cleared) {
        this.roomDone = true;
        this.chest = false;
        this.openRoomPortals();
        this.save();
        return;
      }

      this.roomDone = false;
      this.chest = false;
      this.map.setExitPortals([]);
      const spots = [[470, 345], [905, 345], [688, 265], [565, 285], [815, 285], [420, 415], [955, 415], [688, 355]];
      const y = i === 5 ? 260 : 306;
      if (i === 5) {
        const def = this.config.bosses.find((d) => d.id === c.guardian);
        this.boss = new ContractBoss(def, this.config, c.stage, 688, y);
        this.map.resolveCollision(this.boss);
        this.targets.push(this.boss);
        this.map.guardian = this.boss;
        this.dialogue.showNotification(def.name + ' · ' + this.text.element + ' ' + def.element, 'important', 1500);
        return;
      }
      this.map.roomIndex = i;
      for (let j = 0; j < room.count; j++) {
        const [x, sy] = i === 4 ? [688, y] : spots[j % spots.length];
        const def = { ...pick(this.config.mobs) };
        if (i === 4) { def.name = this.text.leader; def.height = 85; }
        const e = new ContractEnemy(def, this.config, c.stage, x, sy);
        e.maxHp = e.hp = Math.round(e.maxHp * room.power);
        e.damage = Math.round(e.damage * Math.sqrt(room.power));
        if (i === 1 || i === 4) e.tag = this.text.elite;
        if (i === 4) e.isMiniBoss = true;
        this.map.resolveCollision(e);
        this.targets.push(e);
      }
      if (i === 2) this.dialogue.showNotification(this.text.trap);
    }, file, style);
  }

  tick(dt) {
    if (this.mode === 'raid') this.tickCombat(dt);
    else if (this.mode === 'hub') this.tickHub(dt);
  }

  tickVisuals(dt) {
    for (const a of this.map?.actors || []) {
      if (a.shockHop > 0) a.shockHop = Math.max(0, a.shockHop - dt);
      if (a.bubbleTimer > 0) a.bubbleTimer = Math.max(0, a.bubbleTimer - dt);
    }
    if (this.mode === 'raid' && this.waitingForJinHo) {
      this.jinHo.update(dt, this.player, this.map, this.targets, this.boss, this.vfx, this.roomDone, this.contract?.current === 5);
    }
  }

  tickHub(dt) {
    this.tickVisuals(dt);
    if (!this.campMembers?.length || this.dialogue.isOpen()) return;
    this.campChatTimer -= dt;
    if (this.campChatTimer <= 0) {
      this.campChatTimer = 3.6 + Math.random() * 2.4;
      const lines = this.contract.cleared > 0
        ? ['Đúng là quái vật thật sự...', 'Tốc độ dọn cổng không tưởng nổi!', 'Uống ngụm nước đợi hai anh ấy đi.', 'Mới nhấp mắt đã xong một cổng rồi!']
        : ['Hôm nay trời mát thật đấy.', 'Hai người đó định vào thật sao?', 'Cứ ngồi trên bạt ghi giờ chờ thôi.', 'Chắc lát nữa là quay ra kêu giúp đấy...'];
      const speaker = pick(this.campMembers);
      if (speaker && speaker.bubbleTimer <= 0 && !speaker.pixelEmote) {
        speaker.bubbleText = pick(lines);
        speaker.bubbleTimer = 2.4;
      }
    }
  }

  tickCombat(dt) {
    const {player:p,map,input,vfx,scene,config,contract:c}=this;
    this.portalGrace = Math.max(0, (this.portalGrace || 0) - dt);
    if (!this.tree && this.jinHo) {
      this.jinHo.update(dt, p, map, this.targets, this.boss, vfx, this.roomDone, c.current === 5);
    }
    if (map.chest && map.chest.state === 'opening') {
      map.chest.shakeTimer -= dt;
      if (map.chest.shakeTimer <= 0) {
        map.chest.state = 'opened';
        vfx.playFx('sunburst', map.chest.x, map.chest.y - 24, { scale: 0.85, duration: 0.72 });
        vfx.playFx('holy_heal', map.chest.x, map.chest.y - 4, { scale: 0.9 });
        vfx.spawnPixelSparks(map.chest.x, map.chest.y - 22, '#fde047', 16, 1.3);
        vfx.spawnPixelSparks(map.chest.x, map.chest.y - 22, '#38bdf8', 12, 1.2);
        scene.triggerShake(3.5, 0.14);
        this.rewardRoom();
      }
      return;
    }
    if(this.roomDone || this.chest || this.tree) return;
    if(input.consumeAttack(true) && p.attackCooldown<=0) {
      this.hud.triggerSkillCast('attack');
      p.performComboAttack(this.targets,vfx,map);
    }
    if(c.room===2) map.tickTrap(dt,p,vfx,scene);
    for(const e of this.targets) {
      if(p.hp<=0) break;
      e.update(dt,p,map,vfx,scene);
      if(e.dead) {
        vfx.spawnPixelSparks(e.x,e.y-20,'#5eeaff',21,1.3);
        if(e===this.boss) return this.win();
        this.awardExp(config.loot.mobExp);
        p.gold+=config.loot.mobGold;
      }
    }
    if(p.hp<=0) {
      this.failed=true;
      this.resetRaid();
      this.dialogue.showDefeatModal(()=>{
        this.failed=false;
        p.restoreFull();
        this.hub();
      },this.text.retry);
      return;
    }
    map.enemies=this.targets.filter(e=>!e.dead);
    for (let i=0;i<this.targets.length;i++) for(const other of this.targets.slice(i+1)) {
      const e=this.targets[i], dist=distance(e,other);
      const minSep = e.radius > 20 || other.radius > 20 ? 74 : 66;
      if(dist>=minSep)continue;
      const k=(minSep-dist)*.5/(dist||1),dx=(other.x-e.x)*k,dy=(other.y-e.y)*k;
      const fOther = other.warning ? .35 : 1, fE = e.warning ? .35 : 1;
      other.move(dx*fOther,dy*fOther,map);
      e.move(-dx*fE,-dy*fE,map);
    }
    if(!this.targets.length) {
      map.trap=null;
      if(c.room===2) {
        this.chest=true;
        map.chest={x:688,y:435,state:'closed',shakeTimer:0};
      } else this.rewardRoom();
    }
  }

  rewardRoom() {
    const {contract:c,config,player:p,inventory:inv}=this;
    const i=c.room,room=config.rooms[i],loot=config.loot;
    if(i===5 || !c.finishRoom()) return;
    let bonus='';
    if(i===2) {
      this.chest=false;
      if(this.map.chest) this.map.chest.state='opened';
      if(Math.random()<.5) {p.raidAttack=1+config.effects.attackBuff;this.buff=this.text.buffAtk;}
      else {p.raidSpeed=1+config.effects.speedBuff;this.buff=this.text.buffSpeed;}
      bonus=this.buff;
    }
    if(i===3) { inv.addItem(loot.hp);inv.addItem(loot.mp);bonus=room.desc; }
    if(i===4) {
      p.hp=Math.min(p.maxHp,p.hp+Math.round(p.maxHp*config.effects.heal));
      p.mp=Math.min(p.maxMp,p.mp+Math.round(p.maxMp*config.effects.heal));
      bonus=room.desc;
    }
    if(room.exp)this.awardExp(room.exp);
    p.gold+=room.gold;
    const old=inv.items.get(loot.crystalId)||0;
    if(room.crystals)inv.addItem(loot.crystalId,room.crystals);
    const received=(inv.items.get(loot.crystalId)||0)-old;
    this.roomDone=true;
    this.input.clearQueued();
    this.openRoomPortals();
    if(i===2 && this.map.chest) {
      const cx=this.map.chest.x, cy=this.map.chest.y-54;
      this.vfx.spawnFloatingText(cx, cy, `+${room.gold} Gold`, '#fde047', 14);
      if(received>0) this.vfx.spawnFloatingText(cx, cy-18, `+${received} Tinh Thể Ma Thuật`, '#7dd3fc', 13);
      if(bonus) this.vfx.spawnFloatingText(cx, cy-36, `+${bonus}`, '#6ee7b7', 13);
    }
    this.dialogue.showNotification([room.name,room.exp&&'+'+room.exp+' EXP',room.gold&&'+'+room.gold+' G',
      received&&inv.catalog.get(loot.crystalId).name_vi+' ×'+received,received<room.crystals&&this.text.full,bonus].filter(Boolean).join(' · '),'success',2300);
    if(c.rooms.size===5) {
      this.scene.triggerFlash(0.42,'245, 158, 11');
      this.scene.triggerShake(7,0.24);
      this.dialogue.showNotification('[ PHONG ẤN PHÒNG BOSS ĐÃ MỞ! ]','important',3600);
    }
    this.save();
  }

  win() {
    const {contract:c,config,player:p,inventory}=this;
    // finishRoom caps the counter at 19, so distinguish repeat runs before awarding the gate.
    const freePlay = c.cleared >= c.total;
    const factor=1+c.stage*config.scaling.reward;
    if(c.room!==5 || !this.boss?.dead || !c.finishRoom())return;
    const {exp,gold,crystals,crystalId}=config.loot;
    const xp=Math.round(exp*factor),cash=Math.round(gold*factor);
    this.awardExp(xp);
    p.gold+=cash;
    const old=inventory.items.get(crystalId)||0;
    inventory.addItem(crystalId,crystals);
    const received=inventory.items.get(crystalId)-old;
    this.map.enemies=[];
    this.map.guardian=null;
    this.resetRaid(true);
    this.roomDone=true;
    this.input.clearQueued();
    this.vfx.playQuestComplete();
    this.dialogue.showNotification(this.text.win+' · '+c.cleared+'/'+c.total+' · +'+xp+' EXP · +'+cash+' G · '+
      inventory.catalog.get(crystalId).name_vi+' ×'+received+(received<crystals?' · '+this.text.full:''),'success',2600);
    this.save();
    const postEvent = freePlay ? 'c7_post_gate_free'
      : c.cleared === c.total ? 'c7_post_gate_19'
      : c.cleared === 1 ? 'c7_post_gate_1'
      : c.cleared <= 5 ? 'c7_post_gate_early'
      : c.cleared <= 12 ? 'c7_post_gate_mid'
      : 'c7_post_gate_late';
    const openExit = () => {
      this.input.clearQueued();
      this.map.setExitPortals([{ slot: 'bottom', room: 'hub', style: 'green', label: this.text.postGateExit }]);
    };
    const speak = () => {
      if (this.jinHo) this.vfx.showEmote(this.jinHo, 'CALM', 2.0);
      if (!this.story(postEvent, openExit)) openExit();
    };
    if (this.jinHo) this.jinHo.celebrateTo(p, speak);
    else speak();
  }

  updateLocked(dt) {
    const {player:p,input}=this;
    this.tickVisuals(dt);
    if (this.relocateTimer > 0) {
      this.relocateTimer -= dt;
      if (this.relocateTimer <= 0) {
        const nextIdx = this.pendingSiteIdx ?? this.contract.cleared;
        this.relocateTimer = 0;
        this.pendingSiteIdx = null;
        this.relocateToNextSite(nextIdx);
      }
      input.clearQueued();
      return;
    }
    if (this.ahnCutscene && this.ahnActor) {
      const cs = this.ahnCutscene;
      const ahn = this.ahnActor;
      if (cs.phase === 'pause') {
        cs.timer -= dt;
        if (cs.timer <= 0) cs.phase = 'approach';
      } else if (cs.phase === 'approach') {
        const dx = cs.targetX - ahn.x, dy = cs.targetY - ahn.y, dist = Math.hypot(dx, dy);
        if (dist > 6) {
          ahn.isMoving = true;
          ahn.walkTime = (ahn.walkTime || 0) + dt;
          if (Math.abs(dx) > 2) ahn.facing = dx >= 0 ? 1 : -1;
          const step = Math.min(dist, 165 * dt);
          ahn.x += (dx / dist) * step;
          ahn.y += (dy / dist) * step;
        } else {
          ahn.isMoving = false;
          ahn.facing = p.x >= ahn.x ? 1 : -1;
          cs.phase = 'dialogue';
          this.vfx.showEmote(ahn, 'CALM', 2.4);
          if (this.jinHoHub) this.vfx.showEmote(this.jinHoHub, 'SWEAT', 2.6);
          this.vfx.showEmote(p, 'CALM', 2.4);
          this.story('c7_ahn_sangmin', () => {
            if (this.ahnCutscene) this.ahnCutscene.phase = 'depart';
          });
        }
      } else if (cs.phase === 'depart') {
        const dx = cs.exitX - ahn.x, dy = cs.exitY - ahn.y, dist = Math.hypot(dx, dy);
        if (dist > 8) {
          ahn.isMoving = true;
          ahn.walkTime = (ahn.walkTime || 0) + dt;
          if (Math.abs(dx) > 2) ahn.facing = dx >= 0 ? 1 : -1;
          const step = Math.min(dist, 185 * dt);
          ahn.x += (dx / dist) * step;
          ahn.y += (dy / dist) * step;
          ahn.alpha = Math.min(1, Math.max(0, dist / 110));
        } else {
          ahn.isMoving = false;
          ahn.visible = false;
          this.ahnCutscene = null;
          this.ahnActor = null;
          this.ahnSangMinEventDone = true;
          this.save();
          if (cs.shouldRelocate) this.relocateToNextSite(this.contract.cleared);
        }
      }
      input.clearQueued();
      return;
    }
    if (this.walk) {
      const leaving=this.walk==='away';
      if (!leaving) { p.isMoving=true; p.y+=120*dt; }
      for (const a of this.map.actors) {
        a.isMoving=true;
        a.y+=(leaving?220:120)*dt;
        if(leaving) a.alpha=Math.min(1,Math.max(0,(603-a.y)/95));
      }
      if (!leaving && p.y>=410) {
        p.isMoving=false;
        for(const a of this.map.actors) a.isMoving=false;
        this.walk=null;
        this.story('c6_joohee_farewell',()=>{this.walk='away';});
      } else if (leaving && (!this.map.actors.length || this.map.actors[0].y>=605)) {
        this.walk=null;
        this.home();
      }
    } else if (this.workout) {
      const index=this.workout.index, daily=this.config.daily;
      this.workout.cooldown-=dt;
      p.exerciseBob+=dt;
      if ((input.consumeDash()||input.consumeAttack()) && this.workout.cooldown<=0) {
        this.workout.cooldown=daily.interval;
        this.vfx.showEmote(p,'SWEAT',.53);
        const earned=this.contract.beat(index);
        if (this.contract.reps[index]===daily.beats) {
          this.workout=null;
          p.isExercising=false;
        }
        if (earned) {
          this.awardExp(daily.exp);
          p.gold+=daily.gold;
          p.statPoints+=daily.points;
          p.restoreFull();
          this.save();
          this.vfx.playQuestComplete();
          this.dialogue.showNotification('+'+daily.exp+' EXP · +'+daily.gold+' G · +'+daily.points+' '+this.text.benefit+' · '+this.text.recover,'success',3600);
        }
      }
    }
    input.clearQueued();
  }

  updateHud(available) {
    if (!this.playing) {
      this.hud.gymButton.classList.add('hidden');
      this.hud.gymPanel.classList.add('hidden');
      this.hud.renderMinimap(null, false);
      return;
    }
    const {contract:c,player:p,input,hud,text:t}=this;
    if(this.tree) { input.clearQueued();return; }
    if(!this.dialogue.isOpen() && performance.now()>=(this.nextSave||0)){
      this.save();
      this.nextSave=performance.now()+500;
    }
    if (c.refresh()) this.dialogue.showNotification(t.refresh,'success',2800);
    if (c.cleared===c.total) this.quest.completeObjective('c7_gates');
    if (p.level>=c.goal) this.quest.completeObjective('c7_level');
    hud.updateContract(c,p,this.mode,this.workout,available&&!this.failed,this.boss);
    hud.renderMinimap(c,this.mode==='raid'&&available&&!this.failed);
    for(const s of this.map.stations) s.done=c.reps[s.index]===this.config.daily.beats;
    if (!available || this.locked) return;
    if (this.mode === 'raid') {
      this.map.nearPortal = null;
      if (this.roomDone) {
        let near = null;
        let bestDist = 92;
        for (const ep of this.map.exitPortals || []) {
          const d = distance(p, ep);
          if (d < bestDist) {
            bestDist = d;
            near = ep;
          }
        }
        this.map.nearPortal = near;
        if (near) {
          hud.setInteractPrompt(true, '[E / F] Bước vào ' + near.label.replace(/^\[|\]$/g, ''));
          if (input.consumeInteract()) {
            return near.room === 'hub'
              ? this.hub(false, 'green', { afterClear: true })
              : this.enterRoom(near.room, c.current, near.slot, near.style);
          }
        } else {
          hud.setInteractPrompt(false);
        }
      } else if (this.chest && this.map.chest?.state === 'closed' && distance(p, this.map.chest) < 88) {
        hud.setInteractPrompt(true, t.chest);
        if (input.consumeInteract()) {
          this.map.chest.state = 'opening';
          this.map.chest.shakeTimer = 0.15;
          input.clearQueued();
          hud.setInteractPrompt(false);
        }
      } else {
        hud.setInteractPrompt(false);
      }
      return;
    }
    if (this.mode === 'hub') {
      this.map.nearHubGate = false;
      this.map.hubGateLabel = '';
      if (c.ready(p.level) && !c.completed && !this.finishing) {
        this.finishing = true;
        this.story('c7_finish', () => {
          this.quest.completeActiveQuest(false);
          c.completed = true;
          this.finishing = false;
          unlockChapterProgress(8);
          this.save();
          this.scene.triggerShake(9, .32);
          this.scene.triggerFlash(.46, '139, 92, 246');
          this.vfx.playQuestComplete();
          this.dialogue.showNotification(t.complete, 'job', 8000, null, t.chapter8);
          this.onCompleteChapter7?.();
        });
        return;
      }
      if (this.han && distance(p, this.han) < 88) {
        hud.setInteractPrompt(true, t.talk);
        if (input.consumeInteract()) this.story('c7_han' + (c.cleared === c.total ? 4 : Math.floor(c.cleared / 5)));
      } else if (distance(p, { x: 688, y: 274 }) < 96) {
        const lbl = t.gate + (c.cleared === c.total ? ' · ' + t.free : ' #' + (c.cleared + 1));
        this.map.nearHubGate = true;
        this.map.hubGateLabel = lbl;
        hud.setInteractPrompt(true, lbl);
        if (input.consumeInteract()) this.enterGate();
      } else {
        hud.setInteractPrompt(false);
      }
    }
    if (this.mode === 'gym') {
      const station = this.map.stations.find(s => distance(s, p) < 65);
      if (p.y > 680 && Math.abs(p.x - 688) < 82) {
        hud.setInteractPrompt(true, t.leave);
        if (input.consumeInteract()) return this.teleport();
      } else if (station && !station.done) {
        hud.setInteractPrompt(true, '[E / F] ' + station.name);
        if (input.consumeInteract()) {
          this.workout = { index: station.index, cooldown: 0 };
          input.clearQueued();
          p.isMoving = false; p.isExercising = true; p.exerciseBob = 0;
        }
      } else {
        hud.setInteractPrompt(false);
      }
    }
  }
}
