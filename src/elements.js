// All geometry is in world coordinates. Each mark uses the same origin and
// dimensions as the collision test, including the opening in the tidal wave.
const TAU=Math.PI*2;
function snap4(v) { return Math.round(v/4)*4; }
function line(ctx,x,y,a,length,width,color) {
  ctx.strokeStyle=color;ctx.lineWidth=width;
  ctx.beginPath();ctx.moveTo(x,y);
  ctx.lineTo(x+Math.cos(a)*length,y+Math.sin(a)*length);
  ctx.stroke();
}
function disk(ctx,x,y,r,color,fill=false,width=2) {
  ctx.beginPath();ctx.arc(x,y,r,0,TAU);
  if(fill){ctx.fillStyle=color;ctx.fill();}
  else {ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}
}

function pixelRing(ctx,x,y,r,u,color,shrink=false) {
  const prog=Math.max(0,Math.min(1,u));
  const urgent=prog>0.76 && Math.floor(prog*26)%2===0;
  const edgeCol=urgent?'#fffbeb':color;
  const step=Math.max(20,Math.round(r*0.9));
  ctx.save();
  ctx.imageSmoothingEnabled=false;
  for(let i=0;i<step;i++){
    const a=(i/step)*TAU;
    const px=snap4(x+Math.cos(a)*r), py=snap4(y+Math.sin(a)*r);
    ctx.fillStyle='#090c17';
    ctx.fillRect(px-3,py-3,6,6);
    ctx.fillStyle=edgeCol;
    ctx.fillRect(px-2,py-2,4,4);
  }
  const activeR=shrink?Math.max(8,r*(1-prog)):Math.max(8,r*prog);
  const innerStep=Math.max(12,Math.round(activeR*0.8));
  for(let i=0;i<innerStep;i++){
    const a=(i/innerStep)*TAU;
    const px=snap4(x+Math.cos(a)*activeR), py=snap4(y+Math.sin(a)*activeR);
    ctx.fillStyle=urgent?'#ffffff':'#fef08a';
    ctx.fillRect(px-2,py-2,4,4);
  }
  const gridStep=14;
  for(let gx=-r+8;gx<=r-8;gx+=gridStep){
    for(let gy=-r+8;gy<=r-8;gy+=gridStep){
      const d=Math.hypot(gx,gy);
      if(d>r-7)continue;
      const lit=shrink?d>=activeR:d<=activeR;
      ctx.fillStyle=lit?color:'rgba(15, 23, 42, 0.45)';
      ctx.globalAlpha=lit?(urgent?0.58:0.36):0.35;
      ctx.fillRect(snap4(x+gx)-2,snap4(y+gy)-2,4,4);
    }
  }
  ctx.globalAlpha=0.95;
  for(let i=0;i<8;i++){
    const a=i*TAU/8+prog*0.8;
    for(let k=-6;k<=6;k+=4){
      const px=snap4(x+Math.cos(a)*(r+k)), py=snap4(y+Math.sin(a)*(r+k));
      ctx.fillStyle=i%2===0?'#ffffff':edgeCol;
      ctx.fillRect(px-2,py-2,4,4);
    }
  }
  if(shrink){
    ctx.fillStyle='#090c17';
    ctx.fillRect(snap4(x)-6,snap4(y)-2,12,4);
    ctx.fillRect(snap4(x)-2,snap4(y)-6,4,12);
    ctx.fillStyle=urgent?'#ffffff':'#fef08a';
    ctx.fillRect(snap4(x)-4,snap4(y)-1,8,2);
    ctx.fillRect(snap4(x)-1,snap4(y)-4,2,8);
  }
  ctx.restore();
}

