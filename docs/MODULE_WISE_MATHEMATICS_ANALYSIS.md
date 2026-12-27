# APEX TYRE LAB — Module-Wise Detailed Mathematics Analysis

This document audits all **10 modules** from the reference Mathematics syllabus individually against verified source files in `backend/app/` and `frontend/src/`.

---

## MODULE 1 — Foundations of Linear Algebra: Vectors

### 1. Topics from syllabus
- Vector representation
- Vector addition and subtraction
- Scalar multiplication
- Dot product
- Cross product
- Magnitude and normalization
- Vector projection
- Applications of vectors

### 2. Topics actually used
All **8** topics are genuinely implemented and actively executed in F1 geometry, telemetry kinematics, regression/PCA linear algebra, and 3D circuit replay, alongside full step-by-step calculations in `core.py` `vectors()`.

### 3. Where they are used
- **Circuit Intelligence** (`/circuits`): Track coordinate vectors, Euclidean metric distances, curvature vectors, and speed-mapped track vertices.
- **Telemetry Lab** (`/telemetry`): Comparison deltas (`s - p`), velocity scaling, and spatial acceleration vectors.
- **Command Center** (`/command`): 3D F1 car path tangents, normal/binormal orientation vectors (`Replay3DCanvas`), plus regression/PCA dot products.
- **Backend Math Endpoint** (`POST /api/math/vectors`): Interactive step-by-step vector operations (preserved in backend, tested in `pytest`, not wired into active 7-page UI).

### 4. Code evidence
- **Frontend:**
  - `frontend/src/components/replay/Replay3DCanvas.tsx` (lines 32–58, 102–108, 173–198): `THREE.Vector3` construction, `crossVectors(tanNow, upVec)`, `.normalize()`, `.addScaledVector()`.
  - `frontend/src/utils/engineeringMath.ts` (lines 165–190): `computeTelemetrySignalAnalytics()` unit scaling and distance intervals.
  - `frontend/src/pages/CircuitIntelligence.tsx` (lines 61–65): Vector transformation `applyTransform()`.
- **Backend:**
  - `backend/app/data/simulated.py` (`_generate_circuit_layout`, lines 225–305): WGS-84 projection `(x_m, y_m)`, coordinate diffs `np.diff`, Euclidean step lengths `np.sqrt(diff_x**2 + diff_y**2)`, metric discrete curvature numerator `dx_ds * ddy_ds - dy_ds * ddx_ds` (2D cross product), and `[0.06, 0.94]` normalization.
  - `backend/app/main.py` (`telemetry_compare`, lines 402–414): Channel difference vector `s - p`.
  - `backend/app/mathematics/core.py` (`vectors`, lines 76–132): Explicit calculation of `sum`, `diff`, `scalar_mult`, `unit_a`, `unit_b`, `mag_a`, `mag_b`, `dot`, `angle_deg`, `projection_a_on_b`, and `cross_product`.

### 5. Mathematical explanation
- Euclidean norm and unit vector: $\|a\|_2 = \sqrt{\sum_{i=1}^n a_i^2}$, $\hat{a} = a / \|a\|_2$.
- Dot product and angle: $a \cdot b = \sum_{i=1}^n a_i b_i$, $\theta = \arccos\!\left(\operatorname{clip}\left(\frac{a \cdot b}{\|a\|\|b\|}, -1, 1\right)\right)$.
- Orthogonal projection: $\operatorname{proj}_b(a) = \frac{a \cdot b}{\|b\|_2^2} b$.
- Cross product ($\mathbb{R}^3$): $a \times b$ computed both in `core.py` (`np.cross`) and 3D scene Frenet side vectors ($\vec{T} \times \hat{y}$) as well as 2D signed curvature $|x'y'' - y'x''|$.
- Inputs are track coordinates, speed/telemetry arrays, or user vectors; outputs are metric lengths, normalized track positions, Frenet headings, and vector metrics.

### 6. Formula 1 application
Transforms raw geographic latitude/longitude circuit polylines into physical meters for unbiased track length and curvature computation, aligns the 3D F1 car smoothly along corner tangents with realistic yaw steering, and computes driver-to-driver telemetry deltas.

### 7. Implementation status
**FULLY IMPLEMENTED** — Every syllabus topic in Module 1 has verified executable code directly driving active features in the 7-section F1 website.

---

## MODULE 2 — Vector Spaces, Basis and Dimension

### 1. Topics from syllabus
- Vector spaces
- Subspaces
- Linear combinations
- Linear independence and dependence
- Basis
- Dimension
- Span

