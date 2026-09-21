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
require_once $instaread_handlers_dir . '/sync-handler.php';

class Instaread_Rest_Routes {

    const NAMESPACE = 'instaread/v1';

    public static function register() {
        add_action('rest_api_init', [__CLASS__, 'register_routes']);
    }

    /** Permission callback for all Instaread REST routes. Admin-only
     *  (WP `manage_options` capability + REST X-WP-Nonce). See the
     *  file header on wordpress-api/config/permissions.php for the
     *  history behind the shared-secret removal in 1.2.19. */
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
        register_rest_route(self::NAMESPACE, '/tags', [
            'methods'             => 'GET',
            'callback'            => [Instaread_Categories_Handler::class, 'get_tags'],
            'permission_callback' => $perm,
        ]);
        // /sync accepts both GET and POST — the plugin's own admin UI
        // (Submitted.tsx / SettingsManager.tsx) fires GETs on load;
        // POST remains for parity in case a future flow needs it.
        // Both require the admin session set up by the caller so an
        // external hit produces 401 without reaching the handler.
        // (Prior to 1.2.19 this note explained why POST existed —
        // audio-processor's approval-time push signed via a shared
        // secret. That path was removed as part of the shared-secret
        // audit; see wordpress-api/config/permissions.php.)
        register_rest_route(self::NAMESPACE, '/sync', [
            'methods'             => 'GET, POST',
            'callback'            => [Instaread_Sync_Handler::class, 'trigger_sync'],
            'permission_callback' => $perm,
        ]);
    }
}
