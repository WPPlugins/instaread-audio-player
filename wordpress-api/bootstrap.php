<?php
/**
 * Instaread WordPress API – bootstrap
 * Load config (env, options, permissions), then routes and handlers.
 * Add new endpoints by requiring a handler and registering in rest-routes (or handler’s register_routes).
 */

if (!defined('ABSPATH')) {
    exit;
}

$instaread_base = dirname(__FILE__);

// Build-time config: set by build-plugin.js (dev → localhost:4500, prod → api.instaread.co)
if (file_exists($instaread_base . '/config/build-config.php')) {
    require_once $instaread_base . '/config/build-config.php';
}
require_once $instaread_base . '/config/env.php';
require_once $instaread_base . '/config/options.php';
require_once $instaread_base . '/config/permissions.php';
require_once $instaread_base . '/routes/rest-routes.php';

Instaread_Rest_Routes::register();
