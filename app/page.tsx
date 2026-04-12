"use client";

import { useState, useCallback, useEffect, useRef } from "react";

const MODELS = [
  // Free tier (Flux)
  { id: "flux-2-dev", name: "Flux 2 Dev", desc: "High quality, free", tier: "free" as const, provider: "flux" as const },
  { id: "flux-2-pro", name: "Flux 2 Pro", desc: "Best quality, free", tier: "free" as const, provider: "flux" as const },
  { id: "flux-2-flex", name: "Flux 2 Flex", desc: "Flexible styles, free", tier: "free" as const, provider: "flux" as const },
  { id: "flux-2-klein-4b", name: "Klein 4B", desc: "Fast & light, free", tier: "free" as const, provider: "flux" as const },
  { id: "flux-2-klein-9b", name: "Klein 9B", desc: "Balanced, free", tier: "free" as const, provider: "flux" as const },
  // Premium tier (Gemini/Imagen)
  { id: "imagen-4.0-fast-generate-001", name: "Imagen 4 Fast", desc: "~$0.02/img, quick", tier: "premium" as const, provider: "gemini" as const },
  { id: "imagen-4.0-generate-001", name: "Imagen 4", desc: "~$0.04/img, high quality", tier: "premium" as const, provider: "gemini" as const },
  { id: "imagen-4.0-ultra-generate-001", name: "Imagen 4 Ultra", desc: "~$0.06/img, best quality", tier: "premium" as const, provider: "gemini" as const },
  { id: "gemini-2.5-flash-image", name: "Gemini 2.0 Flash", desc: "Fast native gen", tier: "premium" as const, provider: "gemini" as const },
  { id: "gemini-3-pro-image-preview", name: "Gemini 3 Pro", desc: "Highest quality", tier: "premium" as const, provider: "gemini" as const },
];

const SIZES = [
  { w: 512, h: 512, label: "512" },
  { w: 768, h: 768, label: "768" },
  { w: 1024, h: 1024, label: "1024" },
  { w: 1024, h: 1792, label: "Portrait" },
  { w: 1792, h: 1024, label: "Landscape" },
  { w: 1024, h: 576, label: "Cinematic" },
];

const ASPECT_RATIOS = [
  { value: "1:1", label: "1:1 Square" },
  { value: "3:4", label: "3:4 Portrait" },
  { value: "4:3", label: "4:3 Landscape" },
  { value: "9:16", label: "9:16 Tall" },
  { value: "16:9", label: "16:9 Wide" },
];

const SUGGESTIONS = [
  "A golden retriever running on a beach at sunset, professional photography, 8k",
  "Cyberpunk cityscape at night, neon lights reflecting on wet streets, cinematic",
  "A cozy cabin in the mountains during autumn, warm light from windows, misty",
  "Portrait of a samurai warrior in rain, dramatic lighting, hyper detailed",
  "Futuristic sports car on a coastal highway, aerial shot, golden hour",
  "An enchanted forest with bioluminescent plants, mystical atmosphere, fantasy art",
];

interface GeneratedImage {
  url: string;
  prompt: string;
  model: string;
  width: number;
  height: number;
  id: string;
  seed?: number;
}

interface Preset {
  id: string;
  name: string;
  model: string;
  sizeIdx: number;
  seed?: number;
  promptPrefix: string;
  negativePrompt: string;
  builtIn?: boolean;
}

