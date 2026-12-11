import { useState } from "react";
import { ZakatIcon } from "../components/icons";
import { Empty, Field, Modal, Notice, NumberInput, Page, Stat, confirmDelete } from "../components/ui";
import { remove, update, upsert, useData } from "../lib/store";
import type { ZakatCategory, ZakatPayment } from "../lib/types";
import { NISAB_GOLD_GRAMS, NISAB_SILVER_GRAMS, computeZakat, type ZakatLine } from "../lib/zakat";
import { bnDigits, bnNum, dateBn, daysBetween, hijriAnniversary, hijriBn, hijriParts, nextHawl, parseDate, taka, todayIso, uid } from "../lib/format";
import { ColumnChart } from "../components/charts";
import { downloadFile, hawlIcs, notificationsSupported, requestNotifications } from "../lib/reminders";

export const ZAKAT_CATEGORIES: Record<ZakatCategory, string> = {
  fuqara: "ফকির (নিঃস্ব)",
  masakin: "মিসকিন (অভাবী)",
  amilin: "যাকাত আদায়কারী কর্মী",
  muallafa: "মুআল্লাফাতুল কুলুব (মন জয়)",
  riqab: "দাসমুক্তি/বন্দিমুক্তি",
  gharimin: "ঋণগ্রস্ত",
  fisabilillah: "আল্লাহর পথে",
  ibnSabil: "বিপদগ্রস্ত মুসাফির",
};