### 2. Topics actually used
- **Actively in 7-Page UI:** **Linear independence and dependence** via rank deficiency / collinearity checks (`rank(X) < p` when $L$ and $F$ are collinear within a stint), plus applied orthonormal **Basis** (PCA eigenvectors / `Vt`) and OLS predictor **Linear combinations**.
- **Complete Solver in Backend Only (`core.py`):** **Vector spaces, Subspaces, Linear combinations, Linear independence/dependence, Basis, Dimension, Span** via pivoted QR decomposition (`vector_spaces()`).

### 3. Where they are used
- **Tyre Degradation Lab** (`/degradation`) & **Command Center** (`KeyInsightsCard`): Displays design-matrix collinearity warnings when $L$ and $F$ lack linear independence.
- **Performance Intelligence** (`/performance`): Displays orthonormal eigenvector / right-singular-vector PCA basis loadings.
- **Backend Math Endpoint** (`POST /api/math/vector-spaces`): Not called by the 7-page frontend UI; verified by `pytest`.

### 4. Code evidence
- **Frontend:**
  - `frontend/src/pages/TyreDegradationLab.tsx` (lines 607–609): Renders collinearity warning string from backend `degradation.advanced.warning`.
  - `frontend/src/utils/engineeringMath.ts` (`fitQuadraticPolynomial`, line 81): Explicitly forms polynomial basis `[1, u, u * u]` and takes linear combination of estimated weights `c0 + c1*x + c2*x*x`.
  - `frontend/src/pages/PerformanceIntelligence.tsx` (lines 701–727): Displays orthonormal basis loadings (`eigvec_1`, `eigvec_2`, `SVD Vᵀ`).
- **Backend:**
  - `backend/app/services/degradation.py` (`fit_advanced`, lines 189–220; `_ols_with_se`, lines 52–68): Computes `rank = int(np.linalg.matrix_rank(X))` and flags `rank_deficient = rank < p` and numerical singular-value mask `s > tol`.
  - `backend/app/mathematics/core.py` (`vector_spaces`, lines 138–215): Uses `scipy.linalg.qr(V.T, mode="economic", pivoting=True)` to extract pivot basis indices, checks `is_independent = (rank == n_vectors)`, `spans_space = (rank == dim)`, `is_basis = independent and spans_Rn`, expresses every vector as a linear combination of the basis via `lstsq`, and checks target vector span membership `||Vc - w||_2 < 1e-7`.

### 5. Mathematical explanation
- Rank-Nullity subspace check on column matrix $M = V^\top \in \mathbb{R}^{\text{dim} \times n}$: $\operatorname{rank}(M)$ counts independent columns; `nullity = n - rank`.
- Pivoted QR decomposition $M P = Q R$ selects the linearly independent pivot columns `piv[:rank]` spanning $\operatorname{col}(M)$.
- Span test solves $\min_c \|M c - w\|_2$; $w \in \operatorname{span}(V)$ iff residual norm $< 10^{-7}$.

### 6. Formula 1 application
Detects when telemetry regressors (e.g., tyre age $L$ and fuel proxy $F = N_{\text{total}} - \text{lap}$ within a single stint) are linearly dependent (`rank(X) < 5`), warning engineers that individual multivariate slopes are unidentifiable without multi-stint data.

### 7. Implementation status
**PARTIALLY IMPLEMENTED** — Linear independence / rank checks run live in **Tyre Degradation Lab**, while `vector_spaces()` in `core.py` covers all 7 topics cleanly in the backend (`POST /api/math/vector-spaces`, tested in `pytest`) without an interactive frontend UI page after `/math` removal.

---

## MODULE 3 — Matrices, Determinants and Inverses

### 1. Topics from syllabus
- Matrix operations
- Matrix addition and multiplication
- Transpose
- Determinants
- Matrix inverse
- Matrix properties
- Applications of matrices

### 2. Topics actually used
- **Active in 7-Page UI:** **Matrix operations, Matrix addition & multiplication, Transpose, Matrix properties** (`rank`, $\kappa(X)$, `symmetry`), and **Applications of matrices** (Covariance $\Sigma$, Correlation $R$, OLS design matrix $X$, 3×3 transform matrix).
- **Backend + Reports PDF Only:** **Determinants** (executed during PDF generation via `_default_math_snapshot` -> `matrices()`, and via `/api/math/matrices`) and **Matrix inverse** (`core.py` `matrices()` / `linear_transformations()` only; live OLS intentionally uses SVD pseudoinverse instead of `.inv()`).

