<?php
/**
 * Instaread Player Injector
 * 
 * Handles server-side injection of the Instaread player into WordPress post content.
 * Reads configuration from WordPress database options set by the React admin app.
 */

if (!defined('ABSPATH')) {
    exit;
}

require_once plugin_dir_path(__FILE__) . 'utils.php';

class InstareadPlayerInjector {
    private static $instance;
    private static $debug = false;  // Enable only when WP_DEBUG is active
    
    private $settings;
    
    /**
     * Initialize the player injector (singleton)
     */
    public static function init() {
        if (null === self::$instance) {
            self::$instance = new self();
            // Mirror WP_DEBUG so debug logs only appear in dev environments
            self::$debug = defined('WP_DEBUG') && WP_DEBUG;
        }
        return self::$instance;
    }
    
    /**
     * Constructor - registers WordPress hooks
     */
    /**
     * Constructor - registers WordPress hooks
     */
    private function __construct() {
        // Load settings from database
        $this->settings = $this->get_settings();

        // Register CSS for player slot
        add_action('wp_enqueue_scripts', [$this, 'enqueue_player_styles']);

        // Load the partner JS site-wide (head) so floating-player can initialize on every
        // page, not just posts. The <instaread-player> slot is still injected post-only via
        // the_content below — non-post pages just get the script and any floating-player
        // bootstrap it triggers.
        add_action('wp_head', [$this, 'print_partner_script_tag'], 5);

        // ALWAYS use the_content filter - it's more reliable than output buffering
        // The inject_player method handles both default and custom positioning
        add_filter('the_content', [$this, 'inject_player'], 15, 1);
        
        if ($this->settings['use_custom_position']) {
            $this->log('Using content filter injection mode with CUSTOM positioning.');
        } else {
            $this->log('Using content filter injection mode with DEFAULT positioning.');
        }
        
        $this->log('Instaread Player Injector initialized.');
        $this->log($this->settings);
    }
    

    
    /**
     * Debug logging
     */
    private function log($msg) {
        // if (self::$debug) {
        //     error_log('[InstareadPlayerInjector] ' . print_r($msg, true));
        // }
    }
    
