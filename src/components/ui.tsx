import { useEffect, useState, type ComponentType, type ReactNode } from "react";

export function Page({
  title,
  subtitle,
  action,
  icon: Icon,
  tone = "bg-brand-50 text-brand-700",
  printHeader = true,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  icon?: ComponentType<{ size?: number }>;
  tone?: string;
  printHeader?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 pt-5 pb-28">
      <header className={`flex items-start justify-between gap-3 ${printHeader ? "" : "no-print"}`}>
        {Icon && (
          <span className={`no-print mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tone}`}>
            <Icon size={24} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold text-brand-800">{title}</h1>
          {subtitle && <p className="text-sm text-ink/60">{subtitle}</p>}
        </div>
        {action && <div className="no-print shrink-0">{action}</div>}
      </header>
      {children}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink/50">{hint}</span>}
    </label>
  );
}

/** Number input that keeps the raw text while typing; accepts Bengali digits. */
export function NumberInput({ value, onChange, placeholder, step }: { value: number; onChange: (v: number) => void; placeholder?: string; step?: string }) {
  const [text, setText] = useState(value ? String(value) : "");
  useEffect(() => {
    const parsed = parseNum(text);
    if (parsed !== value) setText(value ? String(value) : "");
  }, [value]);
  return (
    <input
      className="input"
      inputMode="decimal"
      step={step}
      placeholder={placeholder ?? "০"}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        onChange(parseNum(e.target.value));
      }}
    />
  );
}

export function parseNum(s: string): number {
  const ascii = s.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).replace(/[,\s]/g, "");
  const n = Number(ascii);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export function Modal({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-surface p-5 sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-brand-800">{title}</h2>
          <button className="rounded-full p-2 text-ink/50 hover:bg-ink/5" onClick={onClose} aria-label="বন্ধ করুন">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Stat({ label, value, tone = "default" }: { label: string; value: ReactNode; tone?: "default" | "brand" | "warn" }) {
  const tones = { default: "bg-surface", brand: "bg-brand-700 text-white", warn: "bg-amber-50 text-amber-900" };
  return (
    <div className={`rounded-2xl p-4 shadow-sm ring-1 ring-ink/5 ${tones[tone]}`}>
      <div className={`text-xs ${tone === "brand" ? "text-white/70" : "text-ink/55"}`}>{label}</div>
      <div className="mt-1 text-xl font-bold">{value}</div>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-ink/15 p-6 text-center text-sm text-ink/50">{children}</div>;
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warn"; children: ReactNode }) {
  const cls = tone === "warn" ? "bg-amber-50 text-amber-900 ring-amber-200" : "bg-brand-50 text-brand-800 ring-brand-100";
  return <div className={`rounded-xl p-3 text-sm ring-1 ${cls}`}>{children}</div>;
}

export function confirmDelete(what: string) {
  return window.confirm(`${what} মুছে ফেলবেন? এটা আর ফেরত আনা যাবে না।`);
}
