import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { parseHTML } from 'linkedom';
const sandbox = {}; sandbox.window = sandbox;
vm.runInNewContext(fs.readFileSync(new URL('../site-src/js/migrate-core.js', import.meta.url), 'utf8'), sandbox);
const { convert } = sandbox.MFMigrate;
const pub = new URL('../public/', import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, pub), 'utf8');
const parse = (h) => parseHTML('<!doctype html><html><body>' + h + '</body></html>').document;
const EP = 'https://minuteform.pages.dev/f/0123456789abcdef';

test('new pages are built, linked, in sitemap and CSP-safe', () => {
  const sitemap = read('sitemap.xml');
  for (const p of ['mcp', 'tools/migrate', 'integrations/static-sites']) {
    const html = read(p + '/index.html');
    assert.ok(sitemap.includes(`https://minuteform.pages.dev/${p}/`), p);
    assert.ok(!/<script(?![^>]*src=)[^>]*>/.test(html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '')), p + ' inline script');
  }
  assert.ok(read('tools/index.html').includes('/tools/migrate/'));
  assert.ok(read('integrations/index.html').includes('/integrations/static-sites/') && read('integrations/index.html').includes('/mcp/'));
  assert.ok(read('llms.txt').includes('/mcp/'));
  const m = read('tools/migrate/index.html');
  assert.ok(m.indexOf('/js/migrate-core.js') < m.indexOf('/js/migrate.js'));
  assert.ok(read('mcp/index.html').includes('github:vedetile-code/minuteform-mcp'));
});

test('migrate: Formspree', () => {
  const r = convert('<form action="https://formspree.io/f/xyz" method="post"><input type="email" name="_replyto"><input type="hidden" name="_subject" value="Hi"><input type="hidden" name="_next" value="https://ex.com/thanks"><input name="_gotcha" style="display:none"><textarea name="message"></textarea><button>Send</button></form>', { endpoint: EP }, parse);
  assert.equal(r.providers.join(), 'Formspree');
  assert.match(r.html, new RegExp(`action="${EP}"`)); assert.match(r.html, /method="post"/i);
  assert.match(r.html, /name="email"/); assert.ok(!r.html.includes('_subject') && !r.html.includes('_next') && !r.html.includes('formspree'));
  assert.equal((r.html.match(/_gotcha/g) || []).length, 1);
  assert.ok(r.settings.some((s) => s.includes('https://ex.com/thanks')));
});

test('migrate: Netlify Forms', () => {
  const r = convert('<form name="contact" method="POST" action="/thank-you/" data-netlify="true" netlify-honeypot="bot-field"><input type="hidden" name="form-name" value="contact"><p class="hidden"><input name="bot-field"></p><input name="name"><input type="email" name="email"><div data-netlify-recaptcha="true"></div><button type="submit">Send</button></form>', {}, parse);
  assert.equal(r.providers.join(), 'Netlify Forms');
  assert.match(r.html, /action="https:\/\/minuteform.pages.dev\/f\/YOUR_FORM_ID"/);
  assert.ok(!/netlify|form-name|bot-field/i.test(r.html)); assert.match(r.html, /name="_gotcha"/);
  assert.equal((r.html.match(/_gotcha/g) || []).length, 1);
  assert.ok(r.settings.some((s) => s.includes('/thank-you/'))); assert.ok(r.warnings.some((w) => /CAPTCHA/.test(w)));
});

test('migrate: Getform with file upload, Basin, script stripping, no form', () => {
  const g = convert('<script src="https://www.google.com/recaptcha/api.js"></script><form action="https://getform.io/f/abc" method="POST" enctype="multipart/form-data"><input name="cv" type="file"><input name="email"><input name="g-recaptcha-response" type="hidden"><button type="submit">Go</button></form>', { endpoint: EP }, parse);
  assert.equal(g.providers.join(), 'Getform'); assert.ok(!g.html.includes('recaptcha')); assert.ok(g.warnings.some((w) => /file upload/.test(w)));
  assert.match(g.html, /name="_gotcha"[^>]*>\s*<button/);
  const b = convert('<form action="https://usebasin.com/f/abc123" method="POST" data-basin-spam-protection="recaptcha"><input name="email"><input><button type="submit">Go</button></form>', { endpoint: EP, honeypot: false }, parse);
  assert.equal(b.providers.join(), 'Basin'); assert.ok(!b.html.includes('basin')); assert.ok(!b.html.includes('_gotcha'));
  assert.ok(b.warnings.some((w) => /no name attribute/.test(w)));
  const n = convert('<p>hello</p>', {}, parse); assert.equal(n.forms, 0); assert.ok(n.warnings[0].includes('No <form>'));
});

test('migrate-free page: built, linked from homepage and migrate tool, honest, no enterprise claims', () => {
  const html = read('migrate-free/index.html');
  assert.ok(read('sitemap.xml').includes('https://minuteform.pages.dev/migrate-free/'));
  assert.ok(read('index.html').includes('href="/migrate-free/"'));
  assert.ok(read('tools/migrate/index.html').includes('href="/migrate-free/"'));
  assert.ok(read('llms.txt').includes('/migrate-free/'));
  assert.match(html, /first 20 teams/i);
  assert.match(html, /mailto:timwvedco\+minuteform@gmail\.com\?subject=/);
  for (const w of ['Formspree', 'Netlify Forms', 'Getform', 'Basin', 'PARTNER50']) assert.ok(html.includes(w), w);
  // honest: it may only mention SOC 2 / SLA to disclaim them
  assert.match(html, /not an SLA/);
  assert.ok(!/SOC ?2|ISO ?27001|99\.\d+%|guarantee/i.test(html), 'no certification or uptime claims');
  assert.ok(!/<script(?![^>]*src=)[^>]*>/.test(html), 'no inline script');
});

