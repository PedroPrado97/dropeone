// Drope One: recebe os lembretes e mostra a notificação no celular.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: "Drope One", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "Drope One", {
    body: d.body || "",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    tag: d.tag,
    renotify: !!d.tag,
    data: { url: d.url || "/", tok: d.tok, api: d.api },
    // Meus Pets: botões direto na notificação (Android/computador; no iPhone o toque só abre o site).
    actions: d.actions ? [{ action: "done", title: "✓ Concluído" }, { action: "snooze", title: "Adiar 15 min" }] : [],
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const dt = e.notification.data || {};
  if ((e.action === "done" || e.action === "snooze") && dt.tok && dt.api) {
    e.waitUntil(fetch(dt.api, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "pet-act", tok: dt.tok, act: e.action }) }).catch(() => {}));
    return;
  }
  const url = new URL((e.notification.data && e.notification.data.url) || "/", self.location.origin).href;
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) {
      if (new URL(c.url).origin === self.location.origin) { await c.focus(); if ("navigate" in c) await c.navigate(url); return; }
    }
    await self.clients.openWindow(url);
  })());
});