### 3. Where they are used
- **Performance Intelligence** (`/performance`): Displays Sample Covariance Matrix and Pearson Correlation Matrix heatmaps.
- **Circuit Intelligence** (`/circuits`): Composes 3×3 homogeneous affine transformation matrices in TypeScript.
- **Tyre Degradation Lab** (`/degradation`): Evaluates 5-column design matrix $X = [\mathbf{1}, L, L^2, F, W]$ rank and condition number $\kappa(X)$.
- **Reports & Exports** (`/reports`): Section 6 of generated PDF includes `det = ...` and `rank = ...` from `core.matrices([[1,2,3],[0,1,4],[5,6,0]])`.

### 4. Code evidence
- **Frontend:**
  - `frontend/src/pages/CircuitIntelligence.tsx` (`multiplyMatrix`, lines 23–41): Exact 3×3 matrix product implementation.
  - `frontend/src/pages/PerformanceIntelligence.tsx` (lines 462–542): Renders Correlation Heatmap and Covariance Matrix tables.
- **Backend:**
  - `backend/app/services/intelligence.py` (`compute_driver_pca`, lines 158–170): `np.cov(X, rowvar=False, ddof=1)` and `corr_mat = (Z.T @ Z) / n_obs`.
  - `backend/app/services/degradation.py` (`fit_advanced`, lines 188, 207–208): `X = np.column_stack([...])`, `np.linalg.cond(X)`, `np.linalg.matrix_rank(X)`.
  - `backend/app/services/reporting.py` (`_default_math_snapshot`, lines 238, 250): Invokes `math_core.matrices(...)` inside PDF report generation.
  - `backend/app/mathematics/core.py` (`matrices`, lines 221–278): `det`, `rank`, `nullity`, `trace`, `is_symmetric`, `transpose`, `inverse`, `sum` (`A+B`), and `product` (`A@B`).

### 5. Mathematical explanation
- 3×3 product: $(AB)_{ij} = \sum_{k=1}^3 A_{ik} B_{kj}$.
- Sample covariance and standardized correlation: $\Sigma = \frac{1}{N-1}\tilde{X}^\top\tilde{X}$, $R = \frac{1}{N}Z^\top Z$.
- Determinant (`np.linalg.det`) measures signed volume scaling; inverse computed only for square matrices with $|\det(A)| > 10^{-12}$, whereas regression computes Moore-Penrose pseudoinverse $(X^\top X)^+ = V_r \Sigma_r^{-2} V_r^\top$ via SVD.

### 6. Formula 1 application
Quantifies cross-variable coupling among lap time, consistency, tyre age, stint count, and wear slope (Covariance & Correlation heatmaps), stabilizes multi-factor tyre wear regression, and rotates/scales track maps accurately.

### 7. Implementation status
**PARTIALLY IMPLEMENTED** — Five of seven topics run actively in live UI dashboards; **Determinants** (backend + PDF Section 6 only) and **Matrix inverse** (backend `/api/math/matrices` only) do not have interactive dashboard widgets in the 7-page UI.

---

## MODULE 4 — Linear Transformations and Rank-Nullity

### 1. Topics from syllabus
- Linear transformations
- Matrix representation of transformations
- Range and kernel
- Rank
- Nullity
- Rank-nullity theorem

### 2. Topics actually used
- **Active in 7-Page UI:** **Linear transformations**, **Matrix representation of transformations** (2D homogeneous 3×3 SVG transforms), and **Rank** (`matrix_rank(X)` in OLS collinearity checking).
- **Backend Only (`core.py`):** **Range and kernel**, **Nullity**, and **Rank-nullity theorem** (`rank + nullity == n`).

### 3. Where they are used
- **Circuit Intelligence** (`/circuits`): Interactive UI sliders (`Translate X`, `Translate Y`, `Scale`, `Rotation`) compose centered 3×3 affine transformation matrices applied to the track SVG.
- **Tyre Degradation Lab** (`/degradation`): Design-matrix `rank` diagnostic for $X$.
- **Backend Math Endpoint** (`POST /api/math/linear-transformations`): Full kernel, image, composition, inverse, and change-of-basis solver (not called by 7-page UI).

### 4. Code evidence
- **Frontend:**
  - `frontend/src/pages/CircuitIntelligence.tsx` (lines 43–73, 189–197, 365–372, 452): `translateMatrix`, `scaleMatrix`, `rotateMatrix`, `applyTransform`, `matrixToString`, composing $M = T(0.5 + t_x, 0.5 + t_y) \cdot R(\theta) \cdot S(s, s) \cdot T(-0.5, -0.5)$.
- **Backend:**
  - `backend/app/services/degradation.py` (`fit_advanced`, lines 189, 209–219): `rank = int(np.linalg.matrix_rank(X))`.
  - `backend/app/mathematics/core.py` (`linear_transformations`, lines 284–378): Computes `kernel_basis` (`scipy.linalg.null_space(A_arr)`), `image_basis` (`qr_pivot`), `rank`, `nullity = n - rank`, `T(v) = A*v`, `compose` (`A*B`), `inverse`, and similarity transform `np.linalg.solve(P_arr, A_arr @ P_arr)` ($P^{-1} A P$).

