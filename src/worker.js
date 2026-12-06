// Minuteform — Cloudflare Pages advanced-mode worker (_worker.js). No dependencies.
// Bindings: DB (D1), ASSETS (static). Vars: SITE_URL, PAYMENT_LINK_PRO, PAYMENT_LINK_AGENCY, PRICE_PRO, PRICE_AGENCY,
// IP_SALT. Secrets: STRIPE_WEBHOOK_SECRET (required for fulfilment), STRIPE_SECRET_KEY (optional; enables API-created
// Checkout Sessions instead of Payment Links). STRIPE_API_BASE (tests only).
export const VERSION = '1.1.0';
export const PLANS = {
  free:   { name: 'Free',   forms: 1,   monthly: 100,   retentionMax: 30,  targets: 1 },
  pro:    { name: 'Pro',    forms: 20,  monthly: 5000,  retentionMax: 365, targets: 5 },
  agency: { name: 'Agency', forms: 200, monthly: 25000, retentionMax: 730, targets: 10 },
};
const MAX_BODY = 32 * 1024, MAX_FIELDS = 50, MAX_NAME = 64, MAX_VALUE = 5000;
const enc = new TextEncoder();
const now = () => Math.floor(Date.now() / 1000);
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
export const rand = (n = 16) => hex(crypto.getRandomValues(new Uint8Array(n)));
export const sha256 = async (s) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
async function hmacHex(secret, msg) {
  const k = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(msg)));
}
function safeEq(a, b) { if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }
const SEC_HEADERS = {
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains', 'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; form-action 'self' https://buy.stripe.com https://checkout.stripe.com; frame-ancestors 'none'; base-uri 'none'";
class HttpError extends Error { constructor(status, msg, headers = {}) { super(msg); this.status = status; this.headers = headers; } }
function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...SEC_HEADERS, ...extra } });
}
const log = (o) => console.log(JSON.stringify({ t: new Date().toISOString(), ...o }));
const audit = (env, acc, action, detail = '') => env.DB.prepare('INSERT INTO audit (account_id, at, action, detail) VALUES (?,?,?,?)').bind(acc, now(), action, String(detail).slice(0, 500)).run();

export async function rateLimit(env, key, limit, windowSec) {
  const t = now();
  const row = await env.DB.prepare(
    `INSERT INTO rate (k, n, reset_at) VALUES (?1, 1, ?2)
     ON CONFLICT(k) DO UPDATE SET n = CASE WHEN rate.reset_at <= ?3 THEN 1 ELSE rate.n + 1 END,
       reset_at = CASE WHEN rate.reset_at <= ?3 THEN ?2 ELSE rate.reset_at END RETURNING n, reset_at`
  ).bind(key, t + windowSec, t).first();
  if (row.n > limit) {
    const retry = Math.max(1, row.reset_at - t);
    throw new HttpError(429, 'Too many requests, slow down and retry after ' + retry + 's', { 'Retry-After': String(retry) });
  }
}
const clientIp = (req) => req.headers.get('CF-Connecting-IP') || '0.0.0.0';

async function readJson(req, max = 16 * 1024) {
  const t = await req.text();
  if (t.length > max) throw new HttpError(413, 'Body too large');
  try { const v = JSON.parse(t || '{}'); if (typeof v !== 'object' || v === null || Array.isArray(v)) throw 0; return v; }
  catch { throw new HttpError(400, 'Body must be a JSON object'); }
}
const str = (v, max, field, required = false) => {
  if (v === undefined || v === null || v === '') { if (required) throw new HttpError(400, field + ' is required'); return null; }
  if (typeof v !== 'string' || v.length > max) throw new HttpError(400, field + ' must be text up to ' + max + ' characters');
  return v.trim();
};
const EMAIL_RE = /^[^\s@<>]{1,64}@[^\s@<>]{1,190}\.[a-z]{2,}$/i;
export function safeHttpsUrl(u, field) {
  let url; try { url = new URL(u); } catch { throw new HttpError(400, field + ' must be a valid URL'); }
  if (url.protocol !== 'https:') throw new HttpError(400, field + ' must use https');
  const h = url.hostname.toLowerCase();
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || /^[\d.]+$/.test(h) || h.includes(':') || h.startsWith('[')) throw new HttpError(400, field + ' must be a public hostname');
  if (u.length > 500) throw new HttpError(400, field + ' too long');
  return url.toString();
}

// ---------- accounts / auth ----------
async function newKey(env, accountId) {
  const key = 'mf_' + rand(24);
  await env.DB.prepare('UPDATE accounts SET key_hash=?, key_prefix=?, updated_at=? WHERE id=?').bind(await sha256(key), key.slice(0, 9), now(), accountId).run();
  return key;
}
async function auth(req, env) {
  const h = req.headers.get('Authorization') || '';
  const m = h.match(/^Bearer (mf_[a-f0-9]{48})$/);
  if (!m) throw new HttpError(401, 'Missing or malformed API key (Authorization: Bearer mf_...)');
  const acc = await env.DB.prepare('SELECT * FROM accounts WHERE key_hash=?').bind(await sha256(m[1])).first();
  if (!acc || acc.status === 'deleted') throw new HttpError(401, 'Invalid API key');
  return acc;
}
const publicAccount = (a) => ({ id: a.id, email: a.email, company: a.company, plan: a.plan, status: a.status, key_prefix: a.key_prefix,
  limits: PLANS[a.plan] || PLANS.free, usage: { month: a.usage_month, count: a.usage_count }, created_at: a.created_at, billing: !!a.stripe_customer });

