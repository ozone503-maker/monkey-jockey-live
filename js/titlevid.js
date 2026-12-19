/* ============================================================
   TITLEVID — the title screen's top-half clip sequence (vid, Oct 18 2026).
   Jessie's cinematic clips play in order and loop (5-1-2-3-4-5...; title-5 = v8, 13.1 s, the rest 8 s), muted,
   playsinline, no audio track in the files. Two stacked <video>s in #intro:
   the visible one plays while the other preloads ONLY the next clip; ~0.35 s
   before the end the next one starts on top and crossfades in over 0.3 s.
   Clip 1 is already in index.html (autoplay + poster) so it starts before any
   script runs. Nothing in the game waits on this: if a clip is late or the
   phone refuses autoplay, the current clip just repeats / the poster shows.
   Music is separate (theme.mp3, a 16.1 s loop, js/audio.js + ui.js).
   To grow the set (e.g. 6 x 8 s = 48 s ~ 3 theme loops of 16.1 s = 48.3 s),
   just add files to TITLE_CLIPS. pos = optional object-position per clip.
   ============================================================ */
const TITLE_CLIPS = [
  {src:'assets/video/title-5.mp4'},   // v8 (Oct 18): newest Flow clip, 13.1 s, plays FIRST (index.html #introVid src + poster)
  // {src:'assets/video/title-6.mp4'},
];
const TITLE_FADE = 0.3;     // s, crossfade length (matches .intro video.iv transition in main.css)
const TITLE_LEAD = 0.35;    // s before the end of the current clip to start the next one

const TitleVid = (()=>{
  const S = {vids:[], cur:0, idx:0, nextReady:false, raf:0, on:false, fadeT:0};
  const el = id => document.getElementById(id);
  const tryPlay = v => { try{ const p = v.play(); if(p && p.catch) p.catch(()=>{}); }catch(e){} };
  const nextIdx = () => (S.idx + 1) % TITLE_CLIPS.length;
  const setPos = (v, i) => { v.style.objectPosition = TITLE_CLIPS[i].pos || ''; };

  function queueNext(){                  // preload ONLY the next clip into the hidden element
    const n = nextIdx(), v = S.vids[1 - S.cur];
    S.nextReady = false;
    if(v.dataset.clip === String(n) && v.readyState >= 3){ S.nextReady = true; return; }
    v.dataset.clip = String(n);
    v.preload = 'auto'; v.src = TITLE_CLIPS[n].src; setPos(v, n); v.load();
  }
  function swap(){
    const a = S.vids[S.cur], b = S.vids[1 - S.cur];
    try{ b.currentTime = 0; }catch(e){}
    tryPlay(b);
    a.classList.remove('top'); b.classList.remove('snap');
    b.classList.add('top', 'on');          // incoming sits on top and fades in over the still-playing outgoing clip
    S.cur = 1 - S.cur; S.idx = Number(b.dataset.clip);
    clearTimeout(S.fadeT);
    S.fadeT = setTimeout(()=>{             // after the fade: retire the old one and reuse it for the clip after next
      a.classList.add('snap'); a.classList.remove('on'); a.pause();
      if(S.on) queueNext();
    }, TITLE_FADE*1000 + 60);
  }
  function tick(){
    if(!S.on) return;
    const a = S.vids[S.cur], d = a.duration;
    if(TITLE_CLIPS.length > 1 && S.nextReady && d && isFinite(d) && a.currentTime >= d - TITLE_LEAD) swap();
    S.raf = requestAnimationFrame(tick);
  }
  function init(){
    const a = el('introVid'), b = el('introVid2');
    if(!a || !b) return;
    S.vids = [a, b]; S.on = true; S.cur = 0; S.idx = 0;
    a.dataset.clip = '0'; setPos(a, 0);
    if(TITLE_CLIPS.length < 2){ a.loop = true; tryPlay(a); return; }
    S.vids.forEach(v=>{
      v.addEventListener('canplaythrough', ()=>{ if(v !== S.vids[S.cur]) S.nextReady = true; });
      v.addEventListener('canplay',        ()=>{ if(v !== S.vids[S.cur]) S.nextReady = true; });
      // next clip late (slow network): repeat the current one rather than freeze; swap on its next pass
      v.addEventListener('ended', ()=>{ if(v === S.vids[S.cur] && S.on){ try{ v.currentTime = 0; }catch(e){} tryPlay(v); } });
    });
    // start preloading clip 2 once clip 1 is actually playing (clip 1 gets the bandwidth first)
    const kick = ()=>{ if(S.on && !b.dataset.clip) queueNext(); };
    if(!a.paused && a.readyState >= 3) kick(); else { a.addEventListener('playing', kick, {once:true}); setTimeout(kick, 4000); }
    tryPlay(a);
    // phones that refuse muted autoplay (low-power mode): the first tap on the title starts it
    const intro = el('intro'); if(intro) intro.addEventListener('pointerdown', ()=>{ if(S.on){ const v = S.vids[S.cur]; if(v.paused) tryPlay(v); } });
    S.raf = requestAnimationFrame(tick);
  }
  function stop(){                         // title gone: pause both and drop any pending preload
    S.on = false; cancelAnimationFrame(S.raf); clearTimeout(S.fadeT);
    S.vids.forEach((v,k)=>{ v.pause(); if(k !== S.cur){ v.removeAttribute('src'); v.load(); } });
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  return {stop, state:S};
})();
window.TitleVid = TitleVid;
