/* ============================================================
   REPLAY + SHARE (Oct 3 2026). Jessie: "We need a replay. Then the user should be able to share
   his/her replay on their social media sites to get other people to play."
   - WATCH REPLAY re-runs the finished race from lastSeed + lastEntries + lastWeather (the race is
     deterministic). Speed 1× / 0.5×, SKIP, auto slow-mo on a photo finish. A replay never rolls a
     new seed and never changes lastSeed/lastEntries/lastWeather. (This build has no Kudoken
     wallet, payouts or bets, so there is nothing else a replay could touch.)
   - SHARE CLIP records a ≤20 s square clip of the replay: the race canvas is copied every frame
     onto a 1080x1080 compositor canvas (header + letterboxed race + live standings + footer, then
     an end card). 1:1 so Instagram / Facebook / WhatsApp / X feed crops do not hard-cut the media.
     Race frame is CONTAIN-fitted (letterboxed), never centre-cropped. captureStream(30) + MediaRecorder:
     MP4 where supported (Safari/iOS, newer Chromium), else WebM.
     Clip = the start (3 s) → cut to the final stretch → slow-mo finish → 3.5 s end card.
   - Share sheet: navigator.share with the video file + text + challenge URL; fallback = save video,
     X / Facebook / WhatsApp intent links, copy link. No analytics, pixels or cookies.
   - Challenge link: ?race=SEED&dog=ID&rider=ID&w=WEATHER (the race needs the team + weather too).
     Render/UI only: the race engine (js/race.js, js/systems.js) is untouched.
   ============================================================ */
/* nit1: share links follow the domain the player is on (monkeyjockey.space live); local/file test hosts fall back to it */
const SHARE_HOST = /^(localhost|127\.0\.0\.1|)$/.test(location.hostname) || location.protocol !== 'https:' ? 'monkeyjockey.space' : location.hostname;
const SHARE_BASE = 'https://' + SHARE_HOST + '/';
const REPLAY = { on:false, rec:false, speed:1, clip:null, photoT:null, shared:false, keepSeed:null };
let LAST_RACE = null;          // snapshot of the last finished race (set by showResults)

