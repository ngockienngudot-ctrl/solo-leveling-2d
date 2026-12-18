// The animated pose is visual only. Read the resolved position after separation
// and collisions so a statue blocked by a wall does not march in place.
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const smooth = t => t * t * (3 - 2 * t);
const sides = [-1, 1];

export function startMarch(actor, index = 0, giant = false) {
  return {
    x: actor.x, y: actor.y, originX: actor.x, originY: actor.y,
    stride: giant ? 53 : 37 + (index % 3),
    side: index % 2 ? -1 : 1, phase: 0, age: 0,
    dx: 0, dy: 0, weight: 0, impact: 0, giant,
    feet: sides.map(side => ({ side, x: 0, y: 0, lift: 0 })),
  };
}

export function advanceMarch(actor, dt, onLand) {
  const m = actor.march;
  m.age += dt;
  const dx = actor.x - m.x;
  const dy = actor.y - m.y;
  m.x = actor.x;
  m.y = actor.y;
  const distance = Math.hypot(dx, dy);
  // The initial pedestal push and scripted relocations are not strides.
  const walking = distance > 12 * dt && distance < 24 && (m.giant || actor.isMoving);
  const blend = 1 - Math.exp(-15 * dt);
  m.weight += ((walking ? 1 : 0) - m.weight) * blend;
  m.impact = Math.max(0, m.impact - dt * 6);
  if (walking) {
    m.dx += (dx / distance - m.dx) * blend;
    m.dy += (dy / distance - m.dy) * blend;
    // Cap the cadence when an ally changes direction or separation pushes a guard.
    m.phase += Math.min(distance / m.stride, dt * (m.giant ? 2 : 4.8));
  }
  const landed = m.phase >= 1;
  if (landed) {
    m.phase -= 1;
    m.side *= -1;
    m.impact = 1;
  }

  // One foot supports the body, the other clears the floor and passes it.
  // Linear travel on the support half cancels the movement of the root.
  const half = m.stride / 2;
  for (const foot of m.feet) {
    const swing = foot.side === m.side;
    const arc = swing ? Math.sin(m.phase * Math.PI) ** 2 : 0;
    const offset = half * (swing ? 2 * smooth(m.phase) - 1 : 1 - 2 * m.phase);
    foot.x = m.weight * offset * m.dx * (m.giant ? 0.65 : 0.46);
    foot.y = m.weight * offset * m.dy * (m.giant ? 0.59 : 0.29);
    foot.lift = arc * m.weight * (m.giant ? 9 : 3.2);
    if (landed && !swing) {
      onLand(actor.x + foot.side * (m.giant ? 32 : 18) + foot.x, actor.y + 8 + foot.y);
    }
  }
}

// Trace armor seams in the original sprite once. Cache tight, transparent
// parts instead of clipping the full image every frame for every statue.
const cache = new WeakMap();
function cut(image, points, cx, cy) {
  const xs = points.map(p => p[0]);
  const ys = points.map(p => p[1]);
  const x = Math.min(...xs), y = Math.min(...ys);
  const w = Math.max(...xs) - x, h = Math.max(...ys) - y;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d');
  c.translate(-x, -y);
  c.beginPath();
  for (const [px, py] of points) c.lineTo(px, py);
  c.closePath();
  c.clip();
  c.drawImage(image, 0, 0);
  return { canvas, x: x - cx, y: y - cy };
}

function guardianParts(image) {
  if (cache.has(image)) return cache.get(image);
  // The armor is symmetric. Use a mirrored copy for the left limbs.
  const parts = {
    helm: cut(image, [[147,0],[348,0],[344,185],[303,209],[257,240],[225,235],[154,188]], 249,204),
    chest: cut(image, [[150,174],[245,213],[341,174],[370,272],[368,372],[350,452],[303,490],[194,490],[145,450],[128,353],[130,244]],249,445),
    belt: cut(image, [[134,411],[203,448],[288,448],[364,410],[403,544],[383,618],[322,578],[304,640],[249,689],[188,636],[170,578],[105,618],[96,532]],249,472),
    thigh: cut(image, [[286,517],[368,500],[398,612],[423,705],[408,735],[309,738],[294,650]],332,548),
    shin: cut(image, [[293,689],[350,646],[410,674],[436,881],[338,919],[302,763]],362,712),
    boot: cut(image, [[340,875],[409,855],[470,956],[470,981],[340,981]],382,888),
    upper: cut(image, [[343,109],[475,110],[495,340],[451,392],[383,399],[363,290],[321,270]],400,225),
    arm: cut(image, [[381,376],[438,343],[503,338],[504,539],[411,540]],440,382),
    hand: cut(image, [[402,517],[486,516],[489,644],[423,642],[405,599]],449,564),
  };
  cache.set(image, parts);
  return parts;
}

