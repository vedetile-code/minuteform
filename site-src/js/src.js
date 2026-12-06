// Remembers where a visitor came from (?src=pitch|bluesky|telegraph|integrations|migrate-free|docs|formcheck) for checkout attribution.
// First touch wins within a browser session. Only whitelisted values are stored; nothing is sent anywhere except with the checkout request.
const OK = ['pitch', 'bluesky', 'telegraph', 'integrations', 'migrate-free', 'docs', 'formcheck'];
try {
  if (!sessionStorage.getItem('mf_src')) {
    const q = new URLSearchParams(location.search); let s = (q.get('src') || q.get('utm_source') || '').toLowerCase();
    if (!OK.includes(s)) { try { const h = new URL(document.referrer).hostname; s = /(^|\.)telegra\.ph$/.test(h) ? 'telegraph' : /(^|\.)bsky\.(app|social)$/.test(h) ? 'bluesky' : ''; } catch (e) { s = ''; } }
    if (!s) { const p = location.pathname; s = p.startsWith('/integrations/') ? 'integrations' : p.startsWith('/migrate-free') ? 'migrate-free' : p.startsWith('/docs') ? 'docs' : p.startsWith('/tools/form-check') ? 'formcheck' : ''; }
    if (s) sessionStorage.setItem('mf_src', s);
  }
} catch (e) { /* storage blocked: attribution is optional */ }
