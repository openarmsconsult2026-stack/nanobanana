import React from 'react';
import {
  AbsoluteFill,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  spring,
} from 'remotion';
import { noise2D } from '@remotion/noise';
import { COLORS, FONTS, TEXT_SIZES } from './style-constants';

interface IntroProps {
  channelName: string;
  videoTitle: string;
  subtitle?: string;
  hookText?: string;
  durationFrames?: number;
}

// Deterministic particle field for intro visual energy
const IntroParticles: React.FC = () => {
  const frame = useCurrentFrame();
  const count = 50;

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      {Array.from({ length: count }, (_, i) => {
        const baseX = interpolate(noise2D('ix', i, 0), [-1, 1], [0, 1920]);
        const baseY = interpolate(noise2D('iy', i, 0), [-1, 1], [0, 1080]);
        const size = interpolate(noise2D('is', i, 0), [-1, 1], [2, 6]);
        const dx = noise2D('imx', i, frame * 0.008) * 30;
        const dy = noise2D('imy', i, frame * 0.008) * 30;
        const alpha = interpolate(noise2D('ia', i, 0), [-1, 1], [0.15, 0.4]);
        const isCyan = i % 8 < 2;

        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: baseX + dx,
              top: baseY + dy,
              width: size,
              height: size,
              borderRadius: '50%',
              backgroundColor: isCyan ? COLORS.accent : 'white',
              opacity: alpha,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

export const Intro: React.FC<IntroProps> = ({
  channelName,
  videoTitle,
  subtitle,
  hookText = "What if AI could run half your business?",
  durationFrames = 240,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Dynamic phase timing based on actual duration
  // Phase 1 (Hook): 0% - 50% of intro
  // Phase 2 (Brand): 40% - 70% of intro
  // Phase 3 (Title): 60% - 100% of intro
  const p1End = Math.round(durationFrames * 0.50);
  const p2Start = Math.round(durationFrames * 0.40);
  const p2End = Math.round(durationFrames * 0.70);
  const p3Start = Math.round(durationFrames * 0.60);

  // Animated gradient angle for living background
  const gradAngle = interpolate(frame, [0, durationFrames], [135, 165], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // ============================================
  // PHASE 1 (Hook): Words stagger in, stay visible until p1End
  // ============================================
  const safeHookText = hookText ?? "What if AI could run half your business?";
  const words = safeHookText.split(' ');
  // Spread word entrances across first 40% of hook phase
  const wordSpacing = Math.max(3, Math.floor((p1End * 0.4) / Math.max(words.length, 1)));

  const wordOpacities = words.map((_, idx) => {
    const startFrame = idx * wordSpacing;
    return interpolate(frame, [startFrame, startFrame + 6], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
  });

  const wordScales = words.map((_, idx) => {
    const startFrame = idx * wordSpacing;
    return interpolate(frame, [startFrame, startFrame + 6], [1.15, 1.0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
  });

  // Fade out hook near end of phase 1
  const hookFadeOut = interpolate(frame, [p1End - 15, p1End], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // ============================================
  // PHASE 2 (Brand): diamonds + text
  // ============================================
  const diamond1Opacity = interpolate(frame, [p2Start, p2Start + 10], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  });
  const diamond1Scale = spring({
    frame: Math.max(0, frame - p2Start), fps,
    config: { damping: 12, stiffness: 200 }, from: 0.3, to: 1,
  });
  const diamond2Opacity = interpolate(frame, [p2Start + 4, p2Start + 14], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  });
  const diamond2Scale = spring({
    frame: Math.max(0, frame - (p2Start + 4)), fps,
    config: { damping: 12, stiffness: 200 }, from: 0.3, to: 1,
  });
  const diamond3Opacity = interpolate(frame, [p2Start + 8, p2Start + 18], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  });
  const diamond3Scale = spring({
    frame: Math.max(0, frame - (p2Start + 8)), fps,
    config: { damping: 12, stiffness: 200 }, from: 0.3, to: 1,
  });

  const openArmsOpacity = interpolate(frame, [p2Start + 12, p2Start + 22], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  });
  const consultingOpacity = interpolate(frame, [p2Start + 17, p2Start + 27], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  });
  const lineWidth = interpolate(frame, [p2Start + 15, p2Start + 33], [0, 160], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  });

  // ============================================
  // PHASE 3 (Title): Title + subtitle, stays until end
  // ============================================
  const titleOpacity = interpolate(frame, [p3Start, p3Start + 15], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  });
  const titleY = spring({
    frame: Math.max(0, frame - p3Start), fps,
    config: { damping: 14, stiffness: 160 }, from: 30, to: 0,
  });
  const subtitleOpacity = interpolate(frame, [p3Start + 10, p3Start + 25], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  });

  // Glow pulse on diamonds
  const glowPulse = interpolate(
    frame % 60, [0, 30, 60], [0.3, 0.7, 0.3],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      {/* Animated dark gradient background — NOT solid black */}
      <AbsoluteFill
        style={{
          background: `linear-gradient(${gradAngle}deg, #030712 0%, #0c1222 30%, #0a192f 60%, #071520 100%)`,
        }}
      />

      {/* Subtle grid pattern for depth */}
      <AbsoluteFill
        style={{
          backgroundImage: `
            linear-gradient(rgba(255,215,0,0.03) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,215,0,0.03) 1px, transparent 1px)
          `,
          backgroundSize: '80px 80px',
          opacity: interpolate(frame, [0, 30], [0, 1], {
            extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
          }),
        }}
      />

      {/* Floating particles */}
      <IntroParticles />

      {/* Accent glow orbs */}
      <div style={{
        position: 'absolute', top: '20%', left: '15%',
        width: 400, height: 400, borderRadius: '50%',
        background: `radial-gradient(circle, rgba(255,215,0,0.08) 0%, transparent 70%)`,
        filter: 'blur(60px)',
        opacity: interpolate(frame, [0, 40], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }),
      }} />
      <div style={{
        position: 'absolute', bottom: '10%', right: '20%',
        width: 300, height: 300, borderRadius: '50%',
        background: `radial-gradient(circle, rgba(30,144,255,0.06) 0%, transparent 70%)`,
        filter: 'blur(50px)',
        opacity: interpolate(frame, [20, 50], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }),
      }} />

      {/* PHASE 1: THE HOOK */}
      <div
        style={{
          position: 'absolute',
          top: '50%', left: '50%',
          transform: 'translate(-50%, -50%)',
          opacity: hookFadeOut,
          display: 'flex', flexWrap: 'wrap',
          justifyContent: 'center', alignItems: 'center',
          gap: '0.4em', maxWidth: '80%', textAlign: 'center',
        }}
      >
        {words.map((word, idx) => (
          <span
            key={idx}
            style={{
              fontSize: TEXT_SIZES.title, fontWeight: 800,
              color: COLORS.textWhite, fontFamily: FONTS.heading,
              opacity: wordOpacities[idx],
              transform: `scale(${wordScales[idx]})`,
              transformOrigin: 'center center',
              display: 'inline-block', whiteSpace: 'nowrap',
              textShadow: `0 0 30px rgba(255,215,0,0.3)`,
            }}
          >
            {word}
          </span>
        ))}
      </div>

      {/* PHASE 2-4: BRAND + TITLE */}
      <div
        style={{
          position: 'relative', width: '100%', height: '100%',
          display: 'flex', flexDirection: 'column',
          justifyContent: 'center', alignItems: 'center',
        }}
      >
        {/* Diamonds with glow */}
        <div style={{
          position: 'absolute', top: '35%',
          display: 'flex', justifyContent: 'center', alignItems: 'center',
          gap: 20, transform: 'translateY(-50%)',
        }}>
          {[
            { opacity: diamond1Opacity, scale: diamond1Scale },
            { opacity: diamond2Opacity, scale: diamond2Scale },
            { opacity: diamond3Opacity, scale: diamond3Scale },
          ].map((d, i) => (
            <div key={i} style={{
              width: 28, height: 28,
              border: `2px solid ${COLORS.accent}`,
              transform: `rotate(45deg) scale(${d.scale})`,
              opacity: d.opacity,
              boxShadow: `0 0 ${12 * glowPulse}px rgba(255,215,0,${0.4 * glowPulse})`,
            }} />
          ))}
        </div>

        {/* Logo Text */}
        <div style={{
          position: 'absolute', top: '42%',
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2,
        }}>
          <div style={{
            fontSize: 24, fontWeight: 800, color: COLORS.textWhite,
            letterSpacing: 6, textTransform: 'uppercase',
            opacity: openArmsOpacity, fontFamily: FONTS.heading,
          }}>
            OPEN ARMS
          </div>
          <div style={{
            fontSize: 12, fontWeight: 400, color: COLORS.info,
            letterSpacing: 8, textTransform: 'uppercase',
            opacity: consultingOpacity, fontFamily: FONTS.body,
          }}>
            CONSULTING
          </div>
        </div>

        {/* Line */}
        <div style={{
          position: 'absolute', top: '49%',
          width: lineWidth, height: 2,
          backgroundColor: COLORS.accent,
          boxShadow: `0 0 10px rgba(255,215,0,0.5)`,
        }} />

        {/* Video Title */}
        <div style={{
          position: 'absolute', top: '55%', left: '50%',
          transform: `translate(-50%, calc(-50% + ${titleY}px))`,
          opacity: titleOpacity,
          color: COLORS.textWhite, fontSize: TEXT_SIZES.heading, fontWeight: 800,
          textAlign: 'center', maxWidth: '80%', lineHeight: 1.2,
          fontFamily: FONTS.heading,
          textShadow: `0 0 20px rgba(255,215,0,0.2)`,
        }}>
          {videoTitle}
        </div>

        {subtitle && (
          <div style={{
            position: 'absolute', top: '65%',
            opacity: subtitleOpacity, color: COLORS.textMuted,
            fontSize: 26, fontWeight: 400, textAlign: 'center',
            maxWidth: '85%', fontFamily: FONTS.body,
          }}>
            {subtitle}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
