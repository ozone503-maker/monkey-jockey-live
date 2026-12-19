/* ============================================================
   RENDER — player cameras over one race state (FRONT default, SIDE optional).
   Switching camera never restarts or alters the race.
   ============================================================ */

/* RACE BACKGROUNDS (Oct 18): realistic Hawaiian jungle art, assets/bg/*.webp.
   Same layering as before (backdrop → ground → racers), each layer a seamless
   horizontal tile (seams pre-crossfaded in the asset) scrolled from an
   accumulated camera offset, so a camera zoom never makes the art jump.
     side-far     jungle backdrop (ferns, orange trees, anthuriums, basalt pillars), slow parallax
     side-ground  cracked lava rock running surface, scrolls 1:1 with the track
     side-plants  cut-out monstera/hibiscus/anthurium/fern strip, fast foreground parallax
     front-*      FRONT view: jungle path backdrop (portrait crop on phones) + lava road texture
   If an image has not loaded yet, the old drawn forest/road is used instead. No volcano. */
const BG_SRC = {
  sideFar:'assets/bg/side-far.webp', sideGround:'assets/bg/side-ground.webp', sidePlants:'assets/bg/side-plants.webp',
  frontPortrait:'assets/bg/front-portrait.webp', frontWide:'assets/bg/front-wide.webp', frontRoad:'assets/bg/front-road.webp'
};
const BG = Object.fromEntries(Object.entries(BG_SRC).map(([k,src])=>{ const im=new Image(); im.decoding='async'; im.src=src; return [k,im]; }));
const bgOK = im => !!(im && im.complete && im.naturalWidth);
/* three tracks (Dec 2026): each track brings its art in assets/art-v2/<track.art>/ (Rekker's art order).
   Layers map to his file names below; a layer with no file there, or one that hasn't loaded, keeps the
   current assets/bg art (no flash, no broken frame). Layers draw by height, so his HD sizes just work. Render only. */
/* side-mid is a mid-distance plant layer behind the racers (it has no assets/bg twin), not the foreground strip */
/* side-ground (the running surface, side view) and side-plants (foreground strip) are optional per track: until a
   track has its own, it races on today's assets/bg files. */
const BG_V2 = { sideFar:'side-far.webp', sideMid:'side-mid.webp', frontWide:'front-wide.webp', frontPortrait:'front-portrait.webp',
  sideGround:'side-ground.webp', sidePlants:'side-plants.webp',
  frontRoad:'road-albedo.webp' };
const BG_V2_MISSING = { punahele: ['sideGround', 'sidePlants'] };   // not in Muse's Punahēle set: keep assets/bg
const BG_HOME = {...BG};
let BG_TRACK = '';   // empty so the first call also loads Punahēle's art-v2 upgrade when it lands
function useTrackArt(id){
  if(id === BG_TRACK) return;
  BG_TRACK = id;
  const t = typeof trackBy !== 'undefined' && trackBy[id];
  for(const k of [...Object.keys(BG_SRC), 'sideMid']){
    BG[k] = BG_HOME[k] || null;
    if(!t || !t.art || !BG_V2[k]) continue;
    if(BG_V2_MISSING[t.art] && BG_V2_MISSING[t.art].includes(k)) continue;
    const im = new Image(); im.decoding = 'async';
    im.onload = () => { if(BG_TRACK === id){ BG[k] = im; if(k === 'frontRoad' || k.startsWith('front')) FRONT_ROAD = null; } };
    im.src = 'assets/art-v2/' + t.art + '/' + BG_V2[k];
  }
  FRONT_ROAD = null;
}
/* Horizontal tile of `im` at height th from y; off = scroll in CSS px. Tile x snapped to
   device pixels and drawn 1 device px wide so joins never show a hairline. */
function bgTile(im, y, th, off, w, gap=0, R0=0){
  const R = R0 || (canvas.clientWidth ? canvas.width/canvas.clientWidth : 1);   // R0: caller's own canvas DPR (title parade)
  const tw = im.naturalWidth*th/im.naturalHeight, step = tw+gap;
  const x0 = -((off%step)+step)%step;
  for(let x=x0; x<w; x+=step){
    const sx = Math.round(x*R)/R;
    ctx.drawImage(im, sx, y, tw + 1/R, th);
  }
}
/* light v1 (Oct 24 2026): open sunny volcano daylight, no new art.
   lightCopy: a brightened copy of a backdrop image, made once (canvas filters are too slow per frame).
   skyOpen: a soft sky opening at the top (light v2). */
