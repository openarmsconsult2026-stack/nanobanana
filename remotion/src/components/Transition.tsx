import {
  AbsoluteFill,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { COLORS, FONTS } from './style-constants';

export const TRANSITION_DEFAULTS = {
  crossfade: 15,
  fadeBlack: 20,
  wipeLeft: 20,
  gradientWipe: 25,
  zoomBlur: 20,
  swipeLeft: 20,
  swipeRight: 20,
  iris: 25,
  glitch: 18,
} as const;

export interface TransitionProps {
  type: 'crossfade' | 'fadeBlack' | 'wipeLeft' | 'gradientWipe' | 'zoomBlur' | 'swipeLeft' | 'swipeRight' | 'iris' | 'glitch';
  durationFrames?: number;
}

/**
 * Helper function to calculate the overlap needed for a transition
 * Use this when arranging Sequences to know how much they should overlap
 */
export const getTransitionOverlap = (durationFrames: number): number => {
  return durationFrames;
};

/**
 * Transition component for scene changes in Remotion videos
 * Renders an overlay that animates during the transition duration
 *
 * Usage:
 * - 'crossfade': No visible overlay (handled by overlapping Sequences)
 * - 'fadeBlack': Black fade in/out
 * - 'wipeLeft': Black horizontal wipe from left to right
 * - 'gradientWipe': Brand-colored gradient band sweeps across screen (25 frames default)
 * - 'zoomBlur': Cinematic zoom transition with dark overlay (20 frames default)
 */
export const Transition: React.FC<TransitionProps> = ({
  type,
  durationFrames = TRANSITION_DEFAULTS[type],
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const halfDuration = durationFrames / 2;

  // Crossfade transitions don't need a visible overlay
  // The overlap is handled at the parent level with Sequences
  if (type === 'crossfade') {
    return null;
  }

  if (type === 'fadeBlack') {
    // First half: fade in to black (opacity 0 -> 1)
    // Second half: fade out from black (opacity 1 -> 0)
    const opacity = interpolate(
      frame,
      [0, halfDuration, durationFrames],
      [0, 1, 0],
      {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      }
    );

    return (
      <AbsoluteFill
        style={{
          backgroundColor: '#000000',
          opacity,
        }}
      />
    );
  }

  if (type === 'wipeLeft') {
    // First half: wipe in from left (inset(0 100% 0 0) -> inset(0 0 0 0))
    // Second half: wipe out to right (inset(0 0 0 0) -> inset(0 0 0 100%))
    const rightInset = interpolate(
      frame,
      [0, halfDuration],
      [100, 0],
      {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      }
    );

    const leftInset = interpolate(
      frame,
      [halfDuration, durationFrames],
      [0, 100],
      {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      }
    );

    const clipPathValue =
      frame < halfDuration
        ? `inset(0 ${rightInset}% 0 0)`
        : `inset(0 0 0 ${leftInset}%)`;

    return (
      <AbsoluteFill
        style={{
          backgroundColor: '#000000',
          clipPath: clipPathValue,
        }}
      />
    );
  }

  if (type === 'gradientWipe') {
    // Brand-colored gradient band sweeps across screen from left to right
    // The band is ~30% of screen width with transparent edges
    const bandPosition = interpolate(
      frame,
      [0, durationFrames],
      [-30, 100],
      {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      }
    );

    return (
      <AbsoluteFill
        style={{
          background: `linear-gradient(
            to right,
            rgba(255, 215, 0, 0) 0%,
            rgba(255, 215, 0, 0) calc(${bandPosition}% - 15%),
            rgba(255, 215, 0, 0.9) ${bandPosition}%,
            rgba(255, 215, 0, 0) calc(${bandPosition}% + 15%),
            rgba(255, 215, 0, 0) 100%
          )`,
          pointerEvents: 'none',
        }}
      />
    );
  }

  if (type === 'zoomBlur') {
    const opacity = interpolate(
      frame,
      [0, halfDuration, durationFrames],
      [0, 0.7, 0],
      {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      }
    );

    const scale = interpolate(
      frame,
      [0, halfDuration, durationFrames],
      [1.0, 1.15, 1.0],
      {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      }
    );

    return (
      <AbsoluteFill
        style={{
          backgroundColor: 'rgba(17, 24, 39, 0.8)',
          opacity,
          transform: `scale(${scale})`,
          transformOrigin: 'center',
        }}
      />
    );
  }

  if (type === 'swipeLeft' || type === 'swipeRight') {
    const { width } = useVideoConfig();
    const direction = type === 'swipeLeft' ? -1 : 1;
    const x = interpolate(
      frame,
      [0, halfDuration, durationFrames],
      [direction * width, 0, -direction * width],
      { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
    );

    return (
      <AbsoluteFill
        style={{
          backgroundColor: '#000000',
          transform: `translateX(${x}px)`,
          pointerEvents: 'none',
        }}
      />
    );
  }

  if (type === 'iris') {
    const radius = interpolate(
      frame,
      [0, durationFrames],
      [0, 150],
      { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
    );

    return (
      <AbsoluteFill
        style={{
          backgroundColor: '#000000',
          clipPath: `circle(${radius}% at 50% 50%)`,
          pointerEvents: 'none',
        }}
      />
    );
  }

  if (type === 'glitch') {
    const { height } = useVideoConfig();
    const strips = 5;
    const stripHeight = height / strips;

    return (
      <AbsoluteFill style={{ pointerEvents: 'none', overflow: 'hidden' }}>
        {Array.from({ length: strips }, (_, i) => {
          const phase = i * 1.7;
          const offsetX =
            Math.sin(frame * 0.8 + phase) * 30 +
            Math.cos(frame * 1.3 + phase * 2) * 15;

          const stripOpacity = interpolate(
            frame,
            [0, halfDuration, durationFrames],
            [0, 0.9, 0],
            { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
          );

          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                top: i * stripHeight,
                left: 0,
                width: '100%',
                height: stripHeight,
                backgroundColor: '#000000',
                transform: `translateX(${offsetX}px)`,
                opacity: stripOpacity,
              }}
            />
          );
        })}
      </AbsoluteFill>
    );
  }

  return null;
};
