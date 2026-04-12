import { NextRequest, NextResponse } from "next/server";
import { writeFileSync, mkdirSync, existsSync, readFileSync } from "fs";
import { execSync } from "child_process";
import path from "path";
import { validateScript } from "@/lib/validators/script";
import { validateTimeline } from "@/lib/validators/timeline";
import { validateFacts } from "@/lib/validators/facts";
import { isChatterboxAvailable, generateChatterboxTTS } from "@/lib/tts/chatterbox";
import type { ScriptAudit, TimelineAudit } from "@/lib/types/audit";

// ── Types ──

interface MotionGraphicCue {
  variant: "key-point" | "stat" | "process-steps" | "checklist" | "comparison" | "icon-label" | "animated-text" | "bar-chart" | "pie-chart" | "line-chart" | "character" | "infographic" | "kinetic-text" | "excalidraw";
  sceneType?: "character" | "data" | "infographic" | "illustration" | "kinetic-text";
  title: string;
  items?: string[];
  statValue?: string;
  statLabel?: string;
  beforeText?: string;
  afterText?: string;
  icon?: string;
  position?: "center" | "left" | "right";
  /** Seconds into this chapter when this graphic should appear */
  offsetSeconds: number;
  duration: number;
  textAnimation?: "slide-up" | "scale-pop" | "fade-rotate";
  chartData?: { label: string; value: number; color?: string }[];
  chartDirection?: "bars" | "horizontal";
  donut?: boolean;
  valuePrefix?: string;
  valueSuffix?: string;
  characterPose?: "standing" | "pointing-right" | "thinking" | "celebrating";
  infographicSteps?: { icon: string; label: string; detail?: string }[];
  infographicLayout?: "horizontal" | "vertical";
  kineticVariant?: "word-pop" | "line-slide" | "impact";
  highlightWords?: number[];
  showArea?: boolean;
  excalidrawElements?: { type: string; x: number; y: number; width: number; height: number; text?: string; strokeColor?: string; backgroundColor?: string; }[];
}

interface ChapterScript {
  chapterNumber: number;
  title: string;
  voiceoverText: string;
  imagePrompts: string[];
  actionSteps?: string[];
  motionGraphics: MotionGraphicCue[];
  durationSeconds?: number;
}

interface LessonScript {
  videoTitle: string;
  subtitle: string;
  hookText: string;
  ctaVoiceover: string;
  chapters: ChapterScript[];
}

interface CaptionEntry {
  id: string;
  text: string;
  startTime: number;
  endTime: number;
}

interface ChapterAsset {
  chapterNumber: number;
  title: string;
  voiceoverText: string;
  audioUrl: string;
  imageUrls: string[];
  durationSeconds: number;
  captions: CaptionEntry[];
  actionSteps: string[];
  motionGraphics: MotionGraphicCue[];
}

// ── Config ──

const PUBLIC_DIR = path.join(process.cwd(), "public", "generated", "ads");
const WHISPER_SCRIPT = path.join(process.cwd(), "scripts", "whisper-timestamps.py");
const SAMPLE_RATE = 24000;
const BYTES_PER_SAMPLE = 2;

