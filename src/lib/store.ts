import { useSyncExternalStore } from "react";
import type { AppData } from "./types";

const KEY = "amanah:v1";

export const emptyData = (): AppData => ({
  version: 1,
  assets: [],
  liabilities: [],
  loans: [],
  zakatPayments: [],
  prices: { gold: { k22: 0, k21: 0, k18: 0, traditional: 0 }, silver: 0, updatedAt: "" },
  settings: { name: "", nisabBasis: "auto", hawlStart: "" },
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
const listeners = new Set<() => void>();

function emit() {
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
