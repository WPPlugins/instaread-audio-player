<?php
/**
 * Plugin Name: Instaread Audio Player — Text-to-Speech & Article-to-Audio
 * Description: Adds the Instaread AI-powered audio player to your posts, letting readers listen to your articles in natural-sounding voices.
 * Version:     1.0.12
 * Author:      Instaread
 * Author URI:  https://instaread.co
 * License:     GPLv2 or later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: instaread-audio-player
 * Domain Path: /languages
 * Requires at least: 5.0
 * Requires PHP: 7.0
 * Tested up to: 7.0
 */

if (!defined('ABSPATH')) {
    exit;
}

// Define constants
define('INSTAREAD_PLUGIN_PATH', plugin_dir_path(__FILE__));
define('INSTAREAD_PLUGIN_URL', plugin_dir_url(__FILE__));
// Mirror of the Version: header above. Read by the upgrade-detection logic in
// includes/optimizer-compat.php so we don't have to parse the file header on
// every request (get_plugin_data is expensive).
define('INSTAREAD_PLUGIN_VERSION', '1.0.12');

// Load dashboard UI only in WordPress admin
if (is_admin()) {
    require_once INSTAREAD_PLUGIN_PATH . 'includes/index.php';
    require_once INSTAREAD_PLUGIN_PATH . 'includes/metabox.php';
}

// Load WordPress API (modular: config, routes, handlers)
require_once INSTAREAD_PLUGIN_PATH . 'wordpress-api/bootstrap.php';

// Load utilities, sync logic, and player injector (frontend)
require_once INSTAREAD_PLUGIN_PATH . 'includes/utils.php';
require_once INSTAREAD_PLUGIN_PATH . 'includes/sync-logic.php';
require_once INSTAREAD_PLUGIN_PATH . 'includes/player-injector.php';

// Optimizer compatibility — exclusion filters (preventive) + cache clear on
// plugin upgrade (reactive) + force auto-update filter. See file header.
require_once INSTAREAD_PLUGIN_PATH . 'includes/optimizer-compat.php';
instaread_register_optimizer_exclusions();
instaread_maybe_clear_cache_on_upgrade();

/**
 * Setup Background Sync Cron
 */
register_activation_hook(__FILE__, 'instaread_on_activate');
function instaread_on_activate() {
    // Schedule cron
    if (!wp_next_scheduled('instaread_hourly_sync')) {
        wp_schedule_event(time(), 'hourly', 'instaread_hourly_sync');
    }

    // If plugin was previously configured and deactivated, reset status to pending
    $is_configured = get_option('instaread_configured', false);
    $settings      = get_option('instaread_player_settings', []);
    $publication   = $settings['publication'] ?? '';

    if ($is_configured && !empty($publication)) {
        $endpoint = instaread_wpapi_remote_api_base_url() . '/v1/wordpress/reactivate';
        $response = wp_remote_post($endpoint, [
            'headers'   => ['Content-Type' => 'application/json'],
            'body'      => wp_json_encode(['publication' => $publication]),
            'timeout'   => 10,
            'sslverify' => true,
        ]);
        if (is_wp_error($response)) {
        } else {
            $code = wp_remote_retrieve_response_code($response);
        }
    }
}

register_deactivation_hook(__FILE__, 'instaread_on_deactivate');
function instaread_on_deactivate() {
    // 1. Clear scheduled cron
    wp_clear_scheduled_hook('instaread_hourly_sync');

    // 2. Signal the backend to mark this partner as deactivated
    instaread_send_deactivation_signal();
}

/**
 * Send a deactivation signal to the Instaread backend API.
 * Sets the partner status to 'deactivated' in the remote DB.
 */
function instaread_send_deactivation_signal() {
    $settings    = get_option('instaread_player_settings', []);
    $publication = $settings['publication'] ?? '';

    if (empty($publication)) {
        return;
    }

    $endpoint = instaread_wpapi_remote_api_base_url() . '/v1/wordpress/deactivate';

    $response = wp_remote_post($endpoint, [
        'headers' => ['Content-Type' => 'application/json'],
        'body'    => wp_json_encode(['publication' => $publication]),
        'timeout' => 10,
        'sslverify' => true,
    ]);

    if (is_wp_error($response)) {
    } else {
        $code = wp_remote_retrieve_response_code($response);
    }
}

// Hook the cron action
add_action('instaread_hourly_sync', ['InstareadSync', 'sync_with_remote']);

// Fallback check to ensure cron is scheduled if activation hook was missed
add_action('wp', function() {
    if (!wp_next_scheduled('instaread_hourly_sync') && get_option('instaread_configured')) {
        wp_schedule_event(time(), 'hourly', 'instaread_hourly_sync');
    }
});
