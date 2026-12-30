// Fetches what the page of all kits is made of: from each kit's own repository, the kit.json on its main, and the pictures of its labs from its branch assets-only,
// at the commit that its assets-only.lock names, or from its main. Nothing of a kit is run: kit.json is read as data and held to wrong() in tools/pages/kit.mjs, and of
// everything else only pictures and clips are taken. What is wrong stops the build with a sentence about it, and the page that is live stays as it is. A lab that has no picture
// yet doesn't: it stands on the page without one, and the build says so. One of a kit's featured labs has to have its picture.

import { execFile, execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { apart, kits, wrong } from "./pages/kit.mjs";

const run = promisify(execFile);
/** Where the kits are. KITS_FROM can name another place to try a change with, such as file:///tmp/kits/ for a folder of clones: it is what stands before each kit's name. */
const FROM = process.env.KITS_FROM ?? "https://github.com/TonyXTYan/";
const LOCAL = FROM.startsWith("file:");
/** The branch of each kit that the page is made of. KITS_BRANCH can name another, to try a change that is on a branch of the same name in every kit. */
const BRANCH = process.env.KITS_BRANCH ?? "main";
/** The size of a picture and of a clip that are made here out of larger ones. What is no wider than a clip is taken as it is. */
const STILL = [480, 300], CLIP = [640, 400];

const env = { ...process.env, GIT_TERMINAL_PROMPT: "0", GIT_LITERAL_PATHSPECS: "1", GIT_ALLOW_PROTOCOL: LOCAL ? "file" : "https" };
/** What git says when it stops, in one line. */
const said = (error) => String(error.stderr || error.message).trim().split("\n").at(-1);

/** A kit's main, and with it the commit of its pictures. */
function fetched(name, into) {
  const at = join(into, name);
  const git = (...what) => execFileSync("git", ["-C", at, ...what], { env, maxBuffer: 64e6, stdio: ["ignore", "pipe", "pipe"], timeout: 300e3 }).toString();
  /** The network fails now and then, so it is asked three times. */
  const thrice = (what, task) => {
    for (let n = 1; ; n++) {
      try { return task(); } catch (error) {
        if (n === 3) throw new Error(`${name}: ${what}: ${said(error)}`);
        if (!LOCAL) execFileSync("sleep", [String(4 * n)]);
      }
    }
  };
  thrice(`its ${BRANCH} could not be fetched from ${FROM}${name}`, () => {
    rmSync(at, { recursive: true, force: true });
    execFileSync("git", ["clone", "--quiet", "--depth=1", `--branch=${BRANCH}`, "--no-checkout", "--no-tags", "--filter=blob:none", `${FROM}${name}`, at], { env, stdio: ["ignore", "ignore", "pipe"], timeout: 300e3 });
  });
  /** The plain files of a commit: no links, which could lead out of it. */
  const files = (commit) => new Set(git("ls-tree", "-r", "-z", commit).split("\0").filter((it) => /^100(644|755) blob/.test(it)).map((it) => it.split("\t")[1]));
  const main = git("rev-parse", "HEAD").trim();
  const trees = [[main, files(main)]];
  if (!trees[0][1].has("kit.json")) throw new Error(`${name}: there is no kit.json on its ${BRANCH}`);
  const text = thrice("its kit.json could not be fetched", () => git("cat-file", "blob", `${main}:kit.json`));
  let told;
  try { told = JSON.parse(text); } catch (error) { throw new Error(`${name}: its kit.json can't be read: ${error.message}`); }
  const faults = told?.name === name ? wrong(told) : [`"name" has to be "${name}"`];
  if (faults.length) throw new Error(faults.map((it) => `${name}: in its kit.json, ${it}`).join("\n"));
  let assets;
  if (trees[0][1].has("assets-only.lock")) {
    assets = git("cat-file", "blob", `${main}:assets-only.lock`).trim();
    if (!/^[0-9a-f]{40}$/.test(assets)) throw new Error(`${name}: its assets-only.lock must hold one whole commit id`);
    thrice(`the commit ${assets.slice(0, 7)} in its assets-only.lock could not be fetched`, () => git("fetch", "--quiet", "--no-tags", "--depth=1", "--filter=blob:none", "origin", assets));
    trees.unshift([assets, files(assets)]);
  }
  return { told, main, assets, trees, at, git, thrice };
}

/** Where each picture and clip of a kit's labs is: `[{ lab, end, commit, path }]`, where `end` is what comes after the lab's name on the page, as in "-dark.webp". */
function found({ told, trees }) {
  const where = (path) => trees.find(([, files]) => files.has(path))?.[0];
  return Object.keys(told.labs).flatMap((lab) => {
    const [front, name] = lab.includes("/") ? [`${lab.split("/")[0]}/*`, lab.split("/")[1]] : ["*", lab];
    const pattern = told.pictures[front];
    if (!pattern) return [];
    const its = (ends) => ends.map((end) => ({ lab, end, path: `${pattern.replace("*", name)}${end}` })).map((it) => ({ ...it, commit: where(it.path) }));
    const stills = [["-dark.webp", "-light.webp"], [".webp"], [".svg"]].map(its).find((all) => all.every(({ commit }) => commit));
    if (!stills) return [];
    const clips = its(stills.map(({ end }) => end.replace(/\w+$/, "mp4")));
    return [...stills, ...(clips.every(({ commit }) => commit) ? clips : [])];
  });
}

/** Takes a picture or a clip as it is, or makes a smaller one of it. */
async function fit(from, to) {
  const clip = to.endsWith(".mp4"), [width, height] = clip ? CLIP : STILL;
  const { stdout } = await run("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=codec_name,width", "-of", "csv=p=0", from]);
  const [codec, wide] = stdout.trim().split(",");
  if (codec !== (clip ? "h264" : "webp") || !(Number(wide) > 0)) throw new Error(`it is no ${clip ? "clip in H.264" : "picture in WebP"}`);
  if (Number(wide) <= CLIP[0]) return run("cp", [from, to]);
  const small = `scale=${width}:${height}:flags=lanczos:force_original_aspect_ratio=increase,crop=${width}:${height}`;
  return run("ffmpeg", ["-v", "error", "-y", "-i", from, ...(clip
    ? ["-an", "-vf", `${small},fps=30`, "-c:v", "libx264", "-threads", "2", "-preset", "slower", "-crf", "26", "-refs", "4", "-pix_fmt", "yuv420p", "-movflags", "+faststart"]
    : ["-frames:v", "1", "-vf", small, "-c:v", "libwebp", "-quality", "80", "-compression_level", "6"]), to]);
}