function raceKey(R){ return R ? `${R.seed}|${R.dog}|${R.rider}|${R.weather}${trackTag(R)}` : ''; }
function trackTag(R){ return R && R.track && R.track !== 'punahele' ? '|' + R.track : ''; }   // Punahēle keys and links stay as they were
function challengeURL(R){
  return `${SHARE_BASE}?race=${R.seed}&dog=${encodeURIComponent(R.dog)}&rider=${encodeURIComponent(R.rider)}&w=${encodeURIComponent(R.weather)}${R.track && R.track !== 'punahele' ? '&t=' + encodeURIComponent(R.track) : ''}`;
}
function shareText(R){
  const me = R.mine === 1 ? 'My team won!' : `My team (${R.myDog} & ${R.myRider}) finished ${ORD(R.mine)}.`;
  const at = R.track && R.track !== 'punahele' && trackBy[R.track] ? ` at ${trackBy[R.track].name}` : '';
  return `${R.winDog} & ${R.winRider} won race #${R.seed}${at} on Monkey Jockey! ${me} Can you beat it?`;
}
/* share fix (Oct 18): one set of share targets for the podium row and the sheet */
function shareLinks(R){
  const url = challengeURL(R), text = shareText(R), enc = encodeURIComponent;
  return { url, text,
    x:   `https://twitter.com/intent/tweet?text=${enc(text)}&url=${enc(url)}`,
    fb:  `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`,
    wa:  `https://wa.me/?text=${enc(text + ' ' + url)}`,
    sms: `sms:?&body=${enc(text + ' ' + url)}` };
}
function canShareFiles(files){
  if(!navigator.share || !navigator.canShare) return false;
  try{ return navigator.canShare({files}); }catch(e){ return false; }
}
/* race card image (the clip's end card as a PNG): what native share sends when there is no video */
const SHIMG = { key:'', file:null, url:'', busy:null };
function makeShareImage(){
  const R = LAST_RACE; if(!R) return Promise.resolve(null);
  const key = raceKey(R);
  if(SHIMG.key === key && SHIMG.file) return Promise.resolve(SHIMG.file);
  if(SHIMG.busy && SHIMG.busy.key === key) return SHIMG.busy.p;
  const faces = R.podium.flatMap(p => [img(faceFor('dogs', p.dog)), img(faceFor('riders', p.rider))]);
  const ready = Promise.race([
    Promise.all(faces.map(i => i.complete ? 0 : new Promise(ok => { i.addEventListener('load', ok, {once:true}); i.addEventListener('error', ok, {once:true}); }))),
    new Promise(ok => setTimeout(ok, 2500)) ]);
  const p = ready.then(() => new Promise(done => {
    try{
      const cv = Object.assign(document.createElement('canvas'), {width:CLIP_W, height:CLIP_H});
      endCard(cv.getContext('2d'), CLIP_W, CLIP_H, R, 1, false);
      cv.toBlob(b => {
        if(!b || raceKey(LAST_RACE) !== key){ done(null); return; }
        if(SHIMG.url) URL.revokeObjectURL(SHIMG.url);
        SHIMG.key = key; SHIMG.file = new File([b], `monkey-jockey-race-${R.seed}.png`, {type:'image/png'});
        SHIMG.url = URL.createObjectURL(b); done(SHIMG.file);
      }, 'image/png');
    }catch(e){ done(null); }
  })).finally(() => { if(SHIMG.busy && SHIMG.busy.key === key) SHIMG.busy = null; });
  SHIMG.busy = {key, p};
  return p;
}
/* native share: video or race card + text + link. Falls back to copying the link, never silent */
function nativeShare(kind){
  const R = LAST_RACE; if(!R) return Promise.resolve(false);
  const L = shareLinks(R), key = raceKey(R);
  const data = {title:'Monkey Jockey', text: L.text, url: L.url};
  const files = kind === 'video' && REC.file && REC.key === key ? [REC.file]
              : kind === 'image' && SHIMG.file && SHIMG.key === key ? [SHIMG.file] : null;
  if(files && canShareFiles(files)) data.files = files;
  if(!navigator.share) return copyLink().then(() => false);
  return navigator.share(data).then(() => true, e => {          // called straight from the tap: no await before it
    if(e && e.name === 'AbortError') return false;              // the player closed the share sheet
    return copyLink().then(() => false);
  });
}
async function copyLink(btn){
  const R = LAST_RACE; if(!R) return false;
  const url = challengeURL(R); let ok = false;
  try{ await navigator.clipboard.writeText(url); ok = true; }
  catch(e){
    const t = Object.assign(document.createElement('textarea'), {value:url, readOnly:true});
    t.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
    document.body.appendChild(t); t.select(); try{ t.setSelectionRange(0, url.length); ok = document.execCommand('copy'); }catch(_){}
    t.remove();
  }
  shareToast(ok ? 'Challenge link copied' : 'Copy this link: ' + url);
  if(btn){ const was = btn.dataset.label || btn.textContent; btn.dataset.label = was;
    btn.textContent = ok ? 'COPIED ✓' : 'COPY FAILED'; setTimeout(() => { btn.textContent = was; }, 1600); }
  return ok;
}
function shareToast(msg){
  let t = document.getElementById('mjToast');
  if(!t){ t = Object.assign(document.createElement('div'), {id:'mjToast', className:'mj-toast'}); t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2600);
}
/* the podium's own share row (ui.js showResults): visible the moment the race ends, no clip needed */
function podiumShareHTML(){
  const R = LAST_RACE; if(!R) return '';
  const L = shareLinks(R);
  return `<div class="res-share">
      <div class="rs-h">Challenge your friends</div>
      ${navigator.share ? `<button type="button" class="primary rs-native" data-act="nshare">SHARE</button>` : ''}
      <div class="rs-row">
        <a class="sh-btn sh-x-tw" target="_blank" rel="noopener" href="${L.x}">X</a>
        <a class="sh-btn sh-fb" target="_blank" rel="noopener" href="${L.fb}">Facebook</a>
        <a class="sh-btn sh-wa" target="_blank" rel="noopener" href="${L.wa}">WhatsApp</a>
        <a class="sh-btn sh-sms" href="${L.sms}">Text</a>
      </div>
      <button type="button" class="secondary rs-copy" data-act="copy">COPY LINK</button>
    </div>`;
}
function podiumShare(){
  const R = LAST_RACE; if(!R) return;
  nativeShare(REC.file && REC.key === raceKey(R) ? 'video' : 'image');
}

/* called by showResults() for every finished race (live or replay) */
function noteFinishedRace(){
  const F = sim.finishOrder, a = F[0], b = F[1], me = F.find(r => r.entrantId === PLAYER_ID);
  const pick = lastEntries.find(e => e.entrantId === PLAYER_ID) || {};
  LAST_RACE = { seed: lastSeed, weather: lastWeather, track: lastTrack, dog: pick.dogId, rider: pick.riderId,
    winDog: a.dog.name, winRider: a.rider.name, winT: a.finish, margin: b ? b.finish - a.finish : 1,
    mine: F.indexOf(me) + 1, myDog: me.dog.name, myRider: me.rider.name,
    podium: F.slice(0, 3).map(r => ({dog: r.dog.id, rider: r.rider.id, dn: r.dog.name, rn: r.rider.name, t: r.finish})) };
  setTimeout(makeShareImage, 0);            // share fix: race card ready before the player taps SHARE
}

