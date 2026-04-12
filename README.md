# NanoBanana

AI creative pipeline for image generation, video composition, and ad
campaign production. Multi-provider abstraction over Gemini (Imagen 4),
Flux, and Veo 3.1 — with a pure-functional NLE timeline editor for
sequencing the output.

![CI](https://github.com/openarmsconsult2026-stack/nanobanana/actions/workflows/ci.yml/badge.svg)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-16-black.svg)](https://nextjs.org)

## What it does

- **Image generator** — Imagen 4 (Fast/Standard/Ultra), Flux 2
  (Dev/Pro), and Gemini native generation behind a unified UI. Pick a
  model, type a prompt, get an image.
- **Script writer** — Gemini Flash prompt engineering: enhance single
  prompts, batch-refine 3-20 at once, or generate full storyboards
  with scene descriptions and durations.
- **Ad Studio** — 5-step campaign wizard: client brief, AI storyboard,
  image generation, optional Veo 3.1 video clips, preview and export.
  Full project persistence with resume-from-any-step.
- **Video editor** — NLE timeline for composing generated assets into
  a final video. Drag clips between tracks, trim, adjust audio,
  render via Remotion.
- **Gallery** — browse all generated images with model/prompt metadata,
  filter by date and dimensions, download originals.

## Why it's interesting (if you're here from GitHub)

### 1. Pure-functional timeline abstraction

[`lib/timeline.ts`](./lib/timeline.ts) models an NLE timeline as
immutable data. Every operation — `addClip`, `moveClip`, `trimClip`,
`removeClip`, `recalcDuration` — returns a new timeline without
mutating the input. This means:

- **Undo is free.** Keep a stack of previous states; pop to undo.
- **Serialization is trivial.** The entire timeline is a plain object
  that round-trips through `JSON.stringify` → `JSON.parse`.
- **Testing is straightforward.** No mocks, no setup, no teardown —
  just `expect(addClip(timeline, trackId, clip).tracks[0].clips)`.

See [`lib/__tests__/timeline.test.ts`](./lib/__tests__/timeline.test.ts)
for the full test suite (9 tests covering add, move, remove, trim,
duration recalc, and immutability guarantees).

The tradeoff: every mutation creates a shallow copy of the tracks array.
For a timeline with hundreds of clips this could matter — but for
30-scene ad campaigns it's imperceptible, and the simplicity payoff
is worth it.

### 2. Rollback-safe project persistence

[`lib/adProjects.ts`](./lib/adProjects.ts) implements CRUD for ad
campaigns with non-blocking auto-save. Projects save at every step
(storyboard generated, image generated, video generated) so a crash
or browser close never loses more than the in-flight operation.

The file-based persistence (`output/ad-projects.json`, gitignored) is
intentionally simple — the same "JSON file, no DB" philosophy as
my [project-manager](https://github.com/openarmsconsult2026-stack/project-manager)
repo, for the same reason: single-operator tools don't need migration
frameworks.

### 3. Multi-provider AI abstraction

The API routes in `app/api/` abstract over three image generation
providers (Imagen 4, Flux, Gemini native) and one video provider
(Veo 3.1). The front end doesn't know which provider is generating —
it sends a prompt and model name, gets back a URL. Switching providers
is a dropdown change, not a code change.

Provider-specific quirks (Imagen returns base64 PNGs, Flux returns
URLs, Veo requires async polling) are handled per-route so the
components stay clean.

## Stack

- **Next.js 16** (App Router) — routes, API, SSR
- **TypeScript 5** strict mode
- **Tailwind CSS 4** — with CSS variables for dark theme
- **Google Gemini** — Imagen 4 (image gen), Flash (prompt engineering),
  Veo 3.1 (video gen)
- **Flux** (via api.airforce) — alternative image generation
- **Remotion** — programmatic video rendering (in `remotion/`)
- **dnd-kit** — drag-and-drop for timeline clips
- **Vitest** — unit tests for the timeline abstraction

## Running locally

```bash
cp .env.example .env.local
# Add your Gemini API key (required for Imagen/Flash/Veo)
# Optionally add FAL_KEY for Flux generation

npm install
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000). The Script Writer
and Gemini-powered features need a `GEMINI_API_KEY`. Flux generation
needs a `FAL_KEY`. The UI disables unavailable providers when keys
are missing.

```bash
npm test         # vitest (timeline unit tests)
npm run lint     # eslint
npm run build    # production build
```

### Remotion (video rendering)

The `remotion/` directory contains Remotion compositions for rendering
final videos. It has its own `package.json` and `node_modules` — install
separately:

```bash
cd remotion && npm install
npx remotion studio   # opens Remotion Studio at localhost:3100
```

## Security

- **All API keys are server-side only.** `GEMINI_API_KEY` and `FAL_KEY`
  are read in API routes, never prefixed with `NEXT_PUBLIC_`, never
  bundled into client JavaScript.
- **No secrets in source or git history.** `.env.local` is gitignored.
  Pre-commit `gitleaks` scan on every commit.
- **Threat model:** single-operator localhost tool. See
  [SECURITY.md](./SECURITY.md) for the full write-up.
- **Reporting issues:** email `openarmsconsult2026@gmail.com` with
  subject `security: nanobanana`.

## License

[MIT](./LICENSE).