function part(ctx, piece, x, y, angle = 0, scaleX = 1, scaleY = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scaleX, scaleY);
  ctx.drawImage(piece.canvas, piece.x, piece.y);
  ctx.restore();
}

// Fit each rigid plate between two joints with overlap at the joint caps.
function limb(ctx, piece, side, ax, ay, bx, by, originalX, originalY) {
  const x = bx - ax, y = by - ay;
  const length = Math.hypot(x, y);
  const scaledY = Math.sqrt(Math.max(0, length * length - originalX * originalX));
  const angle = Math.atan2(y, x) - Math.atan2(scaledY, originalX * side);
  part(ctx, piece, ax, ay, angle, side, clamp(scaledY / originalY, 0.65, 1.48));
}

function shadow(ctx, x, y, w, h, opacity) {
  ctx.fillStyle = 'rgba(0,0,0,' + opacity + ')';
  ctx.beginPath();
  ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  ctx.fill();
}

// Local origin is the floor between the feet. Pose coordinates are shared
// with the existing action effects, so they stay attached to the gauntlet.
export function drawGuardian(ctx, sprite, g, pose, time) {
  const p = guardianParts(sprite);
  const m = g.march;
  const s = g.drawHeight / 981;
  const swing = m.side * Math.cos(m.phase * Math.PI) * m.weight;
  const shift = -m.side * Math.sin(m.phase * Math.PI) * m.weight;
  const hipX = shift * 7;
  const hipY = -510 + 5 * Math.cos(m.phase * 2 * Math.PI) * m.weight + pose.liftY / s * 0.4;
  const tilt = pose.bodyDeg * g.facing * Math.PI / 180;
  const lean = tilt * 0.72 + m.dx * m.weight * 0.075;
  const shoulderX = hipX + Math.sin(lean) * 230;
  const shoulderY = hipY - Math.cos(lean) * 230 + pose.liftY / s * 0.6;
  ctx.save();
  ctx.translate(0, 8);
  ctx.scale(s, s);

  for (const f of m.feet) {
    shadow(ctx, f.side * 120 + f.x / s, f.y / s, 65, 19, 0.38 - f.lift * 0.042);
  }
  for (const f of m.feet) {
    const side = f.side;
    const x = hipX + side * 83;
    const y = hipY + 76;
    const ankleX = side * 110 + f.x / s;
    const ankleY = -93 + (f.y - f.lift) / s;
    const kneeX = (x + ankleX) / 2 + side * 6 + f.lift * m.dx * 5;
    const kneeY = y + (ankleY - y) * 0.48 - f.lift;
    limb(ctx, p.thigh, side, x, y, kneeX, kneeY, 30, 164);
    part(ctx, p.boot, ankleX, ankleY, -f.lift * m.dx * 0.022, side);
    limb(ctx, p.shin, side, kneeX, kneeY, ankleX, ankleY, 20, 176);
  }

  part(ctx, p.chest, hipX, hipY - 27, lean);
  part(ctx, p.belt, hipX, hipY, -swing * 0.028);
  for (const side of sides) {
    const lead = side === g.facing;
    const ax = shoulderX + side * 149;
    const ay = shoulderY + side * (lean * 150 + swing * 7);
    const hx = lead ? pose.handX * side / s : shoulderX + side * (202 + swing * 27) - lean * 220;
    const hy = lead ? (pose.handY - 8) / s : ay + 328 - Math.abs(swing) * 16;
    const bend = Math.sqrt(Math.max(0, 175 ** 2 - ((hx - ax) ** 2 + (hy - ay) ** 2) / 4));
    const ex = (ax + hx) / 2 + side * (19 + bend * 0.54);
    const ey = (ay + hy) / 2 + bend * 0.68;
    limb(ctx, p.upper, side, ax, ay, ex, ey, 40, 157);
    limb(ctx, p.arm, side, ex, ey, hx, hy, 9, 182);
    part(ctx, p.hand, hx, hy, lead ? lean : swing * 0.09, side);
  }
  ctx.translate(shoulderX + g.facing * 16 + lean * 36, shoulderY - 19);
  ctx.rotate(lean * 0.6);
  part(ctx, p.helm, 0, 0);
  const flare = g.state === 'windup' || g.state === 'strike';
  ctx.globalAlpha = flare ? 1 : 0.8 + Math.sin(time * 10 + g.x) * 0.16;
  for (const side of sides) {
    ctx.fillStyle = '#ff303b';
    ctx.fillRect(side * 27 - 17 + g.facing * 8, -69, 34, flare ? 24 : 17);
    if (flare) {
      ctx.fillStyle = '#ffe4c9';
      ctx.fillRect(side * 27 - 11 + g.facing * 8, -65, 22, 11);
    }
  }
  ctx.restore();
}

