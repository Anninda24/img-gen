"use client";

import { useState } from "react";
import { KeyRound, X } from "lucide-react";
import { MODELS } from "@/lib/models";
import type { ApiKeysMap, ModelId } from "@/lib/types";

interface ApiKeysModalProps {
  open: boolean;
  onClose: () => void;
  apiKeys: ApiKeysMap;
  serverConfigured: Record<ModelId, boolean>;
  onSave: (next: ApiKeysMap) => void;
}

export function ApiKeysModal({
  open,
  onClose,
  apiKeys,
  serverConfigured,
  onSave,
}: ApiKeysModalProps) {
  const [draft, setDraft] = useState<ApiKeysMap>(apiKeys);

  if (!open) return null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onSave(draft);
    onClose();
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel"
        style={{ maxWidth: 560 }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Configure API Keys"
      >
        <div className="modal-header">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <KeyRound size={18} />
            <div>
              <h2>API Keys (Optional)</h2>
              <p className="brand-sub">
                Models without a key run in Demo Mode. Keys are saved locally in your browser.
              </p>
            </div>
          </div>
          <button type="button" className="btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {MODELS.filter((m) => m.requiresKey).map((model) => (
            <label key={model.id} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13 }}>
                <span style={{ fontWeight: 600 }}>
                  {model.name} <span style={{ color: "var(--text-muted)", fontWeight: 400 }}>({model.keyLabel})</span>
                </span>
                {serverConfigured[model.id] && (
                  <span className="badge badge-live">Set in .env</span>
                )}
              </div>
              <input
                type="password"
                className="select-input"
                placeholder={
                  serverConfigured[model.id]
                    ? "Configured on server (override here if needed)"
                    : model.keyPlaceholder
                }
                value={draft[model.id] ?? ""}
                onChange={(e) => setDraft((prev) => ({ ...prev, [model.id]: e.target.value }))}
              />
            </label>
          ))}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 6 }}>
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Save Keys
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
