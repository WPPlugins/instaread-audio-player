import { useState, useRef, useCallback, useEffect } from "react";

export type PlayState = "idle" | "loading" | "playing" | "paused" | "ended";

export interface AudioPreviewController {
  playState: PlayState;
  progress: number;     // 0–1
  currentTime: number;  // seconds
  duration: number;     // seconds
  label: string;        // dynamic label text (matches production loadingText / replayText)
  speed: number;        // current playback rate
  audioRef: React.RefObject<HTMLAudioElement | null>;
  onPlayPause: () => void;
  onEnded: () => void;
  onCanPlay: () => void;
  onError: () => void;
  onForward15: () => void;
  onBackward15: () => void;
  onCycleSpeed: () => void;
  /** Seek to a position based on click/drag clientX over the waveform container */
  onWaveformSeek: (clientX: number, containerRect: DOMRect) => void;
  /** Seek to a progress fraction (0–1) directly — used by range input in compact player */
  onProgressSeek: (progress: number) => void;
}

const LOADING_TEXT = "Loading Article";
const REPLAY_TEXT = "Replay this article";

/**
 * Manages audio playback for the preview player.
 * Uses requestAnimationFrame for smooth waveform updates — matches production JSP.
 */
export function useAudioPreview(audioUrl: string, defaultLabel: string): AudioPreviewController {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastProgressRef = useRef(-1);
  const lastCurrentTimeRef = useRef(-1);

  const SPEEDS = [1, 1.5, 2, 0.5];
  const speedIndexRef = useRef(0); // tracks current index in SPEEDS array

  const [playState, setPlayState] = useState<PlayState>("idle");
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [label, setLabel] = useState(defaultLabel);

  // Keep defaultLabel in sync (player label can change via form)
  useEffect(() => {
    setLabel(prev => {
      // Only reset if we haven't changed to loading/replay text
      if (prev === defaultLabel || prev === LOADING_TEXT || prev === REPLAY_TEXT) {
        return defaultLabel;
      }
      return prev;
    });
  }, [defaultLabel]);

  // When audioUrl changes (new random voice selected), reset fully
  useEffect(() => {
    stopAnimation();
    setPlayState("idle");
    setProgress(0);
    setLabel(defaultLabel);
    lastProgressRef.current = -1;
    lastCurrentTimeRef.current = -1;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audioUrl]);

  function stopAnimation() {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }

  function startAnimation() {
    stopAnimation();
    lastProgressRef.current = -1;
    lastCurrentTimeRef.current = -1;

    function animate() {
      const audio = audioRef.current;
      if (!audio || audio.paused) {
        rafRef.current = null;
        return;
      }
      const duration = audio.duration;
      if (!duration || isNaN(duration) || duration <= 0) {
        rafRef.current = requestAnimationFrame(animate);
        return;
      }

      const currentTime = audio.currentTime || 0;
      const p = Math.min(Math.max(currentTime / duration, 0), 1);

      // Only update state if changed significantly (matches production threshold)
      if (
        Math.abs(p - lastProgressRef.current) > 0.001 ||
        Math.abs(currentTime - lastCurrentTimeRef.current) > 0.1
      ) {
        setProgress(p);
        setCurrentTime(currentTime);
        setDuration(duration);
        lastProgressRef.current = p;
        lastCurrentTimeRef.current = currentTime;
      }

      rafRef.current = requestAnimationFrame(animate);
    }

    rafRef.current = requestAnimationFrame(animate);
  }

  const onPlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !audioUrl) return;

    if (playState === "ended") {
      // Replay — audio already buffered, skip loading state
      stopAnimation();
      audio.currentTime = 0;
      setProgress(0);
      setPlayState("playing");
      setLabel(defaultLabel);
      audio.play().then(() => {
        startAnimation();
      }).catch(() => {
        setPlayState("idle");
        setLabel(defaultLabel);
      });
      return;
    }

    if (playState === "playing") {
      stopAnimation();
      audio.pause();
      setPlayState("paused");
      return;
    }

    // idle or paused → play
    if (!audio.src || audio.src !== audioUrl) {
      audio.src = audioUrl;
    }

    if (playState === "paused") {
      // Already buffered — resume directly, no loading flash
      setPlayState("playing");
      audio.play().then(() => {
        startAnimation();
      }).catch(() => {
        setPlayState("paused");
      });
      return;
    }

    // idle → first load, show loading state
    setLabel(LOADING_TEXT);
    setPlayState("loading");
    audio.play().then(() => {
      setPlayState("playing");
      setLabel(defaultLabel);
      startAnimation();
    }).catch(() => {
      setPlayState("idle");
      setLabel(defaultLabel);
    });
  }, [audioUrl, playState, defaultLabel]);

  const onCanPlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || audio.paused) return;
    // Playback started successfully (first load — play().then handles resume case)
    setPlayState("playing");
    setLabel(defaultLabel);
    startAnimation();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultLabel]);

  const onEnded = useCallback(() => {
    stopAnimation();
    setPlayState("ended");
    setProgress(1);
    setLabel(REPLAY_TEXT);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onError = useCallback(() => {
    stopAnimation();
    setPlayState("idle");
    setLabel(defaultLabel);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultLabel]);

  const onForward15 = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !audio.duration || isNaN(audio.duration)) return;
    const newTime = Math.min(audio.currentTime + 15, audio.duration);
    audio.currentTime = newTime;
    const p = newTime / audio.duration;
    setCurrentTime(newTime);
    setProgress(p);
    lastProgressRef.current = p;
    lastCurrentTimeRef.current = newTime;
  }, []);

  const onBackward15 = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !audio.duration || isNaN(audio.duration)) return;
    const newTime = Math.max(audio.currentTime - 15, 0);
    audio.currentTime = newTime;
    const p = newTime / audio.duration;
    setCurrentTime(newTime);
    setProgress(p);
    lastProgressRef.current = p;
    lastCurrentTimeRef.current = newTime;
  }, []);

  const onCycleSpeed = useCallback(() => {
    const audio = audioRef.current;
    speedIndexRef.current = (speedIndexRef.current + 1) % SPEEDS.length;
    const newSpeed = SPEEDS[speedIndexRef.current];
    setSpeed(newSpeed);
    if (audio) audio.playbackRate = newSpeed;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onWaveformSeek = useCallback((clientX: number, containerRect: DOMRect) => {
    const audio = audioRef.current;
    if (!audio) return;

    // Load src if not yet loaded (matches JSP setAudioSrc before seek)
    if (audio.src !== audioUrl && audioUrl) {
      audio.src = audioUrl;
    }

    const x = Math.min(Math.max(clientX - containerRect.left, 0), containerRect.width);
    const p = containerRect.width > 0 ? x / containerRect.width : 0;

    const dur = audio.duration && !isNaN(audio.duration) && audio.duration > 0
      ? audio.duration
      : 0;
    if (!dur) return;

    // Clamp: leave 0.25s padding at end (matches production clampTimeToPlayableRange)
    const padding = Math.min(0.25, dur * 0.02);
    const targetTime = Math.min(Math.max(p * dur, 0), dur - padding);

    audio.currentTime = targetTime;
    const clampedP = targetTime / dur;
    setProgress(clampedP);
    setCurrentTime(targetTime);
    setDuration(dur);
    lastProgressRef.current = clampedP;
    lastCurrentTimeRef.current = targetTime;

    // If not currently playing, switch to paused state so bars show colors
    if (playState === 'idle' || playState === 'ended') {
      setPlayState('paused');
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audioUrl, playState]);

  const onProgressSeek = useCallback((p: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.src !== audioUrl && audioUrl) {
      audio.src = audioUrl;
    }
    const dur = audio.duration && !isNaN(audio.duration) && audio.duration > 0 ? audio.duration : 0;
    if (!dur) return;
    const padding = Math.min(0.25, dur * 0.02);
    const targetTime = Math.min(Math.max(p * dur, 0), dur - padding);
    audio.currentTime = targetTime;
    const clampedP = targetTime / dur;
    setProgress(clampedP);
    setCurrentTime(targetTime);
    setDuration(dur);
    lastProgressRef.current = clampedP;
    lastCurrentTimeRef.current = targetTime;
    if (playState === 'idle' || playState === 'ended') {
      setPlayState('paused');
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audioUrl, playState]);

  // Cleanup on unmount
  useEffect(() => {
    return () => stopAnimation();
  }, []);

  return {
    playState,
    progress,
    currentTime,
    duration,
    speed,
    label,
    audioRef,
    onPlayPause,
    onEnded,
    onCanPlay,
    onError,
    onForward15,
    onBackward15,
    onCycleSpeed,
    onWaveformSeek,
    onProgressSeek,
  };
}
