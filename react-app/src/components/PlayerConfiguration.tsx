import { PlayerConfigurationProps } from "@/types";
import { Link } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import {
  PLAYER_WAVEFORM_PLAYED_DEFAULT,
  PLAYER_WAVEFORM_UNPLAYED_DEFAULT,
} from "@/constants";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import PlayerPreview from "./PlayerPreview";
import { useDesigns } from "@/hooks/useDesigns";

export default function PlayerConfiguration({
  formData,
  onPlayerDesignChange,
  onInputChange,
  playerUrl,
  readOnly = false,
}: PlayerConfigurationProps) {
  // Fetch designs from API
  const { designs, loading } = useDesigns();

  // Advanced settings toggle — hides less-common color / disclaimer / ads
  // controls behind a switch so new admins aren't overwhelmed. Basic set
  // stays visible: Player Design, Player Color, Player Label, Show
  // "Powered by Instaread", Show audio player on posts, Show floating
  // player.
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Ad-free design detection. Slug convention: `<baseslug>_ad_free`.
  // Consequences in this component:
  //   - Display-ads checkbox is DISABLED and forced-off while an ad-free
  //     design is selected — the layout literally has no ad slot to
  //     render into, so this is a hard constraint. Locking it off
  //     prevents customer confusion of "ticked but nothing appears".
  //   - In-stream audio ads (pre-roll) stays user-toggleable — the audio
  //     stream is orthogonal to the visual layout. Some customers want
  //     ad-free VISUALS while still monetizing the audio pre-roll.
  //   - When the customer picks an ad-free design (first-time switch),
  //     we auto-flip BOTH toggles off. Audio-ads can be re-enabled
  //     afterwards. Display-ads cannot.
  const isAdFreeDesign =
    !!formData.playerDesign && formData.playerDesign.endsWith("_ad_free");

  // First-visit auto-off for in-stream audio ads under an ad-free design.
  // The `handlePlayerDesignChange` handler below flips voiceAds off on the
  // ACT of switching TO an ad-free design. But if the customer saved
  // ad-free previously with voiceAds=true (or Instaread admin toggled it
  // on server-side), a page reload lands here with voiceAds still true.
  // This effect flips it off once per (design, session) so the default for
  // an ad-free layout is "no audio ads either" — then the customer is
  // free to re-check the box (we track the design slug we already flipped
  // against, so a manual re-enable won't be undone on next render).
  const autoFlippedForDesignRef = useRef<string | null>(null);
  useEffect(() => {
    if (autoFlippedForDesignRef.current === formData.playerDesign) return;
    autoFlippedForDesignRef.current = formData.playerDesign;
    if (isAdFreeDesign) {
      // Ad-free layout: default voiceAds OFF. Customer can re-tick.
      if (formData.voiceAds) {
        onInputChange({
          target: { name: "voiceAds", type: "checkbox", checked: false },
        } as any);
      }
    } else {
      // Non-ad-free layout: voiceAds should be ON by default. If the
      // saved state has it OFF (usually a stale value left over from a
      // prior ad-free session that was later switched back), restore it.
      // Customer can uncheck afterwards; the ref prevents us from
      // clobbering that on the next render.
      if (!formData.voiceAds) {
        onInputChange({
          target: { name: "voiceAds", type: "checkbox", checked: true },
        } as any);
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.playerDesign, isAdFreeDesign]);

  // Wrap the parent's onPlayerDesignChange so we can also flip the two
  // ad flags off when the new slug is ad-free. Only fires on the actual
  // change (not on every render), so we don't clobber the customer's
  // subsequent re-enable of voiceAds.
  const handlePlayerDesignChange = (newSlug: string) => {
    const wasAdFree =
      !!formData.playerDesign && formData.playerDesign.endsWith("_ad_free");
    const willBeAdFree = !!newSlug && newSlug.endsWith("_ad_free");
    onPlayerDesignChange(newSlug);
    if (willBeAdFree && !wasAdFree) {
      // Switching INTO an ad-free variant — turn both flags off. Display
      // ads become impossible (no ad slot in the layout) so the toggle
      // hard-locks off; audio ads default to off but the customer can
      // re-tick to keep pre-roll monetization.
      if (formData.displayAds) {
        onInputChange({
          target: { name: "displayAds", type: "checkbox", checked: false },
        } as any);
      }
      if (formData.voiceAds) {
        onInputChange({
          target: { name: "voiceAds", type: "checkbox", checked: false },
        } as any);
      }
    } else if (!willBeAdFree && wasAdFree) {
      // Switching OUT of an ad-free variant back to a normal design.
      // Restore the ad defaults so the customer isn't left in a
      // confusing "acoustic_player with everything off" state that only
      // happened because a prior ad-free session flipped them.
      // Fresh-install default is both ON (Register.tsx voiceAds:true,
      // displayAds:true), so mirror that here.
      if (!formData.displayAds) {
        onInputChange({
          target: { name: "displayAds", type: "checkbox", checked: true },
        } as any);
      }
      if (!formData.voiceAds) {
        onInputChange({
          target: { name: "voiceAds", type: "checkbox", checked: true },
        } as any);
      }
    }
  };

  return (
    <div className="bg-white border border-gray-200 rounded">
      <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
        <h2 className="text-sm font-semibold text-gray-900">Player Configuration</h2>
        <p className="text-sm text-gray-600 mt-2">
          Play around with the options below to match the player design to your requirements. By default we use: <strong>white</strong> background, <strong>brand blue</strong> waveform (played) with a <strong>lighter blue</strong> tint for the unplayed portion, <strong>black</strong> for label and advertisement text, and <strong>black</strong> for the play button on hover (rollover). Pick a Player Color to re-tint the played waveform to your brand — the unplayed waveform auto-derives as a lighter shade of it.
        </p>
      </div>

      <div className="divide-y divide-gray-100">
        {/* Player Design */}
        <div className="grid grid-cols-12 gap-6 px-6 py-5 items-center">
          <div className="col-span-4">
            <label className="text-sm font-medium text-gray-900">
              Player Design <span className="text-red-500">*</span>
            </label>
            <p className="text-xs text-gray-500 mt-0.5">
              Visual style for the player
            </p>
          </div>
          <div className="col-span-8">
            <Select
              value={formData.playerDesign}
              onValueChange={handlePlayerDesignChange}
              disabled={readOnly || loading}
            >
              <SelectTrigger className="cursor-pointer">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {loading ? (
                  <SelectItem value="loading" disabled>Loading designs...</SelectItem>
                ) : (
                  designs.map((design) => {
                    const isSelected = design.slug === formData.playerDesign;
                    return (
                      <SelectItem
                        key={design.slug}
                        value={design.slug}
                        className={`cursor-pointer ${
                          isSelected
                            ? "bg-blue-50 font-semibold text-blue-900 data-[highlighted]:bg-blue-100"
                            : ""
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          {design.name}
                          {design.slug === "acoustic_player" && (
                            <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded font-medium ml-2">
                              Recommended
                            </span>
                          )}
                          {isSelected && (
                            <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded font-medium ml-2">
                              Currently selected
                            </span>
                          )}
                        </span>
                      </SelectItem>
                    );
                  })
                )}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Player Color */}
        <div className="grid grid-cols-12 gap-6 px-6 py-5 items-center">
          <div className="col-span-4">
            <label htmlFor="playerColour" className="text-sm font-medium text-gray-900">
              Player Color <span className="text-red-500">*</span>
            </label>
            <p className="text-xs text-gray-500 mt-0.5">
              Primary accent color
            </p>
          </div>
          <div className="col-span-8">
            <div className="flex gap-3 items-center">
              <Input
                id="playerColour"
                name="playerColour"
                type="color"
                value={formData.playerColour}
                onChange={onInputChange}
                className="w-16 h-10 p-1 cursor-pointer"
                disabled={readOnly}
              />
              <Input
                type="text"
                value={formData.playerColour}
                onChange={onInputChange}
                name="playerColour"
                className="flex-1"
                disabled={readOnly}
              />
            </div>
          </div>
        </div>

        {/* Player Label — kept in basic set (customers change this often) */}
        <div className="grid grid-cols-12 gap-6 px-6 py-5 items-center">
          <div className="col-span-4">
            <label htmlFor="playerLabelName" className="text-sm font-medium text-gray-900">
              Player Label <span className="text-red-500">*</span>
            </label>
            <p className="text-xs text-gray-500 mt-0.5">
              Display text on player
            </p>
          </div>
          <div className="col-span-8">
            <Input
              id="playerLabelName"
              name="playerLabelName"
              type="text"
              value={formData.playerLabelName}
              onChange={onInputChange}
              placeholder="Label Name"
              disabled={readOnly}
            />
          </div>
        </div>

        {/* --- Visibility switches (basic) --- */}
        {/* Attribution opt-in */}
        <div className="grid grid-cols-12 gap-6 px-6 py-5 items-start">
          <div className="col-span-4">
            <label className="text-sm font-medium text-gray-900">
              Show "Powered by Instaread"
            </label>
            <p className="text-xs text-gray-500 mt-0.5">
              Off by default. Turn this on if you want to display the Instaread credit on your published articles.
            </p>
          </div>
          <div className="col-span-8 space-y-3">
            <div className="flex items-center space-x-3">
              <Switch
                id="showAttribution"
                checked={!!formData.showAttribution}
                onCheckedChange={(checked) => {
                  onInputChange({
                    target: { name: "showAttribution", type: "checkbox", checked },
                  } as any);
                }}
                disabled={readOnly}
              />
              <label htmlFor="showAttribution" className="text-sm text-gray-700 cursor-pointer">
                Display "Powered by Instaread" on the player (opt-in)
              </label>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-6 px-6 py-5 items-start">
          <div className="col-span-4">
            <label className="text-sm font-medium text-gray-900">
              Show audio player on posts
            </label>
            <p className="text-xs text-gray-500 mt-0.5">
              On by default and automatically enabled once Instaread approves your site. Turn off any time to temporarily hide the player without uninstalling the plugin.
            </p>
          </div>
          <div className="col-span-8 space-y-3">
            <div className="flex items-center space-x-3">
              <Switch
                id="showAudioComingSoon"
                checked={!!formData.showAudioComingSoon}
                onCheckedChange={(checked) => {
                  onInputChange({
                    target: { name: "showAudioComingSoon", type: "checkbox", checked },
                  } as any);
                }}
                disabled={readOnly}
              />
              <label htmlFor="showAudioComingSoon" className="text-sm text-gray-700 cursor-pointer">
                Show audio player on posts
              </label>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-6 px-6 py-5 items-start">
          <div className="col-span-4">
            <label className="text-sm font-medium text-gray-900">
              Show floating player
            </label>
            <p className="text-xs text-gray-500 mt-0.5">
              On by default. Displays a floating audio player while readers scroll through the article.
            </p>
          </div>
          <div className="col-span-8 space-y-3">
            <div className="flex items-center space-x-3">
              <Switch
                id="showFloatingPlayer"
                checked={!!formData.showFloatingPlayer}
                onCheckedChange={(checked) => {
                  onInputChange({
                    target: { name: "showFloatingPlayer", type: "checkbox", checked },
                  } as any);
                }}
                disabled={readOnly}
              />
              <label htmlFor="showFloatingPlayer" className="text-sm text-gray-700 cursor-pointer">
                Show a floating mini-player that stays visible as readers scroll.
              </label>
            </div>
          </div>
        </div>

        {/* --- Advanced settings expander ---
            Text-link style, not a config row. Everything below (color,
            waveform, ads, disclaimer) collapses under this so new admins
            aren't overwhelmed. Chevron flips based on state. */}
        <div className="px-6 py-4 bg-gray-50/60 border-t border-b border-gray-100">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            disabled={readOnly}
            className="flex items-center gap-2 text-sm font-medium text-gray-700 hover:text-gray-900 focus:outline-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span
              className={`inline-block transition-transform duration-150 ${showAdvanced ? "rotate-90" : ""}`}
              aria-hidden="true"
            >
              ▸
            </span>
            {showAdvanced ? "Hide advanced settings" : "Show advanced settings"}
            <span className="text-xs text-gray-500 font-normal">
              (color, waveform, ads, disclaimer)
            </span>
          </button>
        </div>

        {showAdvanced && <>

        {/* Play button hover color (rollover) - all designs */}
        <div className="grid grid-cols-12 gap-6 px-6 py-5 items-start">
          <div className="col-span-4">
            <label htmlFor="playButtonHoverColor" className="text-sm font-medium text-gray-900">
              Play button hover color (rollover)
            </label>
            <p className="text-xs text-gray-500 mt-0.5">
              Color of the play icon when the user hovers over it. Applies to all player designs (Compact, Acoustic, Compact Acoustic).
            </p>
          </div>
          <div className="col-span-8 space-y-3">
            <div className="flex items-center space-x-3">
              <Switch
                id="playButtonHoverColorEnabled"
                checked={formData.playButtonHoverColorEnabled}
                onCheckedChange={(checked) => {
                  onInputChange({
                    target: { name: "playButtonHoverColorEnabled", type: "checkbox", checked },
                  } as any);
                }}
                disabled={readOnly}
              />
              <label htmlFor="playButtonHoverColorEnabled" className="text-sm text-gray-700 cursor-pointer">
                Enable custom rollover effect
              </label>
            </div>

            {formData.playButtonHoverColorEnabled && (
              <div className="flex gap-3 items-center pt-2">
                <Input
                  id="playButtonHoverColor"
                  name="playButtonHoverColor"
                  type="color"
                  value={formData.playButtonHoverColor || "#000000"}
                  onChange={onInputChange}
                  className="w-16 h-10 p-1 cursor-pointer"
                  disabled={readOnly}
                />
                <Input
                  type="text"
                  value={formData.playButtonHoverColor || "#000000"}
                  onChange={onInputChange}
                  name="playButtonHoverColor"
                  className="flex-1"
                  disabled={readOnly}
                />
              </div>
            )}
          </div>
        </div>

        {/* Player Background Color */}
        <div className="grid grid-cols-12 gap-6 px-6 py-5 items-center">
          <div className="col-span-4">
            <label htmlFor="playerBackgroundColor" className="text-sm font-medium text-gray-900">
              Player Background Color
            </label>
            <p className="text-xs text-gray-500 mt-0.5">
              Match your website background color
            </p>
          </div>
          <div className="col-span-8">
            <div className="flex gap-3 items-center">
              <Input
                id="playerBackgroundColor"
                name="playerBackgroundColor"
                type="color"
                value={formData.playerBackgroundColor ?? "#FFFFFF"}
                onChange={onInputChange}
                className="w-16 h-10 p-1 cursor-pointer"
                disabled={readOnly}
              />
              <Input
                type="text"
                value={formData.playerBackgroundColor ?? "#FFFFFF"}
                onChange={onInputChange}
                name="playerBackgroundColor"
                className="flex-1"
                disabled={readOnly}
              />
            </div>
          </div>
        </div>

        {/* Player label color ("Listen to this article") */}
        <div className="grid grid-cols-12 gap-6 px-6 py-5 items-center">
          <div className="col-span-4">
            <label htmlFor="playerLabelColor" className="text-sm font-medium text-gray-900">
              Player label color
            </label>
            <p className="text-xs text-gray-500 mt-0.5">
              Color for &quot;Listen to this article&quot; text
            </p>
          </div>
          <div className="col-span-8">
            <div className="flex gap-3 items-center">
              <Input
                id="playerLabelColor"
                name="playerLabelColor"
                type="color"
                value={formData.playerLabelColor ?? "#000000"}
                onChange={onInputChange}
                className="w-16 h-10 p-1 cursor-pointer"
                disabled={readOnly}
              />
              <Input
                type="text"
                value={formData.playerLabelColor ?? "#000000"}
                onChange={onInputChange}
                name="playerLabelColor"
                className="flex-1"
                disabled={readOnly}
              />
            </div>
          </div>
        </div>

        {/* Advertisement Text - Hide for Compact Player */}
        {formData.playerDesign !== "compact_player" && (
          <div className="grid grid-cols-12 gap-6 px-6 py-5 items-center">
            <div className="col-span-4">
              <label htmlFor="advertisementText" className="text-sm font-medium text-gray-900">
                Advertisement text
              </label>
              <p className="text-xs text-gray-500 mt-0.5">
                Custom text for the advertisement area
              </p>
            </div>
            <div className="col-span-8">
              <Input
                id="advertisementText"
                name="advertisementText"
                type="text"
                value={formData.advertisementText ?? ""}
                onChange={onInputChange}
                placeholder="Sponsored By"
                disabled={readOnly}
              />
            </div>
          </div>
        )}

        {/* Advertisement text color - Hide for Compact Player */}
        {formData.playerDesign !== "compact_player" && (
          <div className="grid grid-cols-12 gap-6 px-6 py-5 items-center">
            <div className="col-span-4">
              <label htmlFor="advertisementTextColor" className="text-sm font-medium text-gray-900">
                Advertisement text color
              </label>
              <p className="text-xs text-gray-500 mt-0.5">
                Color for &quot;Sponsored By&quot; and ad text
              </p>
            </div>
            <div className="col-span-8">
              <div className="flex gap-3 items-center">
                <Input
                  id="advertisementTextColor"
                  name="advertisementTextColor"
                  type="color"
                  value={formData.advertisementTextColor ?? "#000000"}
                  onChange={onInputChange}
                  className="w-16 h-10 p-1 cursor-pointer"
                  disabled={readOnly}
                />
                <Input
                  type="text"
                  value={formData.advertisementTextColor ?? "#000000"}
                  onChange={onInputChange}
                  name="advertisementTextColor"
                  className="flex-1"
                  disabled={readOnly}
                />
              </div>
            </div>
          </div>
        )}

        {/* Waveform colors: shown for every design that renders WaveformBars.
            2026-07-28: compact_player is now the waveform-based V2 layout,
            so it also consumes these colors alongside acoustic and
            compact-acoustic. */}
        {(formData.playerDesign === "acoustic_player" || formData.playerDesign === "compact_acoustic_player" || formData.playerDesign === "compact_player") && (
          <>
            {/* Initial waveform color (shown when user sees the player for the first time) */}
            <div className="grid grid-cols-12 gap-6 px-6 py-5 items-center">
              <div className="col-span-4">
                <label htmlFor="waveformPlayedColor" className="text-sm font-medium text-gray-900">
                  Initial waveform color
                </label>
                <p className="text-xs text-gray-500 mt-0.5">
                  Color of the waveform when the user sees it for the first time (before playback). Once the user clicks play, the played portion continues to use this color and the unplayed portion switches to the unplayed color below. Auto-derived from your Player Color — change it here if you want a different color.
                </p>
              </div>
              <div className="col-span-8">
                <div className="flex gap-3 items-center">
                  <Input
                    id="waveformPlayedColor"
                    name="waveformPlayedColor"
                    type="color"
                    value={formData.waveformPlayedColor ?? PLAYER_WAVEFORM_PLAYED_DEFAULT}
                    onChange={onInputChange}
                    className="w-16 h-10 p-1 cursor-pointer"
                    disabled={readOnly}
                  />
                  <Input
                    type="text"
                    value={formData.waveformPlayedColor ?? PLAYER_WAVEFORM_PLAYED_DEFAULT}
                    onChange={onInputChange}
                    name="waveformPlayedColor"
                    className="flex-1"
                    disabled={readOnly}
                  />
                </div>
              </div>
            </div>

            {/* Unplayed (unfinished) waveform color */}
            <div className="grid grid-cols-12 gap-6 px-6 py-5 items-center">
              <div className="col-span-4">
                <label htmlFor="waveformUnplayedColor" className="text-sm font-medium text-gray-900">
                  Unplayed waveform color
                </label>
                <p className="text-xs text-gray-500 mt-0.5">
                  Color for the portion that has not been played yet. Auto-derived as a lighter shade of your Player Color — change it here to override.
                </p>
              </div>
              <div className="col-span-8">
                <div className="flex gap-3 items-center">
                  <Input
                    id="waveformUnplayedColor"
                    name="waveformUnplayedColor"
                    type="color"
                    value={formData.waveformUnplayedColor ?? PLAYER_WAVEFORM_UNPLAYED_DEFAULT}
                    onChange={onInputChange}
                    className="w-16 h-10 p-1 cursor-pointer"
                    disabled={readOnly}
                  />
                  <Input
                    type="text"
                    value={formData.waveformUnplayedColor ?? PLAYER_WAVEFORM_UNPLAYED_DEFAULT}
                    onChange={onInputChange}
                    name="waveformUnplayedColor"
                    className="flex-1"
                    disabled={readOnly}
                  />
                </div>
              </div>
            </div>
          </>
        )}

        {/* Timestamps color */}
        <div className="grid grid-cols-12 gap-6 px-6 py-5 items-center">
          <div className="col-span-4">
            <label htmlFor="timestampsColor" className="text-sm font-medium text-gray-900">
              Timestamps color
            </label>
            <p className="text-xs text-gray-500 mt-0.5">
              Color for time display (e.g. 00:02 / 00:42)
            </p>
          </div>
          <div className="col-span-8">
            <div className="flex gap-3 items-center">
              <Input
                id="timestampsColor"
                name="timestampsColor"
                type="color"
                value={formData.timestampsColor ?? "#000000"}
                onChange={onInputChange}
                className="w-16 h-10 p-1 cursor-pointer"
                disabled={readOnly}
              />
              <Input
                type="text"
                value={formData.timestampsColor ?? "#000000"}
                onChange={onInputChange}
                name="timestampsColor"
                className="flex-1"
                disabled={readOnly}
              />
            </div>
          </div>
        </div>

        {/* Ads */}
        <div className="grid grid-cols-12 gap-6 px-6 py-5 items-start">
          <div className="col-span-4">
            <label className="text-sm font-medium text-gray-900">
              Advertisements
            </label>
            <p className="text-xs text-gray-500 mt-0.5">
              Enable ad features
            </p>
          </div>
          <div className="col-span-8 space-y-3">
            <div className="flex items-start space-x-3">
              <Checkbox
                id="displayAds"
                // When an ad-free design is selected we force this OFF
                // and lock it. The design literally has no ad slot to
                // render into, so a checked value here would be a lie.
                checked={isAdFreeDesign ? false : formData.displayAds}
                onCheckedChange={(checked) => {
                  if (isAdFreeDesign) return; // hard-locked while ad-free design is active
                  onInputChange({
                    target: { name: "displayAds", type: "checkbox", checked },
                  } as any);
                }}
                disabled={true}
                className="mt-0.5"
              />
              <div className="flex flex-col">
                <label htmlFor="displayAds" className="text-sm text-gray-500 cursor-not-allowed">
                  Display visual ads
                </label>
                <p className="text-xs text-gray-400 mt-0.5">
                  {isAdFreeDesign ? (
                    <>
                      Not available on the selected ad-free design.
                      Pick a design without <em>(Ad-Free)</em> in the name
                      to enable visual ads.
                    </>
                  ) : (
                    <>
                      To disable display ads, please <Link to="/contact" className="text-[#484444] hover:underline">contact us</Link>.
                    </>
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-start space-x-3">
              <Checkbox
                id="voiceAds"
                checked={formData.voiceAds}
                onCheckedChange={(checked) => {
                  onInputChange({
                    target: { name: "voiceAds", type: "checkbox", checked },
                  } as any);
                }}
                disabled={readOnly}
                className="mt-0.5 cursor-pointer"
              />
              <div className="flex flex-col">
                <label htmlFor="voiceAds" className="text-sm text-gray-700 cursor-pointer">
                  In-stream audio ads
                </label>
                {isAdFreeDesign && (
                  <p className="text-xs text-gray-500 mt-0.5">
                    The selected ad-free design hides visual ads only —
                    you can still monetize the audio stream with an
                    in-stream pre-roll. Uncheck here to make the player
                    fully ad-free (audio and visual).
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Disclaimer */}
        <div className="grid grid-cols-12 gap-6 px-6 py-5 items-start">
          <div className="col-span-4">
            <label className="text-sm font-medium text-gray-900">
              Disclaimer
            </label>
            <p className="text-xs text-gray-500 mt-0.5">
              Add disclaimer text below player
            </p>
          </div>
          <div className="col-span-8 space-y-3">
            <div className="flex items-center space-x-3">
              <Switch
                id="disclaimerEnabled"
                checked={formData.disclaimerEnabled}
                onCheckedChange={(checked) => {
                  onInputChange({
                    target: { name: "disclaimerEnabled", type: "checkbox", checked },
                  } as any);
                }}
                disabled={readOnly}
              />
              <label htmlFor="disclaimerEnabled" className="text-sm text-gray-700 cursor-pointer">
                Disclaimer
              </label>
            </div>
            {formData.disclaimerEnabled && (
              <div className="pt-2 space-y-3">
                <Input
                  id="disclaimerText"
                  name="disclaimerText"
                  type="text"
                  value={formData.disclaimerText}
                  onChange={onInputChange}
                  placeholder="Enter disclaimer text to display below the player"
                  className="w-full"
                  disabled={readOnly}
                  maxLength={100}
                />

                <div className="flex flex-col space-y-2 pt-2 border-t border-gray-100 mt-2">
                  <label htmlFor="disclaimerTextColor" className="text-xs font-medium text-gray-700">
                    Disclaimer text color
                  </label>
                  <div className="flex gap-3 items-center">
                    <Input
                      id="disclaimerTextColor"
                      name="disclaimerTextColor"
                      type="color"
                      value={formData.disclaimerTextColor ?? "#6B7280"}
                      onChange={onInputChange}
                      className="w-16 h-10 p-1 cursor-pointer"
                      disabled={readOnly}
                    />
                    <Input
                      type="text"
                      value={formData.disclaimerTextColor ?? "#6B7280"}
                      onChange={onInputChange}
                      name="disclaimerTextColor"
                      className="flex-1"
                      disabled={readOnly}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        </>}

        {/* Preview */}
        <div className="px-6 py-6 bg-gray-50">
          <h3 className="text-xs font-semibold text-gray-900 mb-4">Preview</h3>
          <div className="space-y-4">
            <div>
              {/* <p className="text-xs font-medium text-gray-600 mb-2">Desktop</p> */}
              <PlayerPreview
                playerUrl={playerUrl}
                variant="desktop"
                disclaimerText={formData.disclaimerEnabled ? formData.disclaimerText : undefined}
                disclaimerTextColor={formData.disclaimerEnabled ? formData.disclaimerTextColor : undefined}
                showAttribution={!!formData.showAttribution}
                playerDesign={formData.playerDesign}
                playerLabel={formData.playerLabelName}
                playerBackgroundColor={formData.playerBackgroundColor ?? "#FFFFFF"}
                playerColour={formData.playerColour}
                playerLabelColor={formData.playerLabelColor}
                waveformPlayedColor={formData.waveformPlayedColor}
                waveformUnplayedColor={formData.waveformUnplayedColor}
                advertisementText={formData.advertisementText}
                advertisementTextColor={formData.advertisementTextColor}
                timestampsColor={formData.timestampsColor}
                appearance={formData.appearance}
                playButtonHoverColor={formData.playButtonHoverColor}
                playButtonHoverColorEnabled={formData.playButtonHoverColorEnabled}
              />
            </div>
            <div>
              {/* <p className="text-xs font-medium text-gray-600 mb-2">Mobile</p> */}
              <PlayerPreview
                playerUrl={playerUrl}
                variant="mobile"
                disclaimerText={formData.disclaimerEnabled ? formData.disclaimerText : undefined}
                disclaimerTextColor={formData.disclaimerEnabled ? formData.disclaimerTextColor : undefined}
                showAttribution={!!formData.showAttribution}
                playerDesign={formData.playerDesign}
                playerLabel={formData.playerLabelName}
                playerBackgroundColor={formData.playerBackgroundColor ?? "#FFFFFF"}
                playerColour={formData.playerColour}
                playerLabelColor={formData.playerLabelColor}
                waveformPlayedColor={formData.waveformPlayedColor}
                waveformUnplayedColor={formData.waveformUnplayedColor}
                advertisementText={formData.advertisementText}
                advertisementTextColor={formData.advertisementTextColor}
                timestampsColor={formData.timestampsColor}
                appearance={formData.appearance}
                playButtonHoverColor={formData.playButtonHoverColor}
                playButtonHoverColorEnabled={formData.playButtonHoverColorEnabled}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
