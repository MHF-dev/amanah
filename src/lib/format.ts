import type { Fraction } from "./fraction";

const money = new Intl.NumberFormat("bn-BD", { maximumFractionDigits: 0 });
const num = new Intl.NumberFormat("bn-BD", { maximumFractionDigits: 2 });

export const taka = (v: number) => `৳ ${money.format(Math.round(v))}`;
export const bnNum = (v: number) => num.format(v);

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
export const bnDigits = (s: string | number) => String(s).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);

export const fracBn = (f: Fraction) => (f.d === 1 ? bnDigits(f.n) : `${bnDigits(f.n)}/${bnDigits(f.d)}`);

export const percentBn = (f: Fraction | number) => `${num.format(Number(f) * 100)}%`;

const gDate = new Intl.DateTimeFormat("bn-BD", { day: "numeric", month: "long", year: "numeric" });

export function parseDate(iso: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const d = new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export const toIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const todayIso = () => toIso(new Date());

export function dateBn(iso: string) {
  const d = parseDate(iso);
  return d ? gDate.format(d) : "—";
}

// ── Hijri (Umm al-Qura) ──────────────────────────────────────
const hijriNumeric = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { day: "numeric", month: "numeric", year: "numeric" });
const hijriMonthBn = new Intl.DateTimeFormat("bn-BD-u-ca-islamic-umalqura", { month: "long" });

export interface HijriParts {
  y: number;
  m: number;
  d: number;
}

export function hijriParts(date: Date): HijriParts {
  const parts = hijriNumeric.formatToParts(date);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return { y: get("year"), m: get("month"), d: get("day") };
}

export function hijriBn(iso: string) {
  const d = parseDate(iso);
  if (!d) return "—";
  const { y, d: day } = hijriParts(d);
  return `${bnDigits(day)} ${hijriMonthBn.format(d)} ${bnDigits(y)} হিজরি`;
}

const cmpHijri = (a: HijriParts, b: HijriParts) => a.y - b.y || a.m - b.m || a.d - b.d;

/** Gregorian date on which `years` lunar years have passed since `startIso` (first day ≥ the Hijri anniversary). */
export function hijriAnniversary(startIso: string, years = 1): string | null {
  const start = parseDate(startIso);
  if (!start) return null;
  const h = hijriParts(start);
  const target = { y: h.y + years, m: h.m, d: h.d };
  const probe = new Date(start);
  probe.setDate(probe.getDate() + Math.floor(354.36 * years) - 5);
  for (let i = 0; i < 15; i++) {
    if (cmpHijri(hijriParts(probe), target) >= 0) return toIso(probe);
    probe.setDate(probe.getDate() + 1);
  }
  return toIso(probe);
}

/** Next hawl completion date on or after today. */
export function nextHawl(startIso: string, today = todayIso()): string | null {
  for (let y = 1; y < 200; y++) {
    const a = hijriAnniversary(startIso, y);
    if (!a) return null;
    if (a >= today) return a;
  }
  return null;
}

export function daysBetween(fromIso: string, toIsoStr: string) {
  const a = parseDate(fromIso);
  const b = parseDate(toIsoStr);
  if (!a || !b) return 0;
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
