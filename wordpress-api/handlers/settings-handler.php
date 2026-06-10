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

        $settings = Instaread_Settings_Mapper::form_data_to_settings($form_data);

        // update_option returns true on success, false on failure OR if value is same.
        // We check if the update was successful or if the value simply didn't change.
        $old_settings = get_option(INSTAREAD_OPTION_SETTINGS);
        $saved_settings = update_option(INSTAREAD_OPTION_SETTINGS, $settings);
        
        if (!$saved_settings && $old_settings !== $settings) {
            return new WP_Error('save_failed', 'Failed to save settings to database', ['status' => 500]);
        }
        if (!empty($form_data['apiSecret'])) {
            update_option(INSTAREAD_OPTION_API_SECRET, sanitize_text_field($form_data['apiSecret']));
        }
        
        update_option(INSTAREAD_OPTION_CONFIGURED, true);

        return new WP_REST_Response([
            'success' => true,
            'message' => 'Settings saved successfully',
            'settings' => $settings,
        ], 200);
    }
}
