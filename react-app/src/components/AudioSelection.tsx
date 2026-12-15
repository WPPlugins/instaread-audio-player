import { useState, useMemo } from "react";
import { AudioSelectionProps } from "@/types";
import AudioPlayerPreview from "./AudioPlayerPreview";
import VoiceCard from "./VoiceCard";
import { Voice } from "@/api/voices";
import {
  TIER_LABELS,
  ACCENT_LABELS,
  VOICE_SEARCH_PLACEHOLDER,
  VOICE_FILTER_LABELS,
  BRAND_COLOR,
} from "@/constants";
import { Search } from "lucide-react";

interface AudioSelectionPropsWithError extends AudioSelectionProps {
  error?: string;
}

type FilterGender = "all" | "male" | "female";
type FilterLanguage = "all" | string;
type FilterAccent = "all" | string;

export default function AudioSelection({
  formData,
  playingVoice,
  isLoadingVoice = false,
  isPlaying,
  hoveredVoice,
  currentTime,
  duration,
  onLoadVoice,
  onTogglePlayPause,
  onRemoveVoice,
  onHoverVoice,
  onSeek,
  formatTime,
  maleVoices,
  femaleVoices,
  loading,
  readOnly = false,
  error,
}: AudioSelectionPropsWithError) {
  const [searchQuery, setSearchQuery] = useState("");
  const [filterLanguage, setFilterLanguage] = useState<FilterLanguage>("all");
  const [filterAccent, setFilterAccent] = useState<FilterAccent>("all");
  const [filterGender, setFilterGender] = useState<FilterGender>("all");

  const allVoicesWithGender = useMemo(() => {
    const male = (maleVoices || []).map((v) => ({ ...v, gender: "male" as const }));
    const female = (femaleVoices || []).map((v) => ({ ...v, gender: "female" as const }));
    return [...male, ...female];
  }, [maleVoices, femaleVoices]);

  const languageOptions = useMemo(() => {
    const langs = Array.from(new Set(allVoicesWithGender.map((v) => v.language || "English")));
    return langs.sort().map((l) => ({ value: l, label: l }));
  }, [allVoicesWithGender]);

  const accentOptions = useMemo(() => {
    const accents = Array.from(new Set(allVoicesWithGender.map((v) => v.accent || "American")));
    return accents.sort().map((a) => ({ value: a, label: ACCENT_LABELS[a] || a }));
  }, [allVoicesWithGender]);

  const genderOptions = useMemo(() => {
    const genders = Array.from(new Set(allVoicesWithGender.map((v) => v.gender)));
    return genders.sort().map((g) => ({ value: g, label: g.charAt(0).toUpperCase() + g.slice(1) }));
  }, [allVoicesWithGender]);

  const filteredVoices = useMemo(() => {
    let list = allVoicesWithGender;
    const q = (searchQuery || "").toLowerCase().trim();
    if (q) {
      list = list.filter((v) => {
        const name = (v.name ?? "").toLowerCase();
        const displayName = (v.displayName ?? "").toLowerCase();
        const accent = (v.accent ?? "").toLowerCase();
        const category = (v.category ?? "").toLowerCase();
        const tierLabel = (TIER_LABELS[v.category as keyof typeof TIER_LABELS] ?? "").toLowerCase();
        return (
          name.includes(q) ||
          displayName.includes(q) ||
          accent.includes(q) ||
          category.includes(q) ||
          tierLabel.includes(q)
        );
      });
    }
    if (filterLanguage !== "all") {
      list = list.filter((v) => (v.language || "English") === filterLanguage);
    }
    // Compare case- and whitespace-insensitively on both sides. The filter
    // options are built from the same list (see genderOptions/accent options
    // above), so an exact match works right up until one catalog row arrives
    // spelled differently — and then the voice silently vanishes from the
    // picker with no error anywhere. That is the failure this guards.
    const same = (a: unknown, b: unknown) =>
      String(a ?? "").toLowerCase().trim() === String(b ?? "").toLowerCase().trim();

    if (filterAccent !== "all") {
      list = list.filter((v) => same(v.accent || "American", filterAccent));
    }
    if (filterGender !== "all") {
      list = list.filter((v) => same(v.gender, filterGender));
    }
    return list;
  }, [allVoicesWithGender, searchQuery, filterLanguage, filterAccent, filterGender]);


  // Enrich formData.voices with full voice details from fetched voices
  const enrichedVoices = useMemo(() => {
    if (!formData.voices || formData.voices.length === 0) return [];

    return formData.voices
      .filter((v: any) => v && v.id) // Skip voices without IDs
      .map((selectedVoice: any) => {
        // Find the full voice data by ID
        const fullVoice = allVoicesWithGender.find(
          (v) => String(v.id) === String(selectedVoice.id)
        );

        if (fullVoice) {
          // Return full voice data with gender from selection
          return {
            ...fullVoice,
            gender: selectedVoice.gender || fullVoice.gender,
          };
        }

        // If voice not found in fetched list, return null (will be filtered out)
        return null;
      })
      .filter((v): v is Voice & { gender: 'male' | 'female' } => {
        // Only include voices that have valid data
        return v !== null && v.name !== undefined && v.name !== '';
      });
  }, [formData.voices, allVoicesWithGender]);

  // Create sets of selected voice IDs for quick lookup
  const selectedVoiceIds = useMemo(
    () => new Set(
      (formData.voices || [])
        .map((v: any) => String(v.id))
        .filter(Boolean)
    ),
    [formData.voices]
  );

  const hasNonStandard = useMemo(() => {
    const nonStandard = ["plus", "pro", "premium"];
    return allVoicesWithGender.some((v) => nonStandard.includes((v.category || "").toLowerCase()));
  }, [allVoicesWithGender]);

  return (
    <div className="bg-white border border-gray-200 rounded">
      <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
        <h2 className="text-sm font-semibold text-gray-900">
          Voice Selection <span className="text-red-500">*</span>
        </h2>
        <p className="text-xs mt-1 font-medium" style={{ color: BRAND_COLOR }}>
          Select one or more voices. We automatically cycle through all selected voices. <br />
          Gender is auto-assigned - male writers get male voices and female writers get female voices.
        </p>
      </div>

      <div className="p-6 space-y-6">
        {loading ? (
          <p className="text-sm text-gray-500">Loading voices…</p>
        ) : (
          <>
            {hasNonStandard && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                <strong>Pro voices are restricted.</strong> To use them on your site, contact the Instaread team. You can still preview any voice with the play button.
              </div>
            )}

            {/* Selected Voices Summary */}
            {enrichedVoices.length > 0 && (
              <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-gray-700">
                    Selected Voices ({enrichedVoices.length})
                  </h3>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => {
                        // Clear all voices
                        enrichedVoices.forEach((v) => {
                          if (onRemoveVoice) onRemoveVoice(v.gender, v.name);
                        });
                      }}
                      className="text-xs text-gray-500 hover:text-red-600 transition-colors"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {enrichedVoices.map((voice) => {
                    const tierLabel = voice.category
                      ? TIER_LABELS[voice.category as keyof typeof TIER_LABELS] || voice.category
                      : '';
                    return (
                      <div
                        key={voice.id || voice.name}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium bg-white border border-gray-200 shadow-sm"
                        style={{ borderLeftColor: BRAND_COLOR, borderLeftWidth: '3px' }}
                      >
                        <span>{voice.name}</span>
                        {tierLabel && tierLabel !== 'Standard' && (
                          <span className="text-xs px-1.5 py-0.5 rounded bg-purple-100 text-purple-700">
                            {tierLabel}
                          </span>
                        )}
                        {!readOnly && (
                          <button
                            type="button"
                            onClick={() => onRemoveVoice && onRemoveVoice(voice.gender, voice.name)}
                            className="ml-1 text-gray-400 hover:text-red-500 transition-colors"
                            aria-label={`Remove ${voice.name}`}
                          >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={VOICE_SEARCH_PLACEHOLDER}
                className="!w-full !pl-10 !pr-4 !py-2.5 !border !border-gray-200 !rounded-lg !text-sm placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-300 focus:border-gray-300"
              />
            </div>

            {/* Filter row: All Languages, All Accents, All Genders */}
            <div className="flex flex-wrap gap-2">
              <select
                value={filterLanguage}
                onChange={(e) => setFilterLanguage(e.target.value as FilterLanguage)}
                className="px-3 py-2 border border-gray-200 rounded-lg text-sm text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-gray-300"
                aria-label={VOICE_FILTER_LABELS.allLanguages}
              >
                <option value="all">{VOICE_FILTER_LABELS.allLanguages}</option>
                {languageOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <select
                value={filterAccent}
                onChange={(e) => setFilterAccent(e.target.value as FilterAccent)}
                className="px-3 py-2 border border-gray-200 rounded-lg text-sm text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-gray-300"
                aria-label={VOICE_FILTER_LABELS.allAccents}
              >
                <option value="all">{VOICE_FILTER_LABELS.allAccents}</option>
                {accentOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <select
                value={filterGender}
                onChange={(e) => setFilterGender(e.target.value as FilterGender)}
                className="px-3 py-2 border border-gray-200 rounded-lg text-sm text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-gray-300"
                aria-label={VOICE_FILTER_LABELS.allGenders}
              >
                <option value="all">{VOICE_FILTER_LABELS.allGenders}</option>
                {genderOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Single voice list */}
            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1 custom-scrollbar">
              {filteredVoices.length === 0 ? (
                <p className="text-sm text-gray-400 py-6 text-center italic">
                  No voices match your filters.
                </p>
              ) : (
                filteredVoices.map((v) => (
                  <VoiceCard
                    key={`${v.gender}-${v.id ?? v.name}`}
                    voice={v}
                    gender={v.gender}
                    isSelected={selectedVoiceIds.has(String(v.id))}
                    isCurrentlyPlaying={
                      playingVoice?.toLowerCase() === (v.name ?? "").toLowerCase()
                    }
                    isPlaying={isPlaying}
                    readOnly={readOnly}
                    onToggle={() => onRemoveVoice(v.gender, v.name ?? "")}
                    onLoadVoice={onLoadVoice}
                    onTogglePlayPause={onTogglePlayPause}
                  />
                ))
              )}
            </div>

            <div className="pt-6 border-t border-gray-100">
              <AudioPlayerPreview
                playingVoice={playingVoice}
                isLoadingVoice={isLoadingVoice}
                isPlaying={isPlaying}
                currentTime={currentTime}
                duration={duration}
                onTogglePlayPause={onTogglePlayPause}
                onSeek={onSeek}
                formatTime={formatTime}
              />
            </div>

            <p className="text-xs text-center text-gray-500 font-medium">
              Click the play button on a voice to hear a preview, then click the row to select it for your site.
            </p>

            {error && (
              <p className="text-sm text-center text-red-500 font-medium">{error}</p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
