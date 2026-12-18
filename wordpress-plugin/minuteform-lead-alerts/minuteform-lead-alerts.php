<?php
/**
 * Plugin Name: Minuteform Lead Alerts
 * Plugin URI: https://minuteform.pages.dev/wordpress/
 * Description: Forward WordPress form submissions to Slack, Microsoft Teams, Discord, Google Chat, phone push (ntfy), or webhooks in seconds. Includes Agency White-Label Mode and the [minuteform] shortcode.
 * Version: 1.0.0
 * Requires at least: 5.8
 * Requires PHP: 7.4
 * Author: Minuteform
 * Author URI: https://minuteform.pages.dev/
 * License: MIT
 * License URI: https://opensource.org/licenses/MIT
 * Text Domain: minuteform-lead-alerts
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'MINUTEFORM_LEAD_ALERTS_VERSION', '1.0.0' );
define( 'MINUTEFORM_LEAD_ALERTS_OPTION', 'minuteform_lead_alerts_options' );
define( 'MINUTEFORM_LEAD_ALERTS_BASENAME', plugin_basename( __FILE__ ) );

if ( ! class_exists( 'Minuteform_Lead_Alerts' ) ) {
	final class Minuteform_Lead_Alerts {

		/** @var self|null */
		private static $instance = null;

		/** @return self */
		public static function instance() {
			if ( null === self::$instance ) {
				self::$instance = new self();
			}
			return self::$instance;
		}

		private function __construct() {
			add_action( 'admin_menu', array( $this, 'register_admin_menu' ) );
			add_action( 'admin_init', array( $this, 'register_settings' ) );
			add_action( 'admin_post_minuteform_send_test_lead', array( $this, 'handle_send_test_lead' ) );
			add_filter( 'all_plugins', array( $this, 'filter_plugin_list_whitelabel' ) );
			add_filter( 'plugin_action_links_' . MINUTEFORM_LEAD_ALERTS_BASENAME, array( $this, 'add_settings_link' ) );

			add_shortcode( 'minuteform', array( $this, 'render_shortcode' ) );

			$options = $this->get_options();
			if ( ! empty( $options['auto_forward'] ) && ! empty( $options['endpoint_url'] ) ) {
				// Contact Form 7
				add_action( 'wpcf7_mail_sent', array( $this, 'handle_cf7' ), 10, 1 );
				// WPForms
				add_action( 'wpforms_process_complete', array( $this, 'handle_wpforms' ), 10, 4 );
				// Gravity Forms
				add_action( 'gform_after_submission', array( $this, 'handle_gravity_forms' ), 10, 2 );
				// Ninja Forms
				add_action( 'ninja_forms_after_submission', array( $this, 'handle_ninja_forms' ), 10, 1 );
				// Elementor Pro Forms
				add_action( 'elementor_pro/forms/new_record', array( $this, 'handle_elementor' ), 10, 2 );
			}
		}

		/**
		 * Return plugin options merged with defaults.
		 *
		 * @return array<string, mixed>
		 */
		public function get_options() {
			$defaults = array(
				'endpoint_url'       => '',
				'webhook_secret'     => '',
				'auto_forward'       => 1,
				'whitelabel_enabled' => 0,
				'brand_name'         => '',
				'menu_label'         => '',
				'support_url'        => '',
				'support_email'      => '',
			);
			$saved = get_option( MINUTEFORM_LEAD_ALERTS_OPTION, array() );
			if ( ! is_array( $saved ) ) {
				$saved = array();
			}
			return wp_parse_args( $saved, $defaults );
		}

		/**
		 * Check whether white-label mode is locked via wp-config.php constant.
		 *
		 * @return bool
		 */
		public function is_whitelabel_locked() {
			return defined( 'MINUTEFORM_WHITELABEL' ) && true === MINUTEFORM_WHITELABEL;
		}

		/**
		 * Resolve effective white-label configuration (wp-config.php constants override DB options).
		 *
		 * @return array<string, mixed>
		 */
		public function get_whitelabel_config() {
			$options = $this->get_options();
			$locked  = $this->is_whitelabel_locked();
			$enabled = $locked || ! empty( $options['whitelabel_enabled'] );

			$brand_name = $enabled ? 'Lead Alerts' : 'Minuteform Lead Alerts';
			if ( defined( 'MINUTEFORM_BRAND_NAME' ) && is_string( MINUTEFORM_BRAND_NAME ) && '' !== trim( MINUTEFORM_BRAND_NAME ) ) {
				$brand_name = sanitize_text_field( MINUTEFORM_BRAND_NAME );
			} elseif ( $enabled && ! empty( $options['brand_name'] ) ) {
				$brand_name = sanitize_text_field( $options['brand_name'] );
			}

			$menu_label = $enabled ? 'Lead Alerts' : 'Minuteform';
			if ( defined( 'MINUTEFORM_MENU_LABEL' ) && is_string( MINUTEFORM_MENU_LABEL ) && '' !== trim( MINUTEFORM_MENU_LABEL ) ) {
				$menu_label = sanitize_text_field( MINUTEFORM_MENU_LABEL );
			} elseif ( $enabled && ! empty( $options['menu_label'] ) ) {
				$menu_label = sanitize_text_field( $options['menu_label'] );
			}

			$support_url = $enabled ? '' : 'https://minuteform.pages.dev/wordpress/';
			if ( defined( 'MINUTEFORM_SUPPORT_URL' ) && is_string( MINUTEFORM_SUPPORT_URL ) && '' !== trim( MINUTEFORM_SUPPORT_URL ) ) {
				$support_url = esc_url_raw( MINUTEFORM_SUPPORT_URL );
			} elseif ( $enabled && ! empty( $options['support_url'] ) ) {
				$support_url = esc_url_raw( $options['support_url'] );
			}

			$support_email = $enabled ? '' : 'timwvedco+minuteform@gmail.com';
			if ( defined( 'MINUTEFORM_SUPPORT_EMAIL' ) && is_string( MINUTEFORM_SUPPORT_EMAIL ) && '' !== trim( MINUTEFORM_SUPPORT_EMAIL ) ) {
				$support_email = sanitize_email( MINUTEFORM_SUPPORT_EMAIL );
			} elseif ( $enabled && ! empty( $options['support_email'] ) ) {
				$support_email = sanitize_email( $options['support_email'] );
			}

			return array(
				'enabled'       => $enabled,
				'locked'        => $locked,
				'brand_name'    => $brand_name,
				'menu_label'    => $menu_label,
				'support_url'   => $support_url,
				'support_email' => $support_email,
			);
		}

		/**
		 * Hide Minuteform branding on wp-admin/plugins.php when white-label mode is active.
		 *
		 * @param array<string, array<string, mixed>> $plugins Installed plugins list.
		 * @return array<string, array<string, mixed>>
		 */
		public function filter_plugin_list_whitelabel( $plugins ) {
			$wl = $this->get_whitelabel_config();
			if ( ! $wl['enabled'] || ! isset( $plugins[ MINUTEFORM_LEAD_ALERTS_BASENAME ] ) ) {
				return $plugins;
			}

			$brand = $wl['brand_name'];
			$plugins[ MINUTEFORM_LEAD_ALERTS_BASENAME ]['Name']        = $brand;
			$plugins[ MINUTEFORM_LEAD_ALERTS_BASENAME ]['Title']       = $brand;
			$plugins[ MINUTEFORM_LEAD_ALERTS_BASENAME ]['Description'] = 'Instant website lead alerts for WordPress forms.';
			$plugins[ MINUTEFORM_LEAD_ALERTS_BASENAME ]['Author']      = $brand;
			$plugins[ MINUTEFORM_LEAD_ALERTS_BASENAME ]['AuthorName']  = $brand;
			$plugins[ MINUTEFORM_LEAD_ALERTS_BASENAME ]['AuthorURI']   = $wl['support_url'];
			$plugins[ MINUTEFORM_LEAD_ALERTS_BASENAME ]['PluginURI']   = $wl['support_url'];

			return $plugins;
		}

		/**
		 * Add a Settings link to the plugin row.
		 *
		 * @param array<int, string> $links Existing action links.
		 * @return array<int, string>
		 */
		public function add_settings_link( $links ) {
			$url = admin_url( 'options-general.php?page=minuteform-lead-alerts' );
			array_unshift( $links, '<a href="' . esc_url( $url ) . '">Settings</a>' );
			return $links;
		}

		/**
		 * Register WP Admin Settings submenu page.
		 */
		public function register_admin_menu() {
			$wl = $this->get_whitelabel_config();
			add_options_page(
				$wl['brand_name'],
				$wl['menu_label'],
				'manage_options',
				'minuteform-lead-alerts',
				array( $this, 'render_settings_page' )
			);
		}

		/**
		 * Register plugin settings with sanitization callback.
		 */
		public function register_settings() {
			register_setting(
				'minuteform_lead_alerts_group',
				MINUTEFORM_LEAD_ALERTS_OPTION,
				array(
					'type'              => 'array',
					'sanitize_callback' => array( $this, 'sanitize_options' ),
					'default'           => array(),
				)
			);
		}

		/**
		 * Sanitize saved options.
		 *
		 * @param mixed $input Raw POST input.
		 * @return array<string, mixed>
		 */
		public function sanitize_options( $input ) {
			if ( ! is_array( $input ) ) {
				$input = array();
			}

			$existing = $this->get_options();
			$clean    = array();

			$endpoint = isset( $input['endpoint_url'] ) ? esc_url_raw( trim( (string) $input['endpoint_url'] ), array( 'https' ) ) : '';
			if ( '' !== $endpoint && 0 !== strpos( $endpoint, 'https://' ) ) {
				add_settings_error(
					MINUTEFORM_LEAD_ALERTS_OPTION,
					'invalid_endpoint',
					'Endpoint URL must start with https://',
					'error'
				);
				$endpoint = $existing['endpoint_url'];
			}
			$clean['endpoint_url']   = $endpoint;
			$clean['webhook_secret'] = isset( $input['webhook_secret'] ) ? sanitize_text_field( trim( (string) $input['webhook_secret'] ) ) : '';
			$clean['auto_forward']   = ! empty( $input['auto_forward'] ) ? 1 : 0;

			if ( $this->is_whitelabel_locked() ) {
				$clean['whitelabel_enabled'] = ! empty( $existing['whitelabel_enabled'] ) ? 1 : 0;
				$clean['brand_name']         = $existing['brand_name'];
				$clean['menu_label']         = $existing['menu_label'];
				$clean['support_url']        = $existing['support_url'];
				$clean['support_email']      = $existing['support_email'];
			} else {
				$clean['whitelabel_enabled'] = ! empty( $input['whitelabel_enabled'] ) ? 1 : 0;
				$clean['brand_name']         = isset( $input['brand_name'] ) ? sanitize_text_field( trim( (string) $input['brand_name'] ) ) : '';
				$clean['menu_label']         = isset( $input['menu_label'] ) ? sanitize_text_field( trim( (string) $input['menu_label'] ) ) : '';
				$clean['support_url']        = isset( $input['support_url'] ) ? esc_url_raw( trim( (string) $input['support_url'] ), array( 'https', 'http' ) ) : '';
				$clean['support_email']      = isset( $input['support_email'] ) ? sanitize_email( trim( (string) $input['support_email'] ) ) : '';
			}

			return $clean;
		}

		/**
		 * Detect active supported form plugins.
		 *
		 * @return array<string, bool>
		 */
		private function detect_form_plugins() {
			return array(
				'Contact Form 7'      => defined( 'WPCF7_VERSION' ) || class_exists( 'WPCF7_Submission' ),
				'WPForms'             => function_exists( 'wpforms' ) || defined( 'WPFORMS_VERSION' ),
				'Gravity Forms'       => class_exists( 'GFForms' ),
				'Ninja Forms'         => class_exists( 'Ninja_Forms' ),
				'Elementor Pro Forms' => defined( 'ELEMENTOR_PRO_VERSION' ),
			);
		}

		/**
		 * Render WP Admin settings page.
		 */
		public function render_settings_page() {
			if ( ! current_user_can( 'manage_options' ) ) {
				wp_die( esc_html__( 'You do not have sufficient permissions to access this page.', 'minuteform-lead-alerts' ) );
			}

			$options  = $this->get_options();
			$wl       = $this->get_whitelabel_config();
			$detected = $this->detect_form_plugins();
			$test_res = isset( $_GET['mf_test'] ) ? sanitize_key( wp_unslash( $_GET['mf_test'] ) ) : '';
			$test_msg = isset( $_GET['mf_msg'] ) ? sanitize_text_field( wp_unslash( $_GET['mf_msg'] ) ) : '';
			?>
			<div class="wrap">
				<h1><?php echo esc_html( $wl['brand_name'] ); ?></h1>
				<?php if ( ! $wl['enabled'] ) : ?>
					<p>Forward submissions from Contact Form 7, WPForms, Gravity Forms, Ninja Forms, Elementor Pro Forms, or the <code>[minuteform]</code> shortcode straight to Slack, Microsoft Teams, Discord, Google Chat, phone push (ntfy), or webhooks.</p>
				<?php else : ?>
					<p>Configure instant lead alert delivery for forms on this website.</p>
				<?php endif; ?>

				<?php if ( 'ok' === $test_res ) : ?>
					<div class="notice notice-success is-dismissible"><p><strong>Test lead sent.</strong> <?php echo esc_html( $test_msg ); ?></p></div>
				<?php elseif ( 'error' === $test_res ) : ?>
					<div class="notice notice-error is-dismissible"><p><strong>Test lead failed.</strong> <?php echo esc_html( $test_msg ); ?></p></div>
				<?php endif; ?>

				<form method="post" action="options.php">
					<?php settings_fields( 'minuteform_lead_alerts_group' ); ?>
					<table class="form-table" role="presentation">
						<tr>
							<th scope="row"><label for="mf_endpoint_url">Form Endpoint URL</label></th>
							<td>
								<input type="url" id="mf_endpoint_url" name="<?php echo esc_attr( MINUTEFORM_LEAD_ALERTS_OPTION ); ?>[endpoint_url]" value="<?php echo esc_attr( $options['endpoint_url'] ); ?>" class="regular-text code" placeholder="https://minuteform.pages.dev/f/your_form_id" />
								<p class="description">
									<?php if ( ! $wl['enabled'] ) : ?>
										Paste your Minuteform form endpoint URL (create one free at <a href="https://minuteform.pages.dev/signup/" target="_blank" rel="noopener noreferrer">minuteform.pages.dev/signup</a>).
									<?php else : ?>
										Paste the HTTPS form endpoint URL provided by <?php echo esc_html( $wl['brand_name'] ); ?>.
									<?php endif; ?>
								</p>
							</td>
						</tr>
						<tr>
							<th scope="row"><label for="mf_webhook_secret">Shared / Webhook Secret (optional)</label></th>
							<td>
								<input type="password" id="mf_webhook_secret" name="<?php echo esc_attr( MINUTEFORM_LEAD_ALERTS_OPTION ); ?>[webhook_secret]" value="<?php echo esc_attr( $options['webhook_secret'] ); ?>" class="regular-text code" autocomplete="new-password" />
								<p class="description">Optional. When set, forwarded requests include an <code>X-Minuteform-Plugin-Signature</code> HMAC-SHA256 header.</p>
							</td>
						</tr>
						<tr>
							<th scope="row">Auto-Forward Form Submissions</th>
							<td>
								<label for="mf_auto_forward">
									<input type="checkbox" id="mf_auto_forward" name="<?php echo esc_attr( MINUTEFORM_LEAD_ALERTS_OPTION ); ?>[auto_forward]" value="1" <?php checked( 1, (int) $options['auto_forward'] ); ?> />
									Automatically forward submissions from supported WordPress form plugins (non-blocking)
								</label>
								<p class="description">
									Detected plugins:
									<?php
									$parts = array();
									foreach ( $detected as $plugin_label => $active ) {
										$parts[] = esc_html( $plugin_label ) . ' (' . ( $active ? 'active' : 'not active' ) . ')';
									}
									echo implode( ' &middot; ', $parts ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
									?>
								</p>
							</td>
						</tr>
					</table>

					<?php if ( ! $wl['locked'] ) : ?>
						<h2>Agency White-Label Mode</h2>
						<p>Hide plugin branding in WP Admin and the Plugins list. You can also lock these settings via <code>wp-config.php</code> constants (<code>MINUTEFORM_WHITELABEL</code>, <code>MINUTEFORM_BRAND_NAME</code>, <code>MINUTEFORM_MENU_LABEL</code>, <code>MINUTEFORM_SUPPORT_URL</code>, <code>MINUTEFORM_SUPPORT_EMAIL</code>).</p>
						<table class="form-table" role="presentation">
							<tr>
								<th scope="row">Enable White-Label Mode</th>
								<td>
									<label for="mf_whitelabel_enabled">
										<input type="checkbox" id="mf_whitelabel_enabled" name="<?php echo esc_attr( MINUTEFORM_LEAD_ALERTS_OPTION ); ?>[whitelabel_enabled]" value="1" <?php checked( 1, (int) $options['whitelabel_enabled'] ); ?> />
										Replace Minuteform branding in WP Admin and Plugins list
									</label>
								</td>
							</tr>
							<tr>
								<th scope="row"><label for="mf_brand_name">Agency / Brand Name</label></th>
								<td><input type="text" id="mf_brand_name" name="<?php echo esc_attr( MINUTEFORM_LEAD_ALERTS_OPTION ); ?>[brand_name]" value="<?php echo esc_attr( $options['brand_name'] ); ?>" class="regular-text" placeholder="Acme Digital Lead Alerts" /></td>
							</tr>
							<tr>
								<th scope="row"><label for="mf_menu_label">WP Admin Menu Label</label></th>
								<td><input type="text" id="mf_menu_label" name="<?php echo esc_attr( MINUTEFORM_LEAD_ALERTS_OPTION ); ?>[menu_label]" value="<?php echo esc_attr( $options['menu_label'] ); ?>" class="regular-text" placeholder="Lead Alerts" /></td>
							</tr>
							<tr>
								<th scope="row"><label for="mf_support_url">Support URL</label></th>
								<td><input type="url" id="mf_support_url" name="<?php echo esc_attr( MINUTEFORM_LEAD_ALERTS_OPTION ); ?>[support_url]" value="<?php echo esc_attr( $options['support_url'] ); ?>" class="regular-text" placeholder="https://youragency.com/support" /></td>
							</tr>
							<tr>
								<th scope="row"><label for="mf_support_email">Support Email</label></th>
								<td><input type="email" id="mf_support_email" name="<?php echo esc_attr( MINUTEFORM_LEAD_ALERTS_OPTION ); ?>[support_email]" value="<?php echo esc_attr( $options['support_email'] ); ?>" class="regular-text" placeholder="support@youragency.com" /></td>
							</tr>
						</table>
					<?php endif; ?>

					<?php submit_button( 'Save Settings' ); ?>
				</form>

				<hr />
				<h2>Test Connection</h2>
				<p>Send a sample lead to your configured endpoint to verify instant alert delivery.</p>
				<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
					<input type="hidden" name="action" value="minuteform_send_test_lead" />
					<?php wp_nonce_field( 'minuteform_send_test_lead', 'minuteform_test_nonce' ); ?>
					<?php submit_button( 'Send test lead', 'secondary', 'submit', false ); ?>
				</form>

				<hr />
				<h2>Built-in Shortcode</h2>
				<p>Drop a clean, spam-protected contact form on any page or post without another form plugin:</p>
				<p><code>[minuteform button="Get a quote" success="Thanks, we received your message."]</code></p>

				<?php if ( ! empty( $wl['support_url'] ) || ! empty( $wl['support_email'] ) ) : ?>
					<p class="description" style="margin-top:16px;">
						Support:
						<?php if ( ! empty( $wl['support_url'] ) ) : ?>
							<a href="<?php echo esc_url( $wl['support_url'] ); ?>" target="_blank" rel="noopener noreferrer"><?php echo esc_html( $wl['support_url'] ); ?></a>
						<?php endif; ?>
						<?php if ( ! empty( $wl['support_url'] ) && ! empty( $wl['support_email'] ) ) : ?>
							&middot;
						<?php endif; ?>
						<?php if ( ! empty( $wl['support_email'] ) ) : ?>
							<a href="mailto:<?php echo esc_attr( $wl['support_email'] ); ?>"><?php echo esc_html( $wl['support_email'] ); ?></a>
						<?php endif; ?>
					</p>
				<?php endif; ?>
			</div>
			<?php
		}

		/**
		 * Handle one-click "Send test lead" admin-post action.
		 */
		public function handle_send_test_lead() {
			if ( ! current_user_can( 'manage_options' ) ) {
				wp_die( esc_html__( 'Insufficient permissions.', 'minuteform-lead-alerts' ) );
			}
			check_admin_referer( 'minuteform_send_test_lead', 'minuteform_test_nonce' );

			$options  = $this->get_options();
			$redirect = admin_url( 'options-general.php?page=minuteform-lead-alerts' );

			if ( empty( $options['endpoint_url'] ) ) {
				wp_safe_redirect(
					add_query_arg(
						array(
							'mf_test' => 'error',
							'mf_msg'  => 'Save a valid HTTPS Form Endpoint URL first.',
						),
						$redirect
					)
				);
				exit;
			}

			$result = $this->send_payload(
				array(
					'name'    => 'Test Lead',
					'email'   => 'test@example.com',
					'message' => 'Test submission from WordPress (' . get_bloginfo( 'name' ) . ').',
				),
				'wordpress:test',
				'WordPress Test Lead',
				true
			);

			if ( is_wp_error( $result ) ) {
				wp_safe_redirect(
					add_query_arg(
						array(
							'mf_test' => 'error',
							'mf_msg'  => $result->get_error_message(),
						),
						$redirect
					)
				);
				exit;
			}

			$code = (int) wp_remote_retrieve_response_code( $result );
			if ( $code >= 200 && $code < 300 ) {
				wp_safe_redirect(
					add_query_arg(
						array(
							'mf_test' => 'ok',
							'mf_msg'  => 'Endpoint responded HTTP ' . $code . '.',
						),
						$redirect
					)
				);
				exit;
			}

			wp_safe_redirect(
				add_query_arg(
					array(
						'mf_test' => 'error',
						'mf_msg'  => 'Endpoint responded HTTP ' . $code . '.',
					),
					$redirect
				)
			);
			exit;
		}

		/**
		 * Normalize and send a lead payload to the configured endpoint.
		 *
		 * @param array<string, mixed> $fields     Key-value form fields.
		 * @param string               $source     Integration source label.
		 * @param string               $form_title Human-readable form title.
		 * @param bool                 $blocking   True for test lead, false for live visitor submissions.
		 * @return array<string, mixed>|WP_Error|null
		 */
		private function send_payload( $fields, $source, $form_title = '', $blocking = false ) {
			$options  = $this->get_options();
			$endpoint = isset( $options['endpoint_url'] ) ? esc_url_raw( $options['endpoint_url'], array( 'https' ) ) : '';
			if ( '' === $endpoint ) {
				return null;
			}

			$payload = array();
			$count   = 0;

			foreach ( $fields as $raw_key => $raw_val ) {
				if ( $count >= 40 ) {
					break;
				}
				$key = sanitize_text_field( (string) $raw_key );
				$key = trim( $key );
				if ( '' === $key || 0 === strpos( $key, '_' ) ) {
					continue;
				}
				if ( strlen( $key ) > 64 ) {
					$key = substr( $key, 0, 64 );
				}

				if ( is_array( $raw_val ) ) {
					$flat = array();
					foreach ( $raw_val as $item ) {
						if ( is_scalar( $item ) && '' !== trim( (string) $item ) ) {
							$flat[] = sanitize_textarea_field( (string) $item );
						}
					}
					$val = implode( ', ', $flat );
				} elseif ( is_scalar( $raw_val ) ) {
					$val = sanitize_textarea_field( (string) $raw_val );
				} else {
					continue;
				}

				$val = trim( $val );
				if ( '' === $val ) {
					continue;
				}
				if ( strlen( $val ) > 4000 ) {
					$val = substr( $val, 0, 4000 );
				}

				// Prevent endpoint email validation errors if a plugin field named "email" contains non-email text.
				if ( 'email' === strtolower( $key ) && ! is_email( $val ) ) {
					$key = 'email_raw';
				}

				$payload[ $key ] = $val;
				$count++;
			}

			if ( empty( $payload ) ) {
				return null;
			}

			if ( '' !== $form_title && ! isset( $payload['form_name'] ) ) {
				$payload['form_name'] = sanitize_text_field( $form_title );
			}
			if ( ! isset( $payload['source'] ) ) {
				$payload['source'] = sanitize_text_field( $source );
			}
			if ( ! isset( $payload['site_url'] ) ) {
				$payload['site_url'] = esc_url_raw( home_url( '/' ) );
			}

			$body = wp_json_encode( $payload );
			if ( false === $body ) {
				return null;
			}

			$headers = array(
				'Content-Type' => 'application/json; charset=utf-8',
				'Accept'       => 'application/json',
				'Origin'       => esc_url_raw( home_url() ),
			);

			if ( ! empty( $options['webhook_secret'] ) ) {
				$headers['X-Minuteform-Plugin-Signature'] = 'sha256=' . hash_hmac( 'sha256', $body, (string) $options['webhook_secret'] );
			}

			return wp_remote_post(
				$endpoint,
				array(
					'method'      => 'POST',
					'timeout'     => $blocking ? 8 : 3,
					'redirection' => 2,
					'blocking'    => $blocking,
					'sslverify'   => true,
					'headers'     => $headers,
					'body'        => $body,
				)
			);
		}

		/**
		 * Contact Form 7 handler.
		 *
		 * @param object $contact_form WPCF7_ContactForm instance.
		 */
		public function handle_cf7( $contact_form ) {
			if ( ! class_exists( 'WPCF7_Submission' ) ) {
				return;
			}
			$submission = WPCF7_Submission::get_instance();
			if ( ! $submission ) {
				return;
			}
			$posted = $submission->get_posted_data();
			if ( ! is_array( $posted ) || empty( $posted ) ) {
				return;
			}
			$title = is_object( $contact_form ) && method_exists( $contact_form, 'title' ) ? (string) $contact_form->title() : 'Contact Form 7';
			$this->send_payload( $posted, 'wordpress:cf7', $title, false );
		}

		/**
		 * WPForms handler.
		 *
		 * @param array<int|string, array<string, mixed>> $fields    Submitted fields.
		 * @param array<string, mixed>                    $entry     Raw entry.
		 * @param array<string, mixed>                    $form_data Form config.
		 * @param int                                     $entry_id  Entry ID.
		 */
		public function handle_wpforms( $fields, $entry, $form_data, $entry_id ) {
			if ( ! is_array( $fields ) || empty( $fields ) ) {
				return;
			}
			$mapped = array();
			foreach ( $fields as $field ) {
				if ( ! is_array( $field ) ) {
					continue;
				}
				$label = ! empty( $field['name'] ) ? (string) $field['name'] : 'field_' . ( isset( $field['id'] ) ? (string) $field['id'] : count( $mapped ) );
				$val   = isset( $field['value'] ) ? $field['value'] : '';
				if ( '' !== $val ) {
					$mapped[ $label ] = $val;
				}
			}
			$title = isset( $form_data['settings']['form_title'] ) ? (string) $form_data['settings']['form_title'] : 'WPForms';
			$this->send_payload( $mapped, 'wordpress:wpforms', $title, false );
		}

		/**
		 * Gravity Forms handler.
		 *
		 * @param array<string, mixed> $entry Submitted entry.
		 * @param array<string, mixed> $form  Form object array.
		 */
		public function handle_gravity_forms( $entry, $form ) {
			if ( ! is_array( $entry ) || ! is_array( $form ) || empty( $form['fields'] ) ) {
				return;
			}
			$mapped = array();
			foreach ( $form['fields'] as $field ) {
				$label = ! empty( $field->label ) ? (string) $field->label : 'field_' . (string) $field->id;
				if ( ! empty( $field->inputs ) && is_array( $field->inputs ) ) {
					$parts = array();
					foreach ( $field->inputs as $input ) {
						$input_id = isset( $input['id'] ) ? (string) $input['id'] : '';
						if ( '' !== $input_id && isset( $entry[ $input_id ] ) && '' !== trim( (string) $entry[ $input_id ] ) ) {
							$parts[] = trim( (string) $entry[ $input_id ] );
						}
					}
					if ( ! empty( $parts ) ) {
						$mapped[ $label ] = implode( ' ', $parts );
					}
				} else {
					$fid = (string) $field->id;
					if ( isset( $entry[ $fid ] ) && '' !== trim( (string) $entry[ $fid ] ) ) {
						$mapped[ $label ] = $entry[ $fid ];
					}
				}
			}
			$title = isset( $form['title'] ) ? (string) $form['title'] : 'Gravity Forms';
			$this->send_payload( $mapped, 'wordpress:gravity-forms', $title, false );
		}

		/**
		 * Ninja Forms handler.
		 *
		 * @param array<string, mixed> $form_data Submitted form data.
		 */
		public function handle_ninja_forms( $form_data ) {
			if ( ! is_array( $form_data ) || empty( $form_data['fields'] ) || ! is_array( $form_data['fields'] ) ) {
				return;
			}
			$mapped = array();
			foreach ( $form_data['fields'] as $field ) {
				if ( ! is_array( $field ) ) {
					continue;
				}
				$type = isset( $field['type'] ) ? (string) $field['type'] : '';
				if ( in_array( $type, array( 'submit', 'html', 'hr', 'recaptcha' ), true ) ) {
					continue;
				}
				$label = ! empty( $field['label'] ) ? (string) $field['label'] : ( ! empty( $field['key'] ) ? (string) $field['key'] : 'field' );
				$val   = isset( $field['value'] ) ? $field['value'] : '';
				if ( '' !== $val ) {
					$mapped[ $label ] = $val;
				}
			}
			$title = isset( $form_data['settings']['title'] ) ? (string) $form_data['settings']['title'] : 'Ninja Forms';
			$this->send_payload( $mapped, 'wordpress:ninja-forms', $title, false );
		}

		/**
		 * Elementor Pro Forms handler.
		 *
		 * @param object $record  Form_Record instance.
		 * @param object $handler Ajax_Handler instance.
		 */
		public function handle_elementor( $record, $handler ) {
			if ( ! is_object( $record ) || ! method_exists( $record, 'get' ) ) {
				return;
			}
			$raw_fields = $record->get( 'fields' );
			if ( ! is_array( $raw_fields ) || empty( $raw_fields ) ) {
				return;
			}
			$mapped = array();
			foreach ( $raw_fields as $id => $field ) {
				if ( ! is_array( $field ) ) {
					continue;
				}
				$label = ! empty( $field['title'] ) ? (string) $field['title'] : (string) $id;
				$val   = isset( $field['value'] ) ? $field['value'] : '';
				if ( '' !== $val ) {
					$mapped[ $label ] = $val;
				}
			}
			$title = method_exists( $record, 'get_form_settings' ) ? (string) $record->get_form_settings( 'form_name' ) : 'Elementor Form';
			$this->send_payload( $mapped, 'wordpress:elementor', $title, false );
		}

		/**
		 * Render [minuteform] shortcode.
		 *
		 * @param array<string, string>|string $atts Shortcode attributes.
		 * @return string
		 */
		public function render_shortcode( $atts ) {
			$options = $this->get_options();
			$atts    = shortcode_atts(
				array(
					'endpoint'   => $options['endpoint_url'],
					'button'     => 'Send message',
					'success'    => 'Thanks, we received your message.',
					'redirect'   => '',
					'show_phone' => 'yes',
					'class'      => '',
				),
				$atts,
				'minuteform'
			);

			$endpoint = esc_url_raw( trim( (string) $atts['endpoint'] ), array( 'https' ) );
			if ( '' === $endpoint ) {
				if ( current_user_can( 'manage_options' ) ) {
					return '<p><em>Configure a Form Endpoint URL in Settings to activate this form.</em></p>';
				}
				return '';
			}

			static $form_index = 0;
			$form_index++;
			$prefix     = 'mf-form-' . $form_index;
			$show_phone = in_array( strtolower( (string) $atts['show_phone'] ), array( '1', 'yes', 'true' ), true );
			$extra_cls  = sanitize_html_class( (string) $atts['class'] );
			$redirect   = '' !== trim( (string) $atts['redirect'] ) ? esc_url( $atts['redirect'] ) : '';

			ob_start();
			?>
			<style>
			.mf-lead-form{display:grid;gap:12px;max-width:520px}
			.mf-lead-form label{display:block;font-weight:600;margin-bottom:4px}
			.mf-lead-form input,.mf-lead-form textarea{width:100%;padding:10px 12px;border:1px solid #cbd5e1;border-radius:6px;font:inherit;box-sizing:border-box}
			.mf-lead-form button{justify-self:start;padding:10px 18px;border:0;border-radius:6px;background:#0f172a;color:#fff;font:inherit;font-weight:600;cursor:pointer}
			.mf-lead-form button:hover{opacity:.92}
			.mf-lead-form .mf-hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
			</style>
			<form class="mf-lead-form <?php echo esc_attr( $extra_cls ); ?>" action="<?php echo esc_url( $endpoint ); ?>" method="POST" data-mf-success="<?php echo esc_attr( $atts['success'] ); ?>"<?php echo '' !== $redirect ? ' data-mf-redirect="' . esc_attr( $redirect ) . '"' : ''; ?>>
				<div>
					<label for="<?php echo esc_attr( $prefix . '-name' ); ?>">Name</label>
					<input id="<?php echo esc_attr( $prefix . '-name' ); ?>" name="name" type="text" required autocomplete="name" />
				</div>
				<div>
					<label for="<?php echo esc_attr( $prefix . '-email' ); ?>">Email</label>
					<input id="<?php echo esc_attr( $prefix . '-email' ); ?>" name="email" type="email" required autocomplete="email" />
				</div>
				<?php if ( $show_phone ) : ?>
				<div>
					<label for="<?php echo esc_attr( $prefix . '-phone' ); ?>">Phone</label>
					<input id="<?php echo esc_attr( $prefix . '-phone' ); ?>" name="phone" type="tel" autocomplete="tel" />
				</div>
				<?php endif; ?>
				<div>
					<label for="<?php echo esc_attr( $prefix . '-message' ); ?>">Message</label>
					<textarea id="<?php echo esc_attr( $prefix . '-message' ); ?>" name="message" rows="4" required></textarea>
				</div>
				<div class="mf-hp" aria-hidden="true">
					<label for="<?php echo esc_attr( $prefix . '-gotcha' ); ?>">Leave this field blank</label>
					<input id="<?php echo esc_attr( $prefix . '-gotcha' ); ?>" name="_gotcha" type="text" tabindex="-1" autocomplete="off" />
				</div>
				<button type="submit"><?php echo esc_html( $atts['button'] ); ?></button>
			</form>
			<?php
			return (string) ob_get_clean();
		}
	}

	Minuteform_Lead_Alerts::instance();
}
