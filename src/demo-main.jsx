// Demo page: the dashboard as a brand-new player sees it, with the first-run tour. No sign-in, nothing saved.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MotionConfig } from "motion/react";
import Dashboard from "./components/Dashboard.jsx";
import "@fontsource/agdasima/400.css";
import "@fontsource/agdasima/700.css";
import "@fontsource/share-tech/400.css";
import "./index.css";

const DEMO_USER = { id: "demo", demo: true, user_metadata: { full_name: "Demo Player" } };
createRoot(document.getElementById("root")).render(
  <StrictMode><MotionConfig reducedMotion="user"><Dashboard user={DEMO_USER} /></MotionConfig></StrictMode>
);
