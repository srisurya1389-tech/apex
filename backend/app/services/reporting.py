"""Comprehensive CSV & styled ReportLab PDF generation for APEX TYRE LAB."""

from __future__ import annotations

import csv
import io
from datetime import datetime, timezone
from typing import Any

import pandas as pd
from reportlab.graphics.charts.barcharts import VerticalBarChart
from reportlab.graphics.charts.lineplots import LinePlot
from reportlab.graphics.shapes import Drawing, String
from reportlab.graphics.widgets.markers import makeMarker
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    HRFlowable,
    KeepTogether,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from app.data.simulated import DEG, DRIVERS, get_circuit
from app.mathematics import core as math_core
from app.services import degradation as deg_svc
from app.services import strategy as strat_svc

ACCENT_RED = colors.HexColor("#E10600")
DARK_BG = colors.HexColor("#11131A")
DARK_ROW = colors.HexColor("#1A1E29")
LIGHT_ROW = colors.HexColor("#F8FAFC")
ALT_ROW = colors.HexColor("#F1F5F9")
BORDER_GREY = colors.HexColor("#CBD5E1")
MUTED_TEXT = colors.HexColor("#475569")
AMBER_BG = colors.HexColor("#FEF3C7")
AMBER_TEXT = colors.HexColor("#92400E")


def build_laps_and_degradation_csv(
    df: pd.DataFrame,
    deg_result: dict[str, Any],
    *,
    season: int,
    event: str,
    session: str,
    driver: str,
) -> str:
    """Export both filtered lap rows and fitted degradation summaries into a single structured CSV."""
    buf = io.StringIO()
    writer = csv.writer(buf)

    writer.writerow(["# APEX TYRE LAB - LAPS & DEGRADATION CSV EXPORT"])
    writer.writerow(
        [
            "generated_utc",
            datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "season",
            season,
            "event",
            event,
            "session",
            session,
            "driver",
            driver,
            "data_source",
            deg_result.get("source", "simulated"),
            "exclude_outliers",
            deg_result.get("exclude_outliers", True),
        ]
    )
    writer.writerow([])

    # Section A: Filtered Laps Table
    writer.writerow(["# SECTION 1: LAP-BY-LAP DATA"])
    laps_table = deg_result.get("laps_table") or []
    extra_by_lap = {int(r.lap): (getattr(r, "fuel_proxy", ""), getattr(r, "track_temp", "")) for r in df.itertuples()} if not df.empty else {}
    if laps_table:
        cols = ["lap", "stint", "compound", "tyre_age", "lap_time", "fuel_proxy", "track_temp", "is_outlier", "outlier_reason"]
        writer.writerow(cols)
        for row in laps_table:
            fp, tt = extra_by_lap.get(int(row.get("lap", 0)), ("", ""))
            writer.writerow(
                [
                    row.get("lap", ""),
                    row.get("stint", ""),
                    row.get("compound", ""),
                    row.get("tyre_age", ""),
                    row.get("lap_time", ""),
                    fp,
                    tt,
                    row.get("is_outlier", ""),
                    row.get("outlier_reason", ""),
                ]
            )
    else:
        cols = list(df.columns)
        writer.writerow(cols)
        for row in df.itertuples(index=False):
            writer.writerow(list(row))

    writer.writerow([])

    # Section B: Per-Compound Linear Fits
    writer.writerow(["# SECTION 2: PER-COMPOUND LINEAR DEGRADATION (MODEL-ESTIMATED: T = T0 + k*L)"])
    writer.writerow(["compound", "T0_sec", "slope_k_sec_per_lap", "k_se", "r2", "n_laps", "label"])
    for comp, stats in (deg_result.get("per_compound_linear") or {}).items():
        writer.writerow(
            [
                comp,
                stats.get("T0"),
                stats.get("k"),
                stats.get("k_se"),
                stats.get("r2"),
                stats.get("n"),
                stats.get("label", "Model-Estimated"),
            ]
        )

    writer.writerow([])

    # Section C: Per-Stint Linear Fits
    writer.writerow(["# SECTION 3: PER-STINT LINEAR DEGRADATION (MODEL-ESTIMATED)"])
    writer.writerow(["stint", "compound", "T0_sec", "slope_k_sec_per_lap", "k_se", "r2", "n_laps", "label"])
    for s in deg_result.get("per_stint_linear") or []:
        writer.writerow(
            [
                s.get("stint"),
                s.get("compound"),
                s.get("T0"),
                s.get("k"),
                s.get("k_se"),
                s.get("r2"),
                s.get("n"),
                s.get("label", "Model-Estimated"),
            ]
        )

    writer.writerow([])

    # Section D: Multivariate Model
    adv = deg_result.get("advanced") or {}
    writer.writerow(["# SECTION 4: MULTIVARIATE OLS MODEL (T = b0 + b1*L + b2*L^2 + b3*F + b4*W)"])
    writer.writerow(["parameter", "estimate", "std_error", "r2", "residual_sigma", "warning"])
    coeffs = adv.get("coef") or adv.get("coeffs") or {}
    ses = adv.get("se") or {}
    if coeffs:
        for pname, est in coeffs.items():
            writer.writerow([pname, est, ses.get(pname, ""), adv.get("r2"), adv.get("sigma"), adv.get("warning", "")])
    else:
        writer.writerow(["UNAVAILABLE", "", "", adv.get("r2", ""), adv.get("sigma", ""), adv.get("warning", "Multivariate OLS unavailable (insufficient samples).")])

    return buf.getvalue()


