/* ============================================================
   WALLET (wallet v1, Oct 24 2026): "Sync your wallet" + PLAY MONEY KDU.
   Uses the self-hosted <kudoken-wallet> element (/kudoken-wallet.js, built from
   ozone503-maker/kudoken-wallet) only to connect an injected wallet (EIP-6963 or
   window.ethereum) or open Coinbase Wallet. Its own UI stays hidden, so no send form.
   Play money only: a balance in localStorage, guest first, per synced address
   after sync. No transfers, no /api/payout. Everyone earns play KDU now;
   sync a wallet later to claim. Real Kudoken payouts coming soon.
   ============================================================ */
const MJW = {
  KEY: 'mjWallet', BAL: 'mjPlayKDU:',
  get addr(){ try{ return localStorage.getItem(this.KEY) || ''; }catch(e){ return ''; } },
  set addr(a){ try{ a ? localStorage.setItem(this.KEY, a.toLowerCase()) : localStorage.removeItem(this.KEY); }catch(e){} },
  bal(a = this.addr){ a = a || 'guest'; try{ return +localStorage.getItem(this.BAL + a.toLowerCase()) || 0; }catch(e){ return 0; } },
  short(a = this.addr){ return a ? a.slice(0, 6) + '...' + a.slice(-4) : ''; },
  el(){ return document.querySelector('kudoken-wallet'); },
  msg: ''
};
/* guest play KDU earned before sync moves to the synced address, once */
function walletClaimGuest(){
  const a = MJW.addr; if(!a) return;
  try{
    const guest = +localStorage.getItem(MJW.BAL + 'guest') || 0;
    if(guest > 0){
      localStorage.setItem(MJW.BAL + a, String(MJW.bal(a) + guest));
      localStorage.removeItem(MJW.BAL + 'guest');
    }
  }catch(e){}
}
/* award the player's team finish: guest balance unsynced, address balance synced */
function walletAward(place, raceKey){
  walletClaimGuest();
  const a = MJW.addr || 'guest';
  const amt = KDU_PRIZE[place] || KDU_PLAY;
  const done = 'mjPlayKDUrace:' + a;
  try{
    if(raceKey && localStorage.getItem(done) === raceKey) return {amt, bal: MJW.bal(a), dup: true};
    localStorage.setItem(MJW.BAL + a, String(MJW.bal(a) + amt));
    if(raceKey) localStorage.setItem(done, raceKey);
  }catch(e){}
  return {amt, bal: MJW.bal(a)};
}
function walletSlotHTML(){
  const a = MJW.addr;
  if(a) return `<div class="mjw on"><span class="kd-coin" aria-hidden="true">K</span><span class="mjw-addr">${MJW.short(a)}</span><span class="mjw-bal"><b>${MJW.bal(a)}</b> play KDU</span></div>`;
  return `<span class="mjw"><span class="kd-coin" aria-hidden="true">K</span><span class="mjw-bal"><b>${MJW.bal()}</b> play KDU</span></span>` +
    `<button type="button" class="mjw-btn" data-wallet="sync">Sync wallet to claim</button>` +
    (MJW.msg ? `<div class="mjw-msg">${MJW.msg}</div>` : '');
}
function walletRender(){
  walletClaimGuest();
  document.querySelectorAll('.mj-wallet').forEach(s => s.innerHTML = walletSlotHTML());
  document.querySelectorAll('.race-sub').forEach(s => s.textContent = 'earn up to 100 play KDU');
}
async function walletSync(rdns){
  MJW.msg = ''; const el = MJW.el();
  if(!el){ MJW.msg = 'Wallet is still loading, try again'; return walletRender(); }
  await customElements.whenDefined('kudoken-wallet');
  const hasEth = !!window.ethereum || (el.pickProvider && el.pickProvider(true));
  if(!hasEth && !rdns){ walletPicker(true); return; }
  try{ await el.connect(false, rdns); }catch(e){}
  if(el.account){ MJW.addr = el.account; walletPicker(false); }
  else if(!rdns) MJW.msg = 'Wallet not synced, open this page in MetaMask or Coinbase Wallet';
  walletRender();
}
/* no injected wallet: offer the Coinbase Wallet deep link */
function walletPicker(show){
  let s = document.getElementById('walletSheet');
  if(!show){ if(s) s.hidden = true; return; }
  if(!s){ s = document.createElement('div'); s.id = 'walletSheet'; s.className = 'mjw-sheet'; document.body.appendChild(s); }
  s.innerHTML = `<div class="mjw-card"><h3>Sync wallet to claim</h3><p>Your play KDU is saved on this device either way. No wallet found in this browser. Open Monkey Jockey in Coinbase Wallet, or in a browser with MetaMask.</p>
    <button type="button" class="mjw-btn" data-wallet="cb">Open in Coinbase Wallet</button><button type="button" class="mjw-x" data-wallet="close">Not now</button></div>`;
  s.hidden = false;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-wallet]'); if(!b) return;
  const k = b.dataset.wallet;
  if(k === 'sync') walletSync(); else if(k === 'cb') walletSync('coinbase'); else if(k === 'close') walletPicker(false);
});
function walletWatch(){
  const el = MJW.el();
  if(window.ethereum && window.ethereum.on) window.ethereum.on('accountsChanged', a => { MJW.addr = a && a[0] || ''; walletRender(); });
  /* the widget silently reconnects an already-approved wallet: pick that up */
  let n = 0; const t = setInterval(() => { if(el && el.account && el.account.toLowerCase() !== MJW.addr){ MJW.addr = el.account; walletRender(); } if(++n > 20) clearInterval(t); }, 500);
  walletRender();
}
if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', walletWatch); else walletWatch();
