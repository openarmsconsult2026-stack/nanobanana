// Timeline data model and pure helper functions
// NLE Timeline Editor data structures for Ad Studio video composition

import type { AdProject } from "./adProjects";

export interface TimelineClip {
  id: string;
  sceneIndex: number;
  trackId: string;
  startTime: number; // seconds
  endTime: number; // seconds
  trimIn: number; // seconds trimmed from start
  trimOut: number; // seconds trimmed from end
  label: string;
  imageUrl?: string;
  videoUrl?: string;
  audioUrl?: string;
  thumbnailUrl?: string;
  color?: string;
  sceneType?: "people" | "environment" | "action" | "cta";
}

export type TrackType = "video" | "audio-vo" | "audio-music" | "text";

export interface TimelineTrack {
  id: string;
  type: TrackType;
  label: string;
  clips: TimelineClip[];
  muted?: boolean;
  volume?: number;
}

export interface CaptionEntry {
  id: string;
  text: string;
  startTime: number;
  endTime: number;
  style?: string;
  position?: string;
}

export interface VoiceoverScript {
  sceneIndex: number;
  text: string;
  voice?: string;
  audioUrl?: string;
  durationSeconds?: number;
  captions?: CaptionEntry[];
}

export interface AdTimeline {
  version: 1;
  totalDuration: number;
  framesPerSecond: number;
  tracks: TimelineTrack[];
  voiceoverScripts: VoiceoverScript[];
  backgroundMusicUrl?: string;
  backgroundMusicVolume?: number;
  renderStatus?: string;
  renderOutputUrl?: string;
  lastModified: string;
}

// --- Pure Helper Functions ---

/**
 * Create default timeline from an AdProject.
 * Creates a "video" track with one clip per scene (4s default duration, placed sequentially).
 * Creates empty "audio-vo", "audio-music", and "text" tracks.
 */
export function buildDefaultTimeline(project: AdProject): AdTimeline {
  const tracks: TimelineTrack[] = [];

  // Video track with clips from project scenes
  let cumulativeTime = 0;
  const videoClips: TimelineClip[] = project.scenes.map((scene, idx) => {
    const duration = scene.duration ?? 4;
    const startTime = cumulativeTime;
    const endTime = startTime + duration;
    cumulativeTime = endTime;
    return {
      id: `clip-${idx}`,
      sceneIndex: idx,
      trackId: "track-video",
      startTime,
      endTime,
      trimIn: 0,
      trimOut: 0,
      label: scene.title || `Scene ${idx + 1}`,
      imageUrl: scene.imageUrl,
      videoUrl: scene.videoUrl,
      sceneType: scene.sceneType,
      thumbnailUrl: scene.imageUrl, // fallback to image as thumbnail
      color: project.brief.brandColors?.[idx % project.brief.brandColors.length],
    };
  });

  tracks.push({
    id: "track-video",
    type: "video",
    label: "Video",
    clips: videoClips,
    muted: false,
    volume: 1,
  });

  // Audio tracks (empty by default)
  tracks.push({
    id: "track-audio-vo",
    type: "audio-vo",
    label: "Voiceover",
    clips: [],
    muted: false,
    volume: 1,
  });

  tracks.push({
    id: "track-audio-music",
    type: "audio-music",
    label: "Music",
    clips: [],
    muted: false,
    volume: 0.6,
  });

  tracks.push({
    id: "track-text",
    type: "text",
    label: "Captions",
    clips: [],
    muted: false,
    volume: 1,
  });

  const totalDuration = Math.max(
    videoClips.length > 0 ? videoClips[videoClips.length - 1].endTime : 0,
    0
  );

  return {
    version: 1,
    totalDuration,
    framesPerSecond: 30,
    tracks,
    voiceoverScripts: [],
    backgroundMusicVolume: 0.6,
    lastModified: new Date().toISOString(),
  };
}

/**
 * Add a clip to a specified track.
 * Returns new timeline (pure function, no mutation).
 */
export function addClip(
  timeline: AdTimeline,
  trackId: string,
  clip: TimelineClip
): AdTimeline {
  return {
    ...timeline,
    tracks: timeline.tracks.map(track =>
      track.id === trackId
        ? { ...track, clips: [...track.clips, clip] }
        : track
    ),
    lastModified: new Date().toISOString(),
  };
}

/**
 * Move a clip to a different track and/or position.
 * Maintains clip duration (endTime - startTime).
 * Returns new timeline (pure function, no mutation).
 */
export function moveClip(
  timeline: AdTimeline,
  clipId: string,
  toTrackId: string,
  newStartTime: number
): AdTimeline {
  let clipToMove: TimelineClip | undefined;

  // Find and remove clip from current track
  const updatedTracks = timeline.tracks.map(track => {
    const clip = track.clips.find(c => c.id === clipId);
    if (clip) {
      clipToMove = clip;
      return {
        ...track,
        clips: track.clips.filter(c => c.id !== clipId),
      };
    }
    return track;
  });

  if (!clipToMove) return timeline; // Clip not found

  // Calculate new end time maintaining duration
  const duration = clipToMove.endTime - clipToMove.startTime;
  const newClip = {
    ...clipToMove,
    startTime: newStartTime,
    endTime: newStartTime + duration,
  };

  // Add clip to target track
  const finalTracks = updatedTracks.map(track =>
    track.id === toTrackId
      ? { ...track, clips: [...track.clips, newClip] }
      : track
  );

  return {
    ...timeline,
    tracks: finalTracks,
    lastModified: new Date().toISOString(),
  };
}

