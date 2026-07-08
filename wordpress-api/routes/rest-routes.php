<?php
/**
 * Instaread WordPress API – REST route registration
 * Namespace and permission callback are shared; add new handlers here and register their routes.
 */

if (!defined('ABSPATH')) {
    exit;
}

$instaread_handlers_dir = dirname(__DIR__) . '/handlers';
require_once $instaread_handlers_dir . '/settings-handler.php';
require_once $instaread_handlers_dir . '/categories-handler.php';
require_once $instaread_handlers_dir . '/callback-handler.php';
require_once $instaread_handlers_dir . '/sync-handler.php';

class Instaread_Rest_Routes {

    const NAMESPACE = 'instaread/v1';

    public static function register() {
        add_action('rest_api_init', [__CLASS__, 'register_routes']);
    }

    /** Permission callback for all Instaread REST routes (manage_options or valid X-Instaread-Secret). */
    public static function permission_callback($request) {
        return instaread_wpapi_can_manage($request);
    }

    public static function register_routes() {
        $perm = [__CLASS__, 'permission_callback'];

        register_rest_route(self::NAMESPACE, '/settings', [
            'methods'             => 'GET',
            'callback'            => [Instaread_Settings_Handler::class, 'get_settings'],
            'permission_callback' => $perm,
        ]);
        register_rest_route(self::NAMESPACE, '/settings', [
            'methods'             => 'POST',
            'callback'            => [Instaread_Settings_Handler::class, 'save_settings'],
            'permission_callback' => $perm,
        ]);
        register_rest_route(self::NAMESPACE, '/categories', [
            'methods'             => 'GET',
            'callback'            => [Instaread_Categories_Handler::class, 'get_categories'],
            'permission_callback' => $perm,
        ]);
        register_rest_route(self::NAMESPACE, '/callback', [
            'methods'             => 'POST',
            'callback'            => [Instaread_Callback_Handler::class, 'handle'],
            'permission_callback' => $perm,
        ]);
        // /sync accepts BOTH GET and POST. GET is the legacy manual-trigger
        // path (admin curl / debugging). POST is the approval-triggered push
        // from Instaread's Audio Processor — many hosts (e.g. realscreen.com)
        // route anonymous GETs through a WAF login wall while allowing POST
        // through unchanged, so making the same handler POST-callable is
        // what lets the backend reach the plugin at all.
        register_rest_route(self::NAMESPACE, '/sync', [
            'methods'             => 'GET, POST',
            'callback'            => [Instaread_Sync_Handler::class, 'trigger_sync'],
            'permission_callback' => $perm,
        ]);
    }
}
