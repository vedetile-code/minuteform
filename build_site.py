#!/usr/bin/env python3
"""Builds public/ from site-src/ + page content. Run: python3 build_site.py"""
import json, shutil, html, os, datetime, pathlib, zipfile
ROOT = pathlib.Path(__file__).parent; SRC = ROOT / 'site-src'; OUT = ROOT / 'public'
SITE = 'https://minuteform.pages.dev'; TODAY = datetime.date.today().isoformat()
SUPPORT = 'timwvedco+minuteform@gmail.com'; OPERATOR = 'Timothy Webb, 38 Fractious St, Hamilton, Bermuda'
pages = {}
def page(path, title, desc, body, scripts=(), schema=None):
    pages[path] = (title, desc, body, scripts, schema)
NAV = '<nav aria-label="Main"><a href="/wordpress/">WordPress</a><a href="/pricing/">Pricing</a><a href="/docs/">Docs</a><a href="/security/">Security</a><a href="/tools/">Free tools</a><a href="/app/">Log in</a><a class="btn" href="/signup/">Start free</a></nav>'
FOOT = f'''<footer><div class="wrap"><p><a href="/terms/">Terms</a><a href="/privacy/">Privacy</a><a href="/dpa/">DPA</a><a href="/refunds/">Refunds</a><a href="/subprocessors/">Subprocessors</a><a href="/security/">Security</a><a href="/status/">Status</a><a href="/enterprise/">Enterprise</a><a href="/docs/">API</a><a href="/accessibility/">Accessibility</a><a href="/for/">By trade</a><a href="/wordpress/">WordPress plugin</a><a href="/integrations/">Integrations</a><a href="https://github.com/vedetile-code/minuteform">Source code</a></p>
<p>Minuteform is operated by {OPERATOR}. Support: <a href="mailto:{SUPPORT}">{SUPPORT}</a>. Payments by Stripe.</p></div></footer>'''
def render(path, title, desc, body, scripts, schema):
    url = SITE + path; sc = ''.join(f'<script type="module" src="/js/{s}"></script>' for s in ['src.js'] + [x for x in scripts if x != 'src.js'])
    ld = f'<script type="application/ld+json">{json.dumps(schema)}</script>' if schema else ''
    return f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(title)}</title><meta name="description" content="{html.escape(desc)}"><link rel="canonical" href="{url}">
<meta property="og:type" content="website"><meta property="og:title" content="{html.escape(title)}"><meta property="og:description" content="{html.escape(desc)}"><meta property="og:url" content="{url}"><meta property="og:image" content="{SITE}/og.png"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="/fonts.css"><link rel="stylesheet" href="/style.css">{ld}</head>
<body><a class="skip" href="#main">Skip to content</a><header class="top"><div class="wrap"><a class="brand" href="/" aria-label="Minuteform home"><span aria-hidden="true">⚡</span>Minute<b>form</b></a>{NAV}</div></header>
<main id="main">{body}</main>{FOOT}{sc}</body></html>'''
W = lambda s: f'<div class="wrap">{s}</div>'
PROSE = lambda h, s: f'<section style="border:0"><div class="wrap prose"><h1 style="font-size:2.6rem">{h}</h1><p class="muted small">Last updated {TODAY}</p>{s}</div></section>'
SNIP = '''&lt;form action="https://minuteform.pages.dev/f/YOUR_FORM_ID" method="POST"&gt;
  &lt;input name="name" required&gt;  &lt;input name="phone" type="tel"&gt;
  &lt;textarea name="message"&gt;&lt;/textarea&gt;
  &lt;input name="_gotcha" style="display:none"&gt;  &lt;!-- spam trap --&gt;
  &lt;button&gt;Get my quote&lt;/button&gt;
&lt;/form&gt;'''
SOFTWARE = {"@context":"https://schema.org","@type":"SoftwareApplication","name":"Minuteform","applicationCategory":"BusinessApplication","operatingSystem":"Web","url":SITE,
  "offers":[{"@type":"Offer","name":"Free","price":"0","priceCurrency":"USD"},{"@type":"Offer","name":"Pro","price":"19","priceCurrency":"USD"},{"@type":"Offer","name":"Agency","price":"59","priceCurrency":"USD"}],
  "description":"White-label instant lead alerts for WordPress and web agencies: forward website form leads to phones (ntfy), Slack, Teams, Discord, Google Chat or webhooks in seconds."}
FAQ = [("Do I need to change my website?","Only the form's action URL. Point your existing HTML form at your Minuteform endpoint, or POST JSON from any site builder that allows custom code."),
 ("How fast are alerts?","Alerts are sent as soon as the submission is stored, in the same request cycle. Delivery time then depends on Slack, Teams, ntfy or your webhook receiver."),
 ("Does Minuteform send email?","Not today. Alerts go to chat tools, the free ntfy phone app, or any HTTPS webhook (Zapier, Make and n8n can forward to email or SMS)."),
 ("Can I get my data out?","Yes: CSV per form, a full JSON export of your account, or the REST API. You can delete single submissions, purge a form, or delete your account."),
 ("Is there a contract?","Self-serve plans have no contract. Monthly billing, cancel any time in the Stripe billing portal. See the refund policy. If you need a reviewed DPA or invoiced billing, use the Enterprise contact page — that is a conversation, not a self-serve checkout."),
 ("Do you offer an SLA or SOC 2?","No. The security and status pages list only controls that exist. We do not publish an uptime percentage or claim certifications we do not hold.")]
faq_ld = {"@context":"https://schema.org","@type":"FAQPage","mainEntity":[{"@type":"Question","name":q,"acceptedAnswer":{"@type":"Answer","text":a}} for q,a in FAQ]}
PLANS_HTML = '''<div class="grid">
<div class="card"><h3>Free</h3><p class="price">$0</p><ul class="check"><li>1 form (test on a client site)</li><li>100 submissions / month</li><li>WordPress plugin included</li><li>1 alert target + ntfy push</li><li>30-day retention, CSV / JSON export</li></ul><a class="btn ghost" href="/signup/">Start free, no card</a></div>
<div class="card"><h3>Pro</h3><p class="price">$19<small>/month</small></p><ul class="check"><li>20 forms</li><li>5,000 submissions / month</li><li>5 alert targets per form</li><li>Retention up to 365 days</li><li>Signed webhooks, audit log</li></ul><button class="btn ghost" data-plan="pro">Get Pro</button></div>
<div class="card hot pulse"><h3>Agency</h3><p class="price">$59<small>/month</small></p><ul class="check"><li>200 forms for client sites</li><li>White-label WordPress plugin + agency-branded alerts</li><li>25,000 submissions / month</li><li>10 alert targets per form</li><li>Retention up to 730 days, signed webhooks, audit log</li></ul><button class="btn" data-plan="agency">Get Agency</button></div>
<div class="card"><h3>Enterprise</h3><p class="price">Custom</p><ul class="check"><li>Volume, retention and terms discussed together</li><li>Invoice billing through Stripe</li><li>Reviewed DPA (the public page is a template)</li><li>Named email contact</li></ul><a class="btn ghost" href="/enterprise/">Talk to us</a></div>
</div><p id="checkout-msg" role="status" class="small"></p><p class="small muted">Prices in USD. Secure checkout by Stripe; manage or cancel any time in the Stripe billing portal. Promotion codes accepted at checkout. Enterprise is invoiced by arrangement — not a self-serve plan, and not an SLA or certification package.</p>'''
WP_CONFIG_SNIPPET = '''define( 'MINUTEFORM_WHITELABEL', true );
define( 'MINUTEFORM_BRAND_NAME', 'Acme Digital Lead Alerts' );
define( 'MINUTEFORM_MENU_LABEL', 'Lead Alerts' );
define( 'MINUTEFORM_SUPPORT_URL', 'https://acmedigital.example/support' );
define( 'MINUTEFORM_SUPPORT_EMAIL', 'support@acmedigital.example' );'''

page('/', 'Minuteform — white-label instant lead alerts for WordPress & web agencies', 'White-label instant lead alerts for WordPress and web agencies: deliver client form leads to their phone, Slack, Teams or webhook in seconds under your agency brand. Free WordPress plugin.',
 f'''<div class="hero"><div class="wrap reveal"><p class="eyebrow">Agency white-label · WordPress plugin &amp; form backend</p><h1>White-label instant lead alerts <span class="accent">for client sites</span>.</h1>
