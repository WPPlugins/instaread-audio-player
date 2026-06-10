import { Voice } from "@/api/voices";
import { Play, Pause, Check, Lock } from "lucide-react";
import {
  VOICE_AVATAR_GRADIENTS,
  ACCENT_LABELS,
  VOICE_UI_GENDER_TAG_STYLE,
  VOICE_UI_DEFAULT_LANGUAGE,
  BRAND_COLOR,
  VOICE_TIER_DISPLAY,
  formatTierPillText,
} from "@/constants";
import type { VoiceTier } from "@/constants";

function getAvatarStyle(voiceName: string): React.CSSProperties {
  let hash = 0;
  const str = voiceName ?? "";
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % VOICE_AVATAR_GRADIENTS.length;
  return { background: VOICE_AVATAR_GRADIENTS[index] };
}

function getVoiceDescription(voice: Voice): string {
  const accentKey = (voice.accent || "American").toLowerCase();
  const accentLabel = ACCENT_LABELS[accentKey] ?? voice.accent ?? "American";
  const language = voice.language || "English";
  return `${language} • ${accentLabel} accent`;
}

interface VoiceCardProps {
  voice: Voice;
  gender: "male" | "female";
  isSelected: boolean;
  isCurrentlyPlaying: boolean;
  isPlaying: boolean;
  readOnly?: boolean;
  onToggle: () => void;
  onLoadVoice: (voice: any) => void;
  onTogglePlayPause: () => void;
}

export default function VoiceCard({
  voice,
  gender,
  isSelected,
  isCurrentlyPlaying,
  isPlaying,
  readOnly = false,
  onToggle,
  onLoadVoice,
  onTogglePlayPause,
}: VoiceCardProps) {
  const voiceName = voice.name ?? "";
  const isLocked = !voice.isActive;
  const tier = (voice.category || "standard") as VoiceTier;
  const tierDisplay = VOICE_TIER_DISPLAY[tier];

  const tierPillText = formatTierPillText(tier);

  const tierPillStyle = tierDisplay.pillStyle;
  const genderLabel = gender === "male" ? "Male" : "Female";

  return (
    <div
      role="button"
      tabIndex={0}
      className={`group relative flex items-center gap-4 p-3 rounded-xl border border-gray-100 bg-gray-50/50 transition-all ${isLocked ? "cursor-not-allowed opacity-75" : "cursor-pointer"
        } ${isSelected ? "bg-gray-100 border-gray-200 ring-1 ring-gray-200" : "hover:bg-gray-100/80"}`}
      onClick={() => {
        if (isLocked) return;
        if (!readOnly) onToggle();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          if (!isLocked && !readOnly) onToggle();
        }
      }}
    >
      <div className="relative flex-shrink-0">
        <div
          className="w-12 h-12 rounded-full flex items-center justify-center shadow-sm"
          style={getAvatarStyle(voiceName)}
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
          <span
            className={`text-xs px-2 py-0.5 rounded font-medium ${tierPillStyle}`}
          >
            {tierPillText}
          </span>
        </div>
        <p className="text-sm text-gray-500 truncate mt-0.5">
          {getVoiceDescription(voice)}
        </p>
      </div>

      {!isLocked && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (isCurrentlyPlaying) {
              onTogglePlayPause();
            } else {
              onLoadVoice(voice);
            }
          }}
          className={`w-10 h-10 rounded-full flex items-center justify-center transition-all cursor-pointer shrink-0 ${isCurrentlyPlaying ? "text-white shadow-md" : "bg-gray-200 text-gray-700 hover:opacity-90"
            }`}
          style={
            isCurrentlyPlaying ? { backgroundColor: BRAND_COLOR } : undefined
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
  );
}