function pixelLane(ctx,x,y,angle,len,halfW,u,color) {
  const prog=Math.max(0,Math.min(1,u));
  const urgent=prog>0.76 && Math.floor(prog*26)%2===0;
  const edgeCol=urgent?'#fffbeb':color;
  const fillLen=len*prog;
  ctx.save();
  ctx.imageSmoothingEnabled=false;
  ctx.translate(Math.round(x),Math.round(y));
  ctx.rotate(angle);
  for(let d=10;d<=len;d+=10){
    const bx=snap4(d);
    const active=d<=fillLen;
    for(let lat=-halfW;lat<=halfW;lat+=8){
      const by=snap4(lat);
      const isEdge=Math.abs(lat)>=halfW-4 || d>=len-10 || d<=14;
      if(isEdge){
        ctx.fillStyle='#090c17';
        ctx.fillRect(bx-3,by-3,6,6);
        ctx.fillStyle=edgeCol;
        ctx.fillRect(bx-2,by-2,4,4);
      } else {
        ctx.globalAlpha=active?(urgent?0.78:0.54):0.22;
        ctx.fillStyle=active?(urgent?'#fef08a':color):color;
        ctx.fillRect(bx-2,by-2,4,4);
      }
    }
    if(active && d%20===0){
      ctx.globalAlpha=0.95;
      ctx.fillStyle='#ffffff';
      ctx.fillRect(bx-2,-2,4,4);
    }
  }
  ctx.globalAlpha=0.95;
  for(let k=0;k<3;k++){
    const tip=Math.max(16,Math.min(len-8,fillLen-k*28));
    for(const s of [-6,0,6]){
      ctx.fillStyle=k===0?'#ffffff':'#fde047';
      ctx.fillRect(snap4(tip-Math.abs(s))-2,snap4(s)-2,4,4);
    }
  }
  ctx.restore();
}

function pixelCone(ctx,x,y,r,a,half,u,color) {
  const prog=Math.max(0,Math.min(1,u));
  const urgent=prog>0.76 && Math.floor(prog*26)%2===0;
  const edgeCol=urgent?'#ffffff':color;
  const fillR=r*prog;
  ctx.save();
  ctx.imageSmoothingEnabled=false;
  ctx.translate(Math.round(x),Math.round(y));
  ctx.rotate(a);
  for(let rad=16;rad<=r;rad+=11){
    const angStep=9/Math.max(20,rad);
    for(let ang=-half;ang<=half;ang+=angStep){
      const px=snap4(Math.cos(ang)*rad), py=snap4(Math.sin(ang)*rad);
      const isEdge=rad>=r-11 || Math.abs(ang)>=half-angStep;
      if(isEdge){
        ctx.fillStyle='#090c17';
        ctx.fillRect(px-3,py-3,6,6);
        ctx.fillStyle=edgeCol;
        ctx.fillRect(px-2,py-2,4,4);
      } else {
        const active=rad<=fillR;
        ctx.globalAlpha=active?(urgent?0.68:0.42):0.18;
        ctx.fillStyle=active?'#e0f2fe':color;
        ctx.fillRect(px-2,py-2,4,4);
      }
    }
  }
  ctx.restore();
}

function pixelFlood(ctx,w,u,color) {
  const prog=Math.max(0,Math.min(1,u));
  const urgent=prog>0.76 && Math.floor(prog*26)%2===0;
  const x0=w.dir===1?180:688;
  ctx.save();
  ctx.imageSmoothingEnabled=false;
  for(const [start,end] of [[0,w.gap-60],[w.gap+60,768]]){
    ctx.globalAlpha=0.2+0.16*prog;
    ctx.fillStyle=color;
    ctx.fillRect(x0,start,508,end-start);
    ctx.globalAlpha=0.85;
    for(let gx=x0+8;gx<x0+500;gx+=24){
      for(let gy=start+12;gy<end-8;gy+=24){
        if(((gx+gy)/24)%2===0){
          ctx.fillStyle=urgent?'#ffffff':color;
          ctx.fillRect(gx,gy,4,4);
        }
      }
    }
  }
  ctx.globalAlpha=0.95;
  for(const d of [-60,60]){
    for(let gx=x0;gx<x0+508;gx+=12){
      ctx.fillStyle='#090c17';
      ctx.fillRect(gx-1,w.gap+d-3,8,6);
      ctx.fillStyle=urgent?'#ffffff':'#a7f3d0';
      ctx.fillRect(gx,w.gap+d-2,6,4);
    }
  }
  ctx.restore();
}

function fan(ctx,x,y,r,a,half,color,u=1) {
  pixelCone(ctx,x,y,r,a,half,u,color);
}

