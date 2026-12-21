"""Real data via FastF1 with disk cache and explicit error classification."""

import os
import pandas as pd
import numpy as np


from app.data.validation import validate_lap_dataframe, validate_telemetry_payload


class OfflineNetworkError(RuntimeError):
    """Raised when FastF1 is not installed or cannot reach upstream F1 data."""


class MissingDataError(ValueError):
    """Raised when FastF1 session loaded but requested driver/laps are missing."""


class InvalidSessionError(ValueError):
    """Raised when season, event, or session identifier is invalid."""


def _is_data_not_loaded(exc: Exception) -> bool:
    return exc.__class__.__name__ == "DataNotLoadedError" or "not been loaded" in str(exc).lower()


def _enable_cache():
    try:
        import fastf1
    except ModuleNotFoundError as exc:
        raise OfflineNetworkError("FastF1 package is not installed in the backend environment.") from exc

    default_cache = "/tmp/.fastf1-cache" if os.environ.get("VERCEL") else ".fastf1-cache"
    cache = os.environ.get("FASTF1_CACHE", default_cache)
    os.makedirs(cache, exist_ok=True)
    fastf1.Cache.enable_cache(cache)
    return fastf1


def load_laps(season: int, event: str, session: str, driver: str) -> pd.DataFrame:
    fastf1 = _enable_cache()

    try:
        s = fastf1.get_session(season, event, session)
        s.load(telemetry=False, messages=False)
    except ValueError as exc:
        raise InvalidSessionError(f"Invalid session or event '{season} {event} ({session})': {exc}") from exc
    except Exception as exc:
        msg = str(exc)
        low = msg.lower()
        if any(k in low for k in ("not found", "invalid", "does not exist", "no event")):
            raise InvalidSessionError(f"Invalid session '{season} {event} ({session})': {msg}") from exc
        raise OfflineNetworkError(f"Network or upstream FastF1 error: {msg}") from exc

    try:
        raw_laps = s.laps
        dl = raw_laps.pick_drivers(driver).pick_accurate().pick_wo_box().reset_index(drop=True)
    except Exception as exc:
        if _is_data_not_loaded(exc):
            raise OfflineNetworkError(f"FastF1 timing data unavailable upstream for {season} {event} ({session}): {exc}") from exc
        raise MissingDataError(f"Unable to read laps for driver '{driver}': {exc}") from exc

    if dl.empty:
        raise MissingDataError(f"No accurate non-pit laps found for {driver} in {season} {event} ({session}).")

    get_weather = getattr(dl, "get_weather_data", None)
    try:
        w = get_weather().reset_index(drop=True) if callable(get_weather) else pd.DataFrame()
    except Exception:
        w = pd.DataFrame()

    raw_df = pd.DataFrame(
        dict(
            lap=pd.to_numeric(dl["LapNumber"], errors="coerce") if "LapNumber" in dl else np.nan,
            stint=pd.to_numeric(dl["Stint"], errors="coerce") if "Stint" in dl else np.nan,
            compound=dl["Compound"] if "Compound" in dl else None,
            tyre_age=pd.to_numeric(dl["TyreLife"], errors="coerce") if "TyreLife" in dl else np.nan,
            lap_time=dl["LapTime"].dt.total_seconds() if "LapTime" in dl else np.nan,
            track_temp=pd.to_numeric(w["TrackTemp"], errors="coerce") if "TrackTemp" in w else np.nan,
            sector_1=dl["Sector1Time"].dt.total_seconds() if "Sector1Time" in dl else np.nan,
            sector_2=dl["Sector2Time"].dt.total_seconds() if "Sector2Time" in dl else np.nan,
            sector_3=dl["Sector3Time"].dt.total_seconds() if "Sector3Time" in dl else np.nan,
            top_speed_kmh=pd.to_numeric(dl["SpeedST"], errors="coerce") if "SpeedST" in dl else np.nan,
            full_throttle_pct=np.nan,
            source="fastf1",
        )
    )
    df, _ = validate_lap_dataframe(raw_df, expected_source="fastf1")
    if df.empty:
        raise MissingDataError(f"All laps for {driver} in {season} {event} ({session}) lacked valid timing or compound values.")
    return df


def fetch_events_schedule(season: int) -> list[dict]:
    fastf1 = _enable_cache()
    try:
        sched = fastf1.get_event_schedule(season, include_testing=False)
    except Exception as exc:
        raise OfflineNetworkError(f"Unable to fetch FastF1 schedule for {season}: {exc}") from exc

    events = []
    for _, row in sched.iterrows():
        name = str(row.get("EventName", "")).strip()
        if not name:
            continue
        events.append(
            {
                "event": name,
                "circuit": str(row.get("Location", name)),
                "country": str(row.get("Country", "")),
                "round": int(row.get("RoundNumber", 0)),
            }
        )
    return events


