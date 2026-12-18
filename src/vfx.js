/**
 * Pixel-grid VFX Manager (3x3 / 4x4 px blocks, crisp stepped arcs, projectiles,
 * healing circles, explosions, floating damage/heal numbers) + Game-effect-main
 * VfxSpritePlayer + Pixel Emotion Emote System (showEmote).
 */
import {
  createFrame,
  clearFrame,
  createFx,
  composite,
} from '../Game-effect-main/src/core/fx.js';
import * as fxBigExplosion from '../Game-effect-main/src/fx/explosions/big-explosion.js';
import * as fxDirtExplosion from '../Game-effect-main/src/fx/explosions/dirt-explosion.js';
import * as fxSmallExplosion from '../Game-effect-main/src/fx/explosions/small-explosion.js';
import * as fxPlasmaExplosion from '../Game-effect-main/src/fx/explosions/plasma-explosion.js';
import * as fxDarkExplosion from '../Game-effect-main/src/fx/shadow/dark-explosion.js';
import * as fxShadowFlames from '../Game-effect-main/src/fx/shadow/shadow-flames.js';
import * as fxShadowTendrils from '../Game-effect-main/src/fx/shadow/shadow-tendrils.js';
import * as fxHexSigil from '../Game-effect-main/src/fx/shadow/hex-sigil.js';
import * as fxSwordSlash from '../Game-effect-main/src/fx/melee/sword-slash.js';
import * as fxDaggerFlurry from '../Game-effect-main/src/fx/melee/dagger-flurry.js';
import * as fxDoubleSlash from '../Game-effect-main/src/fx/melee/double-slash.js';
import * as fxHeavyCleave from '../Game-effect-main/src/fx/melee/heavy-cleave.js';
import * as fxHammerSmash from '../Game-effect-main/src/fx/melee/hammer-smash.js';
import * as fxClawSwipe from '../Game-effect-main/src/fx/melee/claw-swipe.js';
import * as fxHitSpark from '../Game-effect-main/src/fx/impacts/hit-spark.js';
import * as fxCritHit from '../Game-effect-main/src/fx/impacts/crit-hit.js';
import * as fxGroundSlam from '../Game-effect-main/src/fx/impacts/ground-slam.js';
import * as fxShieldBlock from '../Game-effect-main/src/fx/impacts/shield-block.js';
import * as fxBluntHit from '../Game-effect-main/src/fx/impacts/blunt-hit.js';
import * as fxHeavyLanding from '../Game-effect-main/src/fx/impacts/heavy-landing.js';
import * as fxAcidSplash from '../Game-effect-main/src/fx/nature/acid-splash.js';
import * as fxToxicPuddle from '../Game-effect-main/src/fx/nature/toxic-puddle.js';
import * as fxFireball from '../Game-effect-main/src/fx/fire/fireball.js';
import * as fxCampfire from '../Game-effect-main/src/fx/fire/campfire.js';
import * as fxCandle from '../Game-effect-main/src/fx/fire/candle.js';
import * as fxTorch from '../Game-effect-main/src/fx/fire/torch.js';
import * as fxBrazier from '../Game-effect-main/src/fx/fire/brazier.js';
import * as fxFireBreath from '../Game-effect-main/src/fx/fire/fire-breath.js';
import * as fxFireRing from '../Game-effect-main/src/fx/fire/fire-ring.js';
import * as fxFireTornado from '../Game-effect-main/src/fx/fire/fire-tornado.js';
import * as fxArrow from '../Game-effect-main/src/fx/projectiles/arrow.js';
import * as fxPoof from '../Game-effect-main/src/fx/spawn/poof.js';
import * as fxPortal from '../Game-effect-main/src/fx/arcane/portal.js';
import * as fxHolySmite from '../Game-effect-main/src/fx/moves/holy-smite.js';
import * as fxSmite from '../Game-effect-main/src/fx/holy/smite.js';
import * as fxHolyPillar from '../Game-effect-main/src/fx/holy/holy-pillar.js';
import * as fxHealAoe from '../Game-effect-main/src/fx/holy/heal-aoe.js';
import * as fxHeal from '../Game-effect-main/src/fx/holy/heal.js';
import * as fxHalo from '../Game-effect-main/src/fx/holy/halo.js';
import * as fxSunburst from '../Game-effect-main/src/fx/holy/sunburst.js';
import * as fxLightningStrike from '../Game-effect-main/src/fx/lightning/lightning-strike.js';
import * as fxLightningCharge from '../Game-effect-main/src/fx/lightning/charge-up.js?v=26';
import * as fxSparkArc from '../Game-effect-main/src/fx/lightning/spark-arc.js?v=26';
import * as fxZapHit from '../Game-effect-main/src/fx/lightning/zap-hit.js';
import * as fxBallLightning from '../Game-effect-main/src/fx/lightning/ball-lightning.js';
import * as fxIceShatter from '../Game-effect-main/src/fx/ice/ice-shatter.js';
import * as fxSnowflakeBurst from '../Game-effect-main/src/fx/ice/snowflake-burst.js';
import * as fxFrostBreath from '../Game-effect-main/src/fx/ice/frost-breath.js';
import * as fxIcicleFall from '../Game-effect-main/src/fx/ice/icicle-fall.js';
import * as fxIceSpikes from '../Game-effect-main/src/fx/ice/ice-spikes.js';
import * as fxWaterJet from '../Game-effect-main/src/fx/water/water-jet.js';
import * as fxWhirlpool from '../Game-effect-main/src/fx/water/whirlpool.js';
import * as fxWaveCrash from '../Game-effect-main/src/fx/water/wave-crash.js';
import * as fxWaterSplash from '../Game-effect-main/src/fx/water/splash.js';
import * as fxFlamePillar from '../Game-effect-main/src/fx/fire/flame-pillar.js';
import * as fxManaBurst from '../Game-effect-main/src/fx/arcane/mana-burst.js';
import * as fxArcaneOrb from '../Game-effect-main/src/fx/arcane/arcane-orb.js';
import * as fxRuneCircle from '../Game-effect-main/src/fx/arcane/rune-circle.js';
import * as fxEarthStomp from '../Game-effect-main/src/fx/moves/earth-stomp.js';
import * as fxEarthSpike from '../Game-effect-main/src/fx/nature/earth-spike.js';
import * as fxGroundPound from '../Game-effect-main/src/fx/moves/ground-pound.js';
import * as fxDashStrike from '../Game-effect-main/src/fx/moves/dash-strike.js';
import * as fxQuestComplete from '../Game-effect-main/src/fx/ui/quest-complete.js';
import * as fxWarpOut from '../Game-effect-main/src/fx/scifi/warp-out.js';
import * as fxWarpIn from '../Game-effect-main/src/fx/scifi/warp-in.js';

const PORTAL_PALETTES = {
  blue: ['#0a122a', '#162856', '#1e40af', '#2563eb', '#38bdf8', '#7dd3fc', '#bae6fd', '#ffffff'],
  green: ['#06241b', '#0b4231', '#047857', '#10b981', '#34d399', '#6ee7b7', '#a7f3d0', '#ffffff'],
  purple: ['#120826', '#2e1065', '#4c1d95', '#6d28d9', '#8b5cf6', '#c084fc', '#e9d5ff', '#ffffff'],
  crimson_purple: ['#1e0738', '#4c1d95', '#9333ea', '#be123c', '#e11d48', '#f472b6', '#e9d5ff', '#fff1f2'],
  red: ['#22040a', '#4c0519', '#881337', '#be123c', '#f43f5e', '#fb7185', '#fda4af', '#fff1f2'],
};

export const SHADOW_MONARCH_PALETTE = ['#090414', '#1e1b4b', '#4c1d95', '#7c3aed', '#a855f7', '#38bdf8', '#e0f2fe'];