/**
 * All kits, as `{ said, pictures, built, notes }`: `said` has the kit.json of each by its name, `pictures` the names of its pictures and clips on the page by lab, `built` the
 * commits that they are from, and `notes` what the build should say but does not stop for. With `out`, the pictures and clips are put in `out`/pictures/.
 */
export async function gather({ out } = {}) {
  const into = mkdtempSync(join(tmpdir(), "kits-"));
  try {
    const faults = [], notes = [], all = {};
    for (const { name } of kits) {
      try { all[name] = fetched(name, into); } catch (error) { faults.push(error.message); }
    }
    if (faults.length) throw new Error(faults.join("\n"));
    const pictures = {}, jobs = [];
    for (const { name, site } of kits) {
      const { told, at, git, thrice } = all[name];
      pictures[name] = {};
      for (const it of site ? found(all[name]) : []) {
        const file = `${name.toLowerCase()}-${it.lab.replace("/", "--")}${it.end}`; // two hyphens, which no lab's name has: xr/demo and xr-demo are two labs
        // The dark picture of a lab "foo" is foo-dark.webp, and so is the only picture of a lab "foo-dark".
        const other = jobs.find((job) => job.file === file);
        if (other) {
          faults.push(`${name}: ${other.lab} and ${it.lab} would both have the picture ${it.path}: one of the two labs needs another name`);
          continue;
        }
        (pictures[name][it.lab] ??= []).push(file);
        jobs.push({ ...it, name, at, git, thrice, file });
      }
      if (site) for (const lab of Object.keys(told.labs).filter((lab) => !pictures[name][lab])) {
        const where = (told.pictures[lab.includes("/") ? `${lab.split("/")[0]}/*` : "*"] ?? "").replace("*", lab.split("/").at(-1));
        const what = where ? `no picture at ${where}.webp, or at ${where}-dark.webp and ${where}-light.webp, on the commit in its assets-only.lock` : `no place in "pictures" in its kit.json`;
        if ((told.featured ?? Object.keys(told.labs).slice(0, 4)).includes(lab)) faults.push(`${name}: ${lab} is featured, and has ${what}`);
        else notes.push(`${name}: ${lab} has ${what}, so it stands on the page without one`);
      }
      for (const [to, title] of Object.entries(told.elsewhere ?? {})) {
        const [there, lab] = apart(to), its = all[there].told.labs[lab];
        if (!its) notes.push(`${name}: its pages lead to ${to}, which ${there} doesn't have`);
        else if (its.title !== title) notes.push(`${name}: its pages call ${to} "${title}", and ${there} calls it "${its.title}"`);
      }
    }
    if (faults.length) throw new Error(faults.join("\n"));
    if (out) await place(jobs, join(out, "pictures"));
    const built = Object.fromEntries(kits.map(({ name }) => [name, { main: all[name].main, assets: all[name].assets }]));
    return { said: Object.fromEntries(kits.map(({ name }) => [name, all[name].told])), pictures, built, notes };
  } finally {
    rmSync(into, { recursive: true, force: true });
  }
}

async function place(jobs, folder) {
  mkdirSync(folder, { recursive: true });
  // All files of a commit at once, which a clone without its files fetches together.
  for (const { name, at, git, thrice, commit } of new Map(jobs.map((it) => [`${it.name} ${it.commit}`, it])).values()) {
    const here = join(at, "..", `${name}-${commit}`);
    mkdirSync(here);
    thrice("its pictures could not be fetched", () => git(`--work-tree=${here}`, "checkout", "--quiet", commit, "--", ...jobs.filter((it) => it.commit === commit && it.name === name).map(({ path }) => path)));
  }
  const left = [...jobs], faults = new Set();
  await Promise.all(Array.from({ length: Math.max(1, Math.ceil(availableParallelism() / 2)) }, async () => {
    for (let it; (it = left.shift());) {
      const from = join(it.at, "..", `${it.name}-${it.commit}`, it.path), to = join(folder, it.file);
      try {
        if (it.end === ".svg") {
          if (/<script|\son\w+\s*=|javascript:|<foreignObject/i.test(execFileSync("cat", [from], { maxBuffer: 64e6 }).toString())) throw new Error("a drawing may not have a script");
          await run("cp", [from, to]);
        } else await fit(from, to);
        if (!existsSync(to) || !statSync(to).size) throw new Error("nothing came out");
      } catch (error) {
        faults.add(error.code === "ENOENT" ? `${error.path} is not installed: the page needs ffmpeg to make its pictures` : `${it.name}: ${it.path}: ${said(error)}`);
      }
    }
  }));
  if (faults.size) throw new Error([...faults].join("\n"));
}
