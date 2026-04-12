import React from 'react';
import {
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  spring,
  AbsoluteFill,
} from 'remotion';
import { COLORS, FONTS, TEXT_SIZES, SPRING_CONFIG, TEXT_WEIGHTS } from '../style-constants';

interface KineticTextProps {
  text: string; // full sentence/phrase
  variant?: 'word-pop' | 'line-slide' | 'impact'; // default "word-pop"
  accentColor?: string; // default COLORS.accent
  highlightWords?: number[]; // indices of words to highlight in accent color
}

export const KineticText: React.FC<KineticTextProps> = ({
  text,
  variant = 'word-pop',
  accentColor = COLORS.accent,
  highlightWords = [],
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Guard against empty or whitespace-only text
  if (!text || text.trim().length === 0) {
    return <AbsoluteFill />;
  }

  if (variant === 'word-pop') {
    const words = text.split(' ');

    return (
      <AbsoluteFill
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          alignItems: 'center',
          gap: '0.5em',
          padding: '60px',
          maxWidth: '85%',
        }}
      >
        {words.map((word, idx) => {
          const startFrame = idx * 4;
          const opacity = interpolate(frame, [startFrame, startFrame + 6], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });

          const scale = spring({
            frame: Math.max(0, frame - startFrame),
            fps,
            config: SPRING_CONFIG.pop,
            from: 0,
            to: 1,
          });

          const isHighlighted = highlightWords.includes(idx);
          const wordColor = isHighlighted ? accentColor : COLORS.textWhite;

          return (
            <span
              key={idx}
              style={{
                fontSize: TEXT_SIZES.title,
                fontWeight: TEXT_WEIGHTS.extraBold,
                fontFamily: FONTS.heading,
                color: wordColor,
                opacity,
                transform: `scale(${scale})`,
                transformOrigin: 'center center',
                display: 'inline-block',
                whiteSpace: 'nowrap',
                textShadow: `0 2px 8px rgba(0, 0, 0, 0.5)`,
              }}
            >
              {word}
            </span>
          );
        })}
      </AbsoluteFill>
    );
  }

  if (variant === 'line-slide') {
    // Split text into lines of ~4-5 words each
    const words = text.split(' ');
    const wordsPerLine = 4;
    const lines: string[] = [];

    for (let i = 0; i < words.length; i += wordsPerLine) {
      lines.push(words.slice(i, i + wordsPerLine).join(' '));
    }

    return (
      <AbsoluteFill
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          gap: '0.8em',
          padding: '60px',
          maxWidth: '85%',
        }}
      >
        {lines.map((line, lineIdx) => {
          const startFrame = lineIdx * 8;
          const isOddLine = lineIdx % 2 === 1;
          const slideDistance = 100;

          const opacity = interpolate(frame, [startFrame, startFrame + 8], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });

          const slideX = spring({
            frame: Math.max(0, frame - startFrame),
            fps,
            config: SPRING_CONFIG.snappy,
            from: isOddLine ? -slideDistance : slideDistance,
            to: 0,
          });

          const lineWords = line.split(' ');

          return (
            <div
              key={lineIdx}
              style={{
                opacity,
                transform: `translateX(${slideX}px)`,
                display: 'flex',
                gap: '0.5em',
                justifyContent: 'center',
              }}
            >
              {lineWords.map((word, wordIdx) => {
                let globalWordIdx = 0;
                for (let li = 0; li < lineIdx; li++) {
                  globalWordIdx += lines[li].split(' ').filter(w => w.length > 0).length;
                }
                globalWordIdx += wordIdx;
                const isHighlighted = highlightWords.includes(globalWordIdx);
                const wordColor = isHighlighted ? accentColor : COLORS.textWhite;

                return (
                  <span
                    key={wordIdx}
                    style={{
                      fontSize: TEXT_SIZES.title,
                      fontWeight: TEXT_WEIGHTS.extraBold,
                      fontFamily: FONTS.heading,
                      color: wordColor,
                      display: 'inline-block',
                      whiteSpace: 'nowrap',
                      textShadow: `0 2px 8px rgba(0, 0, 0, 0.5)`,
                    }}
                  >
                    {word}
                  </span>
                );
              })}
            </div>
          );
        })}
      </AbsoluteFill>
    );
  }

  if (variant === 'impact') {
    const opacity = interpolate(frame, [0, 10], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });

    const scale = spring({
      frame,
      fps,
      config: SPRING_CONFIG.bouncy,
      from: 0.3,
      to: 1,
    });

    return (
      <AbsoluteFill
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          padding: '60px',
        }}
      >
        <div
          style={{
            fontSize: TEXT_SIZES.hero,
            fontWeight: TEXT_WEIGHTS.extraBold,
            fontFamily: FONTS.heading,
            color: accentColor,
            opacity,
            transform: `scale(${scale})`,
            transformOrigin: 'center center',
            textAlign: 'center',
            maxWidth: '90%',
            lineHeight: 1.2,
            textShadow: `0 2px 8px rgba(0, 0, 0, 0.5)`,
          }}
        >
          {text}
        </div>
      </AbsoluteFill>
    );
  }

  return null;
};
