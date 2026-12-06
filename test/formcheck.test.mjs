import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import worker, { isPrivateIp, checkTargetUrl, analyzeForms, fetchPublicPage } from '../src/worker.js';
import { makeD1 } from './d1-shim.mjs';

// Fake network: DoH answers + pages. Records every outbound URL.
const dns = { 'good.example.org': ['93.184.215.14'], 'shop.example.org': ['93.184.215.15'], 'evil.example.org': ['10.0.0.5'], 'mixed.example.org': ['93.184.215.14', '127.0.0.1'], 'v6.example.org': ['fd00::1'] };
const pages = {}; const seen = [];
globalThis.fetch = async (u, init = {}) => {
  const url = new URL(String(u)); seen.push(url.toString());
  if (url.hostname === 'cloudflare-dns.com') {
    const name = url.searchParams.get('name'), type = url.searchParams.get('type'); const ips = dns[name] || [];
    const Answer = ips.filter((ip) => (type === 'AAAA') === ip.includes(':')).map((data) => ({ type: type === 'AAAA' ? 28 : 1, data }));
    return new Response(JSON.stringify({ Status: 0, Answer }), { headers: { 'Content-Type': 'application/dns-json' } });
  }
  const p = pages[url.toString()];
  if (!p) return new Response('nope', { status: 404, headers: { 'Content-Type': 'text/html' } });
  if (p.hang) return new Promise((_, rej) => init.signal.addEventListener('abort', () => rej(new Error('aborted'))));
  if (p.redirect) return new Response(null, { status: 302, headers: { Location: p.redirect } });
  return new Response(p.body, { status: 200, headers: { 'Content-Type': p.type || 'text/html; charset=utf-8' } });
};
const env = () => ({ DB: makeD1(), ASSETS: { fetch: async () => new Response('a') }, SITE_URL: 'https://minuteform.pages.dev', IP_SALT: 'salt' });
const post = (e, body, ip = '198.51.100.7') => worker.fetch(new Request('https://minuteform.pages.dev/api/form-check', { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip } }), e, { waitUntil() {} });

test('private and reserved IPs are recognised', () => {
  for (const ip of ['10.1.2.3', '127.0.0.1', '169.254.169.254', '172.16.0.1', '172.31.255.255', '192.168.1.1', '100.64.0.1', '0.0.0.0', '224.0.0.1', '255.255.255.255', '::1', '::', 'fc00::1', 'fd12::3', 'fe80::1', '::ffff:127.0.0.1', '::ffff:10.0.0.1', '2001:db8::1', '64:ff9b::a00:1', 'garbage'])
    assert.equal(isPrivateIp(ip), true, ip);
  for (const ip of ['93.184.215.14', '1.1.1.1', '8.8.8.8', '172.32.0.1', '2606:4700:4700::1111', '2a00:1450::1']) assert.equal(isPrivateIp(ip), false, ip);
});

test('URL validation blocks non-web schemes, IP literals, odd ports, credentials and internal names', () => {
  for (const u of ['ftp://good.example.org/', 'file:///etc/passwd', 'gopher://x.org', 'http://127.0.0.1/', 'http://2130706433/', 'http://0x7f000001/', 'http://[::1]/', 'http://169.254.169.254/latest/meta-data/',
    'https://good.example.org:8080/', 'https://user:pw@good.example.org/', 'http://localhost/', 'http://printer.local/', 'http://db.internal/', 'http://intranet/', 'https://minuteform.pages.dev/', 'javascript:alert(1)', ''])
    assert.throws(() => checkTargetUrl(u), undefined, u);
  assert.equal(checkTargetUrl('good.example.org/contact').toString(), 'https://good.example.org/contact');
  assert.equal(checkTargetUrl('http://good.example.org:80/x#frag').toString(), 'http://good.example.org/x');
});

