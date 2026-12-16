# PHASE 3: MATHEMATICAL AND NUMERICAL ACCURACY REPORT — APEX TYRE LAB

**Audit & Implementation Phase:** Phase 3 — Mathematical & Numerical Accuracy  
**Repository:** `APEX-TYRE-LAB` (baseline post-Phase-2: `39 passed` tests, clean Vite build)  
**Scope Rule:** Audited and hardened backend/frontend mathematics (`core.py`, `degradation.py`, `intelligence.py`, `simulated.py`) with independent numerical identity tests, leaving database schemas, UI theme, and Phase 4 tasks untouched.

---

## 1. Mathematical Functions Audited & Formula Locations

| Subsystem / Function | File & Location | Implemented Mathematical Model / Algorithm |
| :--- | :--- | :--- |
| `_ols_with_se`, `fit_linear` | `backend/app/services/degradation.py` (lines 45–98) | Simple OLS $T_i = T_0 + k L_i$ solved via thin SVD $X = U \Sigma V^\top$; standard errors from $\hat{\sigma}^2 V_r \Sigma_r^{-2} V_r^\top$; adjusted $R^2_{\text{adj}}$; 95% pointwise Student-$t$ prediction interval $\hat{y}_i \pm t_{0.975, n-p}\hat{\sigma}\sqrt{1 + h_i}$. |
| `fit_advanced`, `flag_outliers` | `backend/app/services/degradation.py` (lines 7–31, 101–195) | Robust MAD outlier flagging ($|\Delta t| > 3 \cdot 1.4826\,\text{MAD}$); 5-parameter multivariate OLS $T = b_0 + b_1 L + b_2 L^2 + b_3 F + b_4 W$ with $n > 5$ sample guard, $\operatorname{rank}(X)$, and $\kappa(X)$ collinearity diagnostic. |
| `compute_driver_pca` | `backend/app/services/intelligence.py` (lines 37–304) | Sample covariance matrix $\Sigma_{ij} = \frac{1}{N-1}\sum (x_{ki}-\bar{x}_i)(x_{kj}-\bar{x}_j)$, correlation matrix $R = \frac{1}{N}Z^\top Z$, spectral decomposition `eigh(R)`, and SVD of standardized matrix $Z = U\Sigma V^\top$ satisfying $\lambda_k = \sigma_k^2/N$. |
| `_generate_circuit_layout` | `backend/app/data/simulated.py` (lines 235–305) | Local equirectangular projection $x_m = R_{\oplus}\cos\phi_0\Delta\lambda$, $y_m = R_{\oplus}\Delta\phi$ ($R_{\oplus}=6{,}371{,}000\text{ m}$), metric arc-length resampling, and physical curvature $\kappa(s) = \frac{|x'_m y''_m - y'_m x''_m|}{(x_m'^2 + y_m'^2 + \varepsilon)^{3/2}}$ ($\text{m}^{-1}$). |
| `vectors` (Module 1) | `backend/app/mathematics/core.py` (lines 75–131) | $\|a\|_2$, $s\cdot a$, $a\pm b$, $a\cdot b$, $\theta = \arccos\frac{a\cdot b}{\|a\|\|b\|}$, $\operatorname{proj}_b(a)$, and $a\times b$ in $\mathbb{R}^3$. |
| `vector_spaces` (Module 2) | `backend/app/mathematics/core.py` (lines 137–215) | Pivoted `scipy.linalg.qr` basis extraction, rank/nullity ($\operatorname{rank} + \operatorname{nullity} = m$), basis coordinates via least squares, and target span residual $\|Vc - w\|_2$. |
| `matrices` (Module 3) | `backend/app/mathematics/core.py` (lines 221–278) | Determinant, rank, nullity, trace, symmetry check, explicit inverse (when $|\det(A)| > 10^{-12}$), sum, and dimension-checked product $AB$. |
| `linear_transformations` (Module 4) | `backend/app/mathematics/core.py` (lines 284–378) | Kernel basis via `scipy.linalg.null_space`, orthonormal image basis via pivoted QR, $T(v)=Av$, $T_2\circ T_1 = AB$, $A^{-1}$, and change of basis $P^{-1}AP$. |
| `gauss`, `lu`, `iterative` (Module 5) | `backend/app/mathematics/core.py` (lines 384–536) | Partial-pivoting Gaussian elimination & Gauss-Jordan RREF, $PA = LU$ triangular solve, Jacobi & Gauss-Seidel iterations with residual check $\|Ax-b\|_2$. |
| `eigen` (Module 6) | `backend/app/mathematics/core.py` (lines 542–579) | Companion/eigensolver eigenvalues & vectors, characteristic polynomial `np.poly(A)`, $\operatorname{tr}(A)$, $\det(A)$, and $\|AV - V\operatorname{diag}(\lambda)\|_F$. |
| `theory_of_equations_1` (Module 7) | `backend/app/mathematics/core.py` (lines 585–703) | Polynomial root finding, Horner/evaluation, complete Vieta elementary symmetric sums $(-1)^k c_k / a_n$, translation, scaling, reciprocal, and Tschirnhaus depression transforms. |
| `theory_of_equations_2` (Module 8) | `backend/app/mathematics/core.py` (lines 709–830) | Descartes' sign rule, Cauchy/Lagrange/Fujiwara root bounds, and Sturm sequence distinct-real-root counting on $(-\infty,+\infty)$ and $[a, b]$. |
| `reciprocal` (Module 9) | `backend/app/mathematics/core.py` (lines 836–946) | Palindromic / anti-palindromic Type I & II classification, $\pm 1$ root extraction, quadratic $y = x + 1/x$ reduction, reciprocal $(r, 1/r)$ pairs, and harmonic mean lap speed. |
| `svd` (Module 10) | `backend/app/mathematics/core.py` (lines 952–995) | Thin SVD $A = U\Sigma V^\top$, rank-$k$ Eckart-Young approximation $A_k$, $\|A - A_k\|_F$, effective rank, $\kappa(A) = \sigma_1/\sigma_r$, and Frobenius energy fraction. |

