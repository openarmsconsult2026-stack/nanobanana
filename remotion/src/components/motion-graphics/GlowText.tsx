/** @deprecated Use new Infographics Show style components instead. Will be removed in v9. */

import React from "react";
import {
  AbsoluteFill,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  spring,
} from "remotion";

interface GlowTextProps {
  text: string;
  fontSize?: number;
  fontWeight?: number;
  glowColor?: string;
  textColor?: string;
  enterDelay?: number;
  pulseSpeed?: number;
  glowIntensity?: number;
  variant?: "neon" | "soft" | "electric";
}

export const GlowText: React.FC<GlowTextProps> = ({
  text,
  fontSize = 64,
  fontWeight = 700,
  glowColor = "#FFD700",
  textColor = "white",
  enterDelay = 0,
  pulseSpeed = 40,
  glowIntensity = 1.0,
  variant = "neon",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const adjustedFrame = Math.max(0, frame - enterDelay);

  // Spring entrance
  const entrance = spring({
    frame: adjustedFrame,
    fps,
    config: { damping: 14, stiffness: 100 },
  });

  const scale = interpolate(entrance, [0, 1], [0.8, 1]);
  const opacity = interpolate(entrance, [0, 1], [0, 1]);

  // Continuous glow pulse
  const pulseCycle = (adjustedFrame % pulseSpeed) / pulseSpeed;
  const basePulse = interpolate(
    pulseCycle,
    [0, 0.5, 1],
    [0.4, 1.0, 0.4],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  // Variant-specific intensity
  let pulse = basePulse * glowIntensity;
  if (variant === "electric") {
    const flicker = Math.sin(adjustedFrame * 0.3) * 0.15 + Math.sin(adjustedFrame * 0.7) * 0.1;
    pulse = (basePulse + flicker) * glowIntensity;
  }

  // Build text-shadow layers
  let textShadow = "";
  if (variant === "neon") {
    textShadow = [
      `0 0 ${10 * pulse}px ${glowColor}`,
      `0 0 ${20 * pulse}px ${glowColor}`,
      `0 0 ${40 * pulse}px ${glowColor}`,
      `0 0 ${80 * pulse}px ${glowColor}`,
    ].join(", ");
  } else if (variant === "soft") {
    textShadow = [
      `0 0 ${20 * pulse}px ${glowColor}80`,
      `0 0 ${40 * pulse}px ${glowColor}60`,
      `0 0 ${80 * pulse}px ${glowColor}30`,
    ].join(", ");
  } else if (variant === "electric") {
    textShadow = [
      `0 0 ${8 * pulse}px ${glowColor}`,
      `0 0 ${16 * pulse}px ${glowColor}`,
      `0 0 ${32 * pulse}px ${glowColor}cc`,
      `0 0 ${64 * pulse}px ${glowColor}80`,
    ].join(", ");
  }

  return (
    <AbsoluteFill
      style={{
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <div
        style={{
          transform: `scale(${scale})`,
          opacity,
          fontSize,
          fontWeight,
          color: textColor,
          textShadow,
          textAlign: "center",
          maxWidth: "90%",
          lineHeight: 1.2,
        }}
      >
        {text}
      </div>
    </AbsoluteFill>
  );
};
