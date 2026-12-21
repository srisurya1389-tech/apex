"""OpenF1 API (https://api.openf1.org/v1) integration for live/historical F1 stints, pit stops, sectors & weather."""

from __future__ import annotations

import os
import time
from typing import Any

import httpx

from app.data.simulated import DRIVERS, get_circuit, simulate_laps
from app.data.validation import validate_openf1_records

OPENF1_BASE = os.environ.get("OPENF1_BASE_URL", "https://api.openf1.org/v1").rstrip("/")
_OPENF1_CACHE: dict[tuple[int, str, str, str], tuple[float, dict[str, Any]]] = {}
_CACHE_TTL_S = 900.0
_MAX_CACHE_ENTRIES = 64

EVENT_TO_CIRCUIT_SHORT = {
    "British Grand Prix": "Silverstone",
    "Bahrain Grand Prix": "Sakhir",
    "Monaco Grand Prix": "Monte Carlo",
    "Italian Grand Prix": "Monza",
    "Belgian Grand Prix": "Spa-Francorchamps",
    "Japanese Grand Prix": "Suzuka",
    "Australian Grand Prix": "Melbourne",
    "Austrian Grand Prix": "Spielberg",
    "Saudi Arabian Grand Prix": "Jeddah",
    "Spanish Grand Prix": "Catalunya",
    "Dutch Grand Prix": "Zandvoort",
    "Singapore Grand Prix": "Singapore",
    "United States Grand Prix": "Austin",
    "Abu Dhabi Grand Prix": "Yas Marina Circuit",
}

SESSION_TO_OPENF1_NAME = {
    "R": "Race",
    "Q": "Qualifying",
    "S": "Sprint",
    "SQ": "Sprint Qualifying",
    "FP1": "Practice 1",
    "FP2": "Practice 2",
    "FP3": "Practice 3",
}


class OpenF1UnavailableError(RuntimeError):
    """Raised when api.openf1.org is unreachable or lacks matching session data."""


def _get_json(client: httpx.Client, path: str, params: dict[str, Any], max_retries: int = 3) -> list[dict[str, Any]]:
    url = f"{OPENF1_BASE}/{path.lstrip('/')}"
    last_exc: Exception | None = None
    for attempt in range(max_retries):
        try:
            resp = client.get(url, params=params)
        except httpx.TransportError as exc:
            last_exc = exc
            if attempt + 1 < max_retries:
                time.sleep(0.4 * (attempt + 1))
                continue
            raise
        status = getattr(resp, "status_code", 200)
        if status in (429, 502, 503, 504) and attempt + 1 < max_retries:
            retry_after = getattr(resp, "headers", {}).get("Retry-After") if hasattr(resp, "headers") else None
            delay = float(retry_after) if retry_after and str(retry_after).isdigit() else 0.6 * (attempt + 1)
            time.sleep(min(delay, 3.0))
            continue
        resp.raise_for_status()
        data = resp.json()
        return data if isinstance(data, list) else []
    if last_exc:
        raise last_exc
    return []