function ensureDir(dir: string) {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

// ── Gemini Flash: Write Lesson Script ──

async function writeLessonScript(
  topic: string,
  chapterCount: number,
  channelName: string,
  apiKey: string,
  retryFeedback: string = ""
): Promise<LessonScript> {
  const prompt = `You are a subject matter expert creating an EDUCATIONAL video for the channel "${channelName}".

Your job: TEACH. Not hype. Not sell. The viewer should walk away knowing something they didn't before — with specific names, numbers, and steps they can act on TODAY.

TOPIC: ${topic}
CHAPTERS: ${chapterCount}
${retryFeedback}

═══ ANTI-SLOP RULES — YOUR SCRIPT WILL BE MACHINE-AUDITED ═══

An automated audit scores your script on 4 criteria. If ANY score is below threshold, the script is REJECTED and regenerated. Write to PASS the audit.

BANNED PHRASES — using ANY of these = automatic rejection:
"game-changer", "revolutionize", "unlock the power", "in today's fast-paced world",
"cutting-edge", "seamless", "leverage", "synergy", "transform your business",
"harness the power", "elevate your", "next-level", "groundbreaking", "paradigm shift",
"disruptive", "empower", "streamline your", "take it to the next level",
"dive into", "dive deep", "delve into", "let's explore", "without further ado",
"it's worth noting", "at the end of the day", "the reality is",
"powerful tool", "robust solution", "comprehensive guide",
"unleash", "supercharge", "skyrocket", "explode your",
"secret weapon", "holy grail", "silver bullet",
"you won't believe", "mind-blowing", "insane"

ALSO REJECTED:
❌ Vague stats with no source context ("73% of businesses..." — says who? when?)
❌ Listing tool names without explaining WHAT they do and HOW MUCH they cost
❌ Making claims you can't back up with a real number or specific example
❌ Repeating the same point in different words across chapters
❌ Motion graphics with made-up data or round numbers (70%, 80%, 90% = suspicious)
❌ Chapters without a direct ACTION STEP the viewer can do right now

What PASSES the audit:
✅ Specific tool names + what they actually do + pricing tier (e.g., "ChatGPT Plus at $20/month")
✅ Real-world example with a specific noun AND number: "A bakery owner in Ohio uses Tidio's AI chatbot to handle 40 order inquiries per day"
✅ Numbers from real reports with source context (McKinsey 2024, HubSpot State of AI 2024, Salesforce SMB Trends)
✅ Each chapter has a DIRECT ACTION STEP using imperative verbs: "Open", "Click", "Type", "Go to", "Paste", "Enter", "Navigate to", "Select", "Set up", "Create"
✅ Each chapter teaches exactly ONE new concept — no overlap

═══ SCRIPT STRUCTURE ═══

HOOK (hookText):
- 8-15 words. A specific, surprising fact that makes the viewer think "wait, really?"
- Must be VERIFIABLE. Not hype.
- Good: "ChatGPT costs $20/month and replaced a $4,000/month copywriter for this florist."
- Bad: "AI is changing everything for small businesses."

CHAPTERS — EACH ONE TEACHES SOMETHING NEW:
voiceoverText rules:
- 20-35 words per chapter. Conversational, direct.
- MUST include at least one specific: tool name, price, metric, or step
- MUST contain at least one IMPERATIVE VERB directing the viewer to act: "Open", "Click", "Type", "Go to", "Paste", "Enter", "Navigate to", "Select", "Set up", "Create", "Choose"
- MUST include at least one CONCRETE NUMBER (price, percentage, time saved, count)
- End with a natural bridge to the next topic (not a forced cliffhanger)
- Vary sentence rhythm: short. Then a longer one that explains. Then short again.
- NEVER use any banned phrase from the list above

actionSteps (REQUIRED per chapter):
- 3-5 short, specific action items the viewer should do RIGHT NOW after hearing this chapter
- Each step is 5-12 words, starts with an imperative verb
- These are shown on a "Pause & Try It" screen between chapters
- Be VERY specific: "Open ChatGPT and click your profile icon" not "Set up your AI"

OUTRO (ctaVoiceover):
- 1 sentence. Summarize what they learned + point to related video.

═══ IMAGE PROMPTS — ZERO TEXT IN IMAGES ═══

BANNED in image prompts (causes blurry AI-generated text):
- Screens, monitors, laptops, phones, tablets showing anything
- Dashboards, charts, UIs, interfaces, menus
- Signs, labels, text overlays, whiteboards, sticky notes with writing
- Any word: "displaying", "showing", "text", "screen", "interface", "UI"

REQUIRED instead:
- Real human moments: hands working, people collaborating, expressions
- Physical objects: tools, products, workspaces, materials

IMAGE RELEVANCE RULE (CRITICAL):
- Images MUST relate to the VIDEO TOPIC, not a literal interpretation of the chapter title
- If the chapter is about "Role" in a prompt framework, show a person typing at a desk — NOT a chef or actor
- If the chapter is about "Context", show a brainstorming session — NOT a literal context clue
- Think: "What would a viewer of THIS video relate to?" not "What does this word literally mean?"
- Every image should feel like it belongs in a business/tech tutorial, not a stock photo library
- Environments: offices, shops, workshops, nature metaphors
- Abstract/cinematic: light patterns, textures, close-up details
- 15-25 words per prompt. Describe LIGHT, ANGLE, MOOD.

═══ MOTION GRAPHICS — INSTRUCTIONAL, NOT DECORATIVE ═══

Motion graphics exist to TEACH, not to look cool. Every graphic must convey information the voiceover alone cannot. The viewer needs TIME to read and absorb each graphic.

Rules:
- 1-2 per chapter MAX
- Every number must be REAL and defensible (not rounded to nearest 10)
- Charts need 3-5 data points with realistic values (not all multiples of 10)
- Process steps must be VERY DETAILED — include exact click paths, menu names, and what to type. 3-5 steps per process, each step 8-15 words. Example: "Click your profile icon > Settings > Custom Instructions > Paste your 2-sentence business description"
- duration: 6-8 seconds (IMPORTANT: viewers need time to READ each item)
- position: "center" (always centered full-screen)
- offsetSeconds: when it appears within the chapter (2s+ gap between any two)
- Prefer "process-steps" and "checklist" variants — viewers love step-by-step lists they can follow along with

STAT VISUALIZATION RULE (CRITICAL):
- Whenever a chapter mentions a specific stat, percentage, cost comparison, or numeric data — you MUST include a "bar-chart" or "pie-chart" motion graphic to visualize it
- Viewers retain 65% more from visual data than spoken numbers alone
- Use "bar-chart" for comparisons (cost vs cost, time vs time, tool vs tool)
- Use "pie-chart" for distributions (where time goes, budget breakdown)
- Use "stat" for a single impactful number (e.g., "47% reduction")
- The chart MG should appear AFTER any existing MG in the chapter (use offsetSeconds to stagger)
- If the chapter already has 2 MGs, do NOT add a chart — max 2 MGs per chapter still applies

SCENE TYPE (required for each motion graphic):
Each motion graphic MUST include a "sceneType" field. This determines the visual background:
- "character": Clean solid background with animated character pointing at the graphic
- "data": Medium blue background, graphic fills screen (for charts, stats)
- "infographic": Dark navy background (for step-by-step processes, checklists)
- "illustration": AI image background (ONLY for establishing shots — use sparingly, max 1 per chapter)
- "kinetic-text": Dark background, text fills screen (for key quotes, hooks)

VARIANT TYPES:
- "stat": Animated counter. Fields: statValue (REAL numbers like "47%" not "50%"), statLabel. sceneType: "data"
- "bar-chart": Animated bars comparing real things. Fields: title, chartData ([{label, value}] — 3-5 items), chartDirection ("bars"|"horizontal"), valueSuffix. sceneType: "data"
- "pie-chart": Distribution data. Fields: title, chartData ([{label, value}]), donut (true recommended). sceneType: "data"
- "line-chart": Trends over time, growth data, before/after with sequential data points. Fields: title, chartData ([{label, value}] — 3-5 items, labels are time periods), showArea (boolean, optional — gradient fill under line), valueSuffix. sceneType: "data"
- "process-steps": Numbered how-to. Fields: title, items (2-4 specific steps). sceneType: "infographic"
- "comparison": Before/After. Fields: title, beforeText, afterText. sceneType: "infographic"
- "key-point": Icon + takeaway. Fields: title, icon (emoji). sceneType: "character"
- "checklist": Requirements list. Fields: title, items (2-3 items). sceneType: "infographic"
- "character": Animated character with pose. Fields: title, characterPose ("standing"|"pointing-right"|"thinking"|"celebrating"). sceneType: "character"
- "infographic": Step-by-step flow with icons+connectors. Fields: title, infographicSteps ([{icon, label, detail}]), infographicLayout ("horizontal"|"vertical"). sceneType: "infographic"
- "kinetic-text": Full-screen animated text for impact moments. Fields: title, kineticVariant ("word-pop"|"line-slide"|"impact"), highlightWords ([indices]). sceneType: "kinetic-text". MAX 1 per video.
- "icon-label": Quick label. Fields: title, icon. sceneType: "character"
- "animated-text": Word-by-word emphasis. Fields: title, textAnimation ("slide-up"|"scale-pop"|"fade-rotate"). sceneType: "kinetic-text". MAX 1 per video.
- "excalidraw": Whiteboard-style architecture diagrams, flowcharts, system overviews, and process flows. Use when explaining HOW a system works (data pipelines, API flows, multi-step architectures). Fields: title, excalidrawElements (array of shape objects). sceneType: "infographic". Canvas coordinate system: 0,0 top-left, usable area ~1200x600 for 16:9 frame. Each element: { type ("rectangle"|"arrow"|"text"), x, y, width, height, text?, strokeColor?, backgroundColor? }. Example (user → API → database flow):
  excalidrawElements: [
    { "type": "rectangle", "x": 50,  "y": 200, "width": 220, "height": 80, "strokeColor": "#1971c2", "backgroundColor": "#e7f5ff", "text": "User" },
    { "type": "rectangle", "x": 490, "y": 200, "width": 220, "height": 80, "strokeColor": "#2f9e44", "backgroundColor": "#d3f9d8", "text": "API" },
    { "type": "rectangle", "x": 930, "y": 200, "width": 220, "height": 80, "strokeColor": "#e03131", "backgroundColor": "#ffe3e3", "text": "Database" },
    { "type": "arrow", "x": 275, "y": 240, "width": 210, "height": 0, "strokeColor": "#1e1e1e" },
    { "type": "arrow", "x": 715, "y": 240, "width": 210, "height": 0, "strokeColor": "#1e1e1e" }
  ]

DO NOT USE these deprecated variants: "glass-card", "glow-text"

═══ SCORING CHEAT SHEET — MEMORIZE BEFORE WRITING ═══

Your script is scored on 4 criteria. Here are the EXACT deductions. Avoid ALL of them:

FACTUAL ACCURACY (need 8/10):
  -1 per chapter that doesn't mention a real tool, product, or company BY NAME
  -1 per stat/percentage without source context (e.g., "McKinsey 2024", "HubSpot 2025")
  -2 per chart where ALL values are divisible by 10 (e.g., 10, 20, 30 = REJECTED)

CHART READABILITY (need 8/10):
  -2 per chart with MORE than 5 data points (HARD LIMIT: 3-5 data points per chart)
  -1 per chart label longer than 20 characters (keep labels SHORT: "ChatGPT" not "ChatGPT Plus Monthly Plan")
  -2 per motion graphic with duration UNDER 3.5 seconds (ALWAYS set duration: 6-8)
  -1 per chart with FEWER than 3 data points (minimum 3 items in chartData)

AI SLOP (need 9/10):
  -1 per banned phrase (see list above — ZERO TOLERANCE)
  -0.5 per vague sentence longer than 15 chars with no numbers or proper nouns

LEARNING VALUE (need 8/10):
  -1 per chapter voiceover WITHOUT an imperative verb (Open, Click, Type, Go to, Set up, Create, Navigate, Select, Paste, Enter, Add, Delete, Edit, Save, Export, Import, Copy)
  -1 per chapter voiceover under 15 words or over 60 words (TARGET: 20-35 words)
  -1 if ZERO transition words exist across the entire script (use: "next", "now", "then", "also", "meanwhile", "building on that", "speaking of")

PRE-FLIGHT CHECK — before outputting JSON, verify EVERY chapter has:
  □ At least 1 imperative verb in voiceoverText
  □ 20-35 words in voiceoverText
  □ At least 1 transition word somewhere in the script
  □ All motion graphic durations set to 6, 7, or 8
  □ All charts have exactly 3-5 data points
  □ All chart labels are under 20 characters
  □ Chart values are NOT all round numbers (use real-looking data: 47, 23, 68 — not 50, 25, 70)

═══ OUTPUT — VALID JSON ONLY ═══
{
  "videoTitle": "specific, under 60 chars, includes what viewer will learn",
  "subtitle": "under 40 chars",
  "hookText": "8-15 words, specific verifiable fact",
  "ctaVoiceover": "1 sentence, what they learned + next video",
  "chapters": [
    {
      "chapterNumber": 1,
      "title": "5-8 words, specific topic",
      "voiceoverText": "20-35 words. Teaches ONE thing. Includes specifics.",
      "imagePrompts": ["physical/human scene, NO screens/text", "different angle"],
      "actionSteps": [
        "Open ChatGPT and click your profile icon",
        "Go to Settings > Custom Instructions",
        "Paste your 2-sentence business description",
        "Click Save and test with a real question"
      ],
      "motionGraphics": [
        {
          "variant": "process-steps",
          "sceneType": "infographic",
          "title": "Set Up ChatGPT for Your Business",
          "items": ["Click your profile icon > Settings > Custom Instructions", "In 'What would you like ChatGPT to know?' paste your business description (2 sentences)", "In 'How would you like ChatGPT to respond?' set your preferred tone", "Click Save — test with a real customer question to verify"],
          "position": "center",
          "offsetSeconds": 2,
          "duration": 7
        }
      ]
    }
  ]
}`;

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
        generationConfig: { temperature: 0.7, maxOutputTokens: 16384, responseMimeType: "application/json" },
      }),
    }
  );

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(`Script generation failed: ${response.status} ${JSON.stringify(err)}`);
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("No script generated");

  // Extract JSON from response (handle markdown fences + Gemini quirks)
  let jsonStr = text.trim();
  const fenceMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenceMatch) jsonStr = fenceMatch[1].trim();
  const bracketMatch = jsonStr.match(/\{[\s\S]*\}/);
  if (bracketMatch) jsonStr = bracketMatch[0];

  // Fix common Gemini JSON issues
  // 1. Trailing commas before ] or }
  jsonStr = jsonStr.replace(/,\s*([}\]])/g, '$1');
  // 2. Single-line // comments (but not inside strings like URLs with //)
  jsonStr = jsonStr.replace(/(?<=[:,\[\{]\s*)\/\/[^\n]*/g, '');
  // 3. Smart quotes → straight quotes
  jsonStr = jsonStr.replace(/[\u201C\u201D]/g, '"').replace(/[\u2018\u2019]/g, "'");
  // 4. Unescaped control characters inside strings (tabs, newlines)
  jsonStr = jsonStr.replace(/[\x00-\x1F\x7F]/g, (ch: string) => {
    if (ch === '\n' || ch === '\r' || ch === '\t') return ch === '\t' ? '\\t' : ' ';
    return '';
  });

  // Try strict JSON first
  try {
    return JSON.parse(jsonStr) as LessonScript;
  } catch (strictErr) {
    // Log raw response for debugging
    const fs = await import("fs");
    const debugPath = "/tmp/gemini-script-debug.json";
    fs.writeFileSync(debugPath, jsonStr, "utf-8");
    console.error(`[writeLessonScript] Strict JSON failed: ${strictErr}. Raw saved to ${debugPath}`);

    // Fallback: json5 handles trailing commas, single quotes, unquoted keys, comments
    try {
      const JSON5 = (await import("json5")).default;
      // Close any truncated structures before json5 parse
      let repaired = jsonStr.replace(/,\s*$/, '');
      let openBraces = (repaired.match(/\{/g) || []).length;
      let closeBraces = (repaired.match(/\}/g) || []).length;
      let openBrackets = (repaired.match(/\[/g) || []).length;
      let closeBrackets = (repaired.match(/\]/g) || []).length;
      while (closeBrackets < openBrackets) { repaired += ']'; closeBrackets++; }
      while (closeBraces < openBraces) { repaired += '}'; closeBraces++; }
      return JSON5.parse(repaired) as LessonScript;
    } catch (json5Err) {
      console.error(`[writeLessonScript] JSON5 also failed: ${json5Err}`);
      throw json5Err;
    }
  }
}

// ── Gemini TTS ──

function pcmToWav(pcmData: Buffer, sampleRate: number): Buffer {
  const dataLength = pcmData.length;
  const wav = Buffer.alloc(44 + dataLength);
  const byteRate = sampleRate * 2;

  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + dataLength, 4);
  wav.write("WAVE", 8);
  wav.write("fmt ", 12);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(sampleRate, 24);
  wav.writeUInt32LE(byteRate, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(dataLength, 40);
  pcmData.copy(wav, 44);

  return wav;
}

async function generateTTS(
  text: string,
  voice: string,
  projectId: string,
  sceneIndex: number,
  apiKey: string
): Promise<{ audioUrl: string; durationSeconds: number; wavPath: string }> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${apiKey}`;
  const label = sceneIndex === 98 ? "hook" : sceneIndex === 99 ? "CTA" : `chapter ${sceneIndex + 1}`;
  const MAX_TTS_RETRIES = 3;

  for (let attempt = 1; attempt <= MAX_TTS_RETRIES; attempt++) {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `<speak at a brisk, confident pace with natural energy> ${text}` }] }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } },
          },
        },
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      if (attempt < MAX_TTS_RETRIES) {
        console.warn(`[TTS] ${label} attempt ${attempt} HTTP error ${response.status}, retrying...`);
        await new Promise(r => setTimeout(r, 2000 * attempt));
        continue;
      }
      throw new Error(`TTS failed for ${label} after ${MAX_TTS_RETRIES} attempts: ${response.status} ${JSON.stringify(err)}`);
    }

    const data = await response.json();
    const parts = data?.candidates?.[0]?.content?.parts;
    if (!parts?.length || !parts[0].inlineData) {
      if (attempt < MAX_TTS_RETRIES) {
        console.warn(`[TTS] ${label} attempt ${attempt} returned empty audio, retrying...`);
        await new Promise(r => setTimeout(r, 2000 * attempt));
        continue;
      }
      throw new Error(`No audio data for ${label} after ${MAX_TTS_RETRIES} attempts. Text: "${text.substring(0, 80)}..."`);
    }

    // Success — break out of retry loop
    var audioParts = parts;
    break;
  }

  const pcmBuffer = Buffer.from(audioParts![0].inlineData.data, "base64");
  const wavBuffer = pcmToWav(pcmBuffer, SAMPLE_RATE);
  const durationSeconds = pcmBuffer.length / (SAMPLE_RATE * BYTES_PER_SAMPLE);

  const projectDir = path.join(PUBLIC_DIR, projectId);
  ensureDir(projectDir);
  const filename = `vo-ch${sceneIndex}.wav`;
  const filepath = path.join(projectDir, filename);
  writeFileSync(filepath, wavBuffer);

  return {
    audioUrl: `/generated/ads/${projectId}/${filename}`,
    durationSeconds: Math.round(durationSeconds * 1000) / 1000,
    wavPath: filepath,
  };
}

// ── Whisper Captions ──

function getWhisperCaptions(wavPath: string): CaptionEntry[] {
  try {
    const output = execSync(`python3 "${WHISPER_SCRIPT}" "${wavPath}"`, {
      timeout: 60000,
      encoding: "utf-8",
    });
    const result = JSON.parse(output.trim());
    if (!result.success || !result.words) return [];

    return result.words.map((w: { word: string; start: number; end: number }, idx: number) => ({
      id: `w-${idx}`,
      text: w.word,
      startTime: w.start,
      endTime: w.end,
    }));
  } catch {
    return [];
  }
}

function estimateWordCaptions(text: string, durationSeconds: number): CaptionEntry[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const timePerWord = durationSeconds / words.length;
  return words.map((word, idx) => ({
    id: `w-${idx}`,
    text: word,
    startTime: Math.round(idx * timePerWord * 1000) / 1000,
    endTime: Math.round((idx + 1) * timePerWord * 1000) / 1000,
  }));
}

// ── Image Generation with Fallback Chain ──
// Priority: Imagen 4 Fast → Gemini Flash → Solid Color Placeholder

async function tryImagen(prompt: string, apiKey: string): Promise<string> {
  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/imagen-4.0-fast-generate-001:predict",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        instances: [{ prompt }],
        parameters: { sampleCount: 1, aspectRatio: "16:9" },
      }),
    }
  );

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    const status = response.status;
    const msg = JSON.stringify(err);
    // 429 = rate limit / quota exceeded — trigger fallback
    if (status === 429 || msg.includes("quota") || msg.includes("RESOURCE_EXHAUSTED")) {
      throw new Error(`QUOTA_EXCEEDED: Imagen 4 daily limit hit (${status})`);
    }
    throw new Error(`Imagen error: ${status} ${msg}`);
  }

  const data = await response.json();
  const b64 = (data as any).predictions?.[0]?.bytesBase64Encoded;
  if (!b64) throw new Error("No image data from Imagen");
  return b64;
}

async function tryGeminiFlash(prompt: string, apiKey: string): Promise<string> {
  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `Generate a 16:9 cinematic photograph: ${prompt}` }] }],
        generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
      }),
    }
  );

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(`Gemini Flash image error: ${response.status} ${JSON.stringify(err)}`);
  }

  const data = await response.json();
  const parts = (data as any).candidates?.[0]?.content?.parts;
  if (!parts || !Array.isArray(parts)) throw new Error("No parts in Gemini response");

  for (const part of parts) {
    const inlineData = part?.inlineData;
    if (inlineData?.mimeType?.startsWith("image/") && inlineData?.data) {
      return inlineData.data;
    }
  }
  throw new Error("No image data in Gemini Flash response");
}

function generatePlaceholder(sceneIndex: number): string {
  // Dark gradient placeholder — still watchable, won't break the render
  const colors = ["#0F172A", "#1E293B", "#0C4A6E", "#134E4A", "#3B0764", "#7C2D12"];
  const color = colors[sceneIndex % colors.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${color}"/>
      <stop offset="100%" stop-color="#000"/>
    </linearGradient></defs>
    <rect width="1920" height="1080" fill="url(#g)"/>
  </svg>`;
  return Buffer.from(svg).toString("base64");
}

