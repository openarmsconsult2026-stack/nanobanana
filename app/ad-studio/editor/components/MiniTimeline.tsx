"use client";

import { useState } from "react";
import type { AdTimeline } from "@/lib/timeline";

interface MiniTimelineProps {
  timeline: AdTimeline;
  setTimeline: (tl: AdTimeline | ((prev: AdTimeline) => AdTimeline)) => void;
  currentTime: number;
  setCurrentTime: (t: number) => void;
}

export default function MiniTimeline({
  timeline,
  setTimeline,
  currentTime,
  setCurrentTime,
}: MiniTimelineProps) {
  const [uploadingMusic, setUploadingMusic] = useState(false);
  const videoClips = timeline.tracks.find((t) => t.type === "video")?.clips ?? [];

  const handleMusicUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.currentTarget.files?.[0];
    if (!file) return;

    setUploadingMusic(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload-music", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) throw new Error("Upload failed");
      const data = await res.json();

      setTimeline((prev) => ({
        ...prev,
        backgroundMusicUrl: data.url,
        lastModified: new Date().toISOString(),
      }));
    } catch (err) {
      console.error("Music upload error:", err);
    } finally {
      setUploadingMusic(false);
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = (e.clientX - rect.left) / rect.width;
    setCurrentTime(pct * timeline.totalDuration);
  };

  return (
    <div className="border border-border rounded-lg overflow-hidden bg-surface">
      <div className="px-3 py-1.5 flex items-center justify-between text-xs font-semibold text-gray-400 border-b border-border">
        <span>Scenes</span>
        <label className="flex items-center gap-1.5 cursor-pointer hover:text-gray-300">
          <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 3v10H2V5h10M12 13H2v6h10v-6zm0-7h8v4h-8V6zm0 8h8v4h-8v-4z" />
          </svg>
          <span>{timeline.backgroundMusicUrl ? "✓ Music" : "+ Music"}</span>
          <input
            type="file"
            accept="audio/*"
            onChange={handleMusicUpload}
            disabled={uploadingMusic}
            className="hidden"
          />
        </label>
      </div>
      <div
        className="relative flex h-16 cursor-pointer bg-gray-900"
        onClick={handleSeek}
      >
        {/* Clips */}
        {videoClips.length > 0 ? (
          videoClips.map((clip) => {
            const widthPct =
              ((clip.endTime - clip.startTime) / timeline.totalDuration) * 100;
            const isActive =
              currentTime >= clip.startTime && currentTime < clip.endTime;

            return (
              <div
                key={clip.id}
                className={`relative overflow-hidden border-r border-border/50 transition-all ${
                  isActive ? "ring-2 ring-cyan-500 ring-inset" : ""
                }`}
                style={{ width: `${widthPct}%` }}
              >
                {clip.imageUrl || clip.thumbnailUrl ? (
                  <img
                    src={clip.imageUrl || clip.thumbnailUrl}
                    alt={clip.label || "Scene thumbnail"}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gray-800 flex items-center justify-center text-gray-500 text-xs font-semibold">
                    Scene {(clip.sceneIndex ?? 0) + 1}
                  </div>
                )}
                <div
                  className="absolute bottom-0 left-0 right-0 bg-black/60 text-white px-1 py-0.5 text-xs font-medium truncate"
                  style={{ fontSize: "9px" }}
                >
                  {clip.label || `Clip ${clip.id.slice(0, 8)}`}
                </div>
              </div>
            );
          })
        ) : (
          <div className="w-full h-full bg-gray-800 flex items-center justify-center text-gray-500 text-sm">
            No video clips
          </div>
        )}

        {/* Playhead */}
        {timeline.totalDuration > 0 && (
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-10 pointer-events-none"
            style={{
              left: `${(currentTime / timeline.totalDuration) * 100}%`,
            }}
          />
        )}
      </div>
    </div>
  );
}