---

## 2. Errors Discovered & Corrections Applied

| # | Defect Discovered | File | Correction & Mathematical Justification |
| :--- | :--- | :--- | :--- |
| **1** | `_ols_with_se` computed `np.linalg.pinv(X.T @ X)`, which squares the design matrix condition number ($\kappa(X^\top X) = \kappa(X)^2$), degrading floating-point accuracy on collinear degradation matrices $[1, L, L^2, F, W]$. | `backend/app/services/degradation.py` | Replaced normal-equation pseudoinverse with direct thin SVD of $X = U\Sigma V^\top$ (threshold $\tau = \max(n,p)\varepsilon_{\text{mach}}\sigma_1$): $\hat{\beta} = V_r^\top(U_r^\top y / s_r)$, covariance $\hat{\sigma}^2 V_r^\top \operatorname{diag}(s_r^{-2}) V_r$, and leverage $h_i = \sum_{j=1}^r U_{ij}^2$ without forming $X^\top X$. |
| **2** | 95% pointwise prediction interval used asymptotic Normal multiplier `1.96` regardless of sample size $n$ and degrees of freedom $\nu = n - p$, underestimating uncertainty on short F1 stints (e.g. $n=4, \nu=2 \implies 4.303$ vs $1.96$). | `backend/app/services/degradation.py` | Replaced `1.96` with exact finite-sample Student-$t$ critical value `scipy.stats.t.ppf(0.975, dof)` for $\nu > 0$ (converging to $1.96$ as $n\to\infty$), guarding $\nu \le 0$ cleanly. |
| **3** | Degradation fits reported only unadjusted $R^2$, hiding parameter overfitting in 5-parameter multivariate fits on small clean-lap counts. | `backend/app/services/degradation.py`, `TyreDegradationLab.tsx`, `types/index.ts` | Computed adjusted $R^2_{\text{adj}} = 1 - (1 - R^2)\frac{n - 1}{n - p}$ (`None` when $n \le p$) and displayed `Adj. R²` in `TyreDegradationLab.tsx` Model 1 and Model 2 badges. |
| **4** | `compute_driver_pca` used `np.corrcoef(Z, rowvar=False)`, dividing `0 / 0` when a selected feature (`stint_count` or `avg_track_temp`) had zero variance across drivers—emitting two NumPy `RuntimeWarning`s and zeroing correlation entries unevenly. | `backend/app/services/intelligence.py` | Standardized only columns with $\sigma_{\text{pop}} \ge 10^{-12}$, computed sample correlation matrix directly via $R = \frac{1}{N} Z^\top Z$, eliminating `0/0` warnings and verifying exact Eigen/SVD correspondence `eigen_svd_max_diff` ($\lambda_k = \sigma_k^2 / N$). |
| **5** | Module 8 `theory_of_equations_2` computed `lagrange_bound = 1.0 + max(nonzero_trailing)`—an exact copy of `cauchy_bound` (`1.0 + max(trailing)`), printing identical bounds in `Bounds (C / L / F)`. | `backend/app/mathematics/core.py` | Implemented genuine Lagrange sum bound $\max\left(1.0, \sum_{i=1}^n |c_{\text{norm}}[i]|\right)$ alongside Cauchy $1 + \max |a_i|$ and Fujiwara $2\max_i |a_{n-i}/(2 \text{ if } i=n \text{ else } 1)|^{1/i}$, plus `eval_bound = bound + 1.0` for boundary-safe Sturm sign counts. |
| **6** | Module 5 `lu` and Module 4 `change_of_basis` rejected invertible matrices using `abs(det) < 1e-12` / `1e-10` (wrongly rejecting well-conditioned small-scale matrices like $10^{-3}I_4$, whose $\det = 10^{-12}$ yet $\kappa = 1$) and multiplied by `inv(P)` explicitly. | `backend/app/mathematics/core.py` | Replaced determinant cutoffs with `np.linalg.matrix_rank(A) < n` (plus post-LU diagonal check $|U_{ii}| < 10^{-12}$) and computed $P^{-1} A P$ via `np.linalg.solve(P, A @ P)`. |
| **7** | Module 6 `eigen` did not numerically verify the eigenvector identity $A V = V \operatorname{diag}(\lambda)$, and modules lacked finite checks on `NaN`/`Inf` inputs. | `backend/app/mathematics/core.py` | Added `_validate_finite` guards across linear/polynomial functions (raising clear `ValueError`) and computed/logged `max_eigen_residual = ||A*V - V*diag(lambda)||_F` in Module 6. |

