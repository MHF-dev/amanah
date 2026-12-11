import { Notice, Page, Stat } from "../components/ui";
import { useData } from "../lib/store";
import { computeZakat, loanOutstanding, netWorth } from "../lib/zakat";
import { bnNum, dateBn, daysBetween, hijriBn, nextHawl, taka, todayIso } from "../lib/format";

export default function Home() {
  const data = useData();
  const today = todayIso();
  const z = computeZakat(data, data.settings.nisabBasis);
  const w = netWorth(data);
  const due = data.settings.hawlStart ? nextHawl(data.settings.hawlStart, today) : null;
  const overdue = data.loans.filter((l) => !l.forgiven && loanOutstanding(l) > 0 && l.dueDate && l.dueDate < today);
  const fresh = data.assets.length === 0 && data.loans.length === 0;

  return (
    <Page
      title={data.settings.name ? `আসসালামু আলাইকুম, ${data.settings.name}` : "আসসালামু আলাইকুম"}
      subtitle={hijriBn(today)}
      action={
        <a href="#/settings" className="btn-ghost text-sm" aria-label="সেটিংস">
          ⚙︎ সেটিংস
        </a>
      }
    >
      <div className="rounded-3xl bg-gradient-to-br from-brand-700 to-brand-800 p-5 text-white shadow">
        <div className="text-sm text-white/70">নিট সম্পদ</div>
        <div className="text-3xl font-bold">{taka(w.assets + w.receivables - w.debts)}</div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
          <div>
            <div className="text-white/60">সম্পদ</div>
            <div className="font-semibold">{taka(w.assets)}</div>
          </div>
          <div>
            <div className="text-white/60">পাওনা</div>
            <div className="font-semibold">{taka(w.receivables)}</div>
          </div>
          <div>
            <div className="text-white/60">দেনা</div>
            <div className="font-semibold">{taka(w.debts)}</div>
          </div>
        </div>
      </div>

      {fresh && (
        <div className="card space-y-3">
          <h2 className="text-lg font-bold text-brand-800">শুরু করুন — তিনটি ধাপে</h2>
          <ol className="space-y-2 text-sm">
            <li>
              <a href="#/settings" className="font-semibold text-brand-700 underline">১. সোনা-রূপার আজকের দাম দিন</a> — নিসাব হিসাবের জন্য
            </li>
            <li>
              <a href="#/ledger" className="font-semibold text-brand-700 underline">২. খাতায় সম্পদ লিখুন</a> — নগদ, ব্যাংক, সোনা, ব্যবসা
            </li>
            <li>
              <a href="#/loans" className="font-semibold text-brand-700 underline">৩. ধার-দেনা লিখুন</a> — যাকাত আর ফারায়েজে নিজে থেকেই যোগ হবে
            </li>
          </ol>
          <p className="text-xs text-black/50">সব তথ্য শুধু আপনার এই ডিভাইসেই থাকে — কোনো সার্ভারে যায় না।</p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <a href="#/zakat">
          <Stat label="এ বছরের যাকাত" value={z.pricesMissing ? "দাম দিন" : taka(z.zakatDue)} tone={z.zakatDue > 0 ? "warn" : "default"} />
        </a>
        <a href="#/zakat">
          <Stat label="যাকাতের তারিখ" value={due ? (due === today ? "আজ" : `${bnNum(daysBetween(today, due))} দিন বাকি`) : "সেট করুন"} />
        </a>
      </div>
      {due && <p className="-mt-2 text-xs text-black/50">পরবর্তী হাওল পূর্ণ হবে {dateBn(due)} ({hijriBn(due)})</p>}

      {overdue.length > 0 && (
        <a href="#/loans" className="block">
          <Notice tone="warn">
            {bnNum(overdue.length)}টি ধারের ফেরতের তারিখ পেরিয়ে গেছে: {overdue.map((l) => l.person).join(", ")}
          </Notice>
        </a>
      )}

      <div className="grid grid-cols-2 gap-3 text-center text-sm sm:grid-cols-4">
        <a href="#/zakat" className="card">
          <div className="text-2xl">🕌</div>
          <div className="mt-1 font-semibold">যাকাত</div>
        </a>
        <a href="#/loans" className="card">
          <div className="text-2xl">🤝</div>
          <div className="mt-1 font-semibold">করযে হাসানা</div>
        </a>
        <a href="#/faraid" className="card">
          <div className="text-2xl">⚖️</div>
          <div className="mt-1 font-semibold">ফারায়েজ</div>
        </a>
        <a href="#/will" className="card">
          <div className="text-2xl">📜</div>
          <div className="mt-1 font-semibold">ওসিয়তনামা</div>
        </a>
      </div>

      <blockquote className="rounded-2xl bg-white/60 p-4 text-center text-sm text-black/60 ring-1 ring-black/5">
        “আর তোমরা সালাত কায়েম করো এবং যাকাত দাও।”
        <span className="mt-1 block text-xs">— সূরা বাকারা ২:৪৩</span>
      </blockquote>
    </Page>
  );
}
