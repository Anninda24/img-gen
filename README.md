# ModelCompare — Multi-Model AI Image Comparison Studio

A simple Next.js + TypeScript web app to generate AI images from a single prompt across multiple models simultaneously, compare outputs side-by-side or with a split-screen slider, and track model limits and quotas.

## Features

- **Multi-Model Parallel Generation**: Select any combination of models and generate from one prompt (`Ctrl/Cmd + Enter`).
- **Comparison Views**:
  - **Side-by-Side Grid** with lightbox preview and one-click download
  - **Split Slider Compare** to drag-compare any two model outputs pixel-by-pixel
- **Supported Models**:
  - **Pollinations (Flux & Turbo)** — Free, no API key required
  - **Hugging Face (FLUX.1-schnell)** — Free-tier Inference Providers token (`HF_API_KEY`)
  - **Gemini Image** (`GEMINI_API_KEY`)
  - **Leonardo AI** (`LEONARDO_API_KEY`)
  - **Seedance (Dreamina / BytePlus)** (`SEEDANCE_API_KEY`)
  - **Canva (CRAFT-1)** (`CANVA_ACCESS_TOKEN`)
  - Models without a configured API key automatically run in **Demo Mode** so the UI works out of the box.
- **Model Limits & Quotas Modal**: Displays free-tier availability, rate limits, max resolutions, prompt character limits, and daily session usage counters.
- **Theme Support**: Defaults to **System** mode (`prefers-color-scheme`) with a header toggle for **System**, **Light**, and **Dark**.

## Getting Started

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Optional Environment Variables

Copy `.env.example` to `.env.local` or enter keys directly in the **API Keys** modal in the UI:

```bash
HF_API_KEY=
GEMINI_API_KEY=
LEONARDO_API_KEY=
SEEDANCE_API_KEY=
CANVA_ACCESS_TOKEN=
```