const VFX_LIBRARY = {
  big_explosion: { mod: fxBigExplosion, scale: 1.9, cacheable: false, defaultSpeed: 1.35 },
  dirt_explosion: { mod: fxDirtExplosion, scale: 1.85, cacheable: false, defaultSpeed: 1.2 },
  small_explosion: { mod: fxSmallExplosion, scale: 1.35, cacheable: false, defaultSpeed: 1.3 },
  plasma_explosion: { mod: fxPlasmaExplosion, scale: 1.45, cacheable: false, defaultSpeed: 1.25 },
  dark_explosion: { mod: fxDarkExplosion, scale: 1.75, cacheable: false, defaultSpeed: 1.25 },
  shadow_flames: { mod: fxShadowFlames, scale: 1.15, cacheable: true, defaultSpeed: 1.2 },
  shadow_tendrils: { mod: fxShadowTendrils, scale: 1.2, cacheable: false, defaultSpeed: 1.25 },
  hex_sigil: { mod: fxHexSigil, scale: 1.25, cacheable: false, defaultSpeed: 1.25 },
  sword_slash: { mod: fxSwordSlash, scale: 1.15, cacheable: true, defaultSpeed: 1.35 },
  dagger_flurry: { mod: fxDaggerFlurry, scale: 1.2, cacheable: true, defaultSpeed: 1.3 },
  double_slash: { mod: fxDoubleSlash, scale: 1.2, cacheable: true, defaultSpeed: 1.3 },
  heavy_cleave: { mod: fxHeavyCleave, scale: 1.4, cacheable: true, defaultSpeed: 1.35 },
  hammer_smash: { mod: fxHammerSmash, scale: 1.35, cacheable: true, defaultSpeed: 1.25 },
  claw_swipe: { mod: fxClawSwipe, scale: 1.2, cacheable: true, defaultSpeed: 1.35 },
  hit_spark: { mod: fxHitSpark, scale: 1.05, cacheable: true, defaultSpeed: 1.3 },
  crit_hit: { mod: fxCritHit, scale: 1.2, cacheable: true, defaultSpeed: 1.25 },
  ground_slam: { mod: fxGroundSlam, scale: 1.65, cacheable: false, defaultSpeed: 1.25 },
  shield_block: { mod: fxShieldBlock, scale: 1.1, cacheable: true, defaultSpeed: 1.25 },
  blunt_hit: { mod: fxBluntHit, scale: 1.1, cacheable: true, defaultSpeed: 1.2 },
  heavy_landing: { mod: fxHeavyLanding, scale: 1.05, cacheable: true, defaultSpeed: 1.35 },
  acid_splash: { mod: fxAcidSplash, scale: 1.15, cacheable: false, defaultSpeed: 1.35 },
  toxic_puddle: { mod: fxToxicPuddle, scale: 1.05, cacheable: false, defaultSpeed: 1.0 },
  fireball: { mod: fxFireball, scale: 1.05, cacheable: true, defaultSpeed: 1.4 },
  arrow: { mod: fxArrow, scale: 1.0, cacheable: true, defaultSpeed: 1.4 },
  poof: { mod: fxPoof, scale: 0.95, cacheable: true, defaultSpeed: 1.4 },
  portal: { mod: fxPortal, scale: 1.25, cacheable: true, defaultSpeed: 1.0 },
  holy_smite: { mod: fxHolySmite, scale: 1.35, cacheable: false, defaultSpeed: 1.25 },
  smite: { mod: fxSmite, scale: 1.4, cacheable: false, defaultSpeed: 1.3 },
  holy_pillar: { mod: fxHolyPillar, scale: 1.35, cacheable: false, defaultSpeed: 1.3 },
  heal_aoe: { mod: fxHealAoe, scale: 0.72, cacheable: true, defaultSpeed: 1.25 },
  holy_heal: { mod: fxHeal, scale: 1.05, cacheable: true, defaultSpeed: 1.25, fxOpts: { noActor: true } },
  holy_halo: { mod: fxHalo, scale: 0.95, cacheable: true, defaultSpeed: 1.0, fxOpts: { noActor: true } },
  sunburst: { mod: fxSunburst, scale: 0.9, cacheable: true, defaultSpeed: 1.45 },
  lightning_strike: { mod: fxLightningStrike, scale: 1.3, cacheable: false, defaultSpeed: 1.35 },
  lightning_charge: { mod: fxLightningCharge, scale: 1.15, cacheable: true, defaultSpeed: 1.85, fxOpts: { noActor: true } },
  spark_arc: { mod: fxSparkArc, scale: 0.9, cacheable: true, defaultSpeed: 1.5, fxOpts: { noStand: true } },
  zap_hit: { mod: fxZapHit, scale: 1.05, cacheable: true, defaultSpeed: 1.35 },
  ball_lightning: { mod: fxBallLightning, scale: 0.92, cacheable: true, defaultSpeed: 1.2 },
  ice_shatter: { mod: fxIceShatter, scale: 1.05, cacheable: true, defaultSpeed: 1.55, skipLead: 0.56, bakeDuration: 1.45 },
  snowflake_burst: { mod: fxSnowflakeBurst, scale: 1.3, cacheable: true, defaultSpeed: 1.45 },
  frost_breath: { mod: fxFrostBreath, scale: 1.4, cacheable: true, defaultSpeed: 1.25 },
  icicle_fall: { mod: fxIcicleFall, scale: 1.1, cacheable: true, defaultSpeed: 1.55 },
  ice_spikes: { mod: fxIceSpikes, scale: 0.9, cacheable: true, defaultSpeed: 1.35 },
  water_jet: { mod: fxWaterJet, scale: 1.05, cacheable: true, defaultSpeed: 1.3 },
  whirlpool: { mod: fxWhirlpool, scale: 1.35, cacheable: true, defaultSpeed: 1.15 },
  wave_crash: { mod: fxWaveCrash, scale: 1.35, cacheable: true, defaultSpeed: 1.45 },
  water_splash: { mod: fxWaterSplash, scale: 1.0, cacheable: true, defaultSpeed: 1.4 },
  flame_pillar: { mod: fxFlamePillar, scale: 0.9, cacheable: true, defaultSpeed: 1.55, skipLead: 0.54, bakeDuration: 1.95 },
  mana_burst: { mod: fxManaBurst, scale: 1.3, cacheable: true, defaultSpeed: 1.35 },
  arcane_orb: { mod: fxArcaneOrb, scale: 0.68, cacheable: true, defaultSpeed: 1.25 },
  rune_circle: { mod: fxRuneCircle, scale: 1.15, cacheable: true, defaultSpeed: 1.15 },
  earth_stomp: { mod: fxEarthStomp, scale: 1.25, cacheable: false, defaultSpeed: 1.25 },
  earth_spike: { mod: fxEarthSpike, scale: 1.2, cacheable: false, defaultSpeed: 1.3 },
  ground_pound: { mod: fxGroundPound, scale: 1.4, cacheable: false, defaultSpeed: 1.3 },
  dash_strike: { mod: fxDashStrike, scale: 1.1, cacheable: true, defaultSpeed: 1.45 },
  warp_out: { mod: fxWarpOut, scale: 1.55, cacheable: false, defaultSpeed: 1.45, fxOpts: { noActor: true } },
  warp_in: { mod: fxWarpIn, scale: 1.55, cacheable: false, defaultSpeed: 1.45, fxOpts: { noActor: true } },
  candle: { mod: fxCandle, scale: 0.9, cacheable: true, defaultSpeed: 1.0 },
  wall_torch: { mod: fxTorch, scale: 0.85, cacheable: true, defaultSpeed: 1.0, fxOpts: { flameOnly: true } },
  brazier_flame: { mod: fxBrazier, scale: 0.72, cacheable: true, defaultSpeed: 1.0, fxOpts: { flameOnly: true } },
  campfire_flame: { mod: fxCampfire, scale: 0.62, cacheable: true, defaultSpeed: 1.05, fxOpts: { flameOnly: true } },
  fire_breath: { mod: fxFireBreath, scale: 1.5, cacheable: true, defaultSpeed: 1.3 },
  fire_ring: { mod: fxFireRing, scale: 1.6, cacheable: false, defaultSpeed: 1.4 },
  fire_tornado: { mod: fxFireTornado, scale: 1.15, cacheable: true, defaultSpeed: 1.35, fxOpts: { flameOnly: true } },
};

/**
 * Renders modular pixel-art effects from Game-effect-main (pixelfx) cleanly onto HTML5 Canvas
 * with integer crispness (`imageSmoothingEnabled = false`), arbitrary rotation, horizontal flip,
 * custom palette overrides, and lazy frame-sheet baking for fast combat effects.
 */
export class VfxSpritePlayer {
  constructor() {
    this.instances = [];
    this.bakedSheets = new Map();
    this.maxInstances = 72;
  }

  clear() {
    this.instances = [];
  }

  _buildBakedKey(name, opts, entry) {
    const pal = Array.isArray(opts.palette) ? opts.palette.join(',') : 'default';
    const mergedFx = { ...(entry?.fxOpts || {}), ...(opts.fxOpts || {}) };
    const extra = Object.keys(mergedFx).length ? JSON.stringify(mergedFx) : '';
    return `${name}|${pal}|${extra}`;
  }

