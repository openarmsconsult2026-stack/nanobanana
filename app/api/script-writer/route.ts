import { NextRequest, NextResponse } from "next/server";
import { CAMERA_MOVES_PROMPT_REFERENCE, CAMERA_MOVES } from "@/lib/cameraMoves";

// Suppress unused import warning — CAMERA_MOVES is available for future use
void CAMERA_MOVES;

interface ScriptWriterRequest {
  mode: "enhance" | "batch" | "storyboard" | "ad-storyboard" | "voiceover-scripts";
  input: string;
  count?: number;
  style?: string;
  model?: string;
  businessName?: string;
  brandColors?: string[];
  targetAudience?: string;
  goal?: string;
  keyMessage?: string;
  tone?: string;
  cta?: string;
  scenes?: Array<{title: string, prompt: string}>;
}

interface PromptResult {
  title: string;
  prompt: string;
  scene?: number;
  sceneType?: string;
  notes?: string;
  cameraMove?: string;
  cameraMoveId?: string;
  duration?: number;
}

interface ScriptWriterResponse {
  success: boolean;
  mode: string;
  results: PromptResult[];
}

async function callGeminiAPI(prompt: string): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("Gemini API key not configured");
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 60000);

  try {
    const requestBody = {
      contents: [
        {
          parts: [
            {
              text: prompt,
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.8,
        maxOutputTokens: 4096,
      },
    };

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      }
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(
        `Gemini API error: ${response.status} ${JSON.stringify(errorData)}`
      );
    }

    const data = await response.json();

    // Extract text from candidates[0].content.parts[0].text
    const text = (
      data as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      }
    ).candidates?.[0]?.content?.parts?.[0]?.text;

    if (!text) {
      throw new Error("No text response from Gemini API");
    }

    return text;
  } finally {
    clearTimeout(timeoutId);
  }
}

function buildEnhancePrompt(input: string, style?: string, model?: string): string {
  const styleHint = style || "photorealistic";
  const modelHint = model || "any";

  return `You are an elite AI image prompt engineer and professional photography director. Transform the user's idea into a masterfully crafted image generation prompt using professional photography and cinematography language.

Structure your output with these elements (write as a single flowing prompt, not labeled sections):
- FRAME: Composition type (rule of thirds, golden ratio, centered, leading lines, negative space)
- SUBJECT: Precise subject description with posture, expression, material details
- CAMERA: Lens choice (24mm wide, 50mm standard, 85mm portrait, 135mm telephoto), aperture (f/1.4 shallow to f/11 deep), camera angle
- LIGHT: Lighting setup (golden hour, rim light, Rembrandt, butterfly, split, natural diffused, dramatic chiaroscuro)
- BACKGROUND: Environment with depth, bokeh quality, atmospheric effects
- STYLE: Art direction (editorial, commercial, cinematic, documentary, fine art)
- QUALITY: Technical modifiers (8K resolution, ultra-detailed, sharp focus, professional color grading)
- EXCLUDE: Things to avoid (blurry, distorted, watermark, text, artificial, oversaturated)

End with an EXCLUDE clause using "Avoid:" prefix.
Keep under 400 words. Return ONLY the optimized prompt text.

Style hint: ${styleHint}
Target model: ${modelHint}

User's idea: ${input}`;
}

function buildBatchPrompt(
  input: string,
  count: number,
  style?: string,
  model?: string
): string {
  const styleHint = style || "varied";
  const modelHint = model || "any";

  return `You are an elite AI image prompt engineer creating a cohesive visual series. Generate exactly ${count} unique prompts that feel like they belong together but each offers a distinct visual perspective.

Rules for variety:
- Each prompt MUST use a different camera angle (aerial, eye-level, low-angle, bird's-eye, dutch angle, over-the-shoulder)
- Each prompt MUST use different lighting (golden hour, blue hour, studio, natural diffused, dramatic shadow, neon, candlelight)
- Mix composition styles (wide establishing, medium, close-up, extreme close-up, panoramic)
- Include quality modifiers: 8K, ultra-detailed, professional photography
- Every prompt MUST end with an "Avoid:" exclusion clause

Return as a JSON array (no markdown, no code fences, just raw JSON):
[
  {"title": "short descriptive title", "prompt": "detailed prompt ending with Avoid: ...", "notes": "what makes this shot unique"},
  ...
]

Style hint: ${styleHint}
Target model: ${modelHint}
Number of prompts: ${count}

User's theme: ${input}`;
}