<p class="lead">Push every client website lead straight to their phone, Slack, Microsoft Teams, Discord, Google Chat or webhook in seconds — under your agency's brand. Drop in our free WordPress plugin (works with CF7, WPForms, Gravity Forms, Ninja Forms &amp; Elementor) or point any HTML form at a 1-line endpoint.</p>
<p class="row"><a class="btn" href="/wordpress/">Download WordPress plugin</a><a class="btn ghost" href="/signup/">Start free, no card</a></p><p class="small muted">Free plan forever (1 form) · Pro $19/mo · Agency $59/mo (200 client forms + white-label) · cancel any time</p><p class="small">Moving from Formspree, Netlify Forms, Getform or Basin? <a href="/migrate-free/">The first 20 teams get a free hands-on migration</a>.</p></div></div>
<section><div class="wrap"><h2>Built for WordPress &amp; web agencies</h2><div class="grid"><div class="card"><h3>Hide Minuteform in WP Admin</h3><p>Enable Agency White-Label Mode in Settings or lock it in <code>wp-config.php</code> so your clients see your agency name in the WP Admin menu, settings header, and Plugins list.</p></div>
<div class="card"><h3>Keep clients' existing form plugins</h3><p>Auto-forwards submissions non-blocking from Contact Form 7, WPForms, Gravity Forms, Ninja Forms, and Elementor Pro — or drop in the built-in <code>[minuteform]</code> shortcode.</p></div>
<div class="card"><h3>Faster client callbacks (~7×)</h3><p>Oldroyd, McElheran &amp; Elkington (<cite>Harvard Business Review</cite>, 2011) found firms contacting web leads within an hour were ~7× as likely to qualify them. Stop client leads dying in spam folders.</p></div></div></div></section>
<section><div class="wrap"><h2>Set up a client site in two minutes</h2><div class="grid"><div class="card"><h3>1. Create a client form</h3><p>Sign up free and create a form (Agency includes 200 client forms and agency-branded alerts). Copy the endpoint URL.</p></div><div class="card"><h3>2. Install the plugin or paste HTML</h3><p>Upload <a href="/downloads/minuteform-lead-alerts.zip">minuteform-lead-alerts.zip</a> in WordPress, or paste the 1-line endpoint into Webflow, Framer, Carrd, Hugo, Astro, 11ty or Next.js.</p></div><div class="card"><h3>3. Route leads where clients look</h3><p>ntfy phone push (free app), Slack, Teams, Discord, Google Chat, or signed HTTPS webhooks (Zapier/Make/n8n for email/SMS).</p></div></div>
<pre><code>{SNIP}</code></pre><p><a href="/wordpress/">WordPress plugin &amp; white-label setup →</a> · <a href="/tools/form-builder/">Generate a ready-to-paste lead form →</a> · <a href="/tools/form-check/">Check the form on a client site now (free) →</a></p></div></section>
<section><div class="wrap"><h2>Built for agencies that need to trust it</h2><div class="grid"><div class="card"><ul class="check"><li>HMAC-SHA256 signed webhooks</li><li>API keys stored only as SHA-256 hashes</li><li>Per-IP and per-form rate limits, honeypot spam trap</li><li>Strict input validation and size limits</li></ul></div><div class="card"><ul class="check"><li>Retention you control, automatic purge</li><li>CSV, JSON and full-account export</li><li>Audit log of account actions</li><li>DPA template and published subprocessors</li></ul></div><div class="card"><ul class="check"><li>Open-source code with automated tests in CI</li><li>Runs on Cloudflare's edge network</li><li>Payments, invoices and receipts by Stripe</li><li><a href="/security/">What we do and do not claim →</a> · <a href="/status/">Live status</a> · <a href="/openapi.json">OpenAPI</a></li></ul></div></div></div></section>
<section id="pricing"><div class="wrap"><h2>Simple pricing</h2>{PLANS_HTML}</div></section>
<section><div class="wrap"><h2>Common questions</h2>''' + ''.join(f'<details><summary>{html.escape(q)}</summary><p>{html.escape(a)}</p></details>' for q,a in FAQ) + '</div></section>',
 scripts=['checkout.js'], schema=[SOFTWARE, faq_ld])

page('/wordpress/', 'White-label WordPress Lead Alerts Plugin | Minuteform', 'Free zero-dependency WordPress plugin for agencies: auto-forward Contact Form 7, WPForms, Gravity Forms, Ninja Forms and Elementor Pro submissions to Slack, Teams, phone push or webhooks — with Agency White-Label Mode.',
 W(f'''<section style="border:0"><p class="eyebrow">WordPress plugin · Agency White-Label Mode</p><h1>White-label instant lead alerts <span class="accent">for WordPress</span>.</h1>
<p class="lead">Install one zero-dependency plugin on client WordPress sites to push leads from existing forms straight to Slack, Microsoft Teams, Discord, Google Chat, phone push (ntfy), or webhooks in seconds — with Minuteform branding hidden in WP Admin.</p>
<p class="row"><a class="btn" href="/downloads/minuteform-lead-alerts.zip" download>Download plugin (.zip)</a><a class="btn ghost" href="/signup/">Create free endpoint (no card)</a></p>
<p class="small muted">Version 1.0.0 · MIT License · Requires WordPress 5.8+ &amp; PHP 7.4+ · Zero external dependencies</p></section>
<section><h2>Supported WordPress form plugins</h2>
<p>Live form forwarding runs via non-blocking <code>wp_remote_post()</code> with a short timeout so visitor submissions are never delayed or broken.</p>
<div class="grid">
<div class="card"><h3>Auto-forwarding hooks</h3><ul class="check"><li><strong>Contact Form 7</strong> (<code>wpcf7_mail_sent</code>)</li><li><strong>WPForms</strong> (<code>wpforms_process_complete</code>)</li><li><strong>Gravity Forms</strong> (<code>gform_after_submission</code>)</li><li><strong>Ninja Forms</strong> (<code>ninja_forms_after_submission</code>)</li><li><strong>Elementor Pro Forms</strong> (<code>elementor_pro/forms/new_record</code>)</li></ul></div>
<div class="card"><h3>Built-in <code>[minuteform]</code> shortcode</h3><p>Need a lightweight contact form with no extra form plugin? Drop <code>[minuteform]</code> on any page or post. Includes accessible labels, optional phone field, honeypot spam trap (<code>_gotcha</code>), and custom button text:</p><pre><code>[minuteform button="Get a quote" show_phone="yes"]</code></pre></div>
<div class="card"><h3>One-click test lead</h3><p>Save your endpoint URL in <strong>Settings → Minuteform</strong> (or your white-label menu label) and click <strong>Send test lead</strong> to verify delivery before handing the site to your client.</p></div>
</div></section>
<section><h2>2-minute install guide</h2>
<div class="grid">
<div class="card"><h3>1. Download the zip</h3><p>Download <a href="/downloads/minuteform-lead-alerts.zip" download>minuteform-lead-alerts.zip</a>.</p></div>
<div class="card"><h3>2. Upload in WP Admin</h3><p>Go to <strong>Plugins → Add New → Upload Plugin</strong>, upload the zip file, click <strong>Install Now</strong>, and <strong>Activate</strong>.</p></div>
<div class="card"><h3>3. Paste endpoint &amp; test</h3><p>Open <strong>Settings → Minuteform</strong>, paste your <a href="/signup/">Minuteform form endpoint URL</a>, save, and click <strong>Send test lead</strong>.</p></div>
</div></section>
<section><h2>Agency White-Label Mode</h2>
<p>Hide "Minuteform" in the client's WP Admin menu, settings page header, and <code>wp-admin/plugins.php</code> row. Configure it in WP Admin Settings, or lock it via <code>wp-config.php</code> constants so clients cannot see or toggle the branding settings:</p>
<pre><code>{html.escape(WP_CONFIG_SNIPPET)}</code></pre>
<p class="small muted">On the Agency plan ($59/mo, 200 client forms), setting your agency name on your account also prefixes client Slack, Teams, Discord, Google Chat, and ntfy alerts with your agency brand.</p></section>
<section><h2>Start free or roll out across client sites</h2>
<div class="grid">
<div class="card"><h3>Free plan</h3><p class="price">$0</p><ul class="check"><li>1 form, 100 submissions / month</li><li>Full WordPress plugin + white-label mode</li><li>No credit card required</li></ul><a class="btn ghost" href="/signup/">Start free, no card</a></div>
<div class="card hot"><h3>Agency plan</h3><p class="price">$59<small>/month</small></p><ul class="check"><li>200 forms for client sites</li><li>25,000 submissions / month</li><li>Agency-branded alert headers + white-label plugin</li><li>10 alert targets per form, 730-day retention</li></ul><button class="btn" data-plan="agency">Get Agency ($59/mo)</button></div>
</div><p id="checkout-msg" role="status" class="small"></p></section>'''), scripts=['checkout.js'])

page('/fix-cf7-not-sending-emails/', 'Contact Form 7 Not Sending Emails? Instant Slack & Phone Backup Alerts | Minuteform', 'Why Contact Form 7 emails quietly disappear (PHP mail, missing DMARC/SPF, spam filters) and how WordPress agencies add instant Slack, Teams, and phone push backup alerts without SMTP headaches.',
 W(f'''<section style="border:0"><p class="eyebrow">WordPress troubleshooting · Contact Form 7</p><h1>Why Contact Form 7 emails disappear <span class="accent">(and how to stop losing client leads)</span></h1>