### 5. Mathematical explanation
- Centered 2D affine map in homogeneous coordinates $\begin{bmatrix} x' \\ y' \\ 1 \end{bmatrix} = T(0.5 + t_x, 0.5 + t_y)\,R(\theta)\,S(s, s)\,T(-0.5, -0.5)\begin{bmatrix} x \\ y \\ 1 \end{bmatrix}$.
- In `core.py`, any linear map $T: \mathbb{R}^n \to \mathbb{R}^m$ satisfies $\dim(\ker(T)) + \dim(\operatorname{Im}(T)) = \operatorname{nullity}(A) + \operatorname{rank}(A) = n$.

### 6. Formula 1 application
Transforms normalized GeoJSON circuit geometry cleanly for engineer inspection (rotating pit straights horizontally or zooming technical chicanes around centroid `(0.5, 0.5)` without altering physical metric arc length) and diagnoses deficient regressor spaces.

### 7. Implementation status
**PARTIALLY IMPLEMENTED** — Linear transformations, 3×3 matrix representations, and rank run live in **Circuit Intelligence** and **Tyre Degradation Lab**, while kernel, range/image basis, nullity, and Rank-Nullity verification exist only in backend `core.py` / `pytest`.

---

## MODULE 5 — Systems of Linear Equations

### 1. Topics from syllabus
- Systems of linear equations
- Gaussian elimination
- LU decomposition
- Jacobi iterative method
- Gauss-Seidel iterative method
- Applications of linear systems

### 2. Topics actually used
- **Active in 7-Page UI:** **Systems of linear equations**, **Gaussian elimination** (partial-pivot Gaussian elimination + back-substitution in TypeScript for quadratic polynomial regression `Poly L² Fit`), and **Applications of linear systems** (normal equations & least squares).
- **Backend / PDF Only:** **LU decomposition** (`lu()`), **Jacobi iterative method** (`iterative(..., "jacobi")`), and **Gauss-Seidel iterative method** (`iterative(..., "seidel")` executed in PDF Section 6 via `reporting.py`).

### 3. Where they are used
- **Tyre Degradation Lab** (`/degradation`): Live `"Poly L² Fit"` overlay solves a centered $3\times 3$ Vandermonde linear system using custom partial-pivot Gaussian elimination in the browser, alongside SVD least-squares on the backend.
- **Reports & Exports** (`/reports`): Generated PDF Section 6 runs `linear_systems(..., "gauss-seidel")` cleanly and prints solution vector and iteration count.
- **Backend Math Endpoint** (`POST /api/math/linear-systems`): Preserved solver for all 5 methods (`gaussian`, `gauss-jordan`, `lu`, `jacobi`, `gauss-seidel`).

### 4. Code evidence
- **Frontend:**
  - `frontend/src/utils/engineeringMath.ts` (`fitQuadraticPolynomial`, lines 57–139): Constructs centered normal matrix `A` ($3\times 3$) and `rhs` ($3\times 1$), executes partial-pivot row swaps + forward elimination (lines 92–110) and back-substitution (lines 112–118), then shifts back to $(c_0, c_1, c_2)$.
  - `frontend/src/pages/TyreDegradationLab.tsx` (lines 71–78, 383–392): Calls `fitQuadraticPolynomial` and plots quadratic curve alongside linear OLS.
- **Backend:**
  - `backend/app/services/reporting.py` (`_default_math_snapshot`, lines 239, 251): Runs `math_core.linear_systems(..., "gauss-seidel")` for PDF report.
  - `backend/app/mathematics/core.py`: `gauss()` (L384–435, Gaussian & Gauss-Jordan), `lu()` (L438–473, `scipy.linalg.lu` & `solve_triangular`), `iterative()` (L476–525, Jacobi & Gauss-Seidel with `tol`, `diagonally_dominant`, and error trace), and `least_squares()` (L1052–1083, QR least squares).

### 5. Mathematical explanation
- Centered polynomial normal system solves $(V^\top V)\beta = V^\top y$ in $u = L - \bar{L}$ with pivoting ($|A_{\text{pivot},\text{col}}| \ge 10^{-12}$) to avoid Vandermonde ill-conditioning.
- Backend `core.py` provides exact $PA = LU$ solves ($Ly = P^\top b$, $Ux = y$) and fixed-point iterative updates $x_i^{(k+1)} = \frac{1}{a_{ii}}\left(b_i - \sum_{j \neq i} a_{ij} x_j\right)$ using prior step $x^{(k)}$ (Jacobi) or updated $x$ (Gauss-Seidel).

