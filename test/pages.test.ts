import assert from "node:assert/strict";
import { test } from "node:test";
import { render } from "../src/build.ts";
import { pages, read, readReviewed } from "../src/pages.ts";

const context = { checkedAt: new Date("2026-12-24T08:00:00Z"), sample: false };
const suspect = { name: "suspect-sdk", verdict: "looks similar", reasons: ["one letter is missing"] };
const malware = { name: "bad-sdk", verdict: "known malicious", reasons: ["listed as malware by OSV: MAL-1"] };

test("a suspect is counted but not named before a person looked at it", () => {
  const site = render(JSON.stringify([suspect, malware]), context);
  assert.match(site.get("index.html")!, /1 more name is waiting for a person/);
  assert.match(site.get("index.html")!, /bad-sdk/);
  for (const page of site.values()) assert.doesNotMatch(page, /suspect-sdk/);
});

test("a reviewed name is shown, and not as an accusation", () => {
  const [index] = pages(read([suspect]), readReviewed({ names: ["suspect-sdk"] }));
  assert.match(index!.body.text, /suspect-sdk/);
  assert.match(index!.body.text, /It is not an accusation/);
  assert.doesNotMatch(index!.body.text, /waiting for a person/);
});

test("a reviewed name that is not in the results warns but does not stop the build", (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  const built = pages(read([suspect]), readReviewed({ names: ["suspect-skd"] }));
  assert.equal(built.length, 3);
  assert.equal(warn.mock.callCount(), 1);
  assert.match(String(warn.mock.calls[0]!.arguments[0]), /"suspect-skd"/);
});

test("two equal reviewed entries warn", (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  const built = pages(read([suspect]), readReviewed({ names: ["suspect-sdk", "suspect-sdk"] }));
  assert.equal(built.length, 3);
  assert.equal(warn.mock.callCount(), 1);
  assert.match(String(warn.mock.calls[0]!.arguments[0]), /"suspect-sdk" more than once/);
});

test("nothing helps to install a package that was found", () => {
  const index = render(JSON.stringify([malware]), context).get("index.html")!;
  assert.doesNotMatch(index, /npmjs\.com|npm install|npm i /);
});

test("a scan that failed in part says so", () => {
  const failed = { name: "x", verdict: "unknown", reasons: [] };
  assert.match(render(JSON.stringify([failed]), context).get("index.html")!, /1 name could not be checked/);
});