// The sentries on the pedestals straighten up once when the rules are read.
export function drawWakingGuard(ctx, dungeon, st, time) {
  const facing = st.x > dungeon.centerX ? -1 : 1;
  const progress = smooth(clamp((time - dungeon.wakeTime - (st.y % 3) * 0.08) / 0.68, 0, 1));
  const pose = {
    bodyDeg: -4 * Math.sin(progress * Math.PI),
    liftY: -Math.sin(progress * Math.PI) * 4,
    handX: 30, handY: -51 - 8 * progress,
  };
  ctx.translate(0, -10);
  drawGuardian(ctx, dungeon.subStatueNoSwordSprite, { ...st, facing, march: startMarch(st) }, pose, time);
  const prop = dungeon.subStatueSwordSprite;
  const h = st.drawHeight * 0.9;
  const w = h * prop.naturalWidth / prop.naturalHeight;
  ctx.scale(facing, 1);
  ctx.translate(pose.handX, pose.handY);
  ctx.rotate((52 - 26 * progress) * Math.PI / 180);
  ctx.drawImage(prop, -w * 0.5, -h * 0.85, w, h);
}

function giantParts(image) {
  if (cache.has(image)) return cache.get(image);
  const parts = {
    body: cut(image, [[0,0],[633,0],[633,321],[460,321],[442,484],[460,627],[398,650],[317,675],[222,649],[175,627],[193,484],[173,321],[0,321]],316,642),
    upperArm: cut(image, [[423,355],[494,391],[550,540],[538,564],[492,568],[457,530],[431,470]],461,415),
    forearm: cut(image, [[475,527],[502,512],[532,519],[550,540],[616,672],[581,666],[547,683],[513,691],[490,641]],516,541),
    foot: cut(image, [[422,1207],[517,1192],[535,1270],[410,1270]],480,1200),
  };
  cache.set(image, parts);
  return parts;
}

