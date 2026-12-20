# MFM-JS (v2)

A movable feast machine simulator built in JavaScript. This repository is an npm-workspaces monorepo containing the simulation engine and the [mfm.rocks](https://mfm.rocks) showcase site.

## Projects

| Project | Purpose |
| --- | --- |
| `mfm-js/` | The framework-agnostic MFM engine, built as a Vite library. Its Vite dev server also serves a small standalone demo. |
| `mfmrocks/` | The Astro + Vue + Pixi site that showcases the engine, including the main simulator and MFM Lemmings. |
| `mfm-next/` | The experimental typed-array/parallel next-generation engine; see `mfm-next/ROADMAP.md`. |

## Prerequisites

- Node.js 22.23.4 or newer; Node.js 24 is recommended (`.nvmrc` is provided)
- npm 10 or newer

## Getting started

```sh
git clone https://github.com/walpolea/MFM-JS.git
cd MFM-JS
nvm use # optional, if you use nvm
npm install
npm run build
```

The root install installs both workspaces. The root build intentionally builds `mfm-js` first because `mfmrocks` consumes it as a local file dependency.

## Common commands

Run these from the repository root:

| Command | Action |
| --- | --- |
| `npm run dev` | Start the mfmrocks site at `localhost:4321` |
| `npm run dev:engine` | Start the standalone mfm-js Vite demo |
| `npm run build` | Build the engine and then the site |
| `npm run build:engine` | Build only `mfm-js` to `mfm-js/dist` |
| `npm run build:site` | Build only `mfmrocks` to `mfmrocks/dist` |
| `npm run typecheck` | Run workspace type checks that are configured |
| `npm test` | Build and run the engine smoke tests |
| `npm run bench:engine` | Build and run the engine allocation/throughput benchmark |
| `npm run dev:next` | Start the experimental mfm-next browser demo |
| `npm run bench:next` | Build and run sequential mfm-next benchmarks |
| `npm run bench:next:parallel` | Build and run disjoint-block parallel benchmarks |
| `npm run bench:next:tile` | Build and run batch tile-ownership benchmarks |
| `npm run bench:next:tile:continuous` | Build and run continuous-tile benchmarks |
| `npm run bench:next:tile:matrix` | Build and run the continuous-tile workload/worker/tile benchmark matrix |
| `npm run build:next` | Build the mfm-next library |
| `npm run build:next:demo` | Build the publishable `/mfm-next/` browser demo into `mfmrocks/public/mfm-next` |
| `npm run validate:next:statistical` | Compare sequential and continuous-tile diffusion statistics |
| `npm run preview` | Preview the built mfmrocks site |

The site build runs `build:next:demo` automatically and copies the generated demo into `mfmrocks/dist/mfm-next`. Netlify serves it at `/mfm-next/`; `netlify.toml` fixes the root build command and publish directory, while `mfmrocks/public/_headers` supplies the cross-origin isolation headers required for `SharedArrayBuffer` workers. The generated files are intentionally ignored because they are rebuilt during site deployment.

The continuous-tile matrix compares dense, sparse, and mixed workloads across high-level behavior, declarative programs, handwritten kernels, grid sizes, worker counts, and square/rectangular tile geometry. It reports probes/s, active events/s, mean and per-tile AER, boundary-execution percentage, lock spins, and type conservation. Use `MFM_MATRIX_DURATION_MS`, `MFM_MATRIX_WARMUP_MS`, `MFM_MATRIX_REPS`, `MFM_WIDTH`, `MFM_HEIGHT`, and `MFM_WORKERS` to adjust it; pass `--json` for machine-readable stdout or `--json-out=path` to write a comparison artifact. Interactive browser demos should be paused or closed while benchmarking because their workers otherwise compete for CPU.

For the `mfm-next` browser demo, `?scheduler=tile` is the default continuous mode and `?scheduler=disjoint` uses the older rotating disjoint scheduler. The visible simulation controls adjust fixed-AER speed live (`0` pauses scheduling; the right end is unbounded best effort), manual or viewport-auto-fit rendering zoom, grid dimensions, rectangular tile dimensions or tile counts, layout presets, and worker count. Layout controls reload and restart the scene; they can also be seeded with `width`, `height`, `tilew`, `tileh`, `workers`, `zoom` (including `zoom=auto`), `brush` (`1` for a single site through `5` for radius-4/event-window scale), and `aer` query parameters. Omitting `aer` or using `aer=best` selects unbounded execution, while `aer=0` starts paused and positive values select fixed-rate tile pacing. Use `?elements=/demo/custom-elements.ts` to load the example custom-element module or `?elements=/demo/mfmjs-elements.ts` for the broader legacy mfm-js compatibility catalog; modules must export `elements` with `EMPTY` first and may export `setup(engine, context)`. Use `?elements=studio` or the **Element studio** button for the structured element editor, generated-source editing, scene snapshots, snapshot-carried hot reload, cell inspector, and tile-AER overlay. See `mfm-next/ELEMENTS.md` for the authoring API and `mfm-next/docs/README.md` for the robust-first element-builder guides.

The idea here is not to port MFM to JavaScript, but instead simulate it enough and provide an environment that is easy to quickly get hands-on with robust-first programming.
