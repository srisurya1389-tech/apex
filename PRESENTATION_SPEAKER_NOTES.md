# PRESENTATION SPEAKER NOTES — APEX TYRE LAB

Slide-by-slide speaker script aligned strictly with `APEX_TYRE_LAB_MATHEMATICS_PROJECT.pptx` (19 slides, ~12–15 minutes total).

---

### Slide 1 — Title: APEX TYRE LAB
- **Key Points:** Introduce **APEX TYRE LAB**, an engineering analytics platform combining motorsport telemetry with applied linear algebra and numerical methods. Point out the right-hand capture of the running Command Center (`http://localhost:5173/command`), highlighting our core rule: every dataset is explicitly tagged (`fastf1`, live `openf1`, `simulated`, or `SIMULATION`).
- **Transition:** Let's examine the physical problem we are modeling—Formula 1 tyre degradation.

### Slide 2 — Introduction to Formula 1 Tyre Degradation
- **Key Points:** Explain thermal and abrasive tread wear, graining/blistering ("the cliff"), and the trade-off between Soft (`-0.60 s/lap`, `+0.120 s/lap` deg), Medium (`0.00 s/lap`, `+0.070 s/lap`), and Hard (`+0.50 s/lap`, `+0.045 s/lap`) compounds. Define tyre age $L$ (laps since fitting) vs observed lap time $T(L)$.

### Slide 3 — Problem Statement
- **Key Points:** Raw race lap times cannot be read at face value: positive tyre degradation blends with `-0.035 s/lap` fuel-burn mass reduction, track rubbering-in, pit-lane stops, and safety-car spikes. Linearizing multivariate features $[1, L, L^2, F, W]$ introduces severe multicollinearity, while classroom linear algebra is rarely tied to live engineering pipelines.

### Slide 4 — Project Objectives
- **Key Points:** Summarize the four engineering pillars: (1) multi-source data provenance & validation, (2) thin-SVD regression & Student-$t$ forecasting + PCA, (3) interactive 10-module linear algebra workbench, and (4) reproducible ReportLab PDF & CSV exports backed by SQLite / Supabase PostgreSQL 17.

### Slide 5 — Why Mathematics Is Essential in F1
- **Key Points:** Walk across the table linking formulas to F1 reality: vector projections decompose speed along racing lines; SVD OLS fits clean stint slopes; finite-sample Student-$t$ intervals protect short-stint forecasts; spectral PCA summarizes driver metrics; equirectangular curvature locates high-load corners; harmonic mean measures true lap-average velocity.

### Slide 6 — Existing System vs Proposed Solution
- **Key Points:** Contrast fragile spreadsheets (`(XᵀX)⁻¹` condition-number squaring, hardcoded `±1.96σ` intervals, static track SVGs, mixed simulated/real data) with APEX TYRE LAB's MAD anomaly filter, thin-SVD OLS, exact Student-$t$ PIs, live `bacinger/f1-circuits` geometry, and audited data badges.

### Slide 7 — Project Architecture & Technology Stack
- **Key Points:** Trace the architecture bottom-to-top: SQLAlchemy ORM (`apex_lab.db` SQLite fallback or Supabase PostgreSQL 17 RLS schema `apex_tyre_lab`) → FastAPI REST layer (`app/main.py`) with `fastf1_source`, `openf1_source`, `validation.py`, `core.py` → React 18 + TypeScript + Recharts SPA (`MainLayout` global TopBar filters).

### Slide 8 — Mathematical Foundations — 10 Syllabus Modules
- **Key Points:** Emphasize academic honesty: Modules **1, 3, 4, 5, 6, 9, 10** both run interactively *and* directly power F1 geometry, OLS, harmonic lap speed, or PCA analytics; Modules **2, 7, and 8** are built honestly as standalone interactive syllabus solvers (not artificially forced into empirical tyre fits).

### Slide 9 — Scalars, Vectors & Vector Spaces (Modules 1 & 2)
- **Key Points:** Walk through `vectors()` on $a=[300,20,0]\text{ km/h}$ vs target corner line $b=[285,-15,0]$ ($\|a\|=300.67$, $a\cdot b=85{,}200$, $\theta=6.83^\circ$, projection $[298.12,-15.69,0]$) and `vector_spaces()` on three dependent $\mathbb{R}^3$ vectors ($\text{rank}=2$, $\text{nullity}=1$, target span residual `0.0`), referencing the vector-projection plot.

### Slide 10 — Matrices, Determinants & Linear Transformations (Modules 3 & 4 + Circuit Geometry)
- **Key Points:** Explain `linear_transformations()` (`null_space`, QR image basis, `solve(P, A@P)` instead of explicit `inv(P)`). Then highlight the critical Phase 2/3 distinction in `simulated.py` & `CircuitIntelligence.tsx`: physical track arc length (`5,877.8 m`) and discrete curvature peak (`0.02267 m⁻¹` on Silverstone `gb-1948`) are computed in equirectangular metres ($R_\oplus = 6{,}371{,}000\text{ m}$) *before* SVG `[0, 1]` normalization and UI affine transforms.

