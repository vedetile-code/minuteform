// V9.1: the form-checker next-step links must point at pages that exist (no broken conversion path).
import { test } from 'node:test'; import assert from 'node:assert'; import fs from 'node:fs';
const js = fs.readFileSync(new URL('../site-src/js/formcheck.js', import.meta.url), 'utf8');
test('every platform guide in formcheck.js exists in public/integrations', () => {
  const m = js.match(/const GUIDES = (\{[^}]*\})/); assert.ok(m, 'GUIDES map present');
  const slugs = [...m[1].matchAll(/'([a-z-]+)'(?=\s*[,}])/g)].map((x) => x[1]);
  assert.ok(slugs.length >= 5);
  for (const s of new Set(slugs)) assert.ok(fs.existsSync(new URL(`../public/integrations/${s}/index.html`, import.meta.url)), 'missing guide ' + s);
});
test('signup and migrate links carry the formcheck source and the pages exist', () => {
  assert.match(js, /\/signup\/\?src=formcheck/); assert.match(js, /\/migrate-free\/\?src=formcheck/);
  for (const p of ['signup', 'migrate-free']) assert.ok(fs.existsSync(new URL(`../public/${p}/index.html`, import.meta.url)), p);
});
test('renders with textContent only (no innerHTML)', () => { assert.ok(!/innerHTML/.test(js)); });
