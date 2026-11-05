<?php
/**
 * Suppression report — tells Instaread which posts just LOST the player.
 *
 * WHY: Manage Posts (category / tag / URL / date rules) only stops the
 * player from rendering on the page. Articles that were processed BEFORE a
 * rule was added still exist on Instaread's side and keep showing up in the
 * floating-player playlist. When a rule change takes the player away from
 * posts, this file sends those post URLs to Instaread, which soft-deletes
 * them so the playlist drops them.
 *
 * Rule: a URL is sent only when the post was ALLOWED under the old
 * manage_posts and is BLOCKED under the new one. Nothing is sent when:
 *   - manage_posts did not actually change (canonical compare below),
 *   - the new mode is enable_all / disable_all,
 *   - a change can only GIVE the player back (rule removed),
 *   - a batch contains no newly-blocked post.
 * Existing exclusions are not backfilled — only changes made after this
 * version is installed are reported (add_option does not fire this hook).
 *
 * Fully self-contained: hooks update_option_instaread_player_settings, so it
 * covers both the Studio sync (sync-logic.php) and the plugin's own Save
 * (settings-handler.php) without touching either.
 *
 * ⚠️ instaread_sr_is_blocked() is a COPY of the manage_posts branch of
 * InstareadPlayerInjector::should_inject_by_date() (player-injector.php).
 * If that logic changes, update this copy too. One deliberate difference:
 * URL rules match the permalink only — in WP-Cron the request URL is
 * /wp-cron.php, not the post.
 */

if (!defined('ABSPATH')) {
    exit;
}

if (!defined('INSTAREAD_SR_JOB_OPTION')) {
    define('INSTAREAD_SR_JOB_OPTION', 'instaread_suppression_job');
}
if (!defined('INSTAREAD_SR_BATCH_HOOK')) {
    define('INSTAREAD_SR_BATCH_HOOK', 'instaread_suppression_batch');
}
if (!defined('INSTAREAD_SR_BATCH_SIZE')) {
    define('INSTAREAD_SR_BATCH_SIZE', 200);
}
if (!defined('INSTAREAD_SR_MAX_ATTEMPTS')) {
    define('INSTAREAD_SR_MAX_ATTEMPTS', 3);
}

/**
 * Endpoint that receives the URLs — the Instaread API (Studio), which relays
 * them to audio-processor, like every other plugin → Instaread call. The base
 * URL follows INSTAREAD_REMOTE_API_URL / the build config. Override just this
 * endpoint in wp-config.php for local testing:
 * define('INSTAREAD_SUPPRESSION_ENDPOINT', 'http://localhost:4500/v1/wordpress/article-suppression');
 */
function instaread_sr_endpoint() {
    if (defined('INSTAREAD_SUPPRESSION_ENDPOINT')) {
        return INSTAREAD_SUPPRESSION_ENDPOINT;
    }
    return instaread_wpapi_remote_api_base_url() . '/v1/wordpress/article-suppression';
}

// ---------------------------------------------------------------------------
// 1. Trigger + guard
// ---------------------------------------------------------------------------

add_action('update_option_instaread_player_settings', 'instaread_sr_on_settings_update', 10, 2);

function instaread_sr_on_settings_update($old_value, $new_value) {
    $old_mp = instaread_sr_canonical(is_array($old_value) ? ($old_value['manage_posts'] ?? []) : []);
    $new_mp = instaread_sr_canonical(is_array($new_value) ? ($new_value['manage_posts'] ?? []) : []);

    // Same manage_posts state (player color, position, etc. changed) → nothing.
    if ($old_mp === $new_mp) {
        return;
    }

    // enable_all gives the player back everywhere; disable_all removes it
    // everywhere, so no playlist is ever shown. Neither needs a report.
    if (in_array($new_mp['option'], ['enable_all', 'disable_all'], true)) {
        return;
    }

    $scope = instaread_sr_scope($old_mp, $new_mp);
    if ($scope === null) {
        return; // the change can only give the player back
    }

    update_option(INSTAREAD_SR_JOB_OPTION, [
        'run'      => wp_generate_password(12, false),
        'old'      => $old_mp,
        'new'      => $new_mp,
        'scope'    => $scope,
        'page'     => 1,
        'attempts' => 0,
    ], false);

    // A newer change replaces any run still in progress.
    wp_clear_scheduled_hook(INSTAREAD_SR_BATCH_HOOK);
    wp_schedule_single_event(time() + 10, INSTAREAD_SR_BATCH_HOOK);
}

