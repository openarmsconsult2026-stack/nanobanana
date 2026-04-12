"use client";

import { useState, useCallback } from "react";
import type { AdProject } from "@/lib/adProjects";
import type { AdTimeline, VoiceoverScript } from "@/lib/timeline";

interface VoiceoverSectionProps {
  timeline: AdTimeline;
  setTimeline: (tl: AdTimeline | ((prev: AdTimeline) => AdTimeline)) => void;
  project: AdProject;
}

const VOICES = [
  { value: "en-US-Chirp3-HD-Leda", label: "Leda (HD)" },
  { value: "en-US-Chirp3-HD-Aoede", label: "Aoede (HD)" },
  { value: "en-US-Standard-C", label: "Standard C" },
  { value: "en-US-Standard-D", label: "Standard D" },
  { value: "en-US-Neural2-C", label: "Neural2 C" },
  { value: "en-US-Neural2-J", label: "Neural2 J" },
];

export default function VoiceoverSection({ timeline, setTimeline, project }: VoiceoverSectionProps) {
  const [generatingIndexes, setGeneratingIndexes] = useState<Set<number>>(new Set());
  const [writingScripts, setWritingScripts] = useState(false);
  const [generatingAll, setGeneratingAll] = useState(false);
  const [genAllProgress, setGenAllProgress] = useState<{ current: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sceneErrors, setSceneErrors] = useState<Record<number, string>>({});
  const [globalVoice, setGlobalVoice] = useState<string>(VOICES[0].value);

  // Derive scripts from project scenes merged with timeline data
  const scripts: VoiceoverScript[] = project.scenes.map((scene, idx) => {
    const existing = timeline.voiceoverScripts.find((s) => s.sceneIndex === idx);
    if (existing) return existing;
    return {
      sceneIndex: idx,
      text: "",
      voice: globalVoice,
    };
  });

  const updateScript = useCallback(
    (sceneIndex: number, updates: Partial<VoiceoverScript>) => {
      setTimeline((prev) => {
        const existing = prev.voiceoverScripts.find((s) => s.sceneIndex === sceneIndex);
        let newScripts: VoiceoverScript[];
        if (existing) {
          newScripts = prev.voiceoverScripts.map((s) =>
            s.sceneIndex === sceneIndex ? { ...s, ...updates } : s
          );
        } else {
          newScripts = [
            ...prev.voiceoverScripts,
            { sceneIndex, text: "", voice: globalVoice, ...updates },
          ];
        }
        return { ...prev, voiceoverScripts: newScripts, lastModified: new Date().toISOString() };
      });
    },
    [setTimeline, globalVoice]
  );

  const handleGlobalVoiceChange = useCallback(
    (voice: string) => {
      setGlobalVoice(voice);
      setTimeline((prev) => {
        const newScripts = project.scenes.map((_, idx) => {
          const existing = prev.voiceoverScripts.find((s) => s.sceneIndex === idx);
          return existing
            ? { ...existing, voice }
            : { sceneIndex: idx, text: "", voice };
        });
        return { ...prev, voiceoverScripts: newScripts, lastModified: new Date().toISOString() };
      });
    },
    [setTimeline, project.scenes]
  );

  const autoWriteScripts = async () => {
    setWritingScripts(true);
    setError(null);
    try {
      const res = await fetch("/api/script-writer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "voiceover-scripts",
          input: project.brief.industry,
          scenes: project.scenes.map((s) => ({ title: s.title, prompt: s.prompt })),
          businessName: project.brief.businessName,
          tone: project.brief.tone,
          cta: project.brief.cta,
        }),
      });
      const data = await res.json();
      if (data.success && data.results) {
        for (const r of data.results) {
          const idx = r.scene ?? 0;
          const existing = timeline.voiceoverScripts.find((s) => s.sceneIndex === idx);
          if (!existing?.text?.trim()) {
            updateScript(idx, { text: r.prompt });
          }
        }
      } else {
        setError(data.error || "Auto-write returned no results");
      }
    } catch {
      setError("Failed to auto-write scripts");
    } finally {
      setWritingScripts(false);
    }
  };

  const generateScript = useCallback(
    async (sceneIndex: number, script: VoiceoverScript) => {
      if (!script.text.trim()) return;
      setGeneratingIndexes((prev) => new Set([...prev, sceneIndex]));
      setSceneErrors((prev) => {
        const next = { ...prev };
        delete next[sceneIndex];
        return next;
      });

      try {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: script.text,
            voice: script.voice ?? globalVoice,
            projectId: project.id,
            sceneIndex,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setSceneErrors((prev) => ({
            ...prev,
            [sceneIndex]: data.error || "TTS generation failed",
          }));
          return;
        }
        if (data.audioUrl) {
          updateScript(sceneIndex, {
            audioUrl: data.audioUrl,
            durationSeconds: data.durationSeconds,
            captions: data.captions,
          });
          // Resize clip to match voiceover duration + small buffer
          if (data.durationSeconds) {
            const voDuration = data.durationSeconds + 0.3;
            setTimeline((prev) => {
              const videoTrack = prev.tracks.find((t) => t.type === "video");
              if (!videoTrack) return prev;
              const clipIdx = videoTrack.clips.findIndex((c) => c.sceneIndex === sceneIndex);
              if (clipIdx === -1) return prev;

              const newClips = [...videoTrack.clips];
              const clip = { ...newClips[clipIdx] };
              const oldDuration = clip.endTime - clip.startTime;
              const delta = voDuration - oldDuration;
              clip.endTime = clip.startTime + voDuration;
              newClips[clipIdx] = clip;

              // Shift all subsequent clips by delta
              for (let i = clipIdx + 1; i < newClips.length; i++) {
                newClips[i] = {
                  ...newClips[i],
                  startTime: newClips[i].startTime + delta,
                  endTime: newClips[i].endTime + delta,
                };
              }

              const newTracks = prev.tracks.map((t) =>
                t.id === videoTrack.id ? { ...t, clips: newClips } : t
              );
              const totalDuration = newClips.length > 0
                ? newClips[newClips.length - 1].endTime
                : prev.totalDuration;

              return {
                ...prev,
                tracks: newTracks,
                totalDuration,
                lastModified: new Date().toISOString(),
              };
            });
          }
        }
      } catch {
        setSceneErrors((prev) => ({
          ...prev,
          [sceneIndex]: "Network error — please retry",
        }));
      } finally {
        setGeneratingIndexes((prev) => {
          const next = new Set(prev);
          next.delete(sceneIndex);
          return next;
        });
      }
    },
    [globalVoice, project.id, updateScript]
  );

  const generateAll = async () => {
    setGeneratingAll(true);
    setError(null);
    const toGenerate = scripts.filter((s) => s.text.trim());
    let done = 0;
    setGenAllProgress({ current: 0, total: toGenerate.length });
    for (const script of toGenerate) {
      await generateScript(script.sceneIndex, script);
      done++;
      setGenAllProgress({ current: done, total: toGenerate.length });
    }
    setGeneratingAll(false);
    setGenAllProgress(null);
  };

  // Clip duration helper
  const getClipDuration = (sceneIndex: number): number | null => {
    const videoTrack = timeline.tracks.find((t) => t.type === "video");
    const clip = videoTrack?.clips.find((c) => c.sceneIndex === sceneIndex);
    if (!clip) return null;
    return parseFloat((clip.endTime - clip.startTime).toFixed(1));
  };

  return (
    <div className="flex flex-col gap-4 p-4">
      {/* Section header */}
      <div className="flex items-center justify-between border-t border-border pt-4">
        <span className="text-xs font-semibold text-gray-400 uppercase tracking-widest">
          Voiceover Scripts
        </span>
        <div className="flex items-center gap-2">
          <label className="text-xs text-gray-500">Voice:</label>
          <select
            value={globalVoice}
            onChange={(e) => handleGlobalVoiceChange(e.target.value)}
            className="bg-background border border-border rounded px-2 py-1 text-xs text-foreground focus:border-cyan focus:outline-none"
          >
            {VOICES.map((v) => (
              <option key={v.value} value={v.value}>
                {v.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Global error banner */}
      {error && (
        <div className="flex items-center justify-between px-3 py-2 rounded bg-red-900/40 border border-red-800 text-red-400 text-xs">
          <span>{error}</span>
          <button
            onClick={() => setError(null)}
            className="ml-2 text-red-500 hover:text-red-300 font-bold"
          >
            ×
          </button>
        </div>
      )}

      {/* Action buttons row */}
      <div className="flex items-center gap-3">
        <button
          onClick={autoWriteScripts}
          disabled={writingScripts || generatingAll}
          className="flex items-center gap-2 px-4 py-2 rounded font-semibold text-sm"
          style={{
            background: writingScripts || generatingAll ? "#374151" : "#00b4d8",
            color: writingScripts || generatingAll ? "#6b7280" : "#000",
            cursor: writingScripts || generatingAll ? "not-allowed" : "pointer",
          }}
        >
          {writingScripts ? (
            <>
              <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" className="opacity-25" />
                <path fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" className="opacity-75" />
              </svg>
              Writing scripts...
            </>
          ) : (
            <>✨ Auto-Write Scripts</>
          )}
        </button>

        <button
          onClick={generateAll}
          disabled={generatingAll || writingScripts || scripts.every((s) => !s.text.trim())}
          className="flex items-center gap-2 px-4 py-2 rounded font-semibold text-sm"
          style={{
            background:
              generatingAll || writingScripts || scripts.every((s) => !s.text.trim())
                ? "#374151"
                : "#0891b2",
            color:
              generatingAll || writingScripts || scripts.every((s) => !s.text.trim())
                ? "#6b7280"
                : "#fff",
            cursor:
              generatingAll || writingScripts || scripts.every((s) => !s.text.trim())
                ? "not-allowed"
                : "pointer",
          }}
        >
          {generatingAll && genAllProgress ? (
            <>
              <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" className="opacity-25" />
                <path fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" className="opacity-75" />
              </svg>
              Generating {genAllProgress.current}/{genAllProgress.total}...
            </>
          ) : (
            <>🎙 Generate All Audio</>
          )}
        </button>
      </div>

      {/* Per-scene rows */}
      <div className="flex flex-col gap-3">
        {scripts.length === 0 && (
          <p className="text-gray-600 text-sm text-center py-6">No scenes found</p>
        )}
        {scripts.map((script) => {
          const scene = project.scenes[script.sceneIndex];
          const isGenerating = generatingIndexes.has(script.sceneIndex);
          const sceneError = sceneErrors[script.sceneIndex];
          const clipDuration = getClipDuration(script.sceneIndex);

          return (
            <div
              key={script.sceneIndex}
              className="border border-border rounded-lg p-3 bg-surface-light flex flex-col gap-2"
            >
              {/* Scene row header */}
              <div className="flex items-center gap-3">
                {/* Thumbnail */}
                {scene?.imageUrl ? (
                  <img
                    src={scene.imageUrl}
                    alt={scene.title ?? `Scene ${script.sceneIndex + 1}`}
                    className="rounded object-cover flex-shrink-0"
                    style={{ width: 40, height: 30 }}
                  />
                ) : (
                  <div
                    className="rounded flex-shrink-0 bg-gray-700"
                    style={{ width: 40, height: 30 }}
                  />
                )}

                {/* Title + duration */}
                <div className="flex-1 flex items-center justify-between min-w-0">
                  <span className="text-xs font-semibold text-foreground truncate">
                    Scene {script.sceneIndex + 1}
                    {scene?.title && (
                      <span className="text-gray-400 font-normal ml-1">— {scene.title}</span>
                    )}
                  </span>
                  {clipDuration != null && (
                    <span className="text-gray-500 text-xs font-mono ml-2 flex-shrink-0">
                      {clipDuration}s
                    </span>
                  )}
                </div>
              </div>

              {/* Script textarea */}
              <textarea
                value={script.text}
                onChange={(e) => updateScript(script.sceneIndex, { text: e.target.value })}
                placeholder="Enter voiceover script for this scene..."
                rows={3}
                className="w-full bg-background border border-border rounded px-3 py-2 text-sm text-foreground focus:border-cyan focus:outline-none resize-none"
              />

              {/* Scene error with retry button */}
              {sceneError && (
                <div className="flex items-center justify-between gap-2 text-xs text-red-400 bg-red-900/30 border border-red-800 rounded px-2 py-1">
                  <span>{sceneError}</span>
                  <button
                    onClick={() => generateScript(script.sceneIndex, script)}
                    disabled={isGenerating}
                    className="ml-2 px-2 py-0.5 rounded text-xs font-semibold whitespace-nowrap"
                    style={{
                      background: isGenerating ? "#374151" : "#991b1b",
                      color: isGenerating ? "#6b7280" : "#fca5a5",
                      cursor: isGenerating ? "not-allowed" : "pointer",
                    }}
                  >
                    Retry
                  </button>
                </div>
              )}

              {/* Audio player or Generate button */}
              {script.audioUrl ? (
                <div className="flex flex-col gap-1">
                  <audio
                    src={script.audioUrl}
                    controls
                    className="w-full"
                    style={{ height: 32 }}
                  />
                  {script.captions && script.captions.length > 0 && (
                    <span className="text-xs text-gray-500">
                      {script.captions.length} caption
                      {script.captions.length !== 1 ? "s" : ""} generated
                    </span>
                  )}
                </div>
              ) : (
                <button
                  onClick={() => generateScript(script.sceneIndex, script)}
                  disabled={isGenerating || !script.text.trim()}
                  className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold self-start"
                  style={{
                    background: isGenerating || !script.text.trim() ? "#374151" : "#0891b2",
                    color: isGenerating || !script.text.trim() ? "#6b7280" : "#fff",
                    cursor: isGenerating || !script.text.trim() ? "not-allowed" : "pointer",
                  }}
                >
                  {isGenerating ? (
                    <>
                      <svg className="w-3 h-3 animate-spin" viewBox="0 0 24 24" fill="none">
                        <circle
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                          className="opacity-25"
                        />
                        <path
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                          className="opacity-75"
                        />
                      </svg>
                      Generating...
                    </>
                  ) : (
                    <>🎙 Generate</>
                  )}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
