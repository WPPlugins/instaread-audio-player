import { VoiceListProps, VoiceMetadata } from "@/types";
import { Voice } from "@/api/voices";
import { Play, Pause, Check, Lock } from "lucide-react";
import {
  TIER_TAG_STYLES,
  TIER_SORT_ORDER,
  VOICE_AVATAR_GRADIENTS,
  ACCENT_LABELS,
  VOICE_UI_GENDER_TAG_STYLE,
  VOICE_UI_DEFAULT_LANGUAGE,
  BRAND_COLOR,
  TIER_LABELS,
} from "@/constants";

interface VoiceListPropsExtended extends VoiceListProps {
  voiceData?: Voice[];
  hideTierBadge?: boolean;
}

function getAvatarStyle(voiceName: string, gradients: readonly string[]): React.CSSProperties {
  let hash = 0;
  const str = voiceName ?? "";
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % gradients.length;
  return { background: gradients[index] };
}

/** Accent only (e.g. American accent). Age is never shown (see constants.SHOW_VOICE_AGES). */
function getVoiceDescription(voice: Voice): string {
  const accentKey = (voice.accent || "American").toLowerCase();
  const accentLabel = ACCENT_LABELS[accentKey] ?? voice.accent ?? "American";
  const language = voice.language || "English";
  return `${language} • ${accentLabel} accent`;
}

export default function VoiceList({
  allVoices = [],
  selectedVoices = [],
  gender,
  playingVoice,
  isPlaying,
  hoveredVoice,
  onLoadVoice,
  onTogglePlayPause,
  onToggleVoice,
  onHoverVoice,
  readOnly = false,
  voiceData = [],
  hideTierBadge = false,
}: VoiceListPropsExtended) {
  const normalizeVoice = (voice: string | VoiceMetadata): VoiceMetadata => {
    if (typeof voice === "string") {
      const voiceName = voice;
      const voiceObj = (voiceData || []).find(
        (v) => v?.name && v.name.toLowerCase() === voiceName.toLowerCase()
      );
      const apiAccent = (voiceObj?.accent ?? "American");
      return {
        id: voiceObj?.id || '',
        name: voiceObj?.name ?? voiceName,
        gender,
        accent: apiAccent.toLowerCase() as any,
        providerId: voiceObj?.providerId || 1,
        isActive: voiceObj?.isActive ?? true,
      };
    }
    return voice;
  };

  const normalizedSelected = (selectedVoices || []).map(normalizeVoice);
  const selectedNames = new Set(
    normalizedSelected.map((sv) => (sv?.name ?? "").toLowerCase()).filter(Boolean)
  );

  const displayVoices = [...(voiceData || [])].filter((v) => v && v.name);
  displayVoices.sort((a, b) => {
    if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
    const orderA = TIER_SORT_ORDER[(a.category || "standard") as keyof typeof TIER_SORT_ORDER] ?? 4;
    const orderB = TIER_SORT_ORDER[(b.category || "standard") as keyof typeof TIER_SORT_ORDER] ?? 4;
    if (orderA !== orderB) return orderA - orderB;
    return (a.name ?? "").localeCompare(b.name ?? "");
  });

  const genderLabel = gender === "male" ? "Male" : "Female";

  return (
    <div className="w-full bg-white">
      <h3 className="text-xs font-semibold text-gray-500 mb-4 px-2">
        {genderLabel} Voices
      </h3>

      <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
        {displayVoices.length === 0 ? (
          <p className="text-sm text-gray-400 p-2 italic">No voices available</p>
        ) : (
          displayVoices.map((voice) => {
            const voiceName = voice.name ?? "";
            const isSelected = selectedNames.has(voiceName.toLowerCase());
            const isCurrentlyPlaying =
              playingVoice?.toLowerCase() === voiceName.toLowerCase();
            const isLocked = !voice.isActive;
            const tierStyle =
              voice.category && voice.category !== "standard"
                ? TIER_TAG_STYLES[voice.category as keyof typeof TIER_TAG_STYLES]
                : null;

            return (
              <div
                key={voice.id ?? voiceName}
                className={`group relative flex items-center gap-4 p-3 rounded-xl border border-gray-100 transition-all ${isLocked ? "cursor-not-allowed opacity-75" : "cursor-pointer"
                  } ${isSelected ? "bg-gray-50 border-gray-200" : "hover:bg-gray-50/80"}`}
                onMouseEnter={() => onHoverVoice?.(voiceName)}
                onMouseLeave={() => onHoverVoice?.(null)}
                onClick={() => {
                  if (isLocked) return;
                  if (!readOnly && onToggleVoice) onToggleVoice(voiceName);
                }}
              >
                {/* Avatar */}
                <div className="relative flex-shrink-0">
                  <div
                    className="w-12 h-12 rounded-full flex items-center justify-center shadow-sm"
                    style={getAvatarStyle(voiceName, VOICE_AVATAR_GRADIENTS)}
                  />
                  {isSelected && (
                    <div
                      className="absolute -bottom-1 -right-1 text-white rounded-full p-0.5 border-2 border-white"
                      style={{ backgroundColor: BRAND_COLOR }}
                    >
                      <Check className="w-3 h-3" strokeWidth={3} />
                    </div>
                  )}
                  {isLocked && (
                    <div className="absolute -bottom-1 -right-1 bg-gray-500 text-white rounded-full p-1 border-2 border-white shadow-sm z-10">
                      <Lock className="w-2.5 h-2.5" strokeWidth={3} />
                    </div>
                  )}
                </div>

                {/* Info: name, tags, description */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-base font-semibold truncate text-gray-900">
                      {voice.displayName ?? voiceName}
                    </span>
                    <span
                      className={`text-xs px-2 py-0.5 rounded font-medium ${VOICE_UI_GENDER_TAG_STYLE}`}
                    >
                      {genderLabel}
                    </span>
                    {!hideTierBadge && tierStyle && (
                      <span
                        className={`text-xs px-2 py-0.5 rounded font-medium ${tierStyle}`}
                      >
                        {TIER_LABELS[(voice.category || "standard") as keyof typeof TIER_LABELS] ?? voice.category}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-gray-500 truncate mt-0.5">
                    {getVoiceDescription(voice)}
                  </p>
                </div>

                {/* Play */}
                <div className="flex-shrink-0">
                  {!isLocked && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isCurrentlyPlaying) {
                          onTogglePlayPause?.();
                        } else {
                          onLoadVoice?.(voiceName);
                        }
                      }}
                      className={`w-10 h-10 rounded-full flex items-center justify-center transition-all cursor-pointer shrink-0 ${isCurrentlyPlaying
                        ? "text-white shadow-md"
                        : "bg-gray-200 text-gray-700 hover:opacity-90"
                        }`}
                      style={
                        isCurrentlyPlaying
                          ? { backgroundColor: BRAND_COLOR }
                          : undefined
                      }
                    >
                      {isCurrentlyPlaying && isPlaying ? (
                        <Pause className="w-5 h-5 fill-current" />
                      ) : (
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