### 6. Formula 1 application
Fits quadratic tyre-wear acceleration ($c_2 L^2$) directly on clean stint laps to detect late-stint thermal drop-off, while backend solvers verify numerical consistency across direct, triangular, and iterative methods.

### 7. Implementation status
**PARTIALLY IMPLEMENTED** — Gaussian elimination runs live in **Tyre Degradation Lab**, and Gauss-Seidel appears in **Reports & Exports** PDF summaries, while LU decomposition and Jacobi exist solely in the backend `core.py` / `pytest` suite.

---

## MODULE 6 — Eigenvalues and Eigenvectors

### 1. Topics from syllabus
- Characteristic equations
- Eigenvalues
- Eigenvectors
- Eigenvalue properties
- Diagonalization
- Applications of eigenvalues and eigenvectors

### 2. Topics actually used
- **Active in 7-Page UI:** **Eigenvalues**, **Eigenvectors**, **Eigenvalue properties** (real symmetric spectrum, descending variance ordering, $\lambda_k = \sigma_k^2/N$, trace sum), and **Applications of eigenvalues and eigenvectors** (Principal Component Analysis).
- **Backend / PDF / Implicit Only:** **Characteristic equations** (`np.poly(A)` in `core.py` + PDF summary in `reporting.py`) and explicit **Diagonalization** (`R = V Λ Vᵀ` implicit in PCA & `||AV - VΛ||_F` verified in `core.py` `eigen()`).

### 3. Where they are used
- **Performance Intelligence** (`/performance`): Displays `PC1 Variance (λ₁)`, `PC2 Variance (λ₂)`, `Eigenvalues λ`, `Eigenvectors (Eigvec 1, Eigvec 2)`, `PC1 vs PC2` driver projection, and plain-English interpretation.
- **Command Center** (`/command`): Fetches `/api/performance/pca` to populate `DriverComparisonChart` and PCA variance capture insights.
- **Reports & Exports** (`/reports`): Section 6 PDF includes `eigen([[4,1],[2,3]])` roots & trace.

### 4. Code evidence
- **Frontend:**
  - `frontend/src/pages/PerformanceIntelligence.tsx` (lines 274–307, 667–727): Displays KPI cards and tables for `eigenvalues`, `svd_singular_values`, `explained_variance_ratio`, and `eigvec_1` / `eigvec_2`.
  - `frontend/src/pages/CommandCenter.tsx` (lines 222–253): Queries `/api/performance/pca` and computes 2D PCA variance summary.
- **Backend:**
  - `backend/app/services/intelligence.py` (`compute_driver_pca`, lines 171–226): Runs `eigvals_raw, eigvecs_raw = np.linalg.eigh(corr_mat)`, sorts descending, clips `< 0` numerical noise, computes `eigen_svd_max_diff = max(|λ_k - s_k² / n_obs|)`, and maps eigenvector coordinates.
  - `backend/app/services/reporting.py` (`_default_math_snapshot`, lines 240, 252): Runs `math_core.eigen(...)` for PDF output.
  - `backend/app/mathematics/core.py` (`eigen`, lines 544–583): Computes `np.poly(A)` characteristic polynomial, `np.linalg.eig(A)`, trace/det invariants, symmetry flag, and residual `||A*V - V*diag(w)||_F`.

### 5. Mathematical explanation
- Symmetric real spectral decomposition of standardized Pearson correlation matrix $R = \frac{1}{N} Z^\top Z = V \Lambda V^\top$: eigenvalues $\lambda_k \ge 0$ measure variance along orthogonal principal axes (eigenvectors $v_k$).
- Verified identity linking eigendecomposition and SVD: $\lambda_k = \sigma_k^2 / N$.

### 6. Formula 1 application
Compresses 5–7 correlated F1 driver session metrics (average pace, lap std deviation, degradation slope $k$, mean tyre age, stint count, best lap, track temp) into orthogonal composite axes (`PC1` pace factor vs `PC2` tyre management / durability factor) to benchmark the grid without scale bias.

### 7. Implementation status
**PARTIALLY IMPLEMENTED** — 4 of 6 topics power **Performance Intelligence** & **Command Center** end-to-end; **Characteristic equations** and explicit general **Diagonalization** verification live in `core.py` / PDF Section 6 without separate interactive UI panels.

---

## MODULE 7 — Theory of Equations I

### 1. Topics from syllabus
- Polynomial equations
- Roots of equations
- Relationships between roots and coefficients
- Symmetric functions of roots

