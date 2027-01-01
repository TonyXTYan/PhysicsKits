// Builds the site of the hub: one page with every lab of every kit, https://tonyxtyan.github.io/PhysicsKits/
//
//     node tools/site.mjs OUT      writes OUT/index.html, and the pictures and clips beside it
//
// The kits, their labs and their pictures come from the kits' own repositories, as they are on each kit's main at that moment: kits.mjs fetches them. So a new lab, another
// picture or other featured labs need no change here, only another build. What the page looks like is here and in tools/pages/, which are the pages that the kits share:
// `node tools/pages/take.mjs CHECKOUT COMMIT` takes a newer commit of the branch labs-shared of TonyXTYan.github.io. What was built from what is in OUT/built-from.json.

import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gather } from "./kits.mjs";
import { TAGS, LEVELS, about, address, base, css, dressed, fonts, home, kits, known, look, popup, popupScript, said, slug } from "./pages/parts.mjs";

const safe = (text) => String(text).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const here = (url) => url.replace("https://tonyxtyan.github.io", "");
const NUMBER = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
const and = (its) => (its.length < 2 ? its.join("") : `${its.slice(0, -1).join(", ")} and ${its.at(-1)}`);
const LEVEL = { intro: "Introduction", "first course": "First course", "second course": "Second course", advanced: "Advanced" };

const STYLE = `
/* --- the kits, a row for each --- */
.bar { align-items: center; }
.bar .find { padding-block: 6px; }
.motion { justify-self: end; min-height: 34px; padding: 0 12px; font-size: 14px; }
.kit { display: grid; grid-template-columns: minmax(230px, 300px) minmax(0, 1fr); gap: 16px 40px; align-items: center; max-width: 1500px; margin: 0 auto; padding: 24px var(--gutter); border-top: 1px solid var(--line); }
.kit:first-of-type { border-top: 0; }
.kit h2 { font-size: 1.7rem; }
.kit h2 a { color: var(--accent); text-decoration: none; }
.kit h2 a:hover { text-decoration: underline; text-decoration-thickness: 1px; }
.kit p { font-size: 15px; margin-top: 6px; }
.kit .subject { margin-top: 4px; color: var(--ink); font-size: 16px; }
.kit .checked, .kit .checked a { color: var(--soft); font-size: 14px; }
.checked a { text-decoration: none; }
.checked a:hover { color: var(--ink); text-decoration: underline; }
.links { display: flex; flex-wrap: wrap; gap: 4px 18px; }
.kit ul { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 20px; margin: 0; padding: 0; list-style: none; }
.kit .card h3 { margin-top: 8px; font-size: 1.05rem; overflow-wrap: anywhere; }
/* Modern emphasizes the kit identity and the experiments, without adding chrome to the pictures. */
:root:not([data-look="academic"]) .top { max-width: 1500px; margin-inline: auto; }
:root:not([data-look="academic"]) .kit { align-items: start; }
:root:not([data-look="academic"]) .kit .about { border-inline-start: 3px solid var(--accent); padding-inline-start: 14px; }
:root:not([data-look="academic"]) .kit h2 { font: 600 1.65rem/1.15 var(--sans); letter-spacing: -0.03em; }
:root:not([data-look="academic"]) .kit .subject { font-weight: 550; }
:root:not([data-look="academic"]) .kit .card h3 { font-family: var(--sans); font-weight: 550; line-height: 1.3; }
:root:not([data-look="academic"]) .kit .card .picture { border-radius: 8px; }
:root:not([data-look="academic"]) .kit .card:focus-visible { outline-offset: 3px; }

.kit .soon { margin: 0; padding: 18px 20px; border: 1px dashed var(--edge); border-radius: var(--corner); justify-self: start; }
/* --- every lab by name --- */
.every, .more { max-width: 1500px; margin: 0 auto; padding: 24px var(--gutter); border-top: 1px solid var(--line); }
.every summary { width: max-content; max-inline-size: 100%; overflow-wrap: anywhere; cursor: pointer; font: 500 1.4rem/1.3 var(--serif); }
.every ul { columns: 260px; column-gap: 32px; margin: 18px 0 0; padding: 0; list-style: none; }
.every li { break-inside: avoid; padding: 5px 0; }
.every li a { text-decoration: none; }
.every li a:hover { text-decoration: underline; }
.every .which { color: var(--soft); font-size: 14px; }
/* What a search finds, with its pictures. The list of all labs has none, so none of them is fetched before. */
.every:not(.only) .picture { display: none; }
.every.only ul { columns: auto; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(240px, 100%), 1fr)); gap: 24px 20px; }
.every.only li { padding: 0; }
.every.only li a { display: block; font: 500 1.05rem/1.3 var(--serif); }
.every.only .picture { margin-bottom: 8px; }
.every.only li a:hover .picture::after { border-color: var(--soft); }
[data-look="academic"] .every.only ul { grid-template-columns: repeat(auto-fill, minmax(min(200px, 100%), 1fr)); gap: 0; margin: 12px 0 0 1px; }
[data-look="academic"] .every.only li { margin: -1px 0 0 -1px; padding: 8px; border: 1px solid var(--rule); text-align: center; }
[data-look="academic"] .every.only li a { font: 14px/18px var(--prose); }
.every li[hidden], .finding .kit, .finding .more { display: none; }
.finding .every { border-top: 0; }
.every.only summary { list-style: none; cursor: default; }
.every.only summary::-webkit-details-marker { display: none; }
.discovery { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 14px; margin: 14px 0 0; }
.discovery[hidden] { display: none; }
.discovery p { margin: 0 10px 0 0; color: var(--soft); font-size: 14px; }
.every.only summary { overflow-wrap: anywhere; }
.discovery button { min-height: 36px; padding: 0 12px; font-size: 14px; }
.discovery button:hover { border-color: var(--soft); }
.more h2 { font-size: 1.4rem; }
.end { padding: 20px var(--gutter) 32px; border-top: 1px solid var(--line); }
.end p { max-width: calc(1500px - 2 * var(--gutter)); margin: 0 auto; font-size: 15px; display: flex; flex-wrap: wrap; gap: 6px 24px; }
@media (max-width: 1000px) {
  .kit { grid-template-columns: minmax(0, 1fr); padding-block: 22px; }
  .kit ul { gap: 14px; }
}
@media (pointer: coarse) { .motion { min-height: 44px; } }
@media (max-width: 640px) {
  .motion { justify-self: start; }
  /* Show every featured lab, with readable titles and equal-width pictures on phones. */
  .kit ul { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 10px; }
  .kit .card h3 { font-size: 0.95rem; }
  .every ul { columns: 1; }
  .every:not(.only) li { padding: 9px 0; border-top: 1px solid var(--line); display: flex; justify-content: space-between; gap: 12px; }
  .discovery { align-items: stretch; }
  .discovery p { flex-basis: 100%; }
  .discovery button { min-height: 44px; }
  .every.only ul, [data-look="academic"] .every.only ul { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .every.only ul { gap: 18px 12px; }
}`;

