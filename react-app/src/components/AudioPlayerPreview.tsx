import { AudioPlayerPreviewProps } from "@/types";
import { Play, Pause, Loader2 } from "lucide-react";

export default function AudioPlayerPreview({
  playingVoice,
  isLoadingVoice = false,
  isPlaying,
  currentTime = 0,
  duration = 0,
  onTogglePlayPause,
  onSeek,
  formatTime = (s: number) => s.toString(),
}: AudioPlayerPreviewProps) {
  return (
      <div className="bg-gray-50 rounded-2xl p-6 flex items-center gap-6 border border-gray-200">
      {/* Play/Pause Button */}
      <div className="flex-shrink-0">
        <button
          type="button"
          onClick={() => onTogglePlayPause && onTogglePlayPause()}
          disabled={!playingVoice || isLoadingVoice}
          className="w-14 h-14 rounded-full bg-[#484444] text-white flex items-center justify-center shadow-lg hover:bg-[#3d3a3a] hover:scale-105 active:scale-95 transition-all disabled:opacity-50 disabled:hover:scale-100"
          title={isPlaying ? "Pause" : "Play"}
        >
          {isLoadingVoice ? (
            <Loader2 className="w-6 h-6 animate-spin" />
          ) : isPlaying ? (
            <Pause className="w-6 h-6 fill-current" />
          ) : (
            <Play className="w-6 h-6 fill-current ml-1" />
          )}
        </button>
      </div>

      {/* Right side: Voice name + Progress bar + Duration */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex items-center justify-between mb-2">
          <div className="text-sm font-bold text-gray-900 truncate">
            {playingVoice ? (isLoadingVoice ? `Loading ${playingVoice}…` : playingVoice) : "Preview Voice Selection"}
          </div>
          <div className="text-xs font-mono text-gray-500">
            {formatTime(currentTime)} / {formatTime(duration)}
          </div>
        </div>

        {/* Progress Bar */}
        <div className="relative group/progress">
          <div
            className="w-full h-1.5 bg-gray-200 rounded-full cursor-pointer overflow-hidden transition-all group-hover/progress:h-2"
            onClick={(e) => onSeek && onSeek(e, duration)}
          >
            <div
              className="h-full bg-[#484444] rounded-full transition-all duration-100 ease-out"
              style={{ width: duration ? `${(currentTime / duration) * 100}%` : '0%' }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
