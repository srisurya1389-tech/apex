"""Tyre degradation regression models (linear & multivariate quadratic), outlier filtering, SEs & residuals."""

import numpy as np
import pandas as pd
from scipy.stats import t as student_t


def flag_outliers(df: pd.DataFrame) -> tuple[pd.DataFrame, pd.Series, pd.Series]:
    """Identify pit, safety-car, and traffic outliers (>3 robust MAD sigmas from stint median)."""
    if df.empty:
        return df, pd.Series(dtype=bool), pd.Series(dtype=object)

    is_outlier = pd.Series(False, index=df.index)
    reason = pd.Series("normal", index=df.index, dtype=object)

    for _, g in df.groupby("stint"):
        m = g.lap_time.median()
        mad = float((g.lap_time - m).abs().median()) * 1.4826
        scale = mad if mad > 0.05 else 0.5
        mask = (g.lap_time - m).abs() > 3.0 * scale
        is_outlier.loc[g.index] = mask
        for idx in g.index[mask]:
            delta = float(df.loc[idx, "lap_time"] - m)
            if delta > 8.0:
                reason.loc[idx] = "Safety car / VSC spike"
            elif delta > 3.5:
                reason.loc[idx] = "Pit in/out lap"
            else:
                reason.loc[idx] = "Traffic / anomaly (>3σ MAD)"

    return df[~is_outlier].copy(), is_outlier, reason


def clean(df: pd.DataFrame) -> pd.DataFrame:
    """Drop outliers (>3 robust sigmas from stint median): traffic, safety cars, pit laps."""
    cleaned, _, _ = flag_outliers(df)
    return cleaned if not cleaned.empty else df


def _r2(y: np.ndarray, yhat: np.ndarray) -> float:
    ss = float(((y - y.mean()) ** 2).sum())
    return float(1.0 - ((y - yhat) ** 2).sum() / ss) if ss else 0.0


def _ols_with_se(X: np.ndarray, y: np.ndarray) -> dict:
    """
    Solve min ||X b - y||_2 via thin SVD of X (avoiding X^T X conditioning square),
    and compute heteroskedastic-free OLS standard errors, adjusted R^2, and exact
    finite-sample Student-t 95% pointwise prediction interval half-widths.
    """
    n, p = X.shape
    U, s, Vt = np.linalg.svd(X, full_matrices=False)
    tol = max(n, p) * np.finfo(float).eps * (s[0] if len(s) else 1.0)
    mask = s > tol

    if np.any(mask):
        U_r = U[:, mask]
        s_r = s[mask]
        Vt_r = Vt[mask, :]
        b = Vt_r.T @ ((U_r.T @ y) / s_r)
        # (X^T X)^+ = V_r diag(s_r^-2) V_r^T computed directly from singular values of X
        v_scaled = Vt_r.T / s_r
        xtx_pinv_diag = np.sum(v_scaled ** 2, axis=1)
        leverage = np.sum(U_r ** 2, axis=1)
    else:
        b = np.zeros(p, dtype=float)
        xtx_pinv_diag = np.zeros(p, dtype=float)
        leverage = np.zeros(n, dtype=float)

    yhat = X @ b
    resid = y - yhat
    dof = n - p
    r2_val = _r2(y, yhat)

    if dof > 0:
        sigma2 = float((resid ** 2).sum() / dof)
        se = np.sqrt(np.clip(sigma2 * xtx_pinv_diag, 0.0, None))
        t_crit = float(student_t.ppf(0.975, dof))
        pred_se = np.sqrt(np.clip(sigma2 * (1.0 + leverage), 0.0, None))
        band_half = t_crit * pred_se
        r2_adj = float(1.0 - (1.0 - r2_val) * (n - 1) / dof) if n > 1 else r2_val
    else:
        sigma2 = 0.0
        se = np.zeros(p, dtype=float)
        band_half = np.zeros(n, dtype=float)
        r2_adj = None

    return {
        "b": b,
        "se": se,
        "yhat": yhat,
        "resid": resid,
        "r2": r2_val,
        "r2_adj": r2_adj,
        "sigma": float(np.sqrt(sigma2)),
        "band_half": band_half,
        "_xtx_pinv": (Vt_r.T / (s_r ** 2)) @ Vt_r if np.any(mask) else np.zeros((p, p), dtype=float),
        "_dof": dof,
        "_sigma2": sigma2,
    }


