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

    /**
     * Post tags, for the Manage Posts tag picker.
     *
     * Tags are a separate taxonomy from categories, so targeting a
     * tag-grouped series (e.g. a publisher's multi-part run that spans
     * several categories) is impossible with categories alone.
     *
     * `hide_empty => false` mirrors get_categories() above so a freshly
     * created tag is pickable before it has posts. Ordered by count so the
     * publisher's most-used tags surface first — sites commonly carry
     * hundreds of tags versus a handful of categories.
     */
    public static function get_tags() {
        $tags = get_tags([
            'hide_empty' => false,
            'orderby'    => 'count',
            'order'      => 'DESC',
        ]);
        $data = [];
        if (is_wp_error($tags) || !is_array($tags)) {
            return new WP_REST_Response($data, 200);
        }
        foreach ($tags as $tag) {
            $data[] = [
                'id' => $tag->term_id,
                'name' => $tag->name,
                'slug' => $tag->slug,
                'count' => (int) $tag->count,
            ];
        }
        return new WP_REST_Response($data, 200);
    }
}
