import { useMemo, useState } from "react";
import { ScaleIcon } from "../components/icons";
import { Field, Notice, NumberInput, Page, Stat } from "../components/ui";
import { useData } from "../lib/store";
import { HEIR_LABELS, HEIR_MAX, computeEstate, computeFaraid, type HeirCounts, type HeirKey, type ShareBasis } from "../lib/faraid";
import { netWorth } from "../lib/zakat";
import { bnDigits, bnNum, fracBn, percentBn, taka } from "../lib/format";

export const GROUPS: { title: string; keys: HeirKey[] }[] = [
  { title: "স্বামী/স্ত্রী", keys: ["husband", "wife"] },
  { title: "সন্তান ও নাতি-নাতনি", keys: ["son", "daughter", "sonsSon", "sonsDaughter"] },
  { title: "বাবা-মা ও দাদা-দাদি/নানি", keys: ["father", "mother", "grandfather", "paternalGrandmother", "maternalGrandmother"] },
  { title: "ভাই-বোন", keys: ["fullBrother", "fullSister", "paternalBrother", "paternalSister", "maternalBrother", "maternalSister"] },
  { title: "অন্যান্য পুরুষ আত্মীয়", keys: ["fullNephew", "paternalNephew", "fullUncle", "paternalUncle", "fullCousin", "paternalCousin"] },
];

const BASIS_LABEL: Record<ShareBasis, string> = {
  fard: "নির্ধারিত অংশ",
  asaba: "আসাবা",
  "fard+asaba": "নির্ধারিত + আসাবা",
  radd: "নির্ধারিত + রদ",
};

