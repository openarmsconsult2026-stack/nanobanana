import React from "react";
import {
  AbsoluteFill,
  Img,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  staticFile,
} from "remotion";
import { COLORS, FONTS, TEXT_SIZES } from "./style-constants";

/** Convert relative URLs (like /generated/...) to staticFile() URLs for Remotion */
export function resolveUrl(url: string | undefined): string | undefined {
  if (!url) return url;
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  const cleaned = url.startsWith("/") ? url.slice(1) : url;
  return staticFile(cleaned);
}

/** Ken Burns effect — slow zoom + pan using interpolate */
export const KenBurnsImage: React.FC<{
  src: string;
  duration: number;
  scale?: number;
}> = ({ src, duration, scale = 1.08 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const totalFrames = duration * fps;

  const currentScale = interpolate(
    frame,
    [0, totalFrames],
    [1.0, scale],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const panX = interpolate(
    frame,
    [0, totalFrames],
    [0, 20],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const panY = interpolate(
    frame,
    [0, totalFrames],
    [0, 15],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <Img
        src={src}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          transform: `scale(${currentScale}) translate(${panX}px, ${panY}px)`,
          transformOrigin: "center center",
        }}
      />
    </AbsoluteFill>
  );
};

/** Global caption with absolute timing */
export interface GlobalCaption {
  id: string;
  text: string;
  globalStart: number;
  globalEnd: number;
}

/**
 * Phrase-based caption overlay — shows 4-6 words at a time in a clean pill design.
 * Positioned at the TOP of the screen. The currently spoken word is highlighted in gold.
 * Viewers can pause and screenshot.
 */
export const ChunkedCaptionOverlay: React.FC<{
  chunks: { words: GlobalCaption[]; chunkStart: number; chunkEnd: number }[];
}> = ({ chunks }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentTime = frame / fps;

  // Find the active chunk (phrase group)
  const activeChunkIndex = chunks.findIndex(
    (c) => currentTime >= c.chunkStart && currentTime <= c.chunkEnd
  );

  if (activeChunkIndex === -1) return null;

  const activeChunk = chunks[activeChunkIndex];

  // Chunk entrance: slide down from above + fade in over first 6 frames
  const chunkStartFrame = activeChunk.chunkStart * fps;
  const chunkEndFrame = activeChunk.chunkEnd * fps;
  const localFrame = frame - chunkStartFrame;

  const slideY = interpolate(localFrame, [0, 6], [-15, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const chunkOpacity = interpolate(localFrame, [0, 4], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  // Fade out last 5 frames
  const fadeOut = interpolate(
    frame,
    [chunkEndFrame - 5, chunkEndFrame],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const finalOpacity = Math.min(chunkOpacity, fadeOut);

  return (
    <AbsoluteFill
      style={{
        top: 0,
        bottom: "auto",
        left: 0,
        right: 0,
        height: "auto",
        display: "flex",
        justifyContent: "center",
        paddingTop: 60,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          display: "inline-flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: 10,
          maxWidth: "75%",
          padding: "12px 24px",
          borderRadius: 12,
          backgroundColor: "rgba(15, 23, 47, 0.88)",
          border: "1px solid rgba(255, 215, 0, 0.15)",
          opacity: finalOpacity,
          transform: `translateY(${slideY}px)`,
        }}
      >
        {activeChunk.words.map((word) => {
          const isActive =
            currentTime >= word.globalStart && currentTime <= word.globalEnd;
          const isPast = currentTime > word.globalEnd;

          return (
            <span
              key={word.id}
              style={{
                fontSize: TEXT_SIZES.caption,
                fontWeight: 600,
                fontFamily: FONTS.body,
                lineHeight: 1.3,
                color: isActive
                  ? COLORS.accent
                  : isPast
                  ? COLORS.textLight
                  : COLORS.textMuted,
                display: "inline-block",
              }}
            >
              {word.text}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
