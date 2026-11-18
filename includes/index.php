<?php
if (!defined('ABSPATH')) {
    exit;
}

/**
 * Add Instaread menu
 */
add_action('admin_menu', 'instaread_add_admin_menu');

function instaread_add_admin_menu() {
    // Main menu page
    add_menu_page(
        'Instaread',
        'Instaread',
        'manage_options',
        'instaread',
        'instaread_render_admin_page',
        INSTAREAD_PLUGIN_URL . 'assets/instaread_fav_icon_red.svg'
    );

    // Override the auto-generated first submenu item
    add_submenu_page(
        'instaread',
        'Dashboard',
        'Dashboard',
        'manage_options',
        'instaread',
        'instaread_render_admin_page'
    );

    // Submenus only after successful configuration save
    $is_configured = get_option('instaread_configured', false);
    if ($is_configured) {
        add_submenu_page(
            'instaread',
            'Website Info',
            'Website Info',
            'manage_options',
            'instaread-website',
            'instaread_render_admin_page'
        );

        add_submenu_page(
            'instaread',
            'Voice Selection',
            'Voice Selection',
            'manage_options',
            'instaread-voice',
            'instaread_render_admin_page'
        );

        add_submenu_page(
            'instaread',
            'Audio Player',
            'Audio Player',
            'manage_options',
            'instaread-configuration',
            'instaread_render_admin_page'
        );

        add_submenu_page(
            'instaread',
            'Position',
            'Position',
            'manage_options',
            'instaread-position',
            'instaread_render_admin_page'
        );

        add_submenu_page(
            'instaread',
            // Menu + page-title labels renamed 2026-09-16 from "Manage Posts"
            // → "Content Coverage" alongside the React component rename.
            // Menu slug (5th arg) intentionally left as `instaread-manage-posts`
            // — bookmarks, URLs, and any admin deep-links keep working.
            'Content Coverage',
            'Content Coverage',
            'manage_options',
            'instaread-manage-posts',
            'instaread_render_admin_page'
        );

        add_submenu_page(
            'instaread',
            'Pronunciation',
            'Pronunciation',
            'manage_options',
            'instaread-pronunciation',
            'instaread_render_admin_page'
        );

        add_submenu_page(
            'instaread',
            'Ads',
            'Ads',
            'manage_options',
            'instaread-ads',
            'instaread_render_admin_page'
        );

        add_submenu_page(
            'instaread',
            'Analytics',
            'Analytics',
            'manage_options',
            'instaread-player-metrics',
            'instaread_render_admin_page'
        );
    }


    add_submenu_page(
        'instaread',
        'Contact Us',
        'Contact Us',
        'manage_options',
        'instaread-contact',
        'instaread_render_admin_page'
    );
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

    // IMPORTANT: Only fire if it was ALREADY published before this update
    // This ensures we skip first-time publishes and scheduled posts that just got published
    if ($old_status !== 'publish') {
        return;
    }

    // Detect Gutenberg multi-request sequence:
    // When a post is initially published, post_date_gmt and post_modified_gmt are identical.
    // Gutenberg often sends a second request (e.g. saving tags) immediately after publishing,
    // which triggers a publish -> publish transition. We block updates that happen within 15 seconds
    // of the original publish date to prevent double-firing on initial publish.
    $post_date_gmt_str     = is_string($post->post_date_gmt) ? $post->post_date_gmt : '';
    $post_modified_gmt_str = is_string($post->post_modified_gmt) ? $post->post_modified_gmt : '';
    $date_gmt     = $post_date_gmt_str !== '' ? strtotime($post_date_gmt_str) : false;
    $modified_gmt = $post_modified_gmt_str !== '' ? strtotime($post_modified_gmt_str) : false;

    if ($date_gmt !== false && $modified_gmt !== false && abs($modified_gmt - $date_gmt) <= 15) {
        return;
    }

    // Safety Check: Avoid triggering if the post date is in the future
    // In some environments, status might be 'publish' but date is future (edge case)
    $post_date_gmt = $post_date_gmt_str !== '' ? mysql2date('U', $post_date_gmt_str, false) : 0;
    if ($post_date_gmt > (time() + 60)) { // 1 min buffer
        return;
    }

    // Only for standard 'post' post type
    if ($post->post_type !== 'post') return;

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


/**
 * Enqueue the JS post-save listener for the Gutenberg block editor.
 */
// JS post-save listener disabled — using server-side PHP save_post hook instead.
// add_action('enqueue_block_editor_assets', 'instaread_enqueue_post_save_listener');

function instaread_enqueue_post_save_listener() {
    // Only load if plugin is configured
    $settings    = get_option(INSTAREAD_OPTION_SETTINGS, []);
    $publication = $settings['publication'] ?? '';
    $partner     = $settings['website_url'] ?? '';

    if (empty($publication)) {
        return;
    }

    $asset_path = INSTAREAD_PLUGIN_PATH . 'assets/post-save-listener.js';
    $asset_url  = INSTAREAD_PLUGIN_URL . 'assets/post-save-listener.js';

    if (!file_exists($asset_path)) {
        return;
    }

    wp_enqueue_script(
        'instaread-post-save-listener',
        $asset_url,
        ['wp-data', 'wp-api-fetch', 'wp-hooks'], // Dependencies
        filemtime($asset_path),
        true // Load in footer
    );

    wp_localize_script(
        'instaread-post-save-listener',
        'InstareadPostSaveData',
        [
            'publication' => $publication,
            'partner'     => $partner,
            'apiUrl'      => 'https://player-api.instaread.co/api/player/process/wordpress',
            'secret'      => get_option(INSTAREAD_OPTION_WEBHOOK_SECRET, ''),
            'debug'       => defined('WP_DEBUG') && WP_DEBUG,
        ]
    );
}

/**
 * Render admin page: embed Vite app directly (no iframe)
 *
 * If the React bundle is missing from disk (e.g. user installed a source ZIP without
 * running `npm run build`), surface a clear admin notice instead of a stuck loader.
 */
function instaread_render_admin_page() {
    $js_path  = INSTAREAD_PLUGIN_PATH . 'react-app/dist/js/index.js';
    $css_path = INSTAREAD_PLUGIN_PATH . 'react-app/dist/css/index.css';
    $bundle_missing = !file_exists($js_path) || !file_exists($css_path);

    echo '<div class="wrap">';

    if ($bundle_missing) {
        echo '<div class="notice notice-error"><p><strong>' . esc_html__('Instaread admin assets not found.', 'instaread-audio-player') . '</strong> ';
        echo esc_html__('The plugin build files are missing. Please reinstall the plugin from WordPress.org or contact support.', 'instaread-audio-player') . '</p></div>';
        echo '</div>';
        return;
    }

    echo '<div id="instaread-admin-root">';
    echo '<div id="instaread-admin-loading" style="padding:40px 20px;text-align:center;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',sans-serif;color:#50575e;">';
    echo '<p style="font-size:14px;margin:0 0 8px;">' . esc_html__('Loading Instaread admin…', 'instaread-audio-player') . '</p>';
    echo '<p style="font-size:12px;color:#787c82;margin:0;">' . esc_html__('If this message does not disappear, please ensure JavaScript is enabled and refresh the page.', 'instaread-audio-player') . '</p>';
    echo '</div>';
    echo '</div>';
    echo '<noscript><div class="notice notice-error"><p>' . esc_html__('The Instaread admin requires JavaScript. Please enable JavaScript in your browser to configure the plugin.', 'instaread-audio-player') . '</p></div></noscript>';
    echo '</div>';
}

/**
 * Enqueue admin menu icon styling (global for all admin pages)
 */
add_action('admin_enqueue_scripts', 'instaread_enqueue_admin_styles');

function instaread_enqueue_admin_styles() {
    wp_enqueue_style(
        'instaread-admin-style',
        INSTAREAD_PLUGIN_URL . 'assets/admin-style.css',
        [],
        '1.1'
    );
}

/**
 * Enqueue React build ONLY on Instaread page
 */
add_action('admin_enqueue_scripts', 'instaread_enqueue_assets');

function instaread_enqueue_assets($hook) {
    // Load on all Instaread pages (main and submenus)
    $instaread_pages = [
        'toplevel_page_instaread',
        'instaread_page_instaread',
        'instaread_page_instaread-register',
        'instaread_page_instaread-request',
        'instaread_page_instaread-website',
        'instaread_page_instaread-voice',
        'instaread_page_instaread-configuration',
        'instaread_page_instaread-position',
        'instaread_page_instaread-manage-posts',
        'instaread_page_instaread-contact',
        'instaread_page_instaread-ads',
        'instaread_page_instaread-pronunciation',
        'instaread_page_instaread-player-metrics',
    ];

    if (!in_array($hook, $instaread_pages, true)) {
        return;
    }

    $initial_route = instaread_get_initial_route_for_embed();
    $app_base = INSTAREAD_PLUGIN_URL . 'react-app/dist/';

    // Bail if Vite build artefacts are missing — admin page handler will
    // surface a notice instead of leaving a stuck "Loading…" message.
    $css_path = INSTAREAD_PLUGIN_PATH . 'react-app/dist/css/index.css';
    $js_path  = INSTAREAD_PLUGIN_PATH . 'react-app/dist/js/index.js';
    if (!file_exists($css_path) || !file_exists($js_path)) {
        return;
    }

    $is_configured = get_option('instaread_configured', false);

    // Enqueue Vite CSS
    wp_enqueue_style(
        'instaread-css',
        $app_base . 'css/index.css',
        [],
        filemtime($css_path)
    );

    // Enqueue Vite JS
    wp_enqueue_script(
        'instaread-js',
        $app_base . 'js/index.js',
        [],
        filemtime($js_path),
        true
    );

    // Inject INSTAREAD_DATA into global scope.
    //
    // `siteUrl` deliberately trims a trailing "/wp-json/" from rest_url() so React
    // can keep its existing `${siteUrl}/wp-json/instaread/v1/...` builder pattern
    // unchanged. This handles WP installs where the core lives in a subdirectory
    // (e.g. staging.realscreen.com/wp/) but the REST API is rewritten to the site
    // root (staging.realscreen.com/wp-json/). site_url() returns the core dir and
    // produces a broken /wp/wp-json/ path there; rest_url() honors the rewrite
    // and returns the correct root. For a standard "WP installed at root"
    // partner the two paths are identical, so this is safe for all customers.
    //
    // `adminUrl` and `homeUrl` are separately exposed for React code that needs
    // to build wp-admin redirect URLs (which correctly live under site_url) or
    // front-end URLs (home_url) — see SettingsManager.tsx session-expired redirects.
    $rest_root = untrailingslashit(rest_url()); // e.g. https://example.com/wp-json
    $rest_root = preg_replace('#/wp-json$#', '', $rest_root); // trim so React can append /wp-json/... itself

    wp_localize_script(
        'instaread-js',
        'INSTAREAD_DATA',
        [
            'pluginUrl'    => INSTAREAD_PLUGIN_URL,
            'siteUrl'      => $rest_root,
            'adminUrl'     => admin_url(),
            'homeUrl'      => home_url(),
            'nonce'        => wp_create_nonce('wp_rest'),
            'assetsBaseUrl' => $app_base,
            'audioBaseUrl'  => $app_base . 'audio/',
            'initialRoute'  => $initial_route,
            'isConfigured'  => $is_configured,
        ]
    );
}

/**
 * The Vite bundle is an ES module (uses `export`/`import.meta`). WordPress emits
 * a classic `<script src=…>` tag by default, which can fail to parse in some
 * browsers and leaves the admin loader stuck. Amend the script tag that WordPress
 * has already produced (for the script we registered via wp_register_script()
 * + wp_enqueue_script() in instaread_enqueue_assets) by adding type="module" — we
 * never author a <script> tag ourselves.
 */
add_filter('script_loader_tag', 'instaread_script_loader_tag_module', 10, 2);

function instaread_script_loader_tag_module($tag, $handle) {
    if ($handle !== 'instaread-js') {
        return $tag;
    }
    if (strpos($tag, ' type=') !== false) {
        // Replace whatever type attribute WordPress emitted with type="module".
        $tag = preg_replace('/\stype=([\"\']).*?\1/', ' type="module"', $tag, 1);
    } else {
        // Inject type="module" right after the opening <script.
        $tag = preg_replace('/^<script\b/', '<script type="module"', $tag, 1);
    }
    return $tag;
}

/**
 * Get initial hash route for the embedded app (used in iframe src hash)
 */
function instaread_get_initial_route_for_embed() {
    // Reading the page slug from the admin URL to derive the initial route.
    // No state change, so no nonce required.
    // phpcs:ignore WordPress.Security.NonceVerification.Recommended
    $slug = isset($_GET['page']) ? sanitize_key(wp_unslash($_GET['page'])) : '';
    $hook = $slug ? 'instaread_page_' . $slug : '';
    if (strpos($hook, 'instaread-register') !== false) {
        return '/register';
    }
    if (strpos($hook, 'instaread-request') !== false) {
        return '/request';
    }
    if (strpos($hook, 'instaread-website') !== false) {
        return '/website';
    }
    if (strpos($hook, 'instaread-voice') !== false) {
        return '/voice';
    }
    if (strpos($hook, 'instaread-configuration') !== false) {
        return '/configuration';
    }
    if (strpos($hook, 'instaread-position') !== false) {
        return '/position';
    }
    if (strpos($hook, 'instaread-manage-posts') !== false) {
        return '/manage-posts';
    }
    if (strpos($hook, 'instaread-contact') !== false) {
        return '/contact';
    }
    if (strpos($hook, 'instaread-ads') !== false) {
        return '/ads';
    }
    if (strpos($hook, 'instaread-pronunciation') !== false) {
        return '/pronunciation';
    }
    if (strpos($hook, 'instaread-player-metrics') !== false) {
        return '/metrics';
    }
    return '/';
}
