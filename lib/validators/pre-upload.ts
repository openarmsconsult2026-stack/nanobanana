import { existsSync, readFileSync, statSync } from "fs";
import { execSync } from "child_process";
import { join } from "path";

interface PreUploadAudit {
  ok: boolean;
  timestamp: string;
  phase: "pre-upload";
  checks: {
    mp4Exists: boolean;
    mp4SizeOk: boolean;
    thumbnailExists: boolean;
    thumbnailDimensions: boolean;
    metadataComplete: boolean;
    titlesUnique: boolean;
    hasChapterTimestamps: boolean;
    tagCountOk: boolean;
    noBannedPhrases: boolean;
  };
  errors: Array<{ field: string; message: string; severity: "error" | "warning" }>;
  warnings: Array<{ field: string; message: string; severity: "error" | "warning" }>;
}

const BANNED_PHRASES = [
  "game-changer",
  "revolutionize",
  "unlock the power",
  "cutting-edge",
  "seamless",
  "leverage",
  "synergy",
  "transform your business",
  "harness the power",
  "elevate your",
  "next-level",
  "groundbreaking",
  "paradigm shift",
  "disruptive",
  "empower",
  "streamline your",
  "take it to the next level",
  "dive into",
  "dive deep",
  "delve into",
  "without further ado",
  "powerful tool",
  "robust solution",
  "comprehensive guide",
  "unleash",
  "supercharge",
  "skyrocket",
  "secret weapon",
  "holy grail",
  "silver bullet",
  "mind-blowing",
];

function checkMp4Exists(projectDir: string): { exists: boolean; path: string | null } {
  const finalMp4 = join(projectDir, "final.mp4");
  const outputMp4 = join(projectDir, "output.mp4");

  if (existsSync(finalMp4)) {
    return { exists: true, path: finalMp4 };
  }
  if (existsSync(outputMp4)) {
    return { exists: true, path: outputMp4 };
  }

  return { exists: false, path: null };
}

function checkMp4Size(filePath: string): boolean {
  try {
    const stats = statSync(filePath);
    return stats.size > 1024 * 1024; // >1MB
  } catch {
    return false;
  }
}

function checkThumbnailExists(projectDir: string): { exists: boolean; path: string | null } {
  const thumbnailPath = join(projectDir, "thumbnail.png");
  if (existsSync(thumbnailPath)) {
    return { exists: true, path: thumbnailPath };
  }
  return { exists: false, path: null };
}

function checkThumbnailDimensions(filePath: string): boolean {
  try {
    // Verify it's an image file
    const fileCheck = execSync(`file "${filePath}"`, { encoding: "utf-8" }).toLowerCase();
    if (!fileCheck.includes("png") && !fileCheck.includes("image")) {
      return false;
    }

    // Check dimensions
    const ffprobeOutput = execSync(
      `ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=s=x:p=0 "${filePath}"`,
      { encoding: "utf-8" }
    ).trim();

    if (!ffprobeOutput) {
      return false;
    }

    const [width, height] = ffprobeOutput.split("x").map(Number);
    return width === 1280 && height === 720;
  } catch {
    return false;
  }
}

function checkMetadataComplete(projectDir: string): {
  complete: boolean;
  metadata: { title?: string; description?: string; tags?: string[] } | null;
} {
  const metadataPath = join(projectDir, "youtube-upload.json");

  if (!existsSync(metadataPath)) {
    return { complete: false, metadata: null };
  }

  try {
    const content = readFileSync(metadataPath, "utf-8");
    const metadata = JSON.parse(content);

    const hasTitle = typeof metadata.title === "string" && metadata.title.trim().length > 0;
    const hasDescription =
      typeof metadata.description === "string" && metadata.description.trim().length > 0;
    const hasTags = Array.isArray(metadata.tags) && metadata.tags.length > 0;

    return {
      complete: hasTitle && hasDescription && hasTags,
      metadata: hasTitle && hasDescription && hasTags ? metadata : null,
    };
  } catch {
    return { complete: false, metadata: null };
  }
}

