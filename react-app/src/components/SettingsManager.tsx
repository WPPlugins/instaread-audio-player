import { useState, useMemo, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { FormData } from "@/types";
import WebsiteInfo from "./WebsiteInfo";
import AudioSelection from "./AudioSelection";
import PlayerConfiguration from "./PlayerConfiguration";
import ManagePosts from "./ManagePosts";
import PlayerPosition from "./PlayerPosition";
import AdsConfiguration from "./AdsConfiguration";
import PlayerMetrics from "./PlayerMetrics";
import PronunciationLibrary from "./PronunciationLibrary";
import { useAudioPlayer } from "@/hooks/useAudioPlayer";
import { usePlayerUrl } from "@/hooks/usePlayerUrl";
import { useVoices } from "@/hooks/useVoices";
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";
import { getAssetPath } from "@/utils/wordpress";
import { suggestWaveformTint } from "@/utils/color";
import instareadLogo from "@/assets/instaread-logo.svg";
import Toast from "@/components/Toast";
import Footer from "@/components/Footer";



interface SettingsManagerProps {
  formData: FormData;
  onSave?: (updatedData: FormData) => void;
  initialActiveSection?: ActiveSection;
  onRefresh?: () => void;
}

type ActiveSection = "website" | "audio" | "player" | "position" | "managePosts" | "ads" | "pronunciation" | "metrics";

export default function SettingsManager({ formData: initialFormData, onSave, initialActiveSection = "managePosts", onRefresh }: SettingsManagerProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [formData, setFormData] = useState<FormData>(initialFormData);
  const [activeSection, setActiveSection] = useState<ActiveSection>(initialActiveSection);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [hoveredVoice, setHoveredVoice] = useState<string | null>(null);

  // Map sections to URL paths
  const sectionToPath: Record<ActiveSection, string> = {
    website: "/website",
    audio: "/voice",
    player: "/configuration",
    position: "/position",
    managePosts: "/manage-posts",
    ads: "/ads",
    pronunciation: "/pronunciation",
    metrics: "/metrics"
  };

  // Map URL paths to sections
  const pathToSection: Record<string, ActiveSection> = {
    "/website": "website",
    "/voice": "audio",
    "/configuration": "player",
    "/position": "position",
    "/manage-posts": "managePosts",
    "/request": "managePosts",
    "/ads": "ads",
    "/pronunciation": "pronunciation",
    "/metrics": "metrics"
  };

  // Sync activeSection with URL changes
  useEffect(() => {
    // Check hash first since WP often routes this via #/section
    const hashSegment = location.hash ? location.hash.replace('#', '') : null;
    const pathSegment = location.pathname;

    const sourcePath = hashSegment || pathSegment;
    const section = pathToSection[sourcePath] || pathToSection[`/${sourcePath}`];

    if (section && section !== activeSection) {
      setActiveSection(section);
    }
  }, [location.pathname, location.hash]);

  // --- AUTO-SYNC: Check if settings need to be synced from remote ---
  const SYNC_INTERVAL_HOURS = 6;
  const SYNC_TIMESTAMP_KEY = 'instaread_last_sync_timestamp';

  useEffect(() => {
    const autoSyncOnMount = async () => {
      /*
      // OPTIONAL: 5-minute cooldown to prevent excessive API calls
      if (lastSyncTimestamp && (now - parseInt(lastSyncTimestamp, 10)) < SYNC_COOLDOWN_MS) {
        console.log(`[AutoSync] Skipping sync (last sync was less than 5 minutes ago)`);
        return;
      }
      */

      console.log(`[AutoSync] Triggering sync on mount...`);
      try {
        const wpData = (window as any).INSTAREAD_DATA || {};
        const apiUrl = `${wpData.siteUrl || ''}/wp-json/instaread/v1/sync`;

        const response = await fetch(apiUrl, {
          method: 'GET',
          headers: {
            'X-WP-Nonce': wpData.nonce || '',
          },
          credentials: 'include',
        });

        if (response.ok) {
          localStorage.setItem(SYNC_TIMESTAMP_KEY, String(Date.now()));
          console.log('[AutoSync] ✅ Auto-sync completed successfully');
          if (onRefresh) {
            onRefresh();
          }
        } else if (response.status === 404) {
          console.warn('[AutoSync] ⚠️ Partner not found (404). Redirecting to setup...');
          const wpData = (window as any).INSTAREAD_DATA || {};
          window.location.href = `${wpData.adminUrl ? wpData.adminUrl.replace(/\/$/, "") + "/admin.php" : wpData.siteUrl + "/wp-admin/admin.php"}?page=instaread&ir_error=session_expired#/`;
        } else {
          console.warn('[AutoSync] ⚠️ Sync failed:', response.status);
        }
      } catch (error) {
        console.error('[AutoSync] ❌ Error during auto-sync:', error);
      }
    };

    autoSyncOnMount();
  }, []); // Run once on mount

  // Sync local formData with props when initialFormData changes (e.g. after silent sync)
  useEffect(() => {
    setFormData(initialFormData);
  }, [initialFormData]);

  // Check if form data has changed from initial
  const hasChanges = useMemo(() => {
    return JSON.stringify(formData) !== JSON.stringify(initialFormData);
  }, [formData, initialFormData]);

  // Use the same hooks for audio player functionality
  const {
    playingVoice,
    currentTime,
    duration,
    isPlaying,
    handleLoadVoice,
    handleTogglePlayPause,
    handleSeek,
    formatTime,
  } = useAudioPlayer();

  const { maleVoices, femaleVoices, loading: voicesLoading } = useVoices();
  const playerUrl = usePlayerUrl(formData);

  // Auto-deselect inactive voices when voices are loaded
  useEffect(() => {
    if (!voicesLoading && (maleVoices.length > 0 || femaleVoices.length > 0)) {
      const allVoices = [...maleVoices, ...femaleVoices];
      const cleanVoices = formData.voices.filter(sel => {
        const voice = allVoices.find(v => v.id === sel.id || v.name.toLowerCase() === sel.name.toLowerCase());
        return voice && voice.isActive;
      });

      if (cleanVoices.length !== formData.voices.length) {
        console.log('[SettingsManager] Removing inactive voices from selection');
        setFormData(prev => ({
          ...prev,
          voices: cleanVoices
        }));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voicesLoading, maleVoices, femaleVoices]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, type, checked, value } = e.target as HTMLInputElement;

    // Display ads cannot be unchecked - always keep it checked
    if (type === "checkbox" && name === "displayAds" && !checked) {
      return; // Prevent unchecking display ads
    }

    // Create new form data object
    let newFormData = {
      ...formData,
      [name]: type === "checkbox" ? checked : value,
    };

    // Auto-derive waveform colors from the primary brand color (2026-08-18
    // product spec — two-tone look):
    //   - PLAYED wave    → primary color as-is (the branded bar).
    //   - UNPLAYED wave  → a LIGHTER shade of primary via suggestWaveformTint.
    // On fresh install: played wave = PLAYER_WAVEFORM_PLAYED_DEFAULT
    // (matches Player Color), unplayed wave = PLAYER_WAVEFORM_UNPLAYED_DEFAULT
    // (its 50% white-blend tint). Both sourced from constants.ts.
    // Auto-derive stays on until the user manually edits either wave.
    // Must match Register.tsx behavior so CREATE + EDIT flows behave
    // identically.
    if (name === "playerColour" && typeof value === "string") {
      // Default to true for legacy settings missing the flag (back-compat).
      const stillAuto = formData.waveformAutoDerived !== false;
      if (stillAuto) {
        const tint = suggestWaveformTint(value);
        newFormData.waveformPlayedColor = value;
        if (tint) newFormData.waveformUnplayedColor = tint;
        newFormData.waveformAutoDerived = true;
      }
    }
    // User manually edited a waveform field — break the link.
    if (name === "waveformPlayedColor" || name === "waveformUnplayedColor") {
      newFormData.waveformAutoDerived = false;
    }

    // LOGIC: Auto-populate Disclaimer Text when enabled or websiteName changes
    if ((name === 'disclaimerEnabled' && checked) || (name === 'websiteName' && newFormData.disclaimerEnabled)) {
      const siteNameStr = newFormData.websiteName && newFormData.websiteName.trim() !== "" ? newFormData.websiteName : "This website";
      const defaultText = `${siteNameStr} offers audio versions of articles using Instaread. Some words may be mispronounced.`;

      // If toggled on, auto-populate if empty
      if (name === 'disclaimerEnabled' && checked && (!newFormData.disclaimerText || newFormData.disclaimerText.trim() === "")) {
        newFormData.disclaimerText = defaultText;
      }
      // If websiteName changed, update if the current text matches a "default-like" pattern
      else if (name === 'websiteName' && newFormData.disclaimerText) {
        const isDefaultish = newFormData.disclaimerText.includes("offers audio versions of articles using Instaread. Some words may be mispronounced.");
        if (isDefaultish) {
          newFormData.disclaimerText = defaultText;
        }
      }
    }

    setFormData(newFormData);
  };

  const handlePlayerDesignChange = (value: string) => {
    setFormData({ ...formData, playerDesign: value as FormData["playerDesign"] });
  };

  const handlePlayerPositionChange = (data: {
    useDefault: boolean;
    customElement?: string;
    position?: "above" | "below" | "inside";
  }) => {
    setFormData({ ...formData, playerPosition: data });
  };


  const handleToggleVoice = (gender: "male" | "female", voiceName: string) => {
    // Find the voice in the available voices to get full metadata
    const voiceList = gender === "male" ? maleVoices : femaleVoices;
    const voiceObj = voiceList.find(v => v.name.toLowerCase() === voiceName.toLowerCase());

    const voiceMetadata = {
      id: voiceObj?.id || '',
      name: voiceObj?.name || voiceName,
      gender: gender,
      accent: (voiceObj?.accent === 'us' ? 'american' : 'british') as 'american' | 'british',
      providerId: voiceObj?.providerId || 1,
      category: (voiceObj?.category || 'standard').toLowerCase()
    };

    const isSelected = formData.voices.some(v => v.id === voiceMetadata.id || v.name.toLowerCase() === voiceName.toLowerCase());

    // Block non-standard voices
    if (!isSelected && voiceMetadata.category !== 'standard') {
      setToastMessage(`You cannot select ${voiceMetadata.category} voices. Please contact Instaread support to enable them.`);
      return;
    }

    setFormData({
      ...formData,
      voices: isSelected
        ? formData.voices.filter((v) => v.id !== voiceMetadata.id && v.name.toLowerCase() !== voiceName.toLowerCase())
        : [...formData.voices, voiceMetadata],
    });
  };

  const handleSave = () => {
    if (onSave) {
      onSave(formData);
    }
    console.log("Saving updated form data:", formData);
  };

  const handleCancel = () => {
    setFormData(initialFormData);
  };

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      const wpData = (window as any).INSTAREAD_DATA || {};
      const syncUrl = `${wpData.siteUrl || ''}/wp-json/instaread/v1/sync`;

      const response = await fetch(syncUrl, {
        method: 'GET',
        headers: {
          'X-WP-Nonce': wpData.nonce || '',
        },
      });

      const result = await response.json();

      if (response.ok) {
        // Update sync timestamp so auto-sync timer resets
        localStorage.setItem(SYNC_TIMESTAMP_KEY, String(Date.now()));

        // Re-fetch the settings API (which runs settings_to_form_data mapper)
        // so we get properly converted formData, not raw settings
        try {
          const settingsUrl = `${wpData.siteUrl || ''}/wp-json/instaread/v1/settings`;
          const settingsRes = await fetch(settingsUrl, {
            method: 'GET',
            headers: { 'X-WP-Nonce': wpData.nonce || '' },
          });
          if (settingsRes.ok) {
            const settingsResult = await settingsRes.json();
            if (settingsResult.formData) {
              // Directly update local form state with freshly synced values
              setFormData(settingsResult.formData);
              localStorage.setItem('instaread_formData', JSON.stringify(settingsResult.formData));
              console.log('[Sync] ✅ Form data updated from fresh settings:', settingsResult.formData);
            }
          }
        } catch (settingsErr) {
          console.warn('[Sync] Could not re-fetch settings after sync:', settingsErr);
          // Fall back to parent refresh
          if (onRefresh) onRefresh();
        }

        setToastMessage('Successfully synchronized with remote settings!');
        setTimeout(() => setToastMessage(null), 3000);
      } else if (response.status === 404) {
        setToastMessage('Account not found. Redirecting to setup...');
        const wpData = (window as any).INSTAREAD_DATA || {};
        setTimeout(() => {
          window.location.href = `${wpData.adminUrl ? wpData.adminUrl.replace(/\/$/, "") + "/admin.php" : wpData.siteUrl + "/wp-admin/admin.php"}?page=instaread&ir_error=session_expired#/`;
        }, 1500);
      } else {
        setToastMessage('Sync failed: ' + (result.message || 'Unknown error'));
      }
    } catch (error) {
      console.error('Error syncing:', error);
      setToastMessage('Error connecting to sync API.');
    } finally {
      setIsSyncing(false);
    }
  };



  return (
    <div className="min-h-screen bg-gray-50">
      {/* Main Content */}
      <div className="flex flex-col min-h-screen">
        {/* Header with Logo - Commented out as per request (Auto-sync handles updates)
        <div className="bg-white border-b border-gray-200 px-8 py-4">
          <div className="max-w-5xl mx-auto flex justify-between items-center">
            <a href="https://instaread.co/" target="_blank" rel="noopener noreferrer" className="cursor-pointer hover:opacity-80 transition-opacity">
              <img src={getAssetPath('assets/instaread-logo.svg', instareadLogo)} alt="Instaread" className="h-7" />
            </a>
            <Button
              onClick={handleSync}
              disabled={isSyncing}
              variant="outline"
              className="flex items-center gap-2 text-xs font-semibold py-1.5 h-auto border-blue-200 text-blue-700 bg-blue-50/50 hover:bg-blue-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              {isSyncing ? 'Syncing...' : 'Fetch latest settings'}
            </Button>
          </div>
        </div>
        */}

        {/* Toast Notification for Sync */}
        {toastMessage && (
          <Toast
            message={toastMessage}
            type={toastMessage.includes("Successfully") ? "success" : "error"}
            onClose={() => setToastMessage(null)}
          />
        )}

        {/* Content Area */}
        <div className="flex-1 p-8 overflow-y-auto">
          <div className="max-w-5xl mx-auto">
            {activeSection === "website" && (
              <WebsiteInfo
                formData={formData}
                onChange={handleChange}
                readOnly={false}
                // Lock URL if status is active or accepted (backend controlled)
                isUrlLocked={formData.status === 'active' || formData.status === 'accepted'}
              />
            )}
            {activeSection === "audio" && (
              <AudioSelection
                formData={formData}
                playingVoice={playingVoice}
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
                loading={voicesLoading}
                readOnly={false}
              />
            )}
            {activeSection === "player" && (
              <PlayerConfiguration
                formData={formData}
                playerUrl={playerUrl}
                onPlayerDesignChange={handlePlayerDesignChange}
                onInputChange={handleChange}
                readOnly={false}
              />
            )}
            {activeSection === "position" && (
              <PlayerPosition
                formData={formData}
                onChange={handlePlayerPositionChange}
                readOnly={false}
              />
            )}
            {activeSection === "managePosts" && (
              <ManagePosts
                formData={formData}
                onChange={(data) => {
                  setFormData({ ...formData, managePosts: data });
                }}
                onEnabledPostTypesChange={(map) => {
                  setFormData({ ...formData, enabledPostTypes: map });
                }}
                readOnly={false}
              />
            )}
            {activeSection === "ads" && (
              <AdsConfiguration
                formData={formData}
                readOnly={false}
              />
            )}
            {activeSection === "pronunciation" && (
              <PronunciationLibrary
                formData={formData}
              />
            )}
            {activeSection === "metrics" && (
              <PlayerMetrics
                formData={formData}
              />
            )}
          </div>
        </div>

        {/* Save/Cancel Buttons - Show when there are changes */}
        {hasChanges && (
          <div className="border-t border-gray-200 bg-white px-8 py-4">
            <div className="max-w-5xl mx-auto flex justify-center gap-4">
              <Button
                onClick={handleCancel}
                variant="outline"
                className="px-8 cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                onClick={handleSave}
                className="px-8 cursor-pointer"
              >
                Save Changes
              </Button>
            </div>
          </div>
        )}

        {/* Footer */}
        <Footer />
      </div>


    </div>
  );
}