    /**
     * Check if player should be injected based on post publication date
     * 
     * @param WP_Post $post The post object
     * @return bool True if player should be injected, false otherwise
     */
    private function should_inject_by_date($post) {
        $manage_posts = $this->settings['manage_posts'] ?? ['option' => 'enable_all'];
        $option = $manage_posts['option'] ?? 'enable_all';
        
        $this->log('Checking date filter - option: ' . $option);
        
        // Handle different options
        switch ($option) {
            case 'enable_all':
                return true;
                
            case 'disable_all':
                return false;
                
            case 'enable_specific':
                // Whitelist mode: player renders ONLY when the post matches an
                // include-list entry. Empty include lists = fail-safe silence
                // (no accidental global-enable when the customer forgot to
                // pick any categories/URLs). Mirrors the manual/blacklist
                // shape but inverted: match → allow, miss → block.

                $include_slugs = $manage_posts['includeSlugs'] ?? [];
                $include_tags  = $manage_posts['includeTags'] ?? [];
                $include_urls = $manage_posts['includeUrls'] ?? [];

                if (empty($include_slugs) && empty($include_tags) && empty($include_urls)) {
                    $this->log('Whitelist mode: no inclusions specified, BLOCKING player (nothing whitelisted)');
                    return false;
                }

                // --- 1. Check Categories ---
                if (!empty($include_slugs)) {
                    foreach ($include_slugs as $cat_slug) {
                        $cat_slug = trim($cat_slug);
                        if (empty($cat_slug)) continue;

                        if (has_category($cat_slug, $post)) {
                            $this->log("Whitelist mode: matched Category '$cat_slug', ALLOWING player");
                            return true;
                        }
                    }
                }

                // --- 1b. Check Tags ---
                // Tags are a SEPARATE taxonomy from categories — has_category()
                // never matches a tag. Publishers frequently group a series by
                // tag rather than category (wyofile's "America 250" run is the
                // `state-of-equality` tag, spread across history / photo-friday
                // / featured categories), so category-only targeting can't
                // express it at all.
                if (!empty($include_tags)) {
                    foreach ($include_tags as $tag_slug) {
                        $tag_slug = trim($tag_slug);
                        if (empty($tag_slug)) continue;

                        if (has_tag($tag_slug, $post)) {
                            $this->log("Whitelist mode: matched Tag '$tag_slug', ALLOWING player");
                            return true;
                        }
                    }
                }

                // --- 2. Check URLs ---
                if (!empty($include_urls)) {
                    $current_permalink = get_permalink($post);
                    if (!is_string($current_permalink)) {
                        $current_permalink = '';
                    }

                    $https_raw  = isset($_SERVER['HTTPS']) ? sanitize_text_field(wp_unslash($_SERVER['HTTPS'])) : '';
                    $https_on   = $https_raw !== '' && strtolower($https_raw) !== 'off';
                    $server_port = isset($_SERVER['SERVER_PORT']) ? absint(wp_unslash($_SERVER['SERVER_PORT'])) : 0;
                    $port_443   = $server_port === 443;
                    $protocol   = ($https_on || $port_443) ? "https://" : "http://";
                    $http_host = isset($_SERVER['HTTP_HOST']) ? sanitize_text_field(wp_unslash($_SERVER['HTTP_HOST'])) : '';
                    $request_uri = isset($_SERVER['REQUEST_URI']) ? sanitize_text_field(wp_unslash($_SERVER['REQUEST_URI'])) : '';
                    $current_request_url = $protocol . $http_host . $request_uri;

                    $this->log("Whitelist mode: checking URL inclusions against permalink='$current_permalink'");

                    foreach ($include_urls as $inc_url) {
                        $inc_url = trim((string) $inc_url);
                        if ($inc_url === '') continue;

                        // Same normalize + exact/prefix match logic as the
                        // blacklist path — a customer expecting "URL X enables
                        // its sub-pages too" gets consistent behavior across
                        // both modes.
                        $norm_inc_url = rtrim($inc_url, '/');
                        $norm_permalink = rtrim($current_permalink, '/');
                        $norm_request = rtrim($current_request_url, '/');

                        if ($norm_permalink === $norm_inc_url ||
                            $norm_request === $norm_inc_url ||
                            strpos($norm_permalink, $norm_inc_url) === 0 ||
                            strpos($norm_request, $norm_inc_url) === 0
                        ) {
                            $this->log("Whitelist mode: matched URL '$inc_url', ALLOWING player");
                            return true;
                        }
                    }
                }

                $this->log('Whitelist mode: no matching inclusions found, BLOCKING player');
                return false;

            case 'manual':
                // For manual mode (Blacklist):
                // 1. Check Categories (manualSlugs)
                // 1b. Check Tags (manualTags)
                // 2. Check URLs (excludedUrls)
                // 3. Check page classes (excludedPageClasses)

                $manual_slugs = $manage_posts['manualSlugs'] ?? [];
                $manual_tags  = $manage_posts['manualTags'] ?? [];
                $excluded_urls = $manage_posts['excludedUrls'] ?? [];
                $excluded_page_classes = $manage_posts['excludedPageClasses'] ?? [];

                if (empty($manual_slugs) && empty($manual_tags) && empty($excluded_urls) && empty($excluded_page_classes)) {
                    $this->log('Manual mode (Blacklist): no exclusions specified, allowing all');
                    return true;
                }

                // --- 1. Check Categories ---
                if (!empty($manual_slugs)) {
                    foreach ($manual_slugs as $cat_slug) {
                        $cat_slug = trim($cat_slug);
                        if (empty($cat_slug)) continue;

                        if (has_category($cat_slug, $post)) {
                            $this->log("Manual mode (Blacklist): matched Category '$cat_slug', BLOCKING player");
                            return false;
                        }
                    }
                }

                // --- 1b. Check Tags ---
                // Mirrors the whitelist tag check; see the note there on why
                // has_category() alone can't express a tag-grouped series.
                if (!empty($manual_tags)) {
                    foreach ($manual_tags as $tag_slug) {
                        $tag_slug = trim($tag_slug);
                        if (empty($tag_slug)) continue;

                        if (has_tag($tag_slug, $post)) {
                            $this->log("Manual mode (Blacklist): matched Tag '$tag_slug', BLOCKING player");
                            return false;
                        }
                    }
                }

                // --- 2. Check URLs ---
                if (!empty($excluded_urls)) {
                    // Get current full URL or permalink
                    $current_permalink = get_permalink($post);
                    if (!is_string($current_permalink)) {
                        $current_permalink = '';
                    }

                    // Also check actual request URI for safety
                    $https_raw  = isset($_SERVER['HTTPS']) ? sanitize_text_field(wp_unslash($_SERVER['HTTPS'])) : '';
                    $https_on   = $https_raw !== '' && strtolower($https_raw) !== 'off';
                    $server_port = isset($_SERVER['SERVER_PORT']) ? absint(wp_unslash($_SERVER['SERVER_PORT'])) : 0;
                    $port_443   = $server_port === 443;
                    $protocol   = ($https_on || $port_443) ? "https://" : "http://";
                    $http_host = isset($_SERVER['HTTP_HOST']) ? sanitize_text_field(wp_unslash($_SERVER['HTTP_HOST'])) : '';
                    $request_uri = isset($_SERVER['REQUEST_URI']) ? sanitize_text_field(wp_unslash($_SERVER['REQUEST_URI'])) : '';
                    $current_request_url = $protocol . $http_host . $request_uri;

                    $this->log("Manual mode (Blacklist): checking URL exclusions against permalink='$current_permalink'");

                    foreach ($excluded_urls as $ex_url) {
                        $ex_url = trim((string) $ex_url);
                        if ($ex_url === '') continue;

                        // Normalize URLs for comparison (remove trailing slashes)
                        $norm_ex_url = rtrim($ex_url, '/');
                        $norm_permalink = rtrim($current_permalink, '/');
                        $norm_request = rtrim($current_request_url, '/');

                        // Check match (Simple Exact Match or StartWith for sub-pages?)
                        // User asked "paste entire url in that url the player should not load"
                        // So exact match is primary. But maybe should match children?
                        // "in THAT url the player should not load" implies that specific page.
                        // But previous logic supported children. Let's support children if it's a "prefix" match match on path?
                        // For now, let's do EXACT match and STARTS WITH (for subpages).

                        if ($norm_permalink === $norm_ex_url || 
                            $norm_request === $norm_ex_url ||
                            strpos($norm_permalink, $norm_ex_url) === 0 || // Starts with excluded URL
                            strpos($norm_request, $norm_ex_url) === 0      // Starts with excluded URL
                        ) {
                             $this->log("Manual mode (Blacklist): matched URL '$ex_url', BLOCKING player");
                             return false;
                        }
                    }
                }

                // --- 3. Check page classes ---
                // Body classes WordPress puts on the page, e.g. `page-parent`
                // (hub pages that only list child-page cards) or a
                // `page-template-…` class. Pages have no categories/tags, so
                // this is how a page type is excluded. Server-side: no slot,
                // no reserved-height layout shift.
                if (!empty($excluded_page_classes) && is_array($excluded_page_classes)) {
                    $matched = array_intersect($excluded_page_classes, get_body_class());
                    if (!empty($matched)) {
                        $this->log('Manual mode (Blacklist): matched page class "' . implode(', ', $matched) . '", BLOCKING player');
                        return false;
                    }
                }

                $this->log('Manual mode (Blacklist): no matching exclusions found, allowing player');
                return true;
                
            case 'enable_date_range':
                // Check date range
                if (empty($manage_posts['dateRange'])) {
                    $this->log('No date range specified, allowing all');
                    return true;
                }
                
                $date_range = $manage_posts['dateRange'];
                $filter_type = $date_range['filterType'] ?? 'after';
                
                // Parse post date
                $post_date_raw = (string) ($post->post_date ?? '');
                $post_date = $post_date_raw !== '' ? strtotime($post_date_raw) : false;
                if ($post_date === false) {
                    $this->log('Could not parse post date: ' . $post_date_raw);
                    return true;
                }
                
                $this->log("Post date (raw): {$post->post_date}, filter type: $filter_type");
                
                switch ($filter_type) {
                    case 'after':
                        // Posts published AFTER the specified date (exclusive)
                        // "After 25th" means posts from 26th onwards
                        if (empty($date_range['date'])) {
                            return true;
                        }
                        $filter_date = $this->parse_date_string($date_range['date']);
                        if ($filter_date === false) {
                            $this->log('Could not parse filter date: ' . $date_range['date']);
                            return true;
                        }
                        // Add 1 day to make it exclusive (post must be from the day AFTER the filter date)
                        $filter_date_next_day = $filter_date + (24 * 60 * 60);
                        $result = $post_date >= $filter_date_next_day;
                        $this->log("After filter (exclusive): post_date >= day_after_filter? $result (post: " . gmdate('Y-m-d', $post_date) . ", must be on or after: " . gmdate('Y-m-d', $filter_date_next_day) . ")");
                        return $result;
                        
                    case 'before':
                        // Posts published BEFORE the specified date (exclusive)
                        // "Before 25th" means posts up to 24th only
                        if (empty($date_range['date'])) {
                            return true;
                        }
                        $filter_date = $this->parse_date_string($date_range['date']);
                        if ($filter_date === false) {
                            $this->log('Could not parse filter date: ' . $date_range['date']);
                            return true;
                        }
                        // Strictly before (post must be before midnight of the filter date)
                        $result = $post_date < $filter_date;
                        $this->log("Before filter (exclusive): post_date < filter_date? $result (post: " . gmdate('Y-m-d', $post_date) . ", must be before: " . gmdate('Y-m-d', $filter_date) . ")");
                        return $result;
                        
                    case 'between':
                        // Posts published BETWEEN start and end dates
                        if (empty($date_range['startDate']) || empty($date_range['endDate'])) {
                            $this->log('Missing start or end date for between filter');
                            return true;
                        }
                        $start_date = $this->parse_date_string($date_range['startDate']);
                        $end_date = $this->parse_date_string($date_range['endDate']);
                        
                        if ($start_date === false || $end_date === false) {
                            $this->log('Could not parse start/end dates');
                            return true;
                        }
                        
                        // Add 23:59:59 to end date to include posts from that full day
                        $end_date += (24 * 60 * 60 - 1);
                        
                        $result = $post_date >= $start_date && $post_date <= $end_date;
                        $this->log("Between filter: start <= post_date <= end? $result (post: " . gmdate('Y-m-d', $post_date) . ", start: " . gmdate('Y-m-d', $start_date) . ", end: " . gmdate('Y-m-d', $end_date) . ")");
                        return $result;
                        
                    default:
                        return true;
                }
                
            default:
                return true;
        }
    }
    
