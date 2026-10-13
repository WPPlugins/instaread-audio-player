import { Share2, Download, Copy, ShieldCheck, CheckCircle, Loader2, AlertCircle, ExternalLink } from 'lucide-react';
import { useState, useEffect } from 'react';
import { FormData } from '@/types';
import { diffAdsTxt, adsTxtCandidateUrls, type AdsTxtDiff } from '@/utils/ads-txt-diff';
import { API_BASE_URL } from '@/constants';
import { Button } from '@/components/ui/button';


interface AdsConfigurationProps {
    formData: FormData;
    readOnly?: boolean;
}

const BACKEND_URL = API_BASE_URL;

export default function AdsConfiguration({ formData, readOnly = false }: AdsConfigurationProps) {
    const [copyStatus, setCopyStatus] = useState<string | null>(null);
    const [adsTxtContent, setAdsTxtContent] = useState<string>("");
    const [adsTxtUrl, setAdsTxtUrl] = useState<string | null>(null);
    const [loading, setLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    // Result of comparing our required ads.txt against the one live on this
    // site. null until checked; publishers transcribe these by hand and a
    // dropped digit silently stops that ad system verifying the inventory.
    const [liveDiff, setLiveDiff] = useState<AdsTxtDiff | null>(null);
    const [checking, setChecking] = useState<boolean>(false);
    const [checkError, setCheckError] = useState<string | null>(null);

    useEffect(() => {
        const getAdsConfigAndContent = async () => {
            setLoading(true);
            setError(null);
            try {
                // 1. Identify provider (extracted domain from websiteUrl)
                const { extractDomain } = await import('@/utils/wordpress');
                const { normalizePublication } = await import('@/lib/utils');

                // Extract domain from URL and normalize it to get the correct provider ID
                const rawProvider = extractDomain(formData.websiteUrl || "");
                const provider = normalizePublication(rawProvider);

                if (!provider) {
                    throw new Error("Website URL is required to fetch ads configuration.");
                }

                console.log("📡 AdsConfiguration: Fetching ads config for provider:", provider);

                // 2. Fetch the ads_txt link from backend
                // Use the provider identifier for robust lookup
                const configUrl = `${BACKEND_URL}wordpress/ads-config?provider=${provider}`;
                const configResponse = await fetch(configUrl);

                if (!configResponse.ok) {
                    throw new Error(`Failed to get partner config: ${configResponse.statusText}`);
                }

                const configData = await configResponse.json();
                // Accessing nested data object as per API response structure
                const resultData = configData.data || configData;
                const url = resultData.adsTxtUrl;
                const content = resultData.adsTxtContent;

                setAdsTxtUrl(url);

                if (content) {
                    setAdsTxtContent(content);
                } else if (!url) {
                    setAdsTxtContent("No ads.txt link has been configured for this domain in our system. Please contact support.");
                } else {
                    setAdsTxtContent(`We found the ads.txt URL (${url}) but could not fetch its content. Please ensure the link is accessible.`);
                }
            } catch (err: any) {
                console.error("Error in AdsConfiguration:", err);
                setError(err.message || "An unexpected error occurred while loading ads configuration.");
            } finally {
                setLoading(false);
            }
        };

        getAdsConfigAndContent();
    }, [formData.websiteUrl]);

    const handleCopy = async (text: string, type: string) => {
        try {
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(text);
                setCopyStatus(type);
            } else {
                // Fallback for non-secure contexts
                const textArea = document.createElement("textarea");
                textArea.value = text;
                textArea.style.position = "fixed";
                textArea.style.left = "-9999px";
                textArea.style.top = "0";
                document.body.appendChild(textArea);
                textArea.focus();
                textArea.select();
                const successful = document.execCommand('copy');
                document.body.removeChild(textArea);
                if (successful) setCopyStatus(type);
            }
        } catch (err) {
            console.error('Failed to copy text: ', err);
            // Even if it fails, we can try the fallback just in case
            try {
                const textArea = document.createElement("textarea");
                textArea.value = text;
                document.body.appendChild(textArea);
                textArea.select();
                document.execCommand('copy');
                document.body.removeChild(textArea);
                setCopyStatus(type);
            } catch (fallbackErr) {
                console.error('Fallback copy failed: ', fallbackErr);
            }
        }
        setTimeout(() => setCopyStatus(null), 2000);
    };

    /**
     * Fetch /ads.txt from this site and compare it with what we require.
     *
     * Same-origin from wp-admin, so no CORS and no backend round trip — the
     * publisher sees their own file checked against ours. Read-only: ads.txt
     * must sit at the domain root, which WordPress does not own, so we can
     * only report, never write.
     */
    const handleVerifyLive = async () => {
        setChecking(true);
        setCheckError(null);
        setLiveDiff(null);
        try {
            // Try the domain root first, then beside a subdirectory WordPress
            // install — some publishers keep it there and the root 404s.
            const urls = adsTxtCandidateUrls(
                window.location.origin,
                window.INSTAREAD_DATA?.homeUrl,
            );

            let live: string | null = null;
            let lastStatus = 0;
            for (const url of urls) {
                const res = await fetch(url, { cache: 'no-store' });
                lastStatus = res.status;
                if (!res.ok) continue;
                const body = await res.text();
                // A missing file often returns the themed 404 page with a 200.
                if (/<html/i.test(body.slice(0, 400))) continue;
                live = body;
                break;
            }

            if (live === null) {
                setCheckError(
                    lastStatus === 404 || lastStatus === 0
                        ? `No ads.txt found at ${urls.join(' or ')}. Download the file below and upload it to your domain root.`
                        : `Could not read your ads.txt (HTTP ${lastStatus}).`,
                );
                return;
            }
            setLiveDiff(diffAdsTxt(adsTxtContent, live));
        } catch (e) {
            setCheckError('Could not reach /ads.txt from this page.');
        } finally {
            setChecking(false);
        }
    };

    const handleDownloadAdsTxt = () => {
        const element = document.createElement("a");
        const file = new Blob([adsTxtContent], { type: 'text/plain' });
        element.href = URL.createObjectURL(file);
        element.download = "ads.txt";
        document.body.appendChild(element);
        element.click();
        document.body.removeChild(element);
    };

    return (
        <div className="space-y-8 animate-in fade-in duration-500">
            {/* Header */}
            <div className="bg-white border-b border-gray-200 rounded-t p-6">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center">
                        <ShieldCheck className="w-6 h-6 text-[#484444]" />
                    </div>
                    <div>
                        <h2 className="text-lg font-bold text-gray-900" style={{ margin: 0 }}>Ads Configuration</h2>
                        <p className="text-xs text-gray-500 mt-1 font-semibold">Monetization & Security Settings</p>
                    </div>
                </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-b p-8 space-y-12">
                {/* Partner Key Section */}
                {/* <div className="space-y-4">
                    <div className="flex items-center gap-2">
                        <ShieldCheck className="w-5 h-5 text-[#484444]" />
                        <h4 className="text-sm font-bold text-gray-900 uppercase tracking-wide">Network Authorization Key</h4>
                    </div>

                    <div className="bg-gray-900 rounded-xl p-1 flex items-center shadow-lg overflow-hidden group border border-gray-800">
                        <div className="flex-1 px-6 py-4 font-mono text-gray-500 text-sm tracking-wider font-bold overflow-hidden truncate">
                            {partnerKey}
                        </div>
                        <button
                            onClick={() => handleCopy(partnerKey, 'key')}
                            className={`px-6 py-4 rounded-lg font-bold text-xs uppercase tracking-widest flex items-center gap-2 transition-all duration-300 ${copyStatus === 'key'
                                ? 'bg-green-600 text-white'
                                : 'bg-white/10 text-white hover:bg-white/20'
                                }`}
                        >
                            {copyStatus === 'key' ? <CheckCircle className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                            {copyStatus === 'key' ? 'Copied' : 'Copy Key'}
                        </button>
                    </div>
                    <p className="text-[11px] text-gray-500 font-medium px-2 italic">
                        <span className="text-blue-600 font-bold not-italic">Note:</span> This key is required for secure authentication.
                    </p>
                </div>

                <div className="h-px bg-gray-100 w-full"></div> */}

                {/* Ads.txt Management */}
                <div className="space-y-4">
                    <div className="flex items-center gap-2">
                        <Share2 className="w-5 h-5 text-orange-600" />
                        <h2 className="text-xl font-bold text-gray-900 tracking-tight">Ads.txt Configuration <span className="text-red-500">*</span></h2>
                    </div>

                    <div className="bg-blue-50 border border-blue-100 rounded-lg p-5 mb-6 space-y-4">
                        <div>
                            <h2 className="text-sm font-bold text-blue-900 mb-1">Option 1: Manual Setup (If you have file access)</h2>
                            <p className="text-sm text-blue-800 leading-relaxed">
                                Please navigate to your domain's root directory and edit your <strong>ads.txt</strong> file (e.g., <span className="font-mono bg-blue-100/50 px-1 rounded">{formData.websiteUrl ? formData.websiteUrl.replace(/\/$/, '') + '/ads.txt' : 'yourdomain.com/ads.txt'}</span>), adding the content below into it. If the file does not exist, create it and add this content.
                            </p>
                        </div>

                        <div className="pt-3 border-t border-blue-200">
                            <h2 className="text-sm font-bold text-blue-900 mb-1">Option 2: WordPress Plugin (Recommended for beginners)</h2>
                            <p className="text-sm text-blue-800 leading-relaxed">
                                If you don't have code access or aren't sure how to manually create files, we recommend using the <a href="https://wordpress.org/plugins/ads-txt/" target="_blank" rel="noreferrer" className="font-semibold text-blue-700 underline hover:text-blue-900 transition-colors">Ads.txt Manager</a> plugin.<br className="mb-1" />
                                Simply install and activate it, go to <strong>Settings &gt; Ads.txt</strong> in your WordPress dashboard, add the content below into the text box, and save changes. Your domain will automatically map the content to the correct /ads.txt path.
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center justify-between px-2">
                        <div className="text-xs font-bold text-gray-400 flex items-center gap-2">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Current Content
                        </div>
                        <div className="flex gap-2">
                            {adsTxtUrl && (
                                <a
                                    href={adsTxtUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-1.5 px-3 py-2 text-blue-600 hover:text-blue-700 text-[10px] font-bold group"
                                >
                                    Source URL <ExternalLink className="w-3 h-3 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                                </a>
                            )}
                            <button
                                disabled={loading || !!error || !adsTxtContent}
                                onClick={() => handleCopy(adsTxtContent, 'ads')}
                                className={`flex items-center gap-2 px-6 py-2 rounded-[30px] font-bold text-[10px] transition-all cursor-pointer ${copyStatus === 'ads' ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200 disabled:opacity-50'
                                    }`}
                            >
                                {copyStatus === 'ads' ? <CheckCircle className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                                Copy
                            </button>
                            <Button
                                disabled={loading || !!error || !adsTxtContent}
                                onClick={handleDownloadAdsTxt}
                                size="sm"
                                className="flex items-center gap-2 text-[10px] font-bold"
                            >
                                <Download className="w-3.5 h-3.5" />
                                Download
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={loading || !!error || !adsTxtContent || checking}
                                onClick={handleVerifyLive}
                                className="gap-1.5 text-xs font-bold"
                            >
                                {checking
                                    ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    : <ShieldCheck className="w-3.5 h-3.5" />}
                                Check my ads.txt
                            </Button>
                        </div>
                    </div>

                    {checkError && (
                        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs font-semibold text-amber-800">
                            {checkError}
                        </div>
                    )}

                    {liveDiff && (
                        <div className={`rounded-xl border p-4 text-xs ${liveDiff.ok ? 'border-green-200 bg-green-50' : 'border-amber-200 bg-amber-50'}`}>
                            <div className="flex items-center gap-2 font-bold">
                                {liveDiff.ok
                                    ? <CheckCircle className="w-4 h-4 text-green-600" />
                                    : <AlertCircle className="w-4 h-4 text-amber-600" />}
                                <span className={liveDiff.ok ? 'text-green-800' : 'text-amber-800'}>
                                    {liveDiff.ok
                                        ? `All ${liveDiff.matchedCount} required entries are live and correct.`
                                        : `${liveDiff.matchedCount} correct · ${liveDiff.mistyped.length} mistyped · ${liveDiff.missing.length} missing`}
                                </span>
                            </div>

                            {!liveDiff.ok && (
                                <p className="mt-2 font-semibold text-amber-900">
                                    Easiest fix: use Copy or Download above and replace your ads.txt, rather than
                                    editing these lines by hand.
                                </p>
                            )}

                            {liveDiff.mistyped.length > 0 && (
                                <div className="mt-3 space-y-2">
                                    <p className="font-bold text-amber-900">Values that do not match ours</p>
                                    {liveDiff.mistyped.map((m, i) => (
                                        <div key={`m${i}`} className="rounded-lg border border-amber-200 bg-white p-2 font-mono text-[11px] leading-relaxed">
                                            <div className="font-sans font-bold text-gray-700">{m.ours.domain}</div>
                                            <div className="text-green-700 break-all">ours: {m.ours.raw}</div>
                                            <div className="text-red-700 break-all">yours: {m.theirs.raw}</div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {liveDiff.missing.length > 0 && (
                                <div className="mt-3 space-y-1">
                                    <p className="font-bold text-amber-900">Missing from your ads.txt</p>
                                    {liveDiff.missing.map((m, i) => (
                                        <div key={`x${i}`} className="rounded-lg border border-red-200 bg-white p-2 font-mono text-[11px] break-all text-red-700">
                                            {m.raw}
                                        </div>
                                    ))}
                                </div>
                            )}

                            {liveDiff.extra.length > 0 && (
                                <p className="mt-3 text-[11px] font-semibold text-gray-500">
                                    {liveDiff.extra.length} other entr{liveDiff.extra.length === 1 ? 'y' : 'ies'} in your file
                                    are not ours — those are left alone.
                                </p>
                            )}
                        </div>
                    )}

                    <div className="bg-gray-50 rounded-xl border border-gray-100 p-8 relative group shadow-inner min-h-[240px] flex items-center justify-center">
                        {loading ? (
                            <div className="flex flex-col items-center gap-3">
                                <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
                                <p className="text-xs font-bold text-gray-400">Fetching from source...</p>
                            </div>
                        ) : error ? (
                            <div className="flex flex-col items-center gap-3 text-red-500 max-w-md">
                                <AlertCircle className="w-8 h-8" />
                                <p className="text-xs font-bold text-gray-400 text-center leading-relaxed">{error}</p>
                            </div>
                        ) : (
                            <pre className="text-xs font-mono text-gray-600 leading-loose overflow-y-auto w-full max-h-[400px]">
                                {adsTxtContent || "No content found."}
                            </pre>
                        )}
                    </div>
                    <p className="text-[11px] text-gray-500 font-medium px-2 italic text-center">
                        {adsTxtUrl ? `Content synced dynamically from the source URL above.` : `Update your ads.txt URL in the partner dashboard to enable dynamic syncing.`}
                    </p>
                </div>
            </div>
        </div>
    );
}
