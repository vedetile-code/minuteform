const f = document.getElementById('tester'), status = document.getElementById('t-status'), out = document.getElementById('t-out'), explain = document.getElementById('t-explain');
const EXPL = { 200: 'Accepted. If you did not fill the spam trap, check that your alert arrived and the lead is in your dashboard.', 400: 'The submission had no usable fields.', 402: 'This form reached its monthly submission limit for its plan.', 404: 'No form with that ID. Check the endpoint URL for typos.', 422: 'A field failed validation, for example an invalid email address.', 413: 'The payload was too large.', 415: 'Unsupported content type. Use JSON, form-encoded or multipart.', 429: 'Rate limited (10 submissions a minute per form and visitor). Wait for Retry-After and try again.' };
f.addEventListener('submit', async (ev) => {
  ev.preventDefault(); out.textContent = ''; explain.textContent = '';
  const m = f.endpoint.value.trim().match(/^https:\/\/minuteform\.pages\.dev\/f\/([a-f0-9]{16})\/?$/) || f.endpoint.value.trim().match(/^\/f\/([a-f0-9]{16})\/?$/) || f.endpoint.value.trim().match(/^([a-f0-9]{16})$/);
  if (!m) { status.textContent = 'Enter a Minuteform endpoint like https://minuteform.pages.dev/f/0123456789abcdef (16 hex characters).'; return; }
  const data = { name: f.name.value, email: f.email.value, message: f.message.value }; if (f.trap.checked) data._gotcha = 'bot-filled';
  const json = f.mode.value === 'json';
  status.textContent = 'Sending...'; const t0 = performance.now();
  try {
    const r = await fetch('/f/' + m[1], { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': json ? 'application/json' : 'application/x-www-form-urlencoded' }, body: json ? JSON.stringify(data) : new URLSearchParams(data).toString() });
    const ms = Math.round(performance.now() - t0), text = await r.text(); let body = text; try { body = JSON.stringify(JSON.parse(text), null, 2); } catch {}
    status.textContent = `HTTP ${r.status} in ${ms} ms`; status.className = r.ok ? 'okc' : 'err';
    const ra = r.headers.get('retry-after'); out.textContent = body + (ra ? `\nRetry-After: ${ra}` : '');
    explain.textContent = (f.trap.checked && r.ok ? 'Spam trap filled: the server returned success but should not have stored or alerted on it. That is expected. ' : '') + (EXPL[r.status] || '');
  } catch (e) { status.textContent = 'Network error: ' + e.message; status.className = 'err'; }
});