export default function Faraid() {
  const data = useData();
  const [deceased, setDeceased] = useState<"male" | "female">("male");
  const [heirs, setHeirs] = useState<HeirCounts>({});
  const [source, setSource] = useState<"ledger" | "manual">("ledger");
  const [manual, setManual] = useState(0);
  const [funeral, setFuneral] = useState(0);
  const [extraDebts, setExtraDebts] = useState(0);
  const [wasiyyah, setWasiyyah] = useState(0);
  const [showAll, setShowAll] = useState(false);

  const worth = netWorth(data);
  const gross = source === "ledger" ? worth.assets + worth.receivables : manual;
  const debts = (source === "ledger" ? worth.debts : 0) + extraDebts;
  const estate = computeEstate({ gross, funeral, debts, wasiyyah });

  const effectiveHeirs = useMemo(() => {
    const h = { ...heirs };
    if (deceased === "male") delete h.husband;
    else delete h.wife;
    return h;
  }, [heirs, deceased]);
  const result = computeFaraid(effectiveHeirs);

  const setCount = (k: HeirKey, v: number) => setHeirs((h) => ({ ...h, [k]: Math.max(0, Math.min(HEIR_MAX[k] ?? 99, v)) }));
  const anyHeir = Object.values(effectiveHeirs).some((v) => (v ?? 0) > 0);

  return (
    <Page icon={ScaleIcon} tone="bg-amber-50 text-amber-700"
      title="ফারায়েজ"
      subtitle="ইসলামি উত্তরাধিকার বণ্টন · হানাফি মাযহাব"
      action={
        anyHeir && (
          <button className="btn-ghost text-sm" onClick={() => window.print()}>
            প্রিন্ট/PDF
          </button>
        )
      }
    >
      <section className="card no-print space-y-3">
        <h2 className="font-semibold">১. সম্পত্তি</h2>
        <div className="grid grid-cols-2 rounded-xl bg-ink/5 p-1 text-sm font-medium">
          <button className={`rounded-lg py-2 ${source === "ledger" ? "bg-surface shadow-sm" : "text-ink/55"}`} onClick={() => setSource("ledger")}>
            আমার খাতা থেকে
          </button>
          <button className={`rounded-lg py-2 ${source === "manual" ? "bg-surface shadow-sm" : "text-ink/55"}`} onClick={() => setSource("manual")}>
            অন্য কারো (হাতে লিখুন)
          </button>
        </div>
        {source === "ledger" ? (
          <div className="space-y-1 text-sm">
            <div className="flex justify-between">
              <span>খাতার সব সম্পদ (বসতবাড়িসহ)</span>
              <span>{taka(worth.assets)}</span>
            </div>
            <div className="flex justify-between">
              <span>অন্যের কাছে পাওনা</span>
              <span>{taka(worth.receivables)}</span>
            </div>
            <div className="flex justify-between text-red-700">
              <span>খাতার সব দেনা</span>
              <span>−{taka(worth.debts)}</span>
            </div>
            <p className="pt-1 text-xs text-ink/50">"আমি মারা গেলে কে কত পাবে" — জীবদ্দশায় পরিকল্পনার জন্য।</p>
          </div>
        ) : (
          <Field label="মৃত ব্যক্তির মোট সম্পত্তির মূল্য (টাকা)" hint="জমি, বাড়ি, নগদ, সোনা, পাওনা — সব মিলিয়ে">
            <NumberInput value={manual} onChange={setManual} />
          </Field>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="কাফন-দাফনের খরচ">
            <NumberInput value={funeral} onChange={setFuneral} />
          </Field>
          <Field label={source === "ledger" ? "অতিরিক্ত দেনা" : "দেনা (মোহরানা বাকি থাকলে সহ)"}>
            <NumberInput value={extraDebts} onChange={setExtraDebts} />
          </Field>
          <Field label="ওসিয়ত (অ-ওয়ারিশের জন্য)">
            <NumberInput value={wasiyyah} onChange={setWasiyyah} />
          </Field>
        </div>
        {source === "ledger" && <p className="text-xs text-ink/50">স্ত্রীর বাকি মোহরানাও দেনা — পরিশোধ না হয়ে থাকলে "অতিরিক্ত দেনা"-তে যোগ করুন।</p>}
        {estate.wasiyyahCapped && (
          <Notice tone="warn">ওসিয়ত সর্বোচ্চ এক-তৃতীয়াংশ ({taka(estate.afterDebts / 3)}) পর্যন্ত কার্যকর। এর বেশি হলে ওয়ারিশদের সম্মতি লাগবে।</Notice>
        )}
        {estate.insolvent && <Notice tone="warn">দেনা সম্পত্তির চেয়ে বেশি — ওয়ারিশদের জন্য কিছু থাকছে না। আগে পাওনাদারদের মধ্যে আনুপাতিক হারে পরিশোধ করতে হবে।</Notice>}
      </section>

      <section className="card no-print space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">২. জীবিত ওয়ারিশ</h2>
          <div className="grid grid-cols-2 rounded-lg bg-ink/5 p-0.5 text-xs font-medium">
            <button className={`rounded-md px-3 py-1 ${deceased === "male" ? "bg-surface shadow-sm" : ""}`} onClick={() => setDeceased("male")}>
              মৃত পুরুষ
            </button>
            <button className={`rounded-md px-3 py-1 ${deceased === "female" ? "bg-surface shadow-sm" : ""}`} onClick={() => setDeceased("female")}>
              মৃত নারী
            </button>
          </div>
        </div>
        {GROUPS.slice(0, showAll ? GROUPS.length : 3).map((g) => (
          <div key={g.title}>
            <div className="mb-1 text-xs font-semibold text-ink/50">{g.title}</div>
            <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
              {g.keys
                .filter((k) => !(deceased === "male" && k === "husband") && !(deceased === "female" && k === "wife"))
                .map((k) => (
                  <Counter key={k} label={HEIR_LABELS[k]} value={effectiveHeirs[k] ?? 0} max={HEIR_MAX[k]} onChange={(v) => setCount(k, v)} />
                ))}
            </div>
          </div>
        ))}
        <button className="text-sm text-brand-700 underline" onClick={() => setShowAll(!showAll)}>
          {showAll ? "কম দেখান" : "ভাই-বোন, চাচা, ভাতিজা দেখান"}
        </button>
      </section>

      {result.errors.length > 0 && <Notice tone="warn">{result.errors.join("। ")}</Notice>}

      {anyHeir && result.errors.length === 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-brand-800">৩. বণ্টন</h2>
          <div className="grid grid-cols-2 gap-3">
            <Stat label="মোট সম্পত্তি" value={taka(estate.gross)} />
            <Stat tone="brand" label="ওয়ারিশদের মধ্যে বণ্টনযোগ্য" value={taka(estate.net)} />
          </div>
          {(estate.funeral > 0 || estate.debts > 0 || estate.wasiyyahAllowed > 0) && (
            <div className="card space-y-1 text-sm">
              {estate.funeral > 0 && <Line label="১. কাফন-দাফন" value={estate.funeral} />}
              {estate.debts > 0 && <Line label="২. দেনা পরিশোধ" value={estate.debts} />}
              {estate.wasiyyahAllowed > 0 && <Line label="৩. ওসিয়ত" value={estate.wasiyyahAllowed} />}
            </div>
          )}

          <div className="card overflow-x-auto p-0">
            <table className="w-full text-sm">
              <thead className="bg-brand-50 text-left text-xs text-brand-800">
                <tr>
                  <th className="p-3">ওয়ারিশ</th>
                  <th className="p-3">অংশ</th>
                  <th className="p-3 text-right">জনপ্রতি</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/5">
                {result.shares.map((s) => (
                  <tr key={s.key} className="align-top">
                    <td className="p-3">
                      <div className="font-semibold">
                        {HEIR_LABELS[s.key]} {s.count > 1 && <span className="text-ink/50">× {bnDigits(s.count)}</span>}
                      </div>
                      <div className="text-xs text-ink/55">{s.reason}</div>
                      <span className="chip mt-1 inline-block bg-ink/5 text-ink/60">{BASIS_LABEL[s.basis]}</span>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <div className="font-semibold">{fracBn(s.share)}</div>
                      <div className="text-xs text-ink/50">{percentBn(s.share)}</div>
                    </td>
                    <td className="p-3 text-right whitespace-nowrap">
                      <div className="font-bold">{taka(estate.net * s.perPerson.valueOf())}</div>
                      <div className="text-xs text-ink/50">
                        {bnDigits(result.base * s.perPerson.n / s.perPerson.d)}/{bnDigits(result.base)} ভাগ
                      </div>
                    </td>
                  </tr>
                ))}
                {!result.unallocated.isZero() && (
                  <tr>
                    <td className="p-3 text-ink/60">অবণ্টিত অবশিষ্টাংশ</td>
                    <td className="p-3">{fracBn(result.unallocated)}</td>
                    <td className="p-3 text-right">{taka(estate.net * result.unallocated.valueOf())}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {result.blocked.length > 0 && (
            <div className="card">
              <div className="mb-2 text-sm font-semibold">যাঁরা এ ক্ষেত্রে কিছু পাচ্ছেন না (মাহজুব)</div>
              <ul className="space-y-1 text-sm">
                {result.blocked.map((b) => (
                  <li key={b.key} className="flex justify-between gap-3">
                    <span>
                      {HEIR_LABELS[b.key]} {b.count > 1 && `× ${bnDigits(b.count)}`}
                    </span>
                    <span className="text-right text-ink/55">{b.reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {result.notes.map((n, i) => (
            <Notice key={i}>{n}</Notice>
          ))}
          <a href="#/will" className="no-print btn-ghost w-full text-sm">
            এই হিসাব দিয়ে নিজের ওসিয়তনামা তৈরি করুন →
          </a>
          <p className="text-xs text-ink/50">
            মোট সম্পত্তিকে {bnNum(result.base)} ভাগে ভাগ করলে প্রত্যেকে পূর্ণসংখ্যায় ভাগ পান। জমি ভাগের ক্ষেত্রে শতাংশ/কাঠা এই অনুপাতে ভাগ করুন।
            চূড়ান্ত বণ্টনের আগে একজন বিজ্ঞ মুফতি ও আইনজীবীর সাথে মিলিয়ে নিন।
          </p>
        </section>
      )}
    </Page>
  );
}

function Line({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex justify-between">
      <span>{label}</span>
      <span className="text-red-700">−{taka(value)}</span>
    </div>
  );
}

export function Counter({ label, value, max, onChange }: { label: string; value: number; max?: number; onChange: (v: number) => void }) {
  return (
    <div className={`flex items-center justify-between rounded-xl px-3 py-1.5 ${value > 0 ? "bg-brand-50" : "bg-ink/[.03]"}`}>
      <span className="text-sm">{label}</span>
      <div className="flex items-center gap-2">
        <button className="h-8 w-8 rounded-full bg-surface text-lg shadow-sm disabled:opacity-30" disabled={value <= 0} onClick={() => onChange(value - 1)} aria-label={`${label} কমান`}>
          −
        </button>
        <span className="w-5 text-center font-semibold">{bnDigits(value)}</span>
        <button
          className="h-8 w-8 rounded-full bg-surface text-lg shadow-sm disabled:opacity-30"
          disabled={max !== undefined && value >= max}
          onClick={() => onChange(value + 1)}
          aria-label={`${label} বাড়ান`}
        >
          +
        </button>
      </div>
    </div>
  );
}
