"""Incoming F1 data validation, unit normalization, and anomaly sanitization layer."""

from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd

VALID_COMPOUNDS = {"SOFT", "MEDIUM", "HARD", "INTERMEDIATE", "WET"}
COMPOUND_ALIASES = {
    "S": "SOFT",
    "SOFT": "SOFT",
    "M": "MEDIUM",
    "MED": "MEDIUM",
    "MEDIUM": "MEDIUM",
    "H": "HARD",
    "HARD": "HARD",
    "I": "INTERMEDIATE",
    "INT": "INTERMEDIATE",
    "INTER": "INTERMEDIATE",
    "INTERMEDIATE": "INTERMEDIATE",
    "W": "WET",
    "WET": "WET",
}

MIN_PLAUSIBLE_LAP_S = 25.0
MAX_PLAUSIBLE_LAP_S = 600.0
MIN_TRACK_TEMP_C = -20.0
MAX_TRACK_TEMP_C = 80.0
MIN_AIR_TEMP_C = -30.0
MAX_AIR_TEMP_C = 65.0
MAX_SPEED_KMH = 420.0


def normalize_compound(value: Any, *, allow_unknown: bool = False) -> str | None:
    """Normalize compound labels without turning NaN/None into a literal 'nan' compound."""
    if value is None or pd.isna(value):
        return "UNKNOWN" if allow_unknown else None
    raw = str(value).strip().upper()
    if raw in ("", "NAN", "NONE", "NAT", "NULL", "UNKNOWN"):
        return "UNKNOWN" if allow_unknown else None
    if raw in COMPOUND_ALIASES:
        return COMPOUND_ALIASES[raw]
    return raw if raw in VALID_COMPOUNDS else ("UNKNOWN" if allow_unknown else None)


def _to_seconds(series: pd.Series) -> pd.Series:
    """Convert numeric seconds, Timedelta, or mixed object series into float seconds."""
    if pd.api.types.is_timedelta64_dtype(series):
        return series.dt.total_seconds()
    if series.dtype == object:
        converted = [
            v.total_seconds() if hasattr(v, "total_seconds") else v
            for v in series.tolist()
        ]
        return pd.to_numeric(pd.Series(converted, index=series.index), errors="coerce")
    return pd.to_numeric(series, errors="coerce")


