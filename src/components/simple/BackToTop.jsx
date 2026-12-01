import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ArrowUp } from "@untitledui/icons";

/** Phones and small tablets: a round "back to top" button once you've scrolled a good way down. */
export default function BackToTop({ hidden = false }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const on = () => setShow(window.scrollY > window.innerHeight * 1.2);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const up = () => {
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });
  };
  return (
    <AnimatePresence>
      {show && !hidden && (
        <motion.button type="button" aria-label="Back to top" onClick={up}
          initial={{ opacity: 0, y: 12, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.9 }} transition={{ duration: 0.18 }}
          className="fixed right-4 bottom-[max(20px,calc(env(safe-area-inset-bottom)+12px))] z-40 grid size-12 cursor-pointer place-items-center rounded-full border-0 bg-[var(--solid)] text-[var(--on-solid)] shadow-[0_10px_24px_-8px_rgba(20,18,14,.55)] outline-focus-ring focus-visible:outline-2 focus-visible:outline-offset-2 md:hidden">
          <ArrowUp className="size-5" aria-hidden="true" />
        </motion.button>
      )}
    </AnimatePresence>
  );
}
