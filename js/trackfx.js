/* Track effects (Dec 2026, Jessie: "the kilauea run needs moving lava and rainforest run needs rain").
   Drawn by code on top of whatever backdrops are loaded, so the art can be still images.
     Kīlauea Long Run  flowing lava seams in the running surface, a slow lava river at the far edge,
                       embers rising from the cracks, a warm heat glow.
     Rainforest Run    rain always (a drizzle on a sunny day, a downpour on a rainy day), wet sheen on
                       the road, splashes on the ground and under the paws.
     Any RAINY DAY     rain on every track (the weather already had its own physics, now it shows).
   Visual only: nothing here reads or changes the race state or its random numbers, so the same seed
   is still the same race. Particle counts scale with the canvas and drop with prefers-reduced-motion.
   Hooks: drawSide() and drawFront() call fxGround()/fxAir() if this file is loaded. */
const FX = { last: 0, t: 0, dt: 0, rain: [], splash: [], ember: [], w: 0, h: 0, mode: '' };
const FX_CALM = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const fxHash = n => { n = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); n ^= n >>> 13; n = Math.imul(n, 0xc2b2ae35); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };

function fxState(){
  const track = sim ? sim.track.id : (typeof selectedTrack !== 'undefined' ? selectedTrack : 'punahele');
  const wx = sim ? sim.weather.current : (typeof lastWeather !== 'undefined' ? lastWeather : 'sunny-day');
  const wet = wx === 'rainy-day';
  const rain = track === 'rainforest' ? (wet ? 1 : 0.45) : (wet ? 0.8 : 0);
  return { track, lava: track === 'kilauea', rain };
}
function fxTick(w, h){
  const now = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
  if(FX.last && now - FX.last < 0.002) return;              // both hooks of one frame share one tick
  FX.dt = FX.last ? Math.min(0.05, Math.max(0, now - FX.last)) : 0.016; FX.last = now; FX.t = now;
  if(FX.w !== w || FX.h !== h){ FX.w = w; FX.h = h; FX.rain.length = 0; }
}

