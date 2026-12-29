/**
 * Direct-load check against the static export. Each route's HTML must carry
 * the header title and the right active tab, and nothing may link to a page
 * that was not built.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const cases = [
  ["index.html", "", "Home"],
  ["eat/index.html", "Places to eat", "Eat"],
  ["hangout/index.html", "Places to hang out", "Hang out"],
  ["live/index.html", "Places to live", "Live"],
  ["play/index.html", "Fun activities", "Play"],
  ["feed/index.html", "The buzz", null],
  ["best/index.html", "Top picks", null],
  ["join/index.html", "Join in", null],
  ["profile/index.html", "You", null],
  ["about/index.html", "About", null],
  ["happening/pokhara-street-festival-2027/index.html", "Event", null],
];

const read = (file) => fs.readFileSync(path.join("out", file), "utf8");
const visible = (html) => html.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "");

for (const [file, title, tab] of cases) {
  const html = read(file);
  const head = html.slice(0, html.indexOf("</head>"));
  assert.ok(head.includes("nearby-theme-choice"), `${file} theme boot is not in head`);
  assert.ok(head.includes('name="theme-color"'), `${file} missing theme-color`);
  assert.ok(head.includes("og.png?v=marigold-3"), `${file} missing the share image`);
  assert.ok(head.includes('name="twitter:card" content="summary_large_image"'), `${file} missing twitter card`);
  assert.ok(head.includes("/nearby/favicon.svg"), `${file} missing favicon.svg`);
  assert.ok(head.includes("apple-mobile-web-app-capable"), `${file} missing iOS PWA capable tag`);
  const found = html.match(/class="mobile-title"[^>]*>([^<]*)</);
  assert.equal(found?.[1], title, `${file} title`);
  const start = html.indexOf('class="tab-bar"');
  const tabs = html.slice(start, html.indexOf("</nav>", start));
  const active = [...tabs.matchAll(/aria-current="page"[\s\S]*?class="tab-label">([^<]+)</g)].map((match) => match[1]);
  assert.deepEqual(active, tab ? [tab] : [], `${file} active tab`);

  const text = visible(html);
  assert.equal(/charging station|tech jobs?|learn ai|digital nomad|cowork/i.test(text), false, `${file} still mentions a removed section`);
  for (const [, href] of text.matchAll(/href="\/nearby\/([^"?#]*)/g)) {
    const target = href.endsWith("/") || href === "" ? `${href}index.html` : href;
    assert.ok(fs.existsSync(path.join("out", target)), `${file} links to /${href}, which was not built`);
  }
}

// Links shared before the redesign still have a page to hop from.
for (const file of ["food/index.html", "nomad/index.html", "nomad/kathmandu/index.html", "nomad/pokhara/index.html"]) {
  assert.ok(read(file).includes("The party moved"), `${file} hop`);
}
assert.ok(read("404.html").includes("Wrong party"), "friendly 404");
assert.ok(read("happening/pokhara-street-festival-2027/index.html").includes("Pokhara Street Festival"), "the festival page is built");
assert.ok(read("happening/pokhara-street-festival-2027/index.html").includes("the original note"), "the festival page credits its source");
for (const gone of ["charge", "jobs", "learn", "events", "ev"]) {
  assert.equal(fs.existsSync(path.join("out", gone)), false, `/${gone} is still built`);
}

console.log("static shell route checks passed");