async function createAccount(env, { email, company, plan = 'free', customer = null, subscription = null }) {
  const id = 'acc_' + rand(10), t = now();
  await env.DB.prepare('INSERT INTO accounts (id,email,company,plan,status,stripe_customer,stripe_subscription,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)')
    .bind(id, email, company, plan, 'active', customer, subscription, t, t).run();
  await audit(env, id, 'account.created', plan);
  return id;
}

// ---------- Stripe ----------
export async function verifyStripeSignature(payload, header, secret, toleranceSec = 300, nowSec = now()) {
  if (!header || !secret) return false;
  const parts = Object.create(null); const v1 = [];
  for (const p of header.split(',')) { const [k, v] = p.split('='); if (k === 'v1') v1.push(v); else parts[k] = v; }
  const t = parseInt(parts.t, 10);
  if (!t || !v1.length || Math.abs(nowSec - t) > toleranceSec) return false;
  const expected = await hmacHex(secret, `${t}.${payload}`);
  return v1.some((s) => safeEq(s, expected));
}
function planForPrice(env, priceId) {
  if (priceId && priceId === env.PRICE_AGENCY) return 'agency';
  if (priceId && priceId === env.PRICE_PRO) return 'pro';
  return null;
}
async function handleStripeEvent(env, ev) {
  const seen = await env.DB.prepare('INSERT OR IGNORE INTO stripe_events (id,type,received_at) VALUES (?,?,?)').bind(ev.id, ev.type, now()).run();
  if (!seen.meta || seen.meta.changes === 0) return 'duplicate';
  const o = ev.data && ev.data.object || {};
  if (ev.type === 'checkout.session.completed') {
    if (o.payment_status && o.payment_status !== 'paid' && o.payment_status !== 'no_payment_required') return 'unpaid';
    const claim = o.client_reference_id ? await env.DB.prepare('SELECT * FROM claims WHERE token_hash=?').bind(await sha256(o.client_reference_id)).first() : null;
    const plan = (claim && claim.plan) || (o.metadata && PLANS[o.metadata.plan] && o.metadata.plan) || 'pro';
    const email = (o.customer_details && o.customer_details.email) || o.customer_email || null;
    let accountId = claim && claim.account_id;
    if (accountId) {
      await env.DB.prepare("UPDATE accounts SET plan=?, status='active', stripe_customer=?, stripe_subscription=?, updated_at=? WHERE id=?").bind(plan, o.customer, o.subscription, now(), accountId).run();
      await audit(env, accountId, 'billing.upgraded', plan);
    } else {
      accountId = await createAccount(env, { email, company: null, plan, customer: o.customer, subscription: o.subscription });
    }
    if (claim) await env.DB.prepare('UPDATE claims SET account_id=?, fulfilled_at=? WHERE token_hash=?').bind(accountId, now(), claim.token_hash).run();
    const srcM = /^clm_([a-z-]+)_/.exec(o.client_reference_id || '');
    log({ ev: 'fulfilled', plan, account: accountId, claimed: !!claim, src: srcM ? srcM[1] : null });
    return 'fulfilled';
  }
  if (ev.type === 'customer.subscription.updated' || ev.type === 'customer.subscription.deleted') {
    const acc = await env.DB.prepare('SELECT * FROM accounts WHERE stripe_subscription=? OR (stripe_subscription IS NULL AND stripe_customer=?)').bind(o.id, o.customer).first();
    if (!acc) return 'unknown_subscription';
    let plan = acc.plan, status = 'active';
    const price = o.items && o.items.data && o.items.data[0] && o.items.data[0].price && o.items.data[0].price.id;
    if (ev.type === 'customer.subscription.deleted' || ['canceled', 'unpaid', 'incomplete_expired'].includes(o.status)) plan = 'free';
    else { plan = planForPrice(env, price) || plan; if (o.status === 'past_due') status = 'past_due'; }
    await env.DB.prepare('UPDATE accounts SET plan=?, status=?, stripe_subscription=?, updated_at=? WHERE id=?').bind(plan, status, o.id, now(), acc.id).run();
    await audit(env, acc.id, 'billing.' + ev.type.split('.').pop(), plan + '/' + o.status);
    return 'updated';
  }
  if (ev.type === 'invoice.payment_failed') {
    const acc = await env.DB.prepare('SELECT id FROM accounts WHERE stripe_customer=?').bind(o.customer).first();
    if (acc) { await env.DB.prepare("UPDATE accounts SET status='past_due', updated_at=? WHERE id=?").bind(now(), acc.id).run(); await audit(env, acc.id, 'billing.payment_failed', o.id); }
    return 'past_due';
  }
  return 'ignored';
}
async function stripeApi(env, path, params) {
  const body = new URLSearchParams(params);
  const r = await fetch((env.STRIPE_API_BASE || 'https://api.stripe.com') + path, { method: 'POST', body,
    headers: { Authorization: 'Bearer ' + env.STRIPE_SECRET_KEY, 'Content-Type': 'application/x-www-form-urlencoded', 'Idempotency-Key': rand(12) } });
  const j = await r.json();
  if (!r.ok) { log({ ev: 'stripe_error', status: r.status, type: j.error && j.error.type }); throw new HttpError(502, 'Payment provider error, please retry'); }
  return j;
}
// Acquisition source for checkout attribution. Whitelisted so the Stripe client_reference_id stays [a-z0-9_-] and carries no user input.
const CHECKOUT_SOURCES = ['pitch', 'bluesky', 'telegraph', 'integrations', 'migrate-free', 'docs', 'direct'];
function checkoutSource(v) { const s = typeof v === 'string' ? v.trim().toLowerCase() : ''; return CHECKOUT_SOURCES.includes(s) ? s : 'direct'; }
async function startCheckout(env, plan, accountId, email, srcIn) {
  if (!['pro', 'agency'].includes(plan)) throw new HttpError(400, 'plan must be pro or agency');
  const src = checkoutSource(srcIn);
  // client_reference_id = clm_<source>_<random>: still a one-time claim token (hashed in D1), and Stripe shows the source on the Checkout Session.
  const claim = 'clm_' + src + '_' + rand(20);
  await env.DB.prepare('INSERT INTO claims (token_hash, plan, account_id, upgrade, created_at) VALUES (?,?,?,?,?)').bind(await sha256(claim), plan, accountId, accountId ? 1 : 0, now()).run();
  const site = env.SITE_URL || 'https://minuteform.pages.dev';
  if (env.STRIPE_SECRET_KEY) {
    const price = plan === 'agency' ? env.PRICE_AGENCY : env.PRICE_PRO;
    const p = { mode: 'subscription', 'line_items[0][price]': price, 'line_items[0][quantity]': '1', client_reference_id: claim,
      success_url: site + '/welcome/?session_id={CHECKOUT_SESSION_ID}', cancel_url: site + '/pricing/', 'metadata[plan]': plan, 'metadata[src]': src, allow_promotion_codes: 'true' };
    if (email) p.customer_email = email;
    const s = await stripeApi(env, '/v1/checkout/sessions', p);
    log({ ev: 'checkout_started', plan, src, mode: 'checkout_session' });
    return { url: s.url, claim, mode: 'checkout_session', source: src };
  }
  const link = plan === 'agency' ? env.PAYMENT_LINK_AGENCY : env.PAYMENT_LINK_PRO;
  if (!link) throw new HttpError(503, 'Paid plans are not open yet');
  const u = new URL(link); u.searchParams.set('client_reference_id', claim); if (email) u.searchParams.set('prefilled_email', email);
  log({ ev: 'checkout_started', plan, src, mode: 'payment_link' });
  return { url: u.toString(), claim, mode: 'payment_link', source: src };
}

