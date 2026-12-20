"""SQLAlchemy database layer supporting local SQLite and Supabase PostgreSQL (apex_tyre_lab schema)."""

import os
from datetime import datetime, timezone
from sqlalchemy import Boolean, DateTime, Integer, String, Text, UniqueConstraint, create_engine, text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker

try:
    from dotenv import load_dotenv

    load_dotenv(os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env"))
except ImportError:
    pass

DEFAULT_SQLITE_PATH = (
    "/tmp/apex_lab.db"
    if os.environ.get("VERCEL")
    else os.path.join(os.path.dirname(os.path.dirname(__file__)), "apex_lab.db")
)
DEFAULT_SCHEMA = os.environ.get("SUPABASE_SCHEMA", "apex_tyre_lab").strip() or "apex_tyre_lab"


class DatabaseUnavailableError(RuntimeError):
    """Raised when the configured SQLite or PostgreSQL database cannot be reached or written."""


def _normalize_pg_url(url: str) -> str:
    if url.startswith("postgres://"):
        url = "postgresql+psycopg://" + url[len("postgres://") :]
    elif url.startswith("postgresql://") and "+psycopg" not in url:
        url = "postgresql+psycopg://" + url[len("postgresql://") :]
    return url


def get_database_url() -> str:
    env_url = (os.environ.get("SUPABASE_DB_URL") or os.environ.get("DATABASE_URL") or "").strip()
    if env_url:
        return _normalize_pg_url(env_url)
    sqlite_path = os.environ.get("APEX_DB_PATH", DEFAULT_SQLITE_PATH)
    return f"sqlite:///{sqlite_path}"


def build_engine(url: str | None = None):
    db_url = _normalize_pg_url(url) if url else get_database_url()
    if db_url.startswith("sqlite"):
        return create_engine(db_url, connect_args={"check_same_thread": False}, pool_pre_ping=True, future=True)

    # PostgreSQL / Supabase connection targeting isolated apex_tyre_lab schema
    connect_args = {"options": f"-c search_path={DEFAULT_SCHEMA},public"}
    return create_engine(db_url, connect_args=connect_args, pool_pre_ping=True, future=True)


engine = build_engine()
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


class CachedLapSession(Base):
    __tablename__ = "cached_lap_sessions"
    __table_args__ = (
        UniqueConstraint("season", "event", "session", "driver", "requested_source", name="uq_session_key"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    season: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    event: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    session: Mapped[str] = mapped_column(String(16), nullable=False)
    driver: Mapped[str] = mapped_column(String(16), nullable=False)
    requested_source: Mapped[str] = mapped_column(String(24), nullable=False)
    actual_source: Mapped[str] = mapped_column(String(24), nullable=False)
    fallback: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    message: Mapped[str] = mapped_column(String(300), default="", nullable=False)
    laps_json: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False
    )


class SavedAnalysis(Base):
    __tablename__ = "saved_reports"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    kind: Mapped[str] = mapped_column(String(40), nullable=False)
    source: Mapped[str] = mapped_column(String(24), nullable=False)
    driver: Mapped[str] = mapped_column(String(16), nullable=False)
    event: Mapped[str] = mapped_column(String(120), nullable=False)
    season: Mapped[int] = mapped_column(Integer, nullable=False)
    payload_json: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False
    )


class SessionLoadJob(Base):
    __tablename__ = "session_load_jobs"

    job_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    season: Mapped[int] = mapped_column(Integer, nullable=False)
    event: Mapped[str] = mapped_column(String(120), nullable=False)
    session: Mapped[str] = mapped_column(String(16), nullable=False)
    driver: Mapped[str] = mapped_column(String(16), nullable=False)
    requested_source: Mapped[str] = mapped_column(String(24), nullable=False)
    status: Mapped[str] = mapped_column(String(24), nullable=False)
    actual_source: Mapped[str] = mapped_column(String(24), default="", nullable=False)
    fallback: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    message: Mapped[str] = mapped_column(String(320), default="", nullable=False)
    n_laps: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False
    )


def init_db() -> None:
    db_url = get_database_url()
    if not db_url.startswith("sqlite"):
        with engine.begin() as conn:
            conn.execute(text(f"CREATE SCHEMA IF NOT EXISTS {DEFAULT_SCHEMA}"))
    Base.metadata.create_all(bind=engine)


def reconfigure_engine(url: str) -> None:
    """Allow tests or runtime config to point SQLAlchemy at a fresh SQLite/PostgreSQL URL."""
    global engine
    engine = build_engine(url)
    SessionLocal.configure(bind=engine)
    Base.metadata.create_all(bind=engine)


def get_db_status() -> dict:
    url = get_database_url()
    is_sqlite = url.startswith("sqlite")
    supa_url = os.environ.get("SUPABASE_URL", "").strip()
    reachable = False
    db_error = None
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        reachable = True
    except Exception as exc:
        db_error = exc.__class__.__name__

    return {
        "backend": "sqlite" if is_sqlite else "supabase-postgres",
        "schema": "main" if is_sqlite else DEFAULT_SCHEMA,
        "supabase_url_configured": bool(supa_url),
        "supabase_url": supa_url or None,
        "db_reachable": reachable,
        "postgres_connected": (not is_sqlite) and reachable,
        "db_error": db_error,
    }


try:
    init_db()
except Exception:
    # Allow API startup even if remote Postgres or DB path is temporarily unreachable
    pass
