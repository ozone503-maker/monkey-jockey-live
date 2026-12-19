/* GET /api/seed -> {enabled:true, seed, ticket} | {enabled:false}
   Board item 13 (Dec 19 2026, Claude Duet): the shared board only takes races on a seed the server
   handed out, and each handed-out seed counts once. Stops "type a known fast seed, post it forever".
   The ticket is an HMAC of seed + issue time (api/_scores.js ticketFor/ticketCheck), keyed off the
   existing KV token, so there is no new env var. Same origin rules and rate-limit store as the board. */
'use strict';
const crypto = require('crypto');
const S = require('./_scores');

module.exports = async function handler(req, res){
  if(req.method !== 'GET'){ res.setHeader('Allow', 'GET'); return S.send(res, 405, {error: 'method not allowed'}); }
  if(!S.allowedOrigin(req)) return S.send(res, 403, {error: 'origin not allowed'});
  if(!S.cfg()) return S.send(res, 200, {enabled: false});
  try{
    const rl = S.P + 'rl:seed:' + S.clientKey(req);
    const [n] = await S.redis([['INCR', rl], ['EXPIRE', rl, String(S.RL_WINDOW), 'NX']]);
    if(n > S.SEED_RL_MAX) return S.send(res, 429, {error: 'slow down', enabled: true});
    const seed = (crypto.randomBytes(4).readUInt32BE(0) % 2147483646) + 1;   // js/ui.js freshSeed range
    return S.send(res, 200, {enabled: true, seed, ticket: S.ticketFor(seed)});
  }catch(e){
    return S.send(res, e.status || 500, {error: 'seed unavailable', enabled: true});
  }
};
