<?php
/**
 * Instaread WordPress API – categories handler
 */

if (!defined('ABSPATH')) {
    exit;
}

class Instaread_Categories_Handler {

    public static function get_categories() {
        $categories = get_categories(['hide_empty' => false]);
        $data = [];
        foreach ($categories as $cat) {
            $data[] = [
                'id' => $cat->term_id,
                'name' => $cat->name,
                'slug' => $cat->slug,
            ];
        }
        return new WP_REST_Response($data, 200);
    }
}
