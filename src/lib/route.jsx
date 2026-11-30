import { useEffect, useState } from "react";

// Tiny router for the few real pages (/, /about, /suggestions). Vercel serves index.html for each.
export function navigate(path) {
  if (location.pathname + location.hash === path) return;
  history.pushState(null, "", path);
  dispatchEvent(new PopStateEvent("popstate"));
  window.scrollTo({ top: 0 });
}

export function usePath() {
  const [path, setPath] = useState(location.pathname);
  useEffect(() => {
    const on = () => setPath(location.pathname);
    addEventListener("popstate", on);
    return () => removeEventListener("popstate", on);
  }, []);
  return path;
}

/** A plain link that changes page without a reload */
export const Link = ({ to, onClick, ...rest }) => (
  <a href={to} {...rest} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); onClick?.(e); navigate(to); }} />
);
