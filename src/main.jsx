import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./index.css";
import App from "./App";

// Restore a static-host fallback before BrowserRouter reads the URL.
const requestedPath = new URLSearchParams(window.location.search).get("__spa_path");
if (requestedPath?.startsWith("/")) {
  try {
    const route = new URL(requestedPath, window.location.origin);
    if (route.origin === window.location.origin) {
      window.history.replaceState(null, "", route.href);
    }
  } catch {
    // Ignore malformed fallback URLs and render the current route.
  }
}

createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>
);