    /**
     * Parse date string in DD/MM/YYYY format to Unix timestamp
     * 
     * @param string $date_string Date in DD/MM/YYYY format
     * @return int|false Unix timestamp or false on failure
     */
    private function parse_date_string($date_string) {
        // Date format from React: DD/MM/YYYY
        $parts = explode('/', $date_string);
        if (count($parts) !== 3) {
            return false;
        }
        
        $day = intval($parts[0]);
        $month = intval($parts[1]);
        $year = intval($parts[2]);
        
        if (!checkdate($month, $day, $year)) {
            return false;
        }
        
        // Create timestamp at midnight of that date
        return mktime(0, 0, 0, $month, $day, $year);
    }
    
    /**
     * Get settings from WordPress database
     * Reads from the options saved by the React admin app
     */
    private function get_settings() {
        $db_settings = get_option('instaread_player_settings', []);
        
        // $this->log('Loaded settings from database: ' . print_r($db_settings, true));
        
        // Build settings array with defaults
        return [
            'configured' => !empty($db_settings['configured']),
            'show_audio_coming_soon' => array_key_exists('show_audio_coming_soon', $db_settings) ? (bool) $db_settings['show_audio_coming_soon'] : true,
            'publication' => $db_settings['publication'] ?? sanitize_title(get_bloginfo('name')),
            // 'custom_js_url' intentionally NOT read from db_settings as of
            // 1.2.19. The /callback REST route that used to write this field
            // has been removed (see engineering-docs/features/remove-callback-endpoint-2026-09-17.md).
            // For legacy installs where an older callback wrote a value
            // into wp_options, we deliberately ignore it — every partner's
            // S3 script URL is derived by convention below.
            'website_name' => $db_settings['website_name'] ?? get_bloginfo('name'),
            'color' => $db_settings['color'] ?? '#9266D8',
            'player_type' => $db_settings['player_type'] ?? '',
            'player_design' => $db_settings['player_design'] ?? 'audio_centric',
            'appearance' => $db_settings['appearance'] ?? 'Auto (Background)',
            'player_label' => $db_settings['player_label'] ?? 'Listen to this article',
            'disclaimer_enabled' => $db_settings['disclaimer_enabled'] ?? false,
            'disclaimer_text' => $db_settings['disclaimer_text'] ?? '',
            'disclaimer_text_color' => $db_settings['disclaimer_text_color'] ?? '#6B7280',
            'display_ads' => $db_settings['display_ads'] ?? true,
            'voice_ads' => $db_settings['voice_ads'] ?? true,
            'injection_context' => $db_settings['injection_context'] ?? 'singular',
            'use_custom_position' => $db_settings['use_custom_position'] ?? false,
            'injection_rules' => $db_settings['injection_rules'] ?? [
                [
                    'target_selector' => '.entry-content',
                    'insert_position' => 'prepend',
                    'exclude_slugs' => []
                ]
            ],
            'slot_css' => '',
            
            // Manage posts settings (for date filtering)
            'manage_posts' => $db_settings['manage_posts'] ?? ['option' => 'enable_all'],

            // Per-post-type enable map. Default preserves the old hardcoded
            // `$post->post_type !== 'post'` bail semantic — existing sites
            // upgrading see no behavior change until an admin opts new post
            // types in via the React ManagePosts UI. See config/options.php
            // `enabled_post_types` for the full doc.
            'enabled_post_types' => $db_settings['enabled_post_types'] ?? ['post' => true],
        ];
    }
    
