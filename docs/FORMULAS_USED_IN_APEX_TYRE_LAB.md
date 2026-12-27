# Formulas Used in APEX TYRE LAB

Every mathematical formula below was verified directly in the repository source code (`backend/app/` and `frontend/src/`). No theoretical or unused textbook formula is included.

---

## 1. Tyre Degradation, Regression & Outlier Statistics

### 1.1 Robust MAD Outlier Detection
- **Mathematical Expression:**
  $$\tilde{r} = \operatorname{median}(t_i), \quad \sigma_{\text{MAD}} = 1.4826 \cdot \operatorname{median}(|t_i - \tilde{r}|), \quad s = \max(\sigma_{\text{MAD}}, 0.5\text{ s})$$
  $$\text{Outlier if } |t_i - \tilde{r}| > 3.0 \cdot s \quad (\text{classified by } \Delta t = t_i - \tilde{r})$$
- **Related Syllabus Module:** Applied Statistics (supports OLS inputs in Module 10).
- **Source Code:** `backend/app/services/degradation.py`, `flag_outliers()` (lines 8–31).
- **Website Section:** Tyre Degradation Lab, Command Center, Performance Intelligence, Reports & Exports.
- **Inputs & Outputs:** Per-stint lap times $t_i$ $\to$ boolean outlier mask + reason (`Safety car / VSC spike` $\Delta t > 8\text{s}$, `Pit in/out lap` $\Delta t > 3.5\text{s}$, or `Traffic / anomaly (>3σ MAD)`).
- **F1 Application:** Prevents anomalous pit, traffic, or Safety Car laps from biasing fitted tyre degradation slopes $k$.

### 1.2 Simple & Multivariate Ordinary Least Squares via Thin SVD
- **Mathematical Expression:**
  $$\text{Simple model: } T(L) = T_0 + k L \qquad \text{Multivariate model: } T(L,F,W) = b_0 + b_1 L + b_2 L^2 + b_3 F + b_4 W$$
  $$X = U \Sigma V^\top, \quad \tau = \max(n, p)\varepsilon_{\text{mach}}\sigma_1, \quad \hat{\beta} = V_r^\top \left(\frac{U_r^\top y}{s_r}\right)$$
  $$(X^\top X)^+ = V_r^\top \operatorname{diag}(s_r^{-2}) V_r, \quad \hat{\sigma}^2 = \frac{1}{n - p}\sum_{i=1}^n (y_i - \hat{y}_i)^2, \quad \operatorname{SE}(\hat{\beta}_j) = \sqrt{\hat{\sigma}^2 [(X^\top X)^+]_{jj}}$$
- **Related Syllabus Module:** Module 10 (SVD Least-Squares), Module 2/3/4 (Rank & $\kappa(X)$).
- **Source Code:** `backend/app/services/degradation.py`, `_ols_with_se()` (L45–98), `fit_linear()` (L142–157), `fit_advanced()` (L160–241).
- **Website Section:** Tyre Degradation Lab, Command Center, Reports & Exports.
- **Inputs & Outputs:** Clean tyre age $L$, remaining-lap fuel proxy $F = N_{\text{max}} - \text{lap}_i$, track temperature $W$, lap times $y$ $\to$ coefficients $\hat{\beta}$, standard errors, condition number $\kappa(X)$, rank, and residuals $e = y - X\hat{\beta}$.
- **F1 Application:** Estimates per-compound degradation rate $k$ (s/lap) and separates fuel weight, track temperature, and quadratic late-stint wear without squaring the condition number ($\kappa(X)^2$).

### 1.3 Coefficient of Determination ($R^2$) & Adjusted $R^2_{\text{adj}}$
- **Mathematical Expression:**
  $$R^2 = 1 - \frac{\sum_{i=1}^n (y_i - \hat{y}_i)^2}{\sum_{i=1}^n (y_i - \bar{y})^2}, \qquad R^2_{\text{adj}} = 1 - (1 - R^2)\frac{n - 1}{n - p} \quad (n > p)$$
