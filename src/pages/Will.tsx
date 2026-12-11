import { useState, type ReactNode } from "react";
import { ScrollIcon } from "../components/icons";
import { Field, Notice, NumberInput, Page } from "../components/ui";
import { Counter, GROUPS } from "./Faraid";
import { DEFAULT_ADVICE, update, useData } from "../lib/store";
import { HEIR_LABELS, HEIR_MAX, type HeirKey } from "../lib/faraid";
import { analyzeWill, type WillLine } from "../lib/will";
import type { Amanat, Bequest, Person, Will as WillT } from "../lib/types";
import { bnDigits, dateBn, fracBn, hijriBn, taka, todayIso, uid } from "../lib/format";

const setWill = (p: Partial<WillT>) => update((d) => ({ ...d, will: { ...d.will, ...p } }));

export default function Will() {
  const data = useData();
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const a = analyzeWill(data);

  return (
    <Page icon={ScrollIcon} tone="bg-violet-50 text-violet-700"
      title="ওসিয়তনামা"
      subtitle="আপনার খাতা থেকে তৈরি খসড়া · হানাফি মাযহাব"
      printHeader={false}
      action={
        mode === "preview" && (
          <button className="btn-primary text-sm" onClick={() => window.print()}>
            প্রিন্ট/PDF
          </button>
        )
      }
    >
      <div className="no-print grid grid-cols-2 rounded-xl bg-ink/5 p-1 text-sm font-medium">
        <button className={`rounded-lg py-2 ${mode === "edit" ? "bg-surface shadow-sm" : "text-ink/55"}`} onClick={() => setMode("edit")}>
          ১. তথ্য দিন
        </button>
        <button className={`rounded-lg py-2 ${mode === "preview" ? "bg-surface shadow-sm" : "text-ink/55"}`} onClick={() => setMode("preview")}>
          ২. খসড়া দেখুন
        </button>
      </div>

      <div className="no-print space-y-2">
        {a.missing.length > 0 && <Notice tone="warn">বাকি আছে: {a.missing.join(", ")}</Notice>}
        {a.warnings.map((w, i) => (
          <Notice key={i} tone="warn">
            {w}
          </Notice>
        ))}
      </div>

      {mode === "edit" ? <WillForm /> : <WillDocument />}
    </Page>
  );
}

// ─────────────────────────────── Form ───────────────────────────────

