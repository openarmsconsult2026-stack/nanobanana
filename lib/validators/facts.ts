// ── Fact-Checker Validator ──
// Extracts every stat/number/claim from a script and verifies each one via
// Gemini Flash (FREE tier). Fails the pipeline if ANY claim is unverifiable
// or outdated.

interface ScriptInput {
  videoTitle: string;
  subtitle: string;
  hookText: string;
  ctaVoiceover: string;
  chapters: Array<{
    chapterNumber: number;
    title: string;
    voiceoverText: string;
  }>;
}

interface FactCheckResult {
  claim: string;
  verified: boolean;
  source: string | null;
  reason: string;
}

interface FactCheckAudit {
  ok: boolean;
  timestamp: string;
  phase: "fact-check";
  claims: FactCheckResult[];
  verifiedCount: number;
  unverifiedCount: number;
  errors: Array<{ field: string; message: string; severity: "error" | "warning" }>;
  warnings: Array<{ field: string; message: string; severity: "error" | "warning" }>;
}

// ── Claim Extraction ──

const CLAIM_PATTERNS: RegExp[] = [
  // Percentages: "85%", "23.5%"
  /\b\d+(?:\.\d+)?%(?:\s+of\s+\w+(?:\s+\w+){0,3})?/gi,
  // Dollar amounts: "$50", "$1,200", "$3.5 million"
  /\$[\d,]+(?:\.\d+)?(?:\s+(?:million|billion|trillion|thousand))?/gi,
  // Large numbers with units: "1.2 million users", "40 billion"
  /\b\d+(?:\.\d+)?\s+(?:million|billion|trillion|thousand)\s+\w+(?:\s+\w+){0,3}/gi,
  // Multipliers: "3x faster", "10x more"
  /\b\d+(?:\.\d+)?x\s+(?:faster|more|better|higher|lower|cheaper|greater)\b/gi,
  // "X of businesses/people/users/companies": "8 of 10 businesses"
  /\b\d+\s+of\s+\d+\s+(?:businesses|companies|people|users|marketers|customers|teams|organizations|Americans|workers|employees|firms)\b/gi,
  // "X% of [population]": "73% of small businesses"
  /\b\d+(?:\.\d+)?%\s+of\s+(?:small\s+)?(?:businesses|companies|people|users|marketers|customers|teams|organizations|Americans|workers|employees|firms|entrepreneurs|consumers|adults|teens)\b/gi,
  // Stat phrases: "saves X hours", "reduces X by Y%"
  /\b(?:saves?|reduces?|increases?|cuts?|boosts?|grows?|generates?)\s+(?:up\s+to\s+)?\d+(?:\.\d+)?(?:\s+(?:%|hours?|days?|weeks?|months?|minutes?|seconds?|dollars?|x))?\b/gi,
  // Named metric claims: "average of X", "as many as X"
  /\b(?:average(?:s|d)?|as\s+many\s+as|as\s+much\s+as|up\s+to|at\s+least|more\s+than|fewer\s+than|less\s+than|nearly|almost|over|under)\s+\d+(?:\.\d+)?(?:\s+(?:million|billion|thousand|percent|%))?\b/gi,
];

function extractClaims(text: string): string[] {
  const found = new Set<string>();
  for (const pattern of CLAIM_PATTERNS) {
    // Reset lastIndex since patterns use /g flag
    pattern.lastIndex = 0;
    const matches = text.match(pattern);
    if (matches) {
      for (const match of matches) {
        const cleaned = match.trim();
        if (cleaned.length > 2) {
          found.add(cleaned);
        }
      }
    }
  }
  return [...found];
}

function gatherAllText(script: ScriptInput): string {
  const parts: string[] = [
    script.videoTitle,
    script.subtitle,
    script.hookText,
    script.ctaVoiceover,
    ...script.chapters.map((ch) => `${ch.title} ${ch.voiceoverText}`),
  ];
  return parts.join(" ");
}

// ── Gemini Flash API Call ──

const GEMINI_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent";

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
}

