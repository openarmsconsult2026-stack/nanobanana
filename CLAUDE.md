# NanoBanana Pro

AI image generation studio with advanced features for creative workflows.

## Tech Stack

- **Next.js 16** (App Router) → http://localhost:3000
- **TypeScript 5.9.3**
- **Tailwind CSS v4**
- **Gemini API** (Imagen 4, Gemini Flash)
- **Flux API** (via api.airforce)

## Project Structure

```
nanobanana/
├── app/
│   ├── page.tsx                    # Main generator (Free/Premium tabs)
│   ├── gallery/page.tsx            # Gallery viewer
│   ├── script-writer/page.tsx       # Prompt enhancement & batch tools
│   ├── ad-studio/
│   │   ├── page.tsx                # Ad campaign wizard (5-step flow)
│   │   └── projects/page.tsx        # Project dashboard with list & delete
│   ├── api/
│   │   ├── generate/route.ts        # Flux image generation
│   │   ├── generate-gemini/route.ts # Imagen 4 & Gemini native image gen
│   │   ├── img2img/route.ts         # Image-to-image transformation
│   │   ├── script-writer/route.ts   # Prompt engineering (Gemini Flash)
│   │   ├── gallery/route.ts         # Gallery CRUD
│   │   ├── generate-veo/route.ts    # Veo 3.1 video generation & polling
│   │   └── ad-projects/route.ts     # Ad project CRUD & persistence
│   └── layout.tsx, globals.css
├── lib/
│   ├── adProjects.ts               # Ad project CRUD layer
│   ├── gallery.ts                  # Gallery persistence
│   └── types.ts                    # Shared types
├── output/
│   └── ad-projects.json            # Project persistence file
├── public/
│   └── generated/
│       ├── ads/                    # Ad campaign assets
│       └── gallery/                # Gallery images
├── .env.local                      # Server-side env (Gemini key, etc.) — gitignored
└── package.json
```

## Features

### Core Generator (`/`)
- **Free tier:** Flux 2 Dev/Pro (1 req/min limit from api.airforce)
- **Premium tier:** Imagen 4 Fast/Standard/Ultra, Gemini native image gen
- Auto-save to `~/Pictures/NanoBanana/` with readable filenames
- Supports aspect ratios: Square, 16:9, 9:16, 4:3

### Script Writer (`/script-writer`)
- **Enhance:** Single prompt refinement via Gemini Flash (FREE)
- **Batch:** 3-20 prompts at once, each refined
- **Storyboard:** 3-15 scene descriptions with durations
- Uses Gemini Flash FREE tier for prompt engineering

### Gallery (`/gallery`)
- Browse all generated images with metadata
- Filter by model, date, dimensions
- Download originals

### Ad Studio (`/ad-studio`)
5-step ad campaign creation wizard with full project persistence:

1. **Client Brief** — Capture business info, brand colors, messaging, tone, CTA, scene count
2. **Storyboard** — AI-generated scene descriptions with editable titles & prompts (via Script Writer API)
3. **Image Generation** — Imagen 4 or Flux image creation with model selection
4. **Video Generation** — Veo 3.1 video clips (optional) with duration settings
5. **Preview & Export** — View all assets, download images/videos individually, save to gallery

#### Project Persistence (`/api/ad-projects`)
- **Storage:** `output/ad-projects.json` — JSON array of projects
- **Auto-save:** At every step (storyboard generation, image generation, video generation, gallery save)
- **Resume:** Load project via `/ad-studio?id=xxx`
- **Dashboard:** `/ad-studio/projects` lists all saved projects with:
  - Thumbnail (first image or brand color)
  - Business name & industry
  - Status badge (Draft, Storyboard, Images, Videos, Complete)
  - Image & video count
  - Created/updated timestamps
  - Delete button

#### CRUD Operations (`lib/adProjects.ts`)
```typescript
// Create new project
POST /api/ad-projects { action: "create", brief }

// Update project (scenes, status, brief)
POST /api/ad-projects { action: "update", id, scenes?, status?, brief? }

// Update single scene
POST /api/ad-projects { action: "update-scene", id, sceneIndex, updates }

// List all projects
GET /api/ad-projects

// Get single project by ID
GET /api/ad-projects?id=xxx

// Delete project
DELETE /api/ad-projects { id }
```

