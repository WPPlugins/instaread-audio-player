<?php
/**
 * Instaread WordPress API – map between React form data and plugin settings
 */

if (!defined('ABSPATH')) {
    exit;
}

class Instaread_Settings_Mapper {

    /**
     * Transform React form data to plugin settings format.
     *
     * @param array $form_data React form data (may be partial — only the
     *                        fields the admin actually changed).
     * @param array $existing Existing settings from wp_options
     *                        (INSTAREAD_OPTION_SETTINGS). Pass this so fields
     *                        absent from $form_data preserve their stored
     *                        value instead of falling back to hardcoded
     *                        defaults. Empty array = first-time setup, defaults
     *                        apply as before.
     * @return array Plugin settings
     */
    public static function form_data_to_settings($form_data, $existing = []) {
        // Pluck helper: form_data value (React key) → existing snake_case
        // value → hardcoded default. Keeps the "?? default" grammar readable
        // while adding a preserve-existing layer between the two.
        $pluck = function ($react_key, $existing_key, $default) use ($form_data, $existing) {
            if (array_key_exists($react_key, $form_data)) {
                return $form_data[$react_key];
            }
            if (array_key_exists($existing_key, $existing)) {
                return $existing[$existing_key];
            }
            return $default;
        };

        // Font sizes (px): positive int, or null = not set (player keeps the
        // design's own default).
        $font_size = function ($v) {
            return (is_numeric($v) && (int) $v > 0) ? (int) $v : null;
        };

        $website_name = $pluck('websiteName', 'website_name', get_bloginfo('name'));

        // Player design, with the ad-free entitlement enforced.
        //
        // $pluck reads the incoming React payload first, so without this
        // check a customer could POST {"playerDesign":"acoustic_player_ad_free"}
        // straight to /wp-json/instaread/v1/settings and have it stored in
        // their own wp_options — and wp_options is what player-injector.php
        // actually renders from (data-design / p_type / slot height). Studio
        // rejects the same slug on its side, but the local value would still
        // render until the next successful sync overwrote it (up to an hour),
        // and could be re-POSTed on every page load.
        //
        // Entitlement comes from the stored server value only — never from
        // the payload. See
        // engineering-docs/features/ad-free-designs-gated-2026-09-18.md.
        $player_design = $pluck('playerDesign', 'player_type', 'audio_centric');
        if (
            is_string($player_design)
            && substr($player_design, -8) === '_ad_free'
            && empty($existing['show_ad_free_designs'])
        ) {
            $player_design = substr($player_design, 0, -8);
        }
        // Same for custom_* designs (show_custom_designs). They have no
        // ad-supported sibling, so fall back to acoustic_player.
        if (
            is_string($player_design)
            && strpos($player_design, 'custom_') === 0
            && empty($existing['show_custom_designs'])
        ) {
            $player_design = 'acoustic_player';
        }
        $player_colour = $pluck('playerColour', 'color', '#9266D8');
        // player_position + manage_posts are nested — we reconstruct them
        // from either the incoming payload OR the stored player_position /
        // manage_posts / injection_rules trio below, so preserve raw here
        // and let the section-level logic handle merging.
        $player_position = $form_data['playerPosition'] ?? null;
        $manage_posts = $form_data['managePosts'] ?? ($existing['manage_posts'] ?? ['option' => 'enable_all']);
        
        // Support both new flat 'voices' array and legacy 'selectedVoices' format
        $voices_flat = $form_data['voices'] ?? null;
        $selected_voices_legacy = $form_data['selectedVoices'] ?? null;
        
        $normalize_voices = function ($voices, $gender) {
            $result = [];
            if (!is_array($voices)) {
                return $result;
            }
            foreach ($voices as $voice) {
                if (is_string($voice)) {
                    $result[] = ['name' => sanitize_text_field($voice), 'gender' => $gender, 'accent' => 'american'];
                } elseif (is_array($voice)) {
                    $result[] = [
                        'id' => sanitize_text_field($voice['id'] ?? ''),
                        'name' => sanitize_text_field($voice['name'] ?? ''),
                        'gender' => sanitize_text_field($voice['gender'] ?? $gender),
                        'accent' => sanitize_text_field($voice['accent'] ?? 'american'),
                        'providerId' => intval($voice['providerId'] ?? 1),
                    ];
                }
            }
            return $result;
        };

        // Build selected_voices from whichever format is available
        if (is_array($voices_flat) && !empty($voices_flat)) {
            // New format: flat array with gender per voice
            $male_voices = [];
            $female_voices = [];
            foreach ($voices_flat as $voice) {
                $normalized = [
                    'id' => sanitize_text_field($voice['id'] ?? ''),
                    'name' => sanitize_text_field($voice['name'] ?? ''),
                    'gender' => sanitize_text_field($voice['gender'] ?? 'male'),
                    'accent' => sanitize_text_field($voice['accent'] ?? 'american'),
                    'providerId' => intval($voice['providerId'] ?? 1),
                ];
                $g = strtolower($normalized['gender']);
                if ($g === 'female') {
                    $female_voices[] = $normalized;
                } else {
                    $male_voices[] = $normalized;
                }
            }
            $selected_voices_result = ['male' => $male_voices, 'female' => $female_voices];
        } elseif (is_array($selected_voices_legacy)) {
            // Legacy format: { male: [...], female: [...] }
            $selected_voices_result = [
                'male' => $normalize_voices($selected_voices_legacy['male'] ?? [], 'male'),
                'female' => $normalize_voices($selected_voices_legacy['female'] ?? [], 'female'),
            ];
        } else {
            $selected_voices_result = ['male' => [], 'female' => []];
        }

        // Also store the raw flat voices array for round-trip
        $voices_raw = [];
        if (is_array($voices_flat)) {
            foreach ($voices_flat as $voice) {
                $voices_raw[] = [
                    'id' => sanitize_text_field($voice['id'] ?? ''),
                    'name' => sanitize_text_field($voice['name'] ?? ''),
                    'gender' => sanitize_text_field($voice['gender'] ?? 'male'),
                    'accent' => sanitize_text_field($voice['accent'] ?? 'american'),
                    'providerId' => intval($voice['providerId'] ?? 1),
                ];
            }
        }

        // Preserve stored position if the payload didn't include one.
        // Stored shape is snake_case: use_custom_position + injection_rules
        // (a list). Cast to the target trio so the downstream code stays
        // uniform.
        if ($player_position === null) {
            $stored_rule = $existing['injection_rules'][0] ?? [];
            $use_custom_position = (bool) ($existing['use_custom_position'] ?? false);
            $target_selector = $stored_rule['target_selector'] ?? '.entry-content';
            $insert_position = $stored_rule['insert_position'] ?? 'prepend';
        } else {
            $target_selector = '.entry-content';
            $insert_position = 'prepend';
            $use_custom_position = false;

            $use_default = $player_position['useDefault'] ?? true;
            if ($use_default === false || $use_default === 'false' || $use_default === 0) {
                $use_custom_position = true;
                if (!empty($player_position['customElement'])) {
                    $target_selector = sanitize_text_field($player_position['customElement']);
                }
                $position_map = [
                    'above' => 'before_element',
                    'below' => 'after_element',
                    'inside' => 'inside_first_child',
                ];
                $react_position = $player_position['position'] ?? 'above';
                $insert_position = $position_map[$react_position] ?? 'before_element';
            }
        }

        $exclude_slugs = [];
        if (isset($manage_posts['option']) && $manage_posts['option'] === 'exclude_specific' && !empty($manage_posts['specificUrls'])) {
            $exclude_slugs = array_filter(array_map('trim', explode("\n", $manage_posts['specificUrls'])));
        }

        $manage_posts_settings = ['option' => $manage_posts['option'] ?? 'enable_all'];
        if (!empty($manage_posts['dateRange'])) {
            $manage_posts_settings['dateRange'] = [
                'filterType' => sanitize_text_field($manage_posts['dateRange']['filterType'] ?? 'after'),
            ];
            if (!empty($manage_posts['dateRange']['date'])) {
                $manage_posts_settings['dateRange']['date'] = sanitize_text_field($manage_posts['dateRange']['date']);
            }
            if (!empty($manage_posts['dateRange']['startDate'])) {
                $manage_posts_settings['dateRange']['startDate'] = sanitize_text_field($manage_posts['dateRange']['startDate']);
            }
            if (!empty($manage_posts['dateRange']['endDate'])) {
                $manage_posts_settings['dateRange']['endDate'] = sanitize_text_field($manage_posts['dateRange']['endDate']);
            }
        }
        // NB: manage_posts keys are camelCase (manualSlugs / includeSlugs /
        // manualTags / includeTags), unlike the snake_case used elsewhere in
        // settings. Studio stores the blob opaquely and sync-logic copies it
        // back verbatim, so a casing slip here silently loses the value on
        // the next sync rather than erroring.
        if (!empty($manage_posts['manualTags']) && is_array($manage_posts['manualTags'])) {
            $manage_posts_settings['manualTags'] = array_map('sanitize_text_field', $manage_posts['manualTags']);
        }
        if (!empty($manage_posts['includeTags']) && is_array($manage_posts['includeTags'])) {
            $manage_posts_settings['includeTags'] = array_map('sanitize_text_field', $manage_posts['includeTags']);
        }
        if (!empty($manage_posts['manualSlugs']) && is_array($manage_posts['manualSlugs'])) {
            $manage_posts_settings['manualSlugs'] = array_map('sanitize_text_field', $manage_posts['manualSlugs']);
        }
        if (!empty($manage_posts['excludedUrls']) && is_array($manage_posts['excludedUrls'])) {
            $manage_posts_settings['excludedUrls'] = array_map('esc_url_raw', $manage_posts['excludedUrls']);
        }
        // Whitelist mode ("enable_specific") — include list of category slugs
        // and URLs. Stored alongside the blacklist arrays so a customer can
        // switch between modes without losing either configuration.
        if (!empty($manage_posts['includeSlugs']) && is_array($manage_posts['includeSlugs'])) {
            $manage_posts_settings['includeSlugs'] = array_map('sanitize_text_field', $manage_posts['includeSlugs']);
        }
        if (!empty($manage_posts['includeUrls']) && is_array($manage_posts['includeUrls'])) {
            $manage_posts_settings['includeUrls'] = array_map('esc_url_raw', $manage_posts['includeUrls']);
        }
        // Blacklist mode ("manual") — body classes that switch the player off
        // (e.g. page-parent, page-template-…); see player-injector.php.
        if (!empty($manage_posts['excludedPageClasses']) && is_array($manage_posts['excludedPageClasses'])) {
            $manage_posts_settings['excludedPageClasses'] = array_values(array_filter(
                array_map('sanitize_html_class', $manage_posts['excludedPageClasses'])
            ));
        }

        // If voicesFlat/selectedVoices were BOTH absent from the payload,
        // preserve whatever voice list was already stored. The empty
        // fallback ['male'=>[], 'female'=>[]] above would nuke the customer's
        // saved voice selection on any partial save otherwise.
        if ($voices_flat === null && $selected_voices_legacy === null) {
            $selected_voices_result = $existing['selected_voices'] ?? $selected_voices_result;
            $voices_raw = $existing['voices'] ?? $voices_raw;
        }

        return [
            'configured' => true,
            'publication' => instaread_extract_domain(
                $pluck('websiteUrl', 'website_url', '')
            ),
            'website_name' => sanitize_text_field($website_name),
            'website_url' => esc_url_raw($pluck('websiteUrl', 'website_url', '')),
            'email' => sanitize_email($pluck('emailAddress', 'email', '')),
            'voices' => $voices_raw,
            'selected_voices' => $selected_voices_result,
            'player_type' => sanitize_text_field($player_design),
            'appearance' => sanitize_text_field($pluck('appearance', 'appearance', 'Light')),
            'player_theme' => sanitize_text_field($pluck('playerTheme', 'player_theme', 'Classic')),
            'color' => sanitize_hex_color($player_colour) ?: ($existing['color'] ?? '#9266D8'),
            'play_button_hover_color' => sanitize_hex_color($pluck('playButtonHoverColor', 'play_button_hover_color', '#000000')) ?: ($existing['play_button_hover_color'] ?? '#000000'),
            'player_background_color' => sanitize_hex_color($pluck('playerBackgroundColor', 'player_background_color', '#FFFFFF')) ?: ($existing['player_background_color'] ?? '#FFFFFF'),
            'player_label_color' => sanitize_hex_color($pluck('playerLabelColor', 'player_label_color', '#000000')) ?: ($existing['player_label_color'] ?? '#000000'),
            'advertisement_text_color' => sanitize_hex_color($pluck('advertisementTextColor', 'advertisement_text_color', '#000000')) ?: ($existing['advertisement_text_color'] ?? '#000000'),
            'label_font_size_mobile' => $font_size($pluck('labelFontSizeMobile', 'label_font_size_mobile', null)),
            'label_font_size_desktop' => $font_size($pluck('labelFontSizeDesktop', 'label_font_size_desktop', null)),
            'advertisement_text_font_size_mobile' => $font_size($pluck('advertisementTextFontSizeMobile', 'advertisement_text_font_size_mobile', null)),
            'advertisement_text_font_size_desktop' => $font_size($pluck('advertisementTextFontSizeDesktop', 'advertisement_text_font_size_desktop', null)),
            'waveform_played_color' => sanitize_hex_color($pluck('waveformPlayedColor', 'waveform_played_color', '#000000')) ?: ($existing['waveform_played_color'] ?? '#000000'),
            'waveform_unplayed_color' => sanitize_hex_color($pluck('waveformUnplayedColor', 'waveform_unplayed_color', '#6B7280')) ?: ($existing['waveform_unplayed_color'] ?? '#6B7280'),
            'timestamps_color' => sanitize_hex_color($pluck('timestampsColor', 'timestamps_color', '#000000')) ?: ($existing['timestamps_color'] ?? '#000000'),
            'display_ads' => (bool) $pluck('displayAds', 'display_ads', true),
            'voice_ads' => (bool) $pluck('voiceAds', 'voice_ads', true),
            'player_label' => sanitize_text_field($pluck('playerLabelName', 'player_label', 'Listen to this article')),
            'disclaimer_enabled' => (bool) $pluck('disclaimerEnabled', 'disclaimer_enabled', false),
            'disclaimer_text' => sanitize_text_field($pluck('disclaimerText', 'disclaimer_text', '')),
            'disclaimer_text_color' => sanitize_hex_color($pluck('disclaimerTextColor', 'disclaimer_text_color', '#6B7280')) ?: ($existing['disclaimer_text_color'] ?? '#6B7280'),
            'show_attribution' => (bool) $pluck('showAttribution', 'show_attribution', false),
            'show_audio_coming_soon' => (bool) $pluck('showAudioComingSoon', 'show_audio_coming_soon', true),

            // Ad-free entitlement — server-owned, read-only to the customer.
            // Deliberately NOT using $pluck(): $pluck reads the React payload
            // first, which would let a customer grant themselves ad-free by
            // POSTing showAdFreeDesigns:true to /settings. Only the value
            // already stored by sync-logic (which sources it from Studio)
            // survives a save.
            'show_ad_free_designs' => !empty($existing['show_ad_free_designs']),
            // Custom design entitlement — same rule as show_ad_free_designs.
            'show_custom_designs' => !empty($existing['show_custom_designs']),
            'show_floating_player' => (bool) $pluck('showFloatingPlayer', 'show_floating_player', true),
            'waveform_auto_derived' => (bool) $pluck('waveformAutoDerived', 'waveform_auto_derived', true),
            'injection_context' => 'singular',
            'use_custom_position' => $use_custom_position,
            'injection_rules' => [
                [
                    'target_selector' => $target_selector,
                    'insert_position' => $insert_position,
                    'exclude_slugs' => $exclude_slugs,
                ],
            ],
            'slot_css' => $existing['slot_css'] ?? 'min-height:144px;',
            'is_playlist' => $existing['is_playlist'] ?? false,
            'playlist_height' => $existing['playlist_height'] ?? '80vh',
            'manage_posts' => $manage_posts_settings,

            // enabled_post_types: React sends `enabledPostTypes` as
            // `{ post: true, page: false, product: false, ... }`. Preserve
            // to `existing['enabled_post_types']` when the React payload
            // omits the key (partial save from a form that doesn't touch
            // the checkbox list). Sanitize each key to a valid post-type
            // slug and cast values to bool so a bad payload can't inject
            // arbitrary settings shapes.
            'enabled_post_types' => (function () use ($form_data, $existing) {
                if (!isset($form_data['enabledPostTypes']) || !is_array($form_data['enabledPostTypes'])) {
                    return $existing['enabled_post_types'] ?? ['post' => true];
                }
                $out = [];
                foreach ($form_data['enabledPostTypes'] as $type => $on) {
                    if (!is_string($type)) continue;
                    $type = sanitize_key($type);
                    if ($type === '') continue;
                    $out[$type] = (bool) $on;
                }
                // If the sanitized map is empty (all keys were garbage),
                // fall back to the safe default rather than silently
                // disabling injection everywhere.
                return $out ?: ['post' => true];
            })(),
        ];
    }


