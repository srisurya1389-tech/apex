"""Seeded simulated lap & telemetry generator. Every row is labelled source='simulated'."""

import zlib
import numpy as np
import pandas as pd
from app.services.circuits import DRIVERS, get_circuit, load_geojson_coords

DEG = {"SOFT": 0.12, "MEDIUM": 0.07, "HARD": 0.045}      # s per tyre-age lap (simulation input)
OFFSET = {"SOFT": -0.6, "MEDIUM": 0.0, "HARD": 0.5}

SESSION_STINT_OVERRIDES = {
    "FP1": (("HARD", 8), ("MEDIUM", 10), ("SOFT", 5)),
    "FP2": (("MEDIUM", 14), ("SOFT", 6)),
    "FP3": (("SOFT", 6), ("SOFT", 6)),
    "Q": (("SOFT", 4), ("SOFT", 4), ("SOFT", 4)),
    "S": (("MEDIUM", 18),),
    "SQ": (("MEDIUM", 4), ("SOFT", 4)),
}

# Circuit-specific telemetry profiles (base speed, corner characteristics)
CIRCUIT_TELEMETRY = {
    "British Grand Prix": {
        "length_km": 5.891,
        "corners": 18,
        "avg_speed": 230,
        "max_speed": 320,
        "straight_factor": 0.65,
    },
    "Bahrain Grand Prix": {
        "length_km": 5.412,
        "corners": 15,
        "avg_speed": 210,
        "max_speed": 330,
        "straight_factor": 0.60,
    },
    "Monaco Grand Prix": {
        "length_km": 3.337,
        "corners": 19,
        "avg_speed": 160,
        "max_speed": 290,
        "straight_factor": 0.35,
    },
    "Italian Grand Prix": {
        "length_km": 5.793,
        "corners": 11,
        "avg_speed": 250,
        "max_speed": 350,
        "straight_factor": 0.75,
    },
    "Belgian Grand Prix": {
        "length_km": 7.004,
        "corners": 19,
        "avg_speed": 235,
        "max_speed": 325,
        "straight_factor": 0.55,
    },
    "Japanese Grand Prix": {
        "length_km": 5.807,
        "corners": 18,
        "avg_speed": 220,
        "max_speed": 315,
        "straight_factor": 0.50,
    },
    "Australian Grand Prix": {
        "length_km": 5.278,
        "corners": 14,
        "avg_speed": 234,
        "max_speed": 325,
        "straight_factor": 0.62,
    },
    "Austrian Grand Prix": {
        "length_km": 4.318,
        "corners": 10,
        "avg_speed": 232,
        "max_speed": 322,
        "straight_factor": 0.68,
    },
    "Saudi Arabian Grand Prix": {
        "length_km": 6.174,
        "corners": 27,
        "avg_speed": 252,
        "max_speed": 334,
        "straight_factor": 0.72,
    },
    "Spanish Grand Prix": {
        "length_km": 4.657,
        "corners": 14,
        "avg_speed": 216,
        "max_speed": 320,
        "straight_factor": 0.56,
    },
    "Dutch Grand Prix": {
        "length_km": 4.259,
        "corners": 14,
        "avg_speed": 208,
        "max_speed": 312,
        "straight_factor": 0.50,
    },
    "Singapore Grand Prix": {
        "length_km": 4.940,
        "corners": 19,
        "avg_speed": 185,
        "max_speed": 310,
        "straight_factor": 0.42,
    },
    "United States Grand Prix": {
        "length_km": 5.513,
        "corners": 20,
        "avg_speed": 205,
        "max_speed": 326,
        "straight_factor": 0.55,
    },
    "Abu Dhabi Grand Prix": {
        "length_km": 5.281,
        "corners": 16,
        "avg_speed": 218,
        "max_speed": 324,
        "straight_factor": 0.60,
    },
}


