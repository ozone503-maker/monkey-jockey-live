/* ============================================================
   GAIT — SIDE gallop cycle (render only; never writes to sim).
   ------------------------------------------------------------
   Ported from recovered/claude-side-gallop-timing-2026-09-21/
   gallop-timing.html (legAngles, pitch/bob from footfalls, spine
   flex, tail spring, rider torso lag + head level) with the
   prototype's gait values: hip 34°, knee 80°, ankle 11°,
   stance (duty) 34%, front delay 38%.

   Physics locks (recovered/side-stride-physics-notes-2026-09-21):
   1. head low and thrust forward (HEAD_LOW), spine long and flat;
   2. stance comes from the footfall bars (DUTY), not eyeballed;
   3. step frequency scales with leg length, per dog (STEP_RATE,
      the measured table: Beaux ×0.89 … Ghostbuster ×1.06).
   Animation speed follows each racer's engine speed r.speed, and
   the clock advances on sim.time, so it pauses with the race and a
   REPLAY animates identically.
   ============================================================ */
const GAIT_A = [34*Math.PI/180, 80*Math.PI/180, 11*Math.PI/180];
const DUTY = 0.34;            // stance fraction per leg (footfall bars)
const FRONT_DELAY = 0.38;     // front pair lags the rear pair by 38% of a cycle
const HEAD_LOW = 0.26;        // rad, nose down/forward at the gallop
const STEP_RATE = {beaux:0.89, meatball:0.96, kira:1.00, mike:1.00, diva:1.03, penny:1.04, noodle:1.05, ghostbuster:1.06};
const STRIDE_HZ = 3.6;        // strides/s at REF_SPEED for a ×1.00 dog
const REF_SPEED = 13.8;       // m/s ≈ Punahēle average race pace (900 m / ~65 s)

const frac = x => x - Math.floor(x);
function legAngles(p, duty, A){
  p = frac(p);
  if(p < duty){
    const t = p / duty;
    return [A[0]*(1-2*t), A[1]*0.10*Math.sin(Math.PI*t), A[2]*0.25*Math.sin(Math.PI*t), true];
  }
  const t = (p - duty) / (1 - duty);
  const ease = t < 0.5 ? 2*t*t : 1 - Math.pow(-2*t+2, 2)/2;
  const fold = Math.pow(Math.sin(Math.PI*Math.min(1, t*1.08)), 0.75);
  return [-A[0] + 2*A[0]*ease, A[1]*fold, A[2]*Math.sin(Math.PI*t)*0.8, false];
}

/* Shared lane index (Oct 23): lane 0 = far rail in SIDE (top), lane 7 = near rail (bottom).
   SIDE racers run screen-right, so the near rail is the racers' right; the FRONT camera faces
   the field, so their right appears on screen-LEFT: laneFrontX(r) = +1 far rail (right) … -1 near rail (left). */
function laneSlot(r){ return r.i; }
function laneFrontX(r){ return (laneSlot(r) - 3.5) / -3.5; }

/* Per-racer render state, keyed by entrantId, reset when a new race starts. */
const GAIT = {sim:null, st:{}};
function gaitState(r){
  if(GAIT.sim !== sim){ GAIT.sim = sim; GAIT.st = {}; }
  let g = GAIT.st[r.entrantId];
  const t = sim ? sim.time : 0;
  if(!g){ g = GAIT.st[r.entrantId] = {phase: r.i*0.137, t, tA:0, tV:0, lag:0, dt:0}; }
  const dt = Math.max(0, Math.min(0.1, t - g.t)); g.t = t; g.dt = dt;
  let rate = STRIDE_HZ * (STEP_RATE[r.dog.id] || 1) * (r.speed / REF_SPEED);
  if(r.finished && r.finish != null) rate *= Math.max(0, 1 - (t - r.finish) / 2.5);   // pull up after the line
  g.rate = rate;
  g.phase += dt * rate;
  return g;
}
function gaitPhase(r){ return gaitState(r).phase; }

/* Pose derived from the phase, as in the prototype. */
function gaitPose(g){
  const moving = g.rate > 0.3;
  /* Port correction: in the prototype the stance sweep ran +hip → -hip, which
     with canvas rotation moves the planted paw back→front, against the
     scrolling ground (a moonwalk). The hip sign is flipped so a planted paw
     travels backward under the body; knee/ankle folds are unchanged. */
  const L = p => { const a = legAngles(p, DUTY, GAIT_A); return [-a[0], a[1], a[2], a[3]]; };
  const RE = moving ? L(g.phase) : [0,0,0,true];
  const FR = moving ? L(g.phase + FRONT_DELAY) : [0,0,0,true];
  const RE2 = moving ? L(g.phase + 0.07) : RE;          // far-side legs: rotary gallop offset
  const FR2 = moving ? L(g.phase + FRONT_DELAY + 0.07) : FR;
  const air = (!RE[3] && !FR[3]) ? 1 : 0;
  const bob = moving ? (-air*13 + (RE[3]?4:0) + (FR[3]?4:0)) : 8;
  const pitch = moving ? ((FR[3]?-0.045:0) + (RE[3]?0.045:0)) : 0;
  const spine = moving ? (air ? -0.055 : 0.045) : 0;
  const dt = g.dt;
  g.lag += (pitch - g.lag) * Math.min(1, dt*7);
  const tT = -pitch*2.2 - air*0.12;
  g.tV += ((tT - g.tA)*46 - g.tV*7) * dt; g.tA += g.tV * dt;
  return {RE, FR, RE2, FR2, air, bob, pitch, spine, lag:g.lag, tail:g.tA};
}

