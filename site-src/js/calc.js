const f = document.getElementById('calc'), out = document.getElementById('calc-out');
function run() {
  const leads = +f.leads.value || 0, job = +f.job.value || 0, close = (+f.close.value || 0) / 100, lost = (+f.lost.value || 0) / 100;
  const won = leads * close, atRisk = leads * lost * close * job;
  out.innerHTML = `<p>You win about <b>${won.toFixed(1)}</b> jobs a month from web leads.</p><p>If <b>${(lost * 100).toFixed(0)}%</b> of leads go to whoever answers first, slow replies put roughly <span class="stat">$${Math.round(atRisk).toLocaleString()}</span>/month at risk, or <b>$${Math.round(atRisk * 12).toLocaleString()}</b> a year.</p><p class="small muted">This is arithmetic on your own assumptions, not a prediction.</p>`;
}
f.addEventListener('input', run); run();
