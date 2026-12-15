<?php
/**
 * Instaread Audio Player — site optimizer compatibility layer.
 *
 * Tells popular performance, CDN, and asset-rewriting plugins to leave the
 * Instaread player script alone (preventive), and on plugin upgrade clears
 * the minified-JS caches those plugins keep so an updated player URL is
 * picked up without manual intervention (reactive).
 *
 * Two layers:
 *
 *   1. instaread_register_optimizer_exclusions() — registered at plugin
 *      bootstrap. Adds filters to WP Rocket, Autoptimize, W3 Total Cache,
 *      LiteSpeed Cache, SiteGround Optimizer, Hummingbird, NitroPack,
 *      Swift Performance, Flying Scripts, Asset CleanUp Pro, and Cloudflare
 *      Rocket Loader to exclude any URL containing "instaread.co". Also
 *      strips SRI integrity/crossorigin attributes injected by CDN/SRI
 *      plugins that go stale when the remote JS updates.
 *
 *   2. instaread_maybe_clear_cache_on_upgrade() — runs at plugin bootstrap
 *      in the main request context only (skips AJAX/REST/cron/CLI). Detects
 *      a version change via stored option, acquires a transient mutex so
 *      only one PHP-FPM worker runs the clear, then calls each supported
 *      optimizer's JS-minify-cache purge. Page caches are NOT touched by
 *      default (opt-in via INSTAREAD_CLEAR_PAGE_CACHE_ON_UPGRADE constant)
 *      because a full purge causes a thundering herd on high-traffic sites.
 *      OPcache is invalidated unconditionally so freshly-written PHP loads
 *      on the next request.
 *
 * Patterned after the MU-plugin distribution's instaread-core.php (which
 * runs the same logic for self-hosted partners). All function and class
 * calls are guarded with function_exists / class_exists / method_exists,
 * and the whole reactive block is wrapped in try/catch so a misbehaving
 * third-party plugin can never break our load.
 *
 * @package InstareadAudioPlayer
 */

if (!defined('ABSPATH')) {
    exit;
}

// String fragment present in every Instaread script URL — used as the
// "exclude any URL containing X" pattern for optimizer filters.
if (!defined('INSTAREAD_SCRIPT_EXCLUDE_PATTERN')) {
    define('INSTAREAD_SCRIPT_EXCLUDE_PATTERN', 'instaread');
}

// WP option key tracking the last installed plugin version. Used to detect
// upgrades and trigger the one-time cache clear.
if (!defined('INSTAREAD_VERSION_OPTION_KEY')) {
    define('INSTAREAD_VERSION_OPTION_KEY', 'instaread_installed_version');
}

// Transient mutex key — only ONE PHP worker runs the cache clear on upgrade.
// Expires in 60 seconds as a safety net against crashes mid-clear.
if (!defined('INSTAREAD_CACHE_CLEAR_LOCK_KEY')) {
    define('INSTAREAD_CACHE_CLEAR_LOCK_KEY', 'instaread_cache_clearing');
}

/**
 * Append a value to a WP filter that expects an array. No-op if the value
 * is already present. Safe to call against optimizers that aren't installed
 * — the filter simply won't fire.
 *
 * @param string $filter WP filter name.
 * @param string $value  Value to add (URL fragment or script handle).
 */
function instaread_add_array_exclusion($filter, $value) {
    add_filter($filter, function ($excluded) use ($value) {
        if (!is_array($excluded)) {
            $excluded = [];
        }
        if (!in_array($value, $excluded, true)) {
            $excluded[] = $value;
        }
        return $excluded;
    });
}

/**
 * Register every optimizer exclusion filter we know about. Called once at
 * plugin bootstrap from instaread.php.
 *
 * Behavior is preventive: it tells optimizers "don't touch URLs containing
 * 'instaread.co' / scripts with our handle." Optimizers that aren't
 * installed silently ignore the filters.
 */