/**
 * Reduce manage_posts to the fields that decide player visibility in the
 * current mode, trimmed and sorted, so key order, empty fields or list order
 * never count as a change.
 */
function instaread_sr_canonical($mp) {
    $mp = is_array($mp) ? $mp : [];

    $list = function ($values) {
        $out = [];
        foreach ((array) $values as $v) {
            $v = rtrim(trim((string) $v), '/');
            if ($v !== '') {
                $out[] = $v;
            }
        }
        $out = array_values(array_unique($out));
        sort($out);
        return $out;
    };

    $option = isset($mp['option']) ? (string) $mp['option'] : 'enable_all';
    $out = ['option' => $option];

    if ($option === 'manual') {
        $out['cats'] = $list($mp['manualSlugs'] ?? []);
        $out['tags'] = $list($mp['manualTags'] ?? []);
        $out['urls'] = $list($mp['excludedUrls'] ?? []);
    } elseif ($option === 'enable_specific') {
        $out['cats'] = $list($mp['includeSlugs'] ?? []);
        $out['tags'] = $list($mp['includeTags'] ?? []);
        $out['urls'] = $list($mp['includeUrls'] ?? []);
    } elseif ($option === 'enable_date_range') {
        $range = is_array($mp['dateRange'] ?? null) ? $mp['dateRange'] : [];
        $out['range'] = [
            'filterType' => (string) ($range['filterType'] ?? 'after'),
            'date'       => trim((string) ($range['date'] ?? '')),
            'startDate'  => trim((string) ($range['startDate'] ?? '')),
            'endDate'    => trim((string) ($range['endDate'] ?? '')),
        ];
    }

    return $out;
}

/**
 * Which posts can possibly have lost the player:
 *   ['type' => 'terms', 'cats' => [...], 'tags' => [...]] — only posts in these
 *   ['type' => 'all']                                     — every post
 *   null                                                  — none
 */
function instaread_sr_scope($old_mp, $new_mp) {
    if ($old_mp['option'] === $new_mp['option'] && in_array($new_mp['option'], ['manual', 'enable_specific'], true)) {
        if ($new_mp['option'] === 'manual') {
            // Blacklist: only ADDED entries take the player away.
            $cats = array_values(array_diff($new_mp['cats'], $old_mp['cats']));
            $tags = array_values(array_diff($new_mp['tags'], $old_mp['tags']));
            $urls = array_values(array_diff($new_mp['urls'], $old_mp['urls']));
        } else {
            // Whitelist: only REMOVED entries take the player away.
            $cats = array_values(array_diff($old_mp['cats'], $new_mp['cats']));
            $tags = array_values(array_diff($old_mp['tags'], $new_mp['tags']));
            $urls = array_values(array_diff($old_mp['urls'], $new_mp['urls']));
        }

        // URL rules are prefix matches against permalinks, so the affected
        // posts can't be found by taxonomy — check every post.
        if (!empty($urls)) {
            return ['type' => 'all'];
        }
        if (!empty($cats) || !empty($tags)) {
            return ['type' => 'terms', 'cats' => $cats, 'tags' => $tags];
        }
        return null;
    }

    // Mode switch or date range change.
    return ['type' => 'all'];
}

// ---------------------------------------------------------------------------
// 2. Background batches (WP-Cron single events, one page per run)
// ---------------------------------------------------------------------------

add_action(INSTAREAD_SR_BATCH_HOOK, 'instaread_sr_run_batch');

