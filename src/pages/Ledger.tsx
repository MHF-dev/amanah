import { useState } from "react";
import { LedgerIcon } from "../components/icons";
import { Empty, Field, Modal, Notice, NumberInput, Page, confirmDelete } from "../components/ui";
import { remove, upsert, useData } from "../lib/store";
import type { Asset, AssetKind, Karat, Liability } from "../lib/types";
import { ASSET_KIND_LABELS, GRAMS_PER_VORI, KARAT_LABELS, ZAKATABLE_KINDS, assetValue, isMetal, loanOutstanding } from "../lib/zakat";
import { bnNum, taka, uid } from "../lib/format";
import { BarList } from "../components/charts";

/** One-tap presets for the most common Bangladeshi holdings. */
const PRESETS: { label: string; kind: AssetKind; name: string }[] = [
  { label: "নগদ", kind: "cash", name: "নগদ টাকা" },
  { label: "ব্যাংক", kind: "bank", name: "ব্যাংক অ্যাকাউন্ট" },
  { label: "বিকাশ", kind: "mobile", name: "বিকাশ" },
  { label: "নগদ (মোবাইল)", kind: "mobile", name: "নগদ (মোবাইল ব্যাংকিং)" },
  { label: "সোনা", kind: "gold", name: "সোনার গয়না" },
  { label: "রূপা", kind: "silver", name: "রূপার গয়না" },
  { label: "সঞ্চয়পত্র", kind: "investment", name: "সঞ্চয়পত্র" },
  { label: "শেয়ার", kind: "investment", name: "শেয়ার" },
  { label: "ব্যবসার মাল", kind: "business", name: "ব্যবসার মালামাল" },
  { label: "বসতবাড়ি", kind: "propertyPersonal", name: "বসতবাড়ি" },
];

const newAsset = (): Asset => ({ id: uid(), name: "", kind: "cash", value: 0, grams: 0, karat: "k22", note: "" });
const newDebt = (): Liability => ({ id: uid(), name: "", amount: 0, deductible: true, note: "" });

