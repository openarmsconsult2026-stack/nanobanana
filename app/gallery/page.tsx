"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";

interface ImageMeta {
  id: string;
  url: string;
  prompt: string;
  model: string;
  width: number;
  height: number;
  seed?: number;
  createdAt: string;
}

export default function GalleryPage() {
  const router = useRouter();
  const [images, setImages] = useState<ImageMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<ImageMeta | null>(null);
  const [error, setError] = useState("");

  const fetchImages = useCallback(async () => {
    try {
      const res = await fetch("/api/gallery");
      if (!res.ok) {
        setError(`Failed to load gallery: ${res.status} ${res.statusText}`);
        setLoading(false);
        return;
      }
      const data = await res.json();
      setImages(data.images || []);
      setError("");
    } catch (err) {
      setError(`Error loading gallery: ${err instanceof Error ? err.message : "Unknown error"}`);
      console.error("Failed to load gallery", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchImages();
  }, [fetchImages]);

  const deleteImage = useCallback(
    async (id: string) => {
      try {
        const res = await fetch("/api/gallery", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id }),
        });
        if (!res.ok) {
          setError(`Failed to delete image: ${res.status} ${res.statusText}`);
          return;
        }
        setImages((prev) => prev.filter((img) => img.id !== id));
        if (selected?.id === id) setSelected(null);
        setError("");
      } catch (err) {
        setError(`Error deleting image: ${err instanceof Error ? err.message : "Unknown error"}`);
        console.error("Failed to delete image", err);
      }
    },
    [selected?.id]
  );

  const downloadImage = useCallback(async (url: string, id: string) => {
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = `nanobanana-${id}.jpg`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (err) {
      setError(`Error downloading image: ${err instanceof Error ? err.message : "Unknown error"}`);
      console.error("Failed to download image", err);
    }
  }, []);

  const filtered = images.filter(
    (img) =>
      !search ||
      img.prompt.toLowerCase().includes(search.toLowerCase()) ||
      img.model.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16 text-center">
        <p className="text-gray-500">Loading gallery...</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">
            <span className="text-cyan">Gallery</span>
          </h1>
          <p className="text-gray-500 text-sm mt-1">
            {images.length} image{images.length !== 1 ? "s" : ""} generated
          </p>
        </div>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search prompts..."
          className="w-64 bg-surface border border-border rounded-lg px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-cyan"
        />
      </div>

      {error && (
        <div className="bg-red-900/20 border border-red-800 rounded-lg px-4 py-3 text-red-400 text-sm mb-4">
          {error}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="text-center py-20">
          <svg
            className="w-16 h-16 mx-auto text-gray-700 mb-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1}
              d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
            />
          </svg>
          <p className="text-gray-500">
            {search ? "No images match your search" : "No images yet. Go generate some!"}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {filtered.map((img) => (
            <div
              key={img.id}
              className="group relative rounded-xl overflow-hidden border border-border bg-surface cursor-pointer hover:border-cyan/50 transition-all"
              onClick={() => setSelected(img)}
            >
              <div className="aspect-square">
                <img
                  src={img.url}
                  alt={img.prompt}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                <div className="absolute bottom-0 left-0 right-0 p-3">
                  <p className="text-white text-xs truncate">{img.prompt}</p>
                  <p className="text-gray-400 text-[10px] mt-0.5">
                    {img.model} &bull; {img.width}x{img.height}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Lightbox */}
      {selected && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="max-w-4xl w-full bg-surface rounded-2xl overflow-hidden border border-border"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative">
              <img
                src={selected.url}
                alt={selected.prompt}
                className="w-full max-h-[70vh] object-contain bg-black"
              />
              <button
                onClick={() => setSelected(null)}
                className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 transition-colors"
              >
                X
              </button>
            </div>
            <div className="p-4 space-y-3">
              <p className="text-sm text-gray-200">{selected.prompt}</p>
              <div className="flex items-center gap-4 text-xs text-gray-500">
                <span>{selected.model}</span>
                <span>{selected.width}x{selected.height}</span>
                {selected.seed && <span>Seed: {selected.seed}</span>}
                <span>{new Date(selected.createdAt).toLocaleString()}</span>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => downloadImage(selected.url, selected.id)}
                  className="flex-1 py-2 rounded-lg bg-surface-light border border-border text-sm text-gray-300 hover:border-cyan hover:text-cyan transition-all"
                >
                  Download
                </button>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(selected.prompt);
                  }}
                  className="flex-1 py-2 rounded-lg bg-surface-light border border-border text-sm text-gray-300 hover:border-cyan hover:text-cyan transition-all"
                >
                  Copy Prompt
                </button>
                <button
                  onClick={() => {
                    // Navigate to generator with this image as reference
                    // Store in sessionStorage so the generator page can pick it up
                    sessionStorage.setItem("referenceImage", selected.url);
                    router.push("/");
                  }}
                  className="flex-1 py-2 rounded-lg bg-surface-light border border-border text-sm text-gray-300 hover:border-cyan hover:text-cyan transition-all"
                >
                  Use as Reference
                </button>
                <button
                  onClick={() => deleteImage(selected.id)}
                  className="py-2 px-4 rounded-lg bg-red-900/20 border border-red-800/50 text-sm text-red-400 hover:bg-red-900/40 transition-all"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
