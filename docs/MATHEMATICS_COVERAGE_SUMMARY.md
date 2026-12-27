
# APEX TYRE LAB — Mathematical Coverage Summary

**Audit Date:** 2026-12-26  
**Scope Inspected:** Active 7-section frontend (`frontend/src/App.tsx`, `pages/*`, `utils/engineeringMath.ts`, `components/*`), backend services (`backend/app/services/`, `backend/app/data/`, `backend/app/main.py`), and preserved 10-module mathematical kernel (`backend/app/mathematics/core.py`).

---

## 1. Counting Methodology (Strict Evidence Rules)

Every one of the **59 reference syllabus topics** across **Modules 1–10** was evaluated using the full execution chain *(Frontend UI $\to$ API Endpoint $\to$ Backend Service $\to$ Tested Output)*:

1. **Fully Implemented (`30` topics):** Actively computed by verified mathematical code **and** interactively surfaced or directly powering charts, diagnostics, or controls inside the current **7-section website UI**.
2. **Partially Implemented (`29` topics):** Implemented with genuine mathematical algorithms and passing `pytest` tests in `backend/app/mathematics/core.py` (and/or executed inside ReportLab PDF generation in `backend/app/services/reporting.py`, or implicitly inside regression/PCA matrices), **but** lacking a dedicated interactive control/view inside the 7-section website UI after the standalone `/math` UI workbench was removed.
3. **Indirectly Used (`0` topics):** No syllabus topic is counted merely by theoretical analogy or NumPy import.
4. **Not Implemented (`0` topics):** Zero topics from the 10-module syllabus lack working executable code in the repository.

> **Module-Level Strictness Rule:** A module is counted as **Fully Implemented at module level** *only* when **every single syllabus topic** inside that module is **Fully Implemented** end-to-end across both backend computation and active website UI.

---

## 2. Ten-Module Coverage Summary Table

| Module | Total syllabus topics | Fully implemented | Partially implemented | Indirectly used | Not implemented | Module Status |
| :--- | ---: | ---: | ---: | ---: | ---: | :--- |
| **Module 1 — Foundations: Vectors** | 8 | 8 | 0 | 0 | 0 | **Fully Implemented** |
| **Module 2 — Vector Spaces, Basis & Dimension** | 7 | 1 | 6 | 0 | 0 | **Partially Implemented** |
| **Module 3 — Matrices, Determinants & Inverses** | 7 | 5 | 2 | 0 | 0 | **Partially Implemented** |
| **Module 4 — Linear Transformations & Rank-Nullity** | 6 | 3 | 3 | 0 | 0 | **Partially Implemented** |
| **Module 5 — Systems of Linear Equations** | 6 | 3 | 3 | 0 | 0 | **Partially Implemented** |
| **Module 6 — Eigenvalues & Eigenvectors** | 6 | 4 | 2 | 0 | 0 | **Partially Implemented** |
| **Module 7 — Theory of Equations I** | 4 | 0 | 4 | 0 | 0 | **Partially Implemented** |
| **Module 8 — Theory of Equations II** | 4 | 0 | 4 | 0 | 0 | **Partially Implemented** |
| **Module 9 — Reciprocal Equations** | 4 | 0 | 4 | 0 | 0 | **Partially Implemented** |
| **Module 10 — SVD & Applications** | 7 | 6 | 1 | 0 | 0 | **Partially Implemented** |
| **TOTAL (All 10 Modules)** | **59** | **30** | **29** | **0** | **0** | — |

---

## 3. Dual Coverage Measurements

### A. Topic-Level Coverage (`59` Syllabus Topics)
- **End-to-End Active Product Coverage (7-Page UI + Live Services):**
  - **Fully Implemented (Live UI + Backend):** **30 / 59 = 50.8%**
  - **Partially Implemented (Backend `/api/math/*` + PDF Report / Applied Matrix Core, No Dedicated Interactive UI):** **29 / 59 = 49.2%**
  - **Not Implemented Anywhere:** **0 / 59 = 0.0%**
- **Full Repository Mathematical Coverage (including `backend/app/mathematics/core.py` & `backend/tests/test_core.py`):**
  - **59 / 59 = 100.0%** of syllabus topics have real numerical implementations in Python/TypeScript, verified across `55` backend `pytest` unit/identity tests.

### B. Module-Level Coverage (`10` Syllabus Modules)
- **Fully Implemented Modules (100% of topics active end-to-end):** **1 / 10 (10.0%)** — *Module 1 (Vectors)*.
- **Partially Implemented Modules (active F1 subset + full tested backend module):** **6 / 10 (60.0%)** — *Modules 2, 3, 4, 5, 6, 10* (with Modules 3, 6, and 10 achieving $\ge 66.7\%$ live topic coverage).
- **Partially Implemented Modules (backend API + PDF Report snapshot only, intentionally excluded from interactive F1 tyre views):** **3 / 10 (30.0%)** — *Modules 7, 8, 9* (aside from quadratic polynomial fitting in Module 7).
- **Not Implemented Modules:** **0 / 10 (0.0%)**.

---

## 4. Applied Non-Syllabus Mathematics Coverage

Beyond the 10 linear algebra modules, APEX TYRE LAB implements **7 production F1 quantitative methods** directly in the 7 active pages:
1. **Robust MAD Outlier Detection** (`degradation.py`)
2. **Adjusted $R^2_{\text{adj}}$ & Finite-Sample Student-$t$ 95% Prediction Intervals** (`degradation.py`)
3. **Residual Diagnostics (`RMSE`, `MAE`, `Max |e|`, Mean Bias)** (`TyreDegradationLab.tsx`)
4. **Longitudinal Differentiation ($a_x = v\,\mathrm{d}v/\mathrm{d}s$) & Trapezoidal Lap Integration ($\int \mathrm{d}s / v$)** (`validation.py`, `engineeringMath.ts`)
5. **Centered Moving Average Signal Smoothing & Pearson Channel Correlations** (`engineeringMath.ts`, `TelemetryLab.tsx`)
6. **WGS-84 Equirectangular Projection & Physical Metric Curvature $\kappa(s)$** (`simulated.py`, `CircuitIntelligence.tsx`)
7. **Deterministic Strategy Cost Simulation, Sensitivity Sweep ($\pm 4\text{s}$), & 2D $k$-Means Driver Clustering** (`strategy.py`, `StrategySimulator.tsx`, `engineeringMath.ts`)

---

## 5. Honest Summary for Academic Defense

- **Where APEX TYRE LAB excels mathematically:** Modules **1, 3, 4, 5, 6, and 10** genuinely power live Formula 1 data analysis (SVD OLS tyre degradation, finite-sample Student-$t$ prediction intervals, partial-pivot Gaussian polynomial curve fitting, symmetric Eigen/SVD PCA equivalence, Covariance/Correlation heatmaps, metric curvature, and homogeneous 3×3 track transformations).
- **What is isolated on the backend (`/api/math/*` & PDF Section 6):** Modules **2 (basis/span/subspace explorer), 5 (LU/Jacobi), 7, 8, and 9** remain complete, tested algorithms in `backend/app/mathematics/core.py` (with `matrices`, `gauss-seidel`, `eigen`, `theory_of_equations_1`, `theory_of_equations_2`, `reciprocal`, and `svd` also executed automatically inside **Reports & Exports** PDF generation), rather than active widgets on the 7 motorsport dashboard routes.
