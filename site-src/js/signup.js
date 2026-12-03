import { api, $, say } from './common.js';
$('#signup').addEventListener('submit', async (ev) => {
  ev.preventDefault(); const f = ev.target, msg = $('#signup-msg'); f.querySelector('button').disabled = true;
  try { const r = await api('/api/signup', { method: 'POST', body: { email: f.email.value, company: f.company.value, website: f.website.value, accept_terms: f.terms.checked } });
    if (!r.api_key) throw new Error('Signup blocked');
    sessionStorage.setItem('mf_key', r.api_key); $('#key').textContent = r.api_key; $('#key-box').hidden = false; f.hidden = true; say(msg, 'Account created.');
  } catch (e) { say(msg, e.message, true); f.querySelector('button').disabled = false; }
});
$('#copy')?.addEventListener('click', () => navigator.clipboard.writeText($('#key').textContent));