function instaread_sr_run_batch() {
    $job = get_option(INSTAREAD_SR_JOB_OPTION);
    if (!is_array($job) || empty($job['run'])) {
        return;
    }

    $posts = instaread_sr_fetch_page($job['scope'], (int) $job['page']);

    $urls = [];
    foreach ($posts as $post) {
        $was_blocked = instaread_sr_is_blocked($post, $job['old']);
        $now_blocked = instaread_sr_is_blocked($post, $job['new']);
        if (!$was_blocked && $now_blocked) {
            $link = get_permalink($post);
            if (is_string($link) && $link !== '') {
                $urls[] = untrailingslashit($link);
            }
        }
    }

    $result = empty($urls) ? 'ok' : instaread_sr_send($urls);

    // A newer config change may have replaced this run while we worked.
    $current = get_option(INSTAREAD_SR_JOB_OPTION);
    if (!is_array($current) || ($current['run'] ?? '') !== $job['run']) {
        return;
    }

    if ($result === 'abort') {
        // Permanent rejection (unknown / not-live partner, bad request):
        // every later page would be rejected too, so stop the whole run.
        delete_option(INSTAREAD_SR_JOB_OPTION);
        return;
    }

    if ($result === 'retry') {
        $current['attempts'] = (int) ($current['attempts'] ?? 0) + 1;
        if ($current['attempts'] >= INSTAREAD_SR_MAX_ATTEMPTS) {
            if (defined('WP_DEBUG') && WP_DEBUG) {
                error_log('[Instaread] Suppression report gave up at page ' . $current['page'] . ' after ' . $current['attempts'] . ' attempts.');
            }
            delete_option(INSTAREAD_SR_JOB_OPTION);
            return;
        }
        update_option(INSTAREAD_SR_JOB_OPTION, $current, false);
        wp_schedule_single_event(time() + 5 * MINUTE_IN_SECONDS, INSTAREAD_SR_BATCH_HOOK); // retry same page
        return;
    }

    if (count($posts) < INSTAREAD_SR_BATCH_SIZE) {
        delete_option(INSTAREAD_SR_JOB_OPTION); // last page — done
        return;
    }

    $current['page']     = (int) $current['page'] + 1;
    $current['attempts'] = 0;
    update_option(INSTAREAD_SR_JOB_OPTION, $current, false);
    wp_schedule_single_event(time() + 30, INSTAREAD_SR_BATCH_HOOK);
}

/**
 * One page of candidate posts. Ordered by ID so posts published mid-run land
 * on later pages instead of shifting earlier ones.
 */
function instaread_sr_fetch_page($scope, $page) {
    $args = [
        'post_type'              => instaread_sr_post_types(),
        'post_status'            => 'publish',
        'posts_per_page'         => INSTAREAD_SR_BATCH_SIZE,
        'paged'                  => max(1, $page),
        'orderby'                => 'ID',
        'order'                  => 'ASC',
        'update_post_meta_cache' => false,
    ];

    if (($scope['type'] ?? 'all') === 'terms') {
        $tax_query = ['relation' => 'OR'];
        $cat_ids = instaread_sr_term_ids($scope['cats'] ?? [], 'category');
        $tag_ids = instaread_sr_term_ids($scope['tags'] ?? [], 'post_tag');
        if (!empty($cat_ids)) {
            $tax_query[] = ['taxonomy' => 'category', 'field' => 'term_id', 'terms' => $cat_ids, 'include_children' => false];
        }
        if (!empty($tag_ids)) {
            $tax_query[] = ['taxonomy' => 'post_tag', 'field' => 'term_id', 'terms' => $tag_ids, 'include_children' => false];
        }
        if (count($tax_query) === 1) {
            return []; // none of the terms exist on this site
        }
        $args['tax_query'] = $tax_query;
    }

    return get_posts($args);
}

/**
 * Manage Posts lists are slugs from the plugin UI; Studio may store names.
 * Resolve either to term IDs.
 */
function instaread_sr_term_ids($values, $taxonomy) {
    $ids = [];
    foreach ((array) $values as $v) {
        $term = get_term_by('slug', $v, $taxonomy);
        if (!$term) {
            $term = get_term_by('name', $v, $taxonomy);
        }
        if ($term && !is_wp_error($term)) {
            $ids[] = (int) $term->term_id;
        }
    }
    return array_values(array_unique($ids));
}

/**
 * Same post types the player is enabled on. Mirrors instaread_enabled_post_types()
 * in metabox.php, which is only loaded in wp-admin (WP-Cron is not admin).
 */
function instaread_sr_post_types() {
    $settings = get_option('instaread_player_settings', []);
    $map = is_array($settings) && isset($settings['enabled_post_types']) && is_array($settings['enabled_post_types'])
        ? $settings['enabled_post_types']
        : ['post' => true];
    $enabled = [];
    foreach ($map as $type => $on) {
        if ($on && is_string($type) && $type !== '') {
            $enabled[] = $type;
        }
    }
    return $enabled ?: ['post'];
}

