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
     * Returns the 300 most-used tags that actually have posts. See the
     * inline note below for why this is capped and why it differs from
     * get_categories().
     */
    public static function get_tags(\WP_REST_Request $request = null) {
        // Optional ?search= — lets the picker find ANY tag, not just the
        // most-used. Without it the `number` cap below silently hides
        // small tags: wyofile's 13,302 tags put the 300th at 18 posts,
        // so a curated 11-post series was unreachable. Curated series are
        // naturally small, which is exactly the case worth targeting.
        $search = '';
        if ($request instanceof \WP_REST_Request) {
            $search = sanitize_text_field((string) $request->get_param('search'));
        }
        // `number` caps the payload. wyofile has 13,302 tags — returning
        // them all produced a multi-MB response that took seconds to
        // render and froze the dropdown. 300 most-used covers every
        // realistic targeting case; anything rarer is better expressed
        // as a URL.
        //
        // hide_empty => TRUE (unlike get_categories above): a tag with
        // zero posts can never match anything, and on a large site the
        // unused ones are the bulk of the list.
        $args = [
            'hide_empty' => true,
            'orderby'    => 'count',
            'order'      => 'DESC',
            'number'     => 300,
        ];
        if ($search !== '') {
            // WP matches `search` against name AND slug. Keep the cap so a
            // one-letter query can't return thousands of rows.
            $args['search'] = $search;
        }
        $tags = get_tags($args);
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
