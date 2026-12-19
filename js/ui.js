/* ============================================================
   UI — entry picker, results, system log, controls, boot
   ============================================================ */

/* Victory screen (bible §13.4, master spec §21-25): 1st/2nd/3rd podium with the
   real dog portrait + rider avatar, celebratory header, photo-finish call when
   the margin is tiny, the official order underneath, WATCH REPLAY (the same seed + teams +
   weather again, as a replay: js/replay.js) and SHARE CLIP. Reads sim.finishOrder only. */
const KDU_PRIZE = {1:100, 2:50, 3:25}, KDU_PLAY = 10;      // podium v4: Kudoken per place (payouts not live yet)
const ORD = n => n + ({1:'st',2:'nd',3:'rd'}[n] || 'th');      // places 1-8
/* super-v3: three distinct podium stands (1st tallest in the centre, 2nd left, 3rd right).
   Each stand carries the finishing dog's canonical portrait and the rider's full-body
   locked Gate 1 FRONT art, names, time and the place on the stand's face. */
/* picker/podium full-body art; RIDER_CARD_SRC overrides the FRONT art where a cleaner card image exists */
const RIDER_CARD_SRC = { erv: 'assets/riders/erv-full.webp', fonk: 'assets/riders/fonk-full.webp',
  nonna: 'assets/riders/nonna-full.webp', 'monkey-jockey': 'assets/riders/monkey-jockey-full.webp' };
