import type { FormData } from "@/types";

/**
 * Player label + "Sponsored By" font sizes (px).
 *
 * Stored on the server in thirdparty.player_layout_config as
 * label_font_size_mobile / label_font_size_desktop and
 * advertisement_text_font_size_mobile / advertisement_text_font_size_desktop.
 * The WordPress player JSPs read those keys; when a key is absent the JSP
 * keeps its own CSS default.
 *
 * The defaults below are what each design's player JSP renders today, so the
 * dashboard can show the real current size before the customer changes it.
 * Designs without a "Sponsored By" line (compact, ad-free) have no ad-text
 * defaults.
 */
export interface DesignFontSizeDefaults {
  labelMobile: number;
  labelDesktop: number;
  adTextMobile?: number;
  adTextDesktop?: number;
}

export const DESIGN_FONT_SIZE_DEFAULTS: Record<string, DesignFontSizeDefaults> = {
  acoustic_player: { labelMobile: 15, labelDesktop: 15, adTextMobile: 12, adTextDesktop: 12 },
  compact_player: { labelMobile: 14, labelDesktop: 10 },
  compact_acoustic_player: { labelMobile: 16, labelDesktop: 16, adTextMobile: 10, adTextDesktop: 10 },
  acoustic_player_ad_free: { labelMobile: 15, labelDesktop: 15 },
  compact_player_ad_free: { labelMobile: 14, labelDesktop: 10 },
};

export const FONT_SIZE_MIN = 8;
export const FONT_SIZE_MAX = 40;

export function getDesignFontSizeDefaults(design?: string): DesignFontSizeDefaults {
  return (design && DESIGN_FONT_SIZE_DEFAULTS[design]) || DESIGN_FONT_SIZE_DEFAULTS.acoustic_player;
}

/** Only the designs that render the "Sponsored By" line get the ad-text size field. */
export function designHasAdTextFontSize(design?: string): boolean {
  const d = getDesignFontSizeDefaults(design);
  return d.adTextMobile !== undefined && d.adTextDesktop !== undefined;
}

const isSize = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;

/** API payload: send only the sizes the customer has set; unset ones stay off the row. */
export function buildFontSizePayload(data: Partial<FormData>): Record<string, number> {
  return {
    ...(isSize(data.labelFontSizeMobile) ? { labelFontSizeMobile: data.labelFontSizeMobile } : {}),
    ...(isSize(data.labelFontSizeDesktop) ? { labelFontSizeDesktop: data.labelFontSizeDesktop } : {}),
    ...(isSize(data.advertisementTextFontSizeMobile) ? { advertisementTextFontSizeMobile: data.advertisementTextFontSizeMobile } : {}),
    ...(isSize(data.advertisementTextFontSizeDesktop) ? { advertisementTextFontSizeDesktop: data.advertisementTextFontSizeDesktop } : {}),
  };
}
