import type { Theme } from "./types";

const media = window.matchMedia?.("(prefers-color-scheme: dark)");
let current: Theme = "system";

function paint() {
  const dark = current === "dark" || (current === "system" && !!media?.matches);
  document.documentElement.classList.toggle("dark", dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0f1512" : "#0f5132");
}

export function applyTheme(theme: Theme) {
  current = theme ?? "system";
  paint();
}

media?.addEventListener?.("change", paint);