// ---------- intake ----------
async function parseSubmission(req) {
  const len = parseInt(req.headers.get('Content-Length') || '0', 10);
  if (len > MAX_BODY) throw new HttpError(413, 'Submission too large');
  const ct = (req.headers.get('Content-Type') || '').toLowerCase();
  let entries = [];
  if (ct.includes('application/json')) {
    const t = await req.text(); if (t.length > MAX_BODY) throw new HttpError(413, 'Submission too large');
    let o; try { o = JSON.parse(t); } catch { throw new HttpError(400, 'Invalid JSON'); }
    if (typeof o !== 'object' || !o || Array.isArray(o)) throw new HttpError(400, 'JSON body must be an object');
    entries = Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]);
  } else if (ct.includes('application/x-www-form-urlencoded') || ct.includes('multipart/form-data')) {
    const fd = await req.formData();
    for (const [k, v] of fd.entries()) { if (typeof v !== 'string') throw new HttpError(400, 'File uploads are not supported'); entries.push([k, v]); }
  } else throw new HttpError(415, 'Use application/x-www-form-urlencoded, multipart/form-data or application/json');
  const data = {}; let honeypot = false, n = 0, size = 0;
  for (const [k, v] of entries) {
    if (k === '_gotcha' || k === '_honey') { if (v) honeypot = true; continue; }
    if (k.startsWith('_')) continue;
    if (++n > MAX_FIELDS) throw new HttpError(400, 'Too many fields (max ' + MAX_FIELDS + ')');
    if (!k || k.length > MAX_NAME) throw new HttpError(400, 'Field names must be 1-' + MAX_NAME + ' characters');
    const val = String(v).slice(0, MAX_VALUE); size += val.length;
    data[k] = data[k] !== undefined ? data[k] + ', ' + val : val;
  }
  if (size > MAX_BODY) throw new HttpError(413, 'Submission too large');
  if (!n && !honeypot) throw new HttpError(400, 'Submission has no fields');
  if (data.email && !EMAIL_RE.test(data.email)) throw new HttpError(422, 'The email address looks invalid');
  return { data, honeypot };
}
function formatFor(target, form, data, subId) {
  const lines = Object.entries(data).map(([k, v]) => `${k}: ${v}`).join('\n');
  const title = `New lead on ${form.name}`;
  const h = new URL(target).hostname;
  if (h === 'hooks.slack.com') return { text: `*${title}*\n${lines}` };
  if (h.endsWith('discord.com') || h.endsWith('discordapp.com')) return { content: `**${title}**\n${lines}`.slice(0, 1990) };
  if (h === 'chat.googleapis.com') return { text: `*${title}*\n${lines}` };
  if (h.endsWith('.webhook.office.com') || h.endsWith('logic.azure.com') || h.endsWith('powerplatform.com')) return { '@type': 'MessageCard', '@context': 'https://schema.org/extensions', summary: title, title, text: lines.replace(/\n/g, '<br>') };
  return { event: 'submission.created', id: subId, form: { id: form.public_id, name: form.name }, created_at: now(), data };
}
export async function notify(env, form, data, subId) {
  let targets = []; try { targets = JSON.parse(form.notify_json || '[]'); } catch { }
  const jobs = targets.map(async (url) => {
    const payload = JSON.stringify(formatFor(url, form, data, subId)); const t = now();
    const sig = `t=${t},v1=${await hmacHex(form.signing_secret, `${t}.${payload}`)}`;
    let status = 0;
    try { const r = await fetch(url, { method: 'POST', body: payload, headers: { 'Content-Type': 'application/json', 'User-Agent': 'Minuteform-Webhooks/1.0', 'X-Minuteform-Signature': sig }, signal: AbortSignal.timeout(8000) }); status = r.status; }
    catch { status = 0; }
    await env.DB.prepare('INSERT INTO deliveries (submission_id,target,status,at) VALUES (?,?,?,?)').bind(subId, new URL(url).hostname, status, now()).run();
    return status;
  });
  if (form.ntfy_topic) jobs.push(fetch('https://ntfy.sh/' + encodeURIComponent(form.ntfy_topic), { method: 'POST', body: Object.entries(data).map(([k, v]) => `${k}: ${v}`).join('\n').slice(0, 3500), headers: { Title: `New lead: ${form.name}`.slice(0, 200), Priority: 'high', Tags: 'zap' }, signal: AbortSignal.timeout(8000) }).then((r) => r.status).catch(() => 0));
  const res = await Promise.all(jobs);
  await env.DB.prepare('UPDATE submissions SET notified=? WHERE id=?').bind(res.filter((s) => s >= 200 && s < 300).length, subId).run();
  return res;
}
async function intake(req, env, ctx, publicId) {
  const form = await env.DB.prepare('SELECT f.*, a.plan, a.status AS acc_status, a.usage_month, a.usage_count FROM forms f JOIN accounts a ON a.id=f.account_id WHERE f.public_id=?').bind(publicId).first();
  if (!form || !form.enabled || form.acc_status === 'deleted') throw new HttpError(404, 'Form not found');
  const origin = req.headers.get('Origin');
  if (form.allowed_origins && origin) { const ok = form.allowed_origins.split(',').map((s) => s.trim()).includes(origin); if (!ok) throw new HttpError(403, 'Origin not allowed for this form'); }
  const ip = clientIp(req);
  await rateLimit(env, 'in:' + publicId + ':' + ip, 10, 60);
  await rateLimit(env, 'inform:' + publicId, 300, 3600);
  const { data, honeypot } = await parseSubmission(req);
  const wantsJson = (req.headers.get('Accept') || '').includes('application/json') || (req.headers.get('Content-Type') || '').includes('application/json');
  const site = env.SITE_URL || new URL(req.url).origin;
  const done = () => wantsJson ? json({ ok: true, message: form.reply_message || 'Thanks, we received your message.' }, 200, cors(origin))
    : Response.redirect(form.redirect_url || (site + '/thanks/?m=' + encodeURIComponent(form.reply_message || '')), 303);
  if (honeypot) { log({ ev: 'honeypot', form: publicId }); return done(); }
  const month = new Date().toISOString().slice(0, 7); const plan = PLANS[form.plan] || PLANS.free;
  const used = form.usage_month === month ? form.usage_count : 0;
  if (used >= plan.monthly) throw new HttpError(402, 'This form has reached its monthly submission limit');
  const id = 'sub_' + rand(10), t = now();
  await env.DB.batch([
    env.DB.prepare('INSERT INTO submissions (id,form_id,account_id,created_at,data_json,ip_hash,origin) VALUES (?,?,?,?,?,?,?)').bind(id, form.id, form.account_id, t, JSON.stringify(data), (await sha256((env.IP_SALT || 'mf') + ip)).slice(0, 16), origin),
    env.DB.prepare('UPDATE accounts SET usage_month=?, usage_count=? WHERE id=?').bind(month, used + 1, form.account_id),
    env.DB.prepare('DELETE FROM submissions WHERE form_id=? AND created_at < ?').bind(form.id, t - form.retention_days * 86400),
  ]);
  const p = notify(env, form, data, id).catch((e) => log({ ev: 'notify_error', msg: String(e) }));
  if (ctx && ctx.waitUntil) ctx.waitUntil(p); else await p;
  return done();
}
const cors = (origin) => origin ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : { 'Access-Control-Allow-Origin': '*' };

