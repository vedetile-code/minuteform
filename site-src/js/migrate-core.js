/* Minuteform migration core: rewrites Formspree / Netlify Forms / Getform / Basin form HTML for a Minuteform endpoint.
   Pure DOM; runs in the browser on an inert DOMParser document. Nothing is uploaded. */
(function (g) {
  var PROVIDERS = [
    ['Formspree', function (f) { return /formspree\.io/i.test(f.getAttribute('action') || ''); }],
    ['Getform', function (f) { return /getform\.(io|com)/i.test(f.getAttribute('action') || ''); }],
    ['Basin', function (f) { return /usebasin\.com/i.test(f.getAttribute('action') || '') || f.hasAttribute('data-basin-form'); }],
    ['Netlify Forms', function (f) { return f.hasAttribute('netlify') || f.hasAttribute('data-netlify'); }],
    ['FormSubmit', function (f) { return /formsubmit\.co/i.test(f.getAttribute('action') || ''); }]
  ];
  var HONEYPOT_NAMES = ['bot-field', '_honey', 'honeypot', '_hp', 'hp', 'website_url', 'b_name'];
  var IGNORED = { _subject: 'email subject', _cc: 'CC address', _language: 'language', _template: 'email template', _captcha: 'captcha toggle', _autoresponse: 'autoresponse', _format: 'format', _email: 'email routing', _webhook: 'webhook' };
  var CAPTCHA_SEL = '.g-recaptcha, .h-captcha, .cf-turnstile, [data-netlify-recaptcha], [data-sitekey]';
  var SCRIPT_RE = /(formspree\.io|usebasin\.com|getform\.(io|com)|recaptcha|hcaptcha\.com|challenges\.cloudflare\.com\/turnstile)/i;

  function convert(html, opts, parse) {
    opts = opts || {};
    var endpoint = (opts.endpoint || '').trim() || 'https://minuteform.pages.dev/f/YOUR_FORM_ID';
    var doc = parse(String(html || ''));
    var root = doc.body;
    var out = { providers: [], changes: [], settings: [], warnings: [], forms: 0, html: '' };
    var seen = {};
    function change(m) { out.changes.push(m); }
    function prov(p) { if (!seen[p]) { seen[p] = 1; out.providers.push(p); } }

    Array.prototype.slice.call(root.querySelectorAll('script[src]')).forEach(function (s) {
      if (SCRIPT_RE.test(s.getAttribute('src'))) { change('Removed script ' + s.getAttribute('src') + ' (not needed with Minuteform).'); s.parentNode.removeChild(s); }
    });
    var forms = Array.prototype.slice.call(root.querySelectorAll('form'));
    out.forms = forms.length;
    if (!forms.length) { out.warnings.push('No <form> element found. Paste the whole form, from <form …> to </form>.'); out.html = root.innerHTML; return out; }

    forms.forEach(function (f, i) {
      var label = forms.length > 1 ? 'Form ' + (i + 1) + ': ' : '';
      var p = 'Unknown provider';
      for (var k = 0; k < PROVIDERS.length; k++) if (PROVIDERS[k][1](f)) { p = PROVIDERS[k][0]; break; }
      prov(p);
      var oldAction = f.getAttribute('action') || '';
      if (p === 'Netlify Forms' && oldAction && oldAction.charAt(0) === '/') out.settings.push(label + 'Netlify sent visitors to ' + oldAction + ' after submitting. Set the form\'s redirect URL in Minuteform to the full address of that page (for example https://your-site.com' + oldAction + ').');
      f.setAttribute('action', endpoint);
      change(label + 'Set action to ' + endpoint + (oldAction ? ' (was ' + oldAction + ')' : '') + '.');
      if ((f.getAttribute('method') || '').toUpperCase() !== 'POST') { f.setAttribute('method', 'POST'); change(label + 'Set method="POST".'); }

      var hpName = f.getAttribute('netlify-honeypot') || f.getAttribute('data-netlify-honeypot');
      Array.prototype.slice.call(f.attributes).map(function (a) { return a.name; }).forEach(function (n) {
        if (/^(netlify|data-netlify|netlify-honeypot|data-netlify-honeypot|data-netlify-recaptcha)$/i.test(n) || /^data-(fs|basin|getform)-/i.test(n) || n === 'data-basin-form') { f.removeAttribute(n); change(label + 'Removed the ' + n + ' attribute.'); }
      });

      Array.prototype.slice.call(f.querySelectorAll('input[name="form-name"]')).forEach(function (el) { el.parentNode.removeChild(el); change(label + 'Removed the hidden form-name field (Netlify only).'); });

      Array.prototype.slice.call(f.querySelectorAll('[name]')).forEach(function (el) {
        var n = el.getAttribute('name');
        if (n === '_next' || n === '_redirect' || n === 'redirect') {
          if (el.getAttribute('type') === 'hidden' || n !== 'redirect') {
            out.settings.push(label + 'Set the form\'s redirect URL in Minuteform to ' + (el.getAttribute('value') || '(the value of ' + n + ')') + ' (dashboard, or PATCH /api/forms/{id} with redirect_url). Minuteform ignores ' + n + ' in the form so a visitor can\'t redirect your form elsewhere.');
            el.parentNode.removeChild(el); change(label + 'Removed hidden ' + n + ' (moved to the redirect setting).');
          }
        } else if (IGNORED[n]) {
          el.parentNode.removeChild(el); change(label + 'Removed ' + n + ' (' + IGNORED[n] + '): Minuteform sends alerts to the Slack, Teams, Discord, Google Chat, ntfy or webhook targets you set on the form.');
        } else if (n === '_replyto') {
          if (!f.querySelector('[name="email"]')) { el.setAttribute('name', 'email'); change(label + 'Renamed _replyto to email (Minuteform checks that "email" looks like an address).'); }
          else { el.setAttribute('name', 'replyto'); change(label + 'Renamed _replyto to replyto, because Minuteform doesn\'t store fields that start with "_".'); }
        } else if ((hpName && n === hpName) || (n !== '_gotcha' && HONEYPOT_NAMES.indexOf(n) >= 0)) {
          el.setAttribute('name', '_gotcha'); el.setAttribute('tabindex', '-1'); el.setAttribute('autocomplete', 'off');
          change(label + 'Renamed the honeypot field "' + n + '" to _gotcha, which Minuteform uses to drop bot submissions.');
        } else if (n.charAt(0) === '_' && n !== '_gotcha' && n !== '_honey') {
          out.warnings.push(label + 'Field "' + n + '" starts with "_", so Minuteform will not store it. Rename it if you need it.');
        }
      });

      Array.prototype.slice.call(f.querySelectorAll(CAPTCHA_SEL)).forEach(function (el) { el.parentNode.removeChild(el); change(label + 'Removed a CAPTCHA widget.'); out.warnings.push(label + 'Minuteform doesn\'t verify reCAPTCHA, hCaptcha or Turnstile tokens. It uses a honeypot plus rate limits (10 submissions a minute per form) instead.'); });
      Array.prototype.slice.call(f.querySelectorAll('[name="g-recaptcha-response"], [name="h-captcha-response"], [name="cf-turnstile-response"]')).forEach(function (el) { el.parentNode.removeChild(el); change(label + 'Removed a CAPTCHA token field.'); });

      if (f.querySelector('input[type="file"]')) out.warnings.push(label + 'This form has a file upload. Minuteform doesn\'t accept files and will reject the submission with a 400. Remove the file field or ask people to share a link instead.');
      if ((f.getAttribute('enctype') || '').toLowerCase() === 'multipart/form-data' && !f.querySelector('input[type="file"]')) { f.removeAttribute('enctype'); change(label + 'Removed enctype multipart/form-data (not needed without file uploads).'); }

      Array.prototype.slice.call(f.querySelectorAll('input, textarea, select')).forEach(function (el) {
        var t = (el.getAttribute('type') || '').toLowerCase();
        if (!el.getAttribute('name') && ['submit', 'button', 'reset', 'image'].indexOf(t) < 0) out.warnings.push(label + 'A <' + el.tagName.toLowerCase() + '> has no name attribute, so its value is never sent.');
      });

      if (opts.honeypot !== false && !f.querySelector('[name="_gotcha"], [name="_honey"]')) {
        var hp = doc.createElement('input');
        hp.setAttribute('type', 'text'); hp.setAttribute('name', '_gotcha'); hp.setAttribute('tabindex', '-1'); hp.setAttribute('autocomplete', 'off'); hp.setAttribute('aria-hidden', 'true'); hp.setAttribute('style', 'position:absolute;left:-5000px');
        var btn = f.querySelector('button[type="submit"], input[type="submit"], button:not([type])');
        if (btn) btn.parentNode.insertBefore(hp, btn); else f.appendChild(hp);
        change(label + 'Added a hidden _gotcha honeypot field to catch spam bots.');
      }
    });
    if (out.settings.length === 0) out.settings.push('No redirect found. After a normal (non-JavaScript) submit, Minuteform shows its own thank-you page unless you set a redirect URL on the form.');
    out.html = root.innerHTML.replace(/^[ \t]*\n/gm, '').trim() + '\n';
    return out;
  }
  g.MFMigrate = { convert: convert };
  if (typeof module === 'object' && module.exports) module.exports = g.MFMigrate;
})(typeof window !== 'undefined' ? window : globalThis);