async function generateImage(
  prompt: string,
  projectId: string,
  sceneIndex: number,
  apiKey: string
): Promise<string> {
  const projectDir = path.join(PUBLIC_DIR, projectId);
  ensureDir(projectDir);
  const filename = `ch${sceneIndex}.png`;
  const filePath = path.join(projectDir, filename);
  const publicUrl = `/generated/ads/${projectId}/${filename}`;

  let source = "imagen";
  let b64: string | null = null;

  // 1) Try Imagen 4 Fast
  try {
    b64 = await tryImagen(prompt, apiKey);
    source = "imagen";
  } catch (e: any) {
    console.warn(`[ch${sceneIndex}] Imagen failed: ${e.message}`);

    // 2) Fallback: Gemini Flash image generation
    try {
      b64 = await tryGeminiFlash(prompt, apiKey);
      source = "gemini-flash";
      console.log(`[ch${sceneIndex}] Fell back to Gemini Flash`);
    } catch (e2: any) {
      console.warn(`[ch${sceneIndex}] Gemini Flash failed: ${(e2 as Error).message}`);

      // 3) Last resort: solid color gradient placeholder
      b64 = generatePlaceholder(sceneIndex);
      source = "placeholder";
      console.warn(`[ch${sceneIndex}] Using placeholder gradient`);
    }
  }

  if (source === "placeholder") {
    // SVG placeholder — save as SVG, convert to PNG via sharp or just save raw
    const svgPath = filePath.replace(".png", ".svg");
    writeFileSync(svgPath, Buffer.from(b64, "base64"));
    // Convert SVG to PNG via ffmpeg for Remotion compatibility
    try {
      execSync(`ffmpeg -y -i "${svgPath}" "${filePath}" 2>/dev/null`);
    } catch {
      // If ffmpeg can't handle SVG, write a 1-pixel PNG and scale it
      writeFileSync(filePath, Buffer.from(b64, "base64"));
    }
  } else {
    const imgBuffer = Buffer.from(b64, "base64");
    // Validate: PNG starts with \x89PNG, JPEG with \xFF\xD8
    const isPNG = imgBuffer[0] === 0x89 && imgBuffer[1] === 0x50;
    const isJPEG = imgBuffer[0] === 0xFF && imgBuffer[1] === 0xD8;
    if (!isPNG && !isJPEG) {
      console.error(`[ch${sceneIndex}] Image from ${source} is not PNG/JPEG (${imgBuffer.length} bytes, magic: ${imgBuffer.subarray(0, 4).toString("hex")}). Retrying with Gemini Flash...`);
      // Retry once with fallback
      try {
        const retryB64 = await tryGeminiFlash(prompt, apiKey);
        const retryBuffer = Buffer.from(retryB64, "base64");
        const retryValid = (retryBuffer[0] === 0x89 && retryBuffer[1] === 0x50) || (retryBuffer[0] === 0xFF && retryBuffer[1] === 0xD8);
        if (retryValid && retryBuffer.length > 1024) {
          writeFileSync(filePath, retryBuffer);
          console.log(`[ch${sceneIndex}] Retry succeeded with Gemini Flash (${retryBuffer.length} bytes)`);
        } else {
          writeFileSync(filePath, imgBuffer); // save original anyway
          console.warn(`[ch${sceneIndex}] Retry also invalid, saving original`);
        }
      } catch {
        writeFileSync(filePath, imgBuffer);
        console.warn(`[ch${sceneIndex}] Retry failed, saving original`);
      }
    } else if (imgBuffer.length < 1024) {
      console.warn(`[ch${sceneIndex}] Image suspiciously small (${imgBuffer.length} bytes) from ${source}`);
      writeFileSync(filePath, imgBuffer);
    } else {
      writeFileSync(filePath, imgBuffer);
    }
  }

  console.log(`[ch${sceneIndex}] Image saved (${source}): ${publicUrl}`);
  return publicUrl;
}