def validate_lap_dataframe(
    df: pd.DataFrame,
    *,
    expected_source: str | None = None,
) -> tuple[pd.DataFrame, dict[str, int]]:
    """
    Validate and sanitize lap-level F1 records without inventing missing historical values.
    Checks missing keys, duplicate lap numbers, unit conversion, compound validity, and physical bounds.
    """
    report = {
        "input_rows": int(len(df)),
        "valid_rows": 0,
        "dropped_missing": 0,
        "dropped_implausible": 0,
        "dropped_duplicates": 0,
        "nullified_sensors": 0,
    }
    if df.empty:
        return df.copy(), report

    out = df.copy()
    for col in ("lap", "stint", "tyre_age", "lap_time", "compound"):
        if col not in out.columns:
            raise ValueError(f"Incoming lap dataset missing required column '{col}'.")

    out["lap"] = pd.to_numeric(out["lap"], errors="coerce")
    out["stint"] = pd.to_numeric(out["stint"], errors="coerce")
    out["tyre_age"] = pd.to_numeric(out["tyre_age"], errors="coerce")
    out["lap_time"] = _to_seconds(out["lap_time"])
    out["compound"] = out["compound"].map(lambda c: normalize_compound(c, allow_unknown=False))

    missing_mask = (
        out["lap"].isna()
        | out["stint"].isna()
        | out["tyre_age"].isna()
        | out["lap_time"].isna()
        | out["compound"].isna()
    )
    report["dropped_missing"] = int(missing_mask.sum())
    out = out[~missing_mask].copy()
    if out.empty:
        return out, report

    # Physical bounds on core timing & stint counters
    plausible_mask = (
        (out["lap"] >= 1)
        & (out["lap"] <= 200)
        & (out["stint"] >= 1)
        & (out["stint"] <= 20)
        & (out["tyre_age"] >= 0)
        & (out["tyre_age"] <= 200)
        & (out["lap_time"] >= MIN_PLAUSIBLE_LAP_S)
        & (out["lap_time"] <= MAX_PLAUSIBLE_LAP_S)
        & np.isfinite(out["lap_time"])
    )
    report["dropped_implausible"] = int((~plausible_mask).sum())
    out = out[plausible_mask].copy()
    if out.empty:
        return out, report

    out["lap"] = out["lap"].astype(int)
    out["stint"] = out["stint"].astype(int)
    out["tyre_age"] = out["tyre_age"].astype(int)
    out["lap_time"] = out["lap_time"].astype(float)

    # Deduplicate lap numbers deterministically
    before_dup = len(out)
    out = out.sort_values("lap").drop_duplicates(subset=["lap"], keep="first").reset_index(drop=True)
    report["dropped_duplicates"] = int(before_dup - len(out))

    # Optional telemetry/weather fields: nullify implausible sensor spikes instead of fabricating defaults
    nullified = 0
    if "track_temp" in out.columns:
        out["track_temp"] = pd.to_numeric(out["track_temp"], errors="coerce")
        bad_temp = out["track_temp"].notna() & (
            (out["track_temp"] < MIN_TRACK_TEMP_C) | (out["track_temp"] > MAX_TRACK_TEMP_C)
        )
        nullified += int(bad_temp.sum())
        out.loc[bad_temp, "track_temp"] = np.nan

    for sec_col in ("sector_1", "sector_2", "sector_3"):
        if sec_col in out.columns:
            out[sec_col] = _to_seconds(out[sec_col])
            bad_sec = out[sec_col].notna() & ((out[sec_col] <= 0.0) | (out[sec_col] > MAX_PLAUSIBLE_LAP_S))
            nullified += int(bad_sec.sum())
            out.loc[bad_sec, sec_col] = np.nan

    if "top_speed_kmh" in out.columns:
        out["top_speed_kmh"] = pd.to_numeric(out["top_speed_kmh"], errors="coerce")
        bad_spd = out["top_speed_kmh"].notna() & ((out["top_speed_kmh"] <= 40.0) | (out["top_speed_kmh"] > MAX_SPEED_KMH))
        nullified += int(bad_spd.sum())
        out.loc[bad_spd, "top_speed_kmh"] = np.nan

    if "full_throttle_pct" in out.columns:
        out["full_throttle_pct"] = pd.to_numeric(out["full_throttle_pct"], errors="coerce")
        bad_thr = out["full_throttle_pct"].notna() & ((out["full_throttle_pct"] < 0.0) | (out["full_throttle_pct"] > 100.0))
        nullified += int(bad_thr.sum())
        out.loc[bad_thr, "full_throttle_pct"] = np.nan

    if expected_source:
        out["source"] = expected_source
    elif "source" not in out.columns:
        out["source"] = "unknown"

    report["nullified_sensors"] = nullified
    report["valid_rows"] = int(len(out))
    return out, report


def validate_telemetry_payload(payload: dict[str, Any]) -> dict[str, Any]:
    """
    Validate lap telemetry channels against physical limits and consistent sample alignment.
    Preserves None for missing/unavailable channels rather than inventing zeros.
    """
    dist = payload.get("distance") or []
    n = len(dist)
    bounds = {
        "speed_kmh": (0.0, MAX_SPEED_KMH, False),
        "throttle_pct": (0.0, 100.0, False),
        "brake_pct": (0.0, 100.0, False),
        "rpm": (0.0, 20000.0, False),
        "gear": (0.0, 8.0, True),
        "drs": (0.0, 14.0, True),
    }

    cleaned = dict(payload)
    available: list[str] = []
    for ch, (lo, hi, is_int) in bounds.items():
        arr = payload.get(ch)
        if not isinstance(arr, list) or len(arr) != n:
            cleaned[ch] = None
            continue
        sanitized: list[float | int | None] = []
        valid_count = 0
        for v in arr:
            if v is None:
                sanitized.append(None)
                continue
            try:
                num = float(v)
            except (TypeError, ValueError):
                sanitized.append(None)
                continue
            if not np.isfinite(num) or num < lo or num > hi:
                sanitized.append(None)
            else:
                sanitized.append(int(round(num)) if is_int else num)
                valid_count += 1
        if valid_count == 0:
            cleaned[ch] = None
        else:
            cleaned[ch] = sanitized
            available.append(ch)

    cleaned["available_channels"] = available
    lt = cleaned.get("lap_time")
    if lt is not None and (not np.isfinite(float(lt)) or float(lt) < MIN_PLAUSIBLE_LAP_S or float(lt) > MAX_PLAUSIBLE_LAP_S):
        cleaned["lap_time"] = None
    if cleaned.get("compound") is not None:
        cleaned["compound"] = normalize_compound(cleaned["compound"], allow_unknown=True)
    return cleaned


