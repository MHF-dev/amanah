/**
 * Wasiyyat-nama (Islamic will) analysis — Hanafi.
 *
 * Claims on the estate, in order:
 *  1. Funeral (kafan-dafan) costs.
 *  2. Debts to people: loans, unpaid bills, the wife's unpaid mahr.
 *  3. Wasiyyah, capped at 1/3 of what remains: bequests to non-heirs, plus religious dues
 *     (unpaid zakat, fidya) — in the Hanafi school these are only paid when willed, and then from the 1/3.
 *  4. Heirs, by faraid.
 * A bequest to an heir needs the other heirs' consent after death ("لا وصية لوارث").
 */
import { computeEstate, computeFaraid, type EstateResult, type FaraidResult, type HeirCounts } from "./faraid";
import { assetValue, loanOutstanding } from "./zakat";
import type { AppData } from "./types";
import { dateBn } from "./format";

export interface WillLine {
  label: string;
  amount: number;
  detail?: string;
}

export interface WillAnalysis {
  assets: WillLine[];
  receivables: WillLine[];
  debts: WillLine[];
  gross: number;
  totalDebts: number;
  /** Bequests and dues that come out of the 1/3. */
  fromThird: WillLine[];
  fromThirdTotal: number;
  /** Bequests to heirs — only with the other heirs' consent; not counted in the 1/3. */
  toHeirs: WillLine[];
  third: number;
  exceedsThird: boolean;
  estate: EstateResult;
  faraid: FaraidResult | null;
  warnings: string[];
  missing: string[];
}

export function analyzeWill(data: Pick<AppData, "assets" | "liabilities" | "loans" | "prices" | "will">): WillAnalysis {
  const w = data.will;
  const assets = data.assets.map((a) => ({ label: a.name || "সম্পদ", amount: assetValue(a, data.prices), detail: a.note }));
  const receivables: WillLine[] = data.loans
    .filter((l) => l.direction === "given" && loanOutstanding(l) > 0)
    .map((l) => ({ label: l.person, amount: loanOutstanding(l), detail: l.dueDate ? `ফেরতের তারিখ ${dateBn(l.dueDate)}` : undefined }));

  const debts: WillLine[] = [
    ...data.loans
      .filter((l) => l.direction === "taken" && loanOutstanding(l) > 0)
      .map((l) => ({ label: l.person, amount: loanOutstanding(l), detail: "করযে হাসানা" })),
    ...data.liabilities.filter((d) => d.amount > 0).map((d) => ({ label: d.name, amount: d.amount, detail: d.note || undefined })),
  ];
  if (w.gender === "male" && w.mahrDue > 0) debts.push({ label: "স্ত্রীর অপরিশোধিত মোহরানা", amount: w.mahrDue });

  const fromThird: WillLine[] = [];
  if (w.unpaidZakat > 0) fromThird.push({ label: "অনাদায়ী যাকাত", amount: w.unpaidZakat });
  if (w.fidya > 0) fromThird.push({ label: "ছুটে যাওয়া সালাত/সাওমের ফিদইয়া", amount: w.fidya });
  for (const b of w.bequests.filter((b) => !b.isHeir && b.amount > 0))
    fromThird.push({ label: b.recipient || "নাম নেই", amount: b.amount, detail: b.purpose || undefined });
  const toHeirs = w.bequests
    .filter((b) => b.isHeir && b.amount > 0)
    .map((b) => ({ label: b.recipient || "নাম নেই", amount: b.amount, detail: b.purpose || undefined }));

  const gross = [...assets, ...receivables].reduce((s, l) => s + l.amount, 0);
  const totalDebts = debts.reduce((s, l) => s + l.amount, 0);
  const fromThirdTotal = fromThird.reduce((s, l) => s + l.amount, 0);
  const estate = computeEstate({ gross, funeral: w.funeral, debts: totalDebts, wasiyyah: fromThirdTotal });
  const third = estate.afterDebts / 3;

  const heirs: HeirCounts = { ...w.heirs };
  if (w.gender === "male") delete heirs.husband;
  else delete heirs.wife;
  const anyHeir = Object.values(heirs).some((v) => (v ?? 0) > 0);
  const faraid = w.includeShares && anyHeir ? computeFaraid(heirs) : null;

  const warnings: string[] = [];
  if (estate.wasiyyahCapped)
    warnings.push(
      "ওসিয়তের মোট পরিমাণ দেনা পরিশোধের পর অবশিষ্ট সম্পত্তির এক-তৃতীয়াংশের বেশি। বাড়তি অংশ ওয়ারিশদের সম্মতি ছাড়া কার্যকর হবে না।",
    );
  if (toHeirs.length)
    warnings.push("ওয়ারিশের জন্য ওসিয়ত বৈধ নয় (“لا وصية لوارث” — তিরমিযি)। অন্য সব প্রাপ্তবয়স্ক ওয়ারিশ মৃত্যুর পর সম্মতি দিলে তবেই তা কার্যকর হবে।");
  if (estate.insolvent) warnings.push("দেনা সম্পত্তির চেয়ে বেশি — জীবদ্দশায় দেনা পরিশোধের ব্যবস্থা করুন।");
  if (faraid?.errors.length) warnings.push(...faraid.errors);
  if (w.gender === "female" && w.mahrDue > 0) warnings.push("মোহরানা স্ত্রীর পাওনা — মৃত নারীর ক্ষেত্রে স্বামীর কাছে বাকি মোহরানা তাঁর সম্পত্তিতে (পাওনা হিসেবে) যোগ হয়। খাতায় পাওনা হিসেবে লিখুন।");

  const missing: string[] = [];
  if (!w.fullName.trim()) missing.push("ওসিয়তকারীর নাম");
  if (!w.executor.name.trim()) missing.push("ওসিয়ত বাস্তবায়নকারী (ওয়াসি)");
  if (w.witnesses.filter((x) => x.trim()).length < 2) missing.push("দুজন সাক্ষী");

  return {
    assets,
    receivables,
    debts,
    gross,
    totalDebts,
    fromThird,
    fromThirdTotal,
    toHeirs,
    third,
    exceedsThird: estate.wasiyyahCapped,
    estate,
    faraid,
    warnings,
    missing,
  };
}
