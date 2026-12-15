<?php
/**
 * Instaread WordPress API – settings get/save handlers
 */

if (!defined('ABSPATH')) {
    exit;
}

require_once dirname(__DIR__) . '/services/settings-mapper.php';

class Instaread_Settings_Handler {

    public static function get_settings() {
        // Refresh from Studio before rendering, so the admin dashboard always
        // shows what the SERVER thinks the current config is — not whatever
        // the plugin's local wp_options happens to hold. Without this, an
        // Instaread admin can flip is_floating_player_enabled to false on
        // Studio side, but the customer's dashboard keeps rendering the
        // stale local value (true) and their next Save PATCH clobbers the
        // admin's change with the stale local snapshot. Best-effort: any
        // error / timeout / network hiccup silently falls through to the
        // existing local option below.
        //
        // Rate-limited to once every 30s per admin session via a transient
        // so opening the settings page repeatedly doesn't hammer Studio.
        if (
            get_option(INSTAREAD_OPTION_CONFIGURED, false) &&
            !get_transient('instaread_settings_refresh_lock') &&
            class_exists('InstareadSync') &&
            method_exists('InstareadSync', 'sync_with_remote')
        ) {
            try {
                set_transient('instaread_settings_refresh_lock', 1, 30);
                InstareadSync::sync_with_remote();
            } catch (\Throwable $e) {
                error_log('[Instaread] get_settings pre-refresh failed: ' . $e->getMessage());
            }
        }

        $settings = get_option(INSTAREAD_OPTION_SETTINGS, []);
        $configured = get_option(INSTAREAD_OPTION_CONFIGURED, false);
        $form_data = Instaread_Settings_Mapper::settings_to_form_data($settings);

        return new WP_REST_Response([
            'configured' => $configured,
            'formData' => $form_data,
            'rawSettings' => $settings,
        ], 200);
    }

    public static function save_settings($request) {
        $form_data = $request->get_json_params();

        if (empty($form_data)) {
            return new WP_Error('invalid_data', 'No data provided', ['status' => 400]);
        }

        // Server-side Validation
        if (!empty($form_data['websiteUrl'])) {
            $url = $form_data['websiteUrl'];
            // Basic URL validation
            if (!filter_var($url, FILTER_VALIDATE_URL)) {
                return new WP_Error('invalid_data', 'Please enter a valid Website URL (starting with http:// or https://)', ['status' => 400]);
            }
        }

        // Fetch existing settings BEFORE mapping so a partial React payload
        // (e.g. only playerLabelName changed) doesn't nuke fields the admin
        // didn't touch. The mapper falls back to the stored value for any
        // key absent from $form_data.
        $old_settings = get_option(INSTAREAD_OPTION_SETTINGS, []);
        if (!is_array($old_settings)) {
            $old_settings = [];
        }
        $settings = Instaread_Settings_Mapper::form_data_to_settings($form_data, $old_settings);

        // update_option returns true on success, false on failure OR if value is same.
        // We check if the update was successful or if the value simply didn't change.
        $saved_settings = update_option(INSTAREAD_OPTION_SETTINGS, $settings);
        
        if (!$saved_settings && $old_settings !== $settings) {
            return new WP_Error('save_failed', 'Failed to save settings to database', ['status' => 500]);
        }
        if (!empty($form_data['apiSecret'])) {
            update_option(INSTAREAD_OPTION_API_SECRET, sanitize_text_field($form_data['apiSecret']));
        }

        update_option(INSTAREAD_OPTION_CONFIGURED, true);

        // Admin explicitly saved — any change here affects rendered HTML
        // (player position, color, label, visibility toggles). Flush the
        // page-cache layers so the admin sees their change reflected on the
        // very next front-end visit instead of waiting on WP Rocket / etc.'s
        // natural TTL. Guarded by function_exists so we don't fatal if the
        // helper file was somehow removed from a partial upgrade.
        if ($old_settings !== $settings && function_exists('instaread_flush_page_cache')) {
            $flush = instaread_flush_page_cache('admin-save');
            $flushed_layers = array_keys(array_filter($flush, function ($v) {
                return $v === 'flushed';
            }));
            if (!empty($flushed_layers)) {
                error_log('[Instaread] Admin save — flushed page-cache layers: ' . implode(', ', $flushed_layers));
            }
        }

        return new WP_REST_Response([
            'success' => true,
            'message' => 'Settings saved successfully',
            'settings' => $settings,
        ], 200);
    }
}