/* ---------- rig loader ---------- */
function loadRig(rig){
  const I = {};
  const ld = src => { const im = new Image(); im.src = src; return im; };
  I.body = ld(rig.body.src);
  for(const k in rig.parts) I[k] = ld(rig.parts[k].src);
  let front = rig.body.ox + rig.body.w;
  for(const k in rig.parts){ const p = rig.parts[k]; front = Math.max(front, p.ax - p.px + p.w); }
  return {rig, I, front};
}
const RIGS = {};   // super-v8: all 8 dogs use DOG_CYCLE (Mike added Oct 17); RIG_GHOSTBUSTER / RIG_PENNY kept in rigs.js as fallbacks only
/* Sprite fit: height-normalised like before, but a very stretched gallop pose is capped at 2.3× dog height
   long (then drawn lower; Penny sample 2.91:1 → 2.3 dogH long, 0.79 dogH tall). DOG_SEAT = [x offset × w, seat height × h, rider scale ×] per sprite (default -0.04, 0.78, 1).
   Penny ×1.28 keeps her riders the exact v6 size they had on her old rig (rig S = dogH·1.55/671 vs sprite dogH/555). */
const DOG_SEAT = {   // sx/sy unused for cycle dogs (seat comes from DOG_CYCLE); rs = v6 rider scale
  penny: [0.06, 0.76, 555*1.55/671],
  beaux: [0.06, 0.76, 555*1.55/671], kira: [0.06, 0.76, 555*1.55/671], diva: [0.06, 0.76, 555*1.55/671],
  ghostbuster: [0.06, 0.76, 555*1.55/671], meatball: [0.06, 0.76, 555*1.55/671],
  mike: [0.06, 0.76, 555*1.55/671], noodle: [0.06, 0.76, 555*1.55/671]
};
/* Saddle anchors (Dec 2026, Claude Duet saddle/fri night monkey jockey saddle anchors.json):
   riderScaleMul = 1 / DOG_SCALE[id] so a rider keeps their own true size on every dog
   instead of shrinking on compact dogs (Ghostbuster, Noodle) or growing on tall dogs (Meatball, Beaux). */
const RIDER_SCALE_MUL = {
  meatball: 0.8772, beaux: 0.8772,
  kira: 1.0, penny: 1.0, mike: 1.0, diva: 1.0,
  noodle: 1.0753, ghostbuster: 1.1111
};
const riderScaleMul = id => RIDER_SCALE_MUL[id] || 1;
function spriteFit(dogId, frame, dogH){
  const asp = frame.naturalWidth / frame.naturalHeight; let h = dogH, w = h * asp;
  if(w > 2.3 * dogH){ w = 2.3 * dogH; h = w / asp; }
  const st = DOG_SEAT[dogId] || [-0.04, 0.78];
  return {w, h, sx: st[0], sy: st[1], rs: (dogH/555*0.667*(st[2] || 1)) * riderScaleMul(dogId)};
}
/* super-v8 live (Oct 5 2026, Jessie OK): Penny + the 6 v2 redos (Ghostbuster, Noodle, Beaux, Diva, Kira, Meatball), + Mike (Oct 17), on registered 4-frame SIDE gallops (Penny = Canva/live; others = Grok Bot + Beaux Canva E/G/F).
   Registration: tools/dog_cycle_art.py (withers/seat locked, planted paws on one ground). Riders at v6 scale via DOG_SEAT.rs. */
const DOG_CYCLE = {
  penny: { src: ['h', 'e', 'f', 'g'].map(k => `assets/dogs/penny/gallop-${k}.webp`), w: 932, h: 380,
           seat: [512.5, 83.7], ground: 376.3, perDogH: 394.57, seatX: 0.138, dy: [26, 0, 0, 0], bob: 0.45,
           at: [0.00, 0.25, 0.50, 0.75] },
  beaux: { src: ['h', 'e', 'f', 'g'].map(k => `assets/dogs/beaux/gallop-${k}.webp`), w: 680, h: 380,
           seat: [383.8, 69.9], ground: 376.2, perDogH: 413.12, seatX: 0.093, dy: [0, 0, 20.3, 0], bob: 0.45,
           at: [0.00, 0.25, 0.50, 0.75] },
  kira: { src: ['h', 'e', 'f', 'g'].map(k => `assets/dogs/kira/gallop-${k}.webp`), w: 564, h: 380,
           seat: [302.7, 135.9], ground: 376.9, perDogH: 324.95, seatX: 0.092, dy: [0, 0, 3.1, 0], bob: 0.45,
           at: [0.00, 0.25, 0.50, 0.75] },
  diva: { src: ['h', 'e', 'f', 'g'].map(k => `assets/dogs/diva/gallop-${k}.webp`), w: 730, h: 380,
           seat: [407.1, 91.0], ground: 375.6, perDogH: 383.72, seatX: 0.11, dy: [0, 0, 85.5, 0], bob: 0.45,
           at: [0.00, 0.25, 0.50, 0.75] },
  ghostbuster: { src: ['h', 'e', 'f', 'g'].map(k => `assets/dogs/ghostbuster/gallop-${k}.webp`), w: 779, h: 380,
           seat: [430.5, 80.3], ground: 375.8, perDogH: 398.47, seatX: 0.114, dy: [0, 0, 7.9, 0], bob: 0.45,
           at: [0.00, 0.25, 0.50, 0.75] },
  meatball: { src: ['h', 'e', 'f', 'g'].map(k => `assets/dogs/meatball/gallop-${k}.webp`), w: 890, h: 380,
           seat: [342.5, 150.4], ground: 376.4, perDogH: 304.77, seatX: 0.117, dy: [0, 0, 110.3, 0], bob: 0.45,
           dx: [0, 0, -200, 0],   // Oct 17: gallop-f was registered ~200px too far right
           at: [0.00, 0.25, 0.50, 0.75] },
  mike: { src: ['h', 'e', 'f', 'g'].map(k => `assets/dogs/mike/gallop-${k}.webp`), w: 919, h: 380,
           seat: [313.3, 109.1], ground: 367.5, perDogH: 348.44, seatX: 0.094, dy: [39, 0, 0, 0], bob: 0.45,
           dx: [-356, 0, 0, 0],   // Oct 17: gallop-h was registered ~356px too far right
           at: [0.00, 0.25, 0.50, 0.75] },
  noodle: { src: ['h', 'e', 'f', 'g'].map(k => `assets/dogs/noodle/gallop-${k}.webp`), w: 577, h: 380,
           seat: [320.3, 145.0], ground: 371.8, perDogH: 305.83, seatX: 0.107, dy: [2.5, 0, 0, 0], bob: 0.45,
           at: [0.00, 0.25, 0.50, 0.75] }
};
for(const id in DOG_CYCLE) DOG_CYCLE[id].im = DOG_CYCLE[id].src.map(src => Object.assign(new Image(), {src}));
function dogCycleReady(id){ const C = DOG_CYCLE[id]; return C && C.im.every(im => im.complete && im.naturalWidth); }
/* ANCHOR SYSTEM (Oct 16 2026). Per dog + per gallop frame (image px, keyed by frame letter):
   seat = top of back behind the shoulders, neck = top/front of the neck (where hands grip),
   back = top contour y sampled every 10px from bx0 to the neck (so the hip can slide along the back
   and always touch it). Derived from the alpha silhouette (anch/auto.py), checked visually. */