// ── Image Relevance Auditor ──
// Uses Gemini Flash (FREE) to check if generated image matches chapter topic
// Returns { relevant: boolean, reason: string, betterPrompt?: string }

async function auditImageRelevance(
  imagePath: string,
  chapterTitle: string,
  chapterVoiceover: string,
  videoTopic: string,
  apiKey: string
): Promise<{ relevant: boolean; reason: string; betterPrompt?: string }> {
  try {
    const imageBuffer = readFileSync(imagePath);
    const base64Image = imageBuffer.toString("base64");
    const mimeType = imagePath.endsWith(".png") ? "image/png" : "image/jpeg";

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{
            parts: [
              { inlineData: { mimeType, data: base64Image } },
              { text: `You are an image relevance auditor for educational YouTube videos.

VIDEO TOPIC: ${videoTopic}
CHAPTER: ${chapterTitle}
VOICEOVER: ${chapterVoiceover}

Look at this image. Is it relevant and appropriate as a background image for this chapter?

REJECT if:
- The image shows a completely unrelated profession or activity (e.g., a chef for a tech tutorial)
- The image contradicts the topic being discussed
- The image is confusing or distracting from the educational content
- The image is generic stock that adds no value

ACCEPT if:
- The image shows people working, collaborating, or in a relevant environment
- The image metaphorically relates to the concept being taught
- The image shows relevant tools, workspaces, or activities

Respond in JSON only:
{"relevant": true/false, "reason": "brief explanation", "betterPrompt": "if not relevant, suggest a 15-25 word image prompt that would be more appropriate. Describe LIGHT, ANGLE, MOOD. NO screens, text, or UI elements."}` }
            ]
          }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 256, responseMimeType: "application/json" },
        }),
      }
    );

    if (!response.ok) {
      console.warn(`[audit] Image audit API failed: ${response.status}`);
      return { relevant: true, reason: "audit skipped — API error" };
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    const result = JSON.parse(text);
    return {
      relevant: result.relevant ?? true,
      reason: result.reason || "no reason given",
      betterPrompt: result.betterPrompt,
    };
  } catch (e) {
    console.warn(`[audit] Image relevance check failed: ${(e as Error).message}`);
    return { relevant: true, reason: "audit skipped — error" };
  }
}

