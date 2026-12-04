import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const pub = new URL('../public/', import.meta.url);
const read = (p) => fs.readFileSync(new URL(p, pub), 'utf8');
test('free tools are built, in the sitemap, and load only same-origin scripts', () => {
  const sitemap = read('sitemap.xml');
  for (const [path, js] of [['tools/form-generator', 'formgen.js'], ['tools/form-tester', 'formtest.js'], ['tools/honeypot-snippets', 'honeypot.js'], ['tools', null]]) {
    const html = read(path + '/index.html');
    assert.ok(sitemap.includes(`https://minuteform.pages.dev/${path}/`), path + ' in sitemap');
    assert.ok(html.includes('Powered by Minuteform, free plan'), path + ' CTA');
    assert.ok(!/<script(?![^>]*src=)[^>]*>/.test(html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '')), path + ' has no inline script (CSP)');
    if (js) { assert.ok(html.includes('/js/' + js)); assert.ok(fs.existsSync(new URL('js/' + js, pub))); }
  }
});
test('form tester only targets same-origin Minuteform endpoints', () => {
  const js = read('js/formtest.js');
  assert.ok(js.includes("fetch('/f/'"));
  assert.ok(!/fetch\(\s*f\.endpoint/.test(js));
});