const DOG_ANCHORS = {
  beaux: {
    h: {seat: [295, 101], neck: [447, 43], bx0: 91, back: [239, 222, 196, 174, 160, 150, 138, 128, 123, 119, 116, 113, 111, 109, 108, 107, 106, 105, 104, 103, 102, 100, 98, 95, 91, 87, 82, 76, 71, 68, 65, 62, 58, 54, 49, 45]},
    e: {seat: [270, 79], neck: [436, 49], bx0: 79, back: [216, 209, 198, 180, 154, 138, 129, 114, 102, 96, 92, 90, 87, 85, 82, 81, 80, 79, 79, 79, 79, 80, 81, 82, 84, 84, 83, 80, 77, 73, 68, 65, 63, 59, 56, 52]},
    f: {seat: [219, 68], neck: [377, 68], bx0: 67, back: [164, 166, 162, 150, 138, 125, 114, 105, 92, 84, 78, 74, 72, 70, 69, 68, 68, 68, 68, 69, 70, 71, 72, 74, 75, 76, 77, 76, 74, 72, 70, 68]},
    g: {seat: [336, 62], neck: [453, 63], bx0: 220, back: [83, 78, 73, 69, 66, 63, 61, 60, 59, 59, 60, 61, 63, 65, 66, 67, 67, 66, 66, 67, 68, 68, 67, 64]},
  },
  diva: {
    h: {seat: [351, 95], neck: [519, 59], bx0: 110, back: [198, 195, 191, 187, 181, 175, 168, 161, 153, 146, 139, 133, 128, 122, 117, 113, 109, 107, 104, 103, 101, 99, 98, 96, 95, 94, 93, 92, 91, 89, 87, 85, 82, 79, 76, 72, 70, 68, 66, 65, 62]},
    e: {seat: [324, 91], neck: [505, 55], bx0: 76, back: [128, 130, 130, 130, 130, 128, 126, 123, 119, 116, 112, 109, 107, 105, 103, 102, 100, 98, 96, 94, 93, 92, 92, 91, 91, 91, 91, 91, 91, 91, 91, 91, 90, 89, 86, 82, 78, 75, 73, 71, 68, 64, 59]},
    f: {seat: [359, 97], neck: [519, 44], bx0: 125, back: [182, 181, 178, 176, 172, 167, 161, 154, 147, 138, 130, 123, 117, 113, 110, 108, 106, 105, 104, 103, 102, 101, 99, 98, 97, 95, 94, 91, 89, 85, 82, 78, 74, 70, 68, 66, 64, 61, 57, 46]},
    g: {seat: [371, 85], neck: [525, 75], bx0: 140, back: [206, 204, 202, 198, 193, 187, 180, 172, 163, 154, 141, 125, 114, 106, 100, 96, 93, 91, 89, 87, 86, 85, 85, 85, 85, 86, 87, 88, 89, 90, 90, 91, 90, 89, 90, 90, 89, 86, 78]},
  },
  ghostbuster: {
    h: {seat: [400, 77], neck: [567, 41], bx0: 174, back: [157, 157, 155, 151, 147, 142, 134, 127, 121, 115, 106, 100, 94, 90, 86, 83, 81, 79, 78, 77, 77, 76, 76, 77, 77, 77, 77, 77, 76, 72, 69, 65, 62, 60, 59, 58, 55, 50, 46, 42]},
    e: {seat: [357, 83], neck: [548, 43], bx0: 80, back: [127, 128, 128, 128, 127, 125, 123, 119, 115, 111, 106, 101, 97, 94, 91, 89, 87, 85, 84, 83, 82, 82, 83, 82, 82, 82, 82, 83, 83, 83, 83, 83, 82, 82, 80, 77, 74, 70, 65, 62, 60, 57, 55, 53, 51, 48, 46]},
    f: {seat: [408, 76], neck: [566, 52], bx0: 201, back: [141, 139, 140, 140, 135, 128, 119, 109, 102, 95, 91, 87, 82, 79, 76, 75, 74, 74, 75, 76, 76, 77, 77, 77, 78, 77, 75, 74, 70, 66, 62, 58, 57, 56, 56, 55, 54]},
    g: {seat: [404, 73], neck: [568, 66], bx0: 177, back: [245, 241, 235, 223, 210, 197, 181, 153, 131, 118, 109, 102, 95, 91, 87, 83, 80, 77, 75, 73, 72, 72, 72, 73, 74, 77, 78, 80, 80, 79, 77, 76, 76, 77, 79, 80, 80, 77, 72, 66]},
  },
  kira: {
    h: {seat: [226, 150], neck: [349, 112], bx0: 99, back: [275, 261, 246, 219, 202, 185, 176, 169, 163, 159, 156, 154, 151, 149, 148, 146, 145, 143, 141, 138, 135, 129, 124, 118, 114, 112]},
    e: {seat: [239, 134], neck: [367, 112], bx0: 67, back: [158, 160, 160, 159, 156, 153, 150, 147, 144, 141, 138, 135, 134, 134, 133, 133, 133, 134, 135, 135, 136, 137, 136, 134, 132, 129, 127, 125, 123, 118, 112]},
    f: {seat: [220, 112], neck: [359, 122], bx0: 59, back: [149, 143, 150, 156, 157, 153, 145, 137, 132, 128, 114, 114, 112, 110, 109, 110, 111, 113, 116, 119, 122, 126, 129, 131, 133, 134, 133, 130, 127, 124, 122]},
    g: {seat: [260, 127], neck: [365, 129], bx0: 154, back: [147, 141, 136, 133, 130, 128, 126, 125, 124, 125, 126, 128, 130, 132, 133, 133, 134, 136, 138, 137, 134, 130]},
  },
  meatball: {
    h: {seat: [331, 150], neck: [454, 104], bx0: 167, back: [221, 199, 186, 177, 170, 166, 162, 159, 157, 155, 154, 153, 153, 152, 151, 151, 151, 149, 145, 140, 135, 130, 126, 121, 118, 115, 110, 107, 106]},
    e: {seat: [305, 149], neck: [457, 118], bx0: 63, back: [243, 236, 238, 236, 230, 222, 215, 205, 195, 180, 169, 164, 161, 158, 155, 153, 152, 150, 150, 149, 149, 148, 148, 149, 149, 149, 150, 149, 147, 144, 141, 137, 135, 132, 129, 128, 127, 124, 121, 119]},
    f: {seat: [517, 3], neck: [657, 17], bx0: 382, back: [102, 101, 93, 83, 66, 50, 35, 22, 15, 11, 8, 5, 4, 3, 3, 4, 5, 7, 9, 11, 13, 15, 18, 19, 20, 20, 19, 19]},
    g: {seat: [346, 148], neck: [463, 130], bx0: 190, back: [169, 162, 157, 153, 150, 148, 146, 145, 144, 144, 144, 144, 145, 146, 147, 148, 148, 147, 146, 144, 143, 143, 143, 143, 140, 139, 135, 131]},
  },
  mike: {
    h: {seat: [627, 108], neck: [745, 83], bx0: 492, back: [128, 132, 134, 134, 131, 129, 126, 121, 117, 114, 112, 110, 109, 108, 108, 107, 108, 108, 108, 107, 104, 100, 96, 95, 89, 84]},
    e: {seat: [243, 117], neck: [382, 70], bx0: 59, back: [221, 212, 184, 184, 181, 175, 165, 155, 145, 138, 134, 131, 130, 128, 125, 123, 121, 119, 117, 116, 115, 114, 114, 113, 111, 108, 103, 97, 92, 87, 82, 79, 72]},
    f: {seat: [251, 109], neck: [380, 69], bx0: 94, back: [155, 163, 167, 167, 165, 159, 151, 143, 137, 131, 124, 119, 116, 113, 111, 110, 109, 108, 108, 108, 108, 108, 106, 101, 96, 93, 89, 83, 75]},
    g: {seat: [279, 104], neck: [406, 52], bx0: 100, back: [227, 222, 215, 206, 195, 184, 173, 155, 141, 131, 124, 119, 114, 111, 109, 106, 105, 104, 104, 104, 105, 106, 105, 103, 100, 98, 97, 95, 89, 81, 60]},
  },
  noodle: {
    h: {seat: [229, 152], neck: [367, 120], bx0: 70, back: [143, 149, 154, 158, 160, 162, 162, 162, 161, 160, 158, 155, 153, 152, 152, 152, 152, 152, 154, 154, 155, 155, 155, 154, 151, 146, 139, 135, 133, 127]},
    e: {seat: [225, 143], neck: [364, 122], bx0: 66, back: [121, 132, 140, 145, 149, 152, 153, 154, 154, 153, 152, 150, 147, 145, 144, 143, 144, 144, 146, 148, 150, 151, 152, 152, 151, 148, 142, 136, 134, 129]},
    f: {seat: [228, 144], neck: [364, 122], bx0: 65, back: [120, 131, 139, 145, 149, 152, 153, 154, 154, 153, 152, 150, 148, 146, 144, 144, 144, 145, 146, 148, 150, 151, 152, 152, 151, 149, 142, 137, 134, 130]},
    g: {seat: [235, 132], neck: [367, 116], bx0: 80, back: [156, 158, 159, 160, 159, 158, 156, 152, 146, 141, 137, 134, 132, 131, 131, 132, 133, 134, 136, 138, 139, 140, 140, 139, 136, 132, 130, 128, 123]},
  },
  penny: {
    h: {seat: [433, 86], neck: [656, 42], bx0: 126, back: [110, 109, 108, 106, 104, 101, 97, 94, 91, 89, 88, 87, 87, 87, 87, 87, 86, 84, 82, 82, 81, 81, 81, 81, 82, 82, 83, 83, 84, 85, 85, 86, 86, 86, 86, 86, 85, 84, 82, 80, 77, 74, 71, 68, 65, 62, 59, 57, 55, 54, 52, 51, 47, 42]},
    e: {seat: [425, 77], neck: [652, 36], bx0: 94, back: [56, 62, 68, 73, 77, 80, 81, 82, 82, 82, 80, 78, 76, 74, 72, 71, 70, 70, 71, 72, 74, 75, 75, 74, 73, 72, 72, 72, 73, 73, 74, 75, 76, 77, 78, 79, 81, 81, 82, 82, 82, 81, 80, 79, 76, 73, 70, 67, 64, 61, 58, 55, 52, 49, 47, 41]},
    f: {seat: [428, 85], neck: [653, 57], bx0: 94, back: [107, 108, 108, 108, 107, 106, 104, 102, 100, 98, 96, 94, 93, 92, 92, 93, 94, 94, 94, 93, 91, 90, 88, 88, 87, 86, 86, 85, 85, 85, 85, 85, 85, 85, 85, 85, 85, 85, 85, 84, 83, 82, 80, 78, 75, 73, 71, 68, 66, 64, 62, 61, 60, 59, 58, 58]},
    g: {seat: [446, 71], neck: [660, 99], bx0: 133, back: [186, 184, 182, 178, 174, 170, 165, 160, 156, 152, 149, 146, 144, 142, 141, 140, 138, 134, 127, 119, 110, 102, 96, 91, 86, 83, 80, 77, 75, 73, 72, 71, 71, 72, 73, 74, 76, 78, 81, 83, 86, 89, 92, 95, 97, 99, 101, 103, 104, 105, 105, 105, 101]},
  },
};
/* map frame anchors to screen space for a dog frame drawn at origin (ox, oy) with scale z */
function dogAnchorsScreen(id, letter, ox, oy, z){
  const a = DOG_ANCHORS[id] && DOG_ANCHORS[id][letter]; if(!a) return null;
  const S = p => [ox + p[0]*z, oy + p[1]*z];
  const xLo = ox + a.bx0*z, xHi = ox + (a.bx0 + (a.back.length - 1)*10)*z;
  return { seat: S(a.seat), neck: S(a.neck), xLo, xHi, z,
    back(x){ const t = Math.max(0, Math.min(a.back.length - 1, ((x - ox)/z - a.bx0)/10)), i = Math.floor(t), f = t - i;
             const y = a.back[i] + ((a.back[Math.min(i + 1, a.back.length - 1)] - a.back[i]) * f); return oy + y*z; } };
}
/* draws the cycle frame for this gait phase; returns the seat point (screen px) with .A = screen anchors */
function drawDogCycle(id, x, ground, dogH, phase, P){
  const C = DOG_CYCLE[id], p = frac(phase);
  let i = 0; for(let j = 0; j < C.at.length; j++) if(p >= C.at[j]) i = j;
  const z = dogH / C.perDogH, bob = P.bob * C.bob * (dogH / 300) * 1.6;
  const sx = x + C.seatX * dogH, gy = ground + C.dy[i] * z + bob;
  const ox = sx - C.seat[0] * z + (C.dx ? C.dx[i] : 0) * z, oy = gy - C.ground * z;   // dx: per-frame x fix (image px)
  ctx.drawImage(C.im[i], ox, oy, C.w * z, C.h * z);
  const seat = [sx, gy - (C.ground - C.seat[1]) * z];
  seat.A = dogAnchorsScreen(id, C.src[i].slice(-6, -5), ox, oy, z);
  return seat;
}
const MJ_SIDE = { R: RIG_MJ_SIDE, torso: Object.assign(new Image(), {src: RIG_MJ_SIDE.torso.src}),
                  head: Object.assign(new Image(), {src: RIG_MJ_SIDE.head.src}) };