/* ---------------- replay mode ---------------- */
function currentRaceRef(){
  const p = lastEntries.find(e => e.entrantId === PLAYER_ID) || {};
  return {seed:lastSeed, dog:p.dogId, rider:p.riderId, weather:lastWeather, track:lastTrack};
}
function startReplay(opts = {}){
  if(!lastEntries || !lastEntries.length) return;
  closeSheet();
  REPLAY.on = true; REPLAY.rec = !!opts.record; REPLAY.speed = 1; REPLAY.shared = !!opts.shared;
  const R = LAST_RACE && raceKey(LAST_RACE) === raceKey(currentRaceRef()) ? LAST_RACE : null;
  REPLAY.photoT = R && R.margin < 0.05 ? R.winT : null;
  REPLAY.clip = REPLAY.rec && R ? { phase:'start', startEnd: 3.0, jumpTo: Math.max(3.2, R.winT - 9.5),
    slowAt: R.winT - 1.2, slowEnd: R.winT + 0.8, cutAt: R.winT + 1.4, flashUntil: 0 } : null;
  document.body.classList.add('replaying');
  document.body.classList.toggle('recording', REPLAY.rec);
  $('replayBar').hidden = false;
  $('replayInfo').textContent = REPLAY.rec ? 'Recording your clip…' : `Race #${lastSeed}${REPLAY.shared ? ', shared' : ''}`;
  setReplaySpeed(1);
  if(REPLAY.keepSeed === null) REPLAY.keepSeed = $('seed').value;   // start(true) writes the replayed seed into the box
  start(true);
}
function restoreSeedBox(){       // a replay leaves the next race's seed exactly as it was
  if(REPLAY.keepSeed !== null){ $('seed').value = REPLAY.keepSeed; REPLAY.keepSeed = null; }
}
function setReplaySpeed(v){
  REPLAY.speed = v;
  document.querySelectorAll('#replayBar [data-sp]').forEach(b => {
    const on = Number(b.dataset.sp) === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
  });
}
/* sim-time rate for the game loop (ui.js start()); may fast-forward the sim for the clip cut */
function replayRate(){
  const C = REPLAY.clip;
  if(!C){
    if(REPLAY.speed === 1 && REPLAY.photoT !== null && sim.time >= REPLAY.photoT - 1.2 && sim.time <= REPLAY.photoT + 0.6){
      $('replayInfo').textContent = 'PHOTO FINISH, slow-mo'; return 0.5;
    }
    return REPLAY.speed;
  }
  if(C.phase === 'start' && sim.time >= C.startEnd){
    while(!sim.done && sim.time < C.jumpTo) step(1/30);
    sim.acc = 0; C.phase = 'stretch'; C.flashUntil = performance.now() + 1300;
  }
  if(C.phase === 'stretch' && sim.time >= C.slowAt) C.phase = 'slow';
  if(C.phase === 'slow' && sim.time >= C.slowEnd) C.phase = 'after';
  if(C.phase === 'after' && sim.time >= C.cutAt){ C.phase = 'end'; while(!sim.done) step(1/30); }
  return C.phase === 'slow' ? 0.5 : 1;
}
function skipReplay(){
  if(!sim || sim.done) return;
  if(REPLAY.rec){ cancelRecording('skip'); }   // share fix: SKIP still ends on the share sheet
  while(!sim.done) step(1/30);
  draw();
}
/* showResults() calls this after rendering; the replay ends here */
function endReplayUI(){
  const wasRec = REPLAY.rec;
  restoreSeedBox();
  REPLAY.on = false; REPLAY.rec = false; REPLAY.clip = null; REPLAY.photoT = null;
  document.body.classList.remove('replaying');
  if(!wasRec){ document.body.classList.remove('recording'); $('replayBar').hidden = true; }
  else $('replayInfo').textContent = 'Finishing your clip…';
}
function stopReplayMode(){        // CHANGE TEAM etc. during a replay
  if(REC.rec && REC.rec.state !== 'inactive') cancelRecording();
  restoreSeedBox();
  REPLAY.on = false; REPLAY.rec = false; REPLAY.clip = null;
  document.body.classList.remove('replaying', 'recording');
  if($('replayBar')) $('replayBar').hidden = true;
}

/* ---------------- recording ---------------- */
/* Share clip is 1:1 (1080²). Social feeds (IG/FB/WA/X) often show a square frame; a 9:16
   vertical used to get centre-cropped and lose the logo, URL and half the standings. */
const CLIP_W = 1080, CLIP_H = 1080;
const REC = { cv:null, cx:null, rec:null, chunks:[], mime:'', ext:'webm', blob:null, url:'', key:'', raf:0,
              endAt:0, endStart:0, imgs:{}, cancelled:false, file:null };
function pickMime(){
  if(!window.MediaRecorder || !MediaRecorder.isTypeSupported) return null;
  const mp4 = ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4'];
  const webm = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  const prefer = new URLSearchParams(location.search).get('recfmt') === 'webm' ? webm.concat(mp4) : mp4.concat(webm);
  return prefer.find(m => { try{ return MediaRecorder.isTypeSupported(m); }catch(e){ return false; } }) || null;
}
function canRecord(){
  const c = document.createElement('canvas');
  return !!(c.captureStream && pickMime());
}
function img(src){ if(!REC.imgs[src]){ const i = new Image(); i.src = src; REC.imgs[src] = i; } return REC.imgs[src]; }
/* crew fix 2026-12-18 (item 1): recording replays the race on the main stage, which hides
   the results screen. If the recorder then fails, the replay used to keep running behind
   the share dialog as a mystery new race and the podium was gone. Snapshot the results
   before recording; any failure stops the replay loop and puts the podium back. */