function buildStoryboardPrompt(
  input: string,
  count: number,
  style?: string,
  model?: string
): string {
  const styleHint = style || "cinematic";
  const modelHint = model || "any";

  return `You are a professional cinematographer and visual storyteller creating a shot list. Create ${count} sequential scenes that tell a compelling visual narrative. Each scene should be a specific shot with cinematic camera direction.

CAMERA MOVE LIBRARY (use these exact descriptions for cameraMove field):
${CAMERA_MOVES_PROMPT_REFERENCE}

Rules:
- Each scene gets a specific camera move from the library above
- Vary the camera techniques across scenes (don't repeat the same move)
- Include professional lighting direction in every prompt
- Every prompt MUST end with an "Avoid:" exclusion clause
- Suggested durations: 3-8 seconds per scene
- Think like a cinematographer: establish → develop → climax → resolve

Return as a JSON array (no markdown, no code fences, just raw JSON):
[
  {"title": "Scene Title", "scene": 1, "prompt": "detailed image/video prompt with Avoid: clause", "cameraMove": "exact camera move prompt snippet", "cameraMoveId": "move-id", "duration": 5, "notes": "cinematographer's note on this shot"},
  ...
]

Style hint: ${styleHint}
Target model: ${modelHint}
Number of scenes: ${count}

User's concept: ${input}`;
}

function buildAdStoryboardPrompt(
  input: string,
  count: number,
  businessName: string,
  brandColors: string[],
  targetAudience: string,
  goal: string,
  keyMessage: string,
  tone: string,
  cta: string,
  style?: string,
  model?: string
): string {
  const styleHint = style || "commercial cinematic";
  const modelHint = model || "any";
  const colorStr = brandColors.length > 0 ? brandColors.join(", ") : "professional neutral tones";

  return `You are an award-winning advertising creative director and cinematographer. Create a ${count}-scene video ad storyboard optimized for conversion.

AD BRIEF:
- Business: ${businessName}
- Industry: ${input}
- Brand Colors: ${colorStr}
- Target Audience: ${targetAudience}
- Goal: ${goal}
- Key Message: ${keyMessage}
- Tone: ${tone}
- CTA: ${cta}

AD STRUCTURE (follow this pattern):
Scene 1: HOOK — Grab attention in first 2 seconds. Bold visual, pattern interrupt, or emotional trigger.
Scene 2-${Math.max(2, count - 2)}: PROBLEM + SOLUTION — Show the pain point, then the transformation.
Scene ${count - 1}: SOCIAL PROOF / BENEFIT — Results, happy customers, or key benefit visualization.
Scene ${count}: CTA — Clear call-to-action with brand identity.

CAMERA MOVE LIBRARY:
${CAMERA_MOVES_PROMPT_REFERENCE}

Rules:
- Use brand colors (${colorStr}) as accent colors in scenes
- Each scene gets a camera move from the library
- Include professional lighting in every prompt
- Every prompt ends with "Avoid:" exclusion clause
- Durations: Hook=2-3s, Middle=4-6s, CTA=3-4s
- Make it feel premium and cinematic, not stock-photo generic
- IMPORTANT: Classify each scene with "sceneType":
  - "people" = faces visible (portraits, conversations, testimonials, team shots, clients)
  - "environment" = spaces, buildings, interiors, equipment, products (no prominent faces)
  - "action" = motion/activity where faces are NOT the focus (hands, wide shots, overhead, equipment in use)
  - "cta" = call-to-action / brand outro with text/graphics
- For "action" scenes, write prompts that avoid showing faces: use "shot from behind", "overhead view", "close-up of hands", "wide angle", "waist-level shot"

Return as a JSON array (no markdown, no code fences, just raw JSON):
[
  {"title": "Scene Title", "scene": 1, "sceneType": "people|environment|action|cta", "prompt": "detailed prompt with brand integration and Avoid: clause", "cameraMove": "camera move prompt snippet", "cameraMoveId": "move-id", "duration": 3, "notes": "creative director note"},
  ...
]

Style hint: ${styleHint}
Target model: ${modelHint}
Number of scenes: ${count}`;
}

