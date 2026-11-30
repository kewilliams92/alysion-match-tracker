import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MotionConfig } from "motion/react";
import App from "./App.jsx";
import "@fontsource/pixelify-sans/500.css";
import "@fontsource/pixelify-sans/600.css";
import "@fontsource/pixelify-sans/700.css";
import "@fontsource/atkinson-hyperlegible/400.css";
import "@fontsource/atkinson-hyperlegible/700.css";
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
