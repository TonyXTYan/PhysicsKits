# PhysicsKits

The hub for Tony Yan's physics kits: simulations, calculations and interactive labs, one repository for each subject.
Each kit is developed in its own repository. This one holds all of them as git submodules, so that one clone gets a set of
versions to use side by side.

Every lab of every kit is on one page: https://tonyxtyan.github.io/PhysicsKits/

## The kits

Project status as of 29 December 2026; site links updated 1 January 2027. How many labs each has is on the page:

| Kit | Subject | State | Site |
| --- | --- | --- | --- |
| [QMKit](https://github.com/TonyXTYan/QMKit) | Quantum mechanics | Early, version 0.1.0. Labs, and the library in JavaScript, Python and Rust, and in part in Julia and the Wolfram Language | [Labs](https://tonyxtyan.github.io/QMKit/) |
| [SRKit](https://github.com/TonyXTYan/SRKit) | Special relativity | Version 0.3.0. A Rust engine with JavaScript and Python bindings, and labs | [Labs](https://tonyxtyan.github.io/SRKit/) |
| [GRKit](https://github.com/TonyXTYan/GRKit) | General relativity: black holes, light rays and what an observer sees | Early. Rust libraries and renderers, and labs | [Labs](https://tonyxtyan.github.io/GRKit/) |
| [EMKit](https://github.com/TonyXTYan/EMKit) | Electromagnetism: waves, optics, antennas and magnetic resonance | A JavaScript library and labs | [Labs](https://tonyxtyan.github.io/EMKit/) |
| [ThermoKit](https://github.com/TonyXTYan/ThermoKit) | Thermodynamics and statistical mechanics | Labs in one page that also works offline | [Labs](https://tonyxtyan.github.io/ThermoKit/) |
| [CMKit](https://github.com/TonyXTYan/CMKit) | Classical mechanics: pendulums, orbits, many bodies, billiards, collisions and spinning bodies | Early. A JavaScript library, most of it in Python, Rust, Julia and the Wolfram Language too | [Labs](https://tonyxtyan.github.io/CMKit/) |
| [MathKit](https://github.com/TonyXTYan/MathKit) | Mathematics, filed by subject and starting with mathematics for physics | Early. A JavaScript library, most of it in Python, Rust, Julia and the Wolfram Language too | [Labs](https://tonyxtyan.github.io/MathKit/) |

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

https://tonyxtyan.github.io/PhysicsKits/ is built from the kits as they are, and nothing about a lab is kept here. `tools/kits.mjs` takes two things from each
kit's own repository: `kit.json` on its `main`, which has its words, its numbers, its labs and the four that it features, and the pictures of its labs from
its branch `assets-only`, at the commit that its `assets-only.lock` names. The submodules above have no part in it.

**To add a lab**, describe it in the `kit.json` of its kit and put its picture where that file says, as the kit's own guide has it. Once that is on the kit's
`main`, the lab is on the page with the next build. The [README of the shared pages](tools/pages/README.md#what-a-kit-says-about-itself) says what goes in a `kit.json`.

**To build it now**, open [Pages under Actions](https://github.com/TonyXTYan/PhysicsKits/actions/workflows/pages.yml) and press **Run workflow**. It also runs once a
night, and after each change here. GitHub stops the nightly run once nothing has been committed here for 60 days, and then has a button on the same page that turns it on again.

If something is wrong in a kit, the build stops and says what it is, and the page that is live stays as it was: a `kit.json` with a fault, a kit or a commit that can't be
fetched, a file that is no picture, or a featured lab without one. Any other lab without a picture stands on the page without it, and the run has a warning.
[`built-from.json`](https://tonyxtyan.github.io/PhysicsKits/built-from.json) beside the page says which commit of each kit it is from.

What still needs a change here is the page itself: its look and its words in `tools/site.mjs`, a new kit, or the first site of a kit that has none. The look that all kits
share is in `tools/pages/`, taken from the branch [`labs-shared`](https://github.com/TonyXTYan/TonyXTYan.github.io/tree/labs-shared/pages) at one commit, and so is the list of
the kits, `kits.json`. Nothing in that folder is changed here: `node tools/pages/take.mjs CHECKOUT COMMIT` takes a newer one.

```sh
node tools/site.mjs site            # builds the page into site/, which takes a minute. It needs git and ffmpeg
node --test tests/*.test.mjs        # its rules, with small kits made for the tests
KITS_FROM=file:///tmp/kits/ node tools/site.mjs site   # from clones in /tmp/kits/, to try a change in a kit before it is merged
KITS_BRANCH=NAME node tools/site.mjs site              # from the branch NAME of every kit
```

Pictures were kept here until December 2026, on the branch [`assets-only`](https://github.com/TonyXTYan/PhysicsKits/tree/assets-only). The page doesn't use it any more, but older versions
of the page need it, so it stays as it is.

This repository is under the [MIT licence](LICENSE). Each kit has its own licence file.
