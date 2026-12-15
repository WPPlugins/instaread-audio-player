import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import Stepper from "../components/Stepper";
import WebsiteInfo from "../components/WebsiteInfo";
import AudioSelection from "../components/AudioSelection";
import PlayerConfiguration from "../components/PlayerConfiguration";
import PlayerPosition from "../components/PlayerPosition";
import ManagePosts from "../components/ManagePosts";
import Footer from "../components/Footer";
import { useAudioPlayer } from "../hooks/useAudioPlayer";
import { usePlayerUrl } from "../hooks/usePlayerUrl";
import { useVoices } from "../hooks/useVoices";
import { Voice } from "../api/voices";
import { FormData } from "../types";
import { Button } from "@/components/ui/button";
import Toast from "@/components/Toast";
import TermsModal from "@/components/TermsModal";
import {
  WORDPRESS_EXTERNAL_API_URL,
  KOKORO_PROVIDER_ID,
  PLAYER_COLOR_DEFAULT,
  PLAYER_WAVEFORM_PLAYED_DEFAULT,
  PLAYER_WAVEFORM_UNPLAYED_DEFAULT,
} from "@/constants";
import { extractDomain } from "@/utils/wordpress";
import { buildFontSizePayload } from "@/utils/fontSizes";
import { suggestWaveformTint } from "@/utils/color";