function instaread_register_optimizer_exclusions() {
    $pattern = INSTAREAD_SCRIPT_EXCLUDE_PATTERN;

    // --- WP Rocket ---
    instaread_add_array_exclusion('rocket_exclude_js', $pattern);
    instaread_add_array_exclusion('rocket_delay_js_exclusions', $pattern);
    instaread_add_array_exclusion('rocket_exclude_defer_js', $pattern);
    instaread_add_array_exclusion('rocket_cdn_reject_files', $pattern);

    // --- Autoptimize ---
    // autoptimize_filter_js_exclude expects a comma-separated string
    add_filter('autoptimize_filter_js_exclude', function ($excluded) use ($pattern) {
        return (is_string($excluded) ? $excluded : '') . ', ' . $pattern;
    });
    instaread_add_array_exclusion('autoptimize_filter_js_defer_not_aggregate', $pattern);

    // --- W3 Total Cache ---
    add_filter('w3tc_minify_js_do_tag_minification', function ($do, $script_tag) use ($pattern) {
        return strpos((string) $script_tag, $pattern) !== false ? false : $do;
    }, 10, 2);
    add_filter('w3tc_cdn_reject_request', function ($reject, $url) use ($pattern) {
        return strpos((string) $url, $pattern) !== false ? true : $reject;
    }, 10, 2);

    // --- LiteSpeed Cache ---
    instaread_add_array_exclusion('litespeed_optimize_js_excludes', $pattern);
    instaread_add_array_exclusion('litespeed_optm_js_defer_exc', $pattern);

    // --- SiteGround Optimizer ---
    // Real filter names per sg-cachepress/trunk/core/Combinator/Js_Combinator.php
    // (no 'd' on combine_exclude — common typo trap).
    instaread_add_array_exclusion('sgo_javascript_combine_excluded_external_paths', 'instaread.co');
    instaread_add_array_exclusion('sgo_javascript_combine_excluded_external_paths', 's3.us-east-1.amazonaws.com/instaread-scripts');
    foreach (['instaread-partner-js', 'instaread-player'] as $marker) {
        instaread_add_array_exclusion('sgo_javascript_combine_excluded_inline_content', $marker);
    }

    // --- Hummingbird (WPMU Dev) ---
    // Covers MINIFICATION only. Hummingbird's "Delay JavaScript" is a separate
    // feature that never consults this filter — see
    // instaread_hummingbird_exclude_from_delay_js() below for that half.
    add_filter('wphb_minify_resource', function ($minify, $handle) {
        return strpos((string) $handle, 'instaread') !== false ? false : $minify;
    }, 10, 2);

    // --- Perfmatters ---
    // The data-perfmatters-exclude* attributes on our tag are NOT the
    // documented mechanism — Perfmatters exposes exclusions through settings,
    // "quick exclusions", and this filter. Keep the attributes (harmless, and
    // some builds read them) but register the supported hook as well.
    //
    // Why this is the mobile bug: the delay loader holds every script until a
    // user interaction (keydown/mousedown/mousemove/wheel/touch*) or a ~15s
    // timer. On desktop an incidental mousemove releases it almost at once, so
    // the player looks fine. On mobile there is no mousemove — nothing fires
    // until the reader deliberately touches the screen, and our slot is below
    // the fold, so it stays blank (redcarpet-fashionawards, 2026-10-09;
    // reconfirmed 2026-10-16).
    //
    // Filter contract per Perfmatters docs: receives an array of delayed
    // script identifiers, return it with ours removed.
    add_filter('perfmatters_delayed_scripts', function ($scripts) use ($pattern) {
        if (!is_array($scripts)) {
            return $scripts;
        }
        foreach ($scripts as $key => $script) {
            if (is_string($script) && strpos($script, $pattern) !== false) {
                unset($scripts[$key]);
            }
        }
        return array_values($scripts);
    });

    // --- NitroPack ---
    instaread_add_array_exclusion('nitropack_js_exclude_patterns', $pattern);

    // --- Swift Performance ---
    instaread_add_array_exclusion('swift_performance_exclude_from_minify', $pattern);
    instaread_add_array_exclusion('swift_performance_exclude_from_merge', $pattern);

    // --- Flying Scripts (WP Speed Matters) ---
    instaread_add_array_exclusion('flying_scripts_excluded_patterns', $pattern);

    // --- Asset CleanUp Pro ---
    instaread_add_array_exclusion('wpacu_get_js_hrefs_to_ignore_minification', $pattern);

    // --- Generic safety net: strip SRI integrity/crossorigin attrs from any
    //     instaread script tag, since they go stale when the remote JS updates.
    add_filter('script_loader_tag', function ($tag, $handle) use ($pattern) {
        if (strpos((string) $tag, $pattern) === false) {
            return $tag;
        }
        $tag = preg_replace('/\s+integrity="[^"]*"/', '', $tag);
        $tag = preg_replace('/\s+crossorigin="[^"]*"/', '', $tag);
        return $tag;
    }, PHP_INT_MAX, 2);

    // --- Delay-JS type-rewrite repair (defensive) ---
    // Several optimizers "delay" a script by rewriting its `type` to a private
    // value and stashing the real one in a data attribute, replaying it after
    // the first user interaction. A tag with an unrecognized `type` is inert —
    // the browser neither fetches nor executes it — and our custom element
    // registers on module execution, so it misses its upgrade window and the
    // slot stays blank. On mobile that is near-permanent: the release is tied
    // to touch/mousemove, and our slot sits below the fold.
    //
    // The filters and settings exclusions above are the primary fix. This is
    // the fallback for when one does not land (older build, different option
    // key, multisite, settings reset): restore the real type from whichever
    // data attribute the optimizer parked it in.
    //
    //   Hummingbird  type="wphb-delay-type"  data-wphb-type="module"
    //   Perfmatters  type="pmdelayedscript"  data-perfmatters-type="module"
    //
    // Only fires on OUR tags, so a customer's deliberate delay of any other
    // script is untouched.
    add_filter('script_loader_tag', function ($tag, $handle) use ($pattern) {
        $tag = (string) $tag;
        if (strpos($tag, $pattern) === false) {
            return $tag;
        }

        $delayers = [
            'wphb-delay-type' => 'data-wphb-type',
            'pmdelayedscript' => 'data-perfmatters-type',
        ];

        foreach ($delayers as $delayed_type => $stash_attr) {
            if (strpos($tag, $delayed_type) === false) {
                continue;
            }
            // Recover the original type, defaulting to module (what we emit).
            $original = 'module';
            if (preg_match('/\s' . preg_quote($stash_attr, '/') . '=["\']([^"\']+)["\']/', $tag, $m)) {
                $original = $m[1];
            }
            $tag = preg_replace(
                '/\stype=["\']' . preg_quote($delayed_type, '/') . '["\']/',
                ' type="' . esc_attr($original) . '"',
                $tag
            );
            $tag = preg_replace('/\s' . preg_quote($stash_attr, '/') . '=["\'][^"\']*["\']/', '', $tag);
        }

        return $tag;
    }, PHP_INT_MAX, 2);
}