/**
 * Adjust trim values on a clip.
 * Returns new timeline (pure function, no mutation).
 */
export function trimClip(
  timeline: AdTimeline,
  clipId: string,
  trimIn: number,
  trimOut: number
): AdTimeline {
  return {
    ...timeline,
    tracks: timeline.tracks.map(track => ({
      ...track,
      clips: track.clips.map(clip =>
        clip.id === clipId
          ? { ...clip, trimIn, trimOut }
          : clip
      ),
    })),
    lastModified: new Date().toISOString(),
  };
}

/**
 * Remove a clip from the timeline.
 * Returns new timeline (pure function, no mutation).
 */
export function removeClip(
  timeline: AdTimeline,
  clipId: string
): AdTimeline {
  return {
    ...timeline,
    tracks: timeline.tracks.map(track => ({
      ...track,
      clips: track.clips.filter(c => c.id !== clipId),
    })),
    lastModified: new Date().toISOString(),
  };
}

/**
 * Recalculate totalDuration based on latest clip endTime across all tracks.
 * Returns new timeline (pure function, no mutation).
 */
export function recalcDuration(timeline: AdTimeline): AdTimeline {
  let maxEndTime = 0;

  for (const track of timeline.tracks) {
    for (const clip of track.clips) {
      if (clip.endTime > maxEndTime) {
        maxEndTime = clip.endTime;
      }
    }
  }

  return {
    ...timeline,
    totalDuration: maxEndTime,
    lastModified: new Date().toISOString(),
  };
}

// ── YouTube Timeline ──

export interface ChapterDef {
  title: string;
  startTime: number; // seconds from video start
}

export interface TextOverlayDef {
  text: string | string[];
  variant: "heading" | "bullet-list" | "stat-callout" | "quote";
  position?: "center" | "top-left" | "top-right" | "bottom-left" | "bottom-right";
  animationStyle?: "slide-up" | "slide-left" | "fade" | "spring-in";
  startTime: number; // seconds
  duration: number; // seconds
}

export interface YouTubeTimeline extends Omit<AdTimeline, "version"> {
  version: 1;
  intro: {
    channelName: string;
    videoTitle: string;
    subtitle?: string;
    durationSeconds?: number;
  };
  outro: {
    channelName: string;
    nextVideoTitle?: string;
    socialLinks?: string[];
    durationSeconds?: number;
  };
  chapters?: ChapterDef[];
  lowerThird?: {
    channelName: string;
    topic: string;
  };
  textOverlays?: TextOverlayDef[];
  transitionType?: "crossfade" | "fadeBlack" | "wipeLeft";
  transitionDurationFrames?: number;
}

/**
 * Build a YouTube timeline from chapter scripts and metadata.
 * Each chapter gets a video clip slot and voiceover script entry.
 * Intro (4s) prepended, outro (5s) appended automatically.
 */
export function buildYouTubeTimeline(opts: {
  channelName: string;
  videoTitle: string;
  subtitle?: string;
  chapters: { title: string; script: string; durationSeconds: number; imageUrl?: string }[];
  backgroundMusicUrl?: string;
  nextVideoTitle?: string;
}): YouTubeTimeline {
  const introDuration = 4;
  const outroDuration = 5;
  const chapterMarkerDuration = 2;
  const fps = 30;

  let currentTime = introDuration; // content starts after intro
  const videoClips: TimelineClip[] = [];
  const voiceoverScripts: VoiceoverScript[] = [];
  const chapters: ChapterDef[] = [];

  opts.chapters.forEach((ch, idx) => {
    // Chapter marker
    chapters.push({ title: ch.title, startTime: currentTime });

    // Skip past chapter marker
    const contentStart = currentTime + chapterMarkerDuration;

    // Video clip for this chapter
    videoClips.push({
      id: `clip-${idx}`,
      sceneIndex: idx,
      trackId: "track-video",
      startTime: contentStart,
      endTime: contentStart + ch.durationSeconds,
      trimIn: 0,
      trimOut: 0,
      label: ch.title,
      imageUrl: ch.imageUrl,
    });

    // Voiceover script
    voiceoverScripts.push({
      sceneIndex: idx,
      text: ch.script,
      durationSeconds: ch.durationSeconds,
    });

    currentTime = contentStart + ch.durationSeconds;
  });

  const totalDuration = currentTime + outroDuration;

  const tracks: TimelineTrack[] = [
    { id: "track-video", type: "video", label: "Video", clips: videoClips, muted: false, volume: 1 },
    { id: "track-audio-vo", type: "audio-vo", label: "Voiceover", clips: [], muted: false, volume: 1 },
    { id: "track-audio-music", type: "audio-music", label: "Music", clips: [], muted: false, volume: 0.3 },
    { id: "track-text", type: "text", label: "Captions", clips: [], muted: false, volume: 1 },
  ];

  return {
    version: 1,
    totalDuration,
    framesPerSecond: fps,
    tracks,
    voiceoverScripts,
    backgroundMusicUrl: opts.backgroundMusicUrl,
    backgroundMusicVolume: 0.15,
    lastModified: new Date().toISOString(),
    intro: {
      channelName: opts.channelName,
      videoTitle: opts.videoTitle,
      subtitle: opts.subtitle,
      durationSeconds: introDuration,
    },
    outro: {
      channelName: opts.channelName,
      nextVideoTitle: opts.nextVideoTitle,
      durationSeconds: outroDuration,
    },
    chapters,
    lowerThird: {
      channelName: opts.channelName,
      topic: opts.videoTitle,
    },
    transitionType: "fadeBlack",
    transitionDurationFrames: 20,
  };
}
