import { NextRequest, NextResponse } from "next/server";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";
import path from "path";

const GALLERY_FILE = path.join(process.cwd(), "output", "gallery.json");
const PUBLIC_DIR = path.join(process.cwd(), "public", "generated");
const SAVE_DIR = path.join(process.env.HOME || "/tmp", "Pictures", "NanoBanana");

// Imagen 4 models
const IMAGEN_MODELS = [
  "imagen-4.0-fast-generate-001",
  "imagen-4.0-generate-001",
  "imagen-4.0-ultra-generate-001",
];

// Gemini native image generation models
const GEMINI_IMAGE_MODELS = [
  "gemini-2.5-flash-image",
  "gemini-2.5-flash-image",
  "gemini-3-pro-image-preview",
];

const ALL_VALID_MODELS = [...IMAGEN_MODELS, ...GEMINI_IMAGE_MODELS];

const ASPECT_RATIO_MAP: Record<string, [number, number]> = {
  "1:1": [1024, 1024],
  "3:4": [768, 1024],
  "4:3": [1024, 768],
  "9:16": [576, 1024],
  "16:9": [1024, 576],
};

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

function isImagenModel(model: string): boolean {
  return IMAGEN_MODELS.includes(model);
}

function isGeminiImageModel(model: string): boolean {
  return GEMINI_IMAGE_MODELS.includes(model);
}

