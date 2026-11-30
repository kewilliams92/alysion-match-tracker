import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { rememberSignIn } from "../lib/signins.js";
import { sb, enabledProviders } from "../lib/api.js";
import FieldPie from "./FieldPie.jsx";
import Footer from "./Footer.jsx";
import SignInScreen from "./SignInScreen.jsx";
import { deckHue } from "../lib/decks.js";

const DEMO = [
  ["Yellow WarGreymon", 9], ["Green HerculesKabuterimon", 7], ["Red Rubeusdramon", 6],
  ["Blue Yukinamon", 5], ["Purple Plutomon", 4], ["Mega Zoo", 3],
].map(([d, n]) => { const h = deckHue(d); return { d, n, color: `var(--d${h})`, line: h === "Multi" ? "var(--mute)" : `var(--d${h})` }; });
const DEMO_TOTAL = DEMO.reduce((s, x) => s + x.n, 0);

const Discord = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.3a18.3 18.3 0 0 0-5.6 0L8.6 3a19.7 19.7 0 0 0-4.9 1.4C.6 9 .3 13.5.5 18a19.9 19.9 0 0 0 6 3l1.3-2.1a12.9 12.9 0 0 1-2-1l.5-.4a14.2 14.2 0 0 0 12.2 0l.5.4c-.6.4-1.3.7-2 1L18.3 21a19.8 19.8 0 0 0 6-3c.4-5.2-.7-9.6-4-13.6ZM8.5 15.3c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Zm7 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Z" /></svg>
);

const Google = () => (
  <svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.8 6.1C12.4 13.6 17.7 9.5 24 9.5z" /><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z" /><path fill="#FBBC05" d="M10.5 28.6c-.5-1.5-.8-3-.8-4.6s.3-3.1.8-4.6l-7.8-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.8-6.1z" /><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.9l-7.8 6.1C6.6 42.6 14.6 48 24 48z" /></svg>
);

const FEATS = [
  ["Two taps per game", "Pick the decks, tap Won or Lost, confirm. Short names work too: “zeph”, “herc”, “rusty”.", <path key="a" d="M20 6 9 17l-5-5" />],
  ["Matchups and trends", "Win rate against every deck, going first or second, your streak, and how your season is going.", [<path key="a" d="M3 3v18h18" />, <path key="b" d="m7 15 4-4 3 3 5-6" />]],
  ["What you're facing", "The decks you meet at each rank, with the boss Digimon you keep running into.", [<path key="a" d="M21 12a9 9 0 1 1-9-9v9z" />, <path key="b" d="M15 3.5A9 9 0 0 1 20.5 9H15z" />]],
  ["Your data, yours", "Download every game as a spreadsheet whenever you want. Nobody else can see your games.", [<path key="a" d="M12 3v12" />, <path key="b" d="m7 10 5 5 5-5" />, <path key="c" d="M5 21h14" />]],
];