function WillForm() {
  const data = useData();
  const w = data.will;
  const a = analyzeWill(data);
  const setPerson = (k: "executor" | "guardian", p: Partial<Person>) => setWill({ [k]: { ...w[k], ...p } });
  const setHeir = (k: HeirKey, v: number) => setWill({ heirs: { ...w.heirs, [k]: Math.max(0, Math.min(HEIR_MAX[k] ?? 99, v)) } });

  return (
    <div className="space-y-4">
      <Section title="ওসিয়তকারীর পরিচয়">
        <div className="grid grid-cols-2 rounded-lg bg-ink/5 p-0.5 text-sm font-medium">
          {(["male", "female"] as const).map((g) => (
            <button key={g} className={`rounded-md py-1.5 ${w.gender === g ? "bg-surface shadow-sm" : "text-ink/55"}`} onClick={() => setWill({ gender: g })}>
              {g === "male" ? "পুরুষ" : "নারী"}
            </button>
          ))}
        </div>
        <Field label="পূর্ণ নাম">
          <input className="input" value={w.fullName} onChange={(e) => setWill({ fullName: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="পিতার নাম">
            <input className="input" value={w.fatherName} onChange={(e) => setWill({ fatherName: e.target.value })} />
          </Field>
          <Field label="মাতার নাম">
            <input className="input" value={w.motherName} onChange={(e) => setWill({ motherName: e.target.value })} />
          </Field>
        </div>
        <Field label="জাতীয় পরিচয়পত্র নম্বর">
          <input className="input" inputMode="numeric" value={w.nid} onChange={(e) => setWill({ nid: e.target.value })} />
        </Field>
        <Field label="ঠিকানা">
          <textarea className="input" rows={2} value={w.address} onChange={(e) => setWill({ address: e.target.value })} />
        </Field>
      </Section>

      <Section title="সম্পদ, পাওনা ও দেনা" hint="এগুলো আপনার খাতা আর করযে হাসানা থেকে নিজে থেকে আসছে।">
        <Summary label="সম্পদ" lines={a.assets} />
        <Summary label="অন্যের কাছে পাওনা" lines={a.receivables} />
        <Summary label="দেনা" lines={a.debts} negative />
        <div className="flex gap-2">
          <a href="#/ledger" className="btn-ghost flex-1 text-sm">
            খাতা
          </a>
          <a href="#/loans" className="btn-ghost flex-1 text-sm">
            করযে হাসানা
          </a>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {w.gender === "male" && (
            <Field label="স্ত্রীর বাকি মোহরানা" hint="মোহরানা দেনা — সবার আগে পরিশোধযোগ্য">
              <NumberInput value={w.mahrDue} onChange={(v) => setWill({ mahrDue: v })} />
            </Field>
          )}
          <Field label="কাফন-দাফনের আনুমানিক খরচ">
            <NumberInput value={w.funeral} onChange={(v) => setWill({ funeral: v })} />
          </Field>
        </div>
      </Section>

      <Section title="আমানত" hint="অন্যের যে জিনিস/টাকা আপনার কাছে গচ্ছিত আছে — এগুলো আপনার সম্পত্তি নয়, মালিককে ফেরত দিতে হবে।">
        {w.amanat.map((x) => (
          <div key={x.id} className="flex gap-2">
            <input className="input" placeholder="মালিকের নাম" value={x.owner} onChange={(e) => editAmanat(w, x.id, { owner: e.target.value })} />
            <input className="input" placeholder="কী গচ্ছিত" value={x.description} onChange={(e) => editAmanat(w, x.id, { description: e.target.value })} />
            <RemoveBtn onClick={() => setWill({ amanat: w.amanat.filter((y) => y.id !== x.id) })} />
          </div>
        ))}
        <button className="btn-ghost text-sm" onClick={() => setWill({ amanat: [...w.amanat, { id: uid(), owner: "", description: "" }] })}>
          + আমানত যোগ
        </button>
      </Section>

      <Section
        title="ওসিয়ত (সর্বোচ্চ এক-তৃতীয়াংশ)"
        hint={`দেনা পরিশোধের পর অবশিষ্ট সম্পত্তির ১/৩ = ${taka(a.third)}। এর মধ্যে ওসিয়ত করা যায় এমন আত্মীয়, ব্যক্তি বা প্রতিষ্ঠানের জন্য, যাঁরা ওয়ারিশ নন।`}
      >
        <div className="grid grid-cols-2 gap-3">
          <Field label="অনাদায়ী যাকাত" hint="হানাফি মতে ওসিয়ত করলে তবেই ১/৩ থেকে আদায় হয়">
            <NumberInput value={w.unpaidZakat} onChange={(v) => setWill({ unpaidZakat: v })} />
          </Field>
          <Field label="ফিদইয়া" hint="প্রতিটি ছুটে যাওয়া সালাত (বিতরসহ দৈনিক ৬) ও রোযার জন্য এক ফিতরা">
            <NumberInput value={w.fidya} onChange={(v) => setWill({ fidya: v })} />
          </Field>
        </div>
        <Field label="অন্যান্য দায় (কাফফারা, মানত, হজ ইত্যাদি)">
          <input className="input" value={w.otherDues} onChange={(e) => setWill({ otherDues: e.target.value })} />
        </Field>

        <div className="space-y-2">
          {w.bequests.map((b) => (
            <div key={b.id} className={`space-y-2 rounded-xl p-3 ring-1 ${b.isHeir ? "bg-amber-50 ring-amber-200" : "ring-ink/10"}`}>
              <div className="flex gap-2">
                <input className="input" placeholder="কাকে (ব্যক্তি/মসজিদ/মাদ্রাসা)" value={b.recipient} onChange={(e) => editBequest(w, b.id, { recipient: e.target.value })} />
                <RemoveBtn onClick={() => setWill({ bequests: w.bequests.filter((y) => y.id !== b.id) })} />
              </div>
              <div className="flex gap-2">
                <NumberInput value={b.amount} placeholder="টাকা" onChange={(v) => editBequest(w, b.id, { amount: v })} />
                <input className="input" placeholder="উদ্দেশ্য/জিনিস" value={b.purpose} onChange={(e) => editBequest(w, b.id, { purpose: e.target.value })} />
              </div>
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={b.isHeir} onChange={(e) => editBequest(w, b.id, { isHeir: e.target.checked })} />
                ইনি আমার ওয়ারিশ (ছেলে, মেয়ে, স্ত্রী, বাবা-মা ইত্যাদি)
              </label>
            </div>
          ))}
          <button className="btn-ghost text-sm" onClick={() => setWill({ bequests: [...w.bequests, { id: uid(), recipient: "", purpose: "", amount: 0, isHeir: false }] })}>
            + ওসিয়ত যোগ
          </button>
        </div>
        <div className={`rounded-xl p-3 text-sm ${a.exceedsThird ? "bg-amber-50 text-amber-900" : "bg-brand-50 text-brand-800"}`}>
          ১/৩ থেকে মোট: {taka(a.fromThirdTotal)} / {taka(a.third)}
        </div>
      </Section>

      <Section title="ওয়ারিশদের অংশ" hint="বর্তমান ওয়ারিশ দিলে খসড়ায় তাঁদের অংশ দেখানো হবে। মৃত্যুর সময় কে জীবিত থাকেন, তার ওপর ভিত্তি করে অংশ বদলাতে পারে।">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={w.includeShares} onChange={(e) => setWill({ includeShares: e.target.checked })} />
          খসড়ায় ওয়ারিশদের অংশের তালিকা রাখুন
        </label>
        {w.includeShares &&
          GROUPS.map((g) => (
            <div key={g.title}>
              <div className="mb-1 text-xs font-semibold text-ink/50">{g.title}</div>
              <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                {g.keys
                  .filter((k) => !(w.gender === "male" && k === "husband") && !(w.gender === "female" && k === "wife"))
                  .map((k) => (
                    <Counter key={k} label={HEIR_LABELS[k]} value={w.heirs[k] ?? 0} max={HEIR_MAX[k]} onChange={(v) => setHeir(k, v)} />
                  ))}
              </div>
            </div>
          ))}
      </Section>

      <Section title="ওসিয়ত বাস্তবায়নকারী (ওয়াসি)" hint="একজন বিশ্বস্ত, দ্বীনদার মানুষ যিনি দেনা শোধ, ওসিয়ত আদায় আর ফারায়েজ অনুযায়ী বণ্টন নিশ্চিত করবেন।">
        <PersonFields value={w.executor} onChange={(p) => setPerson("executor", p)} />
      </Section>

      <Section title="নাবালক সন্তানের অভিভাবক (ঐচ্ছিক)">
        <PersonFields value={w.guardian} onChange={(p) => setPerson("guardian", p)} />
      </Section>

      <Section title="কাফন-দাফন ও নসিহত">
        <Field label="কাফন-দাফন সম্পর্কে নির্দেশনা">
          <textarea className="input" rows={3} value={w.funeralWishes} onChange={(e) => setWill({ funeralWishes: e.target.value })} />
        </Field>
        <Field label="পরিবারের প্রতি নসিহত">
          <textarea className="input" rows={4} value={w.advice} onChange={(e) => setWill({ advice: e.target.value })} />
        </Field>
        {w.advice !== DEFAULT_ADVICE && (
          <button className="text-xs text-brand-700 underline" onClick={() => setWill({ advice: DEFAULT_ADVICE })}>
            প্রস্তাবিত লেখা ফিরিয়ে আনুন
          </button>
        )}
      </Section>

      <Section title="সাক্ষী ও স্থান" hint="দুজন প্রাপ্তবয়স্ক, বিশ্বস্ত সাক্ষী রাখুন — যাঁরা এই ওসিয়তে কিছু পাচ্ছেন না।">
        <div className="grid grid-cols-2 gap-3">
          {[0, 1].map((i) => (
            <Field key={i} label={`সাক্ষী ${bnDigits(i + 1)}`}>
              <input
                className="input"
                value={w.witnesses[i]}
                onChange={(e) => {
                  const next: [string, string] = [...w.witnesses];
                  next[i] = e.target.value;
                  setWill({ witnesses: next });
                }}
              />
            </Field>
          ))}
        </div>
        <Field label="স্থান">
          <input className="input" value={w.place} placeholder="যেমন: ঢাকা" onChange={(e) => setWill({ place: e.target.value })} />
        </Field>
      </Section>
    </div>
  );
}

const editBequest = (w: WillT, id: string, p: Partial<Bequest>) => setWill({ bequests: w.bequests.map((b) => (b.id === id ? { ...b, ...p } : b)) });
const editAmanat = (w: WillT, id: string, p: Partial<Amanat>) => setWill({ amanat: w.amanat.map((b) => (b.id === id ? { ...b, ...p } : b)) });

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="card space-y-3">
      <div>
        <h2 className="font-semibold">{title}</h2>
        {hint && <p className="text-xs text-ink/55">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function PersonFields({ value, onChange }: { value: Person; onChange: (p: Partial<Person>) => void }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <Field label="নাম">
        <input className="input" value={value.name} onChange={(e) => onChange({ name: e.target.value })} />
      </Field>
      <Field label="সম্পর্ক">
        <input className="input" value={value.relation} onChange={(e) => onChange({ relation: e.target.value })} />
      </Field>
      <Field label="ফোন">
        <input className="input" inputMode="tel" value={value.phone} onChange={(e) => onChange({ phone: e.target.value })} />
      </Field>
    </div>
  );
}

function RemoveBtn({ onClick }: { onClick: () => void }) {
  return (
    <button className="shrink-0 rounded-xl px-3 text-red-600 hover:bg-red-50" onClick={onClick} aria-label="মুছুন">
      ✕
    </button>
  );
}

function Summary({ label, lines, negative }: { label: string; lines: WillLine[]; negative?: boolean }) {
  const total = lines.reduce((s, l) => s + l.amount, 0);
  return (
    <div className="flex justify-between text-sm">
      <span>
        {label} ({bnDigits(lines.length)}টি)
      </span>
      <span className={negative ? "text-red-700" : ""}>{taka(total)}</span>
    </div>
  );
}

// ─────────────────────────────── Document ───────────────────────────────

const blank = (s: string, width = "10rem") => (s.trim() ? <strong>{s}</strong> : <span className="inline-block border-b border-dotted border-ink/40" style={{ width }} />);

function WillDocument() {
  const data = useData();
  const w = data.will;
  const a = analyzeWill(data);
  const today = todayIso();
  let n = 0;
  const num = () => bnDigits(++n);

  return (
    <article className="will-doc card space-y-5 p-6 leading-relaxed text-[15px] sm:p-10">
      <header className="space-y-1 text-center">
        <div className="text-xl">بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ</div>
        <h1 className="text-2xl font-bold text-brand-800">ওসিয়তনামা</h1>
        <div className="text-sm text-ink/60">
          {dateBn(today)} · {hijriBn(today)}
        </div>
      </header>

      <p>
        আমি {blank(w.fullName, "12rem")}, পিতা {blank(w.fatherName)}, মাতা {blank(w.motherName)}, জাতীয় পরিচয়পত্র নং {blank(w.nid)}, ঠিকানা{" "}
        {blank(w.address, "14rem")} — সুস্থ মস্তিষ্কে, স্বেচ্ছায় এবং কারো প্ররোচনা বা চাপ ছাড়া এই ওসিয়তনামা লিখছি।
      </p>

      <Clause n={num()} title="ঈমানের সাক্ষ্য">
        আমি সাক্ষ্য দিচ্ছি যে আল্লাহ ছাড়া কোনো ইলাহ নেই, তিনি এক, তাঁর কোনো শরিক নেই; এবং মুহাম্মদ (সাল্লাল্লাহু আলাইহি ওয়াসাল্লাম) তাঁর বান্দা ও রাসূল। জান্নাত সত্য, জাহান্নাম সত্য, এবং কিয়ামত অবশ্যই আসবে।
      </Clause>

      <Clause n={num()} title="কাফন-দাফন">
        {w.funeralWishes || "আমার কাফন-দাফন সুন্নাহ অনুযায়ী সম্পন্ন করবে।"}
        {w.funeral > 0 && ` এর খরচ (আনুমানিক ${taka(w.funeral)}) আমার সম্পত্তি থেকে সবার আগে বহন করবে।`}
      </Clause>

      <Clause n={num()} title="আমার দেনা">
        {a.debts.length === 0 ? (
          "লেখার তারিখে আমার জানামতে কারো কাছে আমার কোনো দেনা নেই। পরে কেউ প্রমাণসহ দাবি করলে তা পরিশোধ করবে।"
        ) : (
          <>
            কাফন-দাফনের পর ওয়ারিশদের মধ্যে কিছু বণ্টনের আগে নিচের দেনাগুলো পরিশোধ করবে:
            <Table lines={a.debts} />
          </>
        )}
        {w.otherDues && <p className="mt-2">অন্যান্য দায়: {w.otherDues}</p>}
      </Clause>

      {a.receivables.length > 0 && (
        <Clause n={num()} title="আমার পাওনা">
          নিচের ব্যক্তিদের কাছে আমার পাওনা আছে। এগুলো আমার পরিত্যক্ত সম্পত্তির অংশ। ওয়ারিশরা সহজভাবে আদায় করবে; কেউ অসচ্ছল হলে সময় দেবে বা সবার সম্মতিতে মাফ করবে।
          <Table lines={a.receivables} />
        </Clause>
      )}

      {w.amanat.some((x) => x.owner || x.description) && (
        <Clause n={num()} title="আমানত">
          নিচের জিনিসগুলো আমার কাছে অন্যের আমানত — এগুলো আমার সম্পত্তি নয়, মালিককে বা তাঁর ওয়ারিশকে ফেরত দেবে:
          <ul className="mt-2 list-disc space-y-1 pl-6">
            {w.amanat
              .filter((x) => x.owner || x.description)
              .map((x) => (
                <li key={x.id}>
                  {x.description || "—"} — মালিক: {x.owner || "—"}
                </li>
              ))}
          </ul>
        </Clause>
      )}

      <Clause n={num()} title="ওসিয়ত">
        {a.fromThird.length === 0 ? (
          "আমি আলাদা কোনো ওসিয়ত করছি না।"
        ) : (
          <>
            দেনা পরিশোধের পর অবশিষ্ট সম্পত্তির এক-তৃতীয়াংশের মধ্য থেকে নিচের ওসিয়তগুলো আদায় করবে:
            <Table lines={a.fromThird} />
            {a.exceedsThird && (
              <p className="mt-2">
                এগুলোর মোট পরিমাণ এক-তৃতীয়াংশ ছাড়িয়ে গেলে প্রত্যেকটি আনুপাতিক হারে কমিয়ে এক-তৃতীয়াংশের মধ্যে আদায় করবে, যদি না প্রাপ্তবয়স্ক ওয়ারিশরা বাড়তি অংশে স্বেচ্ছায় সম্মতি দেয়।
              </p>
            )}
          </>
        )}
        {a.toHeirs.length > 0 && (
          <div className="mt-3">
            নিচের ওসিয়তগুলো আমার ওয়ারিশদের জন্য। এগুলো কেবল তখনই কার্যকর হবে, যখন আমার মৃত্যুর পর অন্য সব প্রাপ্তবয়স্ক ওয়ারিশ স্বেচ্ছায় সম্মতি দেবে:
            <Table lines={a.toHeirs} />
          </div>
        )}
      </Clause>

      <Clause n={num()} title="উত্তরাধিকার">
        উপরের সব পরিশোধের পর বাকি সম্পত্তি আল্লাহ তাআলার নির্ধারিত বিধান (সূরা নিসা ৪:১১, ১২, ১৭৬) অনুযায়ী আমার শরিয়তসম্মত ওয়ারিশদের মধ্যে বণ্টন করবে। কাউকে বঞ্চিত করবে না, কারো অংশ কমাবে না, আর নারী ওয়ারিশদের অংশ যথাসময়ে বুঝিয়ে দেবে।
        {a.faraid && a.faraid.shares.length > 0 && (
          <div className="mt-3">
            <div className="text-sm text-ink/60">লেখার তারিখে আমার জীবিত ওয়ারিশ অনুযায়ী অংশ (মৃত্যুর সময় জীবিতদের ভিত্তিতে পুনরায় হিসাব করতে হবে):</div>
            <table className="mt-2 w-full border-collapse text-sm">
              <tbody>
                {a.faraid.shares.map((s) => (
                  <tr key={s.key} className="border-b border-ink/10">
                    <td className="py-1 pr-2">
                      {HEIR_LABELS[s.key]} {s.count > 1 && `(${bnDigits(s.count)} জন, প্রত্যেকে ${fracBn(s.perPerson)})`}
                    </td>
                    <td className="py-1 text-right font-semibold">{fracBn(s.share)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Clause>

      {a.assets.length > 0 && (
        <Clause n={num()} title="সম্পদের তালিকা (লেখার তারিখে)">
          ওয়ারিশদের সুবিধার জন্য আমার সম্পদের তালিকা:
          <Table lines={a.assets} />
        </Clause>
      )}

      <Clause n={num()} title="ওসিয়ত বাস্তবায়নকারী">
        আমি {blank(w.executor.name)}
        {w.executor.relation && ` (${w.executor.relation})`}
        {w.executor.phone && `, ফোন ${w.executor.phone}`}-কে এই ওসিয়তের বাস্তবায়নকারী (ওয়াসি) নিযুক্ত করছি। তিনি দেনা পরিশোধ, ওসিয়ত আদায় এবং ফারায়েজ অনুযায়ী বণ্টন নিশ্চিত করবেন।
        {w.guardian.name &&
          ` আমার নাবালক সন্তানদের অভিভাবক হিসেবে ${w.guardian.name}${w.guardian.relation ? ` (${w.guardian.relation})` : ""}-কে মনোনীত করছি; তিনি তাদের সম্পদ আমানতদারির সাথে রক্ষা করবেন।`}
      </Clause>

      <Clause n={num()} title="নসিহত">
        {w.advice}
      </Clause>

      <p>
        আমি জীবদ্দশায় যেকোনো সময় এই ওসিয়ত পরিবর্তন বা বাতিল করার অধিকার রাখি। এর আগে আমার করা কোনো ওসিয়ত থাকলে তা এই ওসিয়তনামার মাধ্যমে বাতিল বলে গণ্য হবে।
      </p>

      <div className="grid grid-cols-1 gap-8 pt-6 sm:grid-cols-3">
        <Sign title="ওসিয়তকারী" name={w.fullName} extra={`তারিখ: ${dateBn(today)}${w.place ? ` · স্থান: ${w.place}` : ""}`} />
        <Sign title="সাক্ষী ১" name={w.witnesses[0]} extra="ঠিকানা:" />
        <Sign title="সাক্ষী ২" name={w.witnesses[1]} extra="ঠিকানা:" />
      </div>

      <footer className="no-print border-t border-ink/10 pt-3 text-xs text-ink/50">
        এটি একটি খসড়া। প্রিন্ট করে নিজে ও দুজন সাক্ষী স্বাক্ষর করুন এবং একটি কপি ওয়াসির কাছে রাখুন। বাংলাদেশে মুসলিম ওসিয়ত নিবন্ধন বাধ্যতামূলক নয়, তবে সাব-রেজিস্ট্রি অফিসে নিবন্ধন করলে পরে বিরোধ কমে। জমিজমা বা জটিল পরিস্থিতিতে একজন মুফতি ও আইনজীবীর পরামর্শ নিন।
      </footer>
    </article>
  );
}

function Clause({ n, title, children }: { n: string; title: string; children: ReactNode }) {
  return (
    <section className="break-inside-avoid">
      <h2 className="mb-1 font-bold text-brand-800">
        {n}. {title}
      </h2>
      <div>{children}</div>
    </section>
  );
}

function Table({ lines }: { lines: WillLine[] }) {
  const total = lines.reduce((s, l) => s + l.amount, 0);
  return (
    <table className="mt-2 w-full border-collapse text-sm">
      <tbody>
        {lines.map((l, i) => (
          <tr key={i} className="border-b border-ink/10">
            <td className="py-1 pr-2">
              {l.label}
              {l.detail && <span className="text-ink/50"> — {l.detail}</span>}
            </td>
            <td className="py-1 text-right whitespace-nowrap">{taka(l.amount)}</td>
          </tr>
        ))}
        {lines.length > 1 && (
          <tr className="font-semibold">
            <td className="py-1">মোট</td>
            <td className="py-1 text-right">{taka(total)}</td>
          </tr>
        )}
      </tbody>
    </table>
  );
}

function Sign({ title, name, extra }: { title: string; name: string; extra: string }) {
  return (
    <div className="text-sm">
      <div className="h-12 border-b border-ink/60" />
      <div className="mt-1 font-semibold">{title}</div>
      <div>{name || "নাম: "}</div>
      <div className="text-ink/55">{extra}</div>
    </div>
  );
}
