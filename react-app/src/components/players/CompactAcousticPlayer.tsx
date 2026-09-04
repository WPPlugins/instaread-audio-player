import { WaveformBars } from './WaveformBars';
import { Backward15SVG, Forward15SVG } from './PlayerSVGs';
import type { AudioPreviewController, PlayState } from '../../hooks/useAudioPreview';
import type { PlayerDesignProps } from './AcousticPlayer';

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

export function CompactAcousticPlayer({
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
  const isMobile = widgetClass === 'instaread-widget-mobile';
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
      <div
        className="provider-secondary-background widget-audio-container"
        id="widget-audio-container"
      >
        {/* Label */}
        <div
          className="audio-primary-text clear-margin-top"
          id="audioPrimaryText"
          style={{ display: showControls ? 'none' : 'flex' }}
        >
          {playerLabel}
        </div>

        {/* Controls row — shown when playing/paused */}
        <div
          className="audio-controls-row"
          style={{ display: showControls ? 'flex' : 'none', justifyContent: 'space-between' }}
        >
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

        {/* Main row: play button + waveform */}
        <div className="widget-audio-inner-container">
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
                isMobile={isMobile}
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

        {/* Powered by Instaread logo — opt-in only (WP.org guideline compliance) */}
        {showAttribution && !isMobile && (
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
          waveform above extends full-width (its flex container
          reclaims the ad column's space automatically). The mobile
          layout's "Sponsored By" attribution logo also lives inside
          this block, so ad-free suppresses that too — attribution
          moves to the caller's opt-in slot if needed. */}
      {!isAdFree && (
        <div className="parent-ad-container">
        {isMobile ? (
          /* Mobile: ad first, then Sponsored By + logo below (JSP .logo div pattern) */
          <>
            <div className="widget-ads-container" id="widget-ads-container">
              <div className="widget-ad-container pointer">
                <div className="widget-ad-inner-container" id="widget-ad-inner-container">
                  <div className="default-instaread-ad-container" id="default-instaread-ad-container" style={{ display: 'none' }}>
                    <a className="provider-primary">
                      <img className="instaread-logo" src={WHITE_LOGO} alt="Instaread Logo" />
                    </a>
                  </div>
                </div>
              </div>
            </div>
            <div className="logo">
              <div className="advertisementText">{advertisementText}</div>
              {showAttribution && (
                <div className="pby-container">
                  <a title="Powered by Instaread">
                    <img className="pb-instaread-logo" src={isDark ? WHITE_LOGO : GREY_LOGO} alt="Instaread Logo" />
                  </a>
                </div>
              )}
            </div>
          </>
        ) : (
          /* Desktop: matches AcousticPlayer — advertisementText first, then ad */
          <>
            <div className="advertisementText">{advertisementText}</div>
            <div className="widget-ads-container" id="widget-ads-container">
              <div className="widget-ad-container pointer">
                <div className="widget-ad-inner-container" id="widget-ad-inner-container">
                  <div className="default-instaread-ad-container" id="default-instaread-ad-container" style={{ display: 'none' }}>
                    <a className="provider-primary">
                      <img className="instaread-logo" src={WHITE_LOGO} alt="Instaread Logo" />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
        </div>
      )}
    </div>
  );
}
