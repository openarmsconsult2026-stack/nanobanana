import { describe, it, expect } from 'vitest';
import {
  addClip,
  moveClip,
  removeClip,
  trimClip,
  recalcDuration,
  type AdTimeline,
  type TimelineClip,
} from '../timeline';

// Minimal timeline fixture — 1 video track, 1 clip at 0-4s
function makeTimeline(clips: TimelineClip[] = []): AdTimeline {
  return {
    version: 1,
    totalDuration: clips.length > 0 ? clips[clips.length - 1].endTime : 0,
    framesPerSecond: 30,
    tracks: [
      { id: 'track-video', type: 'video', label: 'Video', clips, muted: false, volume: 1 },
      { id: 'track-audio', type: 'audio-vo', label: 'VO', clips: [], muted: false, volume: 1 },
    ],
    voiceoverScripts: [],
    lastModified: '2026-01-01T00:00:00Z',
  };
}

function makeClip(overrides: Partial<TimelineClip> = {}): TimelineClip {
  return {
    id: 'clip-1',
    sceneIndex: 0,
    trackId: 'track-video',
    startTime: 0,
    endTime: 4,
    trimIn: 0,
    trimOut: 0,
    label: 'Scene 1',
    ...overrides,
  };
}

describe('addClip', () => {
  it('appends a clip to the specified track without mutating the original', () => {
    const original = makeTimeline();
    const clip = makeClip();
    const updated = addClip(original, 'track-video', clip);

    // Original unchanged
    expect(original.tracks[0].clips).toHaveLength(0);
    // Updated has the clip
    expect(updated.tracks[0].clips).toHaveLength(1);
    expect(updated.tracks[0].clips[0].id).toBe('clip-1');
  });

  it('does not affect other tracks', () => {
    const original = makeTimeline();
    const clip = makeClip();
    const updated = addClip(original, 'track-video', clip);

    expect(updated.tracks[1].clips).toHaveLength(0); // audio track untouched
  });
});

describe('moveClip', () => {
  it('moves a clip to a different track preserving duration', () => {
    const clip = makeClip({ startTime: 0, endTime: 4 });
    const tl = makeTimeline([clip]);
    const moved = moveClip(tl, 'clip-1', 'track-audio', 10);

    // Removed from video track
    expect(moved.tracks[0].clips).toHaveLength(0);
    // Added to audio track at new position
    expect(moved.tracks[1].clips).toHaveLength(1);
    expect(moved.tracks[1].clips[0].startTime).toBe(10);
    expect(moved.tracks[1].clips[0].endTime).toBe(14); // 10 + (4 - 0)
  });

  it('returns the original timeline if clip is not found', () => {
    const tl = makeTimeline();
    const result = moveClip(tl, 'nonexistent', 'track-audio', 0);
    expect(result).toBe(tl); // same reference — no-op
  });
});

describe('removeClip', () => {
  it('removes a clip by ID', () => {
    const clip = makeClip();
    const tl = makeTimeline([clip]);
    const updated = removeClip(tl, 'clip-1');

    expect(updated.tracks[0].clips).toHaveLength(0);
  });

  it('does not mutate the original timeline', () => {
    const clip = makeClip();
    const tl = makeTimeline([clip]);
    removeClip(tl, 'clip-1');

    expect(tl.tracks[0].clips).toHaveLength(1); // original unchanged
  });
});

describe('trimClip', () => {
  it('sets trim values on the specified clip', () => {
    const clip = makeClip();
    const tl = makeTimeline([clip]);
    const trimmed = trimClip(tl, 'clip-1', 0.5, 1.0);

    expect(trimmed.tracks[0].clips[0].trimIn).toBe(0.5);
    expect(trimmed.tracks[0].clips[0].trimOut).toBe(1.0);
  });
});

describe('recalcDuration', () => {
  it('sets totalDuration to the latest clip endTime across all tracks', () => {
    const tl: AdTimeline = {
      ...makeTimeline([makeClip({ endTime: 4 })]),
      totalDuration: 0, // intentionally wrong
    };
    // Add a clip to the audio track that ends later
    tl.tracks[1] = {
      ...tl.tracks[1],
      clips: [makeClip({ id: 'clip-vo', trackId: 'track-audio', endTime: 12 })],
    };

    const recalced = recalcDuration(tl);
    expect(recalced.totalDuration).toBe(12);
  });

  it('returns 0 for an empty timeline', () => {
    const tl = makeTimeline();
    const recalced = recalcDuration(tl);
    expect(recalced.totalDuration).toBe(0);
  });
});
