/* ============================================================
   TITLE — the moving title screen (super-v3).
   Spec: 2021 concept doc "Opening screen": a monkey on a racer going so
   fast it can barely hold on, the track in the background, the logo comes
   up, track music plays. Bible §13.4: intro with audio before ENTER.
   UI-PALETTE.md: monkey face beside MONKEY JOCKEY.
   What moves: the intro video (with a slow Ken Burns drift so the screen
   still moves when a phone refuses autoplay), the logo (CSS), and a parade
   of the eight teams galloping across a scrolling road, drawn with the SAME
   SIDE gait code the race uses (js/gait.js). Render-only: it never touches
   sim, the race rng or the seed.
   ============================================================ */
const TITLE = {raf:0, last:0, t:0, g:{}, on:false};
const TITLE_TEAMS = [   // canonical eight, each rider on one dog
  ['penny','monkey-jockey'], ['ghostbuster','fonk'], ['mike','erv'], ['kira','ipo'],
  ['noodle','dinny'], ['diva','mystery-drone-pilot'], ['beaux','nonna'], ['meatball','shockbot']
];

function titleTeam(k, dogId, riderId, x, ground, s, dt){
  const g = TITLE.g[k] || (TITLE.g[k] = {phase:k*0.137, tA:0, tV:0, lag:0, dt:0, rate:0});
  g.rate = STRIDE_HZ * (STEP_RATE[dogId] || 1) * 1.08; g.dt = dt; g.phase += dt * g.rate;
  const P = gaitPose(g), rider = riderBy[riderId];
  const kk = scaleFor(dogId), dogW = 185*s*kk, dogH = 104*s*kk;
  ctx.save(); ctx.globalAlpha = .28; ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.ellipse(x, ground, dogW*.34, 7*s, 0, 0, Math.PI*2); ctx.fill(); ctx.restore();
  const rig = RIGS[dogId], frame = (DOG_FRAMES[dogId] || [])[0];
  if(rig){
    drawRigDog(rig, x, ground, dogH*1.55/(rig.front - rig.rig.back), P, rider);
  } else if(dogCycleReady(dogId)){
    const seat = drawDogCycle(dogId, x, ground, dogH, g.phase, P);
    drawSideRider(rider, seat[0], seat[1], spriteFit(dogId, {naturalWidth: 2, naturalHeight: 1}, dogH).rs, P, seat.A);
  } else if(frame && frame.complete && frame.naturalWidth && !frame.isPlaceholder){
    const F = spriteFit(dogId, frame, dogH), h = F.h, w = F.w;
    drawSpriteGallop(frame, x, ground, w, h, P);
    drawSideRider(rider, x + w*F.sx, ground - h*F.sy + P.bob*(h/300)*1.6, F.rs, P);
  } else {
    const sc = dogW*0.9/100;
    const seat = drawVectorGallopDog(x, ground - 24*sc, sc, P, SIDE_LOOK[dogId] || SIDE_LOOK.penny);
    drawSideRider(rider, seat[0], seat[1], dogH/555*0.667, P);
  }
}

/* title2 (Oct 24 2026): never flash the drawn draft dogs / plain road while the real art is still
   downloading. The parade stays blank (video + logo show) until every team's dog cycle, rider art and
   the jungle layers are loaded, then fades in. The drawn fallbacks still run if an image fails or the
   art takes longer than TITLE_ART_WAIT, so a broken file never leaves the title empty. */
const TITLE_ART_WAIT = 90000, TITLE_T0 = performance.now();
const titleImOK = im => !!(im && im.complete && im.naturalWidth);
const titleImBad = im => !!(im && im.complete && !im.naturalWidth && (im.currentSrc || im.src));
function titleArtList(){
  const L = [];
  TITLE_TEAMS.forEach(([d, r]) => {
    if(typeof DOG_CYCLE !== 'undefined' && DOG_CYCLE[d]) L.push(...DOG_CYCLE[d].im);
    else { const f = (DOG_FRAMES[d] || [])[0]; if(f) L.push(f); }
    if(typeof RIDER_SIDE !== 'undefined' && RIDER_SIDE[r]) L.push(RIDER_SIDE[r].im);
  });
  if(typeof BG !== 'undefined') L.push(BG.sideFar, BG.sideGround, BG.sidePlants);
  return L.filter(Boolean);
}
function titleArtReady(){
  if(TITLE.ready) return true;
  const L = titleArtList();
  if(L.every(titleImOK) || L.some(titleImBad) || performance.now() - TITLE_T0 > TITLE_ART_WAIT){
    TITLE.ready = true;
    const cv = $('titleParade'); if(cv) cv.classList.add('ready');
  }
  return TITLE.ready;
}