export default function Landing() {
  const [prov, setProv] = useState(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  // back button from Discord / Google can restore this page as it was: clear the sign-in screen
  useEffect(() => {
    const on = (e) => { if (e.persisted) setBusy(false); };
    addEventListener("pageshow", on); return () => removeEventListener("pageshow", on);
  }, []);
  useEffect(() => {
    enabledProviders().then(setProv);
    const q = new URLSearchParams(location.search + "&" + location.hash.replace(/^#/, ""));
    const err = q.get("error_description");
    if (!err) return;
    history.replaceState(null, "", location.pathname);
    // a quick Discord sign-in (no approval screen) can fail if Discord wants approval again: retry once with the screen
    let quick = null; try { quick = sessionStorage.getItem("amt-discord-quick"); sessionStorage.removeItem("amt-discord-quick"); } catch { /* storage off */ }
    if (quick) { signIn("discord", { forceApprove: true }); return; }
    setMsg("Sign-in didn't finish: " + err.replace(/\+/g, " "));
  }, []);
  const signIn = async (provider = "discord", { forceApprove = false } = {}) => {
    setBusy(provider);
    // let the "Signing you in" screen paint before the browser leaves for Discord / Google
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 60)));
    // Discord shows its "Authorize" screen every time unless asked not to. Skip it for players who
    // have signed in with Discord on this device before (they've already approved the tracker).
    let seen = false; try { seen = localStorage.getItem("amt-discord-approved") === "1"; } catch { /* storage off */ }
    const quick = provider === "discord" && seen && !forceApprove;
    try { if (quick) sessionStorage.setItem("amt-discord-quick", "1"); else sessionStorage.removeItem("amt-discord-quick"); } catch { /* storage off */ }
    rememberSignIn(provider);
    const { error } = await sb.auth.signInWithOAuth({
      provider,
      options: { redirectTo: location.origin + location.pathname, ...(quick ? { queryParams: { prompt: "none" } } : {}) },
    });
    if (error) { setBusy(false); setMsg("Couldn't start sign-in. Try again."); }
  };

  return (
    <div>
      {busy && <SignInScreen text={`Signing you in with ${busy === "google" ? "Google" : "Discord"}…`} />}
      <section className="housing pb-24 pt-12 sm:pt-16">
        <div className="wrap grid max-w-[1280px] items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)]">
          <div>
            <motion.p className="m-0 mb-3 text-[15px] font-semibold text-[#9a4a1f] dark:text-[#ffd2b8]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }}>For Digimon Alysion players</motion.p>
            <motion.h1 className="text-[clamp(40px,7vw,72px)] tracking-[-0.01em]" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 200, damping: 24 }}>
              Know your matchups.
            </motion.h1>
            <p className="m-0 mt-4 max-w-[34em] text-[clamp(17px,2.2vw,20px)] text-mute">Log every ladder game in two taps. The tracker shows which decks you beat, which ones beat you, and what the field at your rank is playing.</p>
            <motion.div className="mt-8 max-w-[440px] rounded-[22px] bg-card p-5 text-ink shadow-[0_24px_60px_-24px_rgba(0,0,0,.6)]" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15, type: "spring", stiffness: 220, damping: 26 }}>
              <h2 className="mb-1.5 text-2xl">Start tracking</h2>
              <p className="hint m-0 mb-3.5">Sign in to save your games. They're private to you.</p>
              {prov?.discord !== false || prov?.google ? (<div className="grid gap-2.5">
                {prov?.discord !== false && <motion.button type="button" disabled={busy} onClick={() => signIn("discord")} whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}
                  className="flex min-h-[54px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl border-0 bg-[#5865F2] text-[17px] font-semibold text-white shadow-[0_10px_24px_-10px_#5865F2] disabled:opacity-60">
                  <Discord /> Continue with Discord
                </motion.button>}
                {prov?.google && <motion.button type="button" disabled={busy} onClick={() => signIn("google")} whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}
                  className="flex min-h-[54px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-line bg-white text-[17px] font-semibold text-[#1f1f1f] disabled:opacity-60">
                  <Google /> Continue with Google
                </motion.button>}
              </div>) : <p className="hint">Sign-in isn't switched on yet.</p>}
              {msg && <p role="status" className="mb-0 mt-3 rounded-xl bg-lossbg px-3 py-2.5 text-sm">{msg}</p>}
            </motion.div>
          </div>
          <motion.figure className="m-0 rounded-[26px] border border-line bg-card/60 p-2.5 shadow-[0_30px_80px_-40px_rgba(0,0,0,.45)]" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.1, duration: 0.5 }}>
            <div className="rounded-[18px] bg-card px-4 pb-3 pt-4 text-ink">
              <p className="m-0 font-display text-lg font-bold">What you're facing</p>
              <FieldPie slices={DEMO} total={DEMO_TOTAL} demo />
            </div>
            <figcaption className="px-2 pb-1 pt-2.5 text-[13px] text-mute">Example: the decks a Gold player met over 34 games. Yours fills in as you log.</figcaption>
          </motion.figure>
        </div>
      </section>
      <section className="wrap max-w-[1280px] py-12" aria-label="What the tracker does">
        <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {FEATS.map(([h, p, icon]) => (
            <div key={h}>
              <div className="mb-3 grid h-11 w-11 place-items-center rounded-xl bg-card text-cob2 shadow-[0_8px_20px_-14px_rgba(10,17,48,.6)]" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{icon}</svg>
              </div>
              <h3 className="mb-1.5 text-lg">{h}</h3>
              <p className="m-0 text-[15px] text-mute">{p}</p>
            </div>
          ))}
        </div>
      </section>
      <Footer />
    </div>
  );
}
