# mfmrocks

The [mfm.rocks](https://mfm.rocks) showcase site for the `mfm-js` engine.

## Stack

- Astro static site generation
- Vue client islands
- Pixi rendering for the simulator canvases
- Sass styling

## Routes

- `/` — interactive MFM simulator
- `/lemmings/` — MFM Lemmings
- `/mfm-next/` — experimental shared-memory parallel engine and element studio
- `/v1/` — archived static version of the original site, served from `public/v1`

## Development

Use the root repository commands whenever possible:

```sh
npm run dev
npm run build
npm run preview
```

From this directory, `npm run dev`, `npm run build`, and `npm run preview` also work because the directory is an npm workspace. `mfm-js` is linked with `file:../mfm-js`; build the engine first when working from a fresh checkout.

## Static deployment

`npm run build` builds the experimental `mfm-next` browser bundle into `public/mfm-next` before running `astro build`; those generated files are intentionally gitignored and are copied into `dist` during the Astro build. `public/_headers` configures Netlify cross-origin isolation for `/mfm-next` and `/mfm-next/*`, which is required for the demo's `SharedArrayBuffer` workers.
