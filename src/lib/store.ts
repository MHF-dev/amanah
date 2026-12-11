import { useSyncExternalStore } from "react";
import type { AppData, Will } from "./types";
import { setHijriOffset } from "./format";

const KEY = "amanah:v1";

export const DEFAULT_ADVICE =
  "আমি আমার পরিবার ও সন্তানদের আল্লাহকে ভয় করার, পাঁচ ওয়াক্ত সালাত কায়েম করার, পরস্পরের সাথে আত্মীয়তার সম্পর্ক বজায় রাখার এবং এই সম্পত্তি নিয়ে কোনো বিবাদে না জড়িয়ে আল্লাহর নির্ধারিত বিধান (ফারায়েজ) অনুযায়ী বণ্টন করার ওসিয়ত করছি।";

export const emptyWill = (): Will => ({
  fullName: "",
  fatherName: "",
  motherName: "",
  nid: "",
  address: "",
  gender: "male",
  mahrDue: 0,
  funeral: 0,
  unpaidZakat: 0,
  fidya: 0,
  otherDues: "",
  bequests: [],
  amanat: [],
  heirs: {},
  includeShares: true,
  executor: { name: "", relation: "", phone: "" },
  guardian: { name: "", relation: "", phone: "" },
  funeralWishes: "আমার কাফন-দাফন সুন্নাহ অনুযায়ী সাদাসিধেভাবে সম্পন্ন করবে এবং অপচয় বা সুন্নাহবিরোধী কোনো আনুষ্ঠানিকতা করবে না।",
  advice: DEFAULT_ADVICE,
  witnesses: ["", ""],
  place: "",
});

export const emptyData = (): AppData => ({
  version: 1,
  assets: [],
  liabilities: [],
  loans: [],
  zakatPayments: [],
  prices: { gold: { k22: 0, k21: 0, k18: 0, traditional: 0 }, silver: 0, updatedAt: "" },
  settings: { name: "", nisabBasis: "auto", hawlStart: "", hijriOffset: 0, theme: "system", reminderDays: 0 },
  will: emptyWill(),
});

function normalize(raw: unknown): AppData {
  const base = emptyData();
  if (!raw || typeof raw !== "object" || (raw as AppData).version !== 1) return base;
  const r = raw as Partial<AppData>;
  return {
    ...base,
    ...r,
    prices: { ...base.prices, ...r.prices, gold: { ...base.prices.gold, ...r.prices?.gold } },
    settings: { ...base.settings, ...r.settings },
    will: {
      ...base.will,
      ...r.will,
      executor: { ...base.will.executor, ...r.will?.executor },
      guardian: { ...base.will.guardian, ...r.will?.guardian },
      bequests: Array.isArray(r.will?.bequests) ? r.will.bequests : [],
      amanat: Array.isArray(r.will?.amanat) ? r.will.amanat : [],
      witnesses: Array.isArray(r.will?.witnesses) ? [r.will.witnesses[0] ?? "", r.will.witnesses[1] ?? ""] : ["", ""],
      heirs: r.will?.heirs && typeof r.will.heirs === "object" ? r.will.heirs : {},
    },
    assets: Array.isArray(r.assets) ? r.assets : [],
    liabilities: Array.isArray(r.liabilities) ? r.liabilities : [],
    loans: Array.isArray(r.loans) ? r.loans.map((l) => ({ ...l, payments: Array.isArray(l.payments) ? l.payments : [] })) : [],
    zakatPayments: Array.isArray(r.zakatPayments) ? r.zakatPayments : [],
  };
}

function load(): AppData {
  try {
    const s = localStorage.getItem(KEY);
    return s ? normalize(JSON.parse(s)) : emptyData();
  } catch {
    return emptyData();
  }
}

let state: AppData = load();
setHijriOffset(state.settings.hijriOffset);
const listeners = new Set<() => void>();

function emit() {
  setHijriOffset(state.settings.hijriOffset);
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full or disabled: keep in memory */
  }
  listeners.forEach((l) => l());
}

export function update(fn: (draft: AppData) => AppData) {
  state = fn(state);
  emit();
}

export function replaceAll(data: unknown): boolean {
  if (!data || typeof data !== "object" || (data as AppData).version !== 1) return false;
  state = normalize(data);
  emit();
  return true;
}

export const getData = () => state;

export function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useData(): AppData {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

window.addEventListener("storage", (e) => {
  if (e.key === KEY) {
    state = load();
    setHijriOffset(state.settings.hijriOffset);
    listeners.forEach((l) => l());
  }
});

// ── Small helpers for list collections ──────────────────────
type ListKey = "assets" | "liabilities" | "loans" | "zakatPayments";
type Item<K extends ListKey> = AppData[K][number];

export function upsert<K extends ListKey>(key: K, item: Item<K>) {
  update((d) => {
    const list = d[key] as Item<K>[];
    const i = list.findIndex((x) => x.id === item.id);
    const next = i >= 0 ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
    return { ...d, [key]: next };
  });
}

export function remove(key: ListKey, id: string) {
  update((d) => ({ ...d, [key]: (d[key] as { id: string }[]).filter((x) => x.id !== id) }));
}