    /**
     * Transform plugin settings back to React form data format.
     *
     * @param array $settings Plugin settings
     * @return array React form data
     */
    public static function settings_to_form_data($settings) {
        $defaults = [
            'websiteName' => get_bloginfo('name'),
            'websiteUrl' => '',
            'emailAddress' => '',
            'selectedVoices' => ['male' => [], 'female' => []],
            'playerDesign' => 'audio_centric',
            'appearance' => 'Light',
            'playerTheme' => 'Classic',
            'playerColour' => '#9266D8',
            'playButtonHoverColor' => '#000000',
            'playerBackgroundColor' => '#FFFFFF',
            'playerLabelColor' => '#000000',
            'advertisementTextColor' => '#000000',
            // Defaults match React's Register seed: tint of the default
            // primary #9266D8 (≈ rgb(146,102,216) blended 50/50 with white).
            // Keeps the form's "first visit" state aligned with the seeded
            // waveformAutoDerived=true above.
            'waveformPlayedColor' => '#C8B2EB',
            'waveformUnplayedColor' => '#C8B2EB',
            'timestampsColor' => '#000000',
            'displayAds' => true,
            'voiceAds' => true,
            'playerLabelName' => 'Listen to this article',
            'disclaimerEnabled' => false,
            'disclaimerText' => '',
            'showAttribution' => false,
            'showAudioComingSoon' => true,
            'showFloatingPlayer' => true,
            'waveformAutoDerived' => true,
            'playerPosition' => [
                'useDefault' => true,
                'customElement' => '.entry-content',
                'position' => 'above',
            ],
            'managePosts' => ['option' => 'enable_all'],
        ];

        if (empty($settings)) {
            return $defaults;
        }

        $font_size = function ($v) {
            return (is_numeric($v) && (int) $v > 0) ? (int) $v : null;
        };

        $injection_rules = $settings['injection_rules'] ?? [];
        $injection_rule = !empty($injection_rules) && is_array($injection_rules[0]) ? $injection_rules[0] : [];
        $insert_position = $injection_rule['insert_position'] ?? 'prepend';
        $target_selector = $injection_rule['target_selector'] ?? '.entry-content';
        $use_custom = (bool) ($settings['use_custom_position'] ?? false);

        $reverse_position_map = [
            'before_element' => 'above',
            'after_element' => 'below',
            'inside_first_child' => 'inside',
            'prepend' => 'above',
            'append' => 'below',
        ];
        $react_position = $reverse_position_map[$insert_position] ?? 'above';


        // Load voices array directly
        $voices_flat = $settings['voices'] ?? [];

        // Extract selected voices by gender from the flat voices array
        $male = [];
        $female = [];
        foreach ($voices_flat as $voice) {
            if (is_array($voice) && isset($voice['gender'])) {
                if (strtolower($voice['gender']) === 'female') {
                    $female[] = $voice;
                } else {
                    $male[] = $voice;
                }
            }
        }

        return [
            'websiteName' => $settings['website_name'] ?? $defaults['websiteName'],
            'websiteUrl'  => $settings['website_url'] ?? $defaults['websiteUrl'],
            'emailAddress' => $settings['email'] ?? $defaults['emailAddress'],
            'voices' => $voices_flat,
            'selectedVoices' => ['male' => $male, 'female' => $female],
            'playerDesign' => $settings['player_type'] ?? $defaults['playerDesign'],
            // Read-only entitlement flag for the design picker. Absent = false.
            'showAdFreeDesigns' => !empty($settings['show_ad_free_designs']),
            'showCustomDesigns' => !empty($settings['show_custom_designs']),
            'appearance'   => $settings['appearance'] ?? $defaults['appearance'],
            'playerTheme'  => $settings['player_theme'] ?? $defaults['playerTheme'],
            'playerColour' => $settings['color'] ?? $defaults['playerColour'],
            'playButtonHoverColor' => $settings['play_button_hover_color'] ?? $defaults['playButtonHoverColor'],
            'playerBackgroundColor' => $settings['player_background_color'] ?? $defaults['playerBackgroundColor'],
            'playerLabelColor' => $settings['player_label_color'] ?? $defaults['playerLabelColor'],
            'advertisementTextColor' => $settings['advertisement_text_color'] ?? $defaults['advertisementTextColor'],
            'advertisementText' => $settings['advertisement_text'] ?? '',
            // null = not set; the dashboard then shows the design's default size.
            'labelFontSizeMobile' => $font_size($settings['label_font_size_mobile'] ?? null),
            'labelFontSizeDesktop' => $font_size($settings['label_font_size_desktop'] ?? null),
            'advertisementTextFontSizeMobile' => $font_size($settings['advertisement_text_font_size_mobile'] ?? null),
            'advertisementTextFontSizeDesktop' => $font_size($settings['advertisement_text_font_size_desktop'] ?? null),
            'waveformPlayedColor' => $settings['waveform_played_color'] ?? $defaults['waveformPlayedColor'],
            'waveformUnplayedColor' => $settings['waveform_unplayed_color'] ?? $defaults['waveformUnplayedColor'],
            'timestampsColor' => $settings['timestamps_color'] ?? $defaults['timestampsColor'],
            'displayAds'   => isset($settings['display_ads']) ? (bool) $settings['display_ads'] : $defaults['displayAds'],
            'voiceAds'     => isset($settings['voice_ads']) ? (bool) $settings['voice_ads'] : $defaults['voiceAds'],
            'playerLabelName' => $settings['player_label'] ?? $defaults['playerLabelName'],
            'disclaimerEnabled' => isset($settings['disclaimer_enabled']) ? (bool) $settings['disclaimer_enabled'] : $defaults['disclaimerEnabled'],
            'disclaimerText' => $settings['disclaimer_text'] ?? $defaults['disclaimerText'],
            'disclaimerTextColor' => $settings['disclaimer_text_color'] ?? '#6B7280',
            'showAttribution' => isset($settings['show_attribution']) ? (bool) $settings['show_attribution'] : $defaults['showAttribution'],
            'showAudioComingSoon' => isset($settings['show_audio_coming_soon']) ? (bool) $settings['show_audio_coming_soon'] : $defaults['showAudioComingSoon'],
            'showFloatingPlayer' => isset($settings['show_floating_player']) ? (bool) $settings['show_floating_player'] : $defaults['showFloatingPlayer'],
            'waveformAutoDerived' => isset($settings['waveform_auto_derived']) ? (bool) $settings['waveform_auto_derived'] : $defaults['waveformAutoDerived'],
            'playerPosition' => [
                'useDefault'    => !$use_custom,
                'customElement' => $target_selector,
                'position'      => $react_position,
            ],
            'managePosts'  => $settings['manage_posts'] ?? $defaults['managePosts'],
            // Per-post-type enable map. Reverse of form_data_to_settings above.
            // Also send the FULL list of public post types on the site so the
            // React UI can render a checkbox for every one — including CPTs
            // the admin has never toggled, which won't appear in the stored
            // map. The two arrays combine on the React side to show the
            // complete list with correct checked/unchecked state.
            'enabledPostTypes' => $settings['enabled_post_types'] ?? ['post' => true],
            'availablePostTypes' => (function () {
                $out = [];
                if (function_exists('get_post_types')) {
                    $types = get_post_types(['public' => true], 'objects');
                    if (is_array($types)) {
                        // WP internal types that should NEVER appear as
                        // player targets — attachments, revisions, nav
                        // items. Silent-skip: no reason a customer would
                        // want these visible at all.
                        $hidden_slugs = ['attachment', 'revision', 'nav_menu_item'];
                        // Builder / template / template-part CPTs. These
                        // hold layout fragments (headers, footers, popups,
                        // block templates, widget definitions) rather than
                        // article content — injecting the player into them
                        // would fire on every page as a stray artifact.
                        // We mark them `isSystem: true` and the React UI
                        // hides them under a collapsible "Advanced / System
                        // content types" section so a curious customer CAN
                        // still enable one, without them cluttering the
                        // primary list.
                        $system_slugs = [
                            'wp_block', 'wp_template', 'wp_template_part',
                            'wp_global_styles', 'wp_navigation',
                            'wp_font_family', 'wp_font_face',
                            'elementor_library', 'elementor_snippet',
                            'elementskit_content', 'elementskit_template',
                            'e-floating-buttons',
                            'oxy_user_library', 'oxy_ct_template',
                            'ct_template', 'ct_content_block',
                            'divi_layout', 'et_pb_layout',
                            'brizy_template', 'bricks_template',
                            'jet-engine', 'jet_engine',
                            'shop_order', 'shop_order_refund', 'shop_coupon',
                            'product_variation',
                            'ai1ec_event',
                        ];
                        $system_prefixes = ['elementor_', 'elementskit_', 'wp_', 'e-', 'oxy_', 'ct_', 'et_pb_', 'brizy_', 'bricks_', 'jet_', 'jet-'];
                        foreach ($types as $slug => $obj) {
                            if (in_array($slug, $hidden_slugs, true)) continue;
                            $is_system = in_array($slug, $system_slugs, true);
                            if (!$is_system) {
                                foreach ($system_prefixes as $p) {
                                    if (strpos($slug, $p) === 0) { $is_system = true; break; }
                                }
                            }
                            // CPTs the site itself hid from the WP admin
                            // UI (`show_ui=false`) are almost always
                            // framework internals — treat as system.
                            if (!$is_system && isset($obj->show_ui) && $obj->show_ui === false) {
                                $is_system = true;
                            }
                            $out[] = [
                                'slug' => $slug,
                                'label' => isset($obj->labels->singular_name) ? $obj->labels->singular_name : $slug,
                                'isSystem' => $is_system,
                            ];
                        }
                    }
                }
                // Guaranteed fallback so the React UI always has at least
                // post/page in the checkbox list even if get_post_types is
                // absent (edge case: heavily-locked-down WP install).
                if (empty($out)) {
                    $out = [
                        ['slug' => 'post', 'label' => 'Post', 'isSystem' => false],
                        ['slug' => 'page', 'label' => 'Page', 'isSystem' => false],
                    ];
                }
                return $out;
            })(),
            'status'       => get_option('instaread_status', 'pending'),
            'pluginStatus' => get_option('instaread_plugin_status', 'activated'),
        ];
    }
}
