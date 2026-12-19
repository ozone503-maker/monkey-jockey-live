/* High scores: shared board helpers (Oct 18 2026). Files starting with "_" in /api are not deployed as functions.
   Store: Upstash for Redis over its REST API (plain fetch, no npm deps). Reads whichever env names the
   Vercel Marketplace integration injects: KV_REST_API_URL + KV_REST_API_TOKEN (Vercel KV naming) or
   UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN. Not configured = the API answers {enabled:false}
   and the game shows the per-phone "My Best" board instead. No analytics, no cookies; the client IP is
   only used, hashed, as a short-lived rate-limit key.
   All keys live under "mj:hs:" so the board can share a free database with another project safely. */
'use strict';
const crypto = require('crypto');
const V = require('./_verify');

const DOG_IDS = ['meatball','beaux','kira','penny','mike','diva','noodle','ghostbuster'];
const RIDER_IDS = ['shockbot','nonna','ipo','erv','mystery-drone-pilot','monkey-jockey','dinny','fonk'];
/* Punahēle Sprint 900 m: 2,400 simulated finishes (300 seeds x 8, both weathers) all landed in 63.3–68.4 s.
   Anything outside 55–80 s is not a real race. */
const T_MIN = 55, T_MAX = 80;
const NAME_MAX = 12;
const KEEP_ALL = 100, KEEP_DUO = 10;
const RL_MAX = 6, RL_WINDOW = 600;          // 6 saves per 10 minutes per IP
const SEED_RL_MAX = 40;                     // 40 board seeds per 10 minutes per IP (one race takes about a minute)
const TICKET_TTL = 6 * 3600;                // a handed-out seed can be raced and posted within 6 hours
const P = 'mj:hs:';

/* small profanity filter, shared idea with js/highscores.js: normalise leetspeak, strip separators, substring match */
const BAD = ['fuck','shit','cunt','bitch','dick','cock','pussy','nigg','fag','slut','whore','bastard','asshole','penis',
  'vagina','rape','nazi','hitler','retard','twat','wank','porn','tits','boob','kkk','spic','chink','kike','dyke'];
function normName(s){
  return String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[@4]/g, 'a').replace(/3/g, 'e').replace(/[1!|]/g, 'i').replace(/0/g, 'o').replace(/[5$]/g, 's')
    .replace(/7/g, 't').replace(/[^a-z]/g, '');
}
const isRude = s => { const n = normName(s); return BAD.some(w => n.includes(w)); };
/* letters (any script, incl. ʻokina), digits, space, . _ - ' */
function cleanName(s){
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  if(!t || [...t].length > NAME_MAX) return null;
  if(!/^[\p{L}\p{N} ._'ʻ-]+$/u.test(t)) return null;
  if(isRude(t)) return null;
  return t;
}

function cfg(){
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
  return url && token ? {url: url.replace(/\/$/, ''), token} : null;
}
/* run commands as one pipeline round trip; returns the result values */
async function redis(cmds){
  const c = cfg(); if(!c) throw Object.assign(new Error('no store'), {status: 503});
  const r = await fetch(c.url + '/pipeline', {method: 'POST',
    headers: {Authorization: 'Bearer ' + c.token, 'Content-Type': 'application/json'}, body: JSON.stringify(cmds)});
  if(!r.ok) throw Object.assign(new Error('store error ' + r.status), {status: 502});
  const out = await r.json();
  return out.map(x => { if(x.error) throw Object.assign(new Error(x.error), {status: 502}); return x.result; });
}

function allowedOrigin(req){
  const o = req.headers.origin || '';
  if(!o) return true;
  const list = (process.env.ALLOWED_ORIGINS || 'https://monkeyjockey.space,https://www.monkeyjockey.space,https://monkey-jockey-test.vercel.app')
    .split(',').map(s => s.trim()).filter(Boolean);
  return list.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o) || /^https:\/\/monkey-jockey-test(-[a-z0-9-]+)?\.vercel\.app$/.test(o);
}
function send(res, code, obj, cache){
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', cache || 'no-store');
  res.end(JSON.stringify(obj));
}
async function readBody(req){
  if(req.body && typeof req.body === 'object') return req.body;
  if(typeof req.body === 'string'){ try{ return JSON.parse(req.body); }catch(e){ return {}; } }
  const chunks = []; let n = 0;
  for await (const c of req){ n += c.length; if(n > 4096) throw Object.assign(new Error('body too large'), {status: 413}); chunks.push(c); }
  try{ return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); }catch(e){ return {}; }
}
function clientKey(req){
  const ip = String(req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || (req.socket && req.socket.remoteAddress) || '?').split(',')[0].trim();
  return crypto.createHash('sha256').update('mj-hs|' + ip).digest('hex').slice(0, 20);
}
const parse = m => { try{ return JSON.parse(m); }catch(e){ return null; } };
const pub = e => e && ({name: e.name, dog: e.dog, rider: e.rider, time: e.time, date: e.date});

