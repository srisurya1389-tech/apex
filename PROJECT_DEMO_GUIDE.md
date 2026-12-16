# PROJECT DEMO GUIDE — APEX TYRE LAB

This guide provides a structured 10–12 minute live demonstration script suitable for academic evaluation, engineering reviews, and linear algebra project presentations.

---

## 1. Pre-Demo Startup (2 Terminals in PowerShell)

### Terminal 1 — FastAPI Backend (`:8000`)
```powershell
cd APEX-TYRE-LAB\backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### Terminal 2 — React + Vite Frontend (`:5173`)
```powershell
cd APEX-TYRE-LAB\frontend
npm run dev
```

Open **http://localhost:5173/** in a desktop browser (`>= 1280px` width). Confirm the top bar shows `API CONNECTED` / active source status and no network errors in browser DevTools.

---

## 2. Recommended Demonstration Dataset

- **Primary Baseline (`Simulated` Mode):**
  - Source: `Simulated`
  - Season: `2024`
  - Race: `British Grand Prix` (Silverstone)
  - Session: `R` (Race)
  - Driver: `VER`
- **Live External Showcase (`FastF1 + OpenF1`):**
  - Switch Source to `FastF1` on **Telemetry Lab** to demonstrate live HTTPS retrieval of OpenF1 `Stint Pace & Pit Summary` (for 2024 British GP / session `9558`) alongside transparent simulated fallback notice (`fallback: true`) if F1 LiveTiming upstream telemetry returns HTTP 401 offline.

---

## 3. Step-by-Step Walkthrough Across the 8 Views

### Step 1: Command Center (`/command`) — *Overview & Provenance*
- **Highlight:** The four KPI cards (`Average Lap Time`, `Laps Used / Total`, `Stints`, `Data Source`), clean `Lap Time Progression` chart, and transparent distinction between real, fallback, and simulated modes.
- **Interaction:** Hover over lap points to show clean single-lap tooltip (`Lap`, `Time`, `Compound`, `Tyre Age`, `Stint`); change driver to `HAM` or filter `Compound` (`SOFT` / `MEDIUM` / `HARD`) to demonstrate synchronized global filter propagation. Also select an unused stint/compound combination to prove empty-filter states fail safely without throwing page errors.

### Step 2: Tyre Degradation Lab (`/degradation`) — *SVD Regression, Outliers & Student-$t$ Bands*
- **Highlight:** Model 1 ($T = T_0 + kL$) vs Model 2 ($T = b_0 + b_1 L + b_2 L^2 + b_3 F + b_4 W$), `R²` and `Adj. R²`, MAD outlier flags (`>3 MAD`), compound-specific 95% Student-$t$ prediction bands, and the dashed `+5` lap linear forecast extension (`compound_forecasts`).
- **Interaction:** Toggle **Exclude Outliers** ON/OFF and observe slope $k$, residuals, and $R^2_{\text{adj}}$ update immediately. Point out the condition-number ($\kappa(X)$) collinearity badge explaining why age $L$ and fuel proxy $F$ are correlated.

### Step 3: Telemetry Lab (`/telemetry`) — *Distance Normalization & OpenF1 Insights*
- **Highlight:** Distance-normalized speed, throttle, brake, RPM, and gear comparison (`VER` vs `HAM`), missing-channel honesty (never fabricating absent channels), and OpenF1 `Stint Pace & Pit Summary` (`MEDIUM`, `INTERMEDIATE`, `HARD` paces & total pit time).

### Step 4: Circuit Intelligence (`/circuits`) — *Metric Track Geometry vs Affine Transforms*
- **Highlight:** Real `bacinger/f1-circuits` Silverstone GeoJSON geometry, physical track length in metres (`m`), discrete curvature peak (`m^-1`), and interactive 2D affine matrix (`Scale`, `Rotation`, `Shear`, `Translation`) operating purely on the `[0, 1]` SVG visualization plane without corrupting physical telemetry measurements.

### Step 5: Strategy Simulator (`/strategy`) — *Form-Driven `SIMULATION` Projection*
- **Highlight:** Explicit `SIMULATION` disclaimer on every chart/card.
- **Interaction:** Compare a 1-Stop (`MEDIUM 22` + `HARD 30`) vs 2-Stop (`SOFT 12` + `MEDIUM 20` + `HARD 20`) strategy on a 52-lap Silverstone race with `21.5s` pit loss, pre-populated from fitted slopes (`deg_slopes`), and explain the cumulative time gap narrative.

### Step 6: Performance Intelligence (`/performance`) — *Covariance, Correlation & PCA*
- **Highlight:** Multi-driver comparison, $p\times p$ sample covariance matrix, Pearson correlation heatmap, and dual Eigen (`eigh(R)`) + SVD (`Z = U\Sigma V^\top`) PCA variance chart showing $\lambda_k = \sigma_k^2 / N$.
- **Interaction:** Uncheck/check performance metrics to dynamically recompute PCA components and plain-English loading explanations.

### Step 7: Mathematics Engine (`/math`) — *10 Syllabus Modules Live*
Demonstrate **3 contrasting modules live** (and show all 10 tabs/cards exist):
1. **Module 5 (`Linear Systems`):** Solve $A = [[4, 1], [1, 3]]$, $b = [9, 7]$ via Gaussian / LU (`x ≈ [1.818, 1.727]`, `||Ax-b||_2 = 0`), then enter singular `[[1,2],[2,4]]` to demonstrate pivot detection & clean error handling.
2. **Module 6 (`Eigenvalues & Eigenvectors`):** Show characteristic polynomial, eigenvalues/vectors, trace/determinant sum/product invariants, and zero eigenvector residual $\|AV - V\Lambda\|_F$.
3. **Module 8 (`Theory of Equations II`) or Module 10 (`SVD`):** Run Sturm root isolation on $x^4 - 5x^2 + 4$ over `[-3, 3]` (`4` real roots `[-2, -1, 1, 2]`), or rank-$k$ SVD compression showing Frobenius error & retained energy fraction.

### Step 8: Reports & Exports (`/reports`) — *Reproducible Engineering Artifacts*
- **Interaction:** Select sections (Stint Table, Degradation Models, Strategy Simulation, Mathematics Verification), click **Generate PDF Report**, and open the downloaded ReportLab `.pdf` showing embedded charts, coefficients, data-source provenance tags, and model assumptions. Also trigger **CSV Export** for spreadsheet verification.

---

## 4. Explaining Project Limitations Honestly During Q&A

Be ready to address these technical points clearly:
1. **Why simulated fallback engages for `FastF1`:** Live Formula 1 timing feeds reject unauthenticated upstream pulls (`HTTP 401` / `DataNotLoadedError`) when local `.fastf1-cache` lacks a pre-cached session, so the system preserves uptime with clearly badged simulated fallback rather than failing silently or faking provenance.
2. **Deterministic Strategy Model:** The simulator projects stint totals algebraically from fitted/assumed linear slopes and fuel gain (`0.035 s/lap`), without stochastic safety-car Monte Carlo rolls or dirty-air overtaking models.
3. **Theory of Equations Isolation:** Syllabus Modules 7–9 (polynomial root transformations, Sturm/bounds, reciprocal equations) are deliberately implemented as self-contained numerical modules rather than artificially forced into linear tyre degradation models.
4. **In-Stint Collinearity:** Filtering to one stint makes remaining fuel $F$ and tyre age $L$ linearly dependent ($L + F = \text{const}$), which thin-SVD resolves cleanly while alerting the engineer via condition number $\kappa(X)$.
