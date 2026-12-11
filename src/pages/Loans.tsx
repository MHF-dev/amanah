import { useState } from "react";
import { LoanIcon } from "../components/icons";
import { Empty, Field, Modal, Notice, NumberInput, Page, Stat, confirmDelete } from "../components/ui";
import { remove, upsert, useData } from "../lib/store";
import type { Loan, LoanDirection, LoanPayment } from "../lib/types";
import { loanOutstanding } from "../lib/zakat";
import { bnNum, dateBn, daysBetween, taka, todayIso, uid } from "../lib/format";

const newLoan = (direction: LoanDirection): Loan => ({
  id: uid(),
  direction,
  person: "",
  phone: "",
  amount: 0,
  date: todayIso(),
  dueDate: "",
  witnesses: "",
  note: "",
  payments: [],
  forgiven: false,
  forgivenDate: "",
  includeInZakat: true,
});

type Status = "active" | "overdue" | "repaid" | "forgiven";
function status(l: Loan, today = todayIso()): Status {
  if (l.forgiven) return "forgiven";
  if (loanOutstanding(l) <= 0) return "repaid";
  if (l.dueDate && l.dueDate < today) return "overdue";
  return "active";
}
const STATUS_LABEL: Record<Status, [string, string]> = {
  active: ["চলমান", "bg-brand-100 text-brand-800"],
  overdue: ["মেয়াদ পেরিয়েছে", "bg-amber-100 text-amber-900"],
  repaid: ["পরিশোধিত", "bg-ink/5 text-ink/60"],
  forgiven: ["মাফ করা হয়েছে", "bg-purple-100 text-purple-800"],
};