function turn(p, pv, a){ const dx=p[0]-pv[0], dy=p[1]-pv[1], ca=Math.cos(a), sa=Math.sin(a);
  return [pv[0]+dx*ca-dy*sa, pv[1]+dx*sa+dy*ca]; }

/* Draw a rigged dog (prototype renderer) with its ground line at y and its
   length centred on x. S = rig px → screen px. Returns the seat point. */
function drawRigDog(R, x, y, S, P, rider, riderScaleMul){
  const D = R.rig, I = R.I, J = D.joints, ok = im => im && im.complete && im.naturalWidth;
  const cx = (D.back + R.front) / 2;
  const bobK = S / 0.6;
  const px = v => x + (v - cx) * S;
  const gy = y + P.bob * bobK * 0.6, py = v => gy + (v - D.ground) * S;
  function put(k, pos, ang){ const Pp = D.parts[k], im = I[k]; if(!ok(im)) return;
    ctx.save(); ctx.translate(px(pos[0]), py(pos[1])); ctx.rotate(ang);
    ctx.drawImage(im, -Pp.px*S, -Pp.py*S, Pp.w*S, Pp.h*S); ctx.restore(); }
  function leg(side, a){
    const a1=a[0], a2=a[0]+a[1], a3=a[0]+a[1]+a[2];
    const Pp=D.parts, h0=[Pp[side+'_hip'].ax, J.hip], kn=[Pp[side+'_knee'].ax, J.knee], an=[Pp[side+'_paw'].ax, J.ankle];
    const kn2=turn(kn,h0,a1), an2=turn(turn(an,h0,a1),kn2,a2-a1);
    put(side+'_hip',h0,a1); put(side+'_knee',kn2,a2); put(side+'_paw',an2,a3);
  }
  ctx.save();
  const pvx = px(D.back+330), pvy = py(D.ground-230);
  ctx.translate(pvx, pvy); ctx.rotate(P.pitch); ctx.translate(-pvx, -pvy);
  put('tail', [D.parts.tail.ax, D.parts.tail.ay], P.tail);
  leg('rear', P.RE); leg('front', P.FR);
  ctx.save();
  const svx = px(D.back+330), svy = py(D.ground-260);
  ctx.translate(svx, svy); ctx.rotate(P.spine); ctx.translate(-svx, -svy);
  if(ok(I.body)) ctx.drawImage(I.body, px(D.body.ox), py(D.body.oy), D.body.w*S, D.body.h*S);
  ctx.restore();
  // head low + thrust forward (physics lock 1), plus the prototype's level-holding counter-rotation
  const H = D.parts.head;
  put('head', [H.ax + 14, H.ay + 22], HEAD_LOW - P.pitch*0.9 - P.spine*0.6);
  // The prototype's seat left the rider hovering above the back (visible in the
  // prototype too); drop it onto the withers so the rider is actually mounted.
  const seat = [px(D.seat[0] + 20), py(D.seat[1] + 70)];
  drawSideRider(rider, seat[0], seat[1], S * (riderScaleMul || 0.667), P);
  ctx.restore();
  return seat;
}