- **Related Syllabus Module:** Module 10 (Least-Squares goodness of fit).
- **Source Code:** `backend/app/services/degradation.py`, `_r2()` (L40–42), `_ols_with_se()` (L73–82); `frontend/src/utils/engineeringMath.ts` (L128–129).
- **Website Section:** Tyre Degradation Lab, Command Center, Reports & Exports.
- **Inputs & Outputs:** Measured lap times $y_i$, fitted values $\hat{y}_i$, sample size $n$, parameter count $p$ $\to$ dimensionless fit quality $[0, 1]$ (or negative adjusted value if overfitting).
- **F1 Application:** Quantifies how cleanly linear or multivariate wear explains observed lap-time evolution while penalizing 5-parameter overfitting on short stints.

### 1.4 Finite-Sample Student-$t$ 95% Prediction Interval & Forward Forecast
- **Mathematical Expression:**
  $$h_i = \sum_{j=1}^r U_{ij}^2 \text{ (in-sample)}, \qquad h_* = x_*^\top (X^\top X)^+ x_* \text{ (extrapolation } L^* = L_{\max} + 1\dots+5\text{)}$$
  $$\text{PI}_{95\%}(x) = \hat{y}(x) \pm t_{0.975,\,n-p} \cdot \hat{\sigma}\sqrt{1 + h(x)}$$
- **Related Syllabus Module:** Module 10 (SVD singular vector leverage $U_r, V_r$) + Finite-Sample Inference.
- **Source Code:** `backend/app/services/degradation.py`, `_ols_with_se()` (L65, 78–80), `forecast_linear()` (L101–139).
- **Website Section:** Tyre Degradation Lab (shaded band + +5-lap forecast table), Command Center, Reports & Exports.
- **Inputs & Outputs:** Leverage $h$, degrees of freedom $\nu = n - p$, `scipy.stats.t.ppf(0.975, dof)` $\to$ lower/upper 95% lap-time prediction bounds widening with tyre-age extrapolation.
- **F1 Application:** Shows genuine uncertainty margins when predicting future stint laps beyond observed rubber life.

### 1.5 Centered Quadratic Polynomial Fit via Gaussian Elimination
- **Mathematical Expression:**
  $$u_i = L_i - \bar{L}, \qquad (V^\top V)\alpha = V^\top y, \quad V_{i,:} = [1,\, u_i,\, u_i^2]$$
  $$c_2 = \alpha_2, \quad c_1 = \alpha_1 - 2\alpha_2\bar{L}, \quad c_0 = \alpha_0 - \alpha_1\bar{L} + \alpha_2\bar{L}^2 \implies \hat{T}(L) = c_0 + c_1 L + c_2 L^2$$
- **Related Syllabus Module:** Module 5 (Gaussian Elimination) & Module 7 (Quadratic Polynomial).
- **Source Code:** `frontend/src/utils/engineeringMath.ts`, `fitQuadraticPolynomial()` (L57–139).
- **Website Section:** Tyre Degradation Lab (`Poly L² Fit` overlay).
- **Inputs & Outputs:** Clean `(tyre_age, lap_time)` pairs ($n \ge 5$, $\ge 3$ unique ages) $\to$ polynomial coefficients $(c_0, c_1, c_2)$, $R^2$, and $R^2_{\text{adj}}$.
- **F1 Application:** Detects non-linear accelerating tyre thermal cliff ($c_2 > 0$) client-side.

### 1.6 Residual Error Metrics (`RMSE`, `MAE`, `Max |e|`, Mean Bias)
- **Mathematical Expression:**
  $$e_i = y_i - \hat{y}_i, \quad \text{RMSE} = \sqrt{\frac{1}{n}\sum_{i=1}^n e_i^2}, \quad \text{MAE} = \frac{1}{n}\sum_{i=1}^n |e_i|, \quad \bar{e} = \frac{1}{n}\sum_{i=1}^n e_i$$
- **Source Code:** `frontend/src/pages/TyreDegradationLab.tsx` (L755–786).
- **Website Section:** Tyre Degradation Lab (Residual Scatter card footer).
- **F1 Application:** Audits whether linear or multivariate fits leave systematic unmodelled bias across a race.