---

## 3. Independent Verification Examples (Observed Inputs & Outputs)

1. **Manual Simple OLS & Finite-Sample Student-$t$ Prediction Interval (`test_manual_ols_exact_and_student_t_prediction_interval`):**
   - Inputs: $x = [1, 2, 3, 4]$, $y = [2, 3, 5, 4]$.
   - Exact hand-calculated targets: $\hat{k} = 0.8$, $\hat{T}_0 = 1.5$, $\text{RSS} = 1.8$, $\text{TSS} = 5.0$, $R^2 = 0.64$, $R^2_{\text{adj}} = 0.46$, $\hat{\sigma} = \sqrt{0.9}$, $\text{SE}(k) = \sqrt{0.18}$, $\text{SE}(T_0) = \sqrt{1.35}$, and at $x = 1$ ($\nu = 2, h_1 = 0.7$): $h_{\text{PI}} = t_{0.975,2}\sqrt{0.9(1 + 0.7)} = 4.30265 \cdot 1.23693 = 5.3221$ (strictly wider than normal approximation $1.96 \cdot 1.23693$).
   - Observed result: Matched all analytical targets within $10^{-10}$.

2. **Live Session Degradation ($\text{VER}$, 2024 British GP, Simulated) via `/api/degradation`:**
   - Observed output: Overall Linear $R^2 = 0.027303$, $R^2_{\text{adj}} = 0.006157$; Multivariate OLS ($p = 5$) $R^2 = 0.790552$, $R^2_{\text{adj}} = 0.771069$.

3. **Eigenvalue Identity & PCA Equivalence (`test_pca_constant_feature_no_warning_and_eigen_svd_identity` & live endpoints):**
   - `POST /api/math/eigenvalues` on $A = \begin{bmatrix}4 & 1 \\ 2 & 3\end{bmatrix}$: observed `max_eigen_residual = 0.0` ($\|AV - V\operatorname{diag}(\lambda)\|_F = 0.0 < 10^{-10}$).
   - `GET /api/performance/pca?source=simulated&event=British Grand Prix`: observed `eigen_svd_max_diff = 0.0`, $\lambda_1 = 2.4001$, $\lambda_2 = 0.5703$, zero NumPy `RuntimeWarning` even with constant `stint_count` across drivers.

