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

interface ChartDataItem {
  label: string;
  value: number;
  color?: string;
}

interface AnimatedChartProps {
  data: ChartDataItem[];
  maxValue?: number;
  barWidth?: number;
  gap?: number;
  height?: number;
  showValues?: boolean;
  showLabels?: boolean;
  accentColor?: string;
  enterDelay?: number;
  staggerFrames?: number;
  variant?: "bars" | "horizontal";
  labelColor?: string;
  valuePrefix?: string;
  valueSuffix?: string;
  title?: string;
}

export const AnimatedChart: React.FC<AnimatedChartProps> = ({
  data,
  maxValue: maxValueProp,
  barWidth: barWidthProp,
  gap = 32,
  height = 420,
  showValues = true,
  showLabels = true,
  enterDelay = 0,
  staggerFrames = 8,
  variant = "bars",
  labelColor = COLORS.textWhite,
  valuePrefix = "",
  valueSuffix = "",
  title,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const adjustedFrame = Math.max(0, frame - enterDelay);

  const maxValue =
    maxValueProp ?? Math.max(...(data.length > 0 ? data.map((d) => d.value) : [1]), 1);

  // Auto-size bars based on data count
  const barWidth = barWidthProp ?? Math.min(120, Math.max(80, 600 / data.length));

  // ─── Card entrance animation ───────────────────────────────────
  const cardFadeProgress = interpolate(
    adjustedFrame,
    [0, ANIM.fadeIn],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const cardScaleProgress = spring({
    frame: adjustedFrame,
    fps,
    config: SPRING_CONFIG.gentle,
  });

  const cardScale = interpolate(
    cardScaleProgress,
    [0, 1],
    [0.95, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  // ─── Title animation ───────────────────────────────────────────
  const titleFadeProgress = interpolate(
    adjustedFrame,
    [ANIM.fadeIn, ANIM.slideIn],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const titleTranslateX = interpolate(
    adjustedFrame,
    [ANIM.fadeIn, ANIM.slideIn],
    [-30, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  // ─── Grid lines animation ───────────────────────────────────────
  const gridFadeProgress = interpolate(
    adjustedFrame,
    [10, 12],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  // ─── Exit animation ───────────────────────────────────────────
  const exitProgress = interpolate(
    frame,
    [durationInFrames - ANIM.fadeIn, durationInFrames],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  // Y-axis config
  const GRID_LINES = 4;
  const Y_AXIS_WIDTH = 80;
  const LABEL_AREA_HEIGHT = 70; // room for X-axis label

  // ─── Vertical bars variant ───────────────────────────────────
  if (variant === "bars") {
    const totalBarsWidth = data.length * barWidth + (data.length - 1) * gap;
    const chartAreaWidth = totalBarsWidth + Y_AXIS_WIDTH + 20;

    return (
      <AbsoluteFill
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          opacity: exitProgress,
        }}
      >
        <div
          style={{
            backgroundColor: "rgba(15, 23, 47, 0.92)",
            borderRadius: 20,
            padding: "36px 56px 36px 56px",
            border: `1px solid ${COLORS.borderLight}`,
            boxShadow: "0 4px 24px rgba(0, 0, 0, 0.4)",
            transform: `scale(${cardScale})`,
            opacity: cardFadeProgress,
            maxWidth: 1100,
          }}
        >
          {/* Title */}
          {title && (
            <div
              style={{
                fontSize: 32,
                fontWeight: TEXT_WEIGHTS.extraBold,
                fontFamily: FONTS.heading,
                color: COLORS.accent,
                textTransform: "uppercase",
                letterSpacing: 2,
                marginBottom: 20,
                textAlign: "center",
                transform: `translateX(${titleTranslateX}px)`,
                opacity: titleFadeProgress,
              }}
            >
              {title}
            </div>
          )}

          {/* Chart container — fixed height, no overflow */}
          <div
            style={{
              position: "relative",
              width: chartAreaWidth + 30,
              height: height + LABEL_AREA_HEIGHT + 20,
              marginLeft: 20,
            }}
          >
            {/* Y-axis title (rotated) — only when bar values are hidden */}
            {valueSuffix && !showValues && (
              <div
                style={{
                  position: "absolute",
                  left: -28,
                  top: height / 2,
                  transform: "rotate(-90deg)",
                  transformOrigin: "center",
                  fontSize: 20,
                  fontFamily: FONTS.heading,
                  color: COLORS.textLight,
                  fontWeight: TEXT_WEIGHTS.bold,
                  letterSpacing: 1,
                  whiteSpace: "nowrap",
                  opacity: gridFadeProgress,
                }}
              >
                {valueSuffix === "%" ? "PERCENTAGE" : `VALUE (${valueSuffix})`}
              </div>
            )}
            {/* Y-axis labels — only show when bar values are hidden to avoid overlap */}
            {!showValues && Array.from({ length: GRID_LINES + 1 }).map((_, i) => {
              const val = Math.round((maxValue / GRID_LINES) * (GRID_LINES - i));
              const yPos = (height / GRID_LINES) * i;
              return (
                <div
                  key={`y-${i}`}
                  style={{
                    position: "absolute",
                    left: 0,
                    top: yPos - 8,
                    width: Y_AXIS_WIDTH - 8,
                    textAlign: "right",
                    fontSize: 22,
                    fontFamily: FONTS.heading,
                    color: COLORS.textLight,
                    fontWeight: TEXT_WEIGHTS.bold,
                    opacity: gridFadeProgress,
                  }}
                >
                  {val}
                </div>
              );
            })}

            {/* Grid lines */}
            {Array.from({ length: GRID_LINES + 1 }).map((_, i) => {
              const yPos = (height / GRID_LINES) * i;
              return (
                <div
                  key={`grid-${i}`}
                  style={{
                    position: "absolute",
                    top: yPos,
                    left: Y_AXIS_WIDTH,
                    right: 0,
                    height: 1,
                    backgroundColor: i === GRID_LINES
                      ? "rgba(255, 255, 255, 0.2)"
                      : "rgba(255, 255, 255, 0.06)",
                    opacity: gridFadeProgress,
                  }}
                />
              );
            })}

            {/* Bars — positioned inside chart bounds */}
            <div
              style={{
                position: "absolute",
                left: Y_AXIS_WIDTH + 10,
                bottom: LABEL_AREA_HEIGHT,
                display: "flex",
                alignItems: "flex-end",
                gap,
                height,
              }}
            >
              {data.map((item, i) => {
                const delay = i * staggerFrames;
                const barProgress = spring({
                  frame: Math.max(0, adjustedFrame - delay - 12),
                  fps,
                  config: SPRING_CONFIG.snappy,
                });

                // Clamp bar height to never exceed chart height
                const targetH = Math.min((item.value / maxValue) * height, height);
                const barH = interpolate(
                  barProgress,
                  [0, 1],
                  [0, targetH],
                  { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
                );

                const counterValue = interpolate(
                  barProgress,
                  [0, 1],
                  [0, item.value],
                  { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
                );

                const labelOpacity = interpolate(
                  barProgress,
                  [0.2, 0.5],
                  [0, 1],
                  { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
                );

                const barColor =
                  item.color ?? CHART_COLORS[i % CHART_COLORS.length];

                return (
                  <div
                    key={i}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      width: barWidth,
                    }}
                  >
                    {/* Value on top of bar */}
                    {showValues && (
                      <div
                        style={{
                          fontSize: 28,
                          fontWeight: TEXT_WEIGHTS.extraBold,
                          fontFamily: FONTS.heading,
                          color: COLORS.textWhite,
                          opacity: labelOpacity,
                          marginBottom: 6,
                          textAlign: "center",
                        }}
                      >
                        {valuePrefix}
                        {Math.round(counterValue)}
                        {valueSuffix}
                      </div>
                    )}

                    {/* Bar — clamped to chart area */}
                    <div
                      style={{
                        width: barWidth,
                        height: Math.max(0, barH),
                        backgroundColor: barColor,
                        borderRadius: "8px 8px 0 0",
                      }}
                    />
                  </div>
                );
              })}
            </div>

            {/* X-axis labels — below chart */}
            <div
              style={{
                position: "absolute",
                left: Y_AXIS_WIDTH + 10,
                bottom: 0,
                display: "flex",
                gap,
                height: LABEL_AREA_HEIGHT,
                alignItems: "center",
              }}
            >
              {data.map((item, i) => {
                const delay = i * staggerFrames;
                const barProgress = spring({
                  frame: Math.max(0, adjustedFrame - delay - 12),
                  fps,
                  config: SPRING_CONFIG.snappy,
                });
                const labelOpacity = interpolate(
                  barProgress,
                  [0.2, 0.5],
                  [0, 1],
                  { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
                );

                return (
                  <div
                    key={`label-${i}`}
                    style={{
                      width: barWidth,
                      fontSize: 24,
                      fontFamily: FONTS.heading,
                      fontWeight: TEXT_WEIGHTS.bold,
                      color: COLORS.textWhite,
                      opacity: labelOpacity,
                      textAlign: "center",
                      lineHeight: 1.2,
                    }}
                  >
                    {item.label}
                  </div>
                );
              })}
            </div>

            {/* X-axis title — centered below labels */}
            <div
              style={{
                position: "absolute",
                left: Y_AXIS_WIDTH,
                right: 0,
                bottom: -16,
                textAlign: "center",
                fontSize: 20,
                fontFamily: FONTS.heading,
                color: COLORS.textLight,
                fontWeight: TEXT_WEIGHTS.bold,
                letterSpacing: 1,
                opacity: gridFadeProgress,
              }}
            >
              {data.length === 2 ? "METHOD" : "CATEGORY"}
            </div>
          </div>
        </div>
      </AbsoluteFill>
    );
  }

  // ─── Horizontal bars variant ───────────────────────────────────
  const barHeight = 50;
  const hGap = 20;
  const chartWidth = 850;
  const labelWidth = 200;

  return (
    <AbsoluteFill
      style={{
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        opacity: exitProgress,
      }}
    >
      <div
        style={{
          backgroundColor: "rgba(15, 23, 47, 0.92)",
          borderRadius: 20,
          padding: "32px 40px",
          border: `1px solid ${COLORS.borderLight}`,
          boxShadow: "0 4px 24px rgba(0, 0, 0, 0.4)",
          transform: `scale(${cardScale})`,
          opacity: cardFadeProgress,
        }}
      >
        {/* Title */}
        {title && (
          <div
            style={{
              fontSize: 22,
              fontWeight: TEXT_WEIGHTS.bold,
              fontFamily: FONTS.heading,
              color: COLORS.accent,
              textTransform: "uppercase",
              letterSpacing: 2,
              marginBottom: 24,
              textAlign: "center",
              transform: `translateX(${titleTranslateX}px)`,
              opacity: titleFadeProgress,
            }}
          >
            {title}
          </div>
        )}

        {/* Horizontal grid lines */}
        <div style={{ position: "relative" }}>
          {data.map((_, i) => {
            const gridY = (i + 1) * (barHeight + hGap) - hGap / 2;
            return (
              <div
                key={`grid-h-${i}`}
                style={{
                  position: "absolute",
                  top: gridY,
                  left: labelWidth,
                  right: 0,
                  height: 1,
                  backgroundColor: "rgba(255, 255, 255, 0.08)",
                  opacity: gridFadeProgress,
                }}
              />
            );
          })}

          {/* Bars */}
          {data.map((item, i) => {
            const delay = i * staggerFrames;
            const barProgress = spring({
              frame: Math.max(0, adjustedFrame - delay - 12),
              fps,
              config: SPRING_CONFIG.snappy,
            });

            const barW = interpolate(
              barProgress,
              [0, 1],
              [0, (item.value / maxValue) * (chartWidth - labelWidth - 40)],
              { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
            );

            const counterValue = interpolate(
              barProgress,
              [0, 1],
              [0, item.value],
              { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
            );

            const labelOpacity = interpolate(
              barProgress,
              [0.2, 0.5],
              [0, 1],
              { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
            );

            const barColor =
              item.color ?? CHART_COLORS[i % CHART_COLORS.length];

            return (
              <div
                key={i}
                style={{
                  display: "flex",
                  alignItems: "center",
                  marginBottom: hGap,
                  height: barHeight,
                  position: "relative",
                }}
              >
                {/* Label on left */}
                {showLabels && (
                  <div
                    style={{
                      width: labelWidth,
                      fontSize: 26,
                      fontFamily: FONTS.heading,
                      fontWeight: TEXT_WEIGHTS.bold,
                      color: COLORS.textWhite,
                      opacity: labelOpacity,
                      paddingRight: 12,
                      textAlign: "right",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {item.label}
                  </div>
                )}

                {/* Bar */}
                <div
                  style={{
                    width: barW,
                    height: barHeight,
                    backgroundColor: barColor,
                    borderRadius: "0 8px 8px 0",
                  }}
                />

                {/* Value on right */}
                {showValues && (
                  <div
                    style={{
                      fontSize: 20,
                      fontWeight: TEXT_WEIGHTS.bold,
                      fontFamily: FONTS.heading,
                      color: COLORS.textWhite,
                      opacity: labelOpacity,
                      marginLeft: 12,
                      minWidth: 60,
                    }}
                  >
                    {valuePrefix}
                    {Math.round(counterValue)}
                    {valueSuffix}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