### 2. Topics actually used
- **Live UI (Quadratic curve only):** Quadratic polynomial fitting $T(L) = c_0 + c_1 L + c_2 L^2$ in **Tyre Degradation Lab**.
- **Backend + PDF Section 6 Only:** Full degree-$n$ **Polynomial equations**, **Roots of equations** (`np.roots`), **Relationships between roots and coefficients** (complete Vieta formulas), and **Symmetric functions of roots** (`itertools.combinations` checks) in `core.py` `theory_of_equations_1()` + `reporting.py` PDF table.

### 3. Where they are used
- **Tyre Degradation Lab** (`/degradation`): Evaluates degree-2 fitted polynomial curves (`Poly L² Fit`) on lap times.
- **Reports & Exports** (`/reports`): PDF Section 6 prints cubic roots and Vieta sum from `math_core.theory_of_equations_1([1, -6, 11, -6])`.
- **Backend Math Endpoints** (`POST /api/math/theory-equations-1`, `POST /api/math/polynomials`): Preserved standalone endpoints not called by interactive frontend pages.

### 4. Code evidence
- **Frontend:**
  - `frontend/src/utils/engineeringMath.ts` (`fitQuadraticPolynomial`, lines 57–139) and `frontend/src/pages/TyreDegradationLab.tsx` (lines 71–78, 383–428): Fits and plots quadratic polynomial $T(L)$ without solving roots or Vieta relations.
  - `frontend/src/pages/ReportsExports.tsx` (`handleGenerateReport`, lines 82–134): Triggers backend PDF containing Section 6 snapshot.
- **Backend:**
  - `backend/app/services/reporting.py` (`_default_math_snapshot`, lines 241, 253): Calls `math_core.theory_of_equations_1([1, -6, 11, -6])`.
  - `backend/app/mathematics/core.py` (`theory_of_equations_1`, lines 589–707; `polynomials`, lines 1005–1049): Solves `np.roots(c)`, evaluates $P(x_0)$ via `np.polyval`, computes complete elementary symmetric sums $e_k = (-1)^k a_{n-k}/a_n$ alongside brute-force root-combination sums, and samples curve points.

### 5. Mathematical explanation
For $P(x) = a_n x^n + a_{n-1} x^{n-1} + \dots + a_0 = a_n \prod_{i=1}^n (x - r_i)$, Vieta's elementary symmetric relations equate coefficient ratios directly to root combinations:
$$\sum_{1 \le i_1 < \dots < i_k \le n} r_{i_1}\cdots r_{i_k} = (-1)^k \frac{a_{n-k}}{a_n}$$

### 6. Formula 1 application
Intentionally kept as a standalone polynomial experiment (not forced onto noisy F1 tyre data, per `MATHEMATICS_IMPLEMENTATION_MAPPING.md` & `MATHEMATICS_SYLLABUS_AUDIT.md`), while quadratic polynomial curve fitting directly tracks non-linear tyre wear curvature in **Tyre Degradation Lab**.

### 7. Implementation status
**PARTIALLY IMPLEMENTED** — Fully coded and pytest-verified in backend `core.py` + included in PDF reports, while the active 7-page frontend UI exposes only quadratic polynomial curve fitting (not polynomial root solving or Vieta relations).

---

## MODULE 8 — Theory of Equations II

### 1. Topics from syllabus
- Formation of equations
- Transformation of equations
- Equations with transformed roots
- Polynomial transformations

### 2. Topics actually used
All **4** syllabus topics (plus Descartes' Rule of Signs, Cauchy/Lagrange/Fujiwara bounds, and Sturm's Theorem root isolation) are implemented in backend `core.py` (`theory_of_equations_1` transforms & `theory_of_equations_2`), tested in `test_core.py`, and executed for **Reports & Exports** PDF Section 6. None run interactively in the 7-page frontend UI.

### 3. Where they are used
- **Reports & Exports** (`/reports`): Generated PDF Section 6 includes `theory_of_equations_2([1, 0, -5, 0, 4], method="sturm")` output (`Sturm real roots = 4`, `tightest_bound`).
- **Backend Math Endpoints** (`POST /api/math/theory-equations-1`, `POST /api/math/theory-equations-2`): Preserved and verified by `pytest`, not called by active UI routes.

### 4. Code evidence
- **Frontend:**
  - `frontend/src/pages/ReportsExports.tsx` (lines 82–134): Downloads backend ReportLab PDF.
