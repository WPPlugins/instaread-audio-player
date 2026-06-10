import { useMemo } from "react";
import { FormData } from "@/types";
import { PLAYER_DEMO_BASE_URL, AUDIO_BASE_URL } from "@/constants";
import { Voice } from "@/api/voices";

export function usePlayerUrl(formData: FormData, voices: Voice[] = []) {
  // Console log for debugging voice structure
  console.log("[usePlayerUrl] formData.voices:", formData?.voices);

  // Use only working voices for the preview
  const selectedRandomVoice = useMemo(() => {
    // 1. Try to pick from user-selected voices first
    if (voices.length > 0 && formData.voices?.length > 0) {
      const selectedVoiceIds = new Set(formData.voices.map(v => v.id));
      const selectedActiveVoices = voices.filter(v => v.isActive && v.previewUrl && selectedVoiceIds.has(v.id));

      if (selectedActiveVoices.length > 0) {
        return selectedActiveVoices[Math.floor(Math.random() * selectedActiveVoices.length)];
      }
    }

    // 2. If no selected voices match or none have previews, pick from all active API voices
    if (voices.length > 0) {
      const activeVoices = voices.filter(v => v.isActive && v.previewUrl);
      if (activeVoices.length > 0) {
        return activeVoices[Math.floor(Math.random() * activeVoices.length)];
      }
    }

    // Fallback to legacy structure if no API voices available
    const workingVoices = ["Leo", "Malcolm", "Hazel"];
    const randomIndex = Math.floor(Math.random() * workingVoices.length);
    return { name: workingVoices[randomIndex] };
  }, [
    // Recalculate if the user changes the voice set or if voices load
    formData?.voices?.length,
    voices.length
  ]);

  // Build dynamic player URL based on form data
  const getPlayerUrl = (): string => {
    // Get audio URL for the selected voice
    const voiceName = typeof selectedRandomVoice === 'string'
      ? selectedRandomVoice
      : selectedRandomVoice?.name;

    let audioUrl = "";

    // If it's a real Voice object from API, it should have previewUrl
    if (typeof selectedRandomVoice !== 'string' && (selectedRandomVoice as Voice).previewUrl) {
      audioUrl = (selectedRandomVoice as Voice).previewUrl;
    } else {
      // Fallback to the instaread.co legacy audio URL format
      const fallbackVoices = ["Leo", "Malcolm", "Hazel"];
      const defaultVoice = fallbackVoices[Math.floor(Math.random() * fallbackVoices.length)];
      const audioFileName = voiceName ? `${voiceName} (Standard).mp3` : `${defaultVoice} (Standard).mp3`;
      audioUrl = `${AUDIO_BASE_URL}/${encodeURIComponent(audioFileName)}`;
    }

    // Use playerDesign (design slug) as player_type for backend
    let playerType: string = formData.playerDesign || "acoustic_player";

    // Append "_dark" if appearance is "Dark" (for Light and Auto, don't append anything)
    if (formData.appearance === "Dark") {
      playerType = `${playerType}_dark`;
    }

    // Build the URL with proper encoding
    const baseUrl = PLAYER_DEMO_BASE_URL;
    const paramsObj: Record<string, string> = {
      color_type: formData.playerColour,
      audio_url: audioUrl,
      player_type: playerType,
      player_label: formData.playerLabelName || "Listen to this article",
      player_label_color: formData.playerLabelColor ?? "#000000",
      advertisement_text: formData.advertisementText || "Sponsored By",
      advertisement_text_color: formData.advertisementTextColor ?? "#000000",
      initial_waveform_color: formData.waveformPlayedColor ?? "#000000",
      track_unfinished_background_color: formData.waveformUnplayedColor ?? "#6B7280",
      speed_time_current_color: formData.timestampsColor ?? "#000000",
    };

    paramsObj.rollover_effect = formData.playButtonHoverColorEnabled
      ? (formData.playButtonHoverColor ?? "#000000")
      : "false";

    const params = new URLSearchParams(paramsObj);

    return `${baseUrl}?${params.toString()}`;
  };

  // Memoize player URL to avoid unnecessary recalculations
  const playerUrl = useMemo(() => getPlayerUrl(), [
    selectedRandomVoice,
    formData.playerColour,
    formData.playButtonHoverColorEnabled,
    formData.playButtonHoverColor,
    formData.playerDesign,
    formData.appearance,
    formData.playerLabelName,
    formData.playerLabelColor,
    formData.advertisementText,
    formData.advertisementTextColor,
    formData.waveformPlayedColor,
    formData.waveformUnplayedColor,
    formData.timestampsColor,
  ]);

  return playerUrl;
}

