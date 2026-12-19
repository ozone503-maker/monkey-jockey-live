/* ============================================================
   DAILY RACE + STREAK (Dec 18 2026, Claude Duet, README board item 7).
   One shared race a day: the seed and weather come from the date in Hawaiʻi (UTC-10, no DST),
   so every player who taps TODAY'S RACE gets the same course and conditions that day.
   Finishing it (a live race, not a replay) counts toward a daily streak kept on this phone.
   UI/meta only: the race engine is untouched, and the seed goes through the normal seed box,
   so challenge links, replays and score verification all work as for any typed seed.
   ============================================================ */
const DAILY_KEY = 'mj_daily_v1';
function dailyDay(offsetDays = 0){                       // YYYY-MM-DD in Hawaiʻi
  return new Date(Date.now() - 10 * 3600e3 + offsetDays * 86400e3).toISOString().slice(0, 10);
}
function dailySeed(day = dailyDay()){                    // FNV-1a of the date -> 1..2147483646 (freshSeed's range)
  let h = 0x811c9dc5;
  for(const c of 'mj-daily-' + day){ h ^= c.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return (h % 2147483646) + 1;
}
const dailyWeather = (day = dailyDay()) => (dailySeed(day) % 5 === 0 ? 'rainy-day' : 'sunny-day');   // about 1 day in 5 is wet
function dailyLoad(){ try{ const d = JSON.parse(localStorage.getItem(DAILY_KEY) || '{}'); return d && typeof d === 'object' ? d : {}; }catch(e){ return {}; } }
function dailyStreak(){                                  // current streak, 0 if the last daily was before yesterday
  const d = dailyLoad();
  return d.last === dailyDay() || d.last === dailyDay(-1) ? (d.streak || 0) : 0;
}
/* called from showResults for live races: counts today's daily once */
function dailyOnFinish(){
  if(!sim || sim.seed !== dailySeed() || lastWeather !== dailyWeather()) return;
  const d = dailyLoad(), today = dailyDay();
  if(d.last === today) return;
  const streak = d.last === dailyDay(-1) ? (d.streak || 0) + 1 : 1;
  try{ localStorage.setItem(DAILY_KEY, JSON.stringify({last: today, streak, best: Math.max(streak, d.best || 0)})); }catch(e){}
  dailyRender();
  if(typeof shareToast === 'function') shareToast(streak > 1 ? `Daily race done, ${streak} days in a row!` : 'Daily race done! Come back tomorrow for a new one.');
}
function dailyRender(){
  const done = dailyLoad().last === dailyDay(), n = dailyStreak();
  document.querySelectorAll('#dailyBtn, #dailyBtn2').forEach(b => {
    // keep the daily badge icon (art-v2) that sits before the label
    const badge = b.querySelector('.daily-badge');
    b.textContent = done ? "TODAY'S RACE ✓" : "TODAY'S RACE";
    if(badge) b.prepend(badge);
  });
  document.querySelectorAll('.daily-streak').forEach(s => {
    s.textContent = n ? `${n} day streak` : 'Same race for everyone today';
    if(n){                                   // streak flame icon (art-v2), only while a streak is alive
      const f = document.createElement('img');
      f.className = 'streak-flame'; f.src = 'assets/art-v2/streak-flame.webp'; f.alt = ''; f.setAttribute('aria-hidden', 'true'); f.decoding = 'async';
      s.prepend(f);
    }
  });
}
/* load today's seed + weather into the normal controls; the player still taps RACE */
function dailyPick(){
  $('seed').value = dailySeed(); seedTyped = true;
  $('weather').value = dailyWeather();
  if(typeof refreshPreview === 'function') refreshPreview();
  if(typeof shareToast === 'function') shareToast("Today's race is set. Pick your team and tap RACE.");
}
(() => {
  document.querySelectorAll('#dailyBtn, #dailyBtn2').forEach(b =>
    b.addEventListener('click', dailyPick));
  dailyRender();
})();
