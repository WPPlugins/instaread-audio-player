import React, { useState, useEffect } from "react";
import Footer from "@/components/Footer";
import { WORDPRESS_EXTERNAL_API_URL } from "@/constants";

export default function Terms() {
    const [termsContent, setTermsContent] = useState<string>("");
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);
    const [lastUpdated, setLastUpdated] = useState<string>("March 1 2026");

    useEffect(() => {
        const fetchTerms = async () => {
            setIsLoading(true);
            setError(null);
            try {
                const response = await fetch(`${WORDPRESS_EXTERNAL_API_URL}/terms`);

                if (!response.ok) {
                    throw new Error(`Failed to fetch terms: ${response.status} ${response.statusText}`);
                }
                const result = await response.json();

                if (result.success && result.data && result.data.length > 0) {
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
    }, []);

    return (
        <div className="flex-1 flex flex-col min-h-screen bg-gray-50">
            <div className="max-w-4xl mx-auto p-6 md:p-8 w-full">
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 md:p-10 mb-8">
                    <h1 className="text-3xl font-bold text-gray-900 mb-2">Terms</h1>

                    <div className="prose prose-gray max-w-none space-y-6">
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
                </div>
            </div>

            {/* Footer */}
            <Footer />
        </div>
    );
}
