import React from "react";
import {
  AbsoluteFill,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  spring,
} from "remotion";
import { COLORS, FONTS } from "./style-constants";

interface TextOverlayProps {
  text: string | string[];
  variant: "heading" | "bullet-list" | "stat-callout" | "quote";
  position?: "center" | "top-left" | "top-right" | "bottom-left" | "bottom-right";
  animationStyle?: "slide-up" | "slide-left" | "fade" | "spring-in";
}

export const TextOverlay: React.FC<TextOverlayProps> = ({
  text,
  variant,
  position = "center",
  animationStyle = "slide-up",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Animation calculations
  const getAnimationProps = (itemIndex: number = 0) => {
    const startFrame = itemIndex * 8; // 8 frame stagger for bullet lists
    const animationDuration = 20;
    const progress = Math.max(
      0,
      Math.min(1, (frame - startFrame) / animationDuration)
    );

    switch (animationStyle) {
      case "slide-up":
        return {
          transform: `translateY(${interpolate(
            progress,
            [0, 1],
            [40, 0],
            { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
          )}px)`,
          opacity: interpolate(progress, [0, 1], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        };

      case "slide-left":
        return {
          transform: `translateX(${interpolate(
            progress,
            [0, 1],
            [-60, 0],
            { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
          )}px)`,
          opacity: interpolate(progress, [0, 1], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        };

      case "fade":
        return {
          opacity: interpolate(progress, [0, 1], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        };

      case "spring-in": {
        const springValue = spring({
          fps,
          frame: Math.max(0, frame - startFrame),
          config: { damping: 5, mass: 1, stiffness: 100 },
        });
        const scale = interpolate(
          springValue,
          [0, 1],
          [0.8, 1],
          { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
        );
        const opacity = Math.min(
          1,
          interpolate(progress, [0, 1], [0, 1.2], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          })
        );
        return {
          transform: `scale(${scale})`,
          opacity,
        };
      }

      default:
        return { opacity: 1 };
    }
  };

  // Position mapping
  const getPositionStyles = () => {
    const baseStyle: React.CSSProperties = {
      position: "absolute",
      fontFamily: FONTS.body,
    };

    switch (position) {
      case "center":
        return {
          ...baseStyle,
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
        };
      case "top-left":
        return {
          ...baseStyle,
          top: 80,
          left: 80,
        };
      case "top-right":
        return {
          ...baseStyle,
          top: 80,
          right: 80,
        };
      case "bottom-left":
        return {
          ...baseStyle,
          bottom: 200,
          left: 80,
        };
      case "bottom-right":
        return {
          ...baseStyle,
          bottom: 200,
          right: 80,
        };
      default:
        return baseStyle;
    }
  };

  // Render heading variant
  if (variant === "heading") {
    const animProps = getAnimationProps();
    return (
      <AbsoluteFill style={{ pointerEvents: "none" }}>
        <div
          style={{
            ...getPositionStyles(),
            ...animProps,
          }}
        >
          <div
            style={{
              backgroundColor: "rgba(0, 0, 0, 0.6)",
              padding: "24px 40px",
              borderRadius: "50px",
              display: "inline-block",
              backdropFilter: "blur(8px)",
            }}
          >
            <div
              style={{
                fontSize: 64,
                fontWeight: "bold",
                color: "white",
                textShadow: "0 2px 8px rgba(0, 0, 0, 0.8)",
                margin: 0,
              }}
            >
              {text}
            </div>
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  // Render bullet-list variant
  if (variant === "bullet-list") {
    const items = Array.isArray(text) ? text : [text];
    return (
      <AbsoluteFill style={{ pointerEvents: "none" }}>
        <div
          style={{
            ...getPositionStyles(),
          }}
        >
          {items.map((item, index) => {
            const animProps = getAnimationProps(index);
            return (
              <div
                key={index}
                style={{
                  ...animProps,
                  display: "flex",
                  alignItems: "flex-start",
                  marginBottom: 16,
                  gap: 12,
                }}
              >
                <div
                  style={{
                    width: 12,
                    height: 12,
                    backgroundColor: COLORS.accent,
                    borderRadius: "50%",
                    flexShrink: 0,
                    marginTop: 4,
                  }}
                />
                <div
                  style={{
                    fontSize: 36,
                    color: "white",
                    fontWeight: 500,
                    lineHeight: 1.3,
                  }}
                >
                  {item}
                </div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
    );
  }

  // Render stat-callout variant
  if (variant === "stat-callout") {
    const animProps = getAnimationProps();
    const [statNumber, statLabel] = Array.isArray(text) ? text : [text, ""];

    return (
      <AbsoluteFill style={{ pointerEvents: "none" }}>
        <div
          style={{
            ...getPositionStyles(),
            ...animProps,
          }}
        >
          <div
            style={{
              backgroundColor: "rgba(0, 0, 0, 0.7)",
              padding: "32px 48px",
              borderRadius: "50px",
              display: "inline-block",
              textAlign: "center",
              backdropFilter: "blur(8px)",
            }}
          >
            <div
              style={{
                fontSize: 96,
                fontWeight: "bold",
                color: COLORS.info,
                margin: 0,
                lineHeight: 1,
              }}
            >
              {statNumber}
            </div>
            <div
              style={{
                fontSize: 36,
                color: "white",
                marginTop: 12,
              }}
            >
              {statLabel}
            </div>
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  // Render quote variant
  if (variant === "quote") {
    const animProps = getAnimationProps();
    return (
      <AbsoluteFill style={{ pointerEvents: "none" }}>
        <div
          style={{
            ...getPositionStyles(),
            ...animProps,
          }}
        >
          <div
            style={{
              backgroundColor: "rgba(0, 0, 0, 0.7)",
              padding: "32px 40px",
              borderRadius: "12px",
              borderLeft: `6px solid ${COLORS.accent}`,
              display: "inline-block",
              maxWidth: "600px",
              backdropFilter: "blur(8px)",
            }}
          >
            <div
              style={{
                fontSize: 42,
                fontStyle: "italic",
                color: "white",
                margin: 0,
                lineHeight: 1.4,
              }}
            >
              "{text}"
            </div>
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  return null;
};
