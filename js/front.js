/* ============================================================
   FRONT CAMERA — the default race view (SIDE still selectable).
   ------------------------------------------------------------
   Perspective port of the recovered Claude prototype
   (monkey-jockey/recovered/claude-front-camera-2026-09-08).
   Tuning = that prototype's README defaults:
     depth squash 6.0 · lead 50 m · camera height 1.1 · lane spread 1.5

   The camera rides `lead` metres ahead of the front of the field,
   looking back. Every racer is drawn from the engine's own r.pos,
   so what you see is the real race state. Render only: nothing
   here writes to sim.

   Port notes (differences from the prototype, on purpose):
   - project(distance) keeps the prototype's depth-scale formula
       k = 1 / (1 + max(0, distance - lead) * squash / 100)
     with distance = metres from the camera. The prototype's screen-y
     term, fed real camera distances, put the nearest dog highest on
     screen (depth order inverted), so y is derived from the same k
     on a ground plane: y = horizon + (nearGround - horizon) * k.
   - The prototype sized its canvas from CSS (a 150 px strip) and
     re-applied a DPR scale on every resize. Here the canvas height
     is responsive (see draw() in render.js) and the transform is
     reset with setTransform each resize, never accumulated.
   ============================================================ */
const FRONT_CAM = {squash:6.0, lead:50, camHeight:1.1, lanes:1.5};

function frontProject(distance, H){
  const drel = distance - FRONT_CAM.lead;
  const k = 1 / (1 + Math.max(0, drel) * FRONT_CAM.squash / 100);
  const horizon = H * (0.5 - 0.5 * (FRONT_CAM.camHeight - 1)) - H * 0.14;   // 1.1 → looking slightly down
  const near = H * 0.95;
  return {k, y: horizon + (near - horizon) * k, horizon};
}

/* Rider FRONT art: Gate 1 KEEPER files (checkerboard keyed), ShockBot = locked Phase 2 art. */
const RIDER_FRONT_SRC = {
  "shockbot":      "assets/riders/shockbot-front.webp",
  "nonna":         "assets/riders/nonna-front.webp",
  "ipo":           "assets/riders/ipo-front.webp",
  "erv":           "assets/riders/erv-front.webp",
  "monkey-jockey": "assets/riders/monkey-jockey-front.webp",
  "dinny":         "assets/riders/dinny-front.webp",
  "fonk":          "assets/riders/fonk-front.webp",
  "mystery-drone-pilot": "assets/riders/mystery-drone-pilot-front.webp"   // Gate 1 KEEPER (locked Sep 18), checkerboard keyed
};
/* per-rider width scale: Erv's tank+flowers FRONT (Oct 5) is a wide squat crouch (h/w 0.95 vs ~1.4),
   so he is drawn wider to keep his head the same size as the old art. Others = 1. */
/* Oct 17: tiered on VISIBLE height: how far the rider's head/hat rises above the dog's
   ear-tip line (bust top, -0.66ds), the part the eye compares in the race; the rest of the
   rider is hidden behind the dog. ShockBot 1.75 : Ipo/Erv/Nonna 1.55 : MDP 1.40 :
   MJ/Dinny/Fonk 1.15  ->  0.508 / 0.450 / 0.406 / 0.334 ds (0.29ds per tier unit). Same seat (waist at -0.31ds).
   Old (tiered on image height, small riders read too small, ShockBot dwarfed the dog):
   mj .742 fonk .78 dinny .854 mdp .93 ipo 1.011 nonna 1.048 erv 1.222 shockbot 1.075.
   Measure script: /workspace/.pwnode/front-measure.js */
const RIDER_FRONT_SCALE = { "monkey-jockey": 0.817, "fonk": 0.859, "dinny": 0.94, "mystery-drone-pilot": 0.93, "ipo": 0.88, "nonna": 1.001, "erv": 1.167, "shockbot": 0.975 };
const RIDER_FRONT = Object.fromEntries(Object.entries(RIDER_FRONT_SRC).map(([id,src])=>{
  const im = new Image(); im.src = src; return [id, im];
}));
/* Portrait images (faces.js SVG or ART.faces override) reused as heads for drawn fallbacks. */
const FACE_IMG = {};
function faceImg(kind, id){
  const key = kind + ':' + id;
  // FRONT dog heads are cut from the drawn SVG portraits (transparent, fixed 72-unit layout);
  // the real dog portraits have a square light-blue backdrop and stay in the picker/results.
  const src = kind === 'dogs' ? (DOG_FACES[id] || PLACEHOLDER_FACE) : faceFor(kind, id);
  if(!FACE_IMG[key]){ const im = new Image(); im.src = src; FACE_IMG[key] = im; }
  return FACE_IMG[key];
}
const imgOK = im => im && im.complete && im.naturalWidth > 0;

/* FRONT dog art: head-and-chest busts cut from each dog's real front-facing
   portrait (assets/faces/dogs/<id>.webp, background removed, bottom edge
   feathered) -> assets/dogs/<id>/front.webp. Source cutouts live in
   mj-fix/art-src/dogs/front-busts. Legs/back are drawn in coat colours
   sampled from the same portrait. If a bust fails to load, the old drawn
   body + SVG head fallback is used. */