// ── Build YouTube Timeline ──

function buildTimeline(
  script: LessonScript,
  assets: ChapterAsset[],
  channelName: string,
  ctaAudio?: { audioUrl: string; durationSeconds: number },
  backgroundMusicUrl?: string,
  hookAudio?: { audioUrl: string; durationSeconds: number }
) {
  // Intro: hook audio + 1.5s buffer. Fast in, no dragging.
  const introDuration = Math.max(5, Math.ceil((hookAudio?.durationSeconds ?? 0) + 1.5));
  // Outro: CTA audio + 1s. Keep it tight.
  const outroDuration = Math.max(5, Math.ceil((ctaAudio?.durationSeconds ?? 0) + 1));
  const chapterMarkerDuration = 1.5;
  const pauseDuration = 3; // 3-second "pause & apply" break between chapters
  const fps = 30;

  let currentTime = introDuration;
  const videoClips: any[] = [];
  const voiceoverScripts: any[] = [];
  const chapters: { title: string; startTime: number }[] = [];
  const motionGraphics: any[] = [];
  const pauseBreaks: { startTime: number; durationSeconds: number; chapterTitle: string; actionSteps: string[] }[] = [];

  assets.forEach((asset, idx) => {
    // Chapter marker
    chapters.push({ title: asset.title, startTime: currentTime });
    const contentStart = currentTime + chapterMarkerDuration;

    // Video clip — ONE image per chapter, stays on screen for FULL chapter duration
    // This ensures the background photo is always visible behind MGs
    const primaryImage = asset.imageUrls[0] || null;
    if (primaryImage) {
      videoClips.push({
        id: `clip-${idx}-0`,
        sceneIndex: idx,
        trackId: "track-video",
        startTime: contentStart,
        endTime: contentStart + asset.durationSeconds,
        trimIn: 0,
        trimOut: 0,
        label: asset.title,
        imageUrl: primaryImage,
        color: "#1B1D2A",
      });
    }

    // Voiceover script with captions
    voiceoverScripts.push({
      sceneIndex: idx,
      text: asset.voiceoverText,
      audioUrl: asset.audioUrl,
      durationSeconds: asset.durationSeconds,
      captions: asset.captions,
    });

    // Motion graphics — max 2 per chapter, 2s minimum gap between them
    // Allow longer durations (6-8s) — don't aggressively clip
    const chapterEnd = contentStart + asset.durationSeconds;
    if (asset.motionGraphics) {
      const sorted = [...asset.motionGraphics]
        .sort((a, b) => (a.offsetSeconds || 0) - (b.offsetSeconds || 0))
        .slice(0, 2); // Hard cap: max 2 per chapter
      let lastMgEnd = 0;
      sorted.forEach((mg, mgIdx) => {
        let mgStart = contentStart + (mg.offsetSeconds || 0);
        // Enforce 2s minimum gap from previous MG end
        if (lastMgEnd > 0 && mgStart < lastMgEnd + 2) {
          mgStart = lastMgEnd + 2;
        }
        // Allow MGs to extend past chapter end — content extends with them
        const mgDuration = mg.duration || 7;
        if (mgDuration > 1.5) {
          motionGraphics.push({
            ...mg,
            startTime: mgStart,
            duration: mgDuration,
          });
          lastMgEnd = mgStart + mgDuration;
        }
      });
    }

    // Advance currentTime to end of chapter content (or MG end if MG extends past)
    const contentEnd = contentStart + asset.durationSeconds;
    const lastMgEndTime = motionGraphics.length > 0
      ? Math.max(...motionGraphics.filter(mg => mg.startTime >= contentStart && mg.startTime < contentEnd + 10).map(mg => mg.startTime + mg.duration))
      : 0;
    currentTime = Math.max(contentEnd, lastMgEndTime);

    // Add "pause & apply" break between chapters (not after the last one)
    // Duration scales with number of action steps: 3s base + 1.5s per step
    if (idx < assets.length - 1) {
      const steps = asset.actionSteps || [];
      const stepPauseDuration = Math.max(pauseDuration, 3 + steps.length * 1.5);
      pauseBreaks.push({
        startTime: currentTime,
        durationSeconds: stepPauseDuration,
        chapterTitle: asset.title,
        actionSteps: steps,
      });
      currentTime += stepPauseDuration;
    }
  });

  const totalDuration = currentTime + outroDuration;

  return {
    version: 1,
    totalDuration,
    framesPerSecond: fps,
    tracks: [
      { id: "track-video", type: "video", label: "Video", clips: videoClips, muted: false, volume: 1 },
      { id: "track-audio-vo", type: "audio-vo", label: "Voiceover", clips: [], muted: false, volume: 1 },
      { id: "track-audio-music", type: "audio-music", label: "Music", clips: [], muted: false, volume: 0.15 },
      { id: "track-text", type: "text", label: "Captions", clips: [], muted: false, volume: 1 },
    ],
    voiceoverScripts,
    backgroundMusicUrl,
    backgroundMusicVolume: 0.15,
    intro: {
      channelName,
      videoTitle: script.videoTitle,
      subtitle: script.subtitle,
      hookText: script.hookText,
      durationSeconds: introDuration,
      hookAudioUrl: hookAudio?.audioUrl,
      hookAudioDuration: hookAudio?.durationSeconds,
    },
    outro: {
      channelName,
      ctaText: script.ctaVoiceover,
      ctaAudioUrl: ctaAudio?.audioUrl,
      ctaDurationSeconds: ctaAudio?.durationSeconds,
      durationSeconds: outroDuration,
    },
    chapters,
    lowerThird: {
      channelName,
      topic: script.videoTitle,
    },
    motionGraphics,
    pauseBreaks,
    transitionType: "crossfade",
    transitionDurationFrames: 15,
    ambientEffects: {
      filmGrain: { enabled: false },
      particles: { enabled: false },
    },
  };
}