function buildVoiceoverScriptsPrompt(
  scenes: Array<{title: string, prompt: string}>,
  businessName: string,
  industry: string,
  tone: string,
  cta: string
): string {
  const scenesJson = JSON.stringify(scenes, null, 2);

  return `You are a professional voiceover copywriter writing natural spoken scripts for a video advertisement.

CONTEXT:
- Business: ${businessName}
- Industry: ${industry}
- Tone: ${tone}
- Call-to-Action: ${cta}

SCENES:
${scenesJson}

TASK: Write 1-2 sentence natural spoken voiceover scripts for each scene. The scripts should:
- Sound conversational and natural (as if spoken aloud, not read)
- Match the specified tone (${tone})
- Flow smoothly from scene to scene
- Build towards the CTA: "${cta}"
- Each script should feel connected to its visual scene

Return as a JSON array with NO markdown, NO code fences (just raw JSON):
[
  {"sceneIndex": 0, "text": "spoken words for scene 1..."},
  {"sceneIndex": 1, "text": "spoken words for scene 2..."},
  ...
]`;
}

function extractJsonFromResponse(text: string): unknown[] {
  // Try to parse as direct JSON first
  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // Continue to regex extraction
  }

  // Try to extract JSON array using regex (strip markdown code fences)
  const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[1].trim());
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // Continue to bracket extraction
    }
  }

  // Try to find raw JSON array in the text
  const bracketMatch = text.match(/\[\s*\{[\s\S]*?\}\s*\]/);
  if (bracketMatch) {
    try {
      const parsed = JSON.parse(bracketMatch[0]);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // Failed to parse
    }
  }

  throw new Error("Could not extract valid JSON array from response");
}

