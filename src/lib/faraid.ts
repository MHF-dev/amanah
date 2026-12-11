/**
 * Faraid (Islamic inheritance) engine — Hanafi school, as commonly applied in Bangladesh.
 *
 * Scope: the Quranic sharers (ashab al-furud) and the agnatic residuaries (asaba) up to
 * paternal cousins. Distant kindred (dhawil arham) are not modelled; when nobody can take
 * the remainder it is reported as `unallocated` with an explanatory note.
 *
 * Hanafi positions used:
 *  - The paternal grandfather excludes all siblings (Abu Hanifa's view, the Hanafi fatwa).
 *  - Mushtaraka/Himariyya: full brothers are NOT merged with maternal siblings.
 *  - Umariyyatayn: with spouse + father + mother, mother takes 1/3 of what is left after the spouse.
 *  - Radd: surplus returns to sharers other than the spouse, in proportion to their shares.
 */
import { Fraction, frac, lcm, sum } from "./fraction";

export const HEIR_KEYS = [
  "husband",
  "wife",
  "son",
  "daughter",
  "sonsSon",
  "sonsDaughter",
  "father",
  "mother",
  "grandfather",
  "paternalGrandmother",
  "maternalGrandmother",
  "fullBrother",
  "fullSister",
  "paternalBrother",
  "paternalSister",
  "maternalBrother",
  "maternalSister",
  "fullNephew",
  "paternalNephew",
  "fullUncle",
  "paternalUncle",
  "fullCousin",
  "paternalCousin",
] as const;

export type HeirKey = (typeof HEIR_KEYS)[number];
export type HeirCounts = Partial<Record<HeirKey, number>>;

export const HEIR_LABELS: Record<HeirKey, string> = {
  husband: "স্বামী",
  wife: "স্ত্রী",
  son: "ছেলে",
  daughter: "মেয়ে",
  sonsSon: "ছেলের ছেলে (নাতি)",
  sonsDaughter: "ছেলের মেয়ে (নাতনি)",
  father: "বাবা",
  mother: "মা",
  grandfather: "দাদা",
  paternalGrandmother: "দাদি",
  maternalGrandmother: "নানি",
  fullBrother: "আপন ভাই",
  fullSister: "আপন বোন",
  paternalBrother: "বৈমাত্রেয় ভাই (একই বাবা)",
  paternalSister: "বৈমাত্রেয় বোন (একই বাবা)",
  maternalBrother: "বৈপিত্রেয় ভাই (একই মা)",
  maternalSister: "বৈপিত্রেয় বোন (একই মা)",
  fullNephew: "আপন ভাইয়ের ছেলে",
  paternalNephew: "বৈমাত্রেয় ভাইয়ের ছেলে",
  fullUncle: "আপন চাচা",
  paternalUncle: "বৈমাত্রেয় চাচা",
  fullCousin: "আপন চাচার ছেলে",
  paternalCousin: "বৈমাত্রেয় চাচার ছেলে",
};

/** Heirs that can only ever be one person (or, for wives, at most four). */
export const HEIR_MAX: Partial<Record<HeirKey, number>> = {
  husband: 1,
  wife: 4,
  father: 1,
  mother: 1,
  grandfather: 1,
  paternalGrandmother: 1,
  maternalGrandmother: 1,
};

export type ShareBasis = "fard" | "asaba" | "fard+asaba" | "radd";

export interface HeirShare {
  key: HeirKey;
  count: number;
  /** Fraction of the net estate for the whole group. */
  share: Fraction;
  /** Fraction of the net estate for one person in the group. */
  perPerson: Fraction;
  basis: ShareBasis;
  /** Bengali explanation of why this share applies. */
  reason: string;
}

export interface BlockedHeir {
  key: HeirKey;
  count: number;
  reason: string;
}

export interface FaraidResult {
  shares: HeirShare[];
  blocked: BlockedHeir[];
  awl: boolean;
  radd: boolean;
  umariyyah: boolean;
  unallocated: Fraction;
  /** Common denominator: every share is a whole number of these parts. */
  base: number;
  notes: string[];
  errors: string[];
}

const L = HEIR_LABELS;

