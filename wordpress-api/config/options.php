<?php
/**
 * Instaread WordPress API – option names and defaults
 * Single place to add or change stored options. Use these constants/helpers in handlers and admin.
 */

if (!defined('ABSPATH')) {
    exit;
}

if (!defined('INSTAREAD_WPAPI_OPTIONS_LOADED')) {
    define('INSTAREAD_WPAPI_OPTIONS_LOADED', true);
}

/** Option key for main player/settings array (synced with Instaread, used by injector). */
const INSTAREAD_OPTION_SETTINGS = 'instaread_player_settings';

/** Option key for “plugin has been configured at least once”. */
const INSTAREAD_OPTION_CONFIGURED = 'instaread_configured';

/** Option key for a per-site API secret. Legacy: was consulted by
 *  instaread_wpapi_can_manage() prior to 1.2.19 for header-based
 *  server-to-server auth. That code path has been removed; the option
 *  still exists so on-uninstall cleanup can delete lingering values
 *  from older installs. Not read at runtime any more. */
const INSTAREAD_OPTION_API_SECRET = 'instaread_api_secret';

/** Option key for remote Instaread API base URL. */
const INSTAREAD_OPTION_REMOTE_API_URL = 'instaread_remote_api_url';

/** Option key for HMAC webhook signing secret (server-to-server, set by Instaread backend on registration). */
const INSTAREAD_OPTION_WEBHOOK_SECRET = 'instaread_webhook_secret';

/**
 * Default value for player settings (subset used when option is empty).
 * Full defaults for form data live in the React app; this is for PHP-side fallbacks.
 */
function instaread_wpapi_default_settings() {
    return [
        'publication'       => '',
        'website_name'      => '',
        'website_url'       => '',
        'email'             => '',
        'voices'            => [],
        'player_type'       => 'acoustic_player',
        'appearance'        => 'Light',
        'player_theme'      => 'Classic',
        'color'             => '#9266D8',
        'display_ads'       => true,
        'voice_ads'         => true,
        'player_label'      => 'Listen to this article',
        'disclaimer_enabled' => false,
        'disclaimer_text'   => '',
        'show_attribution'  => false,
        'show_audio_coming_soon' => true,
        'show_floating_player' => true,
        'waveform_auto_derived' => true,
        'use_custom_position' => false,
        'injection_rules'   => [],
        'manage_posts'      => ['option' => 'enable_all'],
        // Per-post-type enable map. Keys are WordPress post type slugs; values
        // are booleans. Only post types with `true` here receive the player
        // slot. `post` is the safe default so existing sites see no behavior
        // change on upgrade (the injector's older code hardcoded
        // `$post->post_type !== 'post'` bail; this preserves that semantic).
        // Admin UI in ManagePosts.tsx renders a checkbox for each public post
        // type on the site (post, page, and any CPTs). Home-page templates
        // are ALWAYS excluded regardless of this map — see the
        // `is_front_page() || is_home()` hard guard in
        // includes/player-injector.php::inject_player().
        'enabled_post_types' => ['post' => true],
    ];
}