def forecast_linear(age: np.ndarray, t: np.ndarray, horizon: int = 5) -> list[dict]:
    """
    Forward OLS projection for future tyre ages L* in [max(L)+1, max(L)+horizon]
    with widening finite-sample 95% Student-t prediction intervals.
    """
    age_arr = np.asarray(age, dtype=float)
    t_arr = np.asarray(t, dtype=float)
    if len(age_arr) < 3 or horizon <= 0:
        return []
    X = np.column_stack([np.ones(len(age_arr)), age_arr])
    res = _ols_with_se(X, t_arr)
    dof = int(res["_dof"])
    if dof <= 0:
        return []
    t_crit = float(student_t.ppf(0.975, dof))
    xtx_pinv = res["_xtx_pinv"]
    sigma2 = float(res["_sigma2"])
    b = res["b"]
    max_age = int(np.max(age_arr))
    out = []
    for step in range(1, horizon + 1):
        target_age = max_age + step
        x_star = np.array([1.0, float(target_age)])
        pred = float(x_star @ b)
        lev = float(x_star @ xtx_pinv @ x_star)
        half = float(t_crit * np.sqrt(max(0.0, sigma2 * (1.0 + lev))))
        out.append(
            {
                "tyre_age": target_age,
                "predicted_lap_time": round(pred, 3),
                "band_low": round(pred - half, 3),
                "band_high": round(pred + half, 3),
                "half_width": round(half, 3),
                "label": "Model-Estimated Forward Projection",
            }
        )
    return out


def fit_linear(age: np.ndarray, t: np.ndarray) -> dict:
    age_arr = np.asarray(age, dtype=float)
    t_arr = np.asarray(t, dtype=float)
    X = np.column_stack([np.ones(len(age_arr)), age_arr])
    res = _ols_with_se(X, t_arr)
    return {
        "T0": float(res["b"][0]),
        "k": float(res["b"][1]),
        "T0_se": float(res["se"][0]),
        "k_se": float(res["se"][1]),
        "r2": float(res["r2"]),
        "r2_adj": float(res["r2_adj"]) if res["r2_adj"] is not None else None,
        "sigma": float(res["sigma"]),
        "n": int(len(t_arr)),
        "yhat": res["yhat"].tolist(),
        "band_half": res["band_half"].tolist(),
    }


