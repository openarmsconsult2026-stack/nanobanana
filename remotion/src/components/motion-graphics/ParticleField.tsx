import React from "react";
import {
  AbsoluteFill,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
} from "remotion";
import { noise2D } from "@remotion/noise";

interface ParticleFieldProps {
  particleCount?: number;
  color?: string;
  secondaryColor?: string;
  minSize?: number;
  maxSize?: number;
  speed?: number;
  drift?: number;
  opacity?: number;
  variant?: "float" | "rise" | "sparkle";
}

export const ParticleField: React.FC<ParticleFieldProps> = ({
  particleCount = 80,
  color = "white",
  secondaryColor = "#00b4d8",
  minSize = 2,
  maxSize = 8,
  speed = 0.02,
  drift = 40,
  opacity: maxOpacity = 0.6,
  variant = "float",
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {Array.from({ length: particleCount }, (_, i) => {
        // Deterministic base positions
        const baseX =
          interpolate(noise2D("startX", i, 0), [-1, 1], [0, width]);
        const baseY =
          interpolate(noise2D("startY", i, 0), [-1, 1], [0, height]);

        // Size from noise
        const size = interpolate(
          noise2D("size", i, 0),
          [-1, 1],
          [minSize, maxSize]
        );

        // Speed multiplier per particle
        const speedMul = interpolate(
          noise2D("speed", i, 0),
          [-1, 1],
          [0.5, 1.5]
        );

        // Movement offset
        const dx =
          noise2D("moveX", i, frame * speed * speedMul) * drift;
        let dy =
          noise2D("moveY", i, frame * speed * speedMul) * drift;

        // Rise variant: drift upward, wrap around
        if (variant === "rise") {
          dy -= frame * 0.5 * speedMul;
        }

        let x = baseX + dx;
        let y = baseY + dy;

        // Wrap for rise variant
        if (variant === "rise") {
          y = ((y % height) + height) % height;
        }

        // Opacity
        let alpha = maxOpacity;
        if (variant === "sparkle") {
          alpha = interpolate(
            noise2D("sparkle", i, frame * 0.05),
            [-1, 1],
            [0.1, maxOpacity],
            { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
          );
        } else {
          alpha = interpolate(
            noise2D("fade", i, 0),
            [-1, 1],
            [maxOpacity * 0.3, maxOpacity]
          );
        }

        // 30% use secondary color
        const particleColor = i % 10 < 3 ? secondaryColor : color;

        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: size,
              height: size,
              borderRadius: "50%",
              backgroundColor: particleColor,
              opacity: alpha,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};
