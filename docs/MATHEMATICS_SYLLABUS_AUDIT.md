# APEX TYRE LAB — Complete 10-Module Mathematics Syllabus Audit

**Audit Methodology:** Every entry below was verified directly by inspecting Python backend files (`backend/app/mathematics/core.py`, `backend/app/services/`, `backend/app/data/`) and TypeScript frontend utilities (`frontend/src/utils/engineeringMath.ts`, `frontend/src/pages/`). No topic is marked implemented solely because a third-party library provides linear algebra primitives.

> **Important Context:** The standalone **Mathematics Engine** (`/math`) UI page was intentionally removed so APEX TYRE LAB operates purely as a 7-section Formula 1 engineering platform. However, per architectural preservation rules, `backend/app/mathematics/core.py` and `/api/math/*` endpoints remain completely preserved and tested in `backend/tests/test_core.py`, while applied topics power live dashboard views.

---

## 1. Ten-Module Syllabus Mapping Table

| Module | Syllabus Topic | Actual Implementation | Exact File / Function | Active Project Section / Endpoint | Status |
| :-: | :--- | :--- | :--- | :--- | :--- |
| **1** | **Foundations of Linear Algebra: Vectors** | Vector norms $\|a\|_2$, scalar scaling $sa$, $a \pm b$, dot product, angle $\theta$, orthogonal projection, 3D cross product $a \times b$; 2D Euclidean metric vectors $(x_m, y_m)$ & distance steps $\Delta s$. | `backend/app/mathematics/core.py`: `vectors()` (L76–132); `backend/app/data/simulated.py`: `_generate_circuit_layout()` (L235–309); `frontend/src/utils/engineeringMath.ts`: `computeTelemetrySignalAnalytics()` | **Circuit Intelligence** & **Telemetry Lab** (plus `POST /api/math/vectors`) | **FULLY IMPLEMENTED** |
| **2** | **Vector Spaces, Basis and Dimension** | Linear independence testing, orthonormal basis extraction via pivoted QR decomposition (`scipy.linalg.qr(..., pivoting=True)`), rank-nullity check, and span test $\|Vc - w\|_2$. | `backend/app/mathematics/core.py`: `vector_spaces()` (L138–215); OLS design-matrix rank verification inside `backend/app/services/degradation.py`: `_ols_with_se()` (L45–100) | Backend OLS rank guard in **Tyre Degradation Lab**; standalone solver preserved at `POST /api/math/vector-spaces` (removed from UI nav) | **PARTIALLY IMPLEMENTED** *(in active 7-page UI)* / **FULLY IMPLEMENTED** *(in backend)* |
| **3** | **Matrices, Determinants and Inverses** | Matrix determinant `det(A)`, rank, nullity, trace, symmetry check, $A^{-1}$ (`|det| > 1e-12`), $A+B$, $AB$; $3\times 3$ affine transformation matrices, Sample Covariance $\Sigma$, Pearson Correlation $R$, and Vandermonde/OLS design matrices. | `backend/app/mathematics/core.py`: `matrices()` (L221–278); `backend/app/services/intelligence.py`: `compute_driver_pca()` (L37–302); `frontend/src/pages/CircuitIntelligence.tsx`: `multiplyMatrix()` (L31–68) | **Performance Intelligence**, **Circuit Intelligence**, **Tyre Degradation Lab** (plus `POST /api/math/matrices`) | **FULLY IMPLEMENTED** |
| **4** | **Linear Transformations and Rank-Nullity** | Kernel $\ker(T)$ via `scipy.linalg.null_space`, image basis $\operatorname{im}(T)$ via QR, Rank-Nullity theorem ($\dim\ker + \operatorname{rank} = n$), $T(v)=Av$, composition, change of basis $P^{-1}AP$; centered 2D homogeneous SVG track transforms $T \cdot R(\theta) \cdot S \cdot T^{-1}$. | `backend/app/mathematics/core.py`: `linear_transformations()` (L284–378); `frontend/src/pages/CircuitIntelligence.tsx`: `translateMatrix`, `scaleMatrix`, `rotateMatrix`, `applyTransform` (L43–72) | **Circuit Intelligence** interactive map orientation controls (plus `POST /api/math/linear-transformations`) | **FULLY IMPLEMENTED** |
| **5** | **Systems of Linear Equations (LU, Jacobi, Gauss-Seidel)** | Partial-pivot Gaussian elimination, Gauss-Jordan RREF, `PA = LU` factorization (`lu()`), iterative Jacobi & Gauss-Seidel (`iterative()`), plus centered $3\times 3$ normal equations solved via partial-pivot Gaussian elimination for quadratic tyre curves. | `backend/app/mathematics/core.py`: `gauss()` (L384), `lu()` (L438), `iterative()` (L476), `linear_systems()` (L528–538); `frontend/src/utils/engineeringMath.ts`: `fitQuadraticPolynomial()` | Gaussian elimination runs live in **Tyre Degradation Lab** (`Poly L² Fit`); **LU, Jacobi & Gauss-Seidel** remain tested in backend `/api/math/linear-systems` (not wired into UI workflows) | **PARTIALLY IMPLEMENTED** *(LU/Jacobi/GS backend-only)* |
| **6** | **Eigenvalues and Eigenvectors** | Characteristic polynomial `np.poly(A)`, spectral decomposition $AV = V\Lambda$, trace/determinant invariants; symmetric correlation eigen-decomposition `np.linalg.eigh(R)` powering Principal Component Analysis ($\lambda_1, \lambda_2$, eigenvectors & driver scores). | `backend/app/mathematics/core.py`: `eigen()` (L544–583); `backend/app/services/intelligence.py`: `compute_driver_pca()` (L37–302) | **Performance Intelligence** & **Command Center** (`DriverComparisonChart`) (plus `POST /api/math/eigenvalues`) | **FULLY IMPLEMENTED** |
| **7** | **Theory of Equations I (Roots & Root Relationships)** | Numerical roots (`np.roots`), Horner evaluation, complete symmetric Vieta sum/product identities $(-1)^k c_k / a_n$, plus algebraic equation scaling/translation. | `backend/app/mathematics/core.py`: `theory_of_equations_1()` (L589–707), `polynomials()` (L1005–1049) | Preserved in backend API (`POST /api/math/theory-equations-1`) & tested in `pytest`; not displayed in the 7 F1 UI modules per scope separation | **PARTIALLY IMPLEMENTED** *(Backend API & pytest verified; absent from 7 F1 UI views)* |
| **8** | **Theory of Equations II (Formation & Transformation)** | Root transformations ($x-h$, $mx$, $1/x$, Tschirnhaus depression), Descartes' rule of signs, Cauchy/Lagrange/Fujiwara root bounds, and Sturm sequence root counting on $[a,b]$. | `backend/app/mathematics/core.py`: `theory_of_equations_1()` (L589–707), `theory_of_equations_2()` (L718–834) | Preserved in backend API (`POST /api/math/theory-equations-2`) & tested in `pytest`; not displayed in the 7 F1 UI modules | **PARTIALLY IMPLEMENTED** *(Backend API & pytest verified; absent from 7 F1 UI views)* |
| **9** | **Reciprocal Equations** | Type I (palindromic) & Type II (anti-palindromic) classification, $\pm 1$ root deflation, substitution $y = x + 1/x$, $(r, 1/r)$ pairs, and harmonic-mean lap speed $v_{\text{avg}} = nd / \sum t_i$. | `backend/app/mathematics/core.py`: `reciprocal()` (L840–950) | Preserved in backend API (`POST /api/math/reciprocal`) & tested in `pytest`; not surfaced as a standalone UI card | **PARTIALLY IMPLEMENTED** *(Backend API & pytest verified; absent from 7 F1 UI views)* |
| **10** | **Singular Value Decomposition (SVD) and Applications** | Thin SVD $A = U\Sigma V^\top$, Eckart-Young rank-$k$ approximation, condition number $\kappa = \sigma_1/\sigma_r$, Frobenius error; **core numerical engine** for OLS $\hat{\beta} = V_r^\top(U_r^\top y / s_r)$, Student-$t$ leverage, and standardized PCA $\sigma_k$. | `backend/app/mathematics/core.py`: `svd()` (L956–999); `backend/app/services/degradation.py`: `_ols_with_se()` (L45–100); `backend/app/services/intelligence.py`: `compute_driver_pca()` (L37–302) | **Tyre Degradation Lab**, **Command Center**, **Performance Intelligence**, **Reports & Exports** (plus `POST /api/math/svd`) | **FULLY IMPLEMENTED** |