const riderFull = id => RIDER_CARD_SRC[id] || (typeof RIDER_FRONT_SRC !== 'undefined' && RIDER_FRONT_SRC[id]) || faceFor('riders', id);
function podiumCard(r, place){
  const you = r.entrantId === PLAYER_ID ? ' you' : '';
  return `<div class="pod p${place}${you}">
    ${place === 1 ? '<div class="pod-trophy" aria-hidden="true">🏆</div>' : ''}
    <div class="pod-art"><img class="pod-dog" src="${faceFor('dogs', r.dog.id)}" alt="${r.dog.name}">
      <img class="pod-rider${RIDER_CARD_SRC[r.rider.id] ? ' tall' : ''}" src="${riderFull(r.rider.id)}" alt="${r.rider.name}"></div>
    <div class="pod-name"><strong>${r.dog.name}</strong><span>${r.rider.name}${you ? ' ★' : ''}</span>
      <span class="pod-time">${r.finish.toFixed(3)}s</span></div>
    <div class="pod-kdu"><span class="kd-coin" aria-hidden="true">K</span><b>${KDU_PRIZE[place]}</b><small>KDU</small></div>
    <div class="pod-stand"><div class="pod-top"></div>
      <div class="pod-face"><b>${place}</b><small>${ORD(place).slice(-2).toUpperCase()}</small></div></div></div>`;
}
/* podium v5: shrink long names / the winner line until they fit their box (never truncate) */
function fitText(el, min){
  if(!el) return; el.style.fontSize = '';
  let f = parseFloat(getComputedStyle(el).fontSize);
  while(f > min && el.scrollWidth > el.clientWidth + 1){ f -= 0.5; el.style.fontSize = f + 'px'; }
}
function podFit(){
  const R = $('results'); if(!R || R.style.display !== 'block') return;
  R.querySelectorAll('.pod-name strong,.pod-name span:not(.pod-time)').forEach(el => fitText(el, 8));
  fitText(R.querySelector('.vh-team'), 14);
  R.querySelectorAll('ol li').forEach(el => fitText(el, 8));
}
window.addEventListener('resize', () => { try{ podFit(); }catch(e){} });
function showResults(){
  Sound.victory();
  const isReplay = typeof REPLAY !== 'undefined' && REPLAY.on;
  if(!isReplay) rollSeed();                     // next GO = a new race; a replay never rolls a seed
  if(typeof noteFinishedRace === 'function') noteFinishedRace();
  const F = sim.finishOrder, [a, b, c] = F;
  const margin = b ? b.finish - a.finish : 0;
  const mine = F.findIndex(r => r.entrantId === PLAYER_ID) + 1;
  const photo = margin < 0.05 ? `<div class="photo">📸 Photo finish, won by ${margin.toFixed(3)}s</div>` : '';
  $('results').style.display='block';
  document.body.classList.add('podium-open');    // podium v4: full-screen, one-screen podium
  $('results').innerHTML =
    `<div class="confetti" aria-hidden="true">${'<i></i>'.repeat(18)}</div>
    <div class="vic-head">${isReplay ? '<div class="vic-replay">▶ Replay, same race, nothing changes</div>' : ''}<h2><span class="vh-team">${a.dog.name} + ${a.rider.name}</span> <span class="vh-win">win</span></h2>${photo}
      <div class="vic-you${mine === 1 ? ' won' : ''}">${mine === 1 ? 'You won!' : `You finished ${ORD(mine)}`}<span class="vic-kdu"><span class="kd-coin" aria-hidden="true">K</span>${KDU_PRIZE[mine] || KDU_PLAY} play KDU</span></div></div>
    <div class="podium"><div class="pod-lights" aria-hidden="true"></div>${b ? podiumCard(b, 2) : ''}${podiumCard(a, 1)}${c ? podiumCard(c, 3) : ''}</div>
    ${(()=>{ const w = walletAward(mine, String(typeof lastSeed!=="undefined"?lastSeed:"")+":"+F.map(r=>r.entrantId).join(",")+":"+(window.__mjRaceN||0));
      return `<div class="pod-note pod-wallet">${w.dup ? '' : `<span class="pw-gain"><span class="kd-coin" aria-hidden="true">K</span><b>+${w.amt} play KDU</b></span>`}<span>Balance <b>${w.bal}</b> play KDU${MJW.addr ? ', ' + MJW.short() : ''}</span>` +
        (MJW.addr ? `<span>Real Kudoken payouts coming soon</span>`
                  : `<span>Earn play KDU now, sync a wallet later to claim. Real Kudoken payouts coming soon</span><div class="mj-wallet">${walletSlotHTML()}</div>`) + `</div>`; })()}
    <div class="res-actions"><button type="button" class="primary" data-act="watch">▶ Watch replay</button>
      <button type="button" class="primary share" data-act="share">Share clip</button>
      <button type="button" class="secondary" data-act="team">Change team</button>
      ${typeof podiumShareHTML === 'function' ? podiumShareHTML() : ''}</div>
    <h3 class="off-h">Official finish</h3><ol>` +
    F.map(r => `<li class="${r.entrantId === PLAYER_ID ? 'you' : ''}"><img src="${faceFor('riders', r.rider.id)}" alt=""><strong>${r.dog.name}</strong> + ${r.rider.name} <span class="off-t">${r.finish.toFixed(3)}s</span></li>`).join('') + '</ol>';
  setTimeout(()=>{ try{ $('results').scrollIntoView({behavior:'smooth', block:'start'}); }catch(e){} }, 400);
  podFit(); setTimeout(podFit, 120);
  if(!isReplay && typeof hsOnFinish === 'function' && sim.track.id === 'punahele') hsOnFinish();   // high scores: name entry (js/highscores.js); replays never save; boards are Punahēle only until each track has its own
  if(!isReplay && typeof dailyOnFinish === 'function') dailyOnFinish();   // daily race streak (js/daily.js)
  if(isReplay) endReplayUI();
}

function dumpSystemLog(){
  const a=sim.finishOrder[0], b=sim.finishOrder[1];
  const margin=(a&&b)?(b.finish-a.finish):null;
  const lines=["=== DETERMINISTIC SYSTEM LOG ===",`Seed: ${sim.seed} | Track: ${sim.track.id}`,`Weather start: ${sim.weatherPlan.start} | Weather end: ${sim.weather.current}`,`Highlights: ${sim.highlights.length}`];
  lines.push("--- Entries ---");
  sim.entries.forEach(e=>lines.push(`${e.entrantId}: ${riderBy[e.riderId]?.name} on ${dogBy[e.dogId]?.name}`));
  if(margin!==null) lines.push(`Margin 1st→2nd: ${margin.toFixed(4)}s`);
  lines.push("--- Timeline ---");
  sim.logs.forEach(l=>lines.push(l));
  lines.push("--- Highlights ---");
  sim.highlights.forEach(h=>lines.push(JSON.stringify(h)));
  $('sysLog').textContent=lines.join("\n");
}

/* ---------------- team select ----------------
   The player picks one dog and one rider. The remaining seven of
   each are paired deterministically from the seed, so a given
   seed + player pick always produces the same field. -------- */
const PLAYER_ID = 'e1';
let playerPick = {dogId:'penny', riderId:'monkey-jockey'};

