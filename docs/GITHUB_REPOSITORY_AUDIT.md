# APEX TYRE LAB — GitHub Repository Research & Integration Audit

This document evaluates five open-source GitHub repositories across **Formula 1 data/geometry** and **Glassmorphism UI design systems** for compatibility, licensing, maintenance, and architectural fit with **APEX TYRE LAB** (`React 18.3.1`, `TypeScript 5.6.3`, `Vite 6.0.3`, `Tailwind CSS 3.4.19`, `FastAPI 0.115.6`).

---

## 1. Repository Evaluation Summary Table

| Repository | Purpose | Useful Features | Compatibility | Decision |
| :--- | :--- | :--- | :--- | :--- |
| **[theOehrly/Fast-F1](https://github.com/theOehrly/Fast-F1)** (`5,677 ★`, `MIT`, active Nov 2026) | Python toolkit for historical F1 timing, laps, tyre compounds, stints, weather, and high-frequency car telemetry. | Disk HTTP/pickle caching (`fastf1.Cache.enable_cache`), lap accuracy/pit filters (`pick_accurate`, `pick_wo_box`), telemetry distance channels, DRS & brake channels. | **High** — Python 3.11+ / Pandas 2.2.3 / NumPy 2.1.3 / FastAPI (`fastf1==3.4.4` pinned). | **Already Integrated & Retained** (`backend/app/data/fastf1_source.py`); offline HTTP 401/network errors fall back safely to simulated data. |
| **[br-g/openf1](https://github.com/br-g/openf1)** (`1,954 ★`, `CC BY-NC-SA 4.0`, active Dec 2026) | Open-source REST/real-time F1 timing, pit stop, weather, stint, and race-control API. | `/v1/sessions`, `/v1/drivers`, `/v1/stints`, `/v1/pit`, `/v1/laps`, `/v1/weather`, `/v1/race_control` endpoints supplementing FastF1 session summaries. | **High** — Standard HTTPS JSON consumed via `httpx==0.28.1`; non-commercial `CC BY-NC-SA 4.0` license fits academic use. | **Already Integrated & Retained** (`backend/app/data/openf1_source.py`) alongside FastF1 without duplicating the primary lap pipeline. |
| **[bacinger/f1-circuits](https://github.com/bacinger/f1-circuits)** (`416 ★`, `MIT`, active Nov 2026) | Curated collection of official Formula 1 circuit track layouts in GeoJSON format. | Accurate WGS-84 track centerlines (`gb-1948.geojson`, `mc-1929.geojson`, `it-1922.geojson`, etc., 18 tracks bundled locally). | **High** — Static GeoJSON files read directly in Python without runtime overhead (`MIT` compatible). | **Already Integrated & Retained** (`backend/app/data/f1_circuits/`, projected cleanly in `simulated.py` / `circuits.py`). |
| **[alderac/react-glasskit](https://github.com/alderac/react-glasskit)** (`1 ★`, `MIT`, May 2026) | Lightweight React glass material primitives built with CSS Modules, dark mode, and `@supports` fallbacks. | Tiered glass token architecture (`tokens.css` / `glass.module.css`), reduced-transparency & unsupported-browser fallbacks, dark surface contrast rules. | **Moderate** — `react >=18.0.0`, MIT, CSS Modules; low community adoption (`1 ★`, `v1.0.3`, built with React 19 devDeps & Vite 8). | **Pattern Adopted Without Dependency Install** — Replicated its CSS variable + 3-tier glass (`standard`, `strong`, `clear`) + `@supports` / `prefers-reduced-transparency` fallback architecture directly in `frontend/src/styles.css`. |
| **[bilalgursen/liquid-glass](https://github.com/bilalgursen/liquid-glass)** (`8,127 ★`, `MIT`, active Dec 2026) | WebGL2 refracting glass lens UI controls (buttons, switches, sliders) with spring physics. | Physically inspired refraction, frost, rim highlights, and `reduced-motion` fallback patterns. | **Low (Incompatible Stack)** — Requires **React 19**, **Tailwind CSS v4**, `@ui-sdk/core`, and extra WebGL2 contexts over existing Three.js + Recharts canvases. | **Rejected for Direct Import** — Preserved React 18.3.1 + Tailwind 3.4.19; avoided GPU WebGL context pressure over `Replay3DCanvas` & `TelemetryCarCanvas` while adopting restrained CSS rim highlights. |

---

## 2. Licensing & Dependency Hygiene Verification

- **No New Heavy Frontend Packages Installed:** `frontend/package.json` preserves exact pinned versions (`react ^18.3.1`, `vite ^6.0.3`, `tailwindcss ^3.4.19`, `three ^0.169.0`, `recharts 2.15.0`, `framer-motion ^11.18.2`, `lucide-react ^1.85.0`).
- **Attribution Preserved:** FastF1 (`MIT`), OpenF1 (`CC BY-NC-SA 4.0` — strictly for non-commercial academic/engineering evaluation), and `bacinger/f1-circuits` (`MIT`) remain explicitly documented in [README.md](../README.md) and [FINAL_PROJECT_DOCUMENTATION.md](../FINAL_PROJECT_DOCUMENTATION.md).
- **No Pipeline Duplication:** OpenF1 (`openf1_source.py`) enriches pit/stint/weather/race-control telemetry in `TelemetryLab`, while FastF1 (`fastf1_source.py`) remains the canonical historical lap/telemetry source with SQLAlchemy + `.fastf1-cache` persistence.
