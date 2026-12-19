/* ============================================================
   HIGH SCORES (Oct 18 2026). Jessie: after a race players type their name and the game
   remembers the top times for each dog + rider duo.
   - The time saved is YOUR team's finish time, sim.finishOrder[i].finish (seconds, the exact
     crossing time race.js resolves inside the step). Live races only: replays never save.
   - "My Best": per-phone board in localStorage (top 10 per duo + overall top 10 view).
   - "Everyone" / "Top Duos": shared board from /api/scores (api/scores.js). If the API is not
     set up or offline, the game quietly shows the per-phone board instead.
   No analytics, no cookies. Render/UI only: the race engine is untouched.
   ============================================================ */
const HS_KEY = 'mj_hs_v1', HS_NAME_KEY = 'mj_hs_name', HS_API = 'api/scores', HS_NAME_MAX = 12;
const HS_BAD = ['fuck','shit','cunt','bitch','dick','cock','pussy','nigg','fag','slut','whore','bastard','asshole','penis',
  'vagina','rape','nazi','hitler','retard','twat','wank','porn','tits','boob','kkk','spic','chink','kike','dyke'];
let HS_PENDING = null;            // {dog, rider, time} of the race waiting for a name
let HS_TAB = 'duos';
let HS_SHARED = null;             // last good shared board (or {enabled:false})
/* board item 13 (Dec 19 2026): the shared board only takes races on a seed the server handed out
   (api/seed.js). rollSeed() asks for one; it replaces the local random seed if it lands before the
   player types a seed or starts the race. start() takes the ticket for that race. Typed seeds,
   challenge links and replays still race and still save to MY BEST, just not to the shared board. */
let HS_TICKET = null;             // {seed, ticket} waiting in the seed box
let HS_RACE_TICKET = null;        // ticket of the race being run
async function hsSeedTicket(){
  HS_TICKET = null;
  try{
    const r = await fetch('api/seed', {headers: {Accept: 'application/json'}, cache: 'no-store'});
    const j = r.ok ? await r.json() : null;
    if(!j || !j.enabled || !j.ticket || running || seedTyped) return;
    $('seed').value = j.seed; HS_TICKET = {seed: j.seed, ticket: j.ticket};
    if(typeof refreshPreview === 'function') refreshPreview();
  }catch(e){}
}
function hsTakeTicket(s){
  HS_RACE_TICKET = HS_TICKET && HS_TICKET.seed === s ? HS_TICKET.ticket : null;
  HS_TICKET = null;
}