let RESULTS_SNAP = null;
function snapshotResults(){
  const el = $('results');
  RESULTS_SNAP = el && el.style.display === 'block' ? el.innerHTML : null;
}
function restoreResults(){
  if(RESULTS_SNAP === null) return false;
  const el = $('results'); if(!el) return false;
  el.innerHTML = RESULTS_SNAP; el.style.display = 'block';
  document.body.classList.add('podium-open');
  RESULTS_SNAP = null;
  return true;
}
function shareClip(){
  const R = LAST_RACE; if(!R) return;
  if(REC.blob && REC.key === raceKey(R)){ openSheet(); return; }
  if(!canRecord()){ openSheet({noVideo:true}); return; }
  snapshotResults();
  try{ startRecording(R); }
  catch(e){ console.error('shareClip recording failed:', e && e.name, e && e.message);   // recorder threw (possibly after the replay already hid results):
    try{ if(REC.rec && REC.rec.state !== 'inactive') REC.rec.stop(); }catch(_){}
    REC.rec = null;
    recFailed();                             // stops the replay loop, restores the podium, opens the sheet
  }
}
function startRecording(R){
  REC.cancelReason = '';
  REC.mime = pickMime(); REC.ext = REC.mime.startsWith('video/mp4') ? 'mp4' : 'webm';
  REC.cv = REC.cv || Object.assign(document.createElement('canvas'), {width:CLIP_W, height:CLIP_H});
  REC.cx = REC.cv.getContext('2d'); REC.chunks = []; REC.cancelled = false; REC.endAt = 0; REC.endStart = 0;
  R.podium.forEach(p => { img(faceFor('dogs', p.dog)); img(faceFor('riders', p.rider)); });
  // Post to all (js/postforme.js) also needs a clean TikTok copy: record it at the same time
  if(REC.cleanURL) URL.revokeObjectURL(REC.cleanURL);
  REC.cleanBlob = null; REC.cleanURL = ''; REC.cv2 = null; REC.cx2 = null; REC.rec2 = null; REC.chunks2 = [];
  if(window.PFM && PFM.enabled){
    REC.cv2 = Object.assign(document.createElement('canvas'), {width:CLIP_W, height:CLIP_H}); REC.cx2 = REC.cv2.getContext('2d');
    try{ REC.rec2 = new MediaRecorder(REC.cv2.captureStream(30), {mimeType: REC.mime, videoBitsPerSecond: 3000000}); }catch(e){ REC.rec2 = null; }
    if(REC.rec2) REC.rec2.ondataavailable = ev => { if(ev.data && ev.data.size) REC.chunks2.push(ev.data); };
  }
  const stream = REC.cv.captureStream(30);
  try{ REC.rec = new MediaRecorder(stream, {mimeType: REC.mime, videoBitsPerSecond: 3000000}); }
  catch(e){ REC.rec = new MediaRecorder(stream); REC.mime = REC.rec.mimeType || 'video/webm'; REC.ext = REC.mime.includes('mp4') ? 'mp4' : 'webm'; }
  REC.rec.ondataavailable = ev => { if(ev.data && ev.data.size) REC.chunks.push(ev.data); };
  REC.rec.onerror = () => { if(REC.rec && REC.rec.state !== 'inactive'){ try{ REC.rec.stop(); }catch(e){} } else recFailed(); };
  REC.rec.onstop = () => {
    cancelAnimationFrame(REC.raf); clearTimeout(REC.watch); document.body.classList.remove('recording'); $('replayBar').hidden = true;
    if(REC.cancelled){ REC.chunks = [];
      if(REC.cancelReason === 'skip'){ RESULTS_SNAP = null; openSheet({noVideo:true, why:'skip'}); }
      else RESULTS_SNAP = null;   /* player left mid-record (change team): do not resurrect the podium */
      return; }
    if(!REC.chunks.length || !REC.chunks.reduce((n, c) => n + c.size, 0)){ recFailed(); return; }
    if(REC.url) URL.revokeObjectURL(REC.url);
    REC.blob = new Blob(REC.chunks, {type: REC.mime.split(';')[0]}); REC.url = URL.createObjectURL(REC.blob);
    if(REC.chunks2 && REC.chunks2.length) REC.cleanBlob = new Blob(REC.chunks2, {type: REC.mime.split(';')[0]});
    REC.key = raceKey(R);
    REC.file = new File([REC.blob], `monkey-jockey-race-${R.seed}.${REC.ext}`, {type: REC.mime.split(';')[0]});
    window.MJ_LAST_CLIP = {mime: REC.mime, size: REC.blob.size};          // for the test harness
    RESULTS_SNAP = null;
    openSheet();
  };
  startReplay({record: true});
  compose(performance.now());           // first frame before start so the stream has content
  REC.rec.start(250); if(REC.rec2) REC.rec2.start(250);
  REC.raf = requestAnimationFrame(composeLoop);
  // share fix: watchdog. The clip is ~20 s; if the recorder stalls (iOS, a backgrounded tab) stop it
  // anyway so the sheet opens with whatever was captured, or with the link + race card
  clearTimeout(REC.watch);
  REC.watch = setTimeout(() => {
    if(!REC.rec || REC.rec.state === 'inactive') return;
    try{ if(REC.rec2 && REC.rec2.state !== 'inactive') REC.rec2.stop(); REC.rec.stop(); }catch(e){ recFailed(); return; }
    if(REPLAY.on && sim && !sim.done){ while(!sim.done) step(1/30); try{ draw(); }catch(e){} }   // let the replay land on the podium
    setTimeout(() => { if($('shareSheet').hidden) recFailed(); }, 1500);    // onstop never came
  }, 45000);
}
function recFailed(){
  cancelAnimationFrame(REC.raf); clearTimeout(REC.watch);
  document.body.classList.remove('recording'); if($('replayBar')) $('replayBar').hidden = true;
  /* stop the replay sim loop too: leaving it running let it finish behind the dialog
     as a new race (seed rolled, wallet and scores re-fired). Sharing never starts a race. */
  if(typeof running !== 'undefined') running = false;
  if(typeof raf !== 'undefined') cancelAnimationFrame(raf);
  if(REPLAY.on) stopReplayMode();
  if(!restoreResults() && LAST_RACE && $('results').style.display === 'none' && typeof sim !== 'undefined' && sim && sim.done && typeof showResults === 'function'){ try{ showResults(); }catch(e){} }
  openSheet({noVideo:true, why:'fail'});
}
function cancelRecording(reason){
  REC.cancelled = true; REC.cancelReason = reason || ''; cancelAnimationFrame(REC.raf); clearTimeout(REC.watch);
  if(REC.rec2 && REC.rec2.state !== 'inactive') REC.rec2.stop();
  if(REC.rec && REC.rec.state !== 'inactive') REC.rec.stop();
}
function composeLoop(now){
  compose(now);
  if(REC.endAt && now >= REC.endAt){
    if(REC.rec2 && REC.rec2.state !== 'inactive') REC.rec2.stop();        // stops first: its last chunk lands before onstop of the main one
    if(REC.rec.state !== 'inactive') REC.rec.stop(); return; }
  REC.raf = requestAnimationFrame(composeLoop);
}
const FONT = 'system-ui,-apple-system,Segoe UI,Roboto,sans-serif';
function rr(c, x, y, w, h, r){ c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function logo(c, cx, y, size){
  c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.font = `900 ${size}px ${FONT}`;
  const a = 'MONKEY ', b = 'JOCKEY';
  while(size > 24 && c.measureText(a + b).width > cx * 2 - 60){ size -= 2; c.font = `900 ${size}px ${FONT}`; }   // fit the canvas width
  const wa = c.measureText(a).width, wb = c.measureText(b).width, x0 = cx - (wa + wb) / 2;
  c.textAlign = 'left'; c.lineWidth = size * 0.12; c.strokeStyle = '#25170f';
  c.strokeText(a, x0, y); c.strokeText(b, x0 + wa, y);
  c.fillStyle = '#e0517d'; c.fillText(a, x0, y); c.fillStyle = '#8abd39'; c.fillText(b, x0 + wa, y);
}
function compose(now){
  const R = LAST_RACE; if(!REC.cx || !R) return;
  const ending = !!(REPLAY.clip && REPLAY.clip.phase === 'end') || !!(sim && sim.done);
  if(ending && !REC.endAt){ REC.endStart = now; REC.endAt = now + 3500; }
  composeTo(REC.cx, now, R, false);
  if(REC.cx2) composeTo(REC.cx2, now, R, true);
}
/* clean = the TikTok copy: TikTok's content rules forbid any brand name, logo, link or promo text
   in shared content, so it has no title, no URL and a plain result card (Post to all only) */
function composeTo(c, now, R, clean){
  const W = CLIP_W, H = CLIP_H;
  if(REC.endAt){ endCard(c, W, H, R, Math.min(1, (now - REC.endStart) / 350), clean); return; }
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0d1f15'); g.addColorStop(1, '#121514');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  if(!clean) logo(c, W / 2, 78, 58);
  c.textAlign = 'center'; c.fillStyle = '#a9c2b3'; c.font = `700 22px ${FONT}`;
  c.fillText(`PUNAHĒLE SPRINT  |  900 M  |  RACE #${R.seed}`, W / 2, clean ? 88 : 118);
  // Race: CONTAIN into the slot (letterbox). Never centre-crop — phones make the race canvas
  // taller than 16:9, and the old width-fill crop cut sky + road and looked like a hard square cut.
  const pad = 24, top = 140, slotW = W - pad * 2, slotH = 520;
  const cw = canvas.width, ch = canvas.height;
  const sc = Math.min(slotW / cw, slotH / ch);
  const dw = cw * sc, dh = ch * sc;
  const dx = pad + (slotW - dw) / 2, dy = top + (slotH - dh) / 2;
  c.fillStyle = '#0a120e'; rr(c, pad, top, slotW, slotH, 22); c.fill();
  /* crew fix 2026-12-18 (item 1 root cause): when the podium covers the stage the race
     canvas can be 0x0, and drawImage on a 0-size canvas throws InvalidStateError, which
     killed the whole recording. Skip the race frame until the canvas has size again. */
  if(cw > 0 && ch > 0){
    c.save(); rr(c, pad, top, slotW, slotH, 22); c.clip();
    c.drawImage(canvas, 0, 0, cw, ch, dx, dy, dw, dh);
    c.restore();
  } c.lineWidth = 6; c.strokeStyle = '#674224'; rr(c, pad, top, slotW, slotH, 22); c.stroke();
  // badges
  c.font = `900 22px ${FONT}`; c.textAlign = 'left';
  c.fillStyle = '#e0517d'; rr(c, pad + 16, top + 16, 132, 40, 20); c.fill(); c.fillStyle = '#fff'; c.fillText('▶ REPLAY', pad + 32, top + 44);
  const ph = REPLAY.clip ? REPLAY.clip.phase : '';
  const tag = ph === 'slow' ? 'PHOTO FINISH, SLOW-MO' : (now < (REPLAY.clip ? REPLAY.clip.flashUntil : 0) ? 'FINAL STRETCH' : '');
  if(tag){ const tw = c.measureText(tag).width + 36; c.fillStyle = '#f4d891'; rr(c, W - pad - 16 - tw, top + 16, tw, 40, 20); c.fill();
    c.fillStyle = '#25170f'; c.fillText(tag, W - pad - 16 - tw + 18, top + 44); }
  // live standings (top 3 — square has less vertical room than 9:16)
  if(sim){
    const order = [...sim.racers].sort((a, b) => (a.finished && b.finished) ? (a.finish - b.finish || a.i - b.i) :
      a.finished ? -1 : b.finished ? 1 : (b.pos - a.pos || a.i - b.i));
    let y = top + slotH + 22;
    order.slice(0, 3).forEach((r, i) => {
      const you = r.entrantId === PLAYER_ID;
      c.fillStyle = you ? '#1d3626' : '#ffffff10'; rr(c, pad, y, W - pad * 2, 58, 14); c.fill();
      if(you){ c.lineWidth = 3; c.strokeStyle = '#8abd39'; rr(c, pad, y, W - pad * 2, 58, 14); c.stroke(); }
      c.fillStyle = '#f4d891'; c.font = `900 28px ${FONT}`; c.textAlign = 'center'; c.fillText(String(i + 1), pad + 34, y + 40);
      c.textAlign = 'left'; c.fillStyle = '#fff'; c.font = `800 24px ${FONT}`; c.fillText(`${r.dog.name}${you ? ' ★' : ''}`, pad + 64, y + 26);
      c.fillStyle = '#a9c2b3'; c.font = `600 18px ${FONT}`; c.fillText(r.rider.name, pad + 64, y + 48);
      const p = r.pos / sim.track.distance; c.fillStyle = '#ffffff1f'; rr(c, W - pad - 280, y + 24, 250, 12, 6); c.fill();
      c.fillStyle = '#8abd39'; rr(c, W - pad - 280, y + 24, Math.max(12, 250 * p), 12, 6); c.fill();
      y += 66;
    });
  }
  if(!clean){ c.fillStyle = '#a9c2b3'; c.font = `700 22px ${FONT}`; c.textAlign = 'center';
    c.fillText(`Play free at ${SHARE_HOST}`, W / 2, H - 28); }
}
function endCard(c, W, H, R, a, clean){
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#102A5C'); g.addColorStop(1, '#35163F');
  c.fillStyle = g; c.fillRect(0, 0, W, H); c.globalAlpha = a;
  if(!clean) logo(c, W / 2, 92, 64);
  c.textAlign = 'center'; c.fillStyle = '#f4d891'; c.font = `900 24px ${FONT}`; c.fillText('W I N N E R', W / 2, clean ? 100 : 150);
  c.fillStyle = '#fff'; c.font = `900 48px ${FONT}`;
  const line = `${R.winDog} & ${R.winRider} won!`;
  let fs = 48; while(c.measureText(line).width > W - 80 && fs > 28){ fs -= 2; c.font = `900 ${fs}px ${FONT}`; }
  c.fillText(line, W / 2, clean ? 168 : 218);
  // podium faces: 2nd, 1st, 3rd — sized for the square safe area
  const slots = [[1, W / 2 - 260, 420, 170], [0, W / 2, 380, 220], [2, W / 2 + 260, 430, 160]];
  slots.forEach(([k, x, y, s]) => {
    const p = R.podium[k]; if(!p) return;
    const d = img(faceFor('dogs', p.dog)), rd = img(faceFor('riders', p.rider));
    c.save(); rr(c, x - s / 2, y - s / 2, s, s, 22); c.clip();
    if(d.complete && d.naturalWidth) c.drawImage(d, x - s / 2, y - s / 2, s, s); else { c.fillStyle = '#ffffff22'; c.fillRect(x - s / 2, y - s / 2, s, s); }
    c.restore(); c.lineWidth = 6; c.strokeStyle = k === 0 ? '#f4d891' : '#ffffffcc'; rr(c, x - s / 2, y - s / 2, s, s, 22); c.stroke();
    const rs = s * 0.48, rx = x + s / 2 - rs * 0.55, ry = y + s / 2 - rs * 0.45;
    c.save(); c.beginPath(); c.arc(rx, ry, rs / 2, 0, Math.PI * 2); c.clip();
    if(rd.complete && rd.naturalWidth) c.drawImage(rd, rx - rs / 2, ry - rs / 2, rs, rs); c.restore();
    c.lineWidth = 4; c.strokeStyle = '#fff'; c.beginPath(); c.arc(rx, ry, rs / 2, 0, Math.PI * 2); c.stroke();
    c.fillStyle = k === 0 ? '#f4d891' : '#fff'; c.font = `900 28px ${FONT}`; c.fillText(ORD(k + 1).toUpperCase(), x, y + s / 2 + 48);
    c.fillStyle = '#bfe3ff'; c.font = `700 20px ${FONT}`; c.fillText(p.dn, x, y + s / 2 + 76);
  });
  c.fillStyle = R.mine === 1 ? '#b8f07a' : '#bfe3ff'; c.font = `800 28px ${FONT}`;
  c.fillText(R.mine === 1 ? 'My team won!' : `My team finished ${ORD(R.mine)}`, W / 2, 680);
  if(!clean){
    c.fillStyle = '#fff'; c.font = `900 40px ${FONT}`; c.fillText('Can you beat it?', W / 2, 760);
    c.fillStyle = '#e0517d'; rr(c, 120, 800, W - 240, 88, 44); c.fill();
    c.fillStyle = '#fff'; c.font = `900 30px ${FONT}`; c.fillText(SHARE_HOST, W / 2, 856);
  }
  c.fillStyle = '#a9c2b3'; c.font = `700 22px ${FONT}`; c.fillText(`Race #${R.seed}  |  Punahēle Sprint  |  900 m`, W / 2, H - 40);
  c.globalAlpha = 1;
}

/* ---------------- share sheet ---------------- */
function closeSheet(){ const s = $('shareSheet'); if(s) s.hidden = true; document.body.classList.remove('mjsheet-open'); }
function openSheet(opts = {}){
  const R = LAST_RACE; if(!R) return;
  const L = shareLinks(R), key = raceKey(R);
  const hasVid = !!(REC.blob && REC.key === key) && !opts.noVideo;
  const canVid = hasVid && canShareFiles([REC.file]);
  const hasImg = !hasVid && !!(SHIMG.file && SHIMG.key === key);
  const canImg = hasImg && canShareFiles([SHIMG.file]);
  const canLink = !!navigator.share;
  const kb = hasVid ? Math.round(REC.blob.size / 1024) : 0;
  const note = opts.why === 'skip' ? 'Clip stopped<br>You can still share your race card and challenge link'
             : opts.why === 'fail' ? 'The video clip didn’t record on this device<br>Share your race card and challenge link instead'
             : opts.noVideo ? 'This browser can’t record a video clip<br>Share your race card and challenge link instead' : '';
  const fileBtn = canVid ? `<button type="button" class="primary sh-main" data-sh="share-file">SHARE VIDEO</button>`
                : canImg ? `<button type="button" class="primary sh-main" data-sh="share-img">SHARE RACE CARD</button>` : '';
  $('shareSheet').innerHTML = `<div class="sh-card" role="dialog" aria-modal="true" aria-labelledby="shTitle">
    <button type="button" class="sh-x" data-sh="close" aria-label="Close">✕</button>
    <h3 id="shTitle">Share your race</h3>
    ${hasVid ? `<video class="sh-vid" src="${REC.url}" controls playsinline muted loop autoplay></video>
      <div class="sh-meta">${REC.ext.toUpperCase()}, ${kb > 1024 ? (kb / 1024).toFixed(1) + ' MB' : kb + ' KB'}, square 1080×1080</div>`
      : `${note ? `<p class="sh-note">${note}</p>` : ''}${hasImg ? `<img class="sh-vid sh-img" src="${SHIMG.url}" alt="Race card: ${R.winDog} and ${R.winRider} won race ${R.seed}">` : ''}`}
    <p class="sh-text">${L.text}</p>
    ${fileBtn}
    ${canLink ? `<button type="button" class="${fileBtn ? 'secondary sh-sub' : 'primary'} sh-main" data-sh="share-link">SHARE LINK</button>` : ''}
    ${hasVid && window.PFM && PFM.enabled ? `<button type="button" class="primary sh-main sh-pfm" data-sh="pfm">POST TO ALL MY ACCOUNTS</button>` : ''}
    ${hasVid ? `<a class="secondary sh-btn sh-save" data-sh="save" href="${REC.url}" download="${REC.file.name}">SAVE VIDEO</a>`
      : hasImg ? `<a class="secondary sh-btn sh-save" data-sh="save" href="${SHIMG.url}" download="${SHIMG.file.name}">SAVE RACE CARD</a>` : ''}
    <div class="sh-row sh-row4">
      <a class="sh-btn sh-x-tw" target="_blank" rel="noopener" href="${L.x}">X</a>
      <a class="sh-btn sh-fb" target="_blank" rel="noopener" href="${L.fb}">Facebook</a>
      <a class="sh-btn sh-wa" target="_blank" rel="noopener" href="${L.wa}">WhatsApp</a>
      <a class="sh-btn sh-sms" href="${L.sms}">Text</a>
    </div>
    <div class="sh-link"><input id="shLink" readonly value="${L.url}" aria-label="Challenge link"><button type="button" class="secondary" data-sh="copy">COPY LINK</button></div>
    <p class="sh-ig"><b>Instagram &amp; TikTok:</b> they have no web share link<br>${hasVid ? 'Tap <b>SAVE VIDEO</b>, post it from the app' : hasImg ? 'Tap <b>SAVE RACE CARD</b>, post it from the app' : 'Share it in your bio or story'} and paste the challenge link</p>
  </div>`;
  $('shareSheet').hidden = false; document.body.classList.add('mjsheet-open');
  if(!hasVid && !hasImg) makeShareImage().then(f => {          // race card arrives a moment later: add it
    if(f && !$('shareSheet').hidden && raceKey(LAST_RACE) === key && $('shareSheet').querySelector('#shTitle')) openSheet(opts);
  });
}
async function sheetAction(act, btn){
  const R = LAST_RACE; if(!R) return;
  if(act === 'close') closeSheet();
  else if(act === 'pfm'){ if(window.PFM) PFM.open(); }
  else if(act === 'share-file') nativeShare('video');
  else if(act === 'share-img') nativeShare('image');
  else if(act === 'share-link') nativeShare(null);
  else if(act === 'copy') copyLink(btn);
}

/* ---------------- challenge links (?race=SEED&dog=&rider=&w=&t=) ---------------- */
function readChallenge(){
  const q = new URLSearchParams(location.search), s = q.get('race'); if(!s) return null;
  const n = Number(s); if(!Number.isInteger(n) || n < 1 || n > 4294967295) return null;
  const dog = dogBy[q.get('dog')] ? q.get('dog') : null, rider = riderBy[q.get('rider')] ? q.get('rider') : null;
  const w = WEATHER[q.get('w')] ? q.get('w') : 'sunny-day';
  const t = trackBy[q.get('t')] ? q.get('t') : 'punahele';
  return {seed: n, dog, rider, weather: w, track: t};
}
const CHALLENGE = readChallenge();
function showChallenge(){
  const C = CHALLENGE; if(!C || $('challenge').dataset.seen) return;
  $('challenge').dataset.seen = '1';
  const team = C.dog && C.rider ? `${dogBy[C.dog].name} &amp; ${riderBy[C.rider].name}` : null;
  const T = trackBy[C.track], at = C.track !== 'punahele' ? ` at ${T.name}` : '';
  if(T.locked){   // a link from a track that hasn't opened on this device yet (checked now, the art check is async)
    $('challenge').innerHTML = `<div class="ch-card" role="dialog" aria-modal="true" aria-labelledby="chTitle">
      <div class="ch-k">🏁 CHALLENGE</div><h3 id="chTitle">Race #${C.seed}${at}</h3>
      <p>${T.name}: ${trackLockText(T)}. Come back then to race this one.</p>
      <button type="button" class="primary" data-ch="close">OK</button></div>`;
    $('challenge').hidden = false; return;
  }
  $('challenge').innerHTML = `<div class="ch-card" role="dialog" aria-modal="true" aria-labelledby="chTitle">
    <div class="ch-k">🏁 CHALLENGE</div>
    <h3 id="chTitle">Race #${C.seed}${at}</h3>
    <p>${team ? `A friend raced <b>${team}</b> on this seed (${WEATHER[C.weather].label}). Watch their race, then pick your own team and try to beat it.` : 'A friend shared this race seed. Pick your team and race it.'}</p>
    ${team ? `<button type="button" class="primary" data-ch="watch">▶ WATCH THEIR RACE</button>` : ''}
    <button type="button" class="${team ? 'secondary' : 'primary'}" data-ch="race">RACE THIS SEED</button>
    <button type="button" class="ch-skip" data-ch="close">Not now</button></div>`;
  $('challenge').hidden = false;
}
function challengeAction(act){
  const C = CHALLENGE; $('challenge').hidden = true;
  if(trackBy[C.track].locked || act === 'close') return;
  selectedTrack = C.track; renderTrackPicker();
  if(act === 'watch' && C.dog && C.rider){
    playerPick = {dogId: C.dog, riderId: C.rider};
    $('weather').value = C.weather; lastWeather = C.weather; lastSeed = C.seed;
    lastEntries = buildField(C.seed).map(e => ({...e})); lastTrack = C.track;
    renderTeamSelect();
    $('seed').value = C.seed; seedTyped = true; REPLAY.keepSeed = String(C.seed);   // then GO = race this seed yourself
    startReplay({shared: true});
  } else if(act === 'race'){
    $('seed').value = C.seed; seedTyped = true; $('weather').value = C.weather; refreshPreview();
    try{ $('teamSelect').scrollIntoView({behavior:'smooth', block:'start'}); }catch(e){}
  }
}

/* ---------------- wiring ---------------- */
$('replayBar').addEventListener('click', ev => {
  const b = ev.target.closest && ev.target.closest('button'); if(!b) return;
  if(b.dataset.sp) setReplaySpeed(Number(b.dataset.sp));
  else if(b.id === 'replaySkip') skipReplay();
});
$('shareSheet').addEventListener('click', ev => {
  if(ev.target === $('shareSheet')){ closeSheet(); return; }
  const b = ev.target.closest && ev.target.closest('[data-sh]'); if(!b || b.dataset.sh === 'save' || b.tagName === 'A') return;
  sheetAction(b.dataset.sh, b);
});
$('challenge').addEventListener('click', ev => { const b = ev.target.closest && ev.target.closest('[data-ch]'); if(b) challengeAction(b.dataset.ch); });
document.addEventListener('keydown', ev => { if(ev.key === 'Escape') closeSheet(); });
$('enterBtn').addEventListener('click', () => setTimeout(showChallenge, 650));