/**
 * Exclude the Instaread player script from Hummingbird's "Delay JavaScript".
 *
 * WHY THIS WRITES TO ANOTHER PLUGIN'S SETTINGS
 * --------------------------------------------
 * Every other optimizer in this file is handled with a filter, which is
 * declarative and persists nothing. Hummingbird's delay-JS offers no such
 * filter: its exclusion list lives only in stored settings, read directly by
 * the page parser. Writing to that list is the ONLY way to self-exclude.
 *
 * WHAT GOES WRONG WITHOUT IT
 * --------------------------
 * Delay-JS rewrites our tag's `type`:
 *
 *     emitted:  <script type="module"           async crossorigin src="…">
 *     served:   <script type="wphb-delay-type" data-wphb-type="module" …>
 *
 * A script with an unrecognized `type` is inert — the browser neither fetches
 * nor executes it, so the request never appears in the Network panel at all.
 * Hummingbird intends to restore the real type on first user interaction, but
 * our custom element registers on module execution and misses its upgrade
 * window, so the player slot stays blank. Same failure mode as Perfmatters
 * (see player-injector.php), except Perfmatters honors an opt-out ATTRIBUTE
 * and Hummingbird does not — hence this settings-level approach.
 * (notyouraverageamerican, 2026-10-16.)
 *
 * SAFETY
 * ------
 *   - No-ops entirely unless Hummingbird is active AND delay_js is enabled.
 *   - ADDITIVE ONLY. Never removes or reorders the customer's own entries.
 *   - Idempotent: re-running makes no further writes, so no option churn and
 *     no autoload bloat on every page load.
 *   - Writes at most once per settings state; a short-circuit on the
 *     already-present check means the steady-state cost is two array reads.
 *   - Wrapped in try/catch — a Hummingbird API change must never break the
 *     host site.
 *
 * Hooked late on `init` so Hummingbird's classes are certain to be loaded.
 */
