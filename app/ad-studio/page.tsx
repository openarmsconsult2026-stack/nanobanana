"use client";

import { useState, useRef, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

interface AdBrief {
  businessName: string;
  industry: string;
  brandColors: string[];
  targetAudience: string;
  goal: string;
  keyMessage: string;
  tone: string;
  cta: string;
  sceneCount: number;
}

interface AdScene {
  scene: number;
  title: string;
  prompt: string;
  cameraMove?: string;
  cameraMoveId?: string;
  duration?: number;
  notes?: string;
  imageUrl?: string;
  videoUrl?: string;
  sceneType?: "people" | "environment" | "action" | "cta";
}

const IMAGE_COSTS: Record<string, number> = {
  "flux-2-dev": 0,
  "flux-2-pro": 0,
  "imagen-4.0-fast-generate-001": 0.02,
  "imagen-4.0-generate-001": 0.04,
  "imagen-4.0-ultra-generate-001": 0.06,
};

const VIDEO_COSTS: Record<string, number> = {
  "veo-3.1-fast-generate-preview": 0.15,
  "veo-3.1-generate-preview": 0.60,
};

const IMAGE_MODEL_LABELS: Record<string, string> = {
  "flux-2-dev": "Flux 2 Dev (Free)",
  "flux-2-pro": "Flux 2 Pro (Free)",
  "imagen-4.0-fast-generate-001": "Imagen 4 Fast ($0.02)",
  "imagen-4.0-generate-001": "Imagen 4 Standard ($0.04)",
  "imagen-4.0-ultra-generate-001": "Imagen 4 Ultra ($0.06)",
};

const STEP_TITLES = ["Client Brief", "Storyboard", "Images", "Videos", "Preview"];

const defaultBrief: AdBrief = {
  businessName: "",
  industry: "",
  brandColors: ["#00b4d8", "#0891b2", "#06d6a0", "#ffffff", "#000000"],
  targetAudience: "",
  goal: "Drive website traffic",
  keyMessage: "",
  tone: "Professional",
  cta: "Learn More",
  sceneCount: 6,
};

export default function AdStudioPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background flex items-center justify-center"><div className="w-8 h-8 rounded-full border-2 border-cyan-400/30 border-t-cyan-400 animate-spin" /></div>}>
      <AdStudioInner />
    </Suspense>
  );
}