function telegraph(ctx,w,color,t) {
  const {x,y,tx,ty,angle:a,range:r,kind:k}=w,u=1-w.left/w.max;
  if(k==='rock'){
    const pts=w.points?.length?w.points:[[0,0]];
    for(const [dx,dy] of pts) pixelRing(ctx,tx+dx,ty+dy,58,u,'#ff5722',true);
  } else if(k==='freeze' && w.fan){
    for(const off of w.fan) pixelLane(ctx,x,y,a+off,r,20,u,'#7dd3fc');
  } else if(k==='breath' && w.blizzardNova){
    pixelRing(ctx,x,y,225,u,'#7dd3fc',false);
    for(let i=0;i<8;i++) pixelLane(ctx,x,y,a+i*TAU/8,235,10,u,'#bae6fd');
  } else if(k==='breath' && w.leapTarget){
    pixelRing(ctx,tx,ty,108,u,'#7dd3fc',true);
  } else if(k==='rain' && w.points){
    for(const [dx,dy] of w.points) pixelRing(ctx,tx+dx,ty+dy,50,u,'#7dd3fc',true);
  } else if(w.points){
    const rad=k==='thunder'||k==='rain'?46:112;
    for(const [dx,dy] of w.points) pixelRing(ctx,tx+dx,ty+dy,rad,u,color);
  } else if(k==='charge'||k==='bolt'){
    pixelLane(ctx,x,y,a,r,40,u,color);
  } else if(k==='flood'){
    pixelFlood(ctx,w,u,color);
  } else if(k==='breath'){
    pixelCone(ctx,x,y,r,a,.94,u,color);
  } else if(k==='rift'){
    for(let i=0;i<5;i++) pixelLane(ctx,x,y,a+i*TAU/5,r,22,u,'#ff5722');
  } else if(k==='trident'||k==='burst'){
    if(k==='trident'){
      for(const off of [-.56,-.28,0,.28,.56]) pixelLane(ctx,x,y,a+off,r,22,u,color);
    } else {
      for(let i=0;i<12;i++) pixelLane(ctx,x,y,a+i*TAU/12,r,12,u,color);
    }
  } else if(k==='slam'){
    pixelRing(ctx,x,y,r*0.88,u,color);
    pixelRing(ctx,x,y,r*1.24,u*0.82,'#bae6fd');
  } else if(k==='rage'){
    pixelRing(ctx,x,y,r*1.02,u,'#fb923c');
    for(let i=0;i<8;i++) pixelLane(ctx,x,y,i*TAU/8,r*1.08,10,u,'#f97316');
  } else if(k==='rain'){
    pixelRing(ctx,tx,ty,50,u,color);
  } else {
    pixelRing(ctx,x,y,r,u,color);
  }
}

