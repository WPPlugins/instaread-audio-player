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
 *   - settings-handler.php  (admin "Save", when the settings actually changed)
 *
 * ⚠️ This purges the WHOLE site, every URL, not just the pages we inject into.
 * On a large site that is a thundering herd — see the warning on the stampede
 * guard inside the function, and
 * engineering-docs/runbooks/page-cache-purge-stampede.md.
 *
 * @param string $context 'sync' (automatic, throttled) or 'admin-save'
 *                        (explicit, never throttled).
 */

if (!defined('ABSPATH')) {
    exit;
}

// ⛔⛔ These MUST stay above every use, including the add_action() calls at the
// bottom of this file. PHP hoists function DECLARATIONS but not define() calls,
// so a constant used at file scope before this block is an undefined constant —
// which in PHP 8 is a fatal Error, i.e. a white screen on every page load of
// every site that upgrades. php -l does NOT catch it; it is a runtime lookup.
if (!defined('INSTAREAD_DEFER_HOOK'))      { define('INSTAREAD_DEFER_HOOK', 'instaread_deferred_page_cache_flush'); }
if (!defined('INSTAREAD_PURGE_HOOK'))      { define('INSTAREAD_PURGE_HOOK', 'instaread_staged_purge'); }
if (!defined('INSTAREAD_PURGE_JOB'))       { define('INSTAREAD_PURGE_JOB', 'instaread_purge_job'); }
// ⭐ Staged-purge pacing. Our purge is CHEAP; the REBUILD is what costs. The
// origin pays for it over the following hours and we can neither measure nor
// control that, so the ONLY lever we have is the RATE at which we invalidate.
// 25 per 120s is ~12 pages/min. Measured on a partner 2026-12-15: an uncached
// render cost 2.80s TTFB against 0.29s cached, i.e. ~10x the PHP worker time
// per request. The previous 100/60s (~96/min) overwhelmed that origin and the
// site returned 503s for ~30 min. Fast origins can opt back up via the
// instaread_purge_batch_size / instaread_purge_interval filters.
if (!defined('INSTAREAD_PURGE_BATCH'))     { define('INSTAREAD_PURGE_BATCH', 25); }
if (!defined('INSTAREAD_PURGE_INTERVAL'))  { define('INSTAREAD_PURGE_INTERVAL', 120); }
// ⭐ Stage at ANY size. This was 1000, which meant a 400-page site on a slow
// origin still took an all-at-once purge_all() and failed identically. Site
// SIZE was never the risk — origin SPEED is, and we cannot see that from here,
// so staging is now the default path for everyone. A full purge remains only
// where staging would evict nothing (see instaread_can_purge_per_post).
// 0 still disables staging outright, via instaread_purge_stage_threshold.
if (!defined('INSTAREAD_PURGE_STAGE_MIN')) { define('INSTAREAD_PURGE_STAGE_MIN', 1); }

/**
 * Flush every page/object cache layer we know about. Silent on missing plugins.
 * Returns an array of {layer => 'flushed'|'skipped'|'error:...'} for optional
 * logging by the caller.
 *
 * @return array<string,string>
 */
