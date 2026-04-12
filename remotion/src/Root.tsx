import React from "react";
import { Composition } from "remotion";
import { AdComposition } from "./AdComposition";
import { YouTubeComposition } from "./YouTubeComposition";
import { ShortsComposition } from "./ShortsComposition";
import { ChartDemo } from "./ChartDemo";

// Load Google Fonts
const fontPromise = new Promise<void>((resolve) => {
  if (typeof document === "undefined") {
    resolve();
    return;
  }
  const link = document.createElement("link");
  link.href = "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Montserrat:wght@500;600;700;800;900&display=swap";
  link.rel = "stylesheet";
  link.onload = () => resolve();
  link.onerror = () => resolve(); // Don't block render if fonts fail
  document.head.appendChild(link);
});

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="AdComposition"
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        component={AdComposition as any}
        durationInFrames={900}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{ timeline: null }}
        calculateMetadata={({ props }: { props: any }) => {
          const tl = props.timeline;
          if (!tl) return {};
          const fps = tl.framesPerSecond || 30;
          const durationInFrames = Math.ceil(tl.totalDuration * fps);
          return { durationInFrames, fps };
        }}
      />
      <Composition
        id="YouTubeComposition"
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        component={YouTubeComposition as any}
        durationInFrames={18000}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{
          timeline: {
            version: 1,
            totalDuration: 30,
            framesPerSecond: 30,
            tracks: [
              {
                id: "track-video",
                type: "video",
                label: "Video",
                clips: [
                  {
                    id: "clip-0",
                    sceneIndex: 0,
                    trackId: "track-video",
                    startTime: 6,
                    endTime: 14,
                    trimIn: 0,
                    trimOut: 0,
                    label: "Why AI Matters",
                    color: "#1E90FF",
                  },
                  {
                    id: "clip-1",
                    sceneIndex: 1,
                    trackId: "track-video",
                    startTime: 16,
                    endTime: 25,
                    trimIn: 0,
                    trimOut: 0,
                    label: "Getting Started",
                    color: "#1E90FF",
                  },
                ],
                muted: false,
                volume: 1,
              },
              {
                id: "track-audio-vo",
                type: "audio-vo",
                label: "Voiceover",
                clips: [],
                muted: false,
                volume: 1,
              },
            ],
            voiceoverScripts: [],
            intro: {
              channelName: "AI for Small Business",
              videoTitle: "5 AI Tools That Will Save You 10 Hours a Week",
              subtitle: "Episode 1 — The Automation Starter Kit",
              hookText: "What if AI could run half your business?",
              durationSeconds: 8,
            },
            outro: {
              channelName: "AI for Small Business",
              nextVideoTitle: "How to Automate Your Email Marketing with AI",
              durationSeconds: 5,
            },
            chapters: [
              { title: "Why AI Matters for Small Business", startTime: 4 },
              { title: "Getting Started with Automation", startTime: 14 },
            ],
            lowerThird: {
              channelName: "AI for Small Business",
              topic: "AI Automation Tools",
            },
            textOverlays: [
              {
                text: "73% of small businesses will adopt AI by 2027",
                variant: "stat-callout" as const,
                position: "center" as const,
                animationStyle: "spring-in" as const,
                startTime: 8,
                duration: 4,
              },
              {
                text: [
                  "ChatGPT for customer support",
                  "Zapier for workflow automation",
                  "Canva AI for design",
                  "QuickBooks AI for bookkeeping",
                ],
                variant: "bullet-list" as const,
                position: "top-left" as const,
                animationStyle: "slide-left" as const,
                startTime: 18,
                duration: 5,
              },
            ],
            transitionType: "fadeBlack" as const,
            transitionDurationFrames: 20,
          },
        }}
        calculateMetadata={({ props }: { props: any }) => {
          const tl = props.timeline;
          if (!tl) return {};
          const fps = tl.framesPerSecond || 30;
          const durationInFrames = Math.ceil(tl.totalDuration * fps);
          return { durationInFrames, fps };
        }}
      />
      <Composition
        id="ShortsComposition"
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        component={ShortsComposition as any}
        durationInFrames={900}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{
          timeline: {
            version: 1,
            totalDuration: 20,
            framesPerSecond: 30,
            tracks: [
              {
                id: "track-video",
                type: "video",
                label: "Video",
                clips: [
                  {
                    id: "clip-0",
                    sceneIndex: 0,
                    trackId: "track-video",
                    startTime: 0,
                    endTime: 20,
                    trimIn: 0,
                    trimOut: 0,
                    label: "Main visual",
                    color: "#0F1729",
                  },
                ],
                muted: false,
                volume: 1,
              },
              {
                id: "track-audio-vo",
                type: "audio-vo",
                label: "Voiceover",
                clips: [],
                muted: false,
                volume: 1,
              },
            ],
            voiceoverScripts: [],
            hookText: "This AI tool saves dentists 5 hours every week",
            ctaText: "Follow for daily AI tips",
            textOverlays: [
              {
                text: "This AI tool saves dentists 5 hours every week",
                variant: "heading" as const,
                position: "center" as const,
                animationStyle: "spring-in" as const,
                startTime: 0,
                duration: 3,
              },
              {
                text: "Saves 5+ hours per week",
                variant: "stat-callout" as const,
                position: "center" as const,
                animationStyle: "slide-up" as const,
                startTime: 8,
                duration: 4,
              },
              {
                text: "Follow for daily AI tips",
                variant: "heading" as const,
                position: "center" as const,
                animationStyle: "fade" as const,
                startTime: 17,
                duration: 3,
              },
            ],
          },
        }}
        calculateMetadata={({ props }: { props: any }) => {
          const tl = props.timeline;
          if (!tl) return {};
          const fps = tl.framesPerSecond || 30;
          const durationInFrames = Math.ceil(tl.totalDuration * fps);
          return { durationInFrames, fps };
        }}
      />
      <Composition
        id="ChartDemo"
        component={ChartDemo}
        durationInFrames={960}
        fps={30}
        width={1920}
        height={1080}
      />
    </>
  );
};