def _build_degradation_chart(deg_result: dict[str, Any]) -> Drawing:
    """Create a vector LinePlot of clean lap times vs tyre age with fitted linear trend."""
    drawing = Drawing(480, 175)
    drawing.add(String(0, 162, "Tyre Degradation: Clean Lap Time (s) vs Tyre Age (laps)", fontName="Helvetica-Bold", fontSize=9.5, fillColor=DARK_BG))

    series = deg_result.get("series") or []
    if len(series) < 2:
        drawing.add(String(12, 85, "Insufficient clean laps for chart plotting.", fontName="Helvetica", fontSize=8.5, fillColor=MUTED_TEXT))
        return drawing

    pts_measured = sorted(
        [(float(p["tyre_age"]), float(p.get("measured_lap_time", p.get("lap_time", 0.0)))) for p in series],
        key=lambda t: t[0],
    )
    # Overlay dominant compound linear fit if available
    pcl = deg_result.get("per_compound_linear") or {}
    trend_pts: list[tuple[float, float]] = []
    if pcl:
        main_comp = max(pcl.items(), key=lambda kv: kv[1].get("n", 0))[1]
        t0, k = float(main_comp["T0"]), float(main_comp["k"])
        ages = sorted({p[0] for p in pts_measured})
        trend_pts = [(ages[0], t0 + k * ages[0]), (ages[-1], t0 + k * ages[-1])]

    lp = LinePlot()
    lp.x = 38
    lp.y = 24
    lp.width = 415
    lp.height = 125
    lp.data = [pts_measured, trend_pts] if trend_pts else [pts_measured]

    lp.lines[0].strokeColor = ACCENT_RED
    lp.lines[0].strokeWidth = 1.4
    lp.lines[0].symbol = makeMarker("FilledCircle")
    lp.lines[0].symbol.size = 3
    lp.lines[0].symbol.fillColor = ACCENT_RED
    if trend_pts:
        lp.lines[1].strokeColor = colors.HexColor("#0284C7")
        lp.lines[1].strokeWidth = 1.6
        lp.lines[1].strokeDashArray = [4, 2]

    all_y = [p[1] for p in pts_measured] + [p[1] for p in trend_pts]
    ymin, ymax = min(all_y), max(all_y)
    pad = max(0.3, (ymax - ymin) * 0.15)
    lp.yValueAxis.valueMin = round(ymin - pad, 1)
    lp.yValueAxis.valueMax = round(ymax + pad, 1)
    lp.yValueAxis.labels.fontSize = 7.5
    lp.xValueAxis.labels.fontSize = 7.5
    lp.xValueAxis.valueMin = 0

    drawing.add(lp)
    drawing.add(String(220, 6, "Tyre Age (laps)  |  Red: Observed Laps  |  Blue Dashed: Linear Fit", fontName="Helvetica", fontSize=7.5, fillColor=MUTED_TEXT))
    return drawing


