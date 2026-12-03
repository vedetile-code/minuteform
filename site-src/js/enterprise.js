const form = document.getElementById('ent-form');
const msg = document.getElementById('ent-msg');
form?.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  msg.textContent = 'Sending…';
  msg.className = 'small';
  try {
    const body = {
      name: document.getElementById('ent-name').value,
      email: document.getElementById('ent-email').value,
      company: document.getElementById('ent-company').value,
      message: document.getElementById('ent-message').value,
      website: document.getElementById('ent-website')?.value || '',
    };
    const r = await fetch('/api/enterprise', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || 'Could not send');
    msg.textContent = j.note || 'Thanks. We will reply by email.';
    msg.className = 'small okc';
    form.reset();
  } catch (e) {
    msg.textContent = e.message || 'Could not send';
    msg.className = 'small err';
  }
});
