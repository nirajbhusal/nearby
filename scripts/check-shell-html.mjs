/**
 * Direct-load check against the static export. Each route's HTML must carry
 * the header title and a single active tab for that route.
 */
import assert from "node:assert/strict";
import fs from "node:fs";

const cases = [
  ["out/index.html", "", "Home"],
  ["out/charge/index.html", "Charging stations", "Charging"],
  ["out/food/index.html", "Cafés &amp; food", "Food"],
  ["out/feed/index.html", "Nearby now", "Nearby"],
  ["out/best/index.html", "Best of nearby", "More"],
  ["out/join/index.html", "Join Nearby", "More"],
  ["out/jobs/index.html", "Tech jobs", "More"],
  ["out/events/index.html", "Tech events", "Events"],
  ["out/learn/index.html", "Learn AI", "More"],
  ["out/nomad/index.html", "Digital nomads", "More"],
  ["out/nomad/kathmandu/index.html", "Digital nomads", "More"],
  ["out/nomad/pokhara/index.html", "Pokhara", "More"],
  ["out/profile/index.html", "Profile", "More"],
  ["out/ev/np-ev-evnepal-8646df46/index.html", "Charging stations", "Charging"],
];

function activeLabels(html) {
  const start = html.indexOf('class="tab-bar"');
  const tab = html.slice(start, html.indexOf("</nav>", start));
  const labels = [];
  for (const match of tab.matchAll(/aria-current="page"[^>]*>[\s\S]*?<span>([^<]+)<\/span>/g)) {
    labels.push(match[1]);
  }
  return labels;
}

for (const [file, title, tab] of cases) {
  const html = fs.readFileSync(file, "utf8");
  const head = html.slice(0, html.indexOf("</head>"));
  assert.ok(head.includes("nearby-theme-choice"), `${file} theme boot is not in head`);
  assert.ok(head.includes('name="color-scheme"'), `${file} missing color-scheme`);
  assert.ok(head.includes('name="theme-color"'), `${file} missing theme-color`);
  const found = html.match(/class="mobile-title"[^>]*>([^<]*)</);
  assert.ok(found, `${file} missing mobile title`);
  assert.equal(found[1], title, `${file} title`);
  const topStart = html.indexOf('class="mobile-top');
  const top = html.slice(topStart, html.indexOf("</header>", topStart));
  assert.ok(top.includes("mobile-actions"), `${file} missing header actions`);
  assert.ok(top.includes('aria-label="Switch to light"') || top.includes('aria-label="Switch to dark"'), `${file} missing theme button`);
  assert.ok(top.includes('aria-label="Profile"'), `${file} profile is not in the header actions`);
  const labels = activeLabels(html);
  assert.deepEqual(labels, [tab], `${file} active tabs ${labels.join(",")}`);
  if (tab !== "Charging") assert.equal(html.includes('href="/nearby/charge/" aria-current="page"'), false, `${file} charge tab`);
}

const nomad = fs.readFileSync("out/nomad/index.html", "utf8");
for (const heading of ["Best areas to live", "Stays", "Coworking", "Cafés"]) {
  assert.ok(nomad.includes(heading), `nomad index missing ${heading}`);
}

const LEAK = /owner-provided|cross-link|city table|reconcil|matches the/i;
function visible(html) {
  return html.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "");
}
const pages = [
  "out/index.html",
  "out/jobs/index.html",
  "out/events/index.html",
  "out/learn/index.html",
  "out/nomad/index.html",
  "out/nomad/kathmandu/index.html",
  "out/nomad/pokhara/index.html",
  "out/charge/index.html",
  "out/food/index.html",
];
for (const file of pages) {
  const text = visible(fs.readFileSync(file, "utf8"));
  assert.equal(LEAK.test(text), false, `${file} shows a reconciliation note`);
}
const ktm = visible(fs.readFileSync("out/nomad/kathmandu/index.html", "utf8"));
const pkr = visible(fs.readFileSync("out/nomad/pokhara/index.html", "utf8"));
assert.ok(ktm.includes("$908/mo"), "Kathmandu cost");
assert.ok(ktm.includes("Nomads.com · 26 Sep 2026"), "Kathmandu source line");
assert.ok(pkr.includes("$1,030/mo"), "Pokhara cost");
assert.ok(pkr.includes("Nomads.com · 26 Sep 2026"), "Pokhara source line");
assert.equal(ktm.includes('class="eyebrow"'), false, "Kathmandu eyebrow");
const events = visible(fs.readFileSync("out/events/index.html", "utf8"));
assert.equal(events.includes("missing price"), false, "events internal helper");
assert.equal(events.includes("today's date"), false, "events internal helper");

console.log("static shell route checks passed");
