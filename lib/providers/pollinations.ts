export interface GenerateParams {
  prompt: string;
  negativePrompt?: string;
  width: number;
  height: number;
  model: string;
  seed?: number;
}

const VALID_MODELS = [
  "flux-2-dev",
  "flux-2-pro",
  "flux-2-flex",
  "flux-2-klein-4b",
  "flux-2-klein-9b",
];

export async function generateImage(params: GenerateParams): Promise<Buffer> {
  const model = VALID_MODELS.includes(params.model) ? params.model : "flux-2-dev";
  const size = `${params.width}x${params.height}`;

  const body: Record<string, unknown> = {
    model,
    prompt: params.prompt,
    size,
  };

  if (params.negativePrompt) {
    body.negative_prompt = params.negativePrompt;
  }
  if (params.seed) {
    body.seed = params.seed;
  }

  // Call the free API (no key required, 1 req/sec rate limit)
  const response = await fetch("https://api.airforce/v1/images/generations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    const msg =
      (errData as { error?: { message?: string } }).error?.message ||
      response.statusText;
    throw new Error(`Generation error: ${msg}`);
  }

  const data = await response.json();
  const imageUrl = (data as { data: { url: string }[] }).data?.[0]?.url;

  if (!imageUrl) {
    throw new Error("No image URL returned");
  }

  // Download the generated image
  const imageResponse = await fetch(imageUrl);
  if (!imageResponse.ok) {
    throw new Error(`Failed to download image: ${imageResponse.status}`);
  }

  const arrayBuffer = await imageResponse.arrayBuffer();
  return Buffer.from(arrayBuffer);
}
