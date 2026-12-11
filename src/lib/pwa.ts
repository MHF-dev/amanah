import { useSyncExternalStore } from "react";

/** Offline/install state shared with the UI. */
interface PwaState {
  offlineReady: boolean;
  updateReady: boolean;
  online: boolean;
  canInstall: boolean;
  installed: boolean;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let state: PwaState = {
  offlineReady: false,
  updateReady: false,
  online: navigator.onLine,
  canInstall: false,
  installed: window.matchMedia?.("(display-mode: standalone)").matches ?? false,
};
let waiting: ServiceWorker | null = null;
let installEvent: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const set = (p: Partial<PwaState>) => {
  state = { ...state, ...p };
  listeners.forEach((l) => l());
};

export const usePwa = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );

export function registerServiceWorker() {
  window.addEventListener("online", () => set({ online: true }));
  window.addEventListener("offline", () => set({ online: false }));
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    installEvent = e as BeforeInstallPromptEvent;
    set({ canInstall: true });
  });
  window.addEventListener("appinstalled", () => set({ installed: true, canInstall: false }));

  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  // Inside an embedded preview (iframe) a service worker would cache stale builds.
  if (window.self !== window.top) return;

  window.addEventListener("load", async () => {
    try {
      const reg = await navigator.serviceWorker.register("./sw.js");
      const track = (sw: ServiceWorker | null) => {
        if (!sw) return;
        const check = () => {
          if (sw.state !== "installed") return;
          if (navigator.serviceWorker.controller) {
            waiting = sw;
            set({ updateReady: true });
          } else set({ offlineReady: true });
        };
        sw.addEventListener("statechange", check);
        check();
      };
      if (reg.waiting && navigator.serviceWorker.controller) {
        waiting = reg.waiting;
        set({ updateReady: true });
      }
      track(reg.installing);
      reg.addEventListener("updatefound", () => track(reg.installing));
      if (reg.active && !reg.installing) set({ offlineReady: true });

      let reloading = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (reloading || !waiting) return;
        reloading = true;
        window.location.reload();
      });
    } catch {
      /* offline support unavailable (e.g. private mode) */
    }
  });
}

export function applyUpdate() {
  waiting?.postMessage("skipWaiting");
}

export async function promptInstall() {
  if (!installEvent) return;
  await installEvent.prompt();
  const { outcome } = await installEvent.userChoice;
  installEvent = null;
  set({ canInstall: false, installed: outcome === "accepted" || state.installed });
}
