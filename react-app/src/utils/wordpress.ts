// WordPress integration utilities

import { API_BASE_URL } from "@/constants";

// Declare WordPress global if it exists
declare global {
  interface Window {
    instareadAdmin?: {
      ajaxUrl?: string;
      nonce?: string;
      audioBaseUrl?: string;
      assetsBaseUrl?: string;
      initialRoute?: string;
    };
    INSTAREAD_DATA?: {
      pluginUrl?: string;
      siteUrl?: string;
      /** Public site root from home_url(), including any subdirectory. */
      homeUrl?: string;
      nonce?: string;
      assetsBaseUrl?: string;
      audioBaseUrl?: string;
      initialRoute?: string;
    };
  }
}

// Initialize instareadAdmin from INSTAREAD_DATA (WordPress wp_localize_script)
if (typeof window !== 'undefined' && window.INSTAREAD_DATA) {
  window.instareadAdmin = {
    ajaxUrl: window.INSTAREAD_DATA.pluginUrl ? window.INSTAREAD_DATA.pluginUrl + 'admin/ajax-handler.php' : undefined,
    nonce: window.INSTAREAD_DATA.nonce,
    audioBaseUrl: window.INSTAREAD_DATA.audioBaseUrl,
    assetsBaseUrl: window.INSTAREAD_DATA.assetsBaseUrl,
    initialRoute: window.INSTAREAD_DATA.initialRoute,
  };
}

/**
 * Get the base URL for audio files
 * In WordPress context, uses the plugin URL from wp_localize_script
 * In development, uses the public/audio path
 */
export function getAudioBaseUrl(): string {
  // Check if we're in WordPress context
  if (typeof window !== 'undefined' && window.instareadAdmin?.audioBaseUrl) {
    return window.instareadAdmin.audioBaseUrl;
  }

  // Fallback for local development
  return '/audio/';
}

/**
 * Get the full audio file path for a given voice name.
 * Fetches voice data from backend API to get the preview URL.
 */
export async function getAudioFilePath(voiceName: string): Promise<string> {
  try {
    // Fetch all voices and find the matching one
    const response = await fetch(`${API_BASE_URL}voices`);
    if (!response.ok) {
      console.error(`Failed to fetch voices for preview`);
      return "";
    }
    const json = await response.json();
    const voices = json.data?.voices || [];

    // Find voice by name (using avoice from metadata or name field)
    const voice = voices.find((v: any) => {
      const displayName = v.metadata?.avoice || v.name || '';
      return displayName.toLowerCase() === voiceName.toLowerCase();
    });

    if (voice?.previewAudioUrl) {
      return voice.previewAudioUrl;
    }

    console.warn(`Voice ${voiceName} not found in API response`);
    return "";
  } catch (error) {
    console.error("Error fetching voice from API:", error);
    return "";
  }
}

/**
 * Get the base URL for assets (images, etc.)
 * In WordPress context, uses the plugin URL from wp_localize_script
 * In development, returns empty string (Vite handles imports)
 */
export function getAssetsBaseUrl(): string {
  // Ensure initialization
  if (typeof window !== 'undefined' && window.INSTAREAD_DATA && !window.instareadAdmin) {
    window.instareadAdmin = {
      ajaxUrl: window.INSTAREAD_DATA.pluginUrl ? window.INSTAREAD_DATA.pluginUrl + 'admin/ajax-handler.php' : undefined,
      nonce: window.INSTAREAD_DATA.nonce,
      audioBaseUrl: window.INSTAREAD_DATA.audioBaseUrl,
      assetsBaseUrl: window.INSTAREAD_DATA.assetsBaseUrl,
      initialRoute: window.INSTAREAD_DATA.initialRoute,
    };
  }

  // Check if we're in WordPress context
  if (typeof window !== 'undefined' && window.instareadAdmin?.assetsBaseUrl) {
    return window.instareadAdmin.assetsBaseUrl;
  }

  // Fallback: check INSTAREAD_DATA directly
  if (typeof window !== 'undefined' && window.INSTAREAD_DATA?.assetsBaseUrl) {
    return window.INSTAREAD_DATA.assetsBaseUrl;
  }

  // In development, Vite processes imports directly, so return empty
  return '';
}

/**
 * Get the full asset path (for images, SVGs, etc.)
 * In WordPress: constructs full URL from plugin path
 * In development: returns the imported asset path directly
 */
export function getAssetPath(assetName: string, importedPath?: string): string {
  // SAFETY: If assetName is an object (common bug with Vite/Webpack imports), 
  // try to use it as a string or fall back to importedPath.
  if (typeof assetName !== 'string') {
    console.error('[getAssetPath] assetName is not a string:', assetName);
    return importedPath || '';
  }

  // Get base URL first (this will initialize window.instareadAdmin if needed)
  const baseUrl = getAssetsBaseUrl();

  // If no base URL (dev mode without WordPress), use imported path or fallback
  if (!baseUrl) {
    return importedPath || assetName;
  }

  // We're in WordPress context - construct full URL
  // Remove leading slash if present
  const cleanAssetName = assetName.startsWith('/') ? assetName.slice(1) : assetName;

  // Ensure baseUrl ends with /
  const cleanBaseUrl = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;

  return `${cleanBaseUrl}${cleanAssetName}`;
}
/**
 * Extract domain name from URL (removes protocol, www prefix, and standard TLDs)
 * matches backend extractDomain logic for consistent provider identification.
 * e.g., "https://www.xyz.com" -> "xyz"
 */
export function extractDomain(url: string): string {
  if (!url) return "";
  try {
    const parsed = new URL(url);
    let hostname = parsed.hostname.replace(/^www\./, "");
    // Remove only standard TLDs (keep .co and other compound TLDs)
    hostname = hostname.replace(/\.(com|org|net|in|io|edu|gov|info|biz)$/i, "");
    return hostname;
  } catch {
    // If URL parsing fails, try removing protocol manually
    let domain = url.replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0];
    domain = domain.replace(/\.(com|org|net|in|io|edu|gov|info|biz)$/i, "");
    return domain;
  }
}

