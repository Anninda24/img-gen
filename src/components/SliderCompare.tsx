"use client";

import { useState } from "react";
import { MODEL_MAP } from "@/lib/models";
import type { AspectRatio, GeneratedResult, ModelId } from "@/lib/types";

interface SliderCompareProps {
  results: GeneratedResult[];
  aspectRatio: AspectRatio;
}

export function SliderCompare({ results, aspectRatio }: SliderCompareProps) {
  const ready = results.filter((r) => r.status === "done" && r.imageUrl);
  const [leftId, setLeftId] = useState<ModelId>(ready[0]?.modelId ?? "gemini");
  const [rightId, setRightId] = useState<ModelId>(ready[1]?.modelId ?? ready[0]?.modelId ?? "leonardo");
  const [pos, setPos] = useState(50);

  if (ready.length < 2) {
    return (
      <div className="empty-state">
        Generate at least 2 images to use the split-screen slider comparison.
      </div>
    );
  }

  const leftResult = ready.find((r) => r.modelId === leftId) ?? ready[0];
  const rightResult = ready.find((r) => r.modelId === rightId) ?? ready[1];

  const cssAspect = aspectRatio.replace(":", " / ");

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.buttons !== 1 && e.pointerType === "mouse") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    setPos(pct);
  }

  return (
    <div className="slider-wrap">
      <div className="slider-controls">
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
          <span style={{ color: "var(--text-muted)" }}>Left:</span>
          <select
            className="select-input"
            value={leftResult.modelId}
            onChange={(e) => setLeftId(e.target.value as ModelId)}
          >
            {ready.map((r) => (
              <option key={r.modelId} value={r.modelId}>
                {MODEL_MAP[r.modelId].name}
              </option>
            ))}
          </select>
        </label>

        <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
          Drag or click anywhere on the image to compare
        </span>

        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
          <span style={{ color: "var(--text-muted)" }}>Right:</span>
          <select
            className="select-input"
            value={rightResult.modelId}
            onChange={(e) => setRightId(e.target.value as ModelId)}
          >
            {ready.map((r) => (
              <option key={r.modelId} value={r.modelId}>
                {MODEL_MAP[r.modelId].name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div
        className="slider-stage"
        style={{ aspectRatio: cssAspect }}
        onPointerDown={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          setPos(Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)));
        }}
        onPointerMove={handlePointerMove}
      >
        <img src={rightResult.imageUrl} alt={MODEL_MAP[rightResult.modelId].name} />
        <img
          src={leftResult.imageUrl}
          alt={MODEL_MAP[leftResult.modelId].name}
          style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
        />
        <span className="slider-label" style={{ left: 12 }}>
          {MODEL_MAP[leftResult.modelId].shortName}
        </span>
        <span className="slider-label" style={{ right: 12 }}>
          {MODEL_MAP[rightResult.modelId].shortName}
        </span>
        <div className="slider-divider" style={{ left: `${pos}%` }} />
        <div className="slider-handle" style={{ left: `${pos}%` }}>
          ↔
        </div>
      </div>
    </div>
  );
}
