import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";
import path from "path";
import type { AdTimeline } from "./timeline";

const DATA_FILE = path.join(process.cwd(), "output", "ad-projects.json");
const ASSETS_BASE = path.join(process.cwd(), "public", "generated", "ads");

// --- Types ---

export interface AdBrief {
  businessName: string;
  industry: string;
  brandColors: string[]; // hex colors
  logoUrl?: string;
  targetAudience: string;
  goal: string; // e.g. "drive website traffic", "generate leads"
  keyMessage: string;
  tone: string; // e.g. "professional", "friendly", "urgent"
  cta: string; // call to action text
  sceneCount: number;
}

export interface AdScene {
  scene: number;
  title: string;
  prompt: string;
  cameraMove?: string;
  cameraMoveId?: string;
  duration?: number; // seconds for video
  notes?: string;
  imageUrl?: string; // generated image path
  videoUrl?: string; // generated video path
  imageModel?: string;
  videoModel?: string;
  sceneType?: "people" | "environment" | "action" | "cta";
}

export interface AdProject {
  id: string;
  brief: AdBrief;
  scenes: AdScene[];
  status: "draft" | "storyboard" | "images" | "videos" | "complete";
  timeline?: AdTimeline;
  createdAt: string;
  updatedAt: string;
}

// --- Helpers ---

function ensureDir(dir: string) {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

function loadProjects(): AdProject[] {
  if (!existsSync(DATA_FILE)) return [];
  try {
    return JSON.parse(readFileSync(DATA_FILE, "utf-8"));
  } catch {
    return [];
  }
}

function saveProjects(projects: AdProject[]) {
  ensureDir(path.dirname(DATA_FILE));
  writeFileSync(DATA_FILE, JSON.stringify(projects, null, 2));
}

// --- CRUD ---

export function listProjects(): AdProject[] {
  return loadProjects();
}

export function getProject(id: string): AdProject | undefined {
  return loadProjects().find(p => p.id === id);
}

export function createProject(brief: AdBrief): AdProject {
  const projects = loadProjects();
  const id = `ad-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  
  const project: AdProject = {
    id,
    brief,
    scenes: [],
    status: "draft",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  // Create assets directory
  ensureDir(path.join(ASSETS_BASE, id));

  projects.unshift(project);
  saveProjects(projects);
  return project;
}

export function updateProject(id: string, updates: Partial<Pick<AdProject, "scenes" | "status" | "brief" | "timeline">>): AdProject | undefined {
  const projects = loadProjects();
  const idx = projects.findIndex(p => p.id === id);
  if (idx === -1) return undefined;

  if (updates.scenes !== undefined) projects[idx].scenes = updates.scenes;
  if (updates.status !== undefined) projects[idx].status = updates.status;
  if (updates.brief !== undefined) projects[idx].brief = updates.brief;
  if (updates.timeline !== undefined) projects[idx].timeline = updates.timeline;
  projects[idx].updatedAt = new Date().toISOString();

  saveProjects(projects);
  return projects[idx];
}

export function updateScene(projectId: string, sceneIndex: number, updates: Partial<AdScene>): AdProject | undefined {
  const projects = loadProjects();
  const idx = projects.findIndex(p => p.id === projectId);
  if (idx === -1) return undefined;

  const scene = projects[idx].scenes[sceneIndex];
  if (!scene) return undefined;

  Object.assign(scene, updates);
  projects[idx].updatedAt = new Date().toISOString();

  saveProjects(projects);
  return projects[idx];
}

/**
 * Delete a scene from a project and reindex remaining scenes.
 * CRITICAL: Scenes are stored in array order; sceneIndex is their position.
 * If you delete a scene, you MUST reindex remaining scenes so that
 * timeline clips and voiceover scripts maintain correct sceneIndex references.
 */
export function deleteScene(projectId: string, sceneIndex: number): AdProject | undefined {
  const projects = loadProjects();
  const idx = projects.findIndex(p => p.id === projectId);
  if (idx === -1) return undefined;

  // Remove scene at index
  projects[idx].scenes.splice(sceneIndex, 1);

  // Reindex all remaining scenes: sceneIndex = array position
  projects[idx].scenes.forEach((scene, newIdx) => {
    scene.scene = newIdx + 1; // scene.scene is 1-indexed for display
  });

  projects[idx].updatedAt = new Date().toISOString();
  saveProjects(projects);
  return projects[idx];
}

export function deleteProject(id: string): boolean {
  const projects = loadProjects();
  const filtered = projects.filter(p => p.id !== id);
  if (filtered.length === projects.length) return false;
  saveProjects(filtered);
  return true;
}

export function getAssetsDir(projectId: string): string {
  const dir = path.join(ASSETS_BASE, projectId);
  ensureDir(dir);
  return dir;
}
