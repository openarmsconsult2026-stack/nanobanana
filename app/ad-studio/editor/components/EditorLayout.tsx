"use client";

import { useEffect } from "react";
import type { AdProject } from "@/lib/adProjects";
import type { AdTimeline } from "@/lib/timeline";
import PreviewPane from "./PreviewPane";
import PlaybackControls from "./PlaybackControls";
import RenderButton from "./RenderButton";
import MiniTimeline from "./MiniTimeline";
import VoiceoverSection from "./VoiceoverSection";

interface EditorLayoutProps {
  project: AdProject;
  timeline: AdTimeline;
  setTimeline: (tl: AdTimeline | ((prev: AdTimeline) => AdTimeline)) => void;
  currentTime: number;
  setCurrentTime: (t: number) => void;
  isPlaying: boolean;
  setIsPlaying: (p: boolean) => void;
}

export default function EditorLayout({
  project,
  timeline,
  setTimeline,
  currentTime,
  setCurrentTime,
  isPlaying,
  setIsPlaying,
}: EditorLayoutProps) {
  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const inInput =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable;
      if (inInput) return;

      if (e.code === "Space") {
        e.preventDefault();
        setIsPlaying(!isPlaying);
      } else if (e.code === "ArrowLeft") {
        e.preventDefault();
        setCurrentTime(Math.max(0, currentTime - 1));
      } else if (e.code === "ArrowRight") {
        e.preventDefault();
        setCurrentTime(Math.min(timeline.totalDuration, currentTime + 1));
      } else if (e.code === "Home") {
        e.preventDefault();
        setCurrentTime(0);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isPlaying, currentTime, timeline.totalDuration, setIsPlaying, setCurrentTime]);

  return (
    <div className="flex flex-col h-screen bg-background text-foreground overflow-y-auto">
      {/* Top bar */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-surface shrink-0">
        <div className="flex items-center gap-3">
          <a href="/ad-studio/projects" className="text-gray-400 hover:text-foreground text-sm">
            ← Projects
          </a>
          <span className="text-gray-600">/</span>
          <span className="text-sm font-medium truncate max-w-xs">
            {project.brief.businessName}
          </span>
        </div>
        <RenderButton timeline={timeline} projectId={project.id} />
      </div>

      {/* Preview - centered with max-width */}
      <div className="flex justify-center px-4 py-4">
        <div style={{ maxWidth: 800, width: "100%" }}>
          <div style={{ aspectRatio: "16/9" }}>
            <PreviewPane
              timeline={timeline}
              currentTime={currentTime}
              isPlaying={isPlaying}
              setCurrentTime={setCurrentTime}
              setIsPlaying={setIsPlaying}
            />
          </div>
          <div className="mt-2">
            <PlaybackControls
              currentTime={currentTime}
              setCurrentTime={setCurrentTime}
              totalDuration={timeline.totalDuration}
              isPlaying={isPlaying}
              setIsPlaying={setIsPlaying}
            />
          </div>
        </div>
      </div>

      {/* Mini Timeline */}
      <div className="px-4 pb-4">
        <MiniTimeline
          timeline={timeline}
          setTimeline={setTimeline}
          currentTime={currentTime}
          setCurrentTime={setCurrentTime}
        />
      </div>

      {/* Voiceover Section */}
      <div className="px-4 pb-8">
        <VoiceoverSection
          timeline={timeline}
          setTimeline={setTimeline}
          project={project}
        />
      </div>
    </div>
  );
}
