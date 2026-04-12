import React from "react";
import {
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  spring,
  AbsoluteFill,
} from "remotion";
import { COLORS, FONTS, TEXT_SIZES, SPRING_CONFIG, ANIM } from "./style-constants";
import { AnimatedText } from "./motion-graphics/AnimatedText";
import { GlowText } from "./motion-graphics/GlowText";
import { AnimatedChart } from "./motion-graphics/AnimatedChart";
import { PieChart } from "./motion-graphics/PieChart";
import { GlassCard } from "./motion-graphics/GlassCard";
import { FlatCharacter } from "./motion-graphics/FlatCharacter";
import { InfographicLayout } from "./motion-graphics/InfographicLayout";
import { KineticText } from "./motion-graphics/KineticText";
import { LineChart } from "./motion-graphics/LineChart";
import { ExcalidrawDiagram, type ExcalidrawMinimalElement } from "./motion-graphics/ExcalidrawDiagram";

// ── Types ──

export type MotionGraphicVariant =
  | "key-point"
  | "stat"
  | "process-steps"
  | "checklist"
  | "comparison"
  | "icon-label"
  | "animated-text"
  | "glow-text"
  | "bar-chart"
  | "pie-chart"
  | "glass-card"
  | "character"
  | "infographic"
  | "kinetic-text"
  | "line-chart"
  | "excalidraw";

export interface ChartDataItem {
  label: string;
  value: number;
  color?: string;
}

export interface PieDataItem {
  label: string;
  value: number;
  color?: string;
}

export interface MotionGraphicProps {
  variant: MotionGraphicVariant;
  /** Main text or title */
  title: string;
  /** Items for list-based variants (checklist, process-steps) */
  items?: string[];
  /** Big number for stat variant */
  statValue?: string;
  /** Label below stat */
  statLabel?: string;
  /** Before/after for comparison variant */
  beforeText?: string;
  afterText?: string;
  /** Icon character (emoji or unicode symbol) */
  icon?: string;
  /** Position hint — currently all variants render centered full-screen */
  position?: "center" | "left" | "right";
  /** Accent color override */
  accentColor?: string;
  /** Animation style for animated-text variant */
  textAnimation?: "slide-up" | "scale-pop" | "fade-rotate";
  /** Glow variant for glow-text */
  glowVariant?: "neon" | "soft" | "electric";
  /** Chart data for bar-chart / pie-chart variants */
  chartData?: ChartDataItem[];
  /** Chart direction for bar-chart */
  chartDirection?: "bars" | "horizontal";
  /** Whether pie chart is donut style */
  donut?: boolean;
  /** Value prefix/suffix for charts */
  valuePrefix?: string;
  valueSuffix?: string;
  /** Character pose for character variant */
  characterPose?: "standing" | "pointing-right" | "thinking" | "celebrating";
  /** Infographic steps data */
  infographicSteps?: { icon: string; label: string; detail?: string }[];
  /** Infographic layout direction */
  infographicLayout?: "horizontal" | "vertical";
  /** Kinetic text variant */
  kineticVariant?: "word-pop" | "line-slide" | "impact";
  /** Indices of words to highlight in kinetic text */
  highlightWords?: number[];
  /** Area fill under line chart */
  showArea?: boolean;
  /** Elements for excalidraw diagram variant */
  excalidrawElements?: ExcalidrawMinimalElement[];
}

// Note: Brand colors now imported from style-constants (COLORS)

// ── Shared Wrapper Animation ──
// ALL variants use this: fade + scale entrance, fade exit

