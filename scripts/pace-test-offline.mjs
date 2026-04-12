// Offline pace test: reuse ALL existing assets, only rebuild timeline
import { writeFileSync, readFileSync, existsSync, mkdirSync, copyFileSync } from "fs";
import { execSync } from "child_process";
import path from "path";

const SCRIPT_PROJECT = "yt-1773721986576"; // script with actionSteps
const ASSET_PROJECT = "yt-1773720333546";  // TTS + images
const IMG_PROJECT = "yt-1773714588423";    // backup images
const NEW_PROJECT = "yt-pace-test";
const BASE = path.join(process.cwd(), "public", "generated", "ads");
const WHISPER = path.join(process.cwd(), "scripts", "whisper-timestamps.py");

const outDir = path.join(BASE, NEW_PROJECT);
if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });

// Load script with actionSteps
const script = JSON.parse(readFileSync(path.join(BASE, SCRIPT_PROJECT, "script.json"), "utf-8"));
writeFileSync(path.join(outDir, "script.json"), JSON.stringify(script, null, 2));

// Copy TTS files from asset project
const ttsFiles = ["vo-ch0.wav", "vo-ch1.wav", "vo-ch2.wav", "vo-ch3.wav", "vo-ch4.wav", "vo-ch98.wav", "vo-ch99.wav"];
ttsFiles.forEach(f => {
  const src = path.join(BASE, ASSET_PROJECT, f);
  if (existsSync(src)) copyFileSync(src, path.join(outDir, f));
});

// Copy images (one per chapter)
["ch0.png", "ch10.png", "ch20.png", "ch30.png", "ch40.png"].forEach((f, i) => {
  const src = path.join(BASE, IMG_PROJECT, f);
  if (existsSync(src)) copyFileSync(src, path.join(outDir, `ch${i}.png`));
});

// Get WAV durations
function getWavDuration(wavPath) {
  try {
    const output = execSync(`python3 -c "import wave; f=wave.open('${wavPath}','rb'); print(f.getnframes()/f.getframerate())"`, { encoding: "utf-8" });
    return parseFloat(output.trim());
  } catch { return 10; }
}

// Get Whisper captions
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
  return words.map((w, i) => ({ id: `w-${i}`, text: w, startTime: +(i * t).toFixed(3), endTime: +((i + 1) * t).toFixed(3) }));
}

console.log("=== Offline Pace Test ===\n");

// Get durations and captions
const hookDur = getWavDuration(path.join(outDir, "vo-ch98.wav"));
const ctaDur = getWavDuration(path.join(outDir, "vo-ch99.wav"));
console.log(`Hook: ${hookDur.toFixed(1)}s | CTA: ${ctaDur.toFixed(1)}s`);

const chapterData = script.chapters.map((ch, i) => {
  const wavPath = path.join(outDir, `vo-ch${i}.wav`);
  const dur = getWavDuration(wavPath);
  let caps = getWhisperCaptions(wavPath);
  if (caps.length === 0) caps = estimateCaptions(ch.voiceoverText, dur);
  console.log(`Ch${i + 1}: ${dur.toFixed(1)}s, ${caps.length} captions, ${(ch.actionSteps || []).length} action steps`);
  return { dur, caps };
});

// Build timeline
const fps = 30;
const introDuration = Math.max(5, Math.ceil(hookDur + 1.5));
const outroDuration = Math.max(5, Math.ceil(ctaDur + 1));
const chapterMarkerDuration = 1.5;

let currentTime = introDuration;
const videoClips = [];
const voiceoverScripts = [];
const chapters = [];
const motionGraphics = [];
const pauseBreaks = [];

script.chapters.forEach((ch, idx) => {
  const { dur, caps } = chapterData[idx];
  chapters.push({ title: ch.title, startTime: currentTime });
  const contentStart = currentTime + chapterMarkerDuration;

  // Single background image
  videoClips.push({
    id: `clip-${idx}-0`, sceneIndex: idx, trackId: "track-video",
    startTime: contentStart, endTime: contentStart + dur,
    trimIn: 0, trimOut: 0, label: ch.title,
    imageUrl: `/generated/ads/${NEW_PROJECT}/ch${idx}.png`, color: "#1B1D2A",
  });

  voiceoverScripts.push({
    sceneIndex: idx, text: ch.voiceoverText,
    audioUrl: `/generated/ads/${NEW_PROJECT}/vo-ch${idx}.wav`,
    durationSeconds: dur, captions: caps,
  });

  // MGs — 7s duration
  if (ch.motionGraphics) {
    const sorted = [...ch.motionGraphics].sort((a, b) => (a.offsetSeconds || 0) - (b.offsetSeconds || 0)).slice(0, 2);
    let lastEnd = 0;
    sorted.forEach(mg => {
      let start = contentStart + (mg.offsetSeconds || 0);
      if (lastEnd > 0 && start < lastEnd + 2) start = lastEnd + 2;
      motionGraphics.push({ ...mg, startTime: start, duration: mg.duration || 7 });
      lastEnd = start + (mg.duration || 7);
    });
  }

  const contentEnd = contentStart + dur;
  const lastMgEnd = motionGraphics.filter(mg => mg.startTime >= contentStart).reduce((max, mg) => Math.max(max, mg.startTime + mg.duration), 0);
  currentTime = Math.max(contentEnd, lastMgEnd);

  // Pause break
  if (idx < script.chapters.length - 1) {
    const steps = ch.actionSteps || [];
    const pauseDur = Math.max(3, 3 + steps.length * 1.5);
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
    durationSeconds: introDuration, hookAudioUrl: `/generated/ads/${NEW_PROJECT}/vo-ch98.wav`, hookAudioDuration: hookDur,
  },
  outro: {
    channelName: "Open Arms Consulting", ctaText: script.ctaVoiceover,
    ctaAudioUrl: `/generated/ads/${NEW_PROJECT}/vo-ch99.wav`, ctaDurationSeconds: ctaDur, durationSeconds: outroDuration,
  },
  chapters, lowerThird: { channelName: "Open Arms Consulting", topic: script.videoTitle },
  motionGraphics, pauseBreaks,
  transitionType: "crossfade", transitionDurationFrames: 15,
  ambientEffects: { filmGrain: { enabled: false }, particles: { enabled: false } },
};

writeFileSync(path.join(outDir, "timeline.json"), JSON.stringify({ timeline }, null, 2));

console.log(`\n=== Timeline Built ===`);
console.log(`Duration: ${totalDuration.toFixed(1)}s (${Math.round(totalDuration * fps)} frames)`);
console.log(`MGs: ${motionGraphics.length} (${motionGraphics.map(m => m.duration + 's').join(', ')})`);
console.log(`Pauses: ${pauseBreaks.length} (${pauseBreaks.map(p => `${p.durationSeconds.toFixed(1)}s/${p.actionSteps.length} steps`).join(', ')})`);
console.log(`\nReady to render: project=${NEW_PROJECT}`);