<p class="lead">Contact Form 7 shows a green "Thank you for your message" banner even when the email never reaches your client's inbox. Instead of fighting SMTP plugins on every client site, add an instant non-blocking backup channel to Slack, Microsoft Teams, or phone push in two minutes.</p>
<p class="row"><a class="btn" href="/downloads/minuteform-lead-alerts.zip" download>Download free WP plugin (.zip)</a><a class="btn ghost" href="/wordpress/">See full WordPress setup</a></p></section>
<section><h2>The 4 real reasons Contact Form 7 emails vanish</h2><div class="grid">
<div class="card"><h3>1. Default PHP <code>mail()</code></h3><p>Most shared and managed WordPress hosts send unauthenticated mail from the web server IP, which Gmail and Microsoft 365 silently drop or spam-folder.</p></div>
<div class="card"><h3>2. Missing or <code>p=none</code> DMARC / SPF</h3><p>When a client domain lacks a matching SPF record or DMARC policy, spoofing the visitor's email in the <code>From:</code> header fails authentication.</p></div>
<div class="card"><h3>3. Broken SMTP tokens</h3><p>OAuth tokens for Gmail/Microsoft 365 SMTP plugins expire quietly. Nobody notices until a client asks why leads stopped two weeks ago.</p></div>
<div class="card"><h3>4. No submission log</h3><p>Out of the box, Contact Form 7 does not store submissions in the database. If the email bounces, the lead is gone permanently.</p></div>
</div></section>
<section><h2>Fix it in 2 minutes without rebuilding forms</h2>
<p>Our free, MIT-licensed <a href="/wordpress/">Minuteform Lead Alerts plugin</a> hooks directly into <code>wpcf7_mail_sent</code> using non-blocking <code>wp_remote_post()</code>:</p>
<ul class="check"><li>Stores every CF7 submission with CSV/JSON export so leads are never lost</li><li>Pushes instant alerts to your client's phone (free ntfy app), Slack, Microsoft Teams, Discord, Google Chat, or signed webhooks (forward to SMS/email via Zapier/Make/n8n)</li><li>Includes <strong>Agency White-Label Mode</strong> so clients never see Minuteform branding in <code>wp-admin</code></li><li>Zero external dependencies; never slows down or blocks visitor submissions</li></ul>
<p class="row"><a class="btn" href="/downloads/minuteform-lead-alerts.zip" download>Download minuteform-lead-alerts.zip</a><a class="btn ghost" href="/signup/">Create free endpoint (no card)</a></p></section>'''))

page('/wpforms-slack-sms-without-zapier/', 'Send WPForms & Gravity Forms Leads to Slack, Teams, or Phone Without Zapier | Minuteform', 'How WordPress agencies route WPForms, Gravity Forms, Ninja Forms, and Elementor Pro submissions directly to Slack, Microsoft Teams, or phone push alerts without paying per-task Zapier fees.',
 W(f'''<section style="border:0"><p class="eyebrow">WordPress agencies · No-Zapier lead routing</p><h1>Send WPForms &amp; Gravity Forms leads to Slack, Teams, or phone <span class="accent">without Zapier</span>.</h1>
<p class="lead">Wiring every client's WordPress site through Zapier means fragile Zaps, per-task billing, and extra logins to manage. One lightweight WordPress plugin auto-forwards leads directly from WPForms, Gravity Forms, Contact Form 7, Ninja Forms, and Elementor Pro in seconds.</p>
<p class="row"><a class="btn" href="/wordpress/">Get the free WordPress plugin</a><a class="btn ghost" href="/signup/">Start free, no card</a></p></section>
<section><h2>How it works across client form builders</h2><div class="grid">
<div class="card"><h3>Native WordPress hooks</h3><ul class="check"><li><strong>WPForms</strong> (<code>wpforms_process_complete</code>)</li><li><strong>Gravity Forms</strong> (<code>gform_after_submission</code>)</li><li><strong>Contact Form 7</strong> (<code>wpcf7_mail_sent</code>)</li><li><strong>Ninja Forms</strong> (<code>ninja_forms_after_submission</code>)</li><li><strong>Elementor Pro Forms</strong> (<code>elementor_pro/forms/new_record</code>)</li></ul></div>
<div class="card"><h3>Direct alert destinations</h3><p>Route each client form to Slack, Microsoft Teams, Discord, Google Chat, free phone push (<a href="https://ntfy.sh/">ntfy</a>), or any HMAC-SHA256 signed webhook. Need SMS or email? Forward from one webhook into Make, n8n, or Twilio.</p></div>
<div class="card"><h3>Built for agencies</h3><p>Free plan covers 1 form (100 submissions/mo) with no card. Agency ($59/mo) covers 200 client forms, 25,000 submissions/mo, white-label WP Admin mode, and agency-branded alert headers.</p></div>
</div></section>
<section><h2>2-minute setup on any client site</h2>
<ol><li>Download <a href="/downloads/minuteform-lead-alerts.zip" download>minuteform-lead-alerts.zip</a> and upload via <strong>Plugins → Add New → Upload Plugin</strong>.</li>
<li>Paste your <a href="/signup/">Minuteform form endpoint URL</a> in Settings and click <strong>Send test lead</strong>.</li>
<li>Optional: lock <strong>Agency White-Label Mode</strong> in <code>wp-config.php</code> so the client only sees your agency brand (<a href="/agency-white-label-forms/">white-label guide →</a>).</li></ol>
<p class="row"><a class="btn" href="/downloads/minuteform-lead-alerts.zip" download>Download plugin (.zip)</a><a class="btn ghost" href="/pricing/">Compare Free &amp; Agency plans</a></p></section>'''))

page('/agency-white-label-forms/', 'White-Label WordPress Form Alerts for Agencies (Hide Branding in wp-admin) | Minuteform', 'Deliver instant client lead alerts from WordPress forms under your agency brand: lock white-label settings via wp-config.php constants and brand client Slack, Teams, and phone alerts.',
 W(f'''<section style="border:0"><p class="eyebrow">Agency white-label · WordPress</p><h1>White-label WordPress form alerts <span class="accent">under your agency's brand</span>.</h1>
