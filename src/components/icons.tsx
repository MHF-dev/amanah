import type { SVGProps } from "react";

/** Line icons drawn in-house so they look identical on every phone (emoji vary by device). */
type P = SVGProps<SVGSVGElement> & { size?: number };

const base = ({ size = 24, ...p }: P) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
  ...p,
});

export const HomeIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M3 10.5 12 3l9 7.5" />
    <path d="M5 9.5V20h14V9.5" />
    <path d="M10 20v-5h4v5" />
  </svg>
);

export const LedgerIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4Z" />
    <path d="M5 17a3 3 0 0 1 3-3h11" />
    <path d="M9 8h6M9 11h4" />
  </svg>
);

export const ZakatIcon = (p: P) => (
  <svg {...base(p)}>
    <ellipse cx="12" cy="6" rx="6" ry="2.5" />
    <path d="M6 6v4c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V6" />
    <path d="M6 10v4c0 1.4 2.7 2.5 6 2.5" />
    <path d="M14 20.5c1.5-.4 3-1.3 4-2.5l2-2.3a1.3 1.3 0 0 0-1.9-1.8L16 15.5" />
  </svg>
);

export const LoanIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="m2 11 4-4 3 1 3-2 3 2 3-1 4 4" />
    <path d="m6 7 0 6 5 5a1.5 1.5 0 0 0 2-2" />
    <path d="m13 16 1 1a1.5 1.5 0 0 0 2-2l-1-1" />
    <path d="m15 14 1 1a1.5 1.5 0 0 0 2-2l-4-4-2 1.5a2 2 0 0 1-2.5-3" />
    <path d="M18 7v6" />
  </svg>
);

export const ScaleIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 3v18M7 21h10M5 7h14" />
    <path d="m5 7-3 6a3 3 0 0 0 6 0L5 7ZM19 7l-3 6a3 3 0 0 0 6 0l-3-6Z" />
  </svg>
);

export const ScrollIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M7 3h11a2 2 0 0 1 2 2v1h-4" />
    <path d="M16 6v13a2 2 0 0 1-4 0v-1H4v1a2 2 0 0 0 2 2h8" />
    <path d="M7 3a2 2 0 0 0-2 2v13" />
    <path d="M8.5 8h4M8.5 11h4M8.5 14h3" />
  </svg>
);

export const GearIcon = (p: P) => (
  <svg {...base(p)}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
  </svg>
);

export const CheckIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);

export const ChevronIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="m9 6 6 6-6 6" />
  </svg>
);

export const MoonIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" />
  </svg>
);
