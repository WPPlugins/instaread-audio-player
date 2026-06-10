import { useState, useRef, useEffect } from "react";
import { getAudioFilePath } from "@/utils/wordpress";

export function useAudioPlayer() {
  const latestLoadingVoiceRef = useRef<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const durationCheckIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const [playingVoice, setPlayingVoice] = useState<string | null>(null);
  const [isLoadingVoice, setIsLoadingVoice] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  // Cleanup function
  const cleanup = () => {
    if (audioRef.current) {
      // Remove all event listeners by cloning the audio element
      const audio = audioRef.current;
      // Prevent error callbacks from firing when intentionally unloading
      audio.onerror = null;
      audio.onended = null;
      audio.pause();
      audio.src = '';
      try {
        audio.load();
      } catch (e) {
        // Ignore load errors during cleanup
      }
      audioRef.current = null;
    }
    if (durationCheckIntervalRef.current) {
      clearInterval(durationCheckIntervalRef.current);
      durationCheckIntervalRef.current = null;
    }
  };

  const handleLoadVoice = async (voiceInput: string | { name: string; previewUrl?: string }) => {
    const voiceName = typeof voiceInput === 'string' ? voiceInput : voiceInput.name;
    const voicePreviewUrl = typeof voiceInput === 'object' ? voiceInput.previewUrl : undefined;

    // If clicking the same voice that's already loaded, do nothing
    if (playingVoice === voiceName && audioRef.current) {
      return;
    }

    // Set this as the latest voice we're trying to load
    latestLoadingVoiceRef.current = voiceName;
    // Show this voice in the preview section immediately
    setPlayingVoice(voiceName);
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(false);
    setIsLoadingVoice(true);

    // Clean up previous audio
    cleanup();

    // Get audio file path
    let audioPath = voicePreviewUrl;
    if (!audioPath) {
      // Fallback to legacy path resolution if no previewUrl provided
      audioPath = await getAudioFilePath(voiceName);
    }

    // If another voice was requested while we were waiting for the path, abort
    if (latestLoadingVoiceRef.current !== voiceName) {
      setIsLoadingVoice(false);
      return;
    }

    if (!audioPath) {
      console.error('Failed to get audio path for', voiceName);
      setIsLoadingVoice(false);
      setPlayingVoice(null);
      return;
    }

    // Create and load audio
    const audio = new Audio(audioPath);
    audioRef.current = audio;

    // Set up time update listener for dynamic updates
    const timeUpdateHandler = () => {
      if (audioRef.current === audio) {
        setCurrentTime(audio.currentTime);
      }
    };
    audio.addEventListener('timeupdate', timeUpdateHandler);

    // Set duration when metadata loads
    const loadedMetadataHandler = () => {
      if (audioRef.current === audio && audio.duration && !isNaN(audio.duration)) {
        setDuration(audio.duration);
      }
    };
    audio.addEventListener('loadedmetadata', loadedMetadataHandler);

    // Also try to get duration when it becomes available
    const loadedDataHandler = () => {
      if (audioRef.current === audio && audio.duration && !isNaN(audio.duration)) {
        setDuration(audio.duration);
      }
    };
    audio.addEventListener('loadeddata', loadedDataHandler);

    // Update duration periodically in case it wasn't available initially
    durationCheckIntervalRef.current = setInterval(() => {
      if (audioRef.current === audio && audio.duration && !isNaN(audio.duration)) {
        setDuration(audio.duration);
        if (durationCheckIntervalRef.current) {
          clearInterval(durationCheckIntervalRef.current);
          durationCheckIntervalRef.current = null;
        }
      }
    }, 100);

    // Load the audio
    audio.load();

    // Auto-play when audio is ready (only once)
    let hasAttemptedPlay = false;
    const playWhenReady = () => {
      if (hasAttemptedPlay || audioRef.current !== audio) return;
      hasAttemptedPlay = true;

      audio.play()
        .then(() => {
          if (audioRef.current === audio) {
            setIsPlaying(true);
            setIsLoadingVoice(false);
          }
        })
        .catch((error) => {
          console.error("Error auto-playing audio:", error);
          if (audioRef.current === audio) {
            setIsPlaying(false);
            setIsLoadingVoice(false);
          }
        });
    };

    // Try to play when audio can start playing
    audio.addEventListener('canplay', playWhenReady, { once: true });

    // Also try to play immediately if already loaded
    if (audio.readyState >= 2) {
      playWhenReady();
    }

    // Reset when audio ends
    audio.onended = () => {
      if (audioRef.current === audio) {
        setPlayingVoice(null);
        setIsPlaying(false);
        setIsLoadingVoice(false);
        setCurrentTime(0);
        setDuration(0);
        cleanup();
      }
    };

    // Handle errors
    audio.onerror = () => {
      console.error(`Error loading audio for ${voiceName}`);
      if (audioRef.current === audio) {
        setPlayingVoice(null);
        setIsPlaying(false);
        setIsLoadingVoice(false);
        setCurrentTime(0);
        setDuration(0);
        cleanup();
      }
    };
  };

  const handleTogglePlayPause = () => {
    if (!audioRef.current || !playingVoice) return;

    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().catch((error) => {
        console.error("Error playing audio:", error);
        alert(`Could not play audio. Please make sure the audio file exists.`);
      });
      setIsPlaying(true);
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>, durationValue: number) => {
    if (!audioRef.current || !durationValue) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const percentage = x / rect.width;
    const newTime = percentage * durationValue;

    if (audioRef.current) {
      audioRef.current.currentTime = newTime;
      setCurrentTime(newTime);
    }
  };

  const formatTime = (seconds: number): string => {
    if (isNaN(seconds)) return "00:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanup();
    };
  }, []);

  return {
    playingVoice,
    isLoadingVoice,
    currentTime,
    duration,
    isPlaying,
    handleLoadVoice,
    handleTogglePlayPause,
    handleSeek,
    formatTime,
  };
}