// ---------------------------------------------------------------------------
// 3. Visibility check (copy of the injector's manage_posts logic)
// ---------------------------------------------------------------------------

function instaread_sr_is_blocked($post, $mp) {
    switch ($mp['option'] ?? 'enable_all') {
        case 'disable_all':
            return true;

        case 'manual':
            // Blacklist: match → blocked. Empty lists → allowed.
            return instaread_sr_matches($post, $mp);

        case 'enable_specific':
            // Whitelist: match → allowed, miss → blocked. Empty lists → blocked.
            return !instaread_sr_matches($post, $mp);

        case 'enable_date_range':
            return !instaread_sr_in_date_range($post, $mp['range'] ?? []);

        default:
            return false;
    }
}

function instaread_sr_matches($post, $mp) {
    foreach ($mp['cats'] ?? [] as $cat) {
        if (has_category($cat, $post)) {
            return true;
        }
    }
    foreach ($mp['tags'] ?? [] as $tag) {
        if (has_tag($tag, $post)) {
            return true;
        }
    }
    if (!empty($mp['urls'])) {
        $link = get_permalink($post);
        $link = is_string($link) ? rtrim($link, '/') : '';
        if ($link !== '') {
            foreach ($mp['urls'] as $url) {
                if ($link === $url || strpos($link, $url) === 0) {
                    return true;
                }
            }
        }
    }
    return false;
}

/**
 * True when the player renders for this post under the date rule.
 * Unparseable or missing dates fail open (player renders), as in the injector.
 */
function instaread_sr_in_date_range($post, $range) {
    $post_date = strtotime((string) ($post->post_date ?? ''));
    if ($post_date === false) {
        return true;
    }

    switch ($range['filterType'] ?? 'after') {
        case 'after':
            $filter = instaread_sr_parse_date($range['date'] ?? '');
            if ($filter === false) {
                return true;
            }
            return $post_date >= $filter + DAY_IN_SECONDS; // exclusive: from the next day

        case 'before':
            $filter = instaread_sr_parse_date($range['date'] ?? '');
            if ($filter === false) {
                return true;
            }
            return $post_date < $filter;

        case 'between':
            $start = instaread_sr_parse_date($range['startDate'] ?? '');
            $end   = instaread_sr_parse_date($range['endDate'] ?? '');
            if ($start === false || $end === false) {
                return true;
            }
            return $post_date >= $start && $post_date <= $end + DAY_IN_SECONDS - 1;

        default:
            return true;
    }
}

/** DD/MM/YYYY (React date picker format) → midnight timestamp, or false. */
function instaread_sr_parse_date($date_string) {
    if (!is_string($date_string) || $date_string === '') {
        return false;
    }
    $parts = explode('/', $date_string);
    if (count($parts) !== 3) {
        return false;
    }
    $day   = intval($parts[0]);
    $month = intval($parts[1]);
    $year  = intval($parts[2]);
    if (!checkdate($month, $day, $year)) {
        return false;
    }
    return mktime(0, 0, 0, $month, $day, $year);
}

// ---------------------------------------------------------------------------
// 4. Send
// ---------------------------------------------------------------------------

/**
 * @return string 'ok' (accepted), 'retry' (network / 429 / 5xx) or
 *                'abort' (any other 4xx — retrying can't help)
 */
function instaread_sr_send($urls) {
    $settings    = get_option('instaread_player_settings', []);
    $publication = is_array($settings) ? ($settings['publication'] ?? '') : '';
    if ($publication === '') {
        return 'abort'; // not connected — nothing to report
    }

    $response = wp_remote_post(instaread_sr_endpoint(), [
        'headers' => ['Content-Type' => 'application/json'],
        'body'    => wp_json_encode([
            'publication' => $publication,
            'urls'        => array_values($urls),
        ]),
        'timeout' => 15,
    ]);

    if (is_wp_error($response)) {
        return 'retry';
    }
    $code = (int) wp_remote_retrieve_response_code($response);
    if ($code >= 200 && $code < 300) {
        return 'ok';
    }
    if ($code === 429 || $code >= 500) {
        return 'retry';
    }
    return 'abort';
}
