/**
 * Central configuration and constants for the Instaread plugin.
 * Change feature flags, endpoints, and tier order here.
 */

// ─── Feature flags ─────────────────────────────────────────────────────────
export const FEATURES = {
  /** When false, Plus tier voices are hidden from voice selection. Set true to enable later. */
  ENABLE_PLUS_VOICES: false,
  /** When false, Premium tier voices are hidden from voice selection. Set true to enable later. */
  ENABLE_PREMIUM_VOICES: false,
} as const;

// ─── Voice tiers ──────────────────────────────────────────────────────────
/** All tier slugs in display order. Used for tabs and grouping. */
export const TIER_ORDER = ["standard", "plus", "pro", "premium"] as const;

export type VoiceTier = (typeof TIER_ORDER)[number];

export const TIER_LABELS: Record<VoiceTier, string> = {
  standard: "Standard",
  plus: "Plus",
  pro: "Pro",
  premium: "Premium",
};

/** Tiers that are shown in the UI based on feature flags. */
export const ALLOWED_VOICE_TIERS: readonly VoiceTier[] = (() => {
  const allowed: VoiceTier[] = ["standard"];
  if (FEATURES.ENABLE_PLUS_VOICES) allowed.push("plus");
  if (FEATURES.ENABLE_PREMIUM_VOICES) allowed.push("premium");
  return allowed;
})();

// ─── Voice tier tag / badge colors (UI) ───────────────────────────────────
/** Tailwind class strings for tier badges. Change here to update all voice tier tags. */
export const TIER_TAG_STYLES: Record<Exclude<VoiceTier, "standard">, string> = {
  plus: "bg-blue-100 text-blue-700",
  pro: "bg-violet-100 text-violet-700",   // magenta/purple for Pro
  premium: "bg-amber-100 text-amber-700", // orange for Premium
};

/**
 * Tier display metadata for voice cards. Not hardcoded in components.
 */
export const VOICE_TIER_DISPLAY: Record<
  VoiceTier,
  { label: string; pillStyle: string }
> = {
  standard: {
    label: "Low Cost",
    pillStyle: "bg-emerald-500 text-white", // green
  },
  plus: {
    label: "Plus",
    pillStyle: "bg-blue-500 text-white",
  },
  pro: {
    label: "Pro",
    pillStyle: "bg-violet-500 text-white",
  },
  premium: {
    label: "Premium",
    pillStyle: "bg-amber-500 text-white",
  },
};

/** Format tier pill text e.g. "Free" for standard, otherwise the tier label (no pricing shown). */
export function formatTierPillText(tier: VoiceTier): string {
  const d = VOICE_TIER_DISPLAY[tier];
  // Show "Free" for Low Cost (standard) tier
  if (tier === "standard") {
    return "Free";
  }
  return d.label;
}

/** When false, age is never shown in voice selection (no "All Ages" filter, no age on cards). */
export const SHOW_VOICE_AGES = false;

/** Tailwind class for gender pill (Male/Female) on voice cards. */
export const VOICE_UI_GENDER_TAG_STYLE = "bg-gray-700 text-white";

/** Accent code to display label. Supports both API codes and full names. */
export const ACCENT_LABELS: Record<string, string> = {
  us: "American",
  uk: "British",
  american: "American",
  british: "British",
  "southern us": "Southern US",
  American: "American",
  British: "British",
  "Southern US": "Southern US",
};

/** Default language label for voice description (e.g. "English • American accent"). */
export const VOICE_UI_DEFAULT_LANGUAGE = "English";

/** Search input placeholder for voice list. */
export const VOICE_SEARCH_PLACEHOLDER = "Search voices by name, language, accent...";

/** Filter dropdown labels (no "All Ages" - see SHOW_VOICE_AGES). */
export const VOICE_FILTER_LABELS = {
  allLanguages: "All Languages",
  allAccents: "All Accents",
  allGenders: "All Genders",
  allTiers: "All Tiers",
} as const;

/** Format tier option label for dropdown e.g. "Free" for standard, otherwise the tier label (no pricing shown). */
export function formatTierOptionLabel(tier: VoiceTier): string {
  const d = VOICE_TIER_DISPLAY[tier];
  // Show "Free" for Low Cost (standard) tier
  if (tier === "standard") {
    return "Free";
  }
  return d.label;
}

/** Tier sort order (lower = first). Used for sorting voices. */
export const TIER_SORT_ORDER: Record<VoiceTier, number> = {
  standard: 0,
  plus: 1,
  pro: 2,
  premium: 3,
};

