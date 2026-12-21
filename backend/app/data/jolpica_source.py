"""Jolpica F1 API (https://api.jolpi.ca/ergast/f1) Ergast-compatible REST adapter."""

from __future__ import annotations

import os
import time
from typing import Any

import httpx

JOLPICA_BASE = os.environ.get("JOLPICA_BASE_URL", "https://api.jolpi.ca/ergast/f1").rstrip("/")
_JOLPICA_CACHE: dict[tuple[int, str], tuple[float, dict[str, Any]]] = {}
_CACHE_TTL_S = 1800.0
_MAX_CACHE_ENTRIES = 64


class JolpicaUnavailableError(RuntimeError):
    """Raised when api.jolpi.ca cannot be reached or lacks matching session classification."""


def _get_json(client: httpx.Client, path: str, max_retries: int = 3) -> dict[str, Any]:
    url = f"{JOLPICA_BASE}/{path.lstrip('/')}"
    last_exc: Exception | None = None
    for attempt in range(max_retries):
        try:
            resp = client.get(url)
        except httpx.TransportError as exc:
            last_exc = exc
            if attempt + 1 < max_retries:
                time.sleep(0.4 * (attempt + 1))
                continue
            raise
        status = getattr(resp, "status_code", 200)
        if status in (429, 502, 503, 504) and attempt + 1 < max_retries:
            time.sleep(0.5 * (attempt + 1))
            continue
        resp.raise_for_status()
        data = resp.json()
        return data if isinstance(data, dict) else {}
    if last_exc:
        raise last_exc
    return {}


def _match_round(races: list[dict[str, Any]], event: str) -> tuple[str, str] | None:
    target = event.strip().lower()
    for r in races:
        name = str(r.get("raceName", "")).strip()
        if name.lower() == target or target in name.lower() or name.lower() in target:
            rnd = str(r.get("round", "")).strip()
            if rnd:
                return rnd, name
    return None


def fetch_jolpica_race_summary(season: int, event: str) -> dict[str, Any]:
    """Fetch official Ergast/Jolpica race classification and driver standings for a Grand Prix."""
    cache_key = (season, event.lower())
    now = time.time()
    cached = _JOLPICA_CACHE.get(cache_key)
    if cached and (now - cached[0]) < _CACHE_TTL_S:
        return {**cached[1], "cached": True}

    try:
        with httpx.Client(timeout=6.0, follow_redirects=True) as client:
            sched_json = _get_json(client, f"{season}.json")
            races = sched_json.get("MRData", {}).get("RaceTable", {}).get("Races", [])
            matched = _match_round(races, event)
            if not matched:
                raise JolpicaUnavailableError(f"No Jolpica calendar match for {season} {event}.")
            rnd, race_name = matched

            res_json = _get_json(client, f"{season}/{rnd}/results.json")
            stand_json = _get_json(client, f"{season}/driverStandings.json")
    except JolpicaUnavailableError:
        raise
    except Exception as exc:
        raise JolpicaUnavailableError(f"Jolpica API request failed: {exc}") from exc

    res_races = res_json.get("MRData", {}).get("RaceTable", {}).get("Races", [])
    results_raw = res_races[0].get("Results", []) if res_races else []
    classification = []
    for row in results_raw[:20]:
        drv = row.get("Driver", {}) or {}
        con = row.get("Constructor", {}) or {}
        fl = row.get("FastestLap", {}) or {}
        fl_time = (fl.get("Time", {}) or {}).get("time")
        classification.append(
            {
                "position": int(row.get("position", 0) or 0),
                "grid": int(row.get("grid", 0) or 0),
                "driver": str(drv.get("code") or drv.get("familyName", "")[:3]).upper(),
                "full_name": f"{drv.get('givenName', '')} {drv.get('familyName', '')}".strip(),
                "constructor": str(con.get("name", "")),
                "laps": int(row.get("laps", 0) or 0),
                "status": str(row.get("status", "")),
                "points": float(row.get("points", 0) or 0),
                "fastest_lap_time": fl_time,
            }
        )

    stand_lists = stand_json.get("MRData", {}).get("StandingsTable", {}).get("StandingsLists", [])
    stand_raw = stand_lists[0].get("DriverStandings", []) if stand_lists else []
    standings = []
    for row in stand_raw[:10]:
        drv = row.get("Driver", {}) or {}
        cons = row.get("Constructors", []) or []
        standings.append(
            {
                "position": int(row.get("position", 0) or 0),
                "driver": str(drv.get("code") or drv.get("familyName", "")[:3]).upper(),
                "full_name": f"{drv.get('givenName', '')} {drv.get('familyName', '')}".strip(),
                "constructor": str(cons[0].get("name", "")) if cons else "",
                "points": float(row.get("points", 0) or 0),
                "wins": int(row.get("wins", 0) or 0),
            }
        )

    payload = {
        "available": True,
        "source": "jolpica",
        "fallback": False,
        "cached": False,
        "season": season,
        "round": int(rnd) if rnd.isdigit() else None,
        "race_name": race_name,
        "classification": classification,
        "driver_standings": standings,
        "message": f"Official Ergast/Jolpica classification & standings ({season} Round {rnd})",
    }
    if len(_JOLPICA_CACHE) >= _MAX_CACHE_ENTRIES:
        oldest = min(_JOLPICA_CACHE, key=lambda k: _JOLPICA_CACHE[k][0])
        _JOLPICA_CACHE.pop(oldest, None)
    _JOLPICA_CACHE[cache_key] = (now, payload)
    return payload


def unavailable_jolpica_summary(season: int, event: str, reason: str) -> dict[str, Any]:
    """Honest empty summary when Jolpica is offline or user is in Simulated mode (never fabricates standings)."""
    return {
        "available": False,
        "source": "unavailable",
        "fallback": True,
        "cached": False,
        "season": season,
        "round": None,
        "race_name": event,
        "classification": [],
        "driver_standings": [],
        "message": reason,
    }
