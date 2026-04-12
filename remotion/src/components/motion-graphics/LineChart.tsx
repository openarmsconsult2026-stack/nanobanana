import React, { useMemo } from "react";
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

// ── Types ──

interface ChartDataItem {
  label: string;
  value: number;
  color?: string;
}

interface LineChartProps {
  data: ChartDataItem[];
  title?: string;
  showArea?: boolean;
  showDots?: boolean;
  showValues?: boolean;
  showLabels?: boolean;
  lineColor?: string;
  enterDelay?: number;
  valuePrefix?: string;
  valueSuffix?: string;
  labelColor?: string;
}

export const LineChart: React.FC<LineChartProps> = ({
  data,
  title,
  showArea = false,
  showDots = true,
  showValues = true,
  showLabels = true,
  lineColor = CHART_COLORS[0],
  enterDelay = 0,
  valuePrefix = "",
  valueSuffix = "",
  labelColor = "white",
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const adjustedFrame = Math.max(0, frame - enterDelay);

  // ── Guard Against Empty Data ──
  if (data.length === 0) {
    return <AbsoluteFill />;
  }

  // ── Chart Dimensions & Layout ──
  const chartWidth = 920;
  const chartHeight = 460;
  const padding = { top: 50, right: 50, bottom: 70, left: 100 };
  const innerWidth = chartWidth - padding.left - padding.right;
  const innerHeight = chartHeight - padding.top - padding.bottom;

  // ── Calculate Min/Max for Y-Axis Scaling ──
  const values = data.map((d) => d.value);
  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const yAxisMin = Math.floor(minValue * 0.9);
  const yAxisMax = Math.ceil(maxValue * 1.1);
  const yAxisRange = yAxisMax - yAxisMin || 1; // Avoid division by zero

  // ── Helpers: Convert Data to Chart Coordinates ──
  const valueToY = (value: number) => {
    const normalized = (value - yAxisMin) / yAxisRange;
    return padding.top + innerHeight - normalized * innerHeight;
  };

  const indexToX = (index: number) => {
    const xSpacing = innerWidth / (data.length - 1 || 1);
    return padding.left + index * xSpacing;
  };

  // ── Build SVG Path + Compute Path Length ──
  const { path: linePath, points, pathLength, areaPath } = useMemo(() => {
    const pts = data.map((d, i) => ({
      x: padding.left + i * (innerWidth / (data.length - 1 || 1)),
      y: (() => {
        const normalized = (d.value - yAxisMin) / yAxisRange;
        return padding.top + innerHeight - normalized * innerHeight;
      })(),
      i,
    }));

    // Line path: M x0 y0 L x1 y1 L x2 y2 ...
    let p = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 1; i < pts.length; i++) {
      p += ` L ${pts[i].x} ${pts[i].y}`;
    }

    // Path length (Pythagorean distance between consecutive points)
    let len = 0;
    for (let i = 1; i < pts.length; i++) {
      const dx = pts[i].x - pts[i - 1].x;
      const dy = pts[i].y - pts[i - 1].y;
      len += Math.sqrt(dx * dx + dy * dy);
    }

    // Area path: closes to bottom-right of last point, then bottom-left of first
    const lastX = pts[pts.length - 1].x;
    const firstX = pts[0].x;
    const bottomY = padding.top + innerHeight;
    const area = `${p} L ${lastX} ${bottomY} L ${firstX} ${bottomY} Z`;

    return { path: p, points: pts, pathLength: len, areaPath: area };
  }, [data, yAxisMin, yAxisRange, padding.left, padding.top, innerWidth, innerHeight]);

  // ── Card Entrance ───────────────────────────────────────────────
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

  // ── Title Fade-In ───────────────────────────────────────────────
  // Frame 8-12: Title fades in
  const titleOpacity = interpolate(
    adjustedFrame,
    [ANIM.fadeIn, ANIM.fadeIn + 4],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  // ── Axes + Grid Fade-In ──────────────────────────────────────────
  // Frame 8-12: Axes and grid fade in
  const axesOpacity = interpolate(
    adjustedFrame,
    [ANIM.fadeIn, ANIM.fadeIn + 4],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  // ── Line Drawing Animation ──────────────────────────────────────
  // Frame 12+: Line draws across over ~60 frames using strokeDashoffset
  const lineStartFrame = ANIM.fadeIn + 4; // Frame 12
  const lineDrawDuration = 60;
  const lineProgress = interpolate(
    adjustedFrame,
    [lineStartFrame, lineStartFrame + lineDrawDuration],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  // StrokeDashoffset: animate from pathLength (hidden) to 0 (visible)
  const strokeDashoffset = pathLength * (1 - lineProgress);

  // ── Area Fill Opacity (Follows Line Progress) ──────────────────
  const areaOpacity = showArea ? lineProgress * 0.3 : 0;

  // ── Data Points & Value Labels ──────────────────────────────────
  // Each dot springs in at a fixed frame when the line reaches that x position
  const dataPointAnimations = data.map((d, i) => {
    // Fixed trigger frame: proportional to data point position along the line
    const dotFraction = i / (data.length - 1 || 1);
    const dotTriggerFrame = lineStartFrame + dotFraction * lineDrawDuration;

    const dotProgress = spring({
      frame: Math.max(0, adjustedFrame - dotTriggerFrame),
      fps,
      config: SPRING_CONFIG.pop,
    });

    const clampedDotProgress = Math.min(1, dotProgress);

    // Value label fades in 4 frames after dot trigger
    const valueLabelStart = dotTriggerFrame + 4;
    const valueLabelOpacity = interpolate(
      adjustedFrame,
      [valueLabelStart, valueLabelStart + 4],
      [0, 1],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
    );

    return {
      dotProgress: clampedDotProgress,
      labelOpacity: valueLabelOpacity,
    };
  });

  // ── Fade Out (Last 8 Frames) ────────────────────────────────────
  const fadeOutStart = Math.max(0, durationInFrames - ANIM.fadeIn);
  const fadeOutProgress = interpolate(
    adjustedFrame,
    [fadeOutStart, durationInFrames],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  // ── Y-Axis Labels (4 horizontal gridlines + labels) ──────────────
  const gridLines: Array<{ value: number; label: string; y: number }> = [];
  for (let i = 0; i <= 4; i++) {
    const value = yAxisMin + (yAxisRange / 4) * i;
    const y = valueToY(value);
    gridLines.push({
      value,
      label:
        value % 1 === 0 ? Math.round(value).toString() : value.toFixed(1),
      y,
    });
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
          position: "relative",
          backgroundColor: "rgba(15, 23, 47, 0.92)",
          borderRadius: 20,
          padding: "32px 40px",
          border: `1px solid ${COLORS.borderLight}`,
          boxShadow: "0 4px 24px rgba(0,0,0,0.4)",
          transform: `scale(${cardScale})`,
          opacity: cardOpacity * fadeOutProgress,
          width: "fit-content",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "24px",
        }}
      >
        {/* Title */}
        {title && (
          <div
            style={{
              opacity: titleOpacity,
              fontFamily: FONTS.heading,
              fontSize: 32,
              fontWeight: TEXT_WEIGHTS.extraBold,
              color: lineColor,
              textTransform: "uppercase",
              letterSpacing: 2,
              marginBottom: "12px",
            }}
          >
            {title}
          </div>
        )}

        {/* Chart SVG */}
        <svg width={chartWidth} height={chartHeight} style={{ position: "relative" }}>
          <defs>
            {/* Gradient for area fill */}
            {showArea && (
              <linearGradient id="areaGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop
                  offset="0%"
                  stopColor={lineColor}
                  stopOpacity={0.3}
                />
                <stop
                  offset="100%"
                  stopColor={lineColor}
                  stopOpacity={0}
                />
              </linearGradient>
            )}
          </defs>

          {/* Background Grid Lines (Horizontal) */}
          {gridLines.map((grid, i) => (
            <line
              key={`grid-${i}`}
              x1={padding.left}
              y1={grid.y}
              x2={padding.left + innerWidth}
              y2={grid.y}
              stroke="rgba(255, 255, 255, 0.08)"
              strokeWidth={1}
              opacity={axesOpacity}
            />
          ))}

          {/* Y-Axis */}
          <line
            x1={padding.left}
            y1={padding.top}
            x2={padding.left}
            y2={padding.top + innerHeight}
            stroke="rgba(255, 255, 255, 0.3)"
            strokeWidth={2}
            opacity={axesOpacity}
          />

          {/* X-Axis */}
          <line
            x1={padding.left}
            y1={padding.top + innerHeight}
            x2={padding.left + innerWidth}
            y2={padding.top + innerHeight}
            stroke="rgba(255, 255, 255, 0.3)"
            strokeWidth={2}
            opacity={axesOpacity}
          />

          {/* Y-Axis Labels */}
          {showLabels &&
            gridLines.map((grid, i) => (
              <text
                key={`y-label-${i}`}
                x={padding.left - 16}
                y={grid.y + 7}
                textAnchor="end"
                fontFamily={FONTS.heading}
                fontSize={24}
                fontWeight={TEXT_WEIGHTS.bold}
                fill={COLORS.textLight}
                opacity={axesOpacity}
                >
                {grid.label}
              </text>
            ))}

          {/* Area Fill (Optional) */}
          {showArea && (
            <path
              d={areaPath}
              fill="url(#areaGradient)"
              opacity={areaOpacity}
            />
          )}

          {/* Line Path (Animated) */}
          <path
            d={linePath}
            stroke={lineColor}
            strokeWidth={4}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={pathLength}
            strokeDashoffset={strokeDashoffset}
            opacity={lineProgress > 0 ? 1 : 0}
          />

          {/* X-Axis Labels */}
          {showLabels &&
            data.map((d, i) => {
              const x = indexToX(i);
              return (
                <text
                  key={`x-label-${i}`}
                  x={x}
                  y={padding.top + innerHeight + 30}
                  textAnchor="middle"
                  fontFamily={FONTS.heading}
                  fontSize={24}
                  fontWeight={TEXT_WEIGHTS.bold}
                  fill={labelColor}
                  opacity={axesOpacity}
                    >
                  {d.label}
                </text>
              );
            })}

          {/* Data Point Dots */}
          {showDots &&
            data.map((d, i) => {
              const x = indexToX(i);
              const y = valueToY(d.value);
              const dotOpacity = dataPointAnimations[i].dotProgress;
              const dotScale = interpolate(
                dataPointAnimations[i].dotProgress,
                [0, 1],
                [0.6, 1],
                { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
              );

              return (
                <circle
                  key={`dot-${i}`}
                  cx={x}
                  cy={y}
                  r={10 * dotScale}
                  fill={lineColor}
                  opacity={dotOpacity}
                    />
              );
            })}

          {/* Value Labels Above Dots */}
          {showValues &&
            data.map((d, i) => {
              const x = indexToX(i);
              const y = valueToY(d.value);
              const labelOpacity = dataPointAnimations[i].labelOpacity;
              const displayValue = d.value % 1 === 0
                ? Math.round(d.value).toString()
                : d.value.toFixed(1);

              return (
                <text
                  key={`value-${i}`}
                  x={x}
                  y={y - 22}
                  textAnchor="middle"
                  fontFamily={FONTS.heading}
                  fontSize={26}
                  fill={lineColor}
                  fontWeight={TEXT_WEIGHTS.extraBold}
                  opacity={labelOpacity}
                    >
                  {valuePrefix}
                  {displayValue}
                  {valueSuffix}
                </text>
              );
            })}
        </svg>
      </div>
    </AbsoluteFill>
  );
};
