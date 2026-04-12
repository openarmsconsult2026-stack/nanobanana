import { NextRequest, NextResponse } from "next/server";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";
import path from "path";

const DATA_FILE = path.join(process.cwd(), "output", "gallery.json");

interface GalleryItem {
  id: string;
  url: string;
  prompt: string;
  model: string;
  width: number;
  height: number;
  createdAt: string;
  type?: "image" | "video";
  adProjectId?: string;
}

let writeLock = false;

async function withWriteLock<T>(fn: () => T): Promise<T> {
  while (writeLock) {
    await new Promise(r => setTimeout(r, 10));
  }
  writeLock = true;
  try {
    return fn();
  } finally {
    writeLock = false;
  }
}

function ensureDir() {
  const dir = path.dirname(DATA_FILE);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

function loadGallery(): GalleryItem[] {
  if (!existsSync(DATA_FILE)) return [];
  try {
    return JSON.parse(readFileSync(DATA_FILE, "utf-8"));
  } catch (error) {
    console.error("Failed to parse gallery data:", error);
    return [];
  }
}

function saveGallery(items: GalleryItem[]) {
  ensureDir();
  writeFileSync(DATA_FILE, JSON.stringify(items, null, 2));
}

export async function GET() {
  return NextResponse.json({ images: loadGallery() });
}

export async function POST(req: NextRequest) {
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { id, url, prompt, model, width, height, type, adProjectId } = body;
  if (!id || !url) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }

  await withWriteLock(() => {
    const items = loadGallery();
    items.unshift({
      id,
      url,
      prompt: prompt || "",
      model: model || "flux-2-dev",
      width: width || 1024,
      height: height || 1024,
      createdAt: new Date().toISOString(),
      ...(type && { type }),
      ...(adProjectId && { adProjectId }),
    });
    saveGallery(items);
  });

  return NextResponse.json({ success: true });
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

  await withWriteLock(() => {
    const items = loadGallery();
    const filtered = items.filter((i) => i.id !== id);
    saveGallery(filtered);
  });

  return NextResponse.json({ success: true });
}