// Draw the robe in the same source coordinates as the torso. The source image
// has a seated lap painted into it, so each fold follows the projected joints.
function drawRobe(ctx, legs, waistX, waistY) {
  const ink = '#0b1426', dark = '#192b42', shade = '#2b435b';
  const mid = '#405e73', light = '#53778a', edge = '#7499a7';
  const polygon = (color, ...points) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.closePath();
    ctx.fill();
  };
  const [left, right] = legs;
  const center = (left.ankle + right.ankle) / 2;
  const hem = (left.hem + right.hem) / 2 - 12;
  // Recess between the two panels. A small gap at the hem reveals the stride.
  polygon(ink, waistX-125,waistY-15, waistX+125,waistY-15,
    right.ankle+42,right.hem, center+36,hem, center,hem-16,
    center-36,hem, left.ankle-42,left.hem);
  for (const leg of legs) {
    const { side, knee, kneeY, ankle, hem: bottom, ahead } = leg;
    ctx.save();
    ctx.translate(waistX, waistY);
    ctx.scale(side, 1);
    const k = (knee - waistX) * side, y = kneeY - waistY;
    const a = (ankle - waistX) * side, h = bottom - waistY;
    const lit = ahead > 0 ? light : mid;
    // Outer silhouette and folds that travel down the thigh to the shin.
    polygon(ink, 5,0, 133,-30, k+83,y-44, k+87,y, a+90,h-10,
      a+43,h+6, a-21,h, a-86,h+5, 14,y+15);
    polygon(shade, 15,0, 127,-26, k+77,y-42, k+81,y, a+83,h-17,
      a+40,h-1, a-25,h-9, a-80,h-4, 19,y);
    polygon(mid, 54,0, 121,-16, k+55,y-44, k+46,y+18, a+42,h-7,
      a+5,h-13, k-33,y+12);
    polygon(lit, 83,4, 120,-14, k+47,y-37, k+20,y+24, a+20,h-85,
      a-4,h-29, k-7,y+2);
    polygon(edge, 118,1, k+50,y-42, k+43,y-12, k+35,y-47);
    polygon(dark, 76,23, k-28,y, a-17,h-11, a-47,h-12, k-39,y-27);
    polygon(ink, k-38,y-17, a-36,h-8, a-50,h-7);
    polygon(dark, k+59,y-25, a+71,h-16, a+51,h-8, k+53,y+66);
    polygon(light, k+74,y-29, a+81,h-23, a+73,h-33);
    polygon(mid, a-78,h-12, a-37,h-21, a+2,h-15, a-24,h-10);
    // Small chips in the outer stone ridges.
    polygon(shade, k+24,y-25, k+41,y-38, k+33,y-23, k+35,y-15);
    polygon(dark, a+13,h-74, a+31,h-62, a+17,h-64, a+9,h-45);
    // Weathering follows the folds, not the screen, as the knees straighten.
    if (side > 0) {
      polygon('#243e2b', a+48,h-124, a+59,h-92, a+53,h-66, a+28,h-42,
        a+20,h-62, a+6,h-57, a+13,h-87, a+30,h-94);
      polygon('#496933', a+46,h-118, a+54,h-96, a+45,h-73, a+25,h-64,
        a+10,h-71, a+23,h-87, a+32,h-87);
      polygon('#354f2d', a-4,h-40, a+6,h-54, a+11,h-35);
    } else {
      polygon('#253b28', 100,5, 125,3, 136,37, 113,40, 107,68, 86,54);
      polygon('#446331', 102,8, 122,7, 128,28, 104,37, 98,54, 88,48);
    }
    ctx.restore();
  }
  // Long central folds hang from the belt rather than spanning both knees.
  const u = waistX, v = waistY, tip = hem - 24;
  polygon(dark, u-99,v-14, u+99,v-14, center+62,tip-28, center,tip+6, center-65,tip-21);
  polygon(mid, u-94,v-12, u+94,v-12, center+50,tip-31, center,tip-9, center-56,tip-29);
  polygon(shade, u-74,v+13, u+4,v+75, u+73,v+5, center+23,tip-42, center,tip-13);
  polygon(light, u-80,v+13, u-50,v+27, center-18,tip-54, center-32,tip-48);
  polygon(dark, u+31,v+54, u+74,v+10, center+19,tip-33);
  polygon(light, u+22,v+131, u+52,v+52, center+17,tip-91);
  polygon(ink, center-53,tip-35, center-16,tip-27, center-12,tip-11);
  polygon(light, u-110,v-21, u,v+9, u+117,v-22, u+70,v+14,
    u-2,v+39, u-80,v+11);
  polygon(shade, u-63,v+19, u,v+38, u+87,v+6, u+3,v+53);
}

