import { getDimensionsForAspect, MODEL_MAP } from "./models";
import type { AspectRatio, ModelId } from "./types";

export interface ProviderOutput {
  imageUrl: string;
  mode: "live" | "demo";
  note?: string;
  width: number;
  height: number;
}

function hashPrompt(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Generates a deterministic, model-styled SVG preview when no API key is set
 * so the comparison studio works out of the box.
 */
export function buildDemoImage(
  modelId: ModelId,
  prompt: string,
  aspectRatio: AspectRatio
): ProviderOutput {
  const { width, height } = getDimensionsForAspect(aspectRatio);
  const model = MODEL_MAP[modelId];
  const seed = hashPrompt(`${modelId}:${prompt}`);

  const palettes: Record<ModelId, [string, string, string, string]> = {
    "pollinations-flux": ["#064e3b", "#10b981", "#34d399", "#d1fae5"],
    "pollinations-turbo": ["#451a03", "#d97706", "#fbbf24", "#fef3c7"],
    huggingface: ["#1f1b06", "#ca8a04", "#facc15", "#fef9c3"],
    gemini: ["#0f172a", "#1d4ed8", "#38bdf8", "#e0f2fe"],
    leonardo: ["#181024", "#6d28d9", "#d946ef", "#fde68a"],
    seedance: ["#042f2e", "#0891b2", "#22d3ee", "#a7f3d0"],
    canva: ["#0f292e", "#00a8b5", "#7c3aed", "#fef08a"],
  };

  const [bg, c1, c2, c3] = palettes[modelId];
  const cx1 = (seed % 60) + 20;
  const cy1 = ((seed >> 4) % 55) + 20;
  const cx2 = ((seed >> 8) % 60) + 20;
  const cy2 = ((seed >> 12) % 55) + 25;
  const rot = (seed % 180) - 90;

  const shortPrompt = prompt.length > 64 ? `${prompt.slice(0, 61)}...` : prompt;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <defs>
    <linearGradient id="g-${modelId}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${bg}"/>
      <stop offset="55%" stop-color="${c1}"/>
      <stop offset="100%" stop-color="${c2}"/>
    </linearGradient>
    <radialGradient id="r-${modelId}" cx="${cx1}%" cy="${cy1}%" r="55%">
      <stop offset="0%" stop-color="${c3}" stop-opacity="0.75"/>
      <stop offset="55%" stop-color="${c2}" stop-opacity="0.25"/>
      <stop offset="100%" stop-color="${bg}" stop-opacity="0"/>
    </radialGradient>
    <filter id="blur-${modelId}">
      <feGaussianBlur stdDeviation="28"/>
    </filter>
  </defs>
  <rect width="100%" height="100%" fill="url(#g-${modelId})"/>
  <circle cx="${(width * cx1) / 100}" cy="${(height * cy1) / 100}" r="${Math.min(width, height) * 0.34}" fill="url(#r-${modelId})"/>
  <g transform="translate(${width / 2} ${height / 2}) rotate(${rot})" opacity="0.35">
    <rect x="-${width * 0.22}" y="-${height * 0.22}" width="${width * 0.44}" height="${height * 0.44}" rx="48" fill="none" stroke="${c3}" stroke-width="3"/>
    <circle cx="${(cx2 - 50) * 3}" cy="${(cy2 - 50) * 3}" r="${Math.min(width, height) * 0.14}" fill="${c2}" filter="url(#blur-${modelId})"/>
  </g>
  <rect x="28" y="${height - 110}" width="${width - 56}" height="82" rx="16" fill="rgba(10,12,18,0.62)" stroke="rgba(255,255,255,0.18)"/>
  <text x="48" y="${height - 74}" fill="#ffffff" font-family="system-ui, -apple-system, sans-serif" font-size="22" font-weight="700">${escapeXml(model.name)} · Demo Preview</text>
  <text x="48" y="${height - 44}" fill="rgba(255,255,255,0.78)" font-family="system-ui, -apple-system, sans-serif" font-size="16">${escapeXml(shortPrompt)}</text>
</svg>`;

  const dataUrl = `data:image/svg+xml;base64,${Buffer.from(svg, "utf-8").toString("base64")}`;
  return {
    imageUrl: dataUrl,
    mode: "demo",
    note: `Demo mode — add ${model.keyLabel} in API Keys for live generation`,
    width,
    height,
  };
}

export async function generateWithGemini(
  prompt: string,
  aspectRatio: AspectRatio,
  apiKey: string
): Promise<ProviderOutput> {
  const { width, height } = getDimensionsForAspect(aspectRatio);
  const modelsToTry = [
    "gemini-2.5-flash-image",
    "gemini-2.0-flash-preview-image-generation",
  ];

  let lastError = "Gemini API request failed.";

  for (const modelName of modelsToTry) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: `Generate an image in ${aspectRatio} aspect ratio: ${prompt}`,
              },
            ],
          },
        ],
        generationConfig: {
          responseModalities: ["IMAGE", "TEXT"],
        },
      }),
      signal: AbortSignal.timeout(25_000),
    });

    if (!res.ok) {
      const errText = await res.text();
      lastError = `Gemini API (${res.status}): ${errText.slice(0, 240)}`;
      if (res.status === 404) {
        continue;
      }
      throw new Error(lastError);
    }

    const data = (await res.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{
            inlineData?: { mimeType?: string; data?: string };
          }>;
        };
      }>;
    };

    const parts = data.candidates?.[0]?.content?.parts ?? [];
    const imagePart = parts.find((p) => p.inlineData?.data);
    if (!imagePart?.inlineData?.data) {
      throw new Error("Gemini API returned no image data for this prompt.");
    }

    const mimeType = imagePart.inlineData.mimeType || "image/png";
    return {
      imageUrl: `data:${mimeType};base64,${imagePart.inlineData.data}`,
      mode: "live",
      width,
      height,
    };
  }

  throw new Error(lastError);
}

export async function generateWithLeonardo(
  prompt: string,
  aspectRatio: AspectRatio,
  apiKey: string
): Promise<ProviderOutput> {
  const { width, height } = getDimensionsForAspect(aspectRatio);
  const createRes = await fetch("https://cloud.leonardo.ai/api/rest/v1/generations", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      prompt,
      width,
      height,
      num_images: 1,
      alchemy: true,
    }),
  });

  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Leonardo API (${createRes.status}): ${errText.slice(0, 220)}`);
  }

  const created = (await createRes.json()) as {
    sdGenerationJob?: { generationId?: string };
  };
  const generationId = created.sdGenerationJob?.generationId;
  if (!generationId) {
    throw new Error("Leonardo API did not return a generationId.");
  }

  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 2000));
    const pollRes = await fetch(
      `https://cloud.leonardo.ai/api/rest/v1/generations/${generationId}`,
      {
        headers: { Authorization: `Bearer ${apiKey}` },
      }
    );
    if (!pollRes.ok) continue;
    const pollData = (await pollRes.json()) as {
      generations_by_pk?: {
        status?: string;
        generated_images?: Array<{ url?: string }>;
      };
    };
    const status = pollData.generations_by_pk?.status;
    const url = pollData.generations_by_pk?.generated_images?.[0]?.url;
    if (status === "COMPLETE" && url) {
      return { imageUrl: url, mode: "live", width, height };
    }
    if (status === "FAILED") {
      throw new Error("Leonardo generation job failed.");
    }
  }

  throw new Error("Leonardo generation timed out after 30s.");
}