function instaread_hummingbird_exclude_from_delay_js() {
    try {
        if (!class_exists('Hummingbird\\Core\\Settings')) {
            return;
        }

        $settings = 'Hummingbird\\Core\\Settings';
        if (!method_exists($settings, 'get_setting') || !method_exists($settings, 'update_setting')) {
            return;
        }

        // Only act when Delay JavaScript is actually switched on. If the
        // customer never enabled it there is nothing to exclude from, and we
        // should not touch their settings.
        $delay_enabled = call_user_func([$settings, 'get_setting'], 'delay_js', 'minify');
        if (empty($delay_enabled)) {
            return;
        }

        $changed = false;

        // 1) Keyword exclusions — a newline-separated STRING in Hummingbird's
        //    schema ('delay_js_exclusions' => ''). Matching is substring-based,
        //    so the bare pattern covers both the S3 script and the player API.
        $keywords = call_user_func([$settings, 'get_setting'], 'delay_js_exclusions', 'minify');
        if (!is_string($keywords)) {
            $keywords = '';
        }
        $lines = preg_split('/\r\n|\r|\n/', $keywords, -1, PREG_SPLIT_NO_EMPTY);
        if (!is_array($lines)) {
            $lines = [];
        }
        $lines = array_map('trim', $lines);
        if (!in_array(INSTAREAD_SCRIPT_EXCLUDE_PATTERN, $lines, true)) {
            $lines[] = INSTAREAD_SCRIPT_EXCLUDE_PATTERN;
            call_user_func(
                [$settings, 'update_setting'],
                'delay_js_exclusions',
                implode("\n", $lines),
                'minify'
            );
            $changed = true;
        }

        // 2) File exclusions — an ARRAY in Hummingbird's schema
        //    ('delay_js_files_exclusion' => array()). Belt and braces: some
        //    Hummingbird builds consult this list rather than the keywords.
        $files = call_user_func([$settings, 'get_setting'], 'delay_js_files_exclusion', 'minify');
        if (!is_array($files)) {
            $files = [];
        }
        if (!in_array(INSTAREAD_SCRIPT_EXCLUDE_PATTERN, $files, true)) {
            $files[] = INSTAREAD_SCRIPT_EXCLUDE_PATTERN;
            call_user_func(
                [$settings, 'update_setting'],
                'delay_js_files_exclusion',
                $files,
                'minify'
            );
            $changed = true;
        }

        // Clear Hummingbird's generated asset cache so pages stop serving the
        // rewritten tag immediately rather than at natural cache expiry.
        if ($changed && class_exists('Hummingbird\\Core\\Utils')) {
            $utils = 'Hummingbird\\Core\\Utils';
            if (method_exists($utils, 'get_module')) {
                try {
                    $minify = call_user_func([$utils, 'get_module'], 'minify');
                    if (is_object($minify) && method_exists($minify, 'clear_cache')) {
                        $minify->clear_cache(false);
                    }
                } catch (\Throwable $e) {
                    // non-fatal — the exclusion is written either way
                }
            }
        }
    } catch (\Throwable $e) {
        // A Hummingbird API change must never break the host site's load.
    }
}
add_action('init', 'instaread_hummingbird_exclude_from_delay_js', 99);

