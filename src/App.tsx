import { useEffect, useState } from "react";
import Home from "./pages/Home";
import Ledger from "./pages/Ledger";
import Zakat from "./pages/Zakat";
import Loans from "./pages/Loans";
import Faraid from "./pages/Faraid";
import Settings from "./pages/Settings";
import Will from "./pages/Will";
import { applyUpdate, usePwa } from "./lib/pwa";
import { GearIcon, HomeIcon, LedgerIcon, LoanIcon, ScaleIcon, ScrollIcon, ZakatIcon } from "./components/icons";

const ROUTES = {
  "/": { label: "হোম", icon: HomeIcon, el: Home },
  "/ledger": { label: "খাতা", icon: LedgerIcon, el: Ledger },
  "/zakat": { label: "যাকাত", icon: ZakatIcon, el: Zakat },
  "/loans": { label: "ঋণ", icon: LoanIcon, el: Loans },
  "/faraid": { label: "ফারায়েজ", icon: ScaleIcon, el: Faraid },
  "/settings": { label: "সেটিংস", icon: GearIcon, el: Settings },
  "/will": { label: "ওসিয়ত", icon: ScrollIcon, el: Will },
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
  const pwa = usePwa();
  return (
    <>
      {!pwa.online && (
        <div className="no-print bg-amber-100 px-4 py-1.5 text-center text-xs text-amber-900">অফলাইন — সব কাজ চলবে, তথ্য এই ডিভাইসে সংরক্ষিত হচ্ছে</div>
      )}
      {pwa.updateReady && (
        <div className="no-print flex items-center justify-center gap-3 bg-brand-700 px-4 py-2 text-sm text-white">
          নতুন সংস্করণ এসেছে
          <button className="rounded-lg bg-white px-3 py-1 text-xs font-semibold text-brand-800" onClick={applyUpdate}>
            আপডেট করুন
          </button>
        </div>
      )}
      <main>
        <Page />
      </main>
      <nav className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-black/5 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <ul className="mx-auto grid max-w-2xl grid-cols-5">
          {NAV.map((p) => {
            const Icon = ROUTES[p].icon;
            const active = path === p || (p === "/faraid" && path === "/will");
            return (
              <li key={p}>
                <a
                  href={`#${p}`}
                  aria-current={active ? "page" : undefined}
                  className={`flex flex-col items-center gap-0.5 pt-1.5 pb-2 text-[11px] ${active ? "font-semibold text-brand-700" : "text-black/50"}`}
                >
                  <span className={`flex h-8 w-14 items-center justify-center rounded-full transition ${active ? "bg-brand-100" : ""}`}>
                    <Icon size={22} />
                  </span>
                  {ROUTES[p].label}
                </a>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