export default function GeneratePage() {
  const [prompt, setPrompt] = useState("");
  const [negativePrompt, setNegativePrompt] = useState("");
  const [showNegative, setShowNegative] = useState(false);
  const [model, setModel] = useState("flux-2-dev");
  const [modelTier, setModelTier] = useState<"free" | "premium">("free");
  const [sizeIdx, setSizeIdx] = useState(2);
  const [aspectRatio, setAspectRatio] = useState("1:1");
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<GeneratedImage | null>(null);
  const [error, setError] = useState("");
  const [history, setHistory] = useState<GeneratedImage[]>([]);

  // Seed control
  const [seed, setSeed] = useState<number | null>(null);
  const [seedLocked, setSeedLocked] = useState(false);
  const [lastSeed, setLastSeed] = useState<number | null>(null);

  // Reference image
  const [showReference, setShowReference] = useState(false);
  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const [referenceThumb, setReferenceThumb] = useState<string | null>(null);
  const [showGalleryPicker, setShowGalleryPicker] = useState(false);
  const [galleryImages, setGalleryImages] = useState<GeneratedImage[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Presets
  const [presets, setPresets] = useState<Preset[]>([]);
  const [activePreset, setActivePreset] = useState<string | null>(null);
  const [showSavePreset, setShowSavePreset] = useState(false);
  const [presetName, setPresetName] = useState("");

  // Load presets on mount + check for reference image from gallery
  useEffect(() => {
    fetch("/api/presets")
      .then((r) => r.json())
      .then((d) => setPresets(d.presets || []))
      .catch(() => {});

    // Check if gallery passed a reference image
    const ref = sessionStorage.getItem("referenceImage");
    if (ref) {
      setReferenceImage(ref);
      setReferenceThumb(ref);
      setShowReference(true);
      sessionStorage.removeItem("referenceImage");
    }

    // Check if script writer sent a prompt
    const scriptPrompt = sessionStorage.getItem("scriptPrompt");
    if (scriptPrompt) {
      setPrompt(scriptPrompt);
      sessionStorage.removeItem("scriptPrompt");
    }
  }, []);

  const randomSeed = () => Math.floor(Math.random() * 2147483647);

  const generate = useCallback(async () => {
    if (!prompt.trim() || generating) return;

    // Abort any in-flight request before starting a new one
    abortControllerRef.current?.abort();
    abortControllerRef.current = new AbortController();
    const { signal } = abortControllerRef.current;

    setGenerating(true);
    setError("");
    setResult(null);

    try {
      const size = SIZES[sizeIdx];
      const useSeed =
        seed !== undefined && seed !== null ? seed : undefined;

      // If reference image is set, use img2img endpoint
      if (referenceImage) {
        const apiRes = await fetch("/api/img2img", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            prompt: prompt.trim(),
            referenceImage,
            width: size.w,
            height: size.h,
          }),
          signal,
        });

        const data = await apiRes.json();
        if (!apiRes.ok || data.error) throw new Error(data.error || apiRes.statusText);
        if (!data.url) throw new Error("No image returned");

        const img: GeneratedImage = {
          url: data.url,
          prompt: data.prompt,
          model: "flux-2-flex (img2img)",
          width: data.width,
          height: data.height,
          id: data.id,
        };
        setResult(img);
        setHistory((prev) => [img, ...prev]);
      } else {
        // Standard text-to-image
        const selectedModel = MODELS.find(m => m.id === model);
        const isGemini = selectedModel?.provider === "gemini";
        const endpoint = isGemini ? "/api/generate-gemini" : "/api/generate";

        const isImagen = model.startsWith("imagen-");
        const apiBody: Record<string, unknown> = {
          prompt: prompt.trim(),
          model,
          ...(isGemini && isImagen
            ? { aspectRatio }
            : isGemini
            ? { width: size.w, height: size.h }
            : { width: size.w, height: size.h, negativePrompt: negativePrompt.trim() || undefined, seed: useSeed }
          ),
        };

        const apiRes = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(apiBody),
          signal,
        });

        const data = await apiRes.json();
        if (!apiRes.ok || data.error) throw new Error(data.error || apiRes.statusText);
        if (!data.url) throw new Error("No image returned");

        const img: GeneratedImage = {
          url: data.url,
          prompt: data.prompt,
          model: data.model,
          width: data.width,
          height: data.height,
          id: data.id,
          seed: data.seed,
        };
        setResult(img);
        setHistory((prev) => [img, ...prev]);
        if (!isGemini) {
          setLastSeed(data.seed);

          // Auto-fill seed if locked
          if (seedLocked && data.seed !== undefined && data.seed !== null) {
            setSeed(data.seed);
          }
        }
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") return;
      const message = err instanceof Error ? err.message : "Unknown error";
      setError(message);
    } finally {
      setGenerating(false);
    }
  }, [prompt, negativePrompt, model, sizeIdx, generating, seed, seedLocked, referenceImage]);

  const downloadImage = useCallback(async (url: string, filename: string) => {
    const res = await fetch(url);
    const blob = await res.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  }, []);

  const handleFileUpload = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result;
      if (typeof dataUrl !== "string") return;
      setReferenceImage(dataUrl);
      setReferenceThumb(dataUrl);
    };
    reader.readAsDataURL(file);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const file = e.dataTransfer.files[0];
      if (file && file.type.startsWith("image/")) {
        handleFileUpload(file);
      }
    },
    [handleFileUpload]
  );

  const openGalleryPicker = useCallback(async () => {
    try {
      const res = await fetch("/api/gallery");
      const data = await res.json();
      setGalleryImages(data.images || []);
      setShowGalleryPicker(true);
    } catch {
      setError("Failed to load gallery");
    }
  }, []);

  const selectFromGallery = useCallback((img: GeneratedImage) => {
    setReferenceImage(img.url);
    setReferenceThumb(img.url);
    setShowGalleryPicker(false);
  }, []);

  const applyPreset = useCallback((preset: Preset) => {
    setModel(preset.model);
    setSizeIdx(preset.sizeIdx);
    if (preset.seed) {
      setSeed(preset.seed);
      setSeedLocked(true);
    }
    if (preset.negativePrompt) {
      setNegativePrompt(preset.negativePrompt);
      setShowNegative(true);
    }
    if (preset.promptPrefix) {
      setPrompt((prev) => {
        if (prev.startsWith(preset.promptPrefix)) return prev;
        return preset.promptPrefix + prev;
      });
    }
    setActivePreset(preset.id);
  }, []);

  const savePreset = useCallback(async () => {
    if (!presetName.trim()) return;
    try {
      const res = await fetch("/api/presets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: presetName.trim(),
          model,
          sizeIdx,
          seed: seedLocked ? seed : undefined,
          promptPrefix: "",
          negativePrompt: negativePrompt,
        }),
      });
      if (!res.ok) throw new Error("Save failed");
      const data = await res.json();
      if (data.preset) {
        setPresets((prev) => [...prev, data.preset]);
      }
      setPresetName("");
      setShowSavePreset(false);
    } catch {
      setError("Failed to save preset");
    }
  }, [presetName, model, sizeIdx, seed, seedLocked, negativePrompt]);

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold mb-2">
          AI Image <span className="text-cyan">Generator</span>
        </h1>
        <p className="text-gray-400 text-sm">
          Type a prompt, pick your settings, and generate high-res images in seconds
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Controls */}
        <div className="space-y-5">
          {/* Style Presets */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">Style Preset</label>
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => {
                  setActivePreset(null);
                  setNegativePrompt("");
                  setShowNegative(false);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs transition-all border ${
                  !activePreset
                    ? "border-cyan bg-cyan/10 text-white"
                    : "border-border bg-surface text-gray-400 hover:border-gray-500"
                }`}
              >
                None
              </button>
              {presets.map((p) => (
                <button
                  key={p.id}
                  onClick={() => applyPreset(p)}
                  className={`px-3 py-1.5 rounded-lg text-xs transition-all border ${
                    activePreset === p.id
                      ? "border-cyan bg-cyan/10 text-white"
                      : "border-border bg-surface text-gray-400 hover:border-gray-500"
                  }`}
                >
                  {p.name}
                  {!p.builtIn && (
                    <span
                      className="ml-1.5 text-gray-600 hover:text-red-400"
                      onClick={(e) => {
                        e.stopPropagation();
                        fetch("/api/presets", {
                          method: "DELETE",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ id: p.id }),
                        })
                          .then((res) => {
                            if (!res.ok) throw new Error("Delete failed");
                            setPresets((prev) => prev.filter((x) => x.id !== p.id));
                          })
                          .catch(() => setError("Failed to delete preset"));
                      }}
                    >
                      x
                    </span>
                  )}
                </button>
              ))}
              <button
                onClick={() => setShowSavePreset(!showSavePreset)}
                className="px-3 py-1.5 rounded-lg text-xs transition-all border border-dashed border-border text-gray-500 hover:border-cyan hover:text-cyan"
              >
                + Save Current
              </button>
            </div>
            {showSavePreset && (
              <div className="flex gap-2 mt-2">
                <input
                  type="text"
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder="Preset name..."
                  className="flex-1 bg-surface border border-border rounded-lg px-3 py-1.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-cyan"
                  onKeyDown={(e) => e.key === "Enter" && savePreset()}
                />
                <button
                  onClick={savePreset}
                  className="px-3 py-1.5 rounded-lg text-xs bg-cyan/20 border border-cyan text-cyan hover:bg-cyan/30 transition-all"
                >
                  Save
                </button>
              </div>
            )}
          </div>

          {/* Reference Image */}
          <div>
            <button
              onClick={() => setShowReference(!showReference)}
              className="text-xs text-gray-500 hover:text-gray-300 transition-colors flex items-center gap-1"
            >
              <span className="text-lg leading-none">{showReference ? "-" : "+"}</span>
              Reference image (img2img)
            </button>
            {showReference && (
              <div className="mt-2 space-y-2">
                {referenceThumb ? (
                  <div className="relative">
                    <div className="w-full h-40 rounded-xl border border-border bg-surface overflow-hidden flex items-center justify-center">
                      <img
                        src={referenceThumb}
                        alt="Reference"
                        className="max-w-full max-h-full object-contain"
                      />
                    </div>
                    <button
                      onClick={() => {
                        setReferenceImage(null);
                        setReferenceThumb(null);
                      }}
                      className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/70 text-white text-xs flex items-center justify-center hover:bg-red-900/80 transition-colors"
                    >
                      X
                    </button>
                    <p className="text-[10px] text-cyan mt-1">
                      Using Flux 2 Flex for img2img generation
                    </p>
                  </div>
                ) : (
                  <div
                    className="w-full h-32 rounded-xl border-2 border-dashed border-border bg-surface/50 flex flex-col items-center justify-center cursor-pointer hover:border-cyan/50 transition-all"
                    onClick={() => fileInputRef.current?.click()}
                    onDrop={handleDrop}
                    onDragOver={(e) => e.preventDefault()}
                  >
                    <svg
                      className="w-8 h-8 text-gray-600 mb-2"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                      />
                    </svg>
                    <p className="text-xs text-gray-500">
                      Drop image here or click to upload
                    </p>
                  </div>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileUpload(file);
                  }}
                />
                <div className="flex gap-2">
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-1 py-1.5 rounded-lg text-xs bg-surface border border-border text-gray-400 hover:border-cyan hover:text-cyan transition-all"
                  >
                    Upload File
                  </button>
                  <button
                    onClick={openGalleryPicker}
                    className="flex-1 py-1.5 rounded-lg text-xs bg-surface border border-border text-gray-400 hover:border-cyan hover:text-cyan transition-all"
                  >
                    Pick from Gallery
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Prompt */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">Prompt</label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe the image you want to create..."
              className="w-full h-32 bg-surface border border-border rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-cyan focus:ring-1 focus:ring-cyan/30 resize-none transition-all"
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) generate();
              }}
            />
          </div>

          {/* Negative Prompt - Hide for Gemini/Imagen models */}
          {!model.startsWith("imagen-") && !model.startsWith("gemini-") && (
            <div>
              <button
                onClick={() => setShowNegative(!showNegative)}
                className="text-xs text-gray-500 hover:text-gray-300 transition-colors flex items-center gap-1"
              >
                <span className="text-lg leading-none">{showNegative ? "-" : "+"}</span>
                Negative prompt
              </button>
              {showNegative && (
                <textarea
                  value={negativePrompt}
                  onChange={(e) => setNegativePrompt(e.target.value)}
                  placeholder="Things to exclude from the image..."
                  className="w-full h-20 mt-2 bg-surface border border-border rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-cyan focus:ring-1 focus:ring-cyan/30 resize-none transition-all text-sm"
                />
              )}
            </div>
          )}

          {/* Model */}
          {!referenceImage && (
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-3">Model</label>
              {/* Tab Selection */}
              <div className="flex gap-2 mb-4">
                <button
                  onClick={() => {
                    setModelTier("free");
                    const freeModels = MODELS.filter(m => m.tier === "free");
                    if (freeModels.length > 0) setModel(freeModels[0].id);
                  }}
                  className={`flex-1 px-4 py-2.5 rounded-lg text-sm font-medium transition-all border ${
                    modelTier === "free"
                      ? "border-cyan bg-cyan/10 text-white"
                      : "border-border bg-surface text-gray-400 hover:border-gray-500"
                  }`}
                >
                  Free
                </button>
                <button
                  onClick={() => {
                    setModelTier("premium");
                    const premiumModels = MODELS.filter(m => m.tier === "premium");
                    if (premiumModels.length > 0) setModel(premiumModels[0].id);
                  }}
                  className={`flex-1 px-4 py-2.5 rounded-lg text-sm font-medium transition-all border ${
                    modelTier === "premium"
                      ? "border-cyan bg-gradient-to-r from-cyan/20 to-teal/20 text-white"
                      : "border-border bg-surface text-gray-400 hover:border-gray-500"
                  }`}
                >
                  Premium (Gemini)
                </button>
              </div>
              {/* Model Grid */}
              <div className="grid grid-cols-2 gap-2">
                {MODELS.filter(m => m.tier === modelTier).map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setModel(m.id)}
                    className={`px-3 py-2.5 rounded-lg text-left transition-all border ${
                      model === m.id
                        ? "border-cyan bg-cyan/10 text-white"
                        : "border-border bg-surface text-gray-400 hover:border-gray-500"
                    }`}
                  >
                    <div className="text-sm font-medium">{m.name}</div>
                    <div className="text-xs opacity-60">{m.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Size / Aspect Ratio */}
          {!referenceImage && (
            <div>
              {model.startsWith("imagen-") ? (
                <>
                  <label className="block text-sm font-medium text-gray-300 mb-2">Aspect Ratio</label>
                  <div className="flex flex-wrap gap-2">
                    {ASPECT_RATIOS.map((ar) => (
                      <button
                        key={ar.value}
                        onClick={() => setAspectRatio(ar.value)}
                        className={`px-3 py-1.5 rounded-lg text-xs transition-all border ${
                          aspectRatio === ar.value
                            ? "border-cyan bg-cyan/10 text-white"
                            : "border-border bg-surface text-gray-400 hover:border-gray-500"
                        }`}
                      >
                        {ar.label}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <label className="block text-sm font-medium text-gray-300 mb-2">Size</label>
                  <div className="flex flex-wrap gap-2">
                    {SIZES.map((s, i) => (
                      <button
                        key={s.label}
                        onClick={() => setSizeIdx(i)}
                        className={`px-3 py-1.5 rounded-lg text-xs transition-all border ${
                          sizeIdx === i
                            ? "border-cyan bg-cyan/10 text-white"
                            : "border-border bg-surface text-gray-400 hover:border-gray-500"
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Seed Control - Hide for Gemini/Imagen models */}
          {!referenceImage && !model.startsWith("imagen-") && !model.startsWith("gemini-") && (
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Seed
                {lastSeed && !seedLocked && (
                  <span className="text-gray-500 font-normal ml-2">Last: {lastSeed}</span>
                )}
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  value={seed ?? ""}
                  onChange={(e) => setSeed(e.target.value ? parseInt(e.target.value) : null)}
                  placeholder="Random"
                  className="flex-1 bg-surface border border-border rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-cyan"
                />
                <button
                  onClick={() => setSeed(randomSeed())}
                  className="px-3 py-2 rounded-lg bg-surface border border-border text-gray-400 hover:border-cyan hover:text-cyan transition-all"
                  title="Random seed"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                    />
                  </svg>
                </button>
                <button
                  onClick={() => {
                    setSeedLocked(!seedLocked);
                    if (!seedLocked && lastSeed && !seed) {
                      setSeed(lastSeed);
                    }
                  }}
                  className={`px-3 py-2 rounded-lg border transition-all ${
                    seedLocked
                      ? "bg-cyan/20 border-cyan text-cyan"
                      : "bg-surface border-border text-gray-400 hover:border-gray-500"
                  }`}
                  title={seedLocked ? "Unlock seed (randomize each time)" : "Lock seed (reuse same seed)"}
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    {seedLocked ? (
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                      />
                    ) : (
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M8 11V7a4 4 0 118 0m-4 8v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2z"
                      />
                    )}
                  </svg>
                </button>
                {lastSeed && (
                  <button
                    onClick={() => setSeed(lastSeed)}
                    className="px-3 py-2 rounded-lg bg-surface border border-border text-gray-400 hover:border-cyan hover:text-cyan transition-all text-xs"
                    title="Reuse last seed"
                  >
                    Reuse
                  </button>
                )}
              </div>
              {seedLocked && seed && (
                <p className="text-[10px] text-cyan mt-1">
                  Seed locked at {seed} — regenerating will produce identical results
                </p>
              )}
            </div>
          )}

          {/* Generate */}
          <button
            onClick={generate}
            disabled={!prompt.trim() || generating}
            className={`w-full py-3.5 rounded-xl font-semibold text-base transition-all ${
              generating
                ? "bg-cyan/20 text-cyan cursor-wait generating"
                : prompt.trim()
                ? "bg-gradient-to-r from-cyan to-cyan-dim text-white hover:opacity-90 cursor-pointer"
                : "bg-surface text-gray-500 cursor-not-allowed"
            }`}
          >
            {generating ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                {referenceImage ? "Transforming..." : "Generating..."}
              </span>
            ) : referenceImage ? (
              "Transform with Reference"
            ) : (
              "Generate Image"
            )}
          </button>
          <p className="text-xs text-gray-600 text-center">
            Cmd+Enter to generate &bull; No API key needed &bull; {referenceImage ? "Powered by Flux 2 Flex (img2img)" : MODELS.find(m => m.id === model)?.provider === "gemini" ? "Powered by Google Gemini · Premium" : "Powered by Flux 2 · Free"}
          </p>

          {/* Suggestions */}
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-2">Try a prompt</label>
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTIONS.map((s, i) => (
                <button
                  key={i}
                  onClick={() => setPrompt(s)}
                  className="px-2.5 py-1 rounded-full text-xs bg-surface border border-border text-gray-400 hover:border-cyan hover:text-cyan transition-all truncate max-w-[200px]"
                  title={s}
                >
                  {s.slice(0, 40)}...
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Result */}
        <div>
          {error && (
            <div className="bg-red-900/20 border border-red-800 rounded-xl px-4 py-3 text-red-400 text-sm mb-4">
              {error}
            </div>
          )}

          {generating && !result && (
            <div className="aspect-square bg-surface rounded-2xl border border-border flex items-center justify-center shimmer">
              <div className="text-center">
                <svg className="w-16 h-16 mx-auto animate-pulse text-cyan/30" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <p className="text-gray-500 text-sm mt-3">
                  {referenceImage ? "Transforming your image..." : "Creating your image..."}
                </p>
                <p className="text-gray-600 text-xs mt-1">Usually takes 5-15 seconds</p>
              </div>
            </div>
          )}

          {result && (
            <div className="space-y-3">
              <div className="relative rounded-2xl overflow-hidden border border-border bg-surface">
                <img src={result.url} alt={result.prompt} className="w-full object-contain" />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => downloadImage(result.url, `nanobanana-${result.id}.jpg`)}
                  className="flex-1 py-2 rounded-lg bg-surface border border-border text-sm text-gray-300 hover:border-cyan hover:text-cyan transition-all"
                >
                  Download
                </button>
                <button
                  onClick={() => {
                    setReferenceImage(result.url);
                    setReferenceThumb(result.url);
                    setShowReference(true);
                  }}
                  className="flex-1 py-2 rounded-lg bg-surface border border-border text-sm text-gray-300 hover:border-cyan hover:text-cyan transition-all"
                >
                  Use as Reference
                </button>
                <button
                  onClick={() => setPrompt(result.prompt)}
                  className="flex-1 py-2 rounded-lg bg-surface border border-border text-sm text-gray-300 hover:border-cyan hover:text-cyan transition-all"
                >
                  Reuse Prompt
                </button>
              </div>
              <div className="flex items-center gap-3 text-xs text-gray-500">
                <span className="truncate flex-1" title={result.prompt}>{result.prompt}</span>
                {result.seed !== undefined && result.seed !== null && (
                  <button
                    onClick={() => {
                      if (result.seed !== undefined && result.seed !== null) {
                        setSeed(result.seed);
                        setSeedLocked(true);
                      }
                    }}
                    className="shrink-0 px-2 py-0.5 rounded bg-surface border border-border hover:border-cyan hover:text-cyan transition-all"
                    title="Click to lock this seed"
                  >
                    Seed: {result.seed}
                  </button>
                )}
              </div>
            </div>
          )}

          {!generating && !result && (
            <div className="aspect-square bg-surface rounded-2xl border border-border border-dashed flex items-center justify-center">
              <div className="text-center">
                <svg className="w-16 h-16 mx-auto text-gray-700 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <p className="text-gray-500 text-sm">Your generated image will appear here</p>
                <p className="text-gray-600 text-xs mt-1">Enter a prompt and click Generate</p>
              </div>
            </div>
          )}

          {/* Session History */}
          {history.length > 1 && (
            <div className="mt-6">
              <h3 className="text-sm font-medium text-gray-400 mb-3">
                This Session ({history.length} images)
              </h3>
              <div className="grid grid-cols-3 gap-2">
                {history.map((img) => (
                  <button
                    key={img.id}
                    onClick={() => setResult(img)}
                    className={`aspect-square rounded-lg overflow-hidden border transition-all ${
                      result?.id === img.id
                        ? "border-cyan ring-1 ring-cyan/30"
                        : "border-border hover:border-gray-500"
                    }`}
                  >
                    <img src={img.url} alt={img.prompt} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Gallery Picker Modal */}
      {showGalleryPicker && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setShowGalleryPicker(false)}
        >
          <div
            className="max-w-3xl w-full bg-surface rounded-2xl overflow-hidden border border-border max-h-[80vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-border flex items-center justify-between">
              <h3 className="text-sm font-medium text-white">Pick from Gallery</h3>
              <button
                onClick={() => setShowGalleryPicker(false)}
                className="text-gray-500 hover:text-white transition-colors"
              >
                X
              </button>
            </div>
            <div className="p-4 overflow-y-auto">
              {galleryImages.length === 0 ? (
                <p className="text-gray-500 text-sm text-center py-8">
                  No images in gallery yet. Generate some first!
                </p>
              ) : (
                <div className="grid grid-cols-3 md:grid-cols-4 gap-2">
                  {galleryImages.map((img) => (
                    <button
                      key={img.id}
                      onClick={() => selectFromGallery(img)}
                      className="aspect-square rounded-lg overflow-hidden border border-border hover:border-cyan transition-all"
                    >
                      <img
                        src={img.url}
                        alt={img.prompt}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