    /**
     * Enqueue player slot styles
     *
     * Gated on `configured` so a plugin that's activated but never connected
     * to Instaread doesn't ship layout-reservation CSS to visitors. Before
     * this guard the ~2 KB inline stylesheet loaded on every front-end page
     * from the moment activation happened, even though no player would ever
     * render on that site — dead bytes plus a stray fingerprint on customer
     * sites that stalled at plugin activation. Once the customer completes
     * Connect to Instaread, `configured` flips to true and the CSS resumes.
     */
    public function enqueue_player_styles() {
        if (empty($this->settings['configured'])) {
            return;
        }

        // Reserve the player's final height per design + viewport so the swap from
        // loader/placeholder to the real player produces no cumulative layout shift.
        // Mobile-first (<650px) base values; the min-width:650px block sets desktop heights.
        $css = '.instaread-player-slot { position: relative; display: block; }'
            . '.instaread-player-slot[data-design="compact_player"] { min-height: 135px; }'
            . '.instaread-player-slot[data-design="acoustic_player"] { min-height: 236px; }'
            . '.instaread-player-slot[data-design="compact_acoustic_player"] { min-height: 188px; }'
            // custom_* designs: same numbers as their design_heights slot values
            . '.instaread-player-slot[data-design="custom_hellomagazine"] { min-height: 76px; }'
            . '@media (min-width: 650px) {'
            . '.instaread-player-slot[data-design="compact_player"] { min-height: 85px; }'
            . '.instaread-player-slot[data-design="acoustic_player"] { min-height: 160px; }'
            . '.instaread-player-slot[data-design="compact_acoustic_player"] { min-height: 160px; }'
            . '.instaread-player-slot[data-design="custom_hellomagazine"] { min-height: 85px; }'
            . '}'
            // Chain the reserved height down to the loader's offsetParent.
            //
            // The partner script builds <instaread-player> (a custom element, so
            // display:inline by default and NO height) > div.instaread-audio-player
            // (position:relative, so it IS the loader's offsetParent) and inside that
            // an absolutely-positioned .instaread-loader at `top:50%` plus an iframe
            // the script starts at `height:0`. With the loader out of flow and the
            // iframe at zero, .instaread-audio-player has height 0 at first paint, so
            // `top:50%` resolves against 0 and the loader paints at the TOP of the
            // slot; when the iframe reports its height the container grows and the
            // loader JUMPS to the middle. MEASURED in headless Chrome: a 43-80px jump
            // on every design, at both breakpoints.
            //
            // `min-height: inherit` copies the slot's own computed min-height down the
            // two levels, so the offsetParent is already full height on the first
            // paint and `top:50%` is correct immediately (measured: shift 0px). Using
            // inherit rather than repeating the pixel values means this tracks the
            // table above automatically, media query included - add a design up there
            // and this needs no edit.
            //
            // Scoped under `.instaread-player-slot >` on purpose: the floating player
            // builds the same .instaread-audio-player class with no slot wrapper, and
            // must not be given a height by us.
            . '.instaread-player-slot > instaread-player { display: block; min-height: inherit; }'
            . '.instaread-player-slot > instaread-player > .instaread-audio-player { min-height: inherit; }';
        // Register a dummy handle if not already registered so we can attach inline CSS.
        if (!wp_style_is('instaread-player', 'registered')) {
            wp_register_style('instaread-player', false, [], '1.0.0');
        }
        wp_enqueue_style('instaread-player');
        wp_add_inline_style('instaread-player', $css);

        // Roboto for the disclaimer, so it matches the player's own
        // "Listen to this article" face.
        //
        // The player declares @font-face against
        // static.dwcdn.net/.../roboto_400.woff2, which serves NO
        // Access-Control-Allow-Origin. Webfonts are CORS-gated, so that URL
        // works inside the player iframe (same origin as that document) but is
        // BLOCKED from the publisher's page — setting `font-family: Roboto`
        // alone silently fell through to the theme's serif (ithacavoice,
        // 2026-10-23). Google's copy of the same typeface sends `ACAO: *`.
        //
        // Only loaded when a disclaimer will actually render, so sites without
        // one pay nothing. `display=swap` keeps it off the critical path.
        if (
            !empty($this->settings['disclaimer_enabled'])
            && !empty($this->settings['disclaimer_text'])
            && !wp_style_is('instaread-roboto', 'enqueued')
        ) {
            wp_enqueue_style(
                'instaread-roboto',
                'https://fonts.googleapis.com/css2?family=Roboto:ital,wght@0,400;1,400&display=swap',
                [],
                null
            );
        }
    }

    /**
     * Print the partner JS script tag in <head> on every front-end page.
     *
     * Site-wide load (vs. per-post inline injection) lets the script's floating-player
     * bootstrap initialize on non-post pages too. The post-only <instaread-player> slot
     * is still injected by inject_player() via the_content; this script just defines
     * the custom element and starts the floating-player orchestration.
     *
     * Loads on every front-end page as long as the plugin knows its
     * publication (i.e. `configured` is set). Intentionally NOT gated on
     * `show_audio_coming_soon` — that toggle controls only the visible
     * player slot in inject_player(); the script itself is Instaread's
     * diagnostic + telemetry surface and must load regardless of whether
     * the customer has hidden the on-post player. Never runs in wp-admin.
     */
    public function print_partner_script_tag() {
        if (is_admin()) {
            return;
        }
        if (empty($this->settings['configured'])) {
            return;
        }

        $publication_raw = $this->settings['publication'];
        $publication = instaread_normalize_publication($publication_raw);
        if (empty($publication)) {
            return;
        }

        // Cache-buster aligned with render_single (changes every minute).
        $version = floor(time() / 60) * 60000;
        // As of 1.2.19 the script URL is ALWAYS derived by convention.
        // The prior `!empty($this->settings['custom_js_url'])` branch was
        // removed alongside the /callback REST route that wrote to that
        // field — see engineering-docs/features/remove-callback-endpoint-2026-09-17.md.
        // A customer's script lives at instaread-scripts/instaread.<slug>.js
        // in our S3 bucket; there's no per-install override any more.
        $script_url = sprintf(
            'https://s3.us-east-1.amazonaws.com/instaread-scripts/instaread.%s.js?version=%d',
            $publication,
            $version
        );

        // Optimizer opt-out attributes:
        //   data-cfasync="false"       — Cloudflare Rocket Loader skips this tag.
        //                                Rocket Loader otherwise rewrites async scripts
        //                                through its proxy and breaks ES modules with
        //                                CORS errors.
        //   data-no-optimize="1"       — WP Rocket / Autoptimize: don't combine/minify.
        //                                Combining a module into a non-module bundle
        //                                breaks the import graph; cached hashes also
        //                                go stale every minute because of the
        //                                ?version= cache buster.
        //   data-no-defer="1"          — WP Rocket / Autoptimize: don't re-defer
        //                                (we already control loading via `async`).
        //   data-no-minify="1"         — WP Rocket / Autoptimize: don't minify
        //                                (the upstream file is already minified).
        //   data-nitro-exclude         — NitroPack: don't proxy this script through
        //                                its CDN, which would delay picking up new
        //                                builds and serve stale modules.
        //   data-perfmatters-exclude-defer="1"
        //   data-perfmatters-exclude="1"
        //                              — Perfmatters: don't defer, and don't hold
        //                                the script in "Delay JavaScript". That
        //                                feature rewrites `type="module"` to
        //                                `data-perfmatters-type="module"` and only
        //                                replays the script after the FIRST user
        //                                interaction, so the player stayed blank
        //                                until the reader scrolled or tapped —
        //                                most visible on mobile, where the slot
        //                                sits below the fold (reported by
        //                                redcarpet-fashionawards, 2026-10-09).
        //   crossorigin                — REQUIRED, not cosmetic. A
        //                                `type="module"` script is always
        //                                fetched in CORS mode. Several hosts
        //                                auto-emit `<link rel="preload"
        //                                as="script">` for it WITHOUT
        //                                crossorigin, which fetches in no-cors
        //                                mode; the browser then reuses that
        //                                cached response for the module, it
        //                                fails the CORS check, and the module
        //                                NEVER EXECUTES — the player element
        //                                stays empty with no error beyond a
        //                                preload warning (notyouraverageamerican,
        //                                2026-10-15). Declaring it here makes
        //                                both requests the same mode. S3 already
        //                                returns `Access-Control-Allow-Origin: *`,
        //                                so this is safe for every partner.
        //
        // NOT handled by an attribute: Hummingbird (WPMU DEV) "Delay
        // JavaScript". It rewrites type="module" to type="wphb-delay-type",
        // which makes the tag inert, and it honors no opt-out attribute — its
        // exclusions live in stored settings. See
        // instaread_hummingbird_exclude_from_delay_js() in optimizer-compat.php
        // for the settings write, plus a script_loader_tag repair filter as a
        // fallback (notyouraverageamerican, 2026-10-16).
        printf(
            '<script type="module" async crossorigin data-cfasync="false" data-no-optimize="1" data-no-defer="1" data-no-minify="1" data-nitro-exclude data-perfmatters-exclude-defer="1" data-perfmatters-exclude="1" src="%s"></script>' . "\n",
            esc_url($script_url)
        );
    }