---

## 2. Additional Applied Mathematics Actively Used in F1 Analytics

Beyond the 10 syllabus modules, the following mathematical computations run directly in live F1 engineering workflows:

1. **Simple & Multivariate OLS + Student-$t$ Prediction Intervals** (`degradation.py`: `fit_linear`, `fit_advanced`, `forecast_linear`, `flag_outliers`):
   - Robust MAD scale gating ($|\Delta t| > 3 \cdot 1.4826\,\text{MAD}$), thin-SVD normal-free OLS ($T = T_0 + kL$ and $T = b_0 + b_1 L + b_2 L^2 + b_3 F + b_4 W$), $R^2$ / adjusted $R^2_{\text{adj}}$, and widening $+5$-lap 95% Student-$t$ prediction bands.
2. **Quadratic Polynomial Regression (`Poly L² Fit`)** (`frontend/src/utils/engineeringMath.ts`: `fitQuadraticPolynomial`):
   - Centered $3\times 3$ Vandermonde normal equations solved with partial-pivot Gaussian elimination on `TyreDegradationLab`.
3. **Numerical Differentiation, Integration & Signal Processing** (`frontend/src/utils/engineeringMath.ts`: `rollingMovingAverage`, `computeTelemetrySignalAnalytics`):
   - Longitudinal acceleration derivative $a_x = v\,\mathrm{d}v/\mathrm{d}s$, trapezoidal integration $T_{\text{est}} = \sum \Delta s / v_{\text{avg}}$, centered moving-average smoothing (5-pt / 9-pt), and sample Pearson channel correlations in `TelemetryLab`.
