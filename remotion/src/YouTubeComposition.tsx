import React from "react";
import {
  AbsoluteFill,
  OffthreadVideo,
  Audio,
  Sequence,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
} from "remotion";
import {
  resolveUrl,
  KenBurnsImage,
  ChunkedCaptionOverlay,
  type GlobalCaption,
} from "./components/shared";
import { Intro } from "./components/Intro";
import { Outro } from "./components/Outro";
import { ChapterMarker } from "./components/ChapterMarker";
import { TextOverlay } from "./components/TextOverlay";
import { LowerThird } from "./components/LowerThird";
import { Transition } from "./components/Transition";
import { MotionGraphic, type MotionGraphicVariant, type ChartDataItem } from "./components/MotionGraphic";
import { FilmGrain } from "./components/motion-graphics/FilmGrain";
import { ParticleField } from "./components/motion-graphics/ParticleField";
import { SCENE_BACKGROUNDS, COLORS } from "./components/style-constants";

// ── Type Definitions ──

interface TimelineClip {
  id: string;
  sceneIndex: number;
  trackId: string;
  startTime: number;
  endTime: number;
  trimIn: number;
  trimOut: number;
  label: string;
  imageUrl?: string;
  videoUrl?: string;
  audioUrl?: string;
  thumbnailUrl?: string;
  color?: string;
  sceneType?: "people" | "environment" | "action" | "cta";
}

interface TimelineTrack {
  id: string;
  type: string;
  label: string;
  clips: TimelineClip[];
  muted?: boolean;
  volume?: number;
}

interface CaptionEntry {
  id: string;
  text: string;
  startTime: number;
  endTime: number;
}

interface VoiceoverScript {
  sceneIndex: number;
  text: string;
  audioUrl?: string;
  durationSeconds?: number;
  captions?: CaptionEntry[];
}

interface ChapterDef {
  title: string;
  startTime: number;
}

interface TextOverlayDef {
  text: string | string[];
  variant: "heading" | "bullet-list" | "stat-callout" | "quote";
  position?: "center" | "top-left" | "top-right" | "bottom-left" | "bottom-right";
  animationStyle?: "slide-up" | "slide-left" | "fade" | "spring-in";
  startTime: number;
  duration: number;
}

interface MotionGraphicDef {
  variant: MotionGraphicVariant;
  title: string;
  items?: string[];
  statValue?: string;
  statLabel?: string;
  beforeText?: string;
  afterText?: string;
  icon?: string;
  position?: "center" | "left" | "right";
  accentColor?: string;
  startTime: number;
  duration: number;
  textAnimation?: "slide-up" | "scale-pop" | "fade-rotate";
  glowVariant?: "neon" | "soft" | "electric";
  chartData?: ChartDataItem[];
  chartDirection?: "bars" | "horizontal";
  donut?: boolean;
  valuePrefix?: string;
  valueSuffix?: string;
  sceneType?: "character" | "data" | "infographic" | "illustration" | "kinetic-text";
  characterPose?: "standing" | "pointing-right" | "thinking" | "celebrating";
  infographicSteps?: { icon: string; label: string; detail?: string }[];
  infographicLayout?: "horizontal" | "vertical";
  kineticVariant?: "word-pop" | "line-slide" | "impact";
  highlightWords?: number[];
  excalidrawElements?: {
    type: string;
    x: number;
    y: number;
    width: number;
    height: number;
    text?: string;
    strokeColor?: string;
    backgroundColor?: string;
  }[];
}

