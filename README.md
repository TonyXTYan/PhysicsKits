# PhysicsKits

The hub for Tony Yan's physics kits: simulations, calculations and interactive labs, one repository for each subject.
Each kit is developed in its own repository. This one holds all of them as git submodules, so that one clone gets a set of
versions to use side by side.

Every lab of every kit is on one page: https://tonyxtyan.github.io/PhysicsKits/

## The kits

Where each one stands on its `main` branch, 29 December 2026:

| Kit | Subject | State | Site |
| --- | --- | --- | --- |
| [QMKit](https://github.com/TonyXTYan/QMKit) | Quantum mechanics | Early, version 0.1.0. 72 labs, with the library in JavaScript, Python and Rust, and in part in Julia and the Wolfram Language | [Labs](https://tonyxtyan.github.io/QMKit/) |
| [SRKit](https://github.com/TonyXTYan/SRKit) | Special relativity | Version 0.3.0. A Rust engine with JavaScript and Python bindings, and 22 labs | [Labs](https://tonyxtyan.github.io/SRKit/) |
| [GRKit](https://github.com/TonyXTYan/GRKit) | General relativity: black holes, light rays and what an observer sees | Early. Rust libraries and renderers, and 6 labs | [Labs](https://tonyxtyan.github.io/GRKit/) |
| [EMKit](https://github.com/TonyXTYan/EMKit) | Electromagnetism: waves, optics, antennas and magnetic resonance | A JavaScript library and 10 labs | [Labs](https://tonyxtyan.github.io/EMKit/) |
| [ThermoKit](https://github.com/TonyXTYan/ThermoKit) | Thermodynamics and statistical mechanics | 23 labs in one page that also works offline | [Labs](https://tonyxtyan.github.io/ThermoKit/) |
| [CMKit](https://github.com/TonyXTYan/CMKit) | Classical mechanics: pendulums, orbits, many bodies, billiards, collisions and spinning bodies | Early. A JavaScript library, most of it in Python, Rust, Julia and the Wolfram Language too | None yet |
| [MathKit](https://github.com/TonyXTYan/MathKit) | Mathematics, filed by subject and starting with mathematics for physics | Early. A JavaScript library, most of it in Python, Rust, Julia and the Wolfram Language too | None yet |

Nothing is on PyPI, npm or crates.io yet. Each kit's README says how to use it.

Proofs in Lean are kept apart, in the `physlib_` libraries. Their hub is
[physlib_Extensions](https://github.com/TonyXTYan/physlib_Extensions).

## Get them all

```sh
git clone --recurse-submodules https://github.com/TonyXTYan/PhysicsKits
```

With every kit's history, that takes about 460 MB on disk.

In a clone made without `--recurse-submodules`, the kits' folders are empty. This fills them, and also brings them up to date
after a `git pull`:

```sh
git submodule update --init --recursive
```

To get a single kit, name it: `git submodule update --init --recursive QMKit`.

## Move the kits forward

A submodule stays at one commit until somebody moves it, so the kits here can be behind their own repositories. To take the
newest `main` of each:

```sh
git submodule update --init --remote
git diff --submodule
git commit -am "Move the kits to their newest main"
git submodule update --init --recursive
```

The last line brings the copy of SRKit inside GRKit to the commit that GRKit asks for. After a move, check that the table above
still holds.

## The page of all kits

`node tools/site.mjs site` builds https://tonyxtyan.github.io/PhysicsKits/ into the folder `site/`, and `node --test tests/*.test.mjs` checks it. A push
to `main` publishes it. The list of labs and the look come from `tools/pages/`, which all the kits share: they are taken from the branch
[`labs-shared`](https://github.com/TonyXTYan/TonyXTYan.github.io/tree/labs-shared/pages) at one commit, and nothing in that folder is changed here.
`node tools/pages/take.mjs CHECKOUT COMMIT` takes a newer one. A new lab goes into `pages/labs.json` on that branch first. The pictures and
clips are on the branch [`assets-only`](https://github.com/TonyXTYan/PhysicsKits/tree/assets-only), at the commit that `assets-only.lock` names, so
that `main` stays small. Every lab has a still, 480 by 300, which a search shows, and most have a clip of the same name, 640 by 400 at 30 frames a
second with no sound. The labs that look different in dark and in light have two of each, which end in `-dark` and `-light`. A new lab in
`labs.json` needs its still before the page builds. To add or change them:

```sh
git fetch origin assets-only
git worktree add -B assets-only ../physicskits-assets origin/assets-only
cp KIT-LAB.mp4 KIT-LAB.webp ../physicskits-assets/pictures/
git -C ../physicskits-assets add pictures && git -C ../physicskits-assets commit -m "A new clip of LAB"
git -C ../physicskits-assets push origin assets-only
git -C ../physicskits-assets rev-parse HEAD > assets-only.lock
```

Then commit the lock. Only ever add commits to `assets-only`: older versions of the page still need theirs.

This repository is under the [MIT licence](LICENSE). Each kit has its own licence file.
