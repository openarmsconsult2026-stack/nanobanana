import React from "react";
import {
  AbsoluteFill,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
} from "remotion";

interface SceneTransitionProps {
  type: "crossfade" | "zoom-blur" | "swipe-left" | "swipe-right" | "iris" | "glitch";
  durationFrames?: number;
  color?: string;
  enterDelay?: number;
}

export const SceneTransition: React.FC<SceneTransitionProps> = ({
  type,
  durationFrames = 20,
  color = "black",
  enterDelay = 0,
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const adjustedFrame = Math.max(0, frame - enterDelay);
  const dur = durationFrames;
  const half = dur / 2;

  if (type === "crossfade") {
    const opacity = interpolate(
      adjustedFrame,
      [0, half, dur],
      [0, 0.8, 0],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
    );

    return (
      <AbsoluteFill
        style={{
          backgroundColor: color,
          opacity,
          pointerEvents: "none",
        }}
      />
    );
  }

  if (type === "zoom-blur") {
    const scale = interpolate(
      adjustedFrame,
      [0, half, dur],
      [1, 1.5, 1.5],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
    );
    const blur = interpolate(
      adjustedFrame,
      [0, half, dur],
      [0, 20, 0],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
    );
    const opacity = interpolate(
      adjustedFrame,
      [0, half, dur],
      [0, 0.8, 0],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
    );

    return (
      <AbsoluteFill
        style={{
          backgroundColor: color,
          opacity,
          transform: `scale(${scale})`,
          filter: `blur(${blur}px)`,
          pointerEvents: "none",
        }}
      />
    );
  }

  if (type === "swipe-left" || type === "swipe-right") {
    const direction = type === "swipe-left" ? -1 : 1;
    const x = interpolate(
      adjustedFrame,
      [0, half, dur],
      [direction * width, 0, -direction * width],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
    );

    return (
      <AbsoluteFill
        style={{
          backgroundColor: color,
          transform: `translateX(${x}px)`,
          pointerEvents: "none",
        }}
      />
    );
  }

  if (type === "iris") {
    const radius = interpolate(
      adjustedFrame,
      [0, dur],
      [0, 150],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
    );

    return (
      <AbsoluteFill
        style={{
          backgroundColor: color,
          clipPath: `circle(${radius}% at 50% 50%)`,
          pointerEvents: "none",
        }}
      />
    );
  }

  if (type === "glitch") {
    // 5 horizontal strips with erratic offsets
    const strips = 5;
    const stripHeight = height / strips;

    return (
      <AbsoluteFill style={{ pointerEvents: "none", overflow: "hidden" }}>
        {Array.from({ length: strips }, (_, i) => {
          const phase = i * 1.7;
          const offsetX =
            Math.sin(adjustedFrame * 0.8 + phase) * 30 +
            Math.cos(adjustedFrame * 1.3 + phase * 2) * 15;

          const stripOpacity = interpolate(
            adjustedFrame,
            [0, half, dur],
            [0, 0.9, 0],
            { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
          );

          return (
            <div
              key={i}
              style={{
                position: "absolute",
                top: i * stripHeight,
                left: 0,
                width: "100%",
                height: stripHeight,
                backgroundColor: color,
                transform: `translateX(${offsetX}px)`,
                opacity: stripOpacity,
              }}
            />
          );
        })}
      </AbsoluteFill>
    );
  }

  return null;
};
