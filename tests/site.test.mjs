// The page of all kits: tools/site.mjs.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { address, kits, known } from "../tools/pages/parts.mjs";
import { changed } from "../tools/pages/take.mjs";
import { page, pictures } from "../tools/site.mjs";

const root = new URL("..", import.meta.url);
const read = (name) => readFileSync(new URL(name, root), "utf8");
const links = [...page.matchAll(/href="([^"]+)"/g)].map((it) => it[1]);

test("the shared pages are as they were taken", () => assert.deepEqual(changed(), []));

test("every lab of every kit is in the list once", () => {
  const list = page.slice(page.indexOf('<details class="every"'), page.indexOf("</details>"));
  const its = [...list.matchAll(/<a href="([^"]+)"/g)].map((it) => it[1]).sort();
  const all = kits.flatMap((kit) => known(kit.name).map((name) => address(kit.name, name).replace("https://tonyxtyan.github.io", ""))).sort();
  assert.deepEqual(its, all);
  assert.equal(new Set(its).size, its.length);
  assert.ok(page.includes(`All ${all.length} labs by name`));
});

test("a kit whose labs are still to come leads to its code, and no filter leads to nothing", () => {
  for (const kit of kits.filter(({ name }) => !known(name).length)) {
    const row = page.slice(page.indexOf(`<section class="kit" data-kit="${kit.name}"`)).split("</section>")[0];
    assert.match(row, /Labs are on the way/, kit.name);
    assert.ok(row.includes(kit.code) && !row.includes(`href="${new URL(kit.site).pathname}`), kit.name);
    assert.doesNotMatch(page, new RegExp(`name="kit" value="${kit.name}"`));
  }
  assert.doesNotMatch(page, /<small>0<\/small>/);
});

test("links stay on this site, or go to Tony's repositories, but for the typeface of the headings", () => {
  for (const to of links.filter((it) => !it.startsWith("https://fonts.googleapis.com/"))) assert.match(to, /^(\/|#|data:,$|https:\/\/tonyxtyan\.github\.io\/PhysicsKits\/$|https:\/\/github\.com\/TonyXTYan\/)/);
});

test("every kit here as a submodule is on the page, and every kit on the page is here", () => {
  const here = [...read(".gitmodules").matchAll(/^\[submodule "(.+)"\]$/gm)].map((it) => it[1]).sort();
  assert.deepEqual(kits.map(({ name }) => name).sort(), here);
});

test("every picture has a clip of the same name over it, which waits for the page's own script", () => {
  const stills = pictures.filter((it) => it.endsWith(".webp"));
  assert.deepEqual(pictures.filter((it) => it.endsWith(".mp4")).sort(), stills.map((it) => it.replace(".webp", ".mp4")).sort());
  for (const [clip] of page.matchAll(/<video[^>]*>/g)) assert.match(clip, / muted loop playsinline preload="none" tabindex="-1" aria-hidden="true">$/);
  assert.match(page, /<button class="motion" type="button" hidden>/);
});

test("the pinned commit of assets-only has every picture and clip, and none there is left over", (t) => {
  let there;
  try {
    there = execFileSync("git", ["ls-tree", "--name-only", read("assets-only.lock").trim(), "pictures/"], { cwd: root, stdio: ["ignore", "pipe", "ignore"] }).toString().split("\n").filter(Boolean);
  } catch {
    return t.skip("the pinned commit is not fetched: node tools/site.mjs OUT fetches it");
  }
  assert.deepEqual([...pictures].sort(), there.sort());
});
