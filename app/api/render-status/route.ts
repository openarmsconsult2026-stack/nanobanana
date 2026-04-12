import { NextRequest, NextResponse } from "next/server";
import path from "path";
import fs from "fs";

interface JobStatus {
  status: "rendering" | "done" | "error";
  progress: number;
  outputUrl?: string;
  error?: string;
  createdAt?: number;
  completedAt?: number;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const jobId = searchParams.get("jobId");

    if (!jobId) {
      return NextResponse.json(
        { error: "Missing jobId query parameter" },
        { status: 400 }
      );
    }

    // Read job status from file
    const statusFile = path.join(
      process.cwd(),
      "remotion",
      "jobs",
      `${jobId}.json`
    );

    if (!fs.existsSync(statusFile)) {
      return NextResponse.json(
        { error: `Job ${jobId} not found` },
        { status: 404 }
      );
    }

    const data = fs.readFileSync(statusFile, "utf-8");
    const status: JobStatus = JSON.parse(data);

    return NextResponse.json({
      jobId,
      status: status.status,
      progress: status.progress,
      outputUrl: status.outputUrl,
      error: status.error,
      createdAt: status.createdAt,
      completedAt: status.completedAt,
    });
  } catch (error) {
    console.error("Status check error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Unknown error occurred",
      },
      { status: 500 }
    );
  }
}
