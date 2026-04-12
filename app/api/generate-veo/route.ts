import { NextRequest, NextResponse } from "next/server";
import { writeFileSync, readFileSync, existsSync, mkdirSync } from "fs";
import path from "path";

const PUBLIC_DIR = path.join(process.cwd(), "public", "generated");
const OPS_FILE = path.join(process.cwd(), "output", "veo-operations.json");
const SAVE_DIR = path.join(process.env.HOME || "/tmp", "Pictures", "NanoBanana");

const VALID_MODELS = ["veo-3.1-fast-generate-preview", "veo-3.1-generate-preview", "veo-3.0-fast-generate-001", "veo-3.0-generate-001", "veo-2.0-generate-001"];
const VALID_ASPECT_RATIOS = ["16:9", "9:16", "1:1"];
const VALID_DURATIONS = [5, 6, 7, 8]; // seconds

interface VeoOperation {
  operationId: string;
  prompt: string;
  model: string;
  aspectRatio: string;
  duration: number;
  status: "pending" | "running" | "complete" | "failed";
  videoUrl?: string;
  error?: string;
  createdAt: string;
  completedAt?: string;
  adProjectId?: string;
  sceneIndex?: number;
}

function ensureDir(dir: string) {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

function loadOperations(): VeoOperation[] {
  if (!existsSync(OPS_FILE)) return [];
  try {
    return JSON.parse(readFileSync(OPS_FILE, "utf-8"));
  } catch {
    return [];
  }
}

function saveOperations(ops: VeoOperation[]) {
  ensureDir(path.dirname(OPS_FILE));
  writeFileSync(OPS_FILE, JSON.stringify(ops, null, 2));
}

// POST — start video generation
export async function POST(req: NextRequest) {
  try {
    let body;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const { prompt, model, aspectRatio, duration, adProjectId, sceneIndex } = body;

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "Gemini API key not configured" }, { status: 500 });
    }

    if (!prompt || !prompt.trim()) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
    }

    if (prompt.trim().length > 2000) {
      return NextResponse.json({ error: "Prompt must be 2000 characters or less" }, { status: 400 });
    }

    const finalModel = model && VALID_MODELS.includes(model) ? model : "veo-3.1-fast-generate-preview";
    const finalAspectRatio = aspectRatio && VALID_ASPECT_RATIOS.includes(aspectRatio) ? aspectRatio : "16:9";
    const finalDuration = duration && VALID_DURATIONS.includes(Number(duration)) ? Number(duration) : 5;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 120000);

    try {
      const requestBody = {
        instances: [{ prompt: prompt.trim() }],
        parameters: {
          aspectRatio: finalAspectRatio,
          sampleCount: 1,
          durationSeconds: finalDuration,
        },
      };

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${finalModel}:predictLongRunning?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(requestBody),
          signal: controller.signal,
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`Veo API error: ${response.status} ${JSON.stringify(errorData)}`);
      }

      const data = await response.json();
      const operationName = (data as { name?: string }).name;

      if (!operationName) {
        throw new Error("No operation ID returned from Veo API");
      }

      // Save operation
      const op: VeoOperation = {
        operationId: operationName,
        prompt: prompt.trim(),
        model: finalModel,
        aspectRatio: finalAspectRatio,
        duration: finalDuration,
        status: "running",
        createdAt: new Date().toISOString(),
        adProjectId,
        sceneIndex,
      };

      const ops = loadOperations();
      ops.unshift(op);
      saveOperations(ops);

      return NextResponse.json({
        success: true,
        operationId: operationName,
        model: finalModel,
        aspectRatio: finalAspectRatio,
        duration: finalDuration,
      });
    } finally {
      clearTimeout(timeoutId);
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Veo generation error:", message);
    const isDev = process.env.NODE_ENV === "development";
    return NextResponse.json(
      { error: isDev ? message : "Video generation failed. Please try again." },
      { status: 500 }
    );
  }
}

