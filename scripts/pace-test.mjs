// Pace test: reuse existing script+images, generate slow TTS, build new timeline
import { writeFileSync, readFileSync, existsSync, mkdirSync } from "fs";
import { execSync } from "child_process";
import path from "path";

const SRC_PROJECT = "yt-1773721986576"; // has script with actionSteps
const IMG_PROJECT = "yt-1773714588423"; // has images
const NEW_PROJECT = "yt-pace-test";
const BASE = path.join(process.cwd(), "public", "generated", "ads");
const WHISPER = path.join(process.cwd(), "scripts", "whisper-timestamps.py");

const API_KEY = process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY || readFileSync(path.join(process.cwd(), ".env.local"), "utf-8").match(/GEMINI_API_KEY=(.*)/)?.[1]?.trim();

const outDir = path.join(BASE, NEW_PROJECT);
if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });

// Copy script
const script = JSON.parse(readFileSync(path.join(BASE, SRC_PROJECT, "script.json"), "utf-8"));
writeFileSync(path.join(outDir, "script.json"), JSON.stringify(script, null, 2));

// Copy images (one per chapter)
const imgFiles = ["ch0.png", "ch10.png", "ch20.png", "ch30.png", "ch40.png"];
imgFiles.forEach((f, i) => {
  const src = path.join(BASE, IMG_PROJECT, f);
  const dst = path.join(outDir, `ch${i}.png`);
  if (existsSync(src)) {
    writeFileSync(dst, readFileSync(src));
    console.log(`Copied ${f} -> ch${i}.png`);
  }
});

// TTS helper
function pcmToWav(pcmData, sampleRate = 24000) {
  const dataLength = pcmData.length;
  const wav = Buffer.alloc(44 + dataLength);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + dataLength, 4);
  wav.write("WAVE", 8);
  wav.write("fmt ", 12);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(sampleRate, 24);
  wav.writeUInt32LE(sampleRate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(dataLength, 40);
  pcmData.copy(wav, 44);
  return wav;
}

