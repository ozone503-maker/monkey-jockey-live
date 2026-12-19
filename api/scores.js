/* GET  /api/scores[?dog=ID&rider=ID] -> {enabled, day, top:[10 fastest], duos:[best per dog+rider], daily:[top 10 of today's daily race], duo?:[top 10 for that duo]}
   POST /api/scores {name, dog, rider, time, seed, weather, ticket} -> {ok, rank, duoRank, entry}; time is re-checked by replaying the seed (api/_verify.js)
   Not configured (no Redis env) -> {enabled:false}; the game falls back to the per-phone board. See api/_scores.js. */
'use strict';
const S = require('./_scores');

module.exports = async function handler(req, res){
  if(req.method !== 'GET' && req.method !== 'POST'){ res.setHeader('Allow', 'GET, POST'); return S.send(res, 405, {error: 'method not allowed'}); }
  if(!S.allowedOrigin(req)) return S.send(res, 403, {error: 'origin not allowed'});
  if(!S.cfg()) return S.send(res, req.method === 'GET' ? 200 : 503, {enabled: false});
  try{
    if(req.method === 'GET') return await getBoard(req, res);
    return await postScore(req, res);
  }catch(e){
    return S.send(res, e.status || 500, {error: e.status === 413 ? 'too large' : 'board unavailable', enabled: true});
  }
};

async function getBoard(req, res){
  const q = req.query || Object.fromEntries(new URL(req.url, 'http://x').searchParams);
  const today = S.dailyDay(0);
  const cmds = [['ZRANGE', S.P + 'all', '0', '9'], ['HVALS', S.P + 'best'], ['ZRANGE', S.P + 'daily:' + today, '0', '9']];
  const one = S.DOG_IDS.includes(q.dog) && S.RIDER_IDS.includes(q.rider);
  if(one) cmds.push(['ZRANGE', S.P + 'duo:' + q.dog + '|' + q.rider, '0', String(S.KEEP_DUO - 1)]);
  const [top, best, daily, duo] = await S.redis(cmds);
  const out = {enabled: true, day: today,
    daily: (daily || []).map(S.parse).filter(Boolean).map(S.pub),
    top: (top || []).map(S.parse).filter(Boolean).map(S.pub),
    duos: (best || []).map(S.parse).filter(Boolean).sort((a, b) => a.time - b.time).map(S.pub)};
  if(one) out.duo = (duo || []).map(S.parse).filter(Boolean).map(S.pub);
  // short CDN cache: keeps a busy board inside the free 500k commands/month
  return S.send(res, 200, out, 'public, max-age=0, s-maxage=15, stale-while-revalidate=30');
}

async function postScore(req, res){
  const v = S.validate(await S.readBody(req));
  if(v.error) return S.send(res, 400, {error: v.error});
  const rl = S.P + 'rl:' + S.clientKey(req);
  const [n] = await S.redis([['INCR', rl], ['EXPIRE', rl, String(S.RL_WINDOW), 'NX']]);
  if(n > S.RL_MAX) return S.send(res, 429, {error: 'slow down'});
  // board item 13: each handed-out seed goes on the board once; the daily race once per duo per IP per day
  const used = v.daily ? S.P + 'tk:daily:' + v.daily + ':' + v.entry.dog + '|' + v.entry.rider + ':' + S.clientKey(req) : S.P + 'tk:' + v.seed;
  const [fresh] = await S.redis([['SET', used, '1', 'NX', 'EX', String(S.TICKET_TTL)]]);
  if(fresh !== 'OK') return S.send(res, 409, {error: 'used'});
  const e = v.entry, m = JSON.stringify(e), duoField = e.dog + '|' + e.rider, duoKey = S.P + 'duo:' + duoField;
  const [, , rank, , , duoRank, , prevBest] = await S.redis([
    ['ZADD', S.P + 'all', String(e.time), m],
    ['ZREMRANGEBYRANK', S.P + 'all', String(S.KEEP_ALL), '-1'],
    ['ZRANK', S.P + 'all', m],
    ['ZADD', duoKey, String(e.time), m],
    ['ZREMRANGEBYRANK', duoKey, String(S.KEEP_DUO), '-1'],
    ['ZRANK', duoKey, m],
    ['ECHO', '-'],
    ['HGET', S.P + 'best', duoField]
  ]);
  const pb = S.parse(prevBest);
  if(!pb || e.time < pb.time) await S.redis([['HSET', S.P + 'best', duoField, m]]);
  // today's daily race gets its own board (TODAY tab), kept 3 days
  if(v.daily){ const dk = S.P + 'daily:' + v.daily;
    await S.redis([['ZADD', dk, String(e.time), m], ['ZREMRANGEBYRANK', dk, String(S.KEEP_ALL), '-1'], ['EXPIRE', dk, String(3 * 86400)]]); }
  return S.send(res, 200, {ok: true, entry: S.pub(e),
    rank: rank === null || rank === undefined ? null : rank + 1,
    duoRank: duoRank === null || duoRank === undefined ? null : duoRank + 1});
}
