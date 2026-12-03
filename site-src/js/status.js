const el = document.getElementById('status-live');
async function check() {
  const t0 = performance.now();
  try { const r = await fetch('/healthz', { cache: 'no-store' }); const j = await r.json(); const ms = Math.round(performance.now() - t0);
    el.innerHTML = Object.entries(j.components).map(([k, v]) => `<li><span class="dot ${v === 'operational' || v === 'configured' ? 'ok' : 'bad'}"></span>${k}: <b>${v}</b></li>`).join('') + `<li class="tick">Checked ${new Date().toLocaleString()} · round trip ${ms} ms · version ${j.version}</li>`;
  } catch { el.innerHTML = '<li><span class="dot bad"></span>API unreachable from your browser right now.</li>'; }
}
check(); setInterval(check, 30000);