interface YouTubeTimeline {
  version: number;
  totalDuration: number;
  framesPerSecond: number;
  tracks: TimelineTrack[];
  voiceoverScripts: VoiceoverScript[];
  backgroundMusicUrl?: string;
  backgroundMusicVolume?: number;
  // YouTube-specific fields
  intro: {
    channelName: string;
    videoTitle: string;
    subtitle?: string;
    hookText?: string;
    durationSeconds?: number;
    hookAudioUrl?: string;
    hookAudioDuration?: number;
  };
  outro: {
    channelName: string;
    nextVideoTitle?: string;
    socialLinks?: string[];
    ctaText?: string;
    ctaAudioUrl?: string;
    ctaDurationSeconds?: number;
    durationSeconds?: number;
  };
  chapters?: ChapterDef[];
  lowerThird?: {
    channelName: string;
    topic: string;
  };
  textOverlays?: TextOverlayDef[];
  motionGraphics?: MotionGraphicDef[];
  pauseBreaks?: { startTime: number; durationSeconds: number; chapterTitle: string; actionSteps?: string[] }[];
  transitionType?: "crossfade" | "fadeBlack" | "wipeLeft" | "gradientWipe" | "zoomBlur" | "swipeLeft" | "swipeRight" | "iris" | "glitch";
  transitionDurationFrames?: number;
  ambientEffects?: {
    filmGrain?: { enabled: boolean; variant?: "fine" | "coarse" | "vhs"; intensity?: number };
    particles?: { enabled: boolean; variant?: "float" | "rise" | "sparkle"; color?: string; count?: number; opacity?: number };
  };
}

