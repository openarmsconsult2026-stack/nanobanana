import { NextRequest, NextResponse } from "next/server";
import { writeFileSync, mkdirSync, existsSync } from "fs";
import { execSync } from "child_process";
import path from "path";
import { isChatterboxAvailable, generateChatterboxTTS } from "@/lib/tts/chatterbox";

// ── Types ──

interface ShortTextOverlay {
  text: string;
  variant: "hook" | "key-point" | "stat-callout" | "cta";
  /** Seconds into the video when this overlay appears */
  startTime: number;
  duration: number;
}

interface ShortsScript {
  /** Title for the Short — must include #Shorts */
  videoTitle: string;
  /** 8-12 word hook shown as big text overlay in first 3 seconds */
  hookText: string;
  /** Voiceover script — 50-75 words max, punchy and direct */
  voiceoverText: string;
  /** 1-2 punchy image prompts (9:16 vertical, no text/screens) */
  imagePrompts: string[];
  /** 1-2 stat/key-point callouts as big text overlays */
  textOverlays: { text: string; variant: "key-point" | "stat-callout"; offsetSeconds: number; duration: number }[];
  /** CTA text shown at end */
  ctaText: string;
}

interface CaptionEntry {
  id: string;
  text: string;
  startTime: number;
  endTime: number;
}

// ── Config ──

const PUBLIC_DIR = path.join(process.cwd(), "public", "generated", "ads");
const WHISPER_SCRIPT = path.join(process.cwd(), "scripts", "whisper-timestamps.py");
const SAMPLE_RATE = 24000;
const BYTES_PER_SAMPLE = 2;

