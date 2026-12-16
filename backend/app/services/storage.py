"""SQLAlchemy persistence for saved analyses, cached lap sessions, load jobs, and CSV export."""

import csv
import io
import json
import logging
import math
import os
from datetime import datetime, timezone
import pandas as pd
from sqlalchemy import desc, select
from sqlalchemy.exc import SQLAlchemyError
from app.db import CachedLapSession, DatabaseUnavailableError, SavedAnalysis, SessionLoadJob, SessionLocal, init_db

logger = logging.getLogger(__name__)
CACHE_TTL_SECONDS = int(os.environ.get("APEX_CACHE_TTL_S", str(7 * 24 * 3600)))


def list_reports() -> list[dict]:
    try:
        init_db()
        with SessionLocal() as db:
            rows = db.scalars(select(SavedAnalysis).order_by(desc(SavedAnalysis.id)).limit(50)).all()
    except SQLAlchemyError as exc:
        raise DatabaseUnavailableError(f"Database unavailable while listing reports: {exc.__class__.__name__}") from exc
    return [
        {
            "id": r.id,
            "title": r.title,
            "kind": r.kind,
            "source": r.source,
            "driver": r.driver,
            "event": r.event,
            "season": r.season,
            "payload": json.loads(r.payload_json),
            "created_at": r.created_at.isoformat(timespec="seconds"),
        }
        for r in rows
    ]


