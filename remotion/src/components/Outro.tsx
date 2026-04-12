import React from "react";
import {
  AbsoluteFill,
  Audio,
  Sequence,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  spring,
  staticFile,
} from "remotion";
import { COLORS, FONTS } from "./style-constants";

interface OutroProps {
  channelName: string;
  nextVideoTitle?: string;
  socialLinks?: string[];
  ctaText?: string;
}

export const Outro: React.FC<OutroProps> = ({
  channelName,
  nextVideoTitle,
  socialLinks = [],
  ctaText = "Subscribe for weekly AI tips for your business",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const totalFrames = 150; // 5 seconds @ 30fps

  // Frames 0-20: Three diamonds fade in
  const diamondsOpacity = interpolate(frame, [0, 20], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Frames 15-40: Channel name fades in
  const channelOpacity = interpolate(frame, [15, 40], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Frames 30-60: CTA text slides up + fades in
  const ctaOpacity = interpolate(frame, [30, 60], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const ctaY = interpolate(frame, [30, 60], [60, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Frames 50-80: Subscribe button springs in (scale 0→1)
  const subscribeSpring = spring({
    fps,
    frame: Math.max(0, frame - 50),
    config: { damping: 10, mass: 1, overshootClamping: true },
    durationInFrames: 30,
  });
  const subscribeOpacity = interpolate(frame, [50, 80], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Frames 70-100: Watch Next card slides in from right
  const watchNextX = interpolate(frame, [70, 100], [400, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const watchNextOpacity = interpolate(frame, [70, 100], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Frames 90-120: Website URL + social links fade in
  const websiteOpacity = interpolate(frame, [90, 120], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Helper: render a single diamond logo
  const renderDiamond = (offsetX: number) => (
    <div
      key={offsetX}
      style={{
        position: "absolute",
        left: `calc(50% + ${offsetX}px)`,
        top: 60,
        width: 40,
        height: 40,
        border: `2px solid ${COLORS.accent}`,
        transform: "translateX(-50%) rotate(45deg)",
        opacity: diamondsOpacity,
      }}
    />
  );

  return (
    <AbsoluteFill style={{
      background: "linear-gradient(145deg, #030712 0%, #0c1222 30%, #0a192f 60%, #071520 100%)",
    }}>
      {/* Subtle grid */}
      <AbsoluteFill style={{
        backgroundImage: `
          linear-gradient(rgba(255,215,0,0.03) 1px, transparent 1px),
          linear-gradient(90deg, rgba(255,215,0,0.03) 1px, transparent 1px)
        `,
        backgroundSize: '80px 80px',
        pointerEvents: 'none',
      }} />
      {/* Glow orb */}
      <div style={{
        position: 'absolute', top: '30%', left: '50%',
        transform: 'translateX(-50%)',
        width: 500, height: 500, borderRadius: '50%',
        background: 'radial-gradient(circle, rgba(255,215,0,0.06) 0%, transparent 70%)',
        filter: 'blur(60px)', pointerEvents: 'none',
      }} />
      {/* Diamonds (top-center, 40-100px) - Frames 0-20 */}
      <div style={{ position: "relative", width: "100%", height: 120 }}>
        {renderDiamond(-50)}
        {renderDiamond(0)}
        {renderDiamond(50)}
      </div>

      {/* Channel Name (top area, ~100-150px) - Frames 15-40 */}
      {/* "OPEN ARMS" bold white, "CONSULTING" teal smaller */}
      <div
        style={{
          position: "absolute",
          top: 110,
          left: 0,
          right: 0,
          textAlign: "center",
          opacity: channelOpacity,
        }}
      >
        <div
          style={{
            fontSize: 24,
            fontWeight: "bold",
            color: "white",
            letterSpacing: 6,
            fontFamily: FONTS.heading,
            margin: 0,
            padding: 0,
          }}
        >
          OPEN ARMS
        </div>
        <div
          style={{
            fontSize: 12,
            fontWeight: 600,
            color: COLORS.info,
            letterSpacing: 8,
            fontFamily: FONTS.heading,
            margin: "4px 0 0 0",
            padding: 0,
          }}
        >
          CONSULTING
        </div>
      </div>

      {/* CTA Text (centered vertically ~35% from top, 280-380px) - Frames 30-60 (slides up + fades) */}
      <div
        style={{
          position: "absolute",
          top: "35%",
          left: 0,
          right: 0,
          textAlign: "center",
          opacity: ctaOpacity,
          transform: `translateY(${ctaY}px)`,
        }}
      >
        <p
          style={{
            fontSize: 40,
            fontWeight: "bold",
            color: "white",
            fontFamily: FONTS.heading,
            margin: 0,
            padding: "0 40px",
            lineHeight: 1.4,
            maxWidth: "70%",
            marginLeft: "auto",
            marginRight: "auto",
          }}
        >
          {ctaText}
        </p>
        {/* Subtle line below CTA */}
        <div
          style={{
            width: 120,
            height: 2,
            backgroundColor: COLORS.accent,
            margin: "24px auto 0",
            opacity: ctaOpacity,
          }}
        />
      </div>

      {/* Subscribe Button (below CTA ~55% from top) - Frames 50-80 (spring scale + fade) */}
      <div
        style={{
          position: "absolute",
          top: "55%",
          left: "50%",
          transform: `translateX(-50%) scale(${subscribeSpring})`,
          opacity: subscribeOpacity,
        }}
      >
        <div
          style={{
            backgroundColor: "#FF0000",
            borderRadius: "50px",
            padding: "12px 36px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            boxShadow: "0 8px 24px rgba(255, 0, 0, 0.3)",
          }}
        >
          <span
            style={{
              fontSize: 24,
              fontWeight: "bold",
              color: "white",
              fontFamily: FONTS.heading,
              margin: 0,
              padding: 0,
            }}
          >
            SUBSCRIBE
          </span>
          <span
            style={{
              fontSize: 24,
              margin: 0,
              padding: 0,
            }}
          >
            🔔
          </span>
        </div>
      </div>

      {/* Watch Next Card (bottom-right, bottom: 100px) - Frames 70-100 (slide in from right + fade) */}
      {nextVideoTitle && (
        <div
          style={{
            position: "absolute",
            bottom: 100,
            right: 0,
            transform: `translateX(${watchNextX}px)`,
            opacity: watchNextOpacity,
          }}
        >
          <div
            style={{
              backgroundColor: "rgba(255, 255, 255, 0.08)",
              borderRadius: 16,
              padding: 24,
              marginRight: 40,
              maxWidth: 340,
              backdropFilter: "blur(10px)",
              border: `1px solid rgba(255, 215, 0, 0.2)`,
            }}
          >
            <p
              style={{
                fontSize: 12,
                color: "rgba(255, 255, 255, 0.7)",
                margin: "0 0 12px 0",
                padding: 0,
                fontFamily: FONTS.body,
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: 1,
              }}
            >
              Watch Next
            </p>
            <p
              style={{
                fontSize: 18,
                fontWeight: "bold",
                color: "white",
                margin: 0,
                padding: 0,
                fontFamily: FONTS.heading,
                lineHeight: 1.4,
              }}
            >
              {nextVideoTitle}
            </p>
          </div>
        </div>
      )}

      {/* Bell sound when subscribe button appears */}
      <Sequence from={50} durationInFrames={30}>
        <Audio src={staticFile("sounds/bell.wav")} volume={0.7} />
      </Sequence>

      {/* Website URL + Social Links (bottom: 30px) - Frames 90-120 (fade in) */}
      <div
        style={{
          position: "absolute",
          bottom: 30,
          left: 0,
          right: 0,
          textAlign: "center",
          opacity: websiteOpacity,
          fontFamily: FONTS.body,
        }}
      >
        {/* Website URL */}
        <p
          style={{
            fontSize: 22,
            fontWeight: 600,
            color: COLORS.accent,
            margin: "0 0 12px 0",
            padding: 0,
          }}
        >
          openarmsconsult.com
        </p>

        {/* Social Links (if provided) */}
        {socialLinks && socialLinks.length > 0 && (
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              gap: 24,
              flexWrap: "wrap",
            }}
          >
            {socialLinks.map((link, index) => (
              <span
                key={index}
                style={{
                  fontSize: 14,
                  color: "rgba(255, 255, 255, 0.7)",
                  fontWeight: 500,
                }}
              >
                {link}
              </span>
            ))}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
