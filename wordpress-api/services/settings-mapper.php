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
     * @param array $form_data React form data
     * @return array Plugin settings
     */
    public static function form_data_to_settings($form_data) {
        $website_name = $form_data['websiteName'] ?? get_bloginfo('name');
        $player_design = $form_data['playerDesign'] ?? 'audio_centric';
        $player_colour = $form_data['playerColour'] ?? '#9266D8';
        $player_position = $form_data['playerPosition'] ?? ['useDefault' => true];
        $manage_posts = $form_data['managePosts'] ?? ['option' => 'enable_all'];
        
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

        return [
            'configured' => true,
            'publication' => instaread_extract_domain($form_data['websiteUrl'] ?? ''),
            'website_name' => sanitize_text_field($website_name),
            'website_url' => esc_url_raw($form_data['websiteUrl'] ?? ''),
            'email' => sanitize_email($form_data['emailAddress'] ?? ''),
            'voices' => $voices_raw,
            'player_type' => sanitize_text_field($player_design),
            'appearance' => sanitize_text_field($form_data['appearance'] ?? 'Light'),
            'player_theme' => sanitize_text_field($form_data['playerTheme'] ?? 'Classic'),
            'color' => sanitize_hex_color($player_colour) ?: '#9266D8',
            'play_button_hover_color' => sanitize_hex_color($form_data['playButtonHoverColor'] ?? '#000000'),
            'player_background_color' => sanitize_hex_color($form_data['playerBackgroundColor'] ?? '#FFFFFF'),
            'player_label_color' => sanitize_hex_color($form_data['playerLabelColor'] ?? '#000000'),
            'advertisement_text_color' => sanitize_hex_color($form_data['advertisementTextColor'] ?? '#000000'),
            'waveform_played_color' => sanitize_hex_color($form_data['waveformPlayedColor'] ?? '#000000'),
            'waveform_unplayed_color' => sanitize_hex_color($form_data['waveformUnplayedColor'] ?? '#6B7280'),
            'timestamps_color' => sanitize_hex_color($form_data['timestampsColor'] ?? '#000000'),
            'display_ads' => isset($form_data['displayAds']) ? (bool) $form_data['displayAds'] : true,
            'voice_ads' => isset($form_data['voiceAds']) ? (bool) $form_data['voiceAds'] : true,
            'player_label' => sanitize_text_field($form_data['playerLabelName'] ?? 'Listen to this article'),
            'disclaimer_enabled' => (bool) ($form_data['disclaimerEnabled'] ?? false),
            'disclaimer_text' => sanitize_text_field($form_data['disclaimerText'] ?? ''),
            'disclaimer_text_color' => sanitize_hex_color($form_data['disclaimerTextColor'] ?? '#6B7280'),
            'show_attribution' => (bool) ($form_data['showAttribution'] ?? false),
            'show_audio_coming_soon' => (bool) ($form_data['showAudioComingSoon'] ?? true),
            'show_floating_player' => (bool) ($form_data['showFloatingPlayer'] ?? true),
            'waveform_auto_derived' => (bool) ($form_data['waveformAutoDerived'] ?? true),
            'injection_context' => 'singular',
            'use_custom_position' => $use_custom_position,
            'injection_rules' => [
                [
                    'target_selector' => $target_selector,
                    'insert_position' => $insert_position,
                    'exclude_slugs' => $exclude_slugs,
                ],
            ],
            'slot_css' => 'min-height:144px;',
            'is_playlist' => false,
            'playlist_height' => '80vh',
            'manage_posts' => $manage_posts_settings,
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
            'appearance'   => $settings['appearance'] ?? $defaults['appearance'],
            'playerTheme'  => $settings['player_theme'] ?? $defaults['playerTheme'],
            'playerColour' => $settings['color'] ?? $defaults['playerColour'],
            'playButtonHoverColor' => $settings['play_button_hover_color'] ?? $defaults['playButtonHoverColor'],
            'playerBackgroundColor' => $settings['player_background_color'] ?? $defaults['playerBackgroundColor'],
            'playerLabelColor' => $settings['player_label_color'] ?? $defaults['playerLabelColor'],
            'advertisementTextColor' => $settings['advertisement_text_color'] ?? $defaults['advertisementTextColor'],
            'advertisementText' => $settings['advertisement_text'] ?? '',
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
            'status'       => get_option('instaread_status', 'pending'),
            'pluginStatus' => get_option('instaread_plugin_status', 'activated'),
        ];
    }
}
