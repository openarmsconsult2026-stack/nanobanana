import { NextRequest, NextResponse } from "next/server";
import { writeFileSync, mkdirSync, existsSync } from "fs";
import { execSync } from "child_process";
import path from "path";
import { isChatterboxAvailable, generateChatterboxTTS } from "@/lib/tts/chatterbox";

interface CaptionEntry {
  id: string;
  text: string;
  startTime: number;
  endTime: number;
}

interface TTSResponse {
  audioUrl?: string;
  durationSeconds?: number;
  captions?: CaptionEntry[];
  error?: string;
}

const PUBLIC_DIR = path.join(process.cwd(), "public", "generated", "ads");
const WHISPER_SCRIPT = path.join(process.cwd(), "scripts", "whisper-timestamps.py");
const SAMPLE_RATE = 24000;
const BYTES_PER_SAMPLE = 2; // 16-bit PCM

function ensureDir(dir: string) {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

/** Run Whisper on a WAV file to get word-level timestamps */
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
  } catch (err) {
    console.error("Whisper transcription failed:", err instanceof Error ? err.message : err);
    return [];
  }
}

/** Fallback: estimate word timestamps from text and duration */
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

/** Convert raw PCM L16 audio to WAV format */
function pcmToWav(pcmData: Buffer, sampleRate: number, channels: number = 1, bitsPerSample: number = 16): Buffer {
  const dataLength = pcmData.length;
  const headerLength = 44;
  const wav = Buffer.alloc(headerLength + dataLength);
  const byteRate = sampleRate * channels * (bitsPerSample / 8);
  const blockAlign = channels * (bitsPerSample / 8);

  // RIFF header
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + dataLength, 4);
  wav.write("WAVE", 8);
  // fmt chunk
  wav.write("fmt ", 12);
  wav.writeUInt32LE(16, 16); // chunk size
  wav.writeUInt16LE(1, 20); // PCM format
  wav.writeUInt16LE(channels, 22);
  wav.writeUInt32LE(sampleRate, 24);
  wav.writeUInt32LE(byteRate, 28);
  wav.writeUInt16LE(blockAlign, 32);
  wav.writeUInt16LE(bitsPerSample, 34);
  // data chunk
  wav.write("data", 36);
  wav.writeUInt32LE(dataLength, 40);
  pcmData.copy(wav, 44);

  return wav;
}

/** Map voice dropdown values to Gemini voice names */
function getGeminiVoiceName(voice: string): string {
  // Strip prefixes like "en-US-Chirp3-HD-" to get just the name
  const match = voice.match(/(?:en-US-(?:Chirp3-HD-|Standard-|Neural2-))?(.+)/);
  const name = match?.[1] || "Leda";
  // Gemini TTS supports: Leda, Aoede, Zephyr, Puck, Charon, Kore, etc.
  return name;
}

async function callGeminiTTS(
  text: string,
  voice: string,
  apiKey: string
): Promise<{ audioData: Buffer; durationSeconds: number }> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 60000);

  try {
    const voiceName = getGeminiVoiceName(voice);
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${apiKey}`;

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `Say the following text aloud: ${text}` }] }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(`Gemini TTS API error: ${response.status} ${JSON.stringify(errorData)}`);
    }

    const data = await response.json();
    const parts = data?.candidates?.[0]?.content?.parts;
    if (!parts?.length || !parts[0].inlineData) {
      throw new Error("No audio data in Gemini TTS response");
    }

    const base64Audio = parts[0].inlineData.data;
    const pcmBuffer = Buffer.from(base64Audio, "base64");

    // Convert PCM to WAV so browsers can play it
    const wavBuffer = pcmToWav(pcmBuffer, SAMPLE_RATE);

    // Calculate duration from PCM data size
    const durationSeconds = pcmBuffer.length / (SAMPLE_RATE * BYTES_PER_SAMPLE);

    return { audioData: wavBuffer, durationSeconds };
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function POST(req: NextRequest): Promise<NextResponse<TTSResponse>> {
  try {
    let body;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const { text, voice, projectId, sceneIndex, engine = "chatterbox" } = body;

    if (!text || typeof text !== "string" || !text.trim()) {
      return NextResponse.json({ error: "Text is required" }, { status: 400 });
    }
    if (!projectId || typeof projectId !== "string") {
      return NextResponse.json({ error: "ProjectId is required" }, { status: 400 });
    }
    if (sceneIndex === undefined || typeof sceneIndex !== "number" || sceneIndex < 0) {
      return NextResponse.json({ error: "SceneIndex is required" }, { status: 400 });
    }

    const projectDir = path.join(PUBLIC_DIR, projectId);
    ensureDir(projectDir);
    const filename = `vo-${sceneIndex}.wav`;
    const filepath = path.join(projectDir, filename);
    let durationSeconds: number;
    let usedEngine = engine;

    // Try Chatterbox first if requested
    if (engine === "chatterbox" && isChatterboxAvailable()) {
      const result = generateChatterboxTTS(text.trim(), filepath);
      if (result.success) {
        durationSeconds = result.durationSeconds;
      } else {
        console.warn(`[tts] Chatterbox failed: ${result.error}, falling back to Gemini`);
        usedEngine = "gemini";
        const apiKey = process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;
        if (!apiKey) return NextResponse.json({ error: "Gemini API key not configured" }, { status: 500 });
        const geminiResult = await callGeminiTTS(text.trim(), voice || "Leda", apiKey);
        writeFileSync(filepath, geminiResult.audioData);
        durationSeconds = geminiResult.durationSeconds;
      }
    } else {
      // Use Gemini TTS
      usedEngine = "gemini";
      const apiKey = process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;
      if (!apiKey) return NextResponse.json({ error: "Gemini API key not configured" }, { status: 500 });
      const { audioData, durationSeconds: dur } = await callGeminiTTS(text.trim(), voice || "Leda", apiKey);
      writeFileSync(filepath, audioData);
      durationSeconds = dur;
    }

    // Get word-level captions via Whisper (fallback to estimation)
    let captions = getWhisperCaptions(filepath);
    if (captions.length === 0) {
      captions = estimateWordCaptions(text.trim(), durationSeconds);
    }
    const audioUrl = `/generated/ads/${projectId}/${filename}`;

    return NextResponse.json({
      audioUrl,
      durationSeconds: Math.round(durationSeconds * 1000) / 1000,
      captions,
      engine: usedEngine,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("TTS generation error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
