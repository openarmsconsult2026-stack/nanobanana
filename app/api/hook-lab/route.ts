import { NextRequest, NextResponse } from "next/server";
import { validateHooks } from "@/lib/validators/hooks";

// ── Types ──

interface HookLabRequest {
  topic: string;
  count?: number;
}

interface HookLabResponse {
  success: boolean;
  topic: string;
  hooks: string[];
  audit: {
    ok: boolean;
    timestamp: string;
    phase: string;
    hooks: Array<{
      hookText: string;
      wordCount: number;
      hasOutcomeOrTension: boolean;
      hasBannedBuzzwords: boolean;
      score: number;
      notes: string;
    }>;
    passingHooks: number;
    chosenHookId: number | null;
    errors: Array<{
      field: string;
      message: string;
      severity: "error" | "warning";
    }>;
    warnings: Array<{
      field: string;
      message: string;
      severity: "error" | "warning";
    }>;
  };
  bestHook: string;
  bestHookIndex: number;
}

// ── Gemini Flash: Generate Hook Variants ──

async function generateHookVariants(
  topic: string,
  count: number,
  apiKey: string
): Promise<string[]> {
  const angles = [
    "Fear",
    "Greed",
    "Curiosity",
    "Contrarian",
    "Story",
    "Data",
    "Challenge",
    "Comparison",
  ];

  const prompt = `You are a hook-writing expert creating viral video hooks.

TOPIC: ${topic}
COUNT: Generate exactly ${count} hooks (max 10)

═══ HOOK GENERATION RULES ═══

Each hook MUST:
1. Be 8-18 words ONLY
2. Come from a DIFFERENT angle (use the angles list below)
3. Include at least ONE specific: number, price ($), time period, tool name, or percentage (%)
4. Be verifiable, surprising, and actionable
5. Avoid these buzzwords: "game-changer", "revolutionize", "unlock", "cutting-edge", "seamless", "leverage"

═══ HOOK ANGLES (use ALL ${count} angles if possible, vary them) ═══

1. FEAR: "You're losing $X/month by not..."
2. GREED: "This $20 tool replaced a $4,000/month..."
3. CURIOSITY: "I tested X for 30 days..."
4. CONTRARIAN: "Everyone says X but actually..."
5. STORY: "A [profession] in [location]..."
6. DATA: "47% of [group] don't..."
7. CHALLENGE: "Try this for [timeframe]..."
8. COMPARISON: "X vs Y: one costs $0..."

═══ EXAMPLES OF GOOD HOOKS ═══

✅ "ChatGPT costs $20/month and replaced a $4,000 copywriter."
✅ "I tested Notion for 30 days and cut my planning time by half."
✅ "80% of small businesses don't use email automation — yet."
✅ "Canva's $14.99/month plan beats a $5,000 designer."
✅ "Most AI tools charge per API call. Not this one."

═══ OUTPUT ═══

Return ONLY a JSON array of hook strings, nothing else. No markdown fences, no comments, no extra text.

Example format:
["hook 1 text here", "hook 2 text here", "hook 3 text here"]

YOUR HOOKS:`;

  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.9,
          maxOutputTokens: 2048,
          responseMimeType: "application/json",
        },
      }),
    }
  );

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(`Hook generation failed: ${response.status} ${JSON.stringify(err)}`);
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("No hooks generated");

  // Extract JSON from response (handle markdown fences + Gemini quirks)
  let jsonStr = text.trim();
  const fenceMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenceMatch) jsonStr = fenceMatch[1].trim();
  const bracketMatch = jsonStr.match(/\[[\s\S]*\]/);
  if (bracketMatch) jsonStr = bracketMatch[0];

  // Fix common Gemini JSON issues
  // 1. Trailing commas before ] or }
  jsonStr = jsonStr.replace(/,\s*([}\]])/g, "$1");
  // 2. Single-line // comments
  jsonStr = jsonStr.replace(/\/\/[^\n]*/g, "");
  // 3. Truncated JSON — try to close open brackets
  try {
    const result = JSON.parse(jsonStr) as string[];
    if (!Array.isArray(result)) {
      throw new Error("Response is not an array");
    }
    return result;
  } catch (firstErr) {
    // Attempt repair: count open vs close brackets
    let openBrackets = (jsonStr.match(/\[/g) || []).length;
    let closeBrackets = (jsonStr.match(/\]/g) || []).length;
    // Trim any trailing partial values
    jsonStr = jsonStr.replace(/,\s*$/, "");
    // Close unclosed structures
    while (closeBrackets < openBrackets) {
      jsonStr += "]";
      closeBrackets++;
    }
    // Retry trailing comma fix after repair
    jsonStr = jsonStr.replace(/,\s*([}\]])/g, "$1");
    return JSON.parse(jsonStr) as string[];
  }
}

// ── Main Route ──

export async function POST(req: NextRequest): Promise<NextResponse<HookLabResponse | { error: string }>> {
  try {
    const body = (await req.json()) as HookLabRequest;
    const { topic, count = 8 } = body;

    // Validation
    if (!topic || typeof topic !== "string" || !topic.trim()) {
      return NextResponse.json({ error: "Topic is required" }, { status: 400 });
    }

    if (!Number.isInteger(count) || count < 5 || count > 10) {
      return NextResponse.json(
        { error: "Count must be an integer between 5 and 10" },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "Gemini API key not configured" }, { status: 500 });
    }

    // ── Step 1: Generate hook variants ──
    console.log(`[hook-lab] Generating ${count} hook variants for "${topic}"...`);
    const hooks = await generateHookVariants(topic.trim(), count, apiKey);
    console.log(`[hook-lab] Generated ${hooks.length} hooks`);

    // ── Step 2: Validate hooks ──
    console.log(`[hook-lab] Validating hooks...`);
    const audit = validateHooks(hooks);
    console.log(
      `[hook-lab] Audit: ${audit.passingHooks}/${hooks.length} hooks passed threshold, ok=${audit.ok}`
    );

    // ── Step 3: Find best hook ──
    const bestHookIndex = audit.chosenHookId ?? 0;
    const bestHook = hooks[bestHookIndex] || hooks[0] || "";

    const response: HookLabResponse = {
      success: true,
      topic: topic.trim(),
      hooks,
      audit,
      bestHook,
      bestHookIndex,
    };

    return NextResponse.json(response);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("[hook-lab] Error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
