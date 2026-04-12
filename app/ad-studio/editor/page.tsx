"use client";

import { Suspense, useState, useEffect, useRef, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import type { AdProject } from "@/lib/adProjects";
import type { AdTimeline } from "@/lib/timeline";
import { buildDefaultTimeline } from "@/lib/timeline";
import EditorLayout from "./components/EditorLayout";

function EditorInner() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id");

  const [project, setProject] = useState<AdProject | null>(null);
  const [timeline, setTimeline] = useState<AdTimeline | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [scriptStatus, setScriptStatus] = useState<string | null>(null);

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedRef = useRef<string>("");
  const autoScriptRan = useRef(false);

  // Fetch project on mount
  useEffect(() => {
    if (!id) {
      setError("No project ID provided. Add ?id=xxx to the URL.");
      setLoading(false);
      return;
    }

    fetch(`/api/ad-projects?id=${encodeURIComponent(id)}`)
      .then((res) => res.json())
      .then((data) => {
        if (!data.project) {
          setError(`Project "${id}" not found.`);
          return;
        }
        const proj: AdProject = data.project;
        setProject(proj);
        let tl = proj.timeline ?? buildDefaultTimeline(proj);

        // Sync videoUrl/imageUrl from project scenes into timeline clips
        // (videos may have been generated after the timeline was first saved)
        const videoTrack = tl.tracks.find((t) => t.type === "video");
        if (videoTrack && proj.scenes.length > 0) {
          let changed = false;
          videoTrack.clips.forEach((clip) => {
            const scene = proj.scenes[clip.sceneIndex];
            if (!scene) return;
            if (scene.videoUrl && !clip.videoUrl) {
              clip.videoUrl = scene.videoUrl;
              changed = true;
            }
            if (scene.imageUrl && !clip.imageUrl) {
              clip.imageUrl = scene.imageUrl;
              changed = true;
            }
          });
          if (changed) {
            tl = { ...tl, tracks: [...tl.tracks] };
          }
        }

        setTimeline(tl);
        lastSavedRef.current = JSON.stringify(tl);
      })
      .catch(() => setError("Failed to load project."))
      .finally(() => setLoading(false));
  }, [id]);

  // Auto-save timeline on changes (debounced 2s)
  const handleSetTimeline = useCallback(
    (newTl: AdTimeline | ((prev: AdTimeline) => AdTimeline)) => {
      setTimeline((prev) => {
        const resolved = typeof newTl === "function" ? newTl(prev!) : newTl;
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        saveTimerRef.current = setTimeout(() => {
          const serialized = JSON.stringify(resolved);
          if (serialized !== lastSavedRef.current && id) {
            lastSavedRef.current = serialized;
            fetch("/api/ad-projects", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "update", id, timeline: resolved }),
            }).catch(() => {});
          }
        }, 2000);
        return resolved;
      });
    },
    [id]
  );

  // Auto-generate voiceover scripts on first load if none exist
  useEffect(() => {
    if (!project || !timeline || autoScriptRan.current) return;
    const hasScripts = timeline.voiceoverScripts.some((s) => s.text?.trim());
    if (hasScripts || project.scenes.length === 0) return;
    autoScriptRan.current = true;
    setScriptStatus("Writing voiceover scripts...");

    fetch("/api/script-writer", {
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
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.results) {
          handleSetTimeline((prev) => {
            const newScripts = data.results.map((r: { scene?: number; prompt: string }, i: number) => ({
              sceneIndex: r.scene ?? i,
              text: r.prompt,
              voice: "en-US-Chirp3-HD-Leda",
            }));
            return { ...prev, voiceoverScripts: newScripts, lastModified: new Date().toISOString() };
          });
        }
      })
      .catch(() => {})
      .finally(() => setScriptStatus(null));
  }, [project, timeline, handleSetTimeline]);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-background text-foreground">
        <div className="flex flex-col items-center gap-4">
          <svg
            className="w-10 h-10 text-cyan animate-spin"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
            />
          </svg>
          <span className="text-sm text-gray-400">Loading project...</span>
        </div>
      </div>
    );
  }

  if (error || !project || !timeline) {
    return (
      <div className="flex items-center justify-center h-screen bg-background text-foreground">
        <div className="text-center max-w-md">
          <div className="text-red-400 text-5xl mb-4">⚠</div>
          <h2 className="text-xl font-semibold mb-2">Cannot Open Editor</h2>
          <p className="text-gray-400 text-sm mb-6">{error ?? "Unknown error."}</p>
          <a
            href="/ad-studio/projects"
            className="inline-block px-4 py-2 bg-cyan text-black text-sm font-semibold rounded"
          >
            Back to Projects
          </a>
        </div>
      </div>
    );
  }

  return (
    <>
      {scriptStatus && (
        <div className="fixed top-12 left-1/2 -translate-x-1/2 z-50 px-4 py-2 bg-cyan/90 text-black text-sm font-semibold rounded-full shadow-lg flex items-center gap-2">
          <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" className="opacity-25" />
            <path fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" className="opacity-75" />
          </svg>
          {scriptStatus}
        </div>
      )}
      <EditorLayout
        project={project}
        timeline={timeline}
        setTimeline={handleSetTimeline}
        currentTime={currentTime}
        setCurrentTime={setCurrentTime}
        isPlaying={isPlaying}
        setIsPlaying={setIsPlaying}
      />
    </>
  );
}

export default function EditorPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center h-screen bg-background text-foreground">
          <span className="text-gray-400 text-sm">Loading...</span>
        </div>
      }
    >
      <EditorInner />
    </Suspense>
  );
}
