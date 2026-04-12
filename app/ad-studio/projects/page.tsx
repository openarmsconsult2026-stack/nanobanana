"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

interface AdScene {
  scene: number;
  title: string;
  prompt: string;
  imageUrl?: string;
  videoUrl?: string;
}

interface AdProject {
  id: string;
  brief: {
    businessName: string;
    industry: string;
    brandColors: string[];
  };
  scenes: AdScene[];
  status: "draft" | "storyboard" | "images" | "videos" | "complete";
  createdAt: string;
  updatedAt: string;
}

const STATUS_STYLES: Record<string, { bg: string; text: string; label: string }> = {
  draft: { bg: "bg-gray-800", text: "text-gray-300", label: "Draft" },
  storyboard: { bg: "bg-yellow-900/40", text: "text-yellow-400", label: "Storyboard" },
  images: { bg: "bg-blue-900/40", text: "text-blue-400", label: "Images" },
  videos: { bg: "bg-purple-900/40", text: "text-purple-400", label: "Videos" },
  complete: { bg: "bg-green-900/40", text: "text-green-400", label: "Complete" },
};

export default function AdProjectsPage() {
  const [projects, setProjects] = useState<AdProject[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/ad-projects")
      .then(r => r.json())
      .then(data => setProjects(data.projects ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  async function deleteProject(id: string) {
    if (!window.confirm("Delete this project? This cannot be undone.")) return;
    try {
      const res = await fetch("/api/ad-projects", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (res.ok) {
        setProjects(prev => prev.filter(p => p.id !== id));
      }
    } catch {}
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="max-w-5xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold mb-1">My Projects</h1>
            <p className="text-gray-400 text-sm">{projects.length} project{projects.length !== 1 ? "s" : ""}</p>
          </div>
          <div className="flex gap-3">
            <Link href="/ad-studio"
              className="px-4 py-2 rounded-xl border border-border text-sm hover:bg-surface-light">
              Back to Studio
            </Link>
            <Link href="/ad-studio"
              className="px-6 py-2 rounded-xl font-semibold text-sm text-black"
              style={{ background: "linear-gradient(to right, #00b4d8, #0891b2)" }}>
              New Project
            </Link>
          </div>
        </div>

        {/* Hero button — jump straight into the latest project editor */}
        {!loading && projects.length > 0 && (() => {
          const latest = [...projects].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())[0];
          const thumb = latest.scenes.find(s => s.imageUrl)?.imageUrl;
          return (
            <Link
              href={`/ad-studio/editor?id=${latest.id}`}
              className="block mb-8 rounded-2xl overflow-hidden border border-cyan-500/30 hover:border-cyan-400/60 group"
              style={{ background: "linear-gradient(135deg, rgba(0,180,216,0.08), rgba(8,145,178,0.04))" }}
            >
              <div className="flex items-center gap-6 p-6">
                {thumb ? (
                  <div className="w-28 h-16 rounded-lg overflow-hidden shrink-0 border border-border">
                    <img src={thumb} alt="" className="w-full h-full object-cover" />
                  </div>
                ) : (
                  <div className="w-28 h-16 rounded-lg bg-gray-800 flex items-center justify-center shrink-0 border border-border">
                    <span className="text-2xl text-gray-600">{latest.brief.businessName.charAt(0).toUpperCase()}</span>
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-cyan-400 font-semibold uppercase tracking-wider mb-1">Continue Editing</p>
                  <h2 className="text-xl font-bold truncate">{latest.brief.businessName}</h2>
                  <p className="text-sm text-gray-400 mt-0.5">{latest.scenes.length} scenes &middot; {latest.brief.industry}</p>
                </div>
                <div className="shrink-0">
                  <span
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm text-black group-hover:scale-105"
                    style={{ background: "linear-gradient(to right, #00b4d8, #06d6a0)", transition: "transform 0.15s" }}
                  >
                    Open Editor
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z" />
                    </svg>
                  </span>
                </div>
              </div>
            </Link>
          );
        })()}

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-8 h-8 rounded-full border-2 border-cyan-400/30 border-t-cyan-400 animate-spin" />
          </div>
        ) : projects.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-gray-500 text-lg mb-4">No projects yet</p>
            <Link href="/ad-studio"
              className="inline-block px-8 py-3 rounded-xl font-semibold text-sm text-black"
              style={{ background: "linear-gradient(to right, #00b4d8, #0891b2)" }}>
              Create Your First Project
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map(project => {
              const status = STATUS_STYLES[project.status] ?? STATUS_STYLES.draft;
              const imageCount = project.scenes.filter(s => s.imageUrl).length;
              const videoCount = project.scenes.filter(s => s.videoUrl).length;
              const firstThumb = project.scenes.find(s => s.imageUrl)?.imageUrl;

              return (
                <div key={project.id} className="bg-surface border border-border rounded-xl overflow-hidden group">
                  <Link href={`/ad-studio?id=${project.id}`}>
                    <div className="aspect-video bg-background relative">
                      {firstThumb ? (
                        <img src={firstThumb} alt={project.brief.businessName} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <span className="text-3xl text-gray-700">{project.brief.businessName.charAt(0).toUpperCase()}</span>
                        </div>
                      )}
                      <div className="absolute top-2 right-2">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${status.bg} ${status.text}`}>
                          {status.label}
                        </span>
                      </div>
                    </div>
                  </Link>
                  <div className="p-4 space-y-3">
                    <div>
                      <Link href={`/ad-studio?id=${project.id}`} className="font-semibold text-sm hover:text-cyan-400">
                        {project.brief.businessName || "Untitled"}
                      </Link>
                      <p className="text-xs text-gray-500">{project.brief.industry}</p>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-gray-400">
                      <span>{project.scenes.length} scenes</span>
                      {imageCount > 0 && <span>{imageCount} img</span>}
                      {videoCount > 0 && <span>{videoCount} vid</span>}
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex gap-1">
                        {project.brief.brandColors?.slice(0, 5).map((c, i) => (
                          <div key={i} className="w-4 h-4 rounded-full border border-border" style={{ backgroundColor: c }} />
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-gray-600">
                          {new Date(project.createdAt).toLocaleDateString()}
                        </span>
                        <Link href={`/ad-studio/editor?id=${project.id}`}
                          className="text-xs text-gray-600 hover:text-cyan-400 px-1">
                          Edit
                        </Link>
                        <button
                          onClick={(e) => { e.preventDefault(); deleteProject(project.id); }}
                          className="text-xs text-gray-600 hover:text-red-400 px-1">
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