export default function Register() {
  const navigate = useNavigate();
  const [currentStep] = useState<number>(2); // Always step 2 (Configure) on this page
  const [hoveredVoice, setHoveredVoice] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<{
    websiteName?: string;
    websiteUrl?: string;
    emailAddress?: string;
    voices?: string;
  }>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isTermsModalOpen, setIsTermsModalOpen] = useState(false);

  const [formData, setFormData] = useState<FormData>({
    websiteName: "",
    websiteUrl: "",
    emailAddress: "",
    voices: [],  // Flat array of selected voices
    playerDesign: "acoustic_player",
    appearance: "Light",
    playerTheme: "Classic",
    // Player Color default sourced from constants.ts. Fresh installs
    // render with a deep navy blue — customer picks their own brand
    // color, everything downstream tints from there. To change the
    // default globally, edit PLAYER_COLOR_DEFAULT in constants.ts.
    playerColour: PLAYER_COLOR_DEFAULT,
    playButtonHoverColorEnabled: false,
    playButtonHoverColor: "#000000",
    playerBackgroundColor: "#FFFFFF",
    playerLabelColor: "#000000",
    advertisementText: "",
    advertisementTextColor: "#000000",
    // Waveform seed defaults sourced from constants.ts (two-tone look —
    // played matches PLAYER_COLOR_DEFAULT; unplayed is its 50%
    // white-blend tint via suggestWaveformTint). Auto-derive keeps
    // the played bar tracking playerColour and re-tints unplayed as
    // a lighter shade whenever the customer picks a new brand color
    // — until the user manually edits either wave.
    waveformPlayedColor: PLAYER_WAVEFORM_PLAYED_DEFAULT,
    waveformUnplayedColor: PLAYER_WAVEFORM_UNPLAYED_DEFAULT,
    waveformAutoDerived: true,
    timestampsColor: "#000000",
    displayAds: true,
    voiceAds: true,
    playerLabelName: "Listen to this article",
    disclaimerEnabled: false,
    disclaimerText: "",
    disclaimerTextColor: "#6B7280",
    showAttribution: false,
    showAudioComingSoon: true,
    showFloatingPlayer: true,
    playerPosition: {
      useDefault: true,
    },
    managePosts: {
      option: "enable_all",
    },
    // Per-post-type enable map. Defaults to `{post: true}` so the initial
    // "Connect to Instaread" POST carries the same semantics as the
    // pre-2026-08-21 hardcoded post-only behavior. Admin ticks additional
    // types (page + CPTs) via the new checkbox row in ManagePosts.tsx.
    enabledPostTypes: { post: true } as Record<string, boolean>,
    pluginStatus: "activated",
  });

  const {
    playingVoice,
    isLoadingVoice,
    currentTime,
    duration,
    isPlaying,
    handleLoadVoice,
    handleTogglePlayPause,
    handleSeek,
    formatTime,
  } = useAudioPlayer();

  // --- PERSISTENCE: Load from localStorage on mount ---
  useEffect(() => {
    const saved = localStorage.getItem("instaread_register_draft");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        // Migration: drafts saved by 1.0.5 and earlier don't have showFloatingPlayer.
        // Treat missing key as the documented default (true) so existing installs
        // get the correct "On by default" toggle state after upgrading to 1.0.6+.
        if (parsed.showFloatingPlayer === undefined) {
          parsed.showFloatingPlayer = true;
        }
        // Migration: drafts saved before the waveform-auto-derive feature
        // don't carry the flag. In Register (CREATE flow) we WANT auto-derive
        // ON by default so picking a primary color tints the waveform —
        // otherwise the seeded initial value gets overwritten by a flag-less
        // draft and primary-color changes silently do nothing.
        if (parsed.waveformAutoDerived === undefined) {
          parsed.waveformAutoDerived = true;
        }
        // Migration: ad-free designs are granted by Instaread, never
        // chosen during enrollment (see
        // engineering-docs/features/ad-free-designs-gated-2026-09-18.md).
        // A draft can still carry one — the draft lives in the browser's
        // localStorage, so anyone who had an ad-free design selected on
        // this browser before (a re-install, a different test site, an
        // earlier plugin version that let customers pick it) would have
        // it silently restored and auto-selected on a fresh enrollment.
        // Force such drafts back to the recommended default.
        // Same for custom_* designs (unlocked per partner by Instaread).
        if (
          typeof parsed.playerDesign === "string" &&
          (parsed.playerDesign.endsWith("_ad_free") ||
            parsed.playerDesign.startsWith("custom_"))
        ) {
          parsed.playerDesign = "acoustic_player";
        }
        console.log("Restoring draft from localStorage", parsed);
        setFormData(parsed);
      } catch (e) {
        console.error("Failed to parse saved draft", e);
      }
    }
  }, []);

  // --- PERSISTENCE: Save to localStorage on change ---
  useEffect(() => {
    // Check for error parameters in the main window URL
    const urlParams = new URLSearchParams(window.location.search);
    const error = urlParams.get('ir_error');

    if (error === 'session_expired') {
      setToastMessage('Your Instaread account connection has expired or was removed. Please re-configure your settings or contact our team if you have any doubts.');
      // Clean up the URL while preserving the hash and other params
      const url = new URL(window.location.href);
      url.searchParams.delete('ir_error');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }

    // Only save if it's not the initial empty state
    if (formData.websiteName || formData.emailAddress || (formData.voices && formData.voices.length > 0)) {
      localStorage.setItem("instaread_register_draft", JSON.stringify(formData));
    }
  }, [formData]);

  const { voices, maleVoices, femaleVoices, loading } = useVoices();
  const playerUrl = usePlayerUrl(formData, voices);

  // Set default US voices once they are loaded
  useEffect(() => {
    if (!loading && maleVoices.length > 0 && femaleVoices.length > 0) {
      // Only set defaults if state is currently empty
      if (formData.voices && formData.voices.length === 0) {
        const defaultVoices: any[] = [];

        // Helper to check if accent is American
        const isAmerican = (accent: string | undefined) => {
          const normalized = (accent || '').toLowerCase();
          return ['american', 'us', 'en-us', 'united states'].includes(normalized);
        };

        // ⭐ Auto-select KOKORO ONLY for a brand-new partner.
        //
        // VoxCPM voices stay visible in the picker below and the customer can
        // add them by hand — we just don't make that choice for them. Vox is a
        // cloned-voice engine with known trouble on long narration, so it is an
        // opt-in, not a default that 20 unselected-by-anyone voices quietly
        // inherit.
        //
        // ⚠️ `category === 'standard'` does NOT exclude Vox: mapTierToCategory()
        // is a catch-all that returns 'standard' for every tier it doesn't
        // recognise, and Vox's tier is 'Clone'. That is exactly how 9 clone
        // voices ended up pre-selected alongside the 11 Kokoro ones. Filter on
        // the provider id — see KOKORO_PROVIDER_ID.
        const isKokoro = (v: Voice) => v.providerId === KOKORO_PROVIDER_ID;

        const matchingMaleVoices = maleVoices.filter((v: Voice) => isAmerican(v.accent) && v.isActive && v.category === 'standard' && isKokoro(v));
        const matchingFemaleVoices = femaleVoices.filter((v: Voice) => isAmerican(v.accent) && v.isActive && v.category === 'standard' && isKokoro(v));

        matchingMaleVoices.forEach(v => {
          defaultVoices.push({ id: v.id, name: v.name, gender: 'male' as const, accent: 'american' as const, providerId: v.providerId });
        });

        matchingFemaleVoices.forEach(v => {
          defaultVoices.push({ id: v.id, name: v.name, gender: 'female' as const, accent: 'american' as const, providerId: v.providerId });
        });

        if (defaultVoices.length > 0) {
          setFormData(prev => ({ ...prev, voices: defaultVoices }));
        }
      }
    }
  }, [loading, maleVoices, femaleVoices, formData.voices]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    // Checkbox handling needs type assertion or checking the specific property
    const checked = (e.target as HTMLInputElement).checked;

    // Functional setState is critical here: callers (e.g.
    // PlayerConfiguration.handlePlayerDesignChange) may fire multiple
    // handleChange invocations in the same tick — toggling voiceAds and
    // displayAds right after a design switch. If we set state from a
    // closed-over `formData` spread, each call overwrites the previous
    // one (design change gets clobbered by the ad-flag flips). Applying
    // the delta (name → derived value) onto the previous state via the
    // updater form makes them chain correctly.
    setFormData((prev: any) => {
      const merged: any = {
        ...prev,
        [name]: type === "checkbox" ? checked : value,
      };
      // Re-run the same auto-derive rules against the FRESH prev so the
      // computed side-effects (waveform tint, disclaimer text, autoderived
      // flag) don't get lost when this update chains with sibling ones.
      if (name === "playerColour" && typeof value === "string") {
        const stillAuto = prev.waveformAutoDerived !== false;
        if (stillAuto) {
          const tint = suggestWaveformTint(value);
          merged.waveformPlayedColor = value;
          if (tint) merged.waveformUnplayedColor = tint;
          merged.waveformAutoDerived = true;
        }
      }
      if (name === "waveformPlayedColor" || name === "waveformUnplayedColor") {
        merged.waveformAutoDerived = false;
      }
      if ((name === 'disclaimerEnabled' && checked) || (name === 'websiteName' && merged.disclaimerEnabled)) {
        const siteNameStr = merged.websiteName && merged.websiteName.trim() !== "" ? merged.websiteName : "This website";
        const defaultText = `${siteNameStr} offers audio versions of articles using Instaread. Some words may be mispronounced.`;
        if (name === 'disclaimerEnabled' && checked && (!merged.disclaimerText || merged.disclaimerText.trim() === "")) {
          merged.disclaimerText = defaultText;
        } else if (name === 'websiteName' && merged.disclaimerText) {
          const isDefaultish = merged.disclaimerText.includes("offers audio versions of articles using Instaread. Some words may be mispronounced.");
          if (isDefaultish) {
            merged.disclaimerText = defaultText;
          }
        }
      }
      return merged;
    });

    // Clear error for this field when user types
    if (validationErrors[name as keyof typeof validationErrors]) {
      setValidationErrors({ ...validationErrors, [name]: undefined });
    }
  };
  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    const newErrors = { ...validationErrors };

    // Smart URL Handling: Auto-prepend https:// if missing for better UX
    if (name === "websiteUrl" && value && value.trim() !== "") {
      let fixedUrl = value.trim();
      // If it looks like a domain but missing protocol, add https://
      if (!/^https?:\/\//i.test(fixedUrl) && /^[^\s$.?#].[^\s]*$/i.test(fixedUrl)) {
        fixedUrl = "https://" + fixedUrl;
        // Update the input value immediately (state update)
        setFormData(prev => ({ ...prev, websiteUrl: fixedUrl }));

        // Validate the FIXED url
        if (!/^https?:\/\/[^\s$.?#].[^\s]*$/i.test(fixedUrl)) {
          newErrors.websiteUrl = "Please enter a valid URL (e.g. example.com)";
        } else {
          newErrors.websiteUrl = undefined;
        }
      } else {
        // Standard validation
        if (!/^https?:\/\/[^\s$.?#].[^\s]*$/i.test(fixedUrl)) {
          newErrors.websiteUrl = "Please enter a valid URL starting with http:// or https://";
        } else {
          newErrors.websiteUrl = undefined;
        }
      }
    } else if (name === "websiteUrl") {
      if (!value || value.trim() === "") {
        newErrors.websiteUrl = "Website URL is required";
      }
    }

    // Validate only the field that was blurred (others)
    if (name === "websiteName") {
      if (!value || value.trim() === "") {
        newErrors.websiteName = "Website name is required";
      } else {
        newErrors.websiteName = undefined;
      }
    }

    if (name === "emailAddress") {
      if (!value || value.trim() === "") {
        newErrors.emailAddress = "Email address is required";
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        newErrors.emailAddress = "Please enter a valid email address";
      } else {
        newErrors.emailAddress = undefined;
      }
    }

    // Clean up undefined keys
    Object.keys(newErrors).forEach(key => {
      if (newErrors[key as keyof typeof newErrors] === undefined) {
        delete newErrors[key as keyof typeof newErrors];
      }
    });

    setValidationErrors(newErrors);
  };

  const [isSaving, setIsSaving] = useState(false);

  // Validation function
  const validateForm = (): { isValid: boolean; errors: typeof validationErrors } => {
    const errors: typeof validationErrors = {};

    // Website name validation
    if (!formData.websiteName || formData.websiteName.trim() === "") {
      errors.websiteName = "Website name is required";
    }

    // Website URL validation
    if (!formData.websiteUrl || formData.websiteUrl.trim() === "") {
      errors.websiteUrl = "Website URL is required";
    } else {
      // Allow implicit protocol for validation (we fix it on submit/blur)
      // OR better: enforce protocol check but rely on the fact that handleBlur fixes it?
      // User said: "if user enters without protocols we should add that https from our end... if user sends the form... we dont need to add that"
      // This implies we SHOULD accept "google.com" as valid input and fix it on the fly.

      const val = formData.websiteUrl.trim();
      // Regex that allows optional protocol: ^(https?:\/\/)?...
      if (!/^(https?:\/\/)?([^\s$.?#].[^\s]*)$/i.test(val)) {
        errors.websiteUrl = "Please enter a valid URL (e.g. example.com)";
      }
    }

    // Email validation
    if (!formData.emailAddress || formData.emailAddress.trim() === "") {
      errors.emailAddress = "Email address is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.emailAddress)) {
      errors.emailAddress = "Please enter a valid email address";
    }

    // Voice selection validation
    if (!formData.voices || formData.voices.length === 0) {
      errors.voices = "Please select at least one voice";
    }

    return {
      isValid: Object.keys(errors).length === 0,
      errors
    };
  };

  // --- TRANSFORM PAYLOAD FOR API ---
  const transformFormDataToApiPayload = (data: FormData) => {
    // Ensure URL has protocol
    let finalUrl = data.websiteUrl || "";
    if (finalUrl && !/^https?:\/\//i.test(finalUrl)) {
      finalUrl = "https://" + finalUrl;
    }

    // Map Player Position for API
    const injectionRules = [{
      target_selector: data.playerPosition?.customElement || '.entry-content',
      insert_position: data.playerPosition?.position === 'below' ? 'after_element' :
        (data.playerPosition?.position === 'inside' ? 'inside_first_child' : 'before_element'),
      exclude_slugs: []
    }];

    const voicesPayload = (data.voices || []).map(v => ({
      id: v.id,
      providerId: v.providerId || 1
    }));

    return {
      publication: extractDomain(finalUrl), // extractDomain handles full URLs well
      websiteName: data.websiteName,
      websiteUrl: finalUrl, // Use the fixed URL
      email: data.emailAddress,
      color: data.playerColour,
      voiceAds: String(data.voiceAds),
      displayAds: data.displayAds,
      playerBackgroundColor: data.playerBackgroundColor ?? "#FFFFFF",
      playerType: data.playerDesign,
      playerLabel: data.playerLabelName,
      disclaimerEnabled: data.disclaimerEnabled, // camelCase
      ...(data.disclaimerEnabled && {
        disclaimerText: data.disclaimerText,
        disclaimerTextColor: data.disclaimerTextColor ?? "#6B7280"
      }), // Only include if enabled
      showAttribution: !!data.showAttribution,
      showAudioComingSoon: !!data.showAudioComingSoon,
      showFloatingPlayer: !!data.showFloatingPlayer,
      appearance: data.appearance,
      playerTheme: data.playerTheme,
      voices: voicesPayload,
      rolloverEffect: data.playButtonHoverColorEnabled ? data.playButtonHoverColor : 'false',
      initialWaveformColor: data.waveformPlayedColor,
      unplayedWaveformColor: data.waveformUnplayedColor,
      playerLabelColor: data.playerLabelColor,
      timestampsColor: data.timestampsColor,
      advertisementText: data.advertisementText,
      advertisementTextColor: data.advertisementTextColor,
      // Label / Sponsored By font sizes — only the ones the customer set.
      ...buildFontSizePayload(data),
      useCustomPosition: !data.playerPosition?.useDefault,
      injectionRules: injectionRules,
      managePosts: data.managePosts,
      enabledPostTypes: data.enabledPostTypes || { post: true },
      isWordpress: true,
    } as any; // Cast to any to avoid strict DTO lint errors if fields are slightly mismatched
  };

  const handleSaveAndContinue = async () => {
    // Validate form
    const { isValid, errors } = validateForm();

    if (!isValid) {
      setValidationErrors(errors);
      // Show toast with all errors
      const errorMessages = [];
      if (errors.websiteName) errorMessages.push(`• ${errors.websiteName}`);
      if (errors.websiteUrl) errorMessages.push(`• ${errors.websiteUrl}`);
      if (errors.emailAddress) errorMessages.push(`• ${errors.emailAddress}`);
      if (errors.voices) errorMessages.push(`• ${errors.voices}`);

      setToastMessage(`Please fix the following errors:\n\n${errorMessages.join("\n")}`);
      return;
    }

    setIsSaving(true);

    try {
      // Get WordPress REST API nonce from global INSTAREAD_DATA
      const payload = transformFormDataToApiPayload(formData);
      console.log('[Register] Transforming for API payload:', payload);

      // --- 1. SYNC TO EXTERNAL DB ---
      console.log('[Register] Step 1: Syncing to External DB directly...', payload);
      const externalSyncResponse = await fetch(WORDPRESS_EXTERNAL_API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!externalSyncResponse.ok) {
        throw new Error(`External sync failed: ${externalSyncResponse.statusText}`);
      }

      // --- 2. SYNC TO LOCAL WORDPRESS (Mandatory) ---
      const wpData = (window as any).INSTAREAD_DATA || {};
      const isEmbedded = window.self !== window.top;

      console.log('[Register] Local Sync Check:', {
        hasData: !!(window as any).INSTAREAD_DATA,
        nonce: !!wpData.nonce,
        siteUrl: !!wpData.siteUrl,
        isEmbedded
      });

      if (wpData.nonce && wpData.siteUrl) {
        const localApiUrl = `${wpData.siteUrl}/wp-json/instaread/v1/settings`;
        const localSyncResponse = await fetch(localApiUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-WP-Nonce": wpData.nonce,
          },
          body: JSON.stringify(formData),
          credentials: "include",
        });

        console.log(`[Register] Local WP sync response: ${localSyncResponse.status}`);

        if (!localSyncResponse.ok) {
          const errorBody = await localSyncResponse.json().catch(() => ({}));
          const errorMsg = `Local Sync Failed (${localSyncResponse.status})`;
          console.error(`[Register] ${errorMsg}:`, localSyncResponse.statusText, errorBody);
          throw new Error(errorMsg);
        }
        console.log('[Register] Local WP sync succeeded');
      } else if (isEmbedded) {
        // We are in an iframe (WordPress) but missing data!
        const errorMsg = "WordPress sync data missing (missing nonce or site URL). Please refresh the page.";
        console.error(`[Register] ${errorMsg}`, wpData);
        throw new Error(errorMsg);
      } else {
        // Only log a warning in standalone dev mode
        console.warn('[Register] Skipping local WP sync (Standalone dev mode)');
      }

      console.log('[Register] External Sync Successful');

      // Save form data to sessionStorage for the Submitted page
      sessionStorage.setItem('instaread_formData', JSON.stringify(formData));

      // Show success toast
      setToastMessage("Settings saved and synced successfully!");

      // Clear localStorage draft on success
      localStorage.removeItem("instaread_register_draft");

      // Navigate after a short delay to allow user to see the toast
      setTimeout(() => {
        navigate('/submitted', { state: { formData } });
      }, 1500);

    } catch (error: any) {
      console.error('Error during registration:', error);
      setToastMessage(`Error: ${error.message || 'An unexpected error occurred'}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleVoice = (gender: "male" | "female", voice: string) => {
    // Find the voice in the available voices to get full metadata
    const voiceList = gender === "male" ? maleVoices : femaleVoices;
    const voiceObj = voiceList.find(v => v.name.toLowerCase() === voice.toLowerCase());

    console.log('[Register] handleToggleVoice:', { voice, gender, voiceObj, category: voiceObj?.category });

    // Use exact accent from API object
    const apiAccent = (voiceObj?.accent || 'American');
    const category = (voiceObj?.category || 'standard').toLowerCase();

    const voiceMetadata = {
      id: voiceObj?.id || '',
      name: voiceObj?.name || voice,
      gender: gender,
      accent: apiAccent as any,
      providerId: voiceObj?.providerId || 1,
      category: category // Store category if needed
    };

    const isSelected = (formData.voices || []).some((v: { id: string }) => v.id === voiceMetadata.id);

    // Block non-standard voices from being selected (but allow deselection)
    if (!isSelected && category !== 'standard') {
      const msg = `You cannot select ${category} voices. Please contact Instaread support to enable them.`;
      setToastMessage(msg);
      return;
    }

    setFormData({
      ...formData,
      voices: isSelected
        ? formData.voices.filter((v: { id: string }) => v.id !== voiceMetadata.id)
        : [...formData.voices, voiceMetadata],
    });

    console.log(`[Register] Toggled voice: ${voice} (${gender})`, voiceMetadata);

    // Clear voice selection error when user selects a voice
    if (validationErrors.voices) {
      setValidationErrors({ ...validationErrors, voices: undefined });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      {/* Toast Notification */}
      {toastMessage && (
        <Toast
          message={toastMessage}
          type={toastMessage.includes("successfully") ? "success" : "error"}
          onClose={() => setToastMessage(null)}
        />
      )}

      <div className="max-w-6xl mx-auto p-6 md:p-8">
        {/* Stepper */}
        <div className="mb-6">
          <Stepper currentStep={currentStep} />
        </div>

        {/* Form Sections */}
        <div className="space-y-8">
          <WebsiteInfo
            formData={formData}
            onChange={handleChange}
            errors={{
              websiteName: validationErrors.websiteName,
              websiteUrl: validationErrors.websiteUrl,
              emailAddress: validationErrors.emailAddress,
            }}
            onBlur={handleBlur}
          />

          <AudioSelection
            formData={formData}
            playingVoice={playingVoice}
            isLoadingVoice={isLoadingVoice}
            isPlaying={isPlaying}
            hoveredVoice={hoveredVoice}
            currentTime={currentTime}
            duration={duration}
            onLoadVoice={handleLoadVoice}
            onTogglePlayPause={handleTogglePlayPause}
            onRemoveVoice={handleToggleVoice}
            onHoverVoice={setHoveredVoice}
            onSeek={handleSeek}
            formatTime={formatTime}
            maleVoices={maleVoices}
            femaleVoices={femaleVoices}
            loading={loading}
            error={validationErrors.voices}
          />

          <PlayerConfiguration
            formData={formData}
            playerUrl={playerUrl}
            isEnrollment
            onPlayerDesignChange={(value) => {
              // Functional setState is required: PlayerConfiguration may
              // fire onInputChange calls immediately after this (to auto-
              // flip displayAds/voiceAds on an ad-free switch). If both
              // callbacks read the CLOSED-OVER `formData` via a spread,
              // the second call clobbers the first — the design change is
              // lost and the dropdown appears to do nothing on first click.
              setFormData((prev: any) => ({
                ...prev,
                playerDesign: value as FormData["playerDesign"],
              }));
            }}
            onInputChange={handleChange}
          />

          <PlayerPosition
            formData={formData}
            onChange={(data) => {
              setFormData({ ...formData, playerPosition: data });
            }}
          />

          <ManagePosts
            formData={formData}
            onChange={(data) => {
              setFormData({ ...formData, managePosts: data });
            }}
            onEnabledPostTypesChange={(map) => {
              setFormData({ ...formData, enabledPostTypes: map });
            }}
          />

          <TermsModal isOpen={isTermsModalOpen} onClose={() => setIsTermsModalOpen(false)} />

          <div className="space-y-4 pt-2">
            <div>
              <p className="text-sm text-gray-600">
                By submitting this form, you agree to our{" "}
                <button
                  type="button"
                  onClick={() => setIsTermsModalOpen(true)}
                  className="text-primary hover:underline font-medium bg-transparent border-none p-0 cursor-pointer"
                >
                  Terms
                </button>
                .
              </p>
            </div>

            {/* Submit Button */}
            <div className="flex justify-between items-center">
              <div className="text-sm text-gray-600">
                Need any help? <Link to="/contact" className="text-primary hover:underline font-medium bg-transparent border-none p-0 cursor-pointer">Contact Us</Link>
              </div>
              <Button
                type="button"
                onClick={handleSaveAndContinue}
                size="lg"
                disabled={isSaving}
                className="cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSaving ? 'Saving...' : 'Connect to Instaread'}
              </Button>
            </div>

            <p className="text-sm text-gray-600 leading-relaxed">
              Instaread is an external service. By connecting, you authorize this plugin to send article and site information to Instaread so Instaread can generate audio, host audio files, serve the player, provide analytics, and support ad monetization.
            </p>
          </div>
        </div>
      </div>

      {/* Footer */}
      <Footer showTerms={false} />
    </div>
  );
}
