import { describe, expect, it } from "vitest";
import { computeZakat, netWorth } from "./zakat";
import { hijriAnniversary, hijriParts, nextHawl } from "./format";
import type { Asset, Liability, Loan, Prices } from "./types";

const prices: Prices = { gold: { k22: 200_000, k21: 190_000, k18: 165_000, traditional: 135_000 }, silver: 3_000, updatedAt: "2026-12-01" };
// Silver nisab = 52.5 vori × 3,000 = 157,500

const asset = (p: Partial<Asset>): Asset => ({ id: "a", name: "", kind: "cash", value: 0, grams: 0, karat: "k22", note: "", ...p });
const loan = (p: Partial<Loan>): Loan => ({
  id: "l",
  direction: "given",
  person: "করিম",
  phone: "",
  amount: 0,
  date: "2026-01-01",
  dueDate: "",
  witnesses: "",
  note: "",
  payments: [],
  forgiven: false,
  forgivenDate: "",
  includeInZakat: true,
  ...p,
});
const debt = (p: Partial<Liability>): Liability => ({ id: "d", name: "বিল", amount: 0, deductible: true, note: "", ...p });

describe("zakat", () => {
  it("cash above silver nisab pays 2.5%", () => {
    const r = computeZakat({ assets: [asset({ value: 200_000 })], liabilities: [], loans: [], prices }, "auto");
    expect(r.basisUsed).toBe("silver");
    expect(r.nisabValue).toBeCloseTo(157_500, 0);
    expect(r.meetsNisab).toBe(true);
    expect(r.zakatDue).toBe(5_000);
  });

  it("below nisab pays nothing", () => {
    const r = computeZakat({ assets: [asset({ value: 100_000 })], liabilities: [], loans: [], prices }, "auto");
    expect(r.meetsNisab).toBe(false);
    expect(r.zakatDue).toBe(0);
  });

  it("excludes residence and personal items", () => {
    const r = computeZakat(
      { assets: [asset({ value: 200_000 }), asset({ kind: "propertyPersonal", value: 5_000_000 }), asset({ kind: "personal", value: 900_000 })], liabilities: [], loans: [], prices },
      "auto",
    );
    expect(r.totalAssets).toBe(200_000);
    expect(r.exempt).toHaveLength(2);
  });

  it("adds money lent and deducts money borrowed", () => {
    const r = computeZakat(
      {
        assets: [asset({ value: 300_000 })],
        liabilities: [debt({ amount: 20_000 }), debt({ amount: 99_999, deductible: false })],
        loans: [
          loan({ direction: "given", amount: 50_000, payments: [{ id: "p", date: "2026-02-01", amount: 10_000, note: "" }] }),
          loan({ direction: "taken", amount: 80_000 }),
          loan({ direction: "given", amount: 70_000, includeInZakat: false }),
          loan({ direction: "given", amount: 70_000, forgiven: true }),
        ],
        prices,
      },
      "auto",
    );
    expect(r.totalAssets).toBe(340_000);
    expect(r.totalDeductions).toBe(100_000);
    expect(r.net).toBe(240_000);
    expect(r.zakatDue).toBe(6_000);
  });

  it("gold-only wealth uses gold weight nisab", () => {
    const below = computeZakat({ assets: [asset({ kind: "gold", grams: 70 })], liabilities: [], loans: [], prices }, "auto");
    expect(below.basisUsed).toBe("gold");
    expect(below.meetsNisab).toBe(false);
    const above = computeZakat({ assets: [asset({ kind: "gold", grams: 11.664 * 8 })], liabilities: [], loans: [], prices }, "auto");
    expect(above.meetsNisab).toBe(true);
    expect(above.zakatDue).toBeCloseTo(8 * 200_000 * 0.025, 6);
  });

  it("gold mixed with cash uses silver nisab", () => {
    const r = computeZakat({ assets: [asset({ kind: "gold", grams: 11.664 }), asset({ value: 1_000 })], liabilities: [], loans: [], prices }, "auto");
    expect(r.basisUsed).toBe("silver");
    expect(r.meetsNisab).toBe(true);
  });

  it("flags missing prices", () => {
    const r = computeZakat(
      { assets: [asset({ value: 1 })], liabilities: [], loans: [], prices: { ...prices, silver: 0 } },
      "auto",
    );
    expect(r.pricesMissing).toBe(true);
    expect(r.zakatDue).toBe(0);
  });

  it("net worth includes non-zakatable assets and all debts", () => {
    const w = netWorth({
      assets: [asset({ value: 100 }), asset({ kind: "propertyPersonal", value: 1_000 })],
      liabilities: [debt({ amount: 30, deductible: false })],
      loans: [loan({ direction: "given", amount: 50 }), loan({ direction: "taken", amount: 20 })],
      prices,
    });
    expect(w).toEqual({ assets: 1_100, receivables: 50, debts: 50 });
  });
});