    /**
     * Main injection function - called by WordPress 'the_content' filter
     * 
     * @param string $content The post content
     * @return string Modified content with player injected
     */
    public function inject_player($content) {
        // Check 0: Idempotency — bail if this content already carries our slot.
        // WordPress' `the_content` filter is invoked more than once per page on
        // several page builders (tagDiv Composer / Newspaper theme calls it
        // twice — once for a preview/meta pass, once for the full body block),
        // which used to render two live players stacked on the article. Also
        // covers the case where an author has manually pasted the shortcode
        // and the auto-injector would otherwise add a second slot on top.
        if (strpos($content, 'instaread-player-slot') !== false) {
            $this->log('Skipping injection: slot already present in content (dedup guard).');
            return $content;
        }

        // Note: 1.2.15 added a per-request static re-entrance guard and
        // a `is_reentrant_content_context()` framework detector to stop
        // double-inject on Newspack Popups / Elementor Popups / Popup
        // Maker / Divi. Both were removed in 1.2.20 after they were
        // found to silently block main-body injection on several themes
        // (ithacavoice on Newspack, others). The Check 0 dedup guard
        // above (bail if `instaread-player-slot` is already in the
        // content string) is a strong enough safeguard on its own —
        // any popup/widget path that runs the_content on inner content
        // AFTER our main-body pass will see the slot already in the
        // outer string and skip. Sites hitting the reverse ordering
        // are rare and prefer a duplicate slot over a missing player.

        // Check 1: Plugin must be configured
        if (!$this->settings['configured']) {
            $this->log('Skipping injection: plugin not configured');
            return $content;
        }

        // Check 1.5: Admin must explicitly opt in before any tags are injected.
        // Defaults off so nothing (script, slot, or player) is added until the
        // admin enables it — avoids layout shift while the service is being set up.
        if (empty($this->settings['show_audio_coming_soon'])) {
            $this->log('Skipping injection: show_audio_coming_soon is off');
            return $content;
        }

        // Check 2: Not in admin, is main query
        if (is_admin() || !is_main_query()) {
            return $content;
        }
        
        // Check 3: Post exists
        global $post;
        if (empty($post)) {
            return $content;
        }

        // Check 3.4: Home-page HARD guard. Always bail on the site homepage
        // and the blog-posts index regardless of enabled_post_types map or
        // per-post metabox setting. Two cases both covered:
        //   - is_front_page(): true for the static Page assigned as homepage
        //     (WP Settings → Reading → "Your homepage displays: A static page")
        //   - is_home(): true for the blog-posts index (dynamic or static)
        // Directive 2026-08-21: even if an admin enables the `page` post
        // type, the homepage template must never render the player. Applies
        // BEFORE the post-type gate so no configuration can override it.
        if (is_front_page() || is_home()) {
            $this->log('Skipping injection: home/front page');
            return $content;
        }

        // Check 3.5: Post-type gate. Replaces the older hardcoded
        // `$post->post_type !== 'post'` bail with the admin-configurable
        // `enabled_post_types` map. Default map is `{post: true}` on new
        // installs so upgrade behavior is identical to the old hardcode.
        // Admin can tick `page` (and any CPT) via the React ManagePosts UI.
        $enabled_types = $this->settings['enabled_post_types'] ?? ['post' => true];
        if (empty($enabled_types[$post->post_type])) {
            $this->log('Skipping injection: post type "' . $post->post_type . '" not in enabled_post_types');
            return $content;
        }

        // Check 4: Per-post enable/disable (from metabox)
        $post_enabled = get_post_meta($post->ID, '_instaread_enabled', true);
        if ($post_enabled === '0') {
            $this->log('Skipping injection: disabled for post ID ' . $post->ID);
            return $content;
        }
        
        // Check 5: Check if current URL is excluded
        $exclude_slugs = [];
        foreach ($this->settings['injection_rules'] as $rule) {
            if (!empty($rule['exclude_slugs']) && is_array($rule['exclude_slugs'])) {
                $exclude_slugs = array_merge($exclude_slugs, $rule['exclude_slugs']);
            }
        }
        
        $request_uri_safe = isset($_SERVER['REQUEST_URI']) ? sanitize_text_field(wp_unslash($_SERVER['REQUEST_URI'])) : '';
        $current_slug = wp_parse_url($request_uri_safe, PHP_URL_PATH) ?? '';
        $this->log('Current slug: ' . $current_slug);
        
        if ($exclude_slugs && in_array($current_slug, $exclude_slugs, true)) {
            $this->log('Skipping injection for excluded slug: ' . $current_slug);
            return $content;
        }
        
        // Check 6: Injection context (singular posts only by default)
        $ctx = $this->settings['injection_context'];
        if ($ctx === 'singular' && !is_singular()) {
            $this->log('Skipping injection: not singular context');
            return $content;
        }
        
        // Check 7: Date range filtering
        if (!$this->should_inject_by_date($post)) {
            $this->log('Skipping injection: post date outside allowed range');
            return $content;
        }
        
        // ⚠️⚠️ EVERYTHING BELOW RUNS INSIDE `the_content`, SO IT MUST NEVER THROW.
        // A `the_content` filter that raises an uncaught Error does not merely
        // hide the player — it aborts the single-post template and the reader
        // gets a critical-error page in place of the article. A missing
        // `ext-dom` did exactly that on one site after its host upgraded PHP.
        //
        // So the whole render+inject block is wrapped: on ANY Throwable we
        // return the caller's content untouched. Worst case the player is
        // absent for that request; the article is always served.
        // ⭐ Keep this catch — do not "simplify" it away. It is the only thing
        // standing between a plugin-side defect and the partner's whole page.
        try {
            // Build player HTML
            $player_html = $this->render_single();

            // Inject player at specified position(s)
            $use_custom = $this->settings['use_custom_position'];

            // DEBUG: Log injection settings
            $this->log("Injection settings: use_custom_position=" . ($use_custom ? 'TRUE' : 'FALSE'));
            // $this->log("Injection rules: " . print_r($this->settings['injection_rules'], true));

            $injected = $content;
            foreach ($this->settings['injection_rules'] as $rule) {
                $position = $rule['insert_position'] ?? 'prepend';
                $target_selector = $rule['target_selector'] ?? '.entry-content';

                $this->log("Processing rule: selector='$target_selector', position='$position'");

                $injected = $this->inject_at_position($injected, $player_html, $position, $target_selector, $use_custom);
            }

            return $injected;
        } catch (\Throwable $e) {
            // \Throwable covers both Exception and Error, and exists from PHP 7.0
            // (the plugin's declared `Requires PHP`), so this catches the
            // "class not found" / "call to undefined function" family too.
            $this->log('Injection aborted by an unexpected error; serving content unmodified: ' . $e->getMessage());
            return $content;
        }
    }