/** Avatar gradient CSS values for voice cards. One gradient per entry. */
export const VOICE_AVATAR_GRADIENTS: readonly string[] = [
  "linear-gradient(135deg, #FF6B6B 0%, #4ECDC4 100%)",
  "linear-gradient(135deg, #A18CD1 0%, #FBC2EB 100%)",
  "linear-gradient(135deg, #84FAB0 0%, #8FD3F4 100%)",
  "linear-gradient(135deg, #F6D365 0%, #FDA085 100%)",
  "linear-gradient(135deg, #A8EDEA 0%, #FED6E3 100%)",
  "linear-gradient(135deg, #CFD9DF 0%, #E2E2E2 100%)",
  "linear-gradient(135deg, #667EEA 0%, #764BA2 100%)",
  "linear-gradient(135deg, #4FACFE 0%, #00F2FE 100%)",
  "linear-gradient(135deg, #FA709A 0%, #FEE140 100%)",
  "linear-gradient(135deg, #30CFD0 0%, #330867 100%)",
];

/** Brand color for primary actions and selected state (e.g. play button, tab). */
export const BRAND_COLOR = "#484444";

/**
 * Voice-catalogue provider that serves the Kokoro engine.
 *
 * Used to decide which voices are AUTO-SELECTED for a brand-new partner on the
 * registration screen. Every other engine — notably VoxCPM (provider 306, the
 * `vox_*` clone voices) — stays fully visible and selectable; it is simply not
 * chosen on the customer's behalf.
 *
 * ⚠️ Do NOT reach for `category === 'standard'` to make this distinction.
 * `mapTierToCategory()` in api/voices.ts is a CATCH-ALL: anything that is not
 * pro/plus/premium returns 'standard', so VoxCPM's 'Clone' tier maps to
 * 'standard' too and sails straight through that test. Provider id is the only
 * honest discriminator here.
 *
 * Verified against the catalogue 2026-12-15: provider 6 is Kokoro end-to-end
 * (af_/am_ English plus the hf_/hm_/pm_/pf_/ff_/em_/ef_ language packs, zero
 * `vox_*` rows), and provider 306 is 101/101 `vox_*`.
 */
export const KOKORO_PROVIDER_ID = 6;

// ─── API & endpoints ──────────────────────────────────────────────────────
/** Backend API base URL (from env). Used for voices, designs, ads-config, metrics. */
export const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:4500/v1/";

/** External WordPress API. Used when syncing form data to Instaread backend. */
export const WORDPRESS_EXTERNAL_API_URL = import.meta.env.VITE_WORDPRESS_EXTERNAL_API_URL || "https://api.instaread.co/v1/wordpress";

/** Player demo iframe base URL. */
export const PLAYER_DEMO_BASE_URL = "https://instaread.co/playerdemo";

/** Audio file base URL for preview/samples. */
export const AUDIO_BASE_URL = "https://instaread.co/audio";

/** Placeholder preview URL for mock voices (e.g. SoundHelix). */
export const MOCK_AUDIO_PREVIEW_URL = "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3";

/** Instaread marketing site. */
export const INSTAREAD_SITE_URL = "https://instaread.co";

/** Header logo (hosted on instaread.co so it works in plugin iframe without basePath issues). */
export const INSTAREAD_LOGO_URL = "https://instaread.co/images/instaread_logo_grey.svg";

/** Support email link (e.g. for custom branding). */
export const SUPPORT_EMAIL = "support@instaread.com";

// ─── Player color defaults ─────────────────────────────────────────────────
/**
 * Single source of truth for the player's initial color scheme on fresh
 * installs. All Register/Settings/Preview/Configuration code reads from
 * here — one edit updates every downstream reference (seed + fallback
 * + engineering doc alignment).
 *
 * Two-tone waveform look:
 *   PLAYER   → deep navy blue (readable brand-neutral default).
 *   PLAYED   → matches PLAYER (auto-derive keeps them in lockstep).
 *   UNPLAYED → suggestWaveformTint(PLAYER, 0.5): 50% white-blend of
 *              PLAYER = a softer shade of the same hue.
 *
 * When bumping PLAYER_COLOR:
 *   1. Recompute PLAYER_WAVEFORM_UNPLAYED via the same alpha=0.5
 *      formula (or run `suggestWaveformTint(PLAYER_COLOR, 0.5)`
 *      once and paste the hex).
 *   2. Keep PLAYER_WAVEFORM_PLAYED === PLAYER_COLOR so fresh installs
 *      render as one visually-coherent player.
 *   3. Mirror the change in the engineering docs (Studio + WP plugin)
 *      so ops+partnerships see the current defaults without opening
 *      the code.
 */
export const PLAYER_COLOR_DEFAULT = "#134BA4";
export const PLAYER_WAVEFORM_PLAYED_DEFAULT = "#134BA4";
export const PLAYER_WAVEFORM_UNPLAYED_DEFAULT = "#89A5D2";
