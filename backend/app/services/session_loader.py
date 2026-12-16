"""Unified session loading with validation, SQLAlchemy caching, and simulated offline fallback."""

import threading
import uuid
import pandas as pd
from app.data.fastf1_source import (
    InvalidSessionError,
    MissingDataError,
    OfflineNetworkError,
    fetch_events_schedule,
    fetch_session_drivers,
    load_laps as load_fastf1_laps,
)
from app.data.simulated import simulate_laps
from app.data.validation import validate_lap_dataframe
from app.services import storage
from app.services.circuits import CIRCUITS, DRIVERS, list_circuits

_INFLIGHT_LOCK = threading.Lock()
_INFLIGHT_LOADS: dict[tuple[str, int, str, str, str], str] = {}

VALID_SEASONS = [2025, 2024, 2023, 2022]
VALID_SESSIONS = [
    {"code": "R", "name": "Race"},
    {"code": "Q", "name": "Qualifying"},
    {"code": "FP1", "name": "Practice 1"},
    {"code": "FP2", "name": "Practice 2"},
    {"code": "FP3", "name": "Practice 3"},
    {"code": "S", "name": "Sprint"},
    {"code": "SQ", "name": "Sprint Qualifying"},
]
VALID_SESSION_CODES = {s["code"] for s in VALID_SESSIONS}


def validate_session_params(season: int, event: str, session: str) -> None:
    if season < 2018 or season > 2026:
        raise InvalidSessionError(f"Season {season} is out of supported range (2018-2026).")
    if session not in VALID_SESSION_CODES:
        raise InvalidSessionError(f"Invalid session '{session}'. Must be one of {sorted(VALID_SESSION_CODES)}.")
    if not event or not event.strip():
        raise InvalidSessionError("Event name cannot be empty.")


def load_session_laps(
    source: str,
    season: int,
    event: str,
    session: str,
    driver: str,
    compound: str | None = None,
    stint: int | None = None,
) -> dict:
    validate_session_params(season, event, session)

    cached = storage.get_cached_laps(season, event, session, driver, source)
    if cached is not None:
        df, val_report = validate_lap_dataframe(cached["df"], expected_source=cached["source"])
        actual_source = cached["source"]
        fallback = cached["fallback"]
        message = cached["message"]
        was_cached = True
    elif source == "fastf1":
        was_cached = False
        try:
            raw_df = load_fastf1_laps(season, event, session, driver)
            df, val_report = validate_lap_dataframe(raw_df, expected_source="fastf1")
            actual_source = "fastf1"
            fallback = False
            message = "Loaded real telemetry via FastF1."
            storage.save_cached_laps(season, event, session, driver, "fastf1", actual_source, fallback, message, df)
        except OfflineNetworkError as exc:
            if event not in CIRCUITS:
                raise OfflineNetworkError(
                    f"{exc} Simulated fallback is unavailable because '{event}' is not in the offline circuit catalog."
                ) from exc
            raw_df = simulate_laps(event, driver, season=season, session=session)
            df, val_report = validate_lap_dataframe(raw_df, expected_source="simulated")
            actual_source = "simulated"
            fallback = True
            message = f"FastF1 offline/unavailable ({exc}). Fell back to clearly labelled simulated data."
    else:
        if event not in CIRCUITS:
            raise InvalidSessionError(
                f"Unknown Grand Prix '{event}' for simulated mode. Available: {', '.join(CIRCUITS.keys())}."
            )
        was_cached = False
        raw_df = simulate_laps(event, driver, season=season, session=session)
        df, val_report = validate_lap_dataframe(raw_df, expected_source="simulated")
        actual_source = "simulated"
        fallback = False
        message = "Simulated lap data."
        storage.save_cached_laps(season, event, session, driver, "simulated", actual_source, fallback, message, df)

    if compound and compound.upper() != "ALL":
        df = df[df["compound"].str.upper() == compound.upper()]
    if stint is not None:
        df = df[df["stint"] == int(stint)]

    return {
        "df": df.reset_index(drop=True),
        "source": actual_source,
        "requested_source": source,
        "fallback": fallback,
        "cached": was_cached,
        "message": message,
        "validation": val_report,
    }


def list_events_with_fallback(season: int, source: str = "simulated") -> dict:
    if season < 2018 or season > 2026:
        raise InvalidSessionError(f"Season {season} is out of supported range (2018-2026).")
    if source == "fastf1":
        try:
            events = fetch_events_schedule(season)
            return {"season": season, "source": "fastf1", "fallback": False, "message": "", "events": events}
        except OfflineNetworkError as exc:
            return {
                "season": season,
                "source": "simulated",
                "fallback": True,
                "message": f"FastF1 schedule offline ({exc}). Showing local circuit catalog.",
                "events": list_circuits(),
            }
    return {"season": season, "source": "simulated", "fallback": False, "message": "", "events": list_circuits()}


def list_drivers_with_fallback(source: str, season: int, event: str, session: str) -> dict:
    validate_session_params(season, event, session)
    default_drivers = [{"code": k, **v} for k, v in DRIVERS.items()]
    if source == "fastf1":
        try:
            drivers = fetch_session_drivers(season, event, session)
            return {"source": "fastf1", "fallback": False, "message": "", "drivers": drivers}
        except (OfflineNetworkError, MissingDataError) as exc:
            return {
                "source": "simulated",
                "fallback": True,
                "message": f"FastF1 drivers unavailable ({exc}). Showing simulated grid.",
                "drivers": default_drivers,
            }
    return {"source": "simulated", "fallback": False, "message": "", "drivers": default_drivers}


def start_background_session_load(source: str, season: int, event: str, session: str, driver: str) -> dict:
    validate_session_params(season, event, session)
    inflight_key = (source, season, event, session, driver)
    with _INFLIGHT_LOCK:
        existing_id = _INFLIGHT_LOADS.get(inflight_key)
        if existing_id:
            existing_job = storage.get_load_job(existing_id)
            if existing_job and existing_job.get("status") in ("pending", "running"):
                return existing_job

        job_id = uuid.uuid4().hex[:12]
        job = storage.upsert_load_job(
            job_id=job_id,
            season=season,
            event=event,
            session=session,
            driver=driver,
            requested_source=source,
            status="pending",
            message="Queued session load...",
        )
        _INFLIGHT_LOADS[inflight_key] = job_id

    def _worker():
        try:
            storage.upsert_load_job(
                job_id=job_id,
                season=season,
                event=event,
                session=session,
                driver=driver,
                requested_source=source,
                status="running",
                message="Loading session telemetry...",
            )
            res = load_session_laps(source, season, event, session, driver)
            storage.upsert_load_job(
                job_id=job_id,
                season=season,
                event=event,
                session=session,
                driver=driver,
                requested_source=source,
                status="completed",
                actual_source=res["source"],
                fallback=res["fallback"],
                message=res["message"],
                n_laps=len(res["df"]),
            )
        except Exception as exc:
            try:
                storage.upsert_load_job(
                    job_id=job_id,
                    season=season,
                    event=event,
                    session=session,
                    driver=driver,
                    requested_source=source,
                    status="failed",
                    actual_source=source,
                    fallback=False,
                    message=str(exc),
                    n_laps=0,
                )
            except Exception:
                pass
        finally:
            with _INFLIGHT_LOCK:
                if _INFLIGHT_LOADS.get(inflight_key) == job_id:
                    _INFLIGHT_LOADS.pop(inflight_key, None)

    threading.Thread(target=_worker, daemon=True).start()
    return job