    /**
     * Render single player HTML
     *
     * @return string Player HTML
     */
    private function render_single() {
        global $post;

        $publicationRaw = $this->settings['publication'];
        $publication = instaread_normalize_publication($publicationRaw);
        $player_type = $this->settings['player_type'];
        $color = $this->settings['color'];
        // Neutralise themes that space every direct child of the content
        // container. Newspack ships
        //   `.entry .entry-content > * { margin: 32px 0; max-width: 100% }`
        // which wrapped the player in 32px of dead space top and bottom
        // (ithacavoice, 2026-10-23). That rule is 0-2-0 with no !important, so
        // an inline margin beats it; only the margin is reset, max-width and
        // everything else the theme sets are left alone.
        //
        // Prepended, so a partner's own `slot_css` still wins if they set a
        // margin deliberately.
        $slot_css = 'margin:0;' . $this->settings['slot_css'];
        $show_attribution = !empty($this->settings['show_attribution']) ? 'true' : 'false';

        // Get per-post voice if set
        $selected_voice = get_post_meta($post->ID, '_instaread_selected_voice', true);
        if (empty($selected_voice)) {
            $selected_voice = '';
        }

        // Use post ID to create a unique element ID to prevent collisions on multi-post pages.
        $player_id = 'instaread-player-' . $post->ID;

        $this->log("Rendering single player: publication=$publication (Raw: $publicationRaw), type=$player_type, color=$color");

        // The partner JS is loaded site-wide via print_partner_script_tag() (wp_head),
        // so the slot here is just the wrapper + the <instaread-player> custom element.
        // No PHP loader / no inline coordination script: the partner JS's connectedCallback
        // renders its own loader + iframe inside the custom element. The slot's reserved
        // height (see enqueue_player_styles, keyed off data-design) prevents layout shift
        // while the script is downloading.
        $html = sprintf(
            '<div class="instaread-player-slot" data-design="%s" style="%s">'
                . '<instaread-player publication="%s" p_type="%s" color="%s" data-show-attribution="%s" id="%s"></instaread-player>'
            . '</div>',
            esc_attr($player_type),
            esc_attr($slot_css),
            esc_attr($publication),
            esc_attr($player_type),
            esc_attr($color),
            esc_attr($show_attribution),
            esc_attr($player_id)
        );

        // Add disclaimer if enabled
        if ($this->settings['disclaimer_enabled'] && !empty($this->settings['disclaimer_text'])) {
            $html .= sprintf(
                // `margin` is written in full (not just margin-top) because some
                // themes space every direct child of the content container —
                // Newspack ships `.entry .entry-content > * { margin: 32px 0 }`,
                // which added 32px above AND below the disclaimer. An inline
                // style beats that rule (0-2-0, no !important) without needing
                // !important here.
                // Roboto matches the player UI (the iframe loads
                // roboto_400.woff2 from player_layout_config.font_url), but
                // that webfont lives INSIDE the iframe — the disclaimer is a
                // <p> in the publisher's own DOM and cannot use it. Hence the
                // fallback chain: Roboto when the site happens to have it,
                // otherwise the system UI sans, never the theme's serif.
                '<p class="instaread-disclaimer" style="font-family: Roboto, -apple-system, BlinkMacSystemFont, \'Segoe UI\', Helvetica, Arial, sans-serif; font-style: italic; font-size: 10px; color: %s; margin: 8px 0 0 0; text-align: center; word-wrap: break-word;">%s</p>',
                esc_attr($this->settings['disclaimer_text_color']),
                esc_html($this->settings['disclaimer_text'])
            );
        }

        return $html;
    }
    
    
    /**
     * Inject player HTML at specified position in content
     * 
     * @param string $content Post content
     * @param string $player_html Player HTML to inject
     * @param string $position Injection position
     * @param string $target_selector CSS selector for custom positioning
     * @param bool $use_custom Whether to use custom CSS selector positioning
     * @return string Modified content
     */
    private function inject_at_position($content, $player_html, $position, $target_selector = '.entry-content', $use_custom = false) {
        
        // If using custom positioning with a CSS selector, try DOMDocument first
        if ($use_custom && !empty($target_selector)) {
            $result = $this->inject_with_selector($content, $player_html, $target_selector, $position);
            if ($result !== false) {
                $this->log("Custom selector injection succeeded at '$target_selector'.");
                return $result;
            }
            // If selector-based injection failed (expected when selector is a theme wrapper),
            // Log it and continue with position-based injection
            $this->log("Custom selector '$target_selector' not found in content (likely a theme wrapper). Using position-based injection.");
        }
        
        // Default positioning (or fallback)
        switch ($position) {
            case 'prepend':
                $content = $player_html . $content;
                $this->log("Prepended player markup.");
                break;
                
            case 'append':
                $content .= $player_html;
                $this->log("Appended player markup.");
                break;
                
            case 'before_element':
                // Insert before first paragraph tag, fallback to prepend
                if (preg_match('/<p\b[^>]*>/i', $content, $matches, PREG_OFFSET_CAPTURE)) {
                    $pos_start = $matches[0][1];
                    $content = substr_replace($content, $player_html, $pos_start, 0);
                    $this->log("Inserted player markup before first <p> element.");
                } else {
                    $content = $player_html . $content;
                    $this->log("No <p> tag found; prepended player markup.");
                }
                break;
                
            case 'after_element':
                // Insert after first closing </p>, fallback to append
                if (preg_match('/<\/p>/i', $content, $matches, PREG_OFFSET_CAPTURE)) {
                    $pos_end = $matches[0][1] + strlen($matches[0][0]);
                    $content = substr_replace($content, $player_html, $pos_end, 0);
                    $this->log("Inserted player markup after first </p> element.");
                } else {
                    $content .= $player_html;
                    $this->log("No </p> tag found; appended player markup.");
                }
                break;
                
            case 'inside_first_child':
                // Insert immediately inside the first block-level element opening tag
                if (preg_match('/<(div|section|article|p|blockquote)[^>]*>/i', $content, $matches, PREG_OFFSET_CAPTURE)) {
                    $pos_start = $matches[0][1] + strlen($matches[0][0]);
                    $content = substr_replace($content, $player_html, $pos_start, 0);
                    $this->log("Inserted player markup inside first child element.");
                } else {
                    $content = $player_html . $content;
                    $this->log("No suitable element found; prepended player markup.");
                }
                break;
                
            case 'inside_last_child':
            case 'inside_element':
                // Insert before last closing block-level element tag
                $pattern = '/<\/(div|section|article|p|blockquote)>/i';
                if (preg_match_all($pattern, $content, $matches, PREG_OFFSET_CAPTURE)) {
                    $last = end($matches[0]);
                    $pos_start = $last[1];
                    $content = substr_replace($content, $player_html, $pos_start, 0);
                    $this->log("Inserted player markup inside last child or element.");
                } else {
                    $content .= $player_html;
                    $this->log("No closing container tag found; appended player markup.");
                }
                break;
                
            default:
                // Unknown position - fallback to prepend (most common default)
                $content = $player_html . $content;
                $this->log("Unknown position '$position'; prepended player markup (default).");
                break;
        }
        
        return $content;
    }
    
