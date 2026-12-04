// Speichert nur die leere Offline-Seite und unveränderliche Programmdateien, niemals Seiten mit Nutzerdaten.
const CACHE = "napfnotiz-v2";
const SHELL = ["/offline", "/zxing/zxing_reader.wasm", "/icons/icon-192.png"];

async function precache() {
  const cache = await caches.open(CACHE);
  const page = await fetch("/offline", { cache: "no-store", credentials: "omit" });
  if (!page.ok) throw new Error("offline page");
  const html = await page.clone().text();
  const assets = [...new Set(html.match(/\/_next\/static\/[^"'\\\s<>)]+/g) || [])];
  await cache.addAll([...SHELL.slice(1), ...assets]);
  await cache.put("/offline", page);
}

self.addEventListener("install", (e) => e.waitUntil(precache().then(() => self.skipWaiting())));
self.addEventListener("activate", (e) =>
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));

// Nach einem Update der App passen gespeicherte Seite und Programmdateien wieder zusammen.
let lastRefresh = 0;
function refresh() {
  if (Date.now() - lastRefresh < 60 * 60 * 1000) return Promise.resolve();
  lastRefresh = Date.now();
  return precache().catch(() => {});
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  if (req.mode === "navigate") {
    if (url.pathname.startsWith("/api/")) return; // Downloads
    const net = fetch(req);
    // Bei sehr schlechtem Empfang nicht ewig warten
    const slow = new Promise((_, no) => setTimeout(() => no(new Error("timeout")), 8000));
    e.respondWith(Promise.race([net, slow]).then((r) => { e.waitUntil(refresh()); return r; }).catch(async () => (await caches.match("/offline")) || net));
    net.catch(() => {});
    return;
  }
  if (url.pathname.startsWith("/_next/static/") || SHELL.slice(1).includes(url.pathname)) {
    e.respondWith(caches.match(req).then((r) => r || fetch(req)));
  }
});
