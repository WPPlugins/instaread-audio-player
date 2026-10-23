import { Copy, CheckCircle, ExternalLink, BarChart3, Target } from 'lucide-react';
import { useState, useEffect } from 'react';
import { FormData } from '@/types';
import { API_BASE_URL } from '@/constants';
import { Button } from '@/components/ui/button';

interface PlayerMetricsProps {
    formData: FormData;
}

const BACKEND_URL = API_BASE_URL;

export default function PlayerMetrics({ formData }: PlayerMetricsProps) {
    const [copyStatus, setCopyStatus] = useState<boolean>(false);
    const [metricsKey, setMetricsKey] = useState<string | null>(null);
    const [loading, setLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const fetchMetricsKey = async () => {
            setLoading(true);
            setError(null);
            try {
                const { extractDomain } = await import('@/utils/wordpress');
                const { normalizePublication } = await import('@/lib/utils');

                // Extract domain from URL and normalize it to get the correct provider ID
                const rawProvider = extractDomain(formData.websiteUrl || "");
                // thirdparty.provider is stored normalized (e.g. techie-burner.com → "techieburner"), so the raw domain misses hyphenated/dotted names
                const provider = normalizePublication(rawProvider);

                if (!provider) {
                    throw new Error("Website URL is required to fetch player metrics.");
                }

                const response = await fetch(`${BACKEND_URL}wordpress/metrics/${provider}`);
                if (!response.ok) {
                    throw new Error(`Failed to fetch metrics key: ${response.statusText}`);
                }

                const result = await response.json();
                if (result.data && result.data.key) {
                    setMetricsKey(result.data.key);
                } else {
                    setMetricsKey(null);
                }
            } catch (err: any) {
                console.error("Error fetching metrics key:", err);
                setError(err.message || "Failed to load metrics configuration.");
            } finally {
                setLoading(false);
            }
        };

        fetchMetricsKey();
    }, [formData.websiteUrl]);

    const handleCopy = async () => {
        if (!metricsKey) return;
        try {
            await navigator.clipboard.writeText(metricsKey);
            setCopyStatus(true);
            setTimeout(() => setCopyStatus(false), 2000);
        } catch (err) {
            console.error('Failed to copy text: ', err);
        }
    };

    return (
        <div className="space-y-8 animate-in fade-in duration-500">
            {/* Header */}
            <div className="bg-white border-b border-gray-200 rounded-t p-6">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                        <BarChart3 className="w-6 h-6 text-blue-600" />
                    </div>
                    <div>
                        <h2 className="text-xl font-bold text-gray-900" style={{ margin: 0 }}>Analytics</h2>
                    </div>
                </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-b p-8 space-y-8">
                {/* Metrics Key & Dashboard Actions */}
                <div className="space-y-6">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-center gap-2">
                            <Target className="w-5 h-5 text-blue-600" />
                            <h4 className="text-sm font-bold text-gray-900 tracking-tight">Access Info</h4>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button
                                onClick={() => window.open("https://player-metrics.instaread.co/", "_blank")}
                                className="flex items-center gap-2 text-[10px] font-bold"
                                size="sm"
                            >
                                Go to Dashboard
                                <ExternalLink className="w-3.5 h-3.5" />
                            </Button>
                            {metricsKey && (
                                <button
                                    onClick={handleCopy}
                                    className={`cursor-pointer flex items-center gap-2 px-6 py-2 rounded-[30px] font-bold text-[10px] transition-all ${copyStatus ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                        }`}
                                >
                                    {copyStatus ? <CheckCircle className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                                    {copyStatus ? 'Copied' : 'Copy Key'}
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="bg-blue-50/50 rounded-2xl p-8 border border-blue-100/50 flex flex-col items-center justify-center min-h-[140px] shadow-sm text-center">
                        <p className="text-[10px] text-blue-700/60 font-bold mb-4">Your Access Key</p>
                        {loading ? (
                            <div className="animate-pulse flex items-center gap-3">
                                <div className="w-2.5 h-2.5 bg-blue-500 rounded-full animate-bounce"></div>
                                <div className="w-2.5 h-2.5 bg-blue-500 rounded-full animate-bounce delay-75"></div>
                                <div className="w-2.5 h-2.5 bg-blue-500 rounded-full animate-bounce delay-150"></div>
                            </div>
                        ) : error ? (
                            <p className="text-red-500 font-mono text-xs">{error}</p>
                        ) : metricsKey ? (
                            <code className="text-blue-600 font-mono text-sm tracking-widest font-bold break-all max-w-md">
                                {metricsKey}
                            </code>
                        ) : (
                            <p className="text-gray-400 font-mono text-xs italic font-medium">No metrics key found for this publication.</p>
                        )}
                        <p className="text-[11px] text-gray-500 font-medium mt-6 max-w-sm">
                            Use this unique key to access your analytics dashboard to track player performance, listen rates, user engagement and revenue.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