<p class="lead">Give clients instant Slack, Teams, and phone lead alerts from their WordPress forms without exposing third-party vendor branding in <code>wp-admin</code>. Lock your agency's name, menu label, and support link directly in <code>wp-config.php</code>.</p>
<p class="row"><a class="btn" href="/wordpress/">Download free WP plugin</a><a class="btn ghost" href="/signup/">Start free (1 client form)</a></p></section>
<section><h2>What gets white-labeled</h2><div class="grid">
<div class="card"><h3>WP Admin menu &amp; settings</h3><p>Replaces "Minuteform" with your custom menu label and brand header on the Settings screen, plus your own support URL and support email.</p></div>
<div class="card"><h3>Plugins list row</h3><p>Filters <code>all_plugins</code> on <code>wp-admin/plugins.php</code> so Plugin Name, Author, and links display your agency's brand instead of Minuteform.</p></div>
<div class="card"><h3>Client alert headers</h3><p>On the Agency plan ($59/mo, 200 client forms), setting your agency name prefixes Slack, Teams, Discord, Google Chat, and ntfy alerts with <code>[Your Agency]</code>.</p></div>
</div></section>
<section><h2>Lock white-label mode via <code>wp-config.php</code></h2>
<p>Add these constants to <code>wp-config.php</code> so clients cannot see or toggle white-label settings in WP Admin:</p>
<pre><code>{html.escape(WP_CONFIG_SNIPPET)}</code></pre>
<p>Works alongside Contact Form 7, WPForms, Gravity Forms, Ninja Forms, Elementor Pro, and the built-in <code>[minuteform]</code> shortcode.</p>
<p class="row"><a class="btn" href="/downloads/minuteform-lead-alerts.zip" download>Download minuteform-lead-alerts.zip</a><a class="btn ghost" href="/pricing/">View Free &amp; Agency ($59/mo) plans</a></p></section>'''))

page('/pricing/', 'Pricing — Minuteform', 'Free, Pro $19/month, Agency $59/month, and an Enterprise contact tier for invoiced billing and custom terms.', W(f'<section style="border:0"><h1>Simple pricing</h1><p class="lead">Start free. Upgrade when your forms get busy. Plans change instantly after payment. Need a reviewed contract or a Stripe invoice? That is the Enterprise conversation, not a fourth self-serve plan.</p>{PLANS_HTML}<p class="small"><a href="/refunds/">Refund policy</a> (14 days, in full, on your first paid charge) · <a href="/terms/">Terms</a> · <a href="/privacy/">Privacy</a> · <a href="/enterprise/">Enterprise</a></p><p class="small muted">Minuteform is operated by {OPERATOR}. Questions before you buy: <a href="mailto:{SUPPORT}">{SUPPORT}</a>. Payments are processed by Stripe; we never see your card number.</p></section>'), ['checkout.js'], SOFTWARE)
page('/signup/', 'Create a free account — Minuteform', 'Create a free Minuteform account. No card needed.', W(f'''<section style="border:0"><h1>Start free</h1><p class="lead">1 form, 100 submissions a month, phone push alerts. No card.</p>
<form id="signup" class="card" style="max-width:34rem" novalidate><label for="email">Work email</label><input id="email" name="email" type="email" autocomplete="email" required>
<label for="company">Business name (optional)</label><input id="company" name="company" autocomplete="organization">
<div style="position:absolute;left:-5000px" aria-hidden="true"><label for="website">Leave empty</label><input id="website" name="website" tabindex="-1" autocomplete="off"></div>
<p class="row"><input id="terms" name="terms" type="checkbox" required><label for="terms" style="display:inline;margin:0;font-weight:400">I agree to the <a href="/terms/">Terms</a> and <a href="/privacy/">Privacy Policy</a></label></p>
<button class="btn">Create account</button><p id="signup-msg" role="alert"></p></form>
<div id="key-box" class="card notice" hidden><h2>Your API key</h2><p>Save it in your password manager now. It is shown once and we only keep a hash, so we cannot show it again (you can rotate it from the dashboard).</p><pre><code id="key"></code></pre><p class="row"><button class="btn ghost" id="copy" type="button">Copy key</button><a class="btn" href="/app/">Open dashboard</a></p></div></section>'''), ['signup.js'])
page('/welcome/', 'Welcome — Minuteform', 'Your Minuteform plan is being activated.', W('''<section style="border:0"><h1>Thanks for subscribing</h1><p id="welcome-msg" role="status" aria-live="polite">Checking your payment…</p>
<div id="key-box" class="card notice" hidden><h2>Your API key</h2><p>Save it now; it is shown once. Stripe has emailed your receipt.</p><pre><code id="key"></code></pre><p class="row"><button class="btn ghost" id="copy" type="button">Copy key</button><a class="btn" href="/app/">Open dashboard</a></p></div></section>'''), ['welcome.js'])
page('/app/', 'Dashboard — Minuteform', 'Manage your Minuteform forms, alerts and submissions.', W('<section style="border:0"><div id="app" aria-live="polite"><p>Loading…</p></div></section>'), ['app.js'])
page('/thanks/', 'Thanks — your message was sent', 'Your message was received.', W('<section style="border:0"><h1>Thanks, your message was sent.</h1><p class="lead" id="m">The business has been alerted and should get back to you shortly.</p><p class="small muted">Sent with Minuteform.</p></section>'), ['thanks.js'])
STATUS_BODY = W('''<section style="border:0"><h1>System status</h1><p class="lead">Live component check, plus recent snapshots written by the public status API and by the daily operations check. Refreshed every 30 seconds from <code>/api/status</code>.</p><ul id="status-live" class="card" style="list-style:none"><li>Checking…</li></ul>
<h2>Recent checks</h2><p class="small muted">Each row is a real probe of the API and D1 database (and whether Stripe webhook signing is configured). The <code>daily-check</code> source is the morning operations job. Times are UTC. We do not turn these into an uptime percentage or an SLA.</p>
<div class="card" style="overflow:auto"><table><thead><tr><th>Time (UTC)</th><th>Result</th><th>API</th><th>Database</th><th>Payments</th><th>Source</th><th>DB ms</th></tr></thead><tbody id="status-history"><tr><td colspan="7">Loading…</td></tr></tbody></table></div>
<h2>Incidents</h2><p>No incidents have been recorded since launch on 3 December 2026. Incidents and maintenance will be posted here with times in UTC.</p><p class="small muted">Underlying platform status: <a href="https://www.cloudflarestatus.com/">Cloudflare</a>, <a href="https://status.stripe.com/">Stripe</a>. Machine-readable: <a href="/api/status"><code>GET /api/status</code></a> · <a href="/healthz"><code>GET /healthz</code></a>.</p></section>''')
page('/status/', 'Status — Minuteform', 'Live and historical status of the Minuteform API and database, from real health checks.', STATUS_BODY, ['status.js'])
DOCS = W(f'''<section style="border:0" class="prose"><h1>Docs</h1><p class="lead">Everything is a plain HTTPS API. Base URL <code>{SITE}</code>. OpenAPI: <a href="/openapi.json">/openapi.json</a> · <a href="/openapi.yaml">/openapi.yaml</a>.</p>
<p>Not sure what your current form does? The free <a href="/tools/form-check/">website form checker</a> reads a page and reports where each form posts, mailto-only forms and missing spam protection.</p>
<h2 id="forms">1. Receive submissions</h2><p><code>POST /f/&lt;public_id&gt;</code> with <code>application/x-www-form-urlencoded</code>, <code>multipart/form-data</code> (no files) or <code>application/json</code>. Up to 50 fields, 5,000 characters per field, 32 KB per submission. Fields starting with <code>_</code> are ignored; a non-empty <code>_gotcha</code> marks spam (accepted silently, not stored). An <code>email</code> field must look like an email. Browsers get a 303 redirect to your redirect URL (or our thank-you page); JSON clients get <code>{{"ok":true,"message":"…"}}</code>.</p>
<pre><code>curl -X POST {SITE}/f/YOUR_FORM_ID -H 'Content-Type: application/json' -H 'Accept: application/json' \\
  -d '{{"name":"Jane","phone":"555-0100","message":"Leaking water heater"}}'</code></pre>
<p>Errors: 400 invalid input · 402 monthly limit reached · 403 origin not allowed · 404 unknown form · 413 too large · 415 unsupported type · 422 invalid email · 429 rate limited (10 per minute per IP per form, 300 per hour per form).</p>
<h2 id="api">2. REST API</h2><p>Send <code>Authorization: Bearer mf_…</code>. JSON in and out. 300 requests per minute per account.</p>
<table><tbody><tr><td><code>GET /api/me</code></td><td>Plan, limits, usage</td></tr><tr><td><code>GET /api/forms</code> · <code>POST /api/forms</code></td><td>List / create (<code>name</code>, <code>notify</code>[], <code>ntfy_topic</code>, <code>redirect_url</code>, <code>reply_message</code>, <code>allowed_origins</code>, <code>retention_days</code>)</td></tr>
<tr><td><code>GET|PATCH|DELETE /api/forms/:id</code></td><td>Read / update / delete a form and its submissions</td></tr><tr><td><code>POST /api/forms/:id/test</code></td><td>Send a test alert</td></tr>
<tr><td><code>GET /api/forms/:id/submissions[.csv|.json]</code></td><td>List (<code>limit</code>, <code>before</code>) or export</td></tr><tr><td><code>DELETE /api/forms/:id/submissions</code> · <code>DELETE /api/submissions/:id</code></td><td>Purge / delete one</td></tr>
<tr><td><code>POST /api/keys/rotate</code></td><td>New key; old key stops working at once</td></tr><tr><td><code>GET /api/audit</code></td><td>Last 200 account events</td></tr><tr><td><code>GET /api/export</code></td><td>Full account export (JSON)</td></tr><tr><td><code>DELETE /api/account</code></td><td>Body <code>{{"confirm":"DELETE"}}</code>; deletes forms and submissions</td></tr><tr><td><code>GET /healthz</code></td><td>Health (no auth)</td></tr></tbody></table>
<h2 id="webhooks">3. Verify webhooks</h2><p>Generic webhooks receive <code>{{"event":"submission.created","id","form","created_at","data"}}</code>. Slack, Teams, Discord and Google Chat URLs get their native message format. Every request carries <code>X-Minuteform-Signature: t=&lt;unix&gt;,v1=&lt;hex&gt;</code>, an HMAC-SHA256 of <code>t + "." + raw body</code> using the form's signing secret.</p>
<pre><code>// Node.js
import {{ createHmac, timingSafeEqual }} from 'node:crypto';
function verify(raw, header, secret) {{
  const {{ t, v1 }} = Object.fromEntries(header.split(',').map(p =&gt; p.split('=')));
  if (Math.abs(Date.now()/1000 - t) &gt; 300) return false;
  const mac = createHmac('sha256', secret).update(`${{t}}.${{raw}}`).digest('hex');
  return timingSafeEqual(Buffer.from(mac), Buffer.from(v1));
}}</code></pre>
<pre><code># Python
import hmac, hashlib, time
def verify(raw: bytes, header: str, secret: str) -&gt; bool:
    parts = dict(p.split('=', 1) for p in header.split(','))
    if abs(time.time() - int(parts['t'])) &gt; 300: return False
    mac = hmac.new(secret.encode(), parts['t'].encode() + b'.' + raw, hashlib.sha256).hexdigest()
    return hmac.compare_digest(mac, parts['v1'])</code></pre>
<h2 id="ntfy">4. Phone push with ntfy</h2><p>Install the free <a href="https://ntfy.sh/">ntfy</a> app (iOS/Android), subscribe to a hard-to-guess topic, and enter the same topic on your form. Note that public ntfy.sh topics are readable by anyone who knows the name; for sensitive data use a Slack/Teams webhook instead.</p>
<h2 id="export">5. Export and delete your data</h2>
<p>Self-serve, no ticket required. The API key is shown only at signup or rotation.</p>
<pre><code># Full account export (forms, submissions, audit log)
curl -L {SITE}/api/export -H "Authorization: Bearer $MF_KEY" -o minuteform-export.json