    /**
     * Inject player using CSS selector to find target element
     * 
     * @param string $content Post content HTML
     * @param string $player_html Player HTML to inject
     * @param string $selector CSS selector (class or ID)
     * @param string $position Where to inject relative to element (before_element, after_element, inside_first_child)
     * @return string|false Modified content or false if selector not found
     */
    private function inject_with_selector($content, $player_html, $selector, $position) {
        $this->log("Searching for custom selector: $selector, position: $position");
        
        if (empty($content)) {
            return false;
        }

        // ⚠️ `ext-dom` (the php-xml package) is OPTIONAL in PHP and is genuinely
        // absent on some hosts — a server rebuild or a PHP minor/major upgrade
        // that doesn't reinstall `phpX.Y-xml` leaves DOMDocument undefined.
        // `new DOMDocument()` then raises an `Error`, not a warning, and because
        // this runs inside the `the_content` filter on a single-post template
        // that fatal takes down the ENTIRE article page, not just the player.
        //
        // Returning false here is exactly what the caller already handles for a
        // selector that doesn't match: it falls through to the regex-based
        // position injection, so the player still renders. No behaviour change
        // on a host that has the extension.
        if (!class_exists('DOMDocument') || !class_exists('DOMXPath')) {
            $this->log('DOM extension (php-xml) unavailable; falling back to position-based injection.');
            return false;
        }

        // Use DOMDocument to parse HTML
        $dom = new DOMDocument();
        // Suppress warnings for malformed HTML
        libxml_use_internal_errors(true);
        // We use a body tag as a container to handle fragments correctly
        $dom->loadHTML('<?xml encoding="UTF-8"><body>' . $content . '</body>', LIBXML_HTML_NOIMPLIED | LIBXML_HTML_NODEFDTD);
        libxml_clear_errors();
        
        $xpath = new DOMXPath($dom);
        
        // Convert CSS selector to XPath
        $xpath_query = $this->css_to_xpath($selector);
        $this->log("XPath query: $xpath_query");
        
        $elements = $xpath->query($xpath_query);

        if (!$elements || $elements->length === 0) {
            $this->log("No elements found matching selector: $selector");
            return false;
        }
        
        // Get the first matching element
        $target = $elements->item(0);
        $this->log("Found target element: " . $target->nodeName);
        
        // Create the player element properly by loading it into its own DOM
        $player_dom = new DOMDocument();
        @$player_dom->loadHTML('<?xml encoding="UTF-8"><body>' . $player_html . '</body>', LIBXML_HTML_NOIMPLIED | LIBXML_HTML_NODEFDTD);
        
        $player_nodes = [];
        $body = $player_dom->getElementsByTagName('body')->item(0);
        if ($body) {
            foreach ($body->childNodes as $child) {
                $player_nodes[] = $dom->importNode($child, true);
            }
        }
        
        if (empty($player_nodes)) {
            $this->log("Failed to parse player HTML.");
            return false;
        }

        // Create a fragment for the player nodes
        $fragment = $dom->createDocumentFragment();
        foreach ($player_nodes as $node) {
            $fragment->appendChild($node);
        }

        // Inject based on position
        switch ($position) {
            case 'before_element':
                $target->parentNode->insertBefore($fragment, $target);
                break;
            case 'after_element':
                if ($target->nextSibling) {
                    $target->parentNode->insertBefore($fragment, $target->nextSibling);
                } else {
                    $target->parentNode->appendChild($fragment);
                }
                break;
            case 'inside_first_child':
                if ($target->firstChild) {
                    $target->insertBefore($fragment, $target->firstChild);
                } else {
                    $target->appendChild($fragment);
                }
                break;
            default:
                $target->parentNode->insertBefore($fragment, $target);
                break;
        }
        $this->log("Inserted player at '$selector' using DOM manipulation.");

        // Get the modified HTML from body
        $body = $dom->getElementsByTagName('body')->item(0);
        if ($body) {
            $result = '';
            foreach ($body->childNodes as $child) {
                $result .= $dom->saveHTML($child);
            }
            return $result;
        }
        
        return false;
    }
    
