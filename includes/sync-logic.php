<?php
if (!defined('ABSPATH')) {
    exit;
}

class InstareadSync {

    /**
     * Safely parse a boolean value that may arrive as a string 'false' / 'true'.
     * PHP's (bool)"false" is TRUE (non-empty string), which is wrong — this fixes it.
     */
    private static function parse_bool($value, bool $default = false): bool {
        if (is_bool($value)) return $value;
        if (is_string($value)) {
            $lower = strtolower(trim($value));
            if ($lower === 'false' || $lower === '0' || $lower === '') return false;
            if ($lower === 'true'  || $lower === '1')                   return true;
        }
        return $default;
    }

    public static function get_remote_api_url() {
        $base = instaread_wpapi_remote_api_base_url();
        return untrailingslashit($base . INSTAREAD_REMOTE_PARTNERS_PATH);
    }

    public static function sync_with_remote() {
        $settings = get_option('instaread_player_settings', []);
        $publication = $settings['publication'] ?? '';

        if (empty($publication)) {
            return ['success' => false, 'message' => 'No publication configured.'];
        }

        $api_url = self::get_remote_api_url() . '/' . $publication;

        // This one MUST stay blocking: the JSON body is decoded below to refresh
        // local settings, so there is something to wait for. But it is reachable
        // from a page request (WP-Cron fires inside one when the host has no
        // system cron), so the budget is trimmed 15s -> 8s. A slow Instaread
        // response should degrade the sync, never the site.
        $response = wp_remote_get($api_url, [
            'timeout' => 8,
            'headers' => [
                'Accept' => 'application/json',
            ]
        ]);

        if (is_wp_error($response)) {
            return ['success' => false, 'message' => $response->get_error_message()];
        }

        $http_code = wp_remote_retrieve_response_code($response);

        if ($http_code === 404) {
            self::cleanup_local_data();
            return [
                'success' => false, 
                'error_code' => 'partner_not_found', 
                'message' => 'Your Instaread account was not found. Local data has been cleared.'
            ];
        }

        if ($http_code === 401 || $http_code === 403) {
            return ['success' => false, 'error_code' => 'unauthorized', 'message' => 'Sync failed: unauthorized.'];
        }

        if ($http_code >= 500) {
            return ['success' => false, 'error_code' => 'server_error', 'message' => 'Sync failed: Instaread server error. Will retry later.'];
        }

        $body = wp_remote_retrieve_body($response);
        $data = json_decode($body, true);

        // Check for "success: true, data: null" which is how the backend indicates partner not found (Sync 200 OK variant)
        if (isset($data['success']) && $data['success'] && array_key_exists('data', $data) && $data['data'] === null) {
            self::cleanup_local_data();
            return [
                'success' => false, 
                'error_code' => 'partner_not_found', 
                'message' => 'Your Instaread account was not found. Local data has been cleared.'
            ];
        }

        if (!$data || !isset($data['success']) || !$data['success'] || empty($data['data'])) {
            return ['success' => false, 'error_code' => 'invalid_response', 'message' => 'Invalid API response format.'];
        }

        $partner_data = $data['data'];

        // Core Mapping Logic
        $new_settings = $settings;

        // 1. Player Layout Config
        $layout_config = [];
        if (!empty($partner_data['playerLayoutConfig'])) {
            $layout_config = is_string($partner_data['playerLayoutConfig']) 
                ? json_decode($partner_data['playerLayoutConfig'], true) 
                : $partner_data['playerLayoutConfig'];
        }

        // 2. Wordpress Config — lives inside partnerConfig (a JSON build object in the API response)
        // NOT at the top level of partner_data! Fallback to top-level for backward compatibility.
        $raw_wp_config = $partner_data['partnerConfig']['wordpressConfig']
            ?? $partner_data['wordpressConfig']
            ?? [];
        $wp_config = is_string($raw_wp_config) ? json_decode($raw_wp_config, true) : $raw_wp_config;
        $wp_config = is_array($wp_config) ? $wp_config : [];

        // 3. Color Scheme
        $colors = [];
        if (!empty($partner_data['colorScheme'])) {
            $colors = is_string($partner_data['colorScheme'])
                ? json_decode($partner_data['colorScheme'], true)
                : $partner_data['colorScheme'];
        }

        // 4. Voice Rules - Handle new structure with providers and IDs
        $voice_rules = [];
        // Check both partnerConfig and top-level for robustness
        if (!empty($partner_data['partnerConfig']['voiceRules'])) {
             $voice_rules = $partner_data['partnerConfig']['voiceRules'];
        } elseif (!empty($partner_data['voiceRules'])) {
             $voice_rules = $partner_data['voiceRules'];
        }

        // Fix: Decode if string (common issue with some API responses)
        if (is_string($voice_rules)) {
            $voice_rules = json_decode($voice_rules, true);
        }
        
        // Extract voice IDs from new NEWARTICLES format
        $voice_data = [];
        
        // Check for new format with NEWARTICLES/providers structure
        if (is_array($voice_rules) && !empty($voice_rules['NEWARTICLES']['providers']) && is_array($voice_rules['NEWARTICLES']['providers'])) {
            foreach ($voice_rules['NEWARTICLES']['providers'] as $provider_id => $provider_data) {
                if (!is_array($provider_data)) { continue; }
                // Combine custom voice IDs and regular voice IDs
                // API returns camelCase keys: maleVoiceIds, femaleVoiceIds, customMaleVoiceIds, customFemaleVoiceIds
                $male_ids = array_merge(
                    (array) ($provider_data['customMaleVoiceIds'] ?? $provider_data['custom_male_voice_ids'] ?? []),
                    (array) ($provider_data['maleVoiceIds'] ?? $provider_data['male_voice_ids'] ?? [])
                );
                $female_ids = array_merge(
                    (array) ($provider_data['customFemaleVoiceIds'] ?? $provider_data['custom_female_voice_ids'] ?? []),
                    (array) ($provider_data['femaleVoiceIds'] ?? $provider_data['female_voice_ids'] ?? [])
                );

                // Fetch voice details for each ID
                foreach ($male_ids as $voice_id) {
                    $voice_info = self::fetch_voice_info($voice_id);
                    if (!$voice_info) {
                        // Fallback: Try to find in existing local settings
                        $voice_info = self::find_local_voice_info($settings, $voice_id);
                    }

                    if ($voice_info) {
                        $voice_data[] = array_merge($voice_info, [
                            'id' => (string)$voice_id,
                            'providerId' => (int)$provider_id,
                            'gender' => 'male'
                        ]);
                    }
                }
                foreach ($female_ids as $voice_id) {
                    $voice_info = self::fetch_voice_info($voice_id);
                    if (!$voice_info) {
                         // Fallback: Try to find in existing local settings
                         $voice_info = self::find_local_voice_info($settings, $voice_id);
                    }

                    if ($voice_info) {
                        $voice_data[] = array_merge($voice_info, [
                            'id' => (string)$voice_id,
                            'providerId' => (int)$provider_id,
                            'gender' => 'female'
                        ]);
                    }
                }
            }
        } else {
            // Fallback to legacy format (direct male/female arrays)
            $male_voices = [];
            $female_voices = [];
            // Normalize legacy strings to proper objects
            $normalize_legacy_voice = function($voice, $default_gender) {
                if (is_array($voice) && isset($voice['name'])) {
                    return $voice; // Already proper format
                }
                if (is_string($voice)) {
                    // Try to parse from legacy format like "Robert-male-tts-1-hd" or "Tony || male || American"
                    if (strpos($voice, ' || ') !== false) {
                        // Format: "Name || gender || accent"
                        $parts = array_map('trim', explode(' || ', $voice));
                        return [
                            'name' => $parts[0] ?? $voice,
                            'gender' => strtolower($parts[1] ?? $default_gender),
                            'accent' => strtolower($parts[2] ?? 'american')
                        ];
                    }
                    // Just a name string
                    return [
                        'name' => $voice,
                        'gender' => $default_gender,
                        'accent' => 'american'
                    ];
                }
                return null;
            };
            
            $legacy_male   = is_array($voice_rules) && !empty($voice_rules['male']) && is_array($voice_rules['male']) ? $voice_rules['male'] : [];
            $legacy_female = is_array($voice_rules) && !empty($voice_rules['female']) && is_array($voice_rules['female']) ? $voice_rules['female'] : [];
            foreach ($legacy_male as $voice) {
                $normalized = $normalize_legacy_voice($voice, 'male');
                if ($normalized) $male_voices[] = $normalized;
            }
            foreach ($legacy_female as $voice) {
                $normalized = $normalize_legacy_voice($voice, 'female');
                if ($normalized) $female_voices[] = $normalized;
            }
        }
        
        // --- MAP TO LOCAL FORMAT ---
        // Core identity fields from thirdparty table. `publication` is the
        // slug the plugin uses as the partner key against Studio; keeping
        // it in sync with the server's canonical `provider` value stops
        // drift when Studio renames a partner (e.g. staging → live cutover).
        $new_settings['publication'] = $partner_data['provider'] ?? ($settings['publication'] ?? '');
        $new_settings['website_name'] = $partner_data['websiteName'] ?? ($partner_data['provider'] ?? ($settings['website_name'] ?? ''));
        $new_settings['website_url'] = $partner_data['providerDomain'] ?? ($settings['website_url'] ?? '');
        $new_settings['email'] = $partner_data['email'] ?? ($settings['email'] ?? '');

        $new_settings['appearance'] = $layout_config['appearance'] ?? ($settings['appearance'] ?? 'Auto (Background)');
        $new_settings['player_theme'] = $layout_config['player_theme'] ?? ($layout_config['playerTheme'] ?? ($settings['player_theme'] ?? 'Classic'));
        $new_settings['player_type'] = $layout_config['player_design'] ?? ($layout_config['player_type'] ?? ($layout_config['playerType'] ?? ($settings['player_type'] ?? 'audio_centric')));

        // Ad-free entitlement. Server-owned: set by an Instaread admin on
        // thirdparty.player_layout_config.show_ad_free_designs, never by the
        // customer. The dashboard's design picker unlocks the `*_ad_free`
        // options only when this is true.
        //
        // Deliberately NOT falling back to the locally-stored value: this is
        // an entitlement, so a revoked flag must actually revoke. Absent key
        // = not entitled. See
        // engineering-docs/features/ad-free-designs-gated-2026-09-18.md.
        $new_settings['show_ad_free_designs'] = !empty($layout_config['show_ad_free_designs']);

        // Custom design entitlement — same rules as the ad-free flag above,
        // for the `custom_*` designs (player_layout_config.show_custom_designs).
        $new_settings['show_custom_designs'] = !empty($layout_config['show_custom_designs']);
        
        // Color Mapping
        $new_settings['color'] = $colors['primary'] ?? ($colors['primary_background'] ?? ($settings['color'] ?? '#9266D8'));
        $new_settings['player_background_color'] = $colors['background_color'] ?? ($settings['player_background_color'] ?? '#FFFFFF');
        $new_settings['play_button_hover_color'] = $layout_config['rollover_effect'] ?? ($colors['rollover_effect'] ?? ($settings['play_button_hover_color'] ?? '#000000'));
        $new_settings['player_label_color'] = $colors['player_label_color'] ?? ($settings['player_label_color'] ?? '#000000');
        $new_settings['waveform_played_color'] = $colors['initial_waveform_color'] ?? ($settings['waveform_played_color'] ?? '#000000');
        $new_settings['waveform_unplayed_color'] = $colors['track_unfinished_background_color'] ?? ($settings['waveform_unplayed_color'] ?? '#6B7280');
        $new_settings['timestamps_color'] = $colors['speed_time_current_color'] ?? ($settings['timestamps_color'] ?? '#000000');
        $new_settings['advertisement_text_color'] = $colors['advertisement_text_color'] ?? ($settings['advertisement_text_color'] ?? '#000000');
        $new_settings['advertisement_text'] = $colors['advertisement_text'] ?? ($layout_config['advertisement_text'] ?? ($settings['advertisement_text'] ?? ''));

        // Label / Sponsored By font sizes (px) from player_layout_config.
        // Positive int, or null = not set (dashboard shows the design default).
        foreach (['label_font_size_mobile', 'label_font_size_desktop', 'advertisement_text_font_size_mobile', 'advertisement_text_font_size_desktop'] as $font_key) {
            $font_val = $layout_config[$font_key] ?? ($settings[$font_key] ?? null);
            $new_settings[$font_key] = (is_numeric($font_val) && (int) $font_val > 0) ? (int) $font_val : null;
        }
        
        // Ad Toggles
        $new_settings['display_ads'] = isset($partner_data['adsEnabled']) ? (bool)$partner_data['adsEnabled'] : ($settings['display_ads'] ?? true);
        $new_settings['voice_ads'] = isset($partner_data['isAudioAdsEnabled']) ? (bool)$partner_data['isAudioAdsEnabled'] : ($settings['voice_ads'] ?? true);

        // Floating player toggle: pulled from the SERVER side of truth
        // (thirdparty.player_layout_config.is_floating_player_enabled). When
        // an Instaread admin flips this off via the audio-processor, we want
        // it to flow into the customer's dashboard on the next sync — instead
        // of the plugin holding a stale `true` and re-clobbering the admin's
        // change on the next customer save. Falls back to the locally-stored
        // value when the server payload doesn't carry the key at all.
        if (isset($layout_config['is_floating_player_enabled'])) {
            $new_settings['show_floating_player'] = self::parse_bool(
                $layout_config['is_floating_player_enabled']
            );
        } else {
            $new_settings['show_floating_player'] = self::parse_bool(
                $settings['show_floating_player'] ?? true
            );
        }

        $new_settings['player_label'] = $layout_config['label_name'] ?? ($layout_config['player_label'] ?? ($layout_config['playerLabel'] ?? ($settings['player_label'] ?? 'Listen to this article')));
        $new_settings['disclaimer_enabled'] = self::parse_bool(
            $layout_config['disclaimer_enabled'] ?? $layout_config['disclaimerEnabled'] ?? ($settings['disclaimer_enabled'] ?? false)
        );
        $new_settings['disclaimer_text'] = $layout_config['disclaimer_text'] ?? ($layout_config['disclaimerText'] ?? ($settings['disclaimer_text'] ?? ''));
        $new_settings['disclaimer_text_color'] = $layout_config['disclaimer_text_color'] ?? ($settings['disclaimer_text_color'] ?? '#6B7280');
        
        // Store voices with IDs and provider IDs - frontend will fetch details
        if (!empty($voice_data)) {
            $new_settings['voices'] = $voice_data;
        }

        // Injection Rules — API returns camelCase keys inside wordpressConfig
        // Support both camelCase (API response) and snake_case (legacy)
        $player_position_config = $wp_config['playerPosition'] ?? $wp_config['player_position'] ?? [];
        $injection_rules = $player_position_config['injectionRules'] ?? $player_position_config['injection_rules'] ?? [];
        $use_custom_pos = $player_position_config['useCustomPosition'] ?? $player_position_config['use_custom_position'] ?? false;

        if (!empty($injection_rules)) {
            // Normalize rule keys from camelCase to snake_case for local storage
            $normalized_rules = [];
            foreach ($injection_rules as $rule) {
                $normalized_rules[] = [
                    'target_selector' => $rule['targetSelector'] ?? $rule['target_selector'] ?? '.entry-content',
                    'insert_position' => $rule['insertPosition'] ?? $rule['insert_position'] ?? 'before_element',
                    'exclude_slugs'   => $rule['excludeSlugs'] ?? $rule['exclude_slugs'] ?? [],
                ];
            }
            $new_settings['injection_rules'] = $normalized_rules;
            $new_settings['use_custom_position'] = (bool) $use_custom_pos;
        }

        // Selectors - stored in partner_configs.content_selectors (top-level in partnerConfig)
        $content_selectors = $partner_data['partnerConfig']['contentSelectors'] ?? null;
        if (!empty($content_selectors)) {
            $new_settings['selectors'] = is_string($content_selectors)
                ? json_decode($content_selectors, true)
                : $content_selectors;
        }

        // Manage Posts — API returns camelCase key 'managePosts', fallback to snake_case 'manage_posts' (legacy)
        $remote_manage_posts = $wp_config['managePosts'] ?? $wp_config['manage_posts'] ?? null;
        if (!empty($remote_manage_posts)) {
            $new_settings['manage_posts'] = $remote_manage_posts;
        } else {
            // Keep existing local value if backend has nothing, don't wipe it
            $new_settings['manage_posts'] = $settings['manage_posts'] ?? ['option' => 'enable_all'];
        }

        // enabled_post_types — API returns camelCase 'enabledPostTypes', fall
        // back to snake_case 'enabled_post_types' for symmetry with above.
        // Preserve the local value if the API row doesn't carry it (partner
        // was onboarded before this feature shipped and Studio hasn't been
        // updated yet — mustn't wipe the admin's local toggles).
        $remote_enabled_types = $wp_config['enabledPostTypes'] ?? $wp_config['enabled_post_types'] ?? null;
        if (is_array($remote_enabled_types) && !empty($remote_enabled_types)) {
            $new_settings['enabled_post_types'] = $remote_enabled_types;
        } else {
            $new_settings['enabled_post_types'] = $settings['enabled_post_types'] ?? ['post' => true];
        }


        // NOTE 2026-09-16: the `show_audio_coming_soon` field is legacy after
        // the Option A rework — the "player off across the site" state is now
        // expressed by unticking every content type in `enabled_post_types`.
        // The old auto-toggle-on-approval logic that used to live here (and
        // silently re-enabled the player after we approved a customer who
        // had turned it off) is removed. `player-injector.php` still honours
        // any pre-existing `show_audio_coming_soon=false` value as a legacy
        // guardrail, but we no longer write to it. Preserve whatever the
        // customer already has stored so nothing regresses on existing sites.
        $new_status = $partner_data['status'] ?? 'pending';
        if (array_key_exists('show_audio_coming_soon', $settings)) {
            $new_settings['show_audio_coming_soon'] = (bool) $settings['show_audio_coming_soon'];
        }

        // Detect whether the incoming config differs from what we already
        // have stored. We compare BEFORE update_option (which returns false
        // for "unchanged" AND for "write failed" — indistinguishable) so we
        // only flush the page cache when a real change occurred. Without
        // this guard, every hourly cron tick would blow the cache and hurt
        // TTFB on sites where nothing actually changed upstream.
        $config_changed = ($new_settings !== $settings);

        // Save back
        $saved = update_option('instaread_player_settings', $new_settings);

        // Restore these critical global options
        update_option('instaread_provider_id', $partner_data['providerId'] ?? '');
        update_option('instaread_status', $new_status);
        update_option('instaread_plugin_status', $partner_data['pluginStatus'] ?? 'activated');
        update_option('instaread_is_wordpress', $partner_data['isWordpress'] ?? true);

        // Flush every known page-cache layer only when the config actually
        // changed. Without this, a Studio-side edit (e.g. player_position:
        // .entry-content → .entry-summary) would be stored in wp_options
        // instantly but visitors would keep getting the OLD HTML from WP
        // Rocket / LiteSpeed / etc. until their TTL expired — often hours.
        // With this, the next request regenerates the cache from the fresh
        // config in the same tick.
        if ($config_changed && function_exists('instaread_flush_page_cache')) {
            $flush = instaread_flush_page_cache('sync');
            $flushed_layers = array_keys(array_filter($flush, function ($v) {
                return $v === 'flushed';
            }));
            if (!empty($flushed_layers)) {
                error_log('[Instaread] Config changed — flushed page-cache layers: ' . implode(', ', $flushed_layers));
            }
        }
        
        // Clean up the returned settings for the frontend (remove legacy/redundant fields)
        $ui_settings = $new_settings;
        $ui_settings['status'] = $partner_data['status'] ?? 'pending';
        $ui_settings['pluginStatus'] = $partner_data['pluginStatus'] ?? 'activated';
        unset($ui_settings['selected_voices']); // Clean up as requested

        return [
            'success' => true, 
            'message' => 'Settings synchronized successfully',
            'settings' => $ui_settings
        ];
    }

