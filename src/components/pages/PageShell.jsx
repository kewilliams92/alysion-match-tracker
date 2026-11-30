import { ArrowLeft } from "@untitledui/icons";
import { Button } from "@/components/base/buttons/button";
import { useTheme, ThemeSwitch } from "../simple/Theme.jsx";
import { Link, navigate, usePath } from "../../lib/route.jsx";
import Footer from "../Footer.jsx";

const NAV = [["/about", "About"], ["/suggestions", "Suggestions"]];

/** Header and footer for the About and Suggestions pages */
export default function PageShell({ user, children }) {
  const [mode, setMode] = useTheme();
  const path = usePath();
  return (
    <div className="flex min-h-dvh flex-col bg-secondary">
      <header className="border-b border-secondary bg-primary">
        <div className="mx-auto flex w-full max-w-[1200px] flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 md:px-8">
          <Link to="/" className="flex items-center gap-3 rounded-lg outline-focus-ring focus-visible:outline-2 focus-visible:outline-offset-4">
            <span className="grid size-9 place-items-center rounded-lg bg-[var(--offwhite)] font-display text-xl font-bold text-[var(--on-offwhite)] ring-1 ring-[#e2ddd1] dark:ring-transparent">A</span>
            <span className="font-display text-[22px] leading-none font-bold text-primary">Alysion Match Tracker</span>
          </Link>
          <nav aria-label="Pages" className="order-3 flex w-full gap-1 sm:order-none sm:w-auto">
            {NAV.map(([to, label]) => (
              <Link key={to} to={to} aria-current={path === to ? "page" : undefined}
                className={`rounded-md px-3 py-1.5 text-[15px] font-semibold ${path === to ? "bg-[var(--solid)] text-[var(--on-solid)]" : "text-tertiary hover:bg-primary_hover hover:text-secondary"}`}>{label}</Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <ThemeSwitch mode={mode} setMode={setMode} />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[760px] flex-1 px-4 py-8 md:px-8 md:py-12">
        <Button size="sm" color="link-gray" iconLeading={ArrowLeft} onClick={() => navigate("/")} className="mb-6">
          {user ? "Back to the tracker" : "Back to sign in"}
        </Button>
        {children}
      </main>
      <Footer />
    </div>
  );
}