export default function Ledger() {
  const data = useData();
  const [asset, setAsset] = useState<Asset | null>(null);
  const [debt, setDebt] = useState<Liability | null>(null);

  const totalAssets = data.assets.reduce((s, a) => s + assetValue(a, data.prices), 0);
  const totalDebts = data.liabilities.reduce((s, d) => s + d.amount, 0);
  const given = data.loans.filter((l) => l.direction === "given").reduce((s, l) => s + loanOutstanding(l), 0);
  const taken = data.loans.filter((l) => l.direction === "taken").reduce((s, l) => s + loanOutstanding(l), 0);
  const metalNoPrice = data.assets.some((a) => (a.kind === "gold" && !(data.prices.gold[a.karat] > 0)) || (a.kind === "silver" && !(data.prices.silver > 0)));

  return (
    <Page icon={LedgerIcon} tone="bg-stone-100 text-stone-700" title="সম্পদের খাতা" subtitle="একবার লিখুন — যাকাত, ঋণ আর ফারায়েজ সব এখান থেকেই হিসাব হবে">
      {metalNoPrice && (
        <Notice tone="warn">
          সোনা/রূপার দাম দেওয়া হয়নি, তাই তাদের মূল্য ০ ধরা হচ্ছে। <a className="font-semibold underline" href="#/settings">সেটিংসে দাম দিন</a>।
        </Notice>
      )}

      <section className="card space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">সম্পদ</h2>
          <button className="btn-primary text-sm" onClick={() => setAsset(newAsset())}>
            + সম্পদ যোগ
          </button>
        </div>
        {data.assets.length === 0 ? (
          <Empty>নগদ টাকা, ব্যাংক, সোনা, ব্যবসার মাল, জমি — যা আছে যোগ করুন।</Empty>
        ) : (
          <ul className="divide-y divide-ink/5">
            {data.assets.map((a) => (
              <li key={a.id}>
                <button className="flex w-full items-center justify-between gap-3 py-2 text-left" onClick={() => setAsset(a)}>
                  <div>
                    <div className="font-medium">{a.name || ASSET_KIND_LABELS[a.kind]}</div>
                    <div className="text-xs text-ink/50">
                      {ASSET_KIND_LABELS[a.kind]}
                      {isMetal(a.kind) && ` · ${bnNum(a.grams / GRAMS_PER_VORI)} ভরি`}
                      {" · "}
                      {ZAKATABLE_KINDS.has(a.kind) ? <span className="text-brand-700">যাকাতযোগ্য</span> : "যাকাতমুক্ত"}
                    </div>
                  </div>
                  <div className="font-semibold">{taka(assetValue(a, data.prices))}</div>
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex justify-between border-t border-ink/5 pt-2 font-semibold">
          <span>মোট সম্পদ</span>
          <span>{taka(totalAssets)}</span>
        </div>
      </section>

      <section className="card space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">অন্যান্য দেনা</h2>
          <button className="btn-ghost text-sm" onClick={() => setDebt(newDebt())}>
            + দেনা যোগ
          </button>
        </div>
        <p className="text-xs text-ink/50">বাকি বিল, কিস্তি, দোকানের বাকি ইত্যাদি। ব্যক্তিগত ধার "ঋণ" ট্যাবে রাখুন।</p>
        {data.liabilities.length === 0 ? (
          <Empty>কোনো দেনা যোগ করা হয়নি।</Empty>
        ) : (
          <ul className="divide-y divide-ink/5">
            {data.liabilities.map((d) => (
              <li key={d.id}>
                <button className="flex w-full items-center justify-between py-2 text-left" onClick={() => setDebt(d)}>
                  <div>
                    <div className="font-medium">{d.name || "দেনা"}</div>
                    <div className="text-xs text-ink/50">{d.deductible ? "যাকাত থেকে বাদ যাবে" : "যাকাত থেকে বাদ যাবে না"}</div>
                  </div>
                  <div className="font-semibold text-red-700">{taka(d.amount)}</div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Composition />

      <section className="card grid grid-cols-2 gap-3 text-sm">
        <a href="#/loans" className="rounded-xl bg-brand-50 p-3">
          <div className="text-ink/55">অন্যের কাছে পাওনা</div>
          <div className="text-lg font-bold text-brand-700">{taka(given)}</div>
        </a>
        <a href="#/loans" className="rounded-xl bg-red-50 p-3">
          <div className="text-ink/55">অন্যের কাছে দেনা</div>
          <div className="text-lg font-bold text-red-700">{taka(taken)}</div>
        </a>
        <div className="col-span-2 flex justify-between border-t border-ink/5 pt-2 text-base font-bold">
          <span>নিট সম্পদ</span>
          <span>{taka(totalAssets + given - taken - totalDebts)}</span>
        </div>
      </section>

      {asset && <AssetForm key={asset.id} initial={asset} onClose={() => setAsset(null)} />}
      {debt && <DebtForm key={debt.id} initial={debt} onClose={() => setDebt(null)} />}
    </Page>
  );
}

function Composition() {
  const data = useData();
  const byKind = new Map<AssetKind, number>();
  for (const a of data.assets) byKind.set(a.kind, (byKind.get(a.kind) ?? 0) + assetValue(a, data.prices));
  const rows = [...byKind.entries()].filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1]);
  const total = rows.reduce((s, [, v]) => s + v, 0);
  if (rows.length < 2 || total <= 0) return null;
  const zakatable = rows.filter(([k]) => ZAKATABLE_KINDS.has(k)).reduce((s, [, v]) => s + v, 0);
  return (
    <section className="card space-y-3">
      <div>
        <h2 className="font-semibold">সম্পদের ভাগ</h2>
        <p className="text-xs text-ink/50">
          ধরন অনুযায়ী, বড় থেকে ছোট · যাকাতযোগ্য {bnNum(Math.round((zakatable / total) * 100))}%
        </p>
      </div>
      <BarList
        data={rows.map(([k, v]) => ({ label: ASSET_KIND_LABELS[k], value: v, display: taka(v) }))}
        share={(v) => `${bnNum(Math.round((v / total) * 100))}%`}
      />
    </section>
  );
}

function AssetForm({ initial, onClose }: { initial: Asset; onClose: () => void }) {
  const data = useData();
  const [a, setA] = useState<Asset>(initial);
  const [unit, setUnit] = useState<"vori" | "gram">("vori");
  const exists = data.assets.some((x) => x.id === a.id);
  const set = (p: Partial<Asset>) => setA({ ...a, ...p });

  return (
    <Modal open title={exists ? "সম্পদ সম্পাদনা" : "নতুন সম্পদ"} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          upsert("assets", a);
          onClose();
        }}
      >
        {!exists && (
          <div>
            <span className="label">দ্রুত বাছাই</span>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => {
                const on = a.kind === p.kind && a.name === p.name;
                return (
                  <button
                    type="button"
                    key={p.label}
                    className={`rounded-full px-3 py-1 text-sm ring-1 ${on ? "bg-brand-700 text-white ring-brand-700" : "bg-surface ring-ink/15"}`}
                    onClick={() => set({ kind: p.kind, name: p.name })}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <Field label="ধরন">
          <select className="input" value={a.kind} onChange={(e) => set({ kind: e.target.value as AssetKind })}>
            {Object.entries(ASSET_KIND_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <Field label="নাম/বিবরণ">
          <input className="input" value={a.name} placeholder="যেমন: ডাচ-বাংলা সেভিংস" onChange={(e) => set({ name: e.target.value })} />
        </Field>
        {isMetal(a.kind) ? (
          <>
            {a.kind === "gold" && (
              <Field label="মান">
                <select className="input" value={a.karat} onChange={(e) => set({ karat: e.target.value as Karat })}>
                  {Object.entries(KARAT_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Field label="ওজন" hint="১ ভরি = ১১.৬৬৪ গ্রাম = ১৬ আনা">
              <div className="flex gap-2">
                <NumberInput
                  value={unit === "vori" ? +(a.grams / GRAMS_PER_VORI).toFixed(4) : a.grams}
                  onChange={(v) => set({ grams: unit === "vori" ? v * GRAMS_PER_VORI : v })}
                />
                <select className="input w-28" value={unit} onChange={(e) => setUnit(e.target.value as "vori" | "gram")}>
                  <option value="vori">ভরি</option>
                  <option value="gram">গ্রাম</option>
                </select>
              </div>
            </Field>
            <div className="text-sm text-ink/60">বর্তমান মূল্য: {taka(assetValue(a, data.prices))}</div>
          </>
        ) : (
          <Field label="বর্তমান মূল্য (টাকা)" hint={a.kind === "business" ? "বিক্রয়মূল্যে হিসাব করুন" : undefined}>
            <NumberInput value={a.value} onChange={(v) => set({ value: v })} />
          </Field>
        )}
        <Field label="নোট">
          <input className="input" value={a.note} onChange={(e) => set({ note: e.target.value })} />
        </Field>
        <div className="flex gap-2 pt-2">
          <button className="btn-primary flex-1" type="submit">
            সংরক্ষণ
          </button>
          {exists && (
            <button
              type="button"
              className="btn-danger"
              onClick={() => {
                if (confirmDelete("এই সম্পদ")) {
                  remove("assets", a.id);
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

function DebtForm({ initial, onClose }: { initial: Liability; onClose: () => void }) {
  const data = useData();
  const [d, setD] = useState<Liability>(initial);
  const exists = data.liabilities.some((x) => x.id === d.id);
  const set = (p: Partial<Liability>) => setD({ ...d, ...p });

  return (
    <Modal open title={exists ? "দেনা সম্পাদনা" : "নতুন দেনা"} onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          upsert("liabilities", d);
          onClose();
        }}
      >
        <Field label="বিবরণ">
          <input className="input" required value={d.name} placeholder="যেমন: দোকানের বাকি" onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <Field label="পরিমাণ (টাকা)">
          <NumberInput value={d.amount} onChange={(v) => set({ amount: v })} />
        </Field>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={d.deductible} onChange={(e) => set({ deductible: e.target.checked })} />
          <span>
            যাকাতের হিসাব থেকে বাদ দিন
            <span className="block text-xs text-ink/50">এখন বা এ বছরের মধ্যে পরিশোধযোগ্য দেনা বাদ যায়। দীর্ঘমেয়াদি ঋণের শুধু এ বছরের কিস্তি বাদ দিন।</span>
          </span>
        </label>
        <Field label="নোট">
          <input className="input" value={d.note} onChange={(e) => set({ note: e.target.value })} />
        </Field>
        <div className="flex gap-2 pt-2">
          <button className="btn-primary flex-1" type="submit">
            সংরক্ষণ
          </button>
          {exists && (
            <button
              type="button"
              className="btn-danger"
              onClick={() => {
                if (confirmDelete("এই দেনা")) {
                  remove("liabilities", d.id);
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
