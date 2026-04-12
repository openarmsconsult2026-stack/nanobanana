import { NextRequest, NextResponse } from "next/server";
import { validateScript } from "@/lib/validators/script";
import { ScriptAudit } from "@/lib/types/audit";

interface MotionGraphic {
  variant?: string;
  sceneType?: string;
  title?: string;
  chartData?: Array<{ label: string; value: number }>;
  items?: string[];
  statValue?: string;
  statLabel?: string;
  offsetSeconds?: number;
  duration?: number;
  position?: string;
}

interface Chapter {
  chapterNumber: number;
  title: string;
  voiceoverText: string;
  imagePrompts?: string[];
  motionGraphics?: MotionGraphic[];
}

interface ScriptPayload {
  videoTitle: string;
  subtitle: string;
  hookText: string;
  ctaVoiceover: string;
  chapters: Chapter[];
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { script } = body as { script: ScriptPayload };

    if (!script) {
      return NextResponse.json(
        { success: false, error: "Missing 'script' in request body" },
        { status: 400 }
      );
    }

    // Validate required fields
    if (!script.videoTitle || !script.hookText || !script.chapters) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Missing required fields: videoTitle, hookText, or chapters",
        },
        { status: 400 }
      );
    }

    // Call the validator
    const audit = validateScript({
      videoTitle: script.videoTitle,
      subtitle: script.subtitle || "",
      hookText: script.hookText,
      ctaVoiceover: script.ctaVoiceover || "",
      chapters: script.chapters.map((ch) => ({
        chapterNumber: ch.chapterNumber,
        title: ch.title,
        voiceoverText: ch.voiceoverText,
        imagePrompts: ch.imagePrompts,
        motionGraphics: ch.motionGraphics,
      })),
    });

    // Determine if audit passed
    const passed = audit.ok;

    // Build summary
    const summary = [
      `Factual: ${audit.scores.factualAccuracy}/${10}`,
      `Charts: ${audit.scores.chartReadability}/${10}`,
      `Slop: ${audit.scores.aiSlop}/${10}`,
      `Learning: ${audit.scores.learningValue}/${10}`,
      `— ${passed ? "PASS" : "FAIL"}`,
    ].join(", ");

    // Identify failed criteria
    const failedCriteria: string[] = [];
    if (
      audit.scores.factualAccuracy < audit.thresholds.factualAccuracy
    ) {
      failedCriteria.push(
        `factualAccuracy (${audit.scores.factualAccuracy}/${audit.thresholds.factualAccuracy})`
      );
    }
    if (
      audit.scores.chartReadability < audit.thresholds.chartReadability
    ) {
      failedCriteria.push(
        `chartReadability (${audit.scores.chartReadability}/${audit.thresholds.chartReadability})`
      );
    }
    if (audit.scores.aiSlop < audit.thresholds.aiSlop) {
      failedCriteria.push(
        `aiSlop (${audit.scores.aiSlop}/${audit.thresholds.aiSlop})`
      );
    }
    if (audit.scores.learningValue < audit.thresholds.learningValue) {
      failedCriteria.push(
        `learningValue (${audit.scores.learningValue}/${audit.thresholds.learningValue})`
      );
    }

    return NextResponse.json({
      success: true,
      audit,
      passed,
      summary,
      failedCriteria: failedCriteria.length > 0 ? failedCriteria : undefined,
    });
  } catch (error) {
    console.error("[script-audit] Error:", error);
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Internal server error",
      },
      { status: 500 }
    );
  }
}
