import { PostRenderAudit, MetaJson, AuditError } from "../types/audit";

interface PostRenderInput {
  videoDurationSeconds: number;
  audioDurationSeconds: number;
  captionEntries: Array<{
    startTime: number;
    endTime: number;
  }>;
  totalVODuration: number;
  metaJson?: any;
}

export function validatePostRender(data: PostRenderInput): PostRenderAudit {
  const errors: AuditError[] = [];
  const warnings: AuditError[] = [];

  let metaJson: MetaJson | null = null;
  let captionCoveragePercent = 0;

  // ── Check: audioDurationMatch ──
  const durationDiff = Math.abs(
    data.videoDurationSeconds - data.audioDurationSeconds
  );
  const audioDurationMatch = durationDiff <= 0.5;

  if (!audioDurationMatch) {
    errors.push({
      field: "post-render.audioDuration",
      message: `Video (${data.videoDurationSeconds}s) and audio (${data.audioDurationSeconds}s) duration mismatch (diff: ${durationDiff.toFixed(2)}s, tolerance: 0.5s)`,
      severity: "error",
    });
  }

  // ── Check: captionCoverage ──
  const captionEntries = data.captionEntries || [];
  let totalCaptionDuration = 0;

  for (const entry of captionEntries) {
    totalCaptionDuration += entry.endTime - entry.startTime;
  }

  const totalVODuration = data.totalVODuration || 1; // avoid division by zero
  captionCoveragePercent = (totalCaptionDuration / totalVODuration) * 100;
  const captionCoverage = captionCoveragePercent >= 80;

  if (!captionCoverage) {
    warnings.push({
      field: "post-render.captionCoverage",
      message: `Caption coverage ${captionCoveragePercent.toFixed(1)}% below 80% threshold`,
      severity: "warning",
    });
  }

  // ── Check: metaJsonValid ──
  let metaJsonValid = false;

  if (data.metaJson) {
    const metaObj = data.metaJson;
    const hasTitleVariations =
      metaObj.titleVariations &&
      Array.isArray(metaObj.titleVariations) &&
      metaObj.titleVariations.length >= 3;

    const hasDescription =
      metaObj.description &&
      typeof metaObj.description === "string" &&
      metaObj.description.trim().length > 0;

    const hasTags =
      metaObj.tags &&
      Array.isArray(metaObj.tags) &&
      metaObj.tags.length >= 10;

    metaJsonValid = hasTitleVariations && hasDescription && hasTags;

    if (!metaJsonValid) {
      if (!hasTitleVariations) {
        errors.push({
          field: "post-render.metaJson.titleVariations",
          message: `titleVariations must have >= 3 entries (found ${metaObj.titleVariations?.length || 0})`,
          severity: "error",
        });
      }

      if (!hasDescription) {
        errors.push({
          field: "post-render.metaJson.description",
          message: "description is missing or empty",
          severity: "error",
        });
      }

      if (!hasTags) {
        errors.push({
          field: "post-render.metaJson.tags",
          message: `tags must have >= 10 entries (found ${metaObj.tags?.length || 0})`,
          severity: "error",
        });
      }
    }

    // Preserve metaJson if provided
    if (metaJsonValid || (metaObj && typeof metaObj === "object")) {
      metaJson = metaObj;
    }
  } else {
    errors.push({
      field: "post-render.metaJson",
      message: "metaJson is missing",
      severity: "error",
    });
  }

  // ── Final verdict ──
  const ok = audioDurationMatch && metaJsonValid;

  return {
    ok,
    timestamp: new Date().toISOString(),
    phase: "post-render",
    checks: {
      audioDurationMatch,
      captionCoverage,
      metaJsonValid,
    },
    videoDurationSeconds: data.videoDurationSeconds,
    audioDurationSeconds: data.audioDurationSeconds,
    captionCoveragePercent,
    metaJson,
    errors,
    warnings,
  };
}
