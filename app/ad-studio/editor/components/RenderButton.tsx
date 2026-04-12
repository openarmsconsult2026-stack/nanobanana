"use client";

import { useState, useRef } from "react";
import type { AdTimeline } from "@/lib/timeline";

interface RenderButtonProps {
  timeline: AdTimeline;
  projectId: string;
}

type RenderState = "idle" | "rendering" | "done" | "error";

export default function RenderButton({ timeline, projectId }: RenderButtonProps) {
  const [state, setState] = useState<RenderState>("idle");
  const [progress, setProgress] = useState(0);
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const jobIdRef = useRef<string | null>(null);

  const stopPolling = () => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  const startPolling = (jobId: string) => {
    jobIdRef.current = jobId;
    pollRef.current = setInterval(async () => {
      try {
        const res = await fetch(
          `/api/render-status?jobId=${encodeURIComponent(jobId)}&projectId=${encodeURIComponent(projectId)}`
        );
        const data = await res.json();

        if (data.progress !== undefined) {
          setProgress(Math.round(data.progress * 100));
        }

        if (data.status === "done" || data.outputUrl) {
          stopPolling();
          setOutputUrl(data.outputUrl ?? null);
          setState("done");
          setProgress(100);
        } else if (data.status === "error" || data.error) {
          stopPolling();
          setErrorMsg(data.error ?? "Render failed");
          setState("error");
        }
      } catch {
        // Keep polling on transient errors
      }
    }, 2000);
  };

  const handleRender = async () => {
    setState("rendering");
    setProgress(0);
    setErrorMsg(null);
    setOutputUrl(null);

    try {
      const res = await fetch("/api/render", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ timeline, projectId }),
      });
      const data = await res.json();

      if (!res.ok || data.error) {
        setErrorMsg(data.error ?? "Failed to start render");
        setState("error");
        return;
      }

      if (data.jobId) {
        startPolling(data.jobId);
      } else if (data.outputUrl) {
        // Synchronous render
        setOutputUrl(data.outputUrl);
        setState("done");
        setProgress(100);
      } else {
        setErrorMsg("No job ID returned");
        setState("error");
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Network error");
      setState("error");
    }
  };

  const handleReset = () => {
    stopPolling();
    setState("idle");
    setProgress(0);
    setOutputUrl(null);
    setErrorMsg(null);
  };

  return (
    <div className="flex items-center gap-2">
      {/* Error message */}
      {state === "error" && errorMsg && (
        <span className="text-red-400 text-xs max-w-xs truncate" title={errorMsg}>
          {errorMsg}
        </span>
      )}

      {/* Progress bar */}
      {state === "rendering" && (
        <div className="flex items-center gap-2">
          <div className="w-24 h-1.5 bg-gray-700 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{
                width: `${progress}%`,
                background: "#00b4d8",
              }}
            />
          </div>
          <span className="text-xs text-gray-400 font-mono w-8">{progress}%</span>
        </div>
      )}

      {/* Download link */}
      {state === "done" && outputUrl && (
        <a
          href={outputUrl}
          download
          className="text-xs text-cyan hover:text-cyan-dim underline"
        >
          Download
        </a>
      )}

      {/* Main button */}
      {state === "idle" || state === "error" ? (
        <button
          onClick={state === "error" ? handleReset : handleRender}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded text-sm font-semibold"
          style={{ background: "#0891b2", color: "white" }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
            <path d="M18 4l2 4h-3l-2-4H13l2 4h-3l-2-4H8l2 4H7L5 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-2zm-1 16H7l3-4h2l-1.5 2h3l1.5-2h2l-3 4z" />
          </svg>
          {state === "error" ? "Retry" : "Render Video"}
        </button>
      ) : state === "rendering" ? (
        <button
          disabled
          className="flex items-center gap-1.5 px-3 py-1.5 rounded text-sm font-semibold opacity-60 cursor-not-allowed"
          style={{ background: "#374151", color: "#9ca3af" }}
        >
          <svg
            className="w-3.5 h-3.5 animate-spin"
            viewBox="0 0 24 24"
            fill="none"
          >
            <circle
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
              className="opacity-25"
            />
            <path
              fill="currentColor"
              d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
              className="opacity-75"
            />
          </svg>
          Rendering...
        </button>
      ) : (
        <button
          onClick={handleReset}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded text-sm font-semibold"
          style={{ background: "#14532d", color: "#4ade80" }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
            <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" />
          </svg>
          Done
        </button>
      )}
    </div>
  );
}
