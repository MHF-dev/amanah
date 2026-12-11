import { useRef, useState } from "react";
import { GearIcon } from "../components/icons";
import { Field, Notice, NumberInput, Page } from "../components/ui";
import { emptyData, getData, replaceAll, update, useData } from "../lib/store";
import type { Karat, NisabBasis } from "../lib/types";
import { KARAT_LABELS } from "../lib/zakat";
import { bnDigits, dateBn, hijriBn, todayIso } from "../lib/format";
import { promptInstall, usePwa } from "../lib/pwa";

export default function Settings() {
  const data = useData();
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState("");
  const pwa = usePwa();

  const setPrice = (p: { gold?: Partial<Record<Karat, number>>; silver?: number }) =>
    update((d) => ({
      ...d,
      prices: { gold: { ...d.prices.gold, ...p.gold }, silver: p.silver ?? d.prices.silver, updatedAt: todayIso() },
    }));

  const exportData = () => {
    const blob = new Blob([JSON.stringify(getData(), null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `amanah-backup-${todayIso()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importData = async (f: File) => {
    try {
      const ok = replaceAll(JSON.parse(await f.text()));
      setMsg(ok ? "ব্যাকআপ থেকে তথ্য ফিরিয়ে আনা হয়েছে ✓" : "ফাইলটি আমানাহর ব্যাকআপ নয়।");
    } catch {
      setMsg("ফাইলটি পড়া যায়নি।");
    }
  };

  return (
    <Page icon={GearIcon} tone="bg-brand-50 text-brand-700" title="সেটিংস">
      <section className="card space-y-3">
        <Field label="আপনার নাম" hint="করযে হাসানার লিখিত হিসাবে ব্যবহৃত হবে">
          <input className="input" value={data.settings.name} onChange={(e) => update((d) => ({ ...d, settings: { ...d.settings, name: e.target.value } }))} />
        </Field>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">থিম</h2>
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-ink/5 p-1 text-sm font-medium">
          {(
            [
              ["system", "ফোনের মতো"],
              ["light", "আলো"],
              ["dark", "অন্ধকার"],
            ] as const
          ).map(([v, label]) => (
            <button
              key={v}
              className={`rounded-lg py-2 ${data.settings.theme === v ? "bg-surface shadow-sm" : "text-ink/55"}`}
              onClick={() => update((d) => ({ ...d, settings: { ...d.settings, theme: v } }))}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      <section className="card space-y-3">
        <div>
          <h2 className="font-semibold">হিজরি তারিখ</h2>
          <p className="text-xs text-ink/55">
            অ্যাপ সৌদি আরবের উম্মুল কুরা ক্যালেন্ডার ব্যবহার করে। বাংলাদেশে চাঁদ দেখার কারণে তারিখ প্রায়ই এক দিন পিছিয়ে থাকে — ইসলামিক ফাউন্ডেশনের ঘোষিত তারিখের সাথে মিলিয়ে নিন।
          </p>
        </div>
        <div className="grid grid-cols-5 gap-1 rounded-xl bg-ink/5 p-1 text-sm font-medium">
          {[-2, -1, 0, 1, 2].map((n) => (
            <button
              key={n}
              className={`rounded-lg py-2 ${data.settings.hijriOffset === n ? "bg-surface shadow-sm" : "text-ink/55"}`}
              onClick={() => update((d) => ({ ...d, settings: { ...d.settings, hijriOffset: n } }))}
            >
              {n > 0 ? "+" : n < 0 ? "−" : ""}
              {bnDigits(Math.abs(n))} দিন
            </button>
          ))}
        </div>
        <div className="rounded-xl bg-brand-50 p-3 text-center font-semibold text-brand-800">আজ: {hijriBn(todayIso())}</div>
      </section>

      <section className="card space-y-3">
        <div>
          <h2 className="font-semibold">সোনা ও রূপার দাম (প্রতি ভরি)</h2>
          <p className="text-xs text-ink/55">
            বাংলাদেশ জুয়েলার্স সমিতি (বাজুস) ঘোষিত সর্বশেষ বিক্রয়মূল্য দিন।
            {data.prices.updatedAt && ` সর্বশেষ আপডেট: ${dateBn(data.prices.updatedAt)}`}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {(Object.keys(KARAT_LABELS) as Karat[]).map((k) => (
            <Field key={k} label={`সোনা — ${KARAT_LABELS[k]}`}>
              <NumberInput value={data.prices.gold[k]} onChange={(v) => setPrice({ gold: { [k]: v } })} />
            </Field>
          ))}
          <Field label="রূপা (২২ ক্যারেট)">
            <NumberInput value={data.prices.silver} onChange={(v) => setPrice({ silver: v })} />
          </Field>
        </div>
        {data.prices.updatedAt && data.prices.updatedAt < new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10) && (
          <Notice tone="warn">দাম এক মাসের বেশি পুরনো — যাকাত দেওয়ার আগে আপডেট করে নিন।</Notice>
        )}
      </section>

      <section className="card space-y-2">
        <h2 className="font-semibold">নিসাবের ভিত্তি</h2>
        {(
          [
            ["auto", "স্বয়ংক্রিয় (প্রস্তাবিত)", "শুধু সোনা থাকলে সোনার ওজন, অন্যথায় রূপার মূল্য — হানাফি মত"],
            ["silver", "সবসময় রূপা", "সাড়ে ৫২ ভরি রূপার দাম — গরিবদের জন্য বেশি উপকারী"],
            ["gold", "সবসময় সোনা", "সাড়ে ৭ ভরি সোনার দাম — কিছু সমসাময়িক আলেমের মত"],
          ] as [NisabBasis, string, string][]
        ).map(([v, label, hint]) => (
          <label key={v} className="flex items-start gap-2 rounded-xl p-2 hover:bg-ink/[.03]">
            <input
              type="radio"
              name="nisab"
              className="mt-1"
              checked={data.settings.nisabBasis === v}
              onChange={() => update((d) => ({ ...d, settings: { ...d.settings, nisabBasis: v } }))}
            />
            <span>
              <span className="font-medium">{label}</span>
              <span className="block text-xs text-ink/55">{hint}</span>
            </span>
          </label>
        ))}
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">অফলাইন ব্যবহার</h2>
        <p className="text-sm text-ink/60">
          {pwa.installed
            ? "অ্যাপটি এই ডিভাইসে ইনস্টল করা আছে। ইন্টারনেট ছাড়াই সব কাজ চলবে।"
            : pwa.offlineReady
              ? "✓ অফলাইনে চলার জন্য প্রস্তুত। একবার খোলা হলে এরপর ইন্টারনেট ছাড়াই চলবে।"
              : "প্রথমবার ইন্টারনেটসহ খুললে অ্যাপটি অফলাইনের জন্য সংরক্ষিত হয়।"}
        </p>
        {pwa.canInstall && (
          <button className="btn-primary text-sm" onClick={promptInstall}>
            ফোনে অ্যাপ হিসেবে ইনস্টল করুন
          </button>
        )}
        {!pwa.installed && !pwa.canInstall && (
          <p className="text-xs text-ink/50">
            আইফোনে: Safari-তে শেয়ার বাটন → "Add to Home Screen"। অ্যান্ড্রয়েডে: Chrome মেনু (⋮) → "Install app" বা "Add to Home screen"।
          </p>
        )}
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">ব্যাকআপ</h2>
        <p className="text-sm text-ink/60">
          সব তথ্য শুধু এই ব্রাউজারে সংরক্ষিত থাকে। ফোন বদলালে বা ব্রাউজারের ডেটা মুছলে তথ্য হারিয়ে যাবে — তাই মাঝে মাঝে ব্যাকআপ নিন।
        </p>
        <div className="flex flex-wrap gap-2">
          <button className="btn-primary text-sm" onClick={exportData}>
            ব্যাকআপ ডাউনলোড
          </button>
          <button className="btn-ghost text-sm" onClick={() => file.current?.click()}>
            ব্যাকআপ থেকে ফেরত আনুন
          </button>
          <input
            ref={file}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f && window.confirm("বর্তমান সব তথ্য ব্যাকআপের তথ্য দিয়ে প্রতিস্থাপিত হবে। চালিয়ে যাবেন?")) importData(f);
              e.target.value = "";
            }}
          />
          <button
            className="btn-danger text-sm"
            onClick={() => {
              if (window.confirm("সব তথ্য মুছে ফেলবেন? আগে ব্যাকআপ নিয়ে রাখুন।")) {
                replaceAll(emptyData());
                setMsg("সব তথ্য মুছে ফেলা হয়েছে।");
              }
            }}
          >
            সব মুছুন
          </button>
        </div>
        {msg && <Notice>{msg}</Notice>}
      </section>

      <section className="card space-y-2 text-sm text-ink/65">
        <h2 className="font-semibold text-ink">এই অ্যাপ সম্পর্কে</h2>
        <p>
          আমানাহ যাকাত, করযে হাসানা ও ফারায়েজের হিসাব একটি খাতা থেকে করে। হিসাবগুলো হানাফি মাযহাবের প্রচলিত মত অনুযায়ী।
        </p>
        <p>
          এটি হিসাবের সহায়ক টুল, ফতোয়া নয়। জটিল বা বিতর্কিত মাসআলায়, বিশেষ করে উত্তরাধিকার বণ্টনের আগে, একজন বিজ্ঞ মুফতির পরামর্শ নিন।
        </p>
      </section>
    </Page>
  );
}
