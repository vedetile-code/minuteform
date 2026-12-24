import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import worker from '../src/worker.js';
import { makeD1 } from './d1-shim.mjs';

const root = new URL('../', import.meta.url);
const pub = new URL('../public/', import.meta.url);
const pluginDir = new URL('../wordpress-plugin/minuteform-lead-alerts/', import.meta.url);
const readFile = (u) => fs.readFileSync(u, 'utf8');

test('WordPress plugin source files have required hooks, shortcode, white-label constants, and WP security checks', () => {
  const php = readFile(new URL('minuteform-lead-alerts.php', pluginDir));
  const readme = readFile(new URL('readme.txt', pluginDir));
  const uninstall = readFile(new URL('uninstall.php', pluginDir));

  // Security basics
  assert.ok(php.includes("defined( 'ABSPATH' )"), 'ABSPATH guard');
  assert.ok(uninstall.includes("defined( 'WP_UNINSTALL_PLUGIN' )"), 'WP_UNINSTALL_PLUGIN guard');
  assert.ok(php.includes("current_user_can( 'manage_options' )"), 'capability check');
  assert.ok(php.includes('check_admin_referer') && php.includes('wp_nonce_field'), 'nonce check');
  for (const fn of ['sanitize_text_field', 'esc_url_raw', 'esc_html', 'esc_attr']) {
    assert.ok(php.includes(fn), 'uses ' + fn);
  }

  // Supported form plugin hooks
  for (const hook of [
    'wpcf7_mail_sent',
    'wpforms_process_complete',
    'gform_after_submission',
    'ninja_forms_after_submission',
    'elementor_pro/forms/new_record',
  ]) {
    assert.ok(php.includes(hook), 'hook ' + hook);
  }

  // Shortcode & test lead
  assert.ok(php.includes("add_shortcode( 'minuteform'"), 'minuteform shortcode');
  assert.ok(php.includes('admin_post_minuteform_send_test_lead'), 'test lead handler');
  assert.ok(php.includes("'_gotcha'") || php.includes('name="_gotcha"'), 'honeypot field');

  // Agency White-Label constants & plugin list filter
  for (const c of [
    'MINUTEFORM_WHITELABEL',
    'MINUTEFORM_BRAND_NAME',
    'MINUTEFORM_MENU_LABEL',
    'MINUTEFORM_SUPPORT_URL',
    'MINUTEFORM_SUPPORT_EMAIL',
  ]) {
    assert.ok(php.includes(c), 'constant ' + c);
  }
  assert.ok(php.includes("add_filter( 'all_plugins'"), 'plugins list white-label filter');

  // Valid WordPress.org readme.txt sections
  for (const section of ['=== Minuteform Lead Alerts ===', '== Description ==', '== Installation ==', '== Changelog ==']) {
    assert.ok(readme.includes(section), 'readme section ' + section);
  }
});

test('build_site.py packages a valid installable zip at public/downloads/minuteform-lead-alerts.zip', () => {
  const zipPath = fileURLToPath(new URL('downloads/minuteform-lead-alerts.zip', pub));
  assert.ok(fs.existsSync(zipPath), 'zip exists');
  const out = execFileSync('python3', ['-c', 'import sys, zipfile, json; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; print(json.dumps(sorted(z.namelist())))', zipPath], { encoding: 'utf8' });
  const names = JSON.parse(out);
  assert.deepEqual(names, [
    'minuteform-lead-alerts/license.txt',
    'minuteform-lead-alerts/minuteform-lead-alerts.css',
    'minuteform-lead-alerts/minuteform-lead-alerts.php',
    'minuteform-lead-alerts/readme.txt',
    'minuteform-lead-alerts/uninstall.php',
  ]);
});

test('/wordpress/ page is built, in sitemap, links to zip, and has no inline scripts', () => {
  const html = readFile(new URL('wordpress/index.html', pub));
  const sitemap = readFile(new URL('sitemap.xml', pub));
  assert.ok(sitemap.includes('https://minuteform.pages.dev/wordpress/'), '/wordpress/ in sitemap');
  assert.ok(html.includes('/downloads/minuteform-lead-alerts.zip'), 'download link');
  assert.ok(html.includes('MINUTEFORM_WHITELABEL'), 'wp-config snippet');
  assert.ok(html.includes('Contact Form 7') && html.includes('Elementor Pro'), 'supported plugins');
  assert.ok(!/<script(?![^>]*src=)[^>]*>/.test(html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '')), 'no inline scripts (CSP)');
});

test('Agency plan white-label branding prefixes alert titles and supports PATCH /api/me', async () => {
  const db = makeD1();
  const env = { DB: db, SITE_URL: 'https://minuteform.pages.dev', IP_SALT: 'test', ASSETS: { fetch: () => new Response('asset') } };

  const pending = [];
  const call = (method, path, body, headers = {}) => worker.fetch(
    new Request('https://minuteform.pages.dev' + path, {
      method,
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    }),
    env,
    { waitUntil: (p) => pending.push(p) },
  );

  const s = await (await call('POST', '/api/signup', { email: 'agency@example.com', company: 'Northstar Digital', accept_terms: true })).json();
  const auth = { Authorization: 'Bearer ' + s.api_key };
  // Upgrade account to agency in DB
  db._db.prepare("UPDATE accounts SET plan='agency' WHERE id=?").run(s.account_id);

  // Update brand via PATCH /api/me
  const patched = await (await call('PATCH', '/api/me', { company: 'Acme Web Agency' }, auth)).json();
  assert.equal(patched.account.company, 'Acme Web Agency');

  const f = await (await call('POST', '/api/forms', { name: 'Client Quote Form', notify: ['https://hooks.slack.com/services/T/B/X', 'https://example.com/hook'] }, auth)).json();

  const sent = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => { sent.push({ url: String(url), body: JSON.parse(init.body) }); return new Response('ok', { status: 200 }); };
  try {
    const res = await call('POST', '/f/' + f.form.public_id, { name: 'Jane', email: 'jane@example.com', message: 'Need quote' }, { Accept: 'application/json' });
    assert.equal(res.status, 200);
    await Promise.all(pending);
  } finally {
    globalThis.fetch = origFetch;
  }

  const slack = sent.find((x) => x.url.includes('hooks.slack.com'));
  const hook = sent.find((x) => x.url.includes('example.com/hook'));
  assert.ok(slack && slack.body.text.startsWith('*[Acme Web Agency] New lead on Client Quote Form*'), 'Slack alert branded');
  assert.ok(hook && hook.body.brand === 'Acme Web Agency', 'Webhook payload includes agency brand');
});

test('3 high-intent WP troubleshooting pages are built, in sitemap, CSP-safe, and link to plugin', () => {
  const sitemap = readFile(new URL('sitemap.xml', pub));
  for (const slug of ['fix-cf7-not-sending-emails', 'wpforms-slack-sms-without-zapier', 'agency-white-label-forms']) {
    const html = readFile(new URL(slug + '/index.html', pub));
    assert.ok(sitemap.includes(`https://minuteform.pages.dev/${slug}/`), slug + ' in sitemap');
    assert.ok(html.includes('/wordpress/') && html.includes('/downloads/minuteform-lead-alerts.zip'), slug + ' links to plugin');
    assert.ok(!/<script(?![^>]*src=)[^>]*>/.test(html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '')), slug + ' CSP-safe');
  }
});