### Slide 11 — Linear Systems & Their Applications (Module 5)
- **Key Points:** Compare direct (`gauss`, Gauss-Jordan RREF, `PA=LU`) and iterative (`Jacobi`, `Gauss-Seidel`) solvers. Show why replacing determinant cutoffs with `matrix_rank(A) < n` correctly solves well-conditioned scaled matrices like $0.001 I_4$ ($\det = 10^{-12}, \kappa=1$) while still catching singular matrices (`[[1,2],[2,4]]` → clean HTTP `422`).

### Slide 12 — Eigenvalues, Eigenvectors & PCA (Module 6)
- **Key Points:** Explain `compute_driver_pca()`: sample covariance $\Sigma$, standardized correlation matrix $R = \frac{1}{N}Z^\top Z$ (preventing `0/0` warnings on constant columns like `stint_count`), spectral decomposition `eigh(R)`, and SVD equivalence $\lambda_k = \sigma_k^2/N$ (`eigen_svd_max_diff = 0.0`). On the 8-driver grid, PC1 (`80.0%`) + PC2 (`19.0%`) capture `99.0%` of variance, driven by `r(Pace Std, Slope k) = +0.946`.

### Slide 13 — Theory of Equations I, II & Reciprocal Equations (Modules 7, 8 & 9)
- **Key Points:** Show Module 7 Vieta symmetric sums on $(x-1)(x-2)(x-3)$, Module 8 Sturm root counting on $x^4-5x^2+4$ over $[-3,3]$ (`4` roots `[-2,-1,1,2]`) plus corrected distinct bounds (`Cauchy=6.0, Lagrange=9.0, Fujiwara=4.47`), and Module 9 Type I palindromic substitution $y = x+1/x$ alongside real F1 harmonic mean velocity (`231.104 km/h` over 3 Silverstone laps). Reiterate clearly that Modules 7–8 are standalone syllabus modules.

### Slide 14 — Singular Value Decomposition (Module 10)
- **Key Points:** Explain $A = U\Sigma V^\top$ geometrically (unit circle mapped onto orthogonal semi-axes $\sigma_i u_i$) and via Eckart-Young rank-1 truncation ($80\%$ energy retained, $\|A-A_1\|_F = 2.0$ for $[[3,1],[1,3],[0,0]]$). Connect directly to why `degradation.py` avoids normal equations $(X^\top X)^{-1}$ so condition numbers don't square from $\kappa \approx 5.3\times 10^4$ to $2.8\times 10^9$.

### Slide 15 — OLS Regression & +5 Lap Degradation Forecasting
- **Key Points:** Walk through VER Silverstone clean laps (`48/52` after `3 MAD` outlier exclusion): `MEDIUM` degrades faster (`k = +0.0429 s/lap`, `R² = 0.895`) than `HARD` (`k = +0.0099 s/lap`, `R² = 0.379`). Multivariate OLS ($p=5$) reaches `R² = 0.791`, `R²_adj = 0.771`, triggers a collinearity diagnostic (`κ = 53,325.8`), and computes widening `+5` lap Student-$t$ 95% prediction bands via leverage $x_{\text{new}}^\top(X^\top X)^+x_{\text{new}}$.

### Slide 16 — Practical F1 Results & Live Dashboard Evidence (Views 1–4)
- **Key Points:** Show genuine screenshots of Command Center, Tyre Degradation Lab, Telemetry Lab, and Circuit Intelligence. Contrast clearly: right-side KPIs/curves reflect offline `simulated` baseline, while Telemetry Lab's **OpenF1 integration** (`session_key = 9558`, 2024 British GP) pulled live HTTPS race stints: `MEDIUM 93.664s`, `INTERMEDIATE 101.295s`, `HARD 89.387s`.

### Slide 17 — Dashboard Evidence (Views 5–8) & Reports
- **Key Points:** Present Strategy Simulator (`Strategy A 1-Stop` winning by `3.41s` at `21.5s` pit loss — explicitly labeled `SIMULATION`), Performance Intelligence PCA, Mathematics Engine form inputs, and Reports & Exports (`13,682`-byte ReportLab PDF + `4,779`-byte CSV + SQLite archive).

### Slide 18 — Testing, Honest Limitations & Future Scope
- **Key Points:** Present verified QA metrics (`49/49` pytest passing, clean `tsc + vite` build, HTTP `200`/`422` live endpoint suite) alongside honest limitations: FastF1 HTTP 401 offline fallback, in-stint $L+F=\text{const}$ collinearity, deterministic strategy assumptions, Sturm custom-endpoint repeated-root caveat, and manual browser check fallback because Chrome DevTools `DevToolsActivePort` was unavailable (Edge headless captured the 8 screenshots). Outline 4 concrete future upgrades.

### Slide 19 — Conclusion & Academic References
- **Key Points:** Close by summarizing the core contribution—defensible applied numerical computing coupled with strict F1 data provenance—and point evaluators to the textbook, F1 data, and scientific software bibliography.
