import { readFileSync, writeFileSync, existsSync, readdirSync } from "fs";
import path from "path";

const OUTPUT_DIR = path.join(process.cwd(), "output");
const METADATA_FILE = path.join(OUTPUT_DIR, "metadata.json");

export interface ImageMeta {
  id: string;
  filename: string;
  prompt: string;
  negativePrompt?: string;
  model: string;
  width: number;
  height: number;
  seed?: number;
  createdAt: string;
}

function ensureOutputDir() {
  const fs = require("fs");
  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  }
}

function loadMetadata(): ImageMeta[] {
  if (!existsSync(METADATA_FILE)) return [];
  try {
    return JSON.parse(readFileSync(METADATA_FILE, "utf-8"));
  } catch {
    return [];
  }
}

function saveMetadata(data: ImageMeta[]) {
  writeFileSync(METADATA_FILE, JSON.stringify(data, null, 2));
}

export function saveImage(
  buffer: Buffer,
  params: {
    prompt: string;
    negativePrompt?: string;
    model: string;
    width: number;
    height: number;
    seed?: number;
  }
): ImageMeta {
  ensureOutputDir();

  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const filename = `${id}.jpg`;
  const filepath = path.join(OUTPUT_DIR, filename);

  writeFileSync(filepath, buffer);

  // Also copy to public/generated for serving
  const publicDir = path.join(process.cwd(), "public", "generated");
  const fs = require("fs");
  if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true });
  }
  writeFileSync(path.join(publicDir, filename), buffer);

  const meta: ImageMeta = {
    id,
    filename,
    prompt: params.prompt,
    negativePrompt: params.negativePrompt,
    model: params.model,
    width: params.width,
    height: params.height,
    seed: params.seed,
    createdAt: new Date().toISOString(),
  };

  const all = loadMetadata();
  all.unshift(meta);
  saveMetadata(all);

  return meta;
}

export function listImages(): ImageMeta[] {
  return loadMetadata();
}

export function deleteImage(id: string): boolean {
  const all = loadMetadata();
  const idx = all.findIndex((m) => m.id === id);
  if (idx === -1) return false;

  const meta = all[idx];
  const filepath = path.join(OUTPUT_DIR, meta.filename);
  const publicPath = path.join(process.cwd(), "public", "generated", meta.filename);

  const fs = require("fs");
  try { fs.unlinkSync(filepath); } catch {}
  try { fs.unlinkSync(publicPath); } catch {}

  all.splice(idx, 1);
  saveMetadata(all);
  return true;
}
