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
  const [adsStatus, setAdsStatus] = useState<'idle' | 'checking' | 'verified' | 'failed' | 'not_found' | 'error'>('idle');
  const [adsMessage, setAdsMessage] = useState<string>('');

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

      const ourLines = expectedContent.split('\n').map((l: string) => normalizeStr(l)).filter((l: string) => l.length > 0);
      const theirLines = text.split('\n').map((l: string) => normalizeStr(l)).filter((l: string) => l.length > 0);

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

        // If settings return a website URL, use it
        let websiteUrl = result.settings?.websiteUrl || result.settings?.website_url;

        console.log('[Submitted] websiteUrl from settings:', websiteUrl);
        console.log('[Submitted] result:', result);

        // Fallback: If not in settings, try to grab it from the registration formData in localStorage
        if (!websiteUrl) {
          try {
            const storedData = localStorage.getItem('instaread_registration_data');
            if (storedData) {
              const parsedData = JSON.parse(storedData);
              websiteUrl = parsedData.websiteUrl;
              console.log('[Submitted] Fallback: using websiteUrl from localStorage formData:', websiteUrl);
            }
          } catch (err) {
            console.error('[Submitted] Failed to read localStorage for formData', err);
          }
        }

        if (websiteUrl) {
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

              <p className="text-lg text-gray-600 mb-6 leading-relaxed max-w-md mx-auto" style={{ margin: '0 auto 1.5rem', textAlign: 'center', maxWidth: '28rem' }}>
                {isAccepted
                  ? 'Your Instaread Audio Player has been approved!'
                  : isRejected
                    ? <>Your request to Connect to Instaread has been rejected. Please <Link to="/contact" className="text-blue-600 hover:underline font-medium">contact us</Link> to learn more about the rejection.</>
                    : "Your request has been received. Instaread's external audio service is being configured for this domain. Setup typically takes up to 1 business day while we prepare the audio pipeline and confirm advertiser eligibility. You can continue to configure your player settings in the meantime."}
              </p>

              {/* Ads Verification Status Indicator (informational — no error styling) */}
              {!isRejected && adsStatus !== 'idle' && (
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
                      // Hard redirect to the main plugin page to avoid "Access Denied" errors
                      // Add a query parameter to show a message on the landing page
                      if (adsStatus === 'verified') {
                        window.location.href = 'admin.php?page=instaread-website';
                      } else {
                        window.location.href = 'admin.php?page=instaread&ir_error=session_expired#/';
                      }
                    }}
                    className="w-full py-6 text-lg font-bold rounded-xl transition-all duration-300 shadow-lg bg-blue-600 hover:bg-blue-700 hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
                    style={{
                      background: 'linear-gradient(135deg, #0085E6 0%, #0066B3 100%)',
                      color: 'white'
                    }}
                  >
                    {adsStatus === 'verified' ? 'Continue to Configuration' : 'View Ads.txt Content'}
                  </Button>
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