// ---------- forms API ----------
async function formInput(env, acc, b, existing = {}) {
  const plan = PLANS[acc.plan] || PLANS.free; const out = {};
  if (b.name !== undefined || !existing.id) out.name = str(b.name, 80, 'name', !existing.id);
  if (b.redirect_url !== undefined) out.redirect_url = b.redirect_url ? safeHttpsUrl(b.redirect_url, 'redirect_url') : null;
  if (b.notify !== undefined) {
    if (!Array.isArray(b.notify) || b.notify.length > plan.targets) throw new HttpError(400, `notify must be a list of up to ${plan.targets} https URLs on your plan`);
    out.notify_json = JSON.stringify(b.notify.map((u, i) => safeHttpsUrl(u, `notify[${i}]`)));
  }
  if (b.ntfy_topic !== undefined) { const v = str(b.ntfy_topic, 64, 'ntfy_topic'); if (v && !/^[A-Za-z0-9_-]{6,64}$/.test(v)) throw new HttpError(400, 'ntfy_topic must be 6-64 letters, digits, - or _'); out.ntfy_topic = v; }
  if (b.retention_days !== undefined) { const d = Number(b.retention_days); if (!Number.isInteger(d) || d < 1 || d > plan.retentionMax) throw new HttpError(400, `retention_days must be 1-${plan.retentionMax} on your plan`); out.retention_days = d; }
  if (b.allowed_origins !== undefined) { const v = str(b.allowed_origins, 500, 'allowed_origins'); if (v) v.split(',').forEach((o, i) => { const u = safeHttpsUrl(o.trim(), `allowed_origins[${i}]`); if (new URL(u).origin !== o.trim()) throw new HttpError(400, 'allowed_origins must be origins like https://example.com'); }); out.allowed_origins = v; }
  if (b.reply_message !== undefined) out.reply_message = str(b.reply_message, 300, 'reply_message');
  if (b.enabled !== undefined) out.enabled = b.enabled ? 1 : 0;
  return out;
}
const publicForm = (f, env) => { let notify = []; try { notify = JSON.parse(f.notify_json); } catch { }
  return { id: f.id, public_id: f.public_id, endpoint: (env.SITE_URL || 'https://minuteform.pages.dev') + '/f/' + f.public_id, name: f.name, redirect_url: f.redirect_url, notify, ntfy_topic: f.ntfy_topic, retention_days: f.retention_days, allowed_origins: f.allowed_origins, reply_message: f.reply_message, enabled: !!f.enabled, signing_secret: f.signing_secret, created_at: f.created_at }; };
