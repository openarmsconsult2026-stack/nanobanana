import { NextRequest, NextResponse } from 'next/server';
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'fs';
import path from 'path';

const PUBLIC_DIR = path.join(process.cwd(), 'public', 'generated');
const SAVE_DIR = path.join(process.env.HOME || '/tmp', 'Pictures', 'NanoBanana');
const OPS_FILE = path.join(process.cwd(), 'output', 'fal-operations.json');

// Supported models and their fal.ai endpoint IDs
const MODELS = {
  'kling-3.0': {
    endpoint: 'fal-ai/kling-video/v2/master',
    costPerSec: 0.029,
    maxDuration: 10,
    description: 'Kling 3.0 — Best value, multi-shot consistency',
  },
  'seedance-1.5': {
    endpoint: 'fal-ai/seedance/video/generate',
    costPerSec: 0.01,
    maxDuration: 5,
    description: 'Seedance 1.5 Pro — Budget option with audio',
  },
  'wan-2.6': {
    endpoint: 'fal-ai/wan/v2.1/generate',
    costPerSec: 0.05,
    maxDuration: 5,
    description: 'Wan 2.6 — Cheapest option',
  },
};

interface FalOperation {
  requestId: string;
  model: string;
  prompt: string;
  duration: number;
  aspectRatio: string;
  status: 'pending' | 'running' | 'complete' | 'failed';
  videoUrl?: string;
  error?: string;
  createdAt: string;
  completedAt?: string;
  cost?: number;
  adProjectId?: string;
  sceneIndex?: number;
}

function ensureDir(dir: string) {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

function loadOperations(): FalOperation[] {
  if (!existsSync(OPS_FILE)) return [];
  try {
    return JSON.parse(readFileSync(OPS_FILE, 'utf-8'));
  } catch {
    return [];
  }
}

function saveOperations(ops: FalOperation[]) {
  ensureDir(path.dirname(OPS_FILE));
  writeFileSync(OPS_FILE, JSON.stringify(ops, null, 2));
}

// POST — start video generation
export async function POST(req: NextRequest) {
  try {
    let body;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const { prompt, model, imageUrl, duration = 5, aspectRatio = '16:9', adProjectId, sceneIndex } = body;

    const apiKey = process.env.FAL_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'FAL API key not configured' }, { status: 500 });
    }

    if (!prompt || !prompt.trim()) {
      return NextResponse.json({ error: 'Prompt is required' }, { status: 400 });
    }

    if (prompt.trim().length > 2000) {
      return NextResponse.json({ error: 'Prompt must be 2000 characters or less' }, { status: 400 });
    }

    // Validate model
    const modelKey = model && Object.keys(MODELS).includes(model) ? model : 'kling-3.0';
    const modelConfig = MODELS[modelKey as keyof typeof MODELS];

    // Validate duration
    const finalDuration = Math.min(Math.max(1, Number(duration) || 5), modelConfig.maxDuration);

    // Validate aspect ratio
    const validAspectRatios = ['16:9', '9:16', '1:1', '2:3', '3:2'];
    const finalAspectRatio = validAspectRatios.includes(aspectRatio) ? aspectRatio : '16:9';

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 300000); // 5 minute timeout

    try {
      // Build request body based on model
      const requestBody: Record<string, unknown> = {
        prompt: prompt.trim(),
        duration: finalDuration,
        aspect_ratio: finalAspectRatio,
      };

      // Add image URL if provided (for image-to-video models)
      if (imageUrl) {
        requestBody.image_url = imageUrl;
      }

      // Some models use different parameter names
      if (modelKey === 'seedance-1.5') {
        requestBody.seed = Math.floor(Math.random() * 1000000);
      } else if (modelKey === 'wan-2.6') {
        // Wan prefers different naming
        requestBody.num_frames = finalDuration * 24; // Assuming 24fps
      }

      const response = await fetch(`https://queue.fal.run/${modelConfig.endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Key ${apiKey}`,
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`Fal API error: ${response.status} ${JSON.stringify(errorData)}`);
      }

      const data = await response.json() as Record<string, unknown>;
      const requestId = (data as { request_id?: string }).request_id;

      if (!requestId) {
        throw new Error('No request ID returned from Fal API');
      }

      // Calculate cost
      const cost = modelConfig.costPerSec * finalDuration;

      // Save operation
      const op: FalOperation = {
        requestId,
        model: modelKey,
        prompt: prompt.trim(),
        duration: finalDuration,
        aspectRatio: finalAspectRatio,
        status: 'running',
        cost,
        createdAt: new Date().toISOString(),
        adProjectId,
        sceneIndex,
      };

      const ops = loadOperations();
      ops.unshift(op);
      saveOperations(ops);

      return NextResponse.json({
        success: true,
        requestId,
        model: modelKey,
        duration: finalDuration,
        aspectRatio: finalAspectRatio,
        cost,
      });
    } finally {
      clearTimeout(timeoutId);
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Fal video generation error:', message);
    const isDev = process.env.NODE_ENV === 'development';
    return NextResponse.json(
      { error: isDev ? message : 'Video generation failed. Please try again.' },
      { status: 500 }
    );
  }
}

