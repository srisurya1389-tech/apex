"""Performance Intelligence: driver/compound comparisons, distributions, correlation, covariance & PCA (Eigen + SVD)."""

import numpy as np
import pandas as pd
from app.services import degradation
from app.services.circuits import DRIVERS

ALL_FEATURES = [
    "avg_lap_time",
    "pace_std",
    "deg_slope_k",
    "mean_tyre_age",
    "stint_count",
    "best_lap_time",
    "avg_track_temp",
]

DEFAULT_FEATURES = [
    "avg_lap_time",
    "pace_std",
    "deg_slope_k",
    "mean_tyre_age",
    "stint_count",
]

FEATURE_LABELS = {
    "avg_lap_time": "average lap time",
    "pace_std": "lap-time consistency (std dev)",
    "deg_slope_k": "degradation slope k",
    "mean_tyre_age": "mean tyre age",
    "stint_count": "number of stints",
    "best_lap_time": "best lap time",
    "avg_track_temp": "average track temperature",
}


def compute_driver_pca(
    driver_frames: dict[str, tuple[pd.DataFrame, str]],
    variables: list[str] | None = None,
) -> dict:
    """
    Compute driver/compound comparisons, distributions, covariance, correlation, and PCA
    via both Eigen-decomposition of the correlation matrix and SVD of standardized Z.
    """
    if variables:
        selected = [v.strip() for v in variables if v.strip() in ALL_FEATURES]
    else:
        selected = list(DEFAULT_FEATURES)

    # Preserve unique order
    selected = list(dict.fromkeys(selected))
    if len(selected) < 2:
        raise ValueError("Select at least 2 valid variables for PCA and correlation analysis.")

    driver_summary = []
    feature_rows = []
    codes = []
    sources = set()
    cleaned_frames: dict[str, pd.DataFrame] = {}

    for code, (df, src) in driver_frames.items():
        if df.empty:
            continue
        clean_df = degradation.clean(df)
        cleaned_frames[code] = clean_df
        analysis = degradation.analyse(df, exclude_outliers=True)
        per = analysis["per_compound_linear"]
        weighted_k = (
            float(np.mean([v["k"] for v in per.values()]))
            if per
            else float(analysis["advanced"]["coef"].get("b1_age", 0.0))
        )
        temp_mean = clean_df["track_temp"].dropna().mean()
        metric_map = {
            "avg_lap_time": round(float(clean_df["lap_time"].mean()), 3),
            "pace_std": round(float(clean_df["lap_time"].std(ddof=0)), 3),
            "deg_slope_k": round(weighted_k, 4),
            "mean_tyre_age": round(float(clean_df["tyre_age"].mean()), 2),
            "stint_count": int(clean_df["stint"].nunique()),
            "best_lap_time": round(float(clean_df["lap_time"].min()), 3),
            "avg_track_temp": round(float(temp_mean) if pd.notna(temp_mean) else 30.0, 2),
        }
        info = DRIVERS.get(code, {"name": code, "team": "F1"})
        driver_summary.append(
            {
                "driver": code,
                "name": info["name"],
                "team": info["team"],
                "n_laps": int(len(clean_df)),
                **metric_map,
            }
        )
        feature_rows.append([float(metric_map[f]) for f in selected])
        codes.append(code)
        sources.add(src)

    if len(feature_rows) < 2:
        raise ValueError("Need at least 2 drivers to compute PCA.")

    # Compound comparison & distributions across all cleaned laps
    combined = pd.concat(
        [cdf.assign(driver=code) for code, cdf in cleaned_frames.items()],
        ignore_index=True,
    )
    compound_summary = []
    for comp, grp in combined.groupby("compound"):
        vals = grp["lap_time"].values.astype(float)
        compound_summary.append(
            {
                "compound": str(comp),
                "laps": int(len(vals)),
                "mean_lap_time": round(float(np.mean(vals)), 3),
                "median_lap_time": round(float(np.median(vals)), 3),
                "best_lap_time": round(float(np.min(vals)), 3),
                "std_lap_time": round(float(np.std(vals, ddof=0)), 3),
                "q25": round(float(np.percentile(vals, 25)), 3),
                "q75": round(float(np.percentile(vals, 75)), 3),
            }
        )

    # Lap-time histogram distributions (shared bins across session)
    all_times = combined["lap_time"].values.astype(float)
    hist_counts, bin_edges = np.histogram(all_times, bins=10)
    histogram_bins = []
    top_drivers = codes[:4]
    compounds_present = sorted(combined["compound"].unique().tolist())
    for i in range(len(hist_counts)):
        lo, hi = float(bin_edges[i]), float(bin_edges[i + 1])
        row: dict = {
            "bin": f"{lo:.1f}-{hi:.1f}s",
            "bin_mid": round((lo + hi) / 2, 2),
            "all_laps": int(hist_counts[i]),
        }
        for dcode in top_drivers:
            dvals = cleaned_frames[dcode]["lap_time"].values.astype(float)
            mask = (dvals >= lo) & (dvals <= hi if i == len(hist_counts) - 1 else dvals < hi)
            row[dcode] = int(mask.sum())
        for comp in compounds_present:
            cvals = combined[combined["compound"] == comp]["lap_time"].values.astype(float)
            mask = (cvals >= lo) & (cvals <= hi if i == len(hist_counts) - 1 else cvals < hi)
            row[comp] = int(mask.sum())
        histogram_bins.append(row)

    driver_box_stats = []
    for dcode, cdf in cleaned_frames.items():
        vals = cdf["lap_time"].values.astype(float)
        driver_box_stats.append(
            {
                "driver": dcode,
                "min": round(float(np.min(vals)), 3),
                "q25": round(float(np.percentile(vals, 25)), 3),
                "median": round(float(np.median(vals)), 3),
                "q75": round(float(np.percentile(vals, 75)), 3),
                "max": round(float(np.max(vals)), 3),
                "mean": round(float(np.mean(vals)), 3),
                "std": round(float(np.std(vals, ddof=0)), 3),
            }
        )

    # Covariance & Correlation Matrices (zero-variance safe standardization without 0/0 warnings)
    X = np.array(feature_rows, dtype=float)
    n_obs = X.shape[0]
    cov_mat = np.cov(X, rowvar=False, ddof=1)
    means = X.mean(axis=0)
    stds = X.std(axis=0, ddof=0)
    Z = np.zeros_like(X, dtype=float)
    active_cols = stds >= 1e-12
    Z[:, active_cols] = (X[:, active_cols] - means[active_cols]) / stds[active_cols]

    # Sample correlation matrix R = (Z^T Z) / N avoids 0/0 division on constant features
    corr_mat = (Z.T @ Z) / n_obs

    # PCA Method 1: Eigenvalues & Eigenvectors of the correlation matrix R = (Z^T Z)/N
    eigvals_raw, eigvecs_raw = np.linalg.eigh(corr_mat)
    order = np.argsort(eigvals_raw)[::-1]
    eigvals = np.clip(eigvals_raw[order], 0.0, None)
    eigvecs = eigvecs_raw[:, order]

    # PCA Method 2: SVD on standardized matrix Z (satisfies lambda_k = sigma_k^2 / N)
    U, s, Vt = np.linalg.svd(Z, full_matrices=False)
    total_var = float((s ** 2).sum()) or 1.0
    explained = [float((sv ** 2) / total_var) for sv in s]
    k_cmp = min(len(eigvals), len(s))
    eigen_svd_max_diff = float(np.max(np.abs(eigvals[:k_cmp] - (s[:k_cmp] ** 2) / n_obs))) if k_cmp else 0.0
    cumulative = []
    acc = 0.0
    for ev in explained:
        acc += ev
        cumulative.append(round(acc, 4))

    scores = U[:, :2] * s[:2]

    points = []
    for idx, code in enumerate(codes):
        info = DRIVERS.get(code, {"name": code, "team": "F1"})
        summary = driver_summary[idx]
        points.append(
            {
                "driver": code,
                "name": info["name"],
                "team": info["team"],
                "pc1": round(float(scores[idx, 0]), 4),
                "pc2": round(float(scores[idx, 1]) if scores.shape[1] > 1 else 0.0, 4),
                "metrics": {
                    "avg_lap_time": summary["avg_lap_time"],
                    "pace_std": summary["pace_std"],
                    "deg_slope_k": summary["deg_slope_k"],
                    "mean_tyre_age": summary["mean_tyre_age"],
                    "stint_count": summary["stint_count"],
                    "best_lap_time": summary["best_lap_time"],
                    "avg_track_temp": summary["avg_track_temp"],
                },
            }
        )

    loadings = []
    for f_idx, fname in enumerate(selected):
        loadings.append(
            {
                "feature": fname,
                "pc1": round(float(Vt[0, f_idx]), 4),
                "pc2": round(float(Vt[1, f_idx]) if Vt.shape[0] > 1 else 0.0, 4),
                "eigvec_1": round(float(eigvecs[f_idx, 0]), 4),
                "eigvec_2": round(float(eigvecs[f_idx, 1]) if eigvecs.shape[1] > 1 else 0.0, 4),
            }
        )

    # Plain-English explanations
    top_pc1 = max(loadings, key=lambda l: abs(l["pc1"]))
    top_pc2 = max(loadings, key=lambda l: abs(l["pc2"]))

    best_pair = None
    best_r = 0.0
    for i in range(len(selected)):
        for j in range(i + 1, len(selected)):
            r_val = float(corr_mat[i, j])
            if abs(r_val) >= abs(best_r):
                best_r = r_val
                best_pair = (selected[i], selected[j], r_val)

    fastest_drv = min(driver_summary, key=lambda d: d["avg_lap_time"])
    most_consistent_drv = min(driver_summary, key=lambda d: d["pace_std"])
    best_comp = min(compound_summary, key=lambda c: c["mean_lap_time"]) if compound_summary else None

    explanations = {
        "pc1": (
            f"PC1 captures {explained[0] * 100:.1f}% of total session variance (λ₁ = {eigvals[0]:.3f}, σ₁ = {s[0]:.3f}), "
            f"driven most strongly by {FEATURE_LABELS.get(top_pc1['feature'], top_pc1['feature'])} (loading {top_pc1['pc1']:+.2f})."
        ),
        "pc2": (
            f"PC2 captures {(explained[1] * 100 if len(explained) > 1 else 0.0):.1f}% of variance "
            f"(λ₂ = {(eigvals[1] if len(eigvals) > 1 else 0.0):.3f}, σ₂ = {(s[1] if len(s) > 1 else 0.0):.3f}), "
            f"most aligned with {FEATURE_LABELS.get(top_pc2['feature'], top_pc2['feature'])} (loading {top_pc2['pc2']:+.2f})."
        ),
        "correlation": (
            f"Strongest correlation is between {FEATURE_LABELS.get(best_pair[0], best_pair[0])} and "
            f"{FEATURE_LABELS.get(best_pair[1], best_pair[1])} (r = {best_pair[2]:+.2f})."
            if best_pair
            else "Select multiple variables to inspect pairwise correlation."
        ),
        "drivers": (
            f"{fastest_drv['driver']} leads average clean pace ({fastest_drv['avg_lap_time']:.3f}s), "
            f"while {most_consistent_drv['driver']} shows the tightest lap-to-lap spread (σ = {most_consistent_drv['pace_std']:.3f}s)."
        ),
        "compounds": (
            f"{best_comp['compound']} achieved the quickest mean pace ({best_comp['mean_lap_time']:.3f}s across {best_comp['laps']} clean laps)."
            if best_comp
            else "No compound breakdown available."
        ),
    }

    return {
        "source": next(iter(sources)) if len(sources) == 1 else "mixed",
        "label": "Calculated PCA (Eigen-decomposition & SVD) on cleaned session metrics",
        "available_features": ALL_FEATURES,
        "features": selected,
        "explained_variance_ratio": [round(v, 4) for v in explained],
        "cumulative_variance": cumulative,
        "eigenvalues": [round(float(v), 4) for v in eigvals],
        "svd_singular_values": [round(float(v), 4) for v in s],
        "eigen_svd_max_diff": round(eigen_svd_max_diff, 10),
        "eigenvectors": [[round(float(val), 4) for val in row] for row in eigvecs.tolist()],
        "covariance_matrix": {
            "variables": selected,
            "matrix": [[round(float(val), 4) for val in row] for row in cov_mat.tolist()],
        },
        "correlation_matrix": {
            "variables": selected,
            "matrix": [[round(float(val), 4) for val in row] for row in corr_mat.tolist()],
        },
        "driver_summary": driver_summary,
        "compound_summary": compound_summary,
        "distributions": {
            "histogram": histogram_bins,
            "drivers": top_drivers,
            "compounds": compounds_present,
            "driver_box_stats": driver_box_stats,
        },
        "points": points,
        "loadings": loadings,
        "explanations": explanations,
    }