def compute_telemetry_physics(payload: dict[str, Any], length_km: float = 5.0) -> dict[str, Any]:
    """
    Compute longitudinal kinematics and aero/braking metrics directly from validated telemetry arrays:
    a = v * dv / ds (m/s^2) -> peak braking G, longest continuous braking zone (m), min apex speed, DRS usage %.
    Returns None for any metric whose required channel is unavailable.
    """
    dist = payload.get("distance") or []
    speeds = payload.get("speed_kmh")
    brakes = payload.get("brake_pct")
    drs = payload.get("drs")

    track_m = max(1000.0, float(length_km) * 1000.0)
    valid_speeds = [float(v) for v in (speeds or []) if v is not None and np.isfinite(v)]
    max_speed = round(max(valid_speeds), 1) if valid_speeds else None
    min_corner_speed = round(min(valid_speeds), 1) if valid_speeds else None

    peak_braking_g: float | None = None
    if isinstance(speeds, list) and len(speeds) == len(dist) and len(dist) >= 2:
        decel_gs: list[float] = []
        for i in range(1, len(dist)):
            v0, v1 = speeds[i - 1], speeds[i]
            d0, d1 = dist[i - 1], dist[i]
            if v0 is None or v1 is None or d0 is None or d1 is None:
                continue
            ds_m = (float(d1) - float(d0)) * track_m
            if ds_m <= 1.0:
                continue
            v0_ms = float(v0) / 3.6
            v1_ms = float(v1) / 3.6
            if v1_ms < v0_ms:
                v_avg = 0.5 * (v0_ms + v1_ms)
                accel = ((v1_ms - v0_ms) / ds_m) * v_avg
                g_val = abs(accel) / 9.80665
                if 0.0 < g_val <= 8.5:
                    decel_gs.append(g_val)
        if decel_gs:
            peak_braking_g = round(max(decel_gs), 2)

    longest_brake_m: float | None = None
    if isinstance(brakes, list) and len(brakes) == len(dist) and len(dist) >= 2:
        max_zone = 0.0
        cur_start: float | None = None
        for idx, b in enumerate(brakes):
            d_m = float(dist[idx]) * track_m
            active = b is not None and float(b) >= 25.0
            if active and cur_start is None:
                cur_start = d_m
            elif not active and cur_start is not None:
                max_zone = max(max_zone, d_m - cur_start)
                cur_start = None
        if cur_start is not None:
            max_zone = max(max_zone, track_m - cur_start)
        longest_brake_m = round(max_zone, 1)

    drs_active_pct: float | None = None
    if isinstance(drs, list) and drs:
        valid_drs = [int(v) for v in drs if v is not None]
        if valid_drs:
            open_cnt = sum(1 for v in valid_drs if v == 1 or v >= 10)
            drs_active_pct = round((open_cnt / len(valid_drs)) * 100.0, 1)

    return {
        "max_speed_kmh": max_speed,
        "min_corner_speed_kmh": min_corner_speed,
        "peak_braking_g": peak_braking_g,
        "longest_braking_distance_m": longest_brake_m,
        "drs_active_pct": drs_active_pct,
    }