def _build_strategy_chart(sim_results: list[dict[str, Any]]) -> Drawing:
    """Create a vector VerticalBarChart comparing simulated total race times."""
    drawing = Drawing(480, 155)
    drawing.add(String(0, 142, "SIMULATION: Total Predicted Race Time Comparison (seconds)", fontName="Helvetica-Bold", fontSize=9.5, fillColor=DARK_BG))

    if not sim_results:
        drawing.add(String(12, 75, "No strategy simulation results available.", fontName="Helvetica", fontSize=8.5, fillColor=MUTED_TEXT))
        return drawing

    chart = VerticalBarChart()
    chart.x = 45
    chart.y = 26
    chart.width = 410
    chart.height = 102
    totals = [round(float(r["total_time"]), 1) for r in sim_results]
    chart.data = [totals]
    chart.categoryAxis.categoryNames = [str(r["name"])[:22] for r in sim_results]
    chart.categoryAxis.labels.fontSize = 8
    chart.valueAxis.labels.fontSize = 7.5

    tmin, tmax = min(totals), max(totals)
    chart.valueAxis.valueMin = max(0, int(tmin - max(25.0, (tmax - tmin) * 2.0)))
    chart.valueAxis.valueMax = int(tmax + max(15.0, (tmax - tmin) * 0.8))
    chart.bars[0].fillColor = ACCENT_RED
    chart.bars[0].strokeColor = colors.HexColor("#991B1B")
    chart.barLabelFormat = "%.1fs"
    chart.barLabels.nudge = 6
    chart.barLabels.fontSize = 7.5

    drawing.add(chart)
    return drawing


def _default_strategy_comparison(deg_result: dict[str, Any], event: str) -> dict[str, Any]:
    circ = get_circuit(event)
    race_laps = int(circ["race_laps"])
    base_pace = float(circ["base_lap_s"])
    pit_loss = float(circ.get("pit_loss_s", 22.0))
    mult = float(circ["deg_multiplier"])
    pcl = deg_result.get("per_compound_linear") or {}

    slopes = {
        c: max(0.01, float(pcl[c]["k"])) if c in pcl and pcl[c].get("k", 0) > 0 else round(DEG[c] * mult, 4)
        for c in ("SOFT", "MEDIUM", "HARD")
    }
    s1_l1 = max(12, round(race_laps * 0.42))
    s1_l2 = race_laps - s1_l1
    s2_l1 = max(10, round(race_laps * 0.25))
    s2_l2 = max(12, round(race_laps * 0.37))
    s2_l3 = race_laps - s2_l1 - s2_l2

    strategies = [
        {"name": "1-Stop Med -> Hard", "stints": [{"compound": "MEDIUM", "laps": s1_l1}, {"compound": "HARD", "laps": s1_l2}]},
        {"name": "2-Stop Soft -> Med -> Hard", "stints": [{"compound": "SOFT", "laps": s2_l1}, {"compound": "MEDIUM", "laps": s2_l2}, {"compound": "HARD", "laps": s2_l3}]},
    ]
    res = [strat_svc.simulate(s, race_laps, pit_loss, base=base_pace, deg=slopes) for s in strategies]
    best = min(res, key=lambda x: x["total_time"])
    return {
        "label": "SIMULATION - not an actual team strategy",
        "results": res,
        "fastest": best["name"],
        "gaps": {x["name"]: x["total_time"] - best["total_time"] for x in res},
        "explanation": strat_svc.explain_comparison(res, pit_loss),
        "deg_used": slopes,
        "race_laps": race_laps,
        "pit_loss": pit_loss,
    }


