import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import worker, { verifyStripeSignature, toCsv, safeHttpsUrl, rateLimit, VERSION } from '../src/worker.js';
import { makeD1 } from './d1-shim.mjs';

const WHSEC = 'whsec_test_' + 'x'.repeat(24);
function env(extra = {}) {
  return { DB: makeD1(), ASSETS: { fetch: async () => new Response('asset') }, SITE_URL: 'https://minuteform.pages.dev', STRIPE_WEBHOOK_SECRET: WHSEC,
    PAYMENT_LINK_PRO: 'https://buy.stripe.com/test_pro', PAYMENT_LINK_AGENCY: 'https://buy.stripe.com/test_agency', PRICE_PRO: 'price_pro', PRICE_AGENCY: 'price_agency', ...extra };
}
let ipn = 1;
const call = (e, method, path, { body, key, headers = {}, ip } = {}) => worker.fetch(new Request('https://minuteform.pages.dev' + path, {
  method, body: body === undefined ? undefined : (typeof body === 'string' || body instanceof URLSearchParams ? body : JSON.stringify(body)),
  headers: { 'CF-Connecting-IP': ip || '203.0.113.' + (ipn++ % 250), ...(body !== undefined && !(body instanceof URLSearchParams) ? { 'Content-Type': 'application/json' } : {}), ...(key ? { Authorization: 'Bearer ' + key } : {}), ...headers } }), e, { waitUntil: (p) => pending.push(p) });
