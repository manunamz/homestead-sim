<p align="center"><img src="logo/logo.svg" alt="Homestead Sim logo: a jar holding a hen, a plant and a fish" width="160"></p>

# Homestead Sim

[![underhood: no magic](https://underhood-badge.netlify.app/badges/code-only.svg)](https://underhood-badge.netlify.app)

A garden, aquarium and pasture simulator. Pick species, set the conditions, run time forward, and see whether the system settles or spirals.

## Install

Needs Node 22 and Yarn 4 (`corepack enable` provides it).

```bash
$ yarn install
```

## Use

```bash
$ yarn build
```

Then open `dist/index.html` in a browser. It is a single file, but it loads three.js and its fonts from the web, so it needs an internet connection.

`yarn test`, `yarn lint` and `yarn format` check the code, and `yarn ci` runs them all. The code rules are in [docs/CODE.md](docs/CODE.md), and the project's own lint rules are in `lint/`.

## System

- `src/data/`: species, settings, presets and field notes.
- `src/sim/`: the three engines, with no page or drawing code. The same seed always gives the same run.
- `src/money/`: prices and the bill.
- `src/ui/`: the page around the scene.
- `src/scene/`: the three.js scene.
- `src/page/`: the html template and stylesheet the build fills in.
- `lint/`: the house eslint rules and the shared-types check.

Open work is in [docs/ISSUES.md](docs/ISSUES.md), and sources are in [docs/REFERENCES.md](docs/REFERENCES.md).
