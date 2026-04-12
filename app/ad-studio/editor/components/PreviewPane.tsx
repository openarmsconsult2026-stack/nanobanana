"use client";

import { useEffect, useRef, useState, useMemo } from "react";
import type { AdTimeline, TimelineClip } from "@/lib/timeline";

interface PreviewPaneProps {
  timeline: AdTimeline;
  currentTime: number;
  isPlaying: boolean;
  setCurrentTime: (t: number) => void;
  setIsPlaying: (playing: boolean) => void;
}

function getActiveSubtitle(
  timeline: AdTimeline,
  currentTime: number
): { words: string[]; activeWordIdx: number } | null {
  const videoTrack = timeline.tracks.find((t) => t.type === "video");
  if (!videoTrack) return null;

  for (const script of timeline.voiceoverScripts) {
    if (!script.captions || script.captions.length === 0) continue;

    const clip = videoTrack.clips.find((c) => c.sceneIndex === script.sceneIndex);
    if (!clip) continue;
    const clipStart = clip.startTime;

    let activeIdx = -1;
    for (let i = 0; i < script.captions.length; i++) {
      const cap = script.captions[i];
      const globalStart = clipStart + cap.startTime;
      const globalEnd = clipStart + cap.endTime;
      if (currentTime >= globalStart && currentTime < globalEnd) {
        activeIdx = i;
        break;
      }
    }

    if (activeIdx === -1) {
      for (let i = script.captions.length - 1; i >= 0; i--) {
        const globalStart = clipStart + script.captions[i].startTime;
        const globalEnd = clipStart + script.captions[script.captions.length - 1].endTime;
        if (currentTime >= globalStart && currentTime <= globalEnd) {
          activeIdx = i;
          break;
        }
      }
    }

    if (activeIdx === -1) continue;

    const CHUNK_SIZE = 4;
    const chunkStart = Math.floor(activeIdx / CHUNK_SIZE) * CHUNK_SIZE;
    const chunkEnd = Math.min(chunkStart + CHUNK_SIZE, script.captions.length);
    const words = script.captions.slice(chunkStart, chunkEnd).map((c) => c.text);
    const activeWordIdx = activeIdx - chunkStart;

    return { words, activeWordIdx };
  }

  return null;
}

