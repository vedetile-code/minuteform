=== Minuteform Lead Alerts ===
Contributors: minuteform
Tags: contact form, lead alerts, slack, webhook, white label
Requires at least: 5.8
Tested up to: 6.7
Requires PHP: 7.4
Stable tag: 1.0.1
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Forward WordPress form submissions to Slack, Microsoft Teams, Discord, Google Chat, phone push (ntfy), or webhooks in seconds, with Agency White-Label Mode.

== Description ==

Minuteform Lead Alerts connects your WordPress forms to instant lead alerts without replacing your existing form builder. Submissions are forwarded to a Minuteform form endpoint (an external service, see "External services" below), which stores them and sends alerts to the destinations you configure in your Minuteform account.

**Supported form plugins (automatic non-blocking forwarding):**

* Contact Form 7 (`wpcf7_mail_sent`)
* WPForms (`wpforms_process_complete`)
* Gravity Forms (`gform_after_submission`)
* Ninja Forms (`ninja_forms_after_submission`)
* Elementor Pro Forms (`elementor_pro/forms/new_record`)

**Built-in `[minuteform]` shortcode:**

Need a lightweight contact form with no extra form plugin? Drop `[minuteform]` on any page or post. Includes accessible labels, honeypot spam protection (`_gotcha`), and customizable button text. The shortcode form posts directly from the visitor's browser to your configured Minuteform endpoint.

**Agency White-Label Mode:**

Hide "Minuteform" branding in WP Admin, the settings header, and the Plugins list row. Configure in Settings or lock via `wp-config.php` constants so clients only see your agency's brand:

    define( 'MINUTEFORM_WHITELABEL', true );
    define( 'MINUTEFORM_BRAND_NAME', 'Acme Digital Lead Alerts' );
    define( 'MINUTEFORM_MENU_LABEL', 'Lead Alerts' );
    define( 'MINUTEFORM_SUPPORT_URL', 'https://acmedigital.example/support' );
    define( 'MINUTEFORM_SUPPORT_EMAIL', 'support@acmedigital.example' );

= External services =

This plugin connects to Minuteform (https://minuteform.pages.dev), a form backend service operated by Timothy Webb. It is required for the plugin to deliver lead alerts. Nothing is sent until a site administrator saves a Minuteform form endpoint URL in Settings.

* When a visitor submits a supported form plugin (Contact Form 7, WPForms, Gravity Forms, Ninja Forms, or Elementor Pro Forms) and auto-forwarding is enabled, the plugin sends the submitted field values (for example name, email, phone and message), the form name, a source label, and the site URL to the configured endpoint.
* When a visitor submits the built-in `[minuteform]` shortcode form, the visitor's browser posts the form fields directly to the configured endpoint.
* When an administrator clicks "Send test lead", the plugin sends a sample payload and the site name to the endpoint.

Data sent to Minuteform is handled under the Minuteform [Terms of Service](https://minuteform.pages.dev/terms/) and [Privacy Policy](https://minuteform.pages.dev/privacy/).

= Privacy =

The plugin does not track users, set cookies, or load remote scripts or assets. It stores its settings (endpoint URL, optional shared secret, and white-label options) in the WordPress options table and removes them when the plugin is uninstalled. Form submissions forwarded to Minuteform may contain personal data entered by visitors; site owners should disclose this in their own privacy policy.

== Installation ==

1. Install from Plugins > Add New by searching for "Minuteform Lead Alerts", or upload `minuteform-lead-alerts.zip` (also available from https://minuteform.pages.dev/wordpress/) via Plugins > Add New > Upload Plugin. Click **Install Now**, then **Activate**.
2. Create a free form endpoint at https://minuteform.pages.dev/signup/ and copy its URL.
3. Go to **Settings > Minuteform** (or your white-label menu label).
4. Paste your Minuteform form endpoint URL, click **Save Settings**, and click **Send test lead**.

== Frequently Asked Questions ==

= Does forwarding slow down or break visitor form submissions? =
No. Live form forwarding uses non-blocking `wp_remote_post()` with a 3-second timeout, so visitor submissions complete normally even if a network request is slow.

= Can I hide Minuteform branding on client sites? =
Yes. Enable Agency White-Label Mode in Settings, or define `MINUTEFORM_WHITELABEL` as `true` in `wp-config.php` to lock it so clients cannot see or toggle the branding settings.

= Does this plugin require any external PHP libraries? =
No. It is zero-dependency and uses only WordPress core APIs.

= Does this plugin need a Minuteform account? =
Yes. Alerts are delivered by the Minuteform service, so you need a free Minuteform form endpoint. The endpoint URL is saved in Settings.

= Does the plugin send any data before I configure it? =
No. Nothing is sent until an endpoint URL is saved.

== Changelog ==

= 1.0.1 =
* Changed the license to GPLv2 or later for WordPress.org compatibility.
* Added "External services" and "Privacy" sections to the readme.
* Added a license.txt file with the GPLv2 text.
* Moved the shortcode form's inline CSS into an enqueued stylesheet (minuteform-lead-alerts.css).
* No functional changes.

= 1.0.0 =
* Initial release: automatic forwarding for Contact Form 7, WPForms, Gravity Forms, Ninja Forms, and Elementor Pro Forms.
* Added `[minuteform]` accessible contact form shortcode with honeypot protection.
* Added Agency White-Label Mode (WP Admin settings + `wp-config.php` constant lock).

== Upgrade Notice ==

= 1.0.1 =
License and readme updates for the WordPress.org directory. No functional changes.
