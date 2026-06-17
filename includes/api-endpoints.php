<?php
/**
 * Legacy API endpoints file – delegates to modular WordPress API.
 * REST routes are registered in wordpress-api/bootstrap.php
 */

if (!defined('ABSPATH')) {
    exit;
}

require_once INSTAREAD_PLUGIN_PATH . 'wordpress-api/bootstrap.php';
