<?php
/**
 * Instaread WordPress API – sync handler
 */

if (!defined('ABSPATH')) {
    exit;
}

class Instaread_Sync_Handler {

    public static function trigger_sync() {
        if (!class_exists('InstareadSync')) {
            require_once INSTAREAD_PLUGIN_PATH . 'includes/sync-logic.php';
        }
        $result = InstareadSync::sync_with_remote();
        if (!empty($result['success'])) {
            $status = 200;
        } elseif (($result['error_code'] ?? '') === 'partner_not_found') {
            $status = 404;
        } elseif (($result['error_code'] ?? '') === 'unauthorized') {
            $status = 401;
        } else {
            $status = 500;
        }
        return new WP_REST_Response($result, $status);
    }
}