/** Runs in the page: search and the filters, which all stand in the address, as in ?q=clock&level=intro,first-course. */
function finder() {
  const form = document.querySelector(".find");
  const every = document.querySelector(".every");
  const summary = every.querySelector("summary");
  const discovery = every.querySelector(".discovery");
  const result = discovery.querySelector(".match-count");
  const copy = discovery.querySelector(".copy-link");
  const reset = discovery.querySelector(".reset-search");
  const all = summary.textContent;
  let count = "";
  const labs = [...every.querySelectorAll("li")];
  const flat = (text) => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const words = new Map(labs.map((it) => [it, flat(`${it.textContent} ${it.dataset.words} ${it.dataset.level} ${it.dataset.tags}`)]));
  const q = form.elements.q;
  const boxes = [...form.querySelectorAll("[type=checkbox]")];
  const rows = [...new Set(boxes.map((it) => it.name))];
  const on = (row) => boxes.filter((it) => it.name === row && it.checked).map((it) => it.value);
  const given = new URLSearchParams(location.search);
  q.value = given.get("q") ?? "";
  for (const it of boxes) it.checked = (given.get(it.name) ?? "").split(",").includes(it.value);
  const has = { kit: (it) => [it.dataset.kitName], level: (it) => [it.dataset.level], kind: (it) => it.dataset.tags.split(" ") };
  const show = () => {
    const terms = flat(q.value).split(/\s+/).filter(Boolean);
    const asked = rows.map((row) => [row, on(row)]).filter(([, its]) => its.length);
    const finding = terms.length > 0 || asked.length > 0;
    let n = 0;
    for (const it of labs) {
      const fits = asked.every(([row, its]) => has[row](it).some((value) => its.includes(value))) && terms.every((term) => words.get(it).includes(term));
      it.hidden = !fits;
      n += fits;
    }
    if (finding !== every.classList.contains("only")) every.open = finding;
    document.body.classList.toggle("finding", finding);
    every.classList.toggle("only", finding);
    const kits = on("kit");
    summary.textContent = !finding ? all : terms.length ? `Results for “${q.value.trim()}”` : kits.length === 1 ? `${kits[0]} labs` : "Filtered labs";
    discovery.hidden = !finding;
    count = n ? `Showing ${n} of ${labs.length} labs.` : "No labs match. Try another word or fewer filters.";
    result.textContent = count;
    copy.textContent = "Copy filtered link";
    form.dispatchEvent(new CustomEvent("drawn", { detail: { labs: n } }));
  };
  const write = () => {
    const to = new URLSearchParams(location.search);
    for (const [name, value] of [["q", q.value.trim()], ...rows.map((row) => [row, on(row).join(",")])]) value ? to.set(name, value) : to.delete(name);
    history.replaceState(null, "", `${location.pathname}${to.size ? `?${String(to).replaceAll("%2C", ",")}` : ""}${location.hash}`);
  };
  const changed = () => { show(); write(); };
  form.addEventListener("input", changed);
  form.addEventListener("cleared", changed);
  copy.addEventListener("click", async () => {
    const address = location.href;
    try {
      await navigator.clipboard.writeText(address);
      if (address !== location.href) return;
      copy.textContent = "Link copied";
      result.textContent = `${count} Link copied.`;
    } catch {
      if (address === location.href) result.textContent = `${count} Copy the address from your browser.`;
    }
  });
  reset.addEventListener("click", () => {
    q.value = "";
    boxes.forEach((it) => { it.checked = false; });
    changed();
    q.focus();
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const its = labs.filter((it) => !it.hidden);
    if (its.length === 1) its[0].querySelector("a").click();
  });
  summary.addEventListener("click", (e) => { if (every.classList.contains("only")) e.preventDefault(); });
  form.hidden = false;
  show();
}