/* SIDE rider at a seat point. Monkey Jockey uses the prototype's side rig
   (torso + head, lag + head level). Every other rider has no SIDE art:
   drawn crouched jockey + head (ShockBot drawn head, else picker portrait). */
/* Real SIDE riding art (sample: Erv, Oct 2 2026). seat = the point (image px) that sits on the
   dog's back; k = image px → rig units, sized by eye to sit like Monkey Jockey on the SIDE rigs (k 1.32). */
/* 5-level relative heights (same ratios as front.js RIDER_FRONT_SCALE). Oct 14 2026 side art:
   k = SIDE_UNIT * height / image h, so each rider's full figure is SIDE_UNIT*height rig units tall
   (Erv @1.55 keeps his previous ~752-unit size). */
const RIDER_SIDE_SCALE = {shockbot: 1.75, ipo: 1.55, erv: 1.55, nonna: 1.55, 'mystery-drone-pilot': 1.4, 'monkey-jockey': 1.15, dinny: 1.15, fonk: 1.15};
const SIDE_UNIT = 485;
/* hip = bottom of the seat/thigh contact, hands = centre of the fists (image px, checked visually) */
const RIDER_SIDE = {
  nonna: {src: 'assets/riders/nonna-side.webp', w: 367, h: 600, hip: [70, 440], hands: [320, 310]},
  dinny: {src: 'assets/riders/dinny-side.webp', w: 535, h: 600, hip: [83, 402], hands: [435, 242]},
  shockbot: {src: 'assets/riders/shockbot-side.webp', w: 369, h: 600, hip: [110, 420], hands: [330, 330]},
  ipo: {src: 'assets/riders/ipo-side.webp', w: 451, h: 600, hip: [80, 470], hands: [410, 350]}   /* Oct 18 grown-up Ipo (old: w 401, hip 90,440, hands 370,310) */,
  'mystery-drone-pilot': {src: 'assets/riders/mystery-drone-pilot-side.webp', w: 371, h: 600, hip: [90, 430], hands: [300, 280]},
  erv: {src: 'assets/riders/erv-side.webp', w: 428, h: 600, hip: [100, 420], hands: [380, 270]},
  'monkey-jockey': {src: 'assets/riders/monkey-jockey-side.webp', w: 527, h: 600, hip: [80, 395], hands: [485, 288]},
  fonk: {src: 'assets/riders/fonk-side.webp', w: 458, h: 600, hip: [121, 400], hands: [417, 303]}
};
for(const id in RIDER_SIDE) RIDER_SIDE[id].k = SIDE_UNIT * RIDER_SIDE_SCALE[id] / RIDER_SIDE[id].h;
/* how far above the seat the real SIDE rider art reaches (0 if none) — keeps name tags off his head */
function sideRiderRise(rider, RS){ const a = rider && RIDER_SIDE[rider.id]; return a && a.im.complete && a.im.naturalWidth ? a.hip[1]*RS*a.k : 0; }
for(const id in RIDER_SIDE) RIDER_SIDE[id].im = Object.assign(new Image(), {src: RIDER_SIDE[id].src});
function drawSideRider(rider, sx, sy, RS, P, A){
  const ok = im => im && im.complete && im.naturalWidth;
  if(!rider) return;
  const RSa = RIDER_SIDE[rider.id];
  if(RSa && ok(RSa.im)){
    const z = RS * RSa.k, hip = RSa.hip;
    const rx = (RSa.hands[0] - hip[0]) * z, ry = (RSa.hands[1] - hip[1]) * z;
    let hx = sx, hy = sy, ang = P.lag * 0.6;
    if(A){
      /* hip contact first: slide the hip along the back contour (never off it) to bring the hands nearest the neck */
      const lo = Math.max(A.xLo, A.seat[0] - (A.neck[0] - A.seat[0]) * 0.5), hi = Math.min(A.xHi, A.seat[0] + (A.neck[0] - A.seat[0]) * 0.35);
      let best = 1e9;
      for(let j = 0; j <= 24; j++){
        const x = lo + (hi - lo) * j / 24, y = A.back(x);
        const d = Math.hypot(x + rx - A.neck[0], y + ry - A.neck[1]) + Math.abs(x - A.seat[0]) * 0.15;
        if(d < best){ best = d; hx = x; hy = y; }
      }
      hy += 8 * z;                                            // thighs settle into the coat a touch (no hairline gap)
      /* slight lean about the hip toward the neck (hip stays planted) */
      const want = Math.atan2(A.neck[1] - hy, A.neck[0] - hx) - Math.atan2(ry, rx);
      ang = Math.max(-0.12, Math.min(0.2, want * 0.8)) + P.lag * 0.4;
    }
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(ang);
    ctx.drawImage(RSa.im, -hip[0]*z, -hip[1]*z, RSa.w*z, RSa.h*z);
    if(window.ANCHOR_DEBUG){ ctx.fillStyle = '#f0f'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, 7); ctx.fill();
      ctx.fillStyle = '#0ff'; ctx.beginPath(); ctx.arc(rx, ry, 4, 0, 7); ctx.fill(); }
    ctx.restore();
    if(A && window.ANCHOR_DEBUG && window.ANCHOR_LOG){ const c = Math.cos(ang), sn = Math.sin(ang);
      window.ANCHOR_LOG.push([rider.id, Math.hypot(hx + rx*c - ry*sn - A.neck[0], hy + rx*sn + ry*c - A.neck[1]) / A.z]); }
    if(A && window.ANCHOR_DEBUG){ for(const [p, c] of [[A.seat, '#f00'], [A.neck, '#ff0']]){ ctx.fillStyle = c; ctx.beginPath(); ctx.arc(p[0], p[1], 4, 0, 7); ctx.fill(); } }
    return;
  }
  if(rider.id === 'monkey-jockey' && ok(MJ_SIDE.torso)){
    const R = MJ_SIDE.R;
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(P.lag*1.6 + 0.36);
    ctx.drawImage(MJ_SIDE.torso, -(R.hip[0]-R.torso.ox)*RS, -(R.hip[1]-R.torso.oy)*RS, R.torso.w*RS, R.torso.h*RS);
    if(ok(MJ_SIDE.head)){
      const hx=(R.head.ax-R.hip[0])*RS, hy=(R.head.ay-R.hip[1])*RS;
      ctx.save(); ctx.translate(hx, hy); ctx.rotate(-(P.lag*1.6+0.36)*0.9);
      ctx.drawImage(MJ_SIDE.head, -R.head.px*RS, -R.head.py*RS, R.head.w*RS, R.head.h*RS); ctx.restore();
    }
    ctx.restore(); return;
  }
  // drawn placeholder jockey, sized to the same seat scale (torso ≈ 190 rig px)
  const u = RS * 11.2;             // torso ≈ 35% of dog height, head ≈ 24%
  ctx.save(); ctx.translate(sx, sy); ctx.rotate(0.55 + P.lag*1.6);
  ctx.lineWidth = Math.max(1, 1.6*u/2); ctx.strokeStyle = '#0b0e0c';
  ctx.fillStyle = riderColor(rider.id);
  ctx.beginPath(); ctx.roundRect(-6*u, -26*u, 12*u, 26*u, 5*u); ctx.fill(); ctx.stroke();          // torso
  ctx.beginPath(); ctx.moveTo(4*u, -20*u); ctx.lineTo(13*u, -10*u); ctx.stroke();                   // arm to the neck
  ctx.restore();
  const hx = sx + Math.sin(0.55)*26*u, hy = sy - Math.cos(0.55)*26*u - 6*u;
  const hc = riderHead(rider.id);
  if(ok(hc)){ const hs = 22*u; ctx.drawImage(hc, hx - hs/2, hy - hs*0.58, hs, hs); return; }   // real head cut from the locked art
  if(rider.id === 'shockbot'){ shockbotHeadSide(hx, hy, 9*u); return; }
  const f = sideFace(rider.id), fs = 18*u;
  if(ok(f)){
    ctx.save(); ctx.beginPath(); ctx.arc(hx, hy, fs/2, 0, Math.PI*2); ctx.clip();
    ctx.drawImage(f, hx - fs/2, hy - fs/2, fs, fs); ctx.restore();
    ctx.lineWidth = 1.5; ctx.strokeStyle = '#0b0e0c'; ctx.beginPath(); ctx.arc(hx, hy, fs/2, 0, Math.PI*2); ctx.stroke();
  }
}
const RIDER_COLORS = {nonna:'#7d858c', ipo:'#4a90d9', erv:'#5c7a3f', 'mystery-drone-pilot':'#2f6fd6', dinny:'#e0517d', fonk:'#8f2420', shockbot:'#4a4f55', 'monkey-jockey':'#3a7bd5'};
const riderColor = id => RIDER_COLORS[id] || '#777';
const SIDE_FACE = {};
/* transparent head cut-outs from the locked FRONT art (assets/faces/riders/<id>-head.webp) */
const RIDER_HEAD = {};
function riderHead(id){
  if(id === 'monkey-jockey') return null;            // MJ has the real side rig
  if(!(id in RIDER_HEAD)){ const im = new Image(); im.src = `assets/faces/riders/${id}-head.webp`; RIDER_HEAD[id] = im; }
  return RIDER_HEAD[id];
}
function sideFace(id){ if(!SIDE_FACE[id]){ const im = new Image(); im.src = faceFor('riders', id); SIDE_FACE[id] = im; } return SIDE_FACE[id]; }

