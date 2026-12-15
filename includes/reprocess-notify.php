<?php
/**
 * Post-update reprocess notification.
 *
 * Tells Instaread to rebuild an article's audio when a publisher edits an
 * ALREADY-published post, so the narration follows the text.
 *
 * ⚠️⚠️ This file is loaded UNCONDITIONALLY from instaread.php — never move it
 * back inside `if (is_admin())`. The block editor saves through the REST API
 * (POST /wp-json/wp/v2/posts/<id>) and `is_admin()` is FALSE there, so an
 * admin-only include means the hook is never registered and a Gutenberg save
 * silently does nothing. That was the behaviour until 1.2.36: the feature
 * worked only from the classic editor / Quick Edit / admin-ajax.
 *
 * The request is server-to-server (`wp_remote_post`), so it never appears in
 * the browser's Network tab — use Query Monitor's HTTP API Calls panel to see
 * it and its status code.
 */

if (!defined('ABSPATH')) {
    exit;
}

/**
 * Trigger Instaread article reprocessing on the server side (PHP) when a post is saved.
 * The HMAC secret key stays on the server — never exposed to the browser.
 *
 * Hooked on save_post so we only fire after WordPress has persisted the post.
 * 
 * NOTE: Using server-side PHP approach — secret stays on the server, never exposed to the browser.
 */
add_action('transition_post_status', 'instaread_notify_on_status_transition', 20, 3);