// ── Pause Break Overlay — action steps between chapters ──
const PauseBreakOverlay: React.FC<{
  durationFrames: number;
  actionSteps?: string[];
}> = ({ durationFrames, actionSteps = [] }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const fadeIn = interpolate(frame, [0, 10], [0, 1], {
    extrapolateLeft: "clamp", extrapolateRight: "clamp",
  });
  const fadeOut = interpolate(frame, [durationFrames - 12, durationFrames], [1, 0], {
    extrapolateLeft: "clamp", extrapolateRight: "clamp",
  });
  const opacity = Math.min(fadeIn, fadeOut);

  // Countdown timer
  const secondsLeft = Math.max(1, Math.ceil((durationFrames - frame) / fps));

  return (
    <AbsoluteFill style={{
      backgroundColor: "#0F1729",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      opacity,
      padding: "60px 120px",
    }}>
      {/* Header row: title + countdown */}
      <div style={{
        display: "flex",
        alignItems: "center",
        gap: 24,
        marginBottom: 50,
      }}>
        <div style={{
          fontSize: 44,
          fontWeight: 800,
          color: COLORS.accent,
          fontFamily: "Montserrat, sans-serif",
          letterSpacing: 3,
        }}>
          PAUSE & TRY IT
        </div>
        <div style={{
          width: 64,
          height: 64,
          borderRadius: "50%",
          border: `3px solid ${COLORS.accent}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}>
          <div style={{
            fontSize: 32,
            fontWeight: 900,
            color: COLORS.accent,
            fontFamily: "Montserrat, sans-serif",
          }}>
            {secondsLeft}
          </div>
        </div>
      </div>

      {/* Bulleted action steps */}
      <div style={{
        display: "flex",
        flexDirection: "column",
        gap: 20,
        width: "100%",
        maxWidth: 1400,
      }}>
        {actionSteps.map((step, i) => {
          // Stagger each bullet's entrance
          const bulletDelay = 12 + i * 10;
          const bulletOpacity = interpolate(frame, [bulletDelay, bulletDelay + 8], [0, 1], {
            extrapolateLeft: "clamp", extrapolateRight: "clamp",
          });
          const bulletSlide = interpolate(frame, [bulletDelay, bulletDelay + 10], [30, 0], {
            extrapolateLeft: "clamp", extrapolateRight: "clamp",
          });

          return (
            <div
              key={`step-${i}`}
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 20,
                opacity: bulletOpacity,
                transform: `translateX(${bulletSlide}px)`,
              }}
            >
              {/* Step number circle */}
              <div style={{
                minWidth: 48,
                height: 48,
                borderRadius: "50%",
                backgroundColor: COLORS.accent,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}>
                <div style={{
                  fontSize: 24,
                  fontWeight: 800,
                  color: "#0F1729",
                  fontFamily: "Montserrat, sans-serif",
                }}>
                  {i + 1}
                </div>
              </div>

              {/* Step text */}
              <div style={{
                fontSize: 34,
                fontWeight: 600,
                color: "white",
                fontFamily: "Inter, sans-serif",
                lineHeight: 1.4,
                paddingTop: 6,
              }}>
                {step}
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom hint */}
      {actionSteps.length === 0 && (
        <div style={{
          fontSize: 32,
          fontWeight: 500,
          color: "rgba(255,255,255,0.6)",
          fontFamily: "Inter, sans-serif",
        }}>
          Take a moment to apply what you just learned
        </div>
      )}
    </AbsoluteFill>
  );
};

interface YouTubeCompositionProps {
  timeline: YouTubeTimeline | null;
}

// ── Main Composition ──

export const YouTubeComposition: React.FC<YouTubeCompositionProps> = ({
  timeline,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (!timeline) {
    return (
      <AbsoluteFill
        style={{
          backgroundColor: "#1B1D2A",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div style={{ color: "white", fontSize: 48, fontWeight: 700 }}>
          No timeline data
        </div>
      </AbsoluteFill>
    );
  }

  const introDuration = timeline.intro.durationSeconds ?? 4;
  const outroDuration = timeline.outro.durationSeconds ?? 5;
  const introFrames = Math.round(introDuration * fps);
  const outroFrames = Math.round(outroDuration * fps);
  const totalFrames = Math.round(timeline.totalDuration * fps);
  const outroStart = totalFrames - outroFrames;
  const transitionFrames = timeline.transitionDurationFrames ?? 20;

  const videoTrack = timeline.tracks.find((t) => t.type === "video");
  const audioVoTrack = timeline.tracks.find((t) => t.type === "audio-vo");

  // ── Intro ──
  const renderIntro = () => (
    <>
      <Sequence from={0} durationInFrames={introFrames}>
        <Intro
          channelName={timeline.intro.channelName}
          videoTitle={timeline.intro.videoTitle}
          subtitle={timeline.intro.subtitle}
          hookText={timeline.intro.hookText}
          durationFrames={introFrames}
        />
      </Sequence>
      {timeline.intro.hookAudioUrl && (
        <Sequence
          from={0}
          durationInFrames={Math.round((timeline.intro.hookAudioDuration ?? introDuration) * fps)}
        >
          <Audio src={resolveUrl(timeline.intro.hookAudioUrl)!} volume={1} />
        </Sequence>
      )}
    </>
  );

  // ── Outro ──
  const renderOutro = () => (
    <>
      <Sequence from={outroStart} durationInFrames={outroFrames}>
        <Outro
          channelName={timeline.outro.channelName}
          nextVideoTitle={timeline.outro.nextVideoTitle}
          socialLinks={timeline.outro.socialLinks}
          ctaText={timeline.outro.ctaText}
        />
      </Sequence>
      {timeline.outro.ctaAudioUrl && (
        <Sequence
          from={outroStart}
          durationInFrames={Math.round((timeline.outro.ctaDurationSeconds ?? outroDuration) * fps)}
        >
          <Audio src={resolveUrl(timeline.outro.ctaAudioUrl)!} volume={1} />
        </Sequence>
      )}
    </>
  );

  // ── Motion Graphics (with collision detection) ──
  const renderMotionGraphics = () => {
    if (!timeline.motionGraphics || timeline.motionGraphics.length === 0)
      return null;

    // Build occupied time ranges for collision detection
    // Chart MGs (bar-chart, pie-chart, stat) only render if center is clear
    const chartVariants = ["bar-chart", "pie-chart", "stat", "line-chart"];
    const nonChartMgs = timeline.motionGraphics.filter(
      (mg) => !chartVariants.includes(mg.variant)
    );

    return (
      <>
        {timeline.motionGraphics.map((mg, idx) => {
          const startFrame = Math.round(mg.startTime * fps);
          const durationFrames = Math.round(mg.duration * fps);
          const mgStart = mg.startTime;
          const mgEnd = mg.startTime + mg.duration;

          // Collision check: if this is a chart MG, verify no other MG overlaps
          if (chartVariants.includes(mg.variant)) {
            const hasCollision = nonChartMgs.some((other) => {
              const otherStart = other.startTime;
              const otherEnd = other.startTime + other.duration;
              // Overlaps if ranges intersect
              return mgStart < otherEnd && mgEnd > otherStart;
            });
            if (hasCollision) return null; // Skip — center is occupied
          }

          return (
            <Sequence
              key={`mg-${idx}`}
              from={startFrame}
              durationInFrames={durationFrames}
            >
              {/* Scene type background — only show for non-illustration types */}
              {mg.sceneType && mg.sceneType !== "illustration" && (
                <AbsoluteFill style={{ backgroundColor: SCENE_BACKGROUNDS[mg.sceneType] || COLORS.bgDark }} />
              )}
              <MotionGraphic
                variant={mg.variant}
                title={mg.title}
                items={mg.items}
                statValue={mg.statValue}
                statLabel={mg.statLabel}
                beforeText={mg.beforeText}
                afterText={mg.afterText}
                icon={mg.icon}
                position={mg.position}
                accentColor={mg.accentColor}
                textAnimation={mg.textAnimation}
                glowVariant={mg.glowVariant}
                chartData={mg.chartData}
                chartDirection={mg.chartDirection}
                donut={mg.donut}
                valuePrefix={mg.valuePrefix}
                valueSuffix={mg.valueSuffix}
                characterPose={mg.characterPose}
                infographicSteps={mg.infographicSteps}
                infographicLayout={mg.infographicLayout}
                kineticVariant={mg.kineticVariant}
                highlightWords={mg.highlightWords}
                excalidrawElements={mg.excalidrawElements}
              />
            </Sequence>
          );
        })}
      </>
    );
  };

  // ── Chapter Markers ──
  const renderChapterMarkers = () => {
    if (!timeline.chapters || timeline.chapters.length === 0) return null;
    return (
      <>
        {timeline.chapters.map((chapter, idx) => {
          const startFrame = Math.round(chapter.startTime * fps);
          return (
            <Sequence
              key={`chapter-${idx}`}
              from={startFrame}
              durationInFrames={60}
            >
              <ChapterMarker
                chapterNumber={idx + 1}
                chapterTitle={chapter.title}
              />
            </Sequence>
          );
        })}
      </>
    );
  };

  // ── Text Overlays ──
  const renderTextOverlays = () => {
    if (!timeline.textOverlays || timeline.textOverlays.length === 0)
      return null;
    return (
      <>
        {timeline.textOverlays.map((overlay, idx) => {
          const startFrame = Math.round(overlay.startTime * fps);
          const durationFrames = Math.round(overlay.duration * fps);
          return (
            <Sequence
              key={`text-overlay-${idx}`}
              from={startFrame}
              durationInFrames={durationFrames}
            >
              <TextOverlay
                text={overlay.text}
                variant={overlay.variant}
                position={overlay.position}
                animationStyle={overlay.animationStyle}
              />
            </Sequence>
          );
        })}
      </>
    );
  };

  // ── Lower Third (brief flash at start of content, not whole video) ──
  const renderLowerThird = () => {
    if (!timeline.lowerThird) return null;
    const contentStart = introFrames;
    const showDuration = 5 * fps; // Show for 5 seconds then hide
    return (
      <Sequence from={contentStart} durationInFrames={showDuration + 30}>
        <LowerThird
          channelName={timeline.lowerThird.channelName}
          topic={timeline.lowerThird.topic}
          showFrom={0}
          hideAt={showDuration}
        />
      </Sequence>
    );
  };

  // ── Video Clips ──
  const renderVideoClips = () => {
    if (!videoTrack || videoTrack.clips.length === 0) {
      return <AbsoluteFill style={{ backgroundColor: "#1B1D2A" }} />;
    }

    return (
      <>
        {videoTrack.clips.map((clip, idx) => {
          const startFrame = Math.round(clip.startTime * fps);
          const durationFrames = Math.round(
            (clip.endTime - clip.startTime) * fps
          );
          const trimInFrames = Math.round(clip.trimIn * fps);

          return (
            <Sequence
              key={clip.id}
              from={startFrame}
              durationInFrames={durationFrames}
            >
              <AbsoluteFill style={{ backgroundColor: clip.color || "#1B1D2A" }}>
                {clip.videoUrl && clip.sceneType !== "people" ? (
                  <OffthreadVideo
                    src={resolveUrl(clip.videoUrl)!}
                    startFrom={trimInFrames}
                    muted
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                    }}
                  />
                ) : clip.imageUrl ? (
                  <KenBurnsImage
                    src={resolveUrl(clip.imageUrl)!}
                    duration={clip.endTime - clip.startTime}
                    scale={1.08}
                  />
                ) : (
                  <AbsoluteFill
                    style={{
                      backgroundColor: clip.color || "#1B1D2A",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <div
                      style={{ color: "#666", fontSize: 24, fontWeight: 700 }}
                    >
                      Scene {clip.sceneIndex + 1}
                    </div>
                  </AbsoluteFill>
                )}
              </AbsoluteFill>
            </Sequence>
          );
        })}
      </>
    );
  };

  // ── Scene Transitions (smart per-clip selection) ──
  const renderTransitions = () => {
    if (!videoTrack || videoTrack.clips.length < 2) return null;
    return (
      <>
        {videoTrack.clips.slice(1).map((clip, idx) => {
          const prevClip = videoTrack.clips[idx]; // previous clip
          const isChapterChange = clip.sceneIndex !== prevClip.sceneIndex;
          const type = "crossfade";
          const duration = isChapterChange ? 15 : 12;
          const transStart =
            Math.round(clip.startTime * fps) - Math.floor(duration / 2);
          if (transStart < 0) return null;
          return (
            <Sequence
              key={`trans-${idx}`}
              from={transStart}
              durationInFrames={duration}
            >
              <Transition type={type} durationFrames={duration} />
            </Sequence>
          );
        })}
      </>
    );
  };

  // ── Voiceovers ──
  const renderVoiceovers = () => {
    return (
      <>
        {timeline.voiceoverScripts.map((script, idx) => {
          if (!script.audioUrl) return null;
          const videoTrackClips = videoTrack?.clips ?? [];
          const matchingClip = videoTrackClips.find(
            (c) => c.sceneIndex === script.sceneIndex
          );
          const scriptStartTime =
            matchingClip?.startTime ?? script.sceneIndex * 4;
          const startFrame = Math.round(scriptStartTime * fps);
          const durationFrames = Math.round(
            (script.durationSeconds ?? 5) * fps
          );

          return (
            <Sequence
              key={`voiceover-${idx}`}
              from={startFrame}
              durationInFrames={durationFrames}
            >
              <Audio
                src={resolveUrl(script.audioUrl)!}
                volume={audioVoTrack?.volume ?? 1}
                muted={audioVoTrack?.muted ?? false}
              />
            </Sequence>
          );
        })}
      </>
    );
  };

  // ── Captions ──
  const renderCaptions = () => {
    const globalCaptions: GlobalCaption[] = [];

    timeline.voiceoverScripts.forEach((script) => {
      if (!script.captions || script.captions.length === 0) return;
      const matchingClip = videoTrack?.clips.find(
        (c) => c.sceneIndex === script.sceneIndex
      );
      const sceneStart = matchingClip?.startTime ?? 0;

      script.captions.forEach((cap) => {
        // Subtract introDuration because captions render inside
        // <Sequence from={introFrames}> which makes frame 0 = content start
        globalCaptions.push({
          id: cap.id,
          text: cap.text,
          globalStart: sceneStart + cap.startTime - introDuration,
          globalEnd: sceneStart + cap.endTime - introDuration,
        });
      });
    });

    if (globalCaptions.length === 0) return null;

    // Group into chunks of 6 words — NO MG collision filtering needed
    // (captions now at top of screen, MGs centered full-screen)
    const CHUNK_SIZE = 6;
    const chunks: {
      words: GlobalCaption[];
      chunkStart: number;
      chunkEnd: number;
    }[] = [];
    for (let i = 0; i < globalCaptions.length; i += CHUNK_SIZE) {
      const words = globalCaptions.slice(i, i + CHUNK_SIZE);
      const chunkStart = words[0].globalStart;
      const chunkEnd = words[words.length - 1].globalEnd;
      chunks.push({ words, chunkStart, chunkEnd });
    }

    return <ChunkedCaptionOverlay chunks={chunks} />;
  };

  // ── Ambient Effects (Film Grain + Particles) ──
  const renderAmbientEffects = () => {
    const effects = timeline.ambientEffects;
    if (!effects) return null;
    return (
      <>
        {effects.particles?.enabled && (
          <ParticleField
            variant={effects.particles.variant ?? "float"}
            color={effects.particles.color ?? "white"}
            particleCount={effects.particles.count ?? 60}
            opacity={effects.particles.opacity ?? 0.4}
          />
        )}
        {effects.filmGrain?.enabled && (
          <FilmGrain
            variant={effects.filmGrain.variant ?? "fine"}
            intensity={effects.filmGrain.intensity ?? 0.25}
          />
        )}
      </>
    );
  };

  // ── Background Music ──
  const renderBackgroundMusic = () => {
    if (!timeline.backgroundMusicUrl) return null;
    return (
      <Audio
        src={resolveUrl(timeline.backgroundMusicUrl)!}
        volume={timeline.backgroundMusicVolume ?? 0.15}
      />
    );
  };

  // ── Pause Breaks — "Try It Now" overlay between chapters ──
  const renderPauseBreaks = () => {
    const breaks = timeline.pauseBreaks;
    if (!breaks || breaks.length === 0) return null;

    return breaks.map((pb, idx) => {
      const startFrame = Math.round(pb.startTime * fps);
      const durFrames = Math.round(pb.durationSeconds * fps);
      return (
        <Sequence key={`pause-${idx}`} from={startFrame} durationInFrames={durFrames}>
          <PauseBreakOverlay durationFrames={durFrames} actionSteps={pb.actionSteps} />
        </Sequence>
      );
    });
  };

  // ── Render ──
  return (
    <AbsoluteFill>
      {/* Base layer: video clips */}
      {renderVideoClips()}
      {/* Transitions between clips */}
      {renderTransitions()}
      {/* Ambient effects: particles + film grain */}
      {/* {renderAmbientEffects()}  // Removed: clean Infographics Show style */}
      {/* Intro overlays everything at start */}
      {renderIntro()}
      {/* Text overlays on content */}
      {renderTextOverlays()}
      {/* Motion graphics — animated teaching visuals */}
      {renderMotionGraphics()}
      {/* Chapter markers — ABOVE motion graphics (opaque bg blocks bleed-through) */}
      {renderChapterMarkers()}
      {/* Lower third branding */}
      {renderLowerThird()}
      {/* Pause breaks — "Try It Now" between chapters */}
      {renderPauseBreaks()}
      {/* Captions — start after intro to avoid overlap */}
      <Sequence from={introFrames} durationInFrames={totalFrames - introFrames}>
        {renderCaptions()}
      </Sequence>
      {/* Outro overlays everything at end */}
      {renderOutro()}
      {/* Audio layers */}
      {renderVoiceovers()}
      {renderBackgroundMusic()}
    </AbsoluteFill>
  );
};
