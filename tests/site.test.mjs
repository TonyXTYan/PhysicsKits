// The page of all kits: tools/kits.mjs, which fetches what it is made of, and tools/site.mjs, which writes it. The kits here are small ones, made for the tests, so none of this
// needs a network. `node tools/site.mjs OUT` holds the real ones to the same rules.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { kits } from "../tools/pages/parts.mjs";
import { changed } from "../tools/pages/take.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), "physicskits-"));
after(() => rmSync(tmp, { recursive: true, force: true }));

const git = (at, ...what) => execFileSync("git", ["-C", at, "-c", "user.name=t", "-c", "user.email=t@example.org", "-c", "commit.gpgsign=false", ...what], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
const commit = (at, files) => {
  for (const [name, it] of Object.entries(files)) {
    if (it === null) { rmSync(join(at, name)); continue; }
    mkdirSync(dirname(join(at, name)), { recursive: true });
    writeFileSync(join(at, name), typeof it === "string" || Buffer.isBuffer(it) ? it : JSON.stringify(it));
  }
  git(at, "add", "-A");
  git(at, "commit", "-qm", "x");
  return git(at, "rev-parse", "HEAD");
};
/** A picture or a clip of one colour. */
const film = (size, name) => {
  const to = join(tmp, name);
  if (!existsSync(to)) execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", `color=c=teal:s=${size}:r=60:d=0.2`, ...(name.endsWith(".webp") ? ["-frames:v", "1"] : ["-c:v", "libx264", "-pix_fmt", "yuv420p"]), to]);
  return readFileSync(to);
};
const lab = (title, more = {}) => ({ title, area: "All", level: "intro", tags: ["educational"], related: [], ...more });
const SITE = kits.filter(({ site }) => site).map(({ name }) => name), NONE = kits.filter(({ site }) => !site).map(({ name }) => name);
/** What a kit says, with labs called one, two, three, four and five. */
const told = (name) => ({
  name, line: `The line of ${name}.`, can: "It works things out.", use: "Try it.", docs: "docs/", checks: [{ n: 1000, what: "theorems proved in Lean", at: "tree/main/lean" }],
  featured: ["two", "one"], pictures: { "*": "thumbs/*" }, areas: { All: "All of them." },
  labs: Object.fromEntries(["one", "two", "three", "four", "five"].map((it) => [it, lab(`${name} ${it}`)])),
});

/** Seven kits in `at`, each a repository with main and assets-only. */
const made = (at) => {
  for (const { name } of kits) {
    const repo = join(at, name);
    mkdirSync(repo, { recursive: true });
    git(repo, "init", "-q", "-b", "assets-only");
    git(repo, "config", "uploadpack.allowFilter", "true");
    git(repo, "config", "uploadpack.allowAnySHA1InWant", "true");
    const still = film("480x300", "small.webp");
    const assets = commit(repo, Object.fromEntries(["one", "two", "three", "four", "five"].map((it) => [`thumbs/${it}.webp`, still])));
    git(repo, "checkout", "-q", "--orphan", "main");
    git(repo, "rm", "-rqf", ".");
    commit(repo, { "kit.json": told(name), "assets-only.lock": `${assets}\n` });
  }
  return at;
};
/** Changes what a kit says, as a pull request in it would. */
const says = (at, name, change) => {
  const it = JSON.parse(readFileSync(join(at, name, "kit.json"), "utf8"));
  change(it);
  commit(join(at, name), { "kit.json": it });
};
/** A commit on assets-only, and its number in the lock. */
const draws = (at, name, files) => {
  const repo = join(at, name);
  git(repo, "checkout", "-q", "assets-only");
  const assets = commit(repo, files);
  git(repo, "checkout", "-q", "main");
  commit(repo, { "assets-only.lock": `${assets}\n` });
};
/** Builds the page as the workflow does. */
const build = (at, out) => {
  const { status, stdout, stderr } = spawnSync(process.execPath, [join(root, "tools/site.mjs"), out], { env: { ...process.env, KITS_FROM: `file://${at}/`, GITHUB_ACTIONS: "", GITHUB_STEP_SUMMARY: "" }, encoding: "utf8" });
  return { status, said: stdout + stderr, page: status === 0 ? readFileSync(join(out, "index.html"), "utf8") : null };
};
const every = (page) => page.slice(page.indexOf('<details class="every"'), page.indexOf("</details>")).split("<li ").slice(1);
const rows = (page, name) => page.slice(page.indexOf(`<section class="kit" data-kit="${name}"`)).split("</section>")[0];
const n = 5 * SITE.length;

let first; // all kits as they should be
let at;
before(() => {
  at = made(join(tmp, "good"));
  first = build(at, join(tmp, "out"));
  assert.equal(first.status, 0, first.said);
});
/** The good kits once more, to do something to. */
const another = (name) => {
  execFileSync("cp", ["-R", at, join(tmp, name)]);
  return join(tmp, name);
};

test("the shared pages are as they were taken", () => assert.deepEqual(changed(), []));

test("every kit here as a submodule is on the page, and every kit on the page is here", () => {
  const here = [...readFileSync(join(root, ".gitmodules"), "utf8").matchAll(/^\[submodule "(.+)"\]$/gm)].map((it) => it[1]).sort();
  assert.deepEqual(kits.map(({ name }) => name).sort(), here);
  for (const { name } of kits) assert.ok(first.page.includes(`<section class="kit" data-kit="${name}"`), name);
});

test("every lab of every kit with a site is in the list once, with its picture", () => {
  const its = every(first.page);
  assert.equal(its.length, n);
  assert.equal(new Set(its.map((it) => /<a href="([^"]+)"/.exec(it)[1])).size, n);
  for (const it of its) assert.match(it, /<span class="picture"><img src="pictures\/\w+-\w+\.webp"/);
  assert.ok(first.page.includes(`All ${n} labs by name`));
  for (const kit of kits.filter(({ site }) => site)) {
    const lab = its.find((row) => row.includes(`data-kit-name="${kit.name}"`));
    assert.ok(lab.includes(` ${kit.subject}"`), `${kit.name}: subject must be searchable`);
  }
  assert.ok(first.page.includes(`${(1000 * kits.length).toLocaleString("en-GB")} theorems`));
  assert.doesNotMatch(first.page, /undefined|NaN|\[object/);
});

test("the search does not steal a shortcut and shares or clears filtered results", async () => {
  const source = /<script>\((function finder\(\) \{[\s\S]*?\n\})\)\(\);<\/script>/.exec(first.page)?.[1];
  assert.ok(source, "the generated page has its finder");
  const listeners = {}, input = {}, actions = {}, classes = new Set();
  let focused = 0, cancelled = 0, opened = 0, url = "";
  const q = { value: "", focus() { focused++; } };
  const result = { textContent: "" }, copy = { textContent: "", addEventListener: (name, callback) => { actions.copy = callback; } };
  const reset = { addEventListener: (name, callback) => { actions.reset = callback; } };
  const discovery = { hidden: true, querySelector: selector => ({ ".match-count": result, ".copy-link": copy, ".reset-search": reset })[selector] };
  const labs = ["Alpha", "Beta"].map(textContent => ({
    textContent, dataset: { words: `${textContent} ${textContent === "Alpha" ? "Special relativity" : "Quantum mechanics"}`, level: "intro", tags: "educational", kitName: "QMKit" },
    querySelector: () => ({ click() { opened++; } })
  }));
  const summary = { textContent: "2 labs", addEventListener() {} };
  const every = {
    querySelector: selector => selector === "summary" ? summary : discovery, querySelectorAll: () => labs,
    classList: { contains: name => classes.has(name), toggle: (name, on) => on ? classes.add(name) : classes.delete(name) }
  };
  const form = {
    hidden: true, elements: { q }, querySelectorAll: () => [],
    addEventListener: (name, callback) => { input[name] = callback; }, dispatchEvent() {}
  };
  const location = { search: "?q=alpha", pathname: "/PhysicsKits/", hash: "", href: "https://example.test/PhysicsKits/?q=alpha" };
  const clipboard = { writeText: async (text) => { url = `copied:${text}`; } };
  runInNewContext(`(${source})()`, {
    document: { querySelector: selector => selector === ".find" ? form : every, body: { classList: { toggle() {} } } },
    addEventListener: (name, callback) => { listeners[name] = callback; },
    URLSearchParams, CustomEvent: class {},
    location,
    navigator: { clipboard },
    history: { replaceState: (a, b, next) => { url = next; const at = new URL(next, "https://example.test"); Object.assign(location, { search: at.search, href: at.href }); } }
  });
  assert.equal(form.hidden, false);
  assert.deepEqual(labs.map(lab => lab.hidden), [false, true]);
  q.value = "special relativity"; input.input();
  assert.deepEqual(labs.map(lab => lab.hidden), [false, true], "a subject works without knowing the kit name");
  listeners.keydown?.({ key: "/", target: { closest: () => null }, preventDefault: () => { cancelled++; } });
  assert.equal(focused, 0, "pressing / on a link must not move focus to search");
  assert.equal(cancelled, 0, "pressing / must not cancel an unrelated key");
  q.value = "beta";
  input.input();
  assert.deepEqual(labs.map(lab => lab.hidden), [true, false]);
  assert.equal(url, "/PhysicsKits/?q=beta");
  assert.equal(discovery.hidden, false);
  assert.equal(summary.textContent, "Results for “beta”");
  assert.equal(result.textContent, "Showing 1 of 2 labs.");
  await actions.copy();
  assert.equal(copy.textContent, "Link copied");
  assert.equal(result.textContent, "Showing 1 of 2 labs. Link copied.");
  assert.equal(url, "copied:https://example.test/PhysicsKits/?q=beta");
  input.submit({ preventDefault() {} });
  assert.equal(opened, 1, "the sole result still opens on submit");
  // A delayed clipboard response must not announce that a different search has been copied.
  const pending = actions.copy();
  q.value = "neither";
  input.input();
  await pending;
  assert.equal(copy.textContent, "Copy filtered link");
  assert.match(result.textContent, /^No labs match/);
  clipboard.writeText = async () => { throw Error("permission refused"); };
  await actions.copy();
  assert.match(result.textContent, /^No labs match.*Copy the address from your browser/);
  actions.reset();
  assert.equal(q.value, "");
  assert.equal(discovery.hidden, true);
  assert.equal(focused, 1, "clearing results returns focus to search");
});

test("a kit's row has the labs that it features, in their order, or else its first four", () => {
  const its = (page) => [...rows(page, "SRKit").matchAll(/<h3>SRKit (\w+)<\/h3>/g)].map((it) => it[1]);
  assert.deepEqual(its(first.page), ["two", "one"]);
  const kitsHere = another("featured");
  says(kitsHere, "SRKit", (it) => { delete it.featured; });
  const featured = build(kitsHere, join(tmp, "out-featured")).page;
  assert.deepEqual(its(featured), ["one", "two", "three", "four"]);
  assert.doesNotMatch(featured, /\.kit li:nth-child\(4\)\s*\{\s*display: none/);
  assert.match(featured, /\.kit ul\s*\{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\); gap: 14px 10px;/);
  assert.match(featured, /:root:not\(\[data-look="academic"\]\) \.kit \.about \{ border-inline-start:/);
  assert.match(featured, /interactive labs across seven open-source kits/);
});

test("all published kits are linked, and an empty published kit contributes no filter", () => {
  assert.equal(NONE.length, 0);
  for (const name of ["CMKit", "MathKit"]) {
    assert.match(rows(first.page, name), new RegExp(`href="/${name}/lab/one/"`));
    assert.match(first.page, new RegExp(`name="kit" value="${name}"`));
  }
  const empty = another("empty");
  says(empty, "CMKit", (it) => { it.labs = {}; delete it.featured; it.soon = "More labs are on the way."; });
  const built = build(empty, join(tmp, "out-empty"));
  assert.equal(built.status, 0, built.said);
  assert.match(rows(built.page, "CMKit"), /Labs are on the way/);
  assert.doesNotMatch(built.page, /name="kit" value="CMKit"/);
  assert.equal(every(built.page).length, n - 5);
  assert.doesNotMatch(first.page, /<small>0<\/small>/);
});

test("picture playback follows shared motion with system fallback and independent manual pause", () => {
  const source = /<script>\((function mover\(\) \{[\s\S]*?\n\})\)\(\);<\/script>/.exec(first.page)?.[1];
  assert.ok(source);
  function run(initial, os) {
    const root = { dataset: { motion: initial } }, events = {};
    let plays = 0, pauses = 0, observe;
    const button = { hidden: true, addEventListener(name, f) { events[name] = f; } };
    const clip = { play() { plays++; return Promise.resolve(); }, pause() { pauses++; }, addEventListener() {}, classList: { add() {} } };
    const device = { matches: os, addEventListener(name, f) { events.os = f; } };
    const document = { documentElement: root, querySelector: () => button, querySelectorAll: () => [clip] };
    runInNewContext(`(${source})()`, { document, matchMedia: () => device, IntersectionObserver: class { constructor(f) { observe = f; } observe() {} }, addEventListener: (name, f) => { events[name] = f; } });
    return {
      state: () => ({ moving: button.textContent === "Pause the pictures", plays, pauses }),
      seen: () => observe([{ target: clip, isIntersecting: true }]),
      click: () => events.click(),
      pref(v) { root.dataset.motion = v; events["physics-kits-motion"](); },
      os(v) { device.matches = v; events.os(); }
    };
  }
  const shared = run("usual", true);
  shared.seen();
  assert.equal(shared.state().moving, true, "explicit usual overrides OS");
  assert.equal(shared.state().plays, 1, "visible clip plays");
  shared.click(); shared.pref("less"); shared.pref("usual");
  assert.equal(shared.state().moving, false, "manual pause survives preference changes");
  shared.click();
  assert.equal(shared.state().moving, true);
  shared.pref("less");
  assert.equal(shared.state().moving, false, "a new reduction stops playback");
  shared.click();
  assert.equal(shared.state().moving, true, "explicit play remains available");
  const fallback = run(undefined, true);
  fallback.seen();
  assert.equal(fallback.state().moving, false);
  fallback.os(false);
  assert.equal(fallback.state().moving, true);
  fallback.os(true);
  assert.equal(fallback.state().moving, false);
});
test("the filtered heading is constrained by its parent even for a long query", () => {
  assert.match(first.page, /\.every summary \{[^}]*max-inline-size: 100%;[^}]*overflow-wrap: anywhere;/);
});

test("links stay on this site, or go to Tony's repositories, but for the typeface of the headings", () => {
  for (const [, to] of first.page.matchAll(/href="([^"]+)"/g)) {
    if (!to.startsWith("https://fonts.googleapis.com/")) assert.match(to, /^(\/|#|data:,$|https:\/\/tonyxtyan\.github\.io\/PhysicsKits\/$|https:\/\/github\.com\/TonyXTYan\/)/);
  }
});

test("a new lab in a kit is on the page with the next build, and its larger pictures are made smaller", () => {
  const kitsHere = another("new");
  draws(kitsHere, "EMKit", Object.fromEntries(["dark", "light"].flatMap((when) => [[`thumbs/new-lab-${when}.webp`, film("1024x640", "large.webp")], [`thumbs/new-lab-${when}.mp4`, film("1024x640", "large.mp4")]])));
  says(kitsHere, "EMKit", (it) => { it.labs["new-lab"] = lab("A <new> lab", { tags: ["game"], related: ["one"] }); it.featured.push("new-lab"); });
  const { status, said, page } = build(kitsHere, join(tmp, "out-new"));
  assert.equal(status, 0, said);
  assert.equal(every(page).length, n + 1);
  const line = every(page).find((it) => it.includes("new-lab"));
  assert.match(line, /<a href="\/EMKit\/lab\/new-lab\/">/);
  assert.ok(line.includes("A &#60;new&#62; lab") && !page.includes("<new>"));
  for (const when of ["dark", "light"]) assert.ok(line.includes(`<img class="when-${when}" src="pictures/emkit-new-lab-${when}.webp"`) && line.includes(`<video class="when-${when}" src="pictures/emkit-new-lab-${when}.mp4"`));
  assert.match(page, /name="kind" value="game"/);
  assert.match(rows(page, "EMKit"), /All 6 labs/);
  const wide = (file) => execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=width,height,r_frame_rate", "-of", "csv=p=0", join(tmp, "out-new/pictures", file)]).toString().trim();
  assert.match(wide("emkit-new-lab-dark.webp"), /^480,300/);
  assert.match(wide("emkit-new-lab-dark.mp4"), /^640,400,30\//);
  for (const [clip] of page.matchAll(/<video[^>]*>/g)) assert.match(clip, / muted loop playsinline preload="none" tabindex="-1" aria-hidden="true">$/);
  const files = [...new Set([...page.matchAll(/src="pictures\/([^"]+)"/g)].map((it) => it[1]))].sort();
  assert.deepEqual(files, readdirSync(join(tmp, "out-new/pictures")).sort(), "every picture is there, and none is left over");
  assert.equal(JSON.parse(readFileSync(join(tmp, "out-new/built-from.json"), "utf8")).EMKit.main, git(join(kitsHere, "EMKit"), "rev-parse", "main"));
});

test("two labs whose names differ by a stroke and a hyphen each have their own picture and clip", () => {
  const kitsHere = another("alike"), clip = film("640x400", "small.mp4"), other = film("320x200", "other.webp"), still = film("480x300", "small.webp");
  draws(kitsHere, "QMKit", { "xr/thumbs/demo.webp": other, "xr/thumbs/demo.mp4": clip, "thumbs/xr-demo.webp": still, "thumbs/xr-demo.mp4": clip });
  says(kitsHere, "QMKit", (it) => { it.pictures["xr/*"] = "xr/thumbs/*"; it.labs["xr/demo"] = lab("Stroke"); it.labs["xr-demo"] = lab("Hyphen"); });
  const { status, said, page } = build(kitsHere, join(tmp, "out-alike"));
  assert.equal(status, 0, said);
  const its = (title) => [...every(page).find((it) => it.includes(title)).matchAll(/src="(pictures\/[^"]+)"/g)].map((it) => it[1]);
  assert.deepEqual(its("Stroke"), ["pictures/qmkit-xr--demo.webp", "pictures/qmkit-xr--demo.mp4"]);
  assert.deepEqual(its("Hyphen"), ["pictures/qmkit-xr-demo.webp", "pictures/qmkit-xr-demo.mp4"]);
  assert.deepEqual(readFileSync(join(tmp, "out-alike", its("Stroke")[0])), other);
  assert.deepEqual(readFileSync(join(tmp, "out-alike", its("Hyphen")[0])), still);
});

test("a lab named after the dark picture of another is told, and nothing is written", () => {
  const kitsHere = another("shade"), still = film("480x300", "small.webp");
  draws(kitsHere, "QMKit", { "thumbs/foo-dark.webp": still, "thumbs/foo-light.webp": still });
  says(kitsHere, "QMKit", (it) => { it.labs.foo = lab("Foo"); it.labs["foo-dark"] = lab("Dark foo"); });
  const { status, said } = build(kitsHere, join(tmp, "out-shade"));
  assert.equal(status, 1);
  assert.match(said, /^QMKit: foo and foo-dark would both have the picture thumbs\/foo-dark\.webp: one of the two labs needs another name$/m);
  assert.ok(!existsSync(join(tmp, "out-shade/index.html")));
});

test("a lab without a picture stands on the page without one, and the build says so, but a featured lab has to have it", () => {
  const kitsHere = another("bare");
  says(kitsHere, "GRKit", (it) => { it.labs.bare = lab("Bare"); });
  const { status, said, page } = build(kitsHere, join(tmp, "out-bare"));
  assert.equal(status, 0);
  assert.match(said, /GRKit: bare has no picture at thumbs\/bare\.webp/);
  assert.match(every(page).find((it) => it.includes("bare")), /<span class="picture"><\/span>Bare<\/a>/);
  says(kitsHere, "GRKit", (it) => { it.featured = ["bare"]; });
  const next = build(kitsHere, join(tmp, "out-bare-2"));
  assert.equal(next.status, 1);
  assert.match(next.said, /^GRKit: bare is featured, and has no picture/m);
});

test("a link from one kit's pages to a lab that another doesn't have any more is told", () => {
  const kitsHere = another("led");
  says(kitsHere, "QMKit", (it) => { it.labs.one.related = ["SRKit/one", "SRKit/gone"]; it.elsewhere = { "SRKit/one": "Old title", "SRKit/gone": "Gone" }; });
  const { status, said } = build(kitsHere, join(tmp, "out-led"));
  assert.equal(status, 0);
  assert.match(said, /QMKit: its pages lead to SRKit\/gone, which SRKit doesn't have/);
  assert.match(said, /QMKit: its pages call SRKit\/one "Old title", and SRKit calls it "SRKit one"/);
});

test("what is wrong in a kit stops the build with a sentence about it, and nothing is written", () => {
  const kitsHere = another("wrong");
  rmSync(join(kitsHere, "ThermoKit"), { recursive: true });
  commit(join(kitsHere, "SRKit"), { "kit.json": "{ \"name\": " });
  says(kitsHere, "GRKit", (it) => { it.labs.two.area = "Nowhere"; it.labs.two.level = "easy"; });
  says(kitsHere, "EMKit", (it) => { it.name = "GRKit"; });
  commit(join(kitsHere, "CMKit"), { "kit.json": null });
  commit(join(kitsHere, "MathKit"), { "assets-only.lock": `${"0".repeat(40)}\n` });
  const { status, said } = build(kitsHere, join(tmp, "out-wrong"));
  assert.equal(status, 1);
  assert.match(said, /^ThermoKit: its main could not be fetched/m);
  assert.match(said, /^SRKit: its kit\.json can't be read/m);
  assert.match(said, /^GRKit: in its kit\.json, two has the area "Nowhere", which is none of All$/m);
  assert.match(said, /^GRKit: in its kit\.json, two has the level "easy"/m);
  assert.match(said, /^EMKit: in its kit\.json, "name" has to be "EMKit"$/m);
  assert.match(said, /^CMKit: there is no kit\.json on its main$/m);
  assert.match(said, /^MathKit: the commit 0000000 in its assets-only\.lock could not be fetched/m);
  assert.ok(!existsSync(join(tmp, "out-wrong/index.html")));
});

test("a file that is no picture stops the build", () => {
  const kitsHere = another("odd");
  draws(kitsHere, "QMKit", { "thumbs/one.webp": "<script>alert(1)</script>" });
  const { status, said } = build(kitsHere, join(tmp, "out-odd"));
  assert.equal(status, 1);
  assert.match(said, /^QMKit: thumbs\/one\.webp: /m);
  assert.ok(!existsSync(join(tmp, "out-odd/index.html")));
});
