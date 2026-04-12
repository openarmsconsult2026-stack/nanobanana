import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";

interface FilmGrainProps {
  intensity?: number;
  speed?: number;
  variant?: "fine" | "coarse" | "vhs";
  blendMode?: string;
}

export const FilmGrain: React.FC<FilmGrainProps> = ({
  intensity = 0.4,
  speed = 1,
  variant = "fine",
  blendMode = "overlay",
}) => {
  const frame = useCurrentFrame();

  // Deterministic seed from frame
  const seed = Math.floor(frame / speed) % 1000;

  // Variant-specific frequency
  const baseFrequency =
    variant === "fine" ? 0.65 : variant === "coarse" ? 0.35 : 0.15;
  const numOctaves = variant === "vhs" ? 1 : 3;

  const filterId = `grain-${seed}-${variant}`;

  return (
    <AbsoluteFill
      style={{
        pointerEvents: "none",
        mixBlendMode: blendMode as React.CSSProperties["mixBlendMode"],
        opacity: intensity,
      }}
    >
      <svg width="100%" height="100%" style={{ display: "block" }}>
        <defs>
          <filter id={filterId}>
            <feTurbulence
              type="fractalNoise"
              baseFrequency={baseFrequency}
              numOctaves={numOctaves}
              seed={seed}
              stitchTiles="stitch"
            />
          </filter>
        </defs>
        <rect width="100%" height="100%" filter={`url(#${filterId})`} />
      </svg>

      {/* VHS scanlines */}
      {variant === "vhs" && (
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background:
              "repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.15) 2px, rgba(0,0,0,0.15) 4px)",
            pointerEvents: "none",
          }}
        />
      )}
    </AbsoluteFill>
  );
};