  _getBakedFrames(name, entry, opts) {
    const key = this._buildBakedKey(name, opts, entry);
    if (this.bakedSheets.has(key)) return this.bakedSheets.get(key);

    const mod = entry.mod;
    const meta = mod.meta || {};
    const [w, h] = meta.size || [128, 128];
    const [ox, oy] = meta.origin || [w >> 1, h >> 1];
    const duration = entry.bakeDuration ?? (meta.loop
      ? Math.min(4.2, Math.max(0.25, meta.duration || 1.0))
      : Math.min(2.6, Math.max(0.25, meta.duration || 0.8)));
    const fps = meta.loop ? 12 : 16;
    const maxFrames = meta.loop ? 24 : 28;
    const frameCount = Math.max(4, Math.min(maxFrames, Math.ceil(duration * fps)));
    const dt = duration / frameCount;

    const fxOpts = { x: ox, y: oy, ...(entry.fxOpts || {}), ...(opts.fxOpts || {}) };
    if (opts.palette) fxOpts.palette = opts.palette;
    const fx = createFx(mod, fxOpts);
    if (entry.skipLead > 0) {
      let rem = entry.skipLead;
      while (rem > 0) {
        const step = Math.min(0.04, rem);
        fx.update(step);
        rem -= step;
      }
    }
    const frame = createFrame(w, h, 0, 0);
    const frames = [];

    for (let i = 0; i < frameCount; i++) {
      clearFrame(frame);
      fx.draw(frame);
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const cctx = canvas.getContext('2d');
      const imgData = cctx.createImageData(w, h);
      composite(frame, imgData.data, null, opts.light ?? 1.05);
      cctx.putImageData(imgData, 0, 0);
      frames.push(canvas);
      fx.update(dt);
    }

    const sheet = { frames, w, h, ox, oy, duration, loop: Boolean(meta.loop) };
    this.bakedSheets.set(key, sheet);
    return sheet;
  }

  drawLoopingFx(ctx, camera, name, worldX, worldY, timeSec, opts = {}) {
    const entry = VFX_LIBRARY[name];
    if (!entry) return;
    const sheet = this._getBakedFrames(name, entry, opts);
    const speed = opts.speed ?? entry.defaultSpeed ?? 1;
    const scale = opts.scale ?? entry.scale ?? 1;
    const tNorm = ((Math.max(0, timeSec) * speed) % sheet.duration) / sheet.duration;
    const idx = Math.max(0, Math.min(sheet.frames.length - 1, Math.floor(tNorm * sheet.frames.length)));
    const sx = Math.round(worldX - camera.x);
    const sy = Math.round(worldY - camera.y);

    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    ctx.globalAlpha = opts.alpha ?? 1;
    ctx.translate(sx, sy);
    if (opts.angle) ctx.rotate(opts.angle);
    ctx.scale(opts.flipX ? -scale : scale, scale);
    ctx.drawImage(sheet.frames[idx], -sheet.ox, -sheet.oy, sheet.w, sheet.h);
    ctx.restore();
    ctx.imageSmoothingEnabled = prevSmooth;
  }

  play(name, x, y, opts = {}) {
    const entry = VFX_LIBRARY[name];
    if (!entry) return null;

    if (this.instances.length >= this.maxInstances) {
      this.instances.shift();
    }

    const mod = entry.mod;
    const meta = mod.meta || {};
    const scale = opts.scale ?? entry.scale ?? 1;
    const speed = opts.speed ?? entry.defaultSpeed ?? 1;
    const layer = opts.layer || 'air'; // 'floor' | 'air'

    if (entry.cacheable) {
      const sheet = this._getBakedFrames(name, entry, opts);
      const delay = opts.delay || 0;
      const inst = {
        mode: 'baked',
        sheet,
        x,
        y,
        angle: opts.angle || 0,
        flipX: Boolean(opts.flipX),
        scale,
        speed,
        layer,
        alpha: opts.alpha ?? 1,
        elapsed: -delay,
        maxLife: opts.duration ?? sheet.duration / speed,
        done: false,
      };
      this.instances.push(inst);
      return inst;
    }

    const [w, h] = meta.size || [240, 200];
    const [ox, oy] = meta.origin || [w >> 1, h >> 1];
    const fxOpts = { x: ox, y: oy, seed: ((Math.random() * 9999) | 0) + 1, ...(entry.fxOpts || {}), ...(opts.fxOpts || {}) };
    if (opts.palette) fxOpts.palette = opts.palette;
    const fx = createFx(mod, fxOpts);
    const frame = createFrame(w, h, 0, 0);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const cctx = canvas.getContext('2d');
    const imgData = cctx.createImageData(w, h);

    const inst = {
      mode: 'live',
      fx,
      frame,
      canvas,
      cctx,
      imgData,
      w,
      h,
      ox,
      oy,
      x,
      y,
      angle: opts.angle || 0,
      flipX: Boolean(opts.flipX),
      scale,
      speed,
      layer,
      alpha: opts.alpha ?? 1,
      light: opts.light ?? 1.05,
      dirty: true,
      maxLife: opts.duration ?? (meta.duration || 2.0) / speed,
      elapsed: -(opts.delay || 0),
      done: false,
    };
    this.instances.push(inst);
    return inst;
  }

  update(dt) {
    for (let i = this.instances.length - 1; i >= 0; i--) {
      const inst = this.instances[i];
      inst.elapsed += dt;
      if (inst.elapsed < 0) continue;
      if (inst.elapsed >= inst.maxLife || inst.done) {
        this.instances.splice(i, 1);
        continue;
      }
      if (inst.mode === 'live') {
        inst.fx.update(dt * inst.speed);
        inst.dirty = true;
        if (inst.fx.done()) {
          inst.done = true;
        }
      }
    }
  }

  render(ctx, camera, layer = 'air') {
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    for (const inst of this.instances) {
      if (inst.layer !== layer || inst.elapsed < 0) continue;
      const sx = Math.round(inst.x - camera.x);
      const sy = Math.round(inst.y - camera.y);

      let sourceCanvas = null;
      let ox = 0;
      let oy = 0;
      let w = 0;
      let h = 0;

      if (inst.mode === 'baked') {
        const s = inst.sheet;
        const tNorm = s.loop
          ? ((inst.elapsed * inst.speed) % s.duration) / s.duration
          : Math.min(0.9999, (inst.elapsed * inst.speed) / s.duration);
        const idx = Math.max(0, Math.min(s.frames.length - 1, Math.floor(tNorm * s.frames.length)));
        sourceCanvas = s.frames[idx];
        ox = s.ox;
        oy = s.oy;
        w = s.w;
        h = s.h;
      } else {
        if (inst.dirty) {
          clearFrame(inst.frame);
          inst.fx.draw(inst.frame);
          composite(inst.frame, inst.imgData.data, null, inst.light);
          inst.cctx.putImageData(inst.imgData, 0, 0);
          inst.dirty = false;
        }
        sourceCanvas = inst.canvas;
        ox = inst.ox;
        oy = inst.oy;
        w = inst.w;
        h = inst.h;
      }

      ctx.save();
      ctx.globalAlpha = inst.alpha;
      ctx.translate(sx, sy);
      if (inst.angle) ctx.rotate(inst.angle);
      ctx.scale(inst.flipX ? -inst.scale : inst.scale, inst.scale);
      ctx.drawImage(sourceCanvas, -ox, -oy, w, h);
      ctx.restore();
    }

    ctx.imageSmoothingEnabled = prevSmooth;
  }
}

/**
 * Shared pixel emotion bubble helper (`showEmote(entity, type, duration)`):
 * Supports 'SHOCK' (!!), 'ANGRY' (#), 'CALM' (...), 'THINK' (?!), 'SWEAT' (sweat drop).
 */
export function showEmote(entity, type = 'SHOCK', duration = 1.6, vfxManager = null) {
  if (!entity) return;
  const normType = String(type || 'SHOCK').toUpperCase();
  entity.pixelEmote = {
    type: normType,
    duration: Math.max(0.2, duration),
    timer: Math.max(0.2, duration),
    age: 0,
  };
  if (normType === 'SHOCK' && typeof entity.triggerStartledHop === 'function') {
    entity.triggerStartledHop(-10);
  } else if (normType === 'SHOCK') {
    entity.emoteHopTimer = 0.28;
    entity.emoteHopDuration = 0.28;
  }
  vfxManager?.registerEmoteEntity?.(entity);
}

export function updateEntityEmote(entity, dt) {
  if (!entity) return false;
  if (entity.emoteHopTimer > 0) {
    entity.emoteHopTimer = Math.max(0, entity.emoteHopTimer - dt);
  }
  if (!entity.pixelEmote) return false;
  entity.pixelEmote.age += dt;
  entity.pixelEmote.timer -= dt;
  if (entity.pixelEmote.timer <= 0) {
    entity.pixelEmote = null;
    return false;
  }
  return true;
}