def fit_advanced(df: pd.DataFrame, total_laps: int | None = None) -> dict:
    """
    Multivariate OLS: T = b0 + b1*L + b2*L^2 + b3*F + b4*W.
    Requires n > p (at least 6 observations for 5 parameters) to avoid exact-fit zero-residual artifacts.
    """
    n = len(df)
    p = 5
    names = ["b0", "b1_age", "b2_age2", "b3_fuel_proxy", "b4_track_temp"]

    if n == 0:
        return {
            "coef": {},
            "se": {},
            "r2": 0.0,
            "r2_adj": None,
            "sigma": None,
            "condition_number": None,
            "rank": 0,
            "n_obs": 0,
            "n_params": p,
            "insufficient_samples": True,
            "rank_deficient": True,
            "yhat": [],
            "residuals": [],
            "warning": "No observations available for multivariate OLS regression.",
        }

    total = total_laps or int(df.lap.max())
    L = df.tyre_age.values.astype(float)
    temp_mean = df.track_temp.mean()
    temp_fill = float(temp_mean) if pd.notna(temp_mean) else 30.0
    W = df.track_temp.fillna(temp_fill).values.astype(float)
    F = (total - df.lap.values).astype(float)

    X = np.column_stack([np.ones(n), L, L ** 2, F, W])
    y = df.lap_time.values.astype(float)
    rank = int(np.linalg.matrix_rank(X))

    if n <= p:
        y_mean = float(y.mean())
        return {
            "coef": {},
            "se": {},
            "r2": 0.0,
            "r2_adj": None,
            "sigma": None,
            "condition_number": None,
            "rank": rank,
            "n_obs": int(n),
            "n_params": p,
            "insufficient_samples": True,
            "rank_deficient": True,
            "yhat": [y_mean] * n,
            "residuals": [round(float(v - y_mean), 4) for v in y],
            "warning": (
                f"Insufficient observations (n={n} <= p={p} parameters): multivariate OLS requires at least "
                f"{p + 1} clean laps to estimate 5 parameters and residual uncertainty."
            ),
        }

    res = _ols_with_se(X, y)
    cond_raw = float(np.linalg.cond(X))
    cond = round(cond_raw, 1) if np.isfinite(cond_raw) and cond_raw < 1e15 else 1e15
    rank_deficient = rank < p

    if rank_deficient:
        warning = (
            f"Collinearity warning: Design matrix is rank-deficient (rank(X) = {rank}/{p}, κ(X) = {cond:.1f}). "
            f"Within a stint, tyre age (L) and remaining-fuel proxy (F) are linearly dependent; individual "
            f"coefficients and standard errors are indicative only."
        )
    else:
        warning = (
            f"Collinearity warning: Tyre age (L), quadratic age (L²), and fuel-remaining proxy (F) move together "
            f"within a stint (κ(X) = {cond:.1f}). Individual coefficients and standard errors are indicative only."
        )

    return {
        "coef": dict(zip(names, map(float, res["b"]))),
        "se": dict(zip(names, map(float, res["se"]))),
        "r2": float(res["r2"]),
        "r2_adj": float(res["r2_adj"]) if res["r2_adj"] is not None else None,
        "sigma": float(res["sigma"]),
        "condition_number": cond,
        "rank": rank,
        "n_obs": int(n),
        "n_params": p,
        "insufficient_samples": False,
        "rank_deficient": rank_deficient,
        "yhat": res["yhat"].tolist(),
        "residuals": res["resid"].tolist(),
        "warning": warning,
    }