/* Fresh seed per race (balance v2). v1 kept the seed box at 83479126 forever, so pressing GO
   again with the same team replayed the identical race. Now a new seed is rolled at boot, on
   CHANGE TEAM and after every finish — unless you typed a seed yourself, which is then used.
   RUN IT BACK still reuses lastSeed + teams + weather, so a replay is identical. This is UI-only:
   the race itself still draws only from rng32(seed). */
let seedTyped = false;
function freshSeed(){
  try{ return (crypto.getRandomValues(new Uint32Array(1))[0] % 2147483646) + 1; }
  catch(e){ return (Date.now() % 2147483646) + 1; }
}
function rollSeed(){ if(!seedTyped){ $('seed').value = freshSeed(); if(typeof hsSeedTicket === 'function') hsSeedTicket(); } }   // board item 13: swap in a server seed when one arrives

/* Attribute ratings = the real engine numbers from js/data.js (0–10). Bible §13.4 / master
   spec §6: portrait cards with stat lines, tap to pick, selected team unmistakable. */
const STATS = {
  dogs:   [['speed','SPEED','SP'],['burst','BURST','BU'],['stamina','STAMINA','ST'],['focus','FOCUS','FO']],
  riders: [['balance','BALANCE','BA'],['timing','TIMING','TI'],['nerve','NERVE','NE'],['luck','LUCK','LU']]
};
function statLine(kind, x){ return STATS[kind].map(([k,,ab])=>`${ab} ${x[k]}`).join('  |  '); }
function miniBars(kind, x){
  return `<span class="mini" aria-hidden="true">${STATS[kind].map(([k,,ab])=>
    `<span class="mb"><em>${ab}</em><i style="--v:${x[k]/10}"></i></span>`).join('')}</span>`;
}
function ratingBars(kind, x){
  return STATS[kind].map(([k,label])=>`<div class="rb"><span class="rb-l">${label}</span>
      <span class="rb-pips" role="img" aria-label="${label} ${x[k]} of 10">${
        Array.from({length:10},(_,n)=>`<i class="${n < x[k] ? 'on' : ''}"></i>`).join('')}</span>
      <b class="rb-v">${x[k]}</b></div>`).join('');
}

/* pick v2 (Oct 23): one big card per character, swipe (scroll-snap) / arrows / dots.
   The card in view IS the pick. Three bars max, plus a short line naming its best stats. */
const PK_STATS = { dogs: [['speed','Speed'],['burst','Burst'],['stamina','Stamina']],
                   riders: [['balance','Balance'],['timing','Timing'],['nerve','Nerve']] };
function pkBest(kind, x){
  const all = STATS[kind].map(([k,l])=>[x[k], l[0] + l.slice(1).toLowerCase()]).sort((a,b)=>b[0]-a[0]);
  return `Best at ${all[0][1].toLowerCase()} and ${all[1][1].toLowerCase()}`;
}
function charTile(kind, x, selected){
  const src = kind === 'dogs' ? faceFor('dogs', x.id) : riderFull(x.id);
  return `<div class="pk-card${selected?' selected':''}${kind==='riders'?' rider':''}" data-id="${x.id}" role="group" aria-label="${x.name}">
      <div class="pk-art"><img src="${src}" alt="${x.name}" draggable="false"></div>
      <div class="pk-name">${x.name}</div>
      <div class="pk-line">${pkBest(kind, x)}</div>
      <div class="pk-bars">${PK_STATS[kind].map(([k,l])=>`<div class="pk-bar"><span>${l}</span><i style="--v:${x[k]/10}"></i><b>${x[k]}</b></div>`).join('')}</div>
    </div>`;
}

function renderShowcase(){
  const d = dogBy[playerPick.dogId], r = riderBy[playerPick.riderId];
  $('showcase').innerHTML = `<div class="pk-duo"><img class="pk-duo-dog" src="${faceFor('dogs', d.id)}" alt="${d.name}">
      <img class="pk-duo-rider" src="${riderFull(r.id)}" alt="${r.name}"></div>`;
}