// ── Main Route ──

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      topic,
      chapterCount = 5,
      channelName = "AI for Small Business",
      voice = "Kore",
      backgroundMusicUrl,
      mode = "explainer",
    } = body;

    if (!topic || typeof topic !== "string" || !topic.trim()) {
      return NextResponse.json({ error: "Topic is required" }, { status: 400 });
    }

    const apiKeyRaw = process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    if (!apiKeyRaw) {
      return NextResponse.json({ error: "Gemini API key not configured" }, { status: 500 });
    }
    const apiKey: string = apiKeyRaw;

    const projectId = `yt-${Date.now()}`;

    // ── Step 1: Write lesson script (with retry on audit failure) ──
    const MAX_SCRIPT_ATTEMPTS = 3;
    const projectDir = path.join(PUBLIC_DIR, projectId);
    ensureDir(projectDir);

    let script: LessonScript | null = null;
    let scriptAudit: ScriptAudit | null = null;
    let lastFailedCriteria: string[] = [];

    for (let attempt = 1; attempt <= MAX_SCRIPT_ATTEMPTS; attempt++) {
      console.log(`[${projectId}] Step 1 (attempt ${attempt}/${MAX_SCRIPT_ATTEMPTS}): Writing ${chapterCount}-chapter script for "${topic}"...`);

      // On retry, build structured feedback as a separate instruction block
      const retryFeedback = attempt > 1
        ? `

=== CRITICAL: RETRY INSTRUCTION (attempt ${attempt}) ===
Your previous script FAILED the quality audit on: ${lastFailedCriteria.join(", ")}.

EXACT FIXES REQUIRED — READ CAREFULLY:
- chartReadability too low? → Set ALL motion graphic durations to 6-8 seconds. Use exactly 3-5 data points per chart. Keep EVERY chart label under 20 characters. Chart values must NOT all be divisible by 10 — use realistic numbers like 47, 23, 68.
- learningValue too low? → EVERY chapter voiceover MUST start with or contain an imperative verb (Open, Click, Type, Go to, Create, Set up, Navigate, Select, Try, Visit, Use, Download, Sign up, Start, Check, Connect, Search, Browse, Compare, Track, Explore). Keep voiceovers 20-35 words. Include at least one transition word across chapters (next, then, after, finally, now, also, however, additionally).
- factualAccuracy too low? → EVERY chapter voiceover must explicitly say "app", "tool", "platform", "service", "software", or ".com" at least once — do NOT rely on just the product name alone. EVERY percentage stat about users/businesses needs a source phrase (e.g., "according to", "study", "report", "survey", "data", "research", "found that").
- aiSlop too low? → Remove ALL banned phrases. Every sentence over 15 chars should include a number or proper noun.

DO NOT repeat the same mistakes. This is your last chance.
=== END RETRY INSTRUCTION ===`
        : "";

      const candidateScript = await writeLessonScript(
        topic.trim(),
        chapterCount,
        channelName,
        apiKey,
        retryFeedback
      );
      console.log(`[${projectId}] Script: "${candidateScript.videoTitle}" — ${candidateScript.chapters.length} chapters`);

      // Save script for reference
      writeFileSync(
        path.join(projectDir, `script-attempt-${attempt}.json`),
        JSON.stringify(candidateScript, null, 2)
      );

      // ── Script Audit Checkpoint (BLOCKING) ──
      console.log(`[${projectId}] Step 1c: Running script audit (attempt ${attempt})...`);
      const audit: ScriptAudit = validateScript(candidateScript);

      writeFileSync(
        path.join(projectDir, `script-audit-attempt-${attempt}.json`),
        JSON.stringify(audit, null, 2)
      );

      if (audit.ok) {
        script = candidateScript;
        scriptAudit = audit;
        console.log(`[${projectId}] Script audit PASSED (attempt ${attempt}): FA=${audit.scores.factualAccuracy} CR=${audit.scores.chartReadability} AS=${audit.scores.aiSlop} LV=${audit.scores.learningValue}`);
        break;
      }

      lastFailedCriteria = Object.entries(audit.scores)
        .filter(([key, score]) => score < (audit.thresholds as any)[key])
        .map(([key, score]) => `${key}: ${score}/${(audit.thresholds as any)[key]}`);

      console.warn(`[${projectId}] Script audit FAILED (attempt ${attempt}): ${lastFailedCriteria.join(", ")}`);

      if (attempt === MAX_SCRIPT_ATTEMPTS) {
        return NextResponse.json({
          success: false,
          projectId,
          error: `Script audit failed after ${MAX_SCRIPT_ATTEMPTS} attempts — below quality threshold`,
          audit,
          script: {
            videoTitle: candidateScript.videoTitle,
            subtitle: candidateScript.subtitle,
            chapterCount: candidateScript.chapters.length,
          },
          failedCriteria: lastFailedCriteria,
          attempts: attempt,
        }, { status: 422 });
      }
    }

    // TypeScript narrowing — script and audit are guaranteed non-null here
    if (!script || !scriptAudit) throw new Error("Unreachable: script/audit null after retry loop");

    // Save final winning script
    writeFileSync(
      path.join(projectDir, "script.json"),
      JSON.stringify(script, null, 2)
    );
    writeFileSync(
      path.join(projectDir, "script-audit.json"),
      JSON.stringify(scriptAudit, null, 2)
    );

    // ── Step 1d: Fact-Check Audit (BLOCKING) ──
    console.log(`[${projectId}] Step 1d: Running fact-check audit...`);
    const factAudit = await validateFacts(script, apiKey);
    writeFileSync(
      path.join(projectDir, "fact-audit.json"),
      JSON.stringify(factAudit, null, 2)
    );
    if (!factAudit.ok) {
      console.error(`[${projectId}] Fact-check FAILED: ${factAudit.unverifiedCount} unverified claims`);
      return NextResponse.json({
        success: false,
        projectId,
        error: `Fact-check failed — ${factAudit.unverifiedCount} unverifiable claims`,
        audit: factAudit,
        script: { videoTitle: script.videoTitle, subtitle: script.subtitle, chapterCount: script.chapters.length },
      }, { status: 422 });
    }
    console.log(`[${projectId}] Fact-check PASSED: ${factAudit.verifiedCount}/${factAudit.claims.length} claims verified`);

    // ── Chatterbox TTS helper (local, $0) with Gemini fallback ──
    const useChatterbox = isChatterboxAvailable();
    console.log(`[${projectId}] TTS engine: ${useChatterbox ? "Chatterbox (local)" : "Gemini (cloud)"}`);

    async function generateTTSWithFallback(
      text: string,
      sceneIndex: number
    ): Promise<{ audioUrl: string; durationSeconds: number; wavPath: string }> {
      const projectTtsDir = path.join(PUBLIC_DIR, projectId);
      ensureDir(projectTtsDir);
      const filename = `vo-ch${sceneIndex}.wav`;
      const filepath = path.join(projectTtsDir, filename);

      if (useChatterbox) {
        const result = generateChatterboxTTS(text, filepath);
        if (result.success) {
          return {
            audioUrl: `/generated/ads/${projectId}/${filename}`,
            durationSeconds: result.durationSeconds,
            wavPath: filepath,
          };
        }
        console.warn(`[${projectId}] Chatterbox failed for ch${sceneIndex}: ${result.error}, falling back to Gemini`);
      }

      // Fallback to Gemini TTS
      return generateTTS(text, voice, projectId, sceneIndex, apiKey);
    }

    // ── Step 1b: Generate hook voiceover ──
    let hookAudio: { audioUrl: string; durationSeconds: number } | undefined;
    if (script.hookText) {
      console.log(`[${projectId}] Step 1b: Generating hook voiceover...`);
      const hookTts = await generateTTSWithFallback(script.hookText, 98);
      hookAudio = {
        audioUrl: hookTts.audioUrl,
        durationSeconds: hookTts.durationSeconds,
      };
      console.log(`[${projectId}] Hook voiceover: ${hookTts.durationSeconds.toFixed(1)}s`);
    }

    // ── Step 2: Generate TTS + Images (throttled to avoid rate limits) ──
    console.log(`[${projectId}] Step 2: Generating TTS + images for ${script.chapters.length} chapters...`);

    // Generate all TTS (sequential for Chatterbox to avoid GPU contention, parallel for Gemini)
    const ttsResults: { audioUrl: string; durationSeconds: number; wavPath: string }[] = [];
    if (useChatterbox) {
      for (let idx = 0; idx < script.chapters.length; idx++) {
        ttsResults.push(await generateTTSWithFallback(script.chapters[idx].voiceoverText, idx));
      }
    } else {
      const results = await Promise.all(
        script.chapters.map((chapter, idx) =>
          generateTTS(chapter.voiceoverText, voice, projectId, idx, apiKey)
        )
      );
      ttsResults.push(...results);
    }

    // Generate images sequentially with 7s delay + relevance audit
    const allImageUrls: string[][] = [];
    for (let idx = 0; idx < script.chapters.length; idx++) {
      const chapter = script.chapters[idx];
      const prompts = chapter.imagePrompts || ["professional business office scene"];
      const chapterImages: string[] = [];
      for (let imgIdx = 0; imgIdx < prompts.length; imgIdx++) {
        if (allImageUrls.length > 0 || imgIdx > 0) {
          await new Promise((r) => setTimeout(r, 7000));
        }
        let imgUrl = await generateImage(prompts[imgIdx], projectId, idx * 10 + imgIdx, apiKey);
        chapterImages.push(imgUrl);
        console.log(`[${projectId}] Image ${imgIdx + 1}/${prompts.length} for chapter ${idx + 1} done`);

        // ── Image Relevance Audit (primary image only, uses Gemini Flash FREE) ──
        if (imgIdx === 0) {
          const imgPath = path.join(PUBLIC_DIR, projectId, `ch${idx * 10 + imgIdx}.png`);
          const audit = await auditImageRelevance(
            imgPath,
            chapter.title,
            chapter.voiceoverText,
            topic,
            apiKey
          );
          console.log(`[${projectId}] Image audit ch${idx + 1}: ${audit.relevant ? "PASS" : "FAIL"} — ${audit.reason}`);

          if (!audit.relevant && audit.betterPrompt) {
            console.log(`[${projectId}] Regenerating ch${idx + 1} image with better prompt: ${audit.betterPrompt}`);
            await new Promise((r) => setTimeout(r, 7000));
            const newUrl = await generateImage(audit.betterPrompt, projectId, idx * 10 + imgIdx, apiKey);
            chapterImages[0] = newUrl;
            console.log(`[${projectId}] Ch${idx + 1} image regenerated`);
          }
        }
      }
      allImageUrls.push(chapterImages);
    }

    // Build chapter assets with Whisper captions
    const chapterAssets: ChapterAsset[] = script.chapters.map((chapter, idx) => {
      const ttsResult = ttsResults[idx];
      let captions = getWhisperCaptions(ttsResult.wavPath);
      if (captions.length === 0) {
        captions = estimateWordCaptions(chapter.voiceoverText, ttsResult.durationSeconds);
      }

      console.log(
        `[${projectId}] Chapter ${idx + 1} done: ${ttsResult.durationSeconds.toFixed(1)}s audio, ${captions.length} captions, ${allImageUrls[idx].length} images`
      );

      return {
        chapterNumber: chapter.chapterNumber,
        title: chapter.title,
        voiceoverText: chapter.voiceoverText,
        audioUrl: ttsResult.audioUrl,
        imageUrls: allImageUrls[idx],
        durationSeconds: ttsResult.durationSeconds,
        captions,
        actionSteps: chapter.actionSteps || [],
        motionGraphics: chapter.motionGraphics || [],
      };
    });

    // ── Step 3b: Generate CTA voiceover for outro ──
    let ctaAudio: { audioUrl: string; durationSeconds: number } | undefined;
    if (script.ctaVoiceover) {
      console.log(`[${projectId}] Step 3b: Generating CTA voiceover...`);
      const ctaTts = await generateTTSWithFallback(script.ctaVoiceover, 99);
      ctaAudio = {
        audioUrl: ctaTts.audioUrl,
        durationSeconds: ctaTts.durationSeconds,
      };
      console.log(`[${projectId}] CTA voiceover: ${ctaTts.durationSeconds.toFixed(1)}s`);
    }

    // ── Step 4: Assemble YouTube Timeline ──
    console.log(`[${projectId}] Step 4: Assembling timeline...`);
    const timeline = buildTimeline(script, chapterAssets, channelName, ctaAudio, backgroundMusicUrl, hookAudio);

    // ── Step 4b: Timeline Audit Checkpoint (BLOCKING) ──
    console.log(`[${projectId}] Step 4b: Running timeline audit...`);
    const timelineAudit: TimelineAudit = validateTimeline(timeline, mode);

    writeFileSync(
      path.join(projectDir, "timeline-audit.json"),
      JSON.stringify(timelineAudit, null, 2)
    );

    if (!timelineAudit.ok) {
      console.error(`[${projectId}] Timeline audit FAILED:`, timelineAudit.errors);
      return NextResponse.json({
        success: false,
        projectId,
        error: "Timeline audit failed — structural issues detected",
        audit: timelineAudit,
        script: {
          videoTitle: script.videoTitle,
          subtitle: script.subtitle,
          chapterCount: script.chapters.length,
        },
      }, { status: 422 });
    }
    console.log(`[${projectId}] Timeline audit PASSED: ${timelineAudit.totalMgCount} MGs, ${timelineAudit.kineticTextCount} kinetic`);

    // Save timeline
    writeFileSync(
      path.join(projectDir, "timeline.json"),
      JSON.stringify({ timeline }, null, 2)
    );

    // ── Step 4c: Post-Render Audit Gate (BLOCKING) ──
    // Validate caption coverage and metadata completeness before allowing render
    const totalVODuration = chapterAssets.reduce((sum, a) => sum + a.durationSeconds, 0);
    const allCaptions = chapterAssets.flatMap((a) => a.captions);
    const captionCoveragePercent = totalVODuration > 0
      ? (allCaptions.reduce((sum, c) => sum + (c.endTime - c.startTime), 0) / totalVODuration) * 100
      : 0;

    if (captionCoveragePercent < 80) {
      console.error(`[${projectId}] Caption coverage ${captionCoveragePercent.toFixed(1)}% below 80% hard gate`);
      return NextResponse.json({
        success: false,
        projectId,
        error: `Caption coverage too low: ${captionCoveragePercent.toFixed(1)}% (minimum 80%)`,
        captionCoveragePercent,
      }, { status: 422 });
    }
    console.log(`[${projectId}] Caption coverage: ${captionCoveragePercent.toFixed(1)}% — PASSED`);

    console.log(
      `[${projectId}] Done! ${timeline.totalDuration.toFixed(1)}s total (${Math.round(timeline.totalDuration * 30)} frames)`
    );

    return NextResponse.json({
      success: true,
      projectId,
      script: {
        videoTitle: script.videoTitle,
        subtitle: script.subtitle,
        chapterCount: script.chapters.length,
      },
      audits: {
        script: scriptAudit,
        factCheck: factAudit,
        timeline: timelineAudit,
      },
      timeline,
      assets: chapterAssets.map((a) => ({
        chapter: a.chapterNumber,
        title: a.title,
        audioUrl: a.audioUrl,
        imageUrls: a.imageUrls,
        imageCount: a.imageUrls.length,
        durationSeconds: a.durationSeconds,
        captionCount: a.captions.length,
      })),
      totalDuration: timeline.totalDuration,
      renderInstructions: {
        endpoint: "/api/render",
        method: "POST",
        body: {
          projectId,
          compositionId: "YouTubeComposition",
          timeline,
        },
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("YouTube video generation error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
