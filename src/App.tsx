import { useEffect, useState } from "react";
import Home from "./pages/Home";
import Ledger from "./pages/Ledger";
import Zakat from "./pages/Zakat";
import Loans from "./pages/Loans";
import Faraid from "./pages/Faraid";
import Settings from "./pages/Settings";

const ROUTES = {
  "/": { label: "হোম", icon: "⌂", el: Home },
  "/ledger": { label: "খাতা", icon: "📒", el: Ledger },
  "/zakat": { label: "যাকাত", icon: "🕌", el: Zakat },
  "/loans": { label: "ঋণ", icon: "🤝", el: Loans },
  "/faraid": { label: "ফারায়েজ", icon: "⚖️", el: Faraid },
  "/settings": { label: "সেটিংস", icon: "⚙︎", el: Settings },
} as const;
type Path = keyof typeof ROUTES;
const NAV: Path[] = ["/", "/ledger", "/zakat", "/loans", "/faraid"];

function currentPath(): Path {
  const p = window.location.hash.replace(/^#/, "") || "/";
  return p in ROUTES ? (p as Path) : "/";
}

export default function App() {
  const [path, setPath] = useState<Path>(currentPath);
  useEffect(() => {
    const on = () => {
      setPath(currentPath());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);

  const Page = ROUTES[path].el;
  return (
    <>
      <main>
        <Page />
      </main>
      <nav className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-black/5 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <ul className="mx-auto grid max-w-2xl grid-cols-5">
          {NAV.map((p) => (
            <li key={p}>
              <a
                href={`#${p}`}
                aria-current={path === p ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 py-2 text-xs ${path === p ? "font-semibold text-brand-700" : "text-black/50"}`}
              >
                <span className="text-lg leading-none">{ROUTES[p].icon}</span>
                {ROUTES[p].label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
