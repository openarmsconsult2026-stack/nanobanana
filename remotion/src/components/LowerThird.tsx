import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate, spring } from 'remotion';
import { COLORS, FONTS } from './style-constants';

interface LowerThirdProps {
  channelName: string;
  topic: string;
  showFrom?: number;
  hideAt?: number;
}

export const LowerThird: React.FC<LowerThirdProps> = ({
  channelName,
  topic,
  showFrom = 0,
  hideAt,
}) => {
  const frame = useCurrentFrame();
  const { height } = useVideoConfig();

  // Slide in animation: starts at showFrom, completes 20 frames later
  const slideInProgress = Math.max(0, Math.min(1, frame - showFrom) / 20);
  const slideInOffset = spring({
    fps: 30,
    frame: frame - showFrom,
    config: {
      damping: 8,
      mass: 1,
      overshootClamping: false,
      stiffness: 100,
    },
    durationInFrames: 20,
  });

  // Slide out animation: starts at hideAt, completes 20 frames later
  let slideOutOffset = 0;
  if (hideAt !== undefined && frame >= hideAt) {
    slideOutOffset = spring({
      fps: 30,
      frame: frame - hideAt,
      config: {
        damping: 8,
        mass: 1,
        overshootClamping: false,
        stiffness: 100,
      },
      durationInFrames: 20,
    });
  }

  // Calculate final translateY based on animations
  // During slide in: interpolate from 80 to 0
  // During slide out: interpolate from 0 to 80
  let translateY: number;

  if (hideAt !== undefined && frame >= hideAt) {
    // In slide out phase
    translateY = interpolate(slideOutOffset, [0, 1], [0, 80], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
  } else if (frame < showFrom + 20) {
    // In slide in phase
    translateY = interpolate(slideInOffset, [0, 1], [80, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
  } else {
    // Visible and stable
    translateY = 0;
  }

  return (
    <AbsoluteFill
      style={{
        bottom: 0,
        top: 'auto',
        height: 60,
        width: '100%',
        justifyContent: 'space-between',
        alignItems: 'center',
        background: 'rgba(0, 0, 0, 0.85)',
        backgroundImage: `linear-gradient(to bottom, ${COLORS.accent} 3px, transparent 3px)`,
        display: 'flex',
        transform: `translateY(${translateY}px)`,
        paddingLeft: 0,
        paddingRight: 0,
      }}
    >
      {/* Channel Name - Left Side */}
      <div
        style={{
          color: 'white',
          fontSize: 24,
          fontWeight: 'bold',
          fontFamily: FONTS.body,
          paddingLeft: 40,
          flex: 1,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {channelName}
      </div>

      {/* Topic - Right Side */}
      <div
        style={{
          color: COLORS.info,
          fontSize: 22,
          fontWeight: 'normal',
          fontFamily: FONTS.body,
          paddingRight: 40,
          flex: 1,
          textAlign: 'right',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {topic}
      </div>
    </AbsoluteFill>
  );
};
