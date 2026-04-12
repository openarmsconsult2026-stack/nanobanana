import { NextRequest, NextResponse } from "next/server";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";
import path from "path";

const GALLERY_FILE = path.join(process.cwd(), "output", "gallery.json");
const PUBLIC_DIR = path.join(process.cwd(), "public", "generated");
const SAVE_DIR = path.join(process.env.HOME || "/tmp", "Pictures", "NanoBanana");

const VALID_MODELS = [
  "flux-2-dev",
  "flux-2-pro",
  "flux-2-flex",
  "flux-2-klein-4b",
  "flux-2-klein-9b",
];

function ensureDir(dir: string) {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

function loadGallery() {
  if (!existsSync(GALLERY_FILE)) return [];
  try {
    return JSON.parse(readFileSync(GALLERY_FILE, "utf-8"));
  } catch (error) {
    console.error("Failed to parse gallery.json:", error);
    return [];
  }
}

function saveGallery(items: unknown[]) {
  ensureDir(path.dirname(GALLERY_FILE));
  writeFileSync(GALLERY_FILE, JSON.stringify(items, null, 2));
}

export async function POST(req: NextRequest) {
  try {
    let body;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const { prompt, negativePrompt, width, height, model, seed } = body;

    if (!prompt || !prompt.trim()) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
    }

    // Validate prompt length
    if (prompt.trim().length > 2000) {
      return NextResponse.json(
        { error: "Prompt must be 2000 characters or less" },
        { status: 400 }
      );
    }

    // Validate negative prompt length
    if (negativePrompt && negativePrompt.trim().length > 1000) {
      return NextResponse.json(
        { error: "Negative prompt must be 1000 characters or less" },
        { status: 400 }
      );
    }

    // Validate width and height
    const w = width || 1024;
    const h = height || 1024;

    if (typeof w !== "number" || w < 256 || w > 2048 || !Number.isInteger(w)) {
      return NextResponse.json(
        { error: "Width must be an integer between 256 and 2048" },
        { status: 400 }
      );
    }

    if (typeof h !== "number" || h < 256 || h > 2048 || !Number.isInteger(h)) {
      return NextResponse.json(
        { error: "Height must be an integer between 256 and 2048" },
        { status: 400 }
      );
    }

    // Validate model
    if (!VALID_MODELS.includes(model)) {
      return NextResponse.json(
        {
          error: `Invalid model. Must be one of: ${VALID_MODELS.join(", ")}`,
        },
        { status: 400 }
      );
    }

    // Validate seed
    if (seed !== undefined && seed !== null) {
      if (
        typeof seed !== "number" ||
        !Number.isInteger(seed) ||
        seed < 0 ||
        seed >= 2147483647
      ) {
        return NextResponse.json(
          {
            error: "Seed must be a non-negative integer less than 2147483647",
          },
          { status: 400 }
        );
      }
    }

    const validModel = model;
    const usedSeed =
      seed !== undefined && seed !== null
        ? seed
        : Math.floor(Math.random() * 2147483647);

    const apiBody: Record<string, unknown> = {
      model: validModel,
      prompt: prompt.trim(),
      size: `${w}x${h}`,
      response_format: "b64_json",
    };

    if (negativePrompt?.trim()) {
      apiBody.negative_prompt = negativePrompt.trim();
    }

    apiBody.seed = usedSeed;

    const apiRes = await fetch("https://api.airforce/v1/images/generations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(apiBody),
    });

    if (!apiRes.ok) {
      const errData = await apiRes.json().catch(() => ({}));
      const msg =
        (errData as { error?: { message?: string } }).error?.message ||
        apiRes.statusText;
      throw new Error(msg);
    }

    const data = await apiRes.json();

    // API returns 200 even for errors (e.g. rate limits) — check error field first
    if ((data as { error?: { message?: string } }).error) {
      throw new Error(
        (data as { error?: { message?: string } }).error!.message || "API error"
      );
    }

    const b64 = (data as { data: { b64_json: string }[] }).data?.[0]?.b64_json;

    if (!b64) {
      throw new Error("No image data returned from API");
    }

    // Save image to public/generated/ for local serving
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const filename = `${id}.jpg`;
    const imageBuffer = Buffer.from(b64, "base64");
    ensureDir(PUBLIC_DIR);
    writeFileSync(path.join(PUBLIC_DIR, filename), imageBuffer);

    // Auto-save to ~/Pictures/NanoBanana/ with readable name
    const slug = prompt.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 50).replace(/-$/, "");
    const readableName = `${slug}_${validModel}_${w}x${h}_${id}.jpg`;
    ensureDir(SAVE_DIR);
    writeFileSync(path.join(SAVE_DIR, readableName), imageBuffer);

    const localUrl = `/generated/${filename}`;

    // Save to gallery
    const items = loadGallery();
    items.unshift({
      id,
      url: localUrl,
      prompt: prompt.trim(),
      model: validModel,
      width: w,
      height: h,
      seed: usedSeed,
      createdAt: new Date().toISOString(),
    });
    saveGallery(items);

    return NextResponse.json({
      success: true,
      id,
      url: localUrl,
      prompt: prompt.trim(),
      model: validModel,
      width: w,
      height: h,
      seed: usedSeed,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Generation error:", message);
    const isDev = process.env.NODE_ENV === "development";
    const clientMessage = isDev ? message : "Image generation failed. Please try again.";
    return NextResponse.json({ error: clientMessage }, { status: 500 });
  }
}
