"use client";

interface PlaybackControlsProps {
  currentTime: number;
  setCurrentTime: (t: number) => void;
  totalDuration: number;
  isPlaying: boolean;
  setIsPlaying: (p: boolean) => void;
}

function formatTime(seconds: number): string {
  const mm = Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0");
  const ss = Math.floor(seconds % 60)
    .toString()
    .padStart(2, "0");
  const ms = Math.floor((seconds % 1) * 100)
    .toString()
    .padStart(2, "0");
  return `${mm}:${ss}.${ms}`;
}

export default function PlaybackControls({
  currentTime,
  setCurrentTime,
  totalDuration,
  isPlaying,
  setIsPlaying,
}: PlaybackControlsProps) {
  const scrubberMax = Math.max(totalDuration, 0.01);

  return (
    <div className="flex flex-col gap-1.5">
      {/* Scrubber row */}
      <div className="flex items-center gap-2">
        <span className="text-xs text-gray-400 font-mono w-20 shrink-0">
          {formatTime(currentTime)}
        </span>
        <input
          type="range"
          min={0}
          max={scrubberMax}
          step={0.01}
          value={currentTime}
          onChange={(e) => {
            setCurrentTime(parseFloat(e.target.value));
            setIsPlaying(false);
          }}
          className="flex-1 h-1.5 bg-gray-700 rounded-full appearance-none cursor-pointer"
          style={{
            accentColor: "#00b4d8",
          }}
        />
        <span className="text-xs text-gray-500 font-mono w-20 shrink-0 text-right">
          {formatTime(totalDuration)}
        </span>
      </div>

      {/* Controls row */}
      <div className="flex items-center gap-3">
        {/* Rewind */}
        <button
          onClick={() => {
            setCurrentTime(0);
            setIsPlaying(false);
          }}
          className="text-gray-400 hover:text-foreground p-1 rounded"
          title="Rewind to start"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
            <path d="M6 6h2v12H6zm3.5 6 8.5 6V6z" />
          </svg>
        </button>

        {/* Play / Pause */}
        <button
          onClick={() => setIsPlaying(!isPlaying)}
          className="w-8 h-8 flex items-center justify-center rounded-full bg-cyan text-black hover:bg-cyan-dim"
          title={isPlaying ? "Pause (Space)" : "Play (Space)"}
        >
          {isPlaying ? (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <rect x="6" y="5" width="4" height="14" />
              <rect x="14" y="5" width="4" height="14" />
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          )}
        </button>

        {/* Time display */}
        <span className="text-xs text-gray-400 font-mono">
          {formatTime(currentTime)} / {formatTime(totalDuration)}
        </span>
      </div>
    </div>
  );
}