export function validateHeirs(c: HeirCounts): string[] {
  const errors: string[] = [];
  for (const k of HEIR_KEYS) {
    const v = c[k] ?? 0;
    if (!Number.isInteger(v) || v < 0) errors.push(`${L[k]}: সংখ্যা সঠিক নয়`);
    const max = HEIR_MAX[k];
    if (max !== undefined && v > max) errors.push(`${L[k]} সর্বোচ্চ ${max} জন হতে পারেন`);
  }
  if ((c.husband ?? 0) > 0 && (c.wife ?? 0) > 0) errors.push("স্বামী ও স্ত্রী একসাথে ওয়ারিশ হতে পারেন না");
  return errors;
}

export function computeFaraid(input: HeirCounts): FaraidResult {
  const errors = validateHeirs(input);
  const c = (k: HeirKey) => input[k] ?? 0;
  const has = (k: HeirKey) => c(k) > 0;

  const empty: FaraidResult = {
    shares: [],
    blocked: [],
    awl: false,
    radd: false,
    umariyyah: false,
    unallocated: Fraction.ZERO,
    base: 1,
    notes: [],
    errors,
  };
  if (errors.length) return empty;

  const fard = new Map<HeirKey, { share: Fraction; reason: string }>();
  const blocked = new Map<HeirKey, string>();
  const notes: string[] = [];

  const block = (k: HeirKey, reason: string) => {
    if (has(k)) blocked.set(k, reason);
  };

  const maleDesc = has("son") || has("sonsSon");
  const femaleDesc = has("daughter") || has("sonsDaughter");
  const anyDesc = maleDesc || femaleDesc;
  const siblingsTotal =
    c("fullBrother") + c("fullSister") + c("paternalBrother") + c("paternalSister") + c("maternalBrother") + c("maternalSister");

  // ── Spouse ────────────────────────────────────────────────
  if (has("husband"))
    fard.set("husband", anyDesc
      ? { share: frac(1, 4), reason: "মৃতের সন্তান/নাতি-নাতনি আছে, তাই ১/৪ (সূরা নিসা ৪:১২)" }
      : { share: frac(1, 2), reason: "মৃতের কোনো সন্তান/নাতি-নাতনি নেই, তাই ১/২ (সূরা নিসা ৪:১২)" });
  if (has("wife"))
    fard.set("wife", anyDesc
      ? { share: frac(1, 8), reason: "মৃতের সন্তান/নাতি-নাতনি আছে, তাই ১/৮ — একাধিক স্ত্রী হলে সমান ভাগ (সূরা নিসা ৪:১২)" }
      : { share: frac(1, 4), reason: "মৃতের কোনো সন্তান/নাতি-নাতনি নেই, তাই ১/৪ — একাধিক স্ত্রী হলে সমান ভাগ (সূরা নিসা ৪:১২)" });

  // ── Descendants ───────────────────────────────────────────
  if (!has("son") && has("daughter"))
    fard.set("daughter", c("daughter") === 1
      ? { share: frac(1, 2), reason: "ছেলে নেই, একমাত্র মেয়ে, তাই ১/২ (সূরা নিসা ৪:১১)" }
      : { share: frac(2, 3), reason: "ছেলে নেই, দুই বা ততোধিক মেয়ে, তাই সবাই মিলে ২/৩ (সূরা নিসা ৪:১১)" });

  block("sonsSon", "ছেলে জীবিত থাকায় বঞ্চিত");
  if (has("son")) block("sonsDaughter", "ছেলে জীবিত থাকায় বঞ্চিত");
  else if (has("sonsDaughter") && !has("sonsSon")) {
    if (c("daughter") >= 2) block("sonsDaughter", "দুই বা ততোধিক মেয়ে ২/৩ পূর্ণ করায় বঞ্চিত");
    else if (c("daughter") === 1)
      fard.set("sonsDaughter", { share: frac(1, 6), reason: "একমাত্র মেয়ের সাথে ২/৩ পূর্ণ করতে ১/৬ (তাকমিলা)" });
    else
      fard.set("sonsDaughter", c("sonsDaughter") === 1
        ? { share: frac(1, 2), reason: "ছেলে-মেয়ে কেউ নেই, একমাত্র নাতনি, তাই মেয়ের স্থানে ১/২" }
        : { share: frac(2, 3), reason: "ছেলে-মেয়ে কেউ নেই, একাধিক নাতনি, তাই মেয়ের স্থানে ২/৩" });
  }

  // ── Father / grandfather ──────────────────────────────────
  if (has("father") && maleDesc)
    fard.set("father", { share: frac(1, 6), reason: "ছেলে/নাতি থাকায় শুধু ১/৬ (সূরা নিসা ৪:১১)" });
  else if (has("father") && femaleDesc)
    fard.set("father", { share: frac(1, 6), reason: "মেয়ে/নাতনি থাকায় ১/৬, সাথে অবশিষ্টাংশ (আসাবা)" });

  if (has("father")) block("grandfather", "বাবা জীবিত থাকায় বঞ্চিত");
  else if (has("grandfather") && maleDesc)
    fard.set("grandfather", { share: frac(1, 6), reason: "বাবার অনুপস্থিতিতে বাবার স্থানে; ছেলে/নাতি থাকায় ১/৬" });
  else if (has("grandfather") && femaleDesc)
    fard.set("grandfather", { share: frac(1, 6), reason: "বাবার অনুপস্থিতিতে বাবার স্থানে; মেয়ে/নাতনি থাকায় ১/৬, সাথে অবশিষ্টাংশ" });
  const ascMale = has("father") || has("grandfather");

  // ── Mother & grandmothers ─────────────────────────────────
  let umariyyah = false;
  if (has("mother")) {
    if (anyDesc) fard.set("mother", { share: frac(1, 6), reason: "মৃতের সন্তান/নাতি-নাতনি আছে, তাই ১/৬ (সূরা নিসা ৪:১১)" });
    else if (siblingsTotal >= 2)
      fard.set("mother", { share: frac(1, 6), reason: "মৃতের দুই বা ততোধিক ভাই-বোন আছে, তাই ১/৬ (সূরা নিসা ৪:১১)" });
    else if (has("father") && (has("husband") || has("wife"))) {
      umariyyah = true;
      const spouse = fard.get("husband")?.share ?? fard.get("wife")!.share;
      fard.set("mother", {
        share: Fraction.ONE.sub(spouse).div(3),
        reason: "উমারিয়্যাতাইন: স্বামী/স্ত্রীর অংশ দেওয়ার পর বাকির ১/৩",
      });
      notes.push("উমারিয়্যাতাইন মাসআলা: মা পুরো সম্পত্তির নয়, স্বামী/স্ত্রীর অংশ বাদ দিয়ে বাকির ১/৩ পান (হযরত উমর রা.-এর ফয়সালা)।");
    } else fard.set("mother", { share: frac(1, 3), reason: "সন্তান নেই এবং একাধিক ভাই-বোন নেই, তাই ১/৩ (সূরা নিসা ৪:১১)" });
  }

  if (has("mother")) {
    block("paternalGrandmother", "মা জীবিত থাকায় বঞ্চিত");
    block("maternalGrandmother", "মা জীবিত থাকায় বঞ্চিত");
  } else {
    if (has("father")) block("paternalGrandmother", "বাবা জীবিত থাকায় বঞ্চিত");
    const gms = (["paternalGrandmother", "maternalGrandmother"] as const).filter((k) => has(k) && !blocked.has(k));
    for (const k of gms)
      fard.set(k, {
        share: frac(1, 6 * gms.length),
        reason: gms.length > 1 ? "দাদি ও নানি মিলে ১/৬, সমান ভাগে" : "মায়ের অনুপস্থিতিতে ১/৬",
      });
  }

  // ── Maternal (uterine) siblings ───────────────────────────
  const matCount = c("maternalBrother") + c("maternalSister");
  if (matCount > 0) {
    if (anyDesc || ascMale) {
      const r = anyDesc ? "সন্তান/নাতি-নাতনি থাকায় বঞ্চিত" : "বাবা/দাদা থাকায় বঞ্চিত";
      block("maternalBrother", r);
      block("maternalSister", r);
    } else {
      const total = matCount === 1 ? frac(1, 6) : frac(1, 3);
      const reason = matCount === 1 ? "একমাত্র বৈপিত্রেয় ভাই/বোন, তাই ১/৬ (সূরা নিসা ৪:১২)" : "একাধিক বৈপিত্রেয় ভাই-বোন মিলে ১/৩, নারী-পুরুষ সমান (সূরা নিসা ৪:১২)";
      for (const k of ["maternalBrother", "maternalSister"] as const)
        if (has(k)) fard.set(k, { share: total.mul(frac(c(k), matCount)), reason });
    }
  }

  // ── Full & paternal sisters (as sharers) ──────────────────
  let fullSisterAsaba = false;
  let paternalSisterAsaba = false;
  const siblingBlocker = maleDesc ? "ছেলে/নাতি থাকায় বঞ্চিত" : has("father") ? "বাবা থাকায় বঞ্চিত" : "দাদা থাকায় বঞ্চিত (হানাফি মত)";
  const siblingsBlocked = maleDesc || ascMale;

  if (has("fullSister")) {
    if (siblingsBlocked) block("fullSister", siblingBlocker);
    else if (!has("fullBrother")) {
      if (femaleDesc) fullSisterAsaba = true;
      else
        fard.set("fullSister", c("fullSister") === 1
          ? { share: frac(1, 2), reason: "একমাত্র আপন বোন, তাই ১/২ (সূরা নিসা ৪:১৭৬)" }
          : { share: frac(2, 3), reason: "একাধিক আপন বোন মিলে ২/৩ (সূরা নিসা ৪:১৭৬)" });
    }
  }

  if (has("paternalSister")) {
    if (siblingsBlocked) block("paternalSister", siblingBlocker);
    else if (has("fullBrother")) block("paternalSister", "আপন ভাই থাকায় বঞ্চিত");
    else if (fullSisterAsaba) block("paternalSister", "আপন বোন মেয়ের সাথে আসাবা হওয়ায় বঞ্চিত");
    else if (!has("paternalBrother")) {
      if (c("fullSister") >= 2) block("paternalSister", "দুই বা ততোধিক আপন বোন ২/৩ পূর্ণ করায় বঞ্চিত");
      else if (c("fullSister") === 1)
        fard.set("paternalSister", { share: frac(1, 6), reason: "একমাত্র আপন বোনের সাথে ২/৩ পূর্ণ করতে ১/৬" });
      else if (femaleDesc) paternalSisterAsaba = true;
      else
        fard.set("paternalSister", c("paternalSister") === 1
          ? { share: frac(1, 2), reason: "আপন ভাই-বোন নেই, একমাত্র বৈমাত্রেয় বোন, তাই ১/২" }
          : { share: frac(2, 3), reason: "আপন ভাই-বোন নেই, একাধিক বৈমাত্রেয় বোন মিলে ২/৩" });
    }
  }

  // ── Residuaries (asaba), in order of priority ─────────────
  type Member = { key: HeirKey; weight: number };
  type Tier = { members: Member[]; reason: string; blockReason: string };
  // A female becomes residuary "with" her brother only when he is present.
  const both = (m: HeirKey, f: HeirKey): Member[] =>
    has(m) ? [{ key: m, weight: 2 }, ...(has(f) ? [{ key: f, weight: 1 }] : [])] : [];
  const males = (k: HeirKey): Member[] => (has(k) ? [{ key: k, weight: 1 }] : []);

  const tiers: Tier[] = [
    { members: both("son", "daughter"), reason: "আসাবা: অবশিষ্টাংশ, ছেলে মেয়ের দ্বিগুণ (সূরা নিসা ৪:১১)", blockReason: "ছেলে থাকায় বঞ্চিত" },
    { members: both("sonsSon", "sonsDaughter"), reason: "আসাবা: অবশিষ্টাংশ, নাতি নাতনির দ্বিগুণ", blockReason: "নাতি থাকায় বঞ্চিত" },
    { members: maleDesc ? [] : males("father"), reason: "আসাবা: অন্যদের অংশ দেওয়ার পর অবশিষ্টাংশ", blockReason: "বাবা থাকায় বঞ্চিত" },
    { members: maleDesc || has("father") ? [] : males("grandfather"), reason: "আসাবা: বাবার স্থানে অবশিষ্টাংশ", blockReason: "দাদা থাকায় বঞ্চিত (হানাফি মত)" },
    { members: siblingsBlocked ? [] : both("fullBrother", "fullSister"), reason: "আসাবা: অবশিষ্টাংশ, ভাই বোনের দ্বিগুণ (সূরা নিসা ৪:১৭৬)", blockReason: "আপন ভাই থাকায় বঞ্চিত" },
    { members: fullSisterAsaba ? [{ key: "fullSister", weight: 1 }] : [], reason: "আসাবা মাআল গাইর: মেয়ে/নাতনির সাথে অবশিষ্টাংশ", blockReason: "আপন বোন মেয়ের সাথে আসাবা হওয়ায় বঞ্চিত" },
    { members: siblingsBlocked || has("fullBrother") || fullSisterAsaba ? [] : both("paternalBrother", "paternalSister"), reason: "আসাবা: অবশিষ্টাংশ, ভাই বোনের দ্বিগুণ", blockReason: "বৈমাত্রেয় ভাই থাকায় বঞ্চিত" },
    { members: paternalSisterAsaba ? [{ key: "paternalSister", weight: 1 }] : [], reason: "আসাবা মাআল গাইর: মেয়ে/নাতনির সাথে অবশিষ্টাংশ", blockReason: "বৈমাত্রেয় বোন মেয়ের সাথে আসাবা হওয়ায় বঞ্চিত" },
    { members: males("fullNephew"), reason: "আসাবা: অবশিষ্টাংশ", blockReason: "আপন ভাইয়ের ছেলে থাকায় বঞ্চিত" },
    { members: males("paternalNephew"), reason: "আসাবা: অবশিষ্টাংশ", blockReason: "বৈমাত্রেয় ভাইয়ের ছেলে থাকায় বঞ্চিত" },
    { members: males("fullUncle"), reason: "আসাবা: অবশিষ্টাংশ", blockReason: "আপন চাচা থাকায় বঞ্চিত" },
    { members: males("paternalUncle"), reason: "আসাবা: অবশিষ্টাংশ", blockReason: "বৈমাত্রেয় চাচা থাকায় বঞ্চিত" },
    { members: males("fullCousin"), reason: "আসাবা: অবশিষ্টাংশ", blockReason: "আপন চাচাতো ভাই থাকায় বঞ্চিত" },
    { members: males("paternalCousin"), reason: "আসাবা: অবশিষ্টাংশ", blockReason: "" },
  ];

  const pureResiduaries: HeirKey[] = ["sonsSon", "fullBrother", "paternalBrother", "fullNephew", "paternalNephew", "fullUncle", "paternalUncle", "fullCousin", "paternalCousin"];
  // Siblings blocked by descendants/ascendants regardless of the tier search.
  if (siblingsBlocked) for (const k of ["fullBrother", "paternalBrother"] as const) block(k, siblingBlocker);
  if (has("fullBrother")) block("paternalBrother", "আপন ভাই থাকায় বঞ্চিত");
  if (fullSisterAsaba) block("paternalBrother", "আপন বোন মেয়ের সাথে আসাবা হওয়ায় বঞ্চিত");

  const tierIdx = tiers.findIndex((t) => t.members.length > 0);
  const asabaTier = tierIdx >= 0 ? tiers[tierIdx] : undefined;
  if (asabaTier) {
    const winnerReason = tiers[tierIdx].blockReason;
    for (const k of pureResiduaries) {
      if (!has(k) || blocked.has(k)) continue;
      if (!asabaTier.members.some((m) => m.key === k)) blocked.set(k, winnerReason || "নিকটতর আসাবা থাকায় বঞ্চিত");
    }
  }

  // ── Distribute ────────────────────────────────────────────
  const fardSum = sum([...fard.values()].map((v) => v.share));
  const awl = fardSum.cmp(Fraction.ONE) > 0;
  const remainder = awl ? Fraction.ZERO : Fraction.ONE.sub(fardSum);
  const scale = awl ? fardSum : Fraction.ONE;
  if (awl)
    notes.push(`আউল: নির্ধারিত অংশগুলোর যোগফল (${fardSum.toString().replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)])}) সম্পত্তির চেয়ে বেশি, তাই প্রত্যেকের অংশ আনুপাতিক হারে কমানো হয়েছে।`);

  const shares = new Map<HeirKey, HeirShare>();
  for (const [key, v] of fard)
    shares.set(key, { key, count: c(key), share: v.share.div(scale), perPerson: Fraction.ZERO, basis: "fard", reason: v.reason });

  let radd = false;
  let unallocated = Fraction.ZERO;

  if (asabaTier) {
    const units = asabaTier.members.reduce((a, m) => a + m.weight * c(m.key), 0);
    for (const m of asabaTier.members) {
      const part = remainder.mul(frac(m.weight * c(m.key), units));
      const existing = shares.get(m.key);
      if (existing) {
        existing.share = existing.share.add(part);
        existing.basis = "fard+asaba";
        existing.reason += remainder.isZero() ? " (অবশিষ্ট কিছু নেই)" : "";
      } else shares.set(m.key, { key: m.key, count: c(m.key), share: part, perPerson: Fraction.ZERO, basis: "asaba", reason: asabaTier.reason });
    }
    if (remainder.isZero() && !awl)
      notes.push("নির্ধারিত অংশীদারদের অংশেই সম্পত্তি শেষ হয়ে গেছে, তাই আসাবা কিছু পাননি।");
    if (awl) notes.push("আউলের কারণে আসাবা (অবশিষ্টাংশভোগী) কিছু পাননি।");
  } else if (!remainder.isZero()) {
    const spouseKeys: HeirKey[] = ["husband", "wife"];
    const others = [...shares.values()].filter((s) => !spouseKeys.includes(s.key));
    if (others.length) {
      radd = true;
      const spouseShare = sum([...shares.values()].filter((s) => spouseKeys.includes(s.key)).map((s) => s.share));
      const pool = Fraction.ONE.sub(spouseShare);
      const othersSum = sum(others.map((s) => s.share));
      for (const s of others) {
        s.share = pool.mul(s.share.div(othersSum));
        s.basis = "radd";
        s.reason += " — অবশিষ্টাংশ ফেরত (রদ) যোগ করে";
      }
      notes.push("রদ: কোনো আসাবা না থাকায় অবশিষ্টাংশ স্বামী/স্ত্রী ছাড়া অন্য অংশীদারদের মধ্যে তাদের অংশের অনুপাতে ফেরত দেওয়া হয়েছে।");
    } else {
      unallocated = remainder;
      notes.push(
        "অবশিষ্টাংশ বণ্টন হয়নি: দূরবর্তী আত্মীয় (যাবিল আরহাম — যেমন মেয়ের সন্তান, বোনের সন্তান, মামা, খালা, ফুফু) থাকলে তাঁরা পাবেন। তাঁরা কেউ না থাকলে পরবর্তী হানাফি ফকিহদের মতে এটা স্বামী/স্ত্রীকে ফেরত দেওয়া হয়। এই অবস্থায় একজন মুফতির পরামর্শ নিন।",
      );
    }
  }

  for (const s of shares.values()) s.perPerson = s.share.div(s.count);

  const order = new Map(HEIR_KEYS.map((k, i) => [k, i]));
  const shareList = [...shares.values()].sort((a, b) => order.get(a.key)! - order.get(b.key)!);
  const blockedList = [...blocked.entries()]
    .map(([key, reason]) => ({ key, count: c(key), reason }))
    .sort((a, b) => order.get(a.key)! - order.get(b.key)!);

  const base = [...shareList.map((s) => s.perPerson.d), unallocated.d].reduce(lcm, 1);

  if (shareList.length === 0 && blockedList.length === 0) notes.push("কোনো ওয়ারিশ যোগ করা হয়নি।");

  return { shares: shareList, blocked: blockedList, awl, radd, umariyyah, unallocated, base, notes, errors };
}

