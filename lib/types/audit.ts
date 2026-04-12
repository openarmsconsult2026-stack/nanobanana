// ── Audit Checkpoint Types ──
// Every major phase emits an audit object. Next phase refuses to run if audit is missing or below threshold.

// ── Shared ──

export interface AuditError {
  field: string;
  message: string;
  severity: "error" | "warning";
}

export interface BaseAudit {
  ok: boolean;
  timestamp: string;
  errors: AuditError[];
  warnings: AuditError[];
}

// ── 1. Hook Audit (before full script) ──

export interface HookScore {
  hookText: string;
  wordCount: number;
  hasOutcomeOrTension: boolean;
  hasBannedBuzzwords: boolean;
  score: number; // 0-10
  notes: string;
}

export interface HookAudit extends BaseAudit {
  phase: "hook";
  hooks: HookScore[];
  passingHooks: number; // must be >= 2
  chosenHookId: number | null; // index of best hook
}

// ── 2. Script Audit (after script generation) ──

export interface ChapterAudit {
  chapterNumber: number;
  hasCoreConcept: boolean;
  hasConcreteExample: boolean;
  hasActionStep: boolean;
  hasBannedPhrases: string[];
  mgDataValid: boolean; // no round numbers, labels <=20 chars, <=5 data points
  mgCount: number;
  issues: string[];
}

export interface ScriptAudit extends BaseAudit {
  phase: "script";
  scores: {
    factualAccuracy: number;  // 0-10, threshold: 9
    chartReadability: number; // 0-10, threshold: 9
    aiSlop: number;           // 0-10, threshold: 10
    learningValue: number;    // 0-10, threshold: 9
  };
  thresholds: {
    factualAccuracy: number;
    chartReadability: number;
    aiSlop: number;
    learningValue: number;
  };
  chapters: ChapterAudit[];
  hookCheck: boolean; // hook appears in first 2 sentences
  notes: string;
}

// ── 3. Timeline Audit (after timeline assembly) ──

export interface TimelineAudit extends BaseAudit {
  phase: "timeline";
  checks: {
    mgPerChapterValid: boolean;     // no chapter exceeds max MGs
    mgGapsValid: boolean;           // 2s+ gap between all MGs
    kineticTextWithinLimit: boolean; // max 2 big kinetic moments per video
    fxProfileMatchesMode: boolean;  // FX intensity respects mode
    noDeprecatedComponents: boolean; // no glass-card, glow-text
    captionMgCollision: boolean;    // captions hide during MGs
  };
  mgCountByChapter: Record<number, number>;
  totalMgCount: number;
  kineticTextCount: number;
  deprecatedFound: string[];
}

// ── 4. Render Audit (before render spawn) ──

export interface RenderAudit extends BaseAudit {
  phase: "render";
  checks: {
    totalFramesValid: boolean;      // positive number, not NaN
    timelineNotDoubleWrapped: boolean;
    noDeprecatedComponents: boolean;
    captionsAlignWithAudio: boolean; // caption windows within VO duration
    compositionExists: boolean;
  };
  totalFrames: number;
  totalDurationSeconds: number;
}

// ── 5. Post-Render Audit (after render completes) ──

export interface PostRenderAudit extends BaseAudit {
  phase: "post-render";
  checks: {
    audioDurationMatch: boolean;   // audio vs video duration within 0.5s
    captionCoverage: boolean;      // captions exist for >80% of VO duration
    metaJsonValid: boolean;        // has titles, tags, description
  };
  videoDurationSeconds: number;
  audioDurationSeconds: number;
  captionCoveragePercent: number;
  metaJson: MetaJson | null;
}

// ── Meta JSON (output for YouTube upload) ──

export interface MetaJson {
  titleVariations: string[];   // at least 3
  description: string;         // full YouTube description with timestamps
  tags: string[];              // 10-15 tags
  shortHooks: string[];        // 3+ hook variants for Shorts
  thumbnailConcepts: string[]; // 2+ concepts
  category: string;
  playlistSuggestion: string;
}

// ── Mode System ──

export type VideoMode = "explainer" | "story" | "hype";

export interface ModeConfig {
  mode: VideoMode;
  sceneDistribution: Record<string, number>; // percentages
  springPreset: string[];                     // which springs to favor
  mgDensity: { min: number; max: number; durationRange: [number, number] };
  captionPace: { chunkSize: number; style: string };
  maxKineticText: number;
  maxFxIntensity: "none" | "safe" | "energetic";
  allowedSceneTypes: string[];
}

// ── Pipeline Audit Chain ──

export interface PipelineAuditChain {
  projectId: string;
  hookAudit?: HookAudit;
  scriptAudit?: ScriptAudit;
  timelineAudit?: TimelineAudit;
  renderAudit?: RenderAudit;
  postRenderAudit?: PostRenderAudit;
}
