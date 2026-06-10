<?php
/**
 * Instaread WordPress API – background callback handler (from Lambda)
 */

if (!defined('ABSPATH')) {
    exit;
}

class Instaread_Callback_Handler {

    public static function handle($request) {
        $params = $request->get_json_params();
        $publication    = $params['publication'] ?? '';
        $selectors      = $params['selectors'] ?? [];
        $s3_url         = $params['custom_js_url'] ?? '';
        $webhook_secret = $params['webhook_secret'] ?? '';

        if (empty($publication)) {
            return new WP_Error('invalid_data', 'Missing publication', ['status' => 400]);
        }

        $settings = get_option(INSTAREAD_OPTION_SETTINGS, []);
        if (($settings['publication'] ?? '') !== $publication) {
            return new WP_Error('mismatch', 'Publication mismatch', ['status' => 400]);
        }

        $settings['selectors'] = $selectors;
        if (!empty($s3_url)) {
            $settings['custom_js_url'] = $s3_url;
        }
        if (!empty($webhook_secret)) {
            update_option(INSTAREAD_OPTION_WEBHOOK_SECRET, sanitize_text_field($webhook_secret));
        }
        update_option(INSTAREAD_OPTION_SETTINGS, $settings);

        return new WP_REST_Response(['success' => true], 200);
    }
}