const LIGHT = new Map();
function lightCopy(im, f){
  const key = im.src + '|' + f; let c = LIGHT.get(key);
  if(c) return c;
  c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
  const x = c.getContext('2d'); x.filter = f; x.drawImage(im, 0, 0);
  c.naturalWidth = im.naturalWidth; c.naturalHeight = im.naturalHeight; c.complete = true; c.src = key;
  LIGHT.set(key, c); return c;
}
function skyOpen(w, top, bottom){
  /* light v2: a soft natural sky opening only (no volcano, sun or rays), light enough to keep the far trail clear */
  const g = ctx.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, 'rgba(170,218,250,.62)'); g.addColorStop(.35, 'rgba(200,230,250,.32)'); g.addColorStop(1, 'rgba(220,236,245,0)');
  ctx.fillStyle = g; ctx.fillRect(0, top, w, bottom - top);
}
/* scroll accumulators (CSS px), reset per race */
const BGSCROLL = {sim:null, cam:0, off:0};

function forest(w,h,horizon,scroll=0){
  // ʻōhiʻa-forward rainforest base (fallback while assets/bg loads). No volcano.
  let g=ctx.createLinearGradient(0,0,0,horizon);
  g.addColorStop(0,'#6d8f8a'); g.addColorStop(.5,'#4a6b5c'); g.addColorStop(1,'#2a4534');
  ctx.fillStyle=g; ctx.fillRect(0,0,w,horizon);
  ctx.fillStyle='#1e3a2a'; ctx.fillRect(0,horizon*.38,w,horizon*.62);
  for(let i=0;i<48;i++){
    const x=(((i*139-scroll)%w)+w)%w, th=32+(i%8)*11, y=horizon-th*.48;
    ctx.fillStyle=i%5===0?'#153528':i%3===0?'#244a35':'#1c3d2c';
    ctx.beginPath();
    ctx.arc(x,y,th*.28,0,Math.PI*2);
    ctx.arc(x+th*.16,y+th*.05,th*.24,0,Math.PI*2);
    ctx.arc(x-th*.15,y+th*.07,th*.22,0,Math.PI*2);
    ctx.fill();
    ctx.fillRect(x-2.5,y+th*.14,5,th*.55);
  }
}

/* ShockBot SIDE placeholder (no side-view ShockBot art exists yet).
   Identity lock: clean silver robot, turquoise bead necklace, hat and
   sunglasses always on. Drawn, facing right, centred on (cx,cy). */
