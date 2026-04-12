import { NextRequest, NextResponse } from "next/server";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";
import path from "path";

const PRESETS_FILE = path.join(process.cwd(), "output", "presets.json");

interface Preset {
  id: string;
  name: string;
  model: string;
  sizeIdx: number;
  seed?: number;
  promptPrefix: string;
  negativePrompt: string;
  builtIn?: boolean;
}

const BUILT_IN_PRESETS: Preset[] = [
  {
    id: "cinematic",
    name: "Cinematic",
    model: "flux-2-pro",
    sizeIdx: 5,
    promptPrefix: "cinematic shot, dramatic lighting, film grain, shallow depth of field, ",
    negativePrompt: "cartoon, anime, illustration, low quality",
    builtIn: true,
  },
  {
    id: "anime",
    name: "Anime",
    model: "flux-2-flex",
    sizeIdx: 2,
    promptPrefix: "anime style, studio ghibli inspired, vibrant colors, detailed illustration, ",
    negativePrompt: "photorealistic, photo, 3d render",
    builtIn: true,
  },
  {
    id: "photorealistic",
    name: "Photorealistic",
    model: "flux-2-pro",
    sizeIdx: 2,
    promptPrefix: "ultra photorealistic, DSLR photography, 85mm lens, f/1.8, sharp focus, 8k, ",
    negativePrompt: "cartoon, painting, illustration, drawing, anime",
    builtIn: true,
  },
  {
    id: "oil-painting",
    name: "Oil Painting",
    model: "flux-2-dev",
    sizeIdx: 2,
    promptPrefix: "oil painting style, rich textures, visible brushstrokes, classical art, ",
    negativePrompt: "photo, digital art, 3d render, cartoon",
    builtIn: true,
  },
  {
    id: "watercolor",
    name: "Watercolor",
    model: "flux-2-flex",
    sizeIdx: 2,
    promptPrefix: "watercolor painting, soft washes, delicate colors, paper texture, artistic, ",
    negativePrompt: "photo, digital, sharp edges, 3d",
    builtIn: true,
  },
  {
    id: "pixel-art",
    name: "Pixel Art",
    model: "flux-2-dev",
    sizeIdx: 0,
    promptPrefix: "pixel art style, 16-bit retro game aesthetic, clean pixels, vibrant palette, ",
    negativePrompt: "photorealistic, smooth, high resolution, blurry",
    builtIn: true,
  },
];

const VALID_MODELS = ["flux-2-dev", "flux-2-flex", "flux-2-pro"];

function ensureDir() {
  const dir = path.dirname(PRESETS_FILE);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

function loadUserPresets(): Preset[] {
  if (!existsSync(PRESETS_FILE)) return [];
  try {
    return JSON.parse(readFileSync(PRESETS_FILE, "utf-8"));
  } catch (error) {
    console.error("Failed to parse presets data:", error);
    return [];
  }
}

function saveUserPresets(presets: Preset[]) {
  ensureDir();
  writeFileSync(PRESETS_FILE, JSON.stringify(presets, null, 2));
}

export async function GET() {
  const userPresets = loadUserPresets();
  return NextResponse.json({ presets: [...BUILT_IN_PRESETS, ...userPresets] });
}

export async function POST(req: NextRequest) {
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { name, model, sizeIdx, seed, promptPrefix, negativePrompt } = body;

  if (!name) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }

  const finalModel = model || "flux-2-dev";
  if (!VALID_MODELS.includes(finalModel)) {
    return NextResponse.json({ error: "Invalid model" }, { status: 400 });
  }

  const preset: Preset = {
    id: `custom-${Date.now()}`,
    name,
    model: finalModel,
    sizeIdx: sizeIdx ?? 2,
    seed: seed || undefined,
    promptPrefix: promptPrefix || "",
    negativePrompt: negativePrompt || "",
  };

  const presets = loadUserPresets();
  presets.push(preset);
  saveUserPresets(presets);

  return NextResponse.json({ success: true, preset });
}

export async function DELETE(req: NextRequest) {
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { id } = body;
  if (!id) {
    return NextResponse.json({ error: "ID required" }, { status: 400 });
  }

  if (BUILT_IN_PRESETS.some((p) => p.id === id)) {
    return NextResponse.json({ error: "Cannot delete built-in preset" }, { status: 403 });
  }

  const presets = loadUserPresets();
  const filtered = presets.filter((p) => p.id !== id);
  saveUserPresets(filtered);

  return NextResponse.json({ success: true });
}
