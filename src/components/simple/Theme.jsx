import { useEffect, useState } from "react";
import { Sun, Moon01, Monitor01 } from "@untitledui/icons";
import { ButtonGroup, ButtonGroupItem } from "@/components/base/button-group/button-group";

// Light / dark / follow the device. Untitled UI's dark mode is a class on <html>.
export function useTheme() {
  const [mode, setMode] = useState(() => { try { return localStorage.getItem("amt-theme") || "system"; } catch { return "system"; } });
  useEffect(() => {
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => document.documentElement.classList.toggle("dark-mode", mode === "dark" || (mode === "system" && mq.matches));
    apply(); try { localStorage.setItem("amt-theme", mode); } catch { /* storage off */ }
    mq.addEventListener("change", apply); return () => mq.removeEventListener("change", apply);
  }, [mode]);
  return [mode, setMode];
}

export function ThemeSwitch({ mode, setMode }) {
  return (
    <ButtonGroup size="sm" aria-label="Colour theme" selectedKeys={new Set([mode])} disallowEmptySelection
      onSelectionChange={(k) => { const v = [...k][0]; if (v) setMode(String(v)); }}>
      <ButtonGroupItem id="light" iconLeading={Sun} aria-label="Light mode" className="selected:bg-[var(--solid)] selected:text-[var(--on-solid)] selected:*:data-icon:text-[var(--on-solid)]" />
      <ButtonGroupItem id="dark" iconLeading={Moon01} aria-label="Dark mode" className="selected:bg-[var(--solid)] selected:text-[var(--on-solid)] selected:*:data-icon:text-[var(--on-solid)]" />
      <ButtonGroupItem id="system" iconLeading={Monitor01} aria-label="Match my device" className="selected:bg-[var(--solid)] selected:text-[var(--on-solid)] selected:*:data-icon:text-[var(--on-solid)]" />
    </ButtonGroup>
  );
}

