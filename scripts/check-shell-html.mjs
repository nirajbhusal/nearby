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
  ["feed/index.html", "The buzz", "Buzz"],
  ["weekly/index.html", "On this week", null],
  ["festivals/index.html", "Festivals", null],
  ["best/index.html", "Top picks", null],
  ["join/index.html", "Join in", null],
  ["profile/index.html", "You", null],
  ["about/index.html", "About", null],
  ["privacy/index.html", "Privacy", null],
  ["happening/pokhara-street-festival-2027/index.html", "Event", null],
  ["happening/thaiba-fest-2027/index.html", "Event", null],
  ["happening/ilam-literature-festival-2027/index.html", "Event", null],
];

const read = (file) => fs.readFileSync(path.join("out", file), "utf8");
const visible = (html) => html.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "");

for (const [file, title, tab] of cases) {
  const html = read(file);
  const head = html.slice(0, html.indexOf("</head>"));
  assert.ok(head.includes("nearby-theme-choice"), `${file} theme boot is not in head`);
  assert.ok(head.includes("2027-01-07"), `${file} New Year boot is not in head`);
  assert.ok(head.includes('return"light"'), `${file} theme boot does not default to light`);
  assert.ok(html.includes('data-theme="light"'), `${file} does not start in light mode`);
  assert.ok(head.includes('name="theme-color"'), `${file} missing theme-color`);
  assert.ok(head.includes('content="#f5efe6"'), `${file} theme colour is not the light chrome`);
  assert.ok(head.includes('name="twitter:card" content="summary_large_image"'), `${file} missing twitter card`);
  assert.ok(head.includes("/nearby/favicon.svg"), `${file} missing favicon.svg`);
  assert.equal(head.includes("icons/icon-192.png"), false, `${file} still declares the app icon as a favicon`);
  assert.ok(head.includes("apple-mobile-web-app-capable"), `${file} missing iOS PWA capable tag`);
  const found = html.match(/class="mobile-title"[^>]*>([^<]*)</);
  assert.equal(found?.[1], title, `${file} title`);
  const start = html.indexOf('class="tab-bar"');
  const tabs = html.slice(start, html.indexOf("</nav>", start));
  const labels = [...tabs.matchAll(/class="tab-label">([^<]+)</g)].map((match) => match[1]);
  assert.deepEqual(labels, ["Home", "Eat", "Hang out", "Live", "Play", "Buzz"], `${file} tab labels`);
  const active = [...tabs.matchAll(/aria-current="page"[\s\S]*?class="tab-label">([^<]+)</g)].map((match) => match[1]);
  assert.deepEqual(active, tab ? [tab] : [], `${file} active tab`);
  assert.equal(/class="icon-btn"[^>]*aria-label="The buzz"/.test(html), false, `${file} still has the header buzz icon`);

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
assert.ok(read("happening/thaiba-fest-2027/index.html").includes("Thaiba Fest"), "a new event page is built");
assert.ok(read("happening/ilam-literature-festival-2027/index.html").includes("the original note"), "new event pages credit their source");
for (const gone of ["charge", "jobs", "learn", "events", "ev"]) {
  assert.equal(fs.existsSync(path.join("out", gone)), false, `/${gone} is still built`);
}

const shareFor = {
  "index.html": "share.png",
  "eat/index.html": "share-eat.png",
  "hangout/index.html": "share-hangout.png",
  "live/index.html": "share-live.png",
  "play/index.html": "share-play.png",
  "happening/pokhara-street-festival-2027/index.html": "share/pokhara-street-festival-2027.png",
  "happening/thaiba-fest-2027/index.html": "share/thaiba-fest-2027.png",
  "happening/ilam-literature-festival-2027/index.html": "share/ilam-literature-festival-2027.png",
};

for (const file of fs.readdirSync("out", { recursive: true })) {
  if (!String(file).endsWith(".html")) continue;
  const html = read(String(file));
  const head = html.slice(0, html.indexOf("</head>"));
  const image = head.match(/property="og:image" content="(https:\/\/nirajbhusal\.github\.io\/nearby\/[^"]+)"/);
  const twitter = head.match(/name="twitter:image" content="(https:\/\/nirajbhusal\.github\.io\/nearby\/[^"]+)"/);
  assert.ok(image, `${file} missing absolute og:image`);
  assert.ok(twitter, `${file} missing absolute twitter:image`);
  const expected = shareFor[String(file)];
  if (expected) {
    assert.ok(image[1].includes(`/${expected}?v=marigold-5`), `${file} share image`);
    assert.equal(twitter[1], image[1], `${file} twitter image`);
    assert.ok(fs.existsSync(path.join("out", expected)), `${file} share file missing`);
  }
}

assert.ok(fs.existsSync("out/og.png"), "old share URL still serves an image");
assert.ok(read("index.html").includes("share.png?v=marigold-5"), "home uses the new share image");

console.log("static shell route checks passed");