export default function PreviewPane({
  timeline,
  currentTime,
  isPlaying,
  setCurrentTime,
  setIsPlaying,
}: PreviewPaneProps) {
  // === ALL state lives in refs — RAF never restarts ===
  const rafRef = useRef<number | null>(null);
  const lastTimestampRef = useRef<number | null>(null);
  const currentTimeRef = useRef<number>(currentTime);
  const isPlayingRef = useRef<boolean>(isPlaying);
  const isScrubbingRef = useRef<boolean>(false);
  const sceneLayerRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const audioRefs = useRef<Map<number, HTMLAudioElement>>(new Map());
  const videoElRefs = useRef<Map<string, HTMLVideoElement>>(new Map());
  const lastUIUpdateRef = useRef<number>(0);
  const prevActiveClipRef = useRef<string | null>(null);
  const activeVideoClipRef = useRef<string | null>(null);
  const activeAudioSceneRef = useRef<number | null>(null);
  const preRolledClipRef = useRef<string | null>(null);
  const captionRef = useRef<HTMLDivElement | null>(null);

  // Keep refs synced with props (no re-renders triggered)
  const timelineRef = useRef(timeline);
  timelineRef.current = timeline;
  const setCurrentTimeRef = useRef(setCurrentTime);
  setCurrentTimeRef.current = setCurrentTime;
  const setIsPlayingRef = useRef(setIsPlaying);
  setIsPlayingRef.current = setIsPlaying;

  // Sync prop changes to refs
  isPlayingRef.current = isPlaying;

  // Only used for initial layer render — stable
  const videoClips = useMemo(
    () => timeline.tracks.find((t) => t.type === "video")?.clips ?? [],
    [timeline]
  );
  const videoClipsRef = useRef(videoClips);
  videoClipsRef.current = videoClips;

  // React state ONLY for caption display (~5fps)
  const [captionData, setCaptionData] = useState<{ words: string[]; activeWordIdx: number } | null>(null);

  // === STABLE tick function — assigned to ref, never in useCallback deps ===
  const tickRef = useRef<((timestamp: number) => void) | null>(null);

  tickRef.current = (timestamp: number) => {
    if (lastTimestampRef.current === null) {
      lastTimestampRef.current = timestamp;
    }
    const delta = (timestamp - lastTimestampRef.current) / 1000;
    lastTimestampRef.current = timestamp;

    const tl = timelineRef.current;
    const clips = videoClipsRef.current;
    const next = currentTimeRef.current + delta;

    if (next >= tl.totalDuration) {
      currentTimeRef.current = tl.totalDuration;
      updateVisualsImperative(clips, tl.totalDuration);
      setCurrentTimeRef.current(tl.totalDuration);
      setIsPlayingRef.current(false);
      return;
    }

    currentTimeRef.current = next;

    // Direct DOM updates every frame — smooth
    updateVisualsImperative(clips, next);

    // Pre-roll next scene's media 300ms before boundary (hidden behind opacity:0)
    preRollNextScene(tl, clips, next);

    // Video/audio sync every frame — cheap (only does work on scene transitions)
    syncVideoImperative(clips, next);
    syncAudioImperative(tl, clips, next);

    // Captions every frame — locked to audio clock for exact word sync
    updateCaptionsDOM(tl, next);

    // Throttle scrubber position push to ~10fps (React re-render)
    if (timestamp - lastUIUpdateRef.current > 100) {
      lastUIUpdateRef.current = timestamp;
      setCurrentTimeRef.current(next);
    }

    rafRef.current = requestAnimationFrame((ts) => tickRef.current?.(ts));
  };

  // === Pure imperative functions — no hooks, no deps ===

  function updateVisualsImperative(clips: TimelineClip[], time: number) {
    let clipIdx = -1;
    for (let i = 0; i < clips.length; i++) {
      if (time >= clips[i].startTime && time < clips[i].endTime) {
        clipIdx = i;
        break;
      }
    }
    const clipId = clipIdx >= 0 ? clips[clipIdx].id : null;

    // Switch visible scene layer
    if (clipId !== prevActiveClipRef.current) {
      // Clear pre-roll — the transition is happening now, next sync will pause the old clip
      preRolledClipRef.current = null;
      sceneLayerRefs.current.forEach((el, id) => {
        el.style.opacity = id === clipId ? "1" : "0";
        el.style.pointerEvents = id === clipId ? "auto" : "none";
      });
      prevActiveClipRef.current = clipId;
    }

    // Ken Burns zoom on active image
    if (clipIdx >= 0) {
      const clip = clips[clipIdx];
      if (!clip.videoUrl) {
        const el = sceneLayerRefs.current.get(clip.id);
        if (el) {
          const dur = clip.endTime - clip.startTime;
          const progress = dur > 0 ? (time - clip.startTime) / dur : 0;
          el.style.transform = `scale(${1 + progress * 0.05})`;
        }
      }
    }
  }

  /** Start playing next scene's video+audio 300ms early (still hidden) so transition is gapless */
  function preRollNextScene(tl: AdTimeline, clips: TimelineClip[], time: number) {
    if (!isPlayingRef.current) return;

    // Find current clip index
    let currentIdx = -1;
    for (let i = 0; i < clips.length; i++) {
      if (time >= clips[i].startTime && time < clips[i].endTime) {
        currentIdx = i;
        break;
      }
    }
    if (currentIdx < 0 || currentIdx >= clips.length - 1) return;

    const currentClip = clips[currentIdx];
    const nextClip = clips[currentIdx + 1];
    const timeToEnd = currentClip.endTime - time;

    // Pre-roll within 800ms of boundary for video clips (need decode time), 300ms for images
    const preRollWindow = nextClip.videoUrl ? 0.8 : 0.3;
    if (timeToEnd > preRollWindow || timeToEnd < 0 || preRolledClipRef.current === nextClip.id) return;
    preRolledClipRef.current = nextClip.id;

    // Pre-start next video (hidden behind opacity:0)
    if (nextClip.videoUrl) {
      const videoEl = videoElRefs.current.get(nextClip.id);
      if (videoEl) {
        videoEl.currentTime = 0;
        // Force buffer then play
        if (videoEl.readyState < 3) {
          videoEl.load();
        }
        videoEl.play().catch(() => {});
      }
    }

    // Pre-start next audio
    const videoTrack = tl.tracks.find((t) => t.type === "video");
    if (videoTrack) {
      const script = tl.voiceoverScripts.find((s) => s.sceneIndex === nextClip.sceneIndex && s.audioUrl);
      if (script) {
        let audio = audioRefs.current.get(script.sceneIndex);
        if (!audio) {
          audio = new Audio(script.audioUrl!);
          audio.preload = "auto";
          audioRefs.current.set(script.sceneIndex, audio);
        }
        audio.currentTime = 0;
        audio.play().catch(() => {});
      }
    }
  }

  function syncAudioImperative(tl: AdTimeline, clips: TimelineClip[], time: number, forcedSeek?: boolean) {
    const videoTrack = tl.tracks.find((t) => t.type === "video");
    if (!videoTrack) return;

    let activeSceneIdx: number | null = null;
    for (const script of tl.voiceoverScripts) {
      if (!script.audioUrl) continue;
      const clip = videoTrack.clips.find((c) => c.sceneIndex === script.sceneIndex);
      if (!clip) continue;
      if (time >= clip.startTime && time < clip.endTime) {
        activeSceneIdx = script.sceneIndex;
        const localTime = time - clip.startTime;

        let audio = audioRefs.current.get(script.sceneIndex);
        if (!audio) {
          audio = new Audio(script.audioUrl);
          audio.preload = "auto";
          audioRefs.current.set(script.sceneIndex, audio);
        }

        const isNewScene = activeAudioSceneRef.current !== script.sceneIndex;
        const alreadyPlaying = !audio.paused;

        // Skip seek+play if already running (pre-rolled) — just adopt it
        if (isNewScene && alreadyPlaying) {
          // Pre-rolled — already playing, don't interrupt
        } else {
          const drift = Math.abs(audio.currentTime - localTime);
          if (forcedSeek || (isNewScene && drift > 0.05) || drift > 1.5) {
            audio.currentTime = localTime;
          }
          if (isNewScene && isPlayingRef.current && !isScrubbingRef.current) {
            audio.play().catch(() => {});
          }
        }

        activeAudioSceneRef.current = script.sceneIndex;
        break;
      }
    }

    // If no audio scene is active, clear tracking
    if (activeSceneIdx === null) {
      activeAudioSceneRef.current = null;
    }

    // Pause other scenes (but not the pre-rolled next scene)
    const preRolledSceneIdx = preRolledClipRef.current
      ? clips.find(c => c.id === preRolledClipRef.current)?.sceneIndex ?? -1
      : -1;
    audioRefs.current.forEach((audio, sceneIdx) => {
      if (sceneIdx !== activeSceneIdx && sceneIdx !== preRolledSceneIdx && !audio.paused) {
        audio.pause();
      }
    });
  }

  function syncVideoImperative(clips: TimelineClip[], time: number, forcedSeek?: boolean) {
    let activeClipId: string | null = null;

    for (const clip of clips) {
      if (!clip.videoUrl) continue;
      if (time >= clip.startTime && time < clip.endTime) {
        activeClipId = clip.id;
        const localTime = time - clip.startTime;
        const videoEl = videoElRefs.current.get(clip.id);
        if (!videoEl) continue;

        const isNewClip = activeVideoClipRef.current !== clip.id;
        const alreadyPlaying = !videoEl.paused;

        // Skip seek+play if already running (pre-rolled) — just adopt it
        if (isNewClip && alreadyPlaying) {
          // Pre-rolled — already playing, don't interrupt
        } else {
          const drift = Math.abs(videoEl.currentTime - localTime);
          if (forcedSeek || (isNewClip && drift > 0.05) || drift > 1.5) {
            videoEl.currentTime = localTime;
          }
          if (isNewClip && isPlayingRef.current && !isScrubbingRef.current) {
            videoEl.play().catch(() => {});
          }
        }

        activeVideoClipRef.current = clip.id;
        break;
      }
    }

    // If no video clip is active, clear tracking
    if (!activeClipId) {
      activeVideoClipRef.current = null;
    }

    // Pause inactive videos (but not the pre-rolled next clip)
    videoElRefs.current.forEach((videoEl, clipId) => {
      if (clipId !== activeClipId && clipId !== preRolledClipRef.current && !videoEl.paused) {
        videoEl.pause();
      }
    });
  }

  /** Get the actual audio-synced time for a scene, falling back to RAF time */
  function getAudioSyncedTime(tl: AdTimeline, rafTime: number): number {
    const videoTrack = tl.tracks.find((t) => t.type === "video");
    if (!videoTrack) return rafTime;

    for (const script of tl.voiceoverScripts) {
      if (!script.audioUrl) continue;
      const clip = videoTrack.clips.find((c) => c.sceneIndex === script.sceneIndex);
      if (!clip) continue;
      if (rafTime >= clip.startTime && rafTime < clip.endTime) {
        const audio = audioRefs.current.get(script.sceneIndex);
        if (audio && !audio.paused && audio.currentTime > 0) {
          // Use the actual audio position as source of truth
          return clip.startTime + audio.currentTime;
        }
        break;
      }
    }
    return rafTime;
  }

  function updateCaptionsDOM(tl: AdTimeline, rafTime: number) {
    const el = captionRef.current;
    if (!el) return;

    // Only show captions when audio is actually playing — no words before voice starts
    const videoTrack = tl.tracks.find((t) => t.type === "video");
    let audioIsPlaying = false;
    if (videoTrack) {
      for (const script of tl.voiceoverScripts) {
        if (!script.audioUrl) continue;
        const clip = videoTrack.clips.find((c) => c.sceneIndex === script.sceneIndex);
        if (!clip) continue;
        if (rafTime >= clip.startTime && rafTime < clip.endTime) {
          const audio = audioRefs.current.get(script.sceneIndex);
          audioIsPlaying = !!(audio && !audio.paused && audio.currentTime > 0);
          break;
        }
      }
    }

    if (!audioIsPlaying) {
      el.style.display = "none";
      return;
    }

    // Use audio clock for captions so words match the voice exactly
    const time = getAudioSyncedTime(tl, rafTime);
    const subtitle = getActiveSubtitle(tl, time);

    if (!subtitle) {
      el.style.display = "none";
      return;
    }

    el.style.display = "flex";
    // Build caption HTML directly — avoids React render cycle
    const html = subtitle.words
      .map((word, i) => {
        const isActive = i === subtitle.activeWordIdx;
        const color = isActive ? "#00e5ff" : "#ffffff";
        const bg = isActive ? "rgba(0,0,0,0.9)" : "rgba(0,0,0,0.7)";
        const shadow = isActive
          ? "0 0 12px rgba(0,229,255,0.6), 0 2px 8px rgba(0,0,0,0.9)"
          : "0 2px 8px rgba(0,0,0,0.9)";
        return `<span style="display:inline-block;padding:4px 8px;border-radius:6px;font-weight:900;text-transform:uppercase;letter-spacing:0.05em;font-size:clamp(20px,4vw,36px);color:${color};background:${bg};text-shadow:${shadow};line-height:1.3">${word}</span>`;
      })
      .join("");
    el.innerHTML = html;
  }

  // === Start/stop RAF — depends only on isPlaying prop ===
  useEffect(() => {
    if (isPlaying && !isScrubbingRef.current) {
      lastTimestampRef.current = null;
      lastUIUpdateRef.current = 0;
      // Reset tracking so sync functions treat this as a fresh start
      activeVideoClipRef.current = null;
      activeAudioSceneRef.current = null;
      preRolledClipRef.current = null;
      rafRef.current = requestAnimationFrame((ts) => tickRef.current?.(ts));
    } else {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastTimestampRef.current = null;
      // Pause all audio
      audioRefs.current.forEach((audio) => {
        if (!audio.paused) audio.pause();
      });
      // Pause all videos
      videoElRefs.current.forEach((videoEl) => {
        if (!videoEl.paused) videoEl.pause();
      });
      activeVideoClipRef.current = null;
      activeAudioSceneRef.current = null;
    }
    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isPlaying]);

  // === Sync on external time change (scrubbing from PlaybackControls) ===
  useEffect(() => {
    if (!isPlaying) {
      currentTimeRef.current = currentTime;
      updateVisualsImperative(videoClipsRef.current, currentTime);
      updateCaptionsDOM(timelineRef.current, currentTime);
      syncVideoImperative(videoClipsRef.current, currentTime, true);
      syncAudioImperative(timelineRef.current, videoClipsRef.current, currentTime, true);
    }
  }, [currentTime, isPlaying]);

  // === Initialize scene visibility on mount ===
  useEffect(() => {
    updateVisualsImperative(videoClipsRef.current, currentTimeRef.current);
  }, [videoClips]);

  // === Pre-buffer all audio + seek videos to 0 so scene transitions are instant ===
  useEffect(() => {
    const tl = timelineRef.current;
    // Pre-create audio elements
    for (const script of tl.voiceoverScripts) {
      if (!script.audioUrl) continue;
      if (audioRefs.current.has(script.sceneIndex)) continue;
      const audio = new Audio(script.audioUrl);
      audio.preload = "auto";
      audioRefs.current.set(script.sceneIndex, audio);
    }
    // Pre-buffer and seek all video elements to 0
    videoElRefs.current.forEach((videoEl) => {
      videoEl.load(); // force full buffer
      if (videoEl.readyState >= 1) {
        videoEl.currentTime = 0;
      } else {
        videoEl.addEventListener("loadedmetadata", () => { videoEl.currentTime = 0; }, { once: true });
      }
    });
  }, [timeline]);

  // === Cleanup audio on unmount ===
  useEffect(() => {
    return () => {
      audioRefs.current.forEach((audio) => {
        audio.pause();
        audio.src = "";
      });
      audioRefs.current.clear();
      videoElRefs.current.forEach((videoEl) => {
        videoEl.pause();
      });
      videoElRefs.current.clear();
    };
  }, []);

  // === Stable ref callback factory — avoids new function per clip per render ===
  const layerRefCallbacks = useRef(new Map<string, (el: HTMLDivElement | null) => void>());
  const videoRefCallbacks = useRef(new Map<string, (el: HTMLVideoElement | null) => void>());
  for (const clip of videoClips) {
    if (!layerRefCallbacks.current.has(clip.id)) {
      layerRefCallbacks.current.set(clip.id, (el: HTMLDivElement | null) => {
        if (el) sceneLayerRefs.current.set(clip.id, el);
        else sceneLayerRefs.current.delete(clip.id);
      });
    }
    if (clip.videoUrl && !videoRefCallbacks.current.has(clip.id)) {
      videoRefCallbacks.current.set(clip.id, (el: HTMLVideoElement | null) => {
        if (el) videoElRefs.current.set(clip.id, el);
        else videoElRefs.current.delete(clip.id);
      });
    }
  }

  return (
    <div className="relative w-full h-full bg-black flex items-center justify-center overflow-hidden">
      <div
        className="relative bg-black overflow-hidden"
        style={{ aspectRatio: "16/9", maxWidth: "100%", maxHeight: "100%", width: "100%" }}
      >
        {videoClips.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center text-gray-600 text-sm">
            No clips on video track
          </div>
        )}

        {/* Pre-render ALL scene layers — show/hide via opacity (no mount/unmount) */}
        {videoClips.map((clip) => (
          <div
            key={clip.id}
            ref={layerRefCallbacks.current.get(clip.id)}
            className="absolute inset-0"
            style={{
              opacity: 0,
              willChange: "transform, opacity",
              transformOrigin: "center center",
            }}
          >
            {clip.videoUrl ? (
              <video
                ref={videoRefCallbacks.current.get(clip.id)}
                src={clip.videoUrl}
                className="w-full h-full object-cover"
                muted
                playsInline
                preload="auto"
              />
            ) : clip.imageUrl ? (
              <img
                src={clip.imageUrl}
                alt={clip.label}
                className="w-full h-full object-cover"
                draggable={false}
              />
            ) : (
              <div className="w-full h-full bg-gray-800 flex items-center justify-center text-gray-500 text-sm">
                Scene {clip.sceneIndex + 1}
              </div>
            )}
          </div>
        ))}

        {/* Caption overlay — direct DOM updates, no React re-renders */}
        <div className="absolute bottom-8 left-0 right-0 flex justify-center px-6 pointer-events-none z-10">
          <div
            ref={captionRef}
            className="flex flex-wrap justify-center gap-x-1.5 gap-y-1"
            style={{ display: "none" }}
          />
        </div>

        {/* Scrub overlay */}
        <div
          className="absolute inset-0 z-20"
          style={{ cursor: "default" }}
          onMouseDown={() => {
            isScrubbingRef.current = true;
            setIsPlaying(false);
          }}
          onMouseUp={() => {
            isScrubbingRef.current = false;
          }}
        />
      </div>
    </div>
  );
}
