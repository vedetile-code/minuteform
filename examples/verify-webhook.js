import { createHmac, timingSafeEqual } from 'node:crypto';

export function verify(raw, header, secret, toleranceSec = 300) {
  const parts = Object.fromEntries(String(header || '').split(',').map((p) => p.split('=')));
  const t = Number(parts.t), v1 = parts.v1;
  if (!t || !v1 || Math.abs(Date.now() / 1000 - t) > toleranceSec) return false;
  const mac = createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex');
  const a = Buffer.from(mac), b = Buffer.from(v1);
  return a.length === b.length && timingSafeEqual(a, b);
}
