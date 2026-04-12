"use client";

import { useState, useCallback, useEffect } from "react";

type Mode = "enhance" | "batch" | "storyboard";

interface ScriptResult {
  title: string;
  prompt: string;
  scene?: number;
  notes?: string;
}

const STYLE_OPTIONS = [
  "Photorealistic",
  "Cinematic",
  "Anime",
  "Oil Painting",
  "Watercolor",
  "Digital Art",
];

const SUGGESTIONS: Record<Mode, string[]> = {
  enhance: ["samurai in rain", "cozy cabin", "underwater city"],
  batch: ["space exploration album", "coffee shop branding", "fantasy RPG characters"],
  storyboard: ["day in Tokyo", "hero's journey", "seasons changing"],
};

const PLACEHOLDERS: Record<Mode, string> = {
  enhance: "Describe your image idea... (e.g., 'a cat sitting on a windowsill at sunset')",
  batch: "Describe your theme or project... (e.g., 'cyberpunk cityscapes for a music album')",
  storyboard: "Describe your story concept... (e.g., 'a day in the life of a Tokyo street cat')",
};

function Spinner() {
  return (
    <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  );
}

function PencilIcon() {
  return (
    <svg className="w-16 h-16 mx-auto text-gray-700 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1}
        d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
      />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
      />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
    </svg>
  );
}