const pending = []; const settle = () => Promise.all(pending.splice(0));
function signed(payload, secret = WHSEC, t = Math.floor(Date.now() / 1000)) { return `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${payload}`).digest('hex')}`; }
async function stripeEvent(e, ev) { const p = JSON.stringify(ev); return call(e, 'POST', '/api/stripe/webhook', { body: p, headers: { 'Stripe-Signature': signed(p) } }); }
async function signup(e) { const r = await call(e, 'POST', '/api/signup', { body: { email: 'owner@example.com', company: 'Acme Plumbing', accept_terms: true } }); assert.equal(r.status, 201); return (await r.json()).api_key; }
const realFetch = globalThis.fetch; const outbound = [];
globalThis.fetch = async (u, init) => { const s = String(u); if (s.startsWith('http://localhost') || s.startsWith('http://127.')) return realFetch(u, init); outbound.push({ url: s, init }); return new Response('ok', { status: 200 }); };

test('stripe signature verification: valid, tampered, wrong secret, stale, multiple v1', async () => {
  const p = '{"id":"evt_1"}';
  assert.equal(await verifyStripeSignature(p, signed(p), WHSEC), true);
  assert.equal(await verifyStripeSignature(p + ' ', signed(p), WHSEC), false);
  assert.equal(await verifyStripeSignature(p, signed(p, 'whsec_other'), WHSEC), false);
  assert.equal(await verifyStripeSignature(p, signed(p, WHSEC, Math.floor(Date.now() / 1000) - 1000), WHSEC), false);
  const t = Math.floor(Date.now() / 1000); const good = createHmac('sha256', WHSEC).update(`${t}.${p}`).digest('hex');
  assert.equal(await verifyStripeSignature(p, `t=${t},v1=deadbeef,v1=${good}`, WHSEC), true);
  assert.equal(await verifyStripeSignature(p, null, WHSEC), false);
});

test('webhook rejects unsigned requests', async () => {
  const e = env(); const r = await call(e, 'POST', '/api/stripe/webhook', { body: '{"id":"evt_x","type":"checkout.session.completed"}', headers: { 'Stripe-Signature': 't=1,v1=00' } });
  assert.equal(r.status, 400);
});

test('end-to-end: checkout -> signed webhook -> claim key -> paid limits -> cancel downgrades', async () => {
  const e = env();
  const c = await (await call(e, 'POST', '/api/checkout', { body: { plan: 'pro', email: 'buyer@example.com' } })).json();
  assert.equal(c.mode, 'payment_link'); assert.match(c.url, /client_reference_id=clm_/);
  assert.equal((await call(e, 'POST', '/api/claim', { body: { claim: c.claim } })).status, 202);
  const ev = { id: 'evt_cs1', type: 'checkout.session.completed', data: { object: { id: 'cs_test_1', client_reference_id: c.claim, payment_status: 'paid', customer: 'cus_1', subscription: 'sub_1', customer_details: { email: 'buyer@example.com' } } } };
  assert.equal((await (await stripeEvent(e, ev)).json()).result, 'fulfilled');
  assert.equal((await (await stripeEvent(e, ev)).json()).result, 'duplicate', 'idempotent on retries');
  const cl = await (await call(e, 'POST', '/api/claim', { body: { claim: c.claim } })).json();
  assert.equal(cl.status, 'ready'); assert.match(cl.api_key, /^mf_[a-f0-9]{48}$/);
  assert.equal((await call(e, 'POST', '/api/claim', { body: { claim: c.claim } })).status, 409, 'key only issued once');
  const me = await (await call(e, 'GET', '/api/me', { key: cl.api_key })).json();
  assert.equal(me.account.plan, 'pro');
  for (let i = 0; i < 3; i++) assert.equal((await call(e, 'POST', '/api/forms', { key: cl.api_key, body: { name: 'F' + i } })).status, 201);
  await stripeEvent(e, { id: 'evt_up', type: 'customer.subscription.updated', data: { object: { id: 'sub_1', customer: 'cus_1', status: 'active', items: { data: [{ price: { id: 'price_agency' } }] } } } });
  assert.equal((await (await call(e, 'GET', '/api/me', { key: cl.api_key })).json()).account.plan, 'agency');
  await stripeEvent(e, { id: 'evt_pf', type: 'invoice.payment_failed', data: { object: { id: 'in_1', customer: 'cus_1' } } });
  assert.equal((await (await call(e, 'GET', '/api/me', { key: cl.api_key })).json()).account.status, 'past_due');
  await stripeEvent(e, { id: 'evt_del', type: 'customer.subscription.deleted', data: { object: { id: 'sub_1', customer: 'cus_1', status: 'canceled' } } });
  const after = await (await call(e, 'GET', '/api/me', { key: cl.api_key })).json();
  assert.equal(after.account.plan, 'free');
  assert.equal((await call(e, 'POST', '/api/forms', { key: cl.api_key, body: { name: 'over' } })).status, 402, 'free plan form cap enforced');
});

test('upgrade of an existing free account via checkout', async () => {
  const e = env(); const key = await signup(e);
  const c = await (await call(e, 'POST', '/api/checkout', { key, body: { plan: 'agency' } })).json();
  await stripeEvent(e, { id: 'evt_u1', type: 'checkout.session.completed', data: { object: { client_reference_id: c.claim, payment_status: 'paid', customer: 'cus_9', subscription: 'sub_9' } } });
  assert.equal((await (await call(e, 'GET', '/api/me', { key })).json()).account.plan, 'agency');
  assert.equal((await (await call(e, 'POST', '/api/claim', { body: { claim: c.claim } })).json()).status, 'upgraded');
});

test('signup validation, honeypot, terms', async () => {
  const e = env();
  assert.equal((await call(e, 'POST', '/api/signup', { body: { email: 'nope', accept_terms: true } })).status, 422);
  assert.equal((await call(e, 'POST', '/api/signup', { body: { email: 'a@b.com' } })).status, 400);
  assert.equal((await call(e, 'POST', '/api/signup', { body: '[1]' })).status, 400);
  const hp = await call(e, 'POST', '/api/signup', { body: { email: 'a@b.com', accept_terms: true, website: 'spam' } });
  assert.equal(hp.status, 200); assert.equal((await hp.json()).api_key, undefined);
});

test('rate limiting on signup per IP', async () => {
  const e = env(); let last;
  for (let i = 0; i < 6; i++) last = await call(e, 'POST', '/api/signup', { ip: '198.51.100.7', body: { email: `x${i}@example.com`, accept_terms: true } });
  assert.equal(last.status, 429);
});

test('auth required and key rotation invalidates old key', async () => {
  const e = env(); assert.equal((await call(e, 'GET', '/api/forms')).status, 401);
  assert.equal((await call(e, 'GET', '/api/forms', { key: 'mf_' + '0'.repeat(48) })).status, 401);
  const key = await signup(e);
  const nk = (await (await call(e, 'POST', '/api/keys/rotate', { key })).json()).api_key;
  assert.equal((await call(e, 'GET', '/api/me', { key })).status, 401);
  assert.equal((await call(e, 'GET', '/api/me', { key: nk })).status, 200);
});

test('intake: urlencoded + json, honeypot, validation, notifications signed, export, delete', async () => {
  const e = env(); const key = await signup(e); outbound.length = 0;
  const f = (await (await call(e, 'POST', '/api/forms', { key, body: { name: 'Quote form', notify: ['https://hooks.slack.com/services/T/B/X'], ntfy_topic: 'acme-leads-123', reply_message: 'We reply within 10 minutes.' } })).json()).form;
  assert.equal((await call(e, 'PATCH', '/api/forms/' + f.id, { key, body: { notify: ['http://169.254.169.254/'] } })).status, 400, 'SSRF guard');
  assert.equal((await call(e, 'PATCH', '/api/forms/' + f.id, { key, body: { notify: ['https://a.example', 'https://b.example'] } })).status, 400, 'free plan target cap');
  const r1 = await call(e, 'POST', '/f/' + f.public_id, { body: new URLSearchParams({ name: 'Jane', email: 'jane@example.com', message: 'Leaky tap' }), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
  assert.equal(r1.status, 303); assert.match(r1.headers.get('Location'), /thanks/);
  const r2 = await call(e, 'POST', '/f/' + f.public_id, { body: { name: 'Bob', phone: '555', email: 'bob@example.com' }, headers: { Accept: 'application/json' } });
  assert.equal(r2.status, 200); assert.equal((await r2.json()).message, 'We reply within 10 minutes.');
  assert.equal((await call(e, 'POST', '/f/' + f.public_id, { body: { email: 'not-an-email' } })).status, 422);
  assert.equal((await call(e, 'POST', '/f/' + f.public_id, { body: { _gotcha: 'bot', name: 'spam' } })).status, 200);
  assert.equal((await call(e, 'POST', '/f/0000000000000000', { body: { a: 'b' } })).status, 404);
  assert.equal((await call(e, 'POST', '/f/' + f.public_id, { body: 'x', headers: { 'Content-Type': 'text/plain' } })).status, 415);
  await settle();
  const slack = outbound.filter((o) => o.url.startsWith('https://hooks.slack.com'));
  assert.equal(slack.length, 2); assert.match(JSON.parse(slack[0].init.body).text, /New lead on Quote form/);
  const sig = slack[0].init.headers['X-Minuteform-Signature']; const [, t, v1] = sig.match(/^t=(\d+),v1=([a-f0-9]{64})$/);
  assert.equal(createHmac('sha256', f.signing_secret).update(`${t}.${slack[0].init.body}`).digest('hex'), v1, 'receiver can verify webhook');
  assert.equal(outbound.filter((o) => o.url.startsWith('https://ntfy.sh/acme-leads-123')).length, 2);
  const list = (await (await call(e, 'GET', `/api/forms/${f.id}/submissions`, { key })).json()).submissions;
  assert.equal(list.length, 2, 'honeypot not stored');
  const csv = await (await call(e, 'GET', `/api/forms/${f.id}/submissions.csv`, { key })).text();
  assert.match(csv, /^id,created_at,/); assert.match(csv, /Jane/);
  assert.equal((await call(e, 'DELETE', '/api/submissions/' + list[0].id, { key })).status, 200);
  const exp = await (await call(e, 'GET', '/api/export', { key })).json();
  assert.equal(exp.submissions.length, 1); assert.ok(exp.audit.some((a) => a.action === 'form.created'));
  const otherKey = await signup(e); assert.equal((await call(e, 'GET', `/api/forms/${f.id}/submissions`, { key: otherKey })).status, 404, 'tenant isolation');
  assert.equal((await call(e, 'DELETE', '/api/account', { key, body: { confirm: 'DELETE' } })).status, 200);
  assert.equal((await call(e, 'GET', '/api/me', { key })).status, 401);
  assert.equal((await call(e, 'POST', '/f/' + f.public_id, { body: { a: 'b' } })).status, 404);
});

test('free plan monthly quota and allowed origins', async () => {
  const e = env(); const key = await signup(e);
  const f = (await (await call(e, 'POST', '/api/forms', { key, body: { name: 'Q', allowed_origins: 'https://acme.example' } })).json()).form;
  assert.equal((await call(e, 'POST', '/f/' + f.public_id, { body: { a: 'b' }, headers: { Origin: 'https://evil.example' } })).status, 403);
  e.DB._db.prepare("UPDATE accounts SET usage_month=?, usage_count=100").run(new Date().toISOString().slice(0, 7));
  assert.equal((await call(e, 'POST', '/f/' + f.public_id, { body: { a: 'b' }, headers: { Origin: 'https://acme.example' } })).status, 402);
});

test('csv export neutralises spreadsheet formulas; url guard', () => {
  const csv = toCsv([{ id: 's', created_at: 0, data: { a: '=HYPERLINK("x")', b: 'x,y' } }]);
  assert.match(csv, /'=HYPERLINK/); assert.match(csv, /"x,y"/);
  assert.throws(() => safeHttpsUrl('https://localhost/x', 'u')); assert.throws(() => safeHttpsUrl('https://10.0.0.1/x', 'u'));
  assert.equal(safeHttpsUrl('https://example.com/a', 'u'), 'https://example.com/a');
});

test('health and unknown routes, static passthrough', async () => {
  const e = env(); const h = await call(e, 'GET', '/healthz'); assert.equal(h.status, 200); assert.equal((await h.json()).components.database, 'operational');
  assert.equal(await (await call(e, 'GET', '/pricing/')).text(), 'asset');
  assert.equal((await call(e, 'GET', '/f/' + 'a'.repeat(16))).status, 405);
});

test('Checkout Session creation against stripe-mock (if STRIPE_MOCK_URL set)', { skip: !process.env.STRIPE_MOCK_URL }, async () => {
  const e = env({ STRIPE_SECRET_KEY: 'sk_test_123', STRIPE_API_BASE: process.env.STRIPE_MOCK_URL });
  const r = await call(e, 'POST', '/api/checkout', { body: { plan: 'pro', email: 'buyer@example.com' } });
  const j = await r.json(); assert.equal(r.status, 200, JSON.stringify(j)); assert.equal(j.mode, 'checkout_session'); assert.ok(j.url);
});

test('rateLimit helper trips at the bound and sets Retry-After on intake', async () => {
  const e = env();
  for (let i = 0; i < 3; i++) await rateLimit(e, 'unit:a', 3, 60);
  await assert.rejects(() => rateLimit(e, 'unit:a', 3, 60), (err) => err.status === 429 && Number(err.headers['Retry-After']) >= 1);
  const key = await signup(e);
  const f = (await (await call(e, 'POST', '/api/forms', { key, body: { name: 'Q' } })).json()).form;
  let last;
  for (let i = 0; i < 11; i++) last = await call(e, 'POST', '/f/' + f.public_id, { ip: '198.51.100.9', body: { a: 'b' + i } });
  assert.equal(last.status, 429);
  assert.match(last.headers.get('Retry-After') || '', /^\d+$/);
  const body = await last.json();
  assert.match(body.error, /Too many requests/);
});

test('plan quotas: form cap, retention max, notify cap, monthly submissions after upgrade', async () => {
  const e = env(); const key = await signup(e);
  const created = await call(e, 'POST', '/api/forms', { key, body: { name: 'Only', retention_days: 31 } });
  assert.equal(created.status, 400, 'free retention max is 30');
  const f = (await (await call(e, 'POST', '/api/forms', { key, body: { name: 'Only', retention_days: 30 } })).json()).form;
  assert.equal((await call(e, 'POST', '/api/forms', { key, body: { name: 'Two' } })).status, 402);
  assert.equal((await call(e, 'PATCH', `/api/forms/${f.id}`, { key, body: { retention_days: 90 } })).status, 400);
  // upgrade to pro via checkout claim path
  const c = await (await call(e, 'POST', '/api/checkout', { key, body: { plan: 'pro' } })).json();
  await stripeEvent(e, { id: 'evt_qpro', type: 'checkout.session.completed', data: { object: { client_reference_id: c.claim, payment_status: 'paid', customer: 'cus_q', subscription: 'sub_q' } } });
  const me = await (await call(e, 'GET', '/api/me', { key })).json();
  assert.equal(me.account.plan, 'pro');
  assert.equal(me.account.limits.monthly, 5000);
  assert.equal(me.account.limits.forms, 20);
  assert.equal((await call(e, 'PATCH', `/api/forms/${f.id}`, { key, body: { retention_days: 365 } })).status, 200);
  assert.equal((await call(e, 'PATCH', `/api/forms/${f.id}`, { key, body: { retention_days: 366 } })).status, 400);
  // monthly quota uses the account plan
  e.DB._db.prepare('UPDATE accounts SET usage_month=?, usage_count=5000').run(new Date().toISOString().slice(0, 7));
  assert.equal((await call(e, 'POST', '/f/' + f.public_id, { body: { a: 'b' } })).status, 402);
  e.DB._db.prepare('UPDATE accounts SET usage_count=4999').run();
  assert.equal((await call(e, 'POST', '/f/' + f.public_id, { body: { a: 'ok' } })).status, 200);
});

test('data export, account deletion confirm, and status history', async () => {
  const e = env(); const key = await signup(e);
  assert.equal((await call(e, 'DELETE', '/api/account', { key, body: { confirm: 'nope' } })).status, 400);
  const exp = await (await call(e, 'GET', '/api/export', { key })).json();
  assert.equal(exp.account.email, 'owner@example.com');
  assert.ok(Array.isArray(exp.forms) && Array.isArray(exp.submissions) && Array.isArray(exp.audit));
  const st = await call(e, 'GET', '/api/status');
  assert.equal(st.status, 200);
  const sj = await st.json();
  assert.equal(sj.ok, true);
  assert.equal(sj.components.database, 'operational');
  assert.equal(sj.components.payments, 'configured');
  assert.equal(sj.version, VERSION);
  assert.ok(Array.isArray(sj.checks));
  assert.ok(sj.checks.length >= 1);
  assert.equal(sj.checks[0].source, 'live');
  const hz = await (await call(e, 'GET', '/healthz')).json();
  assert.equal(hz.ok, true);
  // second live check inside 15 min is not written again
  const st2 = await (await call(e, 'GET', '/api/status')).json();
  assert.equal(st2.checks.length, sj.checks.length);
});

test('enterprise contact: validation, honeypot, and persistence', async () => {
  const e = env();
  assert.equal((await call(e, 'POST', '/api/enterprise', { body: { name: 'A', email: 'bad', message: 'Hi' } })).status, 422);
  assert.equal((await call(e, 'POST', '/api/enterprise', { body: { email: 'a@b.com', message: 'Hi' } })).status, 400);
  const hp = await call(e, 'POST', '/api/enterprise', { body: { name: 'Bot', email: 'bot@example.com', message: 'x', website: 'http://spam' } });
  assert.equal(hp.status, 200);
  const ok = await call(e, 'POST', '/api/enterprise', { body: { name: 'Pat Lee', email: 'pat@agency.example', company: 'Lee Sites', message: 'Need invoiced billing and a reviewed DPA for 40 client forms.' } });
  assert.equal(ok.status, 201);
  const j = await ok.json();
  assert.equal(j.ok, true);
  assert.match(j.id, /^inq_/);
  const row = e.DB._db.prepare('SELECT email, status FROM enterprise_inquiries').get();
  assert.equal(row.email, 'pat@agency.example');
  assert.equal(row.status, 'new');
});


test('checkout attribution: source labels the client_reference_id, unknown/hostile values become direct, claim still redeems', async () => {
  const e = env();
  const cases = [['pitch', 'pitch'], ['Migrate-Free', 'migrate-free'], ['bluesky', 'bluesky'], ['telegraph', 'telegraph'], ['integrations', 'integrations'], [undefined, 'direct'], ['evil&x=1', 'direct'], ['clm_x', 'direct'], [42, 'direct']];
  for (const [src, want] of cases) {
    const c = await (await call(e, 'POST', '/api/checkout', { body: { plan: 'agency', src } })).json();
    assert.equal(c.source, want, String(src));
    assert.match(c.claim, new RegExp('^clm_' + want + '_[A-Za-z0-9]{20,64}$'));
    const crid = new URL(c.url).searchParams.get('client_reference_id');
    assert.equal(crid, c.claim); assert.match(crid, /^[A-Za-z0-9_-]{1,200}$/, 'Stripe client_reference_id charset');
  }
  const c = await (await call(e, 'POST', '/api/checkout', { body: { plan: 'pro', src: 'pitch' } })).json();
  const ev = { id: 'evt_attr1', type: 'checkout.session.completed', data: { object: { client_reference_id: c.claim, payment_status: 'paid', customer: 'cus_attr', subscription: 'sub_attr', customer_details: { email: 'a@example.com' } } } };
  assert.equal((await (await stripeEvent(e, ev)).json()).result, 'fulfilled');
  const cl = await (await call(e, 'POST', '/api/claim', { body: { claim: c.claim } })).json();
  assert.equal(cl.status, 'ready'); assert.equal(cl.plan, 'pro');
});