test('builder pages: built, in sitemap/llms/integrations index, link to migrate-free, snippet is a valid honeypot form, honest plan notes', () => {
  const sitemap = read('sitemap.xml'); const llms = read('llms.txt'); const idx = read('integrations/index.html');
  for (const p of ['carrd', 'framer', 'webflow', 'squarespace', 'wordpress']) {
    const html = read(`integrations/${p}/index.html`);
    assert.ok(sitemap.includes(`https://minuteform.pages.dev/integrations/${p}/`), p + ' sitemap');
    assert.ok(llms.includes(`/integrations/${p}`), p + ' llms');
    assert.ok(idx.includes(`/integrations/${p}/`), p + ' index');
    assert.ok(html.includes('href="/migrate-free/"'), p + ' migrate-free link');
    assert.ok(!/<script(?![^>]*src=)[^>]*>/.test(html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '')), p + ' inline script');
    assert.ok(!/SOC ?2|ISO ?27001|99\.\d+%|guarantee/i.test(html), p + ' no certification/uptime claims');
    assert.match(html, /No file uploads/); assert.match(html, /Alerts, not email/);
  }
  assert.match(read('integrations/carrd/index.html'), /Pro Plus/);
  assert.match(read('integrations/webflow/index.html'), /bypasses Webflow/);
  assert.match(read('integrations/framer/index.html'), /2xx/);
  assert.match(read('integrations/wordpress/index.html'), /unfiltered_html/);
  for (const p of ['carrd', 'webflow', 'squarespace', 'wordpress']) {
    const m = read(`integrations/${p}/index.html`).match(/<pre><code>([\s\S]*?)<\/code><\/pre>/);
    assert.ok(m, p + ' snippet');
    const doc = parse(m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
    const f = doc.querySelector('form');
    assert.equal(f.getAttribute('method'), 'POST');
    assert.match(f.getAttribute('action'), /^https:\/\/minuteform\.pages\.dev\/f\/YOUR_FORM_ID$/);
    for (const n of ['name', 'email', 'message', '_gotcha']) assert.ok(f.querySelector(`[name="${n}"]`), p + ' field ' + n);
  }
});

test('attribution + trust basics: src.js on every page, checkout sends src, pricing shows policies and postal address', () => {
  const pricing = read('pricing/index.html');
  assert.ok(pricing.includes('/js/src.js') && pricing.includes('/js/checkout.js'));
  assert.ok(fs.readFileSync(new URL('../site-src/js/checkout.js', import.meta.url), 'utf8').includes('src: currentSrc()'));
  assert.ok(fs.readFileSync(new URL('../site-src/js/src.js', import.meta.url), 'utf8').includes('mf_src'));
  for (const href of ['/refunds/', '/terms/', '/privacy/']) assert.ok(pricing.includes(`href="${href}"`), href);
  assert.ok(pricing.includes('38 Fractious St, Hamilton, Bermuda') && pricing.includes('mailto:'), 'postal address and contact on pricing');
  const refunds = read('refunds/index.html'), terms = read('terms/index.html');
  assert.ok(/within 14 days/.test(refunds) && /refund it in full/.test(refunds), '14-day refund');
  assert.ok(terms.includes('/refunds/'), 'terms link the refund policy');
  for (const p of ['', 'docs/', 'integrations/webflow/', 'migrate-free/']) assert.ok(read(p + 'index.html').includes('/js/src.js'), p + ' has src.js');
});

test('src.js: whitelisted ?src, referrer mapping for Telegraph and Bluesky, path fallback, first touch wins', () => {
  const code = fs.readFileSync(new URL('../site-src/js/src.js', import.meta.url), 'utf8');
  const run = (url, referrer, pre) => { const store = new Map(pre ? [['mf_src', pre]] : []);
    const u = new URL(url);
    vm.runInNewContext(code, { sessionStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }, location: { search: u.search, pathname: u.pathname }, document: { referrer }, URLSearchParams, URL });
    return store.get('mf_src') || null; };
  assert.equal(run('https://minuteform.pages.dev/docs/?src=pitch', ''), 'pitch');
  assert.equal(run('https://minuteform.pages.dev/pricing/?src=evil<script>', ''), null);
  assert.equal(run('https://minuteform.pages.dev/tools/', 'https://telegra.ph/'), 'telegraph');
  assert.equal(run('https://minuteform.pages.dev/tools/', 'https://bsky.app/'), 'bluesky');
  assert.equal(run('https://minuteform.pages.dev/integrations/webflow/', ''), 'integrations');
  assert.equal(run('https://minuteform.pages.dev/migrate-free/', ''), 'migrate-free');
  assert.equal(run('https://minuteform.pages.dev/pricing/', 'https://example.com/'), null);
  assert.equal(run('https://minuteform.pages.dev/pricing/?src=bluesky', '', 'pitch'), 'pitch', 'first touch wins');
});
