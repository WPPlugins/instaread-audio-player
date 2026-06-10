<?php
/**
 * Instaread Post Metabox
 * Add informative meta box to posts
 */

if (!defined('ABSPATH')) {
    exit;
}

/**
 * Register meta box for posts
 */
add_action('add_meta_boxes', 'instaread_add_post_metabox');

function instaread_add_post_metabox() {
    add_meta_box(
        'instaread_post_settings',
        'Instaread Audio',
        'instaread_render_metabox',
        'post',
        'normal',
        'high'
    );
}

/**
 * Render the metabox content
 */
function instaread_render_metabox() {
    ?>
    <div class="instaread-metabox-wrapper">
        <!-- Auto Reprocess Note -->
        <div class="instaread-field-checkbox" style="cursor: default;">
            <input type="checkbox" checked disabled style="cursor: default; opacity: 0.8;" />
            <label style="cursor: default; color: #475569; font-weight: 500; font-size: 14px;">
                Instaread automatically reprocesses changes to this article content into audio.
            </label>
        </div>
    </div>
    <?php
}