/** Runs in the page: a clip, of a kit's row or of what a search finds, is fetched and plays only while it is on screen, over a still of itself that stays where a browser will not play it.
 * The shared View preference controls autoplay (fall back to the system on older pages). The explicit Play/Pause button still allows a deliberate choice. */
function mover() {
  const button = document.querySelector(".motion");
  const clips = [...document.querySelectorAll(".picture video")];
  const seen = new Set();
  const device = matchMedia("(prefers-reduced-motion: reduce)");
  const less = () => document.documentElement.dataset.motion ? document.documentElement.dataset.motion === "less" : device.matches;
  let preference = less(), manual = null, moving = !preference;
  const follow = (clip) => {
    if (moving && seen.has(clip)) clip.play().catch(() => {});
    else clip.pause();
  };
  const show = () => { button.textContent = moving ? "Pause the pictures" : "Play the pictures"; };
  const watch = new IntersectionObserver((entries) => { // the clip for the other colours is not on the screen either
    for (const { target, isIntersecting } of entries) {
      seen[isIntersecting ? "add" : "delete"](target);
      follow(target);
    }
  });
  for (const clip of clips) {
    clip.addEventListener("playing", () => clip.classList.add("on"), { once: true });
    watch.observe(clip);
  }
  const update = () => {
    moving = manual ?? !preference;
    clips.forEach(follow);
    show();
  };
  const turn = () => { manual = !moving; update(); };
  const calm = () => {
    const now = less();
    if (now === preference) return;
    if (now && manual === true) manual = null;
    preference = now;
    update();
  };
  button.addEventListener("click", turn);
  device.addEventListener("change", calm);
  addEventListener("physics-kits-motion", calm);
  show();
  button.hidden = false;
}

