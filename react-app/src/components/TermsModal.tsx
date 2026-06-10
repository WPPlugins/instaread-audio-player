import React, { useState, useEffect } from "react";
import { WORDPRESS_EXTERNAL_API_URL } from "@/constants";

interface TermsModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export default function TermsModal({ isOpen, onClose }: TermsModalProps) {
    const [termsContent, setTermsContent] = useState<string>("");
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [lastUpdated, setLastUpdated] = useState<string>("March 1 2026");

    useEffect(() => {
        if (isOpen) {
            const fetchTerms = async () => {
                setIsLoading(true);
                setError(null);
                try {
                    // Using the WORDPRESS_EXTERNAL_API_URL as specifically requested
                    const response = await fetch(`${WORDPRESS_EXTERNAL_API_URL}/terms`);

                    if (!response.ok) {
                        throw new Error(`Failed to fetch terms: ${response.status} ${response.statusText}`);
                    }
                    const result = await response.json();

                    if (result.success && result.data && result.data.length > 0) {
                        // Assuming the API returns an array of terms, we take the first one
                        const termData = result.data[0];
                        setTermsContent(termData.content || "");

                        if (termData.updatedAt) {
                            const date = new Date(termData.updatedAt);
                            setLastUpdated(date.toLocaleDateString('en-US', {
                                month: 'long',
                                day: 'numeric',
                                year: 'numeric'
                            }));
                        }
                    } else {
                        throw new Error('No terms data found');
                    }
                } catch (err) {
                    console.error("Error fetching terms:", err);
                    setError("Failed to load terms. Please try again later.");
                } finally {
                    setIsLoading(false);
                }
            };

            fetchTerms();
        }
    }, [isOpen]);

    if (!isOpen) return null;

    return (
        /* Backdrop */
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onClick={onClose}
        >
            {/* Modal panel */}
            <div
                className="relative bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[80vh] flex flex-col"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
                    <div>
                        <h2 className="text-xl font-bold text-gray-900">Terms</h2>
                    </div>
                    <button
                        onClick={onClose}
                        className="text-gray-400 hover:text-gray-600 transition-colors p-1 rounded-full hover:bg-gray-100 cursor-pointer"
                        aria-label="Close"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                {/* Scrollable content */}
                <div className="overflow-y-auto px-6 py-5 space-y-5 text-sm text-gray-700 leading-relaxed">
                    {isLoading ? (
                        <div className="flex justify-center items-center py-10">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900"></div>
                        </div>
                    ) : error ? (
                        <div className="text-red-500 py-4 text-center">{error}</div>
                    ) : termsContent ? (
                        <div 
                            className="font-sans text-gray-700 leading-relaxed"
                            dangerouslySetInnerHTML={{ __html: termsContent }}
                        />
                    ) : (
                        <div className="text-gray-500 py-4 text-center">No terms available.</div>
                    )}
                </div>

                {/* Footer */}
                <div className="px-6 py-3 border-t border-gray-100 flex justify-end">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 text-sm font-medium text-white bg-[#484444] hover:bg-[#3d3a3a] rounded-md transition-colors cursor-pointer"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
}
