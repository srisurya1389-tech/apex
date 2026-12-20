"""Historical race replay timeline preprocessing, caching, and multi-recording footage library."""

from __future__ import annotations

import json
import os
import threading
import time
from typing import Any

from app.data.fastf1_source import (
    InvalidSessionError,
    MissingDataError,
    OfflineNetworkError,
    load_circuit_position_data,
    load_telemetry,
)
from app.data.simulated import simulate_circuit_position, simulate_telemetry
from app.services import session_loader, storage
from app.services.circuits import CIRCUITS, list_circuits

_REPLAY_LOCK = threading.Lock()
_REPLAY_CACHE: dict[tuple[str, int, str, str, str, int | None], tuple[float, dict[str, Any]]] = {}
_REPLAY_TTL_S = 1800.0
VALID_CAMERA_ANGLES = ("driver", "front", "chase")


def _cache_dir_has_season(season: int) -> bool:
    default_cache = "/tmp/.fastf1-cache" if os.environ.get("VERCEL") else ".fastf1-cache"
    cache_root = os.environ.get("FASTF1_CACHE", default_cache)
    season_dir = os.path.join(cache_root, str(season))
    return os.path.isdir(season_dir) and any(os.scandir(season_dir))


def _load_authorized_footage_manifest() -> list[dict[str, Any]]:
    """
    Load optional user-supplied authorized footage library manifest JSON.
    Never invents or ships unauthorized F1 broadcast URLs.
    """
    manifest_path = os.environ.get("APEX_FOOTAGE_MANIFEST") or os.path.join(
        os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "footage_library.json"
    )
    if not os.path.isfile(manifest_path):
        return []
    try:
        with open(manifest_path, "r", encoding="utf-8") as f:
            raw = json.load(f)
    except (OSError, json.JSONDecodeError):
        return []

    rows = raw if isinstance(raw, list) else raw.get("recordings", []) if isinstance(raw, dict) else []
    cleaned: list[dict[str, Any]] = []
    for idx, rec in enumerate(rows):
        if not isinstance(rec, dict):
            continue
        cam = str(rec.get("camera_angle") or "").lower().strip()
        if cam not in VALID_CAMERA_ANGLES:
            continue
        src = rec.get("video_source")
        src_str = str(src).strip() if isinstance(src, str) and src.strip() else None
        is_avail = bool(rec.get("available", False) and src_str)
        cleaned.append(
            {
                "id": str(rec.get("id") or f"rec-{idx}"),
                "season": int(rec.get("season", 2024)),
                "event": str(rec.get("event") or "").strip(),
                "session": str(rec.get("session") or "R").strip().upper(),
                "driver": str(rec.get("driver") or "ALL").strip().upper(),
                "camera_angle": cam,
                "video_source": src_str,
                "thumbnail": str(rec.get("thumbnail")).strip() if rec.get("thumbnail") else None,
                "duration_s": float(rec["duration_s"]) if isinstance(rec.get("duration_s"), (int, float)) else None,
                "resolution": str(rec.get("resolution")).strip() if rec.get("resolution") else None,
                "available": is_avail,
            }
        )
    return cleaned


def _availability_status(footage_ok: bool, telemetry_ok: bool) -> str:
    if footage_ok and telemetry_ok:
        return "both"
    if footage_ok:
        return "footage_only"
    if telemetry_ok:
        return "telemetry_only"
    return "unavailable"


