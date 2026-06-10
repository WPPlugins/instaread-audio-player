// Waveform bars — matches production JSP createStaticWaveform exactly:
//   barWidth=4px, barGap=3px → barCount = floor(containerWidth / 7)
//   height = max(16, floor(svgH * maxBarHeight / 150) + 10)
//   containerHeight from #audioWaveform clientHeight, maxBarHeight = containerHeight - 2

import { useRef, useCallback, useState, useEffect } from 'react';
import type { PlayState } from '../../hooks/useAudioPreview';

const SVG_PATTERN = [
  11.92, 25.44, 77.18, 37.68, 44.08, 84.44, 8.36, 47.28, 16.66, 93.96,
  15.04, 123.82, 63.84, 31.72, 14.94, 60.36, 33.32, 16.66, 63.84, 13.38,
  46.72, 33.32, 42.7, 8.36, 31.62, 26.66, 14.9, 48.38, 105.34, 33.44,
  53.3, 61.51, 33.15, 23.14, 43.48, 83.22, 106.3, 53.3, 93.92, 150,
  104.82, 31.62, 44.88, 34.96, 100.35, 132.68, 112.66,
];

const BAR_WIDTH = 4;
const BAR_GAP = 3;

function computeHeights(maxBarHeight: number, barCount: number): number[] {
  return Array.from({ length: barCount }, (_, i) => {
    const svgH = SVG_PATTERN[i % SVG_PATTERN.length];
    return Math.max(16, Math.floor(svgH * maxBarHeight / 150) + 10);
  });
}

interface WaveformBarsProps {
  isMobile?: boolean;
  progress?: number;
  playState?: PlayState;
  onSeek?: (clientX: number, rect: DOMRect) => void;
}

export function WaveformBars({ isMobile = false, progress = 0, playState = 'idle', onSeek }: WaveformBarsProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);
  const dragStartX = useRef(0);

  // Measure container to compute exact bar count — matches JSP createStaticWaveform
  // ResizeObserver fires after CSS (including @media) applies, so offsetHeight is correct
  const [barCount, setBarCount] = useState(54); // default desktop estimate
  const [maxBarHeight, setMaxBarHeight] = useState(isMobile ? 48 : 43);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const measure = () => {
      const w = el.getBoundingClientRect().width || el.offsetWidth || 300;
      const h = el.offsetHeight || (isMobile ? 50 : 45);
      const count = Math.max(1, Math.floor(w / (BAR_WIDTH + BAR_GAP)));
      setBarCount(count);
      setMaxBarHeight(Math.max(16, h - 2));
    };

    measure();

    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const heights = computeHeights(maxBarHeight, barCount);
  const totalBars = heights.length;
  const hasEverPlayed = playState !== 'idle' && playState !== 'loading';

  const exactPosition = progress * totalBars;
  const fullyPlayedCount = Math.floor(exactPosition);
  const activeBarIndex = fullyPlayedCount;
  const fillPercentage = (exactPosition - fullyPlayedCount) * 100;

  const handleSeekAt = useCallback((clientX: number) => {
    if (!onSeek) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (rect) onSeek(clientX, rect);
  }, [onSeek]);

  const onMouseDown = useCallback((e: React.MouseEvent) => {
    handleSeekAt(e.clientX);
    isDraggingRef.current = true;
    dragStartX.current = e.clientX;
    e.preventDefault();
    e.stopPropagation();

    const onMouseMove = (ev: MouseEvent) => {
      if (!isDraggingRef.current) return;
      handleSeekAt(ev.clientX);
      ev.preventDefault();
    };
    const onMouseUp = () => {
      isDraggingRef.current = false;
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  }, [handleSeekAt]);

  return (
    <div
      id="audioWaveform"
      role="presentation"
      ref={containerRef}
      style={{ cursor: onSeek ? 'pointer' : undefined }}
      onMouseDown={onSeek ? onMouseDown : undefined}
    >
      {heights.map((h, i) => {
        let className = 'waveform-bar';
        const style: React.CSSProperties & Record<string, string> = {
          height: `${h}px`,
          animationDelay: `${i * 2}ms`,
        };

        if (hasEverPlayed) {
          if (i < fullyPlayedCount) {
            className += ' played';
            style['--fill-percentage'] = '100%';
          } else if (i === activeBarIndex && fillPercentage > 0) {
            className += ' filling';
            style['--fill-percentage'] = `${Math.max(0, fillPercentage)}%`;
          } else {
            style.backgroundColor = 'var(--track-unfinished-bg-color)';
            style['--fill-percentage'] = '0%';
          }
        }

        return (
          <div
            key={i}
            className={className}
            style={style}
          />
        );
      })}
    </div>
  );
}
