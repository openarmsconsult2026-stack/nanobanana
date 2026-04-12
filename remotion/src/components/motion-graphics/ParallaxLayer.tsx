// Usage: Stack layers with different speeds for depth:
// <ParallaxLayer speed={0.3}>  {/* Background - slow */}
// <ParallaxLayer speed={0.7}>  {/* Midground */}
// <ParallaxLayer speed={1.2}>  {/* Foreground - fast */}

import React from "react";
import {
  AbsoluteFill,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
} from "remotion";

interface ParallaxLayerProps {
  children: React.ReactNode;
  speed?: number;
  direction?: "vertical" | "horizontal";
  totalTravel?: number;
  startOffset?: number;
  scale?: number;
  scaleEnd?: number;
}

export const ParallaxLayer: React.FC<ParallaxLayerProps> = ({
  children,
  speed = 1.0,
  direction = "vertical",
  totalTravel = 200,
  startOffset = 0,
  scale = 1.0,
  scaleEnd,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const endScale = scaleEnd ?? scale;

  const position = interpolate(
    frame,
    [0, durationInFrames],
    [startOffset, startOffset - totalTravel * speed],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const currentScale = interpolate(
    frame,
    [0, durationInFrames],
    [scale, endScale],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const translateAxis =
    direction === "vertical"
      ? `translateY(${position}px)`
      : `translateX(${position}px)`;

  return (
    <AbsoluteFill
      style={{
        transform: `${translateAxis} scale(${currentScale})`,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};