function instaread_notify_on_status_transition($new_status, $old_status, $post) {
    // --- Guards ---
    // Skip autosaves and revisions
    if (defined('DOING_AUTOSAVE') && DOING_AUTOSAVE) return;
    if (wp_is_post_revision($post->ID))                  return;
    if (wp_is_post_autosave($post->ID))                  return;

    // Only fire for published posts
    if ($new_status !== 'publish') {
        return;
    }

    // Two notifiable transitions:
    //   publish -> publish   an edit to an article that was already live
    //   future  -> publish   a SCHEDULED post going live (WP-Cron, or the author
    //                        pressing Publish ahead of the scheduled time)
    //
    // ⚠️⚠️ `future -> publish` was deliberately EXCLUDED until 2026-12-11, on the
    // reasoning that a scheduled go-live is a first publication and so has no
    // audio to refresh. That reasoning is wrong, and the counter-example is
    // MEASURED — wyofile post 134367:
    //
    //   Dec 8 21:43Z  audio generated while the post was still `future`
    //   Dec 8 23:40Z  headline changed   -> `future -> future`, not notifiable
    //   Dec 9 11:24Z  WP-Cron published  -> `future -> publish`, was skipped here
    //
    // Neither transition notified us, so the narration kept speaking a headline
    // that no longer existed on the site. This is not a site-specific fault: that
    // same plugin fired 40 times in the same three days for their other posts and
    // every call returned 201. The path was healthy; scheduled posts simply never
    // entered it. Any newsroom that schedules — i.e. most of them — had the same
    // silent gap.
    //
    // STILL excluded: draft / pending / auto-draft -> publish, a genuine first
    // publication, where there is no prior audio to invalidate.
    $is_edit_to_live_post = ($old_status === 'publish');
    $is_scheduled_go_live = ($old_status === 'future');
    if (!$is_edit_to_live_post && !$is_scheduled_go_live) {
        return;
    }

    $post_date_gmt_str     = is_string($post->post_date_gmt) ? $post->post_date_gmt : '';
    $post_modified_gmt_str = is_string($post->post_modified_gmt) ? $post->post_modified_gmt : '';

    // Detect Gutenberg multi-request sequence:
    // When a post is initially published, post_date_gmt and post_modified_gmt are identical.
    // Gutenberg often sends a second request (e.g. saving tags) immediately after publishing,
    // which triggers a publish -> publish transition. We block updates that happen within 15 seconds
    // of the original publish date to prevent double-firing on initial publish.
    //
    // ⚠️ Scoped to the publish -> publish case ON PURPOSE. Applying it to a
    // scheduled go-live would re-introduce the very bug above by another route:
    // when an author presses Publish on a `future` post, WordPress resets
    // post_date to now, so date ~= modified and this guard would drop the ONLY
    // notifiable transition that post ever has. The double-save it defends
    // against is still caught, because Gutenberg's second write arrives as
    // publish -> publish and IS checked here.
    if ($is_edit_to_live_post) {
        $date_gmt     = $post_date_gmt_str !== '' ? strtotime($post_date_gmt_str) : false;
        $modified_gmt = $post_modified_gmt_str !== '' ? strtotime($post_modified_gmt_str) : false;

        if ($date_gmt !== false && $modified_gmt !== false && abs($modified_gmt - $date_gmt) <= 15) {
            return;
        }
    }

    // Safety Check: Avoid triggering if the post date is in the future
    // In some environments, status might be 'publish' but date is future (edge case)
    $post_date_gmt = $post_date_gmt_str !== '' ? mysql2date('U', $post_date_gmt_str, false) : 0;
    if ($post_date_gmt > (time() + 60)) { // 1 min buffer
        return;
    }

    // Only the post types this partner actually enabled the player on.
    // Previously hardcoded to 'post', so a partner with Pages enabled got a
    // player on a page but its audio never refreshed when the page was edited.
    $enabled_types = function_exists('instaread_enabled_post_types')
        ? instaread_enabled_post_types()
        : ['post'];
    if (!in_array($post->post_type, $enabled_types, true)) return;

    $post_id = $post->ID;

    // Plugin must be configured
    $settings     = get_option(INSTAREAD_OPTION_SETTINGS, []);
    $publication  = $settings['publication'] ?? '';
    $partner      = $settings['website_url'] ?? '';
    $website_name = $settings['website_name'] ?? get_bloginfo('name');
    if (empty($publication)) return;

    // --- Build Payload ---
    $permalink    = get_permalink($post_id);
    if (!is_string($permalink) || $permalink === '') {
        return; // Cannot notify without a canonical URL
    }
    $article_url  = untrailingslashit($permalink);
    $title        = get_the_title($post_id);
    $author_name  = (string) get_the_author_meta('display_name', $post->post_author);
    if (trim($author_name) === '') {
        $author_name = $website_name;
    }
    $published    = get_the_date('c', $post_id); // ISO 8601

    // Last-edited stamp, same ISO 8601 shape as $published.
    //
    // Required, not cosmetic: this hook only ever fires for an edit to an
    // ALREADY-published post, so $published is the ORIGINAL publish date and
    // can be arbitrarily old. Instaread gates reprocessing on the article's
    // freshest timestamp — max(PUBLISHED_TIME, MODIFIED_TIME) — so without
    // MODIFIED_TIME an edit to an older post is judged on its publish date
    // and dropped as too old, which is exactly the edit we are reporting.
    $modified     = get_post_modified_time('c', false, $post_id);

    // Extract plain-text content (strip shortcodes + HTML, join paragraphs with ▮)
    $raw_content  = (string) ($post->post_content ?? '');
    $raw_content  = do_shortcode($raw_content);         // expand shortcodes first
    $paragraphs   = preg_split('/<\/p>|<br\s*\/?>|<\/div>/i', $raw_content);
    if (!is_array($paragraphs)) { $paragraphs = [$raw_content]; }
    $plain_parts  = [];
    foreach ($paragraphs as $p) {
        $text = trim(wp_strip_all_tags($p));
        if (!empty($text)) {
            $plain_parts[] = $text;
        }
    }
    $article_content = implode('▮', $plain_parts);

    // Thumbnail image with multi-step fallback
    $image_url = '';
    
    // 1. Featured Image
    if (has_post_thumbnail($post_id)) {
        $image_url = get_the_post_thumbnail_url($post_id, 'full') ?: '';
    }

    // 2. First image in content
    if (empty($image_url)) {
        if (preg_match('/<img.+?src=["\'](.+?)["\'].*?>/i', $raw_content, $matches)) {
            $image_url = $matches[1];
        }
    }

    // 3. Site Icon
    if (empty($image_url)) {
        $image_url = get_site_icon_url() ?: '';
    }

    // 4. Favicon fallback
    if (empty($image_url)) {
        $image_url = untrailingslashit(get_home_url()) . '/favicon.ico';
    }

    $payload = [
        'title'          => $title,
        'PUBLISHED_TIME' => $published,
        'MODIFIED_TIME'  => $modified,
        'author'         => $author_name,
        'imageUrl'       => $image_url,
        'articleContent' => $article_content,
        'articleUrl'     => $article_url,
        'partner'        => $partner,
        'publication'    => $publication,
        // Which transition produced this notification. The server cannot infer
        // it: by the time it looks, the post is simply `publish` either way.
        // It stamps blogaudio.reprocess_source `wp-scheduled` vs `wp-reprocess`
        // from this, so a scheduled go-live is tellable from an ordinary edit
        // in the database. Older plugin versions omit the field; the server
        // defaults to 'edit', which is what they have always meant.
        'trigger'        => $is_scheduled_go_live ? 'scheduled' : 'edit',
        // OUR plugin's version, so the server can tell which sites have picked
        // up a release.
        //
        // ⚠️⚠️ The outbound User-Agent carries WordPress CORE's version
        // ("WordPress/7.2; <site>"), never ours — which is why adoption of the
        // 1.3.0 scheduled-post change was unmeasurable from either the database
        // or the access logs. Nothing reads this field yet; it ships first
        // because the plugin side is the slow half (sites update over days).
        //
        // defined() guard for the same reason optimizer-compat.php:382 uses one:
        // an undefined constant is an Error in PHP 8, and a throw on this path
        // takes the author's POST SAVE with it.
        'pluginVersion'  => defined('INSTAREAD_PLUGIN_VERSION') ? INSTAREAD_PLUGIN_VERSION : '',
    ];

    // --- HMAC-SHA256 Signature (only when a secret is actually configured) ---
    // Secret is stored in wp_options, set by the Instaread backend during
    // registration/sync. Sites registered before that handshake exists have no
    // value here.
    //
    // Sign ONLY when we hold a real secret. Signing with an empty string
    // produces a well-formed hash that can never match the server's, so the
    // request is rejected as an invalid signature — and because this call is
    // fire-and-forget (below) the rejection is invisible: the post saves, no
    // error surfaces, and the article is simply never reprocessed.
    // Omitting the fields instead lets the request through the server's
    // unsigned/legacy path, so the update is honoured.
    $secret = get_option(INSTAREAD_OPTION_WEBHOOK_SECRET, '');
    $secret = is_string($secret) ? trim($secret) : '';

    if ($secret !== '') {
        $timestamp = gmdate('c'); // ISO 8601 UTC
        $message   = $publication . '|' . $article_url . '|' . $timestamp;

        $payload['_timestamp'] = $timestamp;
        $payload['_hash']      = hash_hmac('sha256', $message, $secret);
    }

    // --- Send to Instaread API (server-to-server) ---
    $endpoint = 'https://player-api.instaread.co/api/player/process/wordpress';

    // FIRE-AND-FORGET: this runs inside the editor's save request via
    // transition_post_status, so a blocking call makes wp-admin wait on us.
    // It previously defaulted to blocking with a 15s timeout — every republish
    // of an already-published post stalled the editor for up to 15 seconds, and
    // enough concurrent saves could exhaust the PHP-FPM worker pool and take the
    // whole admin panel down while the (cached) front end stayed fine.
    // Nothing here consumes the response — the result was read into $code and
    // discarded — so there is nothing to wait for. Matches the activation ping
    // in instaread.php, which is already non-blocking for the same reason.
    $response = wp_remote_post($endpoint, [
        'headers'   => ['Content-Type' => 'application/json'],
        'body'      => wp_json_encode($payload),
        'timeout'   => 5,        // connect/handshake budget only; we do not await the body
        'sslverify' => true,
        'blocking'  => false,    // editor save must never wait on Instaread
    ]);

    unset($response); // non-blocking: no usable response to inspect
}
