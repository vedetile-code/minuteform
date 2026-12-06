import { api, $, esc, say, currentSrc } from './common.js';
let key = sessionStorage.getItem('mf_key'); const main = $('#app');
const fmt = (t) => new Date(t * 1000).toLocaleString();
function login() {
  main.innerHTML = `<form id="login" class="card" style="max-width:34rem"><h2>Open your dashboard</h2><label for="k">API key</label><input id="k" name="k" autocomplete="off" spellcheck="false" placeholder="mf_…" required><p class="small muted">Your key stays in this tab only (sessionStorage) and is sent over HTTPS.</p><button class="btn">Open</button> <a href="/signup/">Create a free account</a><p id="lmsg" role="alert"></p></form>`;
  $('#login').addEventListener('submit', async (e) => { e.preventDefault(); key = e.target.k.value.trim(); try { await api('/api/me', { key }); sessionStorage.setItem('mf_key', key); load(); } catch (x) { say($('#lmsg'), x.message, true); } });
}
async function load() {
  try {
    const [me, fl] = await Promise.all([api('/api/me', { key }), api('/api/forms', { key })]); const a = me.account;
    main.innerHTML = `<div class="row" style="justify-content:space-between"><h1 style="font-size:2rem">Dashboard</h1><button class="btn ghost" id="logout">Sign out</button></div>
    <div class="grid"><div class="card"><h3>Plan: ${esc(a.limits.name)}</h3><p>${a.usage.count || 0} of ${a.limits.monthly.toLocaleString()} submissions this month · ${fl.forms.length}/${a.limits.forms} forms</p>
    <p class="small">Status: ${esc(a.status)}${a.status === 'past_due' ? ' — update your card in the billing portal' : ''}</p>
    ${a.plan === 'free' ? '<button class="btn" data-plan="pro">Upgrade to Pro</button> <button class="btn ghost" data-plan="agency">Agency</button>' : ''}
    ${me.billing_portal && a.billing ? `<p><a href="${esc(me.billing_portal)}" rel="noopener">Billing portal (invoices, card, cancel)</a></p>` : ''}<p id="checkout-msg" role="status"></p></div>
    <div class="card"><h3>New form</h3><form id="newform"><label for="nf">Name</label><input id="nf" name="name" maxlength="80" required placeholder="Website quote form"><p><button class="btn">Create form</button></p><p id="nfmsg" role="alert"></p></form></div></div>
    <h2 style="margin-top:2rem">Forms</h2><div id="forms">${fl.forms.map(formCard).join('') || '<p class="muted">No forms yet.</p>'}</div>
    <h2 style="margin-top:2rem">Account</h2><div class="row"><button class="btn ghost" id="rotate">Rotate API key</button><button class="btn ghost" id="export">Export all data (JSON)</button><button class="btn ghost" id="auditb">Audit log</button><button class="btn ghost" id="del">Delete account</button></div><div id="acct" class="card" hidden></div>`;
    bind();
  } catch (e) { if (e.status === 401) { sessionStorage.removeItem('mf_key'); login(); } else main.innerHTML = `<p class="err">${esc(e.message)}</p>`; }
}
function formCard(f) {
  return `<div class="card" data-id="${f.id}" style="margin:.8rem 0"><h3>${esc(f.name)}</h3><p class="small">Endpoint: <code>${esc(f.endpoint)}</code></p>
  <details><summary>Settings &amp; notifications</summary><form class="edit"><label>Notify these HTTPS webhooks (Slack, Teams, Discord, Google Chat, Zapier, Make, n8n or your own), one per line</label><textarea name="notify" rows="3">${esc((f.notify || []).join('\n'))}</textarea>
  <label>ntfy topic for instant phone push (install the free ntfy app and subscribe to this topic; pick something hard to guess)</label><input name="ntfy_topic" value="${esc(f.ntfy_topic || '')}" placeholder="acme-leads-8f3k2">
  <label>Redirect after submit (optional)</label><input name="redirect_url" value="${esc(f.redirect_url || '')}" placeholder="https://yoursite.com/thanks">
  <label>Message shown to the person who submitted</label><input name="reply_message" value="${esc(f.reply_message || '')}" maxlength="300" placeholder="Thanks! We reply within 10 minutes during business hours.">
  <label>Allowed origins (comma separated, optional)</label><input name="allowed_origins" value="${esc(f.allowed_origins || '')}" placeholder="https://yoursite.com">
  <label>Keep submissions for (days)</label><input name="retention_days" type="number" min="1" value="${f.retention_days}">
  <p class="small muted">Webhook signing secret: <code>${esc(f.signing_secret)}</code> — verify the <code>X-Minuteform-Signature</code> header (see <a href="/docs/#webhooks">docs</a>).</p>
  <p class="row"><button class="btn">Save</button><button type="button" class="btn ghost test">Send test alert</button><button type="button" class="btn ghost subs">View submissions</button><button type="button" class="btn ghost csv">Download CSV</button><button type="button" class="btn ghost delf">Delete form</button></p><p class="msg" role="status"></p></form></details><div class="sublist"></div></div>`;
}
async function download(path, name) { const r = await fetch(path, { headers: { Authorization: 'Bearer ' + key } }); if (!r.ok) throw new Error('Download failed'); const b = await r.blob(); const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(b), download: name }); a.click(); URL.revokeObjectURL(a.href); }
function bind() {
  $('#logout').onclick = () => { sessionStorage.removeItem('mf_key'); key = null; login(); };
  document.querySelectorAll('[data-plan]').forEach((b) => b.onclick = async () => { try { const r = await api('/api/checkout', { method: 'POST', body: { plan: b.dataset.plan, src: currentSrc() }, key }); localStorage.setItem('mf_claim', r.claim); location.href = r.url; } catch (e) { say($('#checkout-msg'), e.message, true); } });
  $('#newform').onsubmit = async (e) => { e.preventDefault(); try { await api('/api/forms', { method: 'POST', body: { name: e.target.name.value }, key }); load(); } catch (x) { say($('#nfmsg'), x.message, true); } };
  document.querySelectorAll('#forms .card').forEach((c) => { const id = c.dataset.id, f = c.querySelector('form.edit'), msg = c.querySelector('.msg');
    f.onsubmit = async (e) => { e.preventDefault(); try { await api('/api/forms/' + id, { method: 'PATCH', key, body: { notify: f.notify.value.split(/\s+/).filter(Boolean), ntfy_topic: f.ntfy_topic.value || null, redirect_url: f.redirect_url.value || null, reply_message: f.reply_message.value || null, allowed_origins: f.allowed_origins.value || null, retention_days: +f.retention_days.value } }); say(msg, 'Saved.'); } catch (x) { say(msg, x.message, true); } };
    c.querySelector('.test').onclick = async () => { try { const r = await api('/api/forms/' + id + '/test', { method: 'POST', key }); say(msg, 'Test sent. Responses: ' + r.delivered.join(', ')); } catch (x) { say(msg, x.message, true); } };
    c.querySelector('.csv').onclick = () => download('/api/forms/' + id + '/submissions.csv', id + '.csv').catch((x) => say(msg, x.message, true));
    c.querySelector('.delf').onclick = async () => { if (!confirm('Delete this form and all its submissions?')) return; await api('/api/forms/' + id, { method: 'DELETE', key }); load(); };
    c.querySelector('.subs').onclick = async () => { const r = await api('/api/forms/' + id + '/submissions', { key }); const keys = [...new Set(r.submissions.flatMap((s) => Object.keys(s.data)))];
      c.querySelector('.sublist').innerHTML = r.submissions.length ? `<div style="overflow:auto"><table><caption class="small muted">Latest ${r.submissions.length} submissions</caption><thead><tr><th scope="col">Received</th>${keys.map((k) => `<th scope="col">${esc(k)}</th>`).join('')}<th scope="col">Alerts</th></tr></thead><tbody>${r.submissions.map((s) => `<tr><td>${fmt(s.created_at)}</td>${keys.map((k) => `<td>${esc(s.data[k])}</td>`).join('')}<td>${s.notified}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No submissions yet.</p>'; };
  });
  $('#rotate').onclick = async () => { if (!confirm('Issue a new key? The old one stops working immediately.')) return; const r = await api('/api/keys/rotate', { method: 'POST', key }); key = r.api_key; sessionStorage.setItem('mf_key', key); const a = $('#acct'); a.hidden = false; a.innerHTML = `<p>New key (shown once): <code>${esc(key)}</code></p>`; };
  $('#export').onclick = () => download('/api/export', 'minuteform-export.json');
  $('#auditb').onclick = async () => { const r = await api('/api/audit', { key }); const a = $('#acct'); a.hidden = false; a.innerHTML = `<table><thead><tr><th>When</th><th>Action</th><th>Detail</th></tr></thead><tbody>${r.events.map((x) => `<tr><td>${fmt(x.at)}</td><td>${esc(x.action)}</td><td>${esc(x.detail)}</td></tr>`).join('')}</tbody></table>`; };
  $('#del').onclick = async () => { if (prompt('Type DELETE to permanently delete your account and all submissions') !== 'DELETE') return; const r = await api('/api/account', { method: 'DELETE', key, body: { confirm: 'DELETE' } }); sessionStorage.removeItem('mf_key'); main.innerHTML = `<p>${esc(r.note)}</p>`; };
}
key ? load() : login();
