import { useState } from "react";

/**
 * Two small chart forms, one hue (--color-chart, validated for light and dark surfaces):
 *  - BarList: ranked horizontal bars for part-to-whole (largest first), each row labelled
 *    with its name, amount and share, so the list doubles as its own table.
 *  - ColumnChart: magnitude over time, one series, per-column hover/focus tooltip and a
 *    table view.
 */

export interface Datum {
  label: string;
  value: number;
  /** Formatted value for labels/tooltips. */
  display: string;
}

export function BarList({ data, share }: { data: Datum[]; share?: (v: number) => string }) {
  const max = Math.max(...data.map((d) => d.value), 0);
  if (max <= 0) return null;
  return (
    <ul className="space-y-2.5" aria-label="সম্পদের ভাগ">
      {data.map((d) => (
        <li key={d.label}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate">{d.label}</span>
            <span className="shrink-0 font-semibold tabular-nums">
              {d.display}
              {share && <span className="ml-1.5 text-xs font-normal text-ink/50">{share(d.value)}</span>}
            </span>
          </div>
          <div className="mt-1 h-2.5 w-full">
            <div
              className="h-full rounded-r-[4px] bg-chart"
              style={{ width: `${Math.max((d.value / max) * 100, 1.5)}%` }}
              role="img"
              aria-label={`${d.label}: ${d.display}`}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

const niceMax = (v: number) => {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= v)!;
};

export function ColumnChart({ data, format, caption }: { data: Datum[]; format: (v: number) => string; caption: string }) {
  const [active, setActive] = useState<number | null>(null);
  const top = niceMax(Math.max(...data.map((d) => d.value), 0));
  const last = data.length - 1;

  return (
    <figure className="space-y-2">
      <div className="relative">
        {/* recessive gridlines: top and baseline */}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center gap-2 text-[11px] text-ink/45">
          <span className="w-full border-t border-dashed border-ink/10" />
          <span className="shrink-0">{format(top)}</span>
        </div>
        <div className="flex h-40 items-end gap-2 border-b border-ink/20 pt-4 pr-14" onMouseLeave={() => setActive(null)}>
          {data.map((d, i) => (
            <button
              key={d.label}
              type="button"
              className="group relative flex h-full flex-1 items-end justify-center focus:outline-none"
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              aria-label={`${d.label}: ${d.display}`}
            >
              <span
                className={`block w-full max-w-6 rounded-t-[4px] bg-chart transition-opacity ${active !== null && active !== i ? "opacity-40" : ""}`}
                style={{ height: `${(d.value / top) * 100}%`, minHeight: d.value > 0 ? 2 : 0 }}
              />
              {(active === i || (active === null && i === last)) && (
                <span
                  className={`absolute bottom-full z-10 mb-1 whitespace-nowrap rounded-lg px-2 py-1 text-xs font-semibold ${
                    active === i ? "bg-ink text-surface shadow" : "text-ink"
                  }`}
                  style={{ bottom: `calc(${(d.value / top) * 100}% + 4px)` }}
                >
                  {d.display}
                </span>
              )}
            </button>
          ))}
        </div>
        <div className="flex gap-2 pr-14 pt-1 text-[11px] text-ink/55">
          {data.map((d) => (
            <span key={d.label} className="flex-1 truncate text-center">
              {d.label}
            </span>
          ))}
        </div>
      </div>
      <figcaption className="sr-only">{caption}</figcaption>
      <details className="text-sm text-ink/60">
        <summary className="cursor-pointer text-xs">টেবিল আকারে দেখুন</summary>
        <table className="mt-2 w-full text-sm">
          <tbody>
            {data.map((d) => (
              <tr key={d.label} className="border-b border-ink/5">
                <td className="py-1">{d.label}</td>
                <td className="py-1 text-right tabular-nums">{d.display}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
