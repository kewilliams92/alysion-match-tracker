import { motion } from "motion/react";

/** Full-screen "signing you in" state: shown before leaving for Discord/Google and while the sign-in finishes */
export default function SignInScreen({ text = "Signing you in…" }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15 }}
      className="fixed inset-0 z-[100] grid place-items-center bg-bg" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-5 px-6 text-center">
        <span className="grid size-14 place-items-center rounded-xl bg-[var(--offwhite)] font-display text-3xl font-bold text-[var(--on-offwhite)] ring-1 ring-[#e2ddd1] dark:ring-transparent">A</span>
        <span className="relative block h-1.5 w-40 overflow-hidden rounded-full bg-line" aria-hidden="true">
          <motion.i className="absolute inset-y-0 w-1/3 rounded-full bg-cob2" animate={{ x: ["-100%", "300%"] }} transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }} />
        </span>
        <p className="m-0 font-display text-[22px] text-ink">{text}</p>
      </div>
    </motion.div>
  );
}
