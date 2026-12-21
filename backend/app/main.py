import os
from typing import Any, Literal, Optional
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse, Response
from pydantic import BaseModel, Field

from app import db
from app.data.fastf1_source import InvalidSessionError, MissingDataError, OfflineNetworkError, load_circuit_position_data, load_telemetry
from app.data.jolpica_source import JolpicaUnavailableError, fetch_jolpica_race_summary, unavailable_jolpica_summary
from app.data.openf1_source import OpenF1UnavailableError, fetch_openf1_session_insights, simulated_openf1_insights
from app.data.simulated import DEG, simulate_circuit_position, simulate_telemetry
from app.data.validation import compute_telemetry_physics
from app.mathematics import core
from app.services import degradation, intelligence, replay, reporting, session_loader, storage, strategy as strat
from app.services.circuits import DRIVERS, get_circuit, list_circuits

_cors_origins = [
    o.strip()
    for o in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
    if o.strip()
]
for _vercel_host in (os.getenv("VERCEL_URL"), os.getenv("VERCEL_PROJECT_PRODUCTION_URL")):
    if _vercel_host:
        _origin = f"https://{_vercel_host.strip()}"
        if _origin not in _cors_origins:
            _cors_origins.append(_origin)

app = FastAPI(title="APEX TYRE LAB API", version="0.3.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

Src = Literal["simulated", "fastf1"]


def _load_or_http(
    source: Src,
    season: int,
    event: str,
    session: str,
    driver: str,
    compound: Optional[str] = None,
    stint: Optional[int] = None,
) -> dict:
    try:
        return session_loader.load_session_laps(
            source=source,
            season=season,
            event=event,
            session=session,
            driver=driver,
            compound=compound,
            stint=stint,
        )
    except InvalidSessionError as exc:
        raise HTTPException(400, str(exc)) from exc
    except MissingDataError as exc:
        raise HTTPException(404, str(exc)) from exc
    except OfflineNetworkError as exc:
        raise HTTPException(503, str(exc)) from exc


@app.get("/api/health")
def health():
    return {"status": "ok", "database": db.get_db_status()}


@app.get("/api/supabase/status")
def supabase_status():
    return {
        **db.get_db_status(),
        "project_ref": "kwfucutqpzcnbrbuvrem",
        "schema_tables": ["circuits_catalog", "cached_lap_sessions", "saved_reports", "session_load_jobs"],
        "rls_enabled": True,
    }


@app.get("/api/openf1/session-insights")
def openf1_session_insights(
    source: Src = "simulated",
    season: int = 2024,
    event: str = "British Grand Prix",
    session: str = "R",
    driver: str = "VER",
):
    """Fetch live OpenF1 pit stops, stints, sector speeds & weather with deterministic offline fallback."""
    if source == "simulated":
        return simulated_openf1_insights(season=season, event=event, session=session, driver=driver)
    try:
        return fetch_openf1_session_insights(season=season, event=event, session=session, driver=driver)
    except OpenF1UnavailableError as exc:
        return simulated_openf1_insights(
            season=season,
            event=event,
            session=session,
            driver=driver,
            reason=f"OpenF1 unavailable ({exc}); showing simulated fallback.",
        )


@app.get("/api/jolpica/race-summary")
def jolpica_race_summary(
    source: Src = "simulated",
    season: int = 2024,
    event: str = "British Grand Prix",
):
    """Fetch Ergast-compatible FIA race classification and driver standings from Jolpica F1 API."""
    if source == "simulated":
        return unavailable_jolpica_summary(
            season=season,
            event=event,
            reason="Simulated mode active; switch to FastF1 mode to query official Jolpica classification & standings.",
        )
    try:
        return fetch_jolpica_race_summary(season=season, event=event)
    except JolpicaUnavailableError as exc:
        return unavailable_jolpica_summary(
            season=season,
            event=event,
            reason=f"Jolpica F1 API unavailable ({exc}).",
        )


@app.get("/api/seasons")
def get_seasons():
    return {"seasons": session_loader.VALID_SEASONS}


@app.get("/api/events")
def get_events(season: int = 2024, source: Src = "simulated"):
    try:
        return session_loader.list_events_with_fallback(season=season, source=source)
    except InvalidSessionError as exc:
        raise HTTPException(400, str(exc)) from exc


@app.get("/api/sessions")
def get_sessions(season: int = 2024, event: str = "British Grand Prix"):
    try:
        session_loader.validate_session_params(season, event, "R")
    except InvalidSessionError as exc:
        raise HTTPException(400, str(exc)) from exc
    return {"season": season, "event": event, "sessions": session_loader.VALID_SESSIONS}


@app.get("/api/drivers")
def get_drivers(
    source: Src = "simulated",
    season: int = 2024,
    event: str = "British Grand Prix",
    session: str = "R",
):
    try:
        return session_loader.list_drivers_with_fallback(source=source, season=season, event=event, session=session)
    except InvalidSessionError as exc:
        raise HTTPException(400, str(exc)) from exc


@app.get("/api/stints")
def get_stints(
    source: Src = "simulated",
    season: int = 2024,
    event: str = "British Grand Prix",
    session: str = "R",
    driver: str = "VER",
    compound: Optional[str] = None,
):
    res = _load_or_http(source, season, event, session, driver, compound=compound)
    df = res["df"]
    stints = []
    if not df.empty:
        for stint_id, grp in df.groupby("stint"):
            stints.append(
                {
                    "stint": int(stint_id),
                    "compound": str(grp["compound"].iloc[0]),
                    "laps": int(len(grp)),
                    "start_lap": int(grp["lap"].min()),
                    "end_lap": int(grp["lap"].max()),
                }
            )
    return {
        "source": res["source"],
        "fallback": res["fallback"],
        "message": res["message"],
        "stints": stints,
    }


class SessionLoadReq(BaseModel):
    source: Src = "simulated"
    season: int = 2024
    event: str = "British Grand Prix"
    session: str = "R"
    driver: str = "VER"


@app.post("/api/sessions/load")
def start_session_load(req: SessionLoadReq):
    try:
        return session_loader.start_background_session_load(
            source=req.source,
            season=req.season,
            event=req.event,
            session=req.session,
            driver=req.driver,
        )
    except InvalidSessionError as exc:
        raise HTTPException(400, str(exc)) from exc
    except db.DatabaseUnavailableError as exc:
        raise HTTPException(503, str(exc)) from exc


@app.get("/api/sessions/load/{job_id}")
def get_session_load_status(job_id: str):
    try:
        job = storage.get_load_job(job_id)
    except db.DatabaseUnavailableError as exc:
        raise HTTPException(503, str(exc)) from exc
    if not job:
        raise HTTPException(404, f"Session load job '{job_id}' not found.")
    return job


@app.get("/api/meta")
def meta():
    return {
        "events": list_circuits(),
        "drivers": [{"code": k, **v} for k, v in DRIVERS.items()],
        "sessions": [s["code"] for s in session_loader.VALID_SESSIONS],
        "seasons": session_loader.VALID_SEASONS,
    }


@app.get("/api/laps")
def laps(
    source: Src = "simulated",
    season: int = 2024,
    event: str = "British Grand Prix",
    session: str = "R",
    driver: str = "VER",
    compound: Optional[str] = None,
    stint: Optional[int] = None,
):
    res = _load_or_http(source, season, event, session, driver, compound=compound, stint=stint)
    df = res["df"]
    return {
        "source": res["source"],
        "requested_source": res["requested_source"],
        "fallback": res["fallback"],
        "cached": res["cached"],
        "message": res["message"],
        "validation": res.get("validation"),
        "laps": df.where(df.notna(), None).to_dict("records"),
    }


@app.get("/api/degradation")
def degr(
    source: Src = "simulated",
    season: int = 2024,
    event: str = "British Grand Prix",
    session: str = "R",
    driver: str = "VER",
    compound: Optional[str] = None,
    stint: Optional[int] = None,
    exclude_outliers: bool = True,
):
    res = _load_or_http(source, season, event, session, driver, compound=compound, stint=stint)
    df = res["df"]
    out = degradation.analyse(df, exclude_outliers=exclude_outliers, source=res["source"])
    out["fallback"] = res["fallback"]
    out["message"] = (
        "No laps match the selected compound/stint filter." if df.empty else res["message"]
    )
    return out


@app.get("/api/telemetry")
def telemetry(
    source: Src = "simulated",
    season: int = 2024,
    event: str = "British Grand Prix",
    session: str = "R",
    driver: str = "VER",
    compound: Optional[str] = None,
    stint: Optional[int] = None,
):
    res = _load_or_http(source, season, event, session, driver, compound=compound, stint=stint)
    df = res["df"]
    stints = []
    if not df.empty:
        for stint_id, grp in df.groupby("stint"):
            stints.append(
                {
                    "stint": int(stint_id),
                    "compound": str(grp["compound"].iloc[0]),
                    "laps": int(len(grp)),
                    "avg_lap_time": round(float(grp["lap_time"].mean()), 3),
                    "best_lap_time": round(float(grp["lap_time"].min()), 3),
                    "avg_track_temp": round(float(grp["track_temp"].dropna().mean()), 2)
                    if grp["track_temp"].notna().any()
                    else None,
                    "max_speed_kmh": round(float(grp["top_speed_kmh"].dropna().max()), 1)
                    if "top_speed_kmh" in grp and grp["top_speed_kmh"].notna().any()
                    else None,
                }
            )
    label = (
        "Simulated fallback channels (FastF1 offline)"
        if res["fallback"]
        else "Simulated telemetry channels"
        if res["source"] == "simulated"
        else "Real timing & speed trap via FastF1"
    )
    return {
        "source": res["source"],
        "fallback": res["fallback"],
        "message": res["message"],
        "label": label,
        "stints": stints,
        "laps": df.where(df.notna(), None).to_dict("records"),
    }


@app.get("/api/circuits")
def circuits():
    return {"circuits": list_circuits(), "label": "Reference circuit parameters"}


@app.get("/api/telemetry/lap")
def telemetry_lap(
    source: Src = "simulated",
    season: int = 2024,
    event: str = "British Grand Prix",
    session: str = "R",
    driver: str = "VER",
    lap: int = 1,
):
    """Get telemetry channels (speed, throttle, brake, RPM, gear) vs distance for a specific lap."""
    fallback = False
    message = "Simulated telemetry channels."
    try:
        if source == "fastf1":
            data = load_telemetry(season, event, session, driver, lap)
            message = "Loaded real telemetry via FastF1."
        else:
            data = simulate_telemetry(race=event, driver=driver, lap=lap, season=season, session=session)
    except InvalidSessionError as exc:
        raise HTTPException(400, str(exc)) from exc
    except MissingDataError as exc:
        raise HTTPException(404, str(exc)) from exc
    except OfflineNetworkError as exc:
        data = simulate_telemetry(race=event, driver=driver, lap=lap, season=season, session=session)
        fallback = True
        message = f"FastF1 telemetry offline ({exc}). Fell back to simulated telemetry."

    actual_source = data.get("source", "simulated")
    label = (
        "Simulated telemetry channels (FastF1 offline)"
        if fallback
        else "Simulated telemetry channels"
        if actual_source == "simulated"
        else "Real telemetry via FastF1"
    )
    circ = get_circuit(event)
    physics = compute_telemetry_physics(data, length_km=float(circ.get("length_km", 5.0)))
    return {
        "source": actual_source,
        "fallback": fallback,
        "message": message,
        "label": label,
        "physics": physics,
        **data,
    }


@app.get("/api/telemetry/compare")
def telemetry_compare(
    source: Src = "simulated",
    season: int = 2024,
    event: str = "British Grand Prix",
    session: str = "R",
    driver: str = "VER",
    lap: int = 1,
    compare_driver: str | None = None,
    compare_lap: int | None = None,
):
    """Compare telemetry between two laps or two drivers."""
    fallback = False
    message = "Simulated telemetry comparison."
    try:
        if source == "fastf1":
            primary = load_telemetry(season, event, session, driver, lap)
            secondary = (
                load_telemetry(season, event, session, compare_driver or driver, compare_lap or lap)
                if (compare_driver or compare_lap)
                else None
            )
            message = "Loaded real telemetry comparison via FastF1."
        else:
            primary = simulate_telemetry(race=event, driver=driver, lap=lap, season=season, session=session)
            secondary = (
                simulate_telemetry(race=event, driver=compare_driver or driver, lap=compare_lap or lap, season=season, session=session)
                if (compare_driver or compare_lap)
                else None
            )
    except InvalidSessionError as exc:
        raise HTTPException(400, str(exc)) from exc
    except MissingDataError as exc:
        raise HTTPException(404, str(exc)) from exc
    except OfflineNetworkError as exc:
        primary = simulate_telemetry(race=event, driver=driver, lap=lap, season=season, session=session)
        secondary = (
            simulate_telemetry(race=event, driver=compare_driver or driver, lap=compare_lap or lap, season=season, session=session)
            if (compare_driver or compare_lap)
            else None
        )
        fallback = True
        message = f"FastF1 telemetry offline ({exc}). Fell back to simulated telemetry comparison."

    delta = None
    if secondary:
        def _diff_channel(key: str):
            p_arr = primary.get(key)
            s_arr = secondary.get(key)
            if not p_arr or not s_arr:
                return None
            return [
                (s - p) if (s is not None and p is not None) else None
                for s, p in zip(s_arr, p_arr)
            ]

        delta = {
            "speed_kmh": _diff_channel("speed_kmh"),
            "throttle_pct": _diff_channel("throttle_pct"),
            "brake_pct": _diff_channel("brake_pct"),
        }

    actual_source = primary.get("source", "simulated")
    label = (
        "Simulated telemetry comparison (FastF1 offline)"
        if fallback
        else "Simulated telemetry comparison"
        if actual_source == "simulated"
        else "Real telemetry comparison via FastF1"
    )
    return {
        "source": actual_source,
        "fallback": fallback,
        "message": message,
        "label": label,
        "primary": {"driver": driver, "lap": lap, **primary},
        "secondary": {"driver": compare_driver or driver, "lap": compare_lap or lap, **secondary} if secondary else None,
        "delta": delta,
    }


@app.get("/api/circuit/track")
def circuit_track(
    source: Src = "simulated",
    season: int = 2024,
    event: str = "British Grand Prix",
    session: str = "R",
    driver: str = "VER",
):
    """Get circuit X,Y position data (FastF1 telemetry or bacinger/f1-circuits GeoJSON layout)."""
    fallback = False
    try:
        if source == "fastf1":
            data = load_circuit_position_data(season, event, session, driver)
        else:
            data = simulate_circuit_position(race=event, driver=driver)
    except InvalidSessionError as exc:
        raise HTTPException(400, str(exc)) from exc
    except MissingDataError as exc:
        raise HTTPException(404, str(exc)) from exc
    except OfflineNetworkError:
        data = simulate_circuit_position(race=event, driver=driver)
        fallback = True

    geom = data.get("geometry_source", "bacinger/f1-circuits")
    label = (
        f"Real GeoJSON layout ({geom}) with simulated speed fallback"
        if fallback
        else f"Official {geom} track map with simulated speed profile"
        if data.get("source") == "simulated"
        else "Real circuit position data via FastF1"
    )
    return {"source": data["source"], "fallback": fallback, "label": label, **data}


@app.get("/api/performance/pca")
def performance_pca(
    source: Src = "simulated",
    season: int = 2024,
    event: str = "British Grand Prix",
    session: str = "R",
    variables: Optional[str] = None,
):
    frames = {}
    any_fallback = False
    for code in DRIVERS:
        res = _load_or_http(source, season, event, session, code)
        frames[code] = (res["df"], res["source"])
        any_fallback = any_fallback or bool(res.get("fallback", False))
    var_list = [v.strip() for v in variables.split(",") if v.strip()] if variables else None
    try:
        out = intelligence.compute_driver_pca(frames, variables=var_list)
        out["fallback"] = any_fallback
        return out
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc


class Stint(BaseModel):
    compound: Literal["SOFT", "MEDIUM", "HARD"]
    laps: int = Field(gt=0)


class Strat(BaseModel):
    name: str
    stints: list[Stint]


class SimReq(BaseModel):
    race_laps: int = Field(52, gt=0)
    pit_loss: float = Field(22.0, ge=0)
    base_pace: float = Field(90.0, gt=30)
    deg_multiplier: float = Field(1.0, gt=0)
    deg_slopes: Optional[dict[str, float]] = None
    compound_offsets: Optional[dict[str, float]] = None
    event: Optional[str] = None
    safety_car_lap: Optional[int] = Field(None, ge=1)
    safety_car_pit_loss: Optional[float] = Field(None, ge=0)
    strategies: list[Strat] = Field(min_length=1)


@app.post("/api/strategy/simulate")
def simulate(r: SimReq):
    for s in r.strategies:
        if sum(x.laps for x in s.stints) != r.race_laps:
            raise HTTPException(422, f"'{s.name}' stints must sum to {r.race_laps} laps")
    if r.safety_car_lap is not None and r.safety_car_lap > r.race_laps:
        raise HTTPException(422, f"Safety car lap {r.safety_car_lap} exceeds race length {r.race_laps}")
    mult = r.deg_multiplier
    base = r.base_pace
    if r.event:
        circ = get_circuit(r.event)
        if r.base_pace == 90.0:
            base = circ["base_lap_s"]
        if r.deg_multiplier == 1.0:
            mult = circ["deg_multiplier"]
    deg = {k: (r.deg_slopes[k] if r.deg_slopes and k in r.deg_slopes else v * mult) for k, v in DEG.items()}
    res = [
        strat.simulate(
            s.model_dump(),
            r.race_laps,
            r.pit_loss,
            base=base,
            deg=deg,
            offsets=r.compound_offsets,
            safety_car_lap=r.safety_car_lap,
            safety_car_pit_loss=r.safety_car_pit_loss,
        )
        for s in r.strategies
    ]
    best = min(res, key=lambda x: x["total_time"])
    return dict(
        label="SIMULATION - not an actual team strategy",
        results=res,
        fastest=best["name"],
        gaps={x["name"]: x["total_time"] - best["total_time"] for x in res},
        crossover_series=strat.compute_crossover_deltas(res),
        safety_car_lap=r.safety_car_lap,
        explanation=strat.explain_comparison(res, r.pit_loss, safety_car_lap=r.safety_car_lap),
        deg_used=deg,
        base_pace_used=base,
    )


class ReportCreateReq(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    kind: Literal["degradation", "strategy", "telemetry", "pca"]
    source: Src = "simulated"
    driver: str = "VER"
    event: str = "British Grand Prix"
    season: int = 2024
    payload: dict[str, Any]


@app.get("/api/reports")
def get_reports():
    try:
        return {"reports": storage.list_reports()}
    except db.DatabaseUnavailableError as exc:
        raise HTTPException(503, str(exc)) from exc


@app.post("/api/reports")
def create_report(r: ReportCreateReq):
    try:
        return storage.save_report(r.title, r.kind, r.source, r.driver, r.event, r.season, r.payload)
    except db.DatabaseUnavailableError as exc:
        raise HTTPException(503, str(exc)) from exc


@app.delete("/api/reports/{report_id}")
def remove_report(report_id: int):
    try:
        if not storage.delete_report(report_id):
            raise HTTPException(404, "Report not found")
        return {"deleted": report_id}
    except db.DatabaseUnavailableError as exc:
        raise HTTPException(503, str(exc)) from exc


@app.get("/api/reports/export.csv")
def export_csv(
    source: Src = "simulated",
    season: int = 2024,
    event: str = "British Grand Prix",
    session: str = "R",
    driver: str = "VER",
    compound: Optional[str] = None,
    stint: Optional[int] = None,
    exclude_outliers: bool = True,
    include_degradation: bool = True,
):
    res = _load_or_http(source, season, event, session, driver, compound=compound, stint=stint)
    if include_degradation:
        deg_res = degradation.analyse(res["df"], exclude_outliers=exclude_outliers)
        deg_res["source"] = res["source"]
        csv_text = reporting.build_laps_and_degradation_csv(
            res["df"],
            deg_res,
            season=season,
            event=event,
            session=session,
            driver=driver,
        )
    else:
        csv_text = storage.laps_to_csv(res["df"])
    filename = f"apex_tyre_lab_{season}_{event.lower().replace(' ', '_')}_{driver}_{res['source']}.csv"
    return PlainTextResponse(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


class ReportGenerateReq(BaseModel):
    format: Literal["pdf", "csv"] = "pdf"
    source: Src = "simulated"
    season: int = 2024
    event: str = "British Grand Prix"
    session: str = "R"
    driver: str = "VER"
    compound: Optional[str] = None
    stint: Optional[int] = None
    exclude_outliers: bool = True
    include_sections: Optional[list[str]] = None
    save_history: bool = True


@app.post("/api/reports/generate")
def generate_report(r: ReportGenerateReq):
    res = _load_or_http(r.source, r.season, r.event, r.session, r.driver, compound=r.compound, stint=r.stint)
    deg_res = degradation.analyse(res["df"], exclude_outliers=r.exclude_outliers)
    deg_res["source"] = res["source"]
    slug = f"apex_tyre_lab_{r.season}_{r.event.lower().replace(' ', '_')}_{r.driver}_{res['source']}"

    if r.save_history:
        try:
            storage.save_report(
                title=f"{r.driver} {r.format.upper()} Report ({r.season} {r.event})",
                kind="degradation",
                source=res["source"],
                driver=r.driver,
                event=r.event,
                season=r.season,
                payload={
                    "format": r.format,
                    "n_laps": deg_res.get("n_laps"),
                    "n_used": deg_res.get("n_used"),
                    "n_outliers": deg_res.get("n_outliers"),
                    "exclude_outliers": r.exclude_outliers,
                    "per_compound_linear": deg_res.get("per_compound_linear"),
                    "advanced_r2": (deg_res.get("advanced") or {}).get("r2"),
                    "fallback": res.get("fallback", False),
                },
            )
        except db.DatabaseUnavailableError:
            pass

    if r.format == "csv":
        csv_text = reporting.build_laps_and_degradation_csv(
            res["df"],
            deg_res,
            season=r.season,
            event=r.event,
            session=r.session,
            driver=r.driver,
        )
        return PlainTextResponse(
            content=csv_text,
            media_type="text/csv",
            headers={"Content-Disposition": f'attachment; filename="{slug}.csv"'},
        )

    pdf_bytes = reporting.build_engineering_pdf(
        df=res["df"],
        deg_result=deg_res,
        season=r.season,
        event=r.event,
        session=r.session,
        driver=r.driver,
        source_requested=r.source,
        fallback=bool(res.get("fallback", False)),
        include_sections=r.include_sections,
    )
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{slug}.pdf"'},
    )


class VecReq(BaseModel):
    a: list[float]
    b: list[float]
    scalar: float = 2.0


class MatReq(BaseModel):
    A: list[list[float]]
    B: Optional[list[list[float]]] = None


class SysReq(BaseModel):
    A: list[list[float]]
    b: list[float]
    method: Literal["gaussian", "gauss-jordan", "lu", "jacobi", "gauss-seidel"] = "gaussian"
    tol: float = Field(1e-8, gt=0)
    max_iter: int = Field(200, ge=1, le=2000)


class SvdReq(BaseModel):
    A: list[list[float]]
    k: Optional[int] = None


class PolyReq(BaseModel):
    coeffs: Optional[list[float]] = None
    x_eval: float = 1.0
    x_points: Optional[list[float]] = None
    y_points: Optional[list[float]] = None
    degree: int = Field(2, ge=1, le=6)


class RecipReq(BaseModel):
    coeffs: Optional[list[float]] = None
    distance_km: Optional[float] = None
    lap_times_s: Optional[list[float]] = None


class LsqReq(BaseModel):
    A: list[list[float]]
    b: list[float]


class VectorSpacesReq(BaseModel):
    vectors: list[list[float]]
    target: Optional[list[float]] = None


class LinearTransformReq(BaseModel):
    A: list[list[float]]
    operation: Literal["kernel_image", "apply", "compose", "inverse", "change_basis"] = "kernel_image"
    v: Optional[list[float]] = None
    B: Optional[list[list[float]]] = None


class TheoryEq1Req(BaseModel):
    coeffs: list[float]
    x_eval: float = 1.0
    transform_type: Optional[Literal["translate", "scale", "reciprocal", "depress"]] = None
    shift: Optional[float] = None
    scale: Optional[float] = None


class TheoryEq2Req(BaseModel):
    coeffs: list[float]
    method: Literal["solve", "sturm", "bounds"] = "solve"
    interval_a: Optional[float] = None
    interval_b: Optional[float] = None


def guard(fn, *a):
    try:
        return fn(*a)
    except Exception as e:
        raise HTTPException(422, str(e))


@app.post("/api/math/vectors")
def m1(r: VecReq):
    return guard(core.vectors, r.a, r.b, r.scalar)


@app.post("/api/math/matrices")
def m2(r: MatReq):
    return guard(core.matrices, r.A, r.B)


@app.post("/api/math/eigenvalues")
def m3(r: MatReq):
    return guard(core.eigen, r.A)


@app.post("/api/math/linear-systems")
def m4(r: SysReq):
    return guard(core.linear_systems, r.A, r.b, r.method, r.tol, r.max_iter)


@app.post("/api/math/svd")
def m5(r: SvdReq):
    return guard(core.svd, r.A, r.k)


@app.post("/api/math/polynomials")
def m6(r: PolyReq):
    return guard(core.polynomials, r.coeffs, r.x_eval, r.x_points, r.y_points, r.degree)


@app.post("/api/math/reciprocal")
def m7(r: RecipReq):
    return guard(core.reciprocal, r.coeffs, r.distance_km, r.lap_times_s)


@app.post("/api/math/least-squares")
def m8(r: LsqReq):
    return guard(core.least_squares, r.A, r.b)


@app.post("/api/math/vector-spaces")
def m9(r: VectorSpacesReq):
    return guard(core.vector_spaces, r.vectors, r.target)


@app.post("/api/math/linear-transformations")
def m10(r: LinearTransformReq):
    return guard(core.linear_transformations, r.A, r.operation, r.v, r.B)


@app.post("/api/math/theory-equations-1")
def m11(r: TheoryEq1Req):
    return guard(core.theory_of_equations_1, r.coeffs, r.x_eval, r.transform_type, r.shift, r.scale)


@app.post("/api/math/theory-equations-2")
def m12(r: TheoryEq2Req):
    return guard(core.theory_of_equations_2, r.coeffs, r.method, r.interval_a, r.interval_b)


@app.get("/api/replay/library")
def replay_library(season: Optional[int] = None, driver: Optional[str] = None):
    return replay.list_replay_library(season=season, driver=driver)


@app.get("/api/replay/session")
def replay_session(
    source: Src = "simulated",
    season: int = 2024,
    event: str = "British Grand Prix",
    session: str = "R",
    driver: str = "VER",
    lap: Optional[int] = None,
):
    try:
        return replay.get_replay_session(
            season=season,
            event=event,
            session=session,
            driver=driver,
            source=source,
            lap=lap,
        )
    except InvalidSessionError as exc:
        raise HTTPException(400, str(exc)) from exc
    except MissingDataError as exc:
        raise HTTPException(404, str(exc)) from exc
    except OfflineNetworkError as exc:
        raise HTTPException(503, str(exc)) from exc