#### Step Indicator (Clickable Navigation)
- Step circles: 1→2→3→4→5
- Completed steps show checkmark and are clickable
- Current step is outlined, future steps are disabled
- Mobile-responsive (hides labels on small screens)

#### Step 5 Preview Features
- **Project summary card:** Business name, industry, scene count, assets generated, cost estimate, brand colors
- **Per-scene cards:** Video player with controls (if video exists), image below video or as main asset
- **Download buttons:**
  - Individual: Per-scene image & video downloads
  - Bulk: "Download All Images" (triggers sequential downloads)
  - Bulk: "Download All Videos" (triggers sequential downloads)
- **Gallery save:** Saves all images to `/gallery` (preserves model, prompt, dimensions)
- **New project button:** Reset wizard for next campaign

## Environment

**Gemini API Key:** Set `GEMINI_API_KEY` in `.env.local` (server-side only — do NOT use `NEXT_PUBLIC_` prefix, which leaks the key to the client bundle). See `.env.example` for the full list of required vars.

**$300 free credits** (90 days from Feb 21, 2026):
- Imagen 4: Fast ($0.02), Standard ($0.04), Ultra ($0.06) per image
- Gemini Flash: FREE (Script Writer, prompt engineering)
- Veo 3.1: Fast ($0.15/sec), Standard ($0.60/sec)

## Key Files & Patterns

### Ad Projects API Route (`app/api/ad-projects/route.ts`)
- Handles POST (create/update/update-scene), GET (list/single), DELETE
- Reads/writes from `output/ad-projects.json`
- Returns JSON with structure: `{ projects?, project?, success?, error? }`

### Save Project Flow
```typescript
// Step 1: Create project on first save
const id = await saveProject({ scenes: rawScenes, status: "storyboard" });

// Step 2-4: Update status & assets as they're generated
await saveProject({ status: "images" });
await saveScene(sceneIndex, { imageUrl: url });
await saveProject({ status: "videos" });
await saveScene(sceneIndex, { videoUrl: url });

// Step 5: Mark complete
await saveProject({ status: "complete" });
```

## Commands

```bash
# Development
npm run dev              # Start Next.js dev server (http://localhost:3000)

# Production build
npm run build && npm run start
```

## Known Patterns & Gotchas

- **Imagen returns PNG as base64:** Always verify with `file` command after saving
- **Auto-save is non-blocking:** Failures silently caught with `.catch(() => {})`
- **Project resume:** Loads project state AND infers current step from status field
- **Video polling:** Veo polling checks every 3 seconds for up to 60 attempts (3 minutes)
- **Cost tracking:** Displayed in preview before video generation, does NOT include already-generated assets

## Future Enhancements

- Video composition (combine scenes into single ad)
- Template library (pre-built briefs)
- Collaboration (share project link)
- Export to video platform (YouTube upload)


# ⚠️ TENANT LOCK — OPEN ARMS ONLY

This project belongs to **Open Arms Consulting**. It must not touch the Zara
Injury Law tenant. A `.tenant` file in this directory activates a PreToolUse
guard that will hard-block crossing commands.

## Correct tenants
- GitHub org  : `openarmsconsult2026-stack`   (NEVER `Zaralaw2026`)
- Supabase org: `mjdhtzjhkljikbolpeto`        (NEVER `hryqsdxkkczagnbcytdp`)
- Vercel team : `open-arms-consults-projects`
- git author  : `openarmsconsult2026@gmail.com`

## Deploying
`vercel --prod` works here — the CLI is authed as this tenant. Deploys are
still required to be scope-explicit if the project is not yet linked.

## Rules
- Never store Zara client data, Clio/CTM exports, or Firm credentials in this
  repo. Zara work belongs in a `zara` tenant project.
- Every sub-agent brief for this project must include this block verbatim.

Check state any time with:  `tenant status`
