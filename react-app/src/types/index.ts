// Pronunciation Library Types
export interface PronunciationEntry {
  pattern: string;
  replacement: string;
  ignoreCasing: boolean;
}

// Form Data Types
export interface VoiceMetadata {
  id: string;
  name: string;
  gender: 'male' | 'female';
  accent: 'american' | 'british';
  providerId: number;
  isActive?: boolean;
}

export interface FormData {
  websiteName: string;
  websiteUrl?: string;
  emailAddress: string;
  voices: VoiceMetadata[];  // Flat array of selected voices
  playerDesign: string; // design slug e.g. "compact_player", "acoustic_player", "compact_acoustic_player"
  /**
   * Ad-free entitlement, owned by the server. Sourced from
   * thirdparty.player_layout_config.show_ad_free_designs and delivered via
   * GET /settings — never writable by the customer. Gates the `*_ad_free`
   * options in the design picker. Absent/undefined = not entitled.
   */
  showAdFreeDesigns?: boolean;
  /**
   * Custom design entitlement, same as showAdFreeDesigns. Sourced from
   * thirdparty.player_layout_config.show_custom_designs. Gates (hides) the
   * `custom_*` options in the design picker. Absent/undefined = not entitled.
   */
  showCustomDesigns?: boolean;
  appearance: "Auto (Background)" | "Light" | "Dark";
  playerTheme: string;
  playerColour: string;
  playButtonHoverColorEnabled: boolean;
  playButtonHoverColor: string;
  playerBackgroundColor: string;
  playerLabelColor: string;
  advertisementText: string;
  advertisementTextColor: string;
  // Font sizes in px (player_layout_config label_font_size_* /
  // advertisement_text_font_size_*). null/undefined = not set: the dashboard
  // shows the selected design's default and nothing is sent to the API.
  labelFontSizeMobile?: number | null;
  labelFontSizeDesktop?: number | null;
  advertisementTextFontSizeMobile?: number | null;
  advertisementTextFontSizeDesktop?: number | null;
  waveformPlayedColor: string;
  waveformUnplayedColor: string;
  // True when the waveform colors were auto-derived from playerColour.
  // Lets future primary-color changes re-tint them. Flips to false the
  // moment the user manually edits either waveform field.
  waveformAutoDerived?: boolean;
  timestampsColor: string;
  displayAds: boolean;
  voiceAds: boolean;
  playerLabelName: string;
  disclaimerEnabled: boolean;
  disclaimerText: string;
  disclaimerTextColor: string;
  showAttribution: boolean;
  showAudioComingSoon: boolean;
  showFloatingPlayer: boolean;
  playerPosition?: {
    useDefault: boolean;
    customElement?: string;
    position?: "above" | "below" | "inside";
  };
  managePosts?: {
    option: "enable_all" | "enable_date_range" | "enable_specific" | "manual";
    dateRange?: {
      filterType: "after" | "before" | "between";
      date?: string;
      startDate?: string;
      endDate?: string;
    };
    // Blacklist mode ("manual"): categories + tags + URLs to EXCLUDE.
    manualSlugs?: string[];
    // Tags are a SEPARATE WP taxonomy — has_category() never matches a tag,
    // so a series grouped by tag needs its own list. Keys are camelCase to
    // match the rest of the manage_posts blob (settings elsewhere are
    // snake_case); Studio stores the blob opaquely, so a casing slip here
    // loses the value silently on the next sync.
    manualTags?: string[];
    excludedUrls?: string[];
    // Whitelist mode ("enable_specific"): categories + URLs to INCLUDE.
    // Player renders only for posts whose category or URL matches; everything
    // else is silent. Mirrors the manual/blacklist shape so the UI can reuse
    // the same input pattern.
    includeSlugs?: string[];
    includeTags?: string[];
    includeUrls?: string[];
    // Blacklist mode ("manual"): posts/pages whose <body> carries any of
    // these classes get no player (e.g. "page-parent" hub pages, or a
    // "page-template-…" class).
    excludedPageClasses?: string[];
  };
  // Per-post-type enable map (2026-08-21). Keys are WP post-type slugs;
  // values are booleans. Server default is `{post: true}` so existing sites
  // upgrade with the same "posts only" semantic. Admin ticks additional
  // post types (page + CPTs) via checkbox row in ManagePosts.tsx. Home
  // pages (is_front_page / is_home) are ALWAYS excluded regardless of
  // this map — server-side hard guard in player-injector.php. Per-post
  // exclusion is handled by the existing "Disable On Specific Posts"
  // radio option (URL/category admin list), not a separate metabox gate.
  enabledPostTypes?: Record<string, boolean>;
  // Server-supplied list of public post types on the site (post, page, and
  // any CPTs). Used by ManagePosts.tsx to render one checkbox per available
  // type — so a site with WooCommerce sees a "Product" checkbox alongside
  // Post + Page. Never persisted; recomputed on every settings GET.
  availablePostTypes?: { slug: string; label: string; isSystem?: boolean }[];
  partnerKey?: string;
  adsTxt?: string;
  adsTxtUrl?: string;
  status?: string;
  pluginStatus?: string;
}