---

## 2. Multivariate Performance Intelligence, Eigenvalues, SVD & Clustering

### 2.1 Sample Covariance, Z-Score Standardization & Correlation Matrix
- **Mathematical Expression:**
  $$\Sigma = \frac{1}{N - 1}\tilde{X}^\top \tilde{X}, \qquad Z_{ij} = \begin{cases} \frac{X_{ij} - \mu_j}{\sigma_j} & \sigma_j \ge 10^{-12} \\ 0 & \text{otherwise} \end{cases}, \qquad R = \frac{1}{N} Z^\top Z$$
- **Related Syllabus Module:** Module 3 (Matrices, Transpose, Multiplication).
- **Source Code:** `backend/app/services/intelligence.py`, `compute_driver_pca()` (L158–170); `frontend/src/pages/PerformanceIntelligence.tsx` (`normalizedFeatures`, L149–179).
- **Website Section:** Performance Intelligence (Heatmap, Covariance table, Z-score table).
- **F1 Application:** Eliminates scale mismatch (e.g., 90s lap times vs 0.05 s/lap wear slopes) and prevents `0/0` NaN failure when all drivers share the same `stint_count`.

### 2.2 Symmetric Eigen-Decomposition & SVD Equivalence (PCA)
- **Mathematical Expression:**
  $$R v_k = \lambda_k v_k \quad (\text{via } \texttt{eigh}(R)), \qquad Z = U \Sigma V^\top \quad (\text{thin SVD})$$
  $$\text{Explained Variance Ratio}_k = \frac{\sigma_k^2}{\sum_j \sigma_j^2}, \qquad \max_k \left|\lambda_k - \frac{\sigma_k^2}{N}\right| \approx 0, \qquad \text{Scores} = U_{:,:2}\Sigma_{:2}$$
- **Related Syllabus Module:** Module 6 (Eigenvalues/Eigenvectors) & Module 10 (SVD & PCA Connections).
- **Source Code:** `backend/app/services/intelligence.py`, `compute_driver_pca()` (L171–226).
- **Website Section:** Performance Intelligence, Command Center (`DriverComparisonChart` data & insights).
- **F1 Application:** Reduces 2–7 driver metrics onto orthogonal principal axes (`PC1` pure speed vs `PC2` durability/stint management) and displays Eigenvalues alongside SVD singular values to verify mathematical equivalence.

### 2.3 Deterministic 2D $k$-Means Clustering in `(PC1, PC2)` Space
- **Mathematical Expression:**
  $$\arg\min_{c \in \{1..k\}} \|(p_{i,1}, p_{i,2}) - (\mu_{c,1}, \mu_{c,2})\|_2^2, \qquad \mu_c \leftarrow \frac{1}{|S_c|}\sum_{i \in S_c} (p_{i,1}, p_{i,2})$$
- **Source Code:** `frontend/src/utils/engineeringMath.ts`, `clusterDriversInPcaSpace()` (L268–339).
- **Website Section:** Performance Intelligence (Z-Score & PCA Clusters table).
- **F1 Application:** Groups F1 drivers into `Pace Leaders`, `Balanced Midfield`, and `Higher Wear / Tail`.

### 2.4 Session Pace Consistency Index (Command Center)
- **Mathematical Expression:**
  $$\mu = \frac{1}{n}\sum t_i, \quad \sigma = \sqrt{\frac{1}{n-1}\sum (t_i - \mu)^2}, \quad \text{CV} = 100\cdot\frac{\sigma}{\mu}, \quad \text{Score} = \operatorname{clamp}(100 - 4\,\text{CV}, 0, 100)$$
- **Source Code:** `frontend/src/pages/CommandCenter.tsx`, `commandInsights` (lines 124–133).
- **Website Section:** Command Center (Engineering Insights drawer).
- **F1 Application:** Summarizes lap-to-lap driver repeatability on a normalized 0–100 scale.

---

## 3. Telemetry Calculus, Signal Processing & Kinematics