export default function Zakat() {
  const data = useData();
  const { settings } = data;
  const r = computeZakat(data, settings.nisabBasis);
  const [pay, setPay] = useState<ZakatPayment | null>(null);

  const today = todayIso();
  const due = settings.hawlStart ? nextHawl(settings.hawlStart, today) : null;
  // Payments made within the current hawl year count towards this year's zakat.
  const periodStart = due ? (hijriAnniversary(settings.hawlStart, -1 + yearsSince(settings.hawlStart, due)) ?? settings.hawlStart) : "";
  const paidThisYear = data.zakatPayments.filter((p) => !periodStart || p.date >= periodStart).reduce((s, p) => s + p.amount, 0);
  const remaining = Math.max(0, r.zakatDue - paidThisYear);

  return (
    <Page icon={ZakatIcon} tone="bg-emerald-50 text-emerald-700" title="যাকাত" subtitle="হানাফি মাযহাব অনুযায়ী · চন্দ্রবছর (হাওল) পূর্ণ হলে ২.৫%">
      {r.pricesMissing && (
        <Notice tone="warn">
          নিসাব হিসাবের জন্য সোনা/রূপার বর্তমান দাম লাগবে। <a href="#/settings" className="font-semibold underline">সেটিংসে দাম দিন</a> (বাজুসের সর্বশেষ দাম দেখে)।
        </Notice>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Stat tone="brand" label="এ বছরের যাকাত" value={taka(r.zakatDue)} />
        <Stat label="এখনো বাকি" value={taka(remaining)} tone={remaining > 0 ? "warn" : "default"} />
      </div>

      <section className="card space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">নিসাব</h2>
          <span className={`chip ${r.meetsNisab ? "bg-brand-100 text-brand-800" : "bg-ink/5 text-ink/60"}`}>
            {r.meetsNisab ? "নিসাব পূর্ণ — যাকাত ফরজ" : "নিসাব পূর্ণ হয়নি"}
          </span>
        </div>
        <p className="text-sm text-ink/65">
          {r.basisUsed === "silver"
            ? `রূপার নিসাব: ${bnNum(NISAB_SILVER_GRAMS)} গ্রাম (সাড়ে ৫২ ভরি) রূপার দাম = ${taka(r.nisabValue)}`
            : `সোনার নিসাব: ${bnNum(NISAB_GOLD_GRAMS)} গ্রাম (সাড়ে ৭ ভরি) সোনা। আপনার আছে ${bnNum(r.goldGrams)} গ্রাম।`}
        </p>
        {settings.nisabBasis === "auto" && (
          <p className="text-xs text-ink/50">
            শুধু সোনা থাকলে সোনার ওজন দিয়ে, আর নগদ টাকা বা অন্য সম্পদ মিশ্রিত থাকলে রূপার নিসাব দিয়ে হিসাব হয় (হানাফি মত)। সেটিংসে বদলানো যায়।
          </p>
        )}
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">হিসাবের বিস্তারিত</h2>
        <Lines title="যাকাতযোগ্য সম্পদ" lines={r.assets} empty="খাতায় কোনো যাকাতযোগ্য সম্পদ নেই" />
        {r.receivables.length > 0 && <Lines title="ফেরতযোগ্য পাওনা (করযে হাসানা)" lines={r.receivables} />}
        {r.deductions.length > 0 && <Lines title="বাদ যাবে: দেনা" lines={r.deductions} negative />}
        <div className="space-y-1 border-t border-ink/10 pt-2 text-sm">
          <Row label="মোট যাকাতযোগ্য" value={taka(r.totalAssets)} />
          <Row label="(−) দেনা" value={taka(r.totalDeductions)} />
          <Row label="নিট যাকাতযোগ্য সম্পদ" value={taka(r.net)} bold />
          <Row label="যাকাত (২.৫%)" value={taka(r.zakatDue)} bold />
        </div>
        {r.exempt.length > 0 && (
          <details className="text-sm text-ink/60">
            <summary className="cursor-pointer">যাকাতমুক্ত সম্পদ ({bnNum(r.exempt.length)}টি)</summary>
            <ul className="mt-2 space-y-1">
              {r.exempt.map((l, i) => (
                <li key={i} className="flex justify-between">
                  <span>{l.label}</span>
                  <span>{taka(l.amount)}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
        <a href="#/ledger" className="btn-ghost w-full text-sm">
          খাতায় সম্পদ যোগ/সম্পাদনা করুন
        </a>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">হাওল (যাকাতবর্ষ)</h2>
        <Field label="যেদিন প্রথম নিসাব পরিমাণ সম্পদের মালিক হয়েছিলেন" hint="মনে না থাকলে আনুমানিক একটা তারিখ দিন, যেমন গত রমযানের ১ তারিখ">
          <input
            type="date"
            className="input"
            value={settings.hawlStart}
            max={today}
            onChange={(e) => update((d) => ({ ...d, settings: { ...d.settings, hawlStart: e.target.value } }))}
          />
        </Field>
        {settings.hawlStart && due && (
          <div className="rounded-xl bg-brand-50 p-3 text-sm">
            <div>
              শুরু: {dateBn(settings.hawlStart)} · {hijriBn(settings.hawlStart)}
            </div>
            <div className="mt-1 font-semibold text-brand-800">
              পরবর্তী যাকাত আদায়ের তারিখ: {dateBn(due)} · {hijriBn(due)}
            </div>
            <div className="text-ink/60">{due === today ? "আজই!" : `আর ${bnNum(daysBetween(today, due))} দিন বাকি`}</div>
          </div>
        )}
        {settings.hawlStart && <ReminderBox />}
      </section>

      <section className="card space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">যাকাত প্রদানের হিসাব</h2>
          <button
            className="btn-primary text-sm"
            onClick={() => setPay({ id: uid(), date: today, amount: remaining > 0 ? Math.round(remaining) : 0, recipient: "", category: "fuqara", note: "" })}
          >
            + প্রদান যোগ
          </button>
        </div>
        {data.zakatPayments.length === 0 ? (
          <Empty>কাকে কত যাকাত দিলেন লিখে রাখুন — পরের বছরের হিসাব সহজ হবে।</Empty>
        ) : (
          <ul className="divide-y divide-ink/5">
            {[...data.zakatPayments]
              .sort((a, b) => b.date.localeCompare(a.date))
              .map((p) => (
                <li key={p.id}>
                  <button className="flex w-full justify-between py-2 text-left" onClick={() => setPay(p)}>
                    <div>
                      <div className="font-medium">{p.recipient || ZAKAT_CATEGORIES[p.category]}</div>
                      <div className="text-xs text-ink/50">
                        {dateBn(p.date)} · {ZAKAT_CATEGORIES[p.category]}
                      </div>
                    </div>
                    <div className="font-semibold">{taka(p.amount)}</div>
                  </button>
                </li>
              ))}
          </ul>
        )}
        {periodStart && <p className="text-xs text-ink/50">চলতি যাকাতবর্ষে ({dateBn(periodStart)} থেকে) দেওয়া হয়েছে: {taka(paidThisYear)}</p>}
      </section>

      <YearlyChart />

      <Notice>
        যাকাত নিজের বাবা-মা, দাদা-দাদি, সন্তান, নাতি-নাতনি বা স্বামী/স্ত্রীকে দেওয়া যায় না। ভাই-বোন, চাচা, খালা প্রমুখ গরিব আত্মীয়কে দেওয়া যায় এবং তাতে দ্বিগুণ সওয়াব।
      </Notice>

      {pay && <PaymentForm key={pay.id} initial={pay} onClose={() => setPay(null)} />}
    </Page>
  );
}

function ReminderBox() {
  const { settings } = useData();
  const [perm, setPerm] = useState(notificationsSupported() ? Notification.permission : "denied");
  const setDays = async (n: number) => {
    update((d) => ({ ...d, settings: { ...d.settings, reminderDays: n } }));
    if (n > 0) setPerm(await requestNotifications());
  };
  const ics = () => {
    const text = hawlIcs(settings.hawlStart, settings.reminderDays);
    if (text) downloadFile("amanah-zakat.ics", text, "text/calendar");
  };
  return (
    <div className="space-y-2 border-t border-ink/5 pt-3">
      <div className="text-sm font-medium">রিমাইন্ডার</div>
      <div className="grid grid-cols-5 gap-1 rounded-xl bg-ink/5 p-1 text-xs font-medium">
        {[0, 1, 3, 7, 15].map((n) => (
          <button key={n} className={`rounded-lg py-2 ${settings.reminderDays === n ? "bg-surface shadow-sm" : "text-ink/55"}`} onClick={() => setDays(n)}>
            {n === 0 ? "বন্ধ" : `${bnDigits(n)} দিন আগে`}
          </button>
        ))}
      </div>
      {settings.reminderDays > 0 && perm === "granted" && <p className="text-xs text-brand-700">✓ অ্যাপ খুললে বা ব্যাকগ্রাউন্ডে (ইনস্টল করা থাকলে) ফোনে নোটিফিকেশন আসবে।</p>}
      {settings.reminderDays > 0 && perm !== "granted" && (
        <p className="text-xs text-amber-800">নোটিফিকেশনের অনুমতি দেওয়া হয়নি। ব্রাউজারের সেটিংস থেকে অনুমতি দিন, অথবা নিচের ক্যালেন্ডার ফাইলটি ব্যবহার করুন।</p>
      )}
      <button className="btn-ghost w-full text-sm" onClick={ics}>
        ফোনের ক্যালেন্ডারে যোগ করুন (আগামী ৫ বছর)
      </button>
      <p className="text-xs text-ink/50">ক্যালেন্ডারের রিমাইন্ডার সব ফোনেই নির্ভরযোগ্যভাবে কাজ করে — অ্যাপ না খুললেও।</p>
    </div>
  );
}

function YearlyChart() {
  const data = useData();
  const byYear = new Map<number, number>();
  for (const p of data.zakatPayments) {
    const d = parseDate(p.date);
    if (!d || p.amount <= 0) continue;
    const y = hijriParts(d).y;
    byYear.set(y, (byYear.get(y) ?? 0) + p.amount);
  }
  if (byYear.size === 0) return null;
  const years = [...byYear.keys()].sort((a, b) => a - b);
  const span: number[] = [];
  for (let y = Math.max(years[0], years[years.length - 1] - 5); y <= years[years.length - 1]; y++) span.push(y);
  const rows = span.map((y) => ({ label: `${bnDigits(y)} হি.`, value: byYear.get(y) ?? 0, display: taka(byYear.get(y) ?? 0) }));
  return (
    <section className="card space-y-3">
      <div>
        <h2 className="font-semibold">বছরভিত্তিক যাকাত প্রদান</h2>
        <p className="text-xs text-ink/50">হিজরি বছর অনুযায়ী মোট প্রদান · কলামে চাপলে পরিমাণ দেখাবে</p>
      </div>
      <ColumnChart data={rows} format={(v) => taka(v)} caption="হিজরি বছর অনুযায়ী যাকাত প্রদানের কলাম চার্ট" />
    </section>
  );
}

function yearsSince(startIso: string, dueIso: string) {
  for (let y = 1; y < 200; y++) if (hijriAnniversary(startIso, y) === dueIso) return y;
  return 1;
}

function Lines({ title, lines, negative, empty }: { title: string; lines: ZakatLine[]; negative?: boolean; empty?: string }) {
  return (
    <div>
      <div className="mb-1 text-xs font-semibold text-ink/50">{title}</div>
      {lines.length === 0 && empty && <div className="text-sm text-ink/45">{empty}</div>}
      <ul className="space-y-1 text-sm">
        {lines.map((l, i) => (
          <li key={i} className="flex justify-between">
            <span>{l.label}</span>
            <span className={negative ? "text-red-700" : ""}>
              {negative ? "−" : ""}
              {taka(l.amount)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between ${bold ? "font-bold" : ""}`}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

function PaymentForm({ initial, onClose }: { initial: ZakatPayment; onClose: () => void }) {
  const data = useData();
  const [p, setP] = useState(initial);
  const exists = data.zakatPayments.some((x) => x.id === p.id);
  const set = (x: Partial<ZakatPayment>) => setP({ ...p, ...x });
  return (
    <Modal open title={exists ? "প্রদান সম্পাদনা" : "যাকাত প্রদান"} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          upsert("zakatPayments", p);
          onClose();
        }}
      >
        <Field label="পরিমাণ (টাকা)">
          <NumberInput value={p.amount} onChange={(v) => set({ amount: v })} />
        </Field>
        <Field label="তারিখ">
          <input type="date" className="input" value={p.date} onChange={(e) => set({ date: e.target.value })} />
        </Field>
        <Field label="কাকে দিলেন">
          <input className="input" value={p.recipient} placeholder="নাম বা প্রতিষ্ঠান" onChange={(e) => set({ recipient: e.target.value })} />
        </Field>
        <Field label="খাত (সূরা তাওবা ৯:৬০)">
          <select className="input" value={p.category} onChange={(e) => set({ category: e.target.value as ZakatCategory })}>
            {Object.entries(ZAKAT_CATEGORIES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <Field label="নোট">
          <input className="input" value={p.note} onChange={(e) => set({ note: e.target.value })} />
        </Field>
        <div className="flex gap-2 pt-2">
          <button className="btn-primary flex-1" type="submit" disabled={p.amount <= 0}>
            সংরক্ষণ
          </button>
          {exists && (
            <button
              type="button"
              className="btn-danger"
              onClick={() => {
                if (confirmDelete("এই প্রদান")) {
                  remove("zakatPayments", p.id);
                  onClose();
                }
              }}
            >
              মুছুন
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}