# CSV for one form
curl {SITE}/api/forms/frm_YOUR_ID/submissions.csv -H "Authorization: Bearer $MF_KEY" -o leads.csv

# Delete one submission
curl -X DELETE {SITE}/api/submissions/sub_YOUR_ID -H "Authorization: Bearer $MF_KEY"

# Delete the account and all stored leads (irreversible)
curl -X DELETE {SITE}/api/account -H "Authorization: Bearer $MF_KEY" \
  -H 'Content-Type: application/json' -d '{{"confirm":"DELETE"}}'</code></pre>
<p>If a paid subscription is still active, cancel it in the <a href="https://billing.stripe.com/p/login/6oU28s2Mia5Nd6kc4IbV600">Stripe billing portal</a> so you are not charged again after deletion.</p>
<h2 id="examples">6. More examples</h2>
<p><strong>HTML form</strong></p>
<pre><code>{SNIP}</code></pre>
<p><strong>fetch (browser or Node)</strong></p>
<pre><code>const r = await fetch('{SITE}/f/YOUR_FORM_ID', {{
  method: 'POST',
  headers: {{ 'Content-Type': 'application/json', Accept: 'application/json' }},
  body: JSON.stringify({{ name: 'Jane', phone: '555-0100', message: 'Quote please' }})
}});
const j = await r.json(); // {{ ok: true, message: '…' }}</code></pre>
<p><strong>Python</strong></p>
<pre><code>import requests
r = requests.post('{SITE}/f/YOUR_FORM_ID', json={{'name': 'Jane', 'phone': '555-0100'}})
r.raise_for_status()</code></pre>
<p>Machine-readable spec: <a href="/openapi.json">/openapi.json</a> · <a href="/openapi.yaml">/openapi.yaml</a>. Copy-paste samples also live in the <a href="https://github.com/vedetile-code/minuteform/tree/main/examples">examples/</a> folder of the repo.</p>
<h2 id="limits">7. Limits</h2><p>Free: 1 form, 100 submissions/month. Pro: 20 forms, 5,000. Agency: 200 forms, 25,000. Monthly counts reset on the 1st (UTC). Intake is also rate-limited to 10 submissions per minute per IP per form and 300 per hour per form (HTTP 429 with a <code>Retry-After</code> header). The authenticated API allows 300 requests per minute per account. Signup is limited to 5 attempts per hour per IP.</p></section>''')
page('/docs/', 'Docs & API — Minuteform', 'Form endpoint, REST API, OpenAPI spec, signed webhook verification, export/deletion and examples.', DOCS)
page('/security/', 'Security — Minuteform', 'The security controls Minuteform actually has, and what it does not claim.', PROSE('Security', f'''<p>This page lists only controls that exist in the code you can read on <a href="https://github.com/vedetile-code/minuteform">GitHub</a>. If something is not listed, assume we do not have it.</p>
<h2>Transport and site</h2><ul class="check"><li>All traffic over HTTPS on Cloudflare Pages, with HSTS (<code>max-age=31536000; includeSubDomains</code>), <code>X-Frame-Options: DENY</code>, <code>X-Content-Type-Options: nosniff</code>, a strict referrer policy, and a restrictive Content-Security-Policy on site pages.</li></ul>
<h2>API keys</h2><ul class="check"><li>Keys are 192-bit random values (<code>mf_</code> + 48 hex characters). Only a SHA-256 hash is stored. The secret is shown once (signup, claim, or rotation). Rotation invalidates the previous key immediately.</li></ul>
<h2>Webhook signature verification</h2><ul class="check"><li>Inbound Stripe webhooks are verified with HMAC-SHA256 signatures and a 5-minute timestamp tolerance, and are processed idempotently (each Stripe event id is recorded once).</li>
<li>Outgoing customer webhooks are signed the same way (<code>X-Minuteform-Signature: t=…,v1=…</code>) with a per-form secret. Only public <code>https</code> hostnames are accepted as targets (no IP literals, localhost, or internal hosts).</li></ul>
<h2>Rate limits, quotas and abuse controls</h2><ul class="check"><li>Per-IP and per-form intake limits (10/minute and 300/hour), signup/checkout/API limits, and per-plan monthly submission quotas. 429 responses include <code>Retry-After</code>.</li>
<li>Honeypot spam trap; strict size, field-count and type validation; CSV exports neutralise spreadsheet formula injection.</li>
<li>Tenant isolation: every query is scoped to the authenticated account; tests cover cross-account access.</li>
<li>Submitter IP addresses are stored only as a salted, truncated hash.</li></ul>
<h2>Data retention and deletion</h2><ul class="check"><li>Each form has a retention period you set (capped by plan: 30 / 365 / 730 days). Older submissions are purged automatically on intake.</li>
<li>You can export your account as JSON (<code>GET /api/export</code>), export one form as CSV or JSON, delete a single submission, purge a form's submissions, delete a form, or delete the account (<code>DELETE /api/account</code> with <code>{{"confirm":"DELETE"}}</code>).</li>
<li>Account deletion removes submissions and forms from the live database immediately, clears the email and company name, and invalidates the API key. An audit row is kept. Cancel any Stripe subscription in the billing portal to stop future charges.</li></ul>
<h2>Backups</h2><ul class="check"><li>Cloudflare D1 Time Travel (point-in-time recovery). On the Workers Free plan Cloudflare currently documents 7 days of history — that is Cloudflare's feature, not a Minuteform-specific backup product.</li>
<li>The operator can export the database through Cloudflare's D1 export API. The operations runbook includes a weekly off-platform SQL export, with up to 8 weekly copies retained. This is an operator process, not a customer-facing backup SLA.</li></ul>
<h2>Also in place</h2><ul class="check"><li>Audit log of key, form, export, billing and deletion events.</li>
<li>Card data never touches Minuteform; payments are handled by Stripe Checkout.</li>
<li>Automated test suite runs in GitHub Actions on every push.</li>
<li>Live component status from real health checks: <a href="/status/">/status/</a>.</li></ul>
<h2>What we do not claim</h2><ul class="check cross"><li>No SOC 2, ISO 27001, HIPAA or PCI attestation of our own (Stripe is PCI DSS Level 1 for card handling).</li><li>No SLA and no published uptime percentage.</li><li>No SSO/SAML or role-based team seats yet.</li><li>No penetration test by a third party yet.</li><li>Not suitable for health, payment-card or other regulated data. Do not collect it through Minuteform.</li></ul>
<h2>Report a vulnerability</h2><p>Email <a href="mailto:{SUPPORT}">{SUPPORT}</a>. We will acknowledge within 3 business days. Please do not test against other customers' data. <a href="/.well-known/security.txt">security.txt</a></p>'''))
page('/terms/', 'Terms of Service — Minuteform', 'Terms of Service for Minuteform.', PROSE('Terms of Service', f'''<p>These terms are an agreement between you and {OPERATOR} (“Minuteform”, “we”). By creating an account you accept them.</p>
<h2>1. The service</h2><p>Minuteform receives form submissions sent to your endpoints, stores them for the retention period you set, and forwards alerts to destinations you configure. Features and limits are described on the pricing and docs pages.</p>
<h2>2. Your account</h2><p>Keep your API key secret; anyone holding it can act on your account. You must be at least 18 and able to enter contracts for your business.</p>
<h2>3. Acceptable use</h2><p>Do not use Minuteform for spam, phishing, illegal content, or to collect payment-card numbers, passwords, health records, government ID numbers or children's data. Tell the people who submit your forms how you use their information. We may suspend forms used abusively.</p>
<h2>4. Plans and billing</h2><p>Self-serve paid plans (Pro and Agency) are billed monthly in advance by Stripe and renew until cancelled. You can upgrade, downgrade or cancel in the Stripe billing portal; cancellation takes effect at the end of the paid period, after which the account returns to the Free plan limits. Taxes may be added where required. See the <a href="/refunds/">refund policy</a>.</p>
<p>Enterprise arrangements are not a self-serve plan. Custom volume, a reviewed DPA, or invoice billing through Stripe apply only after both parties have agreed in writing (email is enough). Until then, these Terms and the public DPA template are the documents on offer. We do not promise an SLA, certifications, or features that are listed as absent on the <a href="/security/">Security</a> page.</p>
<h2>5. Your data</h2><p>You own the submissions you collect. We process them only to provide the service, as described in the <a href="/privacy/">Privacy Policy</a> and, if executed, a <a href="/dpa/">DPA</a>. You can export or delete them at any time through the dashboard or API (<code>GET /api/export</code>, <code>DELETE /api/account</code>).</p>
<h2>6. Availability</h2><p>We work to keep Minuteform running but provide it “as is” without a service-level agreement. Alerts depend on third parties (Slack, Microsoft, Discord, Google, ntfy, your webhook receivers) that we do not control.</p>
<h2>7. Liability</h2><p>To the extent the law allows, we are not liable for indirect or consequential losses, including lost leads or profits, and our total liability is limited to the amount you paid us in the 12 months before the claim.</p>
<h2>8. Changes and termination</h2><p>We may change these terms with 30 days' notice by posting here; continued use means acceptance. You may stop using the service at any time. We may terminate accounts that breach these terms.</p>
<h2>9. Law</h2><p>These terms are governed by the laws of Bermuda. Contact: <a href="mailto:{SUPPORT}">{SUPPORT}</a>.</p>'''))
page('/privacy/', 'Privacy Policy — Minuteform', 'How Minuteform handles account data and form submissions.', PROSE('Privacy Policy', f'''<p>Operator and contact: {OPERATOR}, <a href="mailto:{SUPPORT}">{SUPPORT}</a>.</p>
<h2>Account data (we are the controller)</h2><p>Email, optional business name, plan, Stripe customer and subscription IDs, usage counts and an audit log. Used to run your account, bill you through Stripe, prevent abuse and contact you about the service. Kept while your account exists; on deletion we remove email and business name and keep minimal billing records as tax law requires.</p>
<h2>Form submissions (you are the controller, we are your processor)</h2><p>Whatever fields your forms collect, a salted hash of the submitter's IP, the request origin and timestamp. Stored for the retention period you choose (default 30 days) and forwarded only to destinations you configure. We do not sell it, use it for advertising, or train models on it.</p>
<h2>Payments</h2><p>Stripe processes card details under its own privacy policy; we never see full card numbers.</p>
<h2>Cookies and analytics</h2><p>No advertising or analytics cookies. The dashboard keeps your API key in your browser's session storage; checkout stores a one-time claim token in local storage until your plan is activated.</p>
<h2>Where data is processed</h2><p>On Cloudflare's network and Cloudflare D1, which may store data in a region Cloudflare selects, and with Stripe. See <a href="/subprocessors/">subprocessors</a>.</p>
<h2>How long we keep data</h2><p>Form submissions are kept for the retention period on that form, then deleted automatically. Account data is kept while the account exists. After account deletion, submissions and forms are removed from the live database immediately; email and company name are cleared; Cloudflare D1 Time Travel copies age out according to Cloudflare's retention on our current plan (currently documented as 7 days on the Workers Free plan); operator SQL exports are kept for a limited period (currently up to 8 weekly copies) and then deleted.</p>
<h2>Export and deletion</h2><p>Account holders can download a full JSON export (<code>GET /api/export</code>), download CSV/JSON for a form, delete individual submissions, or delete the account (<code>DELETE /api/account</code>). That is self-serve. Anyone else whose data was submitted through a Minuteform form should contact the business that owns that form; we will help that business respond. You can also email us.</p>
<h2 id="outreach">Business introductions (if we emailed you)</h2><p>We sometimes send a one-to-one introduction to a business address that the business publishes itself, for example on its own website or in a public partner directory such as Webflow's or Framer's. Each email says where we found the address.</p>
<ul><li><b>What we keep:</b> the business email address, the business name, the public page where we found it, the date we wrote, and any reply.</li>
<li><b>Why, and on what basis:</b> to introduce a product relevant to the work the business advertises. For businesses in the UK and EU our lawful basis is legitimate interests (UK GDPR / GDPR Article 6(1)(f)); we write only to corporate or generic business addresses, never to private individuals or sole traders' personal addresses, and we do not email businesses in countries where B2B email needs prior consent.</li>
<li><b>Your choices:</b> reply "no thanks" (or anything similar) and we will not contact you again. We then keep only the address on a suppression list, so it is never emailed again. You can also ask us to tell you what we hold, correct it, or delete it, by email to <a href="mailto:{SUPPORT}">{SUPPORT}</a>. You may complain to your data protection authority (in the UK, the ICO).</li>
<li><b>How long:</b> records of introductions that led to no conversation are deleted within 12 months; the suppression list is kept so that opt-outs keep working.</li>
<li><b>Sharing:</b> none. We do not sell or share these details. The email is sent through Google (Gmail).</li></ul>
<h2 id="form-check">Free website form checker</h2><p>When you use the <a href="/tools/form-check/">form checker</a>, our server fetches the one page you entered and reads its HTML to build the report. We do not store the address you entered, the page content or the report. A salted hash of your IP address is kept briefly for rate limiting (10 checks an hour).</p>
<h2>Enterprise inquiries</h2><p>If you use the Enterprise contact form, we store your name, email, company and message so we can reply. We do not use it for marketing. We delete or anonymise closed inquiries when they are no longer needed for the conversation or for a short audit trail.</p>'''))
page('/dpa/', 'Data Processing Agreement template — Minuteform', 'Template DPA covering processing of form submissions. This is a template for review, not a signed agreement.', PROSE('Data Processing Agreement (template)', f'''<p class="notice"><strong>This is a template for review, not a signed agreement, and it is not legal advice.</strong> It becomes binding only when both parties have agreed to a dated copy. To execute it, email <a href="mailto:{SUPPORT}">{SUPPORT}</a> with your company details, or use the <a href="/enterprise/">Enterprise</a> form. We may agree wording changes; we will not sign claims (for example SOC 2 or an uptime SLA) that the product does not support.</p>
<h2>1. Parties and roles</h2><p>Customer is the controller of personal data in form submissions (“Customer Data”). {OPERATOR} (“Processor”) processes Customer Data on Customer's behalf.</p>
<h2>2. Instructions</h2><p>Processor processes Customer Data only to receive, store, forward (to Customer-configured destinations), export and delete it, per Customer's configuration and documented instructions.</p>
<h2>3. Confidentiality</h2><p>Persons authorised to access Customer Data are bound by confidentiality. Access is limited to what is needed to operate and support the service.</p>
<h2>4. Security</h2><p>Processor maintains the measures listed on the <a href="/security/">Security page</a>, as updated from time to time, provided they are not materially reduced.</p>
<h2>5. Subprocessors</h2><p>Customer authorises the subprocessors listed on the <a href="/subprocessors/">subprocessors page</a>. Processor will post changes at least 14 days in advance; Customer may object and terminate.</p>
<h2>6. Assistance</h2><p>Processor provides export and deletion tools and reasonable help with data-subject requests, security incidents and impact assessments.</p>
<h2>7. Breach notification</h2><p>Processor will notify Customer without undue delay, and in any case within 72 hours of becoming aware of a personal data breach affecting Customer Data.</p>
<h2>8. Deletion and return</h2><p>Customer can export and delete Customer Data at any time. On account deletion, Customer Data is deleted from the live database immediately, ages out of Cloudflare D1 Time Travel within the retention Cloudflare provides on our current plan (currently documented as 7 days on the Workers Free plan), and is removed from operator exports according to the retention we keep (currently up to 8 weekly copies).</p>
<h2>9. International transfers</h2><p>Where required, the parties will rely on the European Commission's Standard Contractual Clauses (Module 2 or 3 as applicable) or an equivalent mechanism, incorporated by reference.</p>
<h2>10. Audits</h2><p>Processor will make available information reasonably necessary to demonstrate compliance, including the open-source code and this documentation. No third-party certification is currently held.</p>'''))
page('/enterprise/', 'Enterprise — Minuteform', 'Custom terms, a reviewed DPA, and invoice billing through Stripe. Honest about what is not included.', W(f'''<section style="border:0" class="prose"><h1>Enterprise</h1>
<p class="lead">If self-serve Pro or Agency is not quite right -- you need a Stripe invoice, a reviewed DPA, or limits discussed in writing -- email us or use the form below. This is a conversation, not a checkout button and not a promised certification pack.</p>
<h2>What we can arrange</h2>
<ul class="check"><li><strong>Invoice billing through Stripe.</strong> We will send a Stripe invoice for an agreed amount and term instead of a self-serve Payment Link. You pay that invoice; we do not take card details over email.</li>
<li><strong>Custom terms and a reviewed DPA.</strong> The public <a href="/dpa/">DPA</a> is a template for review, not a signed agreement. We will go through it with you and both parties sign a dated copy. Wording can be discussed.</li>
<li><strong>Volume and retention.</strong> If you need higher form or submission limits than Agency, we can talk about a written arrangement and how it would be enforced in the product.</li>
<li><strong>A named email contact</strong> at <a href="mailto:{SUPPORT}">{SUPPORT}</a>. Replies are during ordinary business hours in Atlantic/Bermuda time. This is not a 24/7 operations centre and not an SLA.</li></ul>
<h2>What we will not claim</h2>
<ul class="check cross"><li>No SOC 2, ISO 27001, HIPAA, or PCI attestation of our own.</li>
<li>No formal uptime SLA and no published uptime percentage. Live component checks are on the <a href="/status/">status page</a>.</li>
<li>No SSO/SAML or role-based team seats today.</li>
<li>If a procurement checklist requires something we do not have, we will say so rather than paper over it.</li></ul>
<h2>Contact</h2>
<p>Email <a href="mailto:{SUPPORT}?subject=Minuteform%20enterprise%20inquiry">{SUPPORT}</a>, or send the form. Messages are stored so we can reply; the inbox is checked on the next operations pass, not around the clock.</p>
<form id="ent-form" class="card" style="max-width:32rem;position:relative">
<label for="ent-name">Name</label><input id="ent-name" name="name" required maxlength="120" autocomplete="name">
<label for="ent-email">Work email</label><input id="ent-email" name="email" type="email" required maxlength="254" autocomplete="email">
<label for="ent-company">Company</label><input id="ent-company" name="company" maxlength="120" autocomplete="organization">
<label for="ent-message">What you need</label><textarea id="ent-message" name="message" required maxlength="4000" rows="6" placeholder="Invoice billing, reviewed DPA, expected volume..."></textarea>
<div style="position:absolute;left:-9999px" aria-hidden="true"><label>Website<input id="ent-website" name="website" tabindex="-1" autocomplete="off"></label></div>
<p class="row"><button class="btn" type="submit">Send inquiry</button></p>
<p id="ent-msg" role="status" class="small"></p>
</form>
<p class="small muted">By sending this you agree we may use the details to reply about Minuteform, as described in the <a href="/privacy/">Privacy Policy</a>.</p>
</section>'''), ['enterprise.js'])
page('/refunds/', 'Refund policy — Minuteform', 'Minuteform refund policy.', PROSE('Refund policy', f'''<p>If Minuteform does not work for you, email <a href="mailto:{SUPPORT}">{SUPPORT}</a> within 14 days of your first paid charge and we will refund it in full through Stripe. After that, you can cancel any time in the billing portal and you will not be charged again; we do not pro-rate partial months unless required by law. Duplicate or mistaken charges are always refunded.</p><p>Refunds go back to the original payment method through Stripe and usually appear within 5-10 business days, depending on your bank. This policy is part of the <a href="/terms/">Terms</a>. Minuteform is operated by {OPERATOR}.</p>'''))
page('/subprocessors/', 'Subprocessors — Minuteform', 'Third parties that process data for Minuteform.', PROSE('Subprocessors', '''<table><thead><tr><th>Provider</th><th>Purpose</th><th>Data</th></tr></thead><tbody>
<tr><td>Cloudflare, Inc.</td><td>Hosting, edge network, D1 database</td><td>All account data and submissions</td></tr><tr><td>Stripe, Inc. / Stripe Payments Europe</td><td>Payments, invoices, receipts, billing portal</td><td>Billing contact and payment data</td></tr>
<tr><td>ntfy.sh (only if you set an ntfy topic)</td><td>Phone push notifications</td><td>Submission contents you choose to forward</td></tr><tr><td>Destinations you configure (Slack, Microsoft, Discord, Google, Zapier, Make, n8n, your servers)</td><td>Alerts you set up</td><td>Submission contents</td></tr></tbody></table>'''))
page('/accessibility/', 'Accessibility — Minuteform', 'Accessibility statement.', PROSE('Accessibility', f'<p>We aim for WCAG 2.2 AA: semantic HTML, labelled inputs, visible focus, a skip link, sufficient colour contrast, and motion that switches off when your device asks for reduced motion. This has been checked by automated testing, not a formal audit. If something is hard to use, email <a href="mailto:{SUPPORT}">{SUPPORT}</a>.</p>'))
page('/done-for-you/', 'Done-for-you speed-to-lead desk — Minuteform', 'Prefer it set up for you? The original Minuteform managed service.', PROSE('Prefer it done for you?', '<p>Minuteform started as a managed speed-to-lead desk for contractors. That service is still available at $297/month for firms that want a person to set up forms, alerts and reply scripts. Most teams now start with the self-serve app, which does the alerting automatically.</p><p><a class="btn" href="/signup/">Try the free app first</a> <a class="btn ghost" href="https://buy.stripe.com/9B628s2Miem30jy3ycbV60g">Buy the managed desk ($297/mo)</a></p>'))
# free tools
page('/tools/lead-response-calculator/', 'Lead response calculator — how much do slow replies cost? | Minuteform', 'Free calculator: estimate how much revenue slow replies to website leads put at risk each month.', W('''<section style="border:0"><h1>What do slow replies cost you?</h1><p class="lead">Plug in your own numbers. Nothing is sent anywhere; the maths runs in your browser.</p><div class="grid"><form id="calc" class="card">
<label for="leads">Website leads per month</label><input id="leads" name="leads" type="number" min="0" value="40"><label for="job">Average job value ($)</label><input id="job" name="job" type="number" min="0" value="850">
<label for="close">Your close rate on leads you reach (%)</label><input id="close" name="close" type="number" min="0" max="100" value="30"><label for="lost">Share of leads that hire whoever answers first (%)</label><input id="lost" name="lost" type="number" min="0" max="100" value="25"></form>
<div class="card" id="calc-out" aria-live="polite"></div></div><p>Research context: HBR (2011) found firms contacting web leads within an hour were about seven times as likely to qualify them. <a href="/signup/">Get leads on your phone in seconds, free →</a></p></section>'''), ['calc.js'])
page('/tools/form-builder/', 'Free lead form HTML generator | Minuteform', 'Generate an accessible, spam-protected HTML lead form you can paste into any website.', W('''<section style="border:0"><h1>Lead form generator</h1><p class="lead">Pick fields, copy the HTML, paste it into your site. Accessible labels and a spam trap included.</p><div class="grid"><form id="builder" class="card">
<label for="formid">Your Minuteform form ID or endpoint (optional)</label><input id="formid" name="formid" placeholder="https://minuteform.pages.dev/f/…"><fieldset style="border:0;padding:0"><legend style="font-weight:600;margin-top:.8rem">Fields</legend>
''' + ''.join(f'<label style="font-weight:400"><input type="checkbox" name="field" value="{k}"{" checked" if k in ("name","phone","email","message") else ""}> {k}</label>' for k in ['name','phone','email','address','service','when','message']) + '''</fieldset><label for="cta">Button text</label><input id="cta" name="cta" value="Get my quote"></form>
<div class="card"><pre><code id="builder-out"></code></pre><button class="btn ghost" id="builder-copy" type="button">Copy HTML</button></div></div><p><a href="/signup/">Create a free endpoint for this form →</a></p></section>'''), ['builder.js'])
import tools_pages; tools_pages.register(page, W)
import growth_pages; growth_pages.register(page, W)
import builder_pages; builder_pages.register(page, W)
# programmatic SEO
TRADES = [('plumbers','Plumbers','burst pipes and no-hot-water calls','name, phone, address, "what\'s leaking?"'),('electricians','Electricians','outages and panel quotes','name, phone, address, service type'),('hvac','HVAC companies','no-heat and no-cooling emergencies','name, phone, system type, symptoms'),('roofers','Roofers','storm-damage inspections','name, phone, address, damage photos link'),('landscapers','Landscapers','seasonal quote requests','name, phone, yard size, service'),('painters','Painters','interior and exterior estimates','name, phone, rooms, timeline'),('cleaning-services','Cleaning services','recurring and move-out cleans','name, phone, home size, date'),('pest-control','Pest control','urgent infestations','name, phone, pest type, address'),('movers','Moving companies','date-sensitive moving quotes','name, phone, from, to, date'),('handymen','Handymen','small-job requests','name, phone, job list'),('pool-services','Pool services','opening, closing and repairs','name, phone, pool type, issue'),('garage-door','Garage door companies','stuck-door emergencies','name, phone, address, issue'),('solar-installers','Solar installers','site-survey requests','name, phone, address, monthly bill'),('flooring','Flooring installers','measure-and-quote visits','name, phone, rooms, material'),('fencing','Fence contractors','fence quotes','name, phone, length, material'),('locksmiths','Locksmiths','lockouts','name, phone, location, lock type'),('auto-detailing','Auto detailers','booking requests','name, phone, vehicle, package'),('tree-services','Tree services','storm clean-up and removals','name, phone, address, tree size'),('pressure-washing','Pressure washing','house and driveway washes','name, phone, surfaces, size'),('appliance-repair','Appliance repair','broken fridges and washers','name, phone, appliance, brand')]
idx=[]
for slug,name,urgent,fields in TRADES:
    idx.append(f'<li><a href="/for/{slug}/">{name}</a></li>')
    page(f'/for/{slug}/', f'Instant website lead alerts for {name.lower()} | Minuteform', f'Get every website quote request on your phone in seconds. Lead form backend for {name.lower()}: {urgent}. Free plan.',
      W(f'''<section style="border:0"><p class="eyebrow">For {name.lower()}</p><h1>{name}: hear about every web lead <span class="accent">while it's still hot</span>.</h1><p class="lead">Customers looking for {urgent} usually contact several firms. Minuteform pushes each form submission to your phone (or crew's Slack/Teams) the moment it arrives, so you can call back first.</p>
<div class="grid"><div class="card"><h3>Suggested fields</h3><p>{fields}. Keep it short: every extra field lowers completions.</p></div><div class="card"><h3>Who gets the alert</h3><p>Owner's phone via the free ntfy app, the office manager's Slack or Teams, or Zapier/Make to send SMS or email.</p></div><div class="card"><h3>What it costs</h3><p>Free for 1 form and 100 leads a month. Pro is $19/month for 20 forms.</p></div></div>
<pre><code>{SNIP}</code></pre><p class="row"><a class="btn" href="/signup/">Start free</a><a class="btn ghost" href="/tools/lead-response-calculator/">Calculate what slow replies cost</a></p></section>'''), [], {"@context":"https://schema.org","@type":"WebPage","name":f"Minuteform for {name}","about":SOFTWARE})
page('/for/', 'Lead alerts by trade | Minuteform', 'Minuteform set-up notes for 20 home-service trades.', W('<section style="border:0"><h1>By trade</h1><ul class="grid" style="list-style:none;padding:0">'+''.join(idx)+'</ul></section>'))
INTS = [('slack','Slack','Create an incoming webhook (Slack → Apps → Incoming Webhooks), copy the https://hooks.slack.com/… URL, and paste it into your form\'s notify list. Messages arrive in Slack format.'),('microsoft-teams','Microsoft Teams','In Teams, add a Workflows “Post to a channel when a webhook request is received” flow (or a legacy incoming webhook connector), copy its URL and paste it into the notify list.'),('discord','Discord','Server settings → Integrations → Webhooks → New webhook → Copy URL, then add it to the notify list.'),('google-chat','Google Chat','Space → Apps & integrations → Webhooks → Add, then paste the https://chat.googleapis.com/… URL.'),('ntfy','ntfy (phone push)','Install ntfy on iOS or Android, subscribe to a long random topic, and set the same topic on your form. Pushes arrive in seconds.'),('zapier','Zapier','Use “Webhooks by Zapier → Catch Hook”, paste the hook URL into the notify list, then route leads to email, SMS or your CRM.'),('make','Make','Add a “Custom webhook” trigger, paste its URL into the notify list, and build your scenario.'),('n8n','n8n','Add a Webhook node (POST), paste its production URL, and verify the X-Minuteform-Signature header with a Code node.'),]
ii=[]
for slug,name,how in INTS:
    ii.append(f'<li><a href="/integrations/{slug}/">{name}</a></li>')
    page(f'/integrations/{slug}/', f'Send website form leads to {name} instantly | Minuteform', f'How to get website form submissions in {name} within seconds using Minuteform. Free plan.', W(f'<section style="border:0"><p class="eyebrow">Integration</p><h1>Website leads to {name}</h1><ol class="lead"><li>Create a free Minuteform account and a form.</li><li>{how}</li><li>Press “Send test alert” in the dashboard to check it.</li></ol><p>Every request is signed (<a href="/docs/#webhooks">verify it</a>). <a class="btn" href="/signup/">Start free</a></p></section>'))
