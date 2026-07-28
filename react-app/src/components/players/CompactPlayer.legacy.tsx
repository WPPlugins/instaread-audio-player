// LEGACY — retired 2026-07-28. The `compact_player` slug now renders
// CompactV2Player (waveform layout) via PlayerPreview.tsx. This file is
// kept in-tree, unimported, so a rollback is one-line: swap the import
// + branch in PlayerPreview.tsx back to CompactPlayerLegacy. Do NOT
// import this from any live code — if it grows a real consumer, undo
// the legacy rename below to reclaim the name.
import { Backward15SVG, Forward15SVG } from './PlayerSVGs';
import type { PlayerDesignProps } from './AcousticPlayer';
import type { PlayState } from '../../hooks/useAudioPreview';

const GREY_LOGO = 'https://player.instaread.co/images/instaread_logo_grey.svg';
const WHITE_LOGO = 'https://player.instaread.co/images/instaread_logo_white.svg';

function getPlayIconClass(playState: PlayState): string {
  switch (playState) {
    case 'loading':  return 'play-icon-inner-container spinner provider-primary-background-spinner';
    case 'playing':  return 'play-icon-inner-container icon-pause';
    case 'ended':    return 'play-icon-inner-container icon-replay';
    default:         return 'play-icon-inner-container icon-playmbg';
  }
}

export function CompactPlayerLegacy({
  widgetClass,
  primaryColor,
  playerLabel,
  cssVars,
  isDark,
  controller,
  showAttribution,
}: PlayerDesignProps) {
  const playState = controller?.playState ?? 'idle';
  const progress = controller?.progress ?? 0;
  const currentTime = controller?.currentTime ?? 0;
  const duration = controller?.duration ?? 0;
  const speed = controller?.speed ?? 1;
  const showControls = playState === 'playing' || playState === 'paused';

  function fmt(s: number): string {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, '0')}`;
  }

  // Track fill gradient — same visual as production updateTrackColor()
  const pct = `${progress * 100}%`;
  const seekbarStyle: React.CSSProperties = {
    backgroundImage: `linear-gradient(to right, ${primaryColor} ${pct}, #6B7280 ${pct})`,
  };

  return (
    <div className={`instaread-widget ${widgetClass}`} style={cssVars}>
      {/* Audio section */}
      <div
        className="provider-secondary-background widget-audio-container"
        id="widget-audio-container"
      >
        <div className="widget-audio-inner-container">
          {/* Hidden audio element */}
          {controller && (
            <audio
              ref={controller.audioRef as React.RefObject<HTMLAudioElement>}
              onEnded={controller.onEnded}
              onCanPlay={controller.onCanPlay}
              onError={controller.onError}
              style={{ display: 'none' }}
            />
          )}

          {/* Play button */}
          <div
            id="buttonPlayPause"
            className="button-container pointer left-container clear-margin-top"
            onClick={controller?.onPlayPause}
            style={{ cursor: 'pointer' }}
          >
            <div className="circle-block">
              <div
                className="circular-button pointer provider-primary-background provider-primary-border-small"
                style={{ borderRadius: '32px' }}
              >
                <div className="play-icon-container">
                  <div id="playIcon" className={getPlayIconClass(playState)} />
                </div>
              </div>
            </div>
          </div>

          {/* Middle: label row → seekbar + controls row */}
          <div
            id="containerAudioPlayer"
            className="audioplayer-middle-container-1 clear-margin-top"
          >
            {/* Label — hidden once playing/paused */}
            <div
              id="audioPrimaryText"
              className="audio-primary-text clear-margin-top"
              style={{ display: showControls ? 'none' : 'block' }}
            >
              {playerLabel}
            </div>

            {/* Seekbar — shown when playing/paused; display:table matches JSP */}
            <div
              id="audioController"
              className="audio-control-1"
              style={{ display: showControls ? 'table' : 'none' }}
            >
              <div className="audio-display" id="audioPlaybar">
                <input
                  id="audioTrackProgress"
                  title="Scrub"
                  aria-label="progressbar"
                  className="flexible-seekbar provider-primary-seekbar"
                  type="range"
                  min={0}
                  max={1000}
                  value={Math.round(progress * 1000)}
                  style={seekbarStyle}
                  onChange={(e) => {
                    controller?.onProgressSeek(Number(e.target.value) / 1000);
                  }}
                />
              </div>
            </div>

            {/* Speed + time row — shown when playing/paused */}
            <div
              id="containerSpeed"
              className="clear-margin-top"
              style={{ display: showControls ? 'flex' : 'none', justifyContent: 'flex-end', alignItems: 'center' }}
            >
              <div
                className="speed-current-time-container"
                style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}
              >
                <p id="textTime" className="speed-current-time"
                  style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}
                >
                  <span id="current" className="current">{fmt(currentTime)}</span>
                  <span className="speed-current-time">&nbsp;/&nbsp;</span>
                  <span id="total" className="speed-current-time">{fmt(duration)}</span>
                </p>
              </div>
              <div className="audio_control_container">
                <div className="audio-contorls_c">
                  <div
                    id="backward15"
                    className="icon-backward_15 icon-audio-controls"
                    style={{ cursor: 'pointer' }}
                    onClick={controller?.onBackward15}
                  >
                    <Backward15SVG primaryColor={primaryColor} />
                  </div>
                  <button
                    id="audio_speed"
                    className="speed-text-hover"
                    title={`Speed ${speed}x`}
                    onClick={controller?.onCycleSpeed}
                    style={{
                      padding: '0.5px',
                      border: `1px solid ${primaryColor}`,
                      borderRadius: '2px',
                      color: primaryColor,
                      fontWeight: 500,
                      fontSize: '12px',
                      WebkitAppearance: 'none',
                      appearance: 'none',
                      textAlign: 'center',
                      backgroundColor: '#ffffff',
                      width: '32px',
                      height: '18px',
                      cursor: 'pointer',
                    }}
                  >
                    {speed}x
                  </button>
                  <div
                    id="farward15"
                    className="icon-farward_15 icon-audio-controls"
                    style={{ cursor: 'pointer' }}
                    onClick={controller?.onForward15}
                  >
                    <Forward15SVG primaryColor={primaryColor} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Powered by Instaread — opt-in only (WP.org guideline compliance) */}
        {showAttribution && (
          <div className="pby-container" id="instalogo">
            <a title="Powered by Instaread">
              <img
                className="pb-instaread-logo"
                src={isDark ? WHITE_LOGO : GREY_LOGO}
                alt="Instaread Logo"
              />
            </a>
          </div>
        )}
      </div>

      {/* Ad section */}
      <div className="widget-ads-container" id="widget-ads-container">
        <div className="widget-ad-container pointer">
          <div className="widget-ad-inner-container" id="widget-ad-inner-container">
            <div className="default-instaread-ad-container" id="default-instaread-ad-container" style={{ display: 'none' }}>
              <a className="provider-primary">
                <img
                  className="instaread-logo"
                  src={WHITE_LOGO}
                  alt="Instaread Logo"
                />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
