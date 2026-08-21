<?php
/**
 * Instaread Post Metabox
 *
 * Renders an editable "Enable Instaread for this post" checkbox on every
 * post-type edit screen that the admin has opted into via
 * `enabled_post_types` in the plugin settings. Historically the metabox
 * only appeared on the `post` post type and was read-only informational;
 * as of the 2026-08-21 release it registers on the FULL list of opted-in
 * types and writes to the `_instaread_enabled` post meta which the
 * player injector already reads at line ~545 of player-injector.php.
 *
 * Per-post override:
 *   `_instaread_enabled = '0'` → injector short-circuits, no player on
 *     that specific post/page. Any other value (including missing) keeps
 *     the default enabled behavior.
 */

if (!defined('ABSPATH')) {
    exit;
}

/**
 * Return the list of post-type slugs the admin has enabled in settings.
 * Falls back to ['post'] so a fresh install with no settings row still
 * shows the metabox on the standard post type.
 */
function instaread_enabled_post_types(): array {
    $settings = get_option('instaread_player_settings', []);
    $map = is_array($settings) && isset($settings['enabled_post_types']) && is_array($settings['enabled_post_types'])
        ? $settings['enabled_post_types']
        : ['post' => true];
    $enabled = [];
    foreach ($map as $type => $on) {
        if ($on && is_string($type) && $type !== '') {
            $enabled[] = $type;
        }
    }
    return $enabled ?: ['post'];
}


/**
 * Register the metabox on each enabled post type. Fires on every admin
 * page load; the enabled-types list is cheap to read (single option row).
 */
add_action('add_meta_boxes', 'instaread_add_post_metabox');

function instaread_add_post_metabox() {
    // Register on every post type the admin has enabled in
    // `enabled_post_types`. Per-item exclusion is handled by the existing
    // "Disable On Specific Posts" radio option (admin-side URL/category
    // list) — the metabox is just the informational auto-reprocess note
    // + optional per-post enable toggle for authors who want it.
    foreach (instaread_enabled_post_types() as $post_type) {
        add_meta_box(
            'instaread_post_settings',
            'Instaread Audio',
            'instaread_render_metabox',
            $post_type,
            'normal',
            'high'
        );
    }
}

/**
 * Render the metabox: informational auto-reprocess note + editable
 * per-post enable checkbox. The checkbox defaults to CHECKED so a brand-
 * new post inherits the site-wide "enabled" behavior; the admin must
 * explicitly uncheck to skip audio for a specific post.
 */
function instaread_render_metabox($post) {
    // Missing meta = enabled by default (matches injector's `!== '0'` guard).
    $post_enabled = get_post_meta($post->ID, '_instaread_enabled', true);
    $is_enabled = $post_enabled !== '0';

    // Nonce prevents cross-site request forgery on the save_post hook.
    wp_nonce_field('instaread_metabox_save', 'instaread_metabox_nonce');
    ?>
    <div class="instaread-metabox-wrapper">
        <div class="instaread-field-checkbox" style="margin-bottom: 12px;">
            <label style="cursor: pointer; color: #111827; font-weight: 500; font-size: 14px;">
                <input
                    type="checkbox"
                    name="instaread_enabled"
                    value="1"
                    <?php checked($is_enabled); ?>
                    style="margin-right: 6px;"
                />
                Enable Instaread audio for this post
            </label>
            <p style="margin: 6px 0 0 22px; color: #6b7280; font-size: 12px;">
                Uncheck to skip audio generation for this specific post.
                Default settings apply to all other posts.
            </p>
        </div>

        <!-- Auto Reprocess Note (informational only, unchanged from prior UI) -->
        <div class="instaread-field-checkbox" style="cursor: default;">
            <input type="checkbox" checked disabled style="cursor: default; opacity: 0.8;" />
            <label style="cursor: default; color: #475569; font-weight: 500; font-size: 14px;">
                Instaread automatically reprocesses changes to this article content into audio.
            </label>
        </div>
    </div>
    <?php
}

/**
 * Persist the metabox checkbox value on post save.
 *
 * Guards:
 *   - Nonce verification (blocks CSRF).
 *   - Autosave skip (WP fires save_post during auto-drafts; we don't want
 *     to write default values before the user has interacted with the box).
 *   - Capability check (only users who can edit this post can toggle it).
 *   - Only fires for post types where our metabox is registered (avoids
 *     writing to posts of types the admin hasn't opted in for).
 *
 * The stored value convention matches the injector's read at line ~545:
 *   '0' → disabled
 *   '1' → explicitly enabled
 *   ''/missing → treated as enabled (default behavior)
 */
add_action('save_post', 'instaread_save_metabox', 10, 2);

function instaread_save_metabox($post_id, $post) {
    if (!isset($_POST['instaread_metabox_nonce']) ||
        !wp_verify_nonce(sanitize_text_field(wp_unslash($_POST['instaread_metabox_nonce'])), 'instaread_metabox_save')
    ) {
        return;
    }
    if (defined('DOING_AUTOSAVE') && DOING_AUTOSAVE) {
        return;
    }
    if (!current_user_can('edit_post', $post_id)) {
        return;
    }
    if (!in_array($post->post_type, instaread_enabled_post_types(), true)) {
        return;
    }

    // Checkbox is present in the POST body only when the user ticked it.
    // Absence = unchecked; store '0' to trigger the injector's disable path.
    $value = isset($_POST['instaread_enabled']) ? '1' : '0';
    update_post_meta($post_id, '_instaread_enabled', $value);
}
