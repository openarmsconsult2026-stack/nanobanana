import { NextRequest, NextResponse } from "next/server";
import {
  listProjects,
  getProject,
  createProject,
  updateProject,
  updateScene,
  deleteProject,
  type AdBrief,
  type AdScene,
} from "@/lib/adProjects";
import type { AdTimeline } from "@/lib/timeline";

// GET — list all projects or get one by ?id=xxx
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  
  if (id) {
    const project = getProject(id);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    return NextResponse.json({ project });
  }
  
  return NextResponse.json({ projects: listProjects() });
}

// POST — create project or update scenes
export async function POST(req: NextRequest) {
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { action } = body;

  // Create new project
  if (action === "create") {
    const brief = body.brief as AdBrief;
    if (!brief || !brief.businessName) {
      return NextResponse.json({ error: "Brief with businessName required" }, { status: 400 });
    }
    const project = createProject(brief);
    return NextResponse.json({ project });
  }

  // Update project (scenes, status, brief)
  if (action === "update") {
    const { id, scenes, status, brief, timeline } = body;
    if (!id) {
      return NextResponse.json({ error: "Project ID required" }, { status: 400 });
    }
    const updates: Record<string, unknown> = {};
    if (scenes !== undefined) updates.scenes = scenes;
    if (status !== undefined) updates.status = status;
    if (brief !== undefined) updates.brief = brief;
    if (timeline !== undefined) updates.timeline = timeline;
    const project = updateProject(id, updates);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    return NextResponse.json({ project });
  }

  // Update a single scene
  if (action === "update-scene") {
    const { id, sceneIndex, updates } = body;
    if (!id || sceneIndex === undefined) {
      return NextResponse.json({ error: "Project ID and sceneIndex required" }, { status: 400 });
    }
    const project = updateScene(id, sceneIndex, updates as Partial<AdScene>);
    if (!project) {
      return NextResponse.json({ error: "Project or scene not found" }, { status: 404 });
    }
    return NextResponse.json({ project });
  }

  // Update timeline
  if (action === "update-timeline") {
    const { id, timeline } = body;
    if (!id) {
      return NextResponse.json({ error: "Project ID required" }, { status: 400 });
    }
    const project = updateProject(id, { timeline: timeline as AdTimeline });
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    return NextResponse.json({ project });
  }

  return NextResponse.json({ error: "Unknown action. Use: create, update, update-scene, update-timeline" }, { status: 400 });
}

// DELETE — delete project by body { id }
export async function DELETE(req: NextRequest) {
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { id } = body;
  if (!id) {
    return NextResponse.json({ error: "Project ID required" }, { status: 400 });
  }

  const deleted = deleteProject(id);
  if (!deleted) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}