export function renderEntityEmote(ctx, entity, camera) {
  if (!entity || !entity.pixelEmote) return;
  const em = entity.pixelEmote;
  const type = em.type;
  const sx = Math.round(entity.x - camera.x);
  const baseH = (entity.drawHeight || 62) * (entity.renderScale || 1);
  const sy = Math.round(entity.y - camera.y);

  const popT = Math.min(1, em.age / 0.16);
  const popY = popT < 1 ? (1 - popT) * 12 : 0;
  let jitterX = 0;
  let jitterY = 0;
  if (type === 'SHOCK') {
    jitterX = Math.round(Math.sin(em.age * 46) * 2.2);
    jitterY = Math.round(Math.cos(em.age * 38) * 1.5);
  } else if (type === 'ANGRY') {
    jitterX = Math.round(Math.sin(em.age * 36) * 1.6);
    jitterY = Math.round(Math.sin(em.age * 28) * 1.2);
  } else if (type === 'CALM' || type === 'THINK') {
    jitterY = Math.round(Math.sin(em.age * 4.5) * 2.2);
  } else if (type === 'SWEAT') {
    jitterY = Math.round(((em.age * 16) % 8) - 2);
  } else if (type === 'PHONE') {
    jitterX = Math.round(Math.sin(em.age * 55) * 2.6);
    jitterY = Math.round(Math.cos(em.age * 42) * 1.4);
  } else if (type === 'CELEBRATE' || type === 'HAPPY') {
    jitterY = Math.round(-Math.abs(Math.sin(em.age * 9)) * 4);
  }

  const bx = sx + jitterX;
  const by = Math.round(sy - baseH * 0.72 - 26 + popY + jitterY);
  const prevSmooth = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.save();

  if (type === 'SWEAT') {
    // Crisp pixel sweat drop next to head temple
    const dx = sx + 22;
    const dy = by + 16;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(dx - 5, dy - 7, 10, 14);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(dx - 3, dy - 5, 6, 10);
    ctx.fillRect(dx - 1, dy - 8, 2, 3);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(dx - 2, dy - 3, 2, 5);
    ctx.restore();
    ctx.imageSmoothingEnabled = prevSmooth;
    return;
  }

  if (type === 'PHONE') {
    const ringPulse = Math.floor(em.age * 8) % 2 === 0;
    const borderCol = ringPulse ? '#22c55e' : '#fde047';
    const bw = 118;
    const bh = 26;
    const bxLeft = bx - Math.round(bw / 2);
    const byTop = by - Math.round(bh / 2);

    ctx.fillStyle = borderCol;
    ctx.fillRect(bxLeft, byTop, bw, bh);
    ctx.fillStyle = '#09111c';
    ctx.fillRect(bxLeft + 2, byTop + 2, bw - 4, bh - 4);
    ctx.fillStyle = borderCol;
    ctx.fillRect(bx - 4, byTop + bh, 8, 2);
    ctx.fillRect(bx - 2, byTop + bh + 2, 4, 2);
    ctx.fillStyle = '#09111c';
    ctx.fillRect(bx - 2, byTop + bh, 4, 2);

    // Pixel phone handset icon on left + blinking ring waves
    const px = bxLeft + 10;
    const py = by;
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(px, py - 5, 4, 3);
    ctx.fillRect(px - 1, py - 2, 3, 5);
    ctx.fillRect(px, py + 3, 5, 3);
    ctx.fillRect(px + 2, py - 4, 3, 2);
    ctx.fillRect(px + 2, py + 2, 3, 2);
    if (ringPulse) {
      ctx.fillStyle = '#fde047';
      ctx.fillRect(px + 7, py - 5, 2, 2);
      ctx.fillRect(px + 9, py - 3, 2, 6);
      ctx.fillRect(px + 7, py + 3, 2, 2);
    }

    ctx.font = 'bold 11px "Consolas", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#020617';
    ctx.fillText('Reng... Reng...', px + 14, py + 1);
    ctx.fillStyle = ringPulse ? '#fef08a' : '#86efac';
    ctx.fillText('Reng... Reng...', px + 13, py);

    ctx.restore();
    ctx.imageSmoothingEnabled = prevSmooth;
    return;
  }

  if (type === 'CELEBRATE' || type === 'HAPPY') {
    const isFull = type === 'CELEBRATE';
    const bw = isFull ? 52 : 38;
    const bh = isFull ? 26 : 24;
    const bxLeft = bx - Math.round(bw / 2);
    const byTop = by - Math.round(bh / 2);

    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(bxLeft, byTop, bw, bh);
    ctx.fillStyle = '#1c1406';
    ctx.fillRect(bxLeft + 2, byTop + 2, bw - 4, bh - 4);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(bxLeft + 2, byTop + 2, 3, 2);
    ctx.fillRect(bxLeft + bw - 5, byTop + 2, 3, 2);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(bx - 4, byTop + bh, 8, 2);
    ctx.fillRect(bx - 2, byTop + bh + 2, 4, 2);
    ctx.fillStyle = '#1c1406';
    ctx.fillRect(bx - 2, byTop + bh, 4, 2);

    ctx.font = '900 13px "Consolas", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const txt = isFull ? '★ !!' : '★';
    ctx.fillStyle = '#020617';
    ctx.fillText(txt, bx + 1, by + 1);
    ctx.fillStyle = isFull && Math.floor(em.age * 10) % 2 === 0 ? '#fde047' : '#fb923c';
    ctx.fillText(txt, bx, by);

    // Orbiting pixel confetti sparkles
    const sparkCols = ['#fde047', '#fb923c', '#38bdf8', '#ffffff'];
    const count = isFull ? 6 : 4;
    for (let i = 0; i < count; i++) {
      const a = em.age * 4.5 + (i / count) * Math.PI * 2;
      const sxp = Math.round(bx + Math.cos(a) * (bw * 0.62));
      const syp = Math.round(by + Math.sin(a * 1.3) * (bh * 0.72));
      ctx.fillStyle = sparkCols[i % sparkCols.length];
      ctx.fillRect(sxp - 1, syp - 1, 3, 3);
    }

    ctx.restore();
    ctx.imageSmoothingEnabled = prevSmooth;
    return;
  }

  const palettes = {
    SHOCK: { border: '#ef4444', corner: '#fde047', text: '#fde047', label: '!!' },
    ANGRY: { border: '#dc2626', corner: '#fca5a5', text: '#ef4444', label: '#' },
    CALM: { border: '#38bdf8', corner: '#bae6fd', text: '#bae6fd', label: '...' },
    THINK: { border: '#38bdf8', corner: '#fde047', text: '#fde047', label: '?!' },
  };
  const pal = palettes[type] || palettes.SHOCK;

  // 38x24 pixel bubble
  ctx.fillStyle = pal.border;
  ctx.fillRect(bx - 19, by - 12, 38, 24);
  ctx.fillStyle = '#070e1d';
  ctx.fillRect(bx - 17, by - 10, 34, 20);

  // Corner highlights
  ctx.fillStyle = pal.corner;
  ctx.fillRect(bx - 17, by - 10, 3, 2);
  ctx.fillRect(bx + 14, by - 10, 3, 2);

  if (type === 'THINK') {
    // Thought bubble dots
    ctx.fillStyle = pal.border;
    ctx.fillRect(bx - 4, by + 14, 6, 5);
    ctx.fillRect(bx - 6, by + 21, 4, 3);
  } else {
    // Speech tail
    ctx.fillStyle = pal.border;
    ctx.fillRect(bx - 4, by + 12, 8, 2);
    ctx.fillRect(bx - 2, by + 14, 4, 2);
    ctx.fillStyle = '#070e1d';
    ctx.fillRect(bx - 2, by + 12, 4, 2);
  }

  if (type === 'ANGRY') {
    // Crisp pulsing red anger vein symbol (#) drawn with pixel strokes
    const pulse = Math.floor(em.age * 10) % 2 === 0;
    ctx.fillStyle = pulse ? '#ef4444' : '#fca5a5';
    // 4 bent crossbars forming manga vein mark
    ctx.fillRect(bx - 8, by - 4, 5, 3);
    ctx.fillRect(bx - 4, by - 8, 3, 5);
    ctx.fillRect(bx + 3, by - 4, 5, 3);
    ctx.fillRect(bx + 1, by - 8, 3, 5);
    ctx.fillRect(bx - 8, by + 1, 5, 3);
    ctx.fillRect(bx - 4, by + 3, 3, 5);
    ctx.fillRect(bx + 3, by + 1, 5, 3);
    ctx.fillRect(bx + 1, by + 3, 3, 5);
  } else {
    ctx.font = '900 14px "Consolas", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#020617';
    ctx.fillText(pal.label, bx + 1, by + 1);
    ctx.fillStyle = pal.text;
    ctx.fillText(pal.label, bx, by);
  }

  ctx.restore();
  ctx.imageSmoothingEnabled = prevSmooth;
}

export class VFXManager {
  constructor() {
    this.slashes = [];
    this.particles = [];
    this.bolts = [];
    this.healRings = [];
    this.explosions = [];
    this.floatingTexts = [];
    this.debris = [];
    this.lightnings = [];
    this.crescents = [];
    this.levelPillars = [];
    this.clawSlashes = [];
    this.shockwaves = [];
    this.waterRipples = [];
    this.slitherTrails = [];
    this.spritePlayer = new VfxSpritePlayer();
    this.emotedEntities = new Set();
    this.questCompleteBanner = null;
  }

