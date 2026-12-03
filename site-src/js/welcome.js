import { api, $ } from './common.js';
const claim = localStorage.getItem('mf_claim'); const out = $('#welcome-msg'); let tries = 0;
async function poll() {
  if (!claim) { out.textContent = 'We could not find your checkout in this browser. Email support with your Stripe receipt and we will issue your key.'; return; }
  try { const r = await api('/api/claim', { method: 'POST', body: { claim } });
    if (r.status === 'ready') { localStorage.removeItem('mf_claim'); sessionStorage.setItem('mf_key', r.api_key); $('#key').textContent = r.api_key; $('#key-box').hidden = false; out.textContent = 'Payment confirmed. Your ' + r.plan + ' plan is active.'; return; }
    if (r.status === 'upgraded') { localStorage.removeItem('mf_claim'); out.innerHTML = 'Payment confirmed. Your account is now on ' + r.plan + '. <a href="/app/">Open the dashboard</a>.'; return; }
    if (r.status === 'already_redeemed') { out.textContent = 'This purchase was already claimed. Use the key you saved, or rotate it from the dashboard.'; return; }
  } catch (e) { out.textContent = e.message; }
  if (++tries < 40) { out.textContent = 'Waiting for Stripe to confirm your payment… (' + tries + ')'; setTimeout(poll, 3000); }
  else out.textContent = 'Stripe has not confirmed yet. Keep this tab open and refresh in a minute, or email support with your receipt.';
}
poll();
$('#copy')?.addEventListener('click', () => navigator.clipboard.writeText($('#key').textContent));