/** The page, of what gather() in kits.mjs has fetched: what each kit says about itself, and the pictures of its labs. */
export function page({ said: all, pictures }) {
Object.assign(said, all);
/** The labs that a visitor can go to. A kit without a site has none, whatever it is working on. */
const labs = (kit) => (kit.site ? known(kit.name) : []);
const total = kits.reduce((n, kit) => n + labs(kit).length, 0);

/** What the page says it is, at its top and in its description. The kits whose first labs are still to come are told apart, and move over once they have a site with a lab. */
const [ready, started] = [true, false].map((some) => kits.filter((kit) => (labs(kit).length > 0) === some));
const proved = kits.reduce((n, { name }) => n + (said[name].checks?.find(({ what }) => what.endsWith("in Lean"))?.n ?? 0), 0);
const ABOUT = `${NUMBER[kits.length]} open-source kits that calculate physics and mathematics, and show it: ${total} labs that run in your browser, on quantum mechanics, relativity, electromagnetism, heat and statistical mechanics, classical mechanics, and mathematics. Lean has checked ${proved.toLocaleString("en-GB")} theorems behind them.${started.length ? ` Labs for ${and(started.map((kit) => kit.name))} are on the way.` : ""}`;

const checked = (kit) => (said[kit.name].checks?.length ? `<p class="checked">${and(said[kit.name].checks.map(({ n, what, at }) => `<a href="${kit.code}/${at}">${n.toLocaleString("en-GB")} ${safe(what)}</a>`))}</p>\n` : "");

/** A lab's picture, or one for dark and one for light, each with its clip over it if it moves. A lab that has none yet has an empty frame. */
const picture = (kit, name) => {
  const its = pictures[kit][name] ?? [];
  const stills = its.filter((file) => !file.endsWith(".mp4"));
  return `<span class="picture">${stills.map((file) => {
    const when = stills.length > 1 ? ` class="when-${/-(dark|light)\.\w+$/.exec(file)[1]}"` : "";
    const clip = file.replace(/\w+$/, "mp4");
    return `<img${when} src="pictures/${file}" width="480" height="300" alt="" loading="lazy" decoding="async">${its.includes(clip) ? `<video${when} src="pictures/${clip}" width="640" height="400" muted loop playsinline preload="none" tabindex="-1" aria-hidden="true"></video>` : ""}`;
  }).join("")}</span>`;
};
/** Where a kit's documentation is: on its site, or in its repository. */
const docs = (kit) => {
  const to = said[kit.name].docs;
  return to?.startsWith("https://") ? to : to && kit.site && here(new URL(to, kit.site).href);
};
const row = (kit) => `<section class="kit" data-kit="${kit.name}" aria-labelledby="${kit.name}">
<div class="about">
<h2 id="${kit.name}"><a href="${here(home(kit))}">${kit.name}</a></h2>
<p class="subject">${safe(kit.subject)}</p>
<p>${safe(said[kit.name].line)}</p>
${checked(kit)}<p class="links">${labs(kit).length ? `<a href="${here(kit.site)}">All ${labs(kit).length} labs</a>` : ""}${docs(kit) ? ` <a href="${safe(docs(kit))}">Documentation</a>` : ""} <a href="${kit.code}">Code</a></p>
</div>
${!labs(kit).length ? `<p class="soon">Labs are on the way.</p>` : `<ul>
${(said[kit.name].featured ?? labs(kit).slice(0, 4)).map((name) => `<li><a class="card" href="${here(address(kit.name, name))}">${picture(kit.name, name)}<h3>${safe(about(kit.name, name).title)}</h3></a></li>`).join("\n")}
</ul>`}
</section>`;
const line = (kit) => (name) => {
  const it = about(kit, name);
  const subject = kits.find(({ name }) => name === kit).subject;
  return `<li data-kit-name="${kit}" data-level="${slug(it.level)}" data-tags="${it.tags.join(" ")}" data-words="${safe(`${name} ${it.area} ${subject}`)}"><a href="${here(address(kit, name))}">${picture(kit, name)}${safe(it.title)}${it.tags.includes("webxr") ? " in a headset" : ""}</a> <span class="which">${kit}</span></li>`;
};
const count = (test) => kits.reduce((n, kit) => n + labs(kit).filter((name) => test(about(kit.name, name))).length, 0);
return `<!doctype html>
<!-- tools/site.mjs in https://github.com/TonyXTYan/PhysicsKits writes this page. Change it there. -->
<html lang="en-AU" data-kit="PhysicsKits">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Physics Kits: ${total} labs in your browser</title>
<meta name="description" content="${safe(ABOUT)}">
<link rel="canonical" href="https://tonyxtyan.github.io/PhysicsKits/">
${dressed("qmkit-theme")}
<link rel="icon" href="data:,">
${fonts()}
<style>
${base()}
${css()}
${STYLE}
</style>
</head>
<body>
<a class="skip" href="#kits">Skip to the kits</a>
<header class="top">
<h1>Physics Kits</h1>
<p>${total} interactive labs across ${NUMBER[kits.length].toLowerCase()} open-source kits. Explore a subject or search for an experiment. ${proved.toLocaleString("en-GB")} theorems checked in Lean.${started.length ? ` Labs for ${safe(and(started.map((kit) => kit.name)))} are on the way.` : ""}</p>
<button class="motion" type="button" hidden>Pause the pictures</button>
</header>
<div class="head bar">
<form class="find" role="search" hidden>
<input type="search" name="q" placeholder="Find a lab in any kit" aria-label="Find a lab in any kit" autocomplete="off" spellcheck="false">
${popup({ rows: [
    { name: "kit", words: "Kit", all: ready.map((kit) => [kit.name, kit.name, labs(kit).length]) },
    { name: "level", words: "Level", all: LEVELS.map((level) => [slug(level), LEVEL[level], count((it) => it.level === level)]) },
    { name: "kind", words: "Kind", all: Object.entries(TAGS).map(([tag, words]) => [tag, words, count((it) => it.tags.includes(tag))]).filter(([, , n]) => n) },
  ] })}
</form>
<nav class="kinds" aria-label="Site"><a class="link" href="/">Tony XT Yan</a></nav>
${look}
</div>
<main id="kits">
${kits.map(row).join("\n")}
<details class="every" id="labs">
<summary>All ${total} labs by name</summary>
<div class="discovery" hidden><p class="match-count" role="status" aria-live="polite" aria-atomic="true"></p><button class="copy-link" type="button">Copy filtered link</button><button class="reset-search" type="button">Clear search</button></div>
<ul>
${kits.flatMap((kit) => labs(kit).map((name) => [about(kit.name, name).title, line(kit.name)(name)])).sort(([a], [b]) => a.localeCompare(b, "en")).map(([, it]) => it).join("\n")}
</ul>
</details>
<section class="more" aria-labelledby="proofs">
<h2 id="proofs">Proofs</h2>
<p>Eight libraries of machine-checked proofs stand beside the kits, in quantum mechanics, quantum optics, cold atoms, relativity, statistical mechanics, electromagnetism, classical mechanics and mathematical physics.</p>
<p class="links"><a href="/physlib_Extensions/">Physics in Lean</a> <a href="/physlib_Extensions/explorer/">Theorem explorer</a></p>
</section>
</main>
${popupScript()}
<script>(${String(finder)})();</script>
<script>(${String(mover)})();</script>
</body>
</html>
`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = process.argv[2];
  if (!out) throw new Error("usage: node tools/site.mjs OUT");
  mkdirSync(out, { recursive: true });
  let made;
  try { made = await gather({ out }); } catch (error) {
    for (const it of error.message.split("\n")) console.error(process.env.GITHUB_ACTIONS ? `::error::${it}` : it);
    process.exit(1);
  }
  const text = page(made);
  writeFileSync(join(out, "index.html"), text);
  writeFileSync(join(out, "built-from.json"), `${JSON.stringify(made.built, null, 1)}\n`);
  for (const it of made.notes) console.log(process.env.GITHUB_ACTIONS ? `::warning::${it}` : it);
  const labs = kits.map(({ name, site }) => [name, site ? known(name).length : 0]);
  console.log(`${out}: ${kits.length} kits, ${labs.reduce((n, [, its]) => n + its, 0)} labs, ${Object.values(made.pictures).flatMap(Object.values).flat().length} pictures and clips, ${Math.round(text.length / 1024)} kB of page`);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `| Kit | Labs | Built from |\n| --- | --- | --- |\n${labs.map(([name, n]) => `| ${name} | ${n || "on the way"} | \`${made.built[name].main.slice(0, 7)}\` |`).join("\n")}\n\n${made.notes.map((it) => `- ${it.replace(/[|<>&\[\]`]/g, "")}`).join("\n")}\n`);
}
