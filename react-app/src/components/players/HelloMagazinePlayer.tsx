// Slim Player (custom design `custom_hellomagazine`) — dashboard preview.
//
// Port of player-ui hellomagazine_player.jsp + css/hellomagazine_player.1.1.7.css
// + js/hellomagazine_player.1.0.10.js (createStaticWaveform). Keep it in sync
// with those files: the JSP is the source of truth.
//
//   desktop: one 69px row (1px #E6E6E6 border, 5px padding, bg #F7F7F7):
//            [46px play circle] 10px [LABEL] 16px [waves 57px band, fills row]
//   mobile:  60px, 2-column grid: play circle | label on top, 30px waves under
//
// Every class is prefixed `irhm-` so the shared preview stylesheet's
// widget rules (.instaread-widget-*, #widget-audio-container, .waveform-bar)
// don't apply. Mobile/desktop come from the preview variant, not a media
// query, because the WordPress admin viewport is always wide.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { PlayerDesignProps } from './AcousticPlayer';
import type { PlayState } from '../../hooks/useAudioPreview';

const GREY_LOGO = 'https://player.instaread.co/images/instaread_logo_grey.svg';
const PAUSE_ICON = 'https://player.instaread.co/images/icon-pause.png';
const REPLAY_ICON = 'https://player.instaread.co/images/icon-replay.png';
// White play triangle from the CSS (.icon-playmbg); the red circle is the button itself.
const PLAY_ICON =
  `url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="25" height="25" viewBox="0 0 35 35" fill="none"><path d="M23.4502 17.8499L14.7002 11.8999V23.7999L23.4502 17.8499Z" fill="white"/></svg>')`;

// createStaticWaveform: one cycle of heights from the original SVG waveform.
const SVG_PATTERN = [
  11.92, 25.44, 77.18, 37.68, 44.08, 84.44, 8.36, 47.28, 16.66, 93.96,
  15.04, 123.82, 63.84, 31.72, 14.94, 60.36, 33.32, 16.66, 63.84, 13.38,
  46.72, 33.32, 42.7, 8.36, 31.62, 26.66, 14.9, 48.38, 105.34, 33.44,
  53.3, 61.51, 33.15, 23.14, 43.48, 83.22, 106.3, 53.3, 93.92, 150,
  104.82, 31.62, 44.88, 34.96, 100.35, 132.68, 112.66,
];
const BAR_WIDTH = 4;

/** Bar heights exactly as createStaticWaveform computes them (no DB waveform_bar_height in the plugin). */
function barHeights(barCount: number, containerHeight: number): number[] {
  const ceiling = Math.max(8, containerHeight - 4);
  const fillRatio = containerHeight <= 30 ? 0.95 : 0.8;
  const maxBarHeight = Math.round(ceiling * fillRatio);
  const scaleFactor = maxBarHeight / 150;
  const minBarHeight = Math.round(maxBarHeight * 0.32);
  const baseBarHeight = Math.round(maxBarHeight * 0.2);
  return Array.from({ length: barCount }, (_, i) => {
    const scaled = Math.floor(SVG_PATTERN[i % SVG_PATTERN.length] * scaleFactor);
    return Math.min(ceiling, Math.max(minBarHeight, scaled + baseBarHeight));
  });
}

function iconFor(playState: PlayState): { className: string; image?: string } {
  switch (playState) {
    case 'loading': return { className: 'irhm-spinner' };
    case 'playing': return { className: 'irhm-icon', image: `url('${PAUSE_ICON}')` };
    case 'ended': return { className: 'irhm-icon', image: `url('${REPLAY_ICON}')` };
    default: return { className: 'irhm-icon irhm-icon--play', image: PLAY_ICON };
  }
}

