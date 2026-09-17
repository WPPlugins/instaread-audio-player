<?php
/**
 * Instaread WordPress API – permission / auth helpers
 *
 * 2026-09-17 (1.2.19): all shared-secret auth paths removed. This file
 * previously exposed a hardcoded X-Instaread-Secret header check whose
 * secret was identical across every install and shipped in wp.org's
 * public SVN. A security review from a partner (Will / Magnetic)
 * flagged that this credential authorised several REST endpoints,
 * including one (/callback) whose handler saved an attacker-supplied
 * JavaScript URL that the plugin then rendered as <script src> on
 * every article. See engineering-docs/features/remove-callback-endpoint-2026-09-17.md
 * for the full audit and the surface it closed.
 *
 * With 1.2.19 the plugin's REST surface is reachable ONLY by a
 * logged-in WP administrator on the customer's own site
 * (WordPress core's `current_user_can('manage_options')` check, which
 * in the REST context requires a valid X-WP-Nonce for the admin
 * session). No external caller can hit these endpoints anymore.
 *
 * Impact on the previous "audio-processor pushes sync on Approve"
 * flow: audio-processor's POST /wp-json/instaread/v1/sync now returns
 * 401. That's the safe failure mode — audio-processor already
 * tolerates non-2xx here and logs a warn (see
 * audioplayer-processor/apps/server/src/modules/partners/partners.service.ts
 * `pushSyncToWordPress` catch block). The plugin's hourly
 * `instaread_hourly_sync` cron + the plugin admin's own on-load
 * `/sync` call (from Submitted.tsx / SettingsManager.tsx) cover the
 * refresh path without needing external authenticated access.
 */

if (!defined('ABSPATH')) {
    exit;
}

/**
 * Check if the current request is allowed to access Instaread API.
 * Admin-only: valid WordPress admin session with the `manage_options`
 * capability. In the REST context this implicitly requires the caller
 * to send a valid X-WP-Nonce for the admin session — WordPress core
 * enforces that upstream of this check.
 *
 * @param WP_REST_Request|null $request Unused; kept for signature
 *                                       compatibility with the
 *                                       register_rest_route callback.
 * @return bool
 */
function instaread_wpapi_can_manage($request = null) {
    // $request is intentionally unused — see file header for the
    // rationale behind removing the shared-secret + per-site-secret
    // header check paths.
    unset($request);
    return current_user_can('manage_options');
}