// GET — poll operation status or list models
export async function GET(req: NextRequest) {
  try {
    const requestId = req.nextUrl.searchParams.get('id');

    // If no ID, return available models
    if (!requestId) {
      return NextResponse.json({
        models: Object.entries(MODELS).map(([key, config]) => ({
          id: key,
          ...config,
        })),
      });
    }

    const apiKey = process.env.FAL_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'FAL API key not configured' }, { status: 500 });
    }

    // Find operation to get endpoint
    const ops = loadOperations();
    const op = ops.find(o => o.requestId === requestId);

    if (!op) {
      return NextResponse.json({ error: 'Operation not found' }, { status: 404 });
    }

    const modelConfig = MODELS[op.model as keyof typeof MODELS];
    if (!modelConfig) {
      return NextResponse.json({ error: 'Model configuration not found' }, { status: 500 });
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    try {
      const response = await fetch(
        `https://queue.fal.run/${modelConfig.endpoint}/requests/${requestId}/status`,
        {
          headers: {
            'Authorization': `Key ${apiKey}`,
          },
          signal: controller.signal,
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`Poll error: ${response.status} ${JSON.stringify(errorData)}`);
      }

      const data = await response.json() as Record<string, unknown>;
      const status = (data as { status?: string }).status;

      // If still running, return status
      if (status === 'IN_QUEUE' || status === 'IN_PROGRESS') {
        return NextResponse.json({
          status: 'running',
          requestId,
        });
      }

      // If failed
      if (status === 'FAILED') {
        const errorMsg = (data as { error?: string }).error || 'Video generation failed';
        const opIdx = ops.findIndex(o => o.requestId === requestId);
        if (opIdx !== -1) {
          ops[opIdx].status = 'failed';
          ops[opIdx].error = errorMsg;
          ops[opIdx].completedAt = new Date().toISOString();
          saveOperations(ops);
        }
        return NextResponse.json({
          status: 'failed',
          requestId,
          error: errorMsg,
        });
      }

      // Extract video URL from response
      let videoUrl: string | null = null;
      const resultData = (data as { result?: Record<string, unknown> }).result;

      if (resultData) {
        // Try various possible response formats from different models
        videoUrl =
          (resultData as { video?: { url?: string } }).video?.url ||
          (resultData as { video_url?: string }).video_url ||
          (resultData as { output?: { video?: { url?: string } } }).output?.video?.url ||
          null;
      }

      if (!videoUrl) {
        const opIdx = ops.findIndex(o => o.requestId === requestId);
        if (opIdx !== -1) {
          ops[opIdx].status = 'failed';
          ops[opIdx].error = 'Could not extract video URL from response';
          ops[opIdx].completedAt = new Date().toISOString();
          saveOperations(ops);
        }
        return NextResponse.json({
          status: 'failed',
          requestId,
          error: 'Could not extract video URL from response',
          rawResponse: process.env.NODE_ENV === 'development' ? data : undefined,
        });
      }

      // Download video and save locally if it's an HTTP URL
      const id = `fal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const filename = `${id}.mp4`;
      let localUrl = videoUrl;

      if (videoUrl.startsWith('http')) {
        try {
          const videoRes = await fetch(videoUrl);
          if (videoRes.ok) {
            const buffer = Buffer.from(await videoRes.arrayBuffer());
            // Save to public/generated so it's served at /generated/<filename>
            ensureDir(PUBLIC_DIR);
            writeFileSync(path.join(PUBLIC_DIR, filename), buffer);
            // Also save a copy to ~/Pictures/NanoBanana/ for local backup
            ensureDir(SAVE_DIR);
            writeFileSync(path.join(SAVE_DIR, `fal_${filename}`), buffer);
            localUrl = `/generated/${filename}`;
          }
        } catch (dlErr) {
          console.error('Failed to download video:', dlErr);
          // Fall back to remote URL
        }
      }

      // Update operation record
      const opIdx = ops.findIndex(o => o.requestId === requestId);
      if (opIdx !== -1) {
        ops[opIdx].status = 'complete';
        ops[opIdx].videoUrl = localUrl;
        ops[opIdx].completedAt = new Date().toISOString();
        saveOperations(ops);
      }

      return NextResponse.json({
        status: 'complete',
        requestId,
        videoUrl: localUrl,
        id,
      });
    } finally {
      clearTimeout(timeoutId);
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('Fal poll error:', message);
    const isDev = process.env.NODE_ENV === 'development';
    return NextResponse.json(
      { error: isDev ? message : 'Failed to check video status.' },
      { status: 500 }
    );
  }
}