function ensureDir(dir: string) {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

// ── Gemini Flash: Write Shorts Script ──

async function writeShortsScript(
  topic: string,
  apiKey: string
): Promise<ShortsScript> {
  const prompt = `You are a YouTube Shorts expert writing a 15-25 second vertical video script.

TOPIC: ${topic}

TARGET AUDIENCE: Small business owners (dentists, lawyers, medspa owners, contractors, restaurant owners)
FORMAT: YouTube Shorts — vertical 9:16, 15-25 seconds, immediate hook, NO intro/outro

═══ SHORTS RULES ═══

HOOK TEXT (hookText):
- 8-12 words, shown as HUGE text in first 3 seconds
- Must be a specific, surprising fact or bold claim
- Makes the viewer stop scrolling
- Good: "This AI tool saves dentists 5 hours every week"
- Bad: "AI is changing dentistry"

VOICEOVER (voiceoverText):
- 50-75 words MAXIMUM — Shorts are SHORT
- Structure: Hook (1 sentence) → Problem (1 sentence) → Solution/Tool (2 sentences) → Proof/Number (1 sentence) → CTA (1 sentence)
- Must include: 1 specific tool name + 1 specific price or time saving + 1 action verb
- ZERO fluff, ZERO filler words
- Speak to ONE type of business owner

IMAGE PROMPTS:
- 1-2 prompts for vertical 9:16 photos
- Physical scenes: people working, hands on tools, professional environments
- NO screens, laptops, phones, text, dashboards, or interfaces
- Vertical composition — subject centered, negative space at top/bottom for text overlays

TEXT OVERLAYS (textOverlays):
- 1-2 overlays MAX
- Each is a PUNCHY stat or key point: 5-8 words
- variant: "stat-callout" for numbers, "key-point" for tips
- offsetSeconds: when it appears (after hook ends, usually 4-12 seconds in)
- duration: 3-5 seconds each

CTA TEXT (ctaText):
- 4-8 words shown at the end
- "Follow for more AI tools" or "Save this for later" or "Link in bio"

BANNED PHRASES:
"game-changer", "revolutionize", "unlock", "in today's world", "cutting-edge",
"seamless", "leverage", "synergy", "transform", "empower", "streamline",
"dive into", "delve into", "let's explore", "game changing", "groundbreaking"

═══ OUTPUT — VALID JSON ONLY ═══
{
  "videoTitle": "Title under 60 chars #Shorts",
  "hookText": "8-12 word bold claim that stops the scroll",
  "voiceoverText": "50-75 word punchy voiceover. Hook. Problem. Tool+price. Proof number. CTA.",
  "imagePrompts": [
    "vertical 9:16 scene, physical/human moment, NO screens or text, describe light+mood",
    "optional second vertical shot for variety"
  ],
  "textOverlays": [
    {
      "text": "Saves 5+ hours per week",
      "variant": "stat-callout",
      "offsetSeconds": 5,
      "duration": 4
    }
  ],
  "ctaText": "Follow for daily AI tips"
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
        generationConfig: {
          temperature: 0.75,
          maxOutputTokens: 2048,
          responseMimeType: "application/json",
        },
      }),
    }
  );

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(`Shorts script generation failed: ${response.status} ${JSON.stringify(err)}`);
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("No script generated");

  let jsonStr = text.trim();
  const fenceMatch = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenceMatch) jsonStr = fenceMatch[1].trim();
  const bracketMatch = jsonStr.match(/\{[\s\S]*\}/);
  if (bracketMatch) jsonStr = bracketMatch[0];

  // Fix common Gemini JSON issues
  jsonStr = jsonStr.replace(/,\s*([}\]])/g, "$1");
  jsonStr = jsonStr.replace(/[\u201C\u201D]/g, '"').replace(/[\u2018\u2019]/g, "'");
  jsonStr = jsonStr.replace(/[\x00-\x1F\x7F]/g, (ch: string) => {
    if (ch === "\n" || ch === "\r" || ch === "\t") return ch === "\t" ? "\\t" : " ";
    return "";
  });

  try {
    return JSON.parse(jsonStr) as ShortsScript;
  } catch (strictErr) {
    const JSON5 = (await import("json5")).default;
    let repaired = jsonStr.replace(/,\s*$/, "");
    let openBraces = (repaired.match(/\{/g) || []).length;
    let closeBraces = (repaired.match(/\}/g) || []).length;
    let openBrackets = (repaired.match(/\[/g) || []).length;
    let closeBrackets = (repaired.match(/\]/g) || []).length;
    while (closeBrackets < openBrackets) { repaired += "]"; closeBrackets++; }
    while (closeBraces < openBraces) { repaired += "}"; closeBraces++; }
    return JSON5.parse(repaired) as ShortsScript;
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
  const MAX_TTS_RETRIES = 3;
  let audioParts: any[] | undefined;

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
        console.warn(`[TTS] short vo attempt ${attempt} HTTP error ${response.status}, retrying...`);
        await new Promise((r) => setTimeout(r, 2000 * attempt));
        continue;
      }
      throw new Error(`TTS failed after ${MAX_TTS_RETRIES} attempts: ${response.status} ${JSON.stringify(err)}`);
    }

    const data = await response.json();
    const parts = data?.candidates?.[0]?.content?.parts;
    if (!parts?.length || !parts[0].inlineData) {
      if (attempt < MAX_TTS_RETRIES) {
        console.warn(`[TTS] short vo attempt ${attempt} returned empty audio, retrying...`);
        await new Promise((r) => setTimeout(r, 2000 * attempt));
        continue;
      }
      throw new Error(`No audio data after ${MAX_TTS_RETRIES} attempts.`);
    }

    audioParts = parts;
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

// ── Caption Utilities ──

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

// ── Image Generation (vertical 9:16) ──

async function tryImagen(prompt: string, apiKey: string): Promise<string> {
  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/imagen-4.0-fast-generate-001:predict",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        instances: [{ prompt }],
        parameters: { sampleCount: 1, aspectRatio: "9:16" },
      }),
    }
  );

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    const status = response.status;
    const msg = JSON.stringify(err);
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
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `Generate a 9:16 vertical cinematic photograph: ${prompt}` }] }],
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
  const colors = ["#0F172A", "#1E293B", "#0C4A6E", "#134E4A", "#3B0764"];
  const color = colors[sceneIndex % colors.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${color}"/>
      <stop offset="100%" stop-color="#000"/>
    </linearGradient></defs>
    <rect width="1080" height="1920" fill="url(#g)"/>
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

  try {
    b64 = await tryImagen(prompt, apiKey);
    source = "imagen";
  } catch (e: any) {
    console.warn(`[ch${sceneIndex}] Imagen failed: ${e.message}`);
    try {
      b64 = await tryGeminiFlash(prompt, apiKey);
      source = "gemini-flash";
    } catch (e2: any) {
      console.warn(`[ch${sceneIndex}] Gemini Flash failed: ${(e2 as Error).message}`);
      b64 = generatePlaceholder(sceneIndex);
      source = "placeholder";
    }
  }

  if (source === "placeholder") {
    const svgPath = filePath.replace(".png", ".svg");
    writeFileSync(svgPath, Buffer.from(b64!, "base64"));
    try {
      execSync(`ffmpeg -y -i "${svgPath}" "${filePath}" 2>/dev/null`);
    } catch {
      writeFileSync(filePath, Buffer.from(b64!, "base64"));
    }
  } else {
    const imgBuffer = Buffer.from(b64!, "base64");
    const isPNG = imgBuffer[0] === 0x89 && imgBuffer[1] === 0x50;
    const isJPEG = imgBuffer[0] === 0xff && imgBuffer[1] === 0xd8;
    if (!isPNG && !isJPEG) {
      console.error(`[ch${sceneIndex}] Image not PNG/JPEG (${imgBuffer.length} bytes). Falling back to placeholder.`);
      const svgPath = filePath.replace(".png", ".svg");
      const placeholderB64 = generatePlaceholder(sceneIndex);
      writeFileSync(svgPath, Buffer.from(placeholderB64, "base64"));
      try {
        execSync(`ffmpeg -y -i "${svgPath}" "${filePath}" 2>/dev/null`);
      } catch {
        writeFileSync(filePath, imgBuffer);
      }
    } else {
      writeFileSync(filePath, imgBuffer);
    }
  }

  console.log(`[ch${sceneIndex}] Image saved (${source}): ${publicUrl}`);
  return publicUrl;
}

// ── Build Shorts Timeline ──

function buildShortsTimeline(
  script: ShortsScript,
  voiceover: { audioUrl: string; durationSeconds: number },
  imageUrls: string[],
  captions: CaptionEntry[],
  backgroundMusicUrl?: string
) {
  const fps = 30;
  const voDuration = voiceover.durationSeconds;

  // Hook text shows for 3 seconds, then content. CTA at end for 3s.
  const hookTextDuration = 3;
  const ctaDuration = 3;
  const totalDuration = Math.max(15, voDuration + ctaDuration);

  // Primary image covers the full video
  const primaryImage = imageUrls[0] || null;
  const secondImage = imageUrls[1] || null;

  // If 2 images, split video in half
  const videoClips: any[] = [];
  if (primaryImage && secondImage) {
    const splitTime = totalDuration / 2;
    videoClips.push({
      id: "clip-0",
      sceneIndex: 0,
      trackId: "track-video",
      startTime: 0,
      endTime: splitTime,
      trimIn: 0,
      trimOut: 0,
      label: "Main visual",
      imageUrl: primaryImage,
      color: "#0F1729",
    });
    videoClips.push({
      id: "clip-1",
      sceneIndex: 1,
      trackId: "track-video",
      startTime: splitTime,
      endTime: totalDuration,
      trimIn: 0,
      trimOut: 0,
      label: "Secondary visual",
      imageUrl: secondImage,
      color: "#0F1729",
    });
  } else if (primaryImage) {
    videoClips.push({
      id: "clip-0",
      sceneIndex: 0,
      trackId: "track-video",
      startTime: 0,
      endTime: totalDuration,
      trimIn: 0,
      trimOut: 0,
      label: "Main visual",
      imageUrl: primaryImage,
      color: "#0F1729",
    });
  }

  // Text overlays: hook (0-3s) + script overlays + CTA
  const textOverlays: any[] = [
    // Hook text — huge, first 3 seconds
    {
      text: script.hookText,
      variant: "heading" as const,
      position: "center" as const,
      animationStyle: "spring-in" as const,
      startTime: 0,
      duration: hookTextDuration,
    },
  ];

  // Body overlays from script
  (script.textOverlays || []).forEach((overlay) => {
    textOverlays.push({
      text: overlay.text,
      variant: overlay.variant === "stat-callout" ? "stat-callout" : "heading",
      position: "center" as const,
      animationStyle: "slide-up" as const,
      startTime: overlay.offsetSeconds,
      duration: overlay.duration,
    });
  });

  // CTA overlay at the end
  textOverlays.push({
    text: script.ctaText,
    variant: "heading" as const,
    position: "center" as const,
    animationStyle: "fade" as const,
    startTime: totalDuration - ctaDuration,
    duration: ctaDuration,
  });

  // Voiceover starts at 0 — no intro sequence for Shorts
  const voiceoverScripts = [
    {
      sceneIndex: 0,
      text: script.voiceoverText,
      audioUrl: voiceover.audioUrl,
      durationSeconds: voiceover.durationSeconds,
      captions,
    },
  ];

  return {
    version: 1,
    totalDuration,
    framesPerSecond: fps,
    tracks: [
      { id: "track-video", type: "video", label: "Video", clips: videoClips, muted: false, volume: 1 },
      { id: "track-audio-vo", type: "audio-vo", label: "Voiceover", clips: [], muted: false, volume: 1 },
      { id: "track-audio-music", type: "audio-music", label: "Music", clips: [], muted: false, volume: 0.1 },
    ],
    voiceoverScripts,
    backgroundMusicUrl,
    backgroundMusicVolume: 0.1,
    // Shorts-specific fields (no intro/outro sequences)
    hookText: script.hookText,
    ctaText: script.ctaText,
    textOverlays,
  };
}

// ── Main Route ──

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      topic,
      voice = "Kore",
      backgroundMusicUrl,
    } = body;

    if (!topic || typeof topic !== "string" || !topic.trim()) {
      return NextResponse.json({ error: "Topic is required" }, { status: 400 });
    }

    const apiKeyRaw = process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    if (!apiKeyRaw) {
      return NextResponse.json({ error: "Gemini API key not configured" }, { status: 500 });
    }
    const apiKey: string = apiKeyRaw;

    const projectId = `short-${Date.now()}`;
    const projectDir = path.join(PUBLIC_DIR, projectId);
    ensureDir(projectDir);

    // ── Step 1: Write Shorts script ──
    console.log(`[${projectId}] Step 1: Writing Shorts script for "${topic}"...`);
    const script = await writeShortsScript(topic.trim(), apiKey);

    // Ensure title has #Shorts tag
    if (!script.videoTitle.includes("#Shorts")) {
      script.videoTitle = script.videoTitle.trim() + " #Shorts";
    }

    console.log(`[${projectId}] Script: "${script.videoTitle}"`);
    writeFileSync(path.join(projectDir, "script.json"), JSON.stringify(script, null, 2));

    // ── Step 2: Generate voiceover (TTS) ──
    console.log(`[${projectId}] Step 2: Generating voiceover...`);

    const useChatterbox = isChatterboxAvailable();
    console.log(`[${projectId}] TTS engine: ${useChatterbox ? "Chatterbox (local)" : "Gemini (cloud)"}`);

    let voiceoverResult: { audioUrl: string; durationSeconds: number; wavPath: string };

    if (useChatterbox) {
      const filename = `vo-ch0.wav`;
      const filepath = path.join(projectDir, filename);
      const cbResult = generateChatterboxTTS(script.voiceoverText, filepath);
      if (cbResult.success) {
        voiceoverResult = {
          audioUrl: `/generated/ads/${projectId}/${filename}`,
          durationSeconds: cbResult.durationSeconds,
          wavPath: filepath,
        };
      } else {
        console.warn(`[${projectId}] Chatterbox failed: ${cbResult.error}, falling back to Gemini TTS`);
        voiceoverResult = await generateTTS(script.voiceoverText, voice, projectId, 0, apiKey);
      }
    } else {
      voiceoverResult = await generateTTS(script.voiceoverText, voice, projectId, 0, apiKey);
    }

    console.log(`[${projectId}] Voiceover: ${voiceoverResult.durationSeconds.toFixed(1)}s`);

    // Check duration — Shorts should be 15-60 seconds
    if (voiceoverResult.durationSeconds > 55) {
      console.warn(`[${projectId}] Voiceover is ${voiceoverResult.durationSeconds.toFixed(1)}s — may be too long for Shorts`);
    }

    // ── Step 3: Captions ──
    let captions = getWhisperCaptions(voiceoverResult.wavPath);
    if (captions.length === 0) {
      captions = estimateWordCaptions(script.voiceoverText, voiceoverResult.durationSeconds);
    }
    console.log(`[${projectId}] Captions: ${captions.length} words`);

    // ── Step 4: Generate images (9:16 vertical) ──
    console.log(`[${projectId}] Step 4: Generating ${script.imagePrompts.length} vertical image(s)...`);
    const imageUrls: string[] = [];
    const promptsToGenerate = script.imagePrompts.slice(0, 2); // max 2 images

    for (let idx = 0; idx < promptsToGenerate.length; idx++) {
      if (idx > 0) {
        await new Promise((r) => setTimeout(r, 7000)); // throttle between images
      }
      const imgUrl = await generateImage(promptsToGenerate[idx], projectId, idx, apiKey);
      imageUrls.push(imgUrl);
      console.log(`[${projectId}] Image ${idx + 1}/${promptsToGenerate.length} done`);
    }

    // ── Step 5: Build Shorts Timeline ──
    console.log(`[${projectId}] Step 5: Building Shorts timeline...`);
    const timeline = buildShortsTimeline(
      script,
      { audioUrl: voiceoverResult.audioUrl, durationSeconds: voiceoverResult.durationSeconds },
      imageUrls,
      captions,
      backgroundMusicUrl
    );

    // Save timeline props JSON for Remotion
    const propsPath = path.join(projectDir, "timeline.json");
    writeFileSync(propsPath, JSON.stringify({ timeline }, null, 2));
    console.log(`[${projectId}] Props saved: ${propsPath}`);

    console.log(
      `[${projectId}] Done! ${timeline.totalDuration.toFixed(1)}s total (${Math.round(timeline.totalDuration * 30)} frames)`
    );

    return NextResponse.json({
      success: true,
      projectId,
      script: {
        videoTitle: script.videoTitle,
        hookText: script.hookText,
        ctaText: script.ctaText,
      },
      timeline,
      assets: {
        audioUrl: voiceoverResult.audioUrl,
        durationSeconds: voiceoverResult.durationSeconds,
        imageUrls,
        captionCount: captions.length,
      },
      totalDuration: timeline.totalDuration,
      renderCommand: `npx remotion render ShortsComposition --props='${propsPath}' --output=${projectId}.mp4`,
      compositionId: "ShortsComposition",
      dimensions: { width: 1080, height: 1920 },
    });
  } catch (err: any) {
    console.error("[youtube-short] Error:", err);
    return NextResponse.json(
      { error: err.message || "Internal server error" },
      { status: 500 }
    );
  }
}