const DOG_FRONT_SRC = Object.fromEntries(['beaux','diva','ghostbuster','kira','meatball','mike','noodle','penny']
  .map(id => [id, `assets/dogs/${id}/front.webp`]));
const DOG_FRONT = Object.fromEntries(Object.entries(DOG_FRONT_SRC).map(([id, src]) => {
  const im = new Image(); im.src = src; return [id, im];
}));
/* Real front legs: one foreleg per dog cut from its own gallop frame (same coat,
   markings and paw colour), rotated upright, top feathered so it melts under the
   chest. Source script: mj-fix/art-src/dogs/front-legs/legs.py. */
const DOG_FRONT_LEG = Object.fromEntries(Object.keys(DOG_FRONT_SRC).map(id => {
  const im = new Image(); im.src = `assets/dogs/${id}/front-leg.webp`; return [id, im];
}));
/* FULL-BODY front art (Oct 18): a whole running dog, head to paws, drawn instead of bust + front-leg
   overlay + chest block. Ears at the same line as the busts (-0.66 ds), paws on the ground line. */
const DOG_FRONT_FULL = Object.fromEntries(Object.entries({
  ghostbuster: 'assets/dogs/ghostbuster/front-full.webp',
  beaux: 'assets/dogs/beaux/front-full.webp',
  diva: 'assets/dogs/diva/front-full.webp',
  meatball: 'assets/dogs/meatball/front-full.webp',
  noodle: 'assets/dogs/noodle/front-full.webp',
  penny: 'assets/dogs/penny/front-full.webp',
  kira: 'assets/dogs/kira/front-full.webp',
  mike: 'assets/dogs/mike/front-full.webp'
}).map(([id, src]) => [id, Object.assign(new Image(), {src})]));
/* Front rider art is cut flat at the hips. A soft copy fades the bottom edge
   out so no straight cut shows beside the dog's head; built once per rider. */