function instaread_flush_page_cache($context = 'sync') {
    $results = [];

    // ⚠️⚠️ A full purge is cheap on a small site and ruinous on a large one.
    // Dumping every cached page at once sends ALL traffic to PHP in the same
    // moment. Measured on a ~16k-URL partner behind CloudLinux LVE 2026-12-15:
    // an uncached render cost ~10x the worker time of a cached one (2.80s vs
    // 0.29s TTFB), and the ceiling reached first was the account's DATABASE,
    // not PHP — MariaDB there is the LVE-governed build (10.11.20-cll-lve) and
    // connections hung 40-55s before returning "Error establishing a database
    // connection".
    //
    // ⭐⭐⭐ The 503s were the SECOND-order effect, which is why they misled us
    // for hours: a worker blocked on a database connection is not a free
    // worker, so the entry-process pool fills and LiteSpeed starts rejecting
    // new requests. Raising the PHP time limit or the EP cap alone would not
    // have helped — more workers would simply queue on the same database.
    //
    // ⛔ Do NOT blame the opcode cache being disabled. An earlier version of
    // this comment did, and it was wrong: another partner runs opcache OFF on
    // the same PHP version and is fine. A setting being unusual is not
    // evidence that it is causal.
    //
    // See engineering-docs/runbooks/page-cache-purge-stampede.md.
    //
    // The staged purge below handles this automatically by site size, so this
    // filter is only a last-resort escape hatch for a site that still cannot
    // cope. The config keeps syncing and rendering either way; it just becomes
    // visible as the cache expires, or when the admin purges by hand.
    //
    // ⚠️ Deliberately a FILTER and not a stored option, and deliberately NOT in
    // the dashboard. A "don't clear my cache" toggle a publisher can flip means
    // their own player changes silently stop appearing for up to their TTL
    // (7 days on the partner above) — a worse support problem than the one it
    // solves. A filter lives in a snippet someone can grep for; a stored option
    // is invisible state that no screen reveals.
    // ⭐ A wp-config.php constant, checked FIRST and separately from the filter.
    // Measured 2026-12-15: a filter ALONE is not a reliable kill switch. A
    // snippet plugin (WPCode et al.) does not execute on REST requests, and our
    // own settings Save IS a REST route (wordpress-api/routes/rest-routes.php),
    // so the escape hatch was silently absent on the one path that most needed
    // it. A constant in wp-config.php is loaded before WordPress itself on
    // EVERY request type — web, admin, REST and cron alike — and is still
    // greppable rather than invisible stored state.
    if (defined('INSTAREAD_DISABLE_PAGE_CACHE_FLUSH') && INSTAREAD_DISABLE_PAGE_CACHE_FLUSH) {
        return ['disabled' => 'constant'];
    }
    if (apply_filters('instaread_disable_page_cache_flush', false, $context)) {
        return ['disabled' => 'skipped'];
    }

    // Rate-limit the automatic (cron/sync) purges so a run of config changes
    // cannot dump the whole cache repeatedly.
    //
    // ⭐ The CHECK and the RECORD are deliberately separate:
    //   - only a 'sync' can be BLOCKED by the window. An explicit admin Save is
    //     never blocked — someone is watching and expects to see their change.
    //   - but EVERY purge, admin Save included, records its timestamp. If a Save
    //     did not record, a sync landing a second later would read a stale
    //     timestamp and dump the whole cache a second time, which is the exact
    //     back-to-back purge this limit exists to prevent.
    //
    // ⚠️ Deliberately an OPTION, not a transient: this function ends with
    // wp_cache_flush(), and on a site with an object-cache.php drop-in that
    // would wipe its own throttle transient, so the limit would never hold.
    // ⚠️ An explicit allowlist, not `!== 'admin-save'`. Only an automatic sync
    // is repeatable enough to be worth throttling; 'admin-save' and 'deferred'
    // must both pass. If 'deferred' could be throttled it would re-derive its
    // own target from the purge that just happened and push itself out by
    // another window, over and over.
    $window = (int) apply_filters('instaread_page_cache_flush_interval', 15 * MINUTE_IN_SECONDS, $context);
    if ($context === 'sync' && $window > 0) {
        $last = (int) get_option('instaread_last_cache_flush', 0);
        if ($last > 0 && (time() - $last) < $window) {
            // ⭐⭐ A throttled purge is DEFERRED, never dropped. By the time we
            // are called the caller has ALREADY written the new config to
            // wp_options, and the next hourly sync will see nothing left to
            // change — so a bare `return` here means that edit is never
            // purged for and stays invisible until the TTL expires (7 days on
            // the partner in the runbook). That is the very problem this file
            // exists to solve, and it lands on the ordinary case of a
            // publisher making two edits in a row.
            //
            // ⭐ The target is derived from $last, not from now, so every
            // throttled sync inside one window aims at the same moment and
            // they collapse into a single purge instead of a chain.
            instaread_defer_page_cache_flush($last + $window + 5);
            return ['throttled' => 'deferred'];
        }
    }
    update_option('instaread_last_cache_flush', time(), false);

    // On a large site, purging every URL at once is a thundering herd: all
    // traffic reaches PHP in the same moment. Spread it instead — purge a slice
    // per cron tick, so only a handful of pages are cold at any time and the
    // rest keep serving from cache. Purging is cheap; REBUILDING is what costs,
    // and this is the knob that controls how much rebuilding happens at once.
    if (instaread_should_stage_purge()) {
        instaread_start_staged_purge();
        $results['staged'] = 'scheduled';
        return $results;
    }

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


// ---------------------------------------------------------------------------
// Deferred flush — the "throttled, not dropped" path
// ---------------------------------------------------------------------------

/**
 * Re-run the flush once the rate-limit window has passed.
 *
 * Clear-then-schedule keeps exactly one deferred flush pending: several
 * throttled syncs in the same window all pass the same target timestamp, so
 * they collapse into one purge rather than queueing up behind each other.
 *
 * @param int $timestamp When to run. Floored to now+5s so a clock skew or a
 *                       stale stored timestamp can never schedule into the past.
 */
function instaread_defer_page_cache_flush($timestamp) {
    $timestamp = max(time() + 5, (int) $timestamp);
    wp_clear_scheduled_hook(INSTAREAD_DEFER_HOOK);
    wp_schedule_single_event($timestamp, INSTAREAD_DEFER_HOOK);
}

/**
 * Runs the purge the throttle postponed. The 'deferred' context is not
 * throttled (see the allowlist above) but is still subject to the disable
 * filter and still stages on a large site.
 */
function instaread_run_deferred_page_cache_flush() {
    instaread_flush_page_cache('deferred');
}
add_action(INSTAREAD_DEFER_HOOK, 'instaread_run_deferred_page_cache_flush');


// ---------------------------------------------------------------------------
// Staged purge — the large-site path
// ---------------------------------------------------------------------------
//
// Only singular post/page URLs are purged, because that is the only place the
// player renders. A full purge also dumped archives, the home page and (on a
// directory site) tens of thousands of listing URLs that never had a player on
// them — all rebuilt for nothing.

/**
 * How many posts a full purge would force a rebuild of. Uses wp_count_posts(),
 * which is a cached, indexed count — never a post query.
 *
 * @return int
 */
function instaread_purge_candidate_count() {
    $types = function_exists('instaread_enabled_post_types')
        ? instaread_enabled_post_types()
        : ['post'];
    $total = 0;
    foreach ($types as $type) {
        $counts = wp_count_posts($type);
        if (is_object($counts) && isset($counts->publish)) {
            $total += (int) $counts->publish;
        }
    }
    return $total;
}

/**
 * Whether this site is big enough that an all-at-once purge is dangerous.
 *
 * @return bool
 */
function instaread_should_stage_purge() {
    $min = (int) apply_filters('instaread_purge_stage_threshold', INSTAREAD_PURGE_STAGE_MIN);
    if ($min <= 0) {
        return false; // staging disabled outright
    }
    // ⛔⛔ SAFETY NET — do not remove.
    // Staging replaces one all-at-once purge with many per-post purges. If this
    // site has NO targeted-purge API we recognise, staging would evict nothing
    // at all and the customer's player change would simply never appear —
    // a silent failure, because every per-post call is guarded and a no-op is
    // indistinguishable from a success. In that case fall through to the
    // all-at-once purge: the old behaviour is worse for huge sites but it is
    // never silently wrong.
    if (!instaread_can_purge_per_post()) {
        return false;
    }
    return instaread_purge_candidate_count() >= $min;
}

/**
 * Whether any cache layer on this site exposes a per-post purge we can drive.
 *
 * @return bool
 */
function instaread_can_purge_per_post() {
    return instaread_litespeed_can_purge_post()
        || function_exists('rocket_clean_post')
        || function_exists('w3tc_flush_post');
}

/**
 * Whether LiteSpeed Cache can purge a single post on THIS request.
 *
 * ⛔⛔ Do NOT reduce this back to has_action('litespeed_purge_post').
 * Measured on a partner 2026-12-15: has_action() returned FALSE while
 * LiteSpeed_Cache_API::purge_all() on the very same request worked. LSCWP
 * registers its action listeners during its own boot, which has not happened
 * when we run inside a REST request.
 *
 * ⭐⭐⭐ The bug was an ASYMMETRY, not a wrong hook name: the dangerous
 * full-purge path was detected by CLASS (see instaread_flush_page_cache) and
 * the safe per-post path by has_action(). So every LiteSpeed site failed the
 * staging check and fell through to the all-at-once purge_all() that staging
 * exists to prevent — and took that partner's site down. Detect a capability
 * the SAME way on both sides of a safe/unsafe branch, or the branch leans.
 *
 * @return bool
 */
function instaread_litespeed_can_purge_post() {
    if (class_exists('LiteSpeed_Cache_API') && method_exists('LiteSpeed_Cache_API', 'purge_post')) {
        return true;
    }
    // LSCWP v4+ namespaced internals, present as soon as the plugin file loads.
    if (class_exists('\\LiteSpeed\\Purge')) {
        return true;
    }
    return has_action('litespeed_purge_post');
}

/**
 * Begin (or restart) a staged purge. A newer config change replaces a run still
 * in progress, exactly like the suppression-report job.
 */
function instaread_start_staged_purge() {
    update_option(INSTAREAD_PURGE_JOB, ['page' => 1, 'started' => time()], false);
    wp_clear_scheduled_hook(INSTAREAD_PURGE_HOOK);
    wp_schedule_single_event(time() + 5, INSTAREAD_PURGE_HOOK);
}

/**
 * Purge one post from every targeted-purge layer we know about. Each call is
 * guarded, so a site without a given plugin is a silent no-op.
 *
 * @param int $post_id
 */
function instaread_purge_single_post($post_id) {
    // LiteSpeed Cache. Prefer the API class: it is available as soon as the
    // plugin file loads, whereas the action listener only exists once LSCWP has
    // booted — which may be after us on a REST request. See
    // instaread_litespeed_can_purge_post() for the incident this comes from.
    $ls_purged = false;
    if (class_exists('LiteSpeed_Cache_API') && method_exists('LiteSpeed_Cache_API', 'purge_post')) {
        try {
            LiteSpeed_Cache_API::purge_post($post_id);
            $ls_purged = true;
        } catch (Throwable $e) {
            $ls_purged = false; // fall back to the action below
        }
    }
    if (!$ls_purged && has_action('litespeed_purge_post')) {
        do_action('litespeed_purge_post', $post_id);
    }
    // WP Rocket.
    if (function_exists('rocket_clean_post')) {
        rocket_clean_post($post_id);
    }
    // W3 Total Cache.
    if (function_exists('w3tc_flush_post')) {
        w3tc_flush_post($post_id);
    }
    // Core object cache for this post.
    if (function_exists('clean_post_cache')) {
        clean_post_cache($post_id);
    }
}

/**
 * One slice of the staged purge, then reschedule until the list runs out.
 */
function instaread_run_staged_purge() {
    $job = get_option(INSTAREAD_PURGE_JOB);
    if (!is_array($job)) {
        return; // cancelled or already finished
    }

    $page  = max(1, (int) ($job['page'] ?? 1));
    $batch = (int) apply_filters('instaread_purge_batch_size', INSTAREAD_PURGE_BATCH);
    $batch = $batch > 0 ? $batch : INSTAREAD_PURGE_BATCH;

    $ids = get_posts([
        'post_type'              => function_exists('instaread_enabled_post_types')
                                      ? instaread_enabled_post_types()
                                      : ['post'],
        'post_status'            => 'publish',
        'fields'                 => 'ids',
        'posts_per_page'         => $batch,
        'paged'                  => $page,
        'orderby'                => 'ID',
        // ⭐ NEWEST first, deliberately. The publisher who just changed a
        // setting is looking at a recent article, so that is the page that has
        // to refresh first; oldest-first makes them wait out the whole run
        // (~20 min on a 2k-post site) staring at an unchanged player.
        // ⚠️ The trade-off: with DESC, a post published mid-run shifts the
        // pages down and one post can be missed. That is harmless here — a post
        // published after the config was written is rendered with the NEW
        // config anyway, so it has nothing stale to purge.
        'order'                  => 'DESC',
        // ⚠️ Without this WP_Query adds SQL_CALC_FOUND_ROWS, which is a full
        // scan of wp_posts on every single tick. We never use the total.
        'no_found_rows'          => true,
        'update_post_meta_cache' => false,
        'update_post_term_cache' => false,
    ]);

    if (empty($ids)) {
        delete_option(INSTAREAD_PURGE_JOB);
        return; // walked off the end
    }

    // ⭐⭐ Advance the cursor and ARM THE NEXT TICK **BEFORE** purging anything.
    // A tick killed mid-foreach — PHP's time limit is 30s on some partners —
    // would otherwise never reach code placed after the loop, so the cursor is
    // never advanced and no next event is scheduled: the walk STALLS, every
    // remaining page keeps serving stale HTML until its TTL (7 days on the
    // partner in the runbook), and INSTAREAD_PURGE_JOB is orphaned in
    // wp_options with nothing left to consume it. That is precisely the silent
    // failure the safety net in instaread_should_stage_purge() exists to avoid.
    //
    // ⚠️ The trade-off is the opposite failure, and it is far cheaper: a tick
    // killed mid-batch leaves part of THAT batch unpurged while the walk
    // carries on. At most one batch of pages stays stale, instead of all of them.
    //
    // ⚠️ Termination is now an EMPTY page rather than a short one, which costs
    // one extra tick per run. A short page must still advance, because it may
    // be short only because posts were deleted under us mid-walk.
    $job['page'] = $page + 1;
    update_option(INSTAREAD_PURGE_JOB, $job, false);

    $interval = (int) apply_filters('instaread_purge_interval', INSTAREAD_PURGE_INTERVAL);
    wp_schedule_single_event(time() + max(5, $interval), INSTAREAD_PURGE_HOOK);

    foreach ($ids as $id) {
        instaread_purge_single_post($id);
    }
}
add_action(INSTAREAD_PURGE_HOOK, 'instaread_run_staged_purge');