export function drawElements(ctx,cam,b,vfx=null) {
  ctx.save();
  ctx.imageSmoothingEnabled=false;
  ctx.translate(-Math.round(cam.x),-Math.round(cam.y));
  const color=b.def.color,t=b.elapsed;
  const sp=vfx?.spritePlayer;
  const zeroCam={x:0,y:0};
  if(b.warning)telegraph(ctx,b.warning,color,t);
  if(b.leap){
    pixelRing(ctx,b.leap.tx,b.leap.ty,b.leap.r,Math.min(1,b.leap.elapsed/b.leap.duration),'#7dd3fc',true);
  }
  for(const f of b.fields) {
    if(f.age<0){
      if(f.kind==='flood'&&f.age>-0.75){
        ctx.save();
        pixelFlood(ctx,f,1+f.age/0.75,'#2ce2cf');
        ctx.restore();
      }
      continue;
    }
    const u=f.age/f.duration,{kind:k,x,y,r,angle:a}=f;
    ctx.save();
    if(k==='echo'||k==='ring'){
      const size=r*u;
      ctx.globalAlpha=1-u*.72;
      const dots=Math.max(14,Math.round(size*0.7));
      for(let i=0;i<dots;i++){
        const da=(i/dots)*TAU;
        const px=snap4(x+Math.cos(da)*size), py=snap4(y+Math.sin(da)*size);
        ctx.fillStyle=i%3===0?'#ffffff':color;
        ctx.fillRect(px-2,py-2,4,4);
      }
      if(b.def.id==='mana_golem'&&sp&&u<0.45) sp.drawLoopingFx(ctx,zeroCam,'rune_circle',x,y,f.age,{scale:0.9,alpha:1-u*2});
    }else if(k==='trail'){
      ctx.globalAlpha=.58*(1-u);
      if(b.def.id==='storm_minotaur'&&b.image.naturalWidth){
        const sw=b.image.naturalWidth/4,h=b.def.height,w=h*sw/b.image.naturalHeight;
        ctx.translate(x,y+11);ctx.scale(-b.facing,1);ctx.imageSmoothingEnabled=false;
        ctx.drawImage(b.image,sw,0,sw,b.image.naturalHeight,-w/2,-h,w,h);
      }else if(sp&&b.def.id==='mana_golem'){
        sp.drawLoopingFx(ctx,zeroCam,'rune_circle',x,y+6,f.age,{scale:0.65,alpha:ctx.globalAlpha});
      }else {
        const px=snap4(x), py=snap4(y);
        ctx.fillStyle=color;
        ctx.fillRect(px-6,py-4,12,8);
      }
    }else if(k==='breath'){
      const curA=a+(u-.5)*1.15;
      if(sp) sp.drawLoopingFx(ctx,zeroCam,'frost_breath',x,y-8,f.age,{angle:curA,flipX:Math.cos(curA)<0,scale:1.55,light:1.15});
      else fan(ctx,x,y,r,curA,.36,color,u);
    }else if(k==='ice'||k==='pillar'){
      const shAt=f.shatterAt??0.6;
      if(k==='pillar'&&f.age<shAt) pixelRing(ctx,x,y,r,Math.min(1,f.age/shAt),'#7dd3fc',true);
      else{
        ctx.translate(Math.round(x),Math.round(y));
        ctx.fillStyle='#0c4a6e';ctx.fillRect(-10,-52,20,56);
        ctx.fillStyle='#76ccf7';ctx.fillRect(-7,-48,14,50);
        ctx.fillStyle='#edffff';ctx.fillRect(-2,-54,5,54);
      }
    }else if(k==='ice_fissure'){
      const fade=Math.max(0.18,1-u*0.8);
      ctx.globalAlpha=fade;
      ctx.save();
      ctx.translate(Math.round(x),Math.round(y));
      ctx.rotate(a);
      for(let d=18;d<=r;d+=14){
        const dx=snap4(d);
        ctx.fillStyle='#0c4a6e';
        ctx.fillRect(dx-6,-10,12,20);
        ctx.fillStyle='#38bdf8';
        ctx.fillRect(dx-4,-5,8,10);
        ctx.fillStyle='#e0f2fe';
        ctx.fillRect(dx-2,-2,4,4);
      }
      ctx.restore();
    }else if(k==='ice_shard'){
      const big=r>=15;
      ctx.translate(Math.round(x),Math.round(y));
      ctx.rotate(a);
      ctx.fillStyle='#0284c7';ctx.fillRect(big?-18:-14,big?-7:-5,big?34:26,big?14:10);
      ctx.fillStyle='#7dd3fc';ctx.fillRect(big?-13:-10,big?-4:-3,big?28:22,big?8:6);
      ctx.fillStyle='#ffffff';ctx.fillRect(big?3:2,-2,big?13:10,4);
    }else if(k==='thunder'){
      const px=snap4(x), py=snap4(y);
      ctx.globalAlpha=Math.max(0.2,1-u);
      ctx.fillStyle='#0f172a';
      ctx.fillRect(px-14,py-2,28,4);ctx.fillRect(px-2,py-14,4,28);
      ctx.fillStyle='#e0f2fe';
      ctx.fillRect(px-10,py-1,20,2);ctx.fillRect(px-1,py-10,2,20);
    }else if(k==='vortex'){
      if(sp) sp.drawLoopingFx(ctx,zeroCam,'whirlpool',x,y,f.age,{scale:1.62,alpha:0.94,light:1.18});
      else disk(ctx,x,y,r,color+'40',true);
    }else if(k==='flood'){
      const hw=f.halfW||46, gh=f.gapHalf||60;
      for(const [start,end] of [[0,f.gap-gh],[f.gap+gh,768]]){
        ctx.fillStyle='rgba(15, 118, 110, 0.58)';ctx.fillRect(Math.round(x-hw*0.85),start,Math.round(hw*1.7),end-start);
        ctx.fillStyle='#5eead4';ctx.fillRect(Math.round(x+f.dir*(hw*0.6)),start,10,end-start);
        ctx.fillStyle='#f0fdfa';
        for(let j=start+4;j<end-6;j+=16){
          ctx.fillRect(Math.round(x+f.dir*(hw*0.72)),j,7,6);
          ctx.fillRect(Math.round(x-10),j+6,12,4);
        }
      }
    }else if(k==='rift'){
      const fade=Math.max(0.22,1-u*0.7);
      ctx.globalAlpha=fade;
      ctx.save();
      ctx.translate(Math.round(x),Math.round(y));
      ctx.rotate(a);
      for(let d=14;d<=r;d+=12){
        const dx=snap4(d);
        ctx.fillStyle='#2a0606';
        ctx.fillRect(dx-6,-10,12,20);
        ctx.fillStyle='#dc2626';
        ctx.fillRect(dx-4,-5,8,10);
        ctx.fillStyle='#f97316';
        ctx.fillRect(dx-3,-2,6,4);
        if(d%36===14){
          ctx.fillStyle='#fef08a';
          ctx.fillRect(dx-2,-6,4,3);ctx.fillRect(dx-2,3,4,3);
        }
      }
      // Crisp X scorch marks spaced cleanly along each Y arm
      for(let d=44;d<=r;d+=44){
        const dx=snap4(d);
        ctx.fillStyle='#1c0a0a';
        for(const s of [-8,-4,4,8]){
          ctx.fillRect(dx+s-2,s-2,4,4);
          ctx.fillRect(dx+s-2,-s-2,4,4);
        }
        ctx.fillStyle='#fb923c';
        ctx.fillRect(dx-2,-2,4,4);
      }
      ctx.restore();
    }else if(k==='rock'){
      pixelRing(ctx,f.tx,f.ty,r,u,'#ff5722',true);
      const ang=Math.atan2(f.ty-f.oy,f.tx-f.ox);
      for(let tail=1;tail<=4;tail++){
        const tx2=snap4(x-Math.cos(ang)*tail*14), ty2=snap4(y-Math.sin(ang)*tail*14);
        ctx.fillStyle=tail<3?'#fef08a':'#fb923c';
        ctx.globalAlpha=1-tail*0.18;
        ctx.fillRect(tx2-3,ty2-3,6,6);
      }
      ctx.globalAlpha=1;
      if(sp) sp.drawLoopingFx(ctx,zeroCam,'fireball',x,y,f.age,{angle:ang,scale:1.35,light:1.18});
      else { disk(ctx,x,y,18,color,true); }
    }else if(k==='wave'){
      if(sp) sp.drawLoopingFx(ctx,zeroCam,'water_jet',x,y,f.age,{angle:a,flipX:Math.cos(a)<0,scale:1.18});
      else fan(ctx,x,y,r,a,1.2,color);
    }else if(k==='orb'){
      if(sp) sp.drawLoopingFx(ctx,zeroCam,'ball_lightning',x,y+12,f.age,{scale:0.92,light:1.15});
      else disk(ctx,x,y,r,color,true);
    }else if(k==='shard'){
      if(sp){
        const fxName=b.def.id==='mana_golem'?'arcane_orb':'fireball';
        sp.drawLoopingFx(ctx,zeroCam,fxName,x,y+6,f.age,{angle:a,scale:0.7});
      }else { ctx.translate(x,y);ctx.fillStyle=color;ctx.fillRect(-5,-5,10,10); }
    }else{
      ctx.translate(x,y);ctx.rotate(t*6+a);
      ctx.fillStyle=color;ctx.fillRect(-r*.8,-r*.8,r*1.6,r*1.6);
      ctx.fillStyle='#fff';ctx.fillRect(-4,-4,8,8);
    }
    ctx.restore();
  }
  ctx.restore();
}

