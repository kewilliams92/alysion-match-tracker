import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MotionConfig } from "motion/react";
import App from "./App.jsx";
import "@fontsource/agdasima/400.css";
import "@fontsource/agdasima/700.css";
import "@fontsource/share-tech/400.css";
import "./index.css";

// light / dark: the saved choice, or the device setting; applied before the first paint
try { const m = localStorage.getItem("amt-theme") || "system"; document.documentElement.classList.toggle("dark-mode", m === "dark" || (m === "system" && matchMedia("(prefers-color-scheme: dark)").matches)); } catch { /* storage off */ }

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <App />
    </MotionConfig>
  </StrictMode>
);