    /**
     * Helper to find voice info in existing local settings if remote fetch fails
     */
    private static function find_local_voice_info($settings, $voice_id) {
        if (empty($settings['voices']) || !is_array($settings['voices'])) {
            return null;
        }

        foreach ($settings['voices'] as $voice) {
            if (isset($voice['id']) && (string)$voice['id'] === (string)$voice_id) {
                // Normalise gender to the canonical lowercase form before it
                // leaves this function. Callers compare it against literal
                // 'male'/'female', so a stored 'Female' or 'Female ' (both have
                // existed in the voice catalog) would fail those comparisons
                // and drop the voice silently. Mirrors normalizeGender() in
                // react-app/src/api/voices.ts — keep the two in step.
                $gender = strtolower(trim((string) ($voice['gender'] ?? '')));
                if ($gender === 'make') {   // known typo in older catalog rows
                    $gender = 'male';
                }
                return [
                    'name' => $voice['name'] ?? '',
                    'gender' => $gender,
                    'accent' => trim((string) ($voice['accent'] ?? ''))
                ];
            }
        }
        return null;
    }

    /**
     * Fetch voice info from admin API by voice ID
     * 
     * @param int $voice_id The voice ID
     * @return array|null Voice metadata {name, gender, accent} or null if not found
     */
    private static function fetch_voice_info($voice_id) {
        // Cache voice lookups to avoid repeated API calls
        static $voice_cache = [];
        
        if (isset($voice_cache[$voice_id])) {
            return $voice_cache[$voice_id];
        }

        $base = instaread_wpapi_remote_api_base_url();
        $api_url = $base . INSTAREAD_REMOTE_ADMIN_PATH . '/voices/' . intval($voice_id);
        
        $response = wp_remote_get($api_url, [
            'timeout' => 10,
            'headers' => ['Accept' => 'application/json']
        ]);
        
        if (is_wp_error($response)) {
            return null;
        }
        
        $body = wp_remote_retrieve_body($response);
        $response_data = json_decode($body, true);
        
        // Unwrap the 'data' field from API response: {success: true, data: {...}}
        $data = $response_data['data'] ?? $response_data;
        
        // Check for proxyName first (user-facing), then name (internal)
        $display_name = $data['proxyName'] ?? $data['proxy_name'] ?? null;
        
        if (!$data || (empty($display_name) && empty($data['name']))) {
            return null;
        }
        
        // Parse proxyName format "Name || Accent" or just use the name
        $name = '';
        $parsed_accent = 'american'; // default
        
        if ($display_name && strpos($display_name, ' || ') !== false) {
            // Format: "Robert || American"
            $parts = array_map('trim', explode(' || ', $display_name));
            $name = $parts[0];
            $parsed_accent = strtolower($parts[1] ?? 'american');
        } else {
            // Use proxyName as is, or fall back to name field
            $name = $display_name ?: ($data['name'] ?? '');
        }
        
        // Map accent values
        $accent_map = [
            'us' => 'american', 'uk' => 'british', 
            'american' => 'american', 'british' => 'british'
        ];
        
        // Prefer parsed accent from proxyName, then use gender/accent fields
        $final_accent = $accent_map[$parsed_accent] ?? ($accent_map[strtolower($data['accent'] ?? 'us')] ?? 'american');
        
        $voice_info = [
            'name' => $name,
            'gender' => strtolower($data['gender'] ?? 'male'),
            'accent' => $final_accent
        ];
        
        $voice_cache[$voice_id] = $voice_info;
        return $voice_info;
    }

    /**
     * Delete all local plugin configuration when the remote partner is removed.
     */
    private static function cleanup_local_data() {
        delete_option('instaread_player_settings');
        delete_option('instaread_configured');
        delete_option('instaread_api_secret');
        delete_option('instaread_provider_id');
        delete_option('instaread_status');
        delete_option('instaread_plugin_status');
        delete_option('instaread_is_wordpress');
        
        // Also clear internal caches if any (future-proofing)
        wp_cache_delete('instaread_player_settings', 'options');
    }
}
