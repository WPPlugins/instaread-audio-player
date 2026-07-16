<?php
/**
 * Page-cache flush helper.
 *
 * When our config sync writes a new value for player_position / manage_posts /
 * anything else that affects rendered HTML, the customer's page-cache layer
 * (WP Rocket, LiteSpeed, W3TC, WP Super Cache, Nitropack, SG Optimizer, or
 * WordPress core object cache) will keep serving the OLD HTML until its TTL
 * expires or someone hits "Clear cache." That's a bad customer experience —
 * they change a setting in Studio and see nothing change on the site for hours.
 *
 * This helper best-efforts every popular WP cache system in one call. Each
 * layer is guarded by function_exists / class_exists so sites without a given
 * plugin are silent no-ops (never fatal, never a warning). Safe to call
 * repeatedly — flushing an already-empty cache is cheap.
 *
 * Called from:
 *   - sync-logic.php  (hourly cron + our push webhook, only when the pulled
 *     config actually differs from what's stored)
 *   - settings-mapper.php  (admin "Save" — always, since the admin explicitly
 *     changed something)
 */

if (!defined('ABSPATH')) {
    exit;
}

/**
 * Flush every page/object cache layer we know about. Silent on missing plugins.
 * Returns an array of {layer => 'flushed'|'skipped'|'error:...'} for optional
 * logging by the caller.
 *
 * @return array<string,string>
 */
function instaread_flush_page_cache() {
    $results = [];

    // WP Rocket — most common on managed hosts.
    if (function_exists('rocket_clean_domain')) {
        try {
            rocket_clean_domain();
            $results['wp_rocket'] = 'flushed';
        } catch (Throwable $e) {
            $results['wp_rocket'] = 'error:' . $e->getMessage();
        }
    } else {
        $results['wp_rocket'] = 'skipped';
    }

    // LiteSpeed Cache — bundled on LiteSpeed servers.
    if (class_exists('LiteSpeed_Cache_API') && method_exists('LiteSpeed_Cache_API', 'purge_all')) {
        try {
            LiteSpeed_Cache_API::purge_all();
            $results['litespeed'] = 'flushed';
        } catch (Throwable $e) {
            $results['litespeed'] = 'error:' . $e->getMessage();
        }
    } elseif (has_action('litespeed_purge_all')) {
        try {
            do_action('litespeed_purge_all');
            $results['litespeed'] = 'flushed';
        } catch (Throwable $e) {
            $results['litespeed'] = 'error:' . $e->getMessage();
        }
    } else {
        $results['litespeed'] = 'skipped';
    }

    // W3 Total Cache.
    if (function_exists('w3tc_flush_all')) {
        try {
            w3tc_flush_all();
            $results['w3tc'] = 'flushed';
        } catch (Throwable $e) {
            $results['w3tc'] = 'error:' . $e->getMessage();
        }
    } else {
        $results['w3tc'] = 'skipped';
    }

    // WP Super Cache.
    if (function_exists('wp_cache_clear_cache')) {
        try {
            wp_cache_clear_cache();
            $results['wp_super_cache'] = 'flushed';
        } catch (Throwable $e) {
            $results['wp_super_cache'] = 'error:' . $e->getMessage();
        }
    } else {
        $results['wp_super_cache'] = 'skipped';
    }

    // NitroPack.
    if (function_exists('nitropack_sdk_purge_all')) {
        try {
            nitropack_sdk_purge_all();
            $results['nitropack'] = 'flushed';
        } catch (Throwable $e) {
            $results['nitropack'] = 'error:' . $e->getMessage();
        }
    } else {
        $results['nitropack'] = 'skipped';
    }

    // SiteGround Optimizer.
    if (function_exists('sg_cachepress_purge_cache')) {
        try {
            sg_cachepress_purge_cache();
            $results['siteground'] = 'flushed';
        } catch (Throwable $e) {
            $results['siteground'] = 'error:' . $e->getMessage();
        }
    } else {
        $results['siteground'] = 'skipped';
    }

    // WordPress core object cache — safe universal fallback. This clears
    // transients + object cache but does NOT touch page-cache plugins that
    // maintain their own storage (that's what the checks above are for).
    if (function_exists('wp_cache_flush')) {
        try {
            wp_cache_flush();
            $results['core_object_cache'] = 'flushed';
        } catch (Throwable $e) {
            $results['core_object_cache'] = 'error:' . $e->getMessage();
        }
    }

    return $results;
}