describe("hijri hawl", () => {
  it("anniversary lands on the same Hijri day one lunar year later", () => {
    const start = "2026-01-15";
    const a = hijriAnniversary(start)!;
    const h0 = hijriParts(new Date(`${start}T12:00:00`));
    const h1 = hijriParts(new Date(`${a}T12:00:00`));
    expect(h1.y).toBe(h0.y + 1);
    expect(h1.m).toBe(h0.m);
    expect(h1.d).toBe(h0.d);
    const days = (new Date(a).getTime() - new Date(start).getTime()) / 86_400_000;
    expect(days).toBeGreaterThanOrEqual(353);
    expect(days).toBeLessThanOrEqual(356);
  });

  it("next hawl is today or later", () => {
    expect(nextHawl("2020-03-01", "2026-12-10")! >= "2026-12-10").toBe(true);
  });
});

import { HIJRI_MONTHS_BN, hijriBn, setHijriOffset, tabularHijri } from "./format";

describe("hijri display", () => {
  it("uses Bengali Hijri month names, never Gregorian ones", () => {
    setHijriOffset(0);
    expect(hijriBn("2026-12-11")).toBe("২ রজব ১৪৪৮ হিজরি");
    expect(hijriBn("2027-02-09")).toContain("রমযান");
  });

  it("applies a local moon-sighting offset", () => {
    setHijriOffset(-1);
    expect(hijriBn("2026-12-11")).toBe("১ রজব ১৪৪৮ হিজরি");
    setHijriOffset(0);
  });

  it("tabular fallback stays within a day or two of Umm al-Qura", () => {
    for (const iso of ["2025-03-01", "2026-06-15", "2026-12-11", "2030-01-20"]) {
      const d = new Date(`${iso}T12:00:00`);
      const a = tabularHijri(d);
      const b = hijriParts(d);
      const diff = (a.y - b.y) * 354 + (a.m - b.m) * 29.5 + (a.d - b.d);
      expect(Math.abs(diff)).toBeLessThanOrEqual(2);
    }
    expect(HIJRI_MONTHS_BN).toHaveLength(12);
  });
});

import { buildReminders, dueNow, hawlIcs } from "./reminders";

describe("reminders", () => {
  const settings = { name: "", nisabBasis: "auto" as const, hawlStart: "2026-03-01", hijriOffset: 0, theme: "system" as const, reminderDays: 7 };
  const empty = { assets: [], liabilities: [], loans: [], prices };

  it("schedules the hawl reminder N days early", () => {
    const rs = buildReminders({ ...empty, settings }, "2026-12-11");
    expect(rs).toHaveLength(1);
    expect(rs[0].notifyFrom).toBe("2027-02-12"); // hawl on 2027-02-19
    expect(dueNow(rs, "2027-02-11")).toHaveLength(0);
    expect(dueNow(rs, "2027-02-12")).toHaveLength(1);
  });

  it("is off when reminderDays is 0, but still reminds about loan due dates", () => {
    const rs = buildReminders({ ...empty, loans: [loan({ dueDate: "2027-01-10", amount: 5000 })], settings: { ...settings, reminderDays: 0 } }, "2026-12-11");
    expect(rs.map((r) => r.id)).toEqual(["loan-l-2027-01-10"]);
    expect(rs[0].notifyFrom).toBe("2027-01-07");
  });

  it("skips repaid and forgiven loans", () => {
    const rs = buildReminders(
      { ...empty, loans: [loan({ dueDate: "2027-01-10", amount: 5000, forgiven: true }), loan({ dueDate: "2027-01-10", amount: 0 })], settings: { ...settings, reminderDays: 0 } },
      "2026-12-11",
    );
    expect(rs).toHaveLength(0);
  });

  it("builds a calendar with five yearly hawl events and alarms", () => {
    const ics = hawlIcs("2026-03-01", 7, "2026-12-11")!;
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(5);
    expect(ics).toContain("DTSTART;VALUE=DATE:20270219");
    expect(ics).toContain("TRIGGER:-P7D");
    expect(ics).toContain("TRIGGER:-P1D");
    expect(ics.startsWith("BEGIN:VCALENDAR")).toBe(true);
  });
});