def fetch_session_drivers(season: int, event: str, session: str) -> list[dict]:
    fastf1 = _enable_cache()
    try:
        s = fastf1.get_session(season, event, session)
        s.load(telemetry=False, messages=False, weather=False)
    except ValueError as exc:
        raise InvalidSessionError(f"Invalid session '{season} {event} ({session})': {exc}") from exc
    except Exception as exc:
        raise OfflineNetworkError(f"Unable to load FastF1 drivers: {exc}") from exc

    results = getattr(s, "results", None)
    if results is None or results.empty:
        try:
            _ = s.laps
        except Exception as exc:
            if _is_data_not_loaded(exc):
                raise OfflineNetworkError(f"FastF1 driver list unavailable upstream for {season} {event} ({session}): {exc}") from exc
        raise MissingDataError(f"No driver list available for {season} {event} ({session}).")

    drivers = []
    for _, row in results.iterrows():
        code = str(row.get("Abbreviation", "")).strip()
        if not code:
            continue
        drivers.append(
            {
                "code": code,
                "name": str(row.get("FullName", code)),
                "team": str(row.get("TeamName", "")),
            }
        )
    return drivers


def load_telemetry(season: int, event: str, session: str, driver: str, lap: int) -> dict:
    """Load telemetry data for a specific lap (speed, throttle, brake, RPM, gear, distance)."""
    fastf1 = _enable_cache()

    try:
        s = fastf1.get_session(season, event, session)
        s.load(telemetry=True, messages=False, weather=False)
    except ValueError as exc:
        raise InvalidSessionError(f"Invalid session or event '{season} {event} ({session})': {exc}") from exc
    except Exception as exc:
        msg = str(exc)
        low = msg.lower()
        if any(k in low for k in ("not found", "invalid", "does not exist", "no event")):
            raise InvalidSessionError(f"Invalid session '{season} {event} ({session})': {msg}") from exc
        raise OfflineNetworkError(f"Network or upstream FastF1 error: {msg}") from exc

    try:
        raw_laps = s.laps
        lap_obj = raw_laps.pick_drivers(driver).pick_accurate().pick_wo_box()
        lap_obj = lap_obj[lap_obj.LapNumber == lap]
        if lap_obj.empty:
            raise MissingDataError(f"Lap {lap} not found for {driver} in {season} {event} ({session}).")
        lap_data = lap_obj.iloc[0]
        tel = lap_data.get_telemetry()
    except MissingDataError:
        raise
    except Exception as exc:
        if _is_data_not_loaded(exc):
            raise OfflineNetworkError(f"FastF1 telemetry stream unavailable upstream for {season} {event} ({session}): {exc}") from exc
        raise MissingDataError(f"Unable to read telemetry for lap {lap}, driver '{driver}': {exc}") from exc

    if tel.empty:
        raise MissingDataError(f"No telemetry data for lap {lap}, {driver} in {season} {event} ({session}).")

    # Read genuine FastF1 channels without fabricating missing channels as zeros
    distance = tel["Distance"].values
    speed = tel["Speed"].values if "Speed" in tel.columns else None
    throttle = tel["Throttle"].values if "Throttle" in tel.columns else None
    brake = tel["Brake"].values if "Brake" in tel.columns else None
    rpm = tel["RPM"].values if "RPM" in tel.columns else None
    gear = tel["nGear"].values if "nGear" in tel.columns else None
    drs_raw = tel["DRS"].values if "DRS" in tel.columns else None

    # Resample to ~100 points for consistent output
    target_n = 100
    idx = np.linspace(0, len(distance) - 1, target_n).astype(int) if len(distance) >= target_n else slice(None)
    distance = distance[idx]

    def _resample_float(arr):
        if arr is None:
            return None
        sub = arr[idx]
        if np.all(pd.isna(sub)):
            return None
        return [float(v) if pd.notna(v) else None for v in sub]

    def _resample_int(arr):
        if arr is None:
            return None
        sub = arr[idx]
        if np.all(pd.isna(sub)):
            return None
        return [int(v) if pd.notna(v) else None for v in sub]

    speed_out = _resample_float(speed)
    throttle_out = _resample_float(throttle)
    brake_out = _resample_float(brake)
    rpm_out = _resample_float(rpm)
    gear_out = _resample_int(gear)
    drs_resampled = _resample_int(drs_raw)
    drs_out = [1 if (v is not None and v >= 10) else (0 if v is not None else None) for v in drs_resampled] if drs_resampled is not None else None

    available_channels = [
        name
        for name, vals in (
            ("speed_kmh", speed_out),
            ("throttle_pct", throttle_out),
            ("brake_pct", brake_out),
            ("rpm", rpm_out),
            ("gear", gear_out),
            ("drs", drs_out),
        )
        if vals is not None
    ]

    # Normalize distance to 0-1 range
    max_dist = float(np.nanmax(distance)) if len(distance) and np.nanmax(distance) > 0 else 1.0
    distance_norm = (distance / max_dist).tolist()

    return validate_telemetry_payload(
        {
            "distance": distance_norm,
            "speed_kmh": speed_out,
            "throttle_pct": throttle_out,
            "brake_pct": brake_out,
            "rpm": rpm_out,
            "gear": gear_out,
            "drs": drs_out,
            "available_channels": available_channels,
            "lap_time": float(lap_data.LapTime.total_seconds()) if pd.notna(lap_data.LapTime) else None,
            "compound": str(lap_data.Compound) if pd.notna(lap_data.Compound) else None,
            "tyre_age": int(lap_data.TyreLife) if pd.notna(lap_data.TyreLife) else None,
            "source": "fastf1",
        }
    )