let pickStep = 0, pkBuilt = false;
function pkList(kind){ return kind === 'dogs' ? DOGS : RIDERS; }
function pkScrollTo(track, i, smooth){
  track.scrollTo({left: i * track.clientWidth, behavior: smooth ? 'smooth' : 'auto'});
}
function pkDots(kind){
  const list = pkList(kind), cur = kind === 'dogs' ? playerPick.dogId : playerPick.riderId;
  $(kind === 'dogs' ? 'dogDots' : 'riderDots').innerHTML = list.map((x,i)=>
    `<button type="button" class="${x.id===cur?'on':''}" data-i="${i}" aria-label="${x.name}"></button>`).join('');
}
function setPickStep(n){
  pickStep = n;
  document.querySelectorAll('#pick .pk-step').forEach(el => el.hidden = +el.dataset.step !== n);
  document.querySelectorAll('#pick .pk-steps button').forEach(b => b.classList.toggle('on', +b.dataset.step === n));
  const track = n === 0 ? $('dogGrid') : n === 1 ? $('riderGrid') : null;
  if(track){ const kind = n === 0 ? 'dogs' : 'riders';
    const i = pkList(kind).findIndex(x => x.id === (n === 0 ? playerPick.dogId : playerPick.riderId));
    requestAnimationFrame(() => pkScrollTo(track, Math.max(0, i), false)); }
}
function renderTeamSelect(){
  if(!pkBuilt){
    $('dogGrid').innerHTML   = DOGS.map(d=>charTile('dogs',d,false)).join('');
    $('riderGrid').innerHTML = RIDERS.map(r=>charTile('riders',r,false)).join('');
    pkBuilt = true;
  }
  ['dogGrid','riderGrid'].forEach(id => $(id).querySelectorAll('.pk-card').forEach(c =>
    c.classList.toggle('selected', c.dataset.id === (id === 'dogGrid' ? playerPick.dogId : playerPick.riderId))));
  pkDots('dogs'); pkDots('riders');
  $('yourTeam').textContent =
    `${riderBy[playerPick.riderId].name} on ${dogBy[playerPick.dogId].name}`;
  renderShowcase();
  setPickStep(pickStep);
}