    /**
     * Convert simple CSS selector to XPath
     * Supports: .class, #id, tag.class, tag#id, tag, the child combinator `>`,
     * and a single-level `:has(...)`.
     *
     * ⚠️ Anything this does NOT understand is treated as a CLASS NAME, which
     * silently matches nothing — `inject_with_selector()` then returns false and
     * the caller falls back to a regex ("after the first </p>"). That failure is
     * invisible except in the debug log, so a selector can look configured and
     * correct while never being honoured. Before adding syntax to a partner's
     * `target_selector`, confirm it is in the supported list above.
     *
     * Concrete case (reversewinesnob, 2026-11-20): `.entry-content > p:has(img)`
     * compiled to three class lookups (`entry-content`, `>`, `p:has(img)`),
     * matched 0 nodes, and the player was injected after the intro paragraph
     * instead of after the image on every article — which the partner script then
     * corrected in JS, causing the layout shift this change removes.
     *
     * @param string $selector CSS selector
     * @return string XPath query
     */
    private function css_to_xpath($selector) {
        $selector = trim($selector);

        // `:has(x)` -> XPath predicate `[.//x]`. Extracted BEFORE the whitespace
        // split so the inner selector is never mistaken for a descendant step,
        // and so `p:has(img)` survives as one part. Single level only: a nested
        // `:has()` is not supported and is left for the fallback to reject.
        $has_predicates = [];
        $selector = preg_replace_callback(
            '/:has\(\s*([\w.#-]+)\s*\)/i',
            function ($m) use (&$has_predicates) {
                $inner = $m[1];
                // Reuse the same simple grammar for the inner selector so
                // `:has(.foo)` and `:has(img)` both work.
                if (preg_match('/^\.([\w-]+)$/', $inner, $mm)) {
                    $pred = "[.//*[contains(concat(' ', normalize-space(@class), ' '), ' " . $mm[1] . " ')]]";
                } elseif (preg_match('/^#([\w-]+)$/', $inner, $mm)) {
                    $pred = "[.//*[@id='" . $mm[1] . "']]";
                } elseif (preg_match('/^[\w]+$/', $inner)) {
                    $pred = "[.//" . $inner . "]";
                } else {
                    return $m[0]; // unsupported inner selector — leave as-is
                }
                $has_predicates[] = $pred;
                // Placeholder keeps this attached to its own part through the split.
                return '@@HAS' . (count($has_predicates) - 1) . '@@';
            },
            $selector
        );

        // Child combinator: mark `>` so the step that FOLLOWS it uses the child
        // axis instead of descendant. Spaces around it are optional in CSS.
        $selector = preg_replace('/\s*>\s*/', ' @@CHILD@@ ', $selector);

        // Split by space to handle descendant selectors (e.g., ".parent .child")
        $parts = preg_split('/\s+/', $selector, -1, PREG_SPLIT_NO_EMPTY);
        $xpath_parts = [];
        // Axis for the NEXT step: '//' descendant (default) or '/' child.
        $axes = [];
        $next_axis = '//';

        foreach ($parts as $part) {
            if ($part === '@@CHILD@@') {
                $next_axis = '/';
                continue;
            }

            // Pull back any :has() predicate that belonged to this part.
            $suffix = '';
            $part = preg_replace_callback('/@@HAS(\d+)@@/', function ($m) use (&$suffix, $has_predicates) {
                $suffix .= $has_predicates[(int) $m[1]];
                return '';
            }, $part);

            $before = count($xpath_parts);
            // One exit point per part so the :has() predicate and the child axis
            // are applied to every branch — an early `continue` would drop them.
            if (preg_match('/^#([\w-]+)$/', $part, $matches)) {
                // ID selector: #my-id
                $step = "*[@id='" . $matches[1] . "']";
            } elseif (preg_match('/^\.([\w-]+)$/', $part, $matches)) {
                // Class selector: .my-class
                $step = "*[contains(concat(' ', normalize-space(@class), ' '), ' " . $matches[1] . " ')]";
            } elseif (preg_match('/^([\w]+)#([\w-]+)$/', $part, $matches)) {
                // Tag with ID: div#my-id
                $step = $matches[1] . "[@id='" . $matches[2] . "']";
            } elseif (preg_match('/^([\w]+)\.([\w-]+)$/', $part, $matches)) {
                // Tag with class: div.my-class
                $step = $matches[1] . "[contains(concat(' ', normalize-space(@class), ' '), ' " . $matches[2] . " ')]";
            } elseif (preg_match('/^[\w]+$/', $part)) {
                // Plain tag: div, article, section
                $step = $part;
            } elseif ($part === '') {
                // The part was nothing but a :has() placeholder, e.g. the
                // selector ":has(img)" on its own — match any element.
                $step = '*';
            } else {
                // Fallback for unknown parts (treat as class)
                $step = "*[contains(concat(' ', normalize-space(@class), ' '), ' " . $part . " ')]";
            }

            $xpath_parts[] = $step . $suffix;
            $axes[] = $next_axis;
            $next_axis = '//'; // descendant again unless the next part is '>'
            unset($before);
        }

        // Join each step with its own axis — '//' for a descendant step, '/'
        // for one that followed a '>'. The first axis is always '//' so the
        // query stays relative to the document, as before.
        $query = '';
        foreach ($xpath_parts as $i => $step) {
            $query .= ($i === 0 ? '//' : $axes[$i]) . $step;
        }
        return $query;
    }
}

// Initialize the player injector
InstareadPlayerInjector::init();