export default function Loans() {
  const data = useData();
  const [tab, setTab] = useState<LoanDirection>("given");
  const [editing, setEditing] = useState<Loan | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [showClosed, setShowClosed] = useState(false);

  const list = data.loans.filter((l) => l.direction === tab);
  const open = list.filter((l) => ["active", "overdue"].includes(status(l)));
  const closed = list.filter((l) => !["active", "overdue"].includes(status(l)));
  const totalGiven = data.loans.filter((l) => l.direction === "given").reduce((s, l) => s + loanOutstanding(l), 0);
  const totalTaken = data.loans.filter((l) => l.direction === "taken").reduce((s, l) => s + loanOutstanding(l), 0);
  const viewed = data.loans.find((l) => l.id === viewing) ?? null;

  return (
    <Page icon={LoanIcon} tone="bg-sky-50 text-sky-700"
      title="করযে হাসানা"
      subtitle="সুদমুক্ত ধারের লিখিত হিসাব (সূরা বাকারা ২:২৮২)"
      action={
        <button className="btn-primary text-sm" onClick={() => setEditing(newLoan(tab))}>
          + নতুন
        </button>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <Stat label="আমি পাব" value={<span className="text-brand-700">{taka(totalGiven)}</span>} />
        <Stat label="আমি দেব" value={<span className="text-red-700">{taka(totalTaken)}</span>} />
      </div>

      <div className="grid grid-cols-2 rounded-xl bg-ink/5 p-1 text-sm font-medium">
        {(["given", "taken"] as const).map((t) => (
          <button key={t} className={`rounded-lg py-2 ${tab === t ? "bg-surface shadow-sm" : "text-ink/55"}`} onClick={() => setTab(t)}>
            {t === "given" ? "যাদের ধার দিয়েছি" : "যাদের কাছে ধার নিয়েছি"}
          </button>
        ))}
      </div>

      {open.length === 0 ? (
        <Empty>{tab === "given" ? "কাউকে ধার দিলে এখানে লিখে রাখুন।" : "কারো কাছে ধার নিলে এখানে লিখে রাখুন।"}</Empty>
      ) : (
        <ul className="space-y-2">{open.map((l) => <LoanRow key={l.id} loan={l} onClick={() => setViewing(l.id)} />)}</ul>
      )}

      {closed.length > 0 && (
        <div>
          <button className="text-sm text-brand-700 underline" onClick={() => setShowClosed(!showClosed)}>
            {showClosed ? "পুরনো হিসাব লুকান" : `পরিশোধিত/মাফ করা (${bnNum(closed.length)})`}
          </button>
          {showClosed && <ul className="mt-2 space-y-2">{closed.map((l) => <LoanRow key={l.id} loan={l} onClick={() => setViewing(l.id)} />)}</ul>}
        </div>
      )}

      <Notice>
        করযে হাসানায় মূল টাকার চেয়ে বেশি ফেরত দেওয়ার শর্ত করা, অথবা দেরিতে শোধ করলে জরিমানা নেওয়া — দুটোই সুদ (রিবা)। তাই এই অ্যাপে এমন কোনো অপশন রাখা হয়নি। তবে ঋণগ্রহীতা কোনো শর্ত ছাড়া নিজের খুশিতে কিছু বেশি দিলে তা জায়েয।
      </Notice>

      {editing && <LoanForm key={editing.id} initial={editing} onClose={() => setEditing(null)} />}
      {viewed && !editing && <LoanDetail loan={viewed} onClose={() => setViewing(null)} onEdit={() => setEditing(viewed)} />}
    </Page>
  );
}

function LoanRow({ loan, onClick }: { loan: Loan; onClick: () => void }) {
  const st = status(loan);
  const out = loanOutstanding(loan);
  const pct = loan.amount > 0 ? Math.min(100, ((loan.amount - (loan.forgiven ? loan.amount : out)) / loan.amount) * 100) : 0;
  return (
    <li>
      <button className="card w-full text-left" onClick={onClick}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="font-semibold">{loan.person || "নাম নেই"}</div>
            <div className="text-xs text-ink/50">
              {dateBn(loan.date)}
              {loan.dueDate && ` · ফেরতের তারিখ ${dateBn(loan.dueDate)}`}
            </div>
          </div>
          <span className={`chip ${STATUS_LABEL[st][1]}`}>{STATUS_LABEL[st][0]}</span>
        </div>
        <div className="mt-2 flex items-end justify-between">
          <div className="text-sm text-ink/55">মোট {taka(loan.amount)}</div>
          <div className="text-lg font-bold">{taka(out)} বাকি</div>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/5">
          <div className="h-full bg-brand-600" style={{ width: `${pct}%` }} />
        </div>
      </button>
    </li>
  );
}

function addMonths(iso: string, months: number) {
  const d = new Date(`${iso}T12:00:00`);
  d.setMonth(d.getMonth() + months);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function Chips({ options }: { options: { label: string; on: boolean; pick: () => void }[] }) {
  return (
    <div className="-mt-1 flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          type="button"
          key={o.label}
          className={`rounded-full px-3 py-1 text-xs ring-1 ${o.on ? "bg-brand-700 text-white ring-brand-700" : "bg-surface ring-ink/15"}`}
          onClick={o.pick}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function LoanForm({ initial, onClose }: { initial: Loan; onClose: () => void }) {
  const data = useData();
  const [l, setL] = useState(initial);
  const exists = data.loans.some((x) => x.id === l.id);
  const set = (p: Partial<Loan>) => setL({ ...l, ...p });
  return (
    <Modal open title={exists ? "হিসাব সম্পাদনা" : l.direction === "given" ? "ধার দিলাম" : "ধার নিলাম"} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          upsert("loans", l);
          onClose();
        }}
      >
        <Field label={l.direction === "given" ? "কাকে দিলেন" : "কার কাছ থেকে নিলেন"}>
          <input className="input" required value={l.person} onChange={(e) => set({ person: e.target.value })} />
        </Field>
        <Field label="ফোন নম্বর (ঐচ্ছিক)">
          <input className="input" inputMode="tel" value={l.phone} onChange={(e) => set({ phone: e.target.value })} />
        </Field>
        <Field label="পরিমাণ (টাকা)">
          <NumberInput value={l.amount} onChange={(v) => set({ amount: v })} />
        </Field>
        <Chips
          options={[1000, 5000, 10000, 20000, 50000, 100000].map((v) => ({ label: taka(v), on: l.amount === v, pick: () => set({ amount: v }) }))}
        />
        <div className="grid grid-cols-2 gap-3">
          <Field label="তারিখ">
            <input type="date" className="input" value={l.date} onChange={(e) => set({ date: e.target.value })} />
          </Field>
          <Field label="ফেরতের তারিখ">
            <input type="date" className="input" value={l.dueDate} min={l.date} onChange={(e) => set({ dueDate: e.target.value })} />
          </Field>
        </div>
        <Chips
          options={[
            ["১ মাস", 1],
            ["৩ মাস", 3],
            ["৬ মাস", 6],
            ["১ বছর", 12],
          ].map(([label, m]) => {
            const iso = addMonths(l.date || todayIso(), m as number);
            return { label: `ফেরত ${label} পরে`, on: l.dueDate === iso, pick: () => set({ dueDate: iso }) };
          })}
        />
        <Field label="সাক্ষী" hint="কুরআনের নির্দেশ: দুজন পুরুষ, অথবা একজন পুরুষ ও দুজন নারী">
          <input className="input" value={l.witnesses} placeholder="নাম, কমা দিয়ে আলাদা করুন" onChange={(e) => set({ witnesses: e.target.value })} />
        </Field>
        <Field label="নোট">
          <textarea className="input" rows={2} value={l.note} onChange={(e) => set({ note: e.target.value })} />
        </Field>
        {l.direction === "given" && (
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={l.includeInZakat} onChange={(e) => set({ includeInZakat: e.target.checked })} />
            <span>
              যাকাতের হিসাবে ধরুন
              <span className="block text-xs text-ink/50">ফেরত পাওয়ার আশা থাকলে পাওনা টাকার ওপরও যাকাত ফরজ। ফেরত পাওয়ার আশা না থাকলে টিক তুলে দিন।</span>
            </span>
          </label>
        )}
        <div className="flex gap-2 pt-2">
          <button className="btn-primary flex-1" type="submit" disabled={l.amount <= 0}>
            সংরক্ষণ
          </button>
          {exists && (
            <button
              type="button"
              className="btn-danger"
              onClick={() => {
                if (confirmDelete("এই হিসাব")) {
                  remove("loans", l.id);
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

function recordText(l: Loan, ownerName: string) {
  const me = ownerName || "আমি";
  const [lender, borrower] = l.direction === "given" ? [me, l.person] : [l.person, me];
  const paid = l.payments.reduce((s, p) => s + p.amount, 0);
  return [
    "بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ",
    "করযে হাসানা (সুদমুক্ত ঋণ) — লিখিত হিসাব",
    "",
    `ঋণদাতা: ${lender}`,
    `ঋণগ্রহীতা: ${borrower}`,
    `পরিমাণ: ${taka(l.amount)}`,
    `তারিখ: ${dateBn(l.date)}`,
    l.dueDate ? `ফেরতের তারিখ: ${dateBn(l.dueDate)}` : "",
    l.witnesses ? `সাক্ষী: ${l.witnesses}` : "",
    paid > 0 ? `এ পর্যন্ত ফেরত: ${taka(paid)} · বাকি: ${taka(loanOutstanding(l))}` : "",
    "",
    "এই ঋণে কোনো সুদ বা অতিরিক্ত অর্থের শর্ত নেই।",
    "“হে মুমিনগণ! তোমরা যখন নির্দিষ্ট মেয়াদের জন্য ঋণের লেনদেন করো, তখন তা লিখে রাখো।” — সূরা বাকারা ২:২৮২",
  ]
    .filter((x, i, arr) => x !== "" || arr[i - 1] !== "")
    .join("\n");
}

function LoanDetail({ loan, onClose, onEdit }: { loan: Loan; onClose: () => void; onEdit: () => void }) {
  const data = useData();
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState(todayIso());
  const [copied, setCopied] = useState(false);
  const out = loanOutstanding(loan);
  const st = status(loan);
  const overdueDays = st === "overdue" ? daysBetween(loan.dueDate, todayIso()) : 0;

  const addPayment = () => {
    if (amount <= 0) return;
    const p: LoanPayment = { id: uid(), date, amount: Math.min(amount, out), note: "" };
    upsert("loans", { ...loan, payments: [...loan.payments, p] });
    setAmount(0);
  };

  const share = async () => {
    const text = recordText(loan, data.settings.name);
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch {
        /* cancelled — fall back to copy */
      }
    }
    await navigator.clipboard?.writeText(text);
    setCopied(true);
  };

  return (
    <Modal open title={loan.person || "হিসাব"} onClose={onClose}>
      <div className="space-y-4">
        <div className="rounded-2xl bg-brand-50 p-4">
          <div className="text-sm text-ink/60">{loan.direction === "given" ? "আপনি পাবেন" : "আপনি দেবেন"}</div>
          <div className="text-3xl font-bold text-brand-800">{taka(out)}</div>
          <div className="mt-1 text-sm text-ink/60">
            মোট {taka(loan.amount)} · {dateBn(loan.date)} {loan.dueDate && `· ফেরতের তারিখ ${dateBn(loan.dueDate)}`}
          </div>
          {overdueDays > 0 && (
            <div className="mt-2 text-sm text-amber-800">
              {bnNum(overdueDays)} দিন পেরিয়ে গেছে।{" "}
              {loan.direction === "given"
                ? "অসচ্ছল ঋণগ্রহীতাকে সময় দেওয়া বা মাফ করে দেওয়া উত্তম (সূরা বাকারা ২:২৮০)।"
                : "সামর্থ্য থাকা সত্ত্বেও ঋণ শোধে দেরি করা জুলুম (বুখারি)।"}
            </div>
          )}
        </div>

        {loan.witnesses && <div className="text-sm">সাক্ষী: {loan.witnesses}</div>}
        {loan.phone && (
          <a className="text-sm text-brand-700 underline" href={`tel:${loan.phone}`}>
            ফোন: {loan.phone}
          </a>
        )}
        {loan.note && <div className="text-sm text-ink/65">{loan.note}</div>}

        {out > 0 && !loan.forgiven && (
          <div className="space-y-2 rounded-2xl ring-1 ring-ink/10 p-3">
            <div className="text-sm font-semibold">ফেরত/কিস্তি যোগ করুন</div>
            <div className="flex gap-2">
              <NumberInput value={amount} onChange={setAmount} placeholder="টাকা" />
              <input type="date" className="input w-40" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="flex gap-2">
              <button className="btn-primary flex-1 text-sm" onClick={addPayment} disabled={amount <= 0}>
                যোগ করুন
              </button>
              <button className="btn-ghost text-sm" onClick={() => setAmount(out)}>
                পুরোটা
              </button>
            </div>
          </div>
        )}

        {loan.payments.length > 0 && (
          <div>
            <div className="mb-1 text-sm font-semibold">ফেরতের ইতিহাস</div>
            <ul className="divide-y divide-ink/5 text-sm">
              {loan.payments.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-1.5">
                  <span>{dateBn(p.date)}</span>
                  <span className="flex items-center gap-2">
                    {taka(p.amount)}
                    <button
                      className="text-xs text-red-600"
                      aria-label="মুছুন"
                      onClick={() => confirmDelete("এই কিস্তি") && upsert("loans", { ...loan, payments: loan.payments.filter((x) => x.id !== p.id) })}
                    >
                      ✕
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button className="btn-ghost text-sm" onClick={share}>
            {copied ? "কপি হয়েছে ✓" : "লিখিত হিসাব শেয়ার"}
          </button>
          <button className="btn-ghost text-sm" onClick={onEdit}>
            সম্পাদনা
          </button>
          {loan.direction === "given" && out > 0 && !loan.forgiven && (
            <button
              className="btn col-span-2 bg-purple-50 text-sm text-purple-800"
              onClick={() => {
                if (window.confirm(`বাকি ${taka(out)} মাফ করে দেবেন? এটা সাদাকাহ হিসেবে গণ্য হবে।`))
                  upsert("loans", { ...loan, forgiven: true, forgivenDate: todayIso() });
              }}
            >
              বাকি টাকা মাফ করে দিন (সাদাকাহ)
            </button>
          )}
          {loan.forgiven && (
            <button className="btn-ghost col-span-2 text-sm" onClick={() => upsert("loans", { ...loan, forgiven: false, forgivenDate: "" })}>
              মাফ বাতিল করুন
            </button>
          )}
        </div>
        <p className="text-xs text-ink/50">
          "লিখিত হিসাব শেয়ার" দিয়ে অপর পক্ষকে হোয়াটসঅ্যাপ/এসএমএসে পাঠান — দুজনের কাছেই একই রেকর্ড থাকবে।
        </p>
      </div>
    </Modal>
  );
}