- **Backend:**
  - `backend/app/services/reporting.py` (`_default_math_snapshot`, lines 242, 254): Calls `math_core.theory_of_equations_2([1, 0, -5, 0, 4], method="sturm")`.
  - `backend/app/mathematics/core.py`:
    - `_taylor_translate()` (lines 28–39) and `theory_of_equations_1()` (lines 651–699): Algebraic root transformations — translation $Q(y)=P(y-h)$ ($r \mapsto r+h$), scaling $Q(y)=P(y/k)$ ($r \mapsto kr$ reconstructing equation via `np.poly(roots_raw * k) * a_n`), reciprocal $Q(y)=y^n P(1/y)$ ($r \mapsto 1/r$), and Tschirnhaus depression $x = y - \frac{a_{n-1}}{n a_n}$ eliminating the $x^{n-1}$ term.
    - `theory_of_equations_2()` (lines 718–834): Descartes' rule (+x / -x sign changes), Cauchy ($1+\max|a_i|$), Lagrange ($\max(1, \sum|a_i|)$), and Fujiwara ($2\max_i |a_i|^{1/i}$) root bounds, plus Sturm Euclidean polynomial remainder sequence counting distinct real roots on $[-B-1, B+1]$ and custom $[a, b]$.

### 5. Mathematical explanation
Uses Taylor polynomial composition to shift roots linearly ($x \leftarrow y - h$) or depress sub-leading terms, Euclidean polynomial remainder negation $P_{i+1} = -\operatorname{rem}(P_{i-1}, P_i)$ for Sturm's theorem ($V(a) - V(b)$ distinct real roots), and coefficient magnitude bounds bounding $|r| \le B$.

### 6. Formula 1 application
Mathematical experiment module supporting equation root bounds and real-root interval counting (verified via PDF Section 6 summary); kept decoupled from F1 tyre regression tables so empirical F1 slopes remain statistically uncontaminated.

### 7. Implementation status
**PARTIALLY IMPLEMENTED** — Complete tested backend implementation in `core.py` + PDF Section 6 summary in `reporting.py`, but omitted from interactive 7-page frontend UI workflows.

---

## MODULE 9 — Reciprocal Equations

### 1. Topics from syllabus
- Reciprocal polynomial equations
- Symmetric and antisymmetric forms
- Reciprocal roots
- Reduction of reciprocal equations

### 2. Topics actually used
All **4** topics (plus F1 harmonic mean speed calculation) are implemented in backend `core.py` `reciprocal()`, tested in `test_core.py`, and executed for **Reports & Exports** PDF Section 6. None appear on the interactive 7-page UI pages.

### 3. Where they are used
- **Reports & Exports** (`/reports`): PDF Section 6 executes `math_core.reciprocal([2, -9, 14, -9, 2])` and prints recovered real roots.
- **Backend Math Endpoint** (`POST /api/math/reciprocal`): Full solver supporting polynomial coefficients and `(distance_km, lap_times_s)` harmonic speed.

### 4. Code evidence
- **Frontend:**
  - `frontend/src/pages/ReportsExports.tsx` (lines 82–134): Generates backend PDF containing Section 6 Math verification table.
- **Backend:**
  - `backend/app/services/reporting.py` (`_default_math_snapshot`, lines 243, 255): Invokes `math_core.reciprocal([2, -9, 14, -9, 2])`.
  - `backend/app/mathematics/core.py` (`reciprocal`, lines 840–950): Classifies Type I (palindromic $c = c[::-1]$) vs Type II (anti-palindromic $c = -c[::-1]$) even/odd equations, factors guaranteed roots $\pm 1$ via `np.polydiv`, substitutes $y = x + 1/x$ on degree-4 reduced equations ($a(x^2+x^{-2}) + b(x+x^{-1}) + d = a y^2 + b y + (d - 2a) = 0$), pairs $(r, 1/r)$ roots, and computes harmonic mean speed $v_{\text{harm}} = \frac{n \cdot d}{\sum t_i / 3600}$.

### 5. Mathematical explanation
Palindromic polynomials satisfy $x^n P(1/x) = \pm P(x)$, forcing non-zero roots into reciprocal pairs $(r, 1/r)$. Dividing reduced even-degree Type I equations by $x^m$ and substituting $y = x + 1/x$ halves polynomial degree; applied F1 reciprocal arithmetic proves why true average race speed over equal lap distances is the harmonic mean rather than arithmetic mean of per-lap speeds.

### 6. Formula 1 application
Demonstrates symmetric root inversion mathematically and verifies harmonic average speed across race stints when distance $d$ is constant (`harmonic_mean_speed_kmh` vs naive `arithmetic_mean_speed_kmh`).

### 7. Implementation status
**PARTIALLY IMPLEMENTED** — Complete tested backend implementation in `core.py` + PDF Section 6 summary in `reporting.py`, absent from the 7 interactive frontend dashboard tabs.

---

## MODULE 10 — Singular Value Decomposition and Applications

### 1. Topics from syllabus
- Singular Value Decomposition
- Singular values
- Left and right singular vectors
- Matrix approximation
- Least-squares applications
- Dimensionality reduction
- PCA connections