def _json_safe(obj):
    if isinstance(obj, float):
        return None if (math.isnan(obj) or math.isinf(obj)) else obj
    if isinstance(obj, dict):
        return {k: _json_safe(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_json_safe(v) for v in obj]
    return obj


def save_report(title: str, kind: str, source: str, driver: str, event: str, season: int, payload: dict) -> dict:
    try:
        init_db()
        row = SavedAnalysis(
            title=title,
            kind=kind,
            source=source,
            driver=driver,
            event=event,
            season=season,
            payload_json=json.dumps(_json_safe(payload), allow_nan=False),
            created_at=datetime.now(timezone.utc),
        )
        with SessionLocal() as db:
            db.add(row)
            db.commit()
            db.refresh(row)
    except SQLAlchemyError as exc:
        raise DatabaseUnavailableError(f"Database unavailable while saving report: {exc.__class__.__name__}") from exc
    return {
        "id": row.id,
        "title": row.title,
        "kind": row.kind,
        "source": row.source,
        "driver": row.driver,
        "event": row.event,
        "season": row.season,
        "payload": payload,
        "created_at": row.created_at.isoformat(timespec="seconds"),
    }


def delete_report(report_id: int) -> bool:
    try:
        init_db()
        with SessionLocal() as db:
            row = db.get(SavedAnalysis, report_id)
            if not row:
                return False
            db.delete(row)
            db.commit()
            return True
    except SQLAlchemyError as exc:
        raise DatabaseUnavailableError(f"Database unavailable while deleting report: {exc.__class__.__name__}") from exc


def get_cached_laps(
    season: int,
    event: str,
    session: str,
    driver: str,
    requested_source: str,
    ttl_seconds: int | None = CACHE_TTL_SECONDS,
) -> dict | None:
    try:
        init_db()
        with SessionLocal() as db:
            row = db.scalar(
                select(CachedLapSession).where(
                    CachedLapSession.season == season,
                    CachedLapSession.event == event,
                    CachedLapSession.session == session,
                    CachedLapSession.driver == driver,
                    CachedLapSession.requested_source == requested_source,
                )
            )
            if not row:
                return None

            created_at = row.created_at
            if created_at.tzinfo is None:
                created_at = created_at.replace(tzinfo=timezone.utc)
            age_s = (datetime.now(timezone.utc) - created_at).total_seconds()
            if ttl_seconds is not None and age_s > ttl_seconds:
                return None

            return {
                "df": pd.DataFrame(json.loads(row.laps_json)),
                "source": row.actual_source,
                "fallback": row.fallback,
                "message": row.message,
                "cached": True,
                "cache_age_s": round(max(0.0, age_s), 2),
            }
    except SQLAlchemyError as exc:
        logger.warning("Cache lookup skipped (database unavailable: %s)", exc.__class__.__name__)
        return None


def save_cached_laps(
    season: int,
    event: str,
    session: str,
    driver: str,
    requested_source: str,
    actual_source: str,
    fallback: bool,
    message: str,
    df: pd.DataFrame,
) -> None:
    try:
        init_db()
        records = _json_safe(df.where(df.notna(), None).to_dict("records"))
        payload = json.dumps(records, allow_nan=False)
        with SessionLocal() as db:
            existing = db.scalar(
                select(CachedLapSession).where(
                    CachedLapSession.season == season,
                    CachedLapSession.event == event,
                    CachedLapSession.session == session,
                    CachedLapSession.driver == driver,
                    CachedLapSession.requested_source == requested_source,
                )
            )
            if existing:
                existing.actual_source = actual_source
                existing.fallback = fallback
                existing.message = message
                existing.laps_json = payload
                existing.created_at = datetime.now(timezone.utc)
            else:
                db.add(
                    CachedLapSession(
                        season=season,
                        event=event,
                        session=session,
                        driver=driver,
                        requested_source=requested_source,
                        actual_source=actual_source,
                        fallback=fallback,
                        message=message,
                        laps_json=payload,
                    )
                )
            db.commit()
    except SQLAlchemyError as exc:
        logger.warning("Cache write skipped (database unavailable: %s)", exc.__class__.__name__)


def upsert_load_job(
    job_id: str,
    season: int,
    event: str,
    session: str,
    driver: str,
    requested_source: str,
    status: str,
    actual_source: str = "",
    fallback: bool = False,
    message: str = "",
    n_laps: int = 0,
) -> dict:
    try:
        init_db()
        now = datetime.now(timezone.utc)
        with SessionLocal() as db:
            job = db.get(SessionLoadJob, job_id)
            if job:
                job.status = status
                job.actual_source = actual_source
                job.fallback = fallback
                job.message = message
                job.n_laps = n_laps
                job.updated_at = now
            else:
                job = SessionLoadJob(
                    job_id=job_id,
                    season=season,
                    event=event,
                    session=session,
                    driver=driver,
                    requested_source=requested_source,
                    status=status,
                    actual_source=actual_source,
                    fallback=fallback,
                    message=message,
                    n_laps=n_laps,
                    created_at=now,
                    updated_at=now,
                )
                db.add(job)
            db.commit()
            db.refresh(job)
            return {
                "job_id": job.job_id,
                "season": job.season,
                "event": job.event,
                "session": job.session,
                "driver": job.driver,
                "requested_source": job.requested_source,
                "status": job.status,
                "source": job.actual_source,
                "fallback": job.fallback,
                "message": job.message,
                "n_laps": job.n_laps,
            }
    except SQLAlchemyError as exc:
        raise DatabaseUnavailableError(f"Database unavailable while tracking load job: {exc.__class__.__name__}") from exc


def get_load_job(job_id: str) -> dict | None:
    try:
        init_db()
        with SessionLocal() as db:
            job = db.get(SessionLoadJob, job_id)
            if not job:
                return None
            return {
                "job_id": job.job_id,
                "season": job.season,
                "event": job.event,
                "session": job.session,
                "driver": job.driver,
                "requested_source": job.requested_source,
                "status": job.status,
                "source": job.actual_source,
                "fallback": job.fallback,
                "message": job.message,
                "n_laps": job.n_laps,
            }
    except SQLAlchemyError as exc:
        raise DatabaseUnavailableError(f"Database unavailable while fetching load job: {exc.__class__.__name__}") from exc


def laps_to_csv(df: pd.DataFrame) -> str:
    buf = io.StringIO()
    cols = [c for c in df.columns]
    writer = csv.writer(buf)
    writer.writerow(cols)
    for row in df.itertuples(index=False):
        writer.writerow(list(row))
    return buf.getvalue()
