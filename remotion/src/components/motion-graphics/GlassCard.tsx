/** @deprecated Use new Infographics Show style components instead. Will be removed in v9. */

import React from "react";
import {
  AbsoluteFill,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  spring,
} from "remotion";

interface GlassCardProps {
  children: React.ReactNode;
  width?: number;
  height?: number;
  borderRadius?: number;
  blurAmount?: number;
  bgOpacity?: number;
  accentColor?: string;
  enterDelay?: number;
  animation?: "slide-up" | "scale" | "fade";
  showGlow?: boolean;
  borderWidth?: number;
}

export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  width = 500,
  height = 350,
  borderRadius = 24,
  blurAmount = 16,
  bgOpacity = 0.15,
  accentColor = "#FFD700",
  enterDelay = 0,
  animation = "slide-up",
  showGlow = true,
  borderWidth = 1,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const adjustedFrame = Math.max(0, frame - enterDelay);

  const entrance = spring({
    frame: adjustedFrame,
    fps,
    config: { damping: 14, stiffness: 90 },
  });

  // Animated blur
  const blur = interpolate(entrance, [0, 1], [0, blurAmount]);
  const bg = interpolate(entrance, [0, 1], [0, bgOpacity]);
  const cardOpacity = interpolate(entrance, [0, 1], [0, 1]);

  // Animation-specific transform
  let transform = "";
  if (animation === "slide-up") {
    const y = interpolate(entrance, [0, 1], [80, 0]);
    transform = `translateY(${y}px)`;
  } else if (animation === "scale") {
    const scale = interpolate(entrance, [0, 1], [0.85, 1]);
    transform = `scale(${scale})`;
  }

  return (
    <AbsoluteFill
      style={{
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      {/* Glow behind card */}
      {showGlow && (
        <div
          style={{
            position: "absolute",
            width: width * 0.8,
            height: height * 0.8,
            borderRadius: "50%",
            background: `radial-gradient(circle, ${accentColor}33 0%, transparent 70%)`,
            filter: "blur(60px)",
            opacity: cardOpacity,
          }}
        />
      )}

      {/* Glass card */}
      <div
        style={{
          width,
          height,
          borderRadius,
          background: `rgba(255, 255, 255, ${bg})`,
          backdropFilter: `blur(${blur}px)`,
          WebkitBackdropFilter: `blur(${blur}px)`,
          border: `${borderWidth}px solid rgba(255, 255, 255, 0.2)`,
          boxShadow: "0 8px 32px rgba(0, 0, 0, 0.15)",
          transform,
          opacity: cardOpacity,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center",
          overflow: "hidden",
        }}
      >
        {children}
      </div>
    </AbsoluteFill>
  );
};
