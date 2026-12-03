const f = document.getElementById('builder'), out = document.getElementById('builder-out');
const FIELDS = { name: ['Your name', 'text', 'name'], phone: ['Phone', 'tel', 'tel'], email: ['Email', 'email', 'email'], address: ['Job address', 'text', 'street-address'], service: ['What do you need?', 'text', 'off'], when: ['When do you need it?', 'text', 'off'], message: ['Details', 'textarea', 'off'] };
const e = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function run() {
  const id = (f.formid.value.trim().match(/[a-f0-9]{16}/) || ['YOUR_FORM_ID'])[0];
  const picked = [...f.querySelectorAll('input[name=field]:checked')].map((x) => x.value);
  const rows = picked.map((k) => { const [l, t, ac] = FIELDS[k]; const n = 'mf-' + k;
    return t === 'textarea' ? `  <label for="${n}">${l}</label>\n  <textarea id="${n}" name="${k}" rows="4"></textarea>` : `  <label for="${n}">${l}</label>\n  <input id="${n}" name="${k}" type="${t}" autocomplete="${ac}"${k === 'name' || k === 'phone' ? ' required' : ''}>`; }).join('\n');
  out.textContent = `<form action="https://minuteform.pages.dev/f/${id}" method="POST">\n${rows}\n  <!-- spam trap: leave hidden and empty -->\n  <input type="text" name="_gotcha" tabindex="-1" autocomplete="off" style="position:absolute;left:-5000px" aria-hidden="true">\n  <button type="submit">${e(f.cta.value || 'Get my quote')}</button>\n</form>`;
}
f.addEventListener('input', run); run();
document.getElementById('builder-copy').addEventListener('click', () => navigator.clipboard.writeText(out.textContent));
