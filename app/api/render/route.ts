import { NextRequest, NextResponse } from "next/server";
import { spawn } from "child_process";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { validateRender } from "@/lib/validators/render";
import type { RenderAudit } from "@/lib/types/audit";

// Type definitions
interface TimelineClip {
  id: string;
  sceneIndex: number;
  trackId: string;
  startTime: number;
  endTime: number;
  trimIn: number;
  trimOut: number;
  label: string;
  imageUrl?: string;
  videoUrl?: string;
  audioUrl?: string;
  thumbnailUrl?: string;
  color?: string;
}

interface TimelineTrack {
  id: string;
  type: string;
  label: string;
  clips: TimelineClip[];
  muted?: boolean;
  volume?: number;
}

interface CaptionEntry {
  id: string;
  text: string;
  startTime: number;
  endTime: number;
}

interface VoiceoverScript {
  sceneIndex: number;
  text: string;
  audioUrl?: string;
  durationSeconds?: number;
  captions?: CaptionEntry[];
  startTime?: number;
}

interface AdTimeline {
  version: number;
  totalDuration: number;
  framesPerSecond: number;
  tracks: TimelineTrack[];
  voiceoverScripts: VoiceoverScript[];
  backgroundMusicUrl?: string;
  backgroundMusicVolume?: number;
}

interface RenderRequest {
  projectId: string;
  timeline: AdTimeline;
  compositionId?: "AdComposition" | "YouTubeComposition";
}

interface JobStatus {
  status: "rendering" | "done" | "error";
  progress: number;
  outputUrl?: string;
  error?: string;
  createdAt?: number;
  completedAt?: number;
}

// Get current working directory in ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Job tracking - store in module-level variable
const jobs = new Map<string, JobStatus>();

// Ensure directories exist
function ensureDirectories() {
  const jobsDir = path.join(process.cwd(), "remotion", "jobs");
  const outputDir = path.join(process.cwd(), "public", "generated", "ads");

  if (!fs.existsSync(jobsDir)) {
    fs.mkdirSync(jobsDir, { recursive: true });
  }

  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
}

// Write job status to file
function writeJobStatus(jobId: string, status: JobStatus) {
  const statusFile = path.join(process.cwd(), "remotion", "jobs", `${jobId}.json`);
  fs.writeFileSync(statusFile, JSON.stringify(status, null, 2));
  jobs.set(jobId, status);
}

// Read job status from file
function readJobStatus(jobId: string): JobStatus | null {
  const statusFile = path.join(process.cwd(), "remotion", "jobs", `${jobId}.json`);
  if (fs.existsSync(statusFile)) {
    const data = fs.readFileSync(statusFile, "utf-8");
    return JSON.parse(data);
  }
  return jobs.get(jobId) || null;
}

// Parse progress from Remotion output
function parseProgress(line: string): number | null {
  // Look for patterns like "50%", "100%", or "Rendering 50/100"
  const percentMatch = line.match(/(\d+)%/);
  if (percentMatch) {
    return parseInt(percentMatch[1], 10);
  }

  const fractionMatch = line.match(/(\d+)\/(\d+)/);
  if (fractionMatch) {
    const current = parseInt(fractionMatch[1], 10);
    const total = parseInt(fractionMatch[2], 10);
    return Math.round((current / total) * 100);
  }

  return null;
}