### 3.1 Spatial Longitudinal Acceleration ($a_x = v\,\mathrm{d}v/\mathrm{d}s$)
- **Mathematical Expression:**
  $$a_x = \bar{v} \cdot \frac{v_1 - v_0}{\Delta s}, \qquad \bar{v} = \frac{v_0 + v_1}{2}, \quad v = \frac{\text{speed}_{\text{km/h}}}{3.6}, \quad G = \frac{|a_x|}{9.80665}$$
- **Source Code:** `backend/app/data/validation.py` (`compute_telemetry_physics`, L219–241); `frontend/src/utils/engineeringMath.ts` (`computeTelemetrySignalAnalytics`, L168–190).
- **Website Section:** Telemetry Lab (Kinematics KPIs & Engineering Insights).
- **F1 Application:** Estimates peak longitudinal braking and acceleration G-loads directly from distance-indexed telemetry speed traces.

### 3.2 Trapezoidal Integration for Lap Time ($\int \mathrm{d}s / v$)
- **Mathematical Expression:**
  $$T_{\text{est}} = \sum_{i=1}^{n-1} \frac{\Delta s_i}{\max\!\left(2.0,\, \frac{v_i + v_{i-1}}{2}\right)}$$
- **Source Code:** `frontend/src/utils/engineeringMath.ts`, `computeTelemetrySignalAnalytics()` (L175–183).
- **Website Section:** Telemetry Lab (Integral Lap-Time Check).
- **F1 Application:** Cross-checks discrete spatial speed traces against measured timing-loop lap times.

### 3.3 Centered Moving Average Signal Smoothing
- **Mathematical Expression:**
  $$\bar{x}_i = \frac{1}{|W_i|}\sum_{j \in [\max(0, i - \lfloor w/2 \rfloor),\, \min(n-1, i + \lfloor w/2 \rfloor)]} x_j, \quad w \in \{1, 5, 9\}$$
- **Source Code:** `frontend/src/utils/engineeringMath.ts`, `rollingMovingAverage()` (L27–46).
- **Website Section:** Telemetry Lab (Compare Filter `Raw` / `5-pt MA` / `9-pt MA`).
- **F1 Application:** Smooths high-frequency throttle, brake, and speed sensor noise without phase lag.

### 3.4 Sample Pearson Channel Correlation
- **Mathematical Expression:**
  $$r(X, Y) = \frac{\sum_{i=1}^n (x_i - \bar{x})(y_i - \bar{y})}{\sqrt{\sum_{i=1}^n (x_i - \bar{x})^2 \sum_{i=1}^n (y_i - \bar{y})^2}}$$
- **Source Code:** `frontend/src/utils/engineeringMath.ts`, `pearsonCorrelation()` (L3–25).
- **Website Section:** Telemetry Lab (`corr(Speed, Throttle)`, `corr(Speed, Brake)`).
- **F1 Application:** Measures pedal application synchronization and braking modulation efficiency.

---

## 4. Circuit Differential Geometry & 2D/3D Transformations

### 4.1 Equirectangular WGS-84 Metric Projection & Arc Length
- **Mathematical Expression:**
  $$x_m = R_\oplus \cos(\phi_0) \cdot \operatorname{rad}(\lambda - \lambda_0), \quad y_m = R_\oplus \cdot \operatorname{rad}(\phi - \bar{\phi}), \quad R_\oplus = 6{,}371{,}000\text{ m}$$
  $$s_k = \sum_{i=1}^k \sqrt{(x_{m,i} - x_{m,i-1})^2 + (y_{m,i} - y_{m,i-1})^2}$$
- **Related Syllabus Module:** Module 1 (Vector Projection, Euclidean Magnitude).
- **Source Code:** `backend/app/data/simulated.py`, `_generate_circuit_layout()` (L243–264).
- **Website Section:** Circuit Intelligence, Command Center (Replay & Circuit card).
- **F1 Application:** Measures authentic physical circuit lengths (m) from GeoJSON coordinates prior to SVG normalization.

