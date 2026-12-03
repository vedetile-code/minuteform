// Submit a lead as JSON. Use Accept: application/json to get a JSON response instead of a redirect.
const r = await fetch('https://minuteform.pages.dev/f/YOUR_FORM_ID', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
  body: JSON.stringify({ name: 'Jane', phone: '555-0100', message: 'Quote please' }),
});
if (r.status === 429) {
  const wait = Number(r.headers.get('Retry-After') || 60);
  throw new Error(`Rate limited, retry after ${wait}s`);
}
const j = await r.json();
console.log(j); // { ok: true, message: '…' }