function shockbotHeadSide(cx,cy,rad){
  ctx.save(); ctx.translate(cx,cy);
  const u=rad/10;
  ctx.lineWidth=Math.max(1.2,1.6*u); ctx.strokeStyle='#0b0e0c';
  // turquoise bead necklace
  ctx.fillStyle='#2bb5a8';
  for(let k=-2;k<=2;k++){ctx.beginPath();ctx.arc(k*3.6*u,9.5*u+Math.abs(k)*-.8*u,2.1*u,0,Math.PI*2);ctx.fill();ctx.stroke();}
  // silver head
  const g=ctx.createLinearGradient(0,-9*u,0,9*u); g.addColorStop(0,'#e6eaee'); g.addColorStop(1,'#9aa2aa');
  ctx.fillStyle=g; ctx.beginPath(); ctx.roundRect(-8*u,-8*u,17*u,16*u,3.5*u); ctx.fill(); ctx.stroke();
  // sunglasses (always on)
  ctx.fillStyle='#101316'; ctx.beginPath(); ctx.roundRect(-1*u,-3*u,11*u,5*u,2*u); ctx.fill();
  ctx.fillStyle='#8fb8c8'; ctx.fillRect(3*u,-2.2*u,3*u,1*u);
  // leopard hat (always on): brim + crown + band
  ctx.fillStyle='#c99a58'; ctx.beginPath(); ctx.ellipse(1*u,-8.5*u,13*u,2.6*u,0,0,Math.PI*2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.roundRect(-6.5*u,-17*u,14*u,9*u,[4*u,4*u,0,0]); ctx.fill(); ctx.stroke();
  ctx.fillStyle='#2a1d12'; ctx.fillRect(-6.5*u,-10.5*u,14*u,2*u);
  ctx.fillStyle='#6b4a26';
  [[-3,-14],[1.5,-15.5],[4.5,-12.8],[-1,-12],[8,-8.8],[-9,-8.6]].forEach(([a,b])=>{ctx.beginPath();ctx.arc(a*u,b*u,1.1*u,0,Math.PI*2);ctx.fill();});
  ctx.restore();
}

/* SIDE racer. Every dog gallops on the render-side gait clock (js/gait.js):
   Penny = the prototype's cut-out rig; dogs with single-pose running art =
   sprite gallop; dogs with no art = vector gallop placeholder. y is the
   racer's lane line (ground = y + 24*s). */
const SIDE_LOOK = {
  meatball:{coat:'#3d2a1d',leg:'#3d2a1d',far:'#2a1c13',ear:'#2a1c13'},
  beaux:{coat:'#6f6258',leg:'#6f6258',far:'#4a3f38',ear:'#4a3f38'},
  kira:{coat:'#4a2f22',leg:'#4a2f22',far:'#33201a',ear:'#33201a'},
  penny:{coat:'#d8a45c',leg:'#d8a45c',far:'#b0833f',ear:'#8a5a30'},
  mike:{coat:'#1c1b1e',leg:'#1c1b1e',far:'#0e0d10',ear:'#0e0d10'},
  diva:{coat:'#4a2f22',leg:'#4a2f22',far:'#33201a',ear:'#33201a'},
  noodle:{coat:'#f4f2ec',leg:'#f4f2ec',far:'#cfcac0',ear:'#c9a06a'},
  ghostbuster:{coat:'#f2efe6',leg:'#f2efe6',far:'#cfcac0',ear:'#1c1b1e',spot:'#1c1b1e'}
};
function racer(r,x,y,s){
  const k = scaleFor(r.dog.id);
  const g = gaitState(r), P = gaitPose(g);
  const ground = y + 24*s, dogW = 185*s*k, dogH = 104*s*k;   // height-normalised: feet on one road line
  ctx.save();
  ctx.globalAlpha=.28; ctx.fillStyle='#000';
  ctx.beginPath(); ctx.ellipse(x,ground,dogW*.34,7*s,0,0,Math.PI*2); ctx.fill();
  ctx.restore();
  let topY;
  const rig = RIGS[r.dog.id];
  const frames = DOG_FRAMES[r.dog.id], frame = frames && frames[0];
  if(rig){
    const S = dogH * 1.55 / (rig.front - rig.rig.back);        // match the sprite dogs' body length
    const seat = drawRigDog(rig, x, ground, S, P, r.rider);
    topY = Math.min(ground - dogH - 44*s, seat[1] - sideRiderRise(r.rider, S*0.667) - 3);
  } else if(dogCycleReady(r.dog.id)){
    const RS = spriteFit(r.dog.id, {naturalWidth: 2, naturalHeight: 1}, dogH).rs;
    const seat = drawDogCycle(r.dog.id, x, ground, dogH, g.phase, P);
    drawSideRider(r.rider, seat[0], seat[1], RS, P, seat.A);
    topY = Math.min(ground - dogH - 44*s, seat[1] - sideRiderRise(r.rider, RS) - 3);
  } else if(frame && frame.complete && frame.naturalWidth && !frame.isPlaceholder){
    const F = spriteFit(r.dog.id, frame, dogH), h = F.h, w = F.w;
    drawSpriteGallop(frame, x, ground, w, h, P);
    const seat = [x + w*F.sx, ground - h*F.sy + P.bob*(h/300)*1.6];
    drawSideRider(r.rider, seat[0], seat[1], F.rs, P);
    topY = Math.min(ground - dogH - 44*s, seat[1] - sideRiderRise(r.rider, F.rs) - 3);
  } else {
    const sc = dogW*0.9/100;
    const seat = drawVectorGallopDog(x, ground - 24*sc, sc, P, SIDE_LOOK[r.dog.id] || SIDE_LOOK.penny);
    drawSideRider(r.rider, seat[0], seat[1], dogH/555*0.667, P);
    topY = seat[1] - 50*s;
  }
  return {x, topY, ground};
}

/* UNUSED since Oct 5 (Jessie: no text over the racers). Kept for reference.
   Name tags without the pile-up: every racer gets a small numbered disc in
   its colour; full tags only for YOUR racer (★) and the leader, nudged apart
   if they would overlap. The rankings list below carries every name. */
function sideLabels(placed, leaderId){
  placed.forEach(({r,x,ground})=>{
    ctx.fillStyle=colorFor(r.i); ctx.strokeStyle='#0b0e0c'; ctx.lineWidth=1.5;
    ctx.beginPath(); ctx.arc(x-4, ground+9, 7, 0, Math.PI*2); ctx.fill(); ctx.stroke();
    ctx.fillStyle='#fff'; ctx.font='900 9px system-ui'; ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText(String(r.i+1), x-4, ground+9.5); ctx.textBaseline='alphabetic';
  });
  const tags = placed.filter(p=>p.r.entrantId===PLAYER_ID || p.r.entrantId===leaderId)
    .sort((a,b)=>(a.r.entrantId===PLAYER_ID)-(b.r.entrantId===PLAYER_ID));
  const boxes=[];
  tags.forEach(p=>{
    const you = p.r.entrantId===PLAYER_ID;
    const txt = (you?'★ ':'') + p.r.dog.name + ' / ' + (p.r.rider.short || p.r.rider.name.split(' ')[0]) + (p.r.entrantId===leaderId?' / 1st':'');
    ctx.font='800 11px system-ui';
    const tw=ctx.measureText(txt).width+12, th=17;
    let bx=p.x-tw/2, by=Math.max(4,p.topY-th);
    for(const b of boxes){ if(bx<b.x+b.w && bx+tw>b.x && by<b.y+b.h && by+th>b.y) by=b.y-th-3; }
    by=Math.max(2,by);
    boxes.push({x:bx,y:by,w:tw,h:th});
    ctx.fillStyle= you ? '#1d3626ee' : '#0d1711dd'; ctx.strokeStyle= you ? '#8abd39' : '#ffffff40'; ctx.lineWidth=1.5;
    ctx.beginPath(); ctx.roundRect(bx,by,tw,th,6); ctx.fill(); ctx.stroke();
    ctx.fillStyle= you ? '#d8f5a8' : '#fff'; ctx.textAlign='center'; ctx.fillText(txt,p.x,by+12.5);
  });
}

function topRacer(r,x,y){
  const top = DOG_TOPS[r.dog.id];
  if(top && top.complete && top.naturalWidth && !top.isPlaceholder){
    const k = scaleFor(r.dog.id);
    const tw = 34*k, th = tw*(top.naturalHeight/top.naturalWidth);
    ctx.save(); ctx.translate(x,y);
    ctx.globalAlpha=.30; ctx.fillStyle='#000';
    ctx.beginPath(); ctx.ellipse(0,th*.28,tw*.42,th*.15,0,0,Math.PI*2); ctx.fill();
    ctx.globalAlpha=1;
    ctx.drawImage(top,-tw/2,-th*.52,tw,th);
    ctx.restore(); return;
  }
  const k = scaleFor(r.dog.id);
  ctx.save(); ctx.translate(x,y); ctx.scale(.86*k,.86*k);
  ctx.fillStyle=colorFor(r.i); ctx.strokeStyle='#090b0a'; ctx.lineWidth=2;
  ctx.beginPath(); ctx.ellipse(0,0,13,20,0,0,Math.PI*2); ctx.fill(); ctx.stroke();
  ctx.fillStyle='#f0e3c8';
  ctx.beginPath(); ctx.arc(0,-3,6,0,Math.PI*2); ctx.fill(); ctx.stroke();
  ctx.restore();
}

/* SIDE camera: the leader sits ~80% across; the view widens as the field
   spreads so the whole pack stays readable, dog size stays fixed. 8 lanes
   stacked in depth and drawn back → front. Road dashes + forest parallax
   scroll with the camera so motion reads as running, not sliding. */
/* side-edge v1 (Oct 24 2026): code-drawn foliage fringe that spills a little
   past the jungle/rock seam so the track does not look pasted on. Deterministic
   per-blade shapes, scrolls with the far parallax, drawn before racers. */
function sideFringe(w, roadTop, off, sS){
  const dip = clamp(10*sS+6, 8, 16);               // how far leaves hang onto the rock
  // soft shadow the foliage casts onto the rock
  let g=ctx.createLinearGradient(0,roadTop-2,0,roadTop+dip+10);
  g.addColorStop(0,'rgba(12,20,8,.34)'); g.addColorStop(1,'rgba(12,20,8,0)');
  ctx.fillStyle=g; ctx.fillRect(0,roadTop-2,w,dip+12);
  const step=9, x0=-((off%step)+step)%step, base=Math.floor(off/step);
  const hash=n=>{ let x=Math.sin(n*127.1+311.7)*43758.5453; return x-Math.floor(x); };
  const cols=['#2f5a26','#3d6e2c','#4f8435','#27491f','#5d9440'];
  ctx.save();
  for(let pass=0; pass<2; pass++){
    for(let i=-2, x=x0-2*step; x<w+step*2; i++, x+=step){
      const k=base+i, r1=hash(k*2+pass*977), r2=hash(k*3+pass*131+7);
      const len=(pass? .45 : .75 + .5*r1)*dip + 4, lean=(r2-.5)*10;
      const bx=x+r2*step*.6, by=roadTop-6-r1*4, wd=4+r1*5;
      ctx.fillStyle=cols[Math.floor(r2*cols.length)]; ctx.globalAlpha=pass? .95 : .9;
      ctx.beginPath(); ctx.moveTo(bx-wd, by);
      ctx.quadraticCurveTo(bx-wd*.4+lean*.4, by+len*.7, bx+lean, by+len);
      ctx.quadraticCurveTo(bx+wd*.5+lean*.4, by+len*.6, bx+wd, by);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
}
/* CAMERA RULE (Jessie, Dec 19 2026): the camera follows the riders, not the static track.
   SIDE: the view is centred on the pack (midpoint of leader and tail), smoothed, and sized to the pack's
   spread plus room ahead and behind, so the riders stay framed mid-screen on every screen size while the
   ground, backdrops and parallax layers scroll past with the pack's progress. Render only. */
const SIDECAM = {view:null, sim:null, mid:null};
function drawSide(w,h){
  const horizon=h*.30, roadTop=h*.38;
  const sS = clamp(w/1150, .42, 1.05);
  const marginL=90*sS, marginR=150*sS;
  let camLeft = 0, view = 60;
  if(sim){
    const lead=Math.max(...sim.racers.map(r=>r.pos));
    const unfinished=sim.racers.filter(r=>!r.finished);
    const tail=Math.min(...(unfinished.length?unfinished:sim.racers).map(r=>r.pos));
    const spread=Math.max(0, lead-tail), mid=(lead+tail)/2;
    // metres across the canvas: pack spread plus a margin that grows with screen width, capped
    const target=clamp(spread*1.35 + Math.max(26, Math.min(64, w/22)), 26, 170);
    if(SIDECAM.sim!==sim || SIDECAM.view===null){ SIDECAM.sim=sim; SIDECAM.view=target; SIDECAM.mid=mid; }
    SIDECAM.view += (target-SIDECAM.view)*0.06;
    SIDECAM.mid += (mid-SIDECAM.mid)*0.12;
    view=SIDECAM.view;
    // the usable band sits between the left margin and the right margin (sprites extend past their x)
    const ppm=(w-marginL-marginR)/view;
    const centreX=(marginL + (w-marginR))/2;
    camLeft=SIDECAM.mid - (centreX-marginL)/ppm;
  }
  const pxPerM=(w-marginL-marginR)/view;
  const X = m => marginL+(m-camLeft)*pxPerM;
  // background scroll: accumulate camera motion in screen px (no jump when the view zooms)
  if(BGSCROLL.sim!==sim){ BGSCROLL.sim=sim; BGSCROLL.cam=camLeft; BGSCROLL.off=0; }
  BGSCROLL.off += (camLeft-BGSCROLL.cam)*pxPerM; BGSCROLL.cam=camLeft;
  const scr = BGSCROLL.off;
  // far layer: jungle backdrop, slow parallax; its bottom tucks under the ground strip
  if(bgOK(BG.sideFar)){
    const fh = roadTop*1.5;
    bgTile(lightCopy(BG.sideFar,'brightness(1.35) saturate(1.15) contrast(.92)'), roadTop - fh*0.86, fh, scr*0.25, w);
    skyOpen(w, 0, roadTop*.55);                    // light v2: soft sky opening only
    // soft warm haze toward the track so the backdrop sits back and racers pop
    let mist=ctx.createLinearGradient(0,horizon*.6,0,roadTop);
    mist.addColorStop(0,'rgba(255,230,180,0)'); mist.addColorStop(1,'rgba(255,230,180,.22)');
    ctx.fillStyle=mist; ctx.fillRect(0,horizon*.6,w,roadTop-horizon*.6);
  } else {
    forest(w,h,horizon,scr*0.25);
    let grass=ctx.createLinearGradient(0,horizon,0,roadTop+28);
    grass.addColorStop(0,'#2d5533'); grass.addColorStop(1,'#4d6b3e');
    ctx.fillStyle=grass; ctx.fillRect(0,horizon,w,roadTop-horizon+34);
  }
  // running surface: cracked lava rock, scrolls 1:1 with the track
  if(bgOK(BG.sideGround)){
    bgTile(lightCopy(BG.sideGround,'brightness(1.65) saturate(1.05) contrast(.92)'), roadTop, h-roadTop, scr, w);
    let sh=ctx.createLinearGradient(0,roadTop,0,h);        // calm the texture so the racers read first (light v1: lighter)
    sh.addColorStop(0,'rgba(8,10,8,.32)'); sh.addColorStop(.12,'rgba(8,10,8,.08)'); sh.addColorStop(1,'rgba(8,10,8,.12)');
    ctx.fillStyle=sh; ctx.fillRect(0,roadTop,w,h-roadTop);
  } else {
    let rg=ctx.createLinearGradient(0,roadTop,0,h);
    rg.addColorStop(0,'#222826'); rg.addColorStop(.5,'#1a1f1e'); rg.addColorStop(1,'#121615');
    ctx.fillStyle=rg; ctx.fillRect(0,roadTop,w,h-roadTop);
  }
  if(bgOK(BG.sideFar) && bgOK(BG.sideGround)){
    // soft contact shadow where the jungle meets the rock (no hard seam line)
    let cs=ctx.createLinearGradient(0,roadTop-16,0,roadTop+18);
    cs.addColorStop(0,'rgba(10,14,9,0)'); cs.addColorStop(.47,'rgba(10,14,9,.30)'); cs.addColorStop(1,'rgba(10,14,9,0)');
    ctx.fillStyle=cs; ctx.fillRect(0,roadTop-16,w,34);
  } else {
    ctx.strokeStyle='#3a4a40'; ctx.lineWidth=3;
    ctx.beginPath(); ctx.moveTo(0,roadTop); ctx.lineTo(w,roadTop); ctx.stroke();
  }
  // mid layer (art-v2 side-mid, when the track has one): plants beside the far edge of the track, medium parallax.
  // Drawn AFTER the running surface with their base a few px onto it, so the plants stand on the road's edge
  // and the road never sits on top of them (Jessie, Dec 19: otherwise the road looks raised).
  if(bgOK(BG.sideMid)){
    const mh = roadTop * 0.9;
    bgTile(lightCopy(BG.sideMid,'brightness(1.12) saturate(1.05)'), roadTop + 6 - mh*0.78, mh, scr*0.5, w);
  }
  if(typeof fxGround === 'function') fxGround('side', w, h, roadTop, scr);   // track effects: lava, wet road (js/trackfx.js)
  if(bgOK(BG.sideFar)) sideFringe(w, roadTop, scr*0.25, sS);   // side-edge v1: jungle overlaps the track's far edge
  if(typeof artSideBack === 'function'){ const XX = m => X(m); XX.inv = x => camLeft + (x - marginL) / pxPerM;
    artSideBack(w, h, roadTop, XX, pxPerM); }   // art-v2 props + finish arch (js/trackfx.js)
  if(!sim)return;
  // scrolling road dashes every 10 m (two rows) + distance boards every 100 m
  ctx.strokeStyle='#ffffff1c'; ctx.lineWidth=2;
  const m0=Math.floor((camLeft-marginL/pxPerM)/10)*10, m1=camLeft+(w/pxPerM);
  for(let m=m0;m<=m1;m+=10){
    const x=X(m); if(x<-20||x>w+20) continue;
    [roadTop+(h-roadTop)*.08, h-48].forEach(yy=>{ctx.beginPath();ctx.moveTo(x,yy);ctx.lineTo(x+Math.min(40,pxPerM*5),yy);ctx.stroke();});
  }
  ctx.fillStyle='#f4ead4'; ctx.font='800 10px system-ui'; ctx.textAlign='center';
  for(let m=Math.ceil(m0/100)*100;m<=m1;m+=100){
    if(m<=0||m>=sim.track.distance) continue;
    const x=X(m); ctx.fillStyle='#3a2a1c'; ctx.fillRect(x-1.5,horizon+4,3,roadTop-horizon-4);
    ctx.fillStyle='#f4ead4'; ctx.fillRect(x-14,horizon+2,28,13); ctx.fillStyle='#1a1f1e'; ctx.fillText(m+'m',x,horizon+12);
  }
  // finish line
  const fx=X(sim.track.distance);
  if(fx>-20 && fx<w+20){
    const sq=7;
    for(let yy=roadTop, n=0; yy<h-40; yy+=sq, n++){
      ctx.fillStyle=n%2?'#f2f4f1':'#14181a'; ctx.fillRect(fx-sq,yy,sq,sq);
      ctx.fillStyle=n%2?'#14181a':'#f2f4f1'; ctx.fillRect(fx,yy,sq,sq);
    }
    ctx.fillStyle='#c0392b'; ctx.fillRect(fx-30,horizon-22,60,16);
    ctx.fillStyle='#fff'; ctx.font='900 11px system-ui'; ctx.fillText('FINISH',fx,horizon-10);
  }
  const lead=Math.max(...sim.racers.map(r=>r.pos));
  // lanes spread over the whole road (back lane at the road's top edge) so the
  // back rows are not buried under the front rows
  const y0=roadTop+(h-roadTop)*.05, y1=h-50;
  const placed=[];
  [...sim.racers].sort((a,b)=>laneSlot(a)-laneSlot(b)).forEach(r=>{
    const lane=laneSlot(r), y=y0+(y1-y0)*lane/7;
    const s=1.05*sS*(.86+.14*lane/7);
    placed.push(racer(r,X(r.pos),y,s));
    placed[placed.length-1].r=r;
  });
  // no numbered discs / name tags over the racers (Jessie, Oct 5: too much clutter)
  if(typeof artEvents === 'function') artEvents('side', w, h, m => { const x = X(m); return (x < -300 || x > w + 300) ? null : {x, y: h - 50, s: clamp(h * 0.22, 60, 170)}; });
  // foreground plants: low, gappy strip along the bottom edge, fast parallax (in front of the track)
  if(typeof artCanopy === 'function') artCanopy(w, h, scr * 0.08);
  if(bgOK(BG.sidePlants)){
    const ph = clamp(h*0.15, 44, 120), tw = BG.sidePlants.naturalWidth*ph/BG.sidePlants.naturalHeight;
    bgTile(BG.sidePlants, h - ph*0.86, ph, scr*1.45, w, tw*0.55);   // leaf tips just brush the front lane's paws
  }
  if(typeof fxAir === 'function') fxAir('side', w, h, roadTop, placed);   // rain, splashes, embers over the racers
  // progress strip
  ctx.fillStyle='rgba(4,10,7,.75)'; ctx.fillRect(12,h-30,w-24,20);
  sim.racers.forEach((r,i)=>{
    const x=20+(r.pos/sim.track.distance)*(w-40);
    ctx.fillStyle=colorFor(i);
    ctx.beginPath(); ctx.arc(x,h-20,r.entrantId===PLAYER_ID?6:4.5,0,Math.PI*2); ctx.fill();
    if(r.entrantId===PLAYER_ID){ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke();}
  });
}

/* DEAD CODE — top-down/OVERHEAD camera. Players must never see it.
   Only reachable if a developer flips this flag in source. */
const DEBUG_TOP_CAMERA = false;

function drawTop(w,h){
  ctx.fillStyle='#163325'; ctx.fillRect(0,0,w,h);
  for(let i=0;i<140;i++){
    const x=(i*83)%w, y=(i*149)%h, rad=6+(i%6)*4;
    ctx.fillStyle=i%5===0?'#2a4f35':i%3===0?'#1e3f2c':'#183628';
    ctx.beginPath(); ctx.arc(x,y,rad,0,Math.PI*2); ctx.fill();
  }
  const rw=Math.max(150,w*.60), x0=w-rw-14;
  ctx.fillStyle='#1e2422'; ctx.fillRect(x0,0,rw,h);
  ctx.fillStyle='#3d5a40'; ctx.fillRect(x0-7,0,7,h); ctx.fillRect(x0+rw,0,7,h);
  ctx.strokeStyle='#ffffff10'; ctx.lineWidth=1;
  for(let l=1;l<8;l++){
    const lx=x0+rw*(l/8);
    ctx.beginPath(); ctx.moveTo(lx,0); ctx.lineTo(lx,h); ctx.stroke();
  }
  if(!sim)return;
  const lane=rw/8;
  sim.racers.forEach((r,i)=>{
    const p=r.pos/sim.track.distance;
    const y=h-34-p*(h-68);
    const x=x0+lane*(i+.5);
    topRacer(r,x,y);
  });
}

function rankings(){
  if(!sim)return;
  /* Finished racers first, in official finish order (exact crossing time,
     same key as sim.finishOrder), then everyone still running by distance.
     The old sort used pos only, so once racers were clamped to the line it
     fell back to entry order and disagreed with the Official Finish. */
  const order=[...sim.racers].sort((a,b)=>
    (a.finished&&b.finished) ? (a.finish-b.finish||a.i-b.i) :
    a.finished ? -1 : b.finished ? 1 :
    (b.pos-a.pos||a.i-b.i));
  $('rankings').innerHTML=order.map((r,i)=>{
    const p=Math.round(r.pos/sim.track.distance*100);
    const mood=sim.moods[r.entrantId]?.current||"";
    const you = r.entrantId===PLAYER_ID ? ' you' : '';
    return `<div class="rank${you}"><div class="pos">${i+1}</div>
      <div class="names"><strong>${r.dog.name}</strong><span><em class="rk-rider">${r.rider.name}</em>${mood?`<em class="rk-mood">${mood}</em>`:''}</span></div>
      <div class="meter"><i style="width:${p}%"></i></div></div>`;
  }).join('');
  /* race2: a rider mood shows only when it fits beside the rider name */
  $('rankings').querySelectorAll('.rk-mood').forEach(m=>{ if(m.offsetParent && m.scrollWidth>m.clientWidth+1) m.style.display='none'; });
  $('status').innerHTML=sim.done?'Finished':`<b>${Math.round(Math.max(...sim.racers.map(r=>r.pos)))}</b> / ${sim.track.distance} m`;
}

/* Responsive canvas height: 16:9 on wide screens; on narrow/phone screens
   it grows toward ~46% of the viewport so the FRONT view is never a thin
   strip. Backing store = CSS size x DPR (cap 2); transform is reset, never
   accumulated. */
function stageHeight(w){
  /* race2: the race view is a one-screen flex column; the canvas fills whatever the stage slot gives it */
  const st = canvas.parentElement;
  if(document.body.classList.contains('racing') && st && st.clientHeight > 60) return Math.round(st.clientHeight);
  let h = w*9/16;
  if(w < 700) h = Math.min(Math.max(h, innerHeight*0.44), w*1.15);
  else h = Math.min(h, Math.max(320, innerHeight*0.64));    // desktop: whole race view fits on screen
  return Math.round(h);
}

function draw(){
  const w=canvas.clientWidth, h=stageHeight(w), ratio=Math.min(devicePixelRatio||1,2);
  if(canvas.style.height!==h+'px') canvas.style.height=h+'px';
  if(canvas.width!==Math.round(w*ratio) || canvas.height!==Math.round(h*ratio)){
    canvas.width=Math.round(w*ratio); canvas.height=Math.round(h*ratio);
  }
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,w,h);
  if(camera==='top' && !DEBUG_TOP_CAMERA) camera='side';   // never show top-down to players
  if(camera==='top') drawTop(w,h);
  else if(camera==='front') drawFront(w,h);
  else drawSide(w,h);
  rankings();
}
