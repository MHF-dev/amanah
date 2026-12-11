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
export const HIJRI_MONTHS_BN = [
  "মুহাররম",
  "সফর",
  "রবিউল আউয়াল",
  "রবিউস সানি",
  "জমাদিউল আউয়াল",
  "জমাদিউস সানি",
  "রজব",
  "শাবান",
  "রমযান",
  "শাওয়াল",
  "যিলকদ",
  "যিলহজ",
];

export interface HijriParts {
  y: number;
  m: number;
  d: number;
}

// Month names come from our own list: some phones' browsers (e.g. Chrome on Android) ship
// without Bengali Hijri month names and silently print Gregorian ones ("জুলাই").
const hijriNumeric = (() => {
  try {
    const f = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { day: "numeric", month: "numeric", year: "numeric", timeZone: "UTC" });
    return f.resolvedOptions().calendar === "islamic-umalqura" ? f : null;
  } catch {
    return null;
  }
})();

/** Tabular (arithmetic) Islamic calendar — fallback when the browser has no Umm al-Qura data. */
export function tabularHijri(date: Date): HijriParts {
  const jd = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000 + 2440587.5) + 0.5;
  const toJd = (y: number, m: number, d: number) => d + Math.ceil(29.5 * (m - 1)) + (y - 1) * 354 + Math.floor((3 + 11 * y) / 30) + 1948439.5 - 1;
  const y = Math.floor((30 * (jd - 1948439.5) + 10646) / 10631);
  const m = Math.min(12, Math.ceil((jd - (29 + toJd(y, 1, 1))) / 29.5) + 1);
  const d = jd - toJd(y, m, 1) + 1;
  return { y, m, d };
}

/** Days to shift the Hijri date, e.g. −1 to follow Bangladesh's local moon sighting. */
let hijriOffset = 0;
export const setHijriOffset = (n: number) => {
  hijriOffset = Number.isInteger(n) ? Math.max(-2, Math.min(2, n)) : 0;
};

export function hijriParts(date: Date): HijriParts {
  const shifted = new Date(date.getFullYear(), date.getMonth(), date.getDate() + hijriOffset, 12);
  if (hijriNumeric) {
    const parts = hijriNumeric.formatToParts(Date.UTC(shifted.getFullYear(), shifted.getMonth(), shifted.getDate(), 12));
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
    const r = { y: get("year"), m: get("month"), d: get("day") };
    if (r.y > 1300 && r.y < 1700 && r.m >= 1 && r.m <= 12 && r.d >= 1 && r.d <= 30) return r;
  }
  return tabularHijri(shifted);
}

export function hijriBn(iso: string) {
  const d = parseDate(iso);
  if (!d) return "—";
  const { y, m, d: day } = hijriParts(d);
  return `${bnDigits(day)} ${HIJRI_MONTHS_BN[m - 1]} ${bnDigits(y)} হিজরি`;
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
