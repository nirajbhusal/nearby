import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const outDir = fileURLToPath(new URL("../out/", import.meta.url));

function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, acc);
    else acc.push(path);
  }
  return acc;
}

const shell = [
  "index.html",
  "eat/index.html",
  "hangout/index.html",
  "live/index.html",
  "play/index.html",
  "feed/index.html",
  "weekly/index.html",
  "festivals/index.html",
  "best/index.html",
  "join/index.html",
  "profile/index.html",
  "about/index.html",
  "manifest.webmanifest",
  "manifest-light.webmanifest",
  "icon.svg",
  "favicon.svg",
  "favicon.ico",
  "favicon-16.png",
  "favicon-32.png",
  "favicon-48.png",
  "og.png",
  "og-dark.png",
  "share.png",
  "apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-192.png",
  "icons/icon-maskable-512.png",
  "icons/icon-512-maskable.png",
];

// The Supabase library is used only when shared accounts are on. Without them,
// it is left out of the files a phone downloads ahead of time.
const backendOn = Boolean((process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim() && (process.env.NEXT_PUBLIC_SUPABASE_KEY ?? "").trim());

function isBackendLibrary(file) {
  return file.endsWith(".js") && readFileSync(file, "utf8").includes("GoTrueClient");
}

const urls = new Set(shell.map((file) => `/nearby/${file}`));
for (const file of walk(join(outDir, "_next/static"))) {
  if (!backendOn && isBackendLibrary(file)) continue;
  const rel = file.slice(outDir.length).replaceAll("\\", "/");
  urls.add(`/nearby/${rel}`);
}

const version = createHash("sha1").update([...urls].sort().join("\n")).digest("hex").slice(0, 10);

const body = `const CACHE = "nearby-shell-${version}";
const PRECACHE = ${JSON.stringify([...urls], null, 2)};

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

function isFlight(request, url) {
  if (url.pathname.indexOf("/_next/static/") !== -1) return false;
  if (url.searchParams.has("_rsc")) return true;
  if (request.headers.get("RSC") === "1") return true;
  return url.pathname.endsWith(".txt");
}

function flightUrl(url) {
  var next = new URL(url.href);
  if (!next.pathname.endsWith(".txt")) {
    next.pathname = next.pathname.endsWith("/") ? next.pathname + "index.txt" : next.pathname + ".txt";
  }
  return next;
}

function put(request, response) {
  if (!response || !response.ok) return;
  const copy = response.clone();
  caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
}

async function networkFirst(request, fallbacks) {
  try {
    const response = await fetch(request);
    put(request, response);
    return response;
  } catch (error) {
    const cached = await caches.match(request);
    if (cached) return cached;
    for (const path of fallbacks) {
      const hit = await caches.match(path);
      if (hit) return hit;
    }
    throw error;
  }
}

async function staleWhileRevalidate(request) {
  const cached = await caches.match(request);
  const fetching = fetch(request).then((response) => {
    put(request, response);
    return response;
  }).catch(() => cached);
  return cached || fetching;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith("/nearby/")) return;

  if (request.mode === "navigate") {
    const indexPath = url.pathname.endsWith("/") ? url.pathname + "index.html" : url.pathname;
    event.respondWith(networkFirst(request, [indexPath, "/nearby/index.html"]));
    return;
  }

  if (url.pathname.indexOf("/_next/static/") !== -1) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          put(request, response);
          return response;
        });
      })
    );
    return;
  }

  if (isFlight(request, url)) {
    const target = flightUrl(url);
    event.respondWith(fetch(new Request(target, request)));
    return;
  }

  event.respondWith(staleWhileRevalidate(request));
});
`;

writeFileSync(join(outDir, "sw.js"), body);
console.log(`service worker ${version} precaches ${urls.size} urls`);
