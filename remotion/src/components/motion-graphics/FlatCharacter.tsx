import React from 'react';
import { useCurrentFrame, interpolate, spring } from 'remotion';
import { COLORS, SPRING_CONFIG } from '../style-constants';

interface FlatCharacterProps {
  pose: 'standing' | 'pointing-right' | 'thinking' | 'celebrating';
  skinTone?: string;       // default "#F4C28F"
  shirtColor?: string;     // default COLORS.info (#1E90FF)
  pantsColor?: string;     // default COLORS.bgDark (#1B1D2A)
  scale?: number;          // default 1
  flipX?: boolean;         // mirror horizontally
}

/**
 * FlatCharacter — Infographics Show–style flat 2D character
 * Simple geometric SVG shapes with expressive poses and subtle idle animation
 */
export const FlatCharacter: React.FC<FlatCharacterProps> = ({
  pose = 'standing',
  skinTone = '#F4C28F',
  shirtColor = COLORS.info,
  pantsColor = COLORS.bgDark,
  scale = 1,
  flipX = false,
}) => {
  const frame = useCurrentFrame();

  // Fade in over first 8 frames (opacity 0→1)
  const fadeIn = interpolate(frame, [0, 8], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Bounce entrance: scale 0.9→1.0 via spring over 20 frames
  const bounceScale = spring({
    frame: Math.min(frame, 20),
    fps: 30,
    config: SPRING_CONFIG.bouncy,
    from: 0.9,
    to: 1,
  });

  // Idle bobbing animation: gentle vertical oscillation (2px range, 60 frame cycle)
  // Uses sine wave for smooth, looping motion
  const idleY = Math.sin((frame / 60) * Math.PI * 2) * 2;

  // Composite scale from fade-in and bounce
  const compositeScale = fadeIn * bounceScale;

  // SVG viewport: 200x240 for character with some breathing room
  const viewBoxWidth = 200;
  const viewBoxHeight = 240;

  // Center positions (before scale/flip)
  const centerX = viewBoxWidth / 2;
  const centerY = viewBoxHeight / 2 + idleY;

  // Head dimensions
  const headRadius = 30;
  const headY = centerY - 55;

  // Body dimensions
  const bodyWidth = 50;
  const bodyHeight = 60;
  const bodyX = centerX - bodyWidth / 2;
  const bodyY = headY + headRadius + 5; // Positioned just below head

  // Leg dimensions
  const legWidth = 12;
  const legHeight = 40;
  const leftLegX = bodyX + 12;
  const rightLegX = bodyX + bodyWidth - 12 - legWidth;
  const legY = bodyY + bodyHeight + 2;

  // Render different poses by adjusting arm/hand positions
  const renderArms = () => {
    switch (pose) {
      case 'standing': {
        // Arms at sides
        return (
          <>
            {/* Left arm */}
            <rect
              x={bodyX - 15}
              y={bodyY + 10}
              width={15}
              height={10}
              rx={5}
              fill={skinTone}
              stroke={COLORS.textDark}
              strokeWidth="2"
            />
            {/* Right arm */}
            <rect
              x={bodyX + bodyWidth}
              y={bodyY + 10}
              width={15}
              height={10}
              rx={5}
              fill={skinTone}
              stroke={COLORS.textDark}
              strokeWidth="2"
            />
          </>
        );
      }

      case 'pointing-right': {
        // Right arm extended to the right, left arm at side
        return (
          <>
            {/* Left arm at side */}
            <rect
              x={bodyX - 15}
              y={bodyY + 10}
              width={15}
              height={10}
              rx={5}
              fill={skinTone}
              stroke={COLORS.textDark}
              strokeWidth="2"
            />
            {/* Right arm extended horizontally */}
            <g>
              <rect
                x={bodyX + bodyWidth}
                y={bodyY + 15}
                width={45}
                height={10}
                rx={5}
                fill={skinTone}
                stroke={COLORS.textDark}
                strokeWidth="2"
              />
              {/* Pointing hand/circle at end */}
              <circle
                cx={bodyX + bodyWidth + 50}
                cy={bodyY + 20}
                r={8}
                fill={skinTone}
                stroke={COLORS.textDark}
                strokeWidth="2"
              />
            </g>
          </>
        );
      }

      case 'thinking': {
        // Left hand near chin, head tilted slightly
        return (
          <>
            {/* Left arm up to chin */}
            <g>
              <line
                x1={bodyX - 5}
                y1={bodyY + 10}
                x2={centerX - 20}
                y2={headY - 10}
                stroke={skinTone}
                strokeWidth="10"
                strokeLinecap="round"
              />
              {/* Hand as circle near chin */}
              <circle
                cx={centerX - 22}
                cy={headY - 8}
                r={8}
                fill={skinTone}
                stroke={COLORS.textDark}
                strokeWidth="2"
              />
            </g>
            {/* Right arm at side */}
            <rect
              x={bodyX + bodyWidth}
              y={bodyY + 10}
              width={15}
              height={10}
              rx={5}
              fill={skinTone}
              stroke={COLORS.textDark}
              strokeWidth="2"
            />
          </>
        );
      }

      case 'celebrating': {
        // Both arms raised up in celebration
        return (
          <>
            {/* Left arm raised */}
            <g>
              <line
                x1={bodyX + 8}
                y1={bodyY + 5}
                x2={bodyX - 15}
                y2={bodyY - 35}
                stroke={skinTone}
                strokeWidth="10"
                strokeLinecap="round"
              />
              <circle
                cx={bodyX - 20}
                cy={bodyY - 40}
                r={8}
                fill={skinTone}
                stroke={COLORS.textDark}
                strokeWidth="2"
              />
            </g>
            {/* Right arm raised */}
            <g>
              <line
                x1={bodyX + bodyWidth - 8}
                y1={bodyY + 5}
                x2={bodyX + bodyWidth + 15}
                y2={bodyY - 35}
                stroke={skinTone}
                strokeWidth="10"
                strokeLinecap="round"
              />
              <circle
                cx={bodyX + bodyWidth + 20}
                cy={bodyY - 40}
                r={8}
                fill={skinTone}
                stroke={COLORS.textDark}
                strokeWidth="2"
              />
            </g>
          </>
        );
      }

      default:
        return null;
    }
  };

  // Thinking pose uses head tilt
  const headRotation = pose === 'thinking' ? -8 : 0;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: fadeIn,
      }}
    >
      <svg
        viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
        width={viewBoxWidth * scale * compositeScale}
        height={viewBoxHeight * scale * compositeScale}
        style={{
          transform: flipX ? 'scaleX(-1)' : 'scaleX(1)',
        }}
      >
        {/* Legs */}
        {/* Left leg */}
        <rect
          x={leftLegX}
          y={legY}
          width={legWidth}
          height={legHeight}
          rx={6}
          fill={pantsColor}
          stroke={COLORS.textDark}
          strokeWidth="2"
        />
        {/* Right leg */}
        <rect
          x={rightLegX}
          y={legY}
          width={legWidth}
          height={legHeight}
          rx={6}
          fill={pantsColor}
          stroke={COLORS.textDark}
          strokeWidth="2"
        />

        {/* Body */}
        <rect
          x={bodyX}
          y={bodyY}
          width={bodyWidth}
          height={bodyHeight}
          rx={8}
          fill={shirtColor}
          stroke={COLORS.textDark}
          strokeWidth="2"
        />

        {/* Arms (pose-dependent) */}
        {renderArms()}

        {/* Head */}
        <g
          transform={`translate(${centerX}, ${headY}) rotate(${headRotation})`}
        >
          <circle
            cx={0}
            cy={0}
            r={headRadius}
            fill={skinTone}
            stroke={COLORS.textDark}
            strokeWidth="2"
          />

          {/* Eyes */}
          {/* Left eye */}
          <circle
            cx={-10}
            cy={-8}
            r={3}
            fill={COLORS.textDark}
          />
          {/* Right eye */}
          <circle
            cx={10}
            cy={-8}
            r={3}
            fill={COLORS.textDark}
          />

          {/* Smile arc */}
          <path
            d="M -12 0 Q 0 8 12 0"
            stroke={COLORS.textDark}
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
          />
        </g>
      </svg>
    </div>
  );
};
