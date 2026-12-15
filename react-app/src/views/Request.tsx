import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import SettingsManager from '@/components/SettingsManager';
import { FormData } from '@/types';
import Toast from '@/components/Toast';
import { WORDPRESS_EXTERNAL_API_URL } from '@/constants';
import { extractDomain } from '@/utils/wordpress';
import { buildFontSizePayload } from '@/utils/fontSizes';

export default function Request() {
  const navigate = useNavigate();
  const location = useLocation();
  const [formData, setFormData] = useState<FormData | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  console.log("[Request] Render mounted:", {
    pathname: location.pathname,
    hasFormData: !!formData
  });

  // Map URL paths to section names
  const pathToSection: Record<string, "website" | "audio" | "player" | "position" | "managePosts" | "ads" | "pronunciation" | "metrics"> = {
    "/website": "website",
    "/voice": "audio",
    "/configuration": "player",
    "/position": "position",
    "/manage-posts": "managePosts",
    "/ads": "ads",
    "/pronunciation": "pronunciation",
    "/metrics": "metrics",
    "/request": "managePosts"  // default fallback
  };

  const initialSection = pathToSection[location.pathname] || "managePosts";

  const fetchSettings = async () => {
    try {
      const wpData = (window as any).INSTAREAD_DATA || {};
      const apiUrl = `${wpData.siteUrl || ''}/wp-json/instaread/v1/settings`;

      const response = await fetch(apiUrl, {
        method: 'GET',
        headers: {
          'X-WP-Nonce': wpData.nonce || '',
        },
      });

      if (response.ok) {
        const result = await response.json();
        if (result.formData) {
          console.log('[Request] Fetched settings from API:', result.formData);
          // Migration: playButtonHoverColorEnabled may not exist in older saved data.
          // Infer it: if there's a hex color stored (and it's not the default black), treat the toggle as ON.
          const raw = result.formData;
          const isFalseString = raw.playButtonHoverColor === 'false' || raw.rolloverEffect === 'false';
          const migratedFormData = {
            ...raw,
            playButtonHoverColorEnabled: isFalseString ? false : (
              raw.playButtonHoverColorEnabled !== undefined
                ? raw.playButtonHoverColorEnabled
                : (typeof raw.playButtonHoverColor === 'string' && raw.playButtonHoverColor !== '#000000')
            ),
            // Ensure color is always a valid hex string, never a boolean
            playButtonHoverColor: (typeof raw.playButtonHoverColor === 'string' && raw.playButtonHoverColor.startsWith('#'))
              ? raw.playButtonHoverColor
              : '#000000',
            // Migration: settings saved by 1.0.5 and earlier don't have
            // showFloatingPlayer. Default to true (the documented default) so
            // the toggle reads ON for partners who upgraded.
            showFloatingPlayer: raw.showFloatingPlayer ?? true,
            // Migration: legacy settings have no waveformAutoDerived flag.
            // Default to FALSE for them — they may have hand-picked waveform
            // colors we shouldn't clobber. New partners (Register) get true
            // via the initial-state seed.
            waveformAutoDerived: raw.waveformAutoDerived ?? false,
          };
          setFormData(migratedFormData);
          localStorage.setItem('instaread_formData', JSON.stringify(migratedFormData));
          return;
        }
      }
    } catch (error) {
      console.error('Error fetching settings:', error);
    }

    // Try localStorage as fallback before redirecting
    const storedFormData = localStorage.getItem('instaread_formData');
    if (storedFormData) {
      try {
        const parsedData = JSON.parse(storedFormData);
        // Migration: 1.0.5-and-earlier drafts have no showFloatingPlayer.
        // Default to true so the toggle reads ON for upgraded partners.
        if (parsedData.showFloatingPlayer === undefined) {
          parsedData.showFloatingPlayer = true;
        }
        // Legacy drafts have no waveformAutoDerived; default to false so
        // primary-color changes don't clobber a hand-picked waveform.
        if (parsedData.waveformAutoDerived === undefined) {
          parsedData.waveformAutoDerived = false;
        }
        console.log('[Request] Using localStorage formData:', parsedData);
        setFormData(parsedData);
        return;
      } catch (e) {
        console.error('Error parsing localStorage formData:', e);
      }
    }

    // If fetch failed AND no localStorage data, redirect to register
    console.log('[Request] No data found, redirecting to register');
    navigate("/register");
  };

  useEffect(() => {
    fetchSettings();
  }, [navigate]);

  const handleSave = async (updatedData: FormData) => {
    // Validation: Ensure at least one voice is selected
    if (!updatedData.voices || updatedData.voices.length === 0) {
      setToastMessage("Please select at least one voice before saving.");
      return;
    }

    try {
      const wpData = (window as any).INSTAREAD_DATA || {};
      const apiUrl = `${wpData.siteUrl || ''}/wp-json/instaread/v1/settings`;

      console.log('[Request] Saving updated formData:', updatedData);

      // --- 1. SYNC TO EXTERNAL DB ---
      const transformFormDataToApiPayload = (data: FormData) => {
        // Map Player Position for API
        const injectionRules = [{
          target_selector: data.playerPosition?.customElement || '.entry-content',
          insert_position: data.playerPosition?.position === 'below' ? 'after_element' :
            (data.playerPosition?.position === 'inside' ? 'inside_first_child' : 'before_element'),
          exclude_slugs: [] // Can be populated from managePosts if needed
        }];

        return {
          publication: extractDomain(data.websiteUrl || ""), // Domain-based ID
          websiteName: data.websiteName,
          websiteUrl: data.websiteUrl, // camelCase
          email: data.emailAddress,
          color: data.playerColour, // Lambda maps this to color_scheme
          playerBackgroundColor: data.playerBackgroundColor ?? "#FFFFFF",
          voiceAds: String(data.voiceAds),
          displayAds: data.displayAds,
          // adsEnabled: data.displayAds, // Deprecated/Incorrect key for this endpoint
          playerType: data.playerDesign, // camelCase
          playerLabel: data.playerLabelName, // camelCase
          disclaimerEnabled: data.disclaimerEnabled, // camelCase
          ...(data.disclaimerEnabled && {
            disclaimerText: data.disclaimerText,
            disclaimerTextColor: data.disclaimerTextColor ?? "#6B7280"
          }), // Only include if enabled
          showAttribution: !!data.showAttribution,
          showAudioComingSoon: !!data.showAudioComingSoon,
          showFloatingPlayer: !!data.showFloatingPlayer,
          appearance: data.appearance,
          playerTheme: data.playerTheme, // camelCase
          rolloverEffect: data.playButtonHoverColorEnabled ? data.playButtonHoverColor : 'false',
          initialWaveformColor: data.waveformPlayedColor,
          unplayedWaveformColor: data.waveformUnplayedColor,
          playerLabelColor: data.playerLabelColor,
          timestampsColor: data.timestampsColor,
          advertisementText: data.advertisementText,
          advertisementTextColor: data.advertisementTextColor,
          // Label / Sponsored By font sizes — only the ones the customer set.
          ...buildFontSizePayload(data),
          useCustomPosition: !data.playerPosition?.useDefault, // camelCase
          injectionRules: injectionRules, // camelCase
          managePosts: data.managePosts, // camelCase
          // Per-post-type enable map — must be sent on every save so Studio
          // doesn't fall back to `{post: true}` and wipe the customer's
          // Pages/CPT selections on the next hourly sync back to the plugin.
          // Register.tsx sends this too; keep the two payloads in lockstep.
          enabledPostTypes: data.enabledPostTypes || { post: true },
          voices: (data.voices || []).map((v: any) => ({ id: v.id, providerId: v.providerId || 1 })),
          isWordpress: true,
          // Note: status is set by backend, not frontend (security)
        };
      };

      const apiPayload = transformFormDataToApiPayload(updatedData);
      console.log('[Request] Syncing to External DB...', apiPayload);
      const productionUrl = WORDPRESS_EXTERNAL_API_URL;

      const dbResponse = await fetch(productionUrl, {
        method: 'POST',
        mode: 'cors',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(apiPayload),
      });

      const dbResult = await dbResponse.json();

      if (!dbResponse.ok) {
        throw new Error(dbResult.message || `Production DB Sync Failed (Status: ${dbResponse.status})`);
      }
      console.log('[Request] Production DB Sync Success');


      // --- 2. SAVE TO LOCAL WORDPRESS ---
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-WP-Nonce': wpData.nonce || '',
        },
        body: JSON.stringify(updatedData),
      });

      const result = await response.json();

      if (!response.ok) {
        console.error('Failed to save settings to WP:', result);
        setToastMessage('Failed to save settings: ' + (result.message || 'Unknown error'));
        return;
      }

      console.log('Settings updated successfully in WP:', result);

      // Update local state and storage
      setFormData(updatedData);
      localStorage.setItem('instaread_formData', JSON.stringify(updatedData));

      setToastMessage('Settings saved and synced successfully!');
    } catch (error: any) {
      console.error('Error saving settings:', error);
      setToastMessage(`Error: ${error.message || 'Failed to save settings'}`);
    }
  };

  if (!formData) {
    return null; // Will redirect or is loading
  }

  return (
    <>
      {/* Toast Notification */}
      {toastMessage && (
        <Toast
          message={toastMessage}
          type={toastMessage.includes("successfully") ? "success" : "error"}
          onClose={() => setToastMessage(null)}
        />
      )}
      <SettingsManager
        formData={formData}
        onSave={handleSave}
        initialActiveSection={initialSection}
        onRefresh={fetchSettings}
      />
    </>
  );
}
