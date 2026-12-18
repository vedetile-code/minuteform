"""5 Dec 2026 (round 5): website-builder integration pages: Carrd, Framer, Webflow, Squarespace. register(page, W).
Platform facts were read from each vendor's own help pages on 5 Dec 2026 (linked on every page); request shapes were
tested live against production with /workspace/pivot/round5/builder_test.sh."""
import html as H
from tools_pages import CTA
E = H.escape
TESTED = '5 Dec 2026'
HTML_FORM = '''<form action="https://minuteform.pages.dev/f/YOUR_FORM_ID" method="POST">
  <label>Name <input name="name" autocomplete="name" required></label>
  <label>Email <input name="email" type="email" autocomplete="email" required></label>
  <label>Message <textarea name="message" rows="5" required></textarea></label>
  <div style="position:absolute;left:-9999px" aria-hidden="true"><input name="_gotcha" tabindex="-1" autocomplete="off"></div>
  <button type="submit">Send</button>
</form>'''
LIMITS = '''<h2>Honest limits</h2><ul>
<li><strong>Alerts, not email.</strong> Minuteform pushes each submission to Slack, Microsoft Teams, Discord, Google Chat, phone push (ntfy) or a signed webhook. It does not send email notifications yet, so if you need submissions in your inbox, that is a real gap today.</li>
<li><strong>No file uploads</strong> and <strong>no CAPTCHA verification</strong>. Spam control is a hidden honeypot field plus rate limits.</li>
<li><strong>Free plan:</strong> 1 form, 100 submissions a month, no card (<a href="/pricing/">pricing</a>). Pro is $19/mo and Agency $59/mo.</li></ul>'''
def migrate_box(name):
    return f'<p class="notice small">Already collecting leads with Formspree, Netlify Forms, Getform or Basin on a {name} site? The first 20 teams get a <a href="/migrate-free/">free hands-on migration</a>, and the <a href="/tools/migrate/">migration tool</a> is free for everyone.</p>'
def tested(rows):
    body = ''.join(f'<tr><td>{a}</td><td>{b}</td></tr>' for a, b in rows)
    return f'<h2>What we tested</h2><p>On {TESTED} we sent the same kind of request each builder sends to a live Minuteform form (a throwaway account, deleted afterwards) and checked what came back and what was stored. We have not opened the builders\' own editors, so follow the vendor\'s own help page for the exact clicks, which can change.</p><table><thead><tr><th>Request</th><th>Result</th></tr></thead><tbody>{body}</tbody></table>'
def src(links):
    return '<p class="small muted">Platform details come from: ' + ' · '.join(f'<a href="{u}" rel="noopener">{E(t)}</a>' for t, u in links) + '. Vendors change plans and menus, so check them before you rely on this.</p>'
RELATED = '<p class="small">Other builders: <a href="/integrations/wordpress/">WordPress</a> · <a href="/integrations/carrd/">Carrd</a> · <a href="/integrations/framer/">Framer</a> · <a href="/integrations/webflow/">Webflow</a> · <a href="/integrations/squarespace/">Squarespace</a> · <a href="/integrations/static-sites/">Hugo, Astro, 11ty, Jekyll</a></p>'

