// Demo page: the dashboard as a brand-new player sees it, with the first-run tour. No sign-in, nothing saved.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MotionConfig } from "motion/react";
import SimpleApp from "./components/SimpleApp.jsx";
import "@fontsource/agdasima/400.css";
import "@fontsource/agdasima/700.css";
import "@fontsource/share-tech/400.css";
import "./index.css";

// Untitled UI dark mode is a class on <html>; follow the device setting
const mq = matchMedia("(prefers-color-scheme: dark)");
const applyDark = () => document.documentElement.classList.toggle("dark-mode", mq.matches);
applyDark(); mq.addEventListener("change", applyDark);

const DEMO_USER = { id: "demo", demo: true, user_metadata: { full_name: "Demo Player" } };
createRoot(document.getElementById("root")).render(
  <StrictMode><MotionConfig reducedMotion="user"><SimpleApp user={DEMO_USER} /></MotionConfig></StrictMode>
);