export async function POST(request: NextRequest) {
  try {
    ensureDirectories();

    const body: RenderRequest = await request.json();
    const { projectId, timeline, compositionId: reqCompositionId } = body;
    const compositionId = reqCompositionId || "AdComposition";

    if (!projectId || !timeline) {
      return NextResponse.json(
        { error: "Missing projectId or timeline" },
        { status: 400 }
      );
    }

    // ── Render Audit Checkpoint (BLOCKING) ──
    const renderAudit = validateRender({ projectId, timeline, compositionId });

    // Save audit to project dir
    const auditDir = path.join(process.cwd(), "public", "generated", "ads", projectId);
    if (!fs.existsSync(auditDir)) {
      fs.mkdirSync(auditDir, { recursive: true });
    }
    fs.writeFileSync(
      path.join(auditDir, "render-audit.json"),
      JSON.stringify(renderAudit, null, 2)
    );

    if (!renderAudit.ok) {
      console.error(`[render] Render audit FAILED for ${projectId}:`, renderAudit.errors);
      return NextResponse.json({
        success: false,
        error: "Render audit failed — fix timeline issues before rendering",
        audit: renderAudit,
      }, { status: 422 });
    }
    console.log(`[render] Render audit PASSED for ${projectId}: ${renderAudit.totalFrames} frames, ${renderAudit.totalDurationSeconds.toFixed(1)}s`);

    // Generate job ID
    const jobId = `render-${Date.now()}`;

    // Write initial job status
    const initialStatus: JobStatus = {
      status: "rendering",
      progress: 0,
      createdAt: Date.now(),
    };
    writeJobStatus(jobId, initialStatus);

    // Write timeline props to file
    const propsPath = path.join(
      process.cwd(),
      "remotion",
      `props-${jobId}.json`
    );
    fs.writeFileSync(propsPath, JSON.stringify({ timeline }, null, 2));

    // Prepare output path
    const projectDir = path.join(
      process.cwd(),
      "public",
      "generated",
      "ads",
      projectId
    );
    if (!fs.existsSync(projectDir)) {
      fs.mkdirSync(projectDir, { recursive: true });
    }

    const outputPath = path.join(projectDir, `${jobId}.mp4`);
    const relativeOutputUrl = `/generated/ads/${projectId}/${jobId}.mp4`;

    // Spawn Remotion render process
    const remotionDir = path.join(process.cwd(), "remotion");
    const command = "npx";
    const publicDir = path.join(process.cwd(), "public");
    const args = [
      "remotion",
      "render",
      "src/index.ts",
      compositionId,
      `--props=${propsPath}`,
      `--output=${outputPath}`,
      `--public-dir=${publicDir}`,
    ];

    console.log(
      `[${jobId}] Starting render in ${remotionDir}:`,
      command,
      args.join(" ")
    );

    const child = spawn(command, args, {
      cwd: remotionDir,
      stdio: ["ignore", "pipe", "pipe"],
    });

    // Track render progress
    if (child.stdout) {
      child.stdout.on("data", (data) => {
        const lines = data.toString().split("\n");
        lines.forEach((line: string) => {
          console.log(`[${jobId}] ${line}`);
          const progress = parseProgress(line);
          if (progress !== null && progress > 0) {
            const status = readJobStatus(jobId);
            if (status) {
              status.progress = Math.min(progress, 99); // Cap at 99 until done
              writeJobStatus(jobId, status);
            }
          }
        });
      });
    }

    if (child.stderr) {
      child.stderr.on("data", (data) => {
        console.error(`[${jobId}] ERROR:`, data.toString());
      });
    }

    // Handle completion
    child.on("close", (code) => {
      if (code === 0) {
        // Success
        const status: JobStatus = {
          status: "done",
          progress: 100,
          outputUrl: relativeOutputUrl,
          completedAt: Date.now(),
        };
        writeJobStatus(jobId, status);
        console.log(`[${jobId}] Render completed successfully`);
      } else {
        // Error
        const status: JobStatus = {
          status: "error",
          progress: 0,
          error: `Remotion process exited with code ${code}`,
          completedAt: Date.now(),
        };
        writeJobStatus(jobId, status);
        console.error(`[${jobId}] Render failed with code ${code}`);
      }
    });

    child.on("error", (err) => {
      const status: JobStatus = {
        status: "error",
        progress: 0,
        error: err.message,
        completedAt: Date.now(),
      };
      writeJobStatus(jobId, status);
      console.error(`[${jobId}] Process error:`, err);
    });

    return NextResponse.json({
      jobId,
      status: "rendering",
      progress: 0,
    });
  } catch (error) {
    console.error("Render error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Unknown error occurred",
      },
      { status: 500 }
    );
  }
}

export { jobs };