const STYLES = `
.irhm {
  position: relative;
  width: 100%;
  height: 69px;
  box-sizing: border-box;
  background-color: #F7F7F7;
  border: 1px solid #E6E6E6;
  padding: 5px;
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10px;
}
.irhm-btn {
  flex: 0 0 auto;
  height: 50px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.irhm-circle {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  background-color: var(--primary-color);
  box-shadow: 0 1px 8px color-mix(in srgb, var(--primary-color) 50%, transparent);
  display: flex;
  align-items: center;
  justify-content: center;
}
.irhm-btn:hover .irhm-circle { opacity: 0.8; }
.irhm-icon {
  width: 46px;
  height: 46px;
  background-repeat: no-repeat;
  background-position: center center;
  background-size: 22px 22px;
}
.irhm-icon--play { background-size: 46px 46px; }
.irhm-spinner {
  position: relative;
  width: 40px;
  height: 40px;
  margin: 3px;
  border-radius: 50%;
  background: linear-gradient(to right, #ffffff 16%, rgba(226, 245, 255, 0) 58%);
  animation: irhm-spin 1.4s infinite linear;
}
.irhm-spinner::before {
  content: "";
  position: absolute;
  top: 0;
  left: 0;
  width: 50%;
  height: 50%;
  background: #ffffff;
  border-radius: 100% 0 0;
}
.irhm-spinner::after {
  content: "";
  position: absolute;
  top: 0; left: 0; right: 0; bottom: 0;
  margin: auto;
  width: 50%;
  height: 50%;
  border-radius: 50%;
  background: var(--primary-color);
}
@keyframes irhm-spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
.irhm-label {
  flex: 0 0 auto;
  height: 13px;
  display: flex;
  align-items: center;
  white-space: nowrap;
  color: #000;
  font-family: "Montserrat", sans-serif;
  font-style: normal;
  font-weight: 600;
  font-size: 14px;
  line-height: 160%;
  letter-spacing: 0;
  text-transform: uppercase;
}
.irhm-waves {
  flex: 1 1 auto;
  min-width: 0;
  margin-left: 6px;
  height: 57px;
  overflow: hidden;
  display: flex;
  align-items: center;
  cursor: pointer;
}
.irhm-wave {
  width: 100%;
  height: 57px;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 3px;
  user-select: none;
}
.irhm-bar {
  position: relative;
  flex-shrink: 0;
  width: 4px;
  border-radius: 999px;
  overflow: hidden;
  pointer-events: none;
  background-color: var(--track-unfinished-bg-color, var(--primary-color));
  transition: background-color 0.4s ease, opacity 0.3s ease, transform 0.2s ease;
  animation: irhm-fade-in 0.3s ease-in-out;
}
@keyframes irhm-fade-in {
  0% { opacity: 0; transform: scaleY(0.5); }
  100% { opacity: 1; transform: scaleY(1); }
}
.irhm-bar--played { background-color: var(--primary-color); }
.irhm-bar--filling::before {
  content: "";
  position: absolute;
  top: 0; left: 0; bottom: 0;
  width: var(--fill-percentage, 0%);
  background-color: var(--primary-color);
  border-radius: 999px;
  transition: width 0.15s ease;
}
/* Logo: fixed pixel offsets (no font/line-box dependence — the WP admin's
   fonts and Tailwind preflight shift any baseline-based placement). These are
   where the JSP's logo actually lands inside its iframe:
     desktop: .pby-container bottom:-4px right:5px, img 7px with
              margin-bottom 3px / margin-right 8px on a default 16px line
              -> img bottom ~3px above the padding edge, 13px from the right
     mobile:  bottom:1px right:5px, img 8px, margin-bottom -4px / right 5px
              -> img bottom ~1px above the padding edge, 10px from the right */
.irhm-logo {
  position: absolute;
  right: 13px;
  bottom: 3px;
  cursor: pointer;
  line-height: 0;
  font-size: 0;
}
.irhm-logo a { display: block; line-height: 0; }
.irhm-logo img {
  display: block;
  max-width: none;
  width: auto;
  height: 7px;
  margin: 0;
  opacity: 0.2;
}

/* mobile (<=599px in the JSP): stacked grid */
.irhm--mobile {
  height: 60px;
  display: grid;
  grid-template-columns: 50px minmax(0, 1fr);
  grid-template-areas: "btn text" "btn waves";
  column-gap: 10px;
  row-gap: 0;
  align-content: center;
  align-items: center;
}
.irhm--mobile .irhm-btn { grid-area: btn; }
.irhm--mobile .irhm-label { grid-area: text; align-self: end; font-size: 12px; }
.irhm--mobile .irhm-waves { grid-area: waves; align-self: start; margin-left: 0; width: 100%; height: 30px; }
.irhm--mobile .irhm-wave { height: 30px; gap: 2px; }
.irhm--mobile .irhm-logo { right: 10px; bottom: 1px; }
.irhm--mobile .irhm-logo img { height: 8px; }
`;

