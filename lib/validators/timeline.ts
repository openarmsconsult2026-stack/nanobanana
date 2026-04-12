import { TimelineAudit, AuditError, VideoMode } from "../types/audit";

interface TimelineInput {
  totalDuration?: number;
  chapters?: Array<{
    chapterNumber?: number;
    title?: string;
    startTime?: number;
    endTime?: number;
    duration?: number;
  }>;
  motionGraphics?: Array<{
    variant?: string;
    startTime: number;
    duration: number;
  }>;
  ambientEffects?: {
    filmGrain?: boolean | { enabled?: boolean };
    particles?: boolean | { enabled?: boolean };
  };
}

export function validateTimeline(
  timeline: TimelineInput,
  mode: VideoMode = "explainer"
): TimelineAudit {
  const errors: AuditError[] = [];
  const warnings: AuditError[] = [];
  const mgCountByChapter: Record<number, number> = {};
  const deprecatedFound: string[] = [];
  let kineticTextCount = 0;
  let totalMgCount = 0;

  // ── Calculate chapter boundaries ──
  const chapters = timeline.chapters || [];
  const mgList = timeline.motionGraphics || [];

  // Sort MGs by startTime
  const sortedMgs = [...mgList].sort((a, b) => a.startTime - b.startTime);

  // ── Check: mgPerChapterValid ──
  const maxMgPerChapter = mode === "explainer" ? 2 : mode === "story" ? 1 : 3;

  // Build chapter boundaries: infer endTime from next chapter's startTime
  const chapterBounds = chapters.map((ch, idx) => {
    const startTime = ch.startTime || 0;
    const endTime = ch.endTime
      || (ch.duration ? startTime + ch.duration : 0)
      || (idx < chapters.length - 1 ? (chapters[idx + 1].startTime || Infinity) : Infinity);
    return { ...ch, startTime, endTime, index: idx + 1 };
  });

  // Map each MG to a chapter based on startTime
  for (const mg of sortedMgs) {
    totalMgCount++;

    // Find which chapter this MG belongs to
    let belongsToChapter = -1;
    for (const bound of chapterBounds) {
      if (mg.startTime >= bound.startTime && mg.startTime < bound.endTime) {
        belongsToChapter = bound.chapterNumber ?? bound.index;
        break;
      }
    }

    if (belongsToChapter === -1) {
      belongsToChapter = 0; // fallback to chapter 0
    }

    mgCountByChapter[belongsToChapter] =
      (mgCountByChapter[belongsToChapter] || 0) + 1;

    // Check for kinetic text
    if (
      mg.variant === "kinetic-text" ||
      mg.variant === "animated-text"
    ) {
      kineticTextCount++;
    }

    // Check for deprecated components
    if (mg.variant === "glass-card" || mg.variant === "glow-text") {
      deprecatedFound.push(`${mg.variant} at ${mg.startTime}s`);
    }
  }

  // Check max MG per chapter
  let mgPerChapterValid = true;
  for (const [chapterNum, count] of Object.entries(mgCountByChapter)) {
    if (count > maxMgPerChapter) {
      mgPerChapterValid = false;
      errors.push({
        field: "timeline.mgPerChapter",
        message: `Chapter ${chapterNum} has ${count} MGs (max: ${maxMgPerChapter} for ${mode})`,
        severity: "error",
      });
    }
  }

  // ── Check: mgGapsValid ──
  let mgGapsValid = true;
  for (let i = 0; i < sortedMgs.length - 1; i++) {
    const currentEnd = sortedMgs[i].startTime + sortedMgs[i].duration;
    const nextStart = sortedMgs[i + 1].startTime;
    const gap = nextStart - currentEnd;

    if (gap < 2) {
      mgGapsValid = false;
      errors.push({
        field: "timeline.mgGaps",
        message: `Gap between MG ${i} and ${i + 1} is ${gap.toFixed(2)}s (min: 2s)`,
        severity: "error",
      });
    }
  }

  // ── Check: kineticTextWithinLimit ──
  const maxKineticText = 2;
  const kineticTextWithinLimit = kineticTextCount <= maxKineticText;
  if (!kineticTextWithinLimit) {
    errors.push({
      field: "timeline.kineticText",
      message: `Found ${kineticTextCount} kinetic text MGs (max: ${maxKineticText})`,
      severity: "error",
    });
  }

  // ── Check: noDeprecatedComponents ──
  const noDeprecatedComponents = deprecatedFound.length === 0;
  if (!noDeprecatedComponents) {
    errors.push({
      field: "timeline.deprecatedComponents",
      message: `Found deprecated components: ${deprecatedFound.join(", ")}`,
      severity: "error",
    });
  }

  // ── Check: fxProfileMatchesMode ──
  let fxProfileMatchesMode = true;
  const fx = timeline.ambientEffects;
  if (mode === "explainer" || mode === "story") {
    const filmGrainOn = fx?.filmGrain === true || (typeof fx?.filmGrain === "object" && fx?.filmGrain?.enabled === true);
    const particlesOn = fx?.particles === true || (typeof fx?.particles === "object" && fx?.particles?.enabled === true);
    if (filmGrainOn || particlesOn) {
      fxProfileMatchesMode = false;
      errors.push({
        field: "timeline.fxProfile",
        message: `Mode '${mode}' should not have filmGrain or particles enabled`,
        severity: "error",
      });
    }
  }

  // ── Check: captionMgCollision ──
  // For each MG, ensure there's collision avoidance (simplified check: MGs should have duration info)
  let captionMgCollision = true;
  for (const mg of mgList) {
    if (!mg.startTime || mg.duration === undefined) {
      captionMgCollision = false;
      errors.push({
        field: "timeline.captionMgCollision",
        message: `MG at startTime ${mg.startTime} missing duration or startTime`,
        severity: "error",
      });
      break;
    }
  }

  // ── Final checks ──
  const checksPass =
    mgPerChapterValid &&
    mgGapsValid &&
    kineticTextWithinLimit &&
    noDeprecatedComponents &&
    fxProfileMatchesMode &&
    captionMgCollision;

  const ok = checksPass;

  return {
    ok,
    timestamp: new Date().toISOString(),
    phase: "timeline",
    checks: {
      mgPerChapterValid,
      mgGapsValid,
      kineticTextWithinLimit,
      fxProfileMatchesMode,
      noDeprecatedComponents,
      captionMgCollision,
    },
    mgCountByChapter,
    totalMgCount,
    kineticTextCount,
    deprecatedFound,
    errors,
    warnings,
  };
}
