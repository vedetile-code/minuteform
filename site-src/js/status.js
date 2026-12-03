const live = document.getElementById('status-live');
const hist = document.getElementById('status-history');
const dot = (v) => `<span class="dot ${v === 'operational' || v === 'configured' || v === true ? 'ok' : 'bad'}"></span>`;
function row(c) {
  const ok = c.ok ? 'ok' : 'down';
  const comps = c.components || {};
  return `<tr><td class="tick">${c.at_iso || ''}</td><td>${dot(c.ok)}${ok}</td><td>${dot(comps.api)}${comps.api || ''}</td><td>${dot(comps.database)}${comps.database || ''}</td><td>${dot(comps.payments)}${comps.payments || ''}</td><td>${c.source || ''}</td><td>${c.db_ms ?? ''}</td></tr>`;
}
async function check() {
  const t0 = performance.now();
  try {
    const r = await fetch('/api/status', { cache: 'no-store' });
    const j = await r.json();
    const ms = Math.round(performance.now() - t0);
    const comps = j.components || {};
    live.innerHTML = Object.entries(comps).map(([k, v]) => `<li>${dot(v)}${k}: <b>${v}</b></li>`).join('')
      + `<li class="tick">Checked ${new Date().toLocaleString()} · round trip ${ms} ms · version ${j.version || ''} · ${j.ok ? 'ok' : 'degraded'}</li>`
      + (j.note ? `<li class="tick">${j.note}</li>` : '');
    if (hist) {
      const checks = Array.isArray(j.checks) ? j.checks : [];
      hist.innerHTML = checks.length ? checks.map(row).join('') : '<tr><td colspan="7">No stored checks yet. This page will fill in as the live probe and the daily operations job write snapshots.</td></tr>';
    }
  } catch {
    live.innerHTML = '<li><span class="dot bad"></span>API unreachable from your browser right now.</li>';
    if (hist) hist.innerHTML = '<tr><td colspan="7">Could not load check history.</td></tr>';
  }
}
check(); setInterval(check, 30000);