def _default_math_snapshot(deg_result: dict[str, Any]) -> list[list[str]]:
    mat = math_core.matrices([[1, 2, 3], [0, 1, 4], [5, 6, 0]])
    sys_res = math_core.linear_systems([[10, 1, 1], [1, 10, 1], [1, 1, 10]], [12, 12, 12], "gauss-seidel")
    eig_res = math_core.eigen([[4, 1], [2, 3]])
    t1 = math_core.theory_of_equations_1([1, -6, 11, -6])
    t2 = math_core.theory_of_equations_2([1, 0, -5, 0, 4], method="sturm")
    rec = math_core.reciprocal([2, -9, 14, -9, 2])
    svd_res = math_core.svd([[3, 1], [1, 3], [0, 2]], k=1)

    adv_r2 = (deg_result.get("advanced") or {}).get("r2", "N/A")
    return [
        ["Module", "Operation / Topic", "Key Result"],
        ["03 Matrices", "3x3 Determinant & Rank", f"det = {mat['determinant']:.2f}, rank = {mat['rank']}"],
        ["05 Linear Systems", "Gauss-Seidel (tol=1e-8)", f"x = {[round(v, 3) for v in sys_res['solution']]}, {sys_res['iterations']} iters"],
        ["06 Eigenvalues", "Char. Poly Roots & Trace", f"lambda = {eig_res['eigenvalues']}, tr = {eig_res['trace']:.2f}"],
        ["07 Theory Eq I", "Cubic Roots & Vieta Sum", f"roots = {t1['real_roots']}, sum = {t1['vieta']['sum_roots']}"],
        ["08 Theory Eq II", "Descartes & Sturm Count", f"Sturm real roots = {t2['sturm_real_roots']}, bound = {t2['tightest_bound']:.2f}"],
        ["09 Reciprocal Eq", "Type I Quartic (y=x+1/x)", f"roots = {rec['real_roots']}"],
        ["10 SVD", "Rank-1 Energy Retention", f"sigma_1 = {svd_res['S'][0]:.3f}, energy = {svd_res['energy_kept']*100:.1f}%"],
        ["OLS Fit (Session)", "Multivariate Degradation R^2", f"R^2 = {adv_r2}"],
    ]