export function HelloMagazinePlayer({
  widgetClass,
  playerLabel,
  cssVars,
  controller,
  showAttribution,
}: PlayerDesignProps) {
  const isMobile = widgetClass === 'instaread-widget-mobile';
  const waveHeight = isMobile ? 30 : 57;
  const barGap = isMobile ? 2 : 3;

  const playState = controller?.playState ?? 'idle';
  const rawProgress = controller?.progress ?? 0;

  // Bar count follows the live waves width, like createStaticWaveform.
  const wavesRef = useRef<HTMLDivElement | null>(null);
  const [barCount, setBarCount] = useState(isMobile ? 30 : 80);
  useEffect(() => {
    const el = wavesRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.getBoundingClientRect().width || el.offsetWidth || 300;
      setBarCount(Math.max(1, Math.floor(w / (BAR_WIDTH + barGap))));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [barGap]);

  // JSP play() re-runs createStaticWaveform() every time playback starts
  // (first play and resume), so the bars are rebuilt and their fade-in
  // ripple plays again. Bump a key on each switch into 'playing' to remount
  // the bars the same way.
  const [waveKey, setWaveKey] = useState(0);
  const prevPlayStateRef = useRef<PlayState>(playState);
  useEffect(() => {
    if (playState === 'playing' && prevPlayStateRef.current !== 'playing') {
      setWaveKey((k) => k + 1);
    }
    prevPlayStateRef.current = playState;
  }, [playState]);

  const heights = barHeights(barCount, waveHeight);

  // updateStaticWaveformProgress: snap to complete within ~1.5 bars of the end.
  let p = Math.min(Math.max(rawProgress, 0), 1);
  if (p >= Math.max(0.985, 1 - 1.5 / heights.length)) p = 1;
  const exact = p * heights.length;
  const fullyPlayed = Math.floor(exact);
  const fillPct = (exact - fullyPlayed) * 100;

  const seekAt = useCallback((clientX: number) => {
    const rect = wavesRef.current?.getBoundingClientRect();
    if (rect && controller?.onWaveformSeek) controller.onWaveformSeek(clientX, rect);
  }, [controller]);

  const onMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    seekAt(e.clientX);
    const onMove = (ev: MouseEvent) => seekAt(ev.clientX);
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  }, [seekAt]);

  const icon = iconFor(playState);

  return (
    <>
      {/* The JSP loads Montserrat 500/600 the same way. */}
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Montserrat:wght@500;600&display=swap"
      />
      <style>{STYLES}</style>
      <div className={`irhm ${isMobile ? 'irhm--mobile' : ''}`} style={cssVars}>
        {controller && (
          <audio
            ref={controller.audioRef as React.RefObject<HTMLAudioElement>}
            onEnded={controller.onEnded}
            onCanPlay={controller.onCanPlay}
            onError={controller.onError}
            style={{ display: 'none' }}
          />
        )}

        <div className="irhm-btn" title="Play/Pause" onClick={controller?.onPlayPause}>
          <div className="irhm-circle">
            <div
              className={icon.className}
              style={icon.image ? { backgroundImage: icon.image } : undefined}
            />
          </div>
        </div>

        <div className="irhm-label">{playerLabel}</div>

        <div className="irhm-waves" ref={wavesRef} title="Scrub" onMouseDown={onMouseDown}>
          <div className="irhm-wave" role="presentation" key={waveKey}>
            {heights.map((h, i) => {
              const style: React.CSSProperties & Record<string, string> = {
                height: `${h}px`,
                animationDelay: `${i * 2}ms`,
              };
              let className = 'irhm-bar';
              if (i < fullyPlayed) {
                className += ' irhm-bar--played';
              } else if (i === fullyPlayed) {
                className += ' irhm-bar--filling';
                style['--fill-percentage'] = `${Math.max(0, fillPct)}%`;
              }
              return <div key={i} className={className} style={style} />;
            })}
          </div>
        </div>

        {/* Powered by Instaread — opt-in only, same as the other previews */}
        {showAttribution && (
          <div className="irhm-logo">
            <a title="Powered by Instaread">
              <img src={GREY_LOGO} alt="Instaread Logo" />
            </a>
          </div>
        )}
      </div>
    </>
  );
}
