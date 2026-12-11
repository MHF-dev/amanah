import { describe, expect, it } from "vitest";
import { analyzeWill } from "./will";
import type { AppData, Will } from "./types";

const will = (p: Partial<Will> = {}): Will => ({
  fullName: "আব্দুল করিম",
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
  executor: { name: "রহিম", relation: "ভাই", phone: "" },
  guardian: { name: "", relation: "", phone: "" },
  funeralWishes: "",
  advice: "",
  witnesses: ["ক", "খ"],
  place: "",
  ...p,
});

const base = (w: Will): Pick<AppData, "assets" | "liabilities" | "loans" | "prices" | "will"> => ({
  assets: [{ id: "a", name: "নগদ", kind: "cash", value: 1_000_000, grams: 0, karat: "k22", note: "" }],
  liabilities: [{ id: "d", name: "দোকান", amount: 50_000, deductible: true, note: "" }],
  loans: [
    {
      id: "l",
      direction: "taken",
      person: "জামাল",
      phone: "",
      amount: 100_000,
      date: "2026-01-01",
      dueDate: "",
      witnesses: "",
      note: "",
      payments: [],
      forgiven: false,
      forgivenDate: "",
      includeInZakat: true,
    },
  ],
  prices: { gold: { k22: 0, k21: 0, k18: 0, traditional: 0 }, silver: 0, updatedAt: "" },
  will: w,
});

describe("will analysis", () => {
  it("orders funeral, debts (incl. mahr), then wasiyyah within a third", () => {
    const r = analyzeWill(base(will({ funeral: 50_000, mahrDue: 100_000, bequests: [{ id: "b", recipient: "মসজিদ", purpose: "", amount: 100_000, isHeir: false }] })));
    expect(r.totalDebts).toBe(250_000);
    expect(r.estate.afterDebts).toBe(700_000);
    expect(r.exceedsThird).toBe(false);
    expect(r.estate.net).toBe(600_000);
    expect(r.warnings).toEqual([]);
    expect(r.missing).toEqual([]);
  });

  it("counts zakat and fidya against the third and warns when exceeded", () => {
    const r = analyzeWill(
      base(will({ unpaidZakat: 100_000, fidya: 50_000, bequests: [{ id: "b", recipient: "মাদ্রাসা", purpose: "", amount: 200_000, isHeir: false }] })),
    );
    expect(r.fromThirdTotal).toBe(350_000);
    expect(r.third).toBeCloseTo(850_000 / 3);
    expect(r.exceedsThird).toBe(true);
    expect(r.estate.wasiyyahAllowed).toBeCloseTo(850_000 / 3);
  });

  it("keeps heir bequests out of the third and warns", () => {
    const r = analyzeWill(base(will({ bequests: [{ id: "b", recipient: "বড় ছেলে", purpose: "", amount: 10_000, isHeir: true }] })));
    expect(r.fromThirdTotal).toBe(0);
    expect(r.toHeirs).toHaveLength(1);
    expect(r.warnings.join(" ")).toContain("ওয়ারিশের জন্য ওসিয়ত");
  });

  it("ignores mahr for a female testator and drops a husband/wife mismatch", () => {
    const r = analyzeWill(base(will({ gender: "female", mahrDue: 5_000, heirs: { husband: 1, wife: 1, son: 1 } })));
    expect(r.totalDebts).toBe(150_000);
    expect(r.faraid?.shares.map((s) => s.key)).toEqual(["husband", "son"]);
  });

  it("lists what is missing", () => {
    const r = analyzeWill(base(will({ fullName: "", executor: { name: "", relation: "", phone: "" }, witnesses: ["ক", ""] })));
    expect(r.missing).toHaveLength(3);
  });
});
