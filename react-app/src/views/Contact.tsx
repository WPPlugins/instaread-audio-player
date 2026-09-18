import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { API_BASE_URL } from "@/constants";
import { getAssetPath } from "@/utils/wordpress";
import instareadLogo from "@/assets/instaread-logo.svg";
import Footer from "@/components/Footer";

export default function Contact() {
  const [formData, setFormData] = useState({
    email: "",
    message: "",
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<"success" | "error" | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitStatus(null);

    try {
      const response = await fetch(`${API_BASE_URL}mail/send-contact`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        throw new Error('Failed to send message');
      }

      setSubmitStatus("success");
      setFormData({ email: "", message: "" });
    } catch (error) {
      console.error('Error sending message:', error);
      setSubmitStatus("error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const faqs = [
    {
      question: "Will the audio update if I update my article text?",
      answer: "Yes, our system automatically detects updates to your articles. Once you save or update a published post in WordPress, we automatically reprocess the audio to ensure it's always in sync with your latest content.",
    },
    {
      question: "How do I get started with Instaread Audio Player?",
      answer: "Getting started is easy! Simply select your preferred voices, player design and click 'Connect to Instaread'. Establishing a connection and getting everything set-up can take up to 1 business day and articles will start getting automatically processed. Until the set-up is complete, you will see an 'Audio Coming Soon' label on your posts should you opt-in for the message.",
    },
    {
      question: "What voices are available for the audio player?",
      answer: "We offer Standard, Plus, Pro, and Premium voice tiers in both male and female options. By default, American standard voices are shown and selected. To use Plus, Pro, or Premium voices on your site you need to talk with the Instaread team; we'll help you get them configured.",
    },
    {
      question: "Can I customize the appearance of the audio player?",
      answer: "Yes! You can choose from different player designs (e.g. Compact Player, Acoustic Player), set the player color and player background color, adjust the player label text, and add custom advertisement text. You can also enable or disable disclaimer text below the player.",
    },
    {
      question: "How do I enable the audio player on my posts?",
      answer: "By default, the audio player is enabled for all posts. You can manage which specific posts feature the player in the Manage Posts section.",
    },
    {
      question: "What happens after I 'Connect to Instaread'?",
      answer: "Once you decide to Connect to Instaread, our team completes your set-up that includes connecting to audio processing, hosting, analytics, ad serving, etc. This process can take up to 1 business day. During set-up an 'Audio Coming Soon' label will appear on your posts should you opt-in for the message.",
    },
    {
      question: "Can I change my settings after establishing a connection?",
      answer: "Yes, you can update your settings at any time. However, the Website URL is locked for security; please contact us if you need to change the domain.",
    },
    {
      question: "Is there a cost associated with using Instaread Audio Player?",
      answer: "Most of the features are available for free. Pro, Premium and Voice Cloning are available for a fee.",
    },
    {
      question: "I see your audio player on several sites, but I’d like to customize the design. How can I do this?",
      answer: "We offer custom-designed solutions. Contact us to learn more.",
    },
    {
      question: "Why are the Ad-Free player designs greyed out in my dashboard?",
      answer: "Ad-Free designs remove the visual ad slot from the player and are available as a paid option, so they can’t be selected on your own. Set up your player with one of the ad-supported designs, then email contact@instaread.co — once we enable Ad-Free for your account it becomes selectable in your Player Design dropdown.",
    },
    {
      question: "Why convert my articles and stories to audio?",
      answer: "Audio boosts engagement, improves accessibility and SEO, and opens up new revenue streams",
    },
    {
      question: "I have thousands of old articles and publish new ones daily. How fast is audio generated?",
      answer: "New content is converted within minutes. We also convert your full archive for free when you go live.",
    },
    {
      question: "Who owns the audio files?",
      answer: "You do. We store them, but they’ll be deleted if you cancel the service",
    },
    {
      question: "Do you train AI on my content?",
      answer: "No. You retain all IP rights, and we don’t use your content to train models.",
    },
    {
      question: "Some of my content is paywalled. How do I restrict audio access?",
      answer: "We offer a “Subscribe to Listen” feature. Contact us to enable it.",
    },
    {
      question: "I offer an ad-free experience for subscribers. Can I suppress ads for them?",
      answer: "Yes, we can suppress ads for logged-in subscribers. Reach out for details.",
    },
    {
      question: "Are your voices AI-generated?",
      answer: "Yes, but they sound natural and lifelike.",
    },
    {
      question: "Do you provide analytics?",
      answer: "Yes, you’ll get access to a detailed analytics dashboard.",
    },
    {
      question: "How long does setup take?",
      answer: "Up to 1 business day to complete your set-up that includes connecting to audio processing, hosting, analytics, ad serving, etc. During set-up an 'Audio Coming Soon' label will appear on your posts should you opt-in for the message.",
    },
    {
      question: "Do you have an API?",
      answer: "Yes. Contact us for access",
    },
    {
      question: "How much revenue can I earn?",
      answer: "It depends on your traffic. Get in touch for a projection.",
    },
    {
      question: "Can I clone my voice?",
      answer: "Yes.",
    },
    {
      question: "How do I report a bug or technical issue?",
      answer: "If you encounter any technical issues or bugs, please use this contact form to report them. Include as much detail as possible about the issue, including your browser type, the page where it occurred, and any error messages you saw. Our technical team will investigate and get back to you promptly.",
    },
  ];

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Header with Logo - Commented out
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <a href="https://instaread.co/" target="_blank" rel="noopener noreferrer" className="cursor-pointer hover:opacity-80 transition-opacity">
          <img
            src={getAssetPath("assets/instaread-logo.svg", instareadLogo)}
            alt="Instaread"
            className="h-7"
          />
        </a>
      </div>
      */}

      {/* Main Content */}
      <div className="flex-1 p-8">
        <div className="max-w-7xl mx-auto">
          {/* Page Title */}
          <div className="text-center mb-12">
            <h1 className="text-4xl font-bold text-gray-900 mb-4">Contact Us</h1>
            <p className="text-lg text-gray-600">
              Have a question? We're here to help.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
            {/* Contact Form - Left Column (60%) */}
            <div className="lg:col-span-3 bg-white rounded-lg p-8" style={{ border: "1px solid #CBD5E1", borderRadius: "8px" }}>
              <h2 className="text-xl font-semibold text-gray-800 mb-6">Send us a Message</h2>

              {submitStatus === "success" && (
                <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-md">
                  <p className="text-green-800 text-sm">
                    Thank you! Your message has been sent successfully. We'll get back to you soon.
                  </p>
                </div>
              )}

              {submitStatus === "error" && (
                <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-md">
                  <p className="text-red-800 text-sm">
                    Something went wrong. Please try again later.
                  </p>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid grid-cols-1 gap-5">
                  <div>
                    <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
                      Your Email <span className="text-red-500">*</span>
                    </label>
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      required
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="your.email@example.com"
                      className="w-full"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="message" className="block text-sm font-medium text-gray-700 mb-2">
                    Message <span className="text-red-500">*</span>
                  </label>
                  <Textarea
                    id="message"
                    name="message"
                    required
                    value={formData.message}
                    onChange={handleChange}
                    placeholder="Tell us how we can help..."
                    rows={8}
                    className="w-full resize-none"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-gradient-to-br from-[#0085E6] to-[#0077CD] hover:opacity-90 text-white cursor-pointer"
                >
                  {isSubmitting ? "Sending..." : "Send Message"}
                </Button>
              </form>

              {/* Contact Info */}
              <div className="mt-8 pt-8 border-t border-gray-200">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="flex items-center gap-3">
                    <svg
                      className="w-8 h-8 text-blue-500 bg-blue-50 p-1.5 rounded-full flex-shrink-0"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                      />
                    </svg>
                    <div>
                      <p className="text-xs text-gray-500 font-semibold mb-0.5">Email us at</p>
                      <p className="text-sm font-medium text-gray-900">partnerships@instaread.com</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <svg
                      className="w-8 h-8 text-blue-500 bg-blue-50 p-1.5 rounded-full flex-shrink-0"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                    <div>
                      <p className="text-xs text-gray-500 font-semibold mb-0.5">Response Time</p>
                      <p className="text-sm font-medium text-gray-900">Within 24 hours</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* FAQ Section - Right Column (40%) */}
            <div className="lg:col-span-2 bg-white rounded-lg p-8" style={{ border: "1px solid #CBD5E1", borderRadius: "8px" }}>
              <h2 className="text-2xl font-bold text-gray-900 mb-6">Frequently Asked Questions</h2>

              <Accordion type="single" collapsible className="w-full">
                {faqs.map((faq, index) => (
                  <AccordionItem key={index} value={`item-${index}`} className="border-b border-gray-200">
                    <AccordionTrigger className="text-left font-medium text-gray-900 hover:text-gray-700 text-base py-4">
                      {faq.question}
                    </AccordionTrigger>
                    <AccordionContent className="text-gray-600 pb-4 pr-4 text-sm">
                      {faq.answer}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <Footer />
    </div>
  );
}

