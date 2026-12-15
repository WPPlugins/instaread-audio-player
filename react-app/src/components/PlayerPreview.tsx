import { PlayerPreviewProps } from "@/types";
import {
  PLAYER_COLOR_DEFAULT,
  PLAYER_WAVEFORM_PLAYED_DEFAULT,
  PLAYER_WAVEFORM_UNPLAYED_DEFAULT,
} from "@/constants";
import "../styles/instaread-player.css";
import { AcousticPlayer } from "./players/AcousticPlayer";
import { CompactAcousticPlayer } from "./players/CompactAcousticPlayer";
import { CompactV2Player } from "./players/CompactV2Player";
import { HelloMagazinePlayer } from "./players/HelloMagazinePlayer";
import type { PlayerDesignProps } from "./players/AcousticPlayer";
import _defaultAdImage from "../assets/default_ad.png";
// Resolve default_ad.png via WordPress-injected plugin URL (avoids broken absolute /assets/ path)
declare const INSTAREAD_DATA: { assetsBaseUrl?: string } | undefined;
const defaultAdImage =
  typeof INSTAREAD_DATA !== 'undefined' && INSTAREAD_DATA?.assetsBaseUrl
    ? INSTAREAD_DATA.assetsBaseUrl + 'assets/default_ad.png'
    : _defaultAdImage;
import { useAudioPreview } from "../hooks/useAudioPreview";

