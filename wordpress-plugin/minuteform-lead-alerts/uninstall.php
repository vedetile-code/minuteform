<?php
/**
 * Fired when Minuteform Lead Alerts is uninstalled.
 */

if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}

delete_option( 'minuteform_lead_alerts_options' );