### 4.2 Discrete Metric Curvature ($\kappa$)
- **Mathematical Expression:**
  $$\kappa(s) = \frac{\left|x'_m y''_m - y'_m x''_m\right|}{\left((x'_m)^2 + (y'_m)^2 + 10^{-10}\right)^{3/2}} \quad [\text{m}^{-1}]$$
  Smoothed by discrete convolution kernel $[0.1,\, 0.2,\, 0.4,\, 0.2,\, 0.1]$.
- **Related Syllabus Module:** Module 1 (2D Cross Product & Norm).
- **Source Code:** `backend/app/data/simulated.py`, `_generate_circuit_layout()` (L266–274).
- **Website Section:** Circuit Intelligence (`Peak κ` metadata & speed profile shaping).
- **F1 Application:** Computes local corner tightness ($\kappa_{\max}$ in $\text{m}^{-1}$) in true physical meters to shape realistic simulated cornering speeds.

### 4.3 Centered 2D Homogeneous Affine Transformation Matrix
- **Mathematical Expression:**
  $$M = T(0.5 + t_x,\, 0.5 + t_y) \cdot R(\theta) \cdot S(s, s) \cdot T(-0.5, -0.5)$$
  $$T(t_x, t_y) = \begin{bmatrix} 1 & 0 & t_x \\ 0 & 1 & t_y \\ 0 & 0 & 1 \end{bmatrix}, \quad R(\theta) = \begin{bmatrix} \cos\theta & -\sin\theta & 0 \\ \sin\theta & \cos\theta & 0 \\ 0 & 0 & 1 \end{bmatrix}, \quad S(s, s) = \begin{bmatrix} s & 0 & 0 \\ 0 & s & 0 \\ 0 & 0 & 1 \end{bmatrix}$$
- **Related Syllabus Module:** Module 3 (Matrix Multiplication) & Module 4 (Linear Transformation Matrix Representation).
- **Source Code:** `frontend/src/pages/CircuitIntelligence.tsx`, `multiplyMatrix`..`matrixToString` (L29–73) & composition effect (L189–197).
- **Website Section:** Circuit Intelligence (`Translate X/Y`, `Scale`, `Rotation` sliders).
- **F1 Application:** Interactively reorients and magnifies circuit maps around SVG center `(0.5, 0.5)` without deforming aspect ratio.

---

## 5. Strategy Optimization & Sensitivity Analysis

### 5.1 Deterministic Race-Time Cost Function & Pit-Loss Sensitivity
- **Mathematical Expression:**
  $$T_{\text{lap}}(l, c, \text{age}) = T_{\text{base}} + \Delta_{\text{comp}}(c) + k(c)\cdot\text{age} + 0.035\,(N_{\text{laps}} - l)$$
  $$J(S) = \sum_{l=1}^{N_{\text{laps}}} m_{\text{SC}}(l)\,T_{\text{lap}}(l, c_l, \text{age}_l) + \sum_{p=1}^{N_{\text{pit}}} \Delta_{\text{pit},p}, \qquad \Delta_{\text{pit,SC}} = 0.52\,\Delta_{\text{pit}}$$
  $$\text{Sensitivity: } J(S \mid \Delta_{\text{pit}} + \delta) = J_{\text{track}}(S) + N_{\text{pit}}(\Delta_{\text{pit}} + \delta), \quad \delta \in \{-4, -2, 0, +2, +4\}$$
- **Source Code:** `backend/app/services/strategy.py`, `simulate()` (L6–66), `compute_crossover_deltas()` (L69–82); `frontend/src/pages/StrategySimulator.tsx` (`sensitivityRows`, L267–283).
- **Website Section:** Strategy Simulator, Command Center (`KeyInsightsCard` preview), Reports & Exports (PDF Section 5).
- **F1 Application:** Compares 1-stop vs 2-stop vs 3-stop race times, undercut/overcut crossover laps, Safety Car pit discounts, and pit-loss robustness (`SIMULATION ONLY`).

---

## 6. Standalone Backend Syllabus Kernel Formulas (`core.py` & `reporting.py` PDF)

These formulas execute in `backend/app/mathematics/core.py` (tested in `backend/tests/test_core.py`, reachable via `/api/math/*`; 7 of them run during **Reports & Exports** PDF generation in `_default_math_snapshot()`):

