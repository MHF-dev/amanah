/**
 * Reminders without a server:
 *  - When the app is opened, due reminders are shown as notifications (once each).
 *  - The schedule is also written to the Cache API so the service worker can show them from a
 *    periodic background sync (Chrome/Android, installed app) even if the app isn't opened.
 *  - An .ics calendar file gives reliable alarms on every phone, no permissions needed.
 */
import type { AppData } from "./types";
import { computeZakat, loanOutstanding } from "./zakat";
import { dateBn, hijriAnniversary, hijriBn, nextHawl, parseDate, taka, toIso, todayIso } from "./format";

export interface Reminder {
  id: string;
  /** First day (ISO) on which the reminder should be shown. */
  notifyFrom: string;
  title: string;
  body: string;
  url: string;
}

const addDays = (iso: string, n: number) => {
  const d = parseDate(iso)!;
  d.setDate(d.getDate() + n);
  return toIso(d);
};

export function buildReminders(data: Pick<AppData, "settings" | "loans" | "assets" | "liabilities" | "prices">, today = todayIso()): Reminder[] {
  const out: Reminder[] = [];
  const { hawlStart, reminderDays, nisabBasis } = data.settings;
  if (hawlStart && reminderDays > 0) {
    const due = nextHawl(hawlStart, today);
    if (due) {
      const z = computeZakat(data, nisabBasis);
      out.push({
        id: `hawl-${due}`,
        notifyFrom: addDays(due, -reminderDays),
        title: "যাকাতের সময় ঘনিয়ে এসেছে",
        body: `${dateBn(due)} (${hijriBn(due)}) আপনার যাকাতবর্ষ পূর্ণ হবে।${z.zakatDue > 0 ? ` আনুমানিক যাকাত ${taka(z.zakatDue)}।` : ""}`,
        url: "#/zakat",
      });
    }
  }
  for (const l of data.loans) {
    if (!l.dueDate || l.forgiven || loanOutstanding(l) <= 0) continue;
    out.push({
      id: `loan-${l.id}-${l.dueDate}`,
      notifyFrom: addDays(l.dueDate, -3),
      title: l.direction === "given" ? "পাওনা ফেরতের তারিখ" : "ধার শোধের তারিখ",
      body:
        l.direction === "given"
          ? `${l.person}-এর কাছে ${taka(loanOutstanding(l))} পাওনা — ফেরতের তারিখ ${dateBn(l.dueDate)}।`
          : `${l.person}-কে ${taka(loanOutstanding(l))} ফেরত দেওয়ার তারিখ ${dateBn(l.dueDate)}।`,
      url: "#/loans",
    });
  }
  return out;
}

export const dueNow = (rs: Reminder[], today = todayIso()) => rs.filter((r) => r.notifyFrom <= today);

// ── Calendar file ────────────────────────────────────────────
const icsDate = (iso: string) => iso.replace(/-/g, "");
const icsEscape = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, "\\n");

/** Calendar with the next `years` hawl dates as all-day events, each with alarms. */
export function hawlIcs(hawlStart: string, reminderDays: number, today = todayIso(), years = 5): string | null {
  const first = nextHawl(hawlStart, today);
  if (!first) return null;
  const dates: string[] = [];
  for (let y = 1; dates.length < years && y < 300; y++) {
    const a = hijriAnniversary(hawlStart, y);
    if (a && a >= first) dates.push(a);
  }
  const stamp = `${icsDate(today)}T000000Z`;
  const alarms = [...new Set([Math.max(1, reminderDays || 7), 1])];
  const events = dates.map((d) =>
    [
      "BEGIN:VEVENT",
      `UID:amanah-hawl-${d}@amanah.app`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${icsDate(d)}`,
      `DTEND;VALUE=DATE:${icsDate(addDays(d, 1))}`,
      `SUMMARY:${icsEscape("যাকাত আদায়ের দিন (হাওল পূর্ণ)")}`,
      `DESCRIPTION:${icsEscape(`${hijriBn(d)} — আমানাহ অ্যাপে যাকাতের হিসাব দেখে নিন।`)}`,
      ...alarms.flatMap((n) => [
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        `DESCRIPTION:${icsEscape(`${n} দিন পর যাকাতের দিন`)}`,
        `TRIGGER:-P${n}D`,
        "END:VALARM",
      ]),
      "END:VEVENT",
    ].join("\r\n"),
  );
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Amanah//Zakat//BN", "CALSCALE:GREGORIAN", ...events, "END:VCALENDAR", ""].join("\r\n");
}

// ── Browser side (notifications, background sync) ───────────
export const REMINDER_CACHE = "amanah-reminders";
export const REMINDER_URL = "./__reminders.json";
const SHOWN_URL = "./__shown.json";

export const notificationsSupported = () => "Notification" in window && "serviceWorker" in navigator;

export async function requestNotifications(): Promise<NotificationPermission> {
  if (!notificationsSupported()) return "denied";
  if (Notification.permission !== "default") return Notification.permission;
  return Notification.requestPermission();
}

/** Show due reminders once each, and hand the schedule to the service worker. */
export async function syncReminders(data: AppData) {
  if (!notificationsSupported()) return;
  const all = buildReminders(data);
  try {
    const cache = await caches.open(REMINDER_CACHE);
    await cache.put(REMINDER_URL, new Response(JSON.stringify(all), { headers: { "content-type": "application/json" } }));
  } catch {
    /* Cache API unavailable */
  }
  if (Notification.permission !== "granted") return;
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) return;

  // The "already shown" list lives in the Cache API so the page and the service worker share it.
  const cache = await caches.open(REMINDER_CACHE);
  const shown: Record<string, string> = (await (await cache.match(SHOWN_URL))?.json().catch(() => ({}))) ?? {};
  for (const r of dueNow(all)) {
    if (shown[r.id]) continue;
    await reg.showNotification(r.title, { body: r.body, tag: r.id, icon: "./icon-192.png", badge: "./icon-192.png", data: { url: r.url } });
    shown[r.id] = todayIso();
  }
  await cache.put(SHOWN_URL, new Response(JSON.stringify(shown), { headers: { "content-type": "application/json" } }));

  // Background checks where supported (installed app on Chrome/Android).
  const ps = (reg as ServiceWorkerRegistration & { periodicSync?: { register: (tag: string, o: { minInterval: number }) => Promise<void> } }).periodicSync;
  if (ps) {
    try {
      await ps.register("amanah-reminders", { minInterval: 12 * 60 * 60 * 1000 });
    } catch {
      /* not permitted (app not installed) */
    }
  }
}

export function downloadFile(name: string, text: string, type: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
