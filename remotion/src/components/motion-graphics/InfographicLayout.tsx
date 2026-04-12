import React from "react";
import {
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  spring,
  AbsoluteFill,
} from "remotion";
import {
  COLORS,
  FONTS,
  TEXT_SIZES,
  SPRING_CONFIG,
  ANIM,
} from "../style-constants";

export interface InfographicStep {
  icon: string; // emoji or unicode
  label: string; // step title
  detail?: string; // optional description
}

export interface InfographicLayoutProps {
  title: string;
  steps: InfographicStep[];
  layout?: "horizontal" | "vertical";
  accentColor?: string;
  showConnectors?: boolean;
}

export const InfographicLayout: React.FC<InfographicLayoutProps> = ({
  title,
  steps,
  layout = "horizontal",
  accentColor = COLORS.accent,
  showConnectors = true,
}) => {
  if (!steps || steps.length === 0) {
    return <AbsoluteFill />;
  }

  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();

  // Title animation: fade in frames 0-8
  const titleOpacity = interpolate(frame, [0, ANIM.fadeIn], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Helper: stagger animation for each step
  const getStepStartFrame = (stepIndex: number) =>
    ANIM.fadeIn + stepIndex * ANIM.stagger;

  const getStepOpacity = (stepIndex: number) => {
    const startFrame = getStepStartFrame(stepIndex);
    return interpolate(frame, [startFrame, startFrame + ANIM.slideIn], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  };

  const getStepScale = (stepIndex: number) => {
    const startFrame = getStepStartFrame(stepIndex);
    const config = SPRING_CONFIG.snappy;
    return spring({
      frame: frame - startFrame,
      fps: 30,
      config,
      from: 0.8,
      to: 1,
    });
  };

  const getStepYOffset = (stepIndex: number) => {
    const startFrame = getStepStartFrame(stepIndex);
    return interpolate(
      frame,
      [startFrame, startFrame + ANIM.slideIn],
      [30, 0],
      {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      }
    );
  };

  // Connector animation: draw in after both connected steps are visible
  const getConnectorOpacity = (connectorIndex: number) => {
    const step1 = connectorIndex;
    const step2 = connectorIndex + 1;
    const startFrame = getStepStartFrame(step2);
    return interpolate(frame, [startFrame, startFrame + ANIM.stagger], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  };

  const contentTopOffset = 150;
  const contentLeft = 60;
  const contentRight = width - 60;
  const availableWidth = contentRight - contentLeft;
  const availableHeight = height - contentTopOffset - 80;

  // Layout: horizontal
  if (layout === "horizontal") {
    const stepCount = steps.length;
    const stepWidth = availableWidth / stepCount;
    const stepSpacingX = stepWidth;

    return (
      <AbsoluteFill style={{ backgroundColor: COLORS.bgDark }}>
        {/* Title */}
        <div
          style={{
            position: "absolute",
            top: 50,
            left: 0,
            right: 0,
            textAlign: "center",
            opacity: titleOpacity,
          }}
        >
          <h1
            style={{
              fontSize: TEXT_SIZES.heading,
              fontFamily: FONTS.heading,
              fontWeight: 700,
              color: accentColor,
              margin: 0,
              letterSpacing: -1,
            }}
          >
            {title}
          </h1>
        </div>

        {/* Steps Container */}
        <div
          style={{
            position: "absolute",
            top: contentTopOffset,
            left: contentLeft,
            width: availableWidth,
            height: availableHeight,
            display: "flex",
            justifyContent: "space-around",
            alignItems: "center",
          }}
        >
          {steps.map((step, idx) => {
            const opacity = getStepOpacity(idx);
            const scale = getStepScale(idx);
            const yOffset = getStepYOffset(idx);

            return (
              <React.Fragment key={idx}>
                {/* Connector before this step (if not first) */}
                {idx > 0 && showConnectors && (
                  <div
                    style={{
                      position: "absolute",
                      left: contentLeft + (idx * stepSpacingX) - 30,
                      top: contentTopOffset + availableHeight / 2 - 15,
                      width: 60,
                      height: 30,
                      opacity: getConnectorOpacity(idx - 1),
                    }}
                  >
                    <svg
                      width={60}
                      height={30}
                      viewBox="0 0 60 30"
                      style={{ overflow: "visible" }}
                    >
                      {/* Dashed line */}
                      <line
                        x1={0}
                        y1={15}
                        x2={45}
                        y2={15}
                        stroke={accentColor}
                        strokeWidth={2}
                        strokeDasharray="5,5"
                      />
                      {/* Arrow */}
                      <polygon
                        points="60,15 50,10 50,20"
                        fill={accentColor}
                      />
                    </svg>
                  </div>
                )}

                {/* Step Card */}
                <div
                  style={{
                    position: "relative",
                    width: 160,
                    textAlign: "center",
                    opacity,
                    transform: `scale(${scale}) translateY(${yOffset}px)`,
                    transformOrigin: "center",
                  }}
                >
                  {/* Step background card */}
                  <div
                    style={{
                      padding: 24,
                      borderRadius: 12,
                      backgroundColor: "rgba(255, 255, 255, 0.06)",
                      border: `1px solid ${COLORS.borderLight}`,
                      minHeight: 200,
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "center",
                      alignItems: "center",
                    }}
                  >
                    {/* Icon */}
                    <div
                      style={{
                        fontSize: 48,
                        marginBottom: 12,
                        lineHeight: 1,
                      }}
                    >
                      {step.icon}
                    </div>

                    {/* Label */}
                    <h2
                      style={{
                        fontSize: TEXT_SIZES.body,
                        fontFamily: FONTS.heading,
                        fontWeight: 700,
                        color: COLORS.textWhite,
                        margin: "8px 0",
                        letterSpacing: -0.5,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        display: "-webkit-box",
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: "vertical" as const,
                      }}
                    >
                      {step.label}
                    </h2>

                    {/* Detail (optional) */}
                    {step.detail && (
                      <p
                        style={{
                          fontSize: TEXT_SIZES.label,
                          fontFamily: FONTS.body,
                          fontWeight: 400,
                          color: COLORS.textMuted,
                          margin: "8px 0 0 0",
                          lineHeight: 1.4,
                        }}
                      >
                        {step.detail}
                      </p>
                    )}
                  </div>
                </div>
              </React.Fragment>
            );
          })}
        </div>
      </AbsoluteFill>
    );
  }

  // Layout: vertical
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bgDark }}>
      {/* Title */}
      <div
        style={{
          position: "absolute",
          top: 50,
          left: 0,
          right: 0,
          textAlign: "center",
          opacity: titleOpacity,
        }}
      >
        <h1
          style={{
            fontSize: TEXT_SIZES.heading,
            fontFamily: FONTS.heading,
            fontWeight: 700,
            color: accentColor,
            margin: 0,
            letterSpacing: -1,
          }}
        >
          {title}
        </h1>
      </div>

      {/* Steps Container */}
      <div
        style={{
          position: "absolute",
          top: contentTopOffset,
          left: 0,
          right: 0,
          height: availableHeight,
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-start",
          alignItems: "center",
          paddingLeft: 60,
          paddingRight: 60,
          gap: 20,
        }}
      >
        {steps.map((step, idx) => {
          const opacity = getStepOpacity(idx);
          const scale = getStepScale(idx);
          const yOffset = getStepYOffset(idx);

          return (
            <React.Fragment key={idx}>
              {/* Vertical connector before this step (if not first) */}
              {idx > 0 && showConnectors && (
                <div
                  style={{
                    width: 3,
                    height: 20,
                    backgroundColor: accentColor,
                    opacity: getConnectorOpacity(idx - 1),
                  }}
                />
              )}

              {/* Step Card */}
              <div
                style={{
                  width: "100%",
                  maxWidth: 400,
                  textAlign: "center",
                  opacity,
                  transform: `scale(${scale}) translateY(${yOffset}px)`,
                  transformOrigin: "center",
                }}
              >
                {/* Step background card */}
                <div
                  style={{
                    padding: 24,
                    borderRadius: 12,
                    backgroundColor: "rgba(255, 255, 255, 0.06)",
                    border: `1px solid ${COLORS.borderLight}`,
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "center",
                    alignItems: "center",
                  }}
                >
                  {/* Icon */}
                  <div
                    style={{
                      fontSize: 48,
                      marginBottom: 12,
                      lineHeight: 1,
                    }}
                  >
                    {step.icon}
                  </div>

                  {/* Label */}
                  <h2
                    style={{
                      fontSize: TEXT_SIZES.body,
                      fontFamily: FONTS.heading,
                      fontWeight: 700,
                      color: COLORS.textWhite,
                      margin: "8px 0",
                      letterSpacing: -0.5,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      display: "-webkit-box",
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: "vertical" as const,
                    }}
                  >
                    {step.label}
                  </h2>

                  {/* Detail (optional) */}
                  {step.detail && (
                    <p
                      style={{
                        fontSize: TEXT_SIZES.label,
                        fontFamily: FONTS.body,
                        fontWeight: 400,
                        color: COLORS.textMuted,
                        margin: "8px 0 0 0",
                        lineHeight: 1.4,
                      }}
                    >
                      {step.detail}
                    </p>
                  )}
                </div>
              </div>
            </React.Fragment>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