function checkTitlesUnique(projectDir: string): {
  unique: boolean;
  titleVariations?: string[];
  duplicates?: string[];
} {
  const metaPath = join(projectDir, "meta.json");

  if (!existsSync(metaPath)) {
    return { unique: false };
  }

  try {
    const content = readFileSync(metaPath, "utf-8");
    const meta = JSON.parse(content);

    if (!Array.isArray(meta.titleVariations)) {
      return { unique: false };
    }

    // Check for generic titles (<20 chars)
    const genericTitles = meta.titleVariations.filter((t: string) => t.length < 20);
    if (genericTitles.length > 0) {
      return { unique: false, titleVariations: meta.titleVariations };
    }

    // Check for duplicates
    const uniqueSet = new Set(meta.titleVariations);
    const hasDuplicates = uniqueSet.size !== meta.titleVariations.length;

    if (hasDuplicates) {
      const seen = new Set<string>();
      const duplicates: string[] = [];
      for (const title of meta.titleVariations) {
        if (seen.has(title)) {
          duplicates.push(title);
        }
        seen.add(title);
      }
      return { unique: false, titleVariations: meta.titleVariations, duplicates };
    }

    return { unique: true, titleVariations: meta.titleVariations };
  } catch {
    return { unique: false };
  }
}

function checkChapterTimestamps(projectDir: string): boolean {
  const metadataPath = join(projectDir, "youtube-upload.json");

  if (!existsSync(metadataPath)) {
    return false;
  }

  try {
    const content = readFileSync(metadataPath, "utf-8");
    const metadata = JSON.parse(content);

    const description = metadata.description || "";
    const timestampRegex = /\d+:\d+/;

    return timestampRegex.test(description);
  } catch {
    return false;
  }
}

function checkTagCount(projectDir: string): { ok: boolean; count?: number } {
  const metadataPath = join(projectDir, "youtube-upload.json");

  if (!existsSync(metadataPath)) {
    return { ok: false };
  }

  try {
    const content = readFileSync(metadataPath, "utf-8");
    const metadata = JSON.parse(content);

    if (!Array.isArray(metadata.tags)) {
      return { ok: false };
    }

    const count = metadata.tags.length;
    return { ok: count >= 10 && count <= 15, count };
  } catch {
    return { ok: false };
  }
}

function checkBannedPhrases(projectDir: string): {
  clean: boolean;
  foundPhrases?: string[];
} {
  const metadataPath = join(projectDir, "youtube-upload.json");

  if (!existsSync(metadataPath)) {
    return { clean: false };
  }

  try {
    const content = readFileSync(metadataPath, "utf-8");
    const metadata = JSON.parse(content);

    const title = (metadata.title || "").toLowerCase();
    const description = (metadata.description || "").toLowerCase();
    const tags = Array.isArray(metadata.tags)
      ? metadata.tags.join(" ").toLowerCase()
      : "";

    const combinedText = `${title} ${description} ${tags}`;

    const foundPhrases = BANNED_PHRASES.filter((phrase) => combinedText.includes(phrase));

    return {
      clean: foundPhrases.length === 0,
      foundPhrases: foundPhrases.length > 0 ? foundPhrases : undefined,
    };
  } catch {
    return { clean: false };
  }
}