/**
 * Detect plugin upgrade and clear stale JS-minify caches once per version
 * bump. Safety:
 *   - Skips AJAX, REST API, cron, WP-CLI to avoid race conditions
 *   - Transient mutex so only one PHP worker actually runs the clear
 *   - Version option stored BEFORE clear — partial failures don't retry
 *   - Every plugin API call guarded with function_exists / class_exists
 *   - Whole block wrapped in try/catch — exceptions logged, never surfaced
 *
 * Called from instaread.php on every page load. The work only happens
 * when the stored version is older than the current PLUGIN constant, so
 * the steady-state cost is one get_option lookup.
 */
function instaread_maybe_clear_cache_on_upgrade() {
    if (
        wp_doing_ajax()
        || wp_doing_cron()
        || (defined('REST_REQUEST') && REST_REQUEST)
        || (defined('WP_CLI') && WP_CLI)
    ) {
        return;
    }

    if (!defined('INSTAREAD_PLUGIN_VERSION')) {
        return;
    }

    $current = INSTAREAD_PLUGIN_VERSION;
    $stored  = get_option(INSTAREAD_VERSION_OPTION_KEY, '0');

    if (!version_compare($stored, $current, '<')) {
        return;
    }

    if (get_transient(INSTAREAD_CACHE_CLEAR_LOCK_KEY)) {
        return;
    }
    set_transient(INSTAREAD_CACHE_CLEAR_LOCK_KEY, 1, 60);

    // Store version FIRST so partial failures don't retry forever.
    update_option(INSTAREAD_VERSION_OPTION_KEY, $current, false);

    instaread_clear_optimizer_caches();

    // OPcache: reset unconditionally on upgrade so the freshly-written PHP
    // files load on the next request. Without this, an admin sees the new
    // Version header in instaread.php but the running code stays on the
    // pre-upgrade version forever (until the OPcache TTL expires or PHP
    // is restarted).
    if (function_exists('opcache_reset')) {
        @opcache_reset();
    }

    delete_transient(INSTAREAD_CACHE_CLEAR_LOCK_KEY);
}

/**
 * Clear minified/combined JS caches across every supported optimizer.
 * Page caches are NOT touched by default — opt in by defining
 * INSTAREAD_CLEAR_PAGE_CACHE_ON_UPGRADE = true in wp-config.php.
 *
 * Every block is independently guarded. A failure in one optimizer never
 * blocks the others. The whole function is wrapped in try/catch as a
 * final safety net.
 */