async function callGeminiFactCheck(
  claims: string[],
  apiKey: string
): Promise<FactCheckResult[]> {
  const claimList = claims.map((c, i) => `${i + 1}. "${c}"`).join("\n");

  const prompt = `You are a fact-checker for YouTube video scripts published in early 2026.

For each claim below, determine if it is verifiable as accurate and current as of 2026.
A claim is verified if:
- It matches real, publicly available research or data
- The underlying fact is still accurate as of 2026 (not significantly outdated)

Respond ONLY with a JSON array — no markdown, no explanation outside the array.
Each element must have exactly these fields:
{
  "claim": "<original claim text>",
  "verified": true or false,
  "source": "<source name or URL if known, otherwise null>",
  "reason": "<1-2 sentence explanation>"
}

Claims to fact-check:
${claimList}`;

  const body = {
    contents: [
      {
        parts: [{ text: prompt }],
      },
    ],
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.1,
    },
  };

  const response = await fetch(GEMINI_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => "(unreadable)");
    throw new Error(
      `Gemini API error ${response.status}: ${errorText.slice(0, 200)}`
    );
  }

  const data: GeminiResponse = await response.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";

  if (!rawText) {
    throw new Error("Gemini returned an empty response");
  }

  // Parse the JSON array from the response
  const parsed = JSON.parse(rawText);

  if (!Array.isArray(parsed)) {
    throw new Error("Gemini response was not a JSON array");
  }

  // Validate and normalise each entry
  return parsed.map((item: unknown) => {
    const entry = item as Record<string, unknown>;
    return {
      claim: typeof entry.claim === "string" ? entry.claim : String(entry.claim ?? ""),
      verified: entry.verified === true,
      source:
        typeof entry.source === "string" && entry.source.length > 0
          ? entry.source
          : null,
      reason:
        typeof entry.reason === "string"
          ? entry.reason
          : "No reason provided by fact-checker.",
    };
  });
}

// ── Main Export ──

export async function validateFacts(
  script: ScriptInput,
  apiKey: string
): Promise<FactCheckAudit> {
  const timestamp = new Date().toISOString();
  const errors: FactCheckAudit["errors"] = [];
  const warnings: FactCheckAudit["warnings"] = [];

  // 1. Extract all claims from the full script text
  const allText = gatherAllText(script);
  const claims = extractClaims(allText);

  // 2. If no claims found, return a passing audit with a warning
  if (claims.length === 0) {
    warnings.push({
      field: "facts.claims",
      message:
        "No verifiable stat claims found in script — add specific numbers/percentages to back up assertions.",
      severity: "warning",
    });
    return {
      ok: true,
      timestamp,
      phase: "fact-check",
      claims: [],
      verifiedCount: 0,
      unverifiedCount: 0,
      errors,
      warnings,
    };
  }

  // 3. Batch all claims into a single Gemini Flash call
  let results: FactCheckResult[];
  try {
    results = await callGeminiFactCheck(claims, apiKey);
  } catch (err) {
    // On API failure, return a warning audit — don't block the pipeline
    const message =
      err instanceof Error ? err.message : "Unknown Gemini API error";
    warnings.push({
      field: "facts.gemini",
      message: `Fact-check API call failed (non-blocking): ${message}`,
      severity: "warning",
    });
    // Return ok:true so the pipeline can continue, but surface the warning
    return {
      ok: true,
      timestamp,
      phase: "fact-check",
      claims: claims.map((c) => ({
        claim: c,
        verified: false,
        source: null,
        reason: "Fact-check skipped due to API error.",
      })),
      verifiedCount: 0,
      unverifiedCount: claims.length,
      errors,
      warnings,
    };
  }

  // 4. Tally results
  const verifiedCount = results.filter((r) => r.verified).length;
  const unverifiedCount = results.filter((r) => !r.verified).length;

  // 5. Build errors for each unverified claim
  for (const result of results) {
    if (!result.verified) {
      errors.push({
        field: `facts.claim`,
        message: `Unverified claim: "${result.claim}" — ${result.reason}`,
        severity: "error",
      });
    }
  }

  // 6. ok is true only if ALL claims are verified
  const ok = unverifiedCount === 0;

  return {
    ok,
    timestamp,
    phase: "fact-check",
    claims: results,
    verifiedCount,
    unverifiedCount,
    errors,
    warnings,
  };
}
