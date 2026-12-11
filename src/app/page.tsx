"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Columns2,
  Download,
  Gauge,
  KeyRound,
  LayoutGrid,
  Lock,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { ApiKeysModal } from "@/components/ApiKeysModal";
import { LimitsModal } from "@/components/LimitsModal";
import { SliderCompare } from "@/components/SliderCompare";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ASPECT_RATIOS, MODEL_MAP, MODELS } from "@/lib/models";
import type {
  ApiKeysMap,
  AspectRatio,
  ComparisonRun,
  GeneratedResult,
  ModelId,
  UsageCounts,
} from "@/lib/types";

const STARTER_PROMPTS = [
  "Cyberpunk ramen shop in Tokyo rain, neon reflections, 35mm film",
  "Minimalist concrete villa overlooking misty pine mountains at sunrise",
  "Isometric 3D cozy workspace with glowing monitor and plants",
];

const INITIAL_USAGE: UsageCounts = {
  "pollinations-flux": 0,
  "pollinations-turbo": 0,
  huggingface: 0,
  gemini: 0,
  leonardo: 0,
  seedance: 0,
};

const INITIAL_VARIANTS: Record<ModelId, string> = MODELS.reduce(
  (acc, m) => {
    acc[m.id] = m.defaultVariant;
    return acc;
  },
  {} as Record<ModelId, string>
);

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