function instaread_clear_optimizer_caches() {
    $clear_page_cache = defined('INSTAREAD_CLEAR_PAGE_CACHE_ON_UPGRADE')
        && constant('INSTAREAD_CLEAR_PAGE_CACHE_ON_UPGRADE');

    try {
        // --- WP Rocket (JS minify only) ---
        if (function_exists('rocket_clean_minify')) {
            rocket_clean_minify('js');
        }

        // --- WP Rocket page cache (opt-in) ---
        if ($clear_page_cache) {
            if (function_exists('rocket_clean_domain')) {
                rocket_clean_domain();
            }
            if (function_exists('rocket_clean_files')) {
                rocket_clean_files(home_url('/'));
            }
            if (function_exists('flush_rocket_htaccess')) {
                flush_rocket_htaccess();
            }
        }

        // --- Autoptimize ---
        if (class_exists('autoptimizeCache') && method_exists('autoptimizeCache', 'clearall')) {
            autoptimizeCache::clearall();
        }

        // --- Redis / Memcached object cache (opt-in only) ---
        if ($clear_page_cache && function_exists('wp_using_ext_object_cache') && wp_using_ext_object_cache()) {
            if (function_exists('wp_cache_flush')) {
                wp_cache_flush();
            }
        }

        // --- W3 Total Cache (minify only) ---
        if (function_exists('w3tc_flush_minify')) {
            w3tc_flush_minify();
        }

        // --- LiteSpeed Cache (CSS/JS only) ---
        if (class_exists('LiteSpeed_Cache_API') && method_exists('LiteSpeed_Cache_API', 'purge')) {
            LiteSpeed_Cache_API::purge('css_js');
        }

        // --- Swift Performance ---
        if (class_exists('Swift_Performance_Cache') && method_exists('Swift_Performance_Cache', 'clear_assets_cache')) {
            Swift_Performance_Cache::clear_assets_cache();
        }

        // --- NitroPack (full purge required — caches HTML AND proxies scripts) ---
        $nitro_detected = class_exists('NitroPack\\WordPress\\NitroPack')
            || class_exists('NitroPack\\NitroPack')
            || function_exists('nitropack_sdk_purge_all')
            || function_exists('nitropack_purge_all');

        // ⚠️ This is the one FULL page purge in this function that is not behind
        // $clear_page_cache, and that is deliberate: NitroPack proxies our JS as
        // well as caching HTML, so an asset-only clear leaves the old player
        // script being served after an upgrade.
        //
        // It is still routed through the same escape hatch as the sync/save
        // purges (see includes/cache-helpers.php), so a partner who cannot
        // absorb a full purge opts out of ALL of ours, not just some of them.
        // ⭐ Staging does not apply here — NitroPack exposes no per-URL purge we
        // use, so this stays all-or-nothing. It runs once, on plugin upgrade.
        if ($nitro_detected && !apply_filters('instaread_disable_page_cache_flush', false, 'upgrade')) {
            if (function_exists('nitropack_sdk_purge_all')) {
                @nitropack_sdk_purge_all();
            }
            if (function_exists('nitropack_purge_all')) {
                @nitropack_purge_all();
            }
            do_action('nitropack_integration_purge_all');
            if (class_exists('NitroPack\\WordPress\\NitroPack')) {
                try {
                    $instance = call_user_func(['NitroPack\\WordPress\\NitroPack', 'getInstance']);
                    if (is_object($instance)) {
                        if (method_exists($instance, 'purgeAllCache')) {
                            $instance->purgeAllCache();
                        } elseif (method_exists($instance, 'purgeCache')) {
                            $instance->purgeCache();
                        }
                    }
                } catch (\Throwable $e) {
                    // non-fatal
                }
            }
        }

        // --- SiteGround Optimizer (opt-in) ---
        if ($clear_page_cache) {
            if (function_exists('sg_cachepress_purge_cache')) {
                @sg_cachepress_purge_cache();
            }
            if (class_exists('SiteGround_Optimizer\\Supercacher\\Supercacher')) {
                try {
                    $sg = 'SiteGround_Optimizer\\Supercacher\\Supercacher';
                    if (method_exists($sg, 'purge_everything')) {
                        call_user_func([$sg, 'purge_everything']);
                    } elseif (method_exists($sg, 'purge_cache')) {
                        call_user_func([$sg, 'purge_cache']);
                    }
                } catch (\Throwable $e) {
                    // non-fatal
                }
            }
            do_action('sg_cachepress_purge_cache');
            do_action('siteground_optimizer_flush_cache');
        }

        // Plugins without a targeted JS-only purge API (Hummingbird, WP Super
        // Cache, Cache Enabler, Breeze, Comet Cache) are intentionally skipped.
        // Their page caches will naturally serve correct content because the
        // exclusion filters above prevent our scripts from being aggregated.

    } catch (\Throwable $e) {
        // Any unexpected error is intentionally swallowed — a broken cache
        // plugin must NEVER break the host site's page load.
    }
}

/**
 * Force WordPress to auto-update this plugin regardless of the per-plugin
 * toggle. Customers don't have to manually opt in on the Plugins page.
 *
 * Trade-off: we ship a buggy version → every customer breaks at once.
 * Acceptable for this plugin because we own the release pipeline end-to-end
 * (SVN tag is the canonical version) and we run a CI build + manual smoke
 * test on every release.
 *
 * Filter signature: ($update, $item) — return true to force update, false
 * to suppress, $update to defer to existing behavior.
 *
 * @param bool|null $update Existing decision from earlier filters.
 * @param object    $item   stdClass with at least ->plugin set.
 * @return bool
 */
function instaread_force_auto_update($update, $item) {
    if (!is_object($item) || empty($item->plugin)) {
        return $update;
    }
    if (strpos((string) $item->plugin, 'instaread-audio-player') !== false) {
        return true;
    }
    return $update;
}
add_filter('auto_update_plugin', 'instaread_force_auto_update', 10, 2);
