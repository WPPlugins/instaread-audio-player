<?php
/**
 * Plugin Name: Instaread Audio Player — Text-to-Speech & Article-to-Audio
 * Description: Adds the Instaread AI-powered audio player to your posts, letting readers listen to your articles in natural-sounding voices.
 * Version:     1.3.8
 * Author:      Instaread
 * Author URI:  https://instaread.co
 * License:     GPLv2 or later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: instaread-audio-player
 * Domain Path: /languages
 * Requires at least: 5.0
 * Requires PHP: 7.0
 * Tested up to: 7.1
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
define('INSTAREAD_PLUGIN_VERSION', '1.3.8');

// Load dashboard UI only in WordPress admin
if (is_admin()) {
    require_once INSTAREAD_PLUGIN_PATH . 'includes/index.php';
    require_once INSTAREAD_PLUGIN_PATH . 'includes/metabox.php';
}

// Load WordPress API (modular: config, routes, handlers)
require_once INSTAREAD_PLUGIN_PATH . 'wordpress-api/bootstrap.php';

// Load utilities, sync logic, and player injector (frontend)
require_once INSTAREAD_PLUGIN_PATH . 'includes/utils.php';
require_once INSTAREAD_PLUGIN_PATH . 'includes/cache-helpers.php';
require_once INSTAREAD_PLUGIN_PATH . 'includes/sync-logic.php';
require_once INSTAREAD_PLUGIN_PATH . 'includes/player-injector.php';
require_once INSTAREAD_PLUGIN_PATH . 'includes/suppression-report.php';
// ⚠️ MUST stay outside the is_admin() block above: the block editor saves via
// the REST API, where is_admin() is FALSE. See the file header.
require_once INSTAREAD_PLUGIN_PATH . 'includes/reprocess-notify.php';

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

    // Notify partnerships that the plugin was activated on this site — even
    // if the customer never completes the Connect to Instaread flow. Lets us
    // proactively reach out to stalled installs. Dedupe at the 24h boundary
    // via instaread_last_activation_notified so a customer who
    // activate/deactivate loops during testing doesn't spam our inbox.
    instaread_notify_plugin_activation();
}

/**
 * True when this install is our internal QA sandbox (wp-test.instaread.co).
 * Used to suppress internal-team activation/deactivation notifications from
 * a site we activate/deactivate constantly during plugin development — the
 * emails would drown out real customer signals. Match is a simple hostname
 * substring so any wp-test.instaread.co path works.
 */
function instaread_is_internal_test_site() {
    $home = strtolower((string) home_url());
    return strpos($home, 'wp-test.instaread.co') !== false;
}

/**
 * Fire a one-shot POST to Studio's /v1/wordpress/plugin-activated so the
 * internal team gets an email about a new plugin activation. Guarded by a
 * 24h WP option so repeated activate hooks (deactivate → activate cycles,
 * WP core upgrades that re-run activation hooks, etc.) don't repeatedly
 * ping our servers or spam the recipient list.
 */
function instaread_notify_plugin_activation() {
    if (instaread_is_internal_test_site()) {
        return; // no team notifications from our QA sandbox
    }
    $last_sent = (int) get_option('instaread_last_activation_notified', 0);
    if ($last_sent && (time() - $last_sent) < 86400) {
        return;
    }

    $endpoint = instaread_wpapi_remote_api_base_url() . '/v1/wordpress/plugin-activated';
    $body = [
        'siteUrl'       => home_url(),
        'adminEmail'    => get_option('admin_email', ''),
        'pluginVersion' => defined('INSTAREAD_PLUGIN_VERSION') ? INSTAREAD_PLUGIN_VERSION : '',
        'wpVersion'     => get_bloginfo('version'),
    ];
    $response = wp_remote_post($endpoint, [
        'headers'   => ['Content-Type' => 'application/json'],
        'body'      => wp_json_encode($body),
        'timeout'   => 10,
        'sslverify' => true,
        'blocking'  => false, // fire-and-forget — activation shouldn't wait on us
    ]);

    // Always record the send attempt so a temporary API outage doesn't cause
    // the plugin to re-notify on the next activation event. We accept that
    // one dropped notification is better than a duplicate storm.
    update_option('instaread_last_activation_notified', time());
    unset($response); // suppress "unused variable" hint from static analyzers
}

register_deactivation_hook(__FILE__, 'instaread_on_deactivate');
function instaread_on_deactivate() {
    // 1. Clear scheduled cron
    wp_clear_scheduled_hook('instaread_hourly_sync');

    // 1b. Stop any cache work still in flight. A staged purge walks the post
    // list over many cron ticks, so deactivating mid-run would otherwise leave
    // a scheduled event with no handler (the helper file is no longer loaded)
    // and a job option that, on reactivation, would resume from whatever page
    // it had reached instead of starting clean.
    wp_clear_scheduled_hook('instaread_staged_purge');
    wp_clear_scheduled_hook('instaread_deferred_page_cache_flush');
    delete_option('instaread_purge_job');

    // 2. Signal the backend to mark this partner as deactivated
    instaread_send_deactivation_signal();
}

/**
 * Send a deactivation signal to the Instaread backend API.
 * Sets the partner status to 'deactivated' in the remote DB and fires an
 * internal team notification so partnerships can follow up on churn.
 *
 * When the plugin was never connected (no publication saved) we still POST
 * — Studio treats an unknown publication as an internal-notification-only
 * event so we hear about deactivations from customers who stalled at
 * activation. Also clears the activation-dedupe timestamp so a
 * deactivate → reactivate cycle produces both an activation and a
 * deactivation email again.
 */
function instaread_send_deactivation_signal() {
    if (instaread_is_internal_test_site()) {
        return; // no team notifications from our QA sandbox
    }
    $settings    = get_option('instaread_player_settings', []);
    $publication = $settings['publication'] ?? '';

    // Reset the activate-dedupe timestamp so a future reactivation of this
    // install produces a fresh notification.
    delete_option('instaread_last_activation_notified');

    $endpoint = instaread_wpapi_remote_api_base_url() . '/v1/wordpress/deactivate';

    // Fall back to the site host when publication is empty so partnerships
    // still gets a useful identifier in the email subject.
    $publication_or_host = !empty($publication)
        ? $publication
        : preg_replace('#^https?://#', '', home_url());

    $response = wp_remote_post($endpoint, [
        'headers'   => ['Content-Type' => 'application/json'],
        'body'      => wp_json_encode([
            'publication' => $publication_or_host,
            'siteUrl'     => home_url(),
        ]),
        'timeout'   => 10,
        'sslverify' => true,
        'blocking'  => false, // fire-and-forget — deactivation shouldn't wait on us
    ]);

    unset($response); // suppress "unused variable" hint from static analyzers
}

// Hook the cron action
add_action('instaread_hourly_sync', ['InstareadSync', 'sync_with_remote']);

// Fallback check to ensure cron is scheduled if activation hook was missed
add_action('wp', function() {
    if (!wp_next_scheduled('instaread_hourly_sync') && get_option('instaread_configured')) {
        wp_schedule_event(time(), 'hourly', 'instaread_hourly_sync');
    }
});
