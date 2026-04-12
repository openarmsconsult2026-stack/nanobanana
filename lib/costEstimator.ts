// Per-unit costs for all supported models (USD)

export interface ModelCost {
  id: string;
  name: string;
  type: "image" | "video";
  costPerUnit: number; // cost per image or per second of video
  unit: "per image" | "per second";
  tier: "free" | "premium";
}

export const MODEL_COSTS: ModelCost[] = [
  // Free image models
  { id: "flux-2-dev", name: "Flux 2 Dev", type: "image", costPerUnit: 0, unit: "per image", tier: "free" },
  { id: "flux-2-pro", name: "Flux 2 Pro", type: "image", costPerUnit: 0, unit: "per image", tier: "free" },
  { id: "flux-2-flex", name: "Flux 2 Flex", type: "image", costPerUnit: 0, unit: "per image", tier: "free" },
  { id: "flux-2-klein-4b", name: "Klein 4B", type: "image", costPerUnit: 0, unit: "per image", tier: "free" },
  { id: "flux-2-klein-9b", name: "Klein 9B", type: "image", costPerUnit: 0, unit: "per image", tier: "free" },

  // Premium image models (Imagen 4)
  { id: "imagen-4.0-fast-generate-001", name: "Imagen 4 Fast", type: "image", costPerUnit: 0.02, unit: "per image", tier: "premium" },
  { id: "imagen-4.0-generate-001", name: "Imagen 4", type: "image", costPerUnit: 0.04, unit: "per image", tier: "premium" },
  { id: "imagen-4.0-ultra-generate-001", name: "Imagen 4 Ultra", type: "image", costPerUnit: 0.06, unit: "per image", tier: "premium" },

  // Premium image models (Gemini native)
  { id: "gemini-2.5-flash-image", name: "Gemini 2.0 Flash", type: "image", costPerUnit: 0.02, unit: "per image", tier: "premium" },
  { id: "gemini-2.5-flash-image", name: "Gemini 2.5 Flash", type: "image", costPerUnit: 0.02, unit: "per image", tier: "premium" },
  { id: "gemini-3-pro-image-preview", name: "Gemini 3 Pro", type: "image", costPerUnit: 0.04, unit: "per image", tier: "premium" },

  // Video models (Veo)
  { id: "veo-3.1-fast-generate-preview", name: "Veo 3.1 Fast", type: "video", costPerUnit: 0.15, unit: "per second", tier: "premium" },
  { id: "veo-3.1-generate-preview", name: "Veo 3.1 Standard", type: "video", costPerUnit: 0.60, unit: "per second", tier: "premium" },
];

export interface CostEstimate {
  imageCount: number;
  imageModel: string;
  imageCost: number;
  videoCount: number;
  videoModel: string;
  videoDurationPerClip: number;
  videoCost: number;
  scriptCost: number; // always 0 (Gemini Flash free tier)
  totalCost: number;
  breakdown: string[];
}

export function getModelCost(modelId: string): ModelCost | undefined {
  return MODEL_COSTS.find(m => m.id === modelId);
}

export function estimateImageCost(modelId: string, count: number): number {
  const model = getModelCost(modelId);
  if (!model || model.type !== "image") return 0;
  return model.costPerUnit * count;
}

export function estimateVideoCost(modelId: string, durationSeconds: number, clipCount: number): number {
  const model = getModelCost(modelId);
  if (!model || model.type !== "video") return 0;
  return model.costPerUnit * durationSeconds * clipCount;
}

export function estimateAdProjectCost(options: {
  imageModel: string;
  imageCount: number;
  videoModel?: string;
  videoDurationPerClip?: number;
  videoClipCount?: number;
}): CostEstimate {
  const { imageModel, imageCount, videoModel, videoDurationPerClip = 5, videoClipCount = 0 } = options;

  const imageCost = estimateImageCost(imageModel, imageCount);
  const videoCost = videoModel ? estimateVideoCost(videoModel, videoDurationPerClip, videoClipCount) : 0;
  const scriptCost = 0; // Gemini Flash free tier

  const breakdown: string[] = [];
  
  const imgModel = getModelCost(imageModel);
  breakdown.push(`Script writing: FREE (Gemini Flash)`);
  
  if (imgModel) {
    if (imgModel.costPerUnit === 0) {
      breakdown.push(`${imageCount} images (${imgModel.name}): FREE`);
    } else {
      breakdown.push(`${imageCount} images (${imgModel.name}): $${imageCost.toFixed(2)} ($${imgModel.costPerUnit.toFixed(2)}/img)`);
    }
  }
  
  if (videoModel && videoClipCount > 0) {
    const vidModel = getModelCost(videoModel);
    if (vidModel) {
      breakdown.push(`${videoClipCount} video clips × ${videoDurationPerClip}s (${vidModel.name}): $${videoCost.toFixed(2)} ($${vidModel.costPerUnit.toFixed(2)}/sec)`);
    }
  }

  const totalCost = scriptCost + imageCost + videoCost;
  breakdown.push(`Total: $${totalCost.toFixed(2)}`);

  return {
    imageCount,
    imageModel,
    imageCost,
    videoCount: videoClipCount,
    videoModel: videoModel || "",
    videoDurationPerClip,
    videoCost,
    scriptCost,
    totalCost,
    breakdown,
  };
}

export function formatCost(amount: number): string {
  if (amount === 0) return "FREE";
  return `$${amount.toFixed(2)}`;
}
