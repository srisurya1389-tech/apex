# APEX TYRE LAB — Implementation Changelog

## Checkpoint `fdb6410` — Remove Standalone Mathematics Engine & Integrate into 7 Sections
- **Removed Navigation & Standalone UI Pages:**
  - Deleted `MathematicsEngine` (`/math`) from `Sidebar.tsx`, `App.tsx`, `pages/index.ts`, `pages/types.ts`, and `NavPageId` (`types/index.ts`).
  - Removed 6 obsolete frontend-only files (`MathematicsEngine.tsx`, `AppliedMathExplorer.tsx`, `Modules1to5.tsx`, `Modules6to10.tsx`, `MathShared.tsx`, `types/math.ts`) after confirming zero external dependencies.
  - Updated `AIPitWallAdvisor.tsx` fit/SVD action shortcut to `/degradation`.
- **Shared Numerical & Insight Components Added:**
  - Created `frontend/src/components/ui/EngineeringInsights.tsx` (reusable engineering-first insight grid with collapsible `Technical Basis & Assumptions`).
  - Created `frontend/src/utils/engineeringMath.ts` (`pearsonCorrelation`, `rollingMovingAverage`, centered $3\times 3$ Gaussian elimination `fitQuadraticPolynomial`, `computeTelemetrySignalAnalytics`, `clusterDriversInPcaSpace`).
- **Integrated into All 7 Sections:**
  - `CommandCenter.tsx`: Pace consistency score (`CV%`), outlier/wear alerts, weighted pace summary, `EngineeringInsights`.
  - `TyreDegradationLab.tsx`: Toggleable quadratic **Polynomial $L^2$ Curve Fit** overlay, `RMSE/MAE/Max|e|/Mean` residual diagnostics, `EngineeringInsights`.
  - `TelemetryLab.tsx`: Moving-average filter (`Raw`, `5-pt MA`, `9-pt MA`), spatial acceleration derivative $a_x = v\,\mathrm{d}v/\mathrm{d}s$, trapezoidal integration $\int \mathrm{d}s/v$, channel Pearson correlations, sector comparison table, `EngineeringInsights`.
  - `CircuitIntelligence.tsx`: Sector distance & speed breakdown, `EngineeringInsights` (with hooks properly placed before loading guards).
  - `StrategySimulator.tsx`: Pit-loss crossover threshold + deterministic **Pit-Loss Sensitivity Sweep** ($\Delta\text{Pit} \in [-4\text{s}, +4\text{s}]$) + `EngineeringInsights`.
  - `PerformanceIntelligence.tsx`: Explicit Z-score normalization table + deterministic 2D $k$-Means driver clustering + `EngineeringInsights`.
  - `ReportsExports.tsx`: Pre-export regression comparison table + durability recommendation + `Numerical Validation & Solver Diagnostics` label (`id: 'math'` API key preserved) + `EngineeringInsights`.

---

## Phase 2–4 — Tiered Glassmorphic Design System & Button/Layout Standardization
- **`frontend/src/styles.css`**:
  - Added root design tokens (`--radius-sm/md/lg`, `--shadow-glass`, `--shadow-elevated`, `--dur-fast/base`, `--btn-h-sm/md/lg`, `--input-h`, `--z-*`).
  - Implemented 3 glass material tiers (`.glass-standard`, `.glass-strong`, `.glass-clear`) plus `@supports not (backdrop-filter)` and `@media (prefers-reduced-transparency: reduce)` solid dark fallbacks.
  - Enforced flex alignment, nowrap, disabled/focus-visible states, and standardized `28px`/`34px`/`38px` sizing across `.pitwall-btn-primary`, `.pitwall-btn-secondary`, `.pitwall-btn-ghost`, `.pitwall-btn-danger`, `.pitwall-btn-icon`, `.pitwall-btn-sm`, `.pitwall-btn-md`, `.pitwall-btn-lg`, and `.pitwall-input`.
- **`frontend/src/components/ui/Button.tsx` & `ui/index.ts`**: Added reusable typed `<Button variant size active iconOnly />` component.
- **`frontend/src/components/ui/chartTheme.ts` & `KpiCard.tsx`**: Applied `glass-clear` tooltip styling and `glass-strong` KPI card surfaces.
- **`Sidebar.tsx`, `TopBar.tsx`, `RaceFilterBar.tsx`, `CommandCenterHeader.tsx`**: Applied `glass-strong` bars, `glass-standard` `42–44px` filter pills with uniform `min-h-[24px]` `<select>` elements, standardized toggle/refresh controls, and single-row desktop fit at `1440px`.
- **`CircuitMapSvg.tsx`, `ReplayPanel.tsx`, `ReplayVideoPlayer.tsx`, `RaceLibraryList.tsx`, `TelemetryCarVisualizer.tsx`, `TyreDegradationChart.tsx`, `DriverComparisonChart.tsx`, `AIPitWallAdvisor.tsx`, `EngineeringInsights.tsx`**, and all **7 page views**: Eliminated every inconsistent `<26px` button (`14px–25px` -> standardized `28px`/`34px` controls) and applied uniform glass tiers.

---

## Phase 5, 6 & 9 — Repository, Syllabus & QA Documentation
- Added [docs/GITHUB_REPOSITORY_AUDIT.md](./GITHUB_REPOSITORY_AUDIT.md)
- Added [docs/MATHEMATICS_SYLLABUS_AUDIT.md](./MATHEMATICS_SYLLABUS_AUDIT.md)
- Added [docs/UI_UX_AUDIT.md](./UI_UX_AUDIT.md)
- Added [docs/IMPLEMENTATION_CHANGELOG.md](./IMPLEMENTATION_CHANGELOG.md)
- Added [docs/TESTING_REPORT.md](./TESTING_REPORT.md)
