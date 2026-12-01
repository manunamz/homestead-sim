<p align="center"><img src="logo/logo.svg" alt="Homestead Sim logo: a jar holding a hen, a plant and a fish" width="160"></p>

# Homestead Sim

[![underhood: no magic](https://underhood-badge.netlify.app/badges/code-only.svg)](https://underhood-badge.netlify.app)

[![Demo: a first raised bed growing through the season, a planted tank of rasboras and corydoras, then a small homestead of ewes, hens, a guardian dog and barn cats on rotated paddocks, scrolling through its verdict, bill and charts, and opening the expanded viewer](media/demo.webp)](media/demo.mp4)

A garden, aquarium and pasture simulator. Pick species, set the conditions, run time forward, and see whether the system settles or spirals.

## Install

Needs Node 22 and Yarn 4 (`corepack enable` provides it).

```bash
$ yarn install
```

## Use

```bash
$ yarn start
```

Then open http://localhost:5187 (`PORT=8080 yarn start` for another port). The page is rebuilt when a source file changes; refresh to see it.

`yarn build` writes just the page, `dist/index.html`, which opens in a browser without a server. It is a single file, but it loads three.js and its fonts from the web, so it needs an internet connection.

`yarn test`, `yarn lint` and `yarn format` check the code, and `yarn ci` runs them all. The code rules are in [docs/CODE.md](docs/CODE.md), and the project's own lint rules are in `lint/`.

## System

- `src/data/`: species, settings, presets and field notes.
- `src/sim/`: the three engines, with no page or drawing code. The same seed always gives the same run.
- `src/money/`: prices and the bill.
- `src/ui/`: the page around the scene.
- `src/scene/`: the three.js scene.
- `src/page/`: the html template and stylesheet the build fills in.
- `lint/`: the house eslint rules and the shared-types check.
- `scripts/`: the dev server behind `yarn start`.

Open work is in [docs/ISSUES.md](docs/ISSUES.md), and sources are in [docs/REFERENCES.md](docs/REFERENCES.md).