export default function HomePage() {
  const [prompt, setPrompt] = useState("");
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>("1:1");
  const [selectedModels, setSelectedModels] = useState<ModelId[]>([
    "pollinations-flux",
    "huggingface",
  ]);
  const [selectedVariants, setSelectedVariants] = useState<Record<ModelId, string>>(INITIAL_VARIANTS);
  const [currentRun, setCurrentRun] = useState<ComparisonRun | null>(null);
  const [history, setHistory] = useState<ComparisonRun[]>([]);
  const [viewMode, setViewMode] = useState<"grid" | "slider">("grid");
  const [limitsOpen, setLimitsOpen] = useState(false);
  const [keysOpen, setKeysOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{ url: string; title: string } | null>(null);

  const [apiKeys, setApiKeys] = useState<ApiKeysMap>({});
  const [serverConfigured, setServerConfigured] = useState<Record<ModelId, boolean>>({
    "pollinations-flux": true,
    "pollinations-turbo": true,
    huggingface: false,
    gemini: false,
    leonardo: false,
    seedance: false,
  });
  const [usage, setUsage] = useState<UsageCounts>(INITIAL_USAGE);

  useEffect(() => {
    try {
      const savedKeys = localStorage.getItem("model-api-keys");
      if (savedKeys) setApiKeys(JSON.parse(savedKeys) as ApiKeysMap);

      const savedVariants = localStorage.getItem("selected-model-variants");
      if (savedVariants) {
        setSelectedVariants({ ...INITIAL_VARIANTS, ...(JSON.parse(savedVariants) as Partial<Record<ModelId, string>>) });
      }

      const savedHistory = localStorage.getItem("compare-history");
      if (savedHistory) {
        const parsed = JSON.parse(savedHistory) as ComparisonRun[];
        setHistory(parsed);
        if (parsed.length > 0) setCurrentRun(parsed[0]);
      }

      const savedUsageRaw = localStorage.getItem("model-daily-usage");
      if (savedUsageRaw) {
        const parsed = JSON.parse(savedUsageRaw) as { date: string; counts: UsageCounts };
        if (parsed.date === todayKey()) {
          setUsage(parsed.counts);
        }
      }
    } catch {
      // Ignore malformed local storage
    }

    fetch("/api/status")
      .then((r) => r.json())
      .then((data: { configured?: Record<ModelId, boolean> }) => {
        if (data.configured) setServerConfigured(data.configured);
      })
      .catch(() => {});
  }, []);

  function persistHistory(next: ComparisonRun[]) {
    const trimmed = next.slice(0, 12);
    setHistory(trimmed);
    try {
      localStorage.setItem("compare-history", JSON.stringify(trimmed));
    } catch {
      // Ignore quota errors on large base64 images
    }
  }

  function incrementUsage(modelId: ModelId) {
    setUsage((prev) => {
      const next = { ...prev, [modelId]: (prev[modelId] ?? 0) + 1 };
      try {
        localStorage.setItem(
          "model-daily-usage",
          JSON.stringify({ date: todayKey(), counts: next })
        );
      } catch {}
      return next;
    });
  }

  function resetUsage() {
    setUsage(INITIAL_USAGE);
    localStorage.setItem(
      "model-daily-usage",
      JSON.stringify({ date: todayKey(), counts: INITIAL_USAGE })
    );
  }

  function saveApiKeys(next: ApiKeysMap) {
    setApiKeys(next);
    localStorage.setItem("model-api-keys", JSON.stringify(next));
  }

  function hasClientKey(id: ModelId) {
    return Boolean(apiKeys[id]?.trim());
  }

  function isModelLocked(id: ModelId) {
    const model = MODEL_MAP[id];
    if (!model || model.accessTier === "free") return false;
    return !serverConfigured[id] && !hasClientKey(id);
  }

  function toggleModel(id: ModelId) {
    if (isModelLocked(id)) {
      setKeysOpen(true);
      return;
    }
    setSelectedModels((prev) =>
      prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]
    );
  }

  const isGenerating = useMemo(() => {
    if (!currentRun) return false;
    return Object.values(currentRun.results).some((r) => r.status === "generating");
  }, [currentRun]);

  async function runSingleModel(
    runId: string,
    modelId: ModelId,
    text: string,
    ratio: AspectRatio,
    variantId: string
  ) {
    const started = performance.now();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 35_000);
    const variantObj = MODEL_MAP[modelId].variants.find((v) => v.id === variantId);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          modelId,
          modelVariant: variantId,
          prompt: text,
          aspectRatio: ratio,
          apiKey: apiKeys[modelId] || undefined,
        }),
        signal: controller.signal,
      });
      const data = (await res.json()) as {
        imageUrl?: string;
        mode?: "live" | "demo";
        note?: string;
        width?: number;
        height?: number;
        error?: string;
      };
      const durationMs = Math.round(performance.now() - started);

      if (!res.ok || !data.imageUrl) {
        throw new Error(data.error || "Failed to generate image");
      }

      incrementUsage(modelId);

      const updatedResult: GeneratedResult = {
        modelId,
        variantId,
        variantLabel: variantObj?.label,
        status: "done",
        imageUrl: data.imageUrl,
        mode: data.mode,
        note: data.note,
        width: data.width,
        height: data.height,
        durationMs,
      };

      setCurrentRun((prev) => {
        if (!prev || prev.id !== runId) return prev;
        return {
          ...prev,
          results: { ...prev.results, [modelId]: updatedResult },
        };
      });
    } catch (err) {
      const durationMs = Math.round(performance.now() - started);
      const message =
        err instanceof Error
          ? err.name === "AbortError"
            ? "Request timed out after 35s"
            : err.message
          : "Unknown error";
      setCurrentRun((prev) => {
        if (!prev || prev.id !== runId) return prev;
        return {
          ...prev,
          results: {
            ...prev.results,
            [modelId]: {
              modelId,
              variantId,
              variantLabel: variantObj?.label,
              status: "error",
              error: message,
              durationMs,
            },
          },
        };
      });
    } finally {
      clearTimeout(timeoutId);
    }
  }

  useEffect(() => {
    if (!currentRun || isGenerating) return;
    const hasDone = Object.values(currentRun.results).some((r) => r.status === "done");
    if (!hasDone) return;
    setHistory((prev) => {
      const next = [currentRun, ...prev.filter((h) => h.id !== currentRun.id)].slice(0, 12);
      try {
        localStorage.setItem("compare-history", JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }, [currentRun, isGenerating]);

  async function handleGenerate() {
    const text = prompt.trim();
    if (!text) {
      setFormError("Please enter a prompt first.");
      return;
    }
    if (selectedModels.length === 0) {
      setFormError("Select at least one model above.");
      return;
    }
    if (isGenerating) return;
    setFormError(null);

    const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const initialResults = {} as Record<ModelId, GeneratedResult>;
    const runVariants: Partial<Record<ModelId, string>> = {};
    for (const id of selectedModels) {
      const vId = selectedVariants[id] || MODEL_MAP[id].defaultVariant;
      const vLabel = MODEL_MAP[id].variants.find((v) => v.id === vId)?.label;
      runVariants[id] = vId;
      initialResults[id] = { modelId: id, variantId: vId, variantLabel: vLabel, status: "generating" };
    }

    const newRun: ComparisonRun = {
      id: runId,
      prompt: text,
      aspectRatio,
      createdAt: Date.now(),
      selectedModels: [...selectedModels],
      selectedVariants: runVariants,
      results: initialResults,
    };

    setCurrentRun(newRun);
    setViewMode("grid");

    await Promise.all(
      selectedModels.map((modelId) =>
        runSingleModel(runId, modelId, text, aspectRatio, runVariants[modelId] || MODEL_MAP[modelId].defaultVariant)
      )
    );
  }

  const orderedResults = useMemo(() => {
    if (!currentRun) return [];
    return currentRun.selectedModels
      .map((id) => currentRun.results[id])
      .filter(Boolean);
  }, [currentRun]);

  const readyCount = orderedResults.filter((r) => r.status === "done").length;

  function changeVariant(modelId: ModelId, variantId: string) {
    setSelectedVariants((prev) => {
      const next = { ...prev, [modelId]: variantId };
      try {
        localStorage.setItem("selected-model-variants", JSON.stringify(next));
      } catch {}
      return next;
    });
  }

  function downloadImage(url: string, modelId: ModelId) {
    const a = document.createElement("a");
    a.href = url;
    a.download = `${modelId}-${Date.now()}.png`;
    a.click();
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">M</div>
          <div>
            <h1 className="brand-title">ModelCompare</h1>
            <p className="brand-sub">
              One prompt · Compare free AI image models side-by-side (unlock paid APIs with a key)
            </p>
          </div>
        </div>

        <div className="topbar-actions">
          <button type="button" className="btn" onClick={() => setLimitsOpen(true)}>
            <Gauge size={15} />
            <span>Model Limits</span>
          </button>

          <button type="button" className="btn" onClick={() => setKeysOpen(true)}>
            <KeyRound size={15} />
            <span>API Keys</span>
          </button>

          <ThemeToggle />
        </div>
      </header>

      <section className="composer-card">
        <div className="model-selector-row">
          <div className="model-chips">
            {MODELS.map((model) => {
              const locked = isModelLocked(model.id);
              const selected = !locked && selectedModels.includes(model.id);
              const isLive = !model.requiresKey || serverConfigured[model.id] || hasClientKey(model.id);
              const used = usage[model.id] ?? 0;

              return (
                <button
                  key={model.id}
                  type="button"
                  className={`model-chip ${selected ? "selected" : ""} ${locked ? "locked" : ""}`}
                  onClick={() => toggleModel(model.id)}
                  title={
                    locked
                      ? `${model.name} requires a paid API key — click to add key in API Keys`
                      : `${model.name} — ${isLive ? "Live" : "Demo Mode"}`
                  }
                >
                  {locked ? (
                    <Lock size={12} style={{ color: "var(--text-faint)", flexShrink: 0 }} />
                  ) : (
                    <span
                      className="status-dot"
                      style={{ background: selected ? model.accentColor : "var(--text-faint)" }}
                    />
                  )}
                  <span>{model.shortName}</span>
                  <span className="chip-quota">
                    {locked ? "Paid" : `${used}/${model.limits.sessionDailyCap}`}
                  </span>
                </button>
              );
            })}
          </div>

          <div style={{ display: "flex", gap: 6 }}>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() =>
                setSelectedModels(
                  MODELS.filter((m) => !isModelLocked(m.id)).map((m) => m.id)
                )
              }
            >
              All Free/Unlocked
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setSelectedModels([])}
            >
              None
            </button>
          </div>
        </div>

        {selectedModels.length > 0 && (
          <div className="variant-bar">
            <span style={{ fontSize: 12, color: "var(--text-muted)", fontWeight: 500 }}>
              Models:
            </span>
            {selectedModels.map((id) => {
              const model = MODEL_MAP[id];
              if (!model) return null;
              return (
                <label key={id} className="variant-item">
                  <span className="status-dot" style={{ background: model.accentColor }} />
                  <span style={{ color: "var(--text-muted)" }}>{model.shortName}:</span>
                  <select
                    className="variant-select"
                    value={selectedVariants[id] || model.defaultVariant}
                    onChange={(e) => changeVariant(id, e.target.value)}
                  >
                    {model.variants.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </label>
              );
            })}
          </div>
        )}

        <div className="prompt-row">
          <textarea
            className="prompt-textarea"
            placeholder="Describe the image you want to generate and compare across all selected models... (Ctrl+Enter to run)"
            value={prompt}
            onChange={(e) => {
              setPrompt(e.target.value);
              if (formError) setFormError(null);
            }}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault();
                handleGenerate();
              }
            }}
          />
          <button
            type="button"
            className="btn btn-primary"
            style={{ height: 46, padding: "0 18px", flexShrink: 0 }}
            disabled={isGenerating}
            onClick={handleGenerate}
          >
            <Sparkles size={16} />
            <span>
              {isGenerating
                ? "Generating..."
                : `Generate (${selectedModels.length})`}
            </span>
          </button>
        </div>
        {formError && (
          <div style={{ fontSize: 12.5, color: "var(--danger)" }}>{formError}</div>
        )}

        <div className="composer-controls">
          <div className="starter-prompts">
            <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Try:</span>
            {STARTER_PROMPTS.map((sample) => (
              <button
                key={sample}
                type="button"
                className="starter-chip"
                onClick={() => setPrompt(sample)}
              >
                {sample.slice(0, 38)}...
              </button>
            ))}
          </div>

          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
            <span style={{ color: "var(--text-muted)" }}>Aspect:</span>
            <select
              className="select-input"
              value={aspectRatio}
              onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
            >
              {ASPECT_RATIOS.map((ar) => (
                <option key={ar.value} value={ar.value}>
                  {ar.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {currentRun ? (
        <section style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="compare-header">
            <div>
              <strong style={{ fontSize: 14 }}>Comparison Results</strong>
              <span style={{ marginLeft: 10, fontSize: 12.5, color: "var(--text-muted)" }}>
                &ldquo;{currentRun.prompt}&rdquo; · {currentRun.aspectRatio}
              </span>
            </div>

            <div className="theme-segment">
              <button
                type="button"
                className={`theme-segment-btn ${viewMode === "grid" ? "active" : ""}`}
                onClick={() => setViewMode("grid")}
              >
                <LayoutGrid size={14} />
                <span>Side-by-Side</span>
              </button>
              <button
                type="button"
                className={`theme-segment-btn ${viewMode === "slider" ? "active" : ""}`}
                onClick={() => setViewMode("slider")}
                disabled={readyCount < 2}
                title={readyCount < 2 ? "Need at least 2 completed images" : "Split slider compare"}
              >
                <Columns2 size={14} />
                <span>Slider Compare</span>
              </button>
            </div>
          </div>

          {viewMode === "slider" ? (
            <SliderCompare results={orderedResults} aspectRatio={currentRun.aspectRatio} />
          ) : (
            <div className="compare-grid">
              {orderedResults.map((res) => {
                const model = MODEL_MAP[res.modelId];
                const cssAspect = currentRun.aspectRatio.replace(":", " / ");

                return (
                  <article key={res.modelId} className="result-card">
                    <div className="result-card-head">
                      <div className="result-model-title">
                        <span className="status-dot" style={{ background: model.accentColor }} />
                        <span>{model.name}</span>
                        {res.variantLabel && (
                          <span style={{ fontWeight: 400, fontSize: 11.5, color: "var(--text-muted)" }}>
                            · {res.variantLabel}
                          </span>
                        )}
                      </div>

                      {res.status === "done" && (
                        <span
                          className={`badge ${
                            res.mode === "live" ? "badge-live" : "badge-demo"
                          }`}
                        >
                          {res.mode === "live" ? "Live" : "Demo"}
                        </span>
                      )}
                    </div>

                    <div className="result-media" style={{ aspectRatio: cssAspect }}>
                      {res.status === "generating" && (
                        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
                          <div className="spinner" />
                          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                            Generating with {model.shortName}...
                          </span>
                        </div>
                      )}

                      {res.status === "error" && (
                        <div className="error-box">
                          <p style={{ margin: "0 0 10px" }}>{res.error}</p>
                          <button
                            type="button"
                            className="btn"
                            onClick={() =>
                              runSingleModel(
                                currentRun.id,
                                res.modelId,
                                currentRun.prompt,
                                currentRun.aspectRatio,
                                res.variantId || currentRun.selectedVariants?.[res.modelId] || model.defaultVariant
                              )
                            }
                          >
                            <RefreshCw size={13} />
                            <span>Retry</span>
                          </button>
                        </div>
                      )}

                      {res.status === "done" && res.imageUrl && (
                        <img
                          src={res.imageUrl}
                          alt={`${model.name} output`}
                          onClick={() =>
                            setLightbox({ url: res.imageUrl!, title: model.name })
                          }
                        />
                      )}
                    </div>

                    <div className="result-card-foot">
                      <span>
                        {res.durationMs ? `${(res.durationMs / 1000).toFixed(1)}s` : "—"}
                        {res.note ? " · Demo" : ""}
                      </span>

                      {res.status === "done" && res.imageUrl && (
                        <button
                          type="button"
                          className="btn btn-ghost"
                          style={{ padding: "4px 8px", fontSize: 12 }}
                          onClick={() => downloadImage(res.imageUrl!, res.modelId)}
                        >
                          <Download size={13} />
                          <span>Save</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        <div className="empty-state">
          <p style={{ margin: "0 0 6px", fontWeight: 600, color: "var(--text)" }}>
            Ready to compare AI image models
          </p>
          <p style={{ margin: 0, fontSize: 13 }}>
            Select models above, type a prompt, and press Generate to view all outputs side-by-side.
          </p>
        </div>
      )}

      {history.length > 0 && (
        <section className="history-section">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-muted)" }}>
              Recent Comparisons
            </span>
            <button
              type="button"
              className="btn btn-ghost"
              style={{ fontSize: 12 }}
              onClick={() => {
                persistHistory([]);
                setCurrentRun(null);
              }}
            >
              <Trash2 size={13} />
              <span>Clear History</span>
            </button>
          </div>
          <div className="history-list">
            {history.map((run) => (
              <button
                key={run.id}
                type="button"
                className="history-item"
                onClick={() => {
                  setCurrentRun(run);
                  setPrompt(run.prompt);
                  setAspectRatio(run.aspectRatio);
                  setSelectedModels(run.selectedModels);
                  if (run.selectedVariants) {
                    setSelectedVariants((prev) => ({ ...prev, ...run.selectedVariants }));
                  }
                }}
              >
                <span className="history-prompt">{run.prompt}</span>
                <span className="history-meta">
                  {run.selectedModels.length} models · {run.aspectRatio}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      <LimitsModal
        open={limitsOpen}
        onClose={() => setLimitsOpen(false)}
        usage={usage}
        serverConfigured={serverConfigured}
        hasClientKey={hasClientKey}
        onResetUsage={resetUsage}
      />

      <ApiKeysModal
        open={keysOpen}
        onClose={() => setKeysOpen(false)}
        apiKeys={apiKeys}
        serverConfigured={serverConfigured}
        onSave={saveApiKeys}
      />

      {lightbox && (
        <div className="modal-backdrop" onClick={() => setLightbox(null)}>
          <div
            className="modal-panel"
            style={{ maxWidth: 920, padding: 14 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <strong style={{ fontSize: 15 }}>{lightbox.title}</strong>
              <button type="button" className="btn" onClick={() => setLightbox(null)}>
                <X size={16} />
              </button>
            </div>
            <img
              src={lightbox.url}
              alt={lightbox.title}
              style={{ width: "100%", maxHeight: "75vh", objectFit: "contain", borderRadius: 10 }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