| Formula Name | Mathematical Expression | Module | Source Location | Executed in Active 7-Page UI? |
| :--- | :--- | :---: | :--- | :--- |
| **Vector Norm, Angle, Projection & Cross** | $\|a\|_2$, $\arccos\!\frac{a\cdot b}{\|a\|\|b\|}$, $\frac{a\cdot b}{\|b\|^2}b$, $a \times b$ | 1 | `core.py`: `vectors()` (L76–132) | Applied in 3D/Geometry; full CLI/API output backend-only |
| **Pivoted-QR Basis & Span Residual** | $M P = Q R$, $\min_c \|Vc - w\|_2 < 10^{-7}$ | 2 | `core.py`: `vector_spaces()` (L138–215) | Backend API only (OLS uses `matrix_rank`) |
| **Determinant, Trace & Explicit Inverse** | $\det(A)$, $\operatorname{tr}(A)$, $A^{-1}$ ($|\det| > 10^{-12}$) | 3 | `core.py`: `matrices()` (L221–278) | `reporting.py` PDF Section 6 + Backend API |
| **Kernel, Image & Similarity Change of Basis** | $\ker(T)$, $\operatorname{im}(T)$, $\operatorname{rank}+\operatorname{nullity}=n$, $P^{-1}AP$ | 4 | `core.py`: `linear_transformations()` (L284–378) | Backend API only (`CircuitIntelligence` uses 3×3 $T\cdot R\cdot S\cdot T^{-1}$) |
| **Gaussian / Gauss-Jordan RREF, $PA=LU$, Jacobi & Gauss-Seidel** | $[A \mid b] \to \text{RREF}$, $L y = P^\top b, U x = y$, $x_i^{(k+1)} = \frac{b_i - \sum_{j\neq i} a_{ij}x_j}{a_{ii}}$ | 5 | `core.py`: `gauss()` (L384), `lu()` (L438), `iterative()` (L476) | `fitQuadraticPolynomial()` (Gaussian) live in UI; Gauss-Seidel in PDF Section 6; LU/Jacobi backend-only |
| **Characteristic Polynomial & Spectral Residual** | $p(\lambda) = \det(A - \lambda I)$, $\|AV - V\operatorname{diag}(\lambda)\|_F$ | 6 | `core.py`: `eigen()` (L544–583) | `eigh(R)` live in PCA UI; `eigen()` in PDF Section 6 |
| **Vieta Elementary Symmetric Relations** | $e_k = \sum r_{i_1}\cdots r_{i_k} = (-1)^k \frac{a_{n-k}}{a_n}$ | 7 | `core.py`: `theory_of_equations_1()` (L589–707) | `reporting.py` PDF Section 6 + Backend API |
| **Taylor Translation, Tschirnhaus Depression, Descartes, Bounds & Sturm** | $Q(y)=P(y-h)$, $x = y - \frac{a_{n-1}}{n a_n}$, Cauchy/Lagrange/Fujiwara bounds, Sturm $V(a)-V(b)$ | 8 | `core.py`: `_taylor_translate()` (L28), `theory_of_equations_1()` (L651), `theory_of_equations_2()` (L718–834) | `reporting.py` PDF Section 6 (`sturm`) + Backend API |
| **Type I/II Reciprocal Reduction & Harmonic Race Speed** | $y = x + \frac{1}{x}$, $ay^2 + by + (d - 2a) = 0$, $v_{\text{harm}} = \frac{n d}{\sum t_i}$ | 9 | `core.py`: `reciprocal()` (L840–950) | `reporting.py` PDF Section 6 + Backend API |
| **Eckart-Young Rank-$k$ SVD & Energy Retention** | $A_k = \sum_{i=1}^k \sigma_i u_i v_i^\top$, $\kappa = \frac{\sigma_1}{\sigma_r}$, $E_k = \frac{\sum_{i=1}^k \sigma_i^2}{\sum \sigma_j^2}$ | 10 | `core.py`: `svd()` (L956–999) | SVD OLS & PCA live in UI; Eckart-Young $A_k$ in PDF Section 6 & Backend API |