  clear(keepScreenFx = true) {
    this.slashes = [];
    this.particles = [];
    this.bolts = [];
    this.healRings = [];
    this.explosions = [];
    this.floatingTexts = [];
    this.debris = [];
    this.lightnings = [];
    this.crescents = [];
    this.levelPillars = [];
    this.clawSlashes = [];
    this.shockwaves = [];
    this.waterRipples = [];
    this.slitherTrails = [];
    this.spritePlayer.clear();
    if (!keepScreenFx) {
      this.questCompleteBanner = null;
    }
    for (const ent of this.emotedEntities) {
      if (ent) ent.pixelEmote = null;
    }
    this.emotedEntities.clear();
  }

  playQuestComplete() {
    const meta = fxQuestComplete.meta || {};
    const [w, h] = meta.size || [204, 92];
    const [ox, oy] = meta.origin || [w >> 1, h >> 1];
    const fx = createFx(fxQuestComplete, { x: ox, y: oy, seed: 8 });
    const frame = createFrame(w, h, 0, 0);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const cctx = canvas.getContext('2d');
    const imgData = cctx.createImageData(w, h);
    this.questCompleteBanner = {
      fx,
      frame,
      canvas,
      cctx,
      imgData,
      w,
      h,
      ox,
      oy,
      elapsed: 0,
      maxLife: meta.duration || 2.6,
      dirty: true,
    };
  }

  playFx(name, x, y, opts = {}) {
    return this.spritePlayer.play(name, x, y, opts);
  }

  drawPortal(ctx, camera, x, y, timeSec, style = 'blue', scale = 1.25) {
    const palette = PORTAL_PALETTES[style] || PORTAL_PALETTES.blue;
    this.spritePlayer.drawLoopingFx(ctx, camera, 'portal', x, y, timeSec, {
      palette,
      scale,
      light: 1.15,
    });
  }

  drawCandle(ctx, camera, x, y, timeSec, scale = 0.88) {
    this.spritePlayer.drawLoopingFx(ctx, camera, 'candle', x, y, timeSec, {
      scale,
      light: 1.2,
    });
  }

  drawWallTorch(ctx, camera, x, y, timeSec, scale = 0.85) {
    this.spritePlayer.drawLoopingFx(ctx, camera, 'wall_torch', x, y, timeSec, {
      scale,
      light: 1.22,
    });
  }

  drawBrazierFlame(ctx, camera, x, y, timeSec, scale = 0.58, palette = null) {
    this.spritePlayer.drawLoopingFx(ctx, camera, 'campfire_flame', x, y + 4, timeSec, {
      ...(palette ? { palette } : {}),
      scale,
      light: 0.96,
    });
  }

  drawFirePoolFlame(ctx, camera, x, y, timeSec, scale = 0.52, alpha = 1) {
    this.spritePlayer.drawLoopingFx(ctx, camera, 'campfire_flame', x, y, timeSec, {
      scale,
      alpha,
      light: 0.95,
    });
  }

  drawHealAoe(ctx, camera, x, y, timeSec, scale = 0.65, alpha = 1) {
    this.spritePlayer.drawLoopingFx(ctx, camera, 'heal_aoe', x, y + 10, timeSec, {
      scale,
      alpha,
      light: 1.12,
    });
  }

  drawHolyHalo(ctx, camera, x, y, timeSec, scale = 0.92, alpha = 1) {
    this.spritePlayer.drawLoopingFx(ctx, camera, 'holy_halo', x, y + 10, timeSec, {
      scale,
      alpha,
      light: 1.15,
    });
  }

