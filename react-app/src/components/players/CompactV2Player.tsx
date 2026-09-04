// Compact Player V2 — same layout as CompactPlayer, but the range-input
// seekbar is replaced with the full-width dynamic waveform that
// AcousticPlayer already uses (via WaveformBars). The customer picks
// this design from the dashboard's design picker (`compact_player_v2`
// slug); legacy `compact_player` continues to render CompactPlayer
// unchanged.
//
// CSS override: the legacy compact widget's .audioPrimaryWaves slot is
// pinned at 180px in the shared stylesheet — bars would render inside
// that fixed box and look wrong. We inject a scoped override
// (.design-compact_player_v2 .audioPrimaryWaves) that flexes the slot
// to fill the space between the play button and the controls, and
// gives it enough vertical room for the bars. Scoping to the design
// class keeps the legacy compact untouched.

import { WaveformBars } from './WaveformBars';
import { Backward15SVG, Forward15SVG } from './PlayerSVGs';
import type { PlayerDesignProps } from './AcousticPlayer';
import type { PlayState } from '../../hooks/useAudioPreview';

const GREY_LOGO = 'https://player.instaread.co/images/instaread_logo_grey.svg';
const WHITE_LOGO = 'https://player.instaread.co/images/instaread_logo_white.svg';

function getPlayIconClass(playState: PlayState): string {
    switch (playState) {
        case 'loading': return 'play-icon-inner-container spinner provider-primary-background-spinner';
        case 'playing': return 'play-icon-inner-container icon-pause';
        case 'ended': return 'play-icon-inner-container icon-replay';
        default: return 'play-icon-inner-container icon-playmbg';
    }
}

