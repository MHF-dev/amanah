/**
 * Zakat calculation — Hanafi defaults.
 *  - Rate 2.5% (1/40) on net zakatable wealth held for one lunar year.
 *  - Nisab: 52.5 vori (612.36 g) silver or 7.5 vori (87.48 g) gold.
 *    "auto": when the only zakatable wealth is gold, use the gold weight; otherwise use the
 *    silver value (Hanafi position for mixed wealth, and the one more beneficial to the poor).
 *  - Personal residence, household items, vehicles for personal use are exempt.
 *  - Money lent that is expected back (dayn qawi) is zakatable; debts owed reduce zakatable wealth.
 */
import type { AppData, Asset, AssetKind, Karat, Loan, NisabBasis, Prices } from "./types";

export const GRAMS_PER_VORI = 11.664;
export const NISAB_SILVER_GRAMS = 612.36;
export const NISAB_GOLD_GRAMS = 87.48;
export const ZAKAT_RATE = 0.025;

export const ASSET_KIND_LABELS: Record<AssetKind, string> = {
  cash: "নগদ টাকা",
  bank: "ব্যাংক অ্যাকাউন্ট",
  mobile: "মোবাইল ব্যাংকিং (বিকাশ/নগদ)",
  gold: "সোনা",
  silver: "রূপা",
  business: "ব্যবসার পণ্য/মালামাল",
  investment: "শেয়ার/বিনিয়োগ/সঞ্চয়পত্র",
  propertyTrade: "বিক্রির উদ্দেশ্যে কেনা জমি/ফ্ল্যাট",
  propertyPersonal: "বসতবাড়ি/নিজের ব্যবহারের জমি",
  personal: "ব্যক্তিগত ব্যবহারের জিনিস (গাড়ি, আসবাব)",
};

export const ZAKATABLE_KINDS: ReadonlySet<AssetKind> = new Set([
  "cash",
  "bank",
  "mobile",
  "gold",
  "silver",
  "business",
  "investment",
  "propertyTrade",
]);

export const KARAT_LABELS: Record<Karat, string> = {
  k22: "২২ ক্যারেট",
  k21: "২১ ক্যারেট",
  k18: "১৮ ক্যারেট",
  traditional: "সনাতন পদ্ধতি",
};

export const isMetal = (k: AssetKind) => k === "gold" || k === "silver";

export function assetValue(a: Asset, prices: Prices): number {
  if (a.kind === "gold") return (a.grams / GRAMS_PER_VORI) * (prices.gold[a.karat] ?? 0);
  if (a.kind === "silver") return (a.grams / GRAMS_PER_VORI) * prices.silver;
  return a.value;
}

export function loanOutstanding(l: Loan): number {
  if (l.forgiven) return 0;
  const paid = l.payments.reduce((s, p) => s + p.amount, 0);
  return Math.max(0, l.amount - paid);
}

export interface ZakatLine {
  label: string;
  amount: number;
}

export interface ZakatResult {
  pricesMissing: boolean;
  assets: ZakatLine[];
  receivables: ZakatLine[];
  deductions: ZakatLine[];
  exempt: ZakatLine[];
  totalAssets: number;
  totalDeductions: number;
  net: number;
  basisUsed: "silver" | "gold";
  nisabValue: number;
  /** For gold-only wealth: grams held vs gold nisab grams. */
  goldGrams: number;
  meetsNisab: boolean;
  zakatDue: number;
}

export function computeZakat(data: Pick<AppData, "assets" | "liabilities" | "loans" | "prices">, basis: NisabBasis): ZakatResult {
  const { prices } = data;
  const assets: ZakatLine[] = [];
  const exempt: ZakatLine[] = [];
  let goldGrams = 0;
  let onlyGold = true;

  for (const a of data.assets) {
    const v = assetValue(a, prices);
    const line = { label: a.name || ASSET_KIND_LABELS[a.kind], amount: v };
    if (ZAKATABLE_KINDS.has(a.kind)) {
      assets.push(line);
      if (a.kind === "gold") goldGrams += a.grams;
      else if (v > 0) onlyGold = false;
    } else exempt.push(line);
  }

  const receivables: ZakatLine[] = [];
  const deductions: ZakatLine[] = [];
  for (const l of data.loans) {
    const out = loanOutstanding(l);
    if (out <= 0) continue;
    if (l.direction === "given" && l.includeInZakat) {
      receivables.push({ label: `${l.person}-এর কাছে পাওনা`, amount: out });
      onlyGold = false;
    } else if (l.direction === "taken") deductions.push({ label: `${l.person}-এর কাছে দেনা (করযে হাসানা)`, amount: out });
  }
  for (const d of data.liabilities) if (d.deductible && d.amount > 0) deductions.push({ label: d.name, amount: d.amount });

  const totalAssets = [...assets, ...receivables].reduce((s, l) => s + l.amount, 0);
  const totalDeductions = deductions.reduce((s, l) => s + l.amount, 0);
  const net = Math.max(0, totalAssets - totalDeductions);

  const hasGold = goldGrams > 0;
  const basisUsed: "silver" | "gold" = basis === "auto" ? (hasGold && onlyGold ? "gold" : "silver") : basis;
  const silverNisab = (NISAB_SILVER_GRAMS / GRAMS_PER_VORI) * prices.silver;
  const goldNisab = (NISAB_GOLD_GRAMS / GRAMS_PER_VORI) * prices.gold.k22;
  const nisabValue = basisUsed === "silver" ? silverNisab : goldNisab;

  const needsGold = data.assets.some((a) => a.kind === "gold") || basisUsed === "gold";
  const needsSilver = data.assets.some((a) => a.kind === "silver") || basisUsed === "silver";
  const pricesMissing = (needsGold && !(prices.gold.k22 > 0)) || (needsSilver && !(prices.silver > 0));

  // Gold-only wealth under "auto": judged by weight, so deductions don't reduce below nisab artificially.
  const meetsNisab =
    basis === "auto" && basisUsed === "gold"
      ? goldGrams >= NISAB_GOLD_GRAMS && net > 0
      : nisabValue > 0 && net >= nisabValue;

  return {
    pricesMissing,
    assets,
    receivables,
    deductions,
    exempt,
    totalAssets,
    totalDeductions,
    net,
    basisUsed,
    nisabValue,
    goldGrams,
    meetsNisab,
    zakatDue: meetsNisab ? net * ZAKAT_RATE : 0,
  };
}

/** Net worth for faraid: everything owned (zakatable or not) plus receivables, minus debts. */
export function netWorth(data: Pick<AppData, "assets" | "liabilities" | "loans" | "prices">) {
  const assets = data.assets.reduce((s, a) => s + assetValue(a, data.prices), 0);
  const receivables = data.loans.filter((l) => l.direction === "given").reduce((s, l) => s + loanOutstanding(l), 0);
  const loanDebts = data.loans.filter((l) => l.direction === "taken").reduce((s, l) => s + loanOutstanding(l), 0);
  const otherDebts = data.liabilities.reduce((s, d) => s + d.amount, 0);
  return { assets, receivables, debts: loanDebts + otherDebts };
}