async function generateTTS(text, idx) {
  const slowText = `<speak slowly, clearly, with pauses between sentences> ${text}`;
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: slowText }] }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } } },
        },
      }),
    }
  );
  let data = await res.json();
  if (!data.candidates?.[0]?.content?.parts?.[0]?.inlineData) {
    console.error(`TTS ch${idx} failed:`, JSON.stringify(data.error || data).slice(0, 200));
    // Retry once after 5s
    await new Promise(r => setTimeout(r, 5000));
    const retry = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${API_KEY}`,
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
        contents: [{ parts: [{ text: slowText }] }],
        generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } } } },
      }) }
    );
    data = await retry.json();
  }
  const pcm = Buffer.from(data.candidates[0].content.parts[0].inlineData.data, "base64");
  const wav = pcmToWav(pcm);
  const dur = pcm.length / (24000 * 2);
  const filename = `vo-ch${idx}.wav`;
  writeFileSync(path.join(outDir, filename), wav);
  console.log(`TTS ch${idx}: ${dur.toFixed(1)}s`);
  return { audioUrl: `/generated/ads/${NEW_PROJECT}/${filename}`, durationSeconds: Math.round(dur * 1000) / 1000, wavPath: path.join(outDir, filename) };
}

function getWhisperCaptions(wavPath) {
  try {
    const output = execSync(`python3 "${WHISPER}" "${wavPath}"`, { timeout: 60000, encoding: "utf-8" });
    const result = JSON.parse(output.trim());
    if (!result.success || !result.words) return [];
    return result.words.map((w, idx) => ({ id: `w-${idx}`, text: w.word, startTime: w.start, endTime: w.end }));
  } catch { return []; }
}

function estimateCaptions(text, dur) {
  const words = text.split(/\s+/).filter(Boolean);
  const t = dur / words.length;
  return words.map((w, i) => ({ id: `w-${i}`, text: w, startTime: Math.round(i * t * 1000) / 1000, endTime: Math.round((i + 1) * t * 1000) / 1000 }));
}

// Main
async function main() {
  console.log("=== Pace Test Build ===");

  // Generate all TTS
  console.log("\n--- Generating slow TTS ---");
  const hookTTS = await generateTTS(script.hookText, 98);
  const chapterTTS = [];
  for (let i = 0; i < script.chapters.length; i++) {
    if (i > 0) await new Promise(r => setTimeout(r, 3000)); // 3s delay to avoid rate limits
    chapterTTS.push(await generateTTS(script.chapters[i].voiceoverText, i));
  }
  const ctaTTS = await generateTTS(script.ctaVoiceover, 99);

  // Generate captions
  console.log("\n--- Running Whisper ---");
  const chapterCaptions = chapterTTS.map((tts, i) => {
    let caps = getWhisperCaptions(tts.wavPath);
    if (caps.length === 0) caps = estimateCaptions(script.chapters[i].voiceoverText, tts.durationSeconds);
    console.log(`Ch${i + 1}: ${caps.length} captions`);
    return caps;
  });

  // Build timeline
  console.log("\n--- Building timeline ---");
  const fps = 30;
  const introDuration = Math.max(5, Math.ceil(hookTTS.durationSeconds + 1.5));
  const outroDuration = Math.max(5, Math.ceil(ctaTTS.durationSeconds + 1));
  const chapterMarkerDuration = 1.5;
  const pauseBaseDuration = 3;

  let currentTime = introDuration;
  const videoClips = [];
  const voiceoverScripts = [];
  const chapters = [];
  const motionGraphics = [];
  const pauseBreaks = [];

  script.chapters.forEach((ch, idx) => {
    const tts = chapterTTS[idx];
    chapters.push({ title: ch.title, startTime: currentTime });
    const contentStart = currentTime + chapterMarkerDuration;

    // Single image for full chapter
    videoClips.push({
      id: `clip-${idx}-0`, sceneIndex: idx, trackId: "track-video",
      startTime: contentStart, endTime: contentStart + tts.durationSeconds,
      trimIn: 0, trimOut: 0, label: ch.title,
      imageUrl: `/generated/ads/${NEW_PROJECT}/ch${idx}.png`, color: "#1B1D2A",
    });

    voiceoverScripts.push({
      sceneIndex: idx, text: ch.voiceoverText, audioUrl: tts.audioUrl,
      durationSeconds: tts.durationSeconds, captions: chapterCaptions[idx],
    });

    // Motion graphics
    if (ch.motionGraphics) {
      const sorted = [...ch.motionGraphics].sort((a, b) => (a.offsetSeconds || 0) - (b.offsetSeconds || 0)).slice(0, 2);
      let lastEnd = 0;
      sorted.forEach((mg) => {
        let start = contentStart + (mg.offsetSeconds || 0);
        if (lastEnd > 0 && start < lastEnd + 2) start = lastEnd + 2;
        const dur = mg.duration || 7;
        motionGraphics.push({ ...mg, startTime: start, duration: dur });
        lastEnd = start + dur;
      });
    }

    const contentEnd = contentStart + tts.durationSeconds;
    const lastMgEnd = motionGraphics.length > 0
      ? Math.max(...motionGraphics.filter(mg => mg.startTime >= contentStart).map(mg => mg.startTime + mg.duration))
      : 0;
    currentTime = Math.max(contentEnd, lastMgEnd);

    // Pause break with action steps
    if (idx < script.chapters.length - 1) {
      const steps = ch.actionSteps || [];
      const pauseDur = Math.max(pauseBaseDuration, 3 + steps.length * 1.5);
      pauseBreaks.push({ startTime: currentTime, durationSeconds: pauseDur, chapterTitle: ch.title, actionSteps: steps });
      currentTime += pauseDur;
    }
  });

  const totalDuration = currentTime + outroDuration;

  const timeline = {
    version: 1, totalDuration, framesPerSecond: fps,
    tracks: [
      { id: "track-video", type: "video", label: "Video", clips: videoClips, muted: false, volume: 1 },
      { id: "track-audio-vo", type: "audio-vo", label: "Voiceover", clips: [], muted: false, volume: 1 },
      { id: "track-audio-music", type: "audio-music", label: "Music", clips: [], muted: false, volume: 0.15 },
      { id: "track-text", type: "text", label: "Captions", clips: [], muted: false, volume: 1 },
    ],
    voiceoverScripts,
    intro: {
      channelName: "Open Arms Consulting", videoTitle: script.videoTitle,
      subtitle: script.subtitle, hookText: script.hookText,
      durationSeconds: introDuration, hookAudioUrl: hookTTS.audioUrl, hookAudioDuration: hookTTS.durationSeconds,
    },
    outro: {
      channelName: "Open Arms Consulting", ctaText: script.ctaVoiceover,
      ctaAudioUrl: ctaTTS.audioUrl, ctaDurationSeconds: ctaTTS.durationSeconds, durationSeconds: outroDuration,
    },
    chapters, lowerThird: { channelName: "Open Arms Consulting", topic: script.videoTitle },
    motionGraphics, pauseBreaks,
    transitionType: "crossfade", transitionDurationFrames: 15,
    ambientEffects: { filmGrain: { enabled: false }, particles: { enabled: false } },
  };

  writeFileSync(path.join(outDir, "timeline.json"), JSON.stringify({ timeline }, null, 2));

  console.log(`\n=== Done ===`);
  console.log(`Duration: ${totalDuration.toFixed(1)}s (${Math.round(totalDuration * fps)} frames)`);
  console.log(`Chapters: ${chapters.length}`);
  console.log(`MGs: ${motionGraphics.length} (durations: ${motionGraphics.map(m => m.duration + 's').join(', ')})`);
  console.log(`Pauses: ${pauseBreaks.length} (durations: ${pauseBreaks.map(p => p.durationSeconds.toFixed(1) + 's').join(', ')})`);
  console.log(`\nTo render:`);
  console.log(`curl -s -X POST http://localhost:3000/api/render -H "Content-Type: application/json" -d '$(JSON.stringify({ projectId: NEW_PROJECT, compositionId: "YouTubeComposition", timeline }))' | jq .`);
}

main().catch(console.error);