def _compute_stint_summary(stints: list[dict[str, Any]], laps: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Aggregate average & best lap time per OpenF1 stint from validated lap durations."""
    summaries: list[dict[str, Any]] = []
    for st in stints:
        ls, le = st["lap_start"], st["lap_end"]
        matched = [
            float(l["lap_time"])
            for l in laps
            if l.get("lap_time") is not None and ls <= l["lap"] <= le and not l.get("is_pit_out", False)
        ]
        summaries.append(
            {
                "stint": st["stint"],
                "compound": st["compound"],
                "lap_start": ls,
                "lap_end": le,
                "laps_counted": len(matched),
                "avg_lap_time": round(sum(matched) / len(matched), 3) if matched else None,
                "best_lap_time": round(min(matched), 3) if matched else None,
            }
        )
    return summaries


def fetch_openf1_session_insights(
    season: int,
    event: str,
    session: str = "R",
    driver: str = "VER",
) -> dict[str, Any]:
    """Fetch real pit stops, stints, weather, driver info, and sector speeds from OpenF1."""
    cache_key = (season, event, session.upper(), driver.upper())
    now = time.monotonic()
    cached = _OPENF1_CACHE.get(cache_key)
    if cached and (now - cached[0]) < _CACHE_TTL_S:
        return {**cached[1], "cached": True}

    circuit_short = EVENT_TO_CIRCUIT_SHORT.get(event)
    session_name = SESSION_TO_OPENF1_NAME.get(session.upper(), "Race")

    params: dict[str, Any] = {"year": season, "session_name": session_name}
    if circuit_short:
        params["circuit_short_name"] = circuit_short

    try:
        with httpx.Client(timeout=8.0) as client:
            sessions = _get_json(client, "sessions", params)
            if not sessions and circuit_short:
                # Fallback search by year+session_name and fuzzy match location/country
                sessions = _get_json(client, "sessions", {"year": season, "session_name": session_name})
                token = event.split()[0].lower()
                sessions = [
                    s
                    for s in sessions
                    if token in str(s.get("country_name", "")).lower()
                    or token in str(s.get("location", "")).lower()
                    or token in str(s.get("circuit_short_name", "")).lower()
                ]
            if not sessions:
                raise OpenF1UnavailableError(f"No OpenF1 session found for {season} {event} ({session_name}).")

            sess = sessions[0]
            sk = sess["session_key"]

            drivers_raw = _get_json(client, "drivers", {"session_key": sk})
            target_drv = next(
                (d for d in drivers_raw if str(d.get("name_acronym", "")).upper() == driver.upper()),
                None,
            )
            if not target_drv:
                raise OpenF1UnavailableError(f"Driver '{driver}' not present in OpenF1 session {sk}.")

            dnum = target_drv["driver_number"]
            stints_raw = _get_json(client, "stints", {"session_key": sk, "driver_number": dnum})
            laps_raw = _get_json(client, "laps", {"session_key": sk, "driver_number": dnum})
            try:
                pits_raw = _get_json(client, "pit", {"session_key": sk, "driver_number": dnum})
            except Exception:
                pits_raw = []
            try:
                weather_raw = _get_json(client, "weather", {"session_key": sk})
            except Exception:
                weather_raw = []
            try:
                rc_raw = _get_json(client, "race_control", {"session_key": sk})
            except Exception:
                rc_raw = []
    except OpenF1UnavailableError:
        raise
    except Exception as exc:
        raise OpenF1UnavailableError(f"OpenF1 request failed: {exc}") from exc

    weather_latest = weather_raw[-1] if weather_raw else {}
    validated = validate_openf1_records(
        stints_raw=stints_raw,
        laps_raw=laps_raw,
        pits_raw=pits_raw,
        weather_latest=weather_latest,
    )

    race_control = []
    for ev in rc_raw:
        cat = str(ev.get("category") or "").strip()
        flg = str(ev.get("flag") or "").strip()
        msg = str(ev.get("message") or "").strip()
        if not msg and not flg:
            continue
        if cat in ("SafetyCar", "Flag", "Other") or flg in ("YELLOW", "DOUBLE YELLOW", "RED", "GREEN", "CLEAR") or "SAFETY CAR" in msg.upper():
            race_control.append(
                {
                    "lap": int(ev["lap_number"]) if ev.get("lap_number") is not None else None,
                    "category": cat or "Flag",
                    "flag": flg or "INFO",
                    "message": msg[:160],
                }
            )
    race_control = race_control[-12:]

    payload = {
        "source": "openf1",
        "fallback": False,
        "cached": False,
        "session_key": sk,
        "meeting_location": sess.get("location"),
        "circuit_short_name": sess.get("circuit_short_name"),
        "driver": {
            "code": target_drv.get("name_acronym", driver),
            "number": target_drv.get("driver_number"),
            "full_name": target_drv.get("full_name"),
            "team": target_drv.get("team_name"),
            "team_colour": f"#{target_drv['team_colour']}" if target_drv.get("team_colour") else "#e10600",
        },
        "drivers": [
            {
                "code": d.get("name_acronym"),
                "name": d.get("full_name"),
                "team": d.get("team_name"),
                "number": d.get("driver_number"),
                "team_colour": f"#{d['team_colour']}" if d.get("team_colour") else "#8b909c",
            }
            for d in drivers_raw
            if d.get("name_acronym")
        ],
        "stints": validated["stints"],
        "stint_summary": _compute_stint_summary(validated["stints"], validated["laps"]),
        "pit_stops": validated["pit_stops"],
        "weather": validated["weather"],
        "laps": validated["laps"],
        "race_control": race_control,
        "message": f"Live OpenF1 timing, pit & race control telemetry (session_key={sk})",
    }
    if len(_OPENF1_CACHE) >= _MAX_CACHE_ENTRIES:
        oldest_key = min(_OPENF1_CACHE, key=lambda k: _OPENF1_CACHE[k][0])
        _OPENF1_CACHE.pop(oldest_key, None)
    _OPENF1_CACHE[cache_key] = (now, payload)
    return payload


def simulated_openf1_insights(
    season: int,
    event: str,
    session: str = "R",
    driver: str = "VER",
    reason: str = "",
) -> dict[str, Any]:
    """Deterministic simulated OpenF1-compatible response when api.openf1.org is offline."""
    circ = get_circuit(event)
    df = simulate_laps(race=event, driver=driver, season=season, session=session)
    drv_info = DRIVERS.get(driver, {"name": driver, "team": "F1 Team"})

    stints = []
    pits = []
    for stint_id, grp in df.groupby("stint"):
        sid = int(stint_id)
        l_start, l_end = int(grp["lap"].min()), int(grp["lap"].max())
        stints.append(
            {
                "stint": sid,
                "compound": str(grp["compound"].iloc[0]),
                "lap_start": l_start,
                "lap_end": l_end,
                "tyre_age_at_start": 0,
            }
        )
        if sid > 1:
            pits.append(
                {
                    "lap": l_start - 1,
                    "pit_duration": round(float(circ.get("pit_loss_s", 22.0)), 2),
                    "lane_duration": round(float(circ.get("pit_loss_s", 22.0)) + 0.4, 2),
                }
            )

    sim_laps = [
        {
            "lap": int(r.lap),
            "lap_time": float(r.lap_time),
            "sector_1": float(r.sector_1),
            "sector_2": float(r.sector_2),
            "sector_3": float(r.sector_3),
            "i1_speed": round(float(r.top_speed_kmh) - 18.0, 1),
            "i2_speed": round(float(r.top_speed_kmh) - 34.0, 1),
            "st_speed": float(r.top_speed_kmh),
            "is_pit_out": False,
        }
        for r in df.itertuples()
    ]

    return {
        "source": "simulated",
        "fallback": bool(reason),
        "session_key": None,
        "meeting_location": circ.get("circuit"),
        "circuit_short_name": event,
        "driver": {
            "code": driver,
            "number": 1 if driver == "VER" else 4,
            "full_name": drv_info["name"],
            "team": drv_info["team"],
            "team_colour": "#3671C6" if driver == "VER" else "#FF8000",
        },
        "drivers": [
            {"code": k, "name": v["name"], "team": v["team"], "team_colour": "#e10600"}
            for k, v in DRIVERS.items()
        ],
        "stints": stints,
        "stint_summary": _compute_stint_summary(stints, sim_laps),
        "pit_stops": pits,
        "weather": {
            "track_temp": round(float(df["track_temp"].mean()), 1) if not df.empty else 30.0,
            "air_temp": 22.5,
            "humidity": 52,
            "rainfall": 0,
            "wind_speed": 2.8,
        },
        "laps": sim_laps,
        "race_control": (
            [
                {"lap": 1, "category": "Flag", "flag": "GREEN", "message": "GREEN LIGHT - PIT EXIT OPEN (SIMULATED)"},
                {
                    "lap": int(df["lap"].max() // 2 + 3),
                    "category": "SafetyCar",
                    "flag": "YELLOW",
                    "message": "SAFETY CAR DEPLOYED (SIMULATED)",
                },
            ]
            if not df.empty and int(df["lap"].max()) >= 30
            else [{"lap": 1, "category": "Flag", "flag": "GREEN", "message": "GREEN LIGHT - PIT EXIT OPEN (SIMULATED)"}]
        ),
        "message": reason or "Simulated OpenF1-compatible stint, pit & sector summary",
    }
