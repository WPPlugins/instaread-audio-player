import { useState } from "react";
import TermsModal from "@/components/TermsModal";

interface FooterProps {
    showTerms?: boolean;
}

export default function Footer({ showTerms = true }: FooterProps) {
    const currentYear = new Date().getFullYear();
    const [isTermsModalOpen, setIsTermsModalOpen] = useState(false);

    return (
        <>
            <div className="pb-2 pt-2 px-8 mt-auto bg-transparent">
                <p className="text-center text-xs text-gray-400 font-medium">
                    {showTerms && (
                        <>
                            <button
                                type="button"
                                onClick={() => setIsTermsModalOpen(true)}
                                className="text-primary hover:underline font-medium bg-transparent border-none p-0 cursor-pointer text-xs"
                            >
                                Terms
                            </button>
                            {" "}&nbsp;{" "}
                        </>
                    )}
                    &copy; Instaread {currentYear}. All rights reserved
                </p>
            </div>
            {showTerms && (
                <TermsModal isOpen={isTermsModalOpen} onClose={() => setIsTermsModalOpen(false)} />
            )}
        </>
    );
}
