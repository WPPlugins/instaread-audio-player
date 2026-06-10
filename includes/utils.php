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
