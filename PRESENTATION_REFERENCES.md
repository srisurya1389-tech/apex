# PRESENTATION REFERENCES — APEX TYRE LAB

All mathematical texts, Formula 1 data providers, open-source repositories, and software dependencies cited in `APEX_TYRE_LAB_MATHEMATICS_PROJECT.pptx` reflect verified sources used by the project.

---

## 1. Linear Algebra, Numerical Analysis & Regression Texts

1. **Strang, G.** *Introduction to Linear Algebra* (5th ed.). Wellesley-Cambridge Press. — Foundations for vector spaces, rank-nullity theorem, Gaussian/LU elimination, orthogonal projections, eigenvalues/eigenvectors, and SVD.
2. **Golub, G. H., & Van Loan, C. F.** *Matrix Computations* (4th ed.). Johns Hopkins University Press. — Condition number analysis ($\kappa(X^\top X) = \kappa(X)^2$), numerical stability of thin SVD least-squares (`_ols_with_se`), and pivoted QR factorization.
3. **Montgomery, D. C., Peck, E. A., & Vining, G. G.** *Introduction to Linear Regression Analysis*. Wiley. — Multivariate OLS design matrix formulation, Student-$t$ prediction intervals, leverage $h_i$, residual variance $\hat{\sigma}^2$, and adjusted $R^2_{\text{adj}}$.
4. **Classical Theory of Equations References** — Descartes' Rule of Signs, Vieta's elementary symmetric relations, Cauchy/Lagrange/Fujiwara root bounds, Sturm's theorem for distinct real root isolation, and reciprocal polynomial reduction ($y = x + 1/x$).

---

## 2. Formula 1 Data Sources & Circuit Geometry

1. **FastF1 Python Library** (`fastf1==3.4.4`) — MIT License. Official docs: `https://docs.fastf1.dev/` | Repository: `https://github.com/theOehrly/Fast-F1`. Used in `backend/app/data/fastf1_source.py` with local disk cache (`.fastf1-cache`).
2. **OpenF1 API** — Public Formula 1 timing/stint/pit/weather REST API (`https://api.openf1.org/v1`) | Repository: `https://github.com/br-g/openf1` (CC BY-NC-SA 4.0). Verified live in `backend/app/data/openf1_source.py` (`session_key = 9558`, 2024 British Grand Prix).
3. **bacinger/f1-circuits GeoJSON** — MIT License. Repository: `https://github.com/bacinger/f1-circuits`. Bundled track coordinate GeoJSONs under `backend/app/data/f1_circuits/` (`gb-1948` Silverstone, etc.).

---

## 3. Core Scientific & Full-Stack Software Libraries

1. **NumPy** (`2.1.3`) — Harris, C. R., et al. (2020). *Array programming with NumPy*. *Nature*, 585, 357–362.
2. **SciPy** (`1.14.1`) — Virtanen, P., et al. (2020). *SciPy 1.0: fundamental algorithms for scientific computing in Python*. *Nature Methods*, 17, 261–272. (Pivoted QR, LU, null space, Student-$t$ inverse CDF `scipy.stats.t.ppf`).
3. **Pandas** (`2.2.3`) — Tabular lap/stint dataframe manipulation and outlier filtering.
4. **FastAPI** (`0.115.6`), **Pydantic** (`2.10.4`), & **Uvicorn** (`0.34.0`) — Backend API schema validation and ASGI serving.
5. **SQLAlchemy** (`>=2.0.0`) & **psycopg** (`>=3.2.0`) — ORM persistence supporting local SQLite (`apex_lab.db`) and Supabase PostgreSQL 17 (`apex_tyre_lab` RLS schema).
6. **ReportLab** (`>=4.2.0`) — Vector PDF chart & engineering table generation (`backend/app/services/reporting.py`).
7. **React** (`18.3.1`), **TypeScript** (`5.6.3`), **Vite** (`6.0.3`), **Tailwind CSS** (`3.4.19`), **Recharts** (`2.15.0`), & **Lucide React** (`1.85.0`) — Interactive web dashboard frontend.