export interface EstateInput {
  gross: number;
  funeral: number;
  debts: number;
  /** Bequest to non-heirs requested by the deceased. */
  wasiyyah: number;
}

export interface EstateResult {
  gross: number;
  funeral: number;
  debts: number;
  afterDebts: number;
  wasiyyahRequested: number;
  wasiyyahAllowed: number;
  wasiyyahCapped: boolean;
  net: number;
  insolvent: boolean;
}

/** Order of claims on an estate: funeral costs → debts → wasiyyah (max 1/3 of the rest) → heirs. */
export function computeEstate(e: EstateInput): EstateResult {
  const gross = Math.max(0, e.gross);
  const funeral = Math.min(Math.max(0, e.funeral), gross);
  const debts = Math.min(Math.max(0, e.debts), gross - funeral);
  const afterDebts = gross - funeral - debts;
  const third = afterDebts / 3;
  const requested = Math.max(0, e.wasiyyah);
  const allowed = Math.min(requested, third);
  return {
    gross,
    funeral,
    debts,
    afterDebts,
    wasiyyahRequested: requested,
    wasiyyahAllowed: allowed,
    wasiyyahCapped: requested > third,
    net: afterDebts - allowed,
    insolvent: Math.max(0, e.funeral) + Math.max(0, e.debts) > gross,
  };
}
