import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import Toast from "../components/Toast";

export default function Welcome() {
  const navigate = useNavigate();
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    // Check for error parameters in the main window URL
    const urlParams = new URLSearchParams(window.location.search);
    const error = urlParams.get('ir_error');

    if (error === 'session_expired') {
      setToastMessage('Your Instaread account connection has expired or was removed. Please re-configure your settings or contact our team if you have any doubts.');
      // Clean up the URL while preserving the hash and other params
      const url = new URL(window.location.href);
      url.searchParams.delete('ir_error');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }

    // Check if plugin is already configured
    const isConfigured = (window as any).INSTAREAD_DATA?.isConfigured;
    const initialRoute = (window as any).INSTAREAD_DATA?.initialRoute;

    // Only redirect to /submitted if we are at root AND the plugin is configured
    // AND we didn't explicitly request another page via initialRoute
    if (isConfigured && (!initialRoute || initialRoute === "/")) {
      navigate("/submitted");
    }
  }, [navigate]);

  const handleGetStarted = () => {
    navigate("/register");
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-5">
      {toastMessage && (
        <Toast
          message={toastMessage}
          type="error"
          onClose={() => setToastMessage(null)}
        />
      )}
      <div className="w-full max-w-[574px] text-center">
        <div className="bg-white text-center mx-auto w-full max-w-full py-12 px-10 rounded-2xl shadow-lg border border-gray-200">
          <h2 className="font-semibold mb-4 text-2xl md:text-3xl text-gray-900">
            Enable Audio for Your Articles
          </h2>
          <p className="text-base leading-relaxed text-gray-600">
            Turn your WordPress posts into an on-page audio player.
          </p>
          <button
            className="inline-flex items-center justify-center gap-2 text-white rounded-full font-semibold cursor-pointer transition-all duration-200 hover:opacity-95 active:scale-[0.98] w-[240px] h-12 text-base bg-[#0085E6] hover:bg-[#0077CD] shadow-md my-6"
            onClick={handleGetStarted}
          >
            Get started
          </button>
          <p className="text-sm text-gray-500">
            This is your starting point — click Get started to configure the player.
          </p>
        </div>
      </div>
    </div>
  );
}