export function weather(ctx,b) {
  const t=b.elapsed,c=b.def.color,id=b.def.id;
  const ice=id==='frost_yeti',fire=id==='magma_ogre',water=id==='abyssal_naga',bolt=id==='storm_minotaur';
  ctx.save();
  const fog=ctx.createRadialGradient(688,384,80,688,384,740);
  fog.addColorStop(0,c+'08');fog.addColorStop(1,c+(bolt&&t%4<.12?'99':ice?'61':'41'));
  ctx.fillStyle=fog;ctx.fillRect(0,0,1376,768);
  for(let i=0;i<86;i++){
    const x=(i*267.5+Math.sin(t+i)*22+22)%1376;
    const y=((i*193+t*(ice?55:fire?-83:-30))%768+768)%768;
    ctx.globalAlpha=.55+.33*Math.sin(i+t*3);
    if(water)disk(ctx,x,y,2+i%5,c);
    else if(bolt){
      if(i%6===Math.floor(t*7)%6){
        line(ctx,x,y,1,12,1.7,c);line(ctx,x+6,y+10,2.2,9,1.5,'#fff');
      }
    }else{
      ctx.fillStyle=ice?'#fff':c;ctx.fillRect(x,y,2+i%3,fire?7:3);
    }
  }
  if(water)for(let i=0;i<8;i++){
    ctx.beginPath();ctx.ellipse(688,355,190+i*63+Math.sin(t+i)*12,104+i*34,0,0,TAU);
    ctx.strokeStyle='#71ffea38';ctx.stroke();
  }
  if(fire)for(let i=0;i<20;i++)line(ctx,220+48*i,620,4.7,40+30*Math.sin(t*4+i),18,'#ff6c351c');
  ctx.restore();
}
