"use client";

import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import type { ThemeMode } from "@/lib/types";

function applyTheme(mode: ThemeMode) {
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const resolved = mode === "system" ? (prefersDark ? "dark" : "light") : mode;
  document.documentElement.setAttribute("data-theme", resolved);
}

export function ThemeToggle() {
  const [mode, setMode] = useState<ThemeMode>("system");

  useEffect(() => {
    const saved = (localStorage.getItem("theme-mode") as ThemeMode | null) || "system";
    setMode(saved);
    applyTheme(saved);

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      const current = (localStorage.getItem("theme-mode") as ThemeMode | null) || "system";
      if (current === "system") {
        applyTheme("system");
      }
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  function selectMode(next: ThemeMode) {
    setMode(next);
    localStorage.setItem("theme-mode", next);
    applyTheme(next);
  }

  return (
    <div className="theme-segment" role="group" aria-label="Theme mode">
      <button
        type="button"
        className={`theme-segment-btn ${mode === "system" ? "active" : ""}`}
        onClick={() => selectMode("system")}
        title="Follow system theme"
      >
        <Monitor size={14} />
        <span>System</span>
      </button>
      <button
        type="button"
        className={`theme-segment-btn ${mode === "light" ? "active" : ""}`}
        onClick={() => selectMode("light")}
        title="Light mode"
      >
        <Sun size={14} />
        <span>Light</span>
      </button>
      <button
        type="button"
        className={`theme-segment-btn ${mode === "dark" ? "active" : ""}`}
        onClick={() => selectMode("dark")}
        title="Dark mode"
      >
        <Moon size={14} />
        <span>Dark</span>
      </button>
    </div>
  );
}
