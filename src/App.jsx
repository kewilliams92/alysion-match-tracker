import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { sb } from "./lib/api.js";
import Landing from "./components/Landing.jsx";
import Dashboard from "./components/Dashboard.jsx";

export default function App() {
  const [user, setUser] = useState(undefined); // undefined = still checking
  useEffect(() => {
    sb.auth.getSession().then(({ data }) => setUser((u) => (u === undefined ? data.session?.user ?? null : u)));
    const { data } = sb.auth.onAuthStateChange((_e, session) => {
      const u = session?.user ?? null;
      setUser((prev) => (prev?.id === u?.id && prev !== undefined ? prev : u));
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (user === undefined) return <div className="grid min-h-[60vh] place-items-center text-mute">Loading…</div>;
  return (
    <AnimatePresence mode="wait">
      <motion.div key={user ? "app" : "landing"} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
        {user ? <Dashboard user={user} /> : <Landing />}
      </motion.div>
    </AnimatePresence>
  );
}