/* board item 13: seed tickets. ticket = "<seed>.<issued unix s>.<hmac hex 32>" */
function ticketKey(){ const c = cfg(); return c ? crypto.createHash('sha256').update('mj-seed-ticket|' + c.token).digest() : null; }
function ticketSig(seed, t){ return crypto.createHmac('sha256', ticketKey()).update(seed + '.' + t).digest('hex').slice(0, 32); }
function ticketFor(seed){ const t = Math.floor(Date.now() / 1000); return seed + '.' + t + '.' + ticketSig(seed, t); }
function ticketCheck(ticket, seed){
  if(!ticketKey() || typeof ticket !== 'string' || ticket.length > 80) return false;
  const m = /^(\d{1,10})\.(\d{9,11})\.([0-9a-f]{32})$/.exec(ticket); if(!m) return false;
  if(Number(m[1]) !== seed) return false;
  const t = Number(m[2]), age = Date.now() / 1000 - t;
  if(!(age >= -60 && age <= TICKET_TTL)) return false;
  const a = Buffer.from(m[3]), b = Buffer.from(ticketSig(seed, t));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/* today's shared daily race (js/daily.js, same formula): Hawaii date, FNV-1a -> seed, about 1 day in 5 rainy.
   Everyone races the same daily seed, so it needs no ticket; scores.js lets each duo post it once per IP per day. */
function dailyDay(offsetDays){ return new Date(Date.now() - 10 * 3600e3 + offsetDays * 86400e3).toISOString().slice(0, 10); }
function dailySeed(day){
  let h = 0x811c9dc5;
  for(const c of 'mj-daily-' + day){ h ^= c.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return (h % 2147483646) + 1;
}
function dailyMatch(seed, weather){                       // today or yesterday (a race that ran past midnight)
  for(const o of [0, -1]){ const d = dailyDay(o), sd = dailySeed(d);
    if(sd === seed && weather === (sd % 5 === 0 ? 'rainy-day' : 'sunny-day')) return d; }
  return null;
}

/* validate a POST body -> entry, or {error}.
   Dec 18 2026 (board item 2): the body must also carry the race seed and weather. The server replays that
   race (api/_verify.js) and stores the replayed time, so a posted time can't be made up. */
function validate(b){
  const name = cleanName(b && b.name);
  if(!name) return {error: 'name'};
  if(!DOG_IDS.includes(b.dog) || !RIDER_IDS.includes(b.rider)) return {error: 'team'};
  const t = Number(b.time);
  if(!Number.isFinite(t) || t < T_MIN || t > T_MAX) return {error: 'time'};
  const sd = Number(b.seed);
  if(!Number.isInteger(sd) || sd < 1 || sd > 4294967295) return {error: 'verify'};
  if(!V.weatherIds().includes(b.weather)) return {error: 'verify'};
  const daily = dailyMatch(sd, b.weather);
  if(!daily && !ticketCheck(b.ticket, sd)) return {error: 'ticket'};   // board item 13: only seeds the server handed out, or today's daily
  const run = V.replay(sd, b.weather, b.dog, b.rider);
  if(!run || Math.abs(run.time - t) > V.TOLERANCE) return {error: 'verify'};
  const time = Math.round(run.time * 1000) / 1000;
  if(time < T_MIN || time > T_MAX) return {error: 'time'};
  return {entry: {id: crypto.randomBytes(6).toString('hex'), name, dog: b.dog, rider: b.rider,
    time, seed: sd, weather: b.weather, date: new Date().toISOString().slice(0, 10)}, seed: sd, daily};
}

module.exports = {DOG_IDS, RIDER_IDS, T_MIN, T_MAX, NAME_MAX, KEEP_ALL, KEEP_DUO, RL_MAX, RL_WINDOW, P,
  SEED_RL_MAX, TICKET_TTL, ticketFor, ticketCheck, dailyDay, dailySeed, dailyMatch,
  cleanName, isRude, cfg, redis, allowedOrigin, send, readBody, clientKey, parse, pub, validate};