def list_replay_library(season: int | None = None, driver: str | None = None) -> dict[str, Any]:
    """Build expandable historical replay & multi-camera footage catalog without fabricating media URLs."""
    seasons = [int(season)] if season is not None else [2025, 2024, 2023, 2022]
    circuits = list_circuits()
    manifest_recs = _load_authorized_footage_manifest()
    drv_filter = driver.upper() if driver else None
    items: list[dict[str, Any]] = []

    for yr in seasons:
        has_season_cache = _cache_dir_has_season(yr)
        for c in circuits:
            ev = c["event"]
            db_cached = storage.get_cached_laps(yr, ev, "R", drv_filter or "VER", "fastf1") is not None
            matching_recs = [
                r
                for r in manifest_recs
                if r["season"] == yr
                and r["event"].lower() == ev.lower()
                and r["session"] == "R"
                and (drv_filter is None or r["driver"] in (drv_filter, "ALL"))
            ]
            available_recs = [r for r in matching_recs if r["available"]]
            available_cameras = [cam for cam in VALID_CAMERA_ANGLES if any(r["camera_angle"] == cam for r in available_recs)]
            footage_ok = len(available_recs) > 0
            telemetry_ok = True
            items.append(
                {
                    "id": f"{yr}-{ev.lower().replace(' ', '-')}-r",
                    "season": yr,
                    "event": ev,
                    "session": "R",
                    "driver": drv_filter or "VER",
                    "circuit": c["circuit"],
                    "country": c["country"],
                    "geojson_id": c.get("geojson_id"),
                    "race_laps": c["race_laps"],
                    "length_km": c["length_km"],
                    "telemetry_replay_available": telemetry_ok,
                    "fastf1_cached": bool(db_cached or has_season_cache),
                    "footage_available": footage_ok,
                    "availability_status": _availability_status(footage_ok, telemetry_ok),
                    "available_cameras": available_cameras,
                    "recordings": matching_recs,
                    "footage_source": available_recs[0]["video_source"] if available_recs else None,
                    "footage_status": (
                        f"{len(available_recs)} camera stream(s) available"
                        if footage_ok
                        else "Not supplied (connect authorized race footage)"
                    ),
                }
            )

    return {
        "seasons": [2025, 2024, 2023, 2022],
        "count": len(items),
        "footage_count": sum(1 for i in items if i["footage_available"]),
        "items": items,
        "extensible": True,
    }


def _build_synchronized_frames(
    pos_data: dict[str, Any],
    telem_data: dict[str, Any],
    race_laps: int,
    lap_number: int,
) -> tuple[list[dict[str, Any]], float]:
    xs = pos_data.get("x") or []
    ys = pos_data.get("y") or []
    dists = pos_data.get("distance") or []
    track_speeds = pos_data.get("speed_kmh") or []
    sectors_bound = pos_data.get("sectors") or [0.33, 0.66]
    s1_end = float(sectors_bound[0]) if len(sectors_bound) > 0 else 0.33
    s2_end = float(sectors_bound[1]) if len(sectors_bound) > 1 else 0.66

    tel_speeds = telem_data.get("speed_kmh") or []
    tel_throttle = telem_data.get("throttle_pct") or []
    tel_brake = telem_data.get("brake_pct") or []

    n = min(len(xs), len(ys), len(dists))
    if n == 0:
        return [], 0.0

    raw_lap_time = telem_data.get("lap_time_s") or pos_data.get("lap_time")
    if isinstance(raw_lap_time, (int, float)) and raw_lap_time > 30:
        duration_s = float(raw_lap_time)
    else:
        duration_s = 88.0

    frames: list[dict[str, Any]] = []
    for i in range(n):
        frac = i / max(1, n - 1)
        t_s = round(frac * duration_s, 3)
        dist = float(dists[i])
        sector = 1 if dist <= s1_end else (2 if dist <= s2_end else 3)

        spd = None
        if tel_speeds:
            t_idx = min(len(tel_speeds) - 1, int(frac * (len(tel_speeds) - 1)))
            spd = tel_speeds[t_idx]
        if spd is None and i < len(track_speeds):
            spd = track_speeds[i]

        thr = None
        if tel_throttle:
            t_idx = min(len(tel_throttle) - 1, int(frac * (len(tel_throttle) - 1)))
            thr = tel_throttle[t_idx]

        brk = None
        if tel_brake:
            t_idx = min(len(tel_brake) - 1, int(frac * (len(tel_brake) - 1)))
            brk = tel_brake[t_idx]

        frames.append(
            {
                "t_s": t_s,
                "distance": round(dist, 5),
                "x": round(float(xs[i]), 5),
                "y": round(float(ys[i]), 5),
                "speed_kmh": round(float(spd), 1) if spd is not None else None,
                "throttle_pct": round(float(thr), 1) if thr is not None else None,
                "brake_pct": round(float(brk), 1) if brk is not None else None,
                "sector": sector,
                "lap": lap_number,
                "total_laps": race_laps,
            }
        )

    return frames, round(duration_s, 3)


