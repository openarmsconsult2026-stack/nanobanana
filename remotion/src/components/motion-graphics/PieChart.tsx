import React from "react";
import {
  AbsoluteFill,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  spring,
} from "remotion";
import {
  COLORS,
  CHART_COLORS,
  FONTS,
  TEXT_SIZES,
  TEXT_WEIGHTS,
  SPRING_CONFIG,
  ANIM,
} from "../style-constants";

interface PieDataItem {
  label: string;
  value: number;
  color?: string;
}

interface PieChartProps {
  data: PieDataItem[];
  size?: number;
  donut?: boolean;
  donutWidth?: number;
  showLabels?: boolean;
  showValues?: boolean;
  accentColor?: string;
  enterDelay?: number;
  animationDuration?: number;
  labelColor?: string;
  title?: string;
}

export const PieChart: React.FC<PieChartProps> = ({
  data,
  size = 420,
  donut = false,
  donutWidth = 50,
  showLabels = true,
  showValues = true,
  accentColor = COLORS.accent,
  enterDelay = 0,
  animationDuration = 20,
  labelColor = COLORS.textWhite,
  title,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const adjustedFrame = Math.max(0, frame - enterDelay);

  const total = data.reduce((sum, d) => sum + d.value, 0);

  // Guard against empty data or all-zero values
  if (data.length === 0 || total === 0) {
    return <AbsoluteFill />;
  }

  // ─── Card Entrance ───────────────────────────────────────────────
  // Frame 0-8: Card fade + scale
  const cardEntranceProgress = spring({
    frame: adjustedFrame,
    fps,
    config: SPRING_CONFIG.gentle,
  });
  const cardScale = interpolate(cardEntranceProgress, [0, 1], [0.95, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const cardOpacity = interpolate(
    adjustedFrame,
    [0, ANIM.fadeIn],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  // ─── Title Slide-In ──────────────────────────────────────────────
  // Frame 8-23: Title slides in from left
  const titleProgress = interpolate(
    adjustedFrame,
    [ANIM.fadeIn, ANIM.fadeIn + ANIM.slideIn],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const titleX = interpolate(titleProgress, [0, 1], [-100, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const titleOpacity = interpolate(
    titleProgress,
    [0, 0.5, 1],
    [0, 0.5, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  // ─── Pie Rendering ───────────────────────────────────────────────
  const radius = size / 2 - 20;
  const strokeW = donut ? donutWidth : radius;
  const circleRadius = donut ? radius - donutWidth / 2 : radius / 2;
  const circumference = 2 * Math.PI * circleRadius;
  const center = size / 2;

  // Build segments with cumulative rotation tracking
  let cumulativeAngle = -90;
  const segmentsWithRotation = data.map((item, i) => {
    const segmentAngle = (item.value / total) * 360;
    const dash = (item.value / total) * circumference;
    const segColor = item.color ?? CHART_COLORS[i % CHART_COLORS.length];

    // Segment draws starting frame 10+, staggered 6 frames apart
    // Each segment takes ~animationDuration frames
    const staggerDelay = ANIM.fadeIn + ANIM.slideIn + i * ANIM.stagger;

    const segProgress = interpolate(
      adjustedFrame,
      [staggerDelay, staggerDelay + animationDuration],
      [0, 1],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
    );

    const dashOffset = circumference - dash * segProgress;
    const rotation = cumulativeAngle;
    cumulativeAngle += segmentAngle;

    const pct = Math.round((item.value / total) * 100);

    // Legend row fades in with its segment
    const legendOpacity = interpolate(
      segProgress,
      [0, 0.3, 1],
      [0, 0, 1],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
    );

    return {
      item,
      segmentAngle,
      dash,
      segColor,
      segProgress,
      dashOffset,
      rotation,
      pct,
      staggerDelay,
      legendOpacity,
      index: i,
    };
  });

  // ─── Donut Center Text ───────────────────────────────────────────
  // Springs in at frame 20 with pop config
  const centerTextProgress = spring({
    frame: Math.max(0, adjustedFrame - 20),
    fps,
    config: SPRING_CONFIG.pop,
  });
  const centerTextOpacity = interpolate(
    Math.max(0, adjustedFrame - 20),
    [0, 8],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const centerTextScale = interpolate(centerTextProgress, [0, 1], [0.8, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // ─── Fade Out (Last 8 Frames) ───────────────────────────────────
  const fadeOutStart = Math.max(0, durationInFrames - ANIM.fadeIn);
  const fadeOutProgress = interpolate(
    adjustedFrame,
    [fadeOutStart, durationInFrames],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  return (
    <AbsoluteFill
      style={{
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <div
        style={{
          position: "relative",
          backgroundColor: "rgba(15, 23, 47, 0.92)",
          borderRadius: 20,
          padding: "28px 40px 24px",
          border: `1px solid ${COLORS.borderLight}`,
          boxShadow: "0 4px 24px rgba(0,0,0,0.4)",
          transform: `scale(${cardScale})`,
          opacity: cardOpacity * fadeOutProgress,
          width: "fit-content",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "16px",
        }}
      >
        {/* Title */}
        {title && (
          <div
            style={{
              transform: `translateX(${titleX}px)`,
              opacity: titleOpacity,
              fontFamily: FONTS.heading,
              fontSize: 32,
              fontWeight: TEXT_WEIGHTS.extraBold,
              color: accentColor,
              textTransform: "uppercase",
              letterSpacing: 2,
              marginBottom: "12px",
            }}
          >
            {title}
          </div>
        )}

        {/* Pie/Donut SVG */}
        <svg width={size} height={size} style={{ position: "relative" }}>
          {/* Segments */}
          {segmentsWithRotation.map((seg, i) => (
            <circle
              key={`seg-${i}`}
              cx={center}
              cy={center}
              r={circleRadius}
              fill="none"
              stroke={seg.segColor}
              strokeWidth={strokeW}
              strokeDasharray={`${seg.dash} ${circumference - seg.dash}`}
              strokeDashoffset={seg.dashOffset}
              transform={`rotate(${seg.rotation} ${center} ${center})`}
              strokeLinecap={donut ? "round" : "butt"}
            />
          ))}
        </svg>

        {/* Donut Center Text — show total, not title (title already shown above) */}
        {donut && (
          <div
            style={{
              position: "absolute",
              top: title ? "45%" : "50%",
              left: "50%",
              transform: `translate(-50%, -50%) scale(${centerTextScale})`,
              opacity: centerTextOpacity,
              fontFamily: FONTS.heading,
              fontSize: TEXT_SIZES.title,
              fontWeight: TEXT_WEIGHTS.extraBold,
              color: COLORS.textWhite,
              textAlign: "center",
              pointerEvents: "none",
            }}
          >
            {total}
          </div>
        )}

        {/* Legend Below Pie */}
        {showLabels && (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "8px",
              marginTop: "8px",
            }}
          >
            {segmentsWithRotation.map((seg, i) => {
              const pct = seg.pct;
              return (
                <div
                  key={`legend-${i}`}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                    opacity: seg.legendOpacity,
                  }}
                >
                  {/* Colored Dot */}
                  <div
                    style={{
                      width: 18,
                      height: 18,
                      borderRadius: "50%",
                      backgroundColor: seg.segColor,
                      flexShrink: 0,
                    }}
                  />

                  {/* Label Text */}
                  <span
                    style={{
                      fontFamily: FONTS.heading,
                      fontSize: TEXT_SIZES.body,
                      color: COLORS.textWhite,
                      fontWeight: TEXT_WEIGHTS.bold,
                      minWidth: "140px",
                    }}
                  >
                    {seg.item.label}
                  </span>

                  {/* Percentage */}
                  {showValues && (
                    <span
                      style={{
                        fontFamily: FONTS.heading,
                        fontSize: TEXT_SIZES.body,
                        fontWeight: TEXT_WEIGHTS.extraBold,
                        color: accentColor,
                      }}
                    >
                      {Math.round(
                        interpolate(seg.segProgress, [0, 1], [0, pct], {
                          extrapolateLeft: "clamp",
                          extrapolateRight: "clamp",
                        })
                      )}
                      %
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