function drawTitle(dt){
  const cv = $('titleParade'); if(!cv) return;
  if(!titleArtReady()){ const c = cv.getContext('2d'); c.clearRect(0, 0, cv.width, cv.height); return; }
  const w = cv.clientWidth, h = cv.clientHeight, ratio = Math.min(devicePixelRatio||1, 2);
  if(!w || !h) return;
  if(cv.width !== Math.round(w*ratio) || cv.height !== Math.round(h*ratio)){ cv.width = Math.round(w*ratio); cv.height = Math.round(h*ratio); }
  const prev = ctx; ctx = cv.getContext('2d');
  try{
    ctx.setTransform(ratio,0,0,ratio,0,0); ctx.clearRect(0,0,w,h);
    /* tl2 (Oct 18): the race's SIDE jungle art behind the parade, same layers as the race
       (render.js BG): side-far backdrop (slow parallax), side-ground lava rock the teams run on,
       side-plants low in front (drawn after the teams). The top edge fades into the dark title. */
    const roadTop = h*.50, scroll = TITLE.t*170;            // the camera tracks the pack: world scrolls left
    const art = typeof BG !== 'undefined' && bgOK(BG.sideFar) && bgOK(BG.sideGround);
    if(art){
      const fh = roadTop*1.25;
      bgTile(BG.sideFar, roadTop - fh*0.86, fh, scroll*0.25, w, 0, ratio);
      bgTile(BG.sideGround, roadTop, h - roadTop, scroll, w, 0, ratio);
      let sh = ctx.createLinearGradient(0, roadTop, 0, h);   // calm the rock so the teams read first
      sh.addColorStop(0,'rgba(8,10,8,.18)'); sh.addColorStop(.18,'rgba(8,10,8,.08)'); sh.addColorStop(1,'rgba(8,10,8,.16)');
      ctx.fillStyle = sh; ctx.fillRect(0, roadTop, w, h - roadTop);
      let cs = ctx.createLinearGradient(0, roadTop-10, 0, roadTop+12);   // soft contact shadow, no hard seam
      cs.addColorStop(0,'rgba(10,14,9,0)'); cs.addColorStop(.45,'rgba(10,14,9,.6)'); cs.addColorStop(1,'rgba(10,14,9,0)');
      ctx.fillStyle = cs; ctx.fillRect(0, roadTop-10, w, 22);
      let fade = ctx.createLinearGradient(0, 0, 0, roadTop*0.78);       // top edge melts into the title's #0b100d
      fade.addColorStop(0,'#fff4dc00'); fade.addColorStop(1,'#fff4dc00');   /* titlebg: no dark melt, the bright scene shows through */
      ctx.fillStyle = fade; ctx.fillRect(0, 0, w, roadTop*0.78 + 1);
    } else {
      let g = ctx.createLinearGradient(0, roadTop - 18, 0, h);
      g.addColorStop(0,'#2f6b3a00'); g.addColorStop(.12,'#2f6b3acc'); g.addColorStop(.2,'#3a3f42ee'); g.addColorStop(1,'#1f2326');
      ctx.fillStyle = g; ctx.fillRect(0, roadTop - 18, w, h - roadTop + 18);
      ctx.fillStyle = '#ffffff55';
      const off = scroll % 90;
      [.66,.88].forEach(f=>{ for(let x=-off; x<w; x+=90) ctx.fillRect(x, h*f, 44, 3); });
    }
    const s = Math.max(.55, Math.min(1.1, h*.8/330));     // same team size as before the strip grew taller
    const span = w + 340*s;
    // back row first (smaller, further up the road), then the front row
    [[1,.66,.82],[0,.90,1]].forEach(([row, yf, sm])=>{
      TITLE_TEAMS.forEach((tm,k)=>{
        if(k%2 !== row) return;
        const v = (34 + ((k*37)%5)*9 + 14*Math.sin(TITLE.t*.35 + k*1.7)) * s;     // teams drift and pass each other
        const x = ((k*span/4 + TITLE.t*v) % span) - 170*s;
        titleTeam(k, tm[0], tm[1], x, h*yf, s*sm, dt);
      });
    });
    if(art && bgOK(BG.sidePlants)){                          // low foreground plants, fast parallax, gappy
      const ph = Math.max(30, h*.17), tw = BG.sidePlants.naturalWidth*ph/BG.sidePlants.naturalHeight;
      bgTile(BG.sidePlants, h - ph*0.62, ph, scroll*1.45, w, tw*0.7, ratio);
    }
  } finally { ctx = prev; }
}

function titleLoop(t){
  const dt = TITLE.last ? Math.min(.05, (t - TITLE.last)/1000) : 0; TITLE.last = t; TITLE.t += dt;
  drawTitle(dt);
  if(TITLE.on) TITLE.raf = requestAnimationFrame(titleLoop);
}
function titleStart(){
  if(TITLE.on) return;
  TITLE.on = true; TITLE.last = 0;
  if(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches){ TITLE.on = false; drawTitle(0); return; }
  TITLE.raf = requestAnimationFrame(titleLoop);
}
function titleStop(){ TITLE.on = false; cancelAnimationFrame(TITLE.raf); }