/* Vector placeholder dog with a real gallop cycle (for dogs with no art):
   four two-segment legs driven by legAngles, bob/pitch from footfalls, head low. */
function drawVectorGallopDog(x, y, sc, P, look){
  ctx.save(); ctx.translate(x, y + P.bob*sc*0.35); ctx.scale(sc, sc); ctx.rotate(P.pitch);
  ctx.lineCap = 'round'; ctx.strokeStyle = '#0b0e0c';
  const legs = [[-20, P.RE2, true], [16, P.FR2, true], [-20, P.RE, false], [16, P.FR, false]];
  legs.forEach(([hx, a, far])=>{
    const t1 = a[0], t2 = a[0] + a[1];
    const k = [hx - 13*Math.sin(t1), 4 + 13*Math.cos(t1)];
    const f = [k[0] - 13*Math.sin(t2), k[1] + 13*Math.cos(t2)];
    ctx.strokeStyle = '#0b0e0c'; ctx.lineWidth = 7.5;
    ctx.beginPath(); ctx.moveTo(hx, 4); ctx.lineTo(k[0], k[1]); ctx.lineTo(f[0], f[1]); ctx.stroke();
    ctx.strokeStyle = far ? look.far : look.leg; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(hx, 4); ctx.lineTo(k[0], k[1]); ctx.lineTo(f[0], f[1]); ctx.stroke();
  });
  ctx.lineWidth = 2.1; ctx.strokeStyle = '#0b0e0c';
  // tail
  ctx.strokeStyle = look.coat; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-30, -4); ctx.quadraticCurveTo(-42, -10 + P.tail*20, -48, -4 + P.tail*30); ctx.stroke();
  ctx.lineWidth = 2.1; ctx.strokeStyle = '#0b0e0c';
  // long flat body
  ctx.fillStyle = look.coat;
  ctx.beginPath(); ctx.ellipse(0, -2, 33, 14, P.spine, 0, Math.PI*2); ctx.fill(); ctx.stroke();
  if(look.spot){ ctx.fillStyle = look.spot; ctx.beginPath(); ctx.ellipse(-8, -8, 7, 5, 0, 0, Math.PI*2); ctx.fill(); }
  // head low and forward
  ctx.save(); ctx.translate(30, -6); ctx.rotate(HEAD_LOW - P.pitch*0.9);
  ctx.fillStyle = look.coat;
  ctx.beginPath(); ctx.ellipse(8, 2, 11, 8, 0.15, 0, Math.PI*2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(18, 5, 7, 5, 0.2, 0, Math.PI*2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = look.ear; ctx.beginPath(); ctx.ellipse(2, -2, 4, 7, -0.5, 0, Math.PI*2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#14100e'; ctx.beginPath(); ctx.arc(24, 3.5, 2, 0, Math.PI*2); ctx.fill();
  ctx.beginPath(); ctx.arc(12, -1, 1.6, 0, Math.PI*2); ctx.fill();
  ctx.restore();
  ctx.restore();
  // seat point in world coords (mid-back)
  return [x - 2*sc, y + P.bob*sc*0.35 - 16*sc];
}

/* Sprite gallop for single-pose running art: the body rides the footfall
   bob/pitch, and the leg band (below LEG_TOP of the sprite) is drawn in thin
   strips sheared by the rear/front hip angle, so the baked legs swing
   through the cycle instead of sliding. Rear half = left, front = right. */
const LEG_TOP = 0.56;
function drawSpriteGallop(img, x, y, w, h, P){
  const iw = img.naturalWidth, ih = img.naturalHeight;
  ctx.save(); ctx.translate(x, y + P.bob*(h/300)*1.6);
  ctx.rotate(P.pitch*0.8);
  const top = -h, legY = -h + h*LEG_TOP, sTop = ih*LEG_TOP;
  ctx.drawImage(img, 0, 0, iw, sTop + 1, -w/2, top, w, h*LEG_TOP + 1);          // body + head
  const N = 10, band = h*(1-LEG_TOP), sBand = ih - sTop;
  const halves = [[0, 0.5, P.RE], [0.5, 1.0, P.FR]];
  halves.forEach(([u0, u1, a])=>{
    const sh = Math.tan(Math.max(-0.5, Math.min(0.5, a[0]*0.75)));          // swing
    const fold = a[1] * 0.10;                                                 // knee fold lifts the paw
    for(let j = 0; j < N; j++){
      const t0 = j/N, t1 = (j+1)/N, tm = (t0+t1)/2;
      const dx = -sh * band * tm * (1 + fold*tm);
      const dyLift = -fold * band * tm * tm * 0.6;
      ctx.drawImage(img, iw*u0, sTop + sBand*t0, iw*(u1-u0), sBand*(t1-t0) + 1,
                    -w/2 + w*u0 + dx, legY + band*t0 + dyLift, w*(u1-u0), band*(t1-t0) + 1);
    }
  });
  ctx.restore();
}
