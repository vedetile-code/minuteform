export async function api(path, { method = 'GET', body, key } = {}) {
  const h = { Accept: 'application/json' }; if (body !== undefined) h['Content-Type'] = 'application/json'; if (key) h.Authorization = 'Bearer ' + key;
  const r = await fetch(path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  let j = {}; try { j = await r.json(); } catch {}
  if (!r.ok && r.status !== 202) { const e = new Error(j.error || ('Request failed (' + r.status + ')')); e.status = r.status; throw e; }
  return { status: r.status, ...j };
}
export const $ = (s, el = document) => el.querySelector(s);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function say(el, msg, bad) { el.textContent = msg; el.className = bad ? 'err' : 'okc'; }

export function currentSrc() { try { return sessionStorage.getItem('mf_src') || undefined; } catch { return undefined; } }