// GET — poll operation status
export async function GET(req: NextRequest) {
  try {
    const operationId = req.nextUrl.searchParams.get("id");
    if (!operationId) {
      return NextResponse.json({ error: "Operation ID required (?id=...)" }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "Gemini API key not configured" }, { status: 500 });
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/${operationId}?key=${encodeURIComponent(apiKey)}`,
        {
          signal: controller.signal,
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`Poll error: ${response.status} ${JSON.stringify(errorData)}`);
      }

      const data = await response.json() as Record<string, unknown>;

      if (!data.done) {
        return NextResponse.json({
          status: "running",
          operationId,
        });
      }

      // Check for error
      if (data.error) {
        const errorObj = data.error as { message?: string };
        const ops = loadOperations();
        const opIdx = ops.findIndex(o => o.operationId === operationId);
        if (opIdx !== -1) {
          ops[opIdx].status = "failed";
          ops[opIdx].error = errorObj.message || "Unknown error";
          ops[opIdx].completedAt = new Date().toISOString();
          saveOperations(ops);
        }
        return NextResponse.json({
          status: "failed",
          operationId,
          error: errorObj.message || "Video generation failed",
        });
      }

      // Extract video URL from response
      const responseData = data.response as Record<string, unknown> | undefined;
      let videoUri: string | null = null;

      // Try generateVideoResponse format
      const genVideoResp = responseData?.generateVideoResponse as { generatedSamples?: { video?: { uri?: string } }[] } | undefined;
      if (genVideoResp?.generatedSamples?.[0]?.video?.uri) {
        videoUri = genVideoResp.generatedSamples[0].video.uri;
      }

      // Try direct videos format
      if (!videoUri) {
        const videos = responseData?.videos as { uri?: string }[] | undefined;
        if (videos?.[0]?.uri) {
          videoUri = videos[0].uri;
        }
      }

      if (!videoUri) {
        // Store raw response for debugging
        const ops = loadOperations();
        const opIdx = ops.findIndex(o => o.operationId === operationId);
        if (opIdx !== -1) {
          ops[opIdx].status = "failed";
          ops[opIdx].error = "Could not extract video URL from response";
          ops[opIdx].completedAt = new Date().toISOString();
          saveOperations(ops);
        }
        return NextResponse.json({
          status: "failed",
          operationId,
          error: "Could not extract video URL from response",
          rawResponse: process.env.NODE_ENV === "development" ? data : undefined,
        });
      }

      // Download video and save locally
      const id = `veo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const filename = `${id}.mp4`;

      let localUrl = videoUri;

      // If it's a downloadable URL (not gs://), fetch and save
      if (videoUri.startsWith("http")) {
        try {
          // Gemini download URLs require API key in query params and return a 302 redirect.
          // First request with auth gets redirect location, then follow it.
          const urlWithAuth = videoUri.includes("?") ? `${videoUri}&key=${encodeURIComponent(apiKey)}` : `${videoUri}?key=${encodeURIComponent(apiKey)}`;
          const authRes = await fetch(urlWithAuth, {
            redirect: "manual",
          });
          let finalUrl = urlWithAuth;
          if (authRes.status === 302 || authRes.status === 301) {
            finalUrl = authRes.headers.get("location") || urlWithAuth;
          }
          const videoRes = await fetch(finalUrl, {
            redirect: "follow",
          });
          if (videoRes.ok) {
            const buffer = Buffer.from(await videoRes.arrayBuffer());
            ensureDir(PUBLIC_DIR);
            writeFileSync(path.join(PUBLIC_DIR, filename), buffer);

            // Also save to ~/Pictures/NanoBanana/
            ensureDir(SAVE_DIR);
            writeFileSync(path.join(SAVE_DIR, `veo_${id}.mp4`), buffer);

            localUrl = `/generated/${filename}`;
          }
        } catch (dlErr) {
          console.error("Failed to download video:", dlErr);
          // Fall back to remote URI
        }
      }

      // Update operation record
      const ops = loadOperations();
      const opIdx = ops.findIndex(o => o.operationId === operationId);
      if (opIdx !== -1) {
        ops[opIdx].status = "complete";
        ops[opIdx].videoUrl = localUrl;
        ops[opIdx].completedAt = new Date().toISOString();
        saveOperations(ops);
      }

      return NextResponse.json({
        status: "complete",
        operationId,
        videoUrl: localUrl,
        id,
      });
    } finally {
      clearTimeout(timeoutId);
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Veo poll error:", message);
    const isDev = process.env.NODE_ENV === "development";
    return NextResponse.json(
      { error: isDev ? message : "Failed to check video status." },
      { status: 500 }
    );
  }
}