def build_engineering_pdf(
    *,
    df: pd.DataFrame,
    deg_result: dict[str, Any],
    season: int,
    event: str,
    session: str,
    driver: str,
    source_requested: str,
    fallback: bool,
    strategy_override: dict[str, Any] | None = None,
    math_rows_override: list[list[str]] | None = None,
    include_sections: list[str] | None = None,
) -> bytes:
    """Build a professionally styled multi-section PDF report using ReportLab."""
    sections = set(include_sections or ["stints", "charts", "degradation", "strategy", "math", "assumptions"])
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=15 * mm,
        bottomMargin=16 * mm,
        title=f"APEX TYRE LAB - {season} {event} ({driver})",
        author="APEX TYRE LAB",
    )

    styles = getSampleStyleSheet()
    h1 = ParagraphStyle("H1", parent=styles["Heading2"], fontName="Helvetica-Bold", fontSize=11.5, textColor=DARK_BG, spaceBefore=10, spaceAfter=4)
    body = ParagraphStyle("Body", parent=styles["Normal"], fontName="Helvetica", fontSize=8.5, leading=11.5, textColor=colors.HexColor("#1E293B"))
    note = ParagraphStyle("Note", parent=styles["Normal"], fontName="Helvetica-Oblique", fontSize=8, leading=10.5, textColor=AMBER_TEXT)

    actual_source = deg_result.get("source", "simulated")
    if actual_source == "fastf1" and not fallback:
        source_badge = "DATA SOURCE: REAL FASTF1 SESSION TELEMETRY"
    elif fallback:
        source_badge = "DATA SOURCE: SIMULATED (OFFLINE FALLBACK FROM FASTF1)"
    else:
        source_badge = "DATA SOURCE: SIMULATED (OFFLINE SYNTHETIC SESSION)"

    driver_meta = DRIVERS.get(driver, {"name": driver, "team": "F1 Team"})
    circ = get_circuit(event)

    story: list[Any] = []

    # Header Banner Table
    banner = Table(
        [
            [
                Paragraph("<b>APEX TYRE LAB</b> — Motorsport Engineering & Mathematics Report", ParagraphStyle("BannerTitle", fontName="Helvetica-Bold", fontSize=13, textColor=colors.white)),
                Paragraph(datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"), ParagraphStyle("BannerDate", fontName="Helvetica", fontSize=8, textColor=colors.HexColor("#CBD5E1"), alignment=2)),
            ],
            [
                Paragraph(f"<b>{source_badge}</b>", ParagraphStyle("Badge", fontName="Helvetica-Bold", fontSize=8.5, textColor=colors.HexColor("#FCA5A5"))),
                Paragraph(f"Requested: {source_requested.upper()}  |  Session: {session}", ParagraphStyle("ReqMeta", fontName="Helvetica", fontSize=8, textColor=colors.HexColor("#CBD5E1"), alignment=2)),
            ],
        ],
        colWidths=[125 * mm, 53 * mm],
    )
    banner.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), DARK_BG),
                ("LINEABOVE", (0, 0), (-1, 0), 3, ACCENT_RED),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
            ]
        )
    )
    story.append(banner)
    story.append(Spacer(1, 8))

    # Section 1: Race & Driver Information
    story.append(Paragraph("1. Race &amp; Driver Overview", h1))
    avg_lap = float(df["lap_time"].mean()) if len(df) else 0.0
    best_lap = float(df["lap_time"].min()) if len(df) else 0.0
    avg_temp = float(df["track_temp"].mean()) if "track_temp" in df.columns and len(df) else 28.0
    meta_rows = [
        ["Season / Event", f"{season} {event}", "Driver", f"{driver} — {driver_meta['name']} ({driver_meta['team']})"],
        ["Circuit", f"{circ['circuit']} ({circ['length_km']} km, {circ['race_laps']} laps)", "Session / Track Temp", f"{session}  |  {avg_temp:.1f} °C"],
        ["Laps Analysed", f"{deg_result.get('n_used', 0)} clean / {deg_result.get('n_laps', 0)} total ({deg_result.get('n_outliers', 0)} outliers excluded={deg_result.get('exclude_outliers')})", "Pace Summary", f"Best: {best_lap:.3f}s  |  Mean: {avg_lap:.3f}s"],
    ]
    meta_table = Table(meta_rows, colWidths=[28 * mm, 61 * mm, 33 * mm, 56 * mm])
    meta_table.setStyle(
        TableStyle(
            [
                ("FONTNAME", (0, 0), (-1, -1), "Helvetica"),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
                ("BACKGROUND", (0, 0), (0, -1), ALT_ROW),
                ("BACKGROUND", (2, 0), (2, -1), ALT_ROW),
                ("GRID", (0, 0), (-1, -1), 0.5, BORDER_GREY),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story.append(meta_table)

    # Section 2: Stint Breakdown Table
    if "stints" in sections:
        story.append(Paragraph("2. Stint Breakdown Table", h1))
        stint_rows = [["Stint", "Compound", "Lap Range", "Laps", "Best (s)", "Mean (s)", "Slope k (s/lap)", "Data Label"]]
        stint_slopes = {s["stint"]: s for s in (deg_result.get("per_stint_linear") or [])}
        if len(df):
            for stint_id, grp in df.groupby("stint"):
                sid = int(stint_id)
                comp = str(grp["compound"].mode().iloc[0]) if len(grp["compound"].mode()) else str(grp["compound"].iloc[0])
                fit = stint_slopes.get(sid, {})
                stint_rows.append(
                    [
                        str(sid),
                        comp,
                        f"L{int(grp['lap'].min())}–L{int(grp['lap'].max())}",
                        str(len(grp)),
                        f"{float(grp['lap_time'].min()):.3f}",
                        f"{float(grp['lap_time'].mean()):.3f}",
                        f"{fit['k']:+.4f}" if "k" in fit else "—",
                        "Model-Estimated" if "k" in fit else actual_source,
                    ]
                )
        stint_tbl = Table(stint_rows, colWidths=[14 * mm, 24 * mm, 24 * mm, 14 * mm, 20 * mm, 20 * mm, 28 * mm, 34 * mm])
        stint_tbl.setStyle(_styled_data_table())
        story.append(stint_tbl)

    # Section 3: Charts
    if "charts" in sections:
        story.append(Paragraph("3. Visual Analysis Charts", h1))
        story.append(KeepTogether([_build_degradation_chart(deg_result)]))
        story.append(Spacer(1, 6))

    # Section 4: Tyre Degradation Results
    if "degradation" in sections:
        story.append(Paragraph("4. Tyre Degradation Regression Results (Model-Estimated)", h1))
        comp_rows = [["Compound", "Base T0 (s)", "Slope k (s/lap)", "Std Err SE(k)", "R^2", "Clean Laps", "Status"]]
        for comp, st in (deg_result.get("per_compound_linear") or {}).items():
            comp_rows.append(
                [
                    comp,
                    f"{st['T0']:.3f}",
                    f"{st['k']:+.4f}",
                    f"{st['k_se']:.4f}",
                    f"{st['r2']:.4f}",
                    str(st["n"]),
                    st.get("label", "Model-Estimated"),
                ]
            )
        if len(comp_rows) == 1:
            comp_rows.append(["—", "—", "—", "—", "—", "0", "Insufficient clean laps"])
        ctbl = Table(comp_rows, colWidths=[24 * mm, 24 * mm, 30 * mm, 26 * mm, 20 * mm, 22 * mm, 32 * mm])
        ctbl.setStyle(_styled_data_table())
        story.append(ctbl)
        story.append(Spacer(1, 5))

        adv = deg_result.get("advanced") or {}
        coeffs = adv.get("coef") or adv.get("coeffs") or {}
        if coeffs:
            adv_rows = [["Multivariate Term (T = b0 + b1*L + b2*L^2 + b3*F + b4*W)", "Estimate", "Std Error", "Model Fit Metrics"]]
            ses = adv.get("se") or {}
            names = list(coeffs.keys())
            sigma_val = adv.get("sigma")
            sigma_str = f"{sigma_val:.4f}s" if isinstance(sigma_val, (int, float)) else "N/A"
            r2_val = adv.get("r2")
            r2_str = f"{r2_val:.4f}" if isinstance(r2_val, (int, float)) else "N/A"
            for idx, kname in enumerate(names):
                metric_str = (
                    f"R^2 = {r2_str}"
                    if idx == 0
                    else (f"Residual sigma = {sigma_str}" if idx == 1 else "OLS (Model-Estimated)")
                )
                adv_rows.append([kname, f"{coeffs[kname]:+.5f}", f"{ses.get(kname, 0):.5f}", metric_str])
            atbl = Table(adv_rows, colWidths=[82 * mm, 28 * mm, 26 * mm, 42 * mm])
            atbl.setStyle(_styled_data_table())
            story.append(atbl)
            story.append(Spacer(1, 4))
            if adv.get("warning"):
                story.append(Paragraph(f"<b>Diagnostic Note:</b> {adv['warning']}", note))
        elif adv.get("warning"):
            story.append(Paragraph(f"<b>Multivariate OLS Unavailable:</b> {adv['warning']}", note))

    # Section 5: Strategy Comparison (SIMULATION ONLY)
    if "strategy" in sections:
        sim = strategy_override or _default_strategy_comparison(deg_result, event)
        story.append(Paragraph("5. Race Strategy Comparison — SIMULATION ONLY", h1))
        story.append(
            Paragraph(
                f"<b>SIMULATION LABEL:</b> {sim.get('label', 'SIMULATION - not an actual team strategy')}. "
                f"Uses modelled degradation slopes ({sim.get('deg_used')}).",
                note,
            )
        )
        story.append(Spacer(1, 4))
        strat_rows = [["Strategy Name", "Stints", "Stops", "Track Time (s)", "Pit Loss (s)", "Total Time (s)", "Gap (s)", "Label"]]
        gaps = sim.get("gaps") or {}
        for r in sim.get("results") or []:
            stint_str = " -> ".join(f"{s['compound'][0]}({s['laps']})" for s in r.get("stints", []))
            strat_rows.append(
                [
                    str(r["name"]),
                    stint_str,
                    str(r["pit_stops"]),
                    f"{r['track_time']:.1f}",
                    f"{r['pit_loss_total']:.1f}",
                    f"{r['total_time']:.1f}",
                    f"+{gaps.get(r['name'], 0.0):.2f}",
                    "SIMULATION",
                ]
            )
        st_tbl = Table(strat_rows, colWidths=[34 * mm, 32 * mm, 12 * mm, 22 * mm, 19 * mm, 23 * mm, 15 * mm, 21 * mm])
        st_tbl.setStyle(_styled_data_table())
        story.append(st_tbl)
        story.append(Spacer(1, 5))
        if sim.get("explanation"):
            story.append(Paragraph(sim["explanation"], body))
        if "charts" in sections:
            story.append(Spacer(1, 4))
            story.append(KeepTogether([_build_strategy_chart(sim.get("results") or [])]))

    # Section 6: Mathematics Engine Verification Results
    if "math" in sections:
        story.append(Paragraph("6. Mathematics Engine Verification Summary", h1))
        mrows = math_rows_override or _default_math_snapshot(deg_result)
        mtbl = Table(mrows, colWidths=[32 * mm, 48 * mm, 98 * mm])
        mtbl.setStyle(_styled_data_table())
        story.append(mtbl)

    # Section 7: Model Assumptions & Transparency
    if "assumptions" in sections:
        story.append(Paragraph("7. Model Assumptions &amp; Data-Source Labels", h1))
        for item in deg_result.get("assumptions") or []:
            story.append(Paragraph(f"• {item}", body))
        story.append(
            Paragraph(
                "• Distinction of values: Session lap rows carry either REAL FastF1 or SIMULATED labels; "
                "regression slopes (T0, k, b0..b4) are MODEL-ESTIMATED from clean laps; and race strategy totals are SIMULATION outputs.",
                body,
            )
        )

    story.append(Spacer(1, 8))
    story.append(HRFlowable(width="100%", thickness=0.6, color=BORDER_GREY))
    story.append(
        Paragraph(
            f"Generated by APEX TYRE LAB | Active Source: {actual_source.upper()} | Season {season} {event} ({driver})",
            ParagraphStyle("Footer", fontName="Helvetica", fontSize=7.5, textColor=MUTED_TEXT, spaceBefore=4),
        )
    )

    doc.build(story)
    return buf.getvalue()


def _styled_data_table() -> TableStyle:
    return TableStyle(
        [
            ("BACKGROUND", (0, 0), (-1, 0), DARK_ROW),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, 0), 7.8),
            ("FONTNAME", (0, 1), (-1, -1), "Helvetica"),
            ("FONTSIZE", (0, 1), (-1, -1), 7.5),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [LIGHT_ROW, ALT_ROW]),
            ("GRID", (0, 0), (-1, -1), 0.45, BORDER_GREY),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("TOPPADDING", (0, 0), (-1, -1), 3.5),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 3.5),
            ("LEFTPADDING", (0, 0), (-1, -1), 4),
            ("RIGHTPADDING", (0, 0), (-1, -1), 4),
        ]
    )
