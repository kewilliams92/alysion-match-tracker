import { lazy, Suspense, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { sb } from "./lib/api.js";
import Landing from "./components/Landing.jsx";
import SignInScreen from "./components/SignInScreen.jsx";
import { usePath } from "./lib/route.jsx";
// the tracker loads only after sign-in, so the sign-in page stays light
const SimpleApp = lazy(() => import("./components/SimpleApp.jsx"));
const About = lazy(() => import("./components/pages/About.jsx"));
const Suggestions = lazy(() => import("./components/pages/Suggestions.jsx"));
const wait = <div className="grid min-h-[60vh] place-items-center text-mute">Loading…</div>;

export default function App() {
  const [user, setUser] = useState(undefined); // undefined = still checking
  const path = usePath();
  useEffect(() => {
    sb.auth.getSession().then(({ data }) => setUser((u) => (u === undefined ? data.session?.user ?? null : u)));
    const { data } = sb.auth.onAuthStateChange((_e, session) => {
      const u = session?.user ?? null;
      setUser((prev) => (prev?.id === u?.id && prev !== undefined ? prev : u));
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // coming back from Discord / Google (?code=…) or still checking the saved sign-in
  if (user === undefined) return <SignInScreen text={new URLSearchParams(location.search).has("code") ? "Signing you in…" : "Loading…"} />;
  // About and Suggestions work signed in or out
  if (path === "/about") return <Suspense fallback={wait}><About user={user} /></Suspense>;
  if (path === "/suggestions") return <Suspense fallback={wait}><Suggestions user={user} /></Suspense>;
  return (
    <AnimatePresence mode="wait">
      <motion.div key={user ? "app" : "landing"} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
        {user ? <Suspense fallback={<SignInScreen text="Loading your games…" />}><SimpleApp user={user} /></Suspense> : <Landing />}
      </motion.div>
    </AnimatePresence>
  );
}
