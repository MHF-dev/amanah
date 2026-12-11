import type { ComponentType, ReactNode } from "react";
import { Notice, Page } from "../components/ui";
import { CheckIcon, ChevronIcon, GearIcon, LedgerIcon, LoanIcon, ScaleIcon, ScrollIcon, ZakatIcon } from "../components/icons";
import { useData } from "../lib/store";
import { computeZakat, loanOutstanding, netWorth } from "../lib/zakat";
import { bnDigits, bnNum, dateBn, daysBetween, hijriBn, nextHawl, taka, todayIso } from "../lib/format";

export default function Home() {
  const data = useData();
  const today = todayIso();
  const z = computeZakat(data, data.settings.nisabBasis);
  const w = netWorth(data);
  const due = data.settings.hawlStart ? nextHawl(data.settings.hawlStart, today) : null;
  const overdue = data.loans.filter((l) => !l.forgiven && loanOutstanding(l) > 0 && l.dueDate && l.dueDate < today);

  const steps = [
    { done: data.prices.silver > 0 && data.prices.gold.k22 > 0, href: "#/settings", title: "সোনা-রূপার আজকের দাম দিন", hint: "নিসাব হিসাবের জন্য" },
    { done: data.assets.length > 0, href: "#/ledger", title: "খাতায় সম্পদ লিখুন", hint: "নগদ, ব্যাংক, সোনা, ব্যবসা" },
    { done: !!data.settings.hawlStart, href: "#/zakat", title: "যাকাতের তারিখ ঠিক করুন", hint: "কবে প্রথম নিসাবের মালিক হয়েছিলেন" },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  const hasData = data.assets.length > 0 || data.loans.length > 0 || data.liabilities.length > 0;

  return (
    <Page
      title={data.settings.name ? `আসসালামু আলাইকুম, ${data.settings.name}` : "আসসালামু আলাইকুম"}
      subtitle={`${dateBn(today)} · ${hijriBn(today)}`}
      action={
        <a href="#/settings" className="btn-ghost h-10 w-10 rounded-full p-0" aria-label="সেটিংস">
          <GearIcon size={20} />
        </a>
      }
    >
      {doneCount < steps.length && (
        <section className="card space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-brand-800">শুরু করুন</h2>
            <span className="text-sm text-black/55">
              {bnDigits(steps.length)}টির {bnDigits(doneCount)}টি সম্পন্ন
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-black/5">
            <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
          </div>
          <ol className="space-y-1">
            {steps.map((s, i) => (
              <li key={i}>
                <a href={s.href} className={`flex items-center gap-3 rounded-xl p-2 ${s.done ? "opacity-60" : "hover:bg-brand-50"}`}>
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                      s.done ? "bg-brand-600 text-white" : "bg-brand-50 text-brand-700 ring-1 ring-brand-100"
                    }`}
                  >
                    {s.done ? <CheckIcon size={16} /> : bnDigits(i + 1)}
                  </span>
                  <span className="flex-1">
                    <span className={`block font-medium ${s.done ? "line-through" : ""}`}>{s.title}</span>
                    <span className="block text-xs text-black/50">{s.hint}</span>
                  </span>
                  {!s.done && <ChevronIcon size={18} className="text-black/30" />}
                </a>
              </li>
            ))}
          </ol>
          <p className="text-xs text-black/50">🔒 সব তথ্য শুধু আপনার এই ফোনেই থাকে — কোনো সার্ভারে যায় না।</p>
        </section>
      )}

      {hasData && (
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-700 to-brand-800 p-5 text-white shadow">
          <div className="pointer-events-none absolute -top-10 -right-10 h-40 w-40 rounded-full bg-white/5" />
          <div className="text-sm text-white/70">নিট সম্পদ</div>
          <div className="text-3xl font-bold">{taka(w.assets + w.receivables - w.debts)}</div>
          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/10 pt-3 text-xs">
            <HeroStat label="সম্পদ" value={taka(w.assets)} />
            <HeroStat label="পাওনা" value={taka(w.receivables)} />
            <HeroStat label="দেনা" value={taka(w.debts)} />
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        {z.pricesMissing ? (
          <ActionTile href="#/settings" label="এ বছরের যাকাত" cta="দাম দিন" />
        ) : (
          <InfoTile href="#/zakat" label="এ বছরের যাকাত" value={taka(z.zakatDue)} sub={z.meetsNisab ? "নিসাব পূর্ণ" : "নিসাব পূর্ণ হয়নি"} highlight={z.zakatDue > 0} />
        )}
        {due ? (
          <InfoTile
            href="#/zakat"
            label="যাকাতের তারিখ"
            value={due === today ? "আজ" : `${bnNum(daysBetween(today, due))} দিন`}
            sub={hijriBn(due)}
          />
        ) : (
          <ActionTile href="#/zakat" label="যাকাতের তারিখ" cta="সেট করুন" />
        )}
      </div>

      {overdue.length > 0 && (
        <a href="#/loans" className="block">
          <Notice tone="warn">
            {bnNum(overdue.length)}টি ধারের ফেরতের তারিখ পেরিয়ে গেছে: {overdue.map((l) => l.person).join(", ")}
          </Notice>
        </a>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Module href="#/zakat" icon={ZakatIcon} title="যাকাত" sub="নিসাব, হাওল ও প্রদান" tone="bg-emerald-50 text-emerald-700" />
        <Module href="#/loans" icon={LoanIcon} title="করযে হাসানা" sub="সুদমুক্ত ধারের হিসাব" tone="bg-sky-50 text-sky-700" />
        <Module href="#/faraid" icon={ScaleIcon} title="ফারায়েজ" sub="উত্তরাধিকার বণ্টন" tone="bg-amber-50 text-amber-700" />
        <Module href="#/will" icon={ScrollIcon} title="ওসিয়তনামা" sub="খসড়া ও প্রিন্ট" tone="bg-violet-50 text-violet-700" />
      </div>
      <Module href="#/ledger" icon={LedgerIcon} title="সম্পদের খাতা" sub="সব হিসাবের ভিত্তি — সম্পদ ও দেনা" tone="bg-stone-100 text-stone-700" wide />

      <blockquote className="rounded-2xl bg-white/60 p-4 text-center text-sm text-black/60 ring-1 ring-black/5">
        “আর তোমরা সালাত কায়েম করো এবং যাকাত দাও।”
        <span className="mt-1 block text-xs">— সূরা বাকারা ২:৪৩</span>
      </blockquote>
    </Page>
  );
}

function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-white/60">{label}</div>
      <div className="font-semibold">{value}</div>
    </div>
  );
}

function InfoTile({ href, label, value, sub, highlight }: { href: string; label: string; value: ReactNode; sub?: string; highlight?: boolean }) {
  return (
    <a href={href} className={`rounded-2xl p-4 shadow-sm ring-1 ring-black/5 ${highlight ? "bg-amber-50" : "bg-white"}`}>
      <div className="text-xs text-black/55">{label}</div>
      <div className={`mt-1 text-xl font-bold ${highlight ? "text-amber-900" : ""}`}>{value}</div>
      {sub && <div className="mt-0.5 truncate text-xs text-black/50">{sub}</div>}
    </a>
  );
}

function ActionTile({ href, label, cta }: { href: string; label: string; cta: string }) {
  return (
    <a href={href} className="rounded-2xl border border-dashed border-brand-600/40 bg-brand-50/60 p-4">
      <div className="text-xs text-black/55">{label}</div>
      <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-brand-700 px-3 py-1 text-sm font-semibold text-white">
        {cta}
        <ChevronIcon size={14} />
      </div>
    </a>
  );
}

function Module({
  href,
  icon: Icon,
  title,
  sub,
  tone,
  wide,
}: {
  href: string;
  icon: ComponentType<{ size?: number }>;
  title: string;
  sub: string;
  tone: string;
  wide?: boolean;
}) {
  return (
    <a href={href} className={`card flex gap-3 transition active:scale-[.98] ${wide ? "items-center" : "flex-col"}`}>
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tone}`}>
        <Icon size={24} />
      </span>
      <span className="flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="block text-xs text-black/50">{sub}</span>
      </span>
      {wide && <ChevronIcon size={18} />}
    </a>
  );
}