### 2. Topics actually used
**6 of 7** topics run live end-to-end across **Tyre Degradation Lab**, **Performance Intelligence**, **Command Center**, and **Reports & Exports**: SVD factorization, singular values, left/right singular vectors, least-squares OLS pseudoinverse, dimensionality reduction, and Eigen–PCA equivalence. **Matrix approximation** appears visually via 2D PCA subspace projection while explicit rank-$k$ Eckart-Young Frobenius error $\|A - A_k\|_F$ lives in backend `core.py` `svd()` + PDF Section 6.

### 3. Where they are used
- **Tyre Degradation Lab** (`/degradation`) & **Command Center** (`/command`): ALL Simple OLS (`T0 + kL`), Multivariate OLS (`b0..b4`), leverage intervals, and +5-lap forward forecasts use thin SVD of $X$.
- **Performance Intelligence** (`/performance`): Standardized driver metric matrix $Z$ is decomposed by thin SVD alongside `eigh(R)`, displaying singular values $\sigma_k$, scores $U \Sigma$, loadings $V^\top$, and 2D PCA scatter.
- **Reports & Exports** (`/reports`): Exports OLS SVD regression parameters in CSV/PDF and includes rank-1 SVD energy retention in PDF Section 6.

### 4. Code evidence
- **Frontend:**
  - `frontend/src/pages/TyreDegradationLab.tsx` (lines 296–616): Displays SVD OLS slopes, Student-$t$ bands, multivariate coefficients, SEs, $|t|$-stats, and residuals.
  - `frontend/src/pages/PerformanceIntelligence.tsx` (lines 274–307, 545–728): Displays `SVD σ`, `SVD Vᵀ (PC1/PC2)`, variance %, and PC1 vs PC2 driver scatter.
  - `frontend/src/components/command/TyreDegradationChart.tsx` (lines 89–113): Renders OLS trend and 95% CI band on Command Center.
- **Backend:**
  - `backend/app/services/degradation.py` (`_ols_with_se`, lines 45–98): Computes `U, s, Vt = np.linalg.svd(X, full_matrices=False)`, truncates at `tol = max(n,p) * eps * s[0]`, solves $\hat{\beta} = V_r^\top(U_r^\top y / s_r)$, parameter variance $\hat{\sigma}^2 V_r^\top \operatorname{diag}(s_r^{-2}) V_r$, and leverage $h_i = \sum_{j=1}^r U_{ij}^2$ — strictly avoiding squaring condition number $\kappa(X)^2$ in $X^\top X$.
  - `backend/app/services/intelligence.py` (`compute_driver_pca`, lines 178–226): Computes `U, s, Vt = np.linalg.svd(Z, full_matrices=False)`, explained variance ratio $\sigma_k^2 / \sum \sigma_j^2$, scores $U_{:,:2} s_{:2}$, and proves `eigen_svd_max_diff = max(|λ_k - s_k² / n_obs|)`.
  - `backend/app/mathematics/core.py` (`svd`, lines 956–999) & `backend/app/services/reporting.py` (lines 244, 256): Rank-$k$ Eckart-Young approximation $A_k = U_{:,:k}\Sigma_{:k}V_{:k}^\top$, $\|A - A_k\|_F$, effective rank, and condition number.

### 5. Mathematical explanation
Thin SVD decomposes $A \in \mathbb{R}^{n \times p}$ ($n \ge p$) into $A = U \Sigma V^\top$ with $U^\top U = I_p$, $V^\top V = I_p$, and $\sigma_1 \ge \sigma_2 \ge \dots \ge \sigma_p \ge 0$:
- Minimum-norm least squares: $\hat{\beta} = \sum_{j : \sigma_j > \tau} \frac{u_j^\top y}{\sigma_j} v_j$.
- Principal Component equivalence on standardized $Z$: $R = \frac{1}{N}Z^\top Z = V \left(\frac{\Sigma^2}{N}\right) V^\top \implies \lambda_k = \frac{\sigma_k^2}{N}$.

### 6. Formula 1 application
Powers numerically stable estimation of tyre wear rates even when tyre age $L$, $L^2$, and remaining fuel $F$ are strongly collinear, AND extracts uncorrelated 2D driver pace/consistency profiles in PCA without $X^\top X$ precision loss.

### 7. Implementation status
**PARTIALLY IMPLEMENTED** *(strict topic-level count: 6/7 topics active end-to-end; **Matrix approximation** with explicit rank-$k$ Frobenius error $\|A - A_k\|_F$ lives in backend `core.py` / PDF Section 6 rather than an interactive 7-page UI slider)*.
