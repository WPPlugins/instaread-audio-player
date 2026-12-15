<?php
/**
 * Instaread Plugin Utilities
 * 
 * Contains helper functions used across the plugin.
 */

if (!defined('ABSPATH')) {
    exit;
}

/**
 * Normalize a publication name to a URL-safe slug.
 * 
 * Matches the TypeScript/Java normalization logic:
 * - Unicode NFD + diacritics removal
 * - Lowercase
 * - Remove non-word characters [^\w]
 * 
 * Examples:
 * - "The Nugget.co" → "thenuggetco"
 * - "Café Daily" → "cafedaily"
 * 
 * @param string $publication The raw publication name
 * @return string The normalized slug
 */
function instaread_normalize_publication($publication) {
    if (empty($publication)) {
        return '';
    }
    
    // Trim whitespace
    $normalized = trim($publication);
    
    // NFD normalization + remove diacritics (accents)
    // PHP equivalent of .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    if (class_exists('Normalizer')) {
        $normalized = Normalizer::normalize($normalized, Normalizer::FORM_D);
        $normalized = preg_replace('/[\x{0300}-\x{036f}]/u', '', $normalized);
    }
    
    // Convert to lowercase
    $normalized = strtolower($normalized);
    
    // Remove non-word characters (equivalent to [^\w] which is [^a-zA-Z_0-9])
    $normalized = preg_replace('/[^\w]/u', '', $normalized);
    
    // Final trim
    $normalized = trim($normalized);
    
    return $normalized;
}

/**
 * Extract domain name from URL (removes protocol, www prefix, and standard TLDs)
 * Matches the TypeScript extractDomain logic for consistent provider identification.
 * e.g., "https://www.xyz.com" -> "xyz"
 * 
 * @param string $url The raw URL
 * @return string The extracted domain identifier
 */
function instaread_extract_domain($url) {
    if (empty($url)) {
        return '';
    }
    
    // Remove protocol
    $domain = preg_replace('#^https?://#', '', $url);
    
    // Remove www prefix
    $domain = preg_replace('/^www\./', '', $domain);
    
    // Split to get only the host
    $parts = explode('/', $domain);
    $hostname = $parts[0];
    
    // Remove standard TLDs (matches TS regex)
    $hostname = preg_replace('/\.(com|org|net|in|io|edu|gov|info|biz)$/i', '', $hostname);
    
    return $hostname;
}

/**
 * Post types the player is enabled on, from the partner's own configuration.
 *
 * Canonical home: this file is loaded on EVERY request, so the reprocess
 * notifier (REST context) and the suppression report (WP-Cron) can both reach
 * it. It previously lived in metabox.php, which loads only inside is_admin().
 *
 * @return string[] e.g. ['post'] or ['post','page'] — never empty.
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
