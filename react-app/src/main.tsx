import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "react-datepicker/dist/react-datepicker.css";
import "./tailwind.css";


// If WordPress provided an initial route, set the hash before React mounts
if (typeof window !== "undefined") {
  const initialRoute = (window as any).INSTAREAD_DATA?.initialRoute;

  // Only override when no hash or at root
  if (
    initialRoute &&
    initialRoute !== "/" &&
    (window.location.hash === "" ||
      window.location.hash === "#" ||
      window.location.hash === "#/")
  ) {
    const cleanRoute = initialRoute.startsWith("/")
      ? initialRoute
      : `/${initialRoute}`;
    window.location.hash = `#${cleanRoute}`;
  }
}

// For local development, use 'root', for WordPress use 'instaread-admin-root'
const rootElement = document.getElementById("instaread-admin-root") || document.getElementById("root");
if (rootElement) {
  ReactDOM.createRoot(rootElement).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}