export default function ScriptWriterPage() {
  const [mode, setMode] = useState<Mode>("enhance");
  const [input, setInput] = useState("");
  const [style, setStyle] = useState("");
  const [count, setCount] = useState(8);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [results, setResults] = useState<ScriptResult[]>([]);
  const [expandedCards, setExpandedCards] = useState<Record<number, boolean>>({});
  const [copiedIndex, setCopiedIndex] = useState<number | "all" | null>(null);

  // Read scriptPrompt from sessionStorage on mount (passed back from generate page)
  useEffect(() => {
    const saved = sessionStorage.getItem("scriptPrompt");
    if (saved) {
      setInput(saved);
      sessionStorage.removeItem("scriptPrompt");
    }
  }, []);

  // Reset count when mode changes
  useEffect(() => {
    if (mode === "storyboard") setCount(6);
    else setCount(8);
  }, [mode]);

  const copyToClipboard = useCallback(
    async (text: string, key: number | "all") => {
      await navigator.clipboard.writeText(text);
      setCopiedIndex(key);
      setTimeout(() => setCopiedIndex(null), 2000);
    },
    []
  );

  const copyAll = useCallback(async () => {
    if (results.length === 0) return;
    let text: string;
    if (mode === "storyboard") {
      text = results
        .map(
          (r, i) =>
            `Scene ${r.scene ?? i + 1}: ${r.title}\n${r.prompt}${r.notes ? `\n${r.notes}` : ""}`
        )
        .join("\n\n---\n\n");
    } else {
      text = results.map((r) => `${r.title}\n${r.prompt}`).join("\n\n---\n\n");
    }
    await copyToClipboard(text, "all");
  }, [results, mode, copyToClipboard]);

  const usePrompt = useCallback((prompt: string) => {
    sessionStorage.setItem("scriptPrompt", prompt);
    window.location.href = "/";
  }, []);

  const toggleExpand = useCallback((index: number) => {
    setExpandedCards((prev) => ({ ...prev, [index]: !prev[index] }));
  }, []);

  const generate = useCallback(async () => {
    if (!input.trim() || loading) return;
    setLoading(true);
    setError("");
    setResults([]);
    setExpandedCards({});

    try {
      const res = await fetch("/api/script-writer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          input: input.trim(),
          count: mode === "enhance" ? undefined : count,
          style: style || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || "Failed");
      setResults(data.results || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, [input, mode, count, style, loading]);

  // Cmd+Enter to generate
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        generate();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [generate]);

  const generateButtonLabel =
    mode === "enhance"
      ? "Enhance Prompt"
      : mode === "batch"
      ? `Generate ${count} Prompts`
      : `Write Storyboard (${count} Scenes)`;

  const countMin = mode === "storyboard" ? 3 : 3;
  const countMax = mode === "storyboard" ? 15 : 20;
  const countLabel = mode === "storyboard" ? "Number of scenes" : "Number of prompts";

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold mb-2">
          AI Script Writer <span className="text-cyan">Studio</span>
        </h1>
        <p className="text-gray-400 text-sm">
          Write prompts like a pro — powered by Gemini Flash (free)
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left Column — Controls */}
        <div className="space-y-5">
          {/* Mode Tabs */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">Mode</label>
            <div className="flex gap-2">
              {(["enhance", "batch", "storyboard"] as Mode[]).map((m) => (
                <button
                  key={m}
                  onClick={() => {
                    setMode(m);
                    setResults([]);
                    setError("");
                  }}
                  className={`flex-1 px-4 py-2.5 rounded-lg text-sm font-medium border ${
                    mode === m
                      ? "border-cyan bg-cyan/10 text-white"
                      : "border-border bg-surface text-gray-400 hover:border-gray-500"
                  }`}
                >
                  {m === "enhance" ? "Enhance" : m === "batch" ? "Batch Script" : "Storyboard"}
                </button>
              ))}
            </div>
          </div>

          {/* Input Textarea */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              {mode === "enhance"
                ? "Your idea"
                : mode === "batch"
                ? "Theme or project"
                : "Story concept"}
            </label>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={PLACEHOLDERS[mode]}
              rows={5}
              className="w-full bg-surface border border-border rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-cyan focus:ring-1 focus:ring-cyan/30 resize-none"
            />
          </div>

          {/* Style Selector */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Style hint{" "}
              <span className="text-gray-500 font-normal">(optional)</span>
            </label>
            <div className="flex flex-wrap gap-1.5">
              {STYLE_OPTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => setStyle(style === s ? "" : s)}
                  className={`px-3 py-1.5 rounded-full text-xs border ${
                    style === s
                      ? "border-cyan bg-cyan/10 text-white"
                      : "border-border bg-surface text-gray-400 hover:border-gray-500"
                  }`}
                >
                  {s}
                </button>
              ))}
              <button
                onClick={() => setStyle("")}
                className={`px-3 py-1.5 rounded-full text-xs border ${
                  style === ""
                    ? "border-cyan bg-cyan/10 text-white"
                    : "border-border bg-surface text-gray-400 hover:border-gray-500"
                }`}
              >
                None
              </button>
            </div>
          </div>

          {/* Count Slider (batch / storyboard only) */}
          {mode !== "enhance" && (
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                {countLabel}:{" "}
                <span className="text-cyan font-semibold">{count}</span>
              </label>
              <input
                type="range"
                min={countMin}
                max={countMax}
                value={count}
                onChange={(e) => setCount(parseInt(e.target.value))}
                className="w-full accent-cyan"
              />
              <div className="flex justify-between text-xs text-gray-600 mt-1">
                <span>{countMin}</span>
                <span>{countMax}</span>
              </div>
            </div>
          )}

          {/* Generate Button */}
          <button
            onClick={generate}
            disabled={!input.trim() || loading}
            className={`w-full py-3.5 rounded-xl font-semibold text-base ${
              loading
                ? "bg-cyan/20 text-cyan cursor-wait generating"
                : input.trim()
                ? "bg-gradient-to-r from-cyan to-cyan-dim text-white hover:opacity-90 cursor-pointer"
                : "bg-surface text-gray-500 cursor-not-allowed"
            }`}
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <Spinner />
                Writing...
              </span>
            ) : (
              generateButtonLabel
            )}
          </button>

          <p className="text-xs text-gray-600 text-center">
            Cmd+Enter to generate &bull; Powered by Gemini Flash &bull; Free
          </p>

          {/* Suggestion Pills */}
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-2">
              Try a suggestion
            </label>
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTIONS[mode].map((s) => (
                <button
                  key={s}
                  onClick={() => setInput(s)}
                  className="px-2.5 py-1 rounded-full text-xs bg-surface border border-border text-gray-400 hover:border-cyan hover:text-cyan"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column — Results */}
        <div>
          {/* Error */}
          {error && (
            <div className="bg-red-900/20 border border-red-800 rounded-xl px-4 py-3 text-red-400 text-sm mb-4">
              {error}
            </div>
          )}

          {/* Empty State */}
          {!loading && results.length === 0 && !error && (
            <div className="rounded-2xl border-2 border-dashed border-border bg-surface/50 flex items-center justify-center py-24">
              <div className="text-center">
                <PencilIcon />
                <p className="text-gray-500 text-sm">Your scripts will appear here</p>
                <p className="text-gray-600 text-xs mt-1">
                  Enter your idea and click generate
                </p>
              </div>
            </div>
          )}

          {/* Loading Skeleton */}
          {loading && (
            <div className="rounded-2xl border border-border bg-surface flex items-center justify-center py-24 shimmer">
              <div className="text-center">
                <svg
                  className="w-12 h-12 mx-auto animate-pulse text-cyan/30 mb-3"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1}
                    d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                  />
                </svg>
                <p className="text-gray-500 text-sm">Generating your script...</p>
                <p className="text-gray-600 text-xs mt-1">Usually takes 5-10 seconds</p>
              </div>
            </div>
          )}

          {/* Results */}
          {results.length > 0 && (
            <div className="space-y-4">
              {/* Enhance Mode — Single Card */}
              {mode === "enhance" && results[0] && (
                <div className="bg-surface border border-border rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-cyan">Enhanced Prompt</h3>
                    <span className="text-xs text-gray-500">{results[0].title}</span>
                  </div>
                  <p className="text-white text-base leading-relaxed">{results[0].prompt}</p>
                  {results[0].notes && (
                    <p className="text-gray-500 text-xs">{results[0].notes}</p>
                  )}
                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => copyToClipboard(results[0].prompt, 0)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs bg-surface border border-border text-gray-400 hover:border-cyan hover:text-cyan"
                    >
                      <CopyIcon />
                      {copiedIndex === 0 ? "Copied!" : "Copy"}
                    </button>
                    <button
                      onClick={() => usePrompt(results[0].prompt)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs bg-cyan/10 border border-cyan text-cyan hover:bg-cyan/20"
                    >
                      <ArrowIcon />
                      Use This Prompt
                    </button>
                  </div>
                </div>
              )}

              {/* Batch Mode — Numbered Cards */}
              {mode === "batch" && (
                <>
                  {/* Copy All */}
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-400">
                      {results.length} prompts generated
                    </span>
                    <button
                      onClick={copyAll}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs bg-surface border border-border text-gray-400 hover:border-cyan hover:text-cyan"
                    >
                      <CopyIcon />
                      {copiedIndex === "all" ? "Copied!" : "Copy All"}
                    </button>
                  </div>

                  {/* Cards */}
                  <div className="space-y-3">
                    {results.map((r, i) => {
                      const isExpanded = expandedCards[i];
                      const isLong = r.prompt.length > 160;
                      return (
                        <div
                          key={i}
                          className="bg-surface border border-border rounded-xl p-4 space-y-2"
                        >
                          <div className="flex items-start gap-3">
                            {/* Number Badge */}
                            <span className="shrink-0 w-6 h-6 rounded-full bg-cyan/10 border border-cyan/30 text-cyan text-xs flex items-center justify-center font-semibold mt-0.5">
                              {i + 1}
                            </span>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold text-white mb-1">{r.title}</p>
                              <p className="text-gray-300 text-sm leading-relaxed">
                                {isLong && !isExpanded
                                  ? r.prompt.slice(0, 160) + "..."
                                  : r.prompt}
                              </p>
                              {isLong && (
                                <button
                                  onClick={() => toggleExpand(i)}
                                  className="text-xs text-cyan/70 hover:text-cyan mt-1"
                                >
                                  {isExpanded ? "Show less" : "Show more"}
                                </button>
                              )}
                              {r.notes && (
                                <p className="text-gray-500 text-xs mt-1.5">{r.notes}</p>
                              )}
                            </div>
                          </div>
                          <div className="flex gap-2 pl-9">
                            <button
                              onClick={() => copyToClipboard(r.prompt, i)}
                              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs bg-surface border border-border text-gray-400 hover:border-cyan hover:text-cyan"
                            >
                              <CopyIcon />
                              {copiedIndex === i ? "Copied!" : "Copy"}
                            </button>
                            <button
                              onClick={() => usePrompt(r.prompt)}
                              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs bg-cyan/10 border border-cyan/40 text-cyan hover:bg-cyan/20"
                            >
                              <ArrowIcon />
                              Generate
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {/* Storyboard Mode — Timeline Layout */}
              {mode === "storyboard" && (
                <>
                  {/* Copy All as Script */}
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-400">
                      {results.length} scenes
                    </span>
                    <button
                      onClick={copyAll}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs bg-surface border border-border text-gray-400 hover:border-cyan hover:text-cyan"
                    >
                      <CopyIcon />
                      {copiedIndex === "all" ? "Copied!" : "Copy All as Script"}
                    </button>
                  </div>

                  {/* Timeline */}
                  <div className="relative pl-10">
                    {/* Vertical line */}
                    <div className="absolute left-4 top-4 bottom-4 w-0.5 bg-border" />

                    <div className="space-y-4">
                      {results.map((r, i) => {
                        const isExpanded = expandedCards[i];
                        const isLong = r.prompt.length > 160;
                        const sceneNum = r.scene ?? i + 1;

                        return (
                          <div key={i} className="relative">
                            {/* Scene circle on the timeline */}
                            <div className="absolute -left-10 w-8 h-8 rounded-full bg-surface border-2 border-cyan/50 flex items-center justify-center">
                              <span className="text-xs font-bold text-cyan">{sceneNum}</span>
                            </div>

                            {/* Card */}
                            <div className="bg-surface border border-border rounded-xl p-4 space-y-2">
                              <p className="text-sm font-semibold text-white">{r.title}</p>
                              <p className="text-gray-300 text-sm leading-relaxed">
                                {isLong && !isExpanded
                                  ? r.prompt.slice(0, 160) + "..."
                                  : r.prompt}
                              </p>
                              {isLong && (
                                <button
                                  onClick={() => toggleExpand(i)}
                                  className="text-xs text-cyan/70 hover:text-cyan"
                                >
                                  {isExpanded ? "Show less" : "Show more"}
                                </button>
                              )}
                              {r.notes && (
                                <p className="text-gray-500 text-xs italic mt-1">
                                  {r.notes}
                                </p>
                              )}
                              <div className="flex gap-2 pt-1">
                                <button
                                  onClick={() => copyToClipboard(r.prompt, i)}
                                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs bg-surface border border-border text-gray-400 hover:border-cyan hover:text-cyan"
                                >
                                  <CopyIcon />
                                  {copiedIndex === i ? "Copied!" : "Copy"}
                                </button>
                                <button
                                  onClick={() => usePrompt(r.prompt)}
                                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs bg-cyan/10 border border-cyan/40 text-cyan hover:bg-cyan/20"
                                >
                                  <ArrowIcon />
                                  Generate
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
