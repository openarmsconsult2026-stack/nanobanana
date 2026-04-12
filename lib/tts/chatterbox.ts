import { execSync } from "child_process";
import { existsSync } from "fs";
import path from "path";

const CHATTERBOX_SCRIPT = path.join(process.cwd(), "scripts", "chatterbox-tts.py");
const VOICE_SAMPLE = path.join(process.cwd(), "assets", "voice-sample.wav");

interface ChatterboxResult {
  success: boolean;
  wavPath: string;
  durationSeconds: number;
  error?: string;
}

export function isChatterboxAvailable(): boolean {
  // Disabled — Chatterbox is too slow on CPU (Mac Mini M4, no GPU).
  // Gemini TTS is free and fast. Re-enable when GPU cloud or lighter model available.
  return false;
}

export function generateChatterboxTTS(
  text: string,
  outputPath: string,
  voiceSample?: string
): ChatterboxResult {
  const sample = voiceSample || VOICE_SAMPLE;

  if (!existsSync(sample)) {
    return { success: false, wavPath: "", durationSeconds: 0, error: "Voice sample not found" };
  }

  try {
    const result = execSync(
      `/usr/bin/python3 "${CHATTERBOX_SCRIPT}" --text "${text.replace(/"/g, '\\"')}" --voice "${sample}" --output "${outputPath}"`,
      { timeout: 120000, encoding: "utf-8", stdio: ["pipe", "pipe", "pipe"] }
    );

    const parsed = JSON.parse(result.trim());
    return {
      success: true,
      wavPath: outputPath,
      durationSeconds: parsed.duration_seconds || 0,
    };
  } catch (err: any) {
    return {
      success: false,
      wavPath: "",
      durationSeconds: 0,
      error: err.message || "Chatterbox TTS failed",
    };
  }
}
