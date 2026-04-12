import React from "react";
import {
  AbsoluteFill,
  Audio,
  Sequence,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  spring,
} from "remotion";
import {
  resolveUrl,
  KenBurnsImage,
  ChunkedCaptionOverlay,
  type GlobalCaption,
} from "./components/shared";
import { Transition } from "./components/Transition";

// ── Type Definitions ──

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
  color?: string;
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

interface ShortsTextOverlay {
  text: string;
  variant: "heading" | "stat-callout" | "fade";
  position?: "center" | "top" | "bottom";
  animationStyle?: "spring-in" | "slide-up" | "fade";
  startTime: number;
  duration: number;
}

interface ShortsTimeline {
  version: number;
  totalDuration: number;
  framesPerSecond: number;
  tracks: TimelineTrack[];
  voiceoverScripts: VoiceoverScript[];
  backgroundMusicUrl?: string;
  backgroundMusicVolume?: number;
  hookText?: string;
  ctaText?: string;
  textOverlays?: ShortsTextOverlay[];
}

interface ShortsCompositionProps {
  timeline: ShortsTimeline | null;
}

// ── Hook Text (huge spring-in, top 20%) ──

const HookText: React.FC<{ text: string; durationFrames: number }> = ({
  text,
  durationFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const scaleProgress = spring({
    frame,
    fps,
    config: { damping: 18, stiffness: 140, mass: 0.8 },
    durationInFrames: 18,
  });

  const scale = interpolate(scaleProgress, [0, 1], [0.7, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const opacity = interpolate(frame, [0, 8], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Fade out last 8 frames
  const fadeOut = interpolate(
    frame,
    [durationFrames - 8, durationFrames],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const finalOpacity = opacity * fadeOut;

  return (
    <AbsoluteFill
      style={{
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "center",
        paddingTop: 160,
        paddingLeft: 48,
        paddingRight: 48,
        opacity: finalOpacity,
        pointerEvents: "none",
      }}
    >
      {/* Dark scrim behind hook text for readability */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 480,
          background:
            "linear-gradient(to bottom, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0) 100%)",
        }}
      />
      <div
        style={{
          position: "relative",
          zIndex: 1,
          textAlign: "center",
          transform: `scale(${scale})`,
          transformOrigin: "center top",
        }}
      >
        <div
          style={{
            fontSize: 72,
            fontWeight: 900,
            color: "#FFFFFF",
            fontFamily: "Montserrat, sans-serif",
            lineHeight: 1.1,
            letterSpacing: -1,
            textShadow: "0 4px 24px rgba(0,0,0,0.8), 0 2px 8px rgba(0,0,0,0.9)",
          }}
        >
          {text}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ── Body Text Overlay (stat-callout / key-point) ──

const BodyOverlay: React.FC<{
  text: string;
  variant: "heading" | "stat-callout" | "fade";
  animationStyle?: "spring-in" | "slide-up" | "fade";
  durationFrames: number;
}> = ({ text, variant, animationStyle = "slide-up", durationFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const isStatCallout = variant === "stat-callout";

  const slideProgress = spring({
    frame,
    fps,
    config: { damping: 20, stiffness: 160, mass: 0.7 },
    durationInFrames: 14,
  });

  const translateY = interpolate(slideProgress, [0, 1], [60, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const opacity = interpolate(frame, [0, 10], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const fadeOut = interpolate(
    frame,
    [durationFrames - 8, durationFrames],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const finalOpacity = opacity * fadeOut;

  return (
    <AbsoluteFill
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        paddingLeft: 48,
        paddingRight: 48,
        opacity: finalOpacity,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          transform: `translateY(${translateY}px)`,
          backgroundColor: isStatCallout ? "rgba(0, 180, 216, 0.92)" : "rgba(0,0,0,0.75)",
          borderRadius: 20,
          paddingTop: isStatCallout ? 32 : 24,
          paddingBottom: isStatCallout ? 32 : 24,
          paddingLeft: isStatCallout ? 48 : 36,
          paddingRight: isStatCallout ? 48 : 36,
          backdropFilter: "blur(8px)",
          borderWidth: isStatCallout ? 0 : 2,
          borderStyle: "solid",
          borderColor: "rgba(255,255,255,0.15)",
          maxWidth: 900,
          textAlign: "center",
        }}
      >
        <div
          style={{
            fontSize: isStatCallout ? 64 : 52,
            fontWeight: 900,
            color: "#FFFFFF",
            fontFamily: "Montserrat, sans-serif",
            lineHeight: 1.1,
            letterSpacing: isStatCallout ? -2 : -0.5,
            textShadow: isStatCallout
              ? "none"
              : "0 2px 12px rgba(0,0,0,0.8)",
          }}
        >
          {text}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ── CTA Overlay (bottom of screen, fades in) ──

const CTAOverlay: React.FC<{ text: string; durationFrames: number }> = ({
  text,
  durationFrames,
}) => {
  const frame = useCurrentFrame();

  const opacity = interpolate(frame, [0, 12], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const translateY = interpolate(frame, [0, 12], [30, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
        paddingBottom: 280,
        paddingLeft: 48,
        paddingRight: 48,
        opacity,
        pointerEvents: "none",
      }}
    >
      {/* Gradient scrim at bottom */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: 400,
          background:
            "linear-gradient(to top, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0) 100%)",
        }}
      />
      <div
        style={{
          position: "relative",
          zIndex: 1,
          transform: `translateY(${translateY}px)`,
          backgroundColor: "rgba(0, 180, 216, 0.95)",
          borderRadius: 56,
          paddingTop: 24,
          paddingBottom: 24,
          paddingLeft: 52,
          paddingRight: 52,
        }}
      >
        <div
          style={{
            fontSize: 44,
            fontWeight: 800,
            color: "#FFFFFF",
            fontFamily: "Montserrat, sans-serif",
            letterSpacing: 0.5,
            textAlign: "center",
          }}
        >
          {text}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ── Captions (bottom 20%, large text for muted viewers) ──

const ShortsCaptionOverlay: React.FC<{
  chunks: { words: GlobalCaption[]; chunkStart: number; chunkEnd: number }[];
}> = ({ chunks }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentTime = frame / fps;

  const activeChunkIndex = chunks.findIndex(
    (c) => currentTime >= c.chunkStart && currentTime <= c.chunkEnd
  );

  if (activeChunkIndex === -1) return null;

  const activeChunk = chunks[activeChunkIndex];
  const chunkStartFrame = activeChunk.chunkStart * fps;
  const chunkEndFrame = activeChunk.chunkEnd * fps;
  const localFrame = frame - chunkStartFrame;

  const chunkTotalFrames = chunkEndFrame - chunkStartFrame;
  const opacity = interpolate(localFrame, [0, 6, chunkTotalFrames - 6, chunkTotalFrames], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const chunkText = activeChunk.words.map((w) => w.text).join(" ");

  return (
    <AbsoluteFill
      style={{
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
        paddingBottom: 120,
        paddingLeft: 40,
        paddingRight: 40,
        opacity,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          backgroundColor: "rgba(0,0,0,0.82)",
          borderRadius: 14,
          paddingTop: 18,
          paddingBottom: 18,
          paddingLeft: 32,
          paddingRight: 32,
          maxWidth: 900,
          textAlign: "center",
        }}
      >
        <div
          style={{
            fontSize: 48,
            fontWeight: 700,
            color: "#FFFFFF",
            fontFamily: "Inter, sans-serif",
            lineHeight: 1.3,
            letterSpacing: 0.2,
          }}
        >
          {chunkText}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ── Main Composition ──

export const ShortsComposition: React.FC<ShortsCompositionProps> = ({
  timeline,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (!timeline) {
    return (
      <AbsoluteFill
        style={{
          backgroundColor: "#0F1729",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div style={{ color: "white", fontSize: 56, fontWeight: 700, fontFamily: "Montserrat, sans-serif", textAlign: "center", padding: 60 }}>
          No timeline data
        </div>
      </AbsoluteFill>
    );
  }

  const totalFrames = Math.round(timeline.totalDuration * fps);
  const videoTrack = timeline.tracks.find((t) => t.type === "video");
  const audioVoTrack = timeline.tracks.find((t) => t.type === "audio-vo");

  // ── Video Clips with KenBurns ──
  const renderVideoClips = () => {
    if (!videoTrack || videoTrack.clips.length === 0) {
      return <AbsoluteFill style={{ backgroundColor: "#0F1729" }} />;
    }

    return (
      <>
        {videoTrack.clips.map((clip) => {
          const startFrame = Math.round(clip.startTime * fps);
          const durationFrames = Math.round((clip.endTime - clip.startTime) * fps);

          return (
            <Sequence
              key={clip.id}
              from={startFrame}
              durationInFrames={durationFrames}
            >
              <AbsoluteFill style={{ backgroundColor: clip.color || "#0F1729" }}>
                {clip.imageUrl ? (
                  <KenBurnsImage
                    src={resolveUrl(clip.imageUrl)!}
                    duration={clip.endTime - clip.startTime}
                    scale={1.06}
                  />
                ) : (
                  <AbsoluteFill
                    style={{
                      backgroundColor: clip.color || "#0F1729",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <div style={{ color: "#666", fontSize: 36, fontWeight: 700, fontFamily: "Montserrat, sans-serif" }}>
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

  // ── Fast Transitions between clips (10 frames) ──
  const renderTransitions = () => {
    if (!videoTrack || videoTrack.clips.length < 2) return null;
    return (
      <>
        {videoTrack.clips.slice(1).map((clip, idx) => {
          const TRANS_FRAMES = 10;
          const transStart = Math.round(clip.startTime * fps) - Math.floor(TRANS_FRAMES / 2);
          if (transStart < 0) return null;
          return (
            <Sequence
              key={`trans-${idx}`}
              from={transStart}
              durationInFrames={TRANS_FRAMES}
            >
              <Transition type="crossfade" durationFrames={TRANS_FRAMES} />
            </Sequence>
          );
        })}
      </>
    );
  };

  // ── Text Overlays (hook, body points, cta) ──
  const renderTextOverlays = () => {
    if (!timeline.textOverlays || timeline.textOverlays.length === 0) return null;

    return (
      <>
        {timeline.textOverlays.map((overlay, idx) => {
          const startFrame = Math.round(overlay.startTime * fps);
          const durationFrames = Math.round(overlay.duration * fps);

          // Detect hook (first overlay at t=0 with large heading)
          const isHook = idx === 0 && overlay.startTime < 1;
          // Detect CTA (last overlay near end)
          const isCTA =
            idx === timeline.textOverlays!.length - 1 &&
            overlay.startTime >= timeline.totalDuration - 4;

          if (isHook) {
            return (
              <Sequence key={`overlay-${idx}`} from={startFrame} durationInFrames={durationFrames}>
                <HookText text={overlay.text} durationFrames={durationFrames} />
              </Sequence>
            );
          }

          if (isCTA) {
            return (
              <Sequence key={`overlay-${idx}`} from={startFrame} durationInFrames={durationFrames}>
                <CTAOverlay text={overlay.text} durationFrames={durationFrames} />
              </Sequence>
            );
          }

          return (
            <Sequence key={`overlay-${idx}`} from={startFrame} durationInFrames={durationFrames}>
              <BodyOverlay
                text={overlay.text}
                variant={overlay.variant as "heading" | "stat-callout" | "fade"}
                animationStyle={overlay.animationStyle as "spring-in" | "slide-up" | "fade"}
                durationFrames={durationFrames}
              />
            </Sequence>
          );
        })}
      </>
    );
  };

  // ── Voiceovers ──
  const renderVoiceovers = () => {
    return (
      <>
        {timeline.voiceoverScripts.map((script, idx) => {
          if (!script.audioUrl) return null;
          const voiceClip = videoTrack?.clips.find((c) => c.sceneIndex === script.sceneIndex);
          const startTime = voiceClip?.startTime ?? 0;
          const startFrame = Math.round(startTime * fps);
          const durationFrames = Math.round((script.durationSeconds ?? 5) * fps);

          return (
            <Sequence
              key={`vo-${idx}`}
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

  // ── Captions (large, bottom area, 4 words at a time) ──
  const renderCaptions = () => {
    const globalCaptions: GlobalCaption[] = [];

    timeline.voiceoverScripts.forEach((script) => {
      if (!script.captions || script.captions.length === 0) return;
      const voiceClip = videoTrack?.clips.find((c) => c.sceneIndex === script.sceneIndex);
      const sceneStart = voiceClip?.startTime ?? 0;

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

    // Chunk 4 words at a time — optimal for Shorts vertical format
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

    return <ShortsCaptionOverlay chunks={chunks} />;
  };

  // ── Background Music ──
  const renderBackgroundMusic = () => {
    if (!timeline.backgroundMusicUrl) return null;
    return (
      <Audio
        src={resolveUrl(timeline.backgroundMusicUrl)!}
        volume={timeline.backgroundMusicVolume ?? 0.1}
      />
    );
  };

  // ── Render ──
  return (
    <AbsoluteFill style={{ backgroundColor: "#0F1729" }}>
      {/* Base layer: vertical video clips */}
      {renderVideoClips()}
      {/* Fast crossfade transitions */}
      {renderTransitions()}
      {/* Text overlays: hook, body points, CTA */}
      {renderTextOverlays()}
      {/* Large captions for muted viewers */}
      {renderCaptions()}
      {/* Audio: voiceover + optional background music */}
      {renderVoiceovers()}
      {renderBackgroundMusic()}
    </AbsoluteFill>
  );
};
