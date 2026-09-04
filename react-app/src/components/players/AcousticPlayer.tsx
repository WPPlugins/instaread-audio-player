import { WaveformBars } from './WaveformBars';
import { Backward15SVG, Forward15SVG } from './PlayerSVGs';
import type { AudioPreviewController, PlayState } from '../../hooks/useAudioPreview';

export interface PlayerDesignProps {
  widgetClass: string;
  primaryColor: string;
  playerLabel: string;
  advertisementText: string;
  cssVars: React.CSSProperties;
  isDark: boolean;
  controller?: AudioPreviewController;
  showAttribution?: boolean;
  /**
   * Ad-free variant. When true the `.parent-ad-container` (display-ad
   * sponsored block + advertisementText row) is dropped from the DOM
   * entirely. The waveform naturally extends to fill the freed
   * horizontal space because the outer `.instaread-audio-player`
   * uses flexbox — no width math needed here.
   *
   * Wired from PlayerPreview.tsx when the customer picks a design
   * slug ending in `_ad_free` (compact_player_ad_free,
   * acoustic_player_ad_free, compact_acoustic_player_ad_free).
   */
  isAdFree?: boolean;
}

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

export function AcousticPlayer({
  widgetClass,
  primaryColor,
  playerLabel,
  advertisementText,
  cssVars,
  isDark,
  controller,
  showAttribution,
  isAdFree,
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

  return (
    <div className={`instaread-widget ${widgetClass}`} style={cssVars}>
      {/* Audio section */}
      <div
        className="provider-secondary-background widget-audio-container"
        id="widget-audio-container"
      >
        {/* Label — absolutely positioned at top; hidden once controls appear */}
        <div
          className="audio-primary-text clear-margin-top"
          id="audioPrimaryText"
          style={{ display: showControls ? 'none' : 'flex' }}
        >
          {playerLabel}
        </div>

        {/* Controls row — absolutely positioned at same top slot as label; shown when playing/paused */}
        <div className="audio-controls-row" style={{ display: showControls ? 'flex' : 'none', justifyContent: 'space-between' }}>
          <div
            className="audio_control_containers"
            id="audio_control_container"
            style={{ display: 'table', width: '72%' }}
          >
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
          <div id="containerSpeed" className="clear-margin-top" style={{ display: 'block' }}>
            <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', height: '100%' }}>
              <p id="textTime" className="speed-current-time" style={{ display: 'block' }}>
                <span id="current" className="current">{fmt(currentTime)}</span>
                <span className="speed-current-time" style={{ marginRight: 0 }}>/</span>
                <span id="total" className="speed-current-time">{fmt(duration)}</span>
              </p>
            </div>
          </div>
        </div>

        {/* Main player row: play button + waveform */}
        <div className="widget-audio-inner-container">
          {/* Hidden audio element — controlled by parent via ref */}
          {controller && (
            <audio
              ref={controller.audioRef as React.RefObject<HTMLAudioElement>}
              onEnded={controller.onEnded}
              onCanPlay={controller.onCanPlay}
              onError={controller.onError}
              style={{ display: 'none' }}
            />
          )}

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

          <div
            id="containerAudioPlayer"
            className="audioplayer-middle-container-1 clear-margin-top"
            style={{ cursor: 'pointer' }}
          >
            <div
              id="audioTrackProgressWrapper"
              title="Scrub"
              aria-label="progressbar"
              className="flexible-seekbar provider-primary-seekbar audioPrimaryWaves"
            >
              <WaveformBars
                isMobile={widgetClass === 'instaread-widget-mobile'}
                progress={progress}
                playState={playState}
                onSeek={controller?.onWaveformSeek}
              />
              <input
                id="audioTrackProgress"
                type="range"
                defaultValue={0}
                min={0}
                max={0}
                style={{ display: 'none' }}
                aria-hidden="true"
                readOnly
              />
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

      {/* Ad section — dropped entirely for ad-free variants so the
          waveform extends full-width via the outer flex container. */}
      {!isAdFree && (
        <div className="parent-ad-container">
          <div className="advertisementText">{advertisementText}</div>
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
      )}
    </div>
  );
}