ii.extend(f'<li><a href="/integrations/{s}/">{n}</a></li>' for s,n in [('wordpress','WordPress'),('carrd','Carrd'),('framer','Framer'),('webflow','Webflow'),('squarespace','Squarespace')]); ii.append('<li><a href="/integrations/static-sites/">Hugo, Astro, 11ty and Jekyll components</a></li>'); ii.append('<li><a href="/mcp/">MCP server (Claude, Cursor, VS Code)</a></li>')
page('/integrations/', 'Integrations | Minuteform', 'Where Minuteform can send your leads.', W('<section style="border:0"><h1>Integrations</h1><ul class="grid" style="list-style:none;padding:0">'+''.join(ii)+'</ul></section>'))
# ---- write ----
if OUT.exists(): shutil.rmtree(OUT)
shutil.copytree(SRC, OUT)
(OUT/'js'/'thanks.js').write_text("const m=new URLSearchParams(location.search).get('m');if(m)document.getElementById('m').textContent=m;\n")
for path,(t,d,b,s,sc) in pages.items():
    p = OUT / path.strip('/') / 'index.html' if path != '/' else OUT/'index.html'
    p.parent.mkdir(parents=True, exist_ok=True); p.write_text(render(path,t,d,b,s,sc))
(OUT/'404.html').write_text(render('/404','Not found — Minuteform','Page not found',W('<section style="border:0"><h1>Page not found</h1><p><a href="/">Home</a></p></section>'),[],None))
skip={'/app/','/welcome/','/thanks/'}
# Package WordPress plugin zip deterministically into public/downloads/minuteform-lead-alerts.zip
WP_SRC = ROOT / 'wordpress-plugin' / 'minuteform-lead-alerts'
if WP_SRC.is_dir():
    (OUT / 'downloads').mkdir(parents=True, exist_ok=True)
    wp_zip = OUT / 'downloads' / 'minuteform-lead-alerts.zip'
    with zipfile.ZipFile(wp_zip, 'w', compression=zipfile.ZIP_DEFLATED) as zf:
        for f in sorted(WP_SRC.rglob('*')):
            if f.is_file():
                arc = 'minuteform-lead-alerts/' + f.relative_to(WP_SRC).as_posix()
                zi = zipfile.ZipInfo(arc, date_time=(2026, 12, 18, 0, 0, 0))
                zi.compress_type = zipfile.ZIP_DEFLATED
                zi.external_attr = 0o644 << 16
                zf.writestr(zi, f.read_bytes())