const RIDER_FRONT_SOFT = {};
function riderFrontSoft(id, im){
  if(RIDER_FRONT_SOFT[id]) return RIDER_FRONT_SOFT[id];
  const w = im.naturalWidth, h = im.naturalHeight;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.drawImage(im, 0, 0);
  // find the real bottom of the art (last row with opaque pixels)
  const a = g.getImageData(0, 0, w, h).data; let bot = h - 1;
  outer: for(; bot > 0; bot--){ for(let x = 0; x < w; x += 2){ if(a[(bot*w + x)*4 + 3] > 40) break outer; } }
  const f = h * .20;                                   // fade the bottom 20%
  const gr = g.createLinearGradient(0, bot - f, 0, bot + 1);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.55, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = gr; g.fillRect(0, bot - f, w, f + 2);
  // round the two bottom corners off as well
  const rr = w * .18;
  g.fillStyle = '#000';
  [[0, 1], [w, -1]].forEach(([cx, dir]) => {
    const rg = g.createRadialGradient(cx, bot, 0, cx, bot, rr * 1.6);
    rg.addColorStop(0, 'rgba(0,0,0,1)'); rg.addColorStop(.6, 'rgba(0,0,0,.5)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(cx - rr*1.6, bot - rr*1.6, rr*3.2, rr*1.6 + 2);
  });
  return (RIDER_FRONT_SOFT[id] = c);
}
/* Coat palette (sampled from the portraits): back = haunches seen over the
   shoulders, leg = front legs, paw = feet. */
const DOG_FRONT_LOOK = {
  meatball:    {coat:'#3d2a1d', chest:'#3b2718', leg:'#3f2918', paw:'#33231a'},
  beaux:       {coat:'#7a6556', chest:'#e2d6c9', leg:'#8a7362', paw:'#e8e0d4', mottle:'#4a3f38'},
  kira:        {coat:'#3a281d', chest:'#2e2118', leg:'#30221a', paw:'#2a1d15'},
  penny:       {coat:'#d8a45c', chest:'#eedccb', leg:'#dca86a', paw:'#f0e2cc', collar:'#4a90d9'},
  mike:        {coat:'#1c1b1e', chest:'#e8ddd0', leg:'#1a1713', paw:'#ece4d8'},
  diva:        {coat:'#4a2f22', chest:'#2f1f16', leg:'#33231a', paw:'#2a1c14', collar:'#e8853a'},
  noodle:      {coat:'#f0ebe2', chest:'#f4f0e8', leg:'#ece6dc', paw:'#f6f2ea', collar:'#e0517d'},
  ghostbuster: {coat:'#d9d0c6', chest:'#ece4da', leg:'#e4dbd1', paw:'#f1e9df'}   // re-sampled from v2 light-freckles bust (Oct 5)
};

/* FRONT render state (Oct 23): camera spring, smoothed racer positions, rider springs. Render only. */
const FRONT_ST = {sim:null};
function frontCamState(){
  const F = FRONT_ST, t = sim.time, lead = Math.max(...sim.racers.map(r => r.pos));
  if(F.sim !== sim || t < F.t){ Object.assign(F, {sim, t, ref:lead, v:0, pos:{}, order:[], rid:{}}); }
  const dt = Math.max(0, Math.min(0.1, t - F.t)); F.t = t;
  const om = 3.5;                                          // critically damped follow
  if(dt > 0){ const a = lead - F.ref; F.v += (om*om*a - 2*om*F.v) * dt; F.ref += F.v * dt; }
  if(lead - F.ref > 12) F.ref = lead - 12;                 // never let the leader run off toward the lens
  const al = 1 - Math.exp(-dt / 0.03);
  sim.racers.forEach(r => { const q = F.pos[r.entrantId];
    F.pos[r.entrantId] = (q == null || dt === 0 && q == null) ? r.pos : q + (r.pos - q) * al; });
  return F;
}
const hash01 = s => { let h = 7; for(const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 9973; return h / 9973; };

function frontRacer(r, x, y, s, phase){
  const L = DOG_FRONT_LOOK[r.dog.id] || {coat:colorFor(r.i), chest:colorFor(r.i), leg:'#222', paw:'#333'};
  const bust = DOG_FRONT[r.dog.id];
  if(!imgOK(bust)) return frontRacerDrawn(r, x, y, s, phase, L);
  const ds = s * (DOG_SCALE[r.dog.id] || 1);
  const T = Math.PI * 2;
  const full = DOG_FRONT_FULL[r.dog.id];
  if(imgOK(full)) return frontRacerFull(r, x, y, ds, phase, full);
  const bob = Math.abs(Math.sin(phase * T)) * ds * 0.035;
  const bh = ds * .48, bw = bh * bust.naturalWidth / bust.naturalHeight;   // bust size
  const bTop = -ds * .66;                                                  // bust top (ears)
  ctx.save(); ctx.translate(x, y);
  // shadow
  ctx.globalAlpha = .30; ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.ellipse(0, 0, ds*.24, ds*.045, 0, 0, T); ctx.fill(); ctx.globalAlpha = 1;
  ctx.translate(0, -bob);
  ctx.lineWidth = Math.max(1, ds*.010); ctx.strokeStyle = '#0b0e0c';
  // back / haunches, foreshortened behind the shoulders
  // (soft-edged, no outline: the rider's faded waist sits over it)
  { const g = ctx.createRadialGradient(0, -ds*.33, 0, 0, -ds*.33, ds*.19);
    g.addColorStop(0, L.coat); g.addColorStop(.45, L.coat); g.addColorStop(1, /^#[0-9a-f]{6}$/i.test(L.coat) ? L.coat + '00' : 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.save(); ctx.translate(0, -ds*.33); ctx.scale(1, .5); ctx.translate(0, ds*.33);   // squash the circle into the old ellipse
    ctx.beginPath(); ctx.arc(0, -ds*.33, ds*.19, 0, T); ctx.fill(); ctx.restore(); }
  // rider sits on the back, behind the dog's head
  const im = RIDER_FRONT[r.rider.id];
  const rw = ds * .54 * (RIDER_FRONT_SCALE[r.rider.id] || 1) * (typeof riderScaleMul === 'function' ? riderScaleMul(r.dog.id) : 1);
  if(imgOK(im)){
    const rh = rw * im.naturalHeight / im.naturalWidth;
    ctx.drawImage(riderFrontSoft(r.rider.id, im), -rw/2, -ds*.31 - rh, rw, rh);
  } else {
    ctx.fillStyle = colorFor(r.i);
    ctx.beginPath(); ctx.roundRect(-rw*.28, -ds*.80, rw*.56, ds*.40, ds*.06); ctx.fill(); ctx.stroke();
    const fh = faceImg('riders', r.rider.id), fs = rw * .62;
    if(imgOK(fh)) ctx.drawImage(fh, -fs/2, -ds*.80 - fs*.80, fs, fs);
  }
  // full-body dog art: whole dog in front of the rider, no leg overlay / chest block / bust.
  // Same bob as the others plus a small running sway and stride squash (pivot = paws on the ground).
  // front legs: real leg art cut from the dog's own gallop frame (front-leg.webp),
  // drawn as a front-on gallop. The lead leg reaches toward the camera (lifts,
  // foreshortens, swings out a touch, reads slightly bigger), the other pushes
  // back under the chest (full length, tucks in). Right leg = art as cut (toes
  // point outward), left leg = mirrored. Falls back to the drawn posts.
  const lift = Math.sin(phase * T);
  const legIm = DOG_FRONT_LEG[r.dog.id];
  [[-1, lift], [1, -lift]].forEach(([side, l])=>{
    let lx = side * ds * .078, top = -ds * .30;
    if(imgOK(legIm)){
      lx = side * ds * .088; top = -ds * .27;
      const reach = Math.max(0, l), push = Math.max(0, -l);
      const fullH = ds * .30;                                   // top (hidden under chest) to ground
      const hgt = fullH * (1 - .34*reach - .10*push);           // foreshortening
      const wid = ds * .135 * (1 + .10*reach - .04*push);       // nearer = bigger
      const iw = wid, ih = iw * legIm.naturalHeight / legIm.naturalWidth;
      ctx.save();
      ctx.translate(lx + side*ds*.012*reach - side*ds*.008*push, top + ds*.025*reach);
      ctx.rotate(side * (.16*reach - .07*push));
      ctx.scale(side < 0 ? -1 : 1, hgt / ih);
      ctx.drawImage(legIm, -iw/2, 0, iw, ih);
      ctx.restore();
      return;
    }
    const up = Math.max(0, l) * ds * .07;
    const lw = ds * .092, len = ds * .30 - up;
    ctx.fillStyle = L.leg;
    ctx.beginPath(); ctx.roundRect(lx - lw/2, top, lw, len, [ds*.02, ds*.02, ds*.035, ds*.035]); ctx.fill(); ctx.stroke();
    ctx.fillStyle = L.paw;
    ctx.beginPath(); ctx.ellipse(lx, top + len - ds*.014, lw*.56, ds*.026, 0, 0, T); ctx.fill(); ctx.stroke();
  });
  // chest block under the bust: the bust's feathered bottom edge melts into it
  ctx.fillStyle = L.leg;
  ctx.beginPath(); ctx.roundRect(-bw*.30, -ds*.30, bw*.60, ds*.14, ds*.06); ctx.fill();
  ctx.fillStyle = L.chest;
  ctx.beginPath(); ctx.ellipse(0, -ds*.22, bw*.11, ds*.065, 0, 0, T); ctx.fill();
  // the real front-facing dog: head + chest
  ctx.drawImage(bust, -bw/2, bTop, bw, bh);
  ctx.restore();
}

/* Full-body front art with a gallop (Oct 23): per-dog amplitude, airborne lift ~6-8 %,
   landing compress ~4 % with nose-down (top squashes toward the camera), shadow that
   shrinks/fades in the air and darkens on footfall, rider on its own spring (lags, leans, counter-sways). */
function frontRacerFull(r, x, y, ds, phase, full){
  const T = Math.PI * 2, F = FRONT_ST;
  const amp = 0.85 + 0.35 * hash01(r.dog.id);              // per-dog variety
  const ph = phase + hash01(r.entrantId) * 0.5;
  const c = Math.sin(ph * T * 2);                           // 2 hops per stride cycle (rear + front pair)
  const moving = (r.speed || 0) > 0.5 && !(r.finished && sim.time - r.finish > 2.5);
  const lift = moving ? Math.max(0, c) ** 1.4 * 0.07 * amp : 0;        // airborne
  const comp = moving ? Math.max(0, -c) ** 2 * 0.04 * amp : 0;         // landing
  const sway = moving ? Math.sin(ph * T) * 0.03 * amp : 0;
  // rider spring (underdamped, lags the dog)
  const st = F.rid[r.entrantId] || (F.rid[r.entrantId] = {y:0, v:0, a:0, av:0, t:sim.time});
  const dt = Math.max(0, Math.min(0.05, sim.time - st.t)); st.t = sim.time;
  const tgt = lift - comp * 0.6;
  for(let n = 0; n < 2; n++){ const h2 = dt / 2;
    st.v += ((tgt - st.y) * 260 - st.v * 14) * h2; st.y += st.v * h2;
    st.av += ((-sway * 0.8 - st.a) * 120 - st.av * 10) * h2; st.a += st.av * h2; }
  ctx.save(); ctx.translate(x, y);
  // shadow
  const sh = 1 - lift * 4, foot = comp / 0.04;
  ctx.globalAlpha = Math.max(.08, .30 * sh + .12 * foot); ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.ellipse(0, 0, ds*.24*(.8 + .2*sh) * (1 + .1*foot), ds*.045*(.8 + .2*sh), 0, 0, T); ctx.fill();
  ctx.globalAlpha = 1;
  // rider (behind the dog): own vertical spring, lean forward on landing, counter-sway
  const im = RIDER_FRONT[r.rider.id];
  const rw = ds * .54 * (RIDER_FRONT_SCALE[r.rider.id] || 1) * (typeof riderScaleMul === 'function' ? riderScaleMul(r.dog.id) : 1);
  if(imgOK(im)){
    const rh = rw * im.naturalHeight / im.naturalWidth;
    ctx.save(); ctx.translate(-st.a * ds * 0.6, -st.y * ds - ds * .31);
    ctx.rotate(st.a); ctx.scale(1, 1 - Math.max(0, -st.y) * 1.2);    // crouch into the landing
    ctx.drawImage(riderFrontSoft(r.rider.id, im), -rw/2, -rh, rw, rh);
    ctx.restore();
  }
  // dog: lift, sway about the paws, landing squash + nose-down (top foreshortens)
  const fh = ds * .68, fw = fh * full.naturalWidth / full.naturalHeight;
  ctx.save(); ctx.translate(0, ds * .02 - lift * ds);
  ctx.rotate(sway);
  ctx.scale(1 + comp * 0.7 - lift * 0.15, 1 - comp + lift * 0.25);
  ctx.transform(1, 0, 0, 1 - comp * 0.8, 0, 0);
  if(FRONT_LEGS_OFF.has(r.dog.id) || !moving && !(r.speed > 0)) ctx.drawImage(full, -fw/2, -fh, fw, fh);
  else frontDogLegs(r, full, fw, fh, ph, moving);
  ctx.restore(); ctx.restore();
}

/* ARTICULATED LEGS (Oct 23 round 2): the full-body art is drawn as a body slab plus a warped
   leg zone (no cut: the warp ramps from 0 at the leg-zone top to full at the paws, so it is a
   smooth deformation of the same pixels -> same coat, no seams). Left/right halves follow the
   gallop's front-leg phases from gaitPose() (same legAngles/DUTY/FRONT_DELAY as SIDE): a leg in
   swing folds (paw lifts, foreshortened toward the camera, a touch bigger and splayed), a leg in
   stance is full length and tucks under the chest. A darker, smaller copy of the leg zone behind
   the body is the rear pair, driven by the rear phases. Dogs in FRONT_LEGS_OFF keep round-1 art. */
const FRONT_LEGS_OFF = new Set([]);
const FRONT_LEG_TOP = {beaux:.60, diva:.60, ghostbuster:.60, kira:.60, meatball:.58, mike:.60, noodle:.60, penny:.60};
const FRONT_DARK = {};
function frontDark(id, im){
  if(FRONT_DARK[id]) return FRONT_DARK[id];
  const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
  const g = c.getContext('2d'); g.drawImage(im, 0, 0);
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(10,8,6,.32)'; g.fillRect(0, 0, c.width, c.height);
  return (FRONT_DARK[id] = c);
}
function frontLegState(g, off){
  const a = legAngles(g.phase + off, DUTY, GAIT_A);
  return {hip: -a[0] / GAIT_A[0], fold: a[1] / GAIT_A[1], stance: a[3]};
}
function warpLegs(img, iw, ih, fw, fh, top, legs, sc, yOff, vMin = 0){
  // legs[0] = image-left half, legs[1] = image-right half
  const C = 10, B = 12, sy0 = ih * top, sH = ih - sy0, dy0 = -fh + fh * top, dH = fh - fh * top;
  const P = [];                                 // dest grid points
  for(let j = 0; j <= B; j++){
    const v = j / B, t = Math.pow(v, 1.25), row = [];
    for(let i = 0; i <= C; i++){
      const u = i / C, wl = 1 - Math.min(1, Math.max(0, (u - .40) / .20)), wsm = wl * wl * (3 - 2 * wl);
      const mix = k => legs[0][k] * wsm + legs[1][k] * (1 - wsm);
      const fold = mix('fold'), hip = mix('hip'), side = u < .5 ? -1 : 1;
      const cx = (u < .5 ? .30 : .70) * fw - fw / 2;          // leg centre of this half
      let x = (u - .5) * fw, yy = dy0 + v * dH;
      yy -= fold * .34 * dH * t * v;                           // paw lifts (foreshortened toward camera)
      x += (x - cx) * .14 * fold * t;                          // lifted paw reads bigger
      x += side * fw * .045 * hip * t;                         // reach splays out, push tucks in
      yy += hip > 0 ? -hip * .04 * dH * t : 0;
      row.push([x * sc, yy + yOff]);
    }
    P.push(row);
  }
  for(let j = Math.floor(vMin * B); j < B; j++) for(let i = 0; i < C; i++){
    // affine cell: maps the source cell onto the parallelogram (top-left, top-right, bottom-left)
    const a = P[j][i], b = P[j][i + 1], c = P[j + 1][i];
    const sw = iw / C, shh = sH / B;
    if(b[0] - a[0] <= 0 || c[1] - a[1] <= 0) continue;
    ctx.save();
    ctx.transform((b[0] - a[0]) / sw, (b[1] - a[1]) / sw, (c[0] - a[0]) / shh, (c[1] - a[1]) / shh, a[0], a[1]);
    ctx.drawImage(img, sw * i, sy0 + shh * j, sw, shh, 0, 0, sw + .8, shh + .8);
    ctx.restore();
  }
}
function frontDogLegs(r, full, fw, fh, ph, moving){
  const gg = {phase: ph};
  const iw = full.naturalWidth, ih = full.naturalHeight, top = FRONT_LEG_TOP[r.dog.id] || .6;
  const st = o => moving ? frontLegState(gg, o) : {hip:0, fold:0, stance:true};
  // rear pair (behind): darker, narrower, a bit higher (farther away)
  const rear = [st(0), st(0.07)];
  ctx.save(); ctx.globalAlpha = .75;                      // lower legs + paws only, tucked between/behind
  warpLegs(frontDark(r.dog.id, full), iw, ih, fw, fh * .90, top, rear, .66, -fh * .07, .45);
  ctx.restore();
  // body slab
  ctx.drawImage(full, 0, 0, iw, ih * top + 1, -fw/2, -fh, fw, fh * top + 1);
  // front pair
  warpLegs(full, iw, ih, fw, fh, top, [st(FRONT_DELAY), st(FRONT_DELAY + 0.18)], 1, 0);
}

/* Fallback (bust image not loaded): drawn body + SVG portrait head. */
function frontRacerDrawn(r, x, y, s, phase, L){
  const ds = s * (DOG_SCALE[r.dog.id] || 1);
  const T = Math.PI * 2;
  const bob = Math.abs(Math.sin(phase * T)) * ds * 0.035;
  ctx.save(); ctx.translate(x, y);
  ctx.globalAlpha = .30; ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.ellipse(0, 0, ds*.26, ds*.045, 0, 0, T); ctx.fill(); ctx.globalAlpha = 1;
  ctx.translate(0, -bob);
  ctx.lineWidth = Math.max(1, ds*.012); ctx.strokeStyle = '#0b0e0c';
  const lift = Math.sin(phase * T);
  [[-1, lift], [1, -lift]].forEach(([side, l])=>{
    const up = Math.max(0, l) * ds * .07;
    ctx.fillStyle = L.leg;
    ctx.beginPath(); ctx.roundRect(side*ds*.07 - ds*.042, -ds*.25, ds*.084, ds*.25 - up, ds*.035); ctx.fill(); ctx.stroke();
  });
  ctx.fillStyle = L.coat;
  ctx.beginPath(); ctx.ellipse(0, -ds*.29, ds*.165, ds*.125, 0, 0, T); ctx.fill(); ctx.stroke();
  ctx.fillStyle = L.chest;
  ctx.beginPath(); ctx.ellipse(0, -ds*.26, ds*.075, ds*.085, 0, 0, T); ctx.fill();
  const im = RIDER_FRONT[r.rider.id];
  const rw = ds * .54 * (RIDER_FRONT_SCALE[r.rider.id] || 1) * (typeof riderScaleMul === 'function' ? riderScaleMul(r.dog.id) : 1);
  if(imgOK(im)){
    const rh = rw * im.naturalHeight / im.naturalWidth;
    ctx.drawImage(im, -rw/2, -ds*.34 - rh*.93, rw, rh);
  }
  const dh = faceImg('dogs', r.dog.id), hs = ds * .30;
  if(imgOK(dh)){
    const nw = dh.naturalWidth || 72, sc = nw / 72;
    ctx.drawImage(dh, 8*sc, 0, 56*sc, 52*sc, -hs/2, -ds*.60, hs, hs * 52/56);
  }
  if(L.collar){ ctx.fillStyle = L.collar; ctx.fillRect(-ds*.075, -ds*.34, ds*.15, ds*.028); }
  ctx.restore();
}

/* FRONT road: the lava texture is laid on the ground plane row by row with a
   repeating pattern whose scale follows the same depth curve as the racers
   (horizontal ∝ k, vertical from the depth step), scrolling with the field.
   Mip chain (full / half / quarter / eighth) so far rows sample a pre-filtered copy. */
let FRONT_ROAD = null;
function frontRoadSetup(back){
  if(FRONT_ROAD || !bgOK(BG.frontRoad) || !bgOK(back)) return FRONT_ROAD;
  const im = BG.frontRoad, mips = [];
  let src = im, W = im.naturalWidth, H = im.naturalHeight;
  for(let i = 0; i < 4; i++){
    if(i){ W = Math.max(8, W >> 1); H = Math.max(4, H >> 1); }
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const cx = c.getContext('2d'); cx.imageSmoothingQuality = 'high'; cx.drawImage(src, 0, 0, W, H);
    mips.push({pat: ctx.createPattern(c, 'repeat'), f: H / im.naturalHeight}); src = c;
  }
  // haze colour = the backdrop's average colour just above its vanishing point
  const hc = document.createElement('canvas'); hc.width = hc.height = 1;
  const hx = hc.getContext('2d'), iw = back.naturalWidth, ih = back.naturalHeight;
  hx.drawImage(back, iw*.38, ih*.50, iw*.24, ih*.07, 0, 0, 1, 1);
  const [r, g, b2] = hx.getImageData(0, 0, 1, 1).data;
  return FRONT_ROAD = {mips, TW: im.naturalWidth, TH: im.naturalHeight, haze: [r, g, b2]};
}
const FRONT_ROAD_TPM = 18;          // road texture px (full res) per metre of track
const FRONT_ROAD_SX = 1.0;          // CSS px per texel across the road at k = 1 (the leader line)
const FRONT_PATH_HALF = k => 0.07 + 1.8 * k;   // half-width (× w) of the backdrop photo's slab path
/* Plants sit beside the road, never under it (Jessie, Dec 19). Each art-v2 front photo has its own path width,
   measured in the photo as half-width / image width = c × (y / image height − 0.572). The moving road texture
   is laid only inside that path (×0.85), so the photo's own path edges and roadside plants stay on top of the
   road. 0 = this photo's path is off centre, so no texture is laid on it (Kīlauea; the photo's own trail shows). */
const FRONT_PATH_ART = { punahele: {wide: 2.5, portrait: 2.8}, rainforest: {wide: 2.08, portrait: 0.95}, kilauea: {wide: 0, portrait: 0} };

function drawFront(w, h){
  // jungle backdrop + forest band + road in perspective
  const P0 = frontProject(1e6, h);
  const horizon = P0.horizon, near = h * 0.95;
  const halfRoad = k => w * (0.06 + 0.46 * k);            // racing lanes / finish line converge to the horizon
  const ref0 = sim ? frontCamState().ref : 0;          // smoothed camera ref (Oct 23)
  const cam0 = ref0 + FRONT_CAM.lead;
  const back = (w / h < 1.3) ? BG.frontPortrait : BG.frontWide;   // portrait centre crop on phones
  const RD = frontRoadSetup(back);
  /* lava road half-width at depth k (the textured road over the photo's slab path; old drawn road as fallback),
     and the half-spread of the 8 lanes: fill the road at every depth, keep each racer's sprite
     (≈ ±0.30 of its size) on the rock and inside the screen (Jessie, Oct 18: field bunched in the middle). */
  const artT = typeof trackBy !== 'undefined' && trackBy[BG_TRACK], artHome = back === BG_HOME.frontWide || back === BG_HOME.frontPortrait;
  const artPath = !artHome && artT && FRONT_PATH_ART[artT.art] ? FRONT_PATH_ART[artT.art][(w / h < 1.3) ? 'portrait' : 'wide'] : null;
  const artHalf = k => (artPath || 1.4) * back.naturalWidth / back.naturalHeight * k * (near - horizon);   // c = 0: lanes use a middle-width path
  const roadHalf = k => (bgOK(back) && RD) ? (artPath === null ? w * FRONT_PATH_HALF(k) : artHalf(k)) : halfRoad(k);
  const fBase = Math.min(h * 0.62, w * (w < 700 ? 0.44 : 0.36));
  const laneHalf = k => {
    const kk = Math.max(0.02, k), sh = 0.27 * kk * fBase;           // sprite half-width at this depth (Oct 23: wider spread)
    return Math.max(0, Math.min(roadHalf(kk) * 0.92 - sh, w / 2 - sh - 2));
  };
  if(bgOK(back) && RD){
    // backdrop: the photo's vanishing point (x .5, y .572) pinned on the camera horizon; cover the canvas
    const iw = back.naturalWidth, ih = back.naturalHeight, vx = 0.5, vy = 0.572;
    const sc = Math.max(w / (2 * Math.min(vx, 1 - vx) * iw), horizon / (vy * ih), (h - horizon) / ((1 - vy) * ih));
    ctx.drawImage(lightCopy(back, 'brightness(1.4) saturate(1.12) contrast(.9)'), w/2 - vx * iw * sc, horizon - vy * ih * sc, iw * sc, ih * sc);   // light v1
    // moving lava road laid over the photo's own path
    const hp = k => artPath === null ? w * FRONT_PATH_HALF(k) : artHalf(k) * 0.85, kMax = (h - horizon) / (near - horizon);
    ctx.save();
    ctx.beginPath(); ctx.moveTo(w/2 - hp(0), horizon); ctx.lineTo(w/2 + hp(0), horizon);
    ctx.lineTo(w/2 + hp(kMax), h); ctx.lineTo(w/2 - hp(kMax), h); ctx.closePath(); ctx.clip();
    const dOf = k => k <= 1 ? FRONT_CAM.lead + (1 / k - 1) * 100 / FRONT_CAM.squash : FRONT_CAM.lead / k;
    const kOf = y => (y - horizon) / (near - horizon);
    for(let y = Math.floor(horizon); y < h && artPath !== 0; y++){
      const k = kOf(y + 0.5);
      if(k <= 0.003) continue;
      const tpr = Math.abs(dOf(kOf(y)) - dOf(kOf(y + 1))) * FRONT_ROAD_TPM;   // texels per screen row (full res)
      const sxF = FRONT_ROAD_SX * k;                                            // CSS px per texel across
      const lvl = Math.min(RD.mips.length - 1, Math.max(0, Math.floor(Math.log2(Math.max(1, Math.max(tpr, 1 / sxF))))));
      const M = RD.mips[lvl], f = M.f;
      const v = ((cam0 - dOf(k)) * FRONT_ROAD_TPM) * f;                        // texture row (this mip)
      const sx = sxF / f;
      M.pat.setTransform(new DOMMatrix([sx, 0, 0, 1, w/2 - RD.TW * f * sx / 2, y + 0.5 - v]));
      const a = Math.min(1, k / 0.30);                                         // far end fades into the photo's own path
      ctx.globalAlpha = a * a * (3 - 2 * a);
      ctx.fillStyle = M.pat; ctx.fillRect(0, y, w, 1.6);
    }
    ctx.globalAlpha = 1;
    // haze near the horizon (hides far-row aliasing, sinks the road into the jungle) + slight calm-down
    const [hr, hg, hb] = RD.haze, hzH = (near - horizon) * 0.26;
    let hz = ctx.createLinearGradient(0, horizon, 0, horizon + hzH);
    hz.addColorStop(0, `rgba(${hr},${hg},${hb},.35)`); hz.addColorStop(1, `rgba(${hr},${hg},${hb},0)`);
    ctx.fillStyle = hz; ctx.fillRect(0, horizon, w, hzH + 1);
    ctx.fillStyle = 'rgba(255,236,200,.10)'; ctx.fillRect(0, horizon, w, h - horizon);   // light v1: sunlit trail, was a dark wash
    ctx.restore();
    skyOpen(w, 0, horizon*.62);   // light v2: soft sky opening only
  } else {
    let g = ctx.createLinearGradient(0, 0, 0, horizon);
    g.addColorStop(0, '#6d8f8a'); g.addColorStop(1, '#2a4534');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, horizon + 1);
    ctx.fillStyle = '#1e3a2a';
    for(let i = 0; i < 26; i++){
      const x = (i * 97) % (w + 40) - 20, r0 = 10 + (i % 5) * 5;
      ctx.beginPath(); ctx.arc(x, horizon - r0 * .4, r0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#2d5533'; ctx.fillRect(0, horizon, w, h - horizon);
    ctx.fillStyle = '#1d2321';
    ctx.beginPath(); ctx.moveTo(w/2 - halfRoad(0), horizon); ctx.lineTo(w/2 + halfRoad(0), horizon);
    ctx.lineTo(w/2 + halfRoad(1.08), h); ctx.lineTo(w/2 - halfRoad(1.08), h); ctx.closePath(); ctx.fill();
  }
  if(typeof fxFrontLava === 'function') fxFrontLava(w, h, cam0, roadHalf);   // Kīlauea: glowing cracks across the road
  if(typeof artFrontBack === 'function') artFrontBack(w, h, cam0, roadHalf);   // art-v2 roadside props (js/trackfx.js)
  if(!sim) return;
  const dist = sim.track.distance;
  /* Oct 23: camera ref follows the leader with a critically damped spring (no snaps on lead changes);
     render-only state, clock = sim.time so pause/replay behave. */
  const F = FRONT_ST;
  const ref = F.ref;
  const cam = ref + FRONT_CAM.lead;
  // lane dashes scroll with the field
  ctx.strokeStyle = '#ffffff22'; ctx.lineWidth = 2;
  for(let m = Math.ceil((ref - 90) / 10) * 10; m <= ref + 8; m += 10){
    const p = frontProject(cam - m, h), hw = laneHalf(p.k) * 1.15;   // dashes between the lane groups
    ctx.beginPath(); ctx.moveTo(w/2 - hw*.5, p.y); ctx.lineTo(w/2 - hw*.5, p.y - 3 - 6*p.k);
    ctx.moveTo(w/2 + hw*.5, p.y); ctx.lineTo(w/2 + hw*.5, p.y - 3 - 6*p.k); ctx.stroke();
  }
  // finish line + banner once it is inside the camera's view
  const gapF = ref - dist;                                  // <0: line still ahead of the leader
  // behind the leader: the prototype's squash curve; ahead of the leader (between
  // leader and camera) that curve diverges, so use plain 1/z against the camera
  const kF = gapF >= 0 ? 1 / (1 + gapF * FRONT_CAM.squash / 100)
                       : FRONT_CAM.lead / Math.max(1, FRONT_CAM.lead + gapF);
  if(gapF > -FRONT_CAM.lead * 0.9 && kF > 0 && kF < 2.6){
    const yF = frontProject(1e6, h).horizon + (h * 0.95 - horizon) * kF;
    const hw = Math.min(roadHalf(kF), w / 2 - 3), sq = Math.max(3, 9 * kF);   // finish spans the whole field
    for(let x = w/2 - hw, n = 0; x < w/2 + hw; x += sq, n++){
      ctx.fillStyle = n % 2 ? '#f2f4f1' : '#14181a'; ctx.fillRect(x, yF - sq, sq, sq);
      ctx.fillStyle = n % 2 ? '#14181a' : '#f2f4f1'; ctx.fillRect(x, yF, sq, sq);
    }
    if(yF < h){
      const bh = Math.max(10, 26 * kF), top = yF - h * .55 * Math.min(1.4, kF);
      ctx.fillStyle = '#e8ecea';
      ctx.fillRect(w/2 - hw - 3, top, 5, yF - top); ctx.fillRect(w/2 + hw - 2, top, 5, yF - top);
      ctx.fillStyle = '#c0392b'; ctx.fillRect(w/2 - hw, top, hw * 2, bh);
      ctx.fillStyle = '#fff'; ctx.font = `900 ${Math.round(bh * .7)}px system-ui`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('FINISH', w/2, top + bh/2);
      ctx.textBaseline = 'alphabetic';
    }
  }
  if(typeof artFrontFinish === 'function') artFrontFinish(w, h, ref, cam, roadHalf);
  // racers, far → near (item #8: visual front-to-back depth & draw order strictly match live standings)
  const base = fBase;
  const visPos = r => r.finished ? r.pos + Math.min(6, Math.max(0, (sim.time - r.finish) * 1.8)) : (F.pos[r.entrantId] ?? r.pos);
  const leadVis = Math.max(...sim.racers.map(visPos));
  const camVis = Math.max(leadVis, ref) + FRONT_CAM.lead;   // keeps #1 strictly at drel>=0 so leaders never flatten onto one line
  const rankCmp = (a, b) =>
    (a.finished && b.finished) ? (a.finish - b.finish || a.i - b.i) :
    a.finished ? -1 : b.finished ? 1 :
    (b.pos - a.pos || a.i - b.i);
  const list = sim.racers.map(r => ({r, d: camVis - visPos(r)}));
  list.sort((a, b) => rankCmp(b.r, a.r));                    // 8th drawn first (far) → 1st drawn last (closest, in front)
  F.order = list.map(o => o.r.entrantId);
  list.forEach(({r, d})=>{
    const p = frontProject(d, h);
    const s = p.k * base;
    if(s < 6) return;
    const x = w/2 + laneFrontX(r) * laneHalf(Math.min(p.k, 1.05));   // shared lane index, mirrored for the facing camera
    frontRacer(r, x, p.y, s, gaitPhase(r));
  });
  if(typeof artEvents === 'function') artEvents('front', w, h, m => {
    const d = cam - m; if(d < -1) return null;
    const p = frontProject(d, h); if(p.k < 0.06 || p.k > 1.8) return null;
    return {x: w/2, y: p.y, s: p.k * fBase};
  });
  if(typeof fxAir === 'function') fxAir('front', w, h, horizon);   // rain, splashes, embers
  if(typeof artCanopy === 'function') artCanopy(w, h, cam0 * 0.6);
  // No name/place tags over the racers (Jessie, Oct 5: too much clutter).
  // Names + live places are in the standings list under the canvas.
}

// gaitPhase()/gaitState() live in js/gait.js (shared with SIDE).
