import { NextResponse } from "next/server";
import { MODEL_MAP } from "@/lib/models";
import {
  buildDemoImage,
  generateWithGemini,
  generateWithHuggingFace,
  generateWithLeonardo,
  generateWithPollinations,
  generateWithSeedance,
} from "@/lib/providers";
import type { AspectRatio, ModelId } from "@/lib/types";

interface GenerateRequestBody {
  modelId?: ModelId;
  modelVariant?: string;
  prompt?: string;
  aspectRatio?: AspectRatio;
  apiKey?: string;
  forceDemo?: boolean;
}

const ENV_KEY_MAP: Partial<Record<ModelId, string>> = {
  huggingface: "HF_API_KEY",
  gemini: "GEMINI_API_KEY",
  leonardo: "LEONARDO_API_KEY",
  seedance: "SEEDANCE_API_KEY",
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as GenerateRequestBody;
    const modelId = body.modelId;
    const prompt = (body.prompt ?? "").trim();
    const aspectRatio: AspectRatio = body.aspectRatio ?? "1:1";

    if (!modelId || !(modelId in MODEL_MAP)) {
      return NextResponse.json({ error: "Invalid modelId" }, { status: 400 });
    }

    if (!prompt) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
    }

    const model = MODEL_MAP[modelId];
    if (prompt.length > model.limits.maxPromptLength) {
      return NextResponse.json(
        {
          error: `Prompt exceeds ${model.name} limit of ${model.limits.maxPromptLength} characters.`,
        },
        { status: 400 }
      );
    }

    const envName = ENV_KEY_MAP[modelId];
    const resolvedKey =
      (body.apiKey ?? "").trim() || (envName ? process.env[envName] : "") || "";

    if (model.accessTier === "paid" && !resolvedKey) {
      return NextResponse.json(
        { error: `${model.name} is locked. Add ${model.keyLabel} in API Keys to unlock.` },
        { status: 403 }
      );
    }

    if ((model.requiresKey && !resolvedKey) || body.forceDemo) {
      await new Promise((r) => setTimeout(r, 350));
      const demo = buildDemoImage(modelId, prompt, aspectRatio);
      return NextResponse.json(demo);
    }

    const variant =
      model.variants.find((v) => v.id === body.modelVariant)?.id || model.defaultVariant;

    let result;
    switch (modelId) {
      case "pollinations-flux":
        result = await generateWithPollinations(prompt, aspectRatio, variant);
        break;
      case "pollinations-turbo":
        result = await generateWithPollinations(prompt, aspectRatio, variant);
        break;
      case "huggingface":
        result = await generateWithHuggingFace(prompt, aspectRatio, resolvedKey, variant);
        break;
      case "gemini":
        result = await generateWithGemini(prompt, aspectRatio, resolvedKey, variant);
        break;
      case "leonardo":
        result = await generateWithLeonardo(prompt, aspectRatio, resolvedKey, variant);
        break;
      case "seedance":
        result = await generateWithSeedance(prompt, aspectRatio, resolvedKey, variant);
        break;
    }

    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown generation error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