export default function PlayerPreview({
  variant,
  disclaimerText,
  disclaimerTextColor,
  showAttribution,
  playerDesign,
  playerLabel,
  playerBackgroundColor,
  playerColour,
  playerLabelColor,
  waveformPlayedColor,
  waveformUnplayedColor,
  advertisementText,
  advertisementTextColor,
  labelFontSize,
  advertisementTextFontSize,
  timestampsColor,
  appearance,
  playerUrl,
  playButtonHoverColor,
  playButtonHoverColorEnabled,
}: PlayerPreviewProps) {
  // Extract audio_url from playerUrl (built by usePlayerUrl with a random voice)
  const audioUrl = (() => {
    try {
      const params = new URLSearchParams(playerUrl.split("?")[1] ?? "");
      return params.get("audio_url") ?? "";
    } catch {
      return "";
    }
  })();

  const defaultLabel = playerLabel || "Listen to this article";
  const controller = useAudioPreview(audioUrl, defaultLabel);

  const isDark = appearance === "Dark";
  const bgColor = isDark ? "#1A1A1A" : (playerBackgroundColor ?? "#FFFFFF");

  const widgetClass =
    variant === "mobile" ? "instaread-widget-mobile" : "instaread-widget-desktop";

  // Ad-free variant detection — slugs ending in `_ad_free` render with
  // the shared component but hide the .parent-ad-container so the
  // waveform extends full-width. The BASE slug (with the suffix
  // stripped) picks the renderer + design CSS class, so all the
  // is-compact / design-* rules below keep working unchanged.
  const isAdFree = !!playerDesign && playerDesign.endsWith("_ad_free");
  const baseSlug = isAdFree
    ? playerDesign!.slice(0, -"_ad_free".length)
    : playerDesign;

  // Treat compact as "is-compact" for the preview container
  // sizing rules in instaread-player.css (line 47 forces
  // `height: 146px !important` on ANY design that isn't marked is-compact
  // — that stretches V2's widget vertically and pushes the play button +
  // waves to the bottom of an oversized black rectangle).
  const isCompact = baseSlug === "compact_player";

  // V2 replaced the legacy compact_player. V2's inline styles are scoped
  // to .design-compact_player_v2 to keep them isolated from the ~60
  // legacy .design-compact_player rules in instaread-player.css. So when
  // the slug is compact_player, we override the wrapper class to
  // design-compact_player_v2 so V2's inline styles match.
  const designClass =
    baseSlug === "compact_player"
      ? "design-compact_player_v2"
      : `design-${baseSlug ?? "acoustic_player"}`;

  // CSS custom properties — drive all colors in the player HTML/CSS
  const cssVars = {
    "--primary-color": playerColour ?? PLAYER_COLOR_DEFAULT,
    "--player-label-color": playerLabelColor ?? "#000000",
    "--initial-waveform-color": waveformPlayedColor ?? PLAYER_WAVEFORM_PLAYED_DEFAULT,
    "--track-unfinished-bg-color": waveformUnplayedColor ?? PLAYER_WAVEFORM_UNPLAYED_DEFAULT,
    "--advertisement-text-color": isDark
      ? "#ffffff"
      : (advertisementTextColor ?? "#000000"),
    "--speed-time-current-color": isDark
      ? "#ffffff"
      : (timestampsColor ?? "#000000"),
    "--font-family": "Sans-Serif",
    "--default-ad-bg": `url(${defaultAdImage})`,
    "--rollover-color": (playButtonHoverColorEnabled && playButtonHoverColor)
      ? playButtonHoverColor
      : (playerColour ?? PLAYER_COLOR_DEFAULT),
  } as React.CSSProperties;

  // Live font sizes. The design CSS sets these with !important on class
  // selectors, so the override is scoped by this preview's id (higher
  // specificity) — same idea as the JSP's override <style>.
  const fontScopeId = `instaread-preview-${variant}`;
  const fontSizeCss = [
    labelFontSize ? `#${fontScopeId} .audio-primary-text { font-size: ${labelFontSize}px !important; }` : "",
    advertisementTextFontSize ? `#${fontScopeId} .advertisementText { font-size: ${advertisementTextFontSize}px !important; }` : "",
  ].join("\n");

  const playerProps: PlayerDesignProps = {
    widgetClass,
    primaryColor: playerColour ?? PLAYER_COLOR_DEFAULT,
    playerLabel: controller.label,
    advertisementText: advertisementText || "Sponsored By",
    cssVars,
    isDark,
    controller,
    showAttribution: !!showAttribution,
    isAdFree,
  };

  return (
    <div className="p-4 bg-gray-50">
      <h3 className="text-sm font-semibold mb-3 text-gray-900">
        {variant === "mobile" ? "Mobile" : "Desktop"} Preview
      </h3>
      {fontSizeCss.trim() && <style>{fontSizeCss}</style>}
      <div
        id={fontScopeId}
        className={`p-4 ${
          variant === "mobile"
            ? "preview-mobile-container"
            : "preview-desktop-container"
        } overflow-visible`}
        style={{
          backgroundColor: bgColor,
          boxShadow:
            "0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)",
        }}
      >
        {playerDesign === "custom_branding" ? (
          <div className="flex flex-col items-center justify-center py-8 px-4 bg-gray-50">
            <p className="text-base font-semibold text-gray-900 mb-4 text-center">
              Looking for custom branding? Contact us today!!
            </p>
            <a
              href="https://mail.google.com/mail/?view=cm&fs=1&to=support@instaread.com&su=Custom%20Branding%20Inquiry"
              target="_blank"
              rel="noopener noreferrer"
              className="text-white font-medium px-6 py-2 rounded-md transition-opacity hover:opacity-90 inline-block"
              style={{
                background:
                  "linear-gradient(101.05deg, #0085E6 -18.58%, #0077CD 129.42%)",
                color: "#ffffff",
                textDecoration: "none",
                border: "none",
                cursor: "pointer",
                fontSize: "14px",
                fontWeight: "500",
              }}
            >
              Submit Email
            </a>
          </div>
        ) : (
          <div className="instaread-player-slot">
            <div
              className={`instaread-audio-player ${designClass} ${isCompact ? "is-compact" : ""} ${isAdFree ? "is-ad-free" : ""}`}
              role="region"
              aria-label="Audio article player"
            >
              {baseSlug === "compact_player" ? (
                <CompactV2Player {...playerProps} />
              ) : baseSlug === "compact_acoustic_player" ? (
                <CompactAcousticPlayer {...playerProps} />
              ) : baseSlug === "custom_hellomagazine" ? (
                // Fixed label (no "Loading Article" / replay text swap): in this
                // design only the waveform animates.
                <HelloMagazinePlayer {...playerProps} playerLabel={defaultLabel} />
              ) : (
                <AcousticPlayer {...playerProps} />
              )}
            </div>
          </div>
        )}

        {disclaimerText && (
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center" }} className="mt-2 w-full">
            <p
              className={`text-[13px] text-center break-words disclaimer-gotham ${
                isCompact ? "max-w-[640px]" : ""
              }`}
              style={{ color: disclaimerTextColor || "#4B5563", textAlign: "center" }}
            >
              {disclaimerText}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