function validateCount(count: number | undefined, mode: string): number {
  if (count === undefined) {
    if (mode === "storyboard" || mode === "ad-storyboard") return 6;
    return 8;
  }
  const parsed = Number(count);
  if (!Number.isInteger(parsed) || parsed < 1) throw new Error("Count must be a positive integer");
  if (mode === "batch" && (parsed < 1 || parsed > 20)) throw new Error("Count for batch mode must be between 1 and 20");
  if (mode === "storyboard" && (parsed < 3 || parsed > 15)) throw new Error("Count for storyboard mode must be between 3 and 15");
  if (mode === "ad-storyboard" && (parsed < 4 || parsed > 12)) throw new Error("Count for ad-storyboard mode must be between 4 and 12");
  return parsed;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const {
      mode,
      input,
      count,
      style,
      model,
    } = body as ScriptWriterRequest;

    // Validate API key
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "Gemini API key not configured" },
        { status: 500 }
      );
    }

    // Validate mode
    if (!mode || !["enhance", "batch", "storyboard", "ad-storyboard", "voiceover-scripts"].includes(mode)) {
      return NextResponse.json(
        {
          error: "Mode must be one of: enhance, batch, storyboard, ad-storyboard, voiceover-scripts",
        },
        { status: 400 }
      );
    }

    // Validate input
    if (!input || !input.trim()) {
      return NextResponse.json({ error: "Input is required" }, { status: 400 });
    }

    if (input.trim().length > 2000) {
      return NextResponse.json(
        { error: "Input must be 2000 characters or less" },
        { status: 400 }
      );
    }

    // Validate voiceover-scripts specific requirements
    if (mode === "voiceover-scripts") {
      const scenes = (body as ScriptWriterRequest).scenes;
      if (!scenes || !Array.isArray(scenes) || scenes.length === 0) {
        return NextResponse.json(
          { error: "Scenes array is required for voiceover-scripts mode" },
          { status: 400 }
        );
      }
      
      const businessName = (body as ScriptWriterRequest).businessName;
      const tone = (body as ScriptWriterRequest).tone;
      const cta = (body as ScriptWriterRequest).cta;
      
      if (!businessName || !businessName.trim()) {
        return NextResponse.json(
          { error: "businessName is required for voiceover-scripts mode" },
          { status: 400 }
        );
      }
      
      if (!tone || !tone.trim()) {
        return NextResponse.json(
          { error: "tone is required for voiceover-scripts mode" },
          { status: 400 }
        );
      }
      
      if (!cta || !cta.trim()) {
        return NextResponse.json(
          { error: "cta is required for voiceover-scripts mode" },
          { status: 400 }
        );
      }

      try {
        const geminiPrompt = buildVoiceoverScriptsPrompt(
          scenes as Array<{title: string, prompt: string}>,
          businessName,
          input.trim(),
          tone,
          cta
        );

        const geminiResponse = await callGeminiAPI(geminiPrompt);

        try {
          const parsedArray = extractJsonFromResponse(geminiResponse);

          const results: PromptResult[] = parsedArray
            .map((item: unknown) => {
              const obj = item as Record<string, unknown>;
              return {
                title: `Scene ${obj.sceneIndex ?? "?"}`,
                prompt: String(obj.text || ""),
                scene: obj.sceneIndex != null ? Number(obj.sceneIndex) : undefined,
              };
            })
            .filter((r) => r.prompt.trim().length > 0);

          if (results.length === 0) {
            throw new Error("No valid voiceover scripts extracted from response");
          }

          const response: ScriptWriterResponse = {
            success: true,
            mode,
            results,
          };

          return NextResponse.json(response);
        } catch (parseErr) {
          const message =
            parseErr instanceof Error
              ? parseErr.message
              : "Failed to parse API response";
          console.error("JSON parsing error:", message);
          const isDev = process.env.NODE_ENV === "development";
          const clientMessage = isDev
            ? `Parse error: ${message}`
            : "Failed to generate voiceover scripts. Please try again.";
          return NextResponse.json({ error: clientMessage }, { status: 500 });
        }
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "Unknown error";
        console.error("Voiceover script generation error:", message);
        const isDev = process.env.NODE_ENV === "development";
        const clientMessage = isDev
          ? message
          : "Voiceover script generation failed. Please try again.";
        return NextResponse.json({ error: clientMessage }, { status: 500 });
      }
    }

    // Validate and normalize count
    let finalCount = 8;
    if (mode !== "enhance") {
      try {
        finalCount = validateCount(count, mode);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Invalid count";
        return NextResponse.json({ error: message }, { status: 400 });
      }
    }

    // Build appropriate prompt
    let geminiPrompt: string;

    if (mode === "enhance") {
      geminiPrompt = buildEnhancePrompt(input.trim(), style, model);
    } else if (mode === "batch") {
      geminiPrompt = buildBatchPrompt(input.trim(), finalCount, style, model);
    } else if (mode === "ad-storyboard") {
      geminiPrompt = buildAdStoryboardPrompt(
        input.trim(),
        finalCount,
        (body as ScriptWriterRequest).businessName || "Business",
        (body as ScriptWriterRequest).brandColors || [],
        (body as ScriptWriterRequest).targetAudience || "general audience",
        (body as ScriptWriterRequest).goal || "increase brand awareness",
        (body as ScriptWriterRequest).keyMessage || "",
        (body as ScriptWriterRequest).tone || "professional",
        (body as ScriptWriterRequest).cta || "Learn More",
        style,
        model
      );
    } else {
      // storyboard
      geminiPrompt = buildStoryboardPrompt(input.trim(), finalCount, style, model);
    }

    // Call Gemini API
    const geminiResponse = await callGeminiAPI(geminiPrompt);

    // Parse response based on mode
    let results: PromptResult[];

    if (mode === "enhance") {
      // For enhance mode, the response IS the prompt
      results = [
        {
          title: "Enhanced Prompt",
          prompt: geminiResponse.trim(),
        },
      ];
    } else {
      // For batch, storyboard, and ad-storyboard, parse JSON
      try {
        const parsedArray = extractJsonFromResponse(geminiResponse);

        results = parsedArray
          .map((item: unknown) => {
            const obj = item as Record<string, unknown>;
            const result: PromptResult = {
              title: String(obj.title || "Untitled"),
              prompt: String(obj.prompt || ""),
              notes: obj.notes ? String(obj.notes) : undefined,
            };
            if (obj.scene !== undefined && obj.scene !== null) {
              result.scene = Number(obj.scene);
            }
            if (obj.sceneType) result.sceneType = String(obj.sceneType);
            if (obj.cameraMove) result.cameraMove = String(obj.cameraMove);
            if (obj.cameraMoveId) result.cameraMoveId = String(obj.cameraMoveId);
            if (obj.duration !== undefined && obj.duration !== null) result.duration = Number(obj.duration);
            return result;
          })
          .filter((r) => r.prompt.trim().length > 0);

        if (results.length === 0) {
          throw new Error("No valid prompts extracted from response");
        }
      } catch (parseErr) {
        const message =
          parseErr instanceof Error
            ? parseErr.message
            : "Failed to parse API response";
        console.error("JSON parsing error:", message);
        const isDev = process.env.NODE_ENV === "development";
        const clientMessage = isDev
          ? `Parse error: ${message}`
          : "Failed to generate prompts. Please try again.";
        return NextResponse.json({ error: clientMessage }, { status: 500 });
      }
    }

    const response: ScriptWriterResponse = {
      success: true,
      mode,
      results,
    };

    return NextResponse.json(response);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Script writer error:", message);
    const isDev = process.env.NODE_ENV === "development";
    const clientMessage = isDev
      ? message
      : "Script generation failed. Please try again.";
    return NextResponse.json({ error: clientMessage }, { status: 500 });
  }
}