4. **Module 8 Classical Root Bounds & Module 5 Scaled Matrix LU:**
   - `POST /api/math/theory-equations-2` on $P(x) = x^3 + 3x^2 + 3x + 3$: observed `Bounds (C / L / F)` = `cauchy_bound: 4.0`, `lagrange_bound: 9.0`, `fujiwara_bound: 6.0`.
   - `POST /api/math/linear-systems` (`method="lu"`) on $A = 0.001\,I_4$, $b = [1, 2, 3, 4]$ ($\det A = 10^{-12}, \kappa(A)=1$): observed `solution = [1000.0, 2000.0, 3000.0, 4000.0]`, `residual_norm < 1e-10`.

5. **Analytical Physical Circle Curvature (`test_physical_circle_curvature_and_arc_length`):**
   - Circle of radius $R = 500\text{ m}$ projected in `(lon, lat)` around Silverstone: analytic perimeter $2\pi R = 3141.59\text{ m}$, analytic curvature $\kappa = 1/R = 0.00200\text{ m}^{-1}$.
   - Observed result: `physical_length_m` within `< 15.0m` (360-chord discretization), `max_curvature_inv_m` within `< 0.0003 m^-1`.

---

## 4. Ten-Module Syllabus Mapping & Genuinely Implemented vs Standalone Classification

| Module | Topic | Implementation File(s) | Analytics vs Standalone Engine | Formula & Output Status |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **Scalars & Vectors** | `core.py` (`vectors`), `Modules1to5.tsx`, `simulated.py` | **Both:** interactive engine (`/api/math/vectors`) + physical projection displacement vectors `(x_m, y_m)` | Norms, scaling, dot, cross ($\mathbb{R}^3$), angle, orthogonal projection implemented and verified. |
| **2** | **Vector Spaces** | `core.py` (`vector_spaces`), `Modules1to5.tsx` | **Standalone Interactive Module** (`/api/math/vector-spaces`) | QR-pivoted basis, independence, spanning, nullity, target span residual $\|Vc - w\|_2$ implemented and tested. |
| **3** | **Matrices & Determinants** | `core.py` (`matrices`), `intelligence.py` (`cov_mat`, `corr_mat`) | **Both:** interactive engine (`/api/math/matrices`) + analytics covariance/correlation/design matrices | Determinant, rank, nullity, trace, symmetry, inverse, addition, dimension-checked product verified. |
| **4** | **Linear Transformations** | `core.py` (`linear_transformations`), `CircuitIntelligence.tsx` | **Both:** interactive engine (`/api/math/linear-transformations`) + 2D homogeneous 3×3 SVG affine matrix `T*R*S*T` | Kernel (null space), orthonormal image basis, $T(v)$, composition, inverse, change-of-basis $P^{-1}AP$ verified. |
| **5** | **Linear Systems** | `core.py` (`gauss`, `lu`, `iterative`), `degradation.py` (`_ols_with_se`) | **Both:** interactive direct/iterative solvers (`/api/math/linear-systems`) + OLS normal/least-squares system | Gaussian, Gauss-Jordan RREF, $PA=LU$, Jacobi, Gauss-Seidel verified ($\|Ax-b\|_2$ checked). |
| **6** | **Eigenvalues & Eigenvectors** | `core.py` (`eigen`), `intelligence.py` (`compute_driver_pca`) | **Both:** interactive engine (`/api/math/eigenvalues`) + correlation-matrix PCA (`eigh(R)`) | Characteristic polynomial, $\lambda_i$, $v_i$, $\operatorname{tr}(A)$, $\det(A)$, and $\|AV - V\operatorname{diag}(\lambda)\|_F$ verified. |
| **7** | **Theory of Equations I** | `core.py` (`theory_of_equations_1`), `Modules6to10.tsx` | **Standalone Interactive Experiment** (`/api/math/theory-equations-1`; intentionally isolated from tyre OLS) | Roots, complete Vieta symmetric sums, translation, scaling, reciprocal, Tschirnhaus depression implemented and tested. |
| **8** | **Theory of Equations II** | `core.py` (`theory_of_equations_2`), `Modules6to10.tsx` | **Standalone Interactive Experiment** (`/api/math/theory-equations-2`) | Descartes' sign rule, Cauchy/Lagrange/Fujiwara bounds, and Sturm distinct-root isolation verified. |
| **9** | **Reciprocal Equations** | `core.py` (`reciprocal`), `Modules6to10.tsx` | **Standalone Interactive Experiment** + optional F1 harmonic mean speed ($\frac{n d}{\sum t_i}$) | Type I/II palindromic classification, $\pm 1$ deflation, $y = x + 1/x$ reduction, reciprocal pairs, and harmonic speed verified. |
| **10** | **Singular Value Decomposition (SVD)** | `core.py` (`svd`), `degradation.py` (`_ols_with_se`), `intelligence.py` (`compute_driver_pca`) | **Both:** interactive engine (`/api/math/svd`) + SVD OLS pseudoinverse + PCA on standardized $Z$ | Full orthogonal factors ($U^\top U = I$, $V^\top V = I$), Eckart-Young $A_k$, $\|A - A_k\|_F$, condition $\kappa$, energy fractions verified. |