function useWrapperAnimation() {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const FADE_IN = ANIM.fadeIn;
  const FADE_OUT = ANIM.fadeIn;
  const exitStart = durationInFrames - FADE_OUT;

  // Entrance: scale from 0.95 to 1.0 + fade
  const entranceScale = spring({
    fps,
    frame,
    config: SPRING_CONFIG.gentle,
    from: 0.95,
    to: 1.0,
  });

  const entranceOpacity = interpolate(frame, [0, FADE_IN], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Exit: fade out
  const exitOpacity = interpolate(
    frame,
    [exitStart, durationInFrames],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const scale = frame < exitStart ? entranceScale : 1;
  const opacity = frame < exitStart ? entranceOpacity : exitOpacity;

  return { scale, opacity };
}

// ── Full-screen hero position ──

const FULL_SCREEN_STYLE: React.CSSProperties = {
  position: "absolute",
  top: 140,
  left: 60,
  right: 60,
  bottom: 80,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
};

// ── Variant: Key Point ──

const KeyPoint: React.FC<{
  title: string;
  icon?: string;
  accentColor: string;
}> = ({ title, icon, accentColor }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { scale, opacity } = useWrapperAnimation();

  // Icon scales in with spring over first 12 frames
  const iconScale = spring({
    fps,
    frame,
    config: { damping: 12, mass: 0.7, stiffness: 200 },
    from: 0,
    to: 1,
  });

  // Text fades in 6 frames after icon
  const textOpacity = interpolate(frame, [6, 18], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        ...FULL_SCREEN_STYLE,
        opacity,
        transform: `scale(${scale})`,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 20,
          backgroundColor: "rgba(15, 23, 47, 0.92)",
          borderRadius: 20,
          padding: "28px 36px",
          border: `1px solid ${COLORS.borderLight}`,
          boxShadow: "0 4px 24px rgba(0,0,0,0.4)",
        }}
      >
        {icon && (
          <span
            style={{
              fontSize: 44,
              flexShrink: 0,
              display: "inline-block",
              transform: `scale(${iconScale})`,
            }}
          >
            {icon}
          </span>
        )}
        <span
          style={{
            fontSize: TEXT_SIZES.subheading,
            fontWeight: 700,
            color: "white",
            fontFamily: FONTS.heading,
            lineHeight: 1.35,
            opacity: textOpacity,
          }}
        >
          {title}
        </span>
      </div>
    </div>
  );
};

// ── Variant: Stat ──
// Animated number counter with suffix extraction

function parseStatValue(raw: string | number | undefined): { numeric: number; prefix: string; suffix: string } {
  const str = String(raw ?? "0");
  // Match optional prefix like "$", then a number, then optional suffix like "%", "x", "K", "M"
  const match = str.match(/^([^0-9]*)([0-9]+(?:\.[0-9]+)?)(.*)$/);
  if (!match) return { numeric: 0, prefix: "", suffix: str };
  return {
    prefix: match[1] || "",
    numeric: parseFloat(match[2]),
    suffix: match[3] || "",
  };
}

