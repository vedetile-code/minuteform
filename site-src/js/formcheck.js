// Website form checker UI. Sends the URL to same-origin /api/form-check; renders with textContent only (no HTML injection).
const f = document.getElementById('fc'), status = document.getElementById('fc-status'), out = document.getElementById('fc-out');
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const TARGET = { 'same-site': 'posts to your own site', 'third-party': 'posts to another site', none: 'has no action in the HTML (JavaScript or same-page post)', mailto: 'opens the visitor\'s email app (mailto:)', javascript: 'is handled by JavaScript', invalid: 'has an invalid action URL' };
// V9.1 conversion path (6 Dec 2026): after the report, one next step matched to what was found.
const GUIDES = { Webflow: 'webflow', Framer: 'framer', Squarespace: 'squarespace', Carrd: 'carrd', 'Netlify Forms': 'static-sites', 'WordPress (Contact Form 7)': 'wordpress', 'WordPress (WPForms)': 'wordpress', 'WordPress (Gravity Forms)': 'wordpress' };
const MIGRATE = /formspree|netlify|getform|basin/i;
function nextStep(r) {
  const box = el('div', null, 'card'); box.style.marginTop = '1rem'; box.id = 'fc-next';
  const issues = r.forms.reduce((n, fm) => n + fm.issues.length, 0);
  box.appendChild(el('h3', issues ? `Fix ${issues === 1 ? 'this' : 'these'} with a form backend that alerts you` : 'Want to know the moment a lead arrives?'));
  box.appendChild(el('p', 'Minuteform stores each submission and pushes it to your phone (free ntfy app), Slack or Teams within seconds. Free for 1 form and 100 submissions a month, no card.', 'small'));
  const links = el('p'); const add = (text, href, cls) => { const a = el('a', text, cls); a.href = href; links.appendChild(a); links.appendChild(document.createTextNode(' ')); };
  add('Get a free endpoint', '/signup/?src=formcheck', 'btn');
  const g = GUIDES[r.platform]; if (g) add(`${r.platform.replace(/ \(.*\)/, '')} setup guide`, `/integrations/${g}/?src=formcheck`);
  if (r.forms.some((fm) => MIGRATE.test(fm.service || ''))) add('Free hands-on migration', '/migrate-free/?src=formcheck');
  box.appendChild(links); return box;
}
function render(r) {
  out.textContent = '';
  const card = el('div', null, 'card'); out.appendChild(card);
  card.appendChild(el('h2', `${r.form_count} form${r.form_count === 1 ? '' : 's'} found`));
  const meta = []; if (r.platform) meta.push('Site builder: ' + r.platform); if (r.captcha.length) meta.push('Captcha: ' + r.captcha.join(', ')); if (r.embeds.length) meta.push('Embedded widgets: ' + r.embeds.join(', ')); if (r.mailto_links) meta.push('mailto links: ' + r.mailto_links);
  if (meta.length) card.appendChild(el('p', meta.join(' · '), 'small muted'));
  for (const s of r.summary) card.appendChild(el('p', s));
  r.forms.forEach((fm, i) => {
    const box = el('div', null, 'card'); box.style.marginTop = '1rem';
    box.appendChild(el('h3', `Form ${i + 1}: ${fm.kind} form, ${fm.method}`));
    box.appendChild(el('p', `It ${TARGET[fm.target] || fm.target}${fm.service ? ' (' + fm.service + ')' : ''}${fm.action ? ': ' + fm.action : ''}.`));
    box.appendChild(el('p', `${fm.field_count} visible field${fm.field_count === 1 ? '' : 's'}${fm.fields.length ? ' (' + fm.fields.map((x) => x.name || x.type).join(', ') + ')' : ''}. Honeypot: ${fm.honeypot ? 'yes' : 'not found'}.`, 'small'));
    if (fm.issues.length) { box.appendChild(el('h4', 'Issues')); const ul = el('ul'); fm.issues.forEach((x) => ul.appendChild(el('li', x))); box.appendChild(ul); }
    if (fm.fixes.length) { box.appendChild(el('h4', 'Fixes')); const ul = el('ul', null, 'check'); fm.fixes.forEach((x) => ul.appendChild(el('li', x))); box.appendChild(ul); }
    if (!fm.issues.length && (fm.kind === 'contact' || fm.kind === 'newsletter')) box.appendChild(el('p', 'No problems found in the HTML. Send it a real test message to be sure it arrives.', 'okc'));
    card.appendChild(box);
  });
  card.appendChild(el('p', r.note + (r.truncated ? ' Only the first 600 KB of the page was read.' : ''), 'small muted'));
  if (r.form_count) card.appendChild(nextStep(r));
  else if (r.next) { const p = el('p', null, 'small'); p.appendChild(document.createTextNode(r.next.text + ' ')); const a = el('a', 'Get a free endpoint'); a.href = '/signup/?src=formcheck'; p.appendChild(a); card.appendChild(p); }
}
f.addEventListener('submit', async (ev) => {
  ev.preventDefault(); out.textContent = ''; const url = f.url.value.trim();
  if (!url) { status.textContent = 'Enter a page address first.'; return; }
  try { sessionStorage.setItem('mf_src', sessionStorage.getItem('mf_src') || 'formcheck'); } catch (e) { }
  status.textContent = 'Checking (up to 10 seconds)...'; status.className = 'small';
  try {
    const r = await fetch('/api/form-check', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ url }) });
    const j = await r.json();
    if (!r.ok) { status.textContent = j.error || ('Error ' + r.status); status.className = 'small err'; return; }
    status.textContent = 'Done.'; status.className = 'small okc'; render(j);
  } catch (e) { status.textContent = 'Network error: ' + e.message; status.className = 'small err'; }
});