async function callImagenAPI(
  prompt: string,
  model: string,
  aspectRatio: string,
  apiKey: string
): Promise<string> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 60000);

  try {
    const requestBody = {
      instances: [{ prompt }],
      parameters: {
        sampleCount: 1,
        aspectRatio,
      },
    };

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:predict`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      }
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(
        `Imagen API error: ${response.status} ${JSON.stringify(errorData)}`
      );
    }

    const data = await response.json();

    // Handle both response formats
    let b64: string | null = null;

    // Format 1: { "predictions": [{ "bytesBase64Encoded": "..." }] }
    if (
      (data as { predictions?: { bytesBase64Encoded?: string }[] }).predictions?.[0]?.bytesBase64Encoded
    ) {
      b64 = (data as { predictions: { bytesBase64Encoded: string }[] }).predictions[0].bytesBase64Encoded;
    }

    // Format 2: { "generatedImages": [{ "image": { "imageBytes": "..." } }] }
    if (
      !b64 &&
      (data as { generatedImages?: { image?: { imageBytes?: string } }[] }).generatedImages?.[0]?.image?.imageBytes
    ) {
      b64 = (data as { generatedImages: { image: { imageBytes: string } }[] }).generatedImages[0].image.imageBytes;
    }

    if (!b64) {
      throw new Error(
        "No image data returned from Imagen API. Response format unrecognized."
      );
    }

    return b64;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function callGeminiImageAPI(
  prompt: string,
  model: string,
  apiKey: string
): Promise<string> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 60000);

  try {
    const requestBody = {
      contents: [
        {
          parts: [
            {
              text: prompt,
            },
          ],
        },
      ],
      generationConfig: {
        responseModalities: ["TEXT", "IMAGE"],
      },
    };

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      }
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(
        `Gemini API error: ${response.status} ${JSON.stringify(errorData)}`
      );
    }

    const data = await response.json();

    // Extract image from candidates[0].content.parts[]
    // Note: Gemini API uses camelCase (inlineData, mimeType) in responses
    const parts = (
      data as {
        candidates?: { content?: { parts?: { inlineData?: { mimeType?: string; data?: string } }[] } }[];
      }
    ).candidates?.[0]?.content?.parts;

    if (!parts || !Array.isArray(parts)) {
      throw new Error("No parts found in Gemini response");
    }

    let b64: string | null = null;

    for (const part of parts) {
      const inlineData = (part as { inlineData?: { mimeType?: string; data?: string } }).inlineData;
      if (
        inlineData &&
        inlineData.mimeType &&
        inlineData.mimeType.startsWith("image/") &&
        inlineData.data
      ) {
        b64 = inlineData.data;
        break;
      }
    }

    if (!b64) {
      throw new Error("No image data found in Gemini response parts");
    }

    return b64;
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function POST(req: NextRequest) {
  try {
    let body;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const { prompt, model, aspectRatio, width, height } = body;

    // Validate API key
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "Gemini API key not configured" },
        { status: 500 }
      );
    }

    // Validate prompt
    if (!prompt || !prompt.trim()) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
    }

    if (prompt.trim().length > 2000) {
      return NextResponse.json(
        { error: "Prompt must be 2000 characters or less" },
        { status: 400 }
      );
    }

    // Validate model
    if (!ALL_VALID_MODELS.includes(model)) {
      return NextResponse.json(
        {
          error: `Invalid model. Must be one of: ${ALL_VALID_MODELS.join(", ")}`,
        },
        { status: 400 }
      );
    }

    // Determine if Imagen or Gemini native
    const isImagen = isImagenModel(model);
    const isGemini = isGeminiImageModel(model);

    if (!isImagen && !isGemini) {
      return NextResponse.json({ error: "Unknown model type" }, { status: 400 });
    }

    // For Imagen, validate and resolve aspect ratio
    let finalWidth = width;
    let finalHeight = height;
    let finalAspectRatio = aspectRatio || "1:1";

    if (isImagen) {
      if (aspectRatio && !ASPECT_RATIO_MAP[aspectRatio]) {
        return NextResponse.json(
          {
            error: `Invalid aspect ratio. Must be one of: ${Object.keys(ASPECT_RATIO_MAP).join(", ")}`,
          },
          { status: 400 }
        );
      }

      const [w, h] = ASPECT_RATIO_MAP[finalAspectRatio];
      finalWidth = finalWidth || w;
      finalHeight = finalHeight || h;
    } else {
      // For Gemini native, use provided dimensions or defaults
      finalWidth = finalWidth || 1024;
      finalHeight = finalHeight || 1024;
    }

    // Validate dimensions
    if (
      typeof finalWidth !== "number" ||
      finalWidth < 256 ||
      finalWidth > 2048 ||
      !Number.isInteger(finalWidth)
    ) {
      return NextResponse.json(
        { error: "Width must be an integer between 256 and 2048" },
        { status: 400 }
      );
    }

    if (
      typeof finalHeight !== "number" ||
      finalHeight < 256 ||
      finalHeight > 2048 ||
      !Number.isInteger(finalHeight)
    ) {
      return NextResponse.json(
        { error: "Height must be an integer between 256 and 2048" },
        { status: 400 }
      );
    }

    // Call appropriate API
    let b64: string;

    if (isImagen) {
      b64 = await callImagenAPI(
        prompt.trim(),
        model,
        finalAspectRatio,
        apiKey
      );
    } else {
      b64 = await callGeminiImageAPI(prompt.trim(), model, apiKey);
    }

    // Save image to public/generated/
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const filename = `${id}.jpg`;
    const imageBuffer = Buffer.from(b64, "base64");
    ensureDir(PUBLIC_DIR);
    writeFileSync(path.join(PUBLIC_DIR, filename), imageBuffer);

    // Auto-save to ~/Pictures/NanoBanana/ with readable name
    const prefix = isImagen ? "imagen" : "gemini";
    const slug = prompt
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, 50)
      .replace(/-$/, "");
    const readableName = `${prefix}_${slug}_${finalWidth}x${finalHeight}_${id}.jpg`;
    ensureDir(SAVE_DIR);
    writeFileSync(path.join(SAVE_DIR, readableName), imageBuffer);

    const localUrl = `/generated/${filename}`;

    // Save to gallery
    const items = loadGallery();
    items.unshift({
      id,
      url: localUrl,
      prompt: prompt.trim(),
      model,
      width: finalWidth,
      height: finalHeight,
      aspectRatio: isImagen ? finalAspectRatio : undefined,
      createdAt: new Date().toISOString(),
    });
    saveGallery(items);

    return NextResponse.json({
      success: true,
      id,
      url: localUrl,
      prompt: prompt.trim(),
      model,
      width: finalWidth,
      height: finalHeight,
      aspectRatio: isImagen ? finalAspectRatio : undefined,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Gemini generation error:", message);
    const isDev = process.env.NODE_ENV === "development";
    const clientMessage = isDev
      ? message
      : "Image generation failed. Please try again.";
    return NextResponse.json({ error: clientMessage }, { status: 500 });
  }
}
