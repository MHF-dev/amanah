import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/hind-siliguri/400.css";
import "@fontsource/hind-siliguri/500.css";
import "@fontsource/hind-siliguri/600.css";
import "@fontsource/hind-siliguri/700.css";
import App from "./App";
import { registerServiceWorker } from "./lib/pwa";
import { getData, subscribe } from "./lib/store";
import { applyTheme } from "./lib/theme";
import { syncReminders } from "./lib/reminders";
import "./index.css";

applyTheme(getData().settings.theme);
subscribe(() => applyTheme(getData().settings.theme));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

registerServiceWorker();

// Reminders: on start, whenever the app comes back to the foreground, and after data changes.
const runReminders = () => void syncReminders(getData()).catch(() => {});
navigator.serviceWorker?.ready.then(runReminders);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") runReminders();
});
let reminderTimer: ReturnType<typeof setTimeout> | undefined;
subscribe(() => {
  clearTimeout(reminderTimer);
  reminderTimer = setTimeout(runReminders, 1500);
});
