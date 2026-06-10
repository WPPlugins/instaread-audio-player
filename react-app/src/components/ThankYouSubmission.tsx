import { useNavigate } from "react-router-dom";
import { Button } from "./ui/button";
import { CheckCircle2 } from "lucide-react";
import Footer from "./Footer";

export default function ThankYouSubmission() {
    const navigate = useNavigate();

    return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
            <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-8 text-center">
                {/* Success Icon */}
                <div className="flex justify-center mb-6">
                    <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center">
                        <CheckCircle2 className="w-12 h-12 text-green-600" />
                    </div>
                </div>

                {/* Title */}
                <h1 className="text-2xl font-bold text-gray-900 mb-4">
                    Request Submitted Successfully!
                </h1>

                {/* Message */}
                <p className="text-gray-600 mb-8">
                    Your Instaread Audio Player configuration has been saved. You can now manage your audio player settings and customize your experience.
                </p>

                {/* Action Button */}
                <Button
                    onClick={() => navigate("/configuration")}
                    className="w-full text-white font-semibold shadow-md hover:shadow-lg py-6 rounded-[30px]"
                    style={{
                        background: 'linear-gradient(94.24deg, #0085E6 -3.4%, #0077CD 100.54%)',
                    }}
                >
                    Continue to Configuration
                </Button>

                {/* Footer */}
                <Footer />
            </div>
        </div>
    );
}
