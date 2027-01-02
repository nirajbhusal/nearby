import assert from "node:assert/strict";
import { pageTitle, routeBucket, tabActive } from "../src/lib/route-chrome";

for (const [path, title, bucket] of [
  ["/", "Nearby", null],
  ["/nearby/", "Nearby", null],
  ["/eat", "Places to eat", "eat"],
  ["/nearby/eat/", "Places to eat", "eat"],
  ["/hangout/", "Places to hang out", "hangout"],
  ["/live?city=pokhara", "Places to live", "live"],
  ["/play", "Fun activities", "play"],
  ["/feed", "The buzz", null],
  ["/weekly", "On this week", null],
  ["/nearby/weekly/?day=fri", "On this week", null],
  ["/festivals", "Festivals", null],
  ["/best", "Top picks", null],
  ["/join", "Join in", null],
  ["/profile", "You", null],
  ["/about", "About", null],
  ["/privacy", "Privacy", null],
] as const) {
  assert.equal(pageTitle(path), title, `${path} title`);
  assert.equal(routeBucket(path), bucket, `${path} bucket`);
}

assert.equal(tabActive("/", "/"), true);
assert.equal(tabActive("/eat", "/"), false);
assert.equal(tabActive("/eat/", "/eat"), true);
assert.equal(tabActive("/eating", "/eat"), false, "a longer word is not the same section");

console.log("route chrome unit checks passed");
