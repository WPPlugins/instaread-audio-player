import { Link } from "react-router-dom";
import { INSTAREAD_LOGO_URL } from "@/constants";

export default function Header() {
    return (
        <header className="w-full bg-[#484444] py-4 px-6 md:px-8 flex items-center shadow-md">
            <Link to="/" className="inline-block hover:opacity-80 transition-opacity">
                <img
                    src={INSTAREAD_LOGO_URL}
                    alt="Instaread"
                    className="h-8 w-auto"
                    style={{ filter: "brightness(0) invert(1)" }} // Make logo white for black background
                />
            </Link>
        </header>
    );
}