// Component Props Types
export interface WebsiteInfoProps {
  formData: FormData;
  onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void;
  readOnly?: boolean;
  isUrlLocked?: boolean;
  onBlur?: (e: React.FocusEvent<HTMLInputElement>) => void;
}

export interface AudioSelectionProps {
  formData: FormData;
  playingVoice: string | null;
  isLoadingVoice?: boolean;
  isPlaying: boolean;
  hoveredVoice: string | null;
  currentTime: number;
  duration: number;
  onLoadVoice: (voice: any) => void;
  onTogglePlayPause: () => void;
  onRemoveVoice: (gender: "male" | "female", voiceName: string) => void;
  onHoverVoice: (voice: string | null) => void;
  onSeek: (e: React.MouseEvent<HTMLDivElement>, duration: number) => void;
  formatTime: (seconds: number) => string;
  maleVoices: any[];
  femaleVoices: any[];
  loading: boolean;
  readOnly?: boolean;
}

export interface VoiceListProps {
  allVoices: string[];
  selectedVoices: (string | VoiceMetadata)[];
  gender: "male" | "female";
  playingVoice: string | null;
  isPlaying: boolean;
  hoveredVoice: string | null;
  onLoadVoice: (voice: any) => void;
  onTogglePlayPause: () => void;
  onToggleVoice: (voiceName: string) => void;
  onHoverVoice: (voice: string | null) => void;
  readOnly?: boolean;
  voiceData?: any[];  // Voice objects from API
}

export interface AudioPlayerPreviewProps {
  playingVoice: string | null;
  isLoadingVoice?: boolean;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  onTogglePlayPause: () => void;
  onSeek: (e: React.MouseEvent<HTMLDivElement>, duration: number) => void;
  formatTime: (seconds: number) => string;
}

export interface PlayerConfigurationProps {
  formData: FormData;
  playerUrl: string;
  onPlayerDesignChange: (value: string) => void;
  onInputChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void;
  readOnly?: boolean;
  /**
   * True when rendered inside the enrollment wizard (Register.tsx).
   * Ad-free designs are granted by Instaread after a customer enrolls,
   * so they are ALWAYS locked here regardless of the incoming design —
   * a stale localStorage draft must not be able to unlock them.
   */
  isEnrollment?: boolean;
}

export interface PlayerPreviewProps {
  playerUrl: string;
  variant: "mobile" | "desktop";
  disclaimerText?: string;
  disclaimerTextColor?: string;
  showAttribution?: boolean;
  playerDesign?: string;
  playerLabel?: string;
  playerBackgroundColor?: string;
  // Color props — drive CSS custom properties in the local player preview
  playerColour?: string;
  playerLabelColor?: string;
  waveformPlayedColor?: string;
  waveformUnplayedColor?: string;
  advertisementText?: string;
  advertisementTextColor?: string;
  // Font sizes (px) for THIS preview's variant (mobile or desktop).
  labelFontSize?: number;
  advertisementTextFontSize?: number;
  timestampsColor?: string;
  appearance?: "Auto (Background)" | "Light" | "Dark";
  playButtonHoverColor?: string;
  playButtonHoverColorEnabled?: boolean;
}

export interface AddVoiceModalProps {
  isOpen: boolean;
  tempSelectedVoices: {
    male: string[];
    female: string[];
  } | null;
  allMaleVoices: string[];
  allFemaleVoices: string[];
  onToggleVoice: (gender: "male" | "female", voiceName: string) => void;
  onDiscard: () => void;
  onContinue: () => void;
}

// Utility Types
export type PlayerType = "audio_centric" | "compact" | "custom_branding";
export type AppearanceType = "Auto (Background)" | "Light" | "Dark";
export type GenderType = "male" | "female";

