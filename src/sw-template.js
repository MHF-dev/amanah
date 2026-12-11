/* Amanah service worker — generated at build time from src/sw-template.js */
const CACHE = "amanah-__VERSION__";
const PRECACHE = __PRECACHE__;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("amanah-") && k !== CACHE && k !== REMINDERS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// ── Reminders (schedule written by the page into this cache) ──
const REMINDERS = "amanah-reminders";
const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

async function showDueReminders() {
  const cache = await caches.open(REMINDERS);
  const list = (await (await cache.match("./__reminders.json"))?.json().catch(() => [])) ?? [];
  const shown = (await (await cache.match("./__shown.json"))?.json().catch(() => ({}))) ?? {};
  const today = todayIso();
  for (const r of list) {
    if (r.notifyFrom > today || shown[r.id]) continue;
    await self.registration.showNotification(r.title, { body: r.body, tag: r.id, icon: "./icon-192.png", badge: "./icon-192.png", data: { url: r.url } });
    shown[r.id] = today;
  }
  await cache.put("./__shown.json", new Response(JSON.stringify(shown), { headers: { "content-type": "application/json" } }));
}

self.addEventListener("periodicsync", (event) => {
  if (event.tag === "amanah-reminders") event.waitUntil(showDueReminders());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "./", self.registration.scope).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      const win = wins[0];
      if (win) return win.navigate(url).then((w) => (w || win).focus());
      return self.clients.openWindow(url);
    }),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "skipWaiting") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;

  // Pages: try the network for freshness, fall back to the cached app shell offline.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put("./", copy));
          return res;
        })
        .catch(() => caches.match("./", { ignoreSearch: true })),
    );
    return;
  }

  // Hashed assets: cache first.
  event.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});
