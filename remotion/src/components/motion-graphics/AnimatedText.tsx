import React from "react";
import {
  AbsoluteFill,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  spring,
} from "remotion";

interface AnimatedTextProps {
  text: string;
  mode?: "character" | "word";
  fontSize?: number;
  fontWeight?: number;
  color?: string;
  accentColor?: string;
  enterDelay?: number;
  staggerFrames?: number;
  animation?: "slide-up" | "scale-pop" | "fade-rotate";
  highlightFirstWord?: boolean;
}

export const AnimatedText: React.FC<AnimatedTextProps> = ({
  text,
  mode = "word",
  fontSize = 56,
  fontWeight = 700,
  color = "white",
  accentColor = "#00b4d8",
  enterDelay = 0,
  staggerFrames = 3,
  animation = "slide-up",
  highlightFirstWord = false,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const adjustedFrame = Math.max(0, frame - enterDelay);

  const units = mode === "character" ? text.split("") : text.split(" ");

  return (
    <AbsoluteFill
      style={{
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: mode === "word" ? 16 : 0,
          maxWidth: "90%",
        }}
      >
        {units.map((unit, i) => {
          const unitFrame = Math.max(0, adjustedFrame - i * staggerFrames);
          const progress = spring({
            frame: unitFrame,
            fps,
            config:
              animation === "scale-pop"
                ? { mass: 0.4, stiffness: 200, damping: 8 }
                : { damping: 12, stiffness: 100 },
          });

          let transform = "";
          let opacity = 1;

          if (animation === "slide-up") {
            const y = interpolate(progress, [0, 1], [60, 0]);
            opacity = interpolate(progress, [0, 1], [0, 1]);
            transform = `translateY(${y}px)`;
          } else if (animation === "scale-pop") {
            const scale = interpolate(progress, [0, 1], [0.3, 1]);
            opacity = interpolate(progress, [0, 1], [0, 1]);
            transform = `scale(${scale})`;
          } else if (animation === "fade-rotate") {
            const rotation = interpolate(progress, [0, 1], [-20, 0]);
            opacity = interpolate(progress, [0, 1], [0, 1]);
            transform = `rotate(${rotation}deg)`;
          }

          const isFirst = i === 0;
          const unitColor =
            highlightFirstWord && isFirst ? accentColor : color;

          return (
            <span
              key={i}
              style={{
                display: "inline-block",
                transform,
                opacity,
                fontSize,
                fontWeight,
                color: unitColor,
                lineHeight: 1.2,
              }}
            >
              {mode === "character" && unit === " " ? "\u00A0" : unit}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
