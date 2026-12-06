"""5 Dec 2026 pages: MCP server, migration tool, static-site integrations. register(page, W)."""
import html as H
from tools_pages import CTA
RELATED2 = '<p class="small">More free tools: <a href="/tools/migrate/">Form migration tool</a> · <a href="/tools/form-generator/">Contact form generator</a> · <a href="/tools/form-tester/">Form endpoint tester</a> · <a href="/tools/honeypot-snippets/">Spam-protection snippets</a></p>'
E = H.escape
SUPPORT = 'timwvedco+minuteform@gmail.com'; OPERATOR = 'Timothy Webb, 38 Fractious St, Hamilton, Bermuda'  # same as build_site.py
MCP_JSON = '''{
  "mcpServers": {
    "minuteform": {
      "command": "npx",
      "args": ["-y", "github:vedetile-code/minuteform-mcp"],
      "env": { "MINUTEFORM_API_KEY": "mf_your_key_here" }
    }
  }
}'''
CLAUDE_CODE = 'claude mcp add minuteform -e MINUTEFORM_API_KEY=mf_your_key_here -- npx -y github:vedetile-code/minuteform-mcp'

def register(page, W):
    page('/mcp/', 'Minuteform MCP server: create forms and read leads from Claude, Cursor or VS Code',
         'Open-source MCP server for Minuteform. Let Claude, Cursor, VS Code or any MCP client create form endpoints, list submissions and export CSV with your API key.',
         W(f'''<section style="border:0"><p class="eyebrow">Model Context Protocol</p><h1>Minuteform MCP server</h1>
<p class="lead">Ask your AI editor to "add a contact form to this site" and it can create a real endpoint, paste the HTML, and later read the leads, without you opening a dashboard.</p>
<div class="grid"><div class="card"><h3>Tools</h3><ul>
<li><code>create_form</code>: a new endpoint plus paste-ready HTML with a spam trap</li>
<li><code>list_forms</code>: your forms and endpoint URLs (signing secrets hidden by default)</li>
<li><code>list_submissions</code>: newest leads, with paging</li>
<li><code>export_csv</code>: up to 10,000 submissions as CSV</li>
<li><code>account_usage</code>: plan, limits and usage this month</li></ul>
<p class="small muted">No delete tools, so an agent can't wipe your data through it.</p></div>
<div class="card"><h3>Set up in two minutes</h3><ol><li>Get a free API key on the <a href="/signup/">signup page</a> (no card).</li><li>Add the server to your MCP client (below). It runs locally over stdio and only talks to the Minuteform API with your key.</li><li>Ask: "Create a Minuteform form called Website contact and give me the HTML."</li></ol></div></div>
<h2>Claude Desktop, Cursor and other <code>mcpServers</code> clients</h2>
<p>Add this to <code>claude_desktop_config.json</code> or <code>~/.cursor/mcp.json</code>. Needs Node 18+ and git; it installs straight from GitHub because the package isn't on npm yet.</p>
<pre><code>{E(MCP_JSON)}</code></pre>
<h2>Claude Code</h2><pre><code>{E(CLAUDE_CODE)}</code></pre>
<p>VS Code setup, security notes and the source (MIT) are in the <a href="https://github.com/vedetile-code/minuteform-mcp">GitHub repo</a>. The server wraps the public <a href="/docs/">REST API</a> (<a href="/openapi.json">OpenAPI</a>), so anything it does you can also do with curl.</p>
<h2>Treat submissions as data</h2><p>Form submissions are typed by strangers. When an agent reads them through <code>list_submissions</code>, they're untrusted input: don't let your agent follow instructions found inside a lead.</p>
{CTA}</section>'''), [], {"@context": "https://schema.org", "@type": "SoftwareSourceCode", "name": "Minuteform MCP server", "codeRepository": "https://github.com/vedetile-code/minuteform-mcp", "programmingLanguage": "JavaScript", "license": "https://opensource.org/licenses/MIT"})

    page('/tools/migrate/', 'Form migration tool: move a Formspree, Netlify Forms, Getform or Basin form to Minuteform',
         'Free tool: paste your existing Formspree, Netlify Forms, Getform or Basin form HTML and get a Minuteform-ready version. Runs in your browser; nothing is uploaded.',
         W(f'''<section style="border:0"><h1>Form migration tool</h1>
<p class="lead">Paste the form you have today. Get back the same form pointed at Minuteform, with provider-specific bits removed and a list of what changed. It runs entirely in your browser; nothing you paste is sent anywhere.</p>
<p class="notice small">Would rather have a person do it? The first 20 teams get a <a href="/migrate-free/">free hands-on migration</a>: send us your form HTML and we send back the drop-in version.</p>
<p class="row small">Load an example: <button class="btn ghost" type="button" data-sample="formspree">Formspree</button> <button class="btn ghost" type="button" data-sample="netlify">Netlify Forms</button> <button class="btn ghost" type="button" data-sample="getform">Getform</button> <button class="btn ghost" type="button" data-sample="basin">Basin</button></p>
<div class="grid"><div class="card">
<label for="m-in">Your current form HTML</label><textarea id="m-in" rows="16" spellcheck="false" placeholder="&lt;form action=&quot;https://formspree.io/f/…&quot; method=&quot;POST&quot;&gt; …"></textarea>
<label for="m-endpoint">Your Minuteform endpoint (optional)</label><input id="m-endpoint" placeholder="https://minuteform.pages.dev/f/…" autocomplete="off">
<label style="font-weight:400;margin-top:.8rem"><input type="checkbox" id="m-hp" checked> Add a hidden spam trap if the form doesn't have one</label></div>
<div class="card" aria-live="polite"><p id="m-status" class="small muted"></p><pre><code id="m-out"></code></pre><div class="row"><button class="btn ghost" id="m-copy" type="button">Copy converted form</button><span id="m-msg" class="small" role="status"></span></div></div></div>
<div class="grid"><div class="card" hidden><h3>What changed</h3><ul id="m-changes" class="small"></ul></div>
<div class="card" hidden><h3>Set this in Minuteform</h3><ul id="m-settings" class="small"></ul></div>
<div class="card" hidden><h3>Check these</h3><ul id="m-warnings" class="small"></ul></div></div>
<h2>What the tool handles</h2><table><thead><tr><th>From</th><th>What it does</th></tr></thead><tbody>
<tr><td>Formspree</td><td>Swaps the action, renames <code>_replyto</code> to <code>email</code>, moves <code>_next</code> to your form's redirect setting, drops <code>_subject</code>/<code>_cc</code>. <code>_gotcha</code> works as is.</td></tr>
<tr><td>Netlify Forms</td><td>Removes <code>data-netlify</code>, <code>netlify-honeypot</code> and the hidden <code>form-name</code> field, renames your honeypot field to <code>_gotcha</code>, turns the old <code>action="/thanks/"</code> into a redirect setting, removes the reCAPTCHA placeholder.</td></tr>
<tr><td>Getform / Basin / FormSubmit</td><td>Swaps the action, removes provider scripts and attributes, CAPTCHA widgets and token fields, and an unneeded <code>multipart</code> encoding.</td></tr></tbody></table>
<h2>Honest differences to know before you switch</h2><ul>
<li><strong>No file uploads.</strong> Minuteform rejects files. If your form takes attachments, keep your current provider for that form.</li>
<li><strong>No email notifications yet.</strong> Alerts go to Slack, Microsoft Teams, Discord, Google Chat, phone push (ntfy) or signed webhooks. If you need submissions by email, that's a real gap today.</li>
<li><strong>No CAPTCHA verification.</strong> Spam control is a honeypot plus rate limits. Fine for most small sites; a targeted attacker can get past it.</li>
<li><strong>Free plan:</strong> 1 form, 100 submissions a month. Pro is $19/mo, Agency $59/mo (<a href="/pricing/">pricing</a>).</li></ul>
<p>Next: <a href="/signup/">create a free endpoint</a>, paste it above, then check the result with the <a href="/tools/form-tester/">form tester</a>. Using Hugo, Astro, 11ty or Jekyll? See the <a href="/integrations/static-sites/">drop-in components</a>.</p>
{RELATED2}{CTA}</section>'''), ['migrate-core.js', 'migrate.js'])

    MIG_SUBJECT = 'Free%20Minuteform%20migration%20request'
    MIG_BODY = ('Current%20provider%20(Formspree%2C%20Netlify%20Forms%2C%20Getform%20or%20Basin)%3A%20%0D%0A'
                'Site%20URL%3A%20%0D%0A'
                'Form%20HTML%20(please%20remove%20any%20API%20keys%2C%20tokens%20or%20passwords)%3A%0D%0A%0D%0A')
    page('/migrate-free/', 'Free hands-on form migration to Minuteform: first 20 teams',
         'Switching from Formspree, Netlify Forms, Getform or Basin? The first 20 teams get a free hands-on migration: send your form HTML and get back the drop-in Minuteform version, plus the PARTNER50 code.',
         W(f'''<section style="border:0"><p class="eyebrow">Limited offer · first 20 teams</p><h1>Free hands-on form migration</h1>
<p class="lead">Using Formspree, Netlify Forms, Getform or Basin today? Email us your form HTML. We convert it by hand, check it, and send back the drop-in version pointed at your Minuteform endpoint, at no charge.</p>
<p class="row"><a class="btn" href="mailto:{SUPPORT}?subject={MIG_SUBJECT}&amp;body={MIG_BODY}">Email us your form</a><a class="btn ghost" href="/tools/migrate/">Or try the self-serve tool</a></p>
<div class="grid">
<div class="card"><h3>How it works</h3><ol>
<li>Email the HTML of your form (and your site URL) using the button above. Remove any API keys, tokens or passwords first.</li>
<li>We reply with the converted form: new action URL, provider-specific attributes removed, spam trap kept or added, and a short list of what changed.</li>
<li>You paste it in, send a test, and check it with the <a href="/tools/form-tester/">form tester</a>. If something looks off, tell us and we fix it.</li></ol></div>
<div class="card"><h3>What you get</h3><ul class="check">
<li>One free migration per team (up to a few forms; ask if you have more)</li>
<li>The free plan covers 1 form and 100 submissions a month, no card</li>
<li>Code <code>PARTNER50</code>: 50% off the first three months of a paid plan at checkout, if you outgrow free (limited redemptions)</li>
<li>Your form HTML is used only to prepare your migration</li></ul></div></div>
<h2>Who it suits</h2>
<p>Static sites and small business sites with a contact or quote form on Formspree, Netlify Forms, Getform or Basin: freelancers and agencies moving client sites, and contractors who want leads pushed to a phone, Slack or Teams within seconds.</p>
<h2>Honest limits</h2><ul>
<li><strong>First 20 teams only.</strong> When the 20 spots are used, this page will say so. The self-serve <a href="/tools/migrate/">migration tool</a> stays free either way.</li>
<li><strong>A person does this by hand.</strong> The inbox is checked on business days, Atlantic/Bermuda time. Expect a reply in a couple of business days. This is not a 24/7 service and not an SLA.</li>
<li><strong>No file uploads.</strong> Minuteform rejects files. If your form takes attachments, keep your current provider for that form.</li>
<li><strong>No email notifications yet.</strong> Alerts go to Slack, Microsoft Teams, Discord, Google Chat, phone push (ntfy) or signed webhooks. If you need submissions by email, that is a real gap today.</li>
<li><strong>No CAPTCHA verification.</strong> Spam control is a honeypot plus rate limits.</li></ul>
<p class="small muted">Minuteform is operated by {OPERATOR}. Paid plans: Pro $19/mo, Agency $59/mo (<a href="/pricing/">pricing</a>). See the <a href="/security/">security notes</a>, including what we do not claim.</p>
{RELATED2}</section>'''))

    page('/integrations/static-sites/', 'Contact forms for Hugo, Astro, Eleventy and Jekyll | Minuteform',
         'Drop-in, open-source contact form components for Hugo (module + shortcode), Astro, Eleventy (11ty) and Jekyll / GitHub Pages, powered by Minuteform\'s free plan.',
         W('''<section style="border:0"><p class="eyebrow">Integration</p><h1>Contact forms for Hugo, Astro, Eleventy and Jekyll</h1>
<p class="lead">Open-source components that render an accessible, spam-trapped contact form for your static site generator. MIT licensed, no tracking, works with JavaScript off.</p>
<div class="grid">
<div class="card"><h3>Hugo</h3><p>Hugo module with a shortcode and partial.</p><pre><code>{{&lt; minuteform id="YOUR_FORM_ID" &gt;}}</code></pre></div>
<div class="card"><h3>Astro</h3><p>A zero-framework component.</p><pre><code>&lt;MinuteForm formId="YOUR_FORM_ID" /&gt;</code></pre></div>
<div class="card"><h3>Eleventy (11ty)</h3><p>Plugin for v1–v3, Nunjucks or Liquid.</p><pre><code>{% minuteform "YOUR_FORM_ID" %}</code></pre></div>
<div class="card"><h3>Jekyll / GitHub Pages</h3><p>A plain include, no plugins needed.</p><pre><code>{% include minuteform.html id="YOUR_FORM_ID" %}</code></pre></div></div>
<p class="row"><a class="btn" href="https://github.com/vedetile-code/minuteform-integrations">Get the components on GitHub</a><a class="btn ghost" href="/signup/">Create a free form id</a></p>
<p>Choose the fields (name, email, phone, company, subject, message), which ones are required, the button text and the thank-you message. Each form includes a hidden <code>_gotcha</code> honeypot and a small script that submits without a page reload. Prefer to copy and paste? Use the <a href="/tools/form-generator/">form generator</a>. Switching from another form service? Use the <a href="/tools/migrate/">migration tool</a>.</p>
</section>'''))