export function validatePreUpload(projectDir: string): PreUploadAudit {
  const timestamp = new Date().toISOString();
  const errors: Array<{ field: string; message: string; severity: "error" | "warning" }> = [];
  const warnings: Array<{ field: string; message: string; severity: "error" | "warning" }> = [];

  // Check 1: MP4 exists
  const mp4Check = checkMp4Exists(projectDir);
  const mp4Exists = mp4Check.exists;
  if (!mp4Exists) {
    errors.push({
      field: "mp4",
      message: "Neither final.mp4 nor output.mp4 found in project directory",
      severity: "error",
    });
  }

  // Check 2: MP4 size
  let mp4SizeOk = false;
  if (mp4Exists && mp4Check.path) {
    mp4SizeOk = checkMp4Size(mp4Check.path);
    if (!mp4SizeOk) {
      errors.push({
        field: "mp4Size",
        message: "MP4 file size must be greater than 1MB",
        severity: "error",
      });
    }
  }

  // Check 3: Thumbnail exists
  const thumbCheck = checkThumbnailExists(projectDir);
  const thumbnailExists = thumbCheck.exists;
  if (!thumbnailExists) {
    errors.push({
      field: "thumbnail",
      message: "thumbnail.png not found in project directory",
      severity: "error",
    });
  }

  // Check 4: Thumbnail dimensions
  let thumbnailDimensions = false;
  if (thumbnailExists && thumbCheck.path) {
    thumbnailDimensions = checkThumbnailDimensions(thumbCheck.path);
    if (!thumbnailDimensions) {
      errors.push({
        field: "thumbnailDimensions",
        message: "Thumbnail must be exactly 1280x720 pixels",
        severity: "error",
      });
    }
  }

  // Check 5: Metadata complete
  const metadataCheck = checkMetadataComplete(projectDir);
  const metadataComplete = metadataCheck.complete;
  if (!metadataComplete) {
    errors.push({
      field: "metadata",
      message:
        "youtube-upload.json missing or incomplete (requires: title, description, tags)",
      severity: "error",
    });
  }

  // Check 6: Titles unique
  const titlesCheck = checkTitlesUnique(projectDir);
  const titlesUnique = titlesCheck.unique;
  if (!titlesUnique) {
    if (titlesCheck.duplicates && titlesCheck.duplicates.length > 0) {
      errors.push({
        field: "titleVariations",
        message: `Duplicate titles found in meta.json: ${titlesCheck.duplicates.join(", ")}`,
        severity: "error",
      });
    } else {
      errors.push({
        field: "titleVariations",
        message:
          "Title variations must be unique and at least 20 characters each (check meta.json)",
        severity: "error",
      });
    }
  }

  // Check 7: Chapter timestamps
  const hasChapterTimestamps = checkChapterTimestamps(projectDir);
  if (!hasChapterTimestamps) {
    warnings.push({
      field: "chapters",
      message: "Description should contain chapter timestamps (MM:SS format)",
      severity: "warning",
    });
  }

  // Check 8: Tag count
  const tagCheck = checkTagCount(projectDir);
  const tagCountOk = tagCheck.ok;
  if (!tagCountOk) {
    const count = tagCheck.count ?? "unknown";
    errors.push({
      field: "tags",
      message: `Tag count must be between 10-15 (found: ${count})`,
      severity: "error",
    });
  }

  // Check 9: Banned phrases
  const phraseCheck = checkBannedPhrases(projectDir);
  const noBannedPhrases = phraseCheck.clean;
  if (!noBannedPhrases && phraseCheck.foundPhrases) {
    errors.push({
      field: "bannedPhrases",
      message: `Found slop phrases in title/description/tags: ${phraseCheck.foundPhrases.join(", ")}`,
      severity: "error",
    });
  }

  // Determine overall ok status
  const ok =
    mp4Exists &&
    mp4SizeOk &&
    thumbnailExists &&
    thumbnailDimensions &&
    metadataComplete &&
    titlesUnique &&
    tagCountOk &&
    noBannedPhrases;

  return {
    ok,
    timestamp,
    phase: "pre-upload",
    checks: {
      mp4Exists,
      mp4SizeOk,
      thumbnailExists,
      thumbnailDimensions,
      metadataComplete,
      titlesUnique,
      hasChapterTimestamps,
      tagCountOk,
      noBannedPhrases,
    },
    errors,
    warnings,
  };
}