def simulate_laps(
    race: str = "British Grand Prix",
    driver: str = "VER",
    total_laps: int | None = None,
    stints: tuple[tuple[str, int], ...] | None = None,
    season: int = 2024,
    session: str = "R",
) -> pd.DataFrame:
    circuit = get_circuit(race)
    drv = DRIVERS.get(driver, {"pace_delta": 0.0, "deg_factor": 1.0})
    resolved_stints = stints or SESSION_STINT_OVERRIDES.get(session, circuit["stints_default"])
    resolved_total = total_laps or sum(n for _, n in resolved_stints)
    base_lap = circuit["base_lap_s"] if stints is None else 90.0
    if session in ("Q", "SQ") and stints is None:
        base_lap -= 2.4
    elif session in ("FP1", "FP2", "FP3") and stints is None:
        base_lap -= 0.8
    deg_mult = circuit["deg_multiplier"] if stints is None else 1.0

    rng = np.random.default_rng(zlib.crc32(f"{season}{race}{session}{driver}".encode()))
    rows = []
    lap = 0
    pit_transition_laps = set()
    if stints is None and len(resolved_stints) > 1:
        acc = 0
        for _, n in resolved_stints[:-1]:
            acc += n
            pit_transition_laps.add(acc)
            pit_transition_laps.add(acc + 1)

    traffic_lap = (resolved_total // 3) if stints is None and resolved_total >= 20 else -1
    sc_lap = (resolved_total // 2 + 3) if stints is None and resolved_total >= 30 else -1

    for si, (comp, n) in enumerate(resolved_stints, 1):
        for age in range(1, n + 1):
            lap += 1
            fuel_effect = 0.035 * (resolved_total - lap)
            deg_effect = DEG[comp] * deg_mult * drv["deg_factor"] * age
            noise = rng.normal(0, 0.12)
            extra_spike = 0.0
            if lap in pit_transition_laps:
                extra_spike = 4.8 + float(rng.uniform(0.4, 1.5))
            elif lap == sc_lap:
                extra_spike = 12.5 + float(rng.uniform(0.5, 2.0))
            elif lap == traffic_lap:
                extra_spike = 2.9 + float(rng.uniform(0.2, 0.8))

            t = base_lap + drv["pace_delta"] + OFFSET[comp] + deg_effect + fuel_effect + noise + extra_spike
            track_temp = 28.0 + 0.02 * lap + rng.normal(0, 0.2)

            s1 = round(t * 0.31 + rng.normal(0, 0.03), 3)
            s2 = round(t * 0.41 + rng.normal(0, 0.04), 3)
            s3 = round(t - s1 - s2, 3)
            top_speed = round(318.0 - 0.18 * age + (1.5 if comp == "SOFT" else 0.0) + rng.normal(0, 0.9), 1)
            throttle_pct = round(min(99.0, max(58.0, 74.5 - 0.15 * age + rng.normal(0, 0.8))), 1)

            rows.append(
                dict(
                    lap=lap,
                    stint=si,
                    compound=comp,
                    tyre_age=age,
                    lap_time=round(t, 3),
                    track_temp=round(track_temp, 2),
                    sector_1=s1,
                    sector_2=s2,
                    sector_3=s3,
                    top_speed_kmh=top_speed,
                    full_throttle_pct=throttle_pct,
                    source="simulated",
                )
            )
    return pd.DataFrame(rows)


def _generate_track_profile(race: str, n_points: int = 100) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """Generate a realistic F1 track profile with straights and corners."""
    profile = CIRCUIT_TELEMETRY.get(race, CIRCUIT_TELEMETRY["British Grand Prix"])
    rng = np.random.default_rng(zlib.crc32(f"track_profile_{race}".encode()))

    # Generate distance array (0 to 1)
    dist = np.linspace(0, 1, n_points)

    # Create speed profile: high on straights, low in corners
    # Use sinusoidal variation to simulate track layout
    n_corners = profile["corners"]
    base_speed = profile["avg_speed"]
    max_speed = profile["max_speed"]
    straight_factor = profile["straight_factor"]

    # Speed profile with corner/straight alternation
    corner_phases = np.linspace(0, 2 * np.pi * n_corners, n_points)
    speed_variation = 0.5 * (1 + np.cos(corner_phases))  # 0 at corners, 1 on straights
    speed_profile = base_speed + (max_speed - base_speed) * (straight_factor * speed_variation + (1 - straight_factor) * 0.3)
    speed_profile += rng.normal(0, 5, n_points)

    # Throttle profile (correlates with speed)
    throttle_profile = np.clip(50 + 50 * speed_variation + rng.normal(0, 8, n_points), 0, 100)

    # Brake profile (inverse of throttle in corners)
    brake_profile = np.clip(100 * (1 - speed_variation) * 0.8 + rng.normal(0, 10, n_points), 0, 100)

    # RPM profile (correlates with speed)
    rpm_profile = np.clip(8000 + 4000 * speed_variation + rng.normal(0, 300, n_points), 2000, 12000)

    # Gear profile (1-8 based on speed)
    gear_profile = np.clip(1 + (speed_profile / max_speed) * 7 + rng.normal(0, 0.3, n_points), 1, 8)
    gear_profile = np.round(gear_profile).astype(int)

    return dist, speed_profile, throttle_profile, brake_profile, rpm_profile, gear_profile


def _generate_circuit_layout(race: str, n_points: int = 200) -> tuple[np.ndarray, np.ndarray, list[float], np.ndarray | None, str, dict[str, float]]:
    """
    Build normalized SVG track coordinates from real bacinger/f1-circuits GeoJSON.
    Physical arc-length resampling and metric curvature kappa (1/m) are computed in
    equirectangular meter coordinates BEFORE SVG normalization and Y-axis inversion.
    """
    coords = load_geojson_coords(race)
    sectors = [0.33, 0.66, 1.0]

    if coords and len(coords) >= 8:
        arr = np.array(coords, dtype=float)
        lons, lats = arr[:, 0], arr[:, 1]
        lat0 = np.radians(np.mean(lats))
        lon0 = np.mean(lons)
        earth_r = 6_371_000.0  # meters

        # Local equirectangular projection in physical meters (East = +x_m, North = +y_m)
        x_m = np.radians(lons - lon0) * earth_r * np.cos(lat0)
        y_m = np.radians(lats - np.mean(lats)) * earth_r

        # Arc-length resampling in physical meters
        diffs_m = np.sqrt(np.diff(x_m) ** 2 + np.diff(y_m) ** 2)
        s_m = np.concatenate([[0.0], np.cumsum(diffs_m)])
        total_m = float(s_m[-1])
        if total_m > 0:
            s_even = np.linspace(0.0, total_m, n_points)
            xm_even = np.interp(s_even, s_m, x_m)
            ym_even = np.interp(s_even, s_m, y_m)
            ds = total_m / max(n_points - 1, 1)
        else:
            xm_even, ym_even = x_m[:n_points], y_m[:n_points]
            ds = 1.0

        # Physical curvature kappa(s) in 1/m from metric coordinates (NEVER from normalized SVG coords)
        dx_ds = np.gradient(xm_even, ds)
        dy_ds = np.gradient(ym_even, ds)
        ddx_ds = np.gradient(dx_ds, ds)
        ddy_ds = np.gradient(dy_ds, ds)
        denom = np.power(dx_ds ** 2 + dy_ds ** 2 + 1e-10, 1.5)
        curv_m_inv = np.abs(dx_ds * ddy_ds - dy_ds * ddx_ds) / denom
        kernel = np.array([0.1, 0.2, 0.4, 0.2, 0.1])
        curv_smooth = np.convolve(np.pad(curv_m_inv, 2, mode="wrap"), kernel, mode="valid")
        c90 = float(np.percentile(curv_smooth, 90)) or 1.0
        straight_weight = np.clip(1.0 - curv_smooth / (c90 * 1.1), 0.05, 1.0)

        # Normalize to [0.06, 0.94] SVG viewport preserving 1:1 aspect ratio and North-up orientation
        x_min, x_max = float(xm_even.min()), float(xm_even.max())
        y_min, y_max = float(ym_even.min()), float(ym_even.max())
        span = max(x_max - x_min, y_max - y_min, 1e-9)
        scale_fit = 0.88 / span
        cx = (x_min + x_max) / 2.0
        cy = (y_min + y_max) / 2.0
        x_norm = 0.5 + (xm_even - cx) * scale_fit
        y_norm = 0.5 - (ym_even - cy) * scale_fit  # North (+y_m) points up (-y_svg)

        geom_metrics = {
            "physical_length_m": round(total_m, 1),
            "max_curvature_inv_m": round(float(curv_smooth.max()), 5),
        }
        return x_norm, y_norm, sectors, straight_weight, "bacinger/f1-circuits", geom_metrics

    profile = CIRCUIT_TELEMETRY.get(race, CIRCUIT_TELEMETRY["British Grand Prix"])
    rng = np.random.default_rng(zlib.crc32(f"circuit_layout_{race}".encode()))
    n_corners = profile["corners"]
    t = np.linspace(0, 2 * np.pi, n_points)
    radius = 0.5 + 0.3 * np.sin(n_corners * t) + 0.1 * rng.normal(0, 0.05, n_points)
    x = radius * np.cos(t) + 0.1 * np.sin(3 * t)
    y = radius * np.sin(t) * 0.8 + 0.1 * np.cos(5 * t)
    x_min, x_max = x.min(), x.max()
    y_min, y_max = y.min(), y.max()
    span = max(x_max - x_min, y_max - y_min, 1e-9)
    scale_fit = 0.88 / span
    x_norm = 0.5 + (x - (x_min + x_max) / 2.0) * scale_fit
    y_norm = 0.5 - (y - (y_min + y_max) / 2.0) * scale_fit
    return x_norm, y_norm, sectors, None, "parametric", {}


def simulate_telemetry(
    race: str = "British Grand Prix",
    driver: str = "VER",
    lap: int = 1,
    season: int = 2024,
    session: str = "R",
) -> dict:
    """Generate simulated telemetry data for a specific lap."""
    profile = CIRCUIT_TELEMETRY.get(race, CIRCUIT_TELEMETRY["British Grand Prix"])
    drv = DRIVERS.get(driver, {"pace_delta": 0.0, "deg_factor": 1.0})

    # Use seeded RNG for reproducibility
    rng = np.random.default_rng(zlib.crc32(f"{season}{race}{session}{driver}{lap}".encode()))

    n_points = 100
    dist = np.linspace(0, 1, n_points)

    # Base speed profile
    base_speed = profile["avg_speed"]
    max_speed = profile["max_speed"]
    straight_factor = profile["straight_factor"]
    n_corners = profile["corners"]

    corner_phases = np.linspace(0, 2 * np.pi * n_corners, n_points)
    speed_variation = 0.5 * (1 + np.cos(corner_phases))

    # Apply driver pace delta and tyre degradation
    pace_factor = 1.0 + drv["pace_delta"] / 100.0
    deg_factor = 1.0 - 0.001 * lap * drv["deg_factor"]  # Slight degradation over laps

    speed_profile = (base_speed + (max_speed - base_speed) * (straight_factor * speed_variation + (1 - straight_factor) * 0.3)) * pace_factor * deg_factor
    speed_profile += rng.normal(0, 3, n_points)
    speed_profile = np.clip(speed_profile, 50, max_speed + 20)

    # Throttle
    throttle_profile = np.clip(40 + 60 * speed_variation + rng.normal(0, 10, n_points), 0, 100)

    # Brake (high in corners)
    brake_profile = np.clip(80 * (1 - speed_variation) + rng.normal(0, 15, n_points), 0, 100)

    # RPM
    rpm_profile = np.clip(8000 + 4000 * speed_variation + rng.normal(0, 400, n_points), 2000, 12000)

    # Gear (1-8)
    gear_profile = np.clip(1 + (speed_profile / max_speed) * 7 + rng.normal(0, 0.3, n_points), 1, 8)
    gear_profile = np.round(gear_profile).astype(int)

    # Simulated DRS activation on high-speed low-brake straights
    drs_profile = [
        1 if (float(s) >= max_speed * 0.86 and float(b) < 12.0) else 0
        for s, b in zip(speed_profile, brake_profile)
    ]

    # Lap time estimate
    lap_time = profile["length_km"] * 3600 / np.mean(speed_profile)  # Rough estimate

    return {
        "distance": dist.tolist(),
        "speed_kmh": [float(v) for v in speed_profile],
        "throttle_pct": [float(v) for v in throttle_profile],
        "brake_pct": [float(v) for v in brake_profile],
        "rpm": [float(v) for v in rpm_profile],
        "gear": [int(v) for v in gear_profile],
        "drs": drs_profile,
        "available_channels": ["speed_kmh", "throttle_pct", "brake_pct", "rpm", "gear", "drs"],
        "lap_time": float(lap_time),
        "compound": "MEDIUM",  # Default
        "tyre_age": lap,
        "source": "simulated",
    }


def simulate_circuit_position(race: str = "British Grand Prix", driver: str = "VER", lap: int = 1) -> dict:
    """Generate circuit X,Y position data (using bacinger/f1-circuits GeoJSON when bundled) with curvature speed profile."""
    profile = CIRCUIT_TELEMETRY.get(race, CIRCUIT_TELEMETRY["British Grand Prix"])
    circ_meta = get_circuit(race)
    drv = DRIVERS.get(driver, {"pace_delta": 0.0, "deg_factor": 1.0})

    rng = np.random.default_rng(zlib.crc32(f"{race}{driver}{lap}".encode()))
    n_points = 200

    x_norm, y_norm, sectors, straight_weight, geom_source, geom_metrics = _generate_circuit_layout(race, n_points)

    dist = np.linspace(0, 1, n_points)
    base_speed = profile["avg_speed"]
    max_speed = profile["max_speed"]
    min_speed = max(75.0, base_speed * 0.48)
    pace_factor = 1.0 + drv["pace_delta"] / 100.0

    if straight_weight is not None:
        speed_profile = (min_speed + (max_speed - min_speed) * (straight_weight ** 0.7)) * pace_factor
    else:
        straight_factor = profile["straight_factor"]
        n_corners = profile["corners"]
        corner_phases = np.linspace(0, 2 * np.pi * n_corners, n_points)
        speed_variation = 0.5 * (1 + np.cos(corner_phases))
        speed_profile = (base_speed + (max_speed - base_speed) * (straight_factor * speed_variation + (1 - straight_factor) * 0.3)) * pace_factor

    speed_profile += rng.normal(0, 2.5, n_points)
    speed_profile = np.clip(speed_profile, 55, max_speed + 15)

    return {
        "x": x_norm.tolist(),
        "y": y_norm.tolist(),
        "distance": dist.tolist(),
        "speed_kmh": [float(v) for v in speed_profile],
        "sectors": sectors,
        "lap_time": float(profile["length_km"] * 3600 / np.mean(speed_profile)),
        "compound": "MEDIUM",
        "geojson_id": circ_meta.get("geojson_id"),
        "geometry_source": geom_source,
        **geom_metrics,
        "source": "simulated",
    }