test('DNS answers that point inside are refused, including mixed and IPv6 answers', async () => {
  for (const h of ['evil.example.org', 'mixed.example.org', 'v6.example.org']) await assert.rejects(fetchPublicPage('https://' + h + '/'), /private or reserved/, h);
  assert.ok(!seen.some((u) => /evil|mixed|v6\.example/.test(new URL(u).hostname)), 'never fetched the private host itself');
});

test('redirects are re-checked each hop and capped at 3', async () => {
  pages['https://good.example.org/r'] = { redirect: 'http://169.254.169.254/latest/meta-data/' };
  await assert.rejects(fetchPublicPage('https://good.example.org/r'), /IP address/);
  pages['https://good.example.org/r2'] = { redirect: 'https://evil.example.org/' };
  await assert.rejects(fetchPublicPage('https://good.example.org/r2'), /private or reserved/);
  for (let i = 0; i < 5; i++) pages['https://good.example.org/loop' + i] = { redirect: '/loop' + (i + 1) };
  await assert.rejects(fetchPublicPage('https://good.example.org/loop0'), /Too many redirects/);
  pages['https://good.example.org/ok-from'] = { redirect: 'https://shop.example.org/contact' };
  pages['https://shop.example.org/contact'] = { body: '<form action="/send" method="post"><input name="email" type="email"><textarea name="message"></textarea></form>' };
  assert.equal((await fetchPublicPage('https://good.example.org/ok-from')).url, 'https://shop.example.org/contact');
});

test('non-HTML, size cap and timeout', async () => {
  pages['https://good.example.org/img'] = { body: 'x', type: 'image/png' };
  await assert.rejects(fetchPublicPage('https://good.example.org/img'), /not an HTML page/);
  pages['https://good.example.org/big'] = { body: '<p>' + 'a'.repeat(900 * 1024) };
  const big = await fetchPublicPage('https://good.example.org/big'); assert.equal(big.truncated, true); assert.ok(big.html.length <= 600 * 1024);
  pages['https://good.example.org/slow'] = { hang: true };
  const t0 = Date.now(); await assert.rejects(fetchPublicPage('https://good.example.org/slow'), /8 seconds/); assert.ok(Date.now() - t0 < 9500);
});

test('analyzer: mailto, missing honeypot, GET, third-party services, honeypot and captcha detection', () => {
  const r = analyzeForms(`<form action="mailto:me@x.org"><input name="name"><input name="email" type="email"><textarea name="msg"></textarea></form>
    <form action="https://formspree.io/f/abc" method="POST"><input name="email" type="email"><input name="_gotcha" style="display:none"><textarea name="m"></textarea></form>
    <form action="/search" method="get"><input type="search" name="q"></form>
    <form action="/contact.php"><input name="name"><input name="phone"></form>
    <a href="mailto:hi@x.org">mail</a>`, 'https://good.example.org/contact');
  assert.equal(r.form_count, 4);
  const [m, fs, s, g] = r.forms;
  assert.equal(m.mailto, true); assert.ok(m.issues.some((x) => /mailto/.test(x))); assert.ok(m.issues.some((x) => /honeypot/.test(x)));
  assert.equal(fs.service, 'Formspree'); assert.equal(fs.honeypot, true); assert.equal(fs.target, 'third-party'); assert.equal(fs.issues.length, 0);
  assert.equal(s.kind, 'search'); assert.equal(s.issues.length, 0);
  assert.equal(g.method, 'GET'); assert.equal(g.target, 'same-site'); assert.ok(g.issues.some((x) => /GET/.test(x)));
  assert.equal(r.mailto_links, 1); assert.ok(r.summary.some((x) => /mailto/.test(x)));
  const c = analyzeForms('<script src="https://challenges.cloudflare.com/turnstile/v0/api.js"></script><form method="post" action="/x"><input name="email" type="email"><textarea name="m"></textarea></form>', 'https://good.example.org/');
  assert.deepEqual(c.captcha, ['Cloudflare Turnstile']); assert.equal(c.forms[0].issues.length, 0);
  const n = analyzeForms('<form name="contact" method="POST" data-netlify="true" netlify-honeypot="bot-field"><input name="bot-field"><input name="email" type="email"></form>', 'https://good.example.org/');
  assert.equal(n.platform, 'Netlify Forms'); assert.equal(n.forms[0].service, 'Netlify Forms'); assert.equal(n.forms[0].honeypot, true);
  const e = analyzeForms('<iframe src="https://form.jotform.com/123"></iframe>', 'https://good.example.org/');
  assert.equal(e.form_count, 0); assert.deepEqual(e.embeds, ['Jotform']); assert.ok(/embedded widget/.test(e.summary[0]));
  const l = analyzeForms('<form action="/login" method="post"><input name="user"><input type="password" name="pw"></form>', 'https://good.example.org/');
  assert.equal(l.forms[0].kind, 'login'); assert.equal(l.forms[0].issues.length, 0);
});

