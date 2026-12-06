import { api, currentSrc } from './common.js';
document.querySelectorAll('[data-plan]').forEach((b) => b.addEventListener('click', async (ev) => {
  ev.preventDefault(); const out = document.getElementById('checkout-msg'); b.disabled = true; out.textContent = 'Opening secure Stripe checkout…';
  try { const key = sessionStorage.getItem('mf_key') || undefined;
    const r = await api('/api/checkout', { method: 'POST', body: { plan: b.dataset.plan, src: currentSrc() }, key });
    localStorage.setItem('mf_claim', r.claim); location.href = r.url;
  } catch (e) { out.textContent = e.message; out.className = 'err'; b.disabled = false; }
}));
