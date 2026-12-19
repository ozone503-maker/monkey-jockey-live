/* Leaderboard verification (Dec 18 2026, Claude Duet, README board item 2).
   Races are deterministic: same seed + team + weather = same race. So the server does not trust the
   posted time. It rebuilds the field exactly like js/ui.js buildField, runs the game's own simulation
   (js/core.js rng, js/data.js, js/systems.js, js/race.js) at the game's fixed 1/30 s step, and reads the
   player's finish time. The board stores THAT time. A posted time further than TOLERANCE from it is rejected.
   Tolerance covers tiny floating-point differences between browser engines (Safari vs Chrome Math.pow/cos).
   Files starting with "_" in /api are helpers, not functions. */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const TOLERANCE = 0.1;           // seconds
const PLAYER_ID = 'e1';          // js/ui.js
const STEP = 1 / 30;             // js/ui.js loop and js/replay.js
const FILES = ['data.js', 'core.js', 'systems.js', 'race.js'];   // index.html order

let CTX = null;
function context(){
  if(CTX) return CTX;
  const stubEl = {getContext: () => ({}), addEventListener(){}, style: {}, classList: {add(){}, remove(){}, toggle(){}}};
  const sandbox = {console, Math, Number, Object, Array, JSON, Infinity, NaN,
    document: {getElementById: () => stubEl, querySelector: () => stubEl, body: stubEl},
    window: {}, performance: {now: () => 0}};
  vm.createContext(sandbox);
  for(const f of FILES){
    const src = fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8');
    vm.runInContext(src, sandbox, {filename: f});
  }
  // the race calls these UI hooks when the last dog crosses; on the server they do nothing
  vm.runInContext(`function showResults(){} function dumpSystemLog(){}
    function __shuffled(list, r){ const a = list.slice();
      for(let i=a.length-1;i>0;i--){ const j=Math.floor(r()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
    function __field(s, dogId, riderId){                       /* copy of js/ui.js buildField */
      const r = rng32(s ^ 0x9E3779B9);
      const dogs = __shuffled(DOGS.filter(d=>d.id!==dogId), r);
      const riders = __shuffled(RIDERS.filter(x=>x.id!==riderId), r);
      const field = [{entrantId:'${PLAYER_ID}', dogId, riderId}];
      for(let i=0;i<dogs.length;i++) field.push({entrantId:'e'+(i+2), dogId:dogs[i].id, riderId:riders[i].id});
      return field;
    }
    function __run(s, weather, dogId, riderId){
      s = seed(s);
      sim = makeRace(s, 'punahele', weather, __field(s, dogId, riderId));
      let n = 0;
      while(!sim.done && n < 9000){ step(${STEP}); n++; }      /* 9000 steps = 300 s, far past any real race */
      const me = sim.finishOrder.find(r => r.entrantId === '${PLAYER_ID}');
      return me && me.finish > 0 ? {time: me.finish, place: sim.finishOrder.indexOf(me) + 1} : null;
    }`, sandbox, {filename: 'verify-glue.js'});
  return (CTX = sandbox);
}

/* -> {time, place} for that race, or null */
function replay(seedVal, weather, dog, rider){
  const c = context();
  c.__in = [seedVal, weather, dog, rider];
  return vm.runInContext('__run(...__in)', c);
}

function weatherIds(){ return vm.runInContext('Object.keys(WEATHER)', context()); }

module.exports = {replay, weatherIds, TOLERANCE};