async function ownForm(env, acc, id) { const f = await env.DB.prepare('SELECT * FROM forms WHERE id=? AND account_id=?').bind(id, acc.id).first(); if (!f) throw new HttpError(404, 'Form not found'); return f; }
function csvEscape(v) { let s = v == null ? '' : String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
export function toCsv(rows) {
  const keys = []; for (const r of rows) for (const k of Object.keys(r.data)) if (!keys.includes(k)) keys.push(k);
  const head = ['id', 'created_at', ...keys];
  return [head.map(csvEscape).join(','), ...rows.map((r) => [r.id, new Date(r.created_at * 1000).toISOString(), ...keys.map((k) => r.data[k])].map(csvEscape).join(','))].join('\r\n') + '\r\n';
}


const HEALTH_DDL = `CREATE TABLE IF NOT EXISTS health_checks (
  id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, ok INTEGER NOT NULL,
  api TEXT NOT NULL, database TEXT NOT NULL, payments TEXT NOT NULL,
  db_ms INTEGER, source TEXT, detail TEXT)`;
const INQUIRY_DDL = `CREATE TABLE IF NOT EXISTS enterprise_inquiries (
  id TEXT PRIMARY KEY, at INTEGER NOT NULL, name TEXT, email TEXT, company TEXT, message TEXT, status TEXT NOT NULL DEFAULT 'new')`;
export async function liveHealth(env) {
  const t0 = Date.now(); let db = false;
  try { db = !!(await env.DB.prepare('SELECT 1 AS ok').first()).ok; } catch { }
  return { ok: db, components: { api: 'operational', database: db ? 'operational' : 'down', payments: env.STRIPE_WEBHOOK_SECRET ? 'configured' : 'not_configured' }, db_ms: Date.now() - t0, time: new Date().toISOString(), version: env.VERSION || VERSION };
}
async function recordHealth(env, snap, source) {
  try {
    await env.DB.prepare(HEALTH_DDL).run();
    const recent = await env.DB.prepare('SELECT at FROM health_checks WHERE source=? ORDER BY id DESC LIMIT 1').bind(source).first();
    if (recent && now() - recent.at < 900) return;
    await env.DB.prepare('INSERT INTO health_checks (at,ok,api,database,payments,db_ms,source,detail) VALUES (?,?,?,?,?,?,?,?)')
      .bind(now(), snap.ok ? 1 : 0, snap.components.api, snap.components.database, snap.components.payments, snap.db_ms, source, null).run();
    await env.DB.prepare('DELETE FROM health_checks WHERE at < ?').bind(now() - 90 * 86400).run();
  } catch (e) { log({ ev: 'health_record_error', msg: String(e).slice(0, 200) }); }
}

async function api(req, env, ctx, url) {
  const p = url.pathname, m = req.method, ip = clientIp(req);
  if (p === '/api/health' || p === '/healthz' || p === '/api/status') {
    const snap = await liveHealth(env);
    // Await the snapshot write so /api/status can include it. Cheap (debounced to 15 minutes).
    await recordHealth(env, snap, 'live');
    if (p === '/api/status') {
      let checks = [];
      try {
        await env.DB.prepare(HEALTH_DDL).run();
        const r = await env.DB.prepare('SELECT at, ok, api, database, payments, db_ms, source FROM health_checks ORDER BY id DESC LIMIT 60').all();
        checks = (r.results || []).map((x) => ({ at: x.at, at_iso: new Date(x.at * 1000).toISOString(), ok: !!x.ok, components: { api: x.api, database: x.database, payments: x.payments }, db_ms: x.db_ms, source: x.source }));
      } catch { }
      return json({ ...snap, checks, note: 'Component checks only. We do not publish an uptime percentage or offer an SLA.' }, snap.ok ? 200 : 503);
    }
    return json(snap, snap.ok ? 200 : 503);
  }
  if (p === '/api/plans' && m === 'GET') return json({ plans: PLANS, paid_enabled: !!(env.STRIPE_SECRET_KEY || env.PAYMENT_LINK_PRO) });
  if (p === '/api/stripe/webhook' && m === 'POST') {
    const payload = await req.text();
    if (payload.length > 512 * 1024) throw new HttpError(413, 'Too large');
    if (!(await verifyStripeSignature(payload, req.headers.get('Stripe-Signature'), env.STRIPE_WEBHOOK_SECRET))) { log({ ev: 'webhook_bad_signature' }); throw new HttpError(400, 'Invalid signature'); }
    const ev = JSON.parse(payload); const result = await handleStripeEvent(env, ev);
    log({ ev: 'stripe_event', type: ev.type, result }); return json({ received: true, result });
  }
  if (p === '/api/signup' && m === 'POST') {
    await rateLimit(env, 'signup:' + ip, 5, 3600);
    const b = await readJson(req);
    if (b.website) return json({ ok: true }); // honeypot
    const email = str(b.email, 254, 'email', true); if (!EMAIL_RE.test(email)) throw new HttpError(422, 'Enter a valid email address');
    if (b.accept_terms !== true) throw new HttpError(400, 'You must accept the Terms and Privacy Policy');
    const id = await createAccount(env, { email: email.toLowerCase(), company: str(b.company, 120, 'company') });
    const key = await newKey(env, id);
    return json({ account_id: id, api_key: key, note: 'Store this key now. It is shown once; only a hash is kept.' }, 201);
  }
  if (p === '/api/checkout' && m === 'POST') {
    await rateLimit(env, 'checkout:' + ip, 10, 3600);
    const b = await readJson(req); const email = b.email ? str(b.email, 254, 'email') : null;
    if (email && !EMAIL_RE.test(email)) throw new HttpError(422, 'Enter a valid email address');
    let accountId = null; if (req.headers.get('Authorization')) accountId = (await auth(req, env)).id;
    return json(await startCheckout(env, b.plan, accountId, email, b.src));
  }
  if (p === '/api/claim' && m === 'POST') {
    await rateLimit(env, 'claim:' + ip, 60, 3600);
    const b = await readJson(req); const claim = str(b.claim, 64, 'claim', true);
    const c = await env.DB.prepare('SELECT * FROM claims WHERE token_hash=?').bind(await sha256(claim)).first();
    if (!c) throw new HttpError(404, 'Unknown claim');
    if (!c.fulfilled_at) return json({ status: 'pending' }, 202);
    if (c.upgrade) return json({ status: 'upgraded', plan: c.plan });
    if (c.redeemed_at) return json({ status: 'already_redeemed' }, 409);
    await env.DB.prepare('UPDATE claims SET redeemed_at=? WHERE token_hash=? AND redeemed_at IS NULL').bind(now(), c.token_hash).run();
    const key = await newKey(env, c.account_id); await audit(env, c.account_id, 'key.issued', 'claim');
    return json({ status: 'ready', plan: c.plan, account_id: c.account_id, api_key: key });
  }
  if (p === '/api/enterprise' && m === 'POST') {
    await rateLimit(env, 'ent:' + ip, 5, 3600);
    const b = await readJson(req);
    if (b.website) return json({ ok: true });
    const name = str(b.name, 120, 'name', true);
    const email = str(b.email, 254, 'email', true);
    if (!EMAIL_RE.test(email)) throw new HttpError(422, 'Enter a valid email address');
    const company = str(b.company, 120, 'company');
    const message = str(b.message, 4000, 'message', true);
    await env.DB.prepare(INQUIRY_DDL).run();
    const id = 'inq_' + rand(8);
    await env.DB.prepare('INSERT INTO enterprise_inquiries (id,at,name,email,company,message,status) VALUES (?,?,?,?,?,?,?)')
      .bind(id, now(), name, email.toLowerCase(), company, message, 'new').run();
    return json({ ok: true, id, note: 'Thanks. This inbox is checked on the next operations pass, not around the clock. We will reply by email.' }, 201);
  }
  // ---- authenticated ----
  const acc = await auth(req, env);
  await rateLimit(env, 'api:' + acc.id, 300, 60);
  if (p === '/api/me' && m === 'GET') return json({ account: publicAccount(acc), billing_portal: env.BILLING_PORTAL_URL || null });
  if (p === '/api/keys/rotate' && m === 'POST') { const key = await newKey(env, acc.id); await audit(env, acc.id, 'key.rotated'); return json({ api_key: key }); }
  if (p === '/api/audit' && m === 'GET') { const r = await env.DB.prepare('SELECT at, action, detail FROM audit WHERE account_id=? ORDER BY id DESC LIMIT 200').bind(acc.id).all(); return json({ events: r.results }); }
  if (p === '/api/forms' && m === 'GET') { const r = await env.DB.prepare('SELECT * FROM forms WHERE account_id=? ORDER BY created_at').bind(acc.id).all(); return json({ forms: r.results.map((f) => publicForm(f, env)) }); }
  if (p === '/api/forms' && m === 'POST') {
    const c = await env.DB.prepare('SELECT COUNT(*) AS n FROM forms WHERE account_id=?').bind(acc.id).first();
    const plan = PLANS[acc.plan] || PLANS.free; if (c.n >= plan.forms) throw new HttpError(402, `Your ${plan.name} plan allows ${plan.forms} form(s). Upgrade for more.`);
    const f = { notify_json: '[]', retention_days: Math.min(30, plan.retentionMax), ...(await formInput(env, acc, await readJson(req))) };
    const id = 'frm_' + rand(8), pub = rand(8), t = now();
    await env.DB.prepare('INSERT INTO forms (id,public_id,account_id,name,redirect_url,notify_json,ntfy_topic,signing_secret,retention_days,allowed_origins,reply_message,enabled,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .bind(id, pub, acc.id, f.name, f.redirect_url || null, f.notify_json, f.ntfy_topic || null, 'whsec_mf_' + rand(16), f.retention_days, f.allowed_origins || null, f.reply_message || null, 1, t).run();
    await audit(env, acc.id, 'form.created', id);
    return json({ form: publicForm(await ownForm(env, acc, id), env) }, 201);
  }
  let mm;
  if ((mm = p.match(/^\/api\/forms\/(frm_[a-f0-9]{16})$/))) {
    const f = await ownForm(env, acc, mm[1]);
    if (m === 'GET') return json({ form: publicForm(f, env) });
    if (m === 'PATCH') {
      const u = await formInput(env, acc, await readJson(req), f); const keys = Object.keys(u);
      if (keys.length) await env.DB.prepare(`UPDATE forms SET ${keys.map((k) => k + '=?').join(',')} WHERE id=?`).bind(...keys.map((k) => u[k]), f.id).run();
      await audit(env, acc.id, 'form.updated', f.id + ' ' + keys.join(','));
      return json({ form: publicForm(await ownForm(env, acc, f.id), env) });
    }
    if (m === 'DELETE') { await env.DB.batch([env.DB.prepare('DELETE FROM submissions WHERE form_id=?').bind(f.id), env.DB.prepare('DELETE FROM forms WHERE id=?').bind(f.id)]); await audit(env, acc.id, 'form.deleted', f.id); return json({ deleted: true }); }
  }
  if ((mm = p.match(/^\/api\/forms\/(frm_[a-f0-9]{16})\/test$/)) && m === 'POST') {
    const f = await ownForm(env, acc, mm[1]); const res = await notify(env, f, { name: 'Test lead', message: 'This is a test from Minuteform.' }, 'sub_test');
    return json({ delivered: res });
  }
  if ((mm = p.match(/^\/api\/forms\/(frm_[a-f0-9]{16})\/submissions(\.csv|\.json)?$/))) {
    const f = await ownForm(env, acc, mm[1]);
    if (m === 'DELETE') { await env.DB.prepare('DELETE FROM submissions WHERE form_id=?').bind(f.id).run(); await audit(env, acc.id, 'submissions.purged', f.id); return json({ deleted: true }); }
    const limit = Math.min(parseInt(url.searchParams.get('limit') || '100', 10) || 100, mm[2] ? 10000 : 500);
    const before = parseInt(url.searchParams.get('before') || '0', 10) || 2e9;
    const r = await env.DB.prepare('SELECT id, created_at, data_json, notified FROM submissions WHERE form_id=? AND created_at < ? ORDER BY created_at DESC LIMIT ?').bind(f.id, before, limit).all();
    const rows = r.results.map((x) => ({ id: x.id, created_at: x.created_at, notified: x.notified, data: JSON.parse(x.data_json) }));
    if (mm[2] === '.csv') { await audit(env, acc.id, 'submissions.exported', f.id + ' csv'); return new Response(toCsv(rows), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${f.public_id}.csv"`, 'Cache-Control': 'no-store', ...SEC_HEADERS } }); }
    if (mm[2] === '.json') await audit(env, acc.id, 'submissions.exported', f.id + ' json');
    return json({ submissions: rows });
  }
  if ((mm = p.match(/^\/api\/submissions\/(sub_[a-f0-9]{20})$/)) && m === 'DELETE') {
    const r = await env.DB.prepare('DELETE FROM submissions WHERE id=? AND account_id=?').bind(mm[1], acc.id).run();
    if (!r.meta.changes) throw new HttpError(404, 'Submission not found');
    await audit(env, acc.id, 'submission.deleted', mm[1]); return json({ deleted: true });
  }
  if (p === '/api/export' && m === 'GET') {
    const forms = (await env.DB.prepare('SELECT * FROM forms WHERE account_id=?').bind(acc.id).all()).results;
    const subs = (await env.DB.prepare('SELECT id, form_id, created_at, data_json FROM submissions WHERE account_id=? ORDER BY created_at').bind(acc.id).all()).results;
    const aud = (await env.DB.prepare('SELECT at, action, detail FROM audit WHERE account_id=? ORDER BY id').bind(acc.id).all()).results;
    await audit(env, acc.id, 'account.exported');
    return json({ exported_at: new Date().toISOString(), account: publicAccount(acc), forms: forms.map((f) => publicForm(f, env)), submissions: subs.map((s) => ({ ...s, data: JSON.parse(s.data_json), data_json: undefined })), audit: aud }, 200, { 'Content-Disposition': 'attachment; filename="minuteform-export.json"' });
  }
  if (p === '/api/account' && m === 'DELETE') {
    const b = await readJson(req); if (b.confirm !== 'DELETE') throw new HttpError(400, 'Send {"confirm":"DELETE"} to delete your account and all data');
    await env.DB.batch([env.DB.prepare('DELETE FROM submissions WHERE account_id=?').bind(acc.id), env.DB.prepare('DELETE FROM forms WHERE account_id=?').bind(acc.id),
      env.DB.prepare("UPDATE accounts SET status='deleted', email=NULL, company=NULL, key_hash=NULL, updated_at=? WHERE id=?").bind(now(), acc.id)]);
    await audit(env, acc.id, 'account.deleted', acc.stripe_subscription ? 'cancel subscription in billing portal' : '');
    return json({ deleted: true, note: acc.stripe_subscription ? 'Data deleted. Cancel any active subscription in the billing portal to stop future charges.' : 'Data deleted.' });
  }
  throw new HttpError(404, 'Not found');
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url); const rid = rand(6); const t0 = Date.now();
    try {
      if (req.method === 'OPTIONS' && (url.pathname.startsWith('/f/') || url.pathname.startsWith('/api/'))) {
        return new Response(null, { status: 204, headers: { ...cors(req.headers.get('Origin')), 'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization, Accept', 'Access-Control-Max-Age': '86400' } });
      }
      let res;
      const fm = url.pathname.match(/^\/f\/([a-f0-9]{16})\/?$/);
      if (fm) { if (req.method !== 'POST') throw new HttpError(405, 'Forms accept POST only'); res = await intake(req, env, ctx, fm[1]); }
      else if (url.pathname.startsWith('/api/') || url.pathname === '/healthz') res = await api(req, env, ctx, url);
      else {
        const a = await env.ASSETS.fetch(req); const h = new Headers(a.headers);
        for (const [k, v] of Object.entries({ ...SEC_HEADERS, 'Content-Security-Policy': CSP })) h.set(k, v);
        return new Response(a.body, { status: a.status, statusText: a.statusText, headers: h });
      }
      log({ rid, m: req.method, p: url.pathname.replace(/\/f\/[a-f0-9]+/, '/f/:id'), s: res.status, ms: Date.now() - t0 });
      return res;
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      if (status === 500) log({ rid, level: 'error', p: url.pathname, msg: String(e && e.stack || e).slice(0, 800) });
      else log({ rid, m: req.method, p: url.pathname.replace(/\/f\/[a-f0-9]+/, '/f/:id'), s: status });
      const extra = url.pathname.startsWith('/f/') ? cors(req.headers.get('Origin')) : {};
      return json({ error: status === 500 ? 'Internal error' : e.message, request_id: rid }, status, { ...extra, ...(e.headers || {}) });
    }
  },
};