def validate_openf1_records(
    *,
    stints_raw: list[dict[str, Any]],
    laps_raw: list[dict[str, Any]],
    pits_raw: list[dict[str, Any]],
    weather_latest: dict[str, Any],
) -> dict[str, Any]:
    """Validate and sanitize OpenF1 stints, laps, pit stops, and weather records."""
    stints = []
    for idx, s in enumerate(stints_raw):
        stint_num = int(s.get("stint_number") or (idx + 1))
        lap_start = s.get("lap_start")
        lap_end = s.get("lap_end")
        if lap_start is None or lap_end is None:
            continue
        ls, le = int(lap_start), int(lap_end)
        if ls < 1 or le < ls:
            continue
        comp = normalize_compound(s.get("compound"), allow_unknown=True) or "UNKNOWN"
        age_start = max(0, int(s.get("tyre_age_at_start") or 0))
        stints.append(
            {
                "stint": stint_num,
                "compound": comp,
                "lap_start": ls,
                "lap_end": le,
                "tyre_age_at_start": age_start,
            }
        )
    stints.sort(key=lambda x: (x["stint"], x["lap_start"]))

    seen_laps: set[int] = set()
    clean_laps = []
    for raw in laps_raw:
        lap_num = raw.get("lap_number")
        dur = raw.get("lap_duration")
        if lap_num is None or dur is None:
            continue
        try:
            ln = int(lap_num)
            lt = float(dur)
        except (TypeError, ValueError):
            continue
        if ln < 1 or ln in seen_laps or not np.isfinite(lt) or lt < MIN_PLAUSIBLE_LAP_S or lt > MAX_PLAUSIBLE_LAP_S:
            continue
        seen_laps.add(ln)

        def _opt_sec(key: str) -> float | None:
            val = raw.get(key)
            if val is None:
                return None
            try:
                f = float(val)
                return f if np.isfinite(f) and 0.0 < f <= MAX_PLAUSIBLE_LAP_S else None
            except (TypeError, ValueError):
                return None

        def _opt_speed(key: str) -> float | None:
            val = raw.get(key)
            if val is None:
                return None
            try:
                f = float(val)
                return f if np.isfinite(f) and 40.0 <= f <= MAX_SPEED_KMH else None
            except (TypeError, ValueError):
                return None

        clean_laps.append(
            {
                "lap": ln,
                "lap_time": lt,
                "sector_1": _opt_sec("duration_sector_1"),
                "sector_2": _opt_sec("duration_sector_2"),
                "sector_3": _opt_sec("duration_sector_3"),
                "i1_speed": _opt_speed("i1_speed"),
                "i2_speed": _opt_speed("i2_speed"),
                "st_speed": _opt_speed("st_speed"),
                "is_pit_out": bool(raw.get("is_pit_out_lap", False)),
            }
        )
    clean_laps.sort(key=lambda x: x["lap"])

    clean_pits = []
    for p in pits_raw:
        ln_raw = p.get("lap_number")
        if ln_raw is None:
            continue
        ln = int(ln_raw)
        if ln < 1:
            continue
        pit_dur = p.get("pit_duration")
        lane_dur = p.get("lane_duration")
        pit_ok = float(pit_dur) if pit_dur is not None and 0.0 <= float(pit_dur) <= 300.0 else None
        lane_ok = float(lane_dur) if lane_dur is not None and 0.0 <= float(lane_dur) <= 300.0 else None
        clean_pits.append({"lap": ln, "pit_duration": pit_ok, "lane_duration": lane_ok})
    clean_pits.sort(key=lambda x: x["lap"])

    def _opt_range(val: Any, lo: float, hi: float) -> float | None:
        if val is None:
            return None
        try:
            f = float(val)
            return f if np.isfinite(f) and lo <= f <= hi else None
        except (TypeError, ValueError):
            return None

    weather = {
        "track_temp": _opt_range(weather_latest.get("track_temperature"), MIN_TRACK_TEMP_C, MAX_TRACK_TEMP_C),
        "air_temp": _opt_range(weather_latest.get("air_temperature"), MIN_AIR_TEMP_C, MAX_AIR_TEMP_C),
        "humidity": _opt_range(weather_latest.get("humidity"), 0.0, 100.0),
        "rainfall": _opt_range(weather_latest.get("rainfall"), 0.0, 50.0),
        "wind_speed": _opt_range(weather_latest.get("wind_speed"), 0.0, 100.0),
    }
    return {"stints": stints, "laps": clean_laps, "pit_stops": clean_pits, "weather": weather}
