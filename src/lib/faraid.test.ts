import { describe, expect, it } from "vitest";
import { computeEstate, computeFaraid, type HeirCounts, type HeirKey } from "./faraid";

/** Map of heir → group share as "n/d" string, for compact assertions. */
function shares(h: HeirCounts) {
  const r = computeFaraid(h);
  expect(r.errors).toEqual([]);
  return Object.fromEntries(r.shares.map((s) => [s.key, s.share.toString()])) as Partial<Record<HeirKey, string>>;
}

function blockedKeys(h: HeirCounts) {
  return computeFaraid(h).blocked.map((b) => b.key);
}

describe("faraid — basic sharers and residuaries", () => {
  it("husband + son + daughter", () => {
    expect(shares({ husband: 1, son: 1, daughter: 1 })).toEqual({ husband: "1/4", son: "1/2", daughter: "1/4" });
  });

  it("wife + 2 sons + 1 daughter", () => {
    expect(shares({ wife: 1, son: 2, daughter: 1 })).toEqual({ wife: "1/8", son: "7/10", daughter: "7/40" });
  });

  it("multiple wives share 1/8 equally", () => {
    const r = computeFaraid({ wife: 2, son: 1 });
    const w = r.shares.find((s) => s.key === "wife")!;
    expect(w.share.toString()).toBe("1/8");
    expect(w.perPerson.toString()).toBe("1/16");
  });

  it("father + mother + son", () => {
    expect(shares({ father: 1, mother: 1, son: 1 })).toEqual({ father: "1/6", mother: "1/6", son: "2/3" });
  });

  it("father takes 1/6 plus residue with only a daughter", () => {
    expect(shares({ father: 1, daughter: 1 })).toEqual({ father: "1/2", daughter: "1/2" });
  });

  it("mother reduced to 1/6 by two brothers, who are blocked by father", () => {
    expect(shares({ father: 1, mother: 1, fullBrother: 2 })).toEqual({ father: "5/6", mother: "1/6" });
    expect(blockedKeys({ father: 1, mother: 1, fullBrother: 2 })).toEqual(["fullBrother"]);
  });

  it("daughter + son's daughter + full brother (takmila)", () => {
    expect(shares({ daughter: 1, sonsDaughter: 1, fullBrother: 1 })).toEqual({
      daughter: "1/2",
      sonsDaughter: "1/6",
      fullBrother: "1/3",
    });
  });

  it("two daughters exclude son's daughter unless a son's son is present", () => {
    expect(blockedKeys({ daughter: 2, sonsDaughter: 1, fullUncle: 1 })).toContain("sonsDaughter");
    expect(shares({ daughter: 2, sonsDaughter: 1, sonsSon: 1 })).toEqual({
      daughter: "2/3",
      sonsSon: "2/9",
      sonsDaughter: "1/9",
    });
  });

  it("sister becomes residuary with a daughter and blocks paternal brother", () => {
    expect(shares({ daughter: 1, fullSister: 1, paternalBrother: 1 })).toEqual({ daughter: "1/2", fullSister: "1/2" });
    expect(blockedKeys({ daughter: 1, fullSister: 1, paternalBrother: 1 })).toEqual(["paternalBrother"]);
  });

  it("grandfather excludes full brothers (Hanafi)", () => {
    expect(shares({ grandfather: 1, fullBrother: 2 })).toEqual({ grandfather: "1" });
  });

  it("maternal siblings share equally regardless of gender", () => {
    expect(shares({ mother: 1, maternalBrother: 1, maternalSister: 1, fullUncle: 1 })).toEqual({
      mother: "1/6",
      maternalBrother: "1/6",
      maternalSister: "1/6",
      fullUncle: "1/2",
    });
  });

  it("closer residuary blocks more distant ones", () => {
    expect(shares({ wife: 1, fullNephew: 1, fullUncle: 1, fullCousin: 1 })).toEqual({ wife: "1/4", fullNephew: "3/4" });
    expect(blockedKeys({ wife: 1, fullNephew: 1, fullUncle: 1, fullCousin: 1 })).toEqual(["fullUncle", "fullCousin"]);
  });

  it("grandmothers share 1/6 when mother is absent", () => {
    expect(shares({ paternalGrandmother: 1, maternalGrandmother: 1, son: 1 })).toEqual({
      son: "5/6",
      paternalGrandmother: "1/12",
      maternalGrandmother: "1/12",
    });
  });
});