// Each finger curls into the palm as the statue releases the armrest.
// This is drawn in the original sprite's coordinates, with the wrist at (0, 0).
function drawStoneHand(ctx, grip) {
  const ink = '#0b1529', dark = '#213650', mid = '#405f78', light = '#65869a';
  const block = (color, x, y, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  block(ink, -38, -14, 76, 35);
  block(mid, -32, -15, 63, 37);
  block(ink, -46, 4, 92, 56);
  block(ink, -40, -3, 80, 18);
  block(mid, -38, 5, 78, 41);
  block(light, -31, 1, 57, 13);
  block(dark, 26, 9, 14, 38);
  for (let i = 0; i < 4; i++) {
    const x = -36 + i * 21;
    const y = 29 + Math.abs(i - 1) * 4;
    const curl = smooth(clamp(grip * 1.3 - (3 - i) * 0.1, 0, 1));
    const h = Math.round(70 - 11 * Math.abs(i - 1) - curl * (34 - i * 5));
    block(ink, x - 3, y, 25, h);
    block(ink, x + 1, y + h - 1, 16, 5);
    block(dark, x + 1, y + 5, 16, h - 8);
    block(mid, x, y + 2, 15, h - 15);
    block(light, x, y, 13, 9);
    if (curl > 0.5) block(dark, x, y + 16, 15, 5);
  }
  ctx.save();
  ctx.translate(-38, 24);
  ctx.rotate(-0.17 - grip * 0.98);
  block(ink, -17, -6, 33, 53);
  block(ink, -12, 47, 24, 5);
  block(mid, -11, -4, 21, 45);
  block(light, -11, -3, 8, 29);
  block(dark, -4, 32, 14, 10);
  ctx.restore();
}

// Project each shoulder, elbow and wrist into the front view. The hand on
// the advancing side crosses the robe while the other goes behind it.
function giantArmPose(side, rise, swing, laggedSwing) {
  const drive = side * swing;
  const follow = side * laggedSwing;
  const brace = Math.sin(rise * Math.PI);
  const seated = 1 - rise;
  const forward = Math.max(0, follow);
  const back = Math.max(0, -follow);
  const shoulderX = 145 - 12 * drive;
  const shoulderY = -227 + 10 * drive - 18 * brace;
  const elbowX = 208 + 24 * seated + 32 * brace + 18 * back - 13 * drive;
  const elbowY = -101 - 36 * seated - 34 * brace - 25 * forward - 20 * back;
  const wristX = 248 + 14 * seated + 24 * brace - 107 * forward + 27 * back;
  const wristY = 34 - 79 * seated - 72 * brace - 102 * forward - 42 * back;
  const grip = smooth(clamp((rise - 0.14) / 0.76, 0, 1));
  const angle = 0.13 + forward * 0.62 - back * 0.25;
  const depth = 1 + forward * 0.10 - back * 0.12;
  return { side, shoulderX, shoulderY, elbowX, elbowY, wristX, wristY, grip, angle, depth };
}

function drawUpperArm(ctx, parts, arm) {
  const { side, shoulderX, shoulderY, elbowX, elbowY } = arm;
  ctx.save();
  ctx.scale(side, 1);
  limb(ctx, parts.upperArm, 1, shoulderX, shoulderY, elbowX, elbowY, 55, 126);
  ctx.fillStyle = '#142439';
  ctx.beginPath();
  ctx.arc(elbowX, elbowY, 39, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#354f69';
  ctx.beginPath();
  ctx.arc(elbowX - 2, elbowY + 3, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawForearm(ctx, parts, arm) {
  const { side, elbowX, elbowY, wristX, wristY, grip, angle, depth } = arm;
  ctx.save();
  ctx.scale(side, 1);
  limb(ctx, parts.forearm, 1, elbowX, elbowY, wristX, wristY, 56, 121);
  ctx.translate(wristX, wristY);
  ctx.rotate(angle);
  ctx.scale(depth, depth);
  drawStoneHand(ctx, grip);
  ctx.restore();
}

export function drawGiant(ctx, image, actor, time) {
  const p = giantParts(image);
  const m = actor.march;
  const s = actor.drawHeight / image.naturalHeight;
  const seated = 1 - actor.rise;
  const sway = -m.side * Math.sin(m.phase * Math.PI) * m.weight;
  const swing = m.side * Math.cos(m.phase * Math.PI) * m.weight;
  const x = sway * 13;
  const y = 642 + seated * image.naturalHeight * 0.24 + 9 * m.impact - 6 * Math.abs(sway);
  ctx.save();
  ctx.scale(s, s);
  ctx.translate(0, -image.naturalHeight);
  const legs = m.feet.map(f => {
    const side = f.side;
    const ahead = -side * swing;
    const ankle = side * (118 + seated * 34) + f.x / s;
    const sole = 1200 + (f.y - f.lift) / s;
    const knee = (x + side * 90 + ankle) * 0.5 + side * (seated * 53 + f.lift * 1.4);
    const kneeY = y + (sole - y) * (0.45 - seated * 0.18) - 2 * f.lift - 19 * ahead;
    const hem = sole - 26 - ahead * 12;
    ctx.fillStyle = '#192b42';
    ctx.fillRect(ankle - 40, sole - 106, 80, 135);
    ctx.fillStyle = '#45637a';
    ctx.fillRect(ankle - 24, sole - 80, 44, 100);
    part(ctx, p.foot, ankle, sole, 0, side);
    return { side, ankle, knee, kneeY, hem, ahead };
  });
  // Slight delay at the wrist gives the stone arms weight at each reversal.
  const follow = m.side * Math.cos(m.phase * Math.PI - 0.32) * m.weight;
  const near = follow >= 0 ? 1 : -1;
  const rearArm = giantArmPose(-near, actor.rise, swing, follow);
  const frontArm = giantArmPose(near, actor.rise, swing, follow);
  ctx.save();
  ctx.translate(x, y);
  drawUpperArm(ctx, p, rearArm);
  drawForearm(ctx, p, rearArm);
  ctx.restore();
  drawRobe(ctx, legs, x, y);
  ctx.translate(x, y);
  drawUpperArm(ctx, p, frontArm);
  ctx.save();
  ctx.rotate(0.012 * swing);
  part(ctx, p.body, 0, 0);
  for (const ex of [-33, 33]) {
    const glow = ctx.createRadialGradient(ex, -434, 2, ex, -434, 61);
    glow.addColorStop(0, 'rgba(255,60,60,' + (0.75 + Math.sin(time * 9) * 0.25) + ')');
    glow.addColorStop(1, 'rgba(239,68,68,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(ex - 61, -495, 122, 122);
  }
  ctx.restore();
  drawForearm(ctx, p, frontArm);
  ctx.restore();
}
