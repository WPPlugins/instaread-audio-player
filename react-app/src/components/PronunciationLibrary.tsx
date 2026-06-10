import { useState, useEffect } from 'react';
import { PronunciationEntry } from '@/types';
import { API_BASE_URL } from '@/constants';
import { FormData } from '@/types';
import { extractDomain } from '@/utils/wordpress';
import { normalizePublication } from '@/lib/utils';
import { BookOpen, Plus, Trash2, Loader2, AlertCircle, Save, ToggleLeft, ToggleRight, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface PronunciationLibraryProps {
    formData: FormData;
}

const BACKEND_URL = API_BASE_URL;

export default function PronunciationLibrary({ formData }: PronunciationLibraryProps) {
    const [entries, setEntries] = useState<PronunciationEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [saveMessage, setSaveMessage] = useState<string | null>(null);
    const [hasChanges, setHasChanges] = useState(false);
    const [testInput, setTestInput] = useState<string>('');

    // Derive provider from websiteUrl
    const urlDomain = extractDomain(formData?.websiteUrl || "");
    const provider = normalizePublication(urlDomain);

    console.log("[PronunciationLibrary] Mount:", {
        rawUrl: formData?.websiteUrl,
        extractedDomain: urlDomain,
        finalProvider: provider
    });

    // Fetch pronunciation entries on mount
    useEffect(() => {
        const fetchEntries = async () => {
            console.log("[PronunciationLibrary] fetchEntries triggered with provider:", provider);
            if (!provider) {
                console.warn("[PronunciationLibrary] No provider! Exiting.");
                setError("Website URL is required to load pronunciation library.");
                setLoading(false);
                return;
            }

            setLoading(true);
            setError(null);
            try {
                const response = await fetch(`${BACKEND_URL}wordpress/pronunciation-library?provider=${provider}`);
                if (!response.ok) {
                    throw new Error(`Failed to fetch pronunciation library: ${response.statusText}`);
                }
                const result = await response.json();
                const apiData = Array.isArray(result) ? result : (Array.isArray(result?.data) ? result.data : []);

                // Map snake_case or camelCase from API to camelCase for frontend
                const mapped = apiData.map((entry: any) => ({
                    pattern: String(entry?.pattern || ""),
                    replacement: String(entry?.replacement || ""),
                    ignoreCasing: Boolean(entry?.ignore_casing ?? entry?.ignoreCasing ?? true),
                }));

                setEntries(mapped);
            } catch (err: any) {
                console.error("Error fetching pronunciation library:", err);
                setError(err.message || "Failed to load pronunciation library.");
            } finally {
                setLoading(false);
            }
        };

        fetchEntries();
    }, [provider]);

    // Add a new empty row
    const handleAddRow = () => {
        setEntries([...entries, { pattern: '', replacement: '', ignoreCasing: true }]);
        setHasChanges(true);
    };

    // Update a field in a row
    const handleUpdateEntry = (index: number, field: keyof PronunciationEntry, value: string | boolean) => {
        const updated = [...entries];
        updated[index] = { ...updated[index], [field]: value };
        setEntries(updated);
        setHasChanges(true);
    };

    // Delete a row
    const handleDeleteRow = (index: number) => {
        setEntries(entries.filter((_, i) => i !== index));
        setHasChanges(true);
    };

    // Save all entries to backend
    const handleSave = async () => {
        if (!provider) return;

        // Validate: no empty patterns
        const hasEmptyPattern = entries.some(e => !e.pattern.trim());
        if (hasEmptyPattern) {
            setSaveMessage("Please fill in all Pattern fields before saving.");
            setTimeout(() => setSaveMessage(null), 3000);
            return;
        }

        setSaving(true);
        setSaveMessage(null);
        try {
            // Map camelCase to snake_case for API
            const payload = {
                entries: entries.map(e => ({
                    pattern: e.pattern,
                    replacement: e.replacement,
                    ignore_casing: e.ignoreCasing,
                })),
            };

            const response = await fetch(`${BACKEND_URL}wordpress/pronunciation-library?provider=${provider}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });

            if (!response.ok) {
                const result = await response.json();
                throw new Error(result.message || `Save failed (HTTP ${response.status})`);
            }

            setSaveMessage("Pronunciation library saved successfully!");
            setHasChanges(false);
        } catch (err: any) {
            console.error("Error saving pronunciation library:", err);
            setSaveMessage(`Error: ${err.message || "Failed to save."}`);
        } finally {
            setSaving(false);
            setTimeout(() => setSaveMessage(null), 3000);
        }
    };

    return (
        <div className="space-y-8 animate-in fade-in duration-500">
            {/* Header */}
            <div className="bg-white border-b border-gray-200 rounded-t p-6">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center">
                        <BookOpen className="w-6 h-6 text-[#484444]" />
                    </div>
                    <div>
                        <h2 className="text-lg font-bold text-gray-900" style={{ margin: 0 }}>Pronunciation Library</h2>
                        <p className="text-xs text-gray-500 mt-1 font-semibold">Text Replacement Rules for Audio Generation</p>
                    </div>
                </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-b p-8 space-y-6">
                {/* Info Banner */}
                <div className="bg-blue-50 border border-blue-100 rounded-lg p-4">
                    <p className="text-sm text-blue-800 leading-relaxed">
                        Define text replacement rules for the audio engine. When a pattern is found in your article text, it will be replaced with the replacement text before generating audio. Enable Ignore Casing to match text regardless of uppercase or lowercase.
                    </p>
                </div>

                {/* Loading State */}
                {loading && (
                    <div className="flex flex-col items-center gap-3 py-12">
                        <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
                        <p className="text-xs font-bold text-gray-400">Loading pronunciation rules...</p>
                    </div>
                )}

                {/* Error State */}
                {!loading && error && (
                    <div className="flex flex-col items-center gap-3 py-12 text-red-500">
                        <AlertCircle className="w-8 h-8" />
                        <p className="text-xs font-bold text-center text-red-500/80">{error}</p>
                    </div>
                )}

                {/* Table */}
                {!loading && !error && (
                    <>
                        <div className="overflow-hidden rounded-lg border border-gray-200">
                            {/* Table Header */}
                            <div className="grid grid-cols-[1fr_1fr_140px_50px] bg-gray-900 text-white">
                                <div className="px-4 py-3 text-[10px] font-bold">Pattern</div>
                                <div className="px-4 py-3 text-[10px] font-bold">Replacement</div>
                                <div className="px-4 py-3 text-[10px] font-bold text-center">Ignore Casing</div>
                                <div className="px-4 py-3"></div>
                            </div>

                            {/* Table Rows */}
                            {entries.length === 0 ? (
                                <div className="px-4 py-8 text-center text-gray-400 text-sm italic">
                                    No pronunciation rules yet. Click "Add Rule" to get started.
                                </div>
                            ) : (
                                entries.map((entry, index) => (
                                    <div
                                        key={index}
                                        className={`grid grid-cols-[1fr_1fr_140px_50px] border-t border-gray-100 ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'} hover:bg-blue-50/30 transition-colors`}
                                    >
                                        {/* Pattern Input */}
                                        <div className="px-3 py-2">
                                            <input
                                                type="text"
                                                value={entry.pattern}
                                                onChange={(e) => handleUpdateEntry(index, 'pattern', e.target.value)}
                                                placeholder="e.g. Colbert"
                                                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 bg-white"
                                            />
                                        </div>

                                        {/* Replacement Input */}
                                        <div className="px-3 py-2">
                                            <input
                                                type="text"
                                                value={entry.replacement}
                                                onChange={(e) => handleUpdateEntry(index, 'replacement', e.target.value)}
                                                placeholder="e.g. Cole-bear"
                                                className="w-full px-3 py-2 text-sm border border-gray-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 bg-white"
                                            />
                                        </div>

                                        {/* Ignore Casing Toggle */}
                                        <div className="px-3 py-2 flex items-center justify-center">
                                            <button
                                                onClick={() => handleUpdateEntry(index, 'ignoreCasing', !entry.ignoreCasing)}
                                                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold transition-all cursor-pointer ${entry.ignoreCasing
                                                    ? 'bg-green-100 text-green-700 hover:bg-green-200'
                                                    : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                                                    }`}
                                            >
                                                {entry.ignoreCasing ? (
                                                    <><ToggleRight className="w-4 h-4" /> True</>
                                                ) : (
                                                    <><ToggleLeft className="w-4 h-4" /> False</>
                                                )}
                                            </button>
                                        </div>

                                        {/* Delete Button */}
                                        <div className="px-3 py-2 flex items-center justify-center">
                                            <button
                                                onClick={() => handleDeleteRow(index)}
                                                className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-all cursor-pointer"
                                                title="Delete rule"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>

                        {/* Action Buttons */}
                        <div className="flex items-center justify-between">
                            <button
                                onClick={handleAddRow}
                                className="flex items-center gap-2 px-4 py-2.5 bg-gray-100 text-gray-700 rounded-lg font-bold text-[10px] hover:bg-gray-200 transition-all cursor-pointer"
                            >
                                <Plus className="w-3.5 h-3.5" />
                                Add Rule
                            </button>

                            <div className="flex items-center gap-3">
                                {saveMessage && (
                                    <span className={`text-xs font-semibold ${saveMessage.includes('Error') || saveMessage.includes('Please') ? 'text-red-500' : 'text-green-600'}`}>
                                        {saveMessage}
                                    </span>
                                )}
                                <Button
                                    onClick={handleSave}
                                    disabled={saving || !hasChanges}
                                    className="flex items-center gap-2 px-6 py-2.5 h-auto text-[10px] font-bold cursor-pointer"
                                    size="sm"
                                >
                                    {saving ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                        <Save className="w-3.5 h-3.5" />
                                    )}
                                    {saving ? 'Saving...' : 'Save Changes'}
                                </Button>
                            </div>
                        </div>

                        {/* Spacer before Test section */}
                        <div className="h-px bg-gray-200 my-8 w-full"></div>

                        {/* Test Your Rules Section */}
                        <div className="space-y-4">
                            <div className="flex items-center gap-2">
                                <Play className="w-4 h-4 text-blue-600 fill-current" />
                                <h3 className="text-base font-bold text-gray-900">Test Your Rules</h3>
                            </div>
                            <p className="text-sm text-gray-500">
                                Enter sample text below to see how your pronunciation rules will transform it.
                            </p>

                            <div className="grid grid-cols-2 gap-6 mt-4">
                                {/* Left Column: Input */}
                                <div className="space-y-2">
                                    <label htmlFor="sample-input" className="block text-[10px] font-bold text-gray-500">
                                        Sample Input
                                    </label>
                                    <div className="w-full h-32 p-4 text-sm bg-white border border-gray-200 rounded-lg focus-within:ring-2 focus-within:ring-blue-500/20 focus-within:border-blue-500 transition-all">
                                        <textarea
                                            id="sample-input"
                                            value={testInput}
                                            onChange={(e) => setTestInput(e.target.value)}
                                            placeholder="e.g., The QB threw a touchdown to win the game."
                                            className="w-full h-full bg-transparent border-none outline-none focus:outline-none focus:ring-0 resize-none placeholder:text-gray-300 shadow-none m-0 p-0"
                                        />
                                    </div>
                                </div>

                                {/* Right Column: Output */}
                                <div className="space-y-2">
                                    <label htmlFor="transformed-output" className="block text-[10px] font-bold text-gray-500">
                                        Transformed Output
                                    </label>
                                    <div id="transformed-output" className="w-full h-32 p-4 text-sm bg-blue-50/50 border border-blue-100 rounded-lg overflow-y-auto whitespace-pre-wrap">
                                        {/* Apply transformations directly in render for real-time update */}
                                        {(() => {
                                            if (!testInput) return <span className="text-gray-400 italic">e.g., The Quarterback threw a touchdown to win the game.</span>;

                                            let result = testInput;
                                            // Sort rules by pattern length descending to prevent partial match bugs (e.g. GS matching before GSW)
                                            const sortedEntries = [...entries].sort((a, b) => b.pattern.length - a.pattern.length);
                                            sortedEntries.forEach(({ pattern, replacement, ignoreCasing }) => {
                                                if (!pattern.trim()) return;
                                                try {
                                                    // Escape regex special characters in the pattern, then wrap in word boundaries \b for exact word matching
                                                    const escapedPattern = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                                                    const flags = ignoreCasing ? 'gi' : 'g';
                                                    const regex = new RegExp(`\\b${escapedPattern}\\b`, flags);

                                                    // We can't easily style the replaced text differently without complex HTML tokenization,
                                                    // so we just output the transformed string in blue like the screenshot shows.
                                                    result = result.replace(regex, replacement);
                                                } catch (e) {
                                                    console.error("Invalid regex pattern", e);
                                                }
                                            });

                                            return <span className="text-blue-700">{result}</span>;
                                        })()}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Pro Tip Banner */}
                        <div className="bg-orange-50/50 border border-orange-200 rounded-lg p-4 mt-8 flex items-center gap-3">
                            <div>
                                <AlertCircle className="w-5 h-5 text-orange-500" />
                            </div>
                            <div>
                                <p className="text-[10px] font-bold text-orange-700 mb-1">Pro Tip: Case Insensitivity</p>
                                <p className="text-xs text-orange-800/80 leading-relaxed">
                                    When <strong>Ignore Casing</strong> is <span className="font-semibold">True</span> (default), "GK" will match "gk", "Gk", and "GK" (Case-Insensitive). If set to <span className="font-semibold">False</span>, it will only match exactly "GK" (Case-Sensitive).
                                </p>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </div >
    );
}
