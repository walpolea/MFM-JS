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
- `/v1/` — archived static version of the original site, served from `public/v1`

## Development

Use the root repository commands whenever possible:

```sh
npm run dev
npm run build
npm run preview
```

From this directory, `npm run dev`, `npm run build`, and `npm run preview` also work because the directory is an npm workspace. `mfm-js` is linked with `file:../mfm-js`; build the engine first when working from a fresh checkout.
