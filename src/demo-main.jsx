// Demo page: the dashboard as a brand-new player sees it, with the first-run tour. No sign-in, nothing saved.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MotionConfig } from "motion/react";
import SimpleApp from "./components/SimpleApp.jsx";
import About from "./components/pages/About.jsx";
import Suggestions from "./components/pages/Suggestions.jsx";
import { usePath } from "./lib/route.jsx";
import "@fontsource/pixelify-sans/500.css";
import "@fontsource/pixelify-sans/600.css";
import "@fontsource/pixelify-sans/700.css";
import "@fontsource/atkinson-hyperlegible/400.css";
import "@fontsource/atkinson-hyperlegible/700.css";
import "./index.css";

// set the theme before the first paint so there is no flash
try { const m = localStorage.getItem("amt-theme") || "system"; document.documentElement.classList.toggle("dark-mode", m === "dark" || (m === "system" && matchMedia("(prefers-color-scheme: dark)").matches)); } catch { /* storage off */ }

const DEMO_USER = { id: "demo", demo: true, user_metadata: { full_name: "Demo Player" } };
function DemoRoot() {
  const path = usePath();
  if (path.endsWith("/about")) return <About user={DEMO_USER} />;
  if (path.endsWith("/suggestions")) return <Suggestions user={DEMO_USER} />;
  return <SimpleApp user={DEMO_USER} />;
}
createRoot(document.getElementById("root")).render(
  <StrictMode><MotionConfig reducedMotion="user"><DemoRoot /></MotionConfig></StrictMode>
);