def get_replay_session(
    season: int,
    event: str,
    session: str,
    driver: str,
    source: str = "simulated",
    lap: int | None = None,
) -> dict[str, Any]:
    """Return cached/preprocessed synchronized telemetry replay timeline + matching authorized footage recordings."""
    session_loader.validate_session_params(season, event, session)
    req_lap = lap if (lap is not None and lap > 0) else 1
    cache_key = (source, season, event, session, driver, req_lap)

    now = time.monotonic()
    cached_payload: dict[str, Any] | None = None
    with _REPLAY_LOCK:
        cached = _REPLAY_CACHE.get(cache_key)
        if cached and (now - cached[0]) < _REPLAY_TTL_S:
            cached_payload = {**cached[1], "cached_replay": True}

    manifest_recs = _load_authorized_footage_manifest()
    matching_recs = [
        r
        for r in manifest_recs
        if r["season"] == season
        and r["event"].lower() == event.lower()
        and r["session"] == session.upper()
        and r["driver"] in (driver.upper(), "ALL")
    ]
    available_recs = [r for r in matching_recs if r["available"]]
    footage_block = {
        "available": len(available_recs) > 0,
        "available_cameras": [cam for cam in VALID_CAMERA_ANGLES if any(r["camera_angle"] == cam for r in available_recs)],
        "recordings": matching_recs,
        "source_type": "authorized_manifest" if available_recs else None,
        "url": available_recs[0]["video_source"] if available_recs else None,
        "label": "AUTHORIZED RACE FOOTAGE" if available_recs else "RECORDED RACE FOOTAGE (UNAVAILABLE)",
        "reason": "" if available_recs else "No authorized recorded video stream or local archive has been attached for this session yet.",
    }

    if cached_payload is not None:
        cached_payload["footage"] = footage_block
        return cached_payload

    actual_source = source
    fallback = False
    message = "Simulated demonstration track & telemetry replay."

    if source == "fastf1":
        try:
            pos_data = load_circuit_position_data(season, event, session, driver)
            telem_data = load_telemetry(season, event, session, driver, req_lap)
            actual_source = "fastf1"
            fallback = False
            message = f"Preprocessed FastF1 historical telemetry replay ({season} {event} · {driver})."
        except (OfflineNetworkError, MissingDataError) as exc:
            if event not in CIRCUITS:
                raise OfflineNetworkError(str(exc)) from exc
            pos_data = simulate_circuit_position(event, driver)
            telem_data = simulate_telemetry(event, driver, req_lap)
            actual_source = "simulated"
            fallback = True
            message = f"FastF1 replay unavailable upstream ({exc}). Showing clearly labelled simulated track replay."
    else:
        if event not in CIRCUITS:
            raise InvalidSessionError(f"Unknown Grand Prix '{event}' for simulated replay.")
        pos_data = simulate_circuit_position(event, driver)
        telem_data = simulate_telemetry(event, driver, req_lap)

    circuit_meta = CIRCUITS.get(event, {})
    race_laps = int(circuit_meta.get("race_laps") or 52)
    frames, duration_s = _build_synchronized_frames(pos_data, telem_data, race_laps, req_lap)

    payload: dict[str, Any] = {
        "season": season,
        "event": event,
        "session": session,
        "driver": driver,
        "lap": req_lap,
        "total_laps": race_laps,
        "compound": telem_data.get("compound") or pos_data.get("compound"),
        "source": actual_source,
        "requested_source": source,
        "fallback": fallback,
        "cached_replay": False,
        "message": message,
        "label": (
            "FASTF1 HISTORICAL TELEMETRY REPLAY"
            if actual_source == "fastf1"
            else "SIMULATED TRACK REPLAY (DEMONSTRATION)"
        ),
        "duration_s": duration_s,
        "sectors": pos_data.get("sectors") or [0.33, 0.66],
        "geojson_id": pos_data.get("geojson_id") or circuit_meta.get("geojson_id"),
        "physical_length_m": pos_data.get("physical_length_m"),
        "frames": frames,
        "footage": footage_block,
    }

    with _REPLAY_LOCK:
        if len(_REPLAY_CACHE) >= 32:
            oldest = next(iter(_REPLAY_CACHE))
            _REPLAY_CACHE.pop(oldest, None)
        _REPLAY_CACHE[cache_key] = (now, payload)

    return payload