/* Fisher-Yates against a seeded generator. No Math.random anywhere. */
function shuffled(list, r){
  const a = list.slice();
  for(let i=a.length-1;i>0;i--){ const j=Math.floor(r()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; }
  return a;
}

function buildField(s){
  const r = rng32(s ^ 0x9E3779B9);
  const dogs   = shuffled(DOGS.filter(d=>d.id!==playerPick.dogId), r);
  const riders = shuffled(RIDERS.filter(x=>x.id!==playerPick.riderId), r);
  const field  = [{entrantId:PLAYER_ID, dogId:playerPick.dogId, riderId:playerPick.riderId}];
  for(let i=0;i<dogs.length;i++)
    field.push({entrantId:'e'+(i+2), dogId:dogs[i].id, riderId:riders[i].id});
  return field;
}

function bindTeamSelect(){
  [['dogGrid','dogs'],['riderGrid','riders']].forEach(([id, kind])=>{
    const track = $(id), car = track.parentElement, dots = $(kind === 'dogs' ? 'dogDots' : 'riderDots');
    let t = null;
    track.addEventListener('scroll', ()=>{
      clearTimeout(t);
      t = setTimeout(()=>{
        const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
        const x = pkList(kind)[Math.max(0, Math.min(pkList(kind).length - 1, i))];
        const key = kind === 'dogs' ? 'dogId' : 'riderId';
        if(x && playerPick[key] !== x.id){ playerPick[key] = x.id; renderTeamSelect(); refreshPreview(); }
      }, 120);
    }, {passive: true});
    const step = d => { const n = pkList(kind).length;
      const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
      pkScrollTo(track, (i + d + n) % n, true); };
    car.querySelector('.prev').addEventListener('click', ()=>step(-1));
    car.querySelector('.next').addEventListener('click', ()=>step(1));
    dots.addEventListener('click', ev=>{ const b = ev.target.closest('button'); if(b) pkScrollTo(track, +b.dataset.i, true); });
  });
  $('pick').addEventListener('click', ev=>{
    const g = ev.target.closest('[data-go],.pk-steps button');
    if(g) setPickStep(+(g.dataset.go ?? g.dataset.step));
  });
  $('moreOpts').addEventListener('click', ()=>{
    const on = document.body.classList.toggle('opts-open');
    $('moreOpts').setAttribute('aria-expanded', on);
    $('moreOpts').textContent = on ? 'Fewer options' : 'More options';
  });
  window.addEventListener('resize', ()=>{ if(pickStep < 2) setPickStep(pickStep); });
}

/* ---------------- track picker (Dec 19 2026, three tracks) ----------------
   Built from TRACKS: open tracks are buttons, locked ones are dimmed with their unlock date
   and days to go. Each tile shows the track card (assets/bg/<id>/card.webp) once it exists. */
let selectedTrack = 'punahele';
function trackDaysLeft(t){ return Math.max(1, Math.ceil((Date.parse(t.unlockAt) - Date.now()) / 86400e3)); }
function trackLockText(t){
  if(t.unlockAt && Date.now() < Date.parse(t.unlockAt)) return `opens ${t.unlock}, ${trackDaysLeft(t)} day${trackDaysLeft(t) === 1 ? '' : 's'} to go`;
  return 'art coming soon';
}
/* art lock: a track opens on this device once its two main backdrops load from assets/art-v2/<id>/ */
TRACKS.filter(t => t.locked && t.artLock).forEach(t => {
  let left = 2;
  ['front-wide.webp', 'side-far.webp'].forEach(f => {
    const im = new Image();
    im.onload = () => { if(--left) return; t.artLock = false;
      t.locked = !!t.unlockAt && Date.now() < Date.parse(t.unlockAt); renderTrackPicker(); };
    im.src = `assets/art-v2/${t.art}/${f}`;
  });
});
function renderTrackPicker(){
  const box = $('trackPicker'); if(!box) return;
  if(!TRACKS.some(t => t.id === selectedTrack && !t.locked)) selectedTrack = TRACKS[0].id;
  box.innerHTML = TRACKS.map(t => {
    const on = t.id === selectedTrack, sub = t.locked
      ? `${t.distance} m, ${trackLockText(t)}`
      : `${t.distance} m${on ? ', selected' : ''}`;
    return `<button type="button" class="pk-trk${on ? ' on' : ''}${t.locked ? ' locked' : ''}" data-track="${t.id}"
      ${t.locked ? 'aria-disabled="true"' : `aria-pressed="${on}"`} style="--card:url('/${t.card}')">
      <b>${t.locked ? '🔒 ' : ''}${t.name}</b><small>${sub}</small></button>`;
  }).join('');
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-track]'); if(!b || running) return;
  const t = trackBy[b.dataset.track]; if(!t) return;
  if(t.locked){ if(typeof shareToast === 'function') shareToast(`${t.name}: ${trackLockText(t)}.`); return; }
  selectedTrack = t.id; renderTrackPicker(); refreshPreview();
});

function refreshPreview(){
  if(running) return;                       // never disturb a race in progress
  raceEntries = buildField(seed($('seed').value));
  useTrackArt(selectedTrack);
  sim = makeRace(lastSeed,selectedTrack,$('weather').value,raceEntries);
  draw();
}

function showTeamSelect(){
  running = false;
  if(typeof stopReplayMode === 'function') stopReplayMode();
  Sound.stopCues(); Sound.playMusic('menu');
  if(typeof setCamera === 'function' && camera !== 'front') setCamera('front');   // new team → default FRONT view
  cancelAnimationFrame(raf);
  document.body.classList.remove('racing');
  reelStart();
  $('results').style.display='none';
  rollSeed();
  pickStep = 0;
  window.scrollTo(0, 0);                        // the new pick screen starts at the top
  renderTeamSelect();
  refreshPreview();
}

/* ---------------- menu reel ----------------
   Two short loops cross-fading behind the team screen. Paused for the
   whole race so nothing competes with the track or burns battery. */
const REELS = ['reelA','reelB'];
let reelIdx = 0, reelTimer = null;

function reelShow(i){
  REELS.forEach((id,k)=>{
    const v = $(id); if(!v) return;
    v.classList.toggle('on', k===i);
    if(k===i){ const p=v.play(); if(p&&p.catch) p.catch(()=>{}); }
  });
}
function reelStart(){
  if(!$('reelA')) return;
  REELS.forEach(id=>{ const v=$(id); if(v && v.preload!=='auto'){ v.preload='auto'; v.load(); } });   // vid: fetched only once the title is gone
  reelShow(reelIdx);
  clearInterval(reelTimer);
  reelTimer = setInterval(()=>{ reelIdx=(reelIdx+1)%REELS.length; reelShow(reelIdx); }, 7000);
}
function reelStop(){
  clearInterval(reelTimer); reelTimer=null;
  REELS.forEach(id=>{ const v=$(id); if(v){ v.pause(); v.classList.remove('on'); } });
}