test('API: end to end, CTA carries src=formcheck, rate limit 10/hour per IP, bad input 400', async () => {
  const e = env();
  pages['https://good.example.org/contact'] = { body: '<form action="mailto:a@b.org"><input name="name"><input name="email" type="email"></form>' };
  const r = await post(e, { url: 'good.example.org/contact' });
  assert.equal(r.status, 200); const j = await r.json();
  assert.equal(j.form_count, 1); assert.equal(j.forms[0].mailto, true); assert.match(j.next.url, /\/signup\/\?src=formcheck$/);
  assert.equal((await post(e, { url: 'http://127.0.0.1/' }, '198.51.100.8')).status, 400);
  assert.equal((await post(e, { nope: 1 }, '198.51.100.8')).status, 400);
  for (let i = 0; i < 9; i++) await post(e, { url: 'good.example.org/contact' }, '198.51.100.9');
  assert.equal((await post(e, { url: 'good.example.org/contact' }, '198.51.100.9')).status, 200);
  const lim = await post(e, { url: 'good.example.org/contact' }, '198.51.100.9');
  assert.equal(lim.status, 429); assert.ok(lim.headers.get('Retry-After'));
  const rows = (await e.DB.prepare("SELECT k FROM rate WHERE k LIKE 'fc:%'").all()).results.map((x) => x.k);
  assert.ok(rows.every((k) => !k.includes('198.51')), 'IP is hashed in the rate key');
  await e.DB.prepare("UPDATE rate SET reset_at = 1 WHERE k LIKE 'fc:%'").run();
  const orig = Math.random; Math.random = () => 0; try { await post(e, { url: 'good.example.org/contact' }, '198.51.100.10'); } finally { Math.random = orig; }
  const left = (await e.DB.prepare("SELECT k FROM rate WHERE k LIKE 'fc:%'").all()).results.map((x) => x.k);
  assert.equal(left.length, 2, 'only fc:all and the new caller remain'); assert.ok(left.includes('fc:all'));
});

test('page is built, linked, CSP-safe, and src.js knows formcheck', () => {
  const pub = new URL('../public/', import.meta.url); const read = (p) => fs.readFileSync(new URL(p, pub), 'utf8');
  const html = read('tools/form-check/index.html');
  assert.ok(html.includes('/js/formcheck.js')); assert.ok(html.includes('Powered by Minuteform, free plan'));
  assert.ok(!/<script(?![^>]*src=)[^>]*>/.test(html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '')));
  for (const p of ['index.html', 'docs/index.html', 'tools/index.html', 'sitemap.xml', 'llms.txt']) assert.ok(read(p).includes('/tools/form-check/'), p);
  const js = read('js/formcheck.js'); assert.ok(js.includes("fetch('/api/form-check'")); assert.ok(!/innerHTML/.test(js), 'renders with textContent only');
  assert.ok(read('js/src.js').includes("'formcheck'"));
});
