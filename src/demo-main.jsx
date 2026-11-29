// Demo page: the dashboard as a brand-new player sees it, with the first-run tour. No sign-in, nothing saved.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MotionConfig } from "motion/react";
import SimpleApp from "./components/SimpleApp.jsx";
import "@fontsource/agdasima/400.css";
import "@fontsource/agdasima/700.css";
import "@fontsource/share-tech/400.css";
import "./index.css";

// set the theme before the first paint so there is no flash
try { const m = localStorage.getItem("amt-theme") || "system"; document.documentElement.classList.toggle("dark-mode", m === "dark" || (m === "system" && matchMedia("(prefers-color-scheme: dark)").matches)); } catch { /* storage off */ }

const DEMO_USER = { id: "demo", demo: true, user_metadata: { full_name: "Demo Player" } };
createRoot(document.getElementById("root")).render(
  <StrictMode><MotionConfig reducedMotion="user"><SimpleApp user={DEMO_USER} /></MotionConfig></StrictMode>
);
