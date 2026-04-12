import React from "react";
import { AbsoluteFill, Sequence, useCurrentFrame, interpolate } from "remotion";
import { AnimatedChart } from "./components/motion-graphics/AnimatedChart";
import { PieChart } from "./components/motion-graphics/PieChart";
import { LineChart } from "./components/motion-graphics/LineChart";
import { COLORS, FONTS, TEXT_WEIGHTS } from "./components/style-constants";

/**
 * Chart Style Test — 4 charts with caption narration
 * Total: 960 frames = 32s @ 30fps (240 frames per chart = 8s each)
 */

const Caption: React.FC<{ text: string }> = ({ text }) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, 10, 220, 240], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        bottom: 60,
        left: "50%",
        transform: "translateX(-50%)",
        backgroundColor: "rgba(0, 0, 0, 0.85)",
        borderRadius: 14,
        padding: "16px 36px",
        maxWidth: "80%",
        textAlign: "center",
        opacity,
        zIndex: 10,
      }}
    >
      <span
        style={{
          fontSize: 32,
          fontWeight: TEXT_WEIGHTS.bold,
          fontFamily: FONTS.heading,
          color: COLORS.textWhite,
          lineHeight: 1.4,
        }}
      >
        {text}
      </span>
    </div>
  );
};

export const ChartDemo: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bgDark }}>
      {/* ── Bar Chart: AI Adoption by Industry ── */}
      <Sequence from={0} durationInFrames={240} name="Bar Chart">
        <AbsoluteFill>
          <AnimatedChart
            title="AI Adoption by Industry"
            data={[
              { label: "Finance", value: 78 },
              { label: "Healthcare", value: 63 },
              { label: "Retail", value: 51 },
              { label: "Manufacturing", value: 42 },
            ]}
            valueSuffix="%"
            variant="bars"
          />
          <Caption text="Chart test — bars should be large with bold, legible labels and values" />
        </AbsoluteFill>
      </Sequence>

      {/* ── Pie Chart (Donut): Where Teams Spend Time ── */}
      <Sequence from={240} durationInFrames={240} name="Pie Chart (Donut)">
        <AbsoluteFill>
          <PieChart
            title="Where Teams Spend Time"
            data={[
              { label: "Email & Comms", value: 31 },
              { label: "Data Entry", value: 27 },
              { label: "Meetings", value: 22 },
              { label: "Strategy", value: 13 },
              { label: "Creative", value: 7 },
            ]}
            donut
          />
          <Caption text="Pie chart — legend text should be readable at full screen on a phone" />
        </AbsoluteFill>
      </Sequence>

      {/* ── Line Chart: AI Tool ROI Over Time ── */}
      <Sequence from={480} durationInFrames={240} name="Line Chart">
        <AbsoluteFill>
          <LineChart
            title="AI Tool ROI Over 12 Months"
            data={[
              { label: "Month 1", value: 8 },
              { label: "Month 3", value: 23 },
              { label: "Month 6", value: 47 },
              { label: "Month 9", value: 68 },
              { label: "Month 12", value: 91 },
            ]}
            valueSuffix="%"
            showArea
          />
          <Caption text="Line chart — axis labels and data points should be crisp and bold" />
        </AbsoluteFill>
      </Sequence>

      {/* ── Horizontal Bar Chart: Task Automation Potential ── */}
      <Sequence from={720} durationInFrames={240} name="Horizontal Bar Chart">
        <AbsoluteFill>
          <AnimatedChart
            title="Task Automation Potential"
            data={[
              { label: "Data Entry", value: 92 },
              { label: "Scheduling", value: 87 },
              { label: "Email Drafts", value: 74 },
              { label: "Reporting", value: 68 },
            ]}
            valueSuffix="%"
            variant="horizontal"
          />
          <Caption text="Horizontal bars — labels on left, values on right, all bold and readable" />
        </AbsoluteFill>
      </Sequence>
    </AbsoluteFill>
  );
};