function AdStudioInner() {
  const [step, setStep] = useState(1);
  const [brief, setBrief] = useState<AdBrief>(defaultBrief);
  const [scenes, setScenes] = useState<AdScene[]>([]);
  const [imageModel, setImageModel] = useState("imagen-4.0-fast-generate-001");
  const [videoModel, setVideoModel] = useState("veo-3.1-fast-generate-preview");
  const [videoDuration, setVideoDuration] = useState(5);
  const [generatingStoryboard, setGeneratingStoryboard] = useState(false);
  const [imageStatuses, setImageStatuses] = useState<Record<number, "idle" | "generating" | "done" | "error">>({});
  const [videoStatuses, setVideoStatuses] = useState<Record<number, "idle" | "generating" | "polling" | "done" | "error">>({});
  const [videoTimers, setVideoTimers] = useState<Record<number, number>>({});
  const [veoOperations, setVeoOperations] = useState<Record<number, string>>({});
  const [error, setError] = useState("");
  const [generateAllProgress, setGenerateAllProgress] = useState(0);
  const [projectId, setProjectId] = useState<string | null>(null);
  const searchParams = useSearchParams();
  const timerRefs = useRef<Record<number, NodeJS.Timeout>>({});

  useEffect(() => {
    const id = searchParams.get("id");
    if (!id) return;
    fetch(`/api/ad-projects?id=${encodeURIComponent(id)}`)
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (!data?.project) return;
        const p = data.project;
        setProjectId(p.id);
        setBrief(p.brief);
        if (p.scenes?.length) {
          setScenes(p.scenes);
          const imgS: Record<number, "idle" | "generating" | "done" | "error"> = {};
          const vidS: Record<number, "idle" | "generating" | "polling" | "done" | "error"> = {};
          p.scenes.forEach((s: { imageUrl?: string; videoUrl?: string }, i: number) => {
            if (s.imageUrl) imgS[i] = "done";
            if (s.videoUrl) vidS[i] = "done";
          });
          setImageStatuses(imgS);
          setVideoStatuses(vidS);
        }
        const stepMap: Record<string, number> = { draft: 1, storyboard: 2, images: 3, videos: 4, complete: 5 };
        setStep(stepMap[p.status] ?? 1);
      })
      .catch(() => {});
  }, [searchParams]);

  const imageCostPerScene = IMAGE_COSTS[imageModel] ?? 0;
  const videoCostPerSec = VIDEO_COSTS[videoModel] ?? 0;
  const totalImageCost = imageCostPerScene * scenes.length;
  const totalVideoCost = videoCostPerSec * videoDuration * scenes.filter(s => s.sceneType !== "people").length;

  function updateScene(index: number, updates: Partial<AdScene>) {
    setScenes(prev => prev.map((s, i) => i === index ? { ...s, ...updates } : s));
  }

  function setBriefField<K extends keyof AdBrief>(key: K, value: AdBrief[K]) {
    setBrief(prev => ({ ...prev, [key]: value }));
  }

  function setBrandColor(idx: number, val: string) {
    setBrief(prev => {
      const colors = [...prev.brandColors];
      colors[idx] = val;
      return { ...prev, brandColors: colors };
    });
  }

  async function saveProject(fields: { scenes?: AdScene[]; status?: string; brief?: AdBrief }, existingId?: string | null) {
    const id = existingId ?? projectId;
    if (!id) {
      // Create new project
      try {
        const res = await fetch("/api/ad-projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "create", brief }),
        });
        if (res.ok) {
          const data = await res.json();
          setProjectId(data.project.id);
          if (fields.scenes || fields.status) {
            await fetch("/api/ad-projects", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "update", id: data.project.id, ...fields }),
            });
          }
          return data.project.id;
        }
      } catch {}
      return null;
    }
    // Update existing
    try {
      await fetch("/api/ad-projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update", id, ...fields }),
      });
    } catch {}
    return id;
  }

  async function saveScene(sceneIndex: number, updates: Partial<AdScene>) {
    if (!projectId) return;
    try {
      await fetch("/api/ad-projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update-scene", id: projectId, sceneIndex, updates }),
      });
    } catch {}
  }

  async function generateStoryboard() {
    if (!brief.businessName || !brief.industry) {
      setError("Business name and industry are required.");
      return;
    }
    setError("");
    setGeneratingStoryboard(true);
    try {
      const res = await fetch("/api/script-writer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "ad-storyboard",
          input: brief.industry,
          count: brief.sceneCount,
          businessName: brief.businessName,
          brandColors: brief.brandColors,
          targetAudience: brief.targetAudience,
          goal: brief.goal,
          keyMessage: brief.keyMessage,
          tone: brief.tone,
          cta: brief.cta,
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `API error: ${res.status}`);
      }
      const data = await res.json();
      const rawScenes: AdScene[] = Array.isArray(data.results) ? data.results : Array.isArray(data.scenes) ? data.scenes : [];
      setScenes(rawScenes);
      setImageStatuses({});
      setVideoStatuses({});
      setVeoOperations({});
      setStep(2);
      const newId = await saveProject({ scenes: rawScenes, status: "storyboard" });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to generate storyboard.");
    } finally {
      setGeneratingStoryboard(false);
    }
  }

  async function generateImage(sceneIndex: number) {
    const scene = scenes[sceneIndex];
    if (!scene) return;
    setImageStatuses(prev => ({ ...prev, [sceneIndex]: "generating" }));
    try {
      const res = await fetch("/api/generate-gemini", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: scene.prompt, model: imageModel }),
      });
      if (!res.ok) throw new Error(`API error: ${res.status}`);
      const data = await res.json();
      const url = data.imageUrl || data.url || data.image;
      updateScene(sceneIndex, { imageUrl: url });
      setImageStatuses(prev => ({ ...prev, [sceneIndex]: "done" }));
      await saveScene(sceneIndex, { imageUrl: url });
      saveProject({ status: "images" });
    } catch (e: unknown) {
      setImageStatuses(prev => ({ ...prev, [sceneIndex]: "error" }));
      setError(e instanceof Error ? e.message : "Image generation failed.");
    }
  }

  async function generateAllImages() {
    setError("");
    setGenerateAllProgress(0);
    let done = 0;
    await Promise.allSettled(
      scenes.map((_, i) =>
        generateImage(i).then(() => {
          done++;
          setGenerateAllProgress(Math.round((done / scenes.length) * 100));
        })
      )
    );
  }

  function startVideoTimer(sceneIndex: number) {
    setVideoTimers(prev => ({ ...prev, [sceneIndex]: 0 }));
    timerRefs.current[sceneIndex] = setInterval(() => {
      setVideoTimers(prev => ({ ...prev, [sceneIndex]: (prev[sceneIndex] ?? 0) + 1 }));
    }, 1000);
  }

  function stopVideoTimer(sceneIndex: number) {
    if (timerRefs.current[sceneIndex]) {
      clearInterval(timerRefs.current[sceneIndex]);
      delete timerRefs.current[sceneIndex];
    }
  }

  async function generateVideo(sceneIndex: number) {
    const scene = scenes[sceneIndex];
    if (!scene) return;
    // Skip Veo for people scenes — Ken Burns on Imagen image avoids face glitches
    if (scene.sceneType === "people") {
      setVideoStatuses(prev => ({ ...prev, [sceneIndex]: "done" }));
      return;
    }
    setVideoStatuses(prev => ({ ...prev, [sceneIndex]: "generating" }));
    startVideoTimer(sceneIndex);
    try {
      const res = await fetch("/api/generate-veo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: scene.prompt,
          model: videoModel,
          duration: videoDuration,
          aspectRatio: "16:9",
          adProjectId: projectId,
          sceneIndex,
        }),
      });
      if (!res.ok) throw new Error(`API error: ${res.status}`);
      const data = await res.json();
      const operationId = data.operationId || data.id || data.name;
      setVeoOperations(prev => ({ ...prev, [sceneIndex]: operationId }));
      setVideoStatuses(prev => ({ ...prev, [sceneIndex]: "polling" }));
      await pollVideo(sceneIndex, operationId);
    } catch (e: unknown) {
      setVideoStatuses(prev => ({ ...prev, [sceneIndex]: "error" }));
      setError(e instanceof Error ? e.message : "Video generation failed.");
      stopVideoTimer(sceneIndex);
    }
  }

  async function pollVideo(sceneIndex: number, operationId: string) {
    const maxAttempts = 60;
    for (let i = 0; i < maxAttempts; i++) {
      await new Promise(r => setTimeout(r, 3000));
      try {
        const res = await fetch(`/api/generate-veo?id=${encodeURIComponent(operationId)}`);
        if (!res.ok) continue;
        const data = await res.json();
        if ((data.done || data.status === "complete") && data.videoUrl) {
          updateScene(sceneIndex, { videoUrl: data.videoUrl });
          setVideoStatuses(prev => ({ ...prev, [sceneIndex]: "done" }));
          stopVideoTimer(sceneIndex);
          await saveScene(sceneIndex, { videoUrl: data.videoUrl });
          saveProject({ status: "videos" });
          return;
        }
      } catch {
        // continue polling
      }
    }
    setVideoStatuses(prev => ({ ...prev, [sceneIndex]: "error" }));
    stopVideoTimer(sceneIndex);
  }

  async function saveToGallery() {
    try {
      for (const scene of scenes) {
        if (!scene.imageUrl) continue;
        await fetch("/api/gallery", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: `ad-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            url: scene.imageUrl,
            prompt: scene.prompt,
            model: imageModel,
            width: 1024,
            height: 1024,
            type: "image",
          }),
        });
      }
      saveProject({ status: "complete" });
    } catch {
      setError("Failed to save to gallery.");
    }
  }

  function downloadImage(url: string, name: string) {
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
  }

  function downloadAllImages() {
    scenes.forEach((s, i) => {
      if (s.imageUrl) {
        setTimeout(() => downloadImage(s.imageUrl!, `${brief.businessName}-scene-${i + 1}.png`), i * 300);
      }
    });
  }

  function resetProject() {
    setBrief(defaultBrief);
    setScenes([]);
    setImageStatuses({});
    setVideoStatuses({});
    setVeoOperations({});
    setVideoTimers({});
    setError("");
    setGenerateAllProgress(0);
    setProjectId(null);
    setStep(1);
  }

  const doneImages = Object.values(imageStatuses).filter(s => s === "done").length;
  const doneVideos = Object.values(videoStatuses).filter(s => s === "done").length;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="max-w-5xl mx-auto px-4 py-8">
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold mb-1">Ad Studio</h1>
              <p className="text-gray-400 text-sm">Generate complete ad campaigns with AI-powered storyboards and visuals.</p>
            </div>
            <Link href="/ad-studio/projects"
              className="px-4 py-2 rounded-xl border border-border text-sm hover:bg-surface-light flex items-center gap-2">
              My Projects
            </Link>
          </div>
        </div>

        {/* Step Indicator */}
        <div className="flex items-center mb-10">
          {STEP_TITLES.map((title, i) => {
            const s = i + 1;
            const active = s === step;
            const done = s < step;
            return (
              <div key={s} className="flex items-center flex-1 last:flex-none">
                <div className="flex flex-col items-center">
                  <button
                    onClick={() => { if (done || active) setStep(s); }}
                    className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold border-2 transition-colors ${
                      done ? "bg-cyan-500 border-cyan-500 text-black cursor-pointer" :
                      active ? "border-cyan-500 text-cyan-400 cursor-default" :
                      "border-border text-gray-500 cursor-not-allowed"
                    }`}
                    style={active ? { borderColor: "#00b4d8", color: "#00b4d8" } : done ? { backgroundColor: "#00b4d8", borderColor: "#00b4d8" } : {}}
                  >
                    {done ? "✓" : s}
                  </button>
                  <span className={`text-xs mt-1 hidden sm:block ${active ? "text-cyan-400" : done ? "text-cyan-600" : "text-gray-500"}`}
                    style={active ? { color: "#00b4d8" } : {}}>
                    {title}
                  </span>
                </div>
                {i < STEP_TITLES.length - 1 && (
                  <div className={`flex-1 h-0.5 mx-2 ${done ? "bg-cyan-500" : "bg-border"}`}
                    style={done ? { backgroundColor: "#00b4d8" } : {}} />
                )}
              </div>
            );
          })}
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-900/30 border border-red-700 rounded-xl text-red-300 text-sm">
            {error}
            <button className="ml-4 text-red-400 hover:text-red-200" onClick={() => setError("")}>✕</button>
          </div>
        )}

        {/* STEP 1 */}
        {step === 1 && (
          <div className="space-y-6">
            <h2 className="text-xl font-semibold">Client Brief</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Business Name *</label>
                <input className="w-full bg-surface border border-border rounded-xl px-4 py-2.5 focus:outline-none focus:border-cyan-500 text-sm"
                  style={{ borderColor: brief.businessName ? undefined : undefined }}
                  placeholder="e.g. Acme Dental"
                  value={brief.businessName}
                  onChange={e => setBriefField("businessName", e.target.value)} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Industry *</label>
                <input className="w-full bg-surface border border-border rounded-xl px-4 py-2.5 focus:outline-none focus:border-cyan-500 text-sm"
                  placeholder="e.g. Healthcare, Real Estate"
                  value={brief.industry}
                  onChange={e => setBriefField("industry", e.target.value)} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Target Audience</label>
                <input className="w-full bg-surface border border-border rounded-xl px-4 py-2.5 focus:outline-none focus:border-cyan-500 text-sm"
                  placeholder="e.g. Homeowners aged 35-55"
                  value={brief.targetAudience}
                  onChange={e => setBriefField("targetAudience", e.target.value)} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">CTA Text</label>
                <input className="w-full bg-surface border border-border rounded-xl px-4 py-2.5 focus:outline-none focus:border-cyan-500 text-sm"
                  placeholder="e.g. Book Now, Get Started"
                  value={brief.cta}
                  onChange={e => setBriefField("cta", e.target.value)} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Goal</label>
                <select className="w-full bg-surface border border-border rounded-xl px-4 py-2.5 focus:outline-none focus:border-cyan-500 text-sm"
                  value={brief.goal} onChange={e => setBriefField("goal", e.target.value)}>
                  {["Drive website traffic","Generate leads","Increase brand awareness","Boost sales","Event promotion"].map(g => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Tone</label>
                <select className="w-full bg-surface border border-border rounded-xl px-4 py-2.5 focus:outline-none focus:border-cyan-500 text-sm"
                  value={brief.tone} onChange={e => setBriefField("tone", e.target.value)}>
                  {["Professional","Friendly","Urgent","Luxury","Fun & Playful","Bold & Confident"].map(t => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Scene Count (4–12)</label>
                <input type="number" min={4} max={12}
                  className="w-full bg-surface border border-border rounded-xl px-4 py-2.5 focus:outline-none focus:border-cyan-500 text-sm"
                  value={brief.sceneCount}
                  onChange={e => setBriefField("sceneCount", Math.max(4, Math.min(12, Number(e.target.value))))} />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1">Key Message</label>
              <textarea rows={3}
                className="w-full bg-surface border border-border rounded-xl px-4 py-2.5 focus:outline-none focus:border-cyan-500 text-sm resize-none"
                placeholder="The main message you want to communicate..."
                value={brief.keyMessage}
                onChange={e => setBriefField("keyMessage", e.target.value)} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Brand Colors</label>
              <div className="flex gap-3 flex-wrap">
                {brief.brandColors.map((c, i) => (
                  <div key={i} className="flex flex-col items-center gap-1">
                    <div className="relative w-10 h-10 rounded-lg overflow-hidden border border-border cursor-pointer"
                      style={{ backgroundColor: c }}>
                      <input type="color" value={c}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        onChange={e => setBrandColor(i, e.target.value)} />
                    </div>
                    <input className="w-20 bg-surface border border-border rounded px-1 py-0.5 text-xs text-center focus:outline-none focus:border-cyan-500"
                      value={c} onChange={e => setBrandColor(i, e.target.value)} />
                  </div>
                ))}
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button
                onClick={generateStoryboard}
                disabled={generatingStoryboard}
                className="px-8 py-3 rounded-xl font-semibold text-sm text-black disabled:opacity-60 disabled:cursor-not-allowed"
                style={{ background: "linear-gradient(to right, #00b4d8, #0891b2)" }}>
                {generatingStoryboard ? (
                  <span className="flex items-center gap-2"><span className="generating inline-block w-4 h-4 rounded-full border-2 border-black/30 border-t-black animate-spin" />Generating Storyboard…</span>
                ) : "Generate Storyboard →"}
              </button>
            </div>
          </div>
        )}

        {/* STEP 2 */}
        {step === 2 && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              <h2 className="text-xl font-semibold mb-2">Storyboard Review</h2>
              {scenes.map((scene, i) => (
                <div key={i} className="bg-surface border border-border rounded-xl p-4 space-y-3">
                  <div className="flex items-center gap-3">
                    <span className="w-8 h-8 flex items-center justify-center rounded-full text-xs font-bold text-black flex-shrink-0"
                      style={{ backgroundColor: "#00b4d8" }}>{scene.scene}</span>
                    <input
                      className="flex-1 bg-transparent border-b border-border focus:border-cyan-500 focus:outline-none text-sm font-medium py-0.5"
                      value={scene.title}
                      onChange={e => updateScene(i, { title: e.target.value })} />
                    {scene.duration && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-surface-light border border-border text-gray-400">{scene.duration}s</span>
                    )}
                  </div>
                  <textarea rows={3}
                    className="w-full bg-background border border-border rounded-lg px-3 py-2 text-xs text-gray-300 focus:outline-none focus:border-cyan-500 resize-none"
                    value={scene.prompt}
                    onChange={e => updateScene(i, { prompt: e.target.value })} />
                  <div className="flex items-center gap-2 flex-wrap">
                    {scene.cameraMove && (
                      <span className="text-xs px-2 py-0.5 rounded-full border border-border text-gray-400">
                        🎥 {scene.cameraMove}
                      </span>
                    )}
                    {scene.cameraMoveId && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-cyan-900/30 border border-cyan-800/40 text-cyan-400">{scene.cameraMoveId}</span>
                    )}
                  </div>
                  {scene.notes && <p className="text-xs text-gray-500">{scene.notes}</p>}
                </div>
              ))}
            </div>

            {/* Cost Panel */}
            <div className="space-y-4">
              <div className="bg-surface border border-border rounded-xl p-4 sticky top-4">
                <h3 className="text-sm font-semibold mb-3">Cost Estimate</h3>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">Image Model</label>
                    <select className="w-full bg-background border border-border rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-cyan-500"
                      value={imageModel} onChange={e => setImageModel(e.target.value)}>
                      {Object.entries(IMAGE_MODEL_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>{v}</option>
                      ))}
                    </select>
                  </div>
                  <div className="text-xs space-y-1 text-gray-400 border-t border-border pt-3">
                    <div className="flex justify-between"><span>Images ({scenes.length} × ${imageCostPerScene.toFixed(2)})</span><span className="text-white">${totalImageCost.toFixed(2)}</span></div>
                  </div>
                  <div>
                    <label className="block text-xs text-gray-400 mb-1">Video Model (optional)</label>
                    <select className="w-full bg-background border border-border rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-cyan-500"
                      value={videoModel} onChange={e => setVideoModel(e.target.value)}>
                      {Object.entries(VIDEO_COSTS).map(([k, v]) => (
                        <option key={k} value={k}>{k} (${v}/s)</option>
                      ))}
                    </select>
                  </div>
                  <div className="text-xs space-y-1 text-gray-400">
                    <div className="flex justify-between"><span>Videos ({scenes.length} × {videoDuration}s × ${videoCostPerSec.toFixed(2)})</span><span className="text-white">${totalVideoCost.toFixed(2)}</span></div>
                  </div>
                  <div className="border-t border-border pt-3 flex justify-between text-sm font-semibold">
                    <span>Total Est.</span>
                    <span style={{ color: "#00b4d8" }}>${(totalImageCost + totalVideoCost).toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-3 flex justify-between pt-2">
              <button onClick={() => setStep(1)} className="px-6 py-2.5 rounded-xl border border-border text-sm hover:bg-surface-light">← Back</button>
              <div className="flex gap-3">
                <button onClick={generateStoryboard} disabled={generatingStoryboard}
                  className="px-5 py-2.5 rounded-xl border border-border text-sm hover:bg-surface-light disabled:opacity-50">
                  {generatingStoryboard ? "Regenerating…" : "Regenerate"}
                </button>
                <button onClick={() => setStep(3)}
                  className="px-8 py-2.5 rounded-xl font-semibold text-sm text-black"
                  style={{ background: "linear-gradient(to right, #00b4d8, #0891b2)" }}>
                  Generate Images →
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3 */}
        {step === 3 && (
          <div className="space-y-6">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <h2 className="text-xl font-semibold">Image Generation</h2>
              <div className="flex items-center gap-3 flex-wrap">
                <select className="bg-surface border border-border rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-cyan-500"
                  value={imageModel} onChange={e => setImageModel(e.target.value)}>
                  {Object.entries(IMAGE_MODEL_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
                <button onClick={generateAllImages}
                  className="px-6 py-2.5 rounded-xl font-semibold text-sm text-black"
                  style={{ background: "linear-gradient(to right, #00b4d8, #0891b2)" }}>
                  Generate All
                </button>
              </div>
            </div>

            {generateAllProgress > 0 && generateAllProgress < 100 && (
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-gray-400">
                  <span>Generating images…</span>
                  <span>{doneImages} / {scenes.length}</span>
                </div>
                <div className="w-full h-2 bg-surface rounded-full overflow-hidden">
                  <div className="h-full rounded-full transition-all duration-300" style={{ width: `${generateAllProgress}%`, backgroundColor: "#00b4d8" }} />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {scenes.map((scene, i) => {
                const status = imageStatuses[i] ?? "idle";
                return (
                  <div key={i} className="bg-surface border border-border rounded-xl overflow-hidden">
                    <div className="aspect-video bg-background relative">
                      {scene.imageUrl ? (
                        <img src={scene.imageUrl} alt={scene.title} className="w-full h-full object-cover" />
                      ) : (
                        <div className={`w-full h-full flex items-center justify-center ${status === "generating" ? "shimmer" : ""}`}>
                          {status === "generating" ? (
                            <span className="text-xs text-gray-500 animate-pulse">Generating…</span>
                          ) : (
                            <span className="text-xs text-gray-600">No image yet</span>
                          )}
                        </div>
                      )}
                      <div className="absolute top-2 left-2">
                        <span className="w-6 h-6 flex items-center justify-center rounded-full text-xs font-bold text-black"
                          style={{ backgroundColor: "#00b4d8" }}>{scene.scene}</span>
                      </div>
                      {status === "done" && (
                        <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-green-500 flex items-center justify-center text-xs text-white">✓</div>
                      )}
                      {status === "error" && (
                        <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-red-500 flex items-center justify-center text-xs text-white">!</div>
                      )}
                    </div>
                    <div className="p-3 space-y-2">
                      <p className="text-sm font-medium truncate">{scene.title}</p>
                      <p className="text-xs text-gray-500 line-clamp-2">{scene.prompt}</p>
                      <div className="flex gap-2">
                        <button
                          onClick={() => generateImage(i)}
                          disabled={status === "generating"}
                          className="flex-1 py-1.5 rounded-lg text-xs font-medium border border-border hover:bg-surface-light disabled:opacity-50">
                          {status === "generating" ? "Generating…" : scene.imageUrl ? "Regenerate" : "Generate"}
                        </button>
                        {scene.imageUrl && (
                          <button onClick={() => downloadImage(scene.imageUrl!, `scene-${i + 1}.png`)}
                            className="px-3 py-1.5 rounded-lg text-xs border border-border hover:bg-surface-light">↓</button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-between pt-2">
              <button onClick={() => setStep(2)} className="px-6 py-2.5 rounded-xl border border-border text-sm hover:bg-surface-light">← Back</button>
              <div className="flex gap-3">
                <button onClick={() => setStep(5)} className="px-5 py-2.5 rounded-xl border border-border text-sm hover:bg-surface-light">Skip to Preview</button>
                <button onClick={() => setStep(4)}
                  className="px-8 py-2.5 rounded-xl font-semibold text-sm text-black"
                  style={{ background: "linear-gradient(to right, #00b4d8, #0891b2)" }}>
                  Continue to Videos →
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 4 */}
        {step === 4 && (
          <div className="space-y-6">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <h2 className="text-xl font-semibold">Video Generation</h2>
                <p className="text-xs text-gray-500 mt-0.5">Optional — generate video clips from your scenes</p>
              </div>
              <div className="flex items-center gap-3 flex-wrap">
                <select className="bg-surface border border-border rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-cyan-500"
                  value={videoModel} onChange={e => setVideoModel(e.target.value)}>
                  {Object.keys(VIDEO_COSTS).map(k => (
                    <option key={k} value={k}>{k}</option>
                  ))}
                </select>
                <div className="flex items-center gap-2">
                  <label className="text-xs text-gray-400">Duration:</label>
                  <select className="bg-surface border border-border rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-cyan-500"
                    value={videoDuration} onChange={e => setVideoDuration(Number(e.target.value))}>
                    {[5,6,7,8].map(d => <option key={d} value={d}>{d}s</option>)}
                  </select>
                </div>
                <button
                  onClick={() => scenes.forEach((_, i) => generateVideo(i))}
                  className="px-5 py-2.5 rounded-xl font-semibold text-sm text-black"
                  style={{ background: "linear-gradient(to right, #00b4d8, #0891b2)" }}>
                  Generate Selected
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {scenes.map((scene, i) => {
                const status = videoStatuses[i] ?? "idle";
                const timer = videoTimers[i] ?? 0;
                return (
                  <div key={i} className="bg-surface border border-border rounded-xl overflow-hidden">
                    <div className="aspect-video bg-background relative">
                      {scene.videoUrl ? (
                        <video src={scene.videoUrl} controls className="w-full h-full object-cover" />
                      ) : scene.imageUrl ? (
                        <img src={scene.imageUrl} alt={scene.title} className="w-full h-full object-cover opacity-60" />
                      ) : (
                        <div className={`w-full h-full flex items-center justify-center ${status === "generating" || status === "polling" ? "shimmer" : ""}`}>
                          <span className="text-xs text-gray-600">No image</span>
                        </div>
                      )}
                      {(status === "generating" || status === "polling") && (
                        <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center gap-2">
                          <div className="w-8 h-8 rounded-full border-2 border-cyan-400/30 border-t-cyan-400 animate-spin" />
                          <span className="text-xs text-cyan-400">{status === "polling" ? "Processing" : "Sending"}… {timer}s</span>
                        </div>
                      )}
                      {status === "done" && (
                        <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-green-500 flex items-center justify-center text-xs">✓</div>
                      )}
                    </div>
                    <div className="p-3 space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 flex items-center justify-center rounded-full text-xs font-bold text-black flex-shrink-0"
                          style={{ backgroundColor: "#00b4d8" }}>{scene.scene}</span>
                        <p className="text-sm font-medium truncate">{scene.title}</p>
                        {status === "error" && <span className="text-xs text-red-400 ml-auto">Failed</span>}
                      </div>
                      <button
                        onClick={() => generateVideo(i)}
                        disabled={status === "generating" || status === "polling" || scene.sceneType === "people"}
                        className="w-full py-1.5 rounded-lg text-xs font-medium border border-border hover:bg-surface-light disabled:opacity-50">
                        {scene.sceneType === "people" ? "📷 Ken Burns (no AI faces)" : status === "generating" || status === "polling" ? `Processing (${timer}s)…` : scene.videoUrl ? "Regenerate Video" : "Generate Video"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-between pt-2">
              <button onClick={() => setStep(3)} className="px-6 py-2.5 rounded-xl border border-border text-sm hover:bg-surface-light">← Back</button>
              <button onClick={() => setStep(5)}
                className="px-8 py-2.5 rounded-xl font-semibold text-sm text-black"
                style={{ background: "linear-gradient(to right, #00b4d8, #0891b2)" }}>
                Continue to Preview →
              </button>
            </div>
          </div>
        )}

        {/* STEP 5 */}
        {step === 5 && (
          <div className="space-y-6">
            <h2 className="text-xl font-semibold">Preview & Export</h2>

            {/* Project Summary */}
            <div className="bg-surface border border-border rounded-xl p-5 flex flex-wrap gap-6">
              <div>
                <p className="text-xs text-gray-500">Project</p>
                <p className="font-semibold">{brief.businessName || "Untitled"}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Industry</p>
                <p className="font-medium text-sm">{brief.industry || "—"}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Scenes</p>
                <p className="font-medium text-sm">{scenes.length}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Images</p>
                <p className="font-medium text-sm">{doneImages} generated</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Videos</p>
                <p className="font-medium text-sm">{doneVideos} generated</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Image Model</p>
                <p className="font-medium text-sm">{imageModel}</p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Est. Cost</p>
                <p className="font-medium text-sm" style={{ color: "#00b4d8" }}>${totalImageCost.toFixed(2)}</p>
              </div>
              <div className="flex items-center gap-2 ml-auto flex-wrap">
                {brief.brandColors.filter(Boolean).map((c, i) => (
                  <div key={i} className="w-5 h-5 rounded-full border border-border" style={{ backgroundColor: c }} />
                ))}
              </div>
            </div>

            {/* Assets Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {scenes.map((scene, i) => (
                <div key={i} className="bg-surface border border-border rounded-xl overflow-hidden">
                  {/* Video player */}
                  {scene.videoUrl && (
                    <div className="aspect-video bg-black relative">
                      <video src={scene.videoUrl} controls className="w-full h-full object-contain" playsInline />
                      <div className="absolute top-2 left-2">
                        <span className="w-6 h-6 flex items-center justify-center rounded-full text-xs font-bold text-black"
                          style={{ backgroundColor: "#00b4d8" }}>{scene.scene}</span>
                      </div>
                    </div>
                  )}
                  {/* Image (show below video, or as main if no video) */}
                  {scene.imageUrl && (
                    <div className={`${scene.videoUrl ? "h-32" : "aspect-video"} bg-background relative`}>
                      <img src={scene.imageUrl} alt={scene.title} className="w-full h-full object-cover" />
                      {!scene.videoUrl && (
                        <div className="absolute top-2 left-2">
                          <span className="w-6 h-6 flex items-center justify-center rounded-full text-xs font-bold text-black"
                            style={{ backgroundColor: "#00b4d8" }}>{scene.scene}</span>
                        </div>
                      )}
                    </div>
                  )}
                  {!scene.imageUrl && !scene.videoUrl && (
                    <div className="aspect-video bg-background flex items-center justify-center">
                      <span className="text-xs text-gray-600">No asset</span>
                    </div>
                  )}
                  <div className="p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium truncate">{scene.title}</p>
                      <div className="flex gap-1 flex-shrink-0">
                        {scene.imageUrl && <span className="text-xs px-1.5 py-0.5 rounded bg-surface-light text-gray-400">IMG</span>}
                        {scene.videoUrl && <span className="text-xs px-1.5 py-0.5 rounded bg-cyan-900/40 text-cyan-400">VID</span>}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {scene.imageUrl && (
                        <button onClick={() => downloadImage(scene.imageUrl!, `${brief.businessName}-scene-${i + 1}.png`)}
                          className="flex-1 py-1.5 rounded-lg text-xs font-medium border border-border hover:bg-surface-light">
                          Download Image
                        </button>
                      )}
                      {scene.videoUrl && (
                        <a href={scene.videoUrl} download={`${brief.businessName}-scene-${i + 1}.mp4`}
                          className="flex-1 py-1.5 rounded-lg text-xs font-medium border border-cyan-800/50 text-cyan-400 hover:bg-cyan-900/30 text-center">
                          Download Video
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button onClick={() => setStep(4)} className="px-6 py-2.5 rounded-xl border border-border text-sm hover:bg-surface-light">← Back</button>
              <div className="flex gap-3 ml-auto flex-wrap">
                <button onClick={saveToGallery} className="px-5 py-2.5 rounded-xl border border-border text-sm hover:bg-surface-light">Save to Gallery</button>
                <button onClick={downloadAllImages} className="px-5 py-2.5 rounded-xl border border-border text-sm hover:bg-surface-light">Download All Images</button>
                <button onClick={() => scenes.forEach((s, i) => { if (s.videoUrl) { const a = document.createElement("a"); a.href = s.videoUrl; a.download = `${brief.businessName}-scene-${i + 1}.mp4`; setTimeout(() => a.click(), i * 300); } })}
                  className="px-5 py-2.5 rounded-xl border border-border text-sm hover:bg-surface-light">Download All Videos</button>
                <Link href="/ad-studio/projects" className="px-5 py-2.5 rounded-xl border border-border text-sm hover:bg-surface-light">My Projects</Link>
                <button onClick={resetProject}
                  className="px-8 py-2.5 rounded-xl font-semibold text-sm text-black"
                  style={{ background: "linear-gradient(to right, #00b4d8, #0891b2)" }}>
                  New Project
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