/* ---------- lava: seams in the running surface (side view), pinned to the ground's own scroll ---------- */
const FX_SEAM_P = 460;                       // px of ground per seam tile
function fxSeams(w, top, bottom, scr){
  const t = FX.t, i0 = Math.floor(scr / FX_SEAM_P) - 1, i1 = Math.floor((scr + w) / FX_SEAM_P) + 1;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for(let i = i0; i <= i1; i++){
    for(let s = 0; s < 3; s++){
      const id = i * 7 + s, x0 = i * FX_SEAM_P + fxHash(id) * FX_SEAM_P - scr;
      const y0 = top + (bottom - top) * (0.12 + 0.8 * fxHash(id + 101)), len = 90 + 170 * fxHash(id + 202);
      if(x0 > w + 20 || x0 + len < -20) continue;
      const pts = [], tilt = (fxHash(id + 303) - 0.5) * 0.5; let yy = y0;
      for(let k = 0, n = 10; k <= n; k++){ yy += (fxHash(id * 13 + k) - 0.5) * 12; pts.push([x0 + len * k / n, yy + tilt * len * k / n]); }
      const path = () => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for(const p of pts) ctx.lineTo(p[0], p[1]); };
      const pulse = 0.65 + 0.35 * Math.sin(t * 1.4 + id);
      path(); ctx.setLineDash([]); ctx.lineWidth = 14; ctx.strokeStyle = `rgba(255,70,0,${0.14 * pulse})`; ctx.stroke();
      path(); ctx.lineWidth = 6; ctx.strokeStyle = `rgba(255,95,15,${0.35 * pulse})`; ctx.stroke();
      path(); ctx.lineWidth = 2.6; ctx.strokeStyle = `rgba(255,150,40,${0.7 * pulse})`; ctx.stroke();
      // bright pulses travelling along the seam: the "moving" lava
      path(); ctx.setLineDash([10 + 14 * fxHash(id + 5), 26]); ctx.lineDashOffset = -(t * (FX_CALM ? 8 : 22) + id * 9);
      ctx.lineWidth = 2.2; ctx.strokeStyle = `rgba(255,236,150,${0.9 * pulse})`; ctx.stroke();
      if(!FX_CALM && Math.random() < FX.dt * 1.6){ const p = pts[1 + (Math.random() * 5 | 0)]; fxEmber(p[0], p[1]); }
    }
  }
  ctx.restore();
}
/* a lava river along the far edge of the running surface, slower parallax than the track */
function fxRiver(w, y, th, scr){
  const t = FX.t, off = scr * 0.6 + t * (FX_CALM ? 6 : 18);
  ctx.save();
  let crust = ctx.createLinearGradient(0, y - th, 0, y + th);          // dark crust banks the lava sits in
  crust.addColorStop(0, 'rgba(20,10,6,0)'); crust.addColorStop(.5, 'rgba(20,10,6,.55)'); crust.addColorStop(1, 'rgba(20,10,6,0)');
  ctx.fillStyle = crust; ctx.fillRect(0, y - th * 1.3, w, th * 2.6);
  ctx.globalCompositeOperation = 'lighter';
  let g = ctx.createLinearGradient(0, y - th, 0, y + th);
  g.addColorStop(0, 'rgba(255,70,0,0)'); g.addColorStop(.5, 'rgba(255,110,20,.7)'); g.addColorStop(1, 'rgba(255,70,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, y - th, w, th * 2);
  for(let k = -1, P = 70; k * P < w + P; k++){                 // bright crust gaps drifting with the flow
    const id = Math.floor(off / P) + k, x = id * P - off + P * fxHash(id);
    const a = 0.18 + 0.3 * fxHash(id + 9), lw = 45 + 60 * fxHash(id + 3);
    ctx.fillStyle = `rgba(255,214,110,${a * (0.75 + 0.25 * Math.sin(t * 2 + id))})`;
    ctx.beginPath(); ctx.ellipse(x, y + (fxHash(id + 4) - 0.5) * th * 0.4, lw, th * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
function fxEmber(x, y){ if(FX.ember.length < 60) FX.ember.push({x, y, vx: (Math.random() - 0.5) * 14, vy: -30 - 40 * Math.random(), life: 1 + Math.random() * 1.2, age: 0}); }
function fxEmbers(){
  if(!FX.ember.length) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for(const e of FX.ember){
    e.age += FX.dt; e.x += e.vx * FX.dt + Math.sin(FX.t * 3 + e.life * 9) * 0.3; e.y += e.vy * FX.dt; e.vy *= 0.99;
    const a = Math.max(0, 1 - e.age / e.life);
    ctx.fillStyle = `rgba(255,${150 + 80 * a | 0},60,${a})`; ctx.fillRect(e.x - 1, e.y - 1, 2.2, 2.2);
  }
  ctx.restore();
  FX.ember = FX.ember.filter(e => e.age < e.life);
}
function fxHeat(w, top, h){
  const p = 0.85 + 0.15 * Math.sin(FX.t * 0.9);
  let g = ctx.createLinearGradient(0, top, 0, h);
  g.addColorStop(0, `rgba(255,90,20,${0.10 * p})`); g.addColorStop(1, 'rgba(255,90,20,0)');
  ctx.fillStyle = g; ctx.fillRect(0, top, w, h - top);
}

/* ---------- rain ---------- */
function fxRain(w, h, amt, top){
  const want = Math.round(Math.min(340, Math.max(60, w * h / 1500)) * amt * (FX_CALM ? 0.4 : 1));
  const land = z => top + (h - top) * (0.12 + 0.85 * z);    // nearer drops land lower on the road
  while(FX.rain.length < want){ const z = Math.random(); FX.rain.push({x: Math.random() * (w + 80) - 40, y: Math.random() * h, z, land: land(z)}); }
  if(FX.rain.length > want) FX.rain.length = want;
  const wind = -0.18;
  ctx.save(); ctx.lineCap = 'round';
  const B = [new Path2D(), new Path2D(), new Path2D()];         // three depth bands, one stroke each (cheap on phones)
  for(const d of FX.rain){
    const sp = (520 + 520 * d.z) * (FX_CALM ? 0.5 : 1), len = 16 + 26 * d.z;
    d.y += sp * FX.dt; d.x += sp * wind * FX.dt;
    if(d.y > d.land || d.x < -40){
      if(d.x > -40 && Math.random() < 0.4 * amt) fxSplash(d.x, d.land, 0.4 + d.z * 0.7);
      d.y = -len - Math.random() * 40; d.x = Math.random() * (w + 80) - 20; d.z = Math.random(); d.land = land(d.z);
    }
    const P = B[Math.min(2, d.z * 3 | 0)]; P.moveTo(d.x, d.y); P.lineTo(d.x - len * wind, d.y - len);
  }
  B.forEach((P, i) => { ctx.strokeStyle = `rgba(225,236,245,${0.2 + 0.15 * i})`; ctx.lineWidth = 0.8 + 0.4 * i; ctx.stroke(P); });
  ctx.restore();
  // a soft grey veil so the scene reads as wet, not just streaked
  ctx.fillStyle = `rgba(110,128,140,${0.16 * amt})`; ctx.fillRect(0, 0, w, h);
}
function fxSplash(x, y, s){ if(FX.splash.length < 90) FX.splash.push({x, y, s, age: 0}); }
function fxSplashes(){
  if(!FX.splash.length) return;
  ctx.save();
  for(const p of FX.splash){
    p.age += FX.dt; const k = p.age / 0.35, a = Math.max(0, 1 - k), r = (2 + 7 * k) * p.s;
    ctx.strokeStyle = `rgba(230,240,248,${0.75 * a})`; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.32, 0, 0, Math.PI * 2); ctx.stroke();
    if(k < 0.6){ ctx.fillStyle = `rgba(230,240,248,${0.7 * a})`;
      for(let j = -1; j <= 1; j += 2) ctx.fillRect(p.x + j * r * 0.6, p.y - 6 * p.s * Math.sin(k * Math.PI / 0.6), 1.4, 1.4); }
  }
  ctx.restore();
  FX.splash = FX.splash.filter(p => p.age < 0.35);
}
/* wet road: darker surface and soft reflection streaks that scroll with the ground */
function fxWet(w, top, h, scr, amt){
  ctx.fillStyle = `rgba(10,20,26,${0.16 * amt})`; ctx.fillRect(0, top, w, h - top);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for(let i = Math.floor(scr / 240) - 1; i * 240 - scr < w + 240; i++){
    const x = i * 240 - scr + 240 * fxHash(i + 77), y = top + (h - top) * (0.1 + 0.8 * fxHash(i + 31)), lw = 60 + 120 * fxHash(i + 13);
    let g = ctx.createLinearGradient(x - lw, 0, x + lw, 0);
    g.addColorStop(0, 'rgba(190,215,230,0)'); g.addColorStop(.5, `rgba(190,215,230,${0.10 * amt})`); g.addColorStop(1, 'rgba(190,215,230,0)');
    ctx.fillStyle = g; ctx.fillRect(x - lw, y - 2, lw * 2, 4);
  }
  ctx.restore();
}

/* ---------- hooks ---------- */
/* side view, after the running surface, before the jungle fringe and the racers */
function fxGround(view, w, h, top, scr){
  fxTick(w, h); const S = fxState();
  if(view === 'side'){
    if(S.lava){ fxHeat(w, top, h); fxRiver(w, top + 4, Math.max(8, (h - top) * 0.05), scr); fxSeams(w, top + 10, h - 52, scr); }
    if(S.rain) fxWet(w, top, h, scr, S.rain);
  }
}
/* over the racers: rain, splashes, embers. `feet` = [{x, ground}] for paw splashes (side view) */
function fxAir(view, w, h, top, feet){
  fxTick(w, h); const S = fxState();
  if(S.lava){
    if(view === 'front' && !FX_CALM && Math.random() < FX.dt * 14) fxEmber(w * (0.1 + 0.8 * Math.random()), h - Math.random() * (h - top) * 0.6);
    fxEmbers();
  }
  if(S.rain){
    if(feet && !FX_CALM) for(const f of feet) if(Math.random() < FX.dt * 5 * S.rain) fxSplash(f.x + (Math.random() - 0.5) * 20, f.ground, 0.9);
    fxSplashes(); fxRain(w, h, S.rain, top);
  }
}
/* front view lava: glowing cracks across the road at fixed track distances, in perspective */
function fxFrontLava(w, h, cam, roadHalf){
  fxTick(w, h); if(!sim || sim.track.id !== 'kilauea') return;
  const t = FX.t;
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for(let m = Math.floor((cam - 140) / 6) * 6; m <= cam - 2; m += 6){
    const id = m / 6 | 0; if(fxHash(id) < 0.45) continue;
    const p = frontProject(cam - m, h); if(p.k < 0.12) continue;
    const hw = roadHalf(p.k) * (0.4 + 0.5 * fxHash(id + 1)), cx = w / 2 + (fxHash(id + 2) - 0.5) * roadHalf(p.k);
    const pulse = 0.6 + 0.4 * Math.sin(t * 1.5 + id), lw = Math.max(0.8, 4 * p.k);
    ctx.beginPath(); ctx.moveTo(cx - hw, p.y);
    for(let j = 1; j <= 5; j++) ctx.lineTo(cx - hw + hw * 2 * j / 5, p.y + (fxHash(id * 11 + j) - 0.5) * 8 * p.k);
    ctx.lineWidth = lw * 3; ctx.strokeStyle = `rgba(255,80,10,${0.18 * pulse})`; ctx.stroke();
    ctx.lineWidth = lw; ctx.strokeStyle = `rgba(255,190,80,${0.7 * pulse})`; ctx.stroke();
  }
  ctx.restore();
}

/* ---------- art-v2 scenery + race events (Rekker, Dec 19 2026), all visual only ----------
   Muse's art-v2 props, overhead canopy, finish arch and event sprites, placed at fixed track distances and
   drawn from the camera's position, so they stream past as the camera follows the pack (camera rule).
   Placement uses its own hash, never the race RNG. Reads sim, never changes it. */
const TART = {track: '', img: {}};
/* finish-arch.webp on all 3 tracks has a checkerboard baked into the banner (not transparent), so the arches stay
   off until Muse re-exports them with a real alpha banner. Flip to true after that. */
const ART_FINISH_ARCH = false;
function tartImg(key, src){
  let im = TART.img[src];
  if(!im){ im = new Image(); im.decoding = 'async'; im.src = src; TART.img[src] = im; }
  return im;
}
function tartTrack(){ const t = sim ? sim.track : null; return t && t.art ? t.art : 'punahele'; }
function tartTrackImg(name){ const a = tartTrack(); return tartImg(a + '/' + name, 'assets/art-v2/' + a + '/' + name); }
const tartFxImg = name => tartImg('fx/' + name, 'assets/art-v2/fx/' + name);
const tartOK = im => !!(im && im.complete && im.naturalWidth);
function tartDraw(im, cx, baseY, hgt, alpha=1, flip=false){
  if(!tartOK(im) || hgt < 2 || alpha <= 0.01) return;
  const wdt = hgt * im.naturalWidth / im.naturalHeight;
  ctx.save(); ctx.globalAlpha = Math.min(1, alpha);
  if(flip){ ctx.translate(cx, 0); ctx.scale(-1, 1); cx = 0; }
  ctx.drawImage(im, cx - wdt / 2, baseY - hgt, wdt, hgt);
  ctx.restore();
}
const tartPad = n => String(n).padStart(2, '0');

/* SIDE: tall props stand behind the track (just past its far edge), scrolling with the ground;
   the finish arch spans the finish line. Drawn before the racers. */
function artSideBack(w, h, roadTop, X, ppm){
  if(!sim) return;
  const m0 = X.inv(0) - 30, m1 = X.inv(w) + 30;
  const list = [];
  for(let m = Math.floor(m0 / 22) * 22; m <= m1; m += 22){
    if(m < 15 || m > sim.track.distance - 15) continue;
    const id = Math.round(m / 22), r = fxHash(id * 3 + 17);
    if(r < 0.2) continue;
    list.push({m: m + (fxHash(id + 41) - 0.5) * 10, tall: fxHash(id + 7) > 0.4, n: 1 + Math.floor(fxHash(id + 9) * 8), flip: fxHash(id + 5) > 0.5});
  }
  for(const p of list){
    const x = X(p.m); if(x < -200 || x > w + 200) continue;
    if(p.tall) tartDraw(tartTrackImg('prop-tall-' + tartPad(p.n) + '.webp'), x, roadTop + 6, h * 0.2, 0.96, p.flip);
    else tartDraw(tartTrackImg('prop-low-' + tartPad(p.n) + '.webp'), x, roadTop + 4, h * 0.1, 0.96, p.flip);
  }
  const fx = X(sim.track.distance), arch = ART_FINISH_ARCH ? tartTrackImg('finish-arch.webp') : null;
  if(fx > -w && fx < w * 2 && tartOK(arch)){
    const ah = (h - roadTop) * 1.05, aw = ah * arch.naturalWidth / arch.naturalHeight;
    ctx.drawImage(arch, fx - aw / 2, roadTop - ah * 0.62, aw, ah);
  }
}

/* FRONT: tall props on the shoulders either side of the road, low props nearer the road edge, placed at
   fixed distances; drawn far to near, before the racers, clipped to nothing. */
function artFrontBack(w, h, cam, roadHalf){
  if(!sim) return;
  const list = [];
  for(let m = Math.floor((cam - 120) / 14) * 14; m <= cam + 4; m += 14){
    if(m < 15 || m > sim.track.distance - 15) continue;
    const id = Math.round(m / 14);
    for(const side of [-1, 1]){
      const k2 = id * 2 + (side > 0 ? 1 : 0);
      if(fxHash(k2 * 5 + 3) < 0.22) continue;
      list.push({m: m + (fxHash(k2 + 61) - 0.5) * 6, side, tall: fxHash(k2 + 13) > 0.45, n: 1 + Math.floor(fxHash(k2 + 23) * 8)});
    }
  }
  list.sort((a, b) => a.m - b.m);
  for(const p of list){
    const d = cam - p.m; if(d < -2) continue;
    const pr = frontProject(d, h), k = pr.k; if(k < 0.05 || k > 1.6) continue;
    const x = w / 2 + p.side * w * (p.tall ? 0.47 : 0.42) * (0.55 + 0.45 * Math.min(k, 1.2));
    const hgt = (p.tall ? 0.42 : 0.2) * h * k;
    tartDraw(tartTrackImg((p.tall ? 'prop-tall-' : 'prop-low-') + tartPad(p.n) + '.webp'), x, pr.y + 2 * k, hgt, Math.min(1, k * 3), p.side > 0);
  }
}
/* FRONT finish arch, drawn with the finish line (behind the racers coming toward the camera) */
function artFrontFinish(w, h, ref, cam, roadHalf){
  if(!sim) return;
  const dist = sim.track.distance, gapF = ref - dist, arch = ART_FINISH_ARCH ? tartTrackImg('finish-arch.webp') : null;
  if(!tartOK(arch) || gapF <= -FRONT_CAM.lead * 0.9) return;
  const kF = gapF >= 0 ? 1 / (1 + gapF * FRONT_CAM.squash / 100) : FRONT_CAM.lead / Math.max(1, FRONT_CAM.lead + gapF);
  if(!(kF > 0 && kF < 2.6)) return;
  const P0 = frontProject(1e6, h), yF = P0.horizon + (h * 0.95 - P0.horizon) * kF;
  const aw = Math.min(roadHalf(kF), w / 2) * 2.35, ah = aw * arch.naturalHeight / arch.naturalWidth;
  ctx.drawImage(arch, w / 2 - aw / 2, yF - ah * 0.8, aw, ah);
}
/* overhead canopy in the top corners, both views: drifts slightly with the camera (near layer) */
function artCanopy(w, h, drift){
  const L = tartTrackImg('canopy-left.webp'), Rr = tartTrackImg('canopy-right.webp');
  const ch = Math.min(h * 0.34, w * 0.26), dx = ((drift % 40) + 40) % 40 * 0.25;
  if(tartOK(L)){ const cw = ch * L.naturalWidth / L.naturalHeight; ctx.save(); ctx.globalAlpha = 0.92; ctx.drawImage(L, -cw * 0.08 - dx, -ch * 0.06, cw, ch); ctx.restore(); }
  if(tartOK(Rr)){ const cw = ch * Rr.naturalWidth / Rr.naturalHeight; ctx.save(); ctx.globalAlpha = 0.92; ctx.drawImage(Rr, w - cw * 0.92 + dx, -ch * 0.06, cw, ch); ctx.restore(); }
}

/* race events as sprites: birds, wild pig, puddle, falling branch, mist. Each active event is drawn at its
   course position; puddles stay on the road after they trigger. Reads sim only. */
function artEvents(view, w, h, proj){
  if(!sim || !sim.events) return;
  const t = sim.time;
  for(const e of sim.events){
    const puddle = e.defId === 'puddle';
    if(!e.triggered) { if(!(puddle)) continue; }
    const live = t < e.activeUntil;
    if(!live && !puddle) continue;
    const prog = Math.max(0, Math.min(1, (t - (e.activeUntil - e.duration)) / Math.max(0.1, e.duration)));
    const fade = live ? Math.min(1, prog * 5, (1 - prog) * 5) : 1;
    const P = proj(e.coursePosition); if(!P) continue;
    const fr = 1 + (Math.floor(t * 8) % 4);
    if(e.defId === 'birds'){
      tartDraw(tartFxImg('event-birds-0' + fr + '.webp'), P.x + (prog - 0.5) * P.s * 2.2, P.y - P.s * (0.9 + prog * 1.4), P.s * 1.1, fade);
    } else if(e.defId === 'wild-pig'){
      tartDraw(tartFxImg('event-wild-pig-0' + fr + '.webp'), P.x + (prog - 0.5) * P.s * 3.2, P.y, P.s * 0.8, fade, true);
    } else if(puddle){
      tartDraw(tartFxImg('event-puddle.webp'), P.x, P.y + P.s * 0.08, P.s * 0.22, 0.85);
    } else if(e.defId === 'falling-leaf'){
      tartDraw(tartFxImg('event-branch-0' + (1 + Math.floor(prog * 2.99)) + '.webp'), P.x + P.s * 0.6, P.y - P.s * (1.2 - prog * 1.1), P.s * 0.8, fade);
    } else if(e.defId === 'mist'){
      tartDraw(tartFxImg('event-mist.webp'), P.x, P.y - P.s * 0.3, P.s * 1.1, fade * 0.7);
    }
  }
}
