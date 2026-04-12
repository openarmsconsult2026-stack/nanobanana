import { NextRequest, NextResponse } from "next/server";
import { writeFileSync, mkdirSync } from "fs";
import path from "path";

// Allowed audio MIME types and their safe extensions
const ALLOWED_AUDIO_TYPES: Record<string, string> = {
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/wav": "wav",
  "audio/wave": "wav",
  "audio/ogg": "ogg",
  "audio/aac": "aac",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/flac": "flac",
  "audio/webm": "webm",
};

const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json(
        { error: "No file provided" },
        { status: 400 }
      );
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: "File too large. Maximum size is 50 MB." },
        { status: 400 }
      );
    }

    // Validate MIME type against an explicit allowlist (client-provided MIME is
    // untrusted, but this at least blocks obvious non-audio submissions).
    const ext = ALLOWED_AUDIO_TYPES[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Only audio files are allowed (mp3, wav, ogg, aac, m4a, flac, webm)" },
        { status: 400 }
      );
    }

    // Read file buffer
    const buffer = await file.arrayBuffer();

    // Generate unique filename — use the server-derived extension, not the
    // client-provided filename, to prevent path traversal and extension spoofing.
    const timestamp = Date.now();
    const random = Math.random().toString(36).slice(2, 6);
    const filename = `music-${timestamp}-${random}.${ext}`;

    // Ensure directory exists
    const musicDir = path.join(process.cwd(), "public", "generated", "music");
    mkdirSync(musicDir, { recursive: true });

    // Write file
    const filepath = path.join(musicDir, filename);
    writeFileSync(filepath, Buffer.from(buffer));

    // Return URL
    const url = `/generated/music/${filename}`;

    return NextResponse.json({
      success: true,
      url,
      filename,
    });
  } catch (error) {
    console.error("Music upload error:", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Upload failed",
      },
      { status: 500 }
    );
  }
}