  spawnSunsetWaterRipple(x, y) {
    if (this.waterRipples.length > 36) this.waterRipples.shift();
    this.waterRipples.push({
      x,
      y,
      maxRadius: 24 + Math.random() * 8,
      life: 0.55,
      maxLife: 0.55,
      color: '#fdba74',
    });
    for (let i = 0; i < 4; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 28 + Math.random() * 44;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd * 0.45 - 24,
        gravity: 95,
        size: 2,
        color: i % 2 === 0 ? '#fef08a' : '#fb923c',
        life: 0.34,
        maxLife: 0.34,
      });
    }
  }

  spawnCelebrationSparkles(x, y, count = 6) {
    const colors = ['#fde047', '#fb923c', '#38bdf8', '#4ade80', '#ffffff'];
    for (let i = 0; i < count; i++) {
      const size = i % 2 === 0 ? 4 : 3;
      const life = 0.55 + Math.random() * 0.3;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 26,
        y: y + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 120,
        vy: -(55 + Math.random() * 75),
        gravity: 110,
        size,
        color: colors[i % colors.length],
        life,
        maxLife: life,
      });
    }
  }

  spawnDashStrikeTrail(x, y, angle, hasVenomFang = false) {
    const backAng = angle + Math.PI;
    const primary = hasVenomFang ? '#2dd4bf' : '#38bdf8';
    const secondary = hasVenomFang ? '#99f6e4' : '#c084fc';
    for (let i = 0; i < 6; i++) {
      const spread = (Math.random() - 0.5) * 0.7;
      const spd = 95 + Math.random() * 145;
      const life = 0.16 + Math.random() * 0.12;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y - 8 + (Math.random() - 0.5) * 14,
        vx: Math.cos(backAng + spread) * spd,
        vy: Math.sin(backAng + spread) * spd,
        gravity: 0,
        size: i % 2 === 0 ? 4 : 3,
        color: i === 0 ? '#ffffff' : i % 2 === 0 ? primary : secondary,
        life,
        maxLife: life,
      });
    }
  }

  /**
   * Pure VFX extracted from PixelFX Studio moves/dash-strike (#002):
   * slash crescent + critical starburst/broken-ring impact (ZERO dummy actor/target/ground).
   */
  playDashStrikeImpact(x, y, angle = 0, hasVenomFang = false) {
    const flipX = Math.cos(angle) < 0;
    const rotAngle = flipX ? angle + Math.PI : angle;
    const slashPalette = hasVenomFang
      ? ['#0f2e2b', '#0d9488', '#14b8a6', '#2dd4bf', '#99f6e4', '#ccfbf1', '#ffffff']
      : ['#1e1b4b', '#312e81', '#4f46e5', '#38bdf8', '#a855f7', '#e0f2fe', '#ffffff'];
    const impactPalette = hasVenomFang
      ? ['#042f2e', '#0f766e', '#14b8a6', '#2dd4bf', '#5eead4', '#99f6e4', '#ccfbf1', '#ffffff']
      : ['#1e1b4b', '#4c1d95', '#7c3aed', '#38bdf8', '#7dd3fc', '#e9d5ff', '#f0f9ff', '#ffffff'];

    this.playFx('sword_slash', x + Math.cos(angle) * 16, y + 6, {
      angle: rotAngle,
      flipX,
      scale: 1.15,
      layer: 'air',
      palette: slashPalette,
    });
    this.playFx('crit_hit', x + Math.cos(angle) * 26, y + 4, {
      angle: rotAngle,
      flipX,
      scale: 0.92,
      layer: 'air',
      palette: impactPalette,
    });
    this.spawnPixelShockwave(
      x + Math.cos(angle) * 20,
      y - 6,
      58,
      hasVenomFang ? '#2dd4bf' : '#38bdf8',
      hasVenomFang ? '#99f6e4' : '#c084fc'
    );
    this.spawnPixelSparks(x + Math.cos(angle) * 22, y - 8, hasVenomFang ? '#5eead4' : '#c084fc', 14, 1.3);
  }

  registerEmoteEntity(entity) {
    if (entity) this.emotedEntities.add(entity);
  }

  showEmote(entity, type = 'SHOCK', duration = 1.6) {
    showEmote(entity, type, duration, this);
  }

  spawnCeilingDebris(x, y, count = 6) {
    for (let i = 0; i < count; i++) {
      const tx = x + (Math.random() - 0.5) * 140;
      const ty = y + (Math.random() - 0.5) * 80;
      this.debris.push({
        x: tx,
        y: ty - 110 - Math.random() * 60,
        targetY: ty,
        vy: 240 + Math.random() * 90,
        size: 4 + (i % 3) * 2,
        color: i % 2 === 0 ? '#475569' : '#334155',
      });
    }
  }

  spawnPixelLightning(x1, y1, x2, y2, color = '#fca5a5') {
    const pts = [{ x: x1, y: y1 }];
    const segs = 6;
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      pts.push({
        x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * 44,
        y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * 44,
      });
    }
    pts.push({ x: x2, y: y2 });
    this.lightnings.push({ pts, color, life: 0.22, maxLife: 0.22 });
  }

  spawnPixelSlash(x, y, angle, color = '#f8fafc', accent = '#38bdf8', radius = 34) {
    this.slashes.push({
      x,
      y,
      angle,
      color,
      accent,
      radius,
      life: 0.2,
      maxLife: 0.2,
      arcSpan: 1.4,
    });
  }

  spawnShieldShockwave(x, y, angle) {
    this.slashes.push({
      x,
      y,
      angle,
      color: '#fde047',
      accent: '#38bdf8',
      radius: 42,
      life: 0.26,
      maxLife: 0.26,
      arcSpan: 1.85,
    });
    this.spawnPixelSparks(x + Math.cos(angle) * 28, y + Math.sin(angle) * 28, '#fde047', 10);
  }

  spawnGoblinSlash(x, y, angle) {
    this.slashes.push({
      x,
      y,
      angle,
      color: '#ef4444',
      accent: '#fca5a5',
      radius: 28,
      life: 0.2,
      maxLife: 0.2,
      arcSpan: 1.2,
    });
  }

  spawnHealEffect(x, y, amount) {
    this.playFx('heal_aoe', x, y + 12, { scale: 0.6, speed: 1.45, layer: 'floor' });
    this.playFx('holy_heal', x, y + 12, { scale: 1.05, speed: 1.3, layer: 'air' });
    if (amount > 0) {
      this.spawnFloatingText(x, y - 28, `+${amount}`, '#4ade80');
    }
  }

  spawnMagicBolt(x, y, target, damage, onHit) {
    this.bolts.push({
      x,
      y,
      target,
      speed: 360,
      damage,
      onHit,
      trailTimer: 0,
      life: 1.6,
    });
  }

  spawnPixelSparks(x, y, color = '#38bdf8', count = 8, speedScale = 1, direction = null) {
    for (let i = 0; i < count; i++) {
      const ang = direction == null ? Math.random() * Math.PI * 2 : direction + (Math.random() - .5) * .95;
      const spd = (55 + Math.random() * 110) * speedScale;
      const life = 0.28 + Math.random() * 0.25;
      this.particles.push({
        kind: 'square',
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: i % 2 === 0 ? 4 : 3,
        color,
        life,
        maxLife: life,
      });
    }
  }

  spawnPixelExplosion(x, y, radius, primary = '#ef4444', secondary = '#fde047') {
    this.explosions.push({
      x,
      y,
      radius,
      primary,
      secondary,
      life: 0.36,
      maxLife: 0.36,
    });
    this.spawnPixelSparks(x, y, primary, 14, 1.4);
    this.spawnPixelSparks(x, y, secondary, 10, 1.1);
  }

  spawnGravityDebris(x, y, colors = ['#78350f', '#b45309', '#f59e0b'], count = 14) {
    for (let i = 0; i < count; i++) {
      const life = 0.42 + Math.random() * 0.28;
      this.particles.push({
        kind: 'gravity_pixel',
        x: x + (Math.random() - 0.5) * 34,
        y: y + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 240,
        vy: -(115 + Math.random() * 145),
        gravity: 540,
        groundY: y + (Math.random() * 18 - 4),
        size: Math.random() > 0.45 ? 6 : 4,
        color: colors[i % colors.length],
        life,
        maxLife: life,
      });
    }
  }

  spawnSandDustUp(x, y, count = 3) {
    const dustColors = ['#fde68a', '#f59e0b', '#b45309'];
    for (let i = 0; i < count; i++) {
      const life = 0.35 + Math.random() * 0.2;
      this.particles.push({
        kind: 'square',
        x: x + (Math.random() - 0.5) * 38,
        y: y + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 24,
        vy: -(42 + Math.random() * 48),
        size: 4,
        color: dustColors[i % dustColors.length],
        life,
        maxLife: life,
      });
    }
  }

  spawnGreatswordCrescent(x, y, angle, radius = 114, arcSpan = Math.PI * 0.65) {
    this.crescents.push({
      x,
      y,
      angle,
      radius,
      arcSpan,
      life: 0.24,
      maxLife: 0.24,
    });
  }

  spawnFloatingText(x, y, text, color = '#f8fafc', fontSize = 13) {
    this.floatingTexts.push({
      x: x + (Math.random() - 0.5) * 12,
      y,
      vy: -42,
      text,
      color,
      fontSize,
      life: 0.78,
      maxLife: 0.78,
    });
  }

  spawnLevelUpPillar(x, y) {
    this.levelPillars.push({ x, y, life: 1.15, maxLife: 1.15 });
    for (let i = 0; i < 22; i++) {
      const life = 0.7 + Math.random() * 0.45;
      this.particles.push({
        kind: 'square',
        x: x + (Math.random() - 0.5) * 44,
        y: y + (Math.random() - 0.5) * 18,
        vx: (Math.random() - 0.5) * 26,
        vy: -(85 + Math.random() * 110),
        size: i % 3 === 0 ? 5 : 3,
        color: i % 2 === 0 ? '#38bdf8' : '#fde047',
        life,
        maxLife: life,
      });
    }
    this.spawnFloatingText(x, y - 48, 'LEVEL UP!', '#fde047', 20);
  }

  spawnClawSlash(x, y, angle, color = '#ef4444') {
    this.clawSlashes.push({
      x,
      y,
      angle,
      color,
      life: 0.22,
      maxLife: 0.22,
    });
  }

  spawnFangBite(x, y, angle, color = '#38bdf8') {
    this.slashes.push({
      x: x + Math.cos(angle) * 14,
      y: y + Math.sin(angle) * 14,
      angle: angle - 0.55,
      color: '#e0f2fe',
      accent: color,
      radius: 44,
      life: 0.24,
      maxLife: 0.24,
      arcSpan: 1.2,
    });
    this.slashes.push({
      x: x + Math.cos(angle) * 14,
      y: y + Math.sin(angle) * 14,
      angle: angle + 0.55,
      color: '#e0f2fe',
      accent: color,
      radius: 44,
      life: 0.24,
      maxLife: 0.24,
      arcSpan: 1.2,
    });
  }

  spawnTailWhipArc(x, y, startAngle = 0, radius = 175) {
    this.slashes.push({
      x,
      y,
      angle: startAngle,
      color: '#f8fafc',
      accent: '#38bdf8',
      radius,
      life: 0.34,
      maxLife: 0.34,
      arcSpan: Math.PI * 1.45,
    });
    this.slashes.push({
      x,
      y,
      angle: startAngle + 0.2,
      color: '#bae6fd',
      accent: '#06b6d4',
      radius: Math.round(radius * 0.78),
      life: 0.32,
      maxLife: 0.32,
      arcSpan: Math.PI * 1.35,
    });
  }

  spawnPixelShockwave(x, y, maxRadius, primary = '#38bdf8', secondary = '#a855f7') {
    this.shockwaves.push({
      x,
      y,
      maxRadius,
      primary,
      secondary,
      life: 0.42,
      maxLife: 0.42,
    });
  }

  spawnWaterRipple(x, y, maxRadius = 24) {
    this.waterRipples.push({
      x,
      y,
      maxRadius,
      life: 0.65,
      maxLife: 0.65,
    });
  }

  spawnWaterSplash(x, y, count = 4) {
    this.spawnGravityDebris(x, y, ['#e0f2fe', '#7dd3fc', '#38bdf8'], count);
  }

  spawnVenomGather(x, y, count = 6) {
    const colors = ['#a855f7', '#84cc16', '#c084fc', '#4ade80'];
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 36 + Math.random() * 24;
      const life = 0.28 + Math.random() * 0.14;
      this.particles.push({
        kind: 'square',
        x: x + Math.cos(ang) * dist,
        y: y + Math.sin(ang) * dist,
        vx: 0,
        vy: 0,
        targetX: x,
        targetY: y,
        pullSpeed: 185,
        size: 4,
        color: colors[i % colors.length],
        life,
        maxLife: life,
      });
    }
  }

  spawnSlitherTrail(x, y, width = 82, angle = 0) {
    this.slitherTrails.push({
      x,
      y,
      width,
      angle,
      life: 0.9,
      maxLife: 0.9,
    });
  }

  spawnSlitherDust(x, y, moveAngle = 0) {
    const perpX = -Math.sin(moveAngle);
    const perpY = Math.cos(moveAngle);
    const colors = ['#64748b', '#94a3b8', '#7dd3fc', '#bae6fd'];
    for (const side of [-1, 1]) {
      for (let k = 0; k < 2; k++) {
        const spread = 24 + Math.random() * 18;
        const life = 0.34 + Math.random() * 0.18;
        this.particles.push({
          kind: 'gravity_pixel',
          x: x + perpX * side * spread + (Math.random() - 0.5) * 14,
          y: y + perpY * side * 8 + (Math.random() - 0.5) * 8,
          vx: perpX * side * (45 + Math.random() * 55) + (Math.random() - 0.5) * 20,
          vy: -(48 + Math.random() * 58),
          gravity: 340,
          groundY: y + 10 + Math.random() * 8,
          size: k === 0 ? 4 : 3,
          color: colors[(side > 0 ? 0 : 2) + k],
          life,
          maxLife: life,
        });
      }
    }
  }

  spawnVenomHitParticles(x, y, count = 10) {
    const colors = ['#2dd4bf', '#06b6d4', '#5eead4', '#a3e635'];
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 120;
      const life = 0.3 + Math.random() * 0.22;
      this.particles.push({
        kind: 'square',
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 10,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        size: i % 3 === 0 ? 4 : 3,
        color: colors[i % colors.length],
        life,
        maxLife: life,
      });
    }
  }

  spawnVenomMist(x, y, count = 2) {
    const colors = ['#38bdf8', '#a855f7', '#c084fc', '#2dd4bf'];
    for (let i = 0; i < count; i++) {
      const drip = i % 2 === 1;
      const life = 0.38 + Math.random() * 0.25;
      this.particles.push({
        kind: 'square',
        x: x + (Math.random() - 0.5) * 26,
        y: y + (Math.random() - 0.5) * 18,
        vx: (Math.random() - 0.5) * 24,
        vy: drip ? 36 + Math.random() * 32 : -(22 + Math.random() * 24),
        size: Math.random() > 0.5 ? 4 : 3,
        color: colors[Math.floor(Math.random() * colors.length)],
        life,
        maxLife: life,
      });
    }
  }

  update(dt) {
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }

    for (let i = this.crescents.length - 1; i >= 0; i--) {
      this.crescents[i].life -= dt;
      if (this.crescents[i].life <= 0) this.crescents.splice(i, 1);
    }

    for (let i = this.healRings.length - 1; i >= 0; i--) {
      this.healRings[i].life -= dt;
      if (this.healRings[i].life <= 0) this.healRings.splice(i, 1);
    }

    for (let i = this.explosions.length - 1; i >= 0; i--) {
      this.explosions[i].life -= dt;
      if (this.explosions[i].life <= 0) this.explosions.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      if (p.targetX !== undefined && p.targetY !== undefined) {
        const dx = p.targetX - p.x;
        const dy = p.targetY - p.y;
        const dist = Math.hypot(dx, dy) || 1;
        const spd = p.pullSpeed || 160;
        p.vx = (dx / dist) * spd;
        p.vy = (dy / dist) * spd;
      } else if (p.gravity) {
        p.vy += p.gravity * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.groundY !== undefined && p.y > p.groundY && p.vy > 0) {
        p.y = p.groundY;
        p.vy *= -0.25;
        p.vx *= 0.55;
      }
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.levelPillars.length - 1; i >= 0; i--) {
      this.levelPillars[i].life -= dt;
      if (this.levelPillars[i].life <= 0) this.levelPillars.splice(i, 1);
    }

    for (let i = this.clawSlashes.length - 1; i >= 0; i--) {
      this.clawSlashes[i].life -= dt;
      if (this.clawSlashes[i].life <= 0) this.clawSlashes.splice(i, 1);
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      this.shockwaves[i].life -= dt;
      if (this.shockwaves[i].life <= 0) this.shockwaves.splice(i, 1);
    }

    for (let i = this.waterRipples.length - 1; i >= 0; i--) {
      this.waterRipples[i].life -= dt;
      if (this.waterRipples[i].life <= 0) this.waterRipples.splice(i, 1);
    }

    for (let i = this.slitherTrails.length - 1; i >= 0; i--) {
      this.slitherTrails[i].life -= dt;
      if (this.slitherTrails[i].life <= 0) this.slitherTrails.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.y += d.vy * dt;
      if (d.y >= d.targetY) {
        this.spawnPixelSparks(d.x, d.targetY, '#94a3b8', 4, 0.5);
        this.debris.splice(i, 1);
      }
    }

    for (let i = this.lightnings.length - 1; i >= 0; i--) {
      this.lightnings[i].life -= dt;
      if (this.lightnings[i].life <= 0) this.lightnings.splice(i, 1);
    }

    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt;
      if (b.life <= 0 || !b.target || b.target.hp <= 0) {
        this.bolts.splice(i, 1);
        continue;
      }

      const dx = b.target.x - b.x;
      const dy = b.target.y - b.y;
      const dist = Math.hypot(dx, dy);

      b.trailTimer -= dt;
      if (b.trailTimer <= 0) {
        b.trailTimer = 0.03;
        this.particles.push({
          kind: 'square',
          x: b.x + (Math.random() - 0.5) * 4,
          y: b.y + (Math.random() - 0.5) * 4,
          vx: 0,
          vy: 0,
          size: 3,
          color: Math.random() > 0.5 ? '#c084fc' : '#38bdf8',
          life: 0.22,
          maxLife: 0.22,
        });
      }

      if (dist <= 18) {
        b.onHit?.(b.target, b.damage);
        this.spawnPixelSparks(b.target.x, b.target.y - 6, '#c084fc', 10, 0.9);
        this.bolts.splice(i, 1);
      } else {
        b.x += (dx / dist) * b.speed * dt;
        b.y += (dy / dist) * b.speed * dt;
      }
    }

    this.spritePlayer.update(dt);
    if (this.questCompleteBanner) {
      const qb = this.questCompleteBanner;
      qb.elapsed += dt;
      qb.fx.update(dt);
      qb.dirty = true;
      if (qb.fx.done() || qb.elapsed >= qb.maxLife) {
        this.questCompleteBanner = null;
      }
    }
    for (const ent of Array.from(this.emotedEntities)) {
      if (!updateEntityEmote(ent, dt) && (!ent || ent.emoteHopTimer <= 0)) {
        this.emotedEntities.delete(ent);
      }
    }
  }

  renderScreenEffects(ctx, width, height) {
    if (!this.questCompleteBanner) return;
    const qb = this.questCompleteBanner;
    if (qb.dirty) {
      clearFrame(qb.frame);
      qb.fx.draw(qb.frame);
      composite(qb.frame, qb.imgData.data, null, 1.15);
      qb.cctx.putImageData(qb.imgData, 0, 0);
      qb.dirty = false;
    }
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    const scale = Math.min(2.4, Math.max(1.8, width / 520));
    const cx = Math.round(width * 0.5);
    const cy = Math.max(96, Math.round(height * 0.21));
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.drawImage(qb.canvas, -qb.ox, -qb.oy, qb.w, qb.h);
    ctx.restore();
    ctx.imageSmoothingEnabled = prevSmooth;
  }

  renderFloor(ctx, camera) {
    this.spritePlayer.render(ctx, camera, 'floor');
    if (this.slitherTrails.length === 0) return;
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    for (const tr of this.slitherTrails) {
      const alpha = Math.max(0, tr.life / tr.maxLife);
      const tx = Math.round(tr.x - camera.x);
      const ty = Math.round(tr.y - camera.y);
      const halfW = Math.round(tr.width * 0.45);
      ctx.save();
      ctx.globalAlpha = alpha * 0.46;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(tx - halfW, ty - 4, halfW * 2, 10);
      ctx.fillStyle = 'rgba(125, 211, 252, 0.55)';
      ctx.fillRect(tx - halfW + 8, ty - 2, Math.max(12, halfW * 2 - 16), 4);
      ctx.restore();
    }
    ctx.imageSmoothingEnabled = prevSmooth;
  }

  render(ctx, camera) {
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;

    // Pixel Heal Rings
    for (const r of this.healRings) {
      const rx = Math.round(r.x - camera.x);
      const ry = Math.round(r.y - camera.y);
      const alpha = Math.max(0, r.life / r.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#22c55e';
      const steps = 16;
      for (let s = 0; s < steps; s++) {
        const a = (s / steps) * Math.PI * 2;
        const px = Math.round((rx + Math.cos(a) * r.radius) / 3) * 3;
        const py = Math.round((ry + Math.sin(a) * (r.radius * 0.45)) / 3) * 3;
        ctx.fillRect(px, py, 3, 3);
      }
      ctx.restore();
    }

    // Stepped Pixel Slash Arcs
    for (const sl of this.slashes) {
      const sx = Math.round(sl.x - camera.x);
      const sy = Math.round(sl.y - camera.y);
      const alpha = Math.max(0, sl.life / sl.maxLife);
      const steps = 11;
      ctx.save();
      ctx.globalAlpha = alpha;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps - 0.5;
        const a = sl.angle + t * sl.arcSpan;
        const px = Math.round((sx + Math.cos(a) * sl.radius) / 3) * 3;
        const py = Math.round((sy + Math.sin(a) * sl.radius) / 3) * 3;
        ctx.fillStyle = i % 2 === 0 ? sl.color : sl.accent;
        ctx.fillRect(px - 2, py - 2, 4, 4);

        const ix = Math.round((sx + Math.cos(a) * (sl.radius - 5)) / 3) * 3;
        const iy = Math.round((sy + Math.sin(a) * (sl.radius - 5)) / 3) * 3;
        ctx.fillStyle = sl.accent;
        ctx.fillRect(ix - 1, iy - 1, 3, 3);
      }
      ctx.restore();
    }

    // Sweeping Pixel Greatsword Crescent Waves
    for (const cr of this.crescents) {
      const sx = Math.round(cr.x - camera.x);
      const sy = Math.round(cr.y - camera.y);
      const progress = 1 - cr.life / cr.maxLife;
      const alpha = Math.max(0, cr.life / cr.maxLife);
      const head = -0.5 + Math.min(1, progress * 2.1);
      const tail = Math.max(-0.5, head - 0.85);
      const steps = 26;

      ctx.save();
      ctx.globalAlpha = alpha;
      for (let i = 0; i <= steps; i++) {
        const localT = i / steps;
        const a = cr.angle + (tail + (head - tail) * localT) * cr.arcSpan;
        const taper = Math.sin(localT * Math.PI);
        const cosA = Math.cos(a);
        const sinA = Math.sin(a);

        // Outer jagged razor edge
        const outerR = cr.radius + (i % 2 === 0 ? 4 : 0);
        const ox = Math.round((sx + cosA * outerR) / 4) * 4;
        const oy = Math.round((sy + sinA * outerR) / 4) * 4;
        ctx.fillStyle = i % 2 === 0 ? '#f8fafc' : '#bae6fd';
        ctx.fillRect(ox - 2, oy - 2, i % 3 === 0 ? 6 : 4, i % 3 === 0 ? 6 : 4);

        // Mid crescent body
        const midR1 = cr.radius - 6 - Math.round(taper * 8);
        const mx1 = Math.round((sx + cosA * midR1) / 4) * 4;
        const my1 = Math.round((sy + sinA * midR1) / 4) * 4;
        ctx.fillStyle = i % 2 === 0 ? '#ef4444' : '#38bdf8';
        ctx.fillRect(mx1 - 2, my1 - 2, 4, 4);

        const midR2 = cr.radius - 12 - Math.round(taper * 6);
        const mx2 = Math.round((sx + cosA * midR2) / 4) * 4;
        const my2 = Math.round((sy + sinA * midR2) / 4) * 4;
        ctx.fillStyle = i % 2 === 0 ? '#38bdf8' : '#ef4444';
        ctx.fillRect(mx2 - 2, my2 - 2, 4, 4);

        // Inner dark-crimson trail
        if (i % 2 === 0 && taper > 0.35) {
          const innerR = cr.radius - 18;
          const ix = Math.round((sx + cosA * innerR) / 4) * 4;
          const iy = Math.round((sy + sinA * innerR) / 4) * 4;
          ctx.fillStyle = '#991b1b';
          ctx.fillRect(ix - 2, iy - 2, 4, 4);
        }
      }
      ctx.restore();
    }

    // Pixel Magic Bolts
    for (const b of this.bolts) {
      const bx = Math.round((b.x - camera.x) / 3) * 3;
      const by = Math.round((b.y - camera.y) / 3) * 3;
      ctx.fillStyle = '#a855f7';
      ctx.fillRect(bx - 5, by - 5, 10, 10);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(bx - 2, by - 2, 4, 4);
    }

    // Stepped Concentric Pixel Explosions
    for (const ex of this.explosions) {
      const cx = Math.round(ex.x - camera.x);
      const cy = Math.round(ex.y - camera.y);
      const prog = 1 - ex.life / ex.maxLife;
      const curR = ex.radius * (0.35 + prog * 0.65);
      ctx.save();
      ctx.globalAlpha = Math.max(0, ex.life / ex.maxLife);
      for (const [ringR, col] of [
        [curR, ex.primary],
        [curR * 0.62, ex.secondary],
      ]) {
        ctx.fillStyle = col;
        const pts = 24;
        for (let i = 0; i < pts; i++) {
          const a = (i / pts) * Math.PI * 2;
          const px = Math.round((cx + Math.cos(a) * ringR) / 4) * 4;
          const py = Math.round((cy + Math.sin(a) * ringR) / 4) * 4;
          ctx.fillRect(px - 2, py - 2, 4, 4);
        }
      }
      ctx.restore();
    }

    // Square Pixel Particles & '+' Heal Icons
    for (const p of this.particles) {
      const px = Math.round((p.x - camera.x) / 2) * 2;
      const py = Math.round((p.y - camera.y) / 2) * 2;
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      if (p.kind === 'plus') {
        ctx.fillRect(px - 4, py - 1, 9, 3);
        ctx.fillRect(px - 1, py - 4, 3, 9);
      } else {
        ctx.fillRect(px - Math.floor(p.size / 2), py - Math.floor(p.size / 2), p.size, p.size);
      }
      ctx.restore();
    }

    // Falling Ceiling Debris
    for (const d of this.debris) {
      const dx = Math.round((d.x - camera.x) / 2) * 2;
      const dy = Math.round((d.y - camera.y) / 2) * 2;
      const ty = Math.round((d.targetY - camera.y) / 2) * 2;
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(dx - 3, ty - 1, 6, 3);
      ctx.fillStyle = d.color;
      ctx.fillRect(dx - Math.floor(d.size / 2), dy - Math.floor(d.size / 2), d.size, d.size);
    }

    // Pixel Lightning Bolts
    for (const ln of this.lightnings) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ln.life / ln.maxLife);
      ctx.strokeStyle = ln.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ln.pts.forEach((pt, idx) => {
        const px = Math.round((pt.x - camera.x) / 4) * 4;
        const py = Math.round((pt.y - camera.y) / 4) * 4;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.restore();
    }

    // Pixel Water Ripples
    for (const wr of this.waterRipples) {
      const rx = Math.round(wr.x - camera.x);
      const ry = Math.round(wr.y - camera.y);
      const prog = 1 - wr.life / wr.maxLife;
      const curR = 4 + prog * wr.maxRadius;
      ctx.save();
      ctx.globalAlpha = Math.max(0, wr.life / wr.maxLife) * 0.78;
      ctx.fillStyle = wr.color || '#bae6fd';
      const steps = 16;
      for (let s = 0; s < steps; s++) {
        const a = (s / steps) * Math.PI * 2;
        const px = Math.round((rx + Math.cos(a) * curR) / 3) * 3;
        const py = Math.round((ry + Math.sin(a) * (curR * 0.48)) / 3) * 3;
        ctx.fillRect(px, py, 3, 2);
      }
      ctx.restore();
    }

    // Concentric Pixel Shockwaves
    for (const sw of this.shockwaves) {
      const cx = Math.round(sw.x - camera.x);
      const cy = Math.round(sw.y - camera.y);
      const prog = 1 - sw.life / sw.maxLife;
      const curR = sw.maxRadius * (0.2 + prog * 0.8);
      ctx.save();
      ctx.globalAlpha = Math.max(0, sw.life / sw.maxLife);
      for (const [ringR, col] of [
        [curR, sw.primary],
        [curR * 0.78, sw.secondary],
      ]) {
        ctx.fillStyle = col;
        const pts = 36;
        for (let i = 0; i < pts; i++) {
          const a = (i / pts) * Math.PI * 2;
          const px = Math.round((cx + Math.cos(a) * ringR) / 4) * 4;
          const py = Math.round((cy + Math.sin(a) * ringR * 0.72) / 4) * 4;
          ctx.fillRect(px - 2, py - 2, 5, 5);
        }
      }
      ctx.restore();
    }

    // Pixel Claw Slashes (3 parallel diagonal streaks)
    for (const cs of this.clawSlashes) {
      const cx = Math.round(cs.x - camera.x);
      const cy = Math.round(cs.y - camera.y);
      const alpha = Math.max(0, cs.life / cs.maxLife);
      const perp = cs.angle + Math.PI * 0.5;
      ctx.save();
      ctx.globalAlpha = alpha;
      for (const lane of [-10, 0, 10]) {
        for (let step = -18; step <= 18; step += 4) {
          const px = Math.round((cx + Math.cos(cs.angle) * step + Math.cos(perp) * lane) / 3) * 3;
          const py = Math.round((cy + Math.sin(cs.angle) * step + Math.sin(perp) * lane) / 3) * 3;
          ctx.fillStyle = Math.abs(step) < 6 ? '#fecaca' : cs.color;
          ctx.fillRect(px - 2, py - 2, 4, 4);
        }
      }
      ctx.restore();
    }

    // Level Up Glowing Cyan Light Pillar
    for (const lp of this.levelPillars) {
      const lx = Math.round(lp.x - camera.x);
      const ly = Math.round(lp.y - camera.y);
      const alpha = Math.max(0, lp.life / lp.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha * 0.78;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.fillRect(lx - 22, ly - 240, 44, 248);
      ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
      ctx.fillRect(lx - 10, ly - 240, 20, 248);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(lx - 26, ly - 4, 52, 8);
      ctx.restore();
    }

    // Floating Pixel Damage / Heal / LEVEL UP Numbers
    ctx.save();
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      const tx = Math.round(ft.x - camera.x);
      const ty = Math.round(ft.y - camera.y);
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = `bold ${ft.fontSize || 13}px "Consolas", "Courier New", monospace`;
      ctx.fillStyle = '#090b10';
      ctx.fillText(ft.text, tx + 1, ty + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, tx, ty);
    }
    ctx.restore();

    this.spritePlayer.render(ctx, camera, 'air');
    for (const ent of this.emotedEntities) {
      renderEntityEmote(ctx, ent, camera);
    }

    ctx.imageSmoothingEnabled = prevSmooth;
  }
}