export async function generateWithSeedance(
  prompt: string,
  aspectRatio: AspectRatio,
  apiKey: string
): Promise<ProviderOutput> {
  const { width, height } = getDimensionsForAspect(aspectRatio);
  const res = await fetch(
    "https://ark.ap-southeast.bytepluses.com/api/v3/images/generations",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "seedream-3-0-t2i-250415",
        prompt,
        size: `${width}x${height}`,
        response_format: "url",
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Seedance/Dreamina API (${res.status}): ${errText.slice(0, 220)}`);
  }

  const data = (await res.json()) as {
    data?: Array<{ url?: string; b64_json?: string }>;
  };
  const item = data.data?.[0];
  if (item?.url) {
    return { imageUrl: item.url, mode: "live", width, height };
  }
  if (item?.b64_json) {
    return {
      imageUrl: `data:image/png;base64,${item.b64_json}`,
      mode: "live",
      width,
      height,
    };
  }
  throw new Error("Seedance API returned no image output.");
}

export async function generateWithCanva(
  prompt: string,
  aspectRatio: AspectRatio,
  apiKey: string
): Promise<ProviderOutput> {
  const { width, height } = getDimensionsForAspect(aspectRatio);
  const res = await fetch("https://api.canva.com/rest/v1/autofills", {
    method: "GET",
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(
      `Canva Connect API (${res.status}): Verify Pro/Teams/Enterprise OAuth token. ${errText.slice(0, 160)}`
    );
  }

  // Canva Connect image generation requires an app/enterprise integration; surface guidance clearly.
  throw new Error(
    `Canva Connect token verified, but direct CRAFT-1 text-to-image requires a Canva Enterprise/App Image Generation endpoint (prompt: "${prompt.slice(0, 40)}").`
  );
}

export async function generateWithPollinations(
  prompt: string,
  aspectRatio: AspectRatio,
  variant: "flux" | "turbo"
): Promise<ProviderOutput> {
  const { width, height } = getDimensionsForAspect(aspectRatio);
  const seed = Math.floor(Math.random() * 1_000_000);
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(
    prompt
  )}?width=${width}&height=${height}&model=${variant}&seed=${seed}&nologo=true`;

  const res = await fetch(url, { signal: AbortSignal.timeout(25_000) });
  if (!res.ok) {
    let detail = `status ${res.status}`;
    try {
      const errJson = (await res.json()) as { error?: { message?: string } };
      if (errJson.error?.message) {
        detail = errJson.error.message;
      }
    } catch {
      // Ignore non-JSON error body
    }
    throw new Error(`Pollinations (${variant}): ${detail}`);
  }

  const contentType = res.headers.get("content-type") || "image/jpeg";
  const arrayBuf = await res.arrayBuffer();
  const base64 = Buffer.from(arrayBuf).toString("base64");

  return {
    imageUrl: `data:${contentType};base64,${base64}`,
    mode: "live",
    width,
    height,
  };
}

export async function generateWithHuggingFace(
  prompt: string,
  aspectRatio: AspectRatio,
  apiKey: string
): Promise<ProviderOutput> {
  const { width, height } = getDimensionsForAspect(aspectRatio);

  // Try FLUX.1-schnell via HF Inference Provider (fal-ai)
  const falRes = await fetch(
    "https://router.huggingface.co/fal-ai/fal-ai/flux/schnell",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        prompt,
        image_size: { width, height },
      }),
      signal: AbortSignal.timeout(25_000),
    }
  );

  if (falRes.ok) {
    const falData = (await falRes.json()) as {
      images?: Array<{ url?: string }>;
    };
    const imgUrl = falData.images?.[0]?.url;
    if (imgUrl) {
      return { imageUrl: imgUrl, mode: "live", width, height };
    }
    throw new Error("Hugging Face (fal-ai) returned no image URL.");
  }

  const falErrText = await falRes.text();
  throw new Error(`Hugging Face API (${falRes.status}): ${falErrText.slice(0, 240)}`);
}
