import React from "react";
import {
  AbsoluteFill,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  spring,
} from "remotion";
import { evolvePath } from "@remotion/paths";

interface PathRevealProps {
  path: string;
  strokeColor?: string;
  strokeWidth?: number;
  fillColor?: string;
  fillDelay?: number;
  viewBox?: string;
  width?: number;
  height?: number;
  enterDelay?: number;
  drawDuration?: number;
  showGlow?: boolean;
}

export const PathReveal: React.FC<PathRevealProps> = ({
  path,
  strokeColor = "#00b4d8",
  strokeWidth = 3,
  fillColor = "none",
  fillDelay = 20,
  viewBox = "0 0 200 200",
  width = 400,
  height = 400,
  enterDelay = 0,
  drawDuration = 45,
  showGlow = false,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const adjustedFrame = Math.max(0, frame - enterDelay);

  // Draw progress using spring for organic feel
  const progress = spring({
    frame: adjustedFrame,
    fps,
    config: { damping: 20, stiffness: 60 },
    durationInFrames: drawDuration,
  });

  const evolution = evolvePath(progress, path);

  // Fill fade-in after stroke completes
  const fillOpacity =
    fillColor !== "none"
      ? interpolate(
          adjustedFrame,
          [drawDuration + fillDelay, drawDuration + fillDelay + 15],
          [0, 1],
          { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
        )
      : 0;

  const filterId = `path-glow-${enterDelay}`;

  return (
    <AbsoluteFill
      style={{
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <svg viewBox={viewBox} width={width} height={height}>
        {showGlow && (
          <defs>
            <filter id={filterId}>
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
        )}

        {/* Fill layer */}
        {fillColor !== "none" && (
          <path d={path} fill={fillColor} opacity={fillOpacity} />
        )}

        {/* Stroke layer */}
        <path
          d={path}
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={evolution.strokeDasharray}
          strokeDashoffset={evolution.strokeDashoffset}
          strokeLinecap="round"
          strokeLinejoin="round"
          filter={showGlow ? `url(#${filterId})` : undefined}
        />
      </svg>
    </AbsoluteFill>
  );
};