def analyse(df: pd.DataFrame, exclude_outliers: bool = True, source: str = "simulated") -> dict:
    assumptions = [
        "Measured vs Model-Estimated: Lap times are measured observations (or seeded simulation outputs); T0, k, b0..b4, R², prediction bands, and residuals are OLS model estimates.",
        "Linear Model (T = T0 + kL): Assumes lap time changes linearly with tyre age L within a compound. Because fuel burns off each lap, apparent slope k blends tyre wear with fuel-weight gain (~-0.035s/lap).",
        "Multivariate Model (T = b0 + b1L + b2L² + b3F + b4W): Adds quadratic wear L², remaining-laps fuel proxy F, and track temperature W. Requires n > 5 observations; within a single stint L and F are strongly collinear.",
        "Outlier Filtering: Pit in/out laps, safety-car/VSC laps, and heavy traffic spikes (>3 robust MAD sigmas from stint median) are flagged and excluded by default so anomalous laps do not distort slopes.",
        "Prediction Band: Shaded 95% Student-t prediction interval ± t_{0.975, n-p} · sqrt(σ²(1 + xᵀ(XᵀX)⁺x)) uses each compound's own OLS variance and finite-sample degrees of freedom ν = n - p.",
    ]

    if df.empty:
        return {
            "n_laps": 0,
            "n_used": 0,
            "n_outliers": 0,
            "exclude_outliers": bool(exclude_outliers),
            "empty_filter": True,
            "overall_linear": None,
            "per_compound_linear": {},
            "compound_forecasts": {},
            "per_stint_linear": [],
            "advanced": fit_advanced(df),
            "series": [],
            "laps_table": [],
            "source": source,
            "note": "No laps match the selected filters.",
            "assumptions": assumptions,
        }

    clean_df, is_outlier, reason = flag_outliers(df)
    used_df = clean_df if (exclude_outliers and not clean_df.empty) else df.copy()

    per_comp = {}
    compound_forecasts = {}
    # Store compound-specific predicted value and Student-t prediction interval half-width keyed by original DataFrame index
    comp_predictions: dict[object, tuple[float, float]] = {}
    for comp, g in used_df.groupby("compound"):
        if len(g) >= 2:
            fit = fit_linear(g.tyre_age.values, g.lap_time.values)
            per_comp[str(comp)] = {k: v for k, v in fit.items() if k not in ("yhat", "band_half")}
            for row_idx, pred_val, bh in zip(g.index, fit["yhat"], fit["band_half"]):
                comp_predictions[row_idx] = (float(pred_val), float(bh))
            if len(g) >= 3:
                compound_forecasts[str(comp)] = forecast_linear(g.tyre_age.values, g.lap_time.values, horizon=5)

    per_stint = []
    for stint_id, g in used_df.groupby("stint"):
        if len(g) >= 2:
            fit = fit_linear(g.tyre_age.values, g.lap_time.values)
            per_stint.append(
                {
                    "stint": int(stint_id),
                    "compound": str(g["compound"].iloc[0]),
                    "T0": fit["T0"],
                    "k": fit["k"],
                    "T0_se": fit["T0_se"],
                    "k_se": fit["k_se"],
                    "r2": fit["r2"],
                    "n": fit["n"],
                }
            )

    overall_lin = (
        fit_linear(used_df.tyre_age.values, used_df.lap_time.values)
        if len(used_df) >= 2
        else {
            "T0": float(used_df.lap_time.mean()),
            "k": 0.0,
            "T0_se": 0.0,
            "k_se": 0.0,
            "r2": 0.0,
            "sigma": 0.0,
            "n": len(used_df),
            "yhat": [float(used_df.lap_time.mean())] * len(used_df),
            "band_half": [0.0] * len(used_df),
        }
    )
    adv_full = fit_advanced(used_df, total_laps=int(df.lap.max()))

    series = []
    for idx, row in enumerate(used_df.itertuples()):
        comp_name = str(row.compound)
        # Use each compound's own fitted prediction & prediction interval when available
        if row.Index in comp_predictions:
            lin_pred, band_half = comp_predictions[row.Index]
        else:
            lin_pred = overall_lin["yhat"][idx]
            band_half = overall_lin["band_half"][idx]

        adv_pred = adv_full["yhat"][idx] if idx < len(adv_full["yhat"]) else lin_pred
        meas = float(row.lap_time)
        series.append(
            {
                "lap": int(row.lap),
                "stint": int(row.stint),
                "compound": comp_name,
                "tyre_age": int(row.tyre_age),
                "measured_lap_time": round(meas, 3),
                "linear_pred": round(float(lin_pred), 3),
                "linear_band_low": round(float(lin_pred - band_half), 3),
                "linear_band_high": round(float(lin_pred + band_half), 3),
                "advanced_pred": round(float(adv_pred), 3),
                "residual_linear": round(meas - float(lin_pred), 3),
                "residual_advanced": round(meas - float(adv_pred), 3),
                "is_outlier": bool(is_outlier.loc[row.Index]),
                "outlier_reason": str(reason.loc[row.Index]),
            }
        )

    laps_table = []
    for row in df.itertuples():
        laps_table.append(
            {
                "lap": int(row.lap),
                "tyre_age": int(row.tyre_age),
                "lap_time": round(float(row.lap_time), 3),
                "compound": str(row.compound),
                "stint": int(row.stint),
                "is_outlier": bool(is_outlier.loc[row.Index]),
                "outlier_reason": str(reason.loc[row.Index]),
            }
        )

    src_val = str(df.source.iloc[0]) if "source" in df.columns and len(df) else source
    return {
        "n_laps": int(len(df)),
        "n_used": int(len(used_df)),
        "n_outliers": int(is_outlier.sum()),
        "exclude_outliers": bool(exclude_outliers),
        "empty_filter": False,
        "overall_linear": {k: v for k, v in overall_lin.items() if k not in ("yhat", "band_half")},
        "per_compound_linear": per_comp,
        "compound_forecasts": compound_forecasts,
        "per_stint_linear": per_stint,
        "advanced": {k: v for k, v in adv_full.items() if k not in ("yhat", "residuals")},
        "series": series,
        "laps_table": laps_table,
        "source": src_val,
        "note": "Slope k is measured lap-time change per tyre-age lap; it also includes fuel burn, track evolution and traffic. It is not pure tyre wear.",
        "assumptions": assumptions,
    }
