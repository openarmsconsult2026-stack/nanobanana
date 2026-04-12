import React from "react";
import {
  AbsoluteFill,
  OffthreadVideo,
  Audio,
  Sequence,
  useVideoConfig,
} from "remotion";
import {
  resolveUrl,
  KenBurnsImage,
  ChunkedCaptionOverlay,
  type GlobalCaption,
} from "./components/shared";

// Type definitions
interface TimelineClip {
  id: string;
  sceneIndex: number;
  trackId: string;
  startTime: number;
  endTime: number;
  trimIn: number;
  trimOut: number;
  label: string;
  imageUrl?: string;
  videoUrl?: string;
  audioUrl?: string;
  thumbnailUrl?: string;
  color?: string;
  sceneType?: "people" | "environment" | "action" | "cta";
}

interface TimelineTrack {
  id: string;
  type: string;
  label: string;
  clips: TimelineClip[];
  muted?: boolean;
  volume?: number;
}

interface CaptionEntry {
  id: string;
  text: string;
  startTime: number;
  endTime: number;
}

interface VoiceoverScript {
  sceneIndex: number;
  text: string;
  audioUrl?: string;
  durationSeconds?: number;
  captions?: CaptionEntry[];
}

interface AdTimeline {
  version: number;
  totalDuration: number;
  framesPerSecond: number;
  tracks: TimelineTrack[];
  voiceoverScripts: VoiceoverScript[];
  backgroundMusicUrl?: string;
  backgroundMusicVolume?: number;
}

interface AdCompositionProps {
  timeline: AdTimeline | null;
}

// Main composition component
export const AdComposition: React.FC<AdCompositionProps> = ({ timeline }) => {
  const { fps } = useVideoConfig();

  // Fallback: show message if no timeline
  if (!timeline) {
    return (
      <AbsoluteFill
        style={{
          backgroundColor: "#111827",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div style={{ color: "white", fontSize: 48, fontWeight: 700 }}>
          No timeline data
        </div>
      </AbsoluteFill>
    );
  }

  // Find tracks by type
  const videoTrack = timeline.tracks.find((t) => t.type === "video");
  const audioVoTrack = timeline.tracks.find((t) => t.type === "audio-vo");
  const audioMusicTrack = timeline.tracks.find((t) => t.type === "audio-music");

  // Render video clips
  const renderVideoClips = () => {
    if (!videoTrack || videoTrack.clips.length === 0) {
      return (
        <AbsoluteFill
          style={{
            backgroundColor: "#111827",
          }}
        />
      );
    }

    return (
      <>
        {videoTrack.clips.map((clip) => {
          const startFrame = Math.round(clip.startTime * fps);
          const durationFrames = Math.round(
            (clip.endTime - clip.startTime) * fps
          );
          const trimInFrames = Math.round(clip.trimIn * fps);

          return (
            <Sequence
              key={clip.id}
              from={startFrame}
              durationInFrames={durationFrames}
            >
              <AbsoluteFill
                style={{
                  backgroundColor: clip.color || "#111827",
                }}
              >
                {clip.videoUrl && clip.sceneType !== "people" ? (
                  <OffthreadVideo
                    src={resolveUrl(clip.videoUrl)!}
                    startFrom={trimInFrames}
                    muted
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                    }}
                  />
                ) : clip.imageUrl ? (
                  <KenBurnsImage
                    src={resolveUrl(clip.imageUrl)!}
                    duration={clip.endTime - clip.startTime}
                    scale={1.08}
                  />
                ) : (
                  <AbsoluteFill
                    style={{
                      backgroundColor: clip.color || "#111827",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <div style={{ color: "#666", fontSize: 24, fontWeight: 700 }}>
                      Scene {clip.sceneIndex + 1}
                    </div>
                  </AbsoluteFill>
                )}
              </AbsoluteFill>
            </Sequence>
          );
        })}
      </>
    );
  };

  // Render voiceover audio
  const renderVoiceovers = () => {
    return (
      <>
        {timeline.voiceoverScripts.map((script, idx) => {
          if (!script.audioUrl) {
            return null;
          }

          // Find start time from matching video clip for this scene
          const videoTrackClips = videoTrack?.clips ?? [];
          const matchingClip = videoTrackClips.find(c => c.sceneIndex === script.sceneIndex);
          const scriptStartTime = matchingClip?.startTime ?? (script.sceneIndex * 4);
          const startFrame = Math.round(scriptStartTime * fps);
          const durationFrames = Math.round(
            (script.durationSeconds ?? 5) * fps
          );

          return (
            <Sequence
              key={`voiceover-${idx}`}
              from={startFrame}
              durationInFrames={durationFrames}
            >
              <Audio
                src={resolveUrl(script.audioUrl)!}
                volume={audioVoTrack?.volume ?? 1}
                muted={audioVoTrack?.muted ?? false}
              />
            </Sequence>
          );
        })}
      </>
    );
  };

  // Render captions — offset local timestamps by scene start, group into 4-word chunks
  const renderCaptions = () => {
    const globalCaptions: GlobalCaption[] = [];

    timeline.voiceoverScripts.forEach((script) => {
      if (!script.captions || script.captions.length === 0) return;
      const matchingClip = videoTrack?.clips.find(c => c.sceneIndex === script.sceneIndex);
      const sceneStart = matchingClip?.startTime ?? 0;

      script.captions.forEach((cap) => {
        globalCaptions.push({
          id: cap.id,
          text: cap.text,
          globalStart: sceneStart + cap.startTime,
          globalEnd: sceneStart + cap.endTime,
        });
      });
    });

    if (globalCaptions.length === 0) return null;

    // Group into ~4-word chunks
    const CHUNK_SIZE = 4;
    const chunks: { words: GlobalCaption[]; chunkStart: number; chunkEnd: number }[] = [];
    for (let i = 0; i < globalCaptions.length; i += CHUNK_SIZE) {
      const words = globalCaptions.slice(i, i + CHUNK_SIZE);
      chunks.push({
        words,
        chunkStart: words[0].globalStart,
        chunkEnd: words[words.length - 1].globalEnd,
      });
    }

    return <ChunkedCaptionOverlay chunks={chunks} />;
  };

  // Render background music
  const renderBackgroundMusic = () => {
    if (!timeline.backgroundMusicUrl) {
      return null;
    }

    return (
      <Audio
        src={resolveUrl(timeline.backgroundMusicUrl)!}
        volume={timeline.backgroundMusicVolume ?? 0.3}
      />
    );
  };

  return (
    <AbsoluteFill>
      {renderVideoClips()}
      {renderCaptions()}
      {renderVoiceovers()}
      {renderBackgroundMusic()}
    </AbsoluteFill>
  );
};