(OUT/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join(f'<url><loc>{SITE}{p}</loc><lastmod>{TODAY}</lastmod></url>' for p in pages if p not in skip)+'</urlset>\n')
(OUT/'robots.txt').write_text(f'User-agent: *\nDisallow: /app/\nDisallow: /welcome/\nDisallow: /api/\nSitemap: {SITE}/sitemap.xml\n')
(OUT/'.well-known').mkdir(exist_ok=True)
(OUT/'.well-known'/'security.txt').write_text(f'Contact: mailto:{SUPPORT}\nExpires: 2027-12-01T00:00:00Z\nPreferred-Languages: en\nCanonical: {SITE}/.well-known/security.txt\nPolicy: {SITE}/security/\n')
(OUT/'llms.txt').write_text(f'# Minuteform\n> Form backend that pushes website leads to phone (ntfy), Slack, Teams, Discord, Google Chat or signed webhooks in seconds. Free plan; Pro $19/mo; Agency $59/mo; Enterprise by arrangement (invoice via Stripe, reviewed DPA).\n\n- [WordPress plugin (white-label)]({SITE}/wordpress/): free zip download at {SITE}/downloads/minuteform-lead-alerts.zip\n- [Fix Contact Form 7 not sending emails]({SITE}/fix-cf7-not-sending-emails/)\n- [WPForms & Gravity Forms to Slack/phone without Zapier]({SITE}/wpforms-slack-sms-without-zapier/)\n- [Agency white-label WordPress form alerts]({SITE}/agency-white-label-forms/)\n- [Docs]({SITE}/docs/)\n- [MCP server]({SITE}/mcp/): create forms and read submissions from Claude, Cursor or VS Code (https://github.com/vedetile-code/minuteform-mcp)\n- [Static-site components]({SITE}/integrations/static-sites/): Hugo, Astro, 11ty, Jekyll\n- [Website form checker]({SITE}/tools/form-check/): reads a public page and reports where each form posts, mailto-only forms and spam protection\n- [Form migration tool]({SITE}/tools/migrate/)\n- [Free hands-on migration, first 20 teams]({SITE}/migrate-free/)\n- [Builder guides]({SITE}/integrations/carrd/): [Carrd]({SITE}/integrations/carrd/), [Framer]({SITE}/integrations/framer/), [Webflow]({SITE}/integrations/webflow/), [Squarespace]({SITE}/integrations/squarespace/), [WordPress]({SITE}/integrations/wordpress/)\n- [OpenAPI]({SITE}/openapi.json)\n- [Pricing]({SITE}/pricing/)\n- [Enterprise]({SITE}/enterprise/)\n- [Security]({SITE}/security/)\n- [Privacy]({SITE}/privacy/)\n- [Terms]({SITE}/terms/)\n- [DPA template]({SITE}/dpa/)\n- [Status]({SITE}/status/)\n- [Source](https://github.com/vedetile-code/minuteform)\n')
(OUT/'favicon.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0E0D0B"/><path d="M36 6 14 38h14l-4 20 24-34H34z" fill="#FF7433"/></svg>')
(OUT/'_headers').write_text("/*\n  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; form-action 'self' https://buy.stripe.com https://checkout.stripe.com; frame-ancestors 'none'; base-uri 'none'\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Strict-Transport-Security: max-age=31536000; includeSubDomains\n  X-Frame-Options: DENY\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n/fonts/*\n  Cache-Control: public, max-age=31536000, immutable\n")
print(len(pages), 'pages')
