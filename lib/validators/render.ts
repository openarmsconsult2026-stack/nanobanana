import { RenderAudit, AuditError } from "../types/audit";

interface RenderRequestInput {
  projectId: string;
  timeline: any;
  compositionId?: string;
}

export function validateRender(
  renderRequest: RenderRequestInput
): RenderAudit {
  const errors: AuditError[] = [];
  const warnings: AuditError[] = [];

  const { projectId, timeline, compositionId } = renderRequest;

  let totalFrames = 0;
  let totalDurationSeconds = 0;

  // ── Check: totalFramesValid ──
  let totalFramesValid = false;
  if (timeline && timeline.totalDuration !== undefined) {
    totalDurationSeconds = timeline.totalDuration;
    totalFrames = totalDurationSeconds * 30; // 30 fps

    if (
      Number.isFinite(totalFrames) &&
      totalFrames > 0 &&
      !Number.isNaN(totalFrames)
    ) {
      totalFramesValid = true;
    } else {
      errors.push({
        field: "render.totalFrames",
        message: `totalDuration ${totalDurationSeconds}s produces invalid frame count ${totalFrames}`,
        severity: "error",
      });
    }
  } else {
    errors.push({
      field: "render.totalFrames",
      message: "timeline.totalDuration is missing or undefined",
      severity: "error",
    });
  }

  // ── Check: timelineNotDoubleWrapped ──
  let timelineNotDoubleWrapped = true;
  if (timeline && timeline.timeline !== undefined) {
    timelineNotDoubleWrapped = false;
    errors.push({
      field: "render.timeline",
      message: "timeline should NOT have nested timeline.timeline property",
      severity: "error",
    });
  }

  // ── Check: noDeprecatedComponents ──
  let noDeprecatedComponents = true;
  const deprecatedVariants = ["glass-card", "glow-text"];
  const mgs = timeline?.motionGraphics || [];

  for (const mg of mgs) {
    if (mg.variant && deprecatedVariants.includes(mg.variant)) {
      noDeprecatedComponents = false;
      errors.push({
        field: "render.deprecatedComponents",
        message: `Found deprecated motion graphic variant: ${mg.variant}`,
        severity: "error",
      });
      break;
    }
  }

  // ── Check: captionsAlignWithAudio ──
  let captionsAlignWithAudio = true;
  const voiceoverScripts = timeline?.voiceoverScript || [];

  for (const vo of voiceoverScripts) {
    if (vo.captions && Array.isArray(vo.captions)) {
      for (const caption of vo.captions) {
        const durationSeconds = timeline.totalDuration || 0;
        if (
          caption.endTime !== undefined &&
          caption.endTime > durationSeconds + 0.5
        ) {
          captionsAlignWithAudio = false;
          errors.push({
            field: "render.captionTiming",
            message: `Caption endTime ${caption.endTime}s exceeds video duration ${durationSeconds}s + 0.5s tolerance`,
            severity: "error",
          });
          break;
        }
      }
    }
  }

  // ── Check: compositionExists ──
  let compositionExists = false;
  const validCompositions = ["AdComposition", "YouTubeComposition"];

  if (
    compositionId &&
    validCompositions.includes(compositionId)
  ) {
    compositionExists = true;
  } else if (!compositionId) {
    errors.push({
      field: "render.compositionId",
      message: "compositionId is not specified",
      severity: "error",
    });
  } else {
    errors.push({
      field: "render.compositionId",
      message: `compositionId '${compositionId}' is not in allowed list: ${validCompositions.join(", ")}`,
      severity: "error",
    });
  }

  // ── Final verdict ──
  const ok =
    totalFramesValid &&
    timelineNotDoubleWrapped &&
    noDeprecatedComponents &&
    captionsAlignWithAudio &&
    compositionExists;

  return {
    ok,
    timestamp: new Date().toISOString(),
    phase: "render",
    checks: {
      totalFramesValid,
      timelineNotDoubleWrapped,
      noDeprecatedComponents,
      captionsAlignWithAudio,
      compositionExists,
    },
    totalFrames,
    totalDurationSeconds,
    errors,
    warnings,
  };
}