const hsEsc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function hsNorm(s){
  return String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[@4]/g, 'a').replace(/3/g, 'e').replace(/[1!|]/g, 'i').replace(/0/g, 'o').replace(/[5$]/g, 's')
    .replace(/7/g, 't').replace(/[^a-z]/g, '');
}
/* same rules as the server (api/_scores.js cleanName) so the player hears "no" before sending */
function hsCleanName(s){
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  if(!t) return {err: 'Type a name first.'};
  if([...t].length > HS_NAME_MAX) return {err: `Max ${HS_NAME_MAX} characters.`};
  if(!/^[\p{L}\p{N} ._'ʻ-]+$/u.test(t)) return {err: 'Letters, numbers and spaces only.'};
  const n = hsNorm(t);
  if(HS_BAD.some(w => n.includes(w))) return {err: 'Try a friendlier name.'};
  return {name: t};
}

/* ---------- per-phone board ---------- */
function hsLoad(){ try{ const a = JSON.parse(localStorage.getItem(HS_KEY) || '[]'); return Array.isArray(a) ? a : []; }catch(e){ return []; } }
function hsSaveLocal(entry){
  const all = hsLoad(); all.push(entry);
  const byDuo = {};
  all.sort((a, b) => a.time - b.time).forEach(e => { (byDuo[e.dog + '|' + e.rider] ||= []).push(e); });
  const kept = Object.values(byDuo).flatMap(l => l.slice(0, 10)).sort((a, b) => a.time - b.time);
  try{ localStorage.setItem(HS_KEY, JSON.stringify(kept)); }catch(e){}
  return {rank: kept.indexOf(entry) + 1,
    duoRank: byDuo[entry.dog + '|' + entry.rider].indexOf(entry) + 1};
}
function hsLocalBoard(){
  const all = hsLoad().sort((a, b) => a.time - b.time), seen = {}, duos = [];
  all.forEach(e => { const k = e.dog + '|' + e.rider; if(!seen[k]){ seen[k] = 1; duos.push(e); } });
  return {top: all.slice(0, 10), duos};
}

/* ---------- shared board ---------- */
async function hsFetch(){
  try{
    const r = await fetch(HS_API, {headers: {Accept: 'application/json'}});
    const j = r.ok ? await r.json() : null;
    HS_SHARED = j && j.enabled ? j : {enabled: false};
  }catch(e){ HS_SHARED = {enabled: false}; }
  return HS_SHARED;
}
async function hsPost(entry, race){
  try{
    const r = await fetch(HS_API, {method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({name: entry.name, dog: entry.dog, rider: entry.rider, time: entry.time,
        seed: race && race.seed, weather: race && race.weather, ticket: race && race.ticket})});
    const j = await r.json().catch(() => ({}));
    if(r.ok && j.ok) return j;
    return {failed: true, status: r.status, error: j.error};
  }catch(e){ return {failed: true}; }
}

/* ---------- name entry, injected under the podium ---------- */
function hsOnFinish(){
  const me = sim.finishOrder.find(r => r.entrantId === PLAYER_ID);
  if(!me || !(me.finish > 0)) return;
  HS_PENDING = {dog: me.dog.id, rider: me.rider.id, time: Math.round(me.finish * 1000) / 1000,
    seed: sim.seed, weather: lastWeather, ticket: HS_RACE_TICKET};   // items 2 + 13: server replays this race, ticket proves the seed
  /* crew fix 2026-12-18 (item 4): MY BEST used to save only if the player typed a name and
     tapped SAVE, so most finishes never landed. Save the local best the moment the race
     ends (under the remembered name, or "You"); the name form below just renames this
     entry and posts it to the shared board. */
  HS_PENDING.localEntry = {name: (localStorage.getItem(HS_NAME_KEY) || 'You'),
    dog: HS_PENDING.dog, rider: HS_PENDING.rider, time: HS_PENDING.time,
    date: new Date().toISOString().slice(0, 10)};
  hsSaveLocal(HS_PENDING.localEntry);
  let droppedAuto = false;
  const local = hsLoad().filter(e => {
      if(e.dog !== me.dog.id || e.rider !== me.rider.id) return false;
      if(!droppedAuto && e.time === HS_PENDING.time && e.date === HS_PENDING.localEntry.date &&
         e.name === HS_PENDING.localEntry.name){ droppedAuto = true; return false; }
      return true;
    }).sort((a, b) => a.time - b.time);
  const pb = local[0], isPB = !pb || HS_PENDING.time < pb.time;
  const box = document.createElement('div');
  box.className = 'hs-entry'; box.id = 'hsEntry';
  box.innerHTML = `<div class="hs-k">⏱ Your time</div>
    <div class="hs-time">${HS_PENDING.time.toFixed(3)}s</div>
    <div class="hs-duo"><img src="${faceFor('dogs', me.dog.id)}" alt=""><img src="${faceFor('riders', me.rider.id)}" alt="">
      <span>${hsEsc(me.dog.name)} + ${hsEsc(me.rider.name)}</span></div>
    ${isPB ? `<div class="hs-pb">${pb ? `NEW BEST for this duo! (was ${pb.time.toFixed(3)}s)` : 'First time for this duo!'}</div>`
           : `<div class="hs-sub">Duo best on this phone: ${pb.time.toFixed(3)}s</div>`}
    <form class="hs-form" autocomplete="off">
      <input id="hsName" name="name" maxlength="${HS_NAME_MAX}" placeholder="Your name" enterkeyhint="done"
        autocapitalize="words" spellcheck="false" value="${hsEsc(localStorage.getItem(HS_NAME_KEY) || '')}" aria-label="Your name for the high score board">
      <button type="submit" class="primary">SAVE</button>
    </form>
    <div class="hs-msg" id="hsMsg" role="status"></div>
    <button type="button" class="hs-link" data-hs="board">🏆 HIGH SCORES</button>`;
  const pod = $('results').querySelector('.res-actions');
  $('results').insertBefore(box, pod.nextSibling);   // nit1: REPLAY / SHARE CLIP stay right under the podium, name entry below them
  box.querySelector('form').addEventListener('submit', hsSubmit);
  box.querySelector('[data-hs="board"]').addEventListener('click', () => hsOpenBoard());
}
async function hsSubmit(ev){
  ev.preventDefault();
  if(!HS_PENDING) return;
  const msg = $('hsMsg'), c = hsCleanName($('hsName').value);
  if(c.err){ msg.textContent = c.err; msg.className = 'hs-msg bad'; return; }
  const entry = {name: c.name, dog: HS_PENDING.dog, rider: HS_PENDING.rider, time: HS_PENDING.time,
    date: new Date().toISOString().slice(0, 10)};
  const race = {seed: HS_PENDING.seed, weather: HS_PENDING.weather, ticket: HS_PENDING.ticket};
  const auto = HS_PENDING.localEntry;
  HS_PENDING = null;
  try{ localStorage.setItem(HS_NAME_KEY, c.name); }catch(e){}
  /* rename the auto-saved local entry in place so MY BEST never double-counts one finish */
  let loc = null;
  if(auto){
    const all = hsLoad();
    const i = all.findIndex(e => e.dog === auto.dog && e.rider === auto.rider &&
      e.time === auto.time && e.date === auto.date && e.name === auto.name);
    if(i >= 0){ all[i].name = c.name;
      try{ localStorage.setItem(HS_KEY, JSON.stringify(all)); }catch(e){}
      const sorted = all.slice().sort((a, b) => a.time - b.time);
      loc = {rank: sorted.indexOf(all[i]) + 1,
             duoRank: sorted.filter(e => e.dog === entry.dog && e.rider === entry.rider).indexOf(all[i]) + 1};
    }
  }
  if(!loc) loc = hsSaveLocal(entry);
  const form = ev.target; form.querySelectorAll('input,button').forEach(x => x.disabled = true);
  msg.className = 'hs-msg ok';
  msg.textContent = `Saved! #${loc.duoRank} for this duo on your phone.`;
  const sh = await hsPost(entry, race);
  if(!sh.failed){
    msg.textContent = `Saved! #${sh.duoRank} for this duo, #${sh.rank} for everyone.`;
    HS_SHARED = null;                           // refetch on next open
  }else if(sh.status === 429){
    msg.textContent += ' (Shared board: too many saves, try later.)';
  }else if(sh.status === 400 && sh.error === 'ticket'){
    msg.textContent += ' (Typed and challenge seeds stay off the shared board.)';
  }else if(sh.status === 409){
    msg.textContent += ' (This race is already on the shared board.)';
  }else if(sh.status === 400 && sh.error === 'verify'){
    msg.textContent += ' (Shared board could not check this race.)';
  }else if(sh.status === 400){
    msg.textContent += ' (Shared board said no to that name.)';
  }
  form.hidden = true;
}

/* ---------- scoreboard sheet ---------- */
function hsRow(e, i){
  const d = dogBy[e.dog], r = riderBy[e.rider];
  return `<li class="${i < 3 ? 'top' + (i + 1) : ''}"><b class="hs-rk">${i + 1}</b>
    <span class="hs-faces"><img src="${faceFor('dogs', e.dog)}" alt=""><img src="${faceFor('riders', e.rider)}" alt=""></span>
    <span class="hs-who"><strong>${hsEsc(e.name)}</strong><small>${hsEsc(d ? d.name : e.dog)} + ${hsEsc(r ? (r.short || r.name) : e.rider)}</small></span>
    <span class="hs-t">${Number(e.time).toFixed(3)}s<small>${hsEsc(e.date || '')}</small></span></li>`;
}
function hsList(list, empty){ return list.length ? `<ol class="hs-list">${list.map(hsRow).join('')}</ol>` : `<p class="hs-empty">${empty}</p>`; }
function hsRenderBoard(){
  const el = $('scoreSheet'); if(!el) return;
  const loc = hsLocalBoard(), sh = HS_SHARED;
  const shared = sh && sh.enabled, loading = sh === null;
  const src = shared ? sh : loc;
  const note = loading ? '<p class="hs-note">Loading the shared board…</p>'
    : shared ? '' : '<p class="hs-note">Shared board is offline, showing times from this phone.</p>';
  let body;
  if(HS_TAB === 'duos') body = (HS_TAB === 'duos' && !loading ? note : '') + hsList(src.duos, 'No times yet. Race and save your name!');
  else if(HS_TAB === 'all') body = (!loading ? note : '') + hsList(src.top, 'No times yet. Race and save your name!');
  else if(HS_TAB === 'daily') body = shared ? hsList(sh.daily || [], "No times yet today. Tap TODAY'S RACE, race it, and save your name!")
    : (!loading ? '<p class="hs-note">The daily board needs the shared board, which is offline right now.</p>' : '');
  else body = `<h4 class="hs-h">Top 10 on this phone</h4>${hsList(loc.top, 'No saved times on this phone yet.')}
    <h4 class="hs-h">Best per duo</h4>${hsList(loc.duos, '—')}`;
  if(loading && HS_TAB !== 'mine') body = note;
  const tab = (id, label) => `<button type="button" role="tab" class="hs-tab${HS_TAB === id ? ' on' : ''}" data-tab="${id}" aria-selected="${HS_TAB === id}">${label}</button>`;
  el.innerHTML = `<div class="sh-card hs-card" role="dialog" aria-modal="true" aria-label="High scores">
    <button type="button" class="sh-x" data-hs="close" aria-label="Close">✕</button>
    <div class="ch-k">PUNAHĒLE SPRINT, 900 m</div><h3>🏆 HIGH SCORES</h3>
    <div class="hs-tabs" role="tablist">${tab('daily', 'TODAY')}${tab('duos', 'TOP DUOS')}${tab('all', 'EVERYONE')}${tab('mine', 'MY BEST')}</div>
    <div class="hs-body">${body}</div></div>`;
}
function hsOpenBoard(tab){
  const el = $('scoreSheet'); if(!el) return;
  if(tab) HS_TAB = tab;
  el.hidden = false;
  hsRenderBoard();
  hsFetch().then(() => { if(!el.hidden) hsRenderBoard(); });
}
function hsCloseBoard(){ const el = $('scoreSheet'); if(el) el.hidden = true; }

(function hsBind(){
  const el = $('scoreSheet');
  if(el) el.addEventListener('click', ev => {
    if(ev.target === el) return hsCloseBoard();
    const t = ev.target.closest && ev.target.closest('[data-tab],[data-hs]');
    if(!t) return;
    if(t.dataset.hs === 'close') return hsCloseBoard();
    if(t.dataset.tab){ HS_TAB = t.dataset.tab; hsRenderBoard(); }
  });
  document.addEventListener('keydown', ev => { if(ev.key === 'Escape') hsCloseBoard(); });
  ['hsTitleBtn', 'hsMenuBtn'].forEach(id => { const b = $(id); if(b) b.addEventListener('click', ev => { ev.stopPropagation(); hsOpenBoard(); }); });
})();

if(!seedTyped) hsSeedTicket();   // board item 13: first race of the visit
