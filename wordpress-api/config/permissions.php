<?php
/**
 * Instaread WordPress API – shared permission / auth helpers
 * Use for REST routes, future webhooks, or CLI so behaviour is consistent.
 */

if (!defined('ABSPATH')) {
    exit;
}

/**
 * Check if the current request is allowed to access Instaread API.
 * - Logged-in user with manage_options, or
 * - Valid X-Instaread-Secret header (when option is set).
 *
 * @param WP_REST_Request|null $request Optional; for header check.
 * @return bool
 */
function instaread_wpapi_can_manage($request = null) {
    if (current_user_can('manage_options')) {
        return true;
    }

    if ($request === null) {
        return false;
    }

    $secret_header = $request->get_header('X-Instaread-Secret');
    $stored = get_option(INSTAREAD_OPTION_API_SECRET, '');

    if ($stored !== '' && $secret_header !== '' && hash_equals($stored, $secret_header)) {
        return true;
    }

    return false;
}