def register(page, W):
    # ---------- Carrd
    page('/integrations/carrd/', 'Carrd contact form to Slack, Teams or your phone (custom URL form) | Minuteform',
         'How to send a Carrd form to Minuteform: the Pro Plus custom URL form, or an Embed with plain HTML on Pro Standard. Honest plan requirements and a tested snippet.',
         W(f'''<section style="border:0"><p class="eyebrow">Integration · Carrd</p><h1>Carrd form to Minuteform</h1>
<p class="lead">Carrd's built-in contact form emails you from Carrd. If you want leads pushed to your phone, Slack or Teams instead, point the form at a Minuteform endpoint. How you do it depends on your Carrd plan.</p>
<div class="notice"><strong>Plan requirement, plainly:</strong> a Carrd <em>custom form that sends to a URL</em> needs <strong>Pro Plus</strong>. On <strong>Pro Standard</strong> you can paste the plain HTML form below into an Embed element. The free plan has no forms and no embeds, so it can't do either.</div>
<p>First, create a free form on the <a href="/signup/">signup page</a> and copy its endpoint (it looks like <code>https://minuteform.pages.dev/f/YOUR_FORM_ID</code>). In the form's settings in Minuteform, set a redirect URL (a thank-you page on your Carrd site) so visitors don't land on Minuteform's default thank-you page.</p>
<h2>Option A: Pro Plus, custom URL form</h2><ol>
<li>In the Carrd editor click <em>Add Element</em>, then <em>Form</em>. Set <em>Type</em> to <em>Custom</em>, then <em>Send to</em> to <em>URL</em>.</li>
<li>Enter your Minuteform endpoint as the URL and set <em>Method</em> to <strong>POST</strong>.</li>
<li>Under <em>Fields</em>, add Name (Text), Email (Email) and Message (Text Area). For each one set the <em>Submitted ID</em> to <code>name</code>, <code>email</code> and <code>message</code>. Minuteform stores whatever field names you send.</li>
<li>Publish and send yourself a test message from the live page.</li></ol>
<p class="small">AJAX also works: choose Method <em>AJAX</em> and Format <em>JSON</em>. Minuteform answers with a 2xx JSON response, which is what Carrd treats as success. Keep Carrd's own spam protection switched on for the form, because a Carrd custom form can't add a hidden honeypot field (its Hidden field only holds a predefined value).</p>
<h2>Option B: Pro Standard, Embed element</h2><ol>
<li><em>Add Element</em>, then <em>Embed</em>. Set <em>Type</em> to <em>Code</em> and <em>Style</em> to <em>Inline</em>.</li>
<li>Paste this and replace <code>YOUR_FORM_ID</code>:</li></ol>
<pre><code>{E(HTML_FORM)}</code></pre>
<p class="small">The embed posts as a normal HTML form and the visitor is redirected to the URL you set in Minuteform. Style it with the CSS box in the Embed element.</p>
{tested([('Form-encoded POST with name, email, message (Carrd Method = POST)', '303 redirect to the form\'s redirect URL; submission stored'), ('AJAX with JSON body from a Carrd origin, plus the browser preflight', 'preflight 204 with CORS headers, then 200 {"ok":true}; submission stored'), ('Form-encoded POST with the hidden _gotcha field filled in', 'looks like success, but nothing is stored')])}
{LIMITS}{migrate_box('Carrd')}
{src([('Carrd: Setting up a Custom URL Form', 'https://carrd.com/docs/forms/setting-up-a-custom-url-form'), ('Carrd: Pro plans', 'https://carrd.com/docs/pro/plans')])}
{RELATED}{CTA}</section>'''))
    # ---------- Framer
    page('/integrations/framer/', 'Framer form submissions to a webhook, Slack or your phone | Minuteform',
         'Send Framer form submissions to Minuteform with the form\'s Webhook destination. Framer posts JSON and needs a 2xx response, which Minuteform returns. Tested steps and limits.',
         W(f'''<section style="border:0"><p class="eyebrow">Integration · Framer</p><h1>Framer form submissions to Minuteform</h1>
<p class="lead">Framer's native form can send submissions to email, Google Sheets or a webhook. Point the webhook at a Minuteform endpoint and each submission is stored and pushed to your phone, Slack or Teams within seconds.</p>
<p>Create a free form on the <a href="/signup/">signup page</a> and copy its endpoint (<code>https://minuteform.pages.dev/f/YOUR_FORM_ID</code>).</p>
<h2>Steps</h2><ol>
<li>In Framer, add a Form from the <em>Insert</em> menu and give every input a clear name: <code>name</code>, <code>email</code>, <code>message</code>. Framer uses the input names as the JSON keys.</li>
<li>Select the form on the canvas. In the right sidebar click <em>Add…</em> next to <em>Send To</em> and choose <em>Webhook</em>.</li>
<li>Paste your Minuteform endpoint. It must start with <code>https://</code>.</li>
<li>Leave the webhook secret empty. Framer's optional signature secret is for receivers that verify Framer's <code>Framer-Signature</code> header, and Minuteform doesn't check it.</li>
<li>Publish and submit a test entry from the live site, then check Minuteform's dashboard or your alert.</li></ol>
<h2>How it fits together</h2><ul>
<li>Framer sends the answers as JSON in an HTTP POST and expects a <strong>2xx</strong> response. It does not follow redirects, and it retries up to 5 times if it doesn't get a 2xx. Minuteform answers a JSON POST with <code>200 {{"ok":true}}</code>, so this works as is.</li>
<li>Framer calls from its servers, so don't set an allowed-origins list on this Minuteform form: there is no browser <code>Origin</code> header to match.</li>
<li>Framer's help pages list built-in spam protection and rate limiting for its native forms. Minuteform adds its own rate limits on top.</li></ul>
{tested([('JSON POST from a server (no Origin) with Framer\'s signature headers, fields name, email, message', '200 {"ok":true}; submission stored'), ('Same request with a filled-in _gotcha key', 'accepted but not stored')])}
{LIMITS}{migrate_box('Framer')}
{src([('Framer: Connect forms to a webhook', 'https://www.framer.com/help/articles/framer-form-webhook-setup/'), ('Framer: Adding a contact form', 'https://www.framer.com/help/articles/how-can-i-add-a-contact-form-to-my-framer-website/')])}
{RELATED}{CTA}</section>'''))
    # ---------- Webflow
    page('/integrations/webflow/', 'Webflow form custom action: send submissions to Minuteform | Minuteform',
         'Point a Webflow Form block at Minuteform with the Custom action setting. What it replaces (Webflow storage and email), what you keep, and a tested setup.',
         W(f'''<section style="border:0"><p class="eyebrow">Integration · Webflow</p><h1>Webflow form to Minuteform</h1>
<p class="lead">A Webflow Form block can send its submissions to your own URL instead of Webflow. Set the Custom action to a Minuteform endpoint and each lead is stored and pushed to your phone, Slack or Teams.</p>
<div class="notice"><strong>The trade-off, plainly:</strong> per Webflow's help center, a Custom action sends submissions straight to the URL and bypasses Webflow's own form handling. They are not stored in Webflow and Webflow's email notifications don't fire for that form. A Custom action also can't be combined with the Webflow or Email destinations. If you want the data in both places, use a connected app instead.</div>
<p>Create a free form on the <a href="/signup/">signup page</a> and copy its endpoint (<code>https://minuteform.pages.dev/f/YOUR_FORM_ID</code>).</p>
<h2>Steps</h2><ol>
<li>Select your Form block on the canvas or in the Navigator and open the <em>Settings</em> panel.</li>
<li>If <em>Webflow</em> or <em>Email notifications</em> are listed under <em>Send to</em>, remove them (they can't be used with a Custom action).</li>
<li>Click the add icon next to <em>Send to</em>, choose <em>Custom action</em>, paste your Minuteform endpoint, choose <strong>POST</strong>, and save.</li>
<li>Give every field a <em>Name</em> (<code>name</code>, <code>email</code>, <code>message</code>). Minuteform stores whatever names you send.</li>
<li>In Minuteform, set the form's redirect URL to a thank-you page on your site. Webflow's own redirect and success-message settings don't apply once the browser posts straight to another site.</li>
<li>Publish and send a test from the live site.</li></ol>
<h2>Optional: a honeypot</h2>
<p>We couldn't find a honeypot setting for the Form block in Webflow's help pages. If you want the spam trap, add a text field named <code>_gotcha</code> and hide that field with custom CSS (and set its tab index to -1). Minuteform drops submissions where it is filled in. Or paste this plain HTML form into an Embed element (check what custom code your Webflow plan allows):</p>
<pre><code>{E(HTML_FORM)}</code></pre>
{tested([('Form-encoded POST with name, email, message and an empty _gotcha, from a webflow.io origin', '303 redirect to the form\'s redirect URL; submission stored'), ('Same POST with _gotcha filled in', 'looks like success, but nothing is stored')])}
{LIMITS}{migrate_box('Webflow')}
{src([('Webflow: How do I add forms in Webflow?', 'https://help.webflow.com/hc/en-us/articles/33961347548563-How-do-I-add-forms-in-Webflow'), ('Webflow: Collect form submissions on exported sites', 'https://help.webflow.com/hc/en-us/articles/33961341546899-Collect-form-submissions-on-exported-sites')])}
{RELATED}{CTA}</section>'''))
    # ---------- Squarespace
    page('/integrations/squarespace/', 'Squarespace contact form with a custom action (Code Block) | Minuteform',
         'Squarespace\'s Form block has no setting for an outside action URL. Use a Code Block with a plain HTML form to post to Minuteform. Plan notes and a tested snippet.',
         W(f'''<section style="border:0"><p class="eyebrow">Integration · Squarespace</p><h1>Squarespace form to Minuteform</h1>
<p class="lead">Squarespace's Form block sends submissions to the destinations Squarespace offers. To send leads to Minuteform instead, add a plain HTML form in a Code Block.</p>
<div class="notice"><strong>Plan notes, plainly:</strong> Squarespace's help center says JavaScript and iframes in a Code Block need the Core, Plus or Advanced plan. The form below uses neither, only plain HTML. If your plan's Code Block doesn't render it, tell us and we'll help.</div>
<p>Create a free form on the <a href="/signup/">signup page</a> and copy its form ID. In the form's settings in Minuteform, set a redirect URL (a thank-you page on your Squarespace site).</p>
<h2>Steps</h2><ol>
<li>Edit the page, hover over the section, click <em>Add block</em> and choose <em>Code</em>.</li>
<li>Click the pencil icon, set <em>Mode</em> to <em>HTML</em> and switch <em>Display Source</em> <strong>off</strong>. With it on, Squarespace shows the code as text.</li>
<li>Paste the form below and replace <code>YOUR_FORM_ID</code>.</li>
<li>Save, publish and send yourself a test message.</li></ol>
<pre><code>{E(HTML_FORM)}</code></pre>
<p class="small">Your template's CSS will style the inputs. The honeypot field is positioned off-screen so people never see it.</p>
{tested([('Form-encoded POST with name, email, message and an empty _gotcha, from a squarespace.com origin', '303 redirect to the form\'s redirect URL; submission stored'), ('Same POST with _gotcha filled in', 'looks like success, but nothing is stored')])}
{LIMITS}{migrate_box('Squarespace')}
{src([('Squarespace: Add custom code with code blocks', 'https://support.squarespace.com/hc/en-us/articles/206543167-Add-custom-code-to-a-page-with-code-blocks')])}
{RELATED}{CTA}</section>'''))
    # ---------- WordPress (round 8, 7 Dec 2026)
    page('/integrations/wordpress/', 'WordPress contact form to Slack, Teams or your phone (Custom HTML block, no plugin) | Minuteform',
         'Send a WordPress contact form to Minuteform with the core Custom HTML block: no form plugin. Who can use it (the unfiltered_html capability), a tested snippet and honest limits.',
         W(f'''<section style="border:0"><p class="eyebrow">Integration · WordPress</p><h1>WordPress contact form to Minuteform, no plugin</h1>
<p class="lead">WordPress's core Custom HTML block can hold a plain HTML form. Point that form at a Minuteform endpoint and each submission is stored and pushed to your phone, Slack or Teams within seconds, without installing a form plugin.</p>
<div class="notice"><strong>Using Contact Form 7, WPForms, Gravity Forms, Ninja Forms, or Elementor Pro?</strong> <a href="/wordpress/">Download our free white-label WordPress plugin</a> to auto-forward submissions from existing forms and hide Minuteform branding in WP Admin.</div>
<div class="notice"><strong>Who can do this, plainly:</strong> WordPress only keeps form fields in a Custom HTML block for users with the <code>unfiltered_html</code> capability. On a normal single-site install, Administrators and Editors have it. If you lack it (for example as a Contributor), WordPress runs the block through <code>wp_kses()</code> when you save, which strips disallowed tags. On a Multisite network only Super Admins have <code>unfiltered_html</code>.</div>
<p>First, create a free form on the <a href="/signup/">signup page</a> and copy its form ID. In the form's settings in Minuteform, set a redirect URL (a thank-you page on your WordPress site) so visitors come back to you after sending.</p>
<h2>Steps (block editor)</h2><ol>
<li>Edit the page that should hold the form. Click the block inserter, or type <code>/html</code> in a new paragraph and press Enter, to add a <em>Custom HTML</em> block.</li>
<li>Click <em>Edit HTML</em>, paste the form below and replace <code>YOUR_FORM_ID</code>. Press <em>Update</em>.</li>
<li>Save or publish the page, open the live page and send yourself a test message.</li></ol>
<pre><code>{E(HTML_FORM)}</code></pre>
<p class="small">Your theme's CSS styles the inputs. The honeypot field sits off-screen so people never see it; bots that fill it get a normal-looking response and nothing is stored.</p>
<h2>What we tested</h2><p>On 7 Dec 2026 we sent the request this form sends to a live Minuteform form (a throwaway account, deleted afterwards). We did not open a WordPress editor for this test, so follow WordPress's own help page for the exact clicks, which can change between versions.</p><table><thead><tr><th>Request</th><th>Result</th></tr></thead><tbody><tr><td>Form-encoded POST with name, email, message and an empty _gotcha, from a WordPress site origin</td><td>303 redirect to the form's redirect URL; submission stored</td></tr><tr><td>Same POST with _gotcha filled in</td><td>looks like success (303), but nothing is stored</td></tr></tbody></table>
<h2>Already using a form plugin?</h2><p>Keep it if it emails you reliably. Minuteform is for when you want each lead pushed to a phone or a team chat as it arrives. Not sure where your current form sends? Paste your page into the free <a href="/tools/form-check/?src=integrations">form checker</a>; it only reads the page.</p>
{LIMITS}{migrate_box('WordPress')}
{src([('WordPress: Custom HTML block', 'https://wordpress.org/documentation/article/custom-html/'), ('WordPress: Roles and Capabilities (unfiltered_html)', 'https://wordpress.org/documentation/article/roles-and-capabilities/')])}
{RELATED}{CTA}</section>'''))
