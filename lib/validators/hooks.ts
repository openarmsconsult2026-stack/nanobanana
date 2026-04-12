import { HookAudit, AuditError } from "../types/audit";

const BANNED_BUZZWORDS = [
  "game-changer",
  "revolutionize",
  "unlock the power",
  "cutting-edge",
  "seamless",
  "leverage",
  "synergy",
  "transform",
  "in today's fast-paced world",
];

const OUTCOME_TENSION_PATTERNS = [
  /\d+/,                    // numbers
  /\$/,                      // dollar sign
  /%/,                       // percentage
  /without/i,
  /even if/i,
  /so that/i,
  /but/i,
  /instead/i,
  /only/i,
  /just/i,
  /before/i,
  /after/i,
  /how/i,
];

export function validateHooks(hooks: string[]): HookAudit {
  const errors: AuditError[] = [];
  const warnings: AuditError[] = [];
  const hookScores = hooks.map((hookText, idx) => {
    let score = 10;
    const issues: string[] = [];

    // Check word count (8-18 words)
    const wordCount = hookText.trim().split(/\s+/).length;
    if (wordCount < 8 || wordCount > 18) {
      score -= 2;
      issues.push(`Word count ${wordCount} outside 8-18 range`);
    }

    // Check for outcome/tension signals
    const hasOutcomeOrTension = OUTCOME_TENSION_PATTERNS.some((pattern) =>
      pattern.test(hookText)
    );
    if (!hasOutcomeOrTension) {
      score -= 2;
      issues.push("Missing outcome/tension signal (numbers, $, %, without, etc)");
    }

    // Check for banned buzzwords
    const hasBannedBuzzwords = BANNED_BUZZWORDS.some((buzzword) =>
      hookText.toLowerCase().includes(buzzword.toLowerCase())
    );
    if (hasBannedBuzzwords) {
      score -= 2;
      issues.push("Contains banned buzzword");
    }

    // Clamp score to 0-10
    score = Math.max(0, Math.min(10, score));

    return {
      hookText,
      wordCount,
      hasOutcomeOrTension,
      hasBannedBuzzwords,
      score,
      notes: issues.join("; "),
    };
  });

  // Count passing hooks (score >= 7)
  const passingHooks = hookScores.filter((h) => h.score >= 7).length;

  // Find the highest-scoring hook
  let chosenHookId: number | null = null;
  if (hookScores.length > 0) {
    chosenHookId = hookScores.reduce(
      (maxIdx, current, idx) =>
        current.score > hookScores[maxIdx].score ? idx : maxIdx,
      0
    );
  }

  // Gate: at least 2 hooks must score >= 7
  const ok = passingHooks >= 2;

  if (!ok) {
    errors.push({
      field: "hooks",
      message: `Only ${passingHooks} hooks passed threshold (need >= 2 with score >= 7)`,
      severity: "error",
    });
  }

  if (hooks.length === 0) {
    errors.push({
      field: "hooks",
      message: "No hooks provided",
      severity: "error",
    });
  }

  return {
    ok,
    timestamp: new Date().toISOString(),
    phase: "hook",
    hooks: hookScores,
    passingHooks,
    chosenHookId,
    errors,
    warnings,
  };
}
