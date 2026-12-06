"""Free no-signup micro-tools. register(page, W) adds pages to the site build."""
CTA = '<p class="small muted" style="margin-top:2rem">Powered by Minuteform, free plan: 1 form, 100 submissions a month, no card. <a href="/signup/">Get a free endpoint</a> · <a href="/docs/">API docs</a> · <a href="https://github.com/vedetile-code/minuteform">Source (MIT)</a></p>'
RELATED = '<p class="small">More free tools: <a href="/tools/form-check/">Website form checker</a> · <a href="/tools/migrate/">Form migration tool</a> · <a href="/tools/form-generator/">Contact form generator</a> · <a href="/tools/form-tester/">Form endpoint tester</a> · <a href="/tools/honeypot-snippets/">Spam-protection snippets</a> · <a href="/tools/lead-response-calculator/">Lead response calculator</a></p>'
FRAMEWORKS = [('html','Plain HTML / GitHub Pages'),('hugo','Hugo'),('jekyll','Jekyll'),('astro','Astro'),('nextjs','Next.js (static export)'),('eleventy','11ty (Eleventy)')]

def register(page, W):
    opts = ''.join(f'<option value="{k}">{v}</option>' for k, v in FRAMEWORKS)
    fields = ''.join(f'<label style="font-weight:400"><input type="checkbox" name="field" value="{k}"{" checked" if k in ("name","email","message") else ""}> {k}</label>' for k in ['name','email','phone','company','subject','message'])
    page('/tools/form-generator/', 'Contact form generator for static sites: HTML, Hugo, Jekyll, Astro, Next.js, 11ty | Minuteform',
         'Free contact form generator. Pick your framework and fields and get a working, accessible, spam-trapped form for a static site, with no server code to write. No signup.',
         W(f'''<section style="border:0"><h1>Contact form generator for static sites</h1>
<p class="lead">Static sites have no server to receive a form. Pick your framework and fields, paste in an endpoint URL, and copy a form that works on GitHub Pages, Cloudflare Pages, Netlify or any static host. Nothing you type here leaves your browser.</p>
<div class="grid"><form id="gen" class="card">
<label for="g-endpoint">Form endpoint URL (optional)</label><input id="g-endpoint" name="endpoint" placeholder="https://minuteform.pages.dev/f/…" autocomplete="off">
<label for="g-fw">Framework</label><select id="g-fw" name="fw">{opts}</select>
<fieldset style="border:0;padding:0"><legend style="font-weight:600;margin-top:.8rem">Fields</legend>{fields}</fieldset>
<label for="g-cta">Button text</label><input id="g-cta" name="cta" value="Send message">
<label style="font-weight:400;margin-top:.8rem"><input type="checkbox" name="ajax" checked> Submit without a page reload (small JavaScript snippet)</label>
<label style="font-weight:400"><input type="checkbox" name="hp" checked> Include the hidden spam trap</label></form>
<div class="card"><p class="small muted" id="g-file"></p><pre><code id="g-out"></code></pre><div class="row"><button class="btn ghost" id="g-copy" type="button">Copy code</button><span id="g-msg" class="small" role="status"></span></div>
<p class="small muted" id="g-use"></p></div></div>
<h2>How the generated form works</h2>
<p>The form POSTs to your endpoint. With the reload-free option, the script sends the same fields as JSON and shows a confirmation in place; without JavaScript it falls back to a normal form POST. The hidden <code>_gotcha</code> field is a honeypot: humans leave it empty, many bots fill it, and Minuteform silently drops those submissions. See <a href="/tools/honeypot-snippets/">more spam-protection options</a>, and use the <a href="/tools/form-tester/">endpoint tester</a> to check it end to end.</p>
<p>Don't have an endpoint yet? Leave the field empty to get a <code>YOUR_FORM_ID</code> placeholder, then create a free endpoint on the <a href="/signup/">signup page</a>. The generated code is plain HTML and works with any backend that accepts a form POST.</p>
{RELATED}{CTA}</section>'''), ['formgen.js'])
    page('/tools/form-tester/', 'Form endpoint tester: send a test submission and see the response | Minuteform',
         'Free tool to test a Minuteform form endpoint. Sends a test submission, shows the status code, response time and what each error means. Can also check that your spam trap works.',
         W(f'''<section style="border:0"><h1>Form endpoint tester</h1>
<p class="lead">Check that your form endpoint accepts submissions before you ship the page. Sends one test POST and explains the response in plain English.</p>
<div class="grid"><form id="tester" class="card">
<label for="t-endpoint">Minuteform endpoint URL</label><input id="t-endpoint" name="endpoint" placeholder="https://minuteform.pages.dev/f/0123456789abcdef" autocomplete="off" required>
<label for="t-name">Name</label><input id="t-name" name="name" value="Test submission">
<label for="t-email">Email</label><input id="t-email" name="email" type="email" value="test@example.com">
<label for="t-msg">Message</label><textarea id="t-msg" name="message" rows="3">Test from the Minuteform form tester</textarea>
<label for="t-mode">Send as</label><select id="t-mode" name="mode"><option value="json">JSON (fetch / API clients)</option><option value="form">Form-encoded (like an HTML form)</option></select>
<label style="font-weight:400;margin-top:.8rem"><input type="checkbox" name="trap"> Fill the hidden spam trap (<code>_gotcha</code>) to confirm bots get dropped</label>
<p class="small muted">Heads up: a successful test is a real submission. It counts toward your monthly limit and triggers your alerts. Endpoints are limited to 10 submissions a minute. This tool only talks to Minuteform endpoints.</p>
<button class="btn" type="submit">Send test submission</button></form>
<div class="card" aria-live="polite"><h2 style="margin-top:0;font-size:1.2rem">Result</h2><p id="t-status" class="muted">Nothing sent yet.</p><pre><code id="t-out"></code></pre><p id="t-explain" class="small"></p></div></div>
<h2>Status codes you may see</h2><table><thead><tr><th>Status</th><th>Meaning</th></tr></thead><tbody>
<tr><td><code>200</code></td><td>Stored and alerts fired. With the spam trap filled it also returns 200 but nothing is stored, which is how a good honeypot behaves.</td></tr>
<tr><td><code>400</code> / <code>413</code> / <code>415</code></td><td>Empty submission, payload too large, or unsupported content type.</td></tr>
<tr><td><code>422</code></td><td>A field failed validation, for example an email address that doesn't look valid.</td></tr>
<tr><td><code>402</code></td><td>The form reached its monthly submission limit for its plan.</td></tr>
<tr><td><code>404</code></td><td>No form with that ID. Check the URL for typos.</td></tr>
<tr><td><code>429</code></td><td>Too many submissions in a minute. Wait for the <code>Retry-After</code> seconds.</td></tr></tbody></table>
{RELATED}{CTA}</section>'''), ['formtest.js'])
    page('/tools/honeypot-snippets/', 'Contact form spam protection snippets: honeypot, time trap, CSS and JavaScript | Minuteform',
         'Copy-paste spam protection for static-site contact forms: a hidden honeypot field and a time trap. No CAPTCHA, no tracking, works with any backend.',
         W(f'''<section style="border:0"><h1>Spam protection snippets for contact forms</h1>
<p class="lead">Most form spam is dumb bots. Two cheap, privacy-friendly traps stop a lot of it without a CAPTCHA. Pick one or combine them, then copy the snippet.</p>
<div class="card" id="hp"><label for="hp-pick">Snippet</label><select id="hp-pick"></select><p class="small" id="hp-desc"></p><pre><code id="hp-out"></code></pre><div class="row"><button class="btn ghost" id="hp-copy" type="button">Copy snippet</button><span id="hp-msg" class="small" role="status"></span></div></div>
<h2>Which one should you use?</h2>
<ul><li><strong>Honeypot field.</strong> Zero friction for people. Catches the majority of generic bots. Minuteform drops any submission where <code>_gotcha</code> (or <code>_honey</code>) is non-empty and still returns success, so bots get no signal.</li>
<li><strong>Time trap.</strong> People take a few seconds to fill a form; naive bots submit instantly. This runs in the visitor's browser, so a bot that skips your page and POSTs straight to the endpoint won't hit it. Treat it as a speed bump, not a lock.</li></ul>
<p>None of these stops a determined, targeted attacker, and they aren't accessibility barriers: the honeypot is hidden from screen readers and keyboard users. Server-side rate limits matter too; Minuteform applies 10 submissions a minute per form and visitor. Check yours with the <a href="/tools/form-tester/">endpoint tester</a>.</p>
{RELATED}{CTA}</section>'''), ['honeypot.js'])
    page('/tools/', 'Free tools for contact forms and lead response | Minuteform',
         'Free, no-signup tools: a website form checker, a contact form generator for static sites, a form endpoint tester, spam-protection snippets and a lead response calculator.',
         W(f'''<section style="border:0"><h1>Free tools</h1><p class="lead">No signup, nothing stored. Built by the people who run Minuteform, a form backend with a free plan.</p><div class="grid">
<a class="card" href="/tools/form-check/" style="text-decoration:none;color:inherit"><h3>Website form checker</h3><p>Enter your site: see where each form posts, mailto-only forms, and missing spam protection.</p></a>
<a class="card" href="/tools/migrate/" style="text-decoration:none;color:inherit"><h3>Form migration tool</h3><p>Move a Formspree, Netlify Forms, Getform or Basin form in one paste, or get a <u>free hands-on migration</u> (first 20 teams).</p></a>
<a class="card" href="/tools/form-generator/" style="text-decoration:none;color:inherit"><h3>Contact form generator</h3><p>Working form code for HTML, Hugo, Jekyll, Astro, Next.js and 11ty.</p></a>
<a class="card" href="/tools/form-tester/" style="text-decoration:none;color:inherit"><h3>Form endpoint tester</h3><p>Send a test submission and see exactly what came back.</p></a>
<a class="card" href="/tools/honeypot-snippets/" style="text-decoration:none;color:inherit"><h3>Spam-protection snippets</h3><p>Honeypot and time trap, no CAPTCHA.</p></a>
<a class="card" href="/tools/form-builder/" style="text-decoration:none;color:inherit"><h3>Lead form builder</h3><p>A quick quote-request form for trades.</p></a>
<a class="card" href="/tools/lead-response-calculator/" style="text-decoration:none;color:inherit"><h3>Lead response calculator</h3><p>What slow replies to website leads cost.</p></a></div>{CTA}</section>'''))
    import formcheck_page; formcheck_page.register(page, W, CTA)
