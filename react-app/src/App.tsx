import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import "./utils/wordpress"; // Ensure global types are loaded
import Welcome from "./views/Welcome";
import Register from "./views/Register";
import Submitted from "./views/Submitted";
import Request from "./views/Request";
import Contact from "./views/Contact";
import Terms from "./views/Terms";

function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Welcome />} />
        <Route path="/register" element={<Register />} />
        <Route path="/submitted" element={<Submitted />} />
        <Route path="/website" element={<Request />} />
        <Route path="/voice" element={<Request />} />
        <Route path="/configuration" element={<Request />} />
        <Route path="/position" element={<Request />} />
        <Route path="/manage-posts" element={<Request />} />
        <Route path="/ads" element={<Request />} />
        <Route path="/pronunciation" element={<Request />} />
        <Route path="/metrics" element={<Request />} />
        <Route path="/request" element={<Request />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
}

export default App;
