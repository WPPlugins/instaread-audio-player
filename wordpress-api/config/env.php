<?php
/**
 * Instaread WordPress API – environment config
 * Dev vs prod: remote API base URL defaults to localhost:4500 (dev) or api.instaread.co (prod).
 * Production is detected via WP_ENVIRONMENT_TYPE === 'production' or define('INSTAREAD_WPAPI_PRODUCTION', true) in wp-config.php.
 */

if (!defined('ABSPATH')) {
    exit;
}

if (!defined('INSTAREAD_WPAPI_CONFIG_LOADED')) {
    define('INSTAREAD_WPAPI_CONFIG_LOADED', true);
}

/**
 * Whether to log debug messages (only when WP_DEBUG is true and not production).
 */
function instaread_wpapi_debug_log_enabled() {
    if (defined('INSTAREAD_WPAPI_DEBUG')) {
        return (bool) INSTAREAD_WPAPI_DEBUG;
    }
    return defined('WP_DEBUG') && WP_DEBUG && !instaread_wpapi_is_production();
}

/**
 * Whether the current environment is production.
 */
function instaread_wpapi_is_production() {
    if (defined('INSTAREAD_WPAPI_PRODUCTION')) {
        return (bool) INSTAREAD_WPAPI_PRODUCTION;
    }
    return (defined('WP_ENVIRONMENT_TYPE') && WP_ENVIRONMENT_TYPE === 'production');
}

/**
 * Base URL for the remote Instaread API (Instaread Studio).
 * - Development: defaults to http://localhost:4500 when WP is not in production.
 * - Production: defaults to https://api.instaread.co.
 * Override via wp-config: define('INSTAREAD_REMOTE_API_URL', '...'); or option instaread_remote_api_url.
 */
function instaread_wpapi_remote_api_base_url() {
    if (defined('INSTAREAD_REMOTE_API_URL')) {
        return rtrim(INSTAREAD_REMOTE_API_URL, '/');
    }
    $option = get_option('instaread_remote_api_url', '');
    if ($option !== '') {
        return rtrim($option, '/');
    }
    return instaread_wpapi_is_production() ? 'https://api.instaread.co' : 'http://localhost:4500';
}

/** Path for the partners-by-provider sync endpoint (appended to base URL). */
const INSTAREAD_REMOTE_PARTNERS_PATH = '/v1/admin-dashboard/partners/by-provider';

/** Path prefix for the admin-dashboard API (e.g. voices); append /voices/{id}. */
const INSTAREAD_REMOTE_ADMIN_PATH = '/v1/admin-dashboard';