describe("faraid — special cases", () => {
  it("Umariyyatayn with husband", () => {
    const r = computeFaraid({ husband: 1, father: 1, mother: 1 });
    expect(r.umariyyah).toBe(true);
    expect(shares({ husband: 1, father: 1, mother: 1 })).toEqual({ husband: "1/2", father: "1/3", mother: "1/6" });
  });

  it("Umariyyatayn with wife", () => {
    expect(shares({ wife: 1, father: 1, mother: 1 })).toEqual({ wife: "1/4", father: "1/2", mother: "1/4" });
  });

  it("awl: Minbariyya (wife + 2 daughters + father + mother) → base 27", () => {
    const r = computeFaraid({ wife: 1, daughter: 2, father: 1, mother: 1 });
    expect(r.awl).toBe(true);
    expect(shares({ wife: 1, daughter: 2, father: 1, mother: 1 })).toEqual({
      wife: "1/9",
      daughter: "16/27",
      father: "4/27",
      mother: "4/27",
    });
  });

  it("awl: husband + 2 full sisters → 7 parts", () => {
    expect(shares({ husband: 1, fullSister: 2 })).toEqual({ husband: "3/7", fullSister: "4/7" });
  });

  it("awl: husband + full sister + paternal sister", () => {
    expect(shares({ husband: 1, fullSister: 1, paternalSister: 1 })).toEqual({
      husband: "3/7",
      fullSister: "3/7",
      paternalSister: "1/7",
    });
  });

  it("Mushtaraka (Hanafi): full brother gets nothing", () => {
    const r = computeFaraid({ husband: 1, mother: 1, maternalBrother: 2, fullBrother: 1 });
    expect(Object.fromEntries(r.shares.map((s) => [s.key, s.share.toString()]))).toEqual({
      husband: "1/2",
      mother: "1/6",
      maternalBrother: "1/3",
      fullBrother: "0",
    });
  });

  it("radd: mother + daughter", () => {
    const r = computeFaraid({ mother: 1, daughter: 1 });
    expect(r.radd).toBe(true);
    expect(shares({ mother: 1, daughter: 1 })).toEqual({ daughter: "3/4", mother: "1/4" });
  });

  it("radd excludes spouse: wife + mother + daughter", () => {
    expect(shares({ wife: 1, mother: 1, daughter: 1 })).toEqual({ wife: "1/8", daughter: "21/32", mother: "7/32" });
  });

  it("spouse alone leaves an unallocated remainder", () => {
    const r = computeFaraid({ wife: 1 });
    expect(r.unallocated.toString()).toBe("3/4");
    expect(r.notes.join(" ")).toContain("যাবিল আরহাম");
  });

  it("shares always add up to the whole estate", () => {
    const cases: HeirCounts[] = [
      { husband: 1, son: 3, daughter: 2, father: 1, mother: 1 },
      { wife: 4, daughter: 1, fullSister: 2, mother: 1 },
      { mother: 1, maternalSister: 3, paternalSister: 1, fullSister: 1 },
      { maternalGrandmother: 1, sonsDaughter: 3, paternalUncle: 2 },
    ];
    for (const h of cases) {
      const r = computeFaraid(h);
      const total = r.shares.reduce((a, s) => a + s.share.valueOf(), r.unallocated.valueOf());
      expect(total).toBeCloseTo(1, 10);
    }
  });

  it("rejects impossible heir combinations", () => {
    expect(computeFaraid({ husband: 1, wife: 1 }).errors.length).toBeGreaterThan(0);
    expect(computeFaraid({ wife: 5 }).errors.length).toBeGreaterThan(0);
    expect(computeFaraid({ father: 2 }).errors.length).toBeGreaterThan(0);
  });
});

describe("estate deductions", () => {
  it("pays funeral and debts first, caps wasiyyah at a third", () => {
    const e = computeEstate({ gross: 1_000_000, funeral: 40_000, debts: 360_000, wasiyyah: 300_000 });
    expect(e.afterDebts).toBe(600_000);
    expect(e.wasiyyahAllowed).toBe(200_000);
    expect(e.wasiyyahCapped).toBe(true);
    expect(e.net).toBe(400_000);
  });

  it("flags an insolvent estate", () => {
    const e = computeEstate({ gross: 100, funeral: 20, debts: 200, wasiyyah: 0 });
    expect(e.insolvent).toBe(true);
    expect(e.net).toBe(0);
  });
});
