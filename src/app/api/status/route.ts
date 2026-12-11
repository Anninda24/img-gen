import { NextResponse } from "next/server";
import type { ModelId } from "@/lib/types";

export async function GET() {
  const configured: Record<ModelId, boolean> = {
    "pollinations-flux": true,
    "pollinations-turbo": true,
    huggingface: Boolean(process.env.HF_API_KEY),
    gemini: Boolean(process.env.GEMINI_API_KEY),
    leonardo: Boolean(process.env.LEONARDO_API_KEY),
    seedance: Boolean(process.env.SEEDANCE_API_KEY),
    canva: Boolean(process.env.CANVA_ACCESS_TOKEN),
  };
  return NextResponse.json({ configured });
}
