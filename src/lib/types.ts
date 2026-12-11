export type ModelId =
  | "pollinations-flux"
  | "pollinations-turbo"
  | "huggingface"
  | "gemini"
  | "leonardo"
  | "seedance";

export type AspectRatio = "1:1" | "16:9" | "9:16" | "4:3";

export type ThemeMode = "system" | "light" | "dark";

export type AccessTier = "free" | "paid";

export interface ModelLimits {
  freeTierSummary: string;
  apiTierSummary: string;
  dailyOrMonthlyQuota: string;
  sessionDailyCap: number;
  rateLimit: string;
  maxResolution: string;
  maxPromptLength: number;
  estimatedSpeed: string;
  supportedAspectRatios: AspectRatio[];
}

export interface ModelVariant {
  id: string;
  label: string;
}

export interface ModelConfig {
  id: ModelId;
  name: string;
  shortName: string;
  provider: string;
  tagline: string;
  accentColor: string;
  accessTier: AccessTier;
  requiresKey: boolean;
  keyLabel: string;
  keyPlaceholder: string;
  docsUrl: string;
  defaultVariant: string;
  variants: ModelVariant[];
  limits: ModelLimits;
}

export type GenerationStatus = "idle" | "generating" | "done" | "error";

export interface GeneratedResult {
  modelId: ModelId;
  variantId?: string;
  variantLabel?: string;
  status: GenerationStatus;
  imageUrl?: string;
  mode?: "live" | "demo";
  note?: string;
  error?: string;
  durationMs?: number;
  width?: number;
  height?: number;
}

export interface ComparisonRun {
  id: string;
  prompt: string;
  aspectRatio: AspectRatio;
  createdAt: number;
  selectedModels: ModelId[];
  selectedVariants?: Partial<Record<ModelId, string>>;
  results: Record<ModelId, GeneratedResult>;
}

export type ApiKeysMap = Partial<Record<ModelId, string>>;

export type UsageCounts = Record<ModelId, number>;