const Stat: React.FC<{
  statValue: string;
  statLabel: string;
  accentColor: string;
}> = ({ statValue, statLabel, accentColor }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { scale, opacity } = useWrapperAnimation();

  const { numeric, prefix, suffix } = parseStatValue(statValue);

  // Count up from 0 → target over frames 10–50
  const countedValue = interpolate(frame, [10, 50], [0, numeric], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Bounce scale when counter reaches final value (frame 50+)
  const bounceScale = spring({
    fps,
    frame: Math.max(0, frame - 50),
    config: { damping: 8, mass: 0.6, stiffness: 220 },
    from: 1.0,
    to: 1.0,
  });

  // For the bounce effect: overshoot to 1.15 then settle at 1.0
  const numberScale = interpolate(frame, [50, 58, 66, 72], [1.0, 1.15, 0.97, 1.0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Label fades in at frame 30
  const labelOpacity = interpolate(frame, [30, 42], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const displayNumber = numeric % 1 === 0
    ? Math.round(countedValue).toString()
    : countedValue.toFixed(1);

  return (
    <div
      style={{
        ...FULL_SCREEN_STYLE,
        opacity,
        transform: `scale(${scale})`,
      }}
    >
      <div
        style={{
          backgroundColor: "rgba(15, 23, 47, 0.92)",
          borderRadius: 20,
          padding: "28px 40px",
          border: `1px solid ${COLORS.borderLight}`,
          boxShadow: "0 4px 24px rgba(0,0,0,0.4)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        <span
          style={{
            fontSize: TEXT_SIZES.hero,
            fontWeight: 800,
            color: accentColor,
            fontFamily: FONTS.heading,
            lineHeight: 1,
            display: "inline-block",
            transform: `scale(${numberScale})`,
            transformOrigin: "center",
          }}
        >
          {prefix}{displayNumber}{suffix}
        </span>
        <span
          style={{
            fontSize: TEXT_SIZES.subheading,
            fontWeight: 500,
            color: "white",
            fontFamily: FONTS.body,
            marginTop: 10,
            opacity: labelOpacity,
          }}
        >
          {statLabel}
        </span>
      </div>
    </div>
  );
};

// ── Variant: Process Steps ──
// Steps build one-by-one, each sliding in from right

const ProcessSteps: React.FC<{
  title: string;
  items: string[];
  accentColor: string;
}> = ({ title, items, accentColor }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { scale, opacity } = useWrapperAnimation();

  const STAGGER = 10;

  // Title fades in at frame 0
  const titleOpacity = interpolate(frame, [0, 10], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        ...FULL_SCREEN_STYLE,
        opacity,
        transform: `scale(${scale})`,
      }}
    >
      <div
        style={{
          backgroundColor: "rgba(15, 23, 47, 0.92)",
          borderRadius: 20,
          padding: "24px 32px",
          border: `1px solid ${COLORS.borderLight}`,
          boxShadow: "0 4px 24px rgba(0,0,0,0.4)",
        }}
      >
        <div
          style={{
            fontSize: TEXT_SIZES.body,
            fontWeight: 700,
            color: accentColor,
            fontFamily: FONTS.heading,
            marginBottom: 18,
            textTransform: "uppercase",
            letterSpacing: 2,
            opacity: titleOpacity,
          }}
        >
          {title}
        </div>
        {items.map((item, idx) => {
          const delay = 8 + idx * STAGGER;

          // Each step scales in with spring
          const stepScale = spring({
            fps,
            frame: Math.max(0, frame - delay),
            config: { damping: 16, mass: 0.7, stiffness: 200 },
            from: 0.8,
            to: 1,
          });

          const stepOpacity = interpolate(
            frame,
            [delay, delay + 8],
            [0, 1],
            { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
          );

          return (
            <div
              key={idx}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                marginBottom: idx < items.length - 1 ? 12 : 0,
                opacity: stepOpacity,
                transform: `scale(${stepScale})`,
                transformOrigin: "left center",
              }}
            >
              <div
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: "50%",
                  backgroundColor: accentColor,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 14,
                  fontWeight: 800,
                  color: COLORS.bgDark,
                  flexShrink: 0,
                  fontFamily: FONTS.heading,
                }}
              >
                {idx + 1}
              </div>
              <span
                style={{
                  fontSize: TEXT_SIZES.subheading,
                  fontWeight: 500,
                  color: "white",
                  fontFamily: FONTS.body,
                  lineHeight: 1.3,
                }}
              >
                {item}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ── Variant: Checklist ──
// Items with spring-animated checkmarks, 10-frame stagger

const Checklist: React.FC<{
  title: string;
  items: string[];
  accentColor: string;
}> = ({ title, items, accentColor }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { scale, opacity } = useWrapperAnimation();

  const STAGGER = 10;

  const titleOpacity = interpolate(frame, [0, 10], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        ...FULL_SCREEN_STYLE,
        opacity,
        transform: `scale(${scale})`,
      }}
    >
      <div
        style={{
          backgroundColor: "rgba(15, 23, 47, 0.92)",
          borderRadius: 20,
          padding: "24px 32px",
          border: `1px solid ${COLORS.borderLight}`,
          boxShadow: "0 4px 24px rgba(0,0,0,0.4)",
        }}
      >
        {title && (
          <div
            style={{
              fontSize: TEXT_SIZES.body,
              fontWeight: 700,
              color: "white",
              fontFamily: FONTS.heading,
              marginBottom: 18,
              opacity: titleOpacity,
            }}
          >
            {title}
          </div>
        )}
        {items.map((item, idx) => {
          const delay = 6 + idx * STAGGER;

          // Item row fades in
          const itemOpacity = interpolate(
            frame,
            [delay, delay + 8],
            [0, 1],
            { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
          );

          // Checkmark circle scales in with spring
          const checkScale = spring({
            fps,
            frame: Math.max(0, frame - (delay + 3)),
            config: { damping: 10, mass: 0.5, stiffness: 260 },
            from: 0,
            to: 1,
          });

          // Check fills color once scaled in
          const checkFill = interpolate(
            frame,
            [delay + 4, delay + 14],
            [0, 1],
            { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
          );

          const borderColor = `rgba(255,215,0,${0.3 + checkFill * 0.7})`;
          const bgColor = `rgba(255,215,0,${checkFill * 0.15})`;

          return (
            <div
              key={idx}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                marginBottom: idx < items.length - 1 ? 11 : 0,
                opacity: itemOpacity,
              }}
            >
              <div
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: "50%",
                  border: `2px solid ${borderColor}`,
                  backgroundColor: bgColor,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  transform: `scale(${checkScale})`,
                }}
              >
                <span
                  style={{
                    fontSize: 15,
                    color: accentColor,
                    fontWeight: 900,
                    lineHeight: 1,
                  }}
                >
                  ✓
                </span>
              </div>
              <span
                style={{
                  fontSize: TEXT_SIZES.body,
                  fontWeight: 500,
                  color: COLORS.textLight,
                  fontFamily: FONTS.body,
                  lineHeight: 1.3,
                }}
              >
                {item}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ── Variant: Comparison ──
// Side-by-side Before / After with animated divider

const Comparison: React.FC<{
  title: string;
  beforeText: string;
  afterText: string;
  accentColor: string;
}> = ({ title, beforeText, afterText, accentColor }) => {
  const frame = useCurrentFrame();
  const { scale, opacity } = useWrapperAnimation();

  // Title fades in first
  const titleOpacity = interpolate(frame, [0, 10], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Before fades in at frame 5
  const beforeOpacity = interpolate(frame, [5, 18], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // After fades in at frame 20
  const afterOpacity = interpolate(frame, [20, 33], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Divider sweeps from 0% width to 100% (of the 2px bar)
  const dividerScale = interpolate(frame, [10, 28], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        ...FULL_SCREEN_STYLE,
        opacity,
        transform: `scale(${scale})`,
      }}
    >
      <div
        style={{
          backgroundColor: "rgba(15, 23, 47, 0.92)",
          borderRadius: 20,
          padding: "28px 36px",
          border: `1px solid ${COLORS.borderLight}`,
          boxShadow: "0 4px 24px rgba(0,0,0,0.4)",
        }}
      >
        {title && (
          <div
            style={{
              fontSize: TEXT_SIZES.body,
              fontWeight: 700,
              color: accentColor,
              fontFamily: FONTS.heading,
              marginBottom: 20,
              textTransform: "uppercase",
              letterSpacing: 2,
              opacity: titleOpacity,
            }}
          >
            {title}
          </div>
        )}
        <div
          style={{
            display: "flex",
            alignItems: "stretch",
            gap: 0,
          }}
        >
          {/* Before */}
          <div
            style={{
              flex: 1,
              backgroundColor: "rgba(239,68,68,0.15)",
              borderRadius: "12px 0 0 12px",
              border: "1px solid rgba(239,68,68,0.4)",
              borderRight: "none",
              padding: "20px 24px",
              opacity: beforeOpacity,
            }}
          >
            <div
              style={{
                fontSize: TEXT_SIZES.label,
                color: "#ef4444",
                fontWeight: 700,
                marginBottom: 8,
                fontFamily: FONTS.heading,
                textTransform: "uppercase",
                letterSpacing: 1,
              }}
            >
              Before
            </div>
            <div
              style={{
                fontSize: TEXT_SIZES.body,
                color: "#fca5a5",
                fontWeight: 600,
                fontFamily: FONTS.body,
                lineHeight: 1.3,
              }}
            >
              {beforeText}
            </div>
          </div>

          {/* Animated Divider */}
          <div
            style={{
              width: 3,
              backgroundColor: accentColor,
              flexShrink: 0,
              transformOrigin: "top center",
              transform: `scaleY(${dividerScale})`,
            }}
          />

          {/* After */}
          <div
            style={{
              flex: 1,
              backgroundColor: "rgba(0, 200, 83, 0.15)",
              borderRadius: "0 12px 12px 0",
              border: "1px solid rgba(0, 200, 83, 0.4)",
              borderLeft: "none",
              padding: "20px 24px",
              opacity: afterOpacity,
            }}
          >
            <div
              style={{
                fontSize: TEXT_SIZES.label,
                color: COLORS.success,
                fontWeight: 700,
                marginBottom: 8,
                fontFamily: FONTS.heading,
                textTransform: "uppercase",
                letterSpacing: 1,
              }}
            >
              After
            </div>
            <div
              style={{
                fontSize: TEXT_SIZES.body,
                color: "#6ee7b7",
                fontWeight: 600,
                fontFamily: FONTS.body,
                lineHeight: 1.3,
              }}
            >
              {afterText}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ── Variant: Icon Label ──
// Pill-shaped pop-in with spring overshoot

const IconLabel: React.FC<{
  title: string;
  icon: string;
  accentColor: string;
}> = ({ title, icon, accentColor }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { scale: wrapperScale, opacity } = useWrapperAnimation();

  // Spring scale from 0.5 → 1.0 with overshoot
  const iconScale = spring({
    fps,
    frame,
    config: { damping: 9, mass: 0.6, stiffness: 240 },
    from: 0.5,
    to: 1.0,
  });

  return (
    <div
      style={{
        ...FULL_SCREEN_STYLE,
        opacity,
        transform: `scale(${wrapperScale * iconScale})`,
      }}
    >
      <div
        style={{
          backgroundColor: "rgba(15, 23, 47, 0.92)",
          borderRadius: 50,
          padding: "18px 32px",
          display: "inline-flex",
          alignItems: "center",
          gap: 16,
          border: `1px solid ${COLORS.borderLight}`,
          boxShadow: "0 4px 24px rgba(0,0,0,0.4)",
        }}
      >
        <span style={{ fontSize: 36, flexShrink: 0 }}>{icon}</span>
        <span
          style={{
            fontSize: TEXT_SIZES.subheading,
            fontWeight: 700,
            color: "white",
            fontFamily: FONTS.heading,
            whiteSpace: "nowrap",
          }}
        >
          {title}
        </span>
      </div>
    </div>
  );
};

// ── Main Component ──

export const MotionGraphic: React.FC<MotionGraphicProps> = ({
  variant,
  title,
  items = [],
  statValue = "",
  statLabel = "",
  beforeText = "",
  afterText = "",
  icon,
  position = "center",
  accentColor = COLORS.accent,
  textAnimation = "slide-up",
  glowVariant = "neon",
  chartData = [],
  chartDirection = "bars",
  donut = false,
  valuePrefix = "",
  valueSuffix = "",
  characterPose = "standing",
  infographicSteps = [],
  infographicLayout = "horizontal",
  kineticVariant = "word-pop",
  highlightWords = [],
  showArea = false,
  excalidrawElements = [],
}) => {
  switch (variant) {
    case "key-point":
      return (
        <KeyPoint
          title={title}
          icon={icon}
          accentColor={accentColor}
        />
      );
    case "stat":
      return (
        <Stat
          statValue={statValue || title}
          statLabel={statLabel || title}
          accentColor={accentColor}
        />
      );
    case "process-steps":
      return (
        <ProcessSteps
          title={title}
          items={items}
          accentColor={accentColor}
        />
      );
    case "checklist":
      return (
        <Checklist
          title={title}
          items={items}
          accentColor={accentColor}
        />
      );
    case "comparison":
      return (
        <Comparison
          title={title}
          beforeText={beforeText}
          afterText={afterText}
          accentColor={accentColor}
        />
      );
    case "icon-label":
      return (
        <IconLabel
          title={title}
          icon={icon || "💡"}
          accentColor={accentColor}
        />
      );
    case "animated-text":
      return (
        <AnimatedText
          text={title}
          animation={textAnimation}
          accentColor={accentColor}
          highlightFirstWord
        />
      );
    case "glow-text":
      return (
        <GlowText
          text={title}
          glowColor={accentColor}
          variant={glowVariant}
        />
      );
    case "bar-chart":
      return (
        <AnimatedChart
          data={chartData}
          variant={chartDirection}
          valuePrefix={valuePrefix}
          valueSuffix={valueSuffix}
          title={title}
        />
      );
    case "pie-chart":
      return (
        <PieChart
          data={chartData}
          donut={donut}
          title={title}
        />
      );
    case "line-chart":
      return (
        <LineChart
          data={chartData}
          title={title}
          valuePrefix={valuePrefix}
          valueSuffix={valueSuffix}
          showArea={showArea}
        />
      );
    case "glass-card":
      return (
        <GlassCard accentColor={accentColor} bgOpacity={0.35} width={700} height={items.length > 2 ? 420 : 350}>
          <div style={{
            fontSize: 38,
            fontWeight: 700,
            color: accentColor,
            textAlign: "center",
            padding: "0 32px",
            lineHeight: 1.3,
            textShadow: "0 0 10px rgba(0,180,216,0.3)",
          }}>
            {title}
          </div>
          {items.length > 0 && (
            <div style={{ marginTop: 20, display: "flex", flexDirection: "column", gap: 14, padding: "0 24px" }}>
              {items.map((item, i) => (
                <div key={i} style={{
                  fontSize: 26,
                  color: "white",
                  textAlign: "center",
                  fontWeight: 500,
                  lineHeight: 1.4,
                  textShadow: "0 1px 4px rgba(0,0,0,0.5)",
                }}>
                  {item}
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      );
    case "character":
      return (
        <AbsoluteFill style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
          <FlatCharacter
            pose={characterPose}
            shirtColor={accentColor}
          />
        </AbsoluteFill>
      );
    case "infographic":
      if (!infographicSteps || infographicSteps.length === 0) {
        return <KeyPoint title={title} icon="📊" accentColor={accentColor} />;
      }
      return (
        <InfographicLayout
          title={title}
          steps={infographicSteps}
          layout={infographicLayout}
          accentColor={accentColor}
        />
      );
    case "kinetic-text":
      return (
        <KineticText
          text={title}
          variant={kineticVariant}
          accentColor={accentColor}
          highlightWords={highlightWords}
        />
      );
    case "excalidraw":
      return (
        <ExcalidrawDiagram
          elements={excalidrawElements}
          title={title}
        />
      );
    default:
      return (
        <KeyPoint
          title={title}
          icon={icon}
          accentColor={accentColor}
        />
      );
  }
};
