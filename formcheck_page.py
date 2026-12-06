"""/tools/form-check/ — free website form checker (server-side fetch via POST /api/form-check)."""
def register(page, W, CTA):
    page('/tools/form-check/', 'Free website form checker: is your contact form working and spam-protected? | Minuteform',
         'Enter your website address. We read the page and report every form: where it posts, mailto-only forms, honeypot or captcha spam protection, and what to fix. Free, no signup.',
         W(f'''<section style="border:0"><h1>Website form checker</h1>
<p class="lead">Enter a page with a contact or quote form. We fetch that one page, read its HTML and tell you where each form sends its data, whether it only opens an email app, whether it has spam protection, and what to fix. We never submit your form.</p>
<form id="fc" class="card" novalidate><label for="fc-url">Page address</label><input id="fc-url" name="url" type="url" inputmode="url" placeholder="https://yourbusiness.com/contact/" autocomplete="url" required>
<div class="row" style="margin-top:.8rem"><button class="btn" type="submit">Check my form</button><span id="fc-status" class="small" role="status" aria-live="polite"></span></div>
<p class="small muted">Public http(s) pages only. One page per check, 10 checks an hour. We don't store the address you enter or the page we read.</p></form>
<div id="fc-out" aria-live="polite"></div>
<h2>What the checker looks at</h2>
<ul class="check"><li><b>Where the form posts</b>: your own site, a hosted service (Formspree, Netlify Forms, Getform, Basin, HubSpot and others), or nowhere visible in the HTML.</li>
<li><b>mailto: forms and links</b>: a form whose action is <code>mailto:</code> opens the visitor's email app instead of submitting, and many phone and webmail visitors never press send.</li>
<li><b>Spam protection</b>: a honeypot field (a hidden input bots fill and people don't) or a captcha such as reCAPTCHA, hCaptcha or Cloudflare Turnstile.</li>
<li><b>Basics</b>: POST rather than GET, https rather than http, and embedded form widgets whose submissions live in someone else's account.</li></ul>
<h2>Limits</h2><p>This is a read of the HTML we receive. Forms drawn by JavaScript after the page loads may not show up, and a form that looks right can still fail on the server. To prove a form end to end, send it a real test message, or point it at a Minuteform endpoint and use the <a href="/tools/form-tester/">form endpoint tester</a>.</p>
<p class="small">Related: <a href="/tools/honeypot-snippets/">Spam-protection snippets</a> · <a href="/tools/form-generator/">Contact form generator</a> · <a href="/tools/migrate/">Form migration tool</a> · <a href="/migrate-free/">Free hands-on migration</a></p>
{CTA}</section>'''), ['formcheck.js'],
         {"@context": "https://schema.org", "@type": "WebApplication", "name": "Minuteform website form checker", "url": "https://minuteform.pages.dev/tools/form-check/", "applicationCategory": "DeveloperApplication", "operatingSystem": "Web", "offers": {"@type": "Offer", "price": "0", "priceCurrency": "USD"}})
