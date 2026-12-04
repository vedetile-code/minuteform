const f = document.getElementById('gen'), out = document.getElementById('g-out'), fileEl = document.getElementById('g-file'), useEl = document.getElementById('g-use');
const FIELDS = { name: ['Your name', 'text', 'name'], email: ['Email', 'email', 'email'], phone: ['Phone', 'tel', 'tel'], company: ['Company', 'text', 'organization'], subject: ['Subject', 'text', 'off'], message: ['Message', 'textarea', 'off'] };
const REQ = new Set(['email', 'message']);
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const FW = {
  html: ['contact.html (or paste into any page)', 'Paste inside <body> where the form should appear.'],
  hugo: ['layouts/partials/contact-form.html', 'In a template: {{ partial "contact-form.html" . }}'],
  jekyll: ['_includes/contact-form.html', 'In a page or layout: {% include contact-form.html %}'],
  astro: ['src/components/ContactForm.astro', 'Import it: import ContactForm from "../components/ContactForm.astro"; then use <ContactForm />.'],
  nextjs: ['components/ContactForm.jsx', 'A client component, works with output: "export". Render <ContactForm /> in any page.'],
  eleventy: ['_includes/contact-form.njk', 'In a Nunjucks template: {% include "contact-form.njk" %}'],
};
function rows(picked, jsx) {
  return picked.map((k) => { const [l, t, ac] = FIELDS[k]; const n = 'mf-' + k, r = REQ.has(k) ? ' required' : '';
    const lbl = jsx ? 'htmlFor' : 'for';
    return t === 'textarea' ? `  <label ${lbl}="${n}">${l}</label>\n  <textarea id="${n}" name="${k}" rows="5"${r}></textarea>` : `  <label ${lbl}="${n}">${l}</label>\n  <input id="${n}" name="${k}" type="${t}" autocomplete="${ac}"${r}>`; }).join('\n');
}
function build() {
  const id = (f.endpoint.value.trim().match(/[a-f0-9]{16}/) || ['YOUR_FORM_ID'])[0];
  const url = `https://minuteform.pages.dev/f/${id}`, fw = f.fw.value, ajax = f.ajax.checked, hp = f.hp.checked;
  const picked = [...f.querySelectorAll('input[name=field]:checked')].map((x) => x.value);
  const cta = esc(f.cta.value || 'Send message');
  if (fw === 'nextjs') {
    const jsx = rows(picked, true).split('\n').map((l) => '      ' + l.replace(/autocomplete=/, 'autoComplete=').replace(/(<input[^>]*[^/])>$/, '$1 />').replace('></textarea>', ' />').trim().replace(/^/, '')).join('\n');
    const trapJsx = hp ? "      {/* spam trap: hidden from people */}\n      <input type=\"text\" name=\"_gotcha\" tabIndex={-1} autoComplete=\"off\" aria-hidden=\"true\" style={{ position: 'absolute', left: '-5000px' }} />\n" : '';
    return `'use client';\nimport { useState } from 'react';\n\nconst ENDPOINT = '${url}';\n\nexport default function ContactForm() {\n  const [status, setStatus] = useState('');\n\n  async function onSubmit(e) {\n    e.preventDefault();\n    const form = e.currentTarget;\n    setStatus('Sending...');\n    try {\n      const res = await fetch(ENDPOINT, {\n        method: 'POST',\n        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },\n        body: JSON.stringify(Object.fromEntries(new FormData(form))),\n      });\n      const out = await res.json().catch(() => ({}));\n      setStatus(res.ok ? (out.message || 'Thanks, we got your message.') : 'Sorry, that failed. Please try again.');\n      if (res.ok) form.reset();\n    } catch {\n      setStatus('Network error. Please try again.');\n    }\n  }\n\n  return (\n    <form onSubmit={onSubmit}>\n${jsx.replace(/^ {6}/gm, '      ')}\n${trapJsx}      <button type="submit">${cta}</button>\n      <p role="status">{status}</p>\n    </form>\n  );\n}\n`;
  }
  const trap = hp ? `  <!-- spam trap: people never see or fill this -->\n  <input type="text" name="_gotcha" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-5000px">\n` : '';
  let html = `<form id="contact-form" action="${url}" method="POST">\n${rows(picked, false)}\n${trap}  <button type="submit">${cta}</button>\n  <p id="contact-status" role="status"></p>\n</form>`;
  if (ajax) html += `\n<script>\n(function () {\n  var form = document.getElementById('contact-form'), status = document.getElementById('contact-status');\n  form.addEventListener('submit', function (e) {\n    e.preventDefault();\n    status.textContent = 'Sending...';\n    fetch(form.action, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },\n      body: JSON.stringify(Object.fromEntries(new FormData(form))) })\n      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })\n      .then(function (x) { status.textContent = x.ok ? (x.j.message || 'Thanks, we got your message.') : 'Sorry, that failed. Please try again.'; if (x.ok) form.reset(); })\n      .catch(function () { status.textContent = 'Network error. Please try again.'; });\n  });\n})();\n</script>`;
  if (fw === 'astro' && ajax) html = html.replace('<script>', '<script is:inline>');
  return html;
}
function run() { const fw = f.fw.value; out.textContent = build(); fileEl.textContent = 'File: ' + FW[fw][0]; useEl.textContent = FW[fw][1]; }
f.addEventListener('input', run); run();
document.getElementById('g-copy').addEventListener('click', async () => { const m = document.getElementById('g-msg'); try { await navigator.clipboard.writeText(out.textContent); m.textContent = 'Copied.'; } catch { m.textContent = 'Select the code and copy it manually.'; } });