4. **Physical Track Arc Length & Discrete Curvature** (`backend/app/data/simulated.py`: `_generate_circuit_layout`, `frontend/src/pages/CircuitIntelligence.tsx`):
   - Equirectangular WGS-84 metric projection ($R_\oplus = 6{,}371{,}000\text{ m}$), cumulative metric arc length $s$, and discrete curvature $\kappa = |x'y'' - y'x''| / (x'^2 + y'^2 + \varepsilon)^{3/2}$ ($\text{m}^{-1}$).
5. **Deterministic Cost Optimization, Sensitivity Sweep & 2D $k$-Means Clustering** (`strategy.py`: `simulate`, `StrategySimulator.tsx`, `engineeringMath.ts`: `clusterDriversInPcaSpace`):
   - Race-time cost objective $J(S)$ with pit-loss sensitivity $\Delta\text{Pit} \in [-4\text{s}, +4\text{s}]$ in `StrategySimulator`, plus Z-score standardization and $k$-Means clustering over `(PC1, PC2)` in `PerformanceIntelligence`.

---

## 3. Academic Summary & Transparency Breakdown

### Counting Against the 7-Module F1 Product + Preserved Backend
- **Total Syllabus Modules Evaluated:** `10`
- **Active End-to-End (Backend + 7-Section F1 UI):** **5 modules** (`Modules 1, 3, 4, 6, 10` — Vectors, Matrices/Determinants, Linear Transformations, Eigenvalues/Eigenvectors/PCA, and SVD)
- **Partially Integrated into Active UI (Complete in Backend API + `pytest`, Subset or Guard in 7-Section UI):** **5 modules** (`Module 2` rank check in OLS; `Module 5` Gaussian elimination live for Poly fit while LU/Jacobi/Gauss-Seidel remain backend-only; `Modules 7, 8, 9` Theory of Equations I/II & Reciprocal Equations remain full working backend solvers under `/api/math/*` and verified in `test_core.py`, intentionally omitted from F1 UI dashboards after removing `/math`)
- **Indirectly Used Only:** `0`
- **Not Implemented Anywhere in Repo:** `0` *(all 10 modules exist in tested source code in `backend/app/mathematics/core.py`)*
- **Cannot Verify:** `0`
- **Verified Backend Coverage:** **10 / 10 modules** executed and passing in `backend/tests/test_core.py`.
- **Verified Active 7-Page F1 UI Coverage:** **5 full + 2 partial linear-algebra/polynomial capabilities** (`Modules 1, 3, 4, 6, 10` full + `Modules 2, 5` partial in active dashboard workflows; `Modules 7–9` backend-only).

### Explicit Layer Separation
- **Explicitly Implemented in Project Code (`NumPy`/`Python`/`TypeScript` authored logic):** `gauss()`, `lu()`, `iterative()`, `fitQuadraticPolynomial()`, `flag_outliers()`, `forecast_linear()`, `simulate()`, `clusterDriversInPcaSpace()`, `rollingMovingAverage()`, `computeTelemetrySignalAnalytics()`, `multiplyMatrix()`, discrete curvature $\kappa(s)$, and Vieta/Descartes/Sturm/reciprocal steps.
- **Used via Numerical Dependencies (`NumPy` / `SciPy`):** `np.linalg.svd` (thin SVD), `np.linalg.eigh` (symmetric eigendecomposition), `scipy.linalg.qr` (pivoted QR rank), `scipy.linalg.null_space`, `np.roots`, `scipy.stats.t.ppf`.
- **Explained Contextually in UI (`EngineeringInsights`):** Plain-English outcomes, formula summaries, sample assumptions, and Student-$t$ / sample-size uncertainty inside collapsible drawers across all 7 sections.
- **Not Present / Removed from UI:** Standalone academic `/math` solver playground pages (`MathematicsEngine.tsx`, `Modules1to5.tsx`, `Modules6to10.tsx`).
