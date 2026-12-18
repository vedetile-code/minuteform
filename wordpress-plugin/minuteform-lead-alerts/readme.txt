=== Minuteform Lead Alerts ===
Contributors: minuteform
Tags: contact form, lead alerts, slack, webhook, white label
Requires at least: 5.8
Tested up to: 6.7
Requires PHP: 7.4
Stable tag: 1.0.0
License: MIT
License URI: https://opensource.org/licenses/MIT

Forward WordPress form submissions to Slack, Microsoft Teams, Discord, Google Chat, phone push (ntfy), or webhooks in seconds -- with Agency White-Label Mode.

== Description ==

Minuteform Lead Alerts connects your WordPress forms to instant lead alerts without replacing your existing form builder.

**Supported form plugins (automatic non-blocking forwarding):**

* Contact Form 7 (`wpcf7_mail_sent`)
* WPForms (`wpforms_process_complete`)
* Gravity Forms (`gform_after_submission`)
* Ninja Forms (`ninja_forms_after_submission`)
* Elementor Pro Forms (`elementor_pro/forms/new_record`)

**Built-in `[minuteform]` shortcode:**

Need a lightweight contact form with no extra form plugin? Drop `[minuteform]` on any page or post. Includes accessible labels, honeypot spam protection (`_gotcha`), and customizable button text.

**Agency White-Label Mode:**

Hide "Minuteform" branding in WP Admin, the settings header, and the Plugins list row. Configure in Settings or lock via `wp-config.php` constants so clients only see your agency's brand:

    define( 'MINUTEFORM_WHITELABEL', true );
    define( 'MINUTEFORM_BRAND_NAME', 'Acme Digital Lead Alerts' );
    define( 'MINUTEFORM_MENU_LABEL', 'Lead Alerts' );
    define( 'MINUTEFORM_SUPPORT_URL', 'https://acmedigital.example/support' );
    define( 'MINUTEFORM_SUPPORT_EMAIL', 'support@acmedigital.example' );

== Installation ==

1. Download `minuteform-lead-alerts.zip` from https://minuteform.pages.dev/wordpress/
2. In WordPress, go to **Plugins > Add New > Upload Plugin**, choose the zip file, and click **Install Now**, then **Activate**.
3. Go to **Settings > Minuteform** (or your white-label menu label).
4. Paste your Minuteform form endpoint URL, click **Save Settings**, and click **Send test lead**.

== Frequently Asked Questions ==

= Does forwarding slow down or break visitor form submissions? =
No. Live form forwarding uses non-blocking `wp_remote_post()` with a 3-second timeout, so visitor submissions complete normally even if a network request is slow.

= Can I hide Minuteform branding on client sites? =
Yes. Enable Agency White-Label Mode in Settings, or define `MINUTEFORM_WHITELABEL` as `true` in `wp-config.php` to lock it so clients cannot see or toggle the branding settings.

= Does this plugin require any external PHP libraries? =
No. It is zero-dependency and uses only WordPress core APIs.

== Changelog ==

= 1.0.0 =
* Initial release: automatic forwarding for Contact Form 7, WPForms, Gravity Forms, Ninja Forms, and Elementor Pro Forms.
* Added `[minuteform]` accessible contact form shortcode with honeypot protection.
* Added Agency White-Label Mode (WP Admin settings + `wp-config.php` constant lock).
* Added one-click "Send test lead" button in Settings.
