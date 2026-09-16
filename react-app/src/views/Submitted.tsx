import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { getAssetPath } from "@/utils/wordpress";
import instareadLogo from "@/assets/instaread-logo.svg";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Clock, Loader2, XCircle } from "lucide-react";
import { API_BASE_URL } from '@/constants';
import Footer from "@/components/Footer";

export default function Submitted() {
  const navigate = useNavigate();
  const [isSyncing, setIsSyncing] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  // The "Show audio player on posts" toggle state at load time. Pending-state
  // copy branches on this — if the customer turned the toggle off before
  // Connect, readers see nothing right now, and the copy has to acknowledge
  // that instead of implying the placeholder is visible. Defaults to true
  // (matches the seed default) while the sync request is in-flight.
  const [showAudioComingSoon, setShowAudioComingSoon] = useState<boolean>(true);
  const [adsStatus, setAdsStatus] = useState<'idle' | 'checking' | 'verified' | 'failed' | 'not_found' | 'error'>('idle');
  const [adsMessage, setAdsMessage] = useState<string>('');
  // Ads.txt content fetched from Studio's wordpress/ads-config endpoint —
  // persisted so the "View Ads.txt Content" button can render it in the
  // inline modal below without a second network round-trip.
  const [adsTxtContent, setAdsTxtContent] = useState<string>('');
  const [showAdsModal, setShowAdsModal] = useState<boolean>(false);
  const [adsCopyStatus, setAdsCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  // Ad-free design detection. Convention: any design slug ending in `_ad_free`
  // means the customer will NOT run ads through us — so the ads.txt status
  // banner, "View Ads.txt Content" button, and the ads.txt modal must not
  // render. Same predicate used in PlayerConfiguration.tsx. Defaults to false
  // (ads flow) until the sync response tells us otherwise; a subsequent
  // localStorage fallback is applied in checkStatusAndSync so a customer
  // reloading Submitted before the sync completes still gets the right UI
  // when their choice from Register is still fresh in localStorage.
  const [isAdFreeDesign, setIsAdFreeDesign] = useState<boolean>(false);

  const verifyAdsTxt = async (websiteUrl: string, expectedContent: string) => {
    if (!websiteUrl || !expectedContent) return;
    setAdsStatus('checking');
    setAdsMessage('Checking your domain for ads.txt...');
    try {
      const verifyUrl = `${API_BASE_URL}wordpress/fetch-ads-content`;

      console.log(`[AdsCheck] Sending POST to ${verifyUrl} for URL: ${websiteUrl}`);

      const response = await fetch(verifyUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          websiteUrl
        })
      });

      if (!response.ok) {
        console.error(`[AdsCheck] HTTP Error: ${response.status} ${response.statusText}`);
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();
      console.log(`[AdsCheck] Backend Proxy Response:`, result);

      if (!result.success || !result.content) {
        console.log(`[AdsCheck] Backend returned no content or success=false`);
        setAdsStatus('not_found');
        setAdsMessage('Add our provided ads.txt content to your domain to enable monetization. Click the button below to view it.');
        return;
      }

      const text = result.content as string;
      const normalizeStr = (s: string) => s.replace(/\s+/g, '').toLowerCase();

      // Only compare real ad-partner lines. Comment-only lines (starting with #)
      // are cosmetic — the IAB ads.txt spec does not require them, and services
      // like Ezoic's AdsTxtManager strip section-header comments when they
      // publish the file (verified 2026-09-16 on heritagedaily). Including
      // them in the diff produced false-negative "missing entries" warnings
      // for every partner routed through such a service, even when every
      // actual ad-partner line was correctly present.
      const ourLines = expectedContent
        .split('\n')
        .map((l: string) => normalizeStr(l))
        .filter((l: string) => l.length > 0 && !l.startsWith('#'));
      const theirLines = text
        .split('\n')
        .map((l: string) => normalizeStr(l))
        .filter((l: string) => l.length > 0 && !l.startsWith('#'));

      const allFound = ourLines.every(line => {
        const found = theirLines.includes(line);
        if (!found) console.log(`[AdsCheck] Missing required line: "${line}"`);
        return found;
      });

      if (allFound) {
        console.log(`[AdsCheck] All required lines found. Verification successful.`);
        setAdsStatus('verified');
        setAdsMessage('Your ads.txt is correctly configured and up to date!');
      } else {
        console.log(`[AdsCheck] Verification failed. Missing required lines.`);
        setAdsStatus('failed');
        setAdsMessage('Your ads.txt is missing the Instaread entries. Click the button below to view the content to add.');
      }
    } catch (error) {
      console.error("[AdsCheck] Failed to verify ads.txt:", error);
      setAdsStatus('error');
      setAdsMessage('Could not check ads.txt due to network restrictions or server error.');
    }
  };

  const fetchAdsConfigAndVerify = async (websiteUrl: string) => {
    try {
      const { extractDomain } = await import('@/utils/wordpress');
      const { normalizePublication } = await import('@/lib/utils');

      const rawProvider = extractDomain(websiteUrl || "");
      const provider = normalizePublication(rawProvider);

      if (!provider) return;

      const configUrl = `${API_BASE_URL}wordpress/ads-config?provider=${provider}`;
      const configResponse = await fetch(configUrl);

      if (configResponse.ok) {
        const configData = await configResponse.json();
        const resultData = configData.data || configData;
        const content = resultData.adsTxtContent;

        if (content) {
          // Cache so the View Ads.txt Content modal below can render this
          // without re-hitting Studio when the customer clicks the button.
          setAdsTxtContent(content);
          await verifyAdsTxt(websiteUrl, content);
        }
      }
    } catch (err) {
      console.error("Error fetching ads config:", err);
    }
  };

  const checkStatusAndSync = async () => {
    const SYNC_TIMESTAMP_KEY = 'instaread_last_sync_timestamp';
    /* 
    // OPTIONAL: 5-minute cooldown to prevent excessive API calls
    const SYNC_COOLDOWN_MS = 5 * 60 * 1000;
    const lastSyncTimestamp = localStorage.getItem(SYNC_TIMESTAMP_KEY);
    const now = Date.now();

    if (lastSyncTimestamp && (now - parseInt(lastSyncTimestamp, 10)) < SYNC_COOLDOWN_MS) {
      console.log(`[Submitted] Skipping sync (last sync was less than 5 minutes ago)`);
      return; 
    }
    */

    // For the Submitted page, we skip the cooldown and always check the latest status 
    // to give the user immediate feedback upon refreshing or mounting.

    setIsSyncing(true);
    try {
      const wpData = (window as any).INSTAREAD_DATA || {};
      const apiUrl = `${wpData.siteUrl || ''}/wp-json/instaread/v1/sync`;

      const response = await fetch(apiUrl, {
        method: 'GET',
        headers: {
          'X-WP-Nonce': wpData.nonce || '',
        },
      });

      if (response.status === 404) {
        // Redirection with error parameter to show toast on landing page
        const wpData = (window as any).INSTAREAD_DATA || {};
        window.location.href = `${wpData.adminUrl ? wpData.adminUrl.replace(/\/$/, "") + "/admin.php" : wpData.siteUrl + "/wp-admin/admin.php"}?page=instaread&ir_error=session_expired#/`;
        return;
      }

      if (response.ok) {
        const result = await response.json();
        const currentStatus = result.settings?.status || result.status;
        setStatus(currentStatus);

        // Toggle state that drives the pending-state copy branch. Sync response
        // returns showAudioComingSoon (mapped in settings-mapper.php). Snake_case
        // fallback matches other reads in this component.
        const currentShowAudio =
          typeof result.settings?.showAudioComingSoon === 'boolean'
            ? result.settings.showAudioComingSoon
            : typeof result.settings?.show_audio_coming_soon === 'boolean'
              ? result.settings.show_audio_coming_soon
              : true;
        setShowAudioComingSoon(currentShowAudio);

        // If settings return a website URL, use it
        let websiteUrl = result.settings?.websiteUrl || result.settings?.website_url;

        console.log('[Submitted] websiteUrl from settings:', websiteUrl);
        console.log('[Submitted] result:', result);

        // Design slug (camelCase from settings-mapper.php, snake_case fallback
        // to survive older sync payloads). Determines whether the customer is
        // on an ad-free design and therefore should NOT see any ads.txt UI.
        let designSlug: string | undefined =
          result.settings?.playerDesign ||
          result.settings?.player_design ||
          result.settings?.playerType ||
          result.settings?.player_type;

        // Fallback: If not in settings, try to grab it from the registration formData in localStorage
        if (!websiteUrl || !designSlug) {
          try {
            const storedData = localStorage.getItem('instaread_registration_data');
            if (storedData) {
              const parsedData = JSON.parse(storedData);
              if (!websiteUrl) {
                websiteUrl = parsedData.websiteUrl;
                console.log('[Submitted] Fallback: using websiteUrl from localStorage formData:', websiteUrl);
              }
              if (!designSlug) {
                designSlug = parsedData.playerDesign || parsedData.player_design;
              }
            }
          } catch (err) {
            console.error('[Submitted] Failed to read localStorage for formData', err);
          }
        }

        const adFree = !!designSlug && designSlug.endsWith('_ad_free');
        setIsAdFreeDesign(adFree);

        if (adFree) {
          // Ad-free customers never see the ads.txt banner or modal, so we
          // skip both the config fetch and the verification round-trip.
          console.log('[Submitted] Ad-free design detected — skipping ads.txt verification.');
        } else if (websiteUrl) {
          fetchAdsConfigAndVerify(websiteUrl);
        } else {
          console.warn('[Submitted] No websiteUrl found in settings or localStorage. Cannot verify ads.txt.');
        }

        localStorage.setItem(SYNC_TIMESTAMP_KEY, String(Date.now()));
        console.log('[Submitted] Status check completed:', currentStatus);
      }
    } catch (error) {
      console.error('[Submitted] Error checking status:', error);
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    checkStatusAndSync();
  }, []); // Run once on mount

  const isAccepted = status === 'accepted';
  const isRejected = status === 'rejected';

  // Display label for the status badge. Pending/under-review reads "Setting-up…".
  const statusLabel = isAccepted
    ? status
    : isRejected
      ? 'Rejected'
      : 'Setting-up…';

  return (
    <div className="instaread-plugin-wrapper min-h-screen bg-gray-50 flex flex-col font-sans" style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', justifyContent: 'center' }}>
      {/* Header with Logo - Commented out
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <a href="https://instaread.co/" target="_blank" rel="noopener noreferrer" className="cursor-pointer hover:opacity-80 transition-opacity">
          <img src={getAssetPath('assets/instaread-logo.svg', instareadLogo)} alt="Instaread" className="h-7" />
        </a>
      </div>
      */}

      {/* Main Content */}
      <div className="flex-1 flex items-center justify-center p-8" style={{ display: 'flex', flexGrow: 1, alignItems: 'center', justifyContent: 'center' }}>
        <div className="max-w-2xl w-full" style={{ width: '100%', maxWidth: '42rem' }}>
          <div className="bg-white rounded-2xl shadow-xl overflow-hidden border border-gray-100">
            {/* Top accent bar */}
            <div className={`h-2 ${isAccepted ? 'bg-green-500' : isRejected ? 'bg-red-500' : 'bg-blue-500'}`}></div>

            <div className="p-8 md:p-12 text-center" style={{ textAlign: 'center' }}>
              <div className="mb-8 flex justify-center" style={{ display: 'flex', justifyContent: 'center' }}>
                {isSyncing ? (
                  <div className="h-20 w-20 border-4 border-blue-100 border-t-blue-600 rounded-full animate-spin"></div>
                ) : isAccepted ? (
                  <div className="bg-green-50 p-4 rounded-full">
                    <CheckCircle2 className="h-16 w-16 text-green-500" />
                  </div>
                ) : isRejected ? (
                  <div className="bg-red-50 p-4 rounded-full">
                    <XCircle className="h-16 w-16 text-red-500" />
                  </div>
                ) : (
                  <div className="bg-blue-50 p-4 rounded-full">
                    <Clock className="h-16 w-16 text-blue-500" />
                  </div>
                )}
              </div>

              <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-4 tracking-tight" style={{ textAlign: 'center' }}>
                {isAccepted ? 'Congratulations!' : isRejected ? 'Request Rejected' : 'Request Received'}
              </h1>

              <div className="inline-flex items-center px-4 py-1.5 rounded-full text-sm font-semibold mb-6 border" style={{ display: 'inline-flex', alignItems: 'center' }}>
                <span className={`w-2 h-2 rounded-full mr-2 ${isAccepted ? 'bg-green-500 animate-pulse' : isRejected ? 'bg-red-500' : 'bg-blue-500'}`}></span>
                <span className="text-gray-600 uppercase tracking-wider">
                  Status: <span className={isAccepted ? 'text-green-600' : isRejected ? 'text-red-600' : 'text-blue-600'}>{statusLabel}</span>
                </span>
              </div>

              {/* Status-aware body copy. Rejected stays a single paragraph.
                  Pending branches on the current show_audio_coming_soon toggle
                  because customers who staged the launch (toggle off before
                  Connect) need different guidance than the default flow. */}
              {isRejected ? (
                <p className="text-lg text-gray-600 mb-6 leading-relaxed max-w-md mx-auto" style={{ margin: '0 auto 1.5rem', textAlign: 'center', maxWidth: '28rem' }}>
                  Your request to Connect to Instaread has been rejected. Please <Link to="/contact" className="text-blue-600 hover:underline font-medium">contact us</Link> to learn more about the rejection.
                </p>
              ) : isAccepted ? (
                <div className="text-left mb-6 max-w-xl mx-auto" style={{ margin: '0 auto 1.5rem', maxWidth: '36rem' }}>
                  <p className="text-lg text-gray-700 leading-relaxed mb-4" style={{ textAlign: 'center' }}>
                    Your Instaread Audio Player has been approved and is live on your posts.
                  </p>
                  <p className="text-base text-gray-700 font-semibold mb-3">What happens now:</p>
                  <ul className="list-disc pl-6 space-y-3 text-base text-gray-600 leading-relaxed" style={{ listStyleType: 'disc', listStylePosition: 'outside', paddingLeft: '1.5rem', marginLeft: 0 }}>
                    <li style={{ display: 'list-item' }}>
                      Audio for each article generates automatically the first time a reader loads that page — usually within 3&ndash;5 minutes. Until then, that specific article briefly shows the &ldquo;Audio coming soon&rdquo; placeholder.
                    </li>
                    <li style={{ display: 'list-item' }}>
                      We&rsquo;ve turned &ldquo;Show audio player on posts&rdquo; on for you so the player renders on your posts. You can change this any time from Audio Player settings.
                    </li>
                    <li style={{ display: 'list-item' }}>
                      Fine-tune position, voice, ads settings, and more from the sidebar on the left.
                    </li>
                  </ul>
                </div>
              ) : (
                <div className="text-left mb-6 max-w-xl mx-auto" style={{ margin: '0 auto 1.5rem', maxWidth: '36rem' }}>
                  <p className="text-lg text-gray-700 leading-relaxed mb-4" style={{ textAlign: 'center' }}>
                    Your request has been received and Instaread is now setting up audio for this domain.
                  </p>
                  <p className="text-base text-gray-700 font-semibold mb-3">While you wait:</p>
                  <ul className="list-disc pl-6 space-y-3 text-base text-gray-600 leading-relaxed" style={{ listStyleType: 'disc', listStylePosition: 'outside', paddingLeft: '1.5rem', marginLeft: 0 }}>
                    <li style={{ display: 'list-item' }}>
                      Our team reviews the site and confirms advertiser eligibility. Approvals typically complete within a few hours.
                    </li>
                    {showAudioComingSoon ? (
                      <>
                        <li style={{ display: 'list-item' }}>
                          Your posts currently show an &ldquo;Audio coming soon&rdquo; placeholder to visitors. The moment Instaread approves your domain, the placeholder switches to the real player automatically — no action needed from you. Audio for each article generates the first time a reader loads that page.
                        </li>
                        <li style={{ display: 'list-item' }}>
                          Prefer to hide the placeholder until you&rsquo;re ready to launch? Turn off &ldquo;Show audio player on posts&rdquo; in Audio Player settings. Once Instaread approves your site, we&rsquo;ll automatically turn it back on so your player goes live.
                        </li>
                      </>
                    ) : (
                      <>
                        <li style={{ display: 'list-item' }}>
                          You&rsquo;ve turned off &ldquo;Show audio player on posts&rdquo;, so nothing appears to your readers right now.
                        </li>
                        <li style={{ display: 'list-item' }}>
                          Once Instaread approves your site, we&rsquo;ll automatically turn &ldquo;Show audio player on posts&rdquo; back on so your player goes live. Audio for each article will generate the first time a reader loads that page. You can always turn it back off later from Audio Player settings if you want to hide the player again.
                        </li>
                      </>
                    )}
                  </ul>
                </div>
              )}

              {/* Ads Verification Status Indicator (informational — no error styling).
                  Suppressed entirely for ad-free designs: those customers do not
                  monetize through us, so any "Ads.txt Pending / Verified" copy
                  reads as a broken UI to them. */}
              {!isRejected && !isAdFreeDesign && adsStatus !== 'idle' && (
                <div className={`border rounded-lg p-5 mb-8 flex items-center gap-4 text-left shadow-sm ${adsStatus === 'verified' ? 'bg-green-50 border-green-200 text-green-800' :
                  'bg-blue-50 border-blue-200 text-blue-800'
                  }`}>
                  <div className="flex-shrink-0">
                    {adsStatus === 'verified' ? <CheckCircle2 className="w-5 h-5 text-green-600" /> :
                      adsStatus === 'checking' ? <Loader2 className="w-5 h-5 animate-spin text-blue-600" /> :
                        <Clock className="w-5 h-5 text-blue-600" />}
                  </div>
                  <div className="flex-1 flex flex-col justify-center">
                    <p className={`font-semibold text-sm m-0 p-0 leading-none ${adsStatus === 'verified' ? 'text-green-900' :
                      'text-blue-900'
                      }`}>
                      {adsStatus === 'verified' ? 'Ads.txt Verified' :
                        adsStatus === 'checking' ? 'Checking Ads.txt...' :
                          'Ads.txt Pending'}
                    </p>
                    <p className="text-sm mt-1.5 mb-0 leading-relaxed opacity-90 font-medium">
                      {adsMessage}
                    </p>
                  </div>
                </div>
              )}

              {!isRejected && (
                <div className="space-y-4">
                  <Button
                    onClick={() => {
                      if (isAdFreeDesign || adsStatus === 'verified') {
                        // Verified path — or ad-free customer (no ads.txt gate
                        // at all) — advance to the main plugin admin page.
                        window.location.href = 'admin.php?page=instaread-website';
                      } else {
                        // Not verified → OPEN THE MODAL so the customer can
                        // read + copy the ads.txt content they need to add
                        // to their site. Previous behavior was to navigate
                        // to the landing page with ?ir_error=session_expired,
                        // which produced a fast-flash error and no ads.txt —
                        // customer had no way to see what to add. Support
                        // ticket 2026-07-27 (thegeorgiasun.com).
                        setAdsCopyStatus('idle');
                        setShowAdsModal(true);
                      }
                    }}
                    className="w-full py-6 text-lg font-bold rounded-xl transition-all duration-300 shadow-lg bg-blue-600 hover:bg-blue-700 hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
                    style={{
                      background: 'linear-gradient(135deg, #0085E6 0%, #0066B3 100%)',
                      color: 'white'
                    }}
                  >
                    {(isAdFreeDesign || adsStatus === 'verified')
                      ? 'Continue to Configuration'
                      : 'View Ads.txt Content'}
                  </Button>
                </div>
              )}

              {/* Ads.txt content modal — appears inline on the Submitted
                  page when the customer clicks "View Ads.txt Content" (and
                  their ads.txt is not yet verified). Renders the exact
                  content Studio returned from wordpress/ads-config with a
                  one-click Copy button. Falls back to a friendly loading
                  message if adsTxtContent hasn't loaded yet (network
                  delay), and to a network-error message if the fetch
                  failed entirely. */}
              {showAdsModal && !isAdFreeDesign && (
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Ads.txt content"
                  onClick={() => setShowAdsModal(false)}
                  className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
                >
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
                  >
                    <div className="flex items-start justify-between border-b border-gray-200 p-6">
                      <div>
                        <h2 className="text-lg font-semibold text-gray-900">
                          Add these lines to your ads.txt
                        </h2>
                        <p className="mt-1 text-sm text-gray-600">
                          Copy the content below and paste it into the
                          <code className="mx-1 rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs">ads.txt</code>
                          file at the root of your domain
                          (<code className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs">https://yoursite.com/ads.txt</code>).
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowAdsModal(false)}
                        aria-label="Close"
                        className="ml-4 rounded p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-900"
                      >
                        <XCircle className="h-6 w-6" />
                      </button>
                    </div>

                    <div className="flex-1 overflow-auto p-6">
                      {adsTxtContent ? (
                        <pre className="whitespace-pre-wrap break-all rounded-lg border border-gray-200 bg-gray-50 p-4 font-mono text-xs text-gray-800">
                          {adsTxtContent}
                        </pre>
                      ) : adsStatus === 'error' ? (
                        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                          We couldn't fetch your ads.txt content from Instaread. Please refresh
                          the page and try again, or contact
                          <a href="mailto:support@instaread.co" className="ml-1 underline">support@instaread.co</a>
                          for the exact lines.
                        </div>
                      ) : (
                        <div className="flex items-center gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Loading your ads.txt content…</span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-3 border-t border-gray-200 bg-gray-50 p-6">
                      <span className="text-xs text-gray-600">
                        {adsCopyStatus === 'copied' && '✓ Copied to clipboard'}
                        {adsCopyStatus === 'error' && '⚠ Copy failed — please select and copy manually'}
                      </span>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          onClick={() => setShowAdsModal(false)}
                          className="border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                        >
                          Close
                        </Button>
                        <Button
                          type="button"
                          disabled={!adsTxtContent}
                          onClick={async () => {
                            if (!adsTxtContent) return;
                            try {
                              await navigator.clipboard.writeText(adsTxtContent);
                              setAdsCopyStatus('copied');
                              setTimeout(() => setAdsCopyStatus('idle'), 2500);
                            } catch {
                              setAdsCopyStatus('error');
                            }
                          }}
                          style={{
                            background: 'linear-gradient(135deg, #0085E6 0%, #0066B3 100%)',
                            color: 'white',
                          }}
                        >
                          Copy Ads.txt
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <Footer />
    </div>
  );
}
