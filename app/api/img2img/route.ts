import { NextRequest, NextResponse } from "next/server";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";
import path from "path";

const GALLERY_FILE = path.join(process.cwd(), "output", "gallery.json");
const PUBLIC_DIR = path.join(process.cwd(), "public", "generated");
const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");
const SAVE_DIR = path.join(process.env.HOME || "/tmp", "Pictures", "NanoBanana");

function ensureDir(dir: string) {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

function loadGallery() {
  if (!existsSync(GALLERY_FILE)) return [];
  try {
    return JSON.parse(readFileSync(GALLERY_FILE, "utf-8"));
  } catch (error) {
    console.error("Gallery corruption:", error instanceof Error ? error.message : String(error));
    return [];
  }
}

function saveGallery(items: unknown[]) {
  ensureDir(path.dirname(GALLERY_FILE));
  writeFileSync(GALLERY_FILE, JSON.stringify(items, null, 2));
}

function isValidImage(buffer: Buffer): boolean {
  if (buffer.length < 4) return false;
  const hex = buffer.toString("hex", 0, 4);
  return hex.startsWith("ffd8ff") || hex.startsWith("89504e47") || hex.startsWith("52494646");
}

export async function POST(req: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }

    const { prompt, referenceImage, width, height } = body as Record<string, unknown>;

    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
    }

    if (!referenceImage || typeof referenceImage !== "string") {
      return NextResponse.json({ error: "Reference image is required" }, { status: 400 });
    }

    // Validate width and height
    const w = (() => {
      const val = typeof width === "number" ? width : 1024;
      return val >= 256 && val <= 2048 ? val : 1024;
    })();

    const h = (() => {
      const val = typeof height === "number" ? height : 1024;
      return val >= 256 && val <= 2048 ? val : 1024;
    })();

    // Validate prompt length
    if (prompt.length > 2000) {
      return NextResponse.json({ error: "Prompt must be less than 2000 characters" }, { status: 400 });
    }

    // Determine image URL for the API
    let imageUrl = referenceImage;

    if (referenceImage.startsWith("data:") || referenceImage.startsWith("/9j/") || referenceImage.startsWith("iVBOR")) {
      // Base64 uploaded image — save locally first, then use a public host
      const b64Data = referenceImage.startsWith("data:")
        ? referenceImage.split(",")[1]
        : referenceImage;
      const uploadId = `ref-${Date.now()}.jpg`;
      ensureDir(UPLOAD_DIR);

      const imageBuffer = Buffer.from(b64Data, "base64");

      // Validate MIME type via magic bytes
      if (!isValidImage(imageBuffer)) {
        return NextResponse.json({ error: "Invalid image format" }, { status: 400 });
      }

      writeFileSync(path.join(UPLOAD_DIR, uploadId), imageBuffer);

      // Upload to a temporary image host for the API to access
      try {
        const formData = new FormData();
        formData.append("file", new Blob([imageBuffer], { type: "image/jpeg" }), "ref.jpg");
        const uploadRes = await fetch("https://0x0.st", {
          method: "POST",
          body: formData,
          signal: AbortSignal.timeout(10000),
        });
        if (uploadRes.ok) {
          imageUrl = await uploadRes.text();
          imageUrl = imageUrl.trim();
        } else {
          throw new Error("Upload failed");
        }
      } catch {
        return NextResponse.json(
          { error: "Reference image upload failed. Please try again." },
          { status: 503 }
        );
      }
    } else if (referenceImage.startsWith("/")) {
      // Local path like /generated/xxx.jpg — need to make it accessible
      // Read the file and upload it
      const filePath = path.join(process.cwd(), "public", referenceImage);
      const publicDir = path.resolve(path.join(process.cwd(), "public"));
      const resolvedPath = path.resolve(filePath);

      // Path traversal validation
      if ((!resolvedPath.startsWith(publicDir + path.sep) && resolvedPath !== publicDir) || !existsSync(filePath)) {
        return NextResponse.json({ error: "Invalid image path" }, { status: 400 });
      }

      const fileBuffer = readFileSync(filePath);

      // Validate MIME type via magic bytes
      if (!isValidImage(fileBuffer)) {
        return NextResponse.json({ error: "Invalid image format" }, { status: 400 });
      }

      try {
        const formData = new FormData();
        formData.append("file", new Blob([fileBuffer], { type: "image/jpeg" }), "ref.jpg");
        const uploadRes = await fetch("https://0x0.st", {
          method: "POST",
          body: formData,
          signal: AbortSignal.timeout(10000),
        });
        if (uploadRes.ok) {
          imageUrl = await uploadRes.text();
          imageUrl = imageUrl.trim();
        } else {
          throw new Error("Upload failed");
        }
      } catch {
        return NextResponse.json(
          { error: "Reference image upload failed. Please try again." },
          { status: 503 }
        );
      }
    }

    // Use api.airforce with flux-2-flex for img2img (supports image parameter!)
    const apiBody: Record<string, unknown> = {
      model: "flux-2-flex",
      prompt: prompt.trim(),
      size: `${w}x${h}`,
      response_format: "b64_json",
      image: imageUrl,
    };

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

    if ((data as { error?: { message?: string } }).error) {
      throw new Error(
        (data as { error?: { message?: string } }).error!.message || "API error"
      );
    }

    const b64 = (data as { data: { b64_json: string }[] }).data?.[0]?.b64_json;

    if (!b64) {
      throw new Error("No image data returned from API");
    }

    // Save image locally
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const filename = `${id}.jpg`;
    const imageBuffer = Buffer.from(b64, "base64");
    ensureDir(PUBLIC_DIR);
    writeFileSync(path.join(PUBLIC_DIR, filename), imageBuffer);

    // Auto-save to ~/Pictures/NanoBanana/ with readable name
    const slug = prompt.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 50).replace(/-$/, "");
    const readableName = `img2img_${slug}_${w}x${h}_${id}.jpg`;
    ensureDir(SAVE_DIR);
    writeFileSync(path.join(SAVE_DIR, readableName), imageBuffer);

    const localUrl = `/generated/${filename}`;

    // Save to gallery
    const items = loadGallery();
    items.unshift({
      id,
      url: localUrl,
      prompt: prompt.trim(),
      model: "flux-2-flex (img2img)",
      width: w,
      height: h,
      createdAt: new Date().toISOString(),
    });
    saveGallery(items);

    return NextResponse.json({
      success: true,
      id,
      url: localUrl,
      prompt: prompt.trim(),
      model: "flux-2-flex (img2img)",
      width: w,
      height: h,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("img2img error:", message);
    const isProduction = process.env.NODE_ENV === "production";
    const userMessage = isProduction ? "An error occurred while processing your image" : message;
    return NextResponse.json({ error: userMessage }, { status: 500 });
  }
}