def load_circuit_position_data(season: int, event: str, session: str, driver: str) -> dict:
    """Load circuit X,Y position data with sector boundaries for track visualization."""
    fastf1 = _enable_cache()

    try:
        s = fastf1.get_session(season, event, session)
        s.load(telemetry=True, messages=False, weather=False)
    except ValueError as exc:
        raise InvalidSessionError(f"Invalid session or event '{season} {event} ({session})': {exc}") from exc
    except Exception as exc:
        msg = str(exc)
        low = msg.lower()
        if any(k in low for k in ("not found", "invalid", "does not exist", "no event")):
            raise InvalidSessionError(f"Invalid session '{season} {event} ({session})': {msg}") from exc
        raise OfflineNetworkError(f"Network or upstream FastF1 error: {msg}") from exc

    try:
        raw_laps = s.laps
        lap_obj = raw_laps.pick_drivers(driver).pick_accurate().pick_wo_box()
        if lap_obj.empty:
            raise MissingDataError(f"No laps found for {driver} in {season} {event} ({session}).")
        lap_data = lap_obj.iloc[0]
        tel = lap_data.get_telemetry()
    except MissingDataError:
        raise
    except Exception as exc:
        if _is_data_not_loaded(exc):
            raise OfflineNetworkError(f"FastF1 position stream unavailable upstream for {season} {event} ({session}): {exc}") from exc
        raise MissingDataError(f"Unable to read circuit position data for driver '{driver}': {exc}") from exc

    if tel.empty or "X" not in tel.columns or "Y" not in tel.columns:
        raise MissingDataError(f"No X,Y position data for {driver} in {season} {event} ({session}).")

    x = tel["X"].values
    y = tel["Y"].values
    distance = tel["Distance"].values
    speed = tel["Speed"].values

    # Get sector times to compute sector boundaries
    sector_1 = getattr(lap_data, "Sector1Time", None)
    sector_2 = getattr(lap_data, "Sector2Time", None)
    sector_3 = getattr(lap_data, "Sector3Time", None)

    # Normalize into [0.06, 0.94] preserving 1:1 physical aspect ratio & North-up SVG orientation
    x_min, x_max = float(x.min()), float(x.max())
    y_min, y_max = float(y.min()), float(y.max())
    span = max(x_max - x_min, y_max - y_min, 1e-9)
    scale_fit = 0.88 / span
    cx = (x_min + x_max) / 2.0
    cy = (y_min + y_max) / 2.0
    x_norm = (0.5 + (x - cx) * scale_fit).tolist()
    y_norm = (0.5 - (y - cy) * scale_fit).tolist()

    # Normalize distance
    max_dist = distance.max() if distance.max() > 0 else 1
    distance_norm = (distance / max_dist).tolist()

    # Sector boundaries as distance fractions
    sectors = []
    total_sectors = 0
    if sector_1 is not None and pd.notna(sector_1):
        total_sectors += 1
    if sector_2 is not None and pd.notna(sector_2):
        total_sectors += 1
    if sector_3 is not None and pd.notna(sector_3):
        total_sectors += 1

    if total_sectors >= 3:
        # Approximate sector boundaries based on time fractions
        s1_frac = sector_1.total_seconds() / (sector_1 + sector_2 + sector_3).total_seconds()
        s2_frac = (sector_1 + sector_2).total_seconds() / (sector_1 + sector_2 + sector_3).total_seconds()
        sectors = [float(s1_frac), float(s2_frac), 1.0]
    else:
        sectors = [0.33, 0.66, 1.0]

    return {
        "x": x_norm,
        "y": y_norm,
        "distance": distance_norm,
        "speed_kmh": [float(v) for v in speed],
        "sectors": sectors,
        "lap_time": float(lap_data.LapTime.total_seconds()) if pd.notna(lap_data.LapTime) else None,
        "compound": str(lap_data.Compound) if pd.notna(lap_data.Compound) else None,
        "source": "fastf1",
    }