/* ---------------- title screen ---------------- */
function enterGame(){
  const el = $('intro'); if(!el || el.dataset.done) return;
  el.dataset.done = '1';
  el.classList.add('gone');
  titleStop();
  document.body.classList.remove('intro-open');
  setTimeout(()=>{
    el.hidden = true;
    if(window.TitleVid) TitleVid.stop(); else { const v = $('introVid'); if(v) v.pause(); }   // vid: stop + drop the next-clip preload
  }, 600);
  reelStart();
  Sound.playMusic('theme');                     // keeps playing if the title already started it
  draw();
}

/* ---------------- controls ---------------- */
function start(replay=false){
  cancelAnimationFrame(raf);
  $('results').style.display='none';
  const s=replay?lastSeed:seed($('seed').value);
  if(!replay) seedTyped=false;                  // a typed seed is used once
  if(!replay && typeof hsTakeTicket === 'function') hsTakeTicket(s);   // board item 13: only a server-handed seed can go on the shared board
  if(!replay){
    if(typeof stopReplayMode==='function') stopReplayMode();   // GO = a real new race, never a replay
    document.body.classList.remove('replaying', 'recording');
    if($('replayBar')) $('replayBar').hidden = true;
  }
  if(replay){
    // reproduce the exact race: restore the entries AND the weather it ran with
    raceEntries=lastEntries.map(e=>({...e}));
    $('weather').value=lastWeather;
  } else {
    raceEntries=buildField(s);
    lastEntries=raceEntries.map(e=>({...e}));
    lastWeather=$('weather').value;
  }
  window.__mjRaceN = (window.__mjRaceN||0) + 1;   // wallet v1: one play-KDU award per race
  document.body.classList.add('racing');
  reelStop();
  Sound.raceStart();
  window.scrollTo(0,0);                         // the race view starts at the top on every screen size
  lastSeed=s; if(!replay) lastTrack=selectedTrack;   // a replay keeps the track it ran on
  $('seed').value=s;
  $('seedView').textContent='SEED '+s;
  useTrackArt(lastTrack);
  sim=makeRace(s,lastTrack,lastWeather,lastEntries);
  $('weatherView').textContent=WEATHER[sim.weather.current].label;
  $('eventView').textContent=""; $('eventView').hidden=true;
  $('sysLog').textContent="Racing…";
  running=true; lastT=performance.now();
  function loop(t){
    const dt=Math.min(.05,(t-lastT)/1000); lastT=t;
    // replay/live speed: only the presentation rate changes (1x / 2x / 0.5x); sim steps stay exact 1/30 s
    if(running){sim.acc+=dt*(REPLAY.on?replayRate():liveSpeed); while(running&&sim.acc>=1/30){step(1/30);sim.acc-=1/30}}
    draw();
    if(running)raf=requestAnimationFrame(loop);
  }
  raf=requestAnimationFrame(loop);
}

$('enterBtn').addEventListener('click',enterGame);
$('goBtn').addEventListener('click',()=>start(false));
$('teamBtn').addEventListener('click',showTeamSelect);
$('replayBtn').addEventListener('click',()=>startReplay());      // RUN IT BACK = watch the same race as a replay
/* podium v4: drop the full-screen podium class whenever anything hides #results */
new MutationObserver(()=>{ if($('results').style.display !== 'block') document.body.classList.remove('podium-open'); })
  .observe($('results'), {attributes:true, attributeFilter:['style']});
$('results').addEventListener('click',ev=>{
  const b=ev.target.closest && ev.target.closest('button[data-act]'); if(!b) return;
  if(b.dataset.act==='watch') startReplay();
  else if(b.dataset.act==='share') shareClip();
  else if(b.dataset.act==='nshare') podiumShare();          // share fix: podium share row (js/replay.js)
  else if(b.dataset.act==='copy') copyLink(b);
  else if(b.dataset.act==='team') showTeamSelect();
});
$('weather').addEventListener('change',refreshPreview);
/* The OVERHEAD/top-down camera is retired: no button, key or auto-switch
   reaches it. drawTop() stays in render.js behind DEBUG_TOP_CAMERA=false. */
