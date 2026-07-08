<?php
/**
 * Instaread WordPress API – shared permission / auth helpers
 * Use for REST routes, future webhooks, or CLI so behaviour is consistent.
 */

if (!defined('ABSPATH')) {
    exit;
}

/**
 * Shared secret used by Instaread's backend to trigger sync remotely.
 *
 * Same value is hardcoded in the Audio Processor
 * (audioplayer-processor/apps/server/src/modules/partners/partners.service.ts)
 * so the plugin can recognize approval-triggered sync pushes without any
 * per-partner registration handshake. If this ever leaks, replay against
 * /sync only refreshes the plugin's settings from Instaread's backend
 * (bounded blast radius); we can rotate by shipping a plugin release with a
 * new value and updating the Audio Processor at the same time.
 */
if (!defined('INSTAREAD_WP_SYNC_SHARED_SECRET')) {
    define('INSTAREAD_WP_SYNC_SHARED_SECRET', 'iPBXEwe2CAm71VkUtGkkPvbDoceBdG0FwUZDi7i8pg8-hKQoyet28cSjErjf_YGz');
}

/**
 * Check if the current request is allowed to access Instaread API.
 * - Logged-in user with manage_options, or
 * - Valid X-Instaread-Secret header matching the per-site option
 *   INSTAREAD_OPTION_API_SECRET (per-partner secret, currently unused
 *   in production), or
 * - Valid X-Instaread-Secret header matching the shared
 *   INSTAREAD_WP_SYNC_SHARED_SECRET constant (used by Instaread's
 *   Audio Processor to push sync on approval).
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
    if ($secret_header === '' || $secret_header === null) {
        return false;
    }

    $stored = get_option(INSTAREAD_OPTION_API_SECRET, '');
    if ($stored !== '' && hash_equals($stored, $secret_header)) {
        return true;
    }

    if (hash_equals(INSTAREAD_WP_SYNC_SHARED_SECRET, $secret_header)) {
        return true;
    }

    return false;
}
