(function () {
  var $ = function (id) { return document.getElementById(id); };
  var SAMPLES = {
    formspree: '<form action="https://formspree.io/f/xyzabcd" method="POST">\n  <label>Your email <input type="email" name="_replyto"></label>\n  <label>Message <textarea name="message"></textarea></label>\n  <input type="hidden" name="_subject" value="New contact">\n  <input type="hidden" name="_next" value="https://example.com/thanks">\n  <input type="text" name="_gotcha" style="display:none">\n  <button type="submit">Send</button>\n</form>',
    netlify: '<form name="contact" method="POST" action="/thank-you/" data-netlify="true" netlify-honeypot="bot-field">\n  <input type="hidden" name="form-name" value="contact">\n  <p class="hidden"><label>Don\'t fill this out: <input name="bot-field"></label></p>\n  <label>Name <input type="text" name="name"></label>\n  <label>Email <input type="email" name="email"></label>\n  <label>Message <textarea name="message"></textarea></label>\n  <div data-netlify-recaptcha="true"></div>\n  <button type="submit">Send</button>\n</form>',
    getform: '<form action="https://getform.io/f/abcdefgh" method="POST" enctype="multipart/form-data">\n  <input type="text" name="name">\n  <input type="email" name="email">\n  <input type="hidden" name="_gotcha" style="display:none !important">\n  <button type="submit">Send</button>\n</form>',
    basin: '<form action="https://usebasin.com/f/abcdef123456" method="POST">\n  <label for="email-address">Email Address</label>\n  <input type="email" id="email" name="email" required>\n  <textarea name="message"></textarea>\n  <button type="submit">Submit</button>\n</form>'
  };
  function parse(h) { return new DOMParser().parseFromString('<!doctype html><html><body>' + h + '</body></html>', 'text/html'); }
  function list(el, items) { el.textContent = ''; items.forEach(function (t) { var li = document.createElement('li'); li.textContent = t; el.appendChild(li); }); el.parentNode.hidden = !items.length; }
  function run() {
    var src = $('m-in').value;
    if (!src.trim()) { $('m-out').textContent = ''; $('m-status').textContent = 'Paste a form, or load an example.'; ['m-changes', 'm-settings', 'm-warnings'].forEach(function (id) { list($(id), []); }); return; }
    var r = window.MFMigrate.convert(src, { endpoint: $('m-endpoint').value, honeypot: $('m-hp').checked }, parse);
    $('m-out').textContent = r.html;
    $('m-status').textContent = r.forms ? 'Detected: ' + r.providers.join(', ') + ' · ' + r.forms + ' form' + (r.forms > 1 ? 's' : '') + ' converted.' : '';
    list($('m-changes'), r.changes); list($('m-settings'), r.settings); list($('m-warnings'), r.warnings);
  }
  ['m-in', 'm-endpoint'].forEach(function (id) { $(id).addEventListener('input', run); });
  $('m-hp').addEventListener('change', run);
  Array.prototype.forEach.call(document.querySelectorAll('[data-sample]'), function (b) { b.addEventListener('click', function () { $('m-in').value = SAMPLES[b.getAttribute('data-sample')]; run(); }); });
  $('m-copy').addEventListener('click', function () {
    navigator.clipboard.writeText($('m-out').textContent).then(function () { $('m-msg').textContent = 'Copied.'; }, function () { $('m-msg').textContent = 'Select the code and copy it manually.'; });
  });
  run();
})();