### Genuinely Implemented Computations vs UI Labels / Illustrative Examples
- **Genuinely Computed (Numerical Backend Output):** Simple & multivariate OLS coefficients, standard errors, $R^2$, $R^2_{\text{adj}}$, MAD outlier masks, SVD pseudoinverse leverage & Student-$t$ prediction bands, Pearson correlation & sample covariance matrices, PCA Eigen & SVD decomposition, metric GeoJSON arc-length & discrete curvature $\kappa$, and all 10 Mathematics Engine endpoints (`/api/math/*`).
- **Clearly Labeled Illustrative / Deterministic Models:** Deterministic strategy race simulation (`/api/strategy/simulate` — labeled `SIMULATION ONLY` with fixed `-0.035 s/lap` fuel gain and fixed pit loss), simulated lap/telemetry fallback data (`source='simulated'`), and the "Load F1 Example" preset buttons in `Modules1to5.tsx` / `Modules6to10.tsx` (explicitly marked as standalone presets, separate from session data).

---

## 5. Test Results

| Check | Command | Outcome | Result Summary |
| :--- | :--- | :--- | :--- |
| **Backend unit & mathematical identity suite** | `.\.venv\Scripts\python.exe -m pytest -v` | **PASSED** | `43 passed, 1 warning in 13.51s` (0 failed; up from 39 baseline; eliminates both NumPy `RuntimeWarning`s cleanly; 4 new tests verify hand-OLS/Student-$t$, linear algebra identities, PCA/constant-feature warning freedom, and analytical circle curvature). |
| **Frontend TypeScript + Vite build** | `.\node_modules\.bin\tsc.cmd --noEmit && npm run build` | **PASSED** | Exit code `0`; `tsc` clean; `vite build` `✓ built in 10.14s` (`dist/assets/index-Bj-QIxso.js 952.99 kB`). |
| **Live FastAPI endpoint probes (`127.0.0.1:8000`)** | Live Python GET/POST checks | **PASSED** | `/api/degradation` returns `r2_adj`; `/api/performance/pca` returns `eigen_svd_max_diff: 0.0`; `/api/math/eigenvalues` returns `max_eigen_residual: 0.0`; `/api/math/theory-equations-2` returns `Bounds (C/L/F) = 4.0 / 9.0 / 6.0`; `/api/math/linear-systems` LU solves `0.001*I_4` (`residual_norm: 0.0`). |

---

## 6. Remaining Numerical Limitations

1. **In-Stint Collinearity ($L$ vs $F$):** Within a single tyre stint, tyre age $L_i$ and remaining-laps fuel proxy $F_i = N_{\text{total}} - \text{lap}_i$ satisfy $L_i + F_i = \text{const}$, causing exact rank deficiency ($\operatorname{rank}(X) < 5$) on single-stint multivariate regression; multi-stint sessions remain correlated ($L, L^2, F$) and rely on minimum-norm SVD + condition-number warnings.
2. **Sturm Repeated-Root Endpoint Caveat:** While Sturm counting on $[-B-1, B+1]$ handles repeated roots accurately when endpoints are not roots, evaluating a custom user interval `[interval_a, interval_b]` whose endpoint lands directly on a root of multiplicity $\ge 2$ without square-free deflation ($P / \gcd(P, P')$) may undercount that endpoint.
3. **Discrete GeoJSON Curvature Noise:** GeoJSON outlines represent discrete polyline vertices smoothed by a 5-point kernel (`[0.1, 0.2, 0.4, 0.2, 0.1]`); peak curvature values depend slightly on vertex spacing and smoothing kernel bandwidth.
4. **No Interactive Browser Screenshots in Phase 3:** Only `tsc --noEmit`, `vite build`, backend pytest, and live API HTTP probes ran (live Chrome DevTools `DevToolsActivePort` remained unavailable as noted in Phase 2).
