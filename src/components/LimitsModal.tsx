"use client";

import { ExternalLink, RotateCcw, X } from "lucide-react";
import { MODELS } from "@/lib/models";
import type { ModelId, UsageCounts } from "@/lib/types";

interface LimitsModalProps {
  open: boolean;
  onClose: () => void;
  usage: UsageCounts;
  serverConfigured: Record<ModelId, boolean>;
  hasClientKey: (id: ModelId) => boolean;
  onResetUsage: () => void;
}

export function LimitsModal({
  open,
  onClose,
  usage,
  serverConfigured,
  hasClientKey,
  onResetUsage,
}: LimitsModalProps) {
  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="AI Model Limits and Quotas"
      >
        <div className="modal-header">
          <div>
            <h2>AI Model Limits &amp; Free Tiers</h2>
            <p className="brand-sub">
              Compare free-tier quotas, rate limits, resolution caps, and your session usage today.
            </p>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="btn" onClick={onResetUsage} title="Reset today's local usage counters">
              <RotateCcw size={14} />
              <span>Reset Usage</span>
            </button>
            <button type="button" className="btn" onClick={onClose} aria-label="Close">
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="limits-grid">
          {MODELS.map((model) => {
            const used = usage[model.id] ?? 0;
            const cap = model.limits.sessionDailyCap;
            const pct = Math.min(100, Math.round((used / cap) * 100));
            const hasKey = !model.requiresKey || serverConfigured[model.id] || hasClientKey(model.id);
            const isLocked = model.accessTier === "paid" && !hasKey;

            return (
              <div key={model.id} className="limit-card">
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <div className="result-model-title">
                    <span className="status-dot" style={{ background: model.accentColor }} />
                    <span>{model.name}</span>
                  </div>
                  <span className={`badge ${isLocked ? "" : hasKey ? "badge-live" : "badge-demo"}`}>
                    {isLocked
                      ? "Paid API · Locked"
                      : !model.requiresKey
                      ? "Free · No Key"
                      : model.accessTier === "paid"
                      ? "Paid · Unlocked"
                      : hasKey
                      ? "Free · Key Set"
                      : "Demo Mode"}
                  </span>
                </div>

                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 5 }}>
                    <span className="limit-k">Today&apos;s session runs</span>
                    <span>
                      <strong>{used}</strong> / {cap} cap
                    </span>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{
                        width: `${pct}%`,
                        background: pct >= 90 ? "var(--danger)" : model.accentColor,
                      }}
                    />
                  </div>
                </div>

                <div className="limit-kv">
                  <span className="limit-k">Free Tier</span>
                  <span>{model.limits.freeTierSummary}</span>

                  <span className="limit-k">Quota</span>
                  <span>{model.limits.dailyOrMonthlyQuota}</span>

                  <span className="limit-k">Rate Limit</span>
                  <span>{model.limits.rateLimit}</span>

                  <span className="limit-k">Max Resolution</span>
                  <span>{model.limits.maxResolution}</span>

                  <span className="limit-k">Prompt Limit</span>
                  <span>{model.limits.maxPromptLength.toLocaleString()} chars</span>

                  <span className="limit-k">Typical Speed</span>
                  <span>{model.limits.estimatedSpeed}</span>
                </div>

                <div style={{ marginTop: "auto", paddingTop: 4 }}>
                  <a
                    href={model.docsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="btn"
                    style={{ textDecoration: "none", fontSize: 12, padding: "6px 10px" }}
                  >
                    <span>Provider Portal</span>
                    <ExternalLink size={12} />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