function setCamera(c){
  camera = c;                                   // render-only; the race is never touched
  $('sideBtn').classList.toggle('active', c==='side');
  $('frontBtn').classList.toggle('active', c==='front');
  $('sideBtn').setAttribute('aria-pressed', c==='side');
  $('frontBtn').setAttribute('aria-pressed', c==='front');
  draw();
}
let liveSpeed = 1;
function setLiveSpeed(v){
  liveSpeed = v === 2 ? 2 : 1;
  const b = $('speedBtn');
  if(b){ b.classList.toggle('active', liveSpeed === 2); b.setAttribute('aria-pressed', String(liveSpeed === 2)); }
}
if($('speedBtn')) $('speedBtn').addEventListener('click', () => setLiveSpeed(liveSpeed === 2 ? 1 : 2));
$('sideBtn').addEventListener('click',()=>setCamera('side'));
$('frontBtn').addEventListener('click',()=>setCamera('front'));
/* Mid-race rotate / viewport resize: redraw after layout settles so the
   canvas backing store matches the new stage size. Race sim is time-based
   and is not reset. */
function onViewResize(){
  const go=()=>{ try{ draw(); }catch(e){} };
  go();
  requestAnimationFrame(()=>requestAnimationFrame(go));
}
window.addEventListener('resize', onViewResize);
window.addEventListener('orientationchange', onViewResize);
if(window.visualViewport) visualViewport.addEventListener('resize', onViewResize);

// Prevent selecting locked tracks
document.querySelectorAll('.track-card.locked').forEach(card=>{
  card.addEventListener('click',()=>alert(`${card.querySelector('h3').textContent}: ${trackBy[card.dataset.id] ? trackLockText(trackBy[card.dataset.id]) : 'coming soon'}`));
});

/* ---------------- sound ---------------- */
Sound.init();
/* nit1: the title theme (theme.mp3 = the intro of Jessie's "Volcano Jockey" song) is queued at boot, so the very
   first tap/click/key ANYWHERE starts it. If the browser allows autoplay with sound (returning players with
   media engagement), it starts right away; otherwise the queued track starts on that first gesture. */
Sound.playMusic('theme');
(()=>{ const el = Sound.els.theme; if(!el || Sound.muted) return;
  try{ const p = el.play(); if(p && p.then) p.then(()=>{
      if($('intro').dataset.done){ el.pause(); return; }
      Sound.unlocked = true; Sound.pendingMusic = null; Sound.music = 'theme'; $('intro').classList.add('music-on');
      Sound.prime(Object.keys(Sound.els).filter(k=>k!=='theme'));
    }, ()=>{}); }catch(e){} })();
$('muteBtn').addEventListener('click', ev=>{ ev.stopPropagation(); Sound.setMuted(!Sound.muted);
  // nit1: a first tap on SOUND ON/OFF while the title is up also starts the theme (it used to stop the tap reaching #intro)
  if(!$('intro').dataset.done && !Sound.muted){ Sound.playMusic('theme'); $('intro').classList.add('music-on'); } });
// a tap anywhere on the title (not only ENTER) starts the theme under the intro video
$('intro').addEventListener('click', ()=>{ if(!$('intro').dataset.done){ Sound.playMusic('theme'); $('intro').classList.add('music-on'); } });
/* tap anywhere (Jessie, Dec 19): a tap or click anywhere on the title enters the game, exactly like ALOHA.
   Taps on the title's own buttons (ALOHA, MUSIC) keep their own action; SOUND ON sits outside the title. */
$('intro').addEventListener('click', ev=>{
  if($('intro').dataset.done || (ev.target.closest && ev.target.closest('button, a'))) return;
  $('enterBtn').click();
});
document.addEventListener('keydown', ev=>{
  if((ev.key === 'Enter' || ev.key === ' ') && !$('intro').dataset.done && document.body.classList.contains('intro-open')
     && !(ev.target.closest && ev.target.closest('button, a, input, select, textarea'))){ ev.preventDefault(); $('enterBtn').click(); }
});

/* ---------------- boot ---------------- */
lastWeather = $('weather').value;
$('seed').addEventListener('input', ()=>{ seedTyped = true; });
rollSeed();
document.body.classList.add('intro-open');
bindTeamSelect();
renderTeamSelect();
titleStart();
raceEntries = buildField(seed($('seed').value));
renderTrackPicker();
sim=makeRace(lastSeed,selectedTrack,lastWeather,raceEntries);
draw();