export function CompactV2Player({
    widgetClass,
    primaryColor,
    playerLabel,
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
            {/* Scoped CSS override — every rule here is prefixed with
                .design-compact_player_v2 so legacy compact is untouched.
                Two concerns:
                (1) Layout: the shared stylesheet caps .audioPrimaryWaves at
                    180px (a legacy static-SVG slot). WaveformBars uses a
                    ResizeObserver to fill its container, so we free the slot
                    to flex-grow across the middle container.
                (2) Visibility: .design-compact_player_v2 gets a dark widget
                    background from the shared stylesheet (line 1247 area);
                    .design-compact_player_v2 doesn't inherit that, so the
                    widget falls back to the base white background. White
                    waveform bars on a white widget = invisible. Give V2 the
                    same dark widget context as legacy compact so the default
                    light-colored bars render clearly. Customers who want a
                    light widget can pick acoustic instead. */}
            <style>{`
              /* Layout — waveform fills the middle container */
              .design-compact_player_v2 .audioPrimaryWaves {
                width: 100% !important;
                max-width: none !important;
                height: 44px !important;
                display: flex;
                align-items: center;
                gap: 3px;
              }
              .design-compact_player_v2 .audioplayer-middle-container-1 {
                flex: 1 1 auto;
                min-width: 0;
              }
              .design-compact_player_v2 #audioWaveform {
                width: 100%;
                height: 44px;
                display: flex;
                align-items: center;
                gap: 3px;
              }

              /* Widget chrome — INTENTIONALLY do NOT force a dark background.
                 The PlayerConfiguration copy tells customers the default is a
                 white widget with dark waveform + black label, matching
                 acoustic. Legacy compact_player DID have a dark widget from
                 the shared stylesheet, but V2's whole story is "compact
                 layout, acoustic-style waves" — so it inherits the base
                 (white) widget background from the shared stylesheet. That
                 keeps --player-label-color (#000000 default) legible and
                 makes --initial-waveform-color (dark by default, e.g. the
                 auto-derived #C983EC light-purple from primary #9266D8)
                 visible on white. */

              /* Widget + audio-container heights — MIRROR the JSP source
                 (therace-comapct-with-waves.jsp) verbatim. The JSP is the
                 canonical spec for the compact design, NOT the shared
                 stylesheet's variant. Without these, V2 inherits the base
                 acoustic widget height and towers over the compact intent. */

              /* Controls container — absolute-positioned at the TOP of
                 #widget-audio-container so backward15 / 1x / forward15 +
                 timestamps sit ABOVE the waves (JSP line 899-923).
                 Without this, the controls end up below the wave in DOM
                 order and visually stack under it. */
              .design-compact_player_v2 .controls-container {
                font-size: 10px;
                position: absolute;
                top: 0;
                left: 0;
                width: 100%;
                align-items: center;
                box-sizing: border-box;
                padding-left: 0rem;
              }
              .design-compact_player_v2 .instaread-widget-mobile .controls-container {
                height: 27px !important;
                justify-content: space-around !important;
              }
              @media (min-width: 600px) {
                .design-compact_player_v2 .instaread-widget-desktop .controls-container {
                  height: 10px !important;
                  justify-content: space-between !important;
                }
              }
              /* Speed / timestamps text color inside controls */
              .design-compact_player_v2 .controls-container .speed-current-time,
              .design-compact_player_v2 .controls-container #textTime,
              .design-compact_player_v2 .controls-container #current,
              .design-compact_player_v2 .controls-container #total {
                color: var(--speed-time-current-color, #000000) !important;
              }
              /* audio-contorls_c: keep backward / speed / forward in a row */
              .design-compact_player_v2 .audio-contorls_c {
                display: flex;
                align-items: center;
                gap: 8px;
              }
              @media (min-width: 600px) {
                .instaread-player-slot .instaread-widget-desktop .audio-contorls_c {
                  display: flex;
                  align-items: center;
                  justify-content: center;
                  gap: 1.2em;
                  margin-left: 43px;
                }
              }

              /* Mobile — JSP lines ~412-424 (widget-audio-container),
                 ~421-429 (instaread-widget-mobile),
                 ~394-402 (widget-ads-container),
                 ~403-409 (parent-ad-container) */
              .design-compact_player_v2 .instaread-widget-mobile {
                width: 99% !important;
                height: 138.4px !important;
              }
              .design-compact_player_v2 .instaread-widget-mobile .widget-audio-container {
                height: 94px !important;
                padding-top: 12px !important;
                position: relative !important;
              }
              .design-compact_player_v2 .instaread-widget-mobile .widget-ads-container {
                width: 320px !important;
                min-width: 320px !important;
                height: 50px !important;
                display: flex !important;
                justify-content: center !important;
                align-items: center !important;
                position: relative !important;
              }
              .design-compact_player_v2 .instaread-widget-mobile .parent-ad-container {
                display: flex !important;
                justify-content: center !important;
                align-items: center !important;
                flex-direction: column !important;
                margin-top: -7px !important;
              }
              /* Play button: 40x40 on mobile too (shared stylesheet default
                 is 50x50 via .circular-button; icon classes also default to
                 50x50). Match circular-button + play-icon-inner-container +
                 icon-playmbg/pause/replay so the icon fits the button. */
              .design-compact_player_v2 .instaread-widget-mobile .circular-button {
                height: 40px !important;
                width: 40px !important;
              }
              .design-compact_player_v2 .instaread-widget-mobile .play-icon-inner-container {
                height: 40px !important;
                width: 40px !important;
              }
              .design-compact_player_v2 .instaread-widget-mobile .icon-playmbg,
              .design-compact_player_v2 .instaread-widget-mobile .icon-pause,
              .design-compact_player_v2 .instaread-widget-mobile .icon-replay {
                height: 40px !important;
                width: 40px !important;
              }
              /* Mobile label + waveform layout — label absolutely positioned
                 at top-left (like JSP line ~573-584), waveform fills middle.
                 NOTE: do NOT set display here. JSX drives show/hide via
                 the inline style prop (display: showControls ? none : flex),
                 and an !important in CSS would defeat that toggle so the
                 label wouldn't hide when the user clicks Play. */
              .design-compact_player_v2 .instaread-widget-mobile .audio-primary-text {
                font-size: 14px !important;
                position: absolute !important;
                top: 0 !important;
                left: 0 !important;
                width: 100% !important;
                align-items: center !important;
                box-sizing: border-box !important;
                height: 22px !important;
                padding-left: 1.2rem !important;
              }
              .instaread-player-slot .instaread-widget-mobile .pby-container {
                cursor: pointer !important;
                z-index: 9999 !important;
                position: absolute !important;
                right: 2.14% !important;
                bottom: -9px !important;
              }
              .instaread-player-slot .instaread-widget-mobile .pby-container .pb-instaread-logo {
                width: auto !important;
                opacity: 0.2 !important;
                height: 11px !important;
              }

              /* Desktop — JSP @media (min-width:600px) line ~704-864 */
              @media (min-width: 600px) {
                /* Neutralize shared stylesheet line 27:
                     .instaread-audio-player:not(.design-compact_player_v2)
                     .instaread-widget-desktop #widget-audio-container
                     height: 150px
                   That rule matches V2 (V2's class is design-compact_player_v2,
                   NOT design-compact_player_v2) and stretches the audio pane to
                   150px, pushing the play button + waves to the bottom of
                   the widget. Reset with height: unset so our own
                   padding-top:82px rule sizes the pane naturally. */
                .design-compact_player_v2 .instaread-widget-desktop #widget-audio-container {
                  height: unset !important;
                }
                .design-compact_player_v2 .instaread-widget-desktop {
                  width: 638.4px !important;
                  height: 78.4px !important;
                  display: flex !important;
                  flex-direction: row !important;
                  align-items: center !important;
                }
                .design-compact_player_v2 .instaread-widget-desktop #widget-audio-container {
                  width: 48% !important;
                  padding: 0px 10px !important;
                  min-width: 278.4px !important;
                  border-bottom: 0 !important;
                  position: relative !important;
                  padding-top: 14px !important;
                  padding-left: 0px !important;
                }
                .design-compact_player_v2 .instaread-widget-desktop .parent-ad-container {
                  width: 52% !important;
                  padding: 0px 10px !important;
                  border-bottom: 0 !important;
                  height: 132px !important;
                  padding-left: 0px !important;
                  margin-top: 10px !important;
                }
                /* Play button: 40x40 on desktop (shared stylesheet line 867
                   forces 50x50). Inner play-icon-inner-container + icon
                   background classes (icon-playmbg / icon-pause / icon-replay)
                   are sized in the shared stylesheet at 50x50 too (line 262+)
                   — match them all to 40x40 so the icon fits the button. */
                .design-compact_player_v2 .instaread-widget-desktop .circular-button {
                  height: 40px !important;
                  width: 40px !important;
                }
                .design-compact_player_v2 .instaread-widget-desktop .play-icon-inner-container {
                  height: 40px !important;
                  width: 40px !important;
                }
                .design-compact_player_v2 .instaread-widget-desktop .icon-playmbg,
                .design-compact_player_v2 .instaread-widget-desktop .icon-pause,
                .design-compact_player_v2 .instaread-widget-desktop .icon-replay {
                  height: 40px !important;
                  width: 40px !important;
                }
                /* Powered-by-Instaread logo position + opacity on desktop */
                .design-compact_player_v2 .instaread-widget-desktop .pby-container {
                  cursor: pointer !important;
                  z-index: 9999 !important;
                  position: absolute !important;
                  right: -10.8% !important;
                  bottom: -5px !important;
                }
                .design-compact_player_v2 .instaread-widget-desktop .pby-container .pb-instaread-logo {
                  opacity: 0.2 !important;
                  height: 11px !important;
                  width: auto !important;
                }
                /* Label absolutely positioned at top (JSP ~827-837) so the
                   play button + waveform (which sit inside .widget-audio-
                   inner-container BELOW padding-top:82px) get their own
                   horizontal row. Without this the label + play stack
                   vertically. */
                .design-compact_player_v2 .instaread-widget-desktop .audio-primary-text {
                  font-size: 14px !important;
                  position: absolute !important;
                  top: 0 !important;
                  left: 0 !important;
                  width: 100% !important;
                  align-items: center !important;
                  box-sizing: border-box !important;
                  height: 0px !important;
                  padding-left: 1.5rem !important;
                  padding-top: 4px;
                }
                .design-compact_player_v2 .instaread-widget-desktop .widget-audio-inner-container {
                  height: auto !important;
                  margin-top: 0px !important;
                  display: flex !important;
                  align-items: center !important;
                }
                .design-compact_player_v2 .instaread-widget-desktop .audioplayer-middle-container-1 {
                  padding-left: 0.40rem !important;
                  display: flex !important;
                  align-items: center !important;
                  height: 100% !important;
                  flex: 1 1 auto !important;
                  min-width: 0 !important;
                }
              }
            `}</style>

            {/* Audio section — markup order MIRRORS JSP therace-comapct-with-
                waves.jsp lines 931-1094:
                  1. .audio-primary-text (absolute top-left, hidden when playing)
                  2. .controls-container (absolute top, holds backward/1x/
                     forward + timestamps — sits ABOVE the waves visually via
                     absolute positioning in the JSP CSS)
                  3. .widget-audio-inner-container (play button + wave slot
                     in normal flow, sit BELOW controls due to
                     padding-top:82px on #widget-audio-container)
                Do NOT nest controls inside the middle container — that puts
                them below the waves in DOM order and breaks the JSP layout. */}
            <div
                className="provider-secondary-background widget-audio-container"
                id="widget-audio-container"
            >
                {/* Label — absolutely positioned at top-left; hidden while playing */}
                <div
                    id="audioPrimaryText"
                    className="audio-primary-text clear-margin-top"
                    style={{ display: showControls ? 'none' : 'flex' }}
                >
                    {playerLabel}
                </div>

                {/* Controls container — absolute-top per JSP CSS. Holds
                    backward15 / 1x / forward15 on the left and current/total
                    timestamps on the right. Shown only when playing/paused. */}
                <div
                    className="controls-container"
                    style={{ display: showControls ? 'flex' : 'none' }}
                >
                    <div
                        className="audio_control_containers"
                        id="audio_control_container"
                        style={{ display: 'block' }}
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
                    <div id="containerSpeed" className="clear-margin-top">
                        <div
                            style={{
                                display: 'flex',
                                justifyContent: 'flex-end',
                                alignItems: 'center',
                                height: '100%',
                            }}
                        >
                            <p id="textTime" className="speed-current-time" style={{ display: 'block' }}>
                                <span id="current" className="current">{fmt(currentTime)}</span>
                                <span className="speed-current-time">&nbsp;/&nbsp;</span>
                                <span id="total" className="speed-current-time">{fmt(duration)}</span>
                            </p>
                        </div>
                    </div>
                </div>

                {/* Play button + waveform in normal flow */}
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

                    {/* Waveform — always in the DOM, always visible. Wrapper
                        id matches AcousticPlayer so the shared stylesheet's
                        WaveformBars rules apply consistently. */}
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

            {/* Ad section — wrapped in .parent-ad-container so JSP desktop
                CSS (parent-ad-container width:52%) and the mobile center-align
                rule both apply. NO .advertisementText row: legacy compact
                doesn't show one and the 78.4px widget has no vertical
                headroom for it — matches the customer's reference.
                Ad-free variant drops the whole block; the waves above
                (via the .audioPrimaryWaves flex slot) reclaim the space. */}
            {!isAdFree && (
                <div className="parent-ad-container">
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
