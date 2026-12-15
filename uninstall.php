<?php
/**
 * Uninstall script for Instaread Plugin
 * This file runs when the plugin is deleted from WordPress (not just deactivated)
 * It cleans up all plugin data from the database
 */

// If uninstall not called from WordPress, exit
if (!defined('WP_UNINSTALL_PLUGIN')) {
    exit;
}

// 1. Send the delete signal to the backend before clearing local data
require_once __DIR__ . '/wordpress-api/bootstrap.php';
require_once __DIR__ . '/includes/utils.php';

$instaread_settings = get_option('instaread_player_settings', []);
$instaread_publication = $instaread_settings['publication'] ?? '';

// Get Remote API Base URL using standardized function
$instaread_remote_url = instaread_wpapi_remote_api_base_url();

if (!empty($instaread_publication)) {
    $instaread_endpoint = rtrim($instaread_remote_url, '/') . '/v1/wordpress/delete';
    $instaread_response = wp_remote_post($instaread_endpoint, [
        'headers' => ['Content-Type' => 'application/json'],
        'body'    => wp_json_encode(['publication' => $instaread_publication]),
        'timeout' => 10,
        'sslverify' => true,
    ]);

    if (is_wp_error($instaread_response)) {
    } else {
        $instaread_code = wp_remote_retrieve_response_code($instaread_response);
    }
}

// 2. Delete all plugin options
delete_option('instaread_player_settings');

delete_option('instaread_configured');

delete_option('instaread_api_secret');

delete_option('instaread_remote_api_url');

delete_option('instaread_webhook_secret');

delete_option('instaread_provider_id');

delete_option('instaread_status');

delete_option('instaread_plugin_status');

delete_option('instaread_is_wordpress');

delete_option('instaread_purge_job');

delete_option('instaread_last_cache_flush');

// Clear any scheduled cron jobs
wp_clear_scheduled_hook('instaread_hourly_sync');
wp_clear_scheduled_hook('instaread_staged_purge');
wp_clear_scheduled_hook('instaread_deferred_page_cache_flush');

// Optional: Delete all post meta data created by the plugin
// Uncomment if you want to remove per-post audio settings
// global $wpdb;
// $wpdb->query("DELETE FROM {$wpdb->postmeta} WHERE meta_key LIKE 'instaread_%'");
