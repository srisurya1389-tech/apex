import os
import sys
import tempfile
import time
import types

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

_TEST_DB = os.path.join(tempfile.gettempdir(), "apex_test_sqlalchemy.db")
if os.path.exists(_TEST_DB):
    os.remove(_TEST_DB)
os.environ["APEX_DB_PATH"] = _TEST_DB

import numpy as np
import pandas as pd
import pytest
from fastapi import HTTPException

from app import db, main
from app.data.simulated import simulate_laps, simulate_telemetry, simulate_circuit_position
from app.mathematics import core
from app.services import degradation, storage, strategy


@pytest.fixture(autouse=True)
def _fresh_db(tmp_path):
    db_file = tmp_path / "test_session.db"
    db.reconfigure_engine(f"sqlite:///{db_file}")
    yield


def _make_fake_fastf1(laps_df: pd.DataFrame | None = None, raise_exc: Exception | None = None):
    mod = types.ModuleType("fastf1")
    cache_calls = []

    class _Cache:
        @staticmethod
        def enable_cache(path):
            cache_calls.append(path)

    class _Laps(pd.DataFrame):
        @property
        def _constructor(self):
            return _Laps

        def pick_drivers(self, driver):
            sub = self[self["Driver"] == driver].copy() if "Driver" in self else self.iloc[0:0].copy()
            return _Laps(sub)

        def pick_accurate(self):
            return self

        def pick_wo_box(self):
            return self

        def get_weather_data(self):
            return pd.DataFrame({"TrackTemp": [31.5] * len(self)})

    class _Session:
        def __init__(self, season, event, session):
            self.season = season
            self.event = event
            self.session = session
            self.call_count = 0
            self.laps = _Laps(laps_df if laps_df is not None else pd.DataFrame())
            self.results = pd.DataFrame(
                [
                    {"Abbreviation": "VER", "FullName": "Max Verstappen", "TeamName": "Red Bull Racing"},
                    {"Abbreviation": "NOR", "FullName": "Lando Norris", "TeamName": "McLaren"},
                ]
            )

        def load(self, **kwargs):
            if raise_exc is not None:
                raise raise_exc

    sessions_created = []

    def get_session(season, event, session):
        s = _Session(season, event, session)
        sessions_created.append(s)
        return s

    def get_event_schedule(season, include_testing=False):
        if raise_exc is not None:
            raise raise_exc
        return pd.DataFrame(
            [
                {"EventName": "British Grand Prix", "Location": "Silverstone", "Country": "UK", "RoundNumber": 12},
                {"EventName": "Italian Grand Prix", "Location": "Monza", "Country": "Italy", "RoundNumber": 16},
            ]
        )

    mod.Cache = _Cache
    mod.get_session = get_session
    mod.get_event_schedule = get_event_schedule
    mod._cache_calls = cache_calls
    mod._sessions_created = sessions_created
    return mod


def test_det():
    assert abs(core.matrices([[1, 2, 3], [0, 1, 4], [5, 6, 0]])["determinant"] - 1) < 1e-9


def test_systems():
    A, b = [[10, 1, 1], [1, 10, 1], [1, 1, 10]], [12, 12, 12]
    for m in ["gaussian", "gauss-jordan", "lu", "jacobi", "gauss-seidel"]:
        assert np.allclose(core.linear_systems(A, b, m)["solution"], [1, 1, 1], atol=1e-6), m


def test_svd():
    assert core.svd([[3, 0], [0, 2]], 1)["S"][0] == 3


def test_eigen():
    assert sorted(core.eigen([[2, 0], [0, 3]])["eigenvalues"]) == [2, 3]


def test_polynomials_and_reciprocal_and_lsq():
    p = core.polynomials(coeffs=[1, -5, 6], x_eval=4)
    assert sorted(round(r, 4) for r in p["roots"]) == [2.0, 3.0]
    assert abs(p["value_at_x"] - 2.0) < 1e-9

    rec = core.reciprocal(coeffs=[1, -4, 6, -4, 1], distance_km=5.891, lap_times_s=[90.0, 92.0])
    assert rec["is_palindromic"] is True
    assert rec["harmonic_mean_speed_kmh"] > 0

    lsq = core.least_squares([[1, 1], [1, 2], [1, 3]], [2, 3, 4])
    assert np.allclose(lsq["solution"], [1.0, 1.0], atol=1e-6)


def test_degradation():
    r = degradation.analyse(simulate_laps(stints=(("HARD", 30),), total_laps=30))
    assert abs(r["per_compound_linear"]["HARD"]["k"] - (0.045 - 0.035)) < 0.03 and r["source"] == "simulated"
    assert r["per_compound_linear"]["HARD"]["k_se"] >= 0
    assert "b1_age" in r["advanced"]["se"]
    assert "Collinearity warning" in r["advanced"]["warning"]
    assert len(r["series"]) == r["n_used"]
    assert len(r["laps_table"]) == r["n_laps"]
    assert len(r["assumptions"]) >= 4


def test_degradation_outlier_exclusion_toggle():
    # Default British GP simulated session injects pit/SC/traffic spikes
    df = simulate_laps(race="British Grand Prix", driver="VER")
    res_clean = degradation.analyse(df, exclude_outliers=True)
    res_raw = degradation.analyse(df, exclude_outliers=False)

    assert res_clean["n_outliers"] >= 2
    assert res_clean["n_used"] < res_clean["n_laps"]
    assert res_raw["n_used"] == res_raw["n_laps"]
    assert res_clean["exclude_outliers"] is True
    assert res_raw["exclude_outliers"] is False
    assert res_clean["advanced"]["sigma"] < res_raw["advanced"]["sigma"]

    # Endpoint wiring check
    api_clean = main.degr(source="simulated", season=2024, event="British Grand Prix", session="R", driver="VER", exclude_outliers=True)
    api_raw = main.degr(source="simulated", season=2024, event="British Grand Prix", session="R", driver="VER", exclude_outliers=False)
    assert api_clean["n_used"] < api_raw["n_used"]
    assert len(api_clean["per_stint_linear"]) == 2


def test_strategy_total():
    s = strategy.simulate(dict(name="x", stints=[dict(compound="MEDIUM", laps=10)] * 2), 20, 22)
    assert abs(s["total_time"] - (sum(s["lap_times"]) + 22)) < 1e-9


def test_metadata_and_filtering_endpoints():
    assert main.health()["status"] == "ok"
    assert 2024 in main.get_seasons()["seasons"]
    ev = main.get_events(season=2024, source="simulated")
    assert len(ev["events"]) >= 5
    sess = main.get_sessions(season=2024, event="British Grand Prix")
    assert any(s["code"] == "R" for s in sess["sessions"])
    drv = main.get_drivers(source="simulated", season=2024, event="British Grand Prix", session="R")
    assert any(d["code"] == "VER" for d in drv["drivers"])

    st = main.get_stints(source="simulated", season=2024, event="British Grand Prix", session="R", driver="VER")
    assert len(st["stints"]) == 2
    st_hard = main.get_stints(
        source="simulated", season=2024, event="British Grand Prix", session="R", driver="VER", compound="HARD"
    )
    assert all(x["compound"] == "HARD" for x in st_hard["stints"])

    filtered_laps = main.laps(
        source="simulated", season=2024, event="British Grand Prix", session="R", driver="VER", compound="MEDIUM", stint=1
    )
    assert len(filtered_laps["laps"]) == 20
    assert all(r["compound"] == "MEDIUM" and r["stint"] == 1 for r in filtered_laps["laps"])


def test_fastf1_mocked_success_and_sqlalchemy_cache(monkeypatch, tmp_path):
    monkeypatch.setenv("FASTF1_CACHE", str(tmp_path / "ff1_cache"))
    fake_df = pd.DataFrame(
        {
            "Driver": ["VER"] * 8,
            "LapNumber": [1, 2, 3, 4, 5, 6, 7, 8],
            "Stint": [1, 1, 1, 1, 2, 2, 2, 2],
            "Compound": ["MEDIUM"] * 4 + ["HARD"] * 4,
            "TyreLife": [1, 2, 3, 4, 1, 2, 3, 4],
            "LapTime": pd.to_timedelta([90.1, 90.3, 90.5, 90.8, 91.0, 91.1, 91.2, 91.3], unit="s"),
            "Sector1Time": pd.to_timedelta([28.0] * 8, unit="s"),
            "Sector2Time": pd.to_timedelta([37.0] * 8, unit="s"),
            "Sector3Time": pd.to_timedelta([25.2] * 8, unit="s"),
            "SpeedST": [319.0] * 8,
        }
    )
    fake_ff1 = _make_fake_fastf1(laps_df=fake_df)
    monkeypatch.setitem(sys.modules, "fastf1", fake_ff1)

    first = main.laps(source="fastf1", season=2024, event="British Grand Prix", session="R", driver="VER")
    assert first["source"] == "fastf1"
    assert first["fallback"] is False
    assert first["cached"] is False
    assert len(first["laps"]) == 8
    assert len(fake_ff1._sessions_created) == 1
    assert len(fake_ff1._cache_calls) == 1

    # Second call should read from SQLAlchemy CachedLapSession without hitting fastf1.get_session again
    second = main.laps(source="fastf1", season=2024, event="British Grand Prix", session="R", driver="VER")
    assert second["cached"] is True
    assert second["source"] == "fastf1"
    assert len(fake_ff1._sessions_created) == 1


def test_fastf1_mocked_offline_fallback(monkeypatch):
    fake_ff1 = _make_fake_fastf1(raise_exc=ConnectionError("DNS resolution failed"))
    monkeypatch.setitem(sys.modules, "fastf1", fake_ff1)

    res = main.laps(source="fastf1", season=2024, event="British Grand Prix", session="R", driver="VER")
    assert res["source"] == "simulated"
    assert res["fallback"] is True
    assert "simulated" in res["message"].lower()

    ev = main.get_events(season=2024, source="fastf1")
    assert ev["fallback"] is True
    assert len(ev["events"]) >= 5


def test_fastf1_missing_data_and_invalid_session(monkeypatch):
    empty_df = pd.DataFrame(columns=["Driver", "LapNumber", "Stint", "Compound", "TyreLife", "LapTime"])
    fake_ff1 = _make_fake_fastf1(laps_df=empty_df)
    monkeypatch.setitem(sys.modules, "fastf1", fake_ff1)

    with pytest.raises(HTTPException) as exc_missing:
        main.laps(source="fastf1", season=2024, event="British Grand Prix", session="R", driver="VER")
    assert exc_missing.value.status_code == 404

    with pytest.raises(HTTPException) as exc_invalid_session:
        main.laps(source="simulated", season=2024, event="British Grand Prix", session="INVALID", driver="VER")
    assert exc_invalid_session.value.status_code == 400

    with pytest.raises(HTTPException) as exc_invalid_season:
        main.get_events(season=1995, source="simulated")
    assert exc_invalid_season.value.status_code == 400


def test_background_session_load_and_polling(monkeypatch):
    fake_ff1 = _make_fake_fastf1(raise_exc=ConnectionError("Offline"))
    monkeypatch.setitem(sys.modules, "fastf1", fake_ff1)

    job = main.start_session_load(
        main.SessionLoadReq(source="fastf1", season=2024, event="British Grand Prix", session="R", driver="VER")
    )
    job_id = job["job_id"]

    status = job
    for _ in range(30):
        status = main.get_session_load_status(job_id)
        if status["status"] in ("completed", "failed"):
            break
        time.sleep(0.05)

    assert status["status"] == "completed"
    assert status["fallback"] is True
    assert status["source"] == "simulated"
    assert status["n_laps"] == 52

    with pytest.raises(HTTPException) as exc_unknown:
        main.get_session_load_status("nonexistent")
    assert exc_unknown.value.status_code == 404


def test_sqlalchemy_reports_and_strategy():
    req = main.SimReq(
        race_laps=52,
        pit_loss=22,
        strategies=[
            main.Strat(name="A", stints=[main.Stint(compound="MEDIUM", laps=20), main.Stint(compound="HARD", laps=32)]),
            main.Strat(
                name="B",
                stints=[main.Stint(compound="SOFT", laps=12), main.Stint(compound="MEDIUM", laps=18), main.Stint(compound="HARD", laps=22)],
            ),
        ],
    )
    assert main.simulate(req)["fastest"] in "AB"

    rep = main.create_report(
        main.ReportCreateReq(
            title="Test SQLAlchemy Snapshot",
            kind="degradation",
            source="simulated",
            driver="VER",
            event="British Grand Prix",
            season=2024,
            payload={"k": 0.04},
        )
    )
    rid = rep["id"]
    assert any(r["id"] == rid for r in main.get_reports()["reports"])
    assert main.remove_report(rid)["deleted"] == rid
    assert "lap_time" in main.export_csv().body.decode()


def test_telemetry_lap_endpoint_simulated():
    """Test /api/telemetry/lap with simulated data."""
    res = main.telemetry_lap(source="simulated", season=2024, event="British Grand Prix", session="R", driver="VER", lap=1)
    assert res["source"] == "simulated"
    assert "distance" in res
    assert "speed_kmh" in res
    assert "throttle_pct" in res
    assert "brake_pct" in res
    assert "rpm" in res
    assert "gear" in res
    assert len(res["distance"]) == 100
    assert len(res["speed_kmh"]) == 100
    assert all(0 <= d <= 1 for d in res["distance"])
    assert all(v >= 0 for v in res["speed_kmh"])
    assert all(0 <= v <= 100 for v in res["throttle_pct"])
    assert all(0 <= v <= 100 for v in res["brake_pct"])
    assert all(v >= 0 for v in res["rpm"])
    assert all(1 <= g <= 8 for g in res["gear"])
    assert res["lap_time"] is not None
    assert res["compound"] is not None


def test_telemetry_compare_endpoint_simulated():
    """Test /api/telemetry/compare with simulated data."""
    res = main.telemetry_compare(
        source="simulated",
        season=2024,
        event="British Grand Prix",
        session="R",
        driver="VER",
        lap=1,
        compare_driver="NOR",
        compare_lap=2,
    )
    assert res["source"] == "simulated"
    assert res["primary"]["driver"] == "VER"
    assert res["primary"]["lap"] == 1
    assert res["secondary"]["driver"] == "NOR"
    assert res["secondary"]["lap"] == 2
    assert res["delta"] is not None
    assert "speed_kmh" in res["delta"]
    assert "throttle_pct" in res["delta"]
    assert "brake_pct" in res["delta"]
    assert len(res["delta"]["speed_kmh"]) == 100


def test_circuit_track_endpoint_simulated():
    """Test /api/circuit/track with simulated data."""
    res = main.circuit_track(source="simulated", season=2024, event="British Grand Prix", session="R", driver="VER")
    assert res["source"] == "simulated"
    assert "x" in res
    assert "y" in res
    assert "distance" in res
    assert "speed_kmh" in res
    assert "sectors" in res
    assert len(res["x"]) == len(res["y"])
    assert len(res["x"]) == 200
    assert len(res["sectors"]) == 3
    assert all(0 <= v <= 1 for v in res["x"])
    assert all(0 <= v <= 1 for v in res["y"])
    assert all(0 <= d <= 1 for d in res["distance"])
    assert all(v >= 0 for v in res["speed_kmh"])
    assert res["sectors"] == [0.33, 0.66, 1.0]


def test_simulated_telemetry_function():
    """Test the simulate_telemetry function directly."""
    tel = simulate_telemetry(race="British Grand Prix", driver="VER", lap=1, season=2024, session="R")
    assert tel["source"] == "simulated"
    assert len(tel["distance"]) == 100
    assert len(tel["speed_kmh"]) == 100
    assert tel["lap_time"] > 0


def test_simulated_circuit_position_function():
    """Test the simulate_circuit_position function directly."""
    circ = simulate_circuit_position(race="British Grand Prix", driver="VER", lap=1)
    assert circ["source"] == "simulated"
    assert len(circ["x"]) == 200
    assert len(circ["y"]) == 200
    assert len(circ["sectors"]) == 3


def test_strategy_simulator_custom_slopes_and_comparison():
    """Test multi-strategy simulation with fitted/custom degradation slopes, gaps, and explanation."""
    base_req = main.SimReq(
        race_laps=52,
        pit_loss=22.0,
        base_pace=90.0,
        deg_slopes={"SOFT": 0.14, "MEDIUM": 0.08, "HARD": 0.04},
        strategies=[
            main.Strat(
                name="1-Stop Med-Hard",
                stints=[main.Stint(compound="MEDIUM", laps=22), main.Stint(compound="HARD", laps=30)],
            ),
            main.Strat(
                name="2-Stop Soft-Med-Hard",
                stints=[
                    main.Stint(compound="SOFT", laps=14),
                    main.Stint(compound="MEDIUM", laps=19),
                    main.Stint(compound="HARD", laps=19),
                ],
            ),
            main.Strat(
                name="2-Stop Soft-Soft-Med",
                stints=[
                    main.Stint(compound="SOFT", laps=15),
                    main.Stint(compound="SOFT", laps=15),
                    main.Stint(compound="MEDIUM", laps=22),
                ],
            ),
        ],
    )
    res = main.simulate(base_req)
    assert "SIMULATION" in res["label"]
    assert len(res["results"]) == 3
    assert res["fastest"] in {r["name"] for r in res["results"]}
    assert res["deg_used"]["SOFT"] == pytest.approx(0.14)
    assert res["deg_used"]["MEDIUM"] == pytest.approx(0.08)
    assert res["deg_used"]["HARD"] == pytest.approx(0.04)
    assert isinstance(res["explanation"], str) and len(res["explanation"]) > 20
    assert res["gaps"][res["fastest"]] == pytest.approx(0.0)

    for r in res["results"]:
        assert r["label"] == "SIMULATION"
        assert len(r["cumulative_times"]) == 52
        assert r["cumulative_times"][-1] == pytest.approx(r["total_time"], abs=0.05)
        lap_cursor = 1
        for s in r["stints"]:
            assert s["start_lap"] == lap_cursor
            assert s["end_lap"] == lap_cursor + s["laps"] - 1
            assert s["avg_lap"] > 0
            lap_cursor += s["laps"]
        assert lap_cursor == 53

    # Increasing degradation slopes must increase total time for identical stints
    higher_deg_req = base_req.model_copy(
        update={"deg_slopes": {"SOFT": 0.25, "MEDIUM": 0.16, "HARD": 0.10}}
    )
    res_high = main.simulate(higher_deg_req)
    assert res_high["results"][0]["total_time"] > res["results"][0]["total_time"]


def test_performance_intelligence_pca_svd_and_distributions():
    """Test Performance Intelligence endpoint: variable selection, Eigen/SVD, covariance, correlation, distributions."""
    res = main.performance_pca(
        source="simulated",
        season=2024,
        event="British Grand Prix",
        session="R",
        variables="avg_lap_time,pace_std,deg_slope_k",
    )
    assert res["source"] == "simulated"
    assert res["features"] == ["avg_lap_time", "pace_std", "deg_slope_k"]
    assert len(res["available_features"]) >= 5
    assert len(res["eigenvalues"]) == 3
    assert len(res["svd_singular_values"]) == 3
    assert len(res["explained_variance_ratio"]) == 3
    assert sum(res["explained_variance_ratio"]) == pytest.approx(1.0, abs=1e-4)
    assert res["cumulative_variance"][-1] == pytest.approx(1.0, abs=1e-4)

    # Check covariance and correlation matrix symmetry & diagonals
    cov = res["covariance_matrix"]
    corr = res["correlation_matrix"]
    assert cov["variables"] == res["features"]
    assert corr["variables"] == res["features"]
    for i in range(3):
        assert corr["matrix"][i][i] == pytest.approx(1.0, abs=1e-4)
        for j in range(3):
            assert corr["matrix"][i][j] == pytest.approx(corr["matrix"][j][i], abs=1e-6)
            assert cov["matrix"][i][j] == pytest.approx(cov["matrix"][j][i], abs=1e-6)

    assert len(res["eigenvectors"]) == 3
    assert len(res["driver_summary"]) >= 2
    assert len(res["compound_summary"]) >= 2
    assert len(res["distributions"]["histogram"]) > 0
    assert len(res["distributions"]["drivers"]) >= 2
    assert len(res["distributions"]["compounds"]) >= 2
    assert len(res["distributions"]["driver_box_stats"]) >= 2
    assert "pc1" in res["explanations"]
    assert "pc2" in res["explanations"]
    assert "correlation" in res["explanations"]
    assert "drivers" in res["explanations"]
    assert "compounds" in res["explanations"]

    # Fewer than 2 valid variables should raise HTTP 422
    with pytest.raises(HTTPException) as exc_few:
        main.performance_pca(
            source="simulated",
            season=2024,
            event="British Grand Prix",
            session="R",
            variables="avg_lap_time",
        )
    assert exc_few.value.status_code == 422

    # Unknown variables should raise HTTP 422
    with pytest.raises(HTTPException) as exc_bad:
        main.performance_pca(
            source="simulated",
            season=2024,
            event="British Grand Prix",
            session="R",
            variables="nonexistent_a,nonexistent_b",
        )
    assert exc_bad.value.status_code == 422


def test_math_module1_vectors_and_scalars():
    res = main.m1(main.VecReq(a=[3.0, 4.0], b=[0.0, 2.0], scalar=2.5))
    assert res["mag_a"] == pytest.approx(5.0)
    assert res["mag_b"] == pytest.approx(2.0)
    assert res["dot"] == pytest.approx(8.0)
    assert res["scalar_mult"] == [7.5, 10.0]
    assert res["projection_a_on_b"] == pytest.approx([0.0, 4.0])
    assert res["angle_deg"] == pytest.approx(np.degrees(np.arccos(0.8)), abs=1e-4)
    # 3D cross product
    res3 = core.vectors([1, 0, 0], [0, 1, 0], scalar=3.0)
    assert res3["cross_product"] == [0.0, 0.0, 1.0]
    assert res3["scalar_mult"] == [3.0, 0.0, 0.0]


def test_math_module2_vector_spaces():
    # 3 vectors in R^2 -> rank 2, dependent, spans R^2, target in span
    res = main.m9(main.VectorSpacesReq(vectors=[[1, 0], [0, 1], [2, 3]], target=[5, 6]))
    assert res["rank"] == 2
    assert res["nullity"] == 1
    assert res["is_independent"] is False
    assert res["spans_space"] is True
    assert res["is_basis"] is False
    assert len(res["basis"]) == 2
    assert res["target_in_span"] is True
    assert res["target_residual"] < 1e-6

    # Orthogonal basis in R^3 and outside-span target check in R^3
    sub = core.vector_spaces([[1, 0, 0], [0, 1, 0]], target=[1, 2, 5])
    assert sub["is_independent"] is True
    assert sub["spans_space"] is False
    assert sub["target_in_span"] is False
    assert sub["target_residual"] == pytest.approx(5.0, abs=1e-6)


def test_math_module3_matrices_and_determinants():
    res = main.m2(main.MatReq(A=[[2, 1], [1, 2]], B=[[1, 0], [0, 3]]))
    assert res["determinant"] == pytest.approx(3.0)
    assert res["trace"] == pytest.approx(4.0)
    assert res["is_symmetric"] is True
    assert res["product"] == [[2.0, 3.0], [1.0, 6.0]]
    assert res["sum"] == [[3.0, 1.0], [1.0, 5.0]]
    assert np.allclose(res["inverse"], [[2 / 3, -1 / 3], [-1 / 3, 2 / 3]])


def test_math_module4_linear_transformations():
    # Kernel & image of rank-1 projection
    res = main.m10(main.LinearTransformReq(A=[[1, 2], [2, 4]], operation="kernel_image"))
    assert res["rank"] == 1
    assert res["nullity"] == 1
    assert len(res["kernel_basis"]) == 1
    assert res["basis_images"] is not None

    # Apply, Compose, Inverse, and Change of Basis
    app_res = main.m10(main.LinearTransformReq(A=[[2, 0], [0, 3]], operation="apply", v=[4, 5]))
    assert app_res["applied"] == pytest.approx([8.0, 15.0])

    comp_res = main.m10(main.LinearTransformReq(A=[[1, 2], [0, 1]], operation="compose", B=[[2, 0], [1, 3]]))
    assert comp_res["composed"] == [[4.0, 6.0], [1.0, 3.0]]

    cb_res = main.m10(
        main.LinearTransformReq(A=[[4, 0], [0, 2]], operation="change_basis", B=[[1, 1], [0, 1]])
    )
    assert np.trace(cb_res["change_of_basis_matrix"]) == pytest.approx(6.0)
    assert np.linalg.det(cb_res["change_of_basis_matrix"]) == pytest.approx(8.0)


def test_math_module5_and_6_systems_and_eigen():
    sys_res = main.m4(
        main.SysReq(A=[[10, 1, 1], [1, 10, 1], [1, 1, 10]], b=[12, 12, 12], method="jacobi", tol=1e-8, max_iter=100)
    )
    assert sys_res["converged"] is True
    assert sys_res["diagonally_dominant"] is True
    assert sys_res["residual_norm"] < 1e-6
    assert len(sys_res["error_history"]) == sys_res["iterations"]

    # Rotation matrix with complex eigenvalues must serialize cleanly to JSON
    import json
    eig_rot = main.m3(main.MatReq(A=[[0, -1], [1, 0]]))
    json_str = json.dumps(eig_rot)
    assert "i" in json_str
    assert eig_rot["det"] == pytest.approx(1.0)
    assert eig_rot["trace"] == pytest.approx(0.0)


def test_math_module7_theory_of_equations_1():
    # (x - 1)(x - 2)(x - 3) = x^3 - 6x^2 + 11x - 6
    res = main.m11(
        main.TheoryEq1Req(coeffs=[1, -6, 11, -6], x_eval=4.0, transform_type="translate", shift=2.0)
    )
    assert res["real_roots"] == pytest.approx([1.0, 2.0, 3.0], abs=1e-4)
    assert res["value_at_x"] == pytest.approx(6.0)
    assert res["vieta"]["sum_roots"] == pytest.approx(6.0)
    assert res["vieta"]["sum_pairwise_products"] == pytest.approx(11.0)
    assert res["vieta"]["product_roots"] == pytest.approx(6.0)
    # Shifted by +2 -> roots should be [3, 4, 5]
    assert sorted(float(r) for r in res["transformed_roots"]) == pytest.approx([3.0, 4.0, 5.0], abs=1e-4)

    # Complex roots (x^2 + 1 = 0) must serialize cleanly to JSON, and depress removes x^2 term
    import json
    res_cx = main.m11(main.TheoryEq1Req(coeffs=[1, 0, 1], transform_type="depress"))
    json.dumps(res_cx)
    assert len(res_cx["complex_roots"]) == 2
    res_dep = core.theory_of_equations_1([1, -6, 11, -6], transform_type="depress")
    assert abs(res_dep["depressed"][1]) < 1e-6


def test_math_module8_theory_of_equations_2():
    # (x - 2)(x - 1)(x + 1)(x + 2) = x^4 - 5x^2 + 4 -> zero coefficients in between!
    res = main.m12(
        main.TheoryEq2Req(coeffs=[1, 0, -5, 0, 4], method="sturm", interval_a=0.0, interval_b=2.5)
    )
    assert res["descartes_positive"] == 2
    assert res["descartes_negative"] == 2
    assert res["sturm_real_roots"] == 4
    assert res["sturm_interval_roots"] == 2
    assert res["real_roots"] == pytest.approx([-2.0, -1.0, 1.0, 2.0], abs=1e-4)
    assert res["tightest_bound"] >= 2.0

    # Repeated root polynomial should not crash Sturm sequence
    rep = core.theory_of_equations_2([1, -2, 1], method="sturm")
    assert rep["sturm_real_roots"] >= 1


def test_math_module9_and_10_reciprocal_and_svd():
    # Type I even palindromic quartic: 2x^4 - 9x^3 + 14x^2 - 9x + 2 = 0 -> roots 2, 0.5, 1, 1
    r1 = main.m7(main.RecipReq(coeffs=[2, -9, 14, -9, 2]))
    assert "Palindromic, Even Degree" in r1["equation_class"]
    assert r1["y_coeffs"] == pytest.approx([2.0, -9.0, 10.0])
    assert sorted(r1["real_roots"]) == pytest.approx([0.5, 1.0, 1.0, 2.0], abs=1e-3)

    # Type I odd palindromic (x = -1 root)
    r_odd = core.reciprocal(coeffs=[1, -2, -2, 1])
    assert "Odd Degree" in r_odd["equation_class"]
    assert -1.0 in r_odd["fixed_roots"]

    # Type II anti-palindromic even degree (x = +/-1 roots)
    r_anti = core.reciprocal(coeffs=[1, -2, 0, 2, -1])
    assert "Anti-Palindromic, Even Degree" in r_anti["equation_class"]
    assert sorted(r_anti["fixed_roots"]) == [-1.0, 1.0]

    # SVD energy retention check
    s = main.m5(main.SvdReq(A=[[3, 1], [1, 3], [0, 2]], k=1))
    assert s["rank_k"] == 1
    assert 0.0 < s["energy_kept"] < 1.0
    assert s["cumulative_energy"][-1] == pytest.approx(1.0, abs=1e-4)


def test_reports_generate_pdf_and_csv():
    # Generate styled ReportLab PDF
    pdf_resp = main.generate_report(
        main.ReportGenerateReq(
            format="pdf",
            source="simulated",
            season=2024,
            event="British Grand Prix",
            session="R",
            driver="VER",
            exclude_outliers=True,
            save_history=True,
        )
    )
    assert pdf_resp.media_type == "application/pdf"
    assert pdf_resp.body.startswith(b"%PDF-")
    assert len(pdf_resp.body) > 5000
    assert ".pdf" in pdf_resp.headers["content-disposition"]

    # Confirm SQLite history recorded the generated report
    saved = main.get_reports()["reports"]
    assert any("PDF Report" in r["title"] for r in saved)

    # Generate structured CSV with laps + degradation models
    csv_resp = main.generate_report(
        main.ReportGenerateReq(
            format="csv",
            source="simulated",
            season=2024,
            event="British Grand Prix",
            session="R",
            driver="VER",
            exclude_outliers=True,
            save_history=False,
        )
    )
    assert csv_resp.media_type == "text/csv"
    csv_text = csv_resp.body.decode()
    assert "SECTION 1: LAP-BY-LAP DATA" in csv_text
    assert "lap_time" in csv_text
    assert "slope_k_sec_per_lap" in csv_text
    assert "MULTIVARIATE OLS MODEL" in csv_text
    for pname in ("b0", "b1_age", "b2_age2", "b3_fuel_proxy", "b4_track_temp"):
        assert pname in csv_text

    # Verify PDF decoded streams actually contain the multivariate OLS coefficients
    import base64
    import re
    import zlib
    pdf_text_chunks = []
    for raw_stream in re.findall(rb">>\r?\nstream\r?\n(.*?)endstream", pdf_resp.body, flags=re.DOTALL):
        stripped = raw_stream.strip()
        try:
            payload = (
                base64.a85decode(stripped[:-2])
                if stripped.endswith(b"~>") and not stripped.startswith(b"<~")
                else base64.a85decode(stripped, adobe=True)
                if stripped.startswith(b"<~")
                else stripped
            )
            pdf_text_chunks.append(zlib.decompress(payload).decode("latin-1", errors="ignore"))
        except Exception:
            pdf_text_chunks.append(raw_stream.decode("latin-1", errors="ignore"))
    joined_pdf_text = "\n".join(pdf_text_chunks)
    assert "b1_age" in joined_pdf_text
    assert "b4_track_temp" in joined_pdf_text

    # Direct GET /api/reports/export.csv also includes laps and multivariate OLS coefficients
    direct_csv = main.export_csv().body.decode()
    assert "lap_time" in direct_csv
    assert "slope_k_sec_per_lap" in direct_csv
    assert "b1_age" in direct_csv

    # Empty/unavailable multivariate regression must still generate CSV and PDF cleanly
    from app.services import reporting
    df_tiny = simulate_laps(total_laps=3)[:3]
    deg_tiny = degradation.analyse(df_tiny, exclude_outliers=False)
    assert deg_tiny["advanced"]["coef"] == {}
    tiny_csv = reporting.build_laps_and_degradation_csv(df_tiny, deg_tiny, season=2024, event="British Grand Prix", session="R", driver="VER")
    assert "UNAVAILABLE" in tiny_csv
    tiny_pdf = reporting.build_engineering_pdf(
        df=df_tiny, deg_result=deg_tiny, season=2024, event="British Grand Prix", session="R", driver="VER", source_requested="simulated", fallback=False
    )
    assert tiny_pdf.startswith(b"%PDF-")


def test_supabase_status_and_bacinger_geojson_tracks():
    st = main.supabase_status()
    assert st["project_ref"] == "kwfucutqpzcnbrbuvrem"
    assert st["rls_enabled"] is True
    assert "circuits_catalog" in st["schema_tables"]
    assert "saved_reports" in st["schema_tables"]

    # Official bacinger/f1-circuits GeoJSON track coordinates load for key GPs
    from app.services.circuits import load_geojson_coords
    silverstone = load_geojson_coords("British Grand Prix")
    monaco = load_geojson_coords("Monaco Grand Prix")
    assert silverstone is not None and len(silverstone) > 20
    assert monaco is not None and len(monaco) > 20

    track_gb = main.circuit_track(source="simulated", event="British Grand Prix", driver="VER")
    track_mc = main.circuit_track(source="simulated", event="Monaco Grand Prix", driver="VER")
    assert track_gb["geometry_source"] == "bacinger/f1-circuits"
    assert track_gb["geojson_id"] == "gb-1948"
    assert track_mc["geojson_id"] == "mc-1929"
    assert track_gb["x"] != track_mc["x"]
    assert len(track_gb["x"]) == 200


def test_openf1_session_insights_live_mocked_and_fallback(monkeypatch):
    from app.data import openf1_source
    openf1_source._OPENF1_CACHE.clear()

    # 1. Simulated baseline mode
    sim = main.openf1_session_insights(source="simulated", season=2024, event="British Grand Prix", session="R", driver="VER")
    assert sim["source"] == "simulated"
    assert sim["driver"]["code"] == "VER"
    assert len(sim["stints"]) >= 2
    assert len(sim["pit_stops"]) >= 1
    assert len(sim["laps"]) == 52

    # 2. Mocked live OpenF1 API client
    class _FakeResp:
        def __init__(self, payload):
            self._payload = payload

        def raise_for_status(self):
            return None

        def json(self):
            return self._payload

    class _FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def get(self, url, params=None):
            if url.endswith("/sessions"):
                return _FakeResp([{"session_key": 9558, "location": "Silverstone", "circuit_short_name": "Silverstone"}])
            if url.endswith("/drivers"):
                return _FakeResp([{"driver_number": 1, "name_acronym": "VER", "full_name": "Max VERSTAPPEN", "team_name": "Red Bull Racing", "team_colour": "3671C6"}])
            if url.endswith("/stints"):
                return _FakeResp([{"stint_number": 1, "compound": "MEDIUM", "lap_start": 1, "lap_end": 26, "tyre_age_at_start": 0}])
            if url.endswith("/pit"):
                return _FakeResp([{"lap_number": 26, "pit_duration": 28.3, "lane_duration": 28.3}])
            if url.endswith("/laps"):
                return _FakeResp([{"lap_number": 5, "lap_duration": 91.778, "duration_sector_1": 29.6, "duration_sector_2": 37.0, "duration_sector_3": 25.1, "i1_speed": 293, "i2_speed": 257, "st_speed": 297, "is_pit_out_lap": False}])
            if url.endswith("/weather"):
                return _FakeResp([{"track_temperature": 31.2, "air_temperature": 19.5, "humidity": 56, "rainfall": 0, "wind_speed": 3.4}])
            return _FakeResp([])

    monkeypatch.setattr(openf1_source.httpx, "Client", _FakeClient)
    live = main.openf1_session_insights(source="fastf1", season=2024, event="British Grand Prix", session="R", driver="VER")
    assert live["source"] == "openf1"
    assert live["fallback"] is False
    assert live["session_key"] == 9558
    assert live["pit_stops"][0]["pit_duration"] == pytest.approx(28.3)
    assert live["weather"]["track_temp"] == pytest.approx(31.2)

    # 3. Network failure falls back cleanly to simulated
    openf1_source._OPENF1_CACHE.clear()
    class _BrokenClient(_FakeClient):
        def get(self, url, params=None):
            raise ConnectionError("OpenF1 unreachable")

    monkeypatch.setattr(openf1_source.httpx, "Client", _BrokenClient)
    fb = main.openf1_session_insights(source="fastf1", season=2024, event="British Grand Prix", session="R", driver="VER")
    assert fb["source"] == "simulated"
    assert fb["fallback"] is True
    assert "fallback" in fb["message"].lower()


def test_telemetry_fastf1_labels_and_offline_fallback(monkeypatch):
    from app.data.fastf1_source import InvalidSessionError, MissingDataError, OfflineNetworkError

    real_payload = {
        "distance": [0.0, 0.5, 1.0],
        "speed_kmh": [120.0, 290.0, 310.0],
        "throttle_pct": [40.0, 100.0, 100.0],
        "brake_pct": [60.0, 0.0, 0.0],
        "rpm": [8000.0, 11500.0, 11800.0],
        "gear": [3, 7, 8],
        "lap_time": 89.456,
        "compound": "MEDIUM",
        "tyre_age": 4,
        "source": "fastf1",
    }

    # 1. FastF1 success -> source=="fastf1", fallback==False, label references FastF1 (NOT offline simulated)
    monkeypatch.setattr(main, "load_telemetry", lambda s, e, sess, d, l: dict(real_payload))
    lap_ok = main.telemetry_lap(source="fastf1", season=2024, event="British Grand Prix", session="R", driver="VER", lap=4)
    assert lap_ok["source"] == "fastf1"
    assert lap_ok["fallback"] is False
    assert "real telemetry via fastf1" in lap_ok["label"].lower()

    cmp_ok = main.telemetry_compare(
        source="fastf1", season=2024, event="British Grand Prix", session="R", driver="VER", lap=4, compare_driver="NOR", compare_lap=4
    )
    assert cmp_ok["source"] == "fastf1"
    assert cmp_ok["fallback"] is False
    assert "real telemetry comparison via fastf1" in cmp_ok["label"].lower()

    # 2. OfflineNetworkError -> clean simulated fallback (NOT HTTP 503)
    def _offline(*args, **kwargs):
        raise OfflineNetworkError("No network route")

    monkeypatch.setattr(main, "load_telemetry", _offline)
    lap_fb = main.telemetry_lap(source="fastf1", season=2024, event="British Grand Prix", session="R", driver="VER", lap=2)
    assert lap_fb["source"] == "simulated"
    assert lap_fb["fallback"] is True
    assert "offline" in lap_fb["label"].lower()

    cmp_fb = main.telemetry_compare(
        source="fastf1", season=2024, event="British Grand Prix", session="R", driver="VER", lap=2, compare_driver="NOR", compare_lap=2
    )
    assert cmp_fb["source"] == "simulated"
    assert cmp_fb["fallback"] is True
    assert cmp_fb["delta"] is not None

    # 3. InvalidSessionError -> 400; MissingDataError -> 404
    def _bad_sess(*args, **kwargs):
        raise InvalidSessionError("Invalid session")

    def _missing(*args, **kwargs):
        raise MissingDataError("No telemetry for lap 99")

    monkeypatch.setattr(main, "load_telemetry", _bad_sess)
    with pytest.raises(HTTPException) as exc_400:
        main.telemetry_lap(source="fastf1", season=2024, event="British Grand Prix", session="BAD", driver="VER", lap=1)
    assert exc_400.value.status_code == 400
    with pytest.raises(HTTPException) as exc_cmp_400:
        main.telemetry_compare(source="fastf1", season=2024, event="British Grand Prix", session="BAD", driver="VER", lap=1)
    assert exc_cmp_400.value.status_code == 400

    monkeypatch.setattr(main, "load_telemetry", _missing)
    with pytest.raises(HTTPException) as exc_404:
        main.telemetry_lap(source="fastf1", season=2024, event="British Grand Prix", session="R", driver="VER", lap=99)
    assert exc_404.value.status_code == 404
    with pytest.raises(HTTPException) as exc_cmp_404:
        main.telemetry_compare(source="fastf1", season=2024, event="British Grand Prix", session="R", driver="VER", lap=99)
    assert exc_cmp_404.value.status_code == 404


def test_degradation_underdetermined_and_rank_deficient():
    full_df = simulate_laps(race="British Grand Prix", driver="VER")

    # Underdetermined cases: n = 3, 4, 5 (with p = 5 parameters)
    for n_obs in (3, 4, 5):
        sub = full_df.iloc[:n_obs].copy()
        res = degradation.analyse(sub, exclude_outliers=False)
        adv = res["advanced"]
        assert adv["insufficient_samples"] is True
        assert adv["coef"] == {}
        assert adv["se"] == {}
        assert adv["r2"] == 0.0
        assert adv["sigma"] is None
        assert adv["condition_number"] is None
        assert "Insufficient observations" in adv["warning"]

    # Valid n > 5 single-stint rank-deficient design (L + F == const, constant temp)
    single_stint = pd.DataFrame(
        [
            {"lap": i, "stint": 1, "compound": "MEDIUM", "tyre_age": i, "lap_time": 90.0 + 0.05 * i, "track_temp": 30.0, "source": "simulated"}
            for i in range(1, 9)
        ]
    )
    res_def = degradation.analyse(single_stint, exclude_outliers=False)
    assert res_def["advanced"]["insufficient_samples"] is False
    assert res_def["advanced"]["rank_deficient"] is True
    assert "rank-deficient" in res_def["advanced"]["warning"].lower()
    assert "b1_age" in res_def["advanced"]["coef"]

    # Normal full multi-stint dataset (n > 5)
    res_full = degradation.analyse(full_df, exclude_outliers=True)
    assert res_full["advanced"]["insufficient_samples"] is False
    assert res_full["advanced"]["sigma"] > 0


def test_degradation_compound_specific_prediction_bands():
    # SOFT has large scatter (+/-1.5s), HARD has tiny scatter (+/-0.02s)
    rows = []
    for i in range(1, 11):
        noise_soft = 1.5 if i % 2 == 0 else -1.5
        rows.append({"lap": i, "stint": 1, "compound": "SOFT", "tyre_age": i, "lap_time": 88.0 + 0.12 * i + noise_soft, "track_temp": 30.0, "source": "simulated"})
    for i in range(1, 11):
        noise_hard = 0.02 if i % 2 == 0 else -0.02
        rows.append({"lap": 10 + i, "stint": 2, "compound": "HARD", "tyre_age": i, "lap_time": 91.0 + 0.04 * i + noise_hard, "track_temp": 31.0, "source": "simulated"})

    df = pd.DataFrame(rows)
    res = degradation.analyse(df, exclude_outliers=False)

    soft_pts = [s for s in res["series"] if s["compound"] == "SOFT"]
    hard_pts = [s for s in res["series"] if s["compound"] == "HARD"]
    soft_widths = [p["linear_band_high"] - p["linear_band_low"] for p in soft_pts]
    hard_widths = [p["linear_band_high"] - p["linear_band_low"] for p in hard_pts]

    # SOFT band must be dramatically wider than HARD band (not sharing overall_lin band)
    assert np.mean(soft_widths) > 5.0
    assert np.mean(hard_widths) < 0.25


def test_empty_compound_and_stint_filters():
    # VER at British Grand Prix has MEDIUM & HARD only -> SOFT matches 0 laps
    empty_comp = main.degr(source="simulated", season=2024, event="British Grand Prix", session="R", driver="VER", compound="SOFT")
    assert empty_comp["empty_filter"] is True
    assert empty_comp["n_laps"] == 0
    assert empty_comp["overall_linear"] is None
    assert empty_comp["per_compound_linear"] == {}
    assert empty_comp["series"] == []
    assert empty_comp["laps_table"] == []

    # Invalid stint number matches 0 laps cleanly
    empty_stint = main.degr(source="simulated", season=2024, event="British Grand Prix", session="R", driver="VER", stint=99)
    assert empty_stint["empty_filter"] is True
    assert empty_stint["n_laps"] == 0

    # Valid existing compound works normally
    med = main.degr(source="simulated", season=2024, event="British Grand Prix", session="R", driver="VER", compound="MEDIUM")
    assert med["empty_filter"] is False
    assert med["n_laps"] == 20
    assert "MEDIUM" in med["per_compound_linear"]


def test_geojson_metric_curvature_and_fastf1_aspect_ratio(monkeypatch):
    # Verify bundled GeoJSON tracks compute physical length & curvature (m^-1) without distorting aspect ratio
    for race in ("British Grand Prix", "Monaco Grand Prix", "Italian Grand Prix"):
        res = main.circuit_track(source="simulated", season=2024, event=race, session="R", driver="VER")
        assert res["geometry_source"] == "bacinger/f1-circuits"
        assert res["physical_length_m"] > 2000
        assert res["max_curvature_inv_m"] > 0
        assert len(res["x"]) == 200
        assert min(res["x"]) >= 0.05 and max(res["x"]) <= 0.95
        assert min(res["y"]) >= 0.05 and max(res["y"]) <= 0.95

    # Verify FastF1 circuit position preserves physical aspect ratio (non-square 2:1 rectangle)
    import types
    import sys
    from app.data import fastf1_source

    n_pts = 50
    tel_df = pd.DataFrame(
        {
            "X": np.linspace(0.0, 2000.0, n_pts),
            "Y": np.linspace(0.0, 1000.0, n_pts),
            "Distance": np.linspace(0.0, 2236.0, n_pts),
            "Speed": np.linspace(150.0, 300.0, n_pts),
        }
    )

    class _FakeLapRow:
        Sector1Time = pd.Timedelta(seconds=25)
        Sector2Time = pd.Timedelta(seconds=35)
        Sector3Time = pd.Timedelta(seconds=22)
        LapTime = pd.Timedelta(seconds=82)
        Compound = "MEDIUM"

        def get_telemetry(self):
            return tel_df

    class _FakePicked:
        empty = False
        iloc = [_FakeLapRow()]

    class _FakeLaps:
        def pick_drivers(self, d):
            return self

        def pick_accurate(self):
            return self

        def pick_wo_box(self):
            return _FakePicked()

    class _FakeSession:
        laps = _FakeLaps()

        def load(self, **kwargs):
            pass

    fake_fastf1 = types.SimpleNamespace(
        Cache=types.SimpleNamespace(enable_cache=lambda p: None),
        get_session=lambda s, e, sess: _FakeSession(),
    )
    monkeypatch.setitem(sys.modules, "fastf1", fake_fastf1)

    pos = fastf1_source.load_circuit_position_data(2024, "British Grand Prix", "R", "VER")
    x_span = max(pos["x"]) - min(pos["x"])
    y_span = max(pos["y"]) - min(pos["y"])
    # 2000m : 1000m aspect ratio must be preserved (~2.0), NOT squashed to 1.0
    assert abs((x_span / y_span) - 2.0) < 0.05
    # Verify North (+Y metric) points up (-Y SVG): first Y_m=0 -> bottom, last Y_m=1000 -> top
    assert pos["y"][0] > pos["y"][-1]


def test_fastf1_missing_telemetry_channels_not_fabricated(monkeypatch):
    import types
    import sys
    from app.data import fastf1_source

    n_pts = 40
    # Only Distance and Speed present; Throttle, Brake, RPM, nGear are missing
    tel_df = pd.DataFrame(
        {
            "Distance": np.linspace(0.0, 5000.0, n_pts),
            "Speed": np.linspace(120.0, 310.0, n_pts),
        }
    )

    class _FakeLapRow:
        LapTime = pd.Timedelta(seconds=90.5)
        Compound = "SOFT"
        TyreLife = 4

        def get_telemetry(self):
            return tel_df

    class _FakePicked:
        empty = False

        def __getitem__(self, mask):
            return self

        @property
        def iloc(self):
            return [_FakeLapRow()]

    class _FakeLaps:
        LapNumber = pd.Series([1])

        def pick_drivers(self, d):
            return self

        def pick_accurate(self):
            return self

        def pick_wo_box(self):
            picked = _FakePicked()
            picked.LapNumber = pd.Series([1])
            return picked

    class _FakeSession:
        laps = _FakeLaps()

        def load(self, **kwargs):
            pass

    fake_fastf1 = types.SimpleNamespace(
        Cache=types.SimpleNamespace(enable_cache=lambda p: None),
        get_session=lambda s, e, sess: _FakeSession(),
    )
    monkeypatch.setitem(sys.modules, "fastf1", fake_fastf1)

    tel = fastf1_source.load_telemetry(2024, "British Grand Prix", "R", "VER", 1)
    assert tel["speed_kmh"] is not None
    assert tel["throttle_pct"] is None
    assert tel["brake_pct"] is None
    assert tel["rpm"] is None
    assert tel["gear"] is None
    assert tel["available_channels"] == ["speed_kmh"]


def test_pca_reports_fallback_flag():
    pca = main.performance_pca(source="simulated", season=2024, event="British Grand Prix", session="R")
    assert pca["fallback"] is False
    assert pca["source"] == "simulated"


def test_manual_ols_exact_and_student_t_prediction_interval():
    from scipy.stats import t as student_t

    x = np.array([1.0, 2.0, 3.0, 4.0])
    y = np.array([2.0, 3.0, 5.0, 4.0])
    fit = degradation.fit_linear(x, y)

    # Hand-calculated exact values: k = 0.8, T0 = 1.5, RSS = 1.8, TSS = 5.0
    assert abs(fit["k"] - 0.8) < 1e-10
    assert abs(fit["T0"] - 1.5) < 1e-10
    assert abs(fit["r2"] - 0.64) < 1e-10
    assert abs(fit["r2_adj"] - 0.46) < 1e-10
    assert abs(fit["sigma"] - np.sqrt(0.9)) < 1e-10
    assert abs(fit["k_se"] - np.sqrt(0.18)) < 1e-10
    assert abs(fit["T0_se"] - np.sqrt(1.35)) < 1e-10

    # Student-t prediction band half-width at x = 1 (dof = 2, h_1 = 0.7)
    t_crit = float(student_t.ppf(0.975, 2))
    expected_band_0 = t_crit * np.sqrt(0.9 * (1.0 + 0.7))
    assert abs(fit["band_half"][0] - expected_band_0) < 1e-10
    # Must be strictly wider than Normal z = 1.96 approximation on small n=4 sample
    assert fit["band_half"][0] > 1.96 * np.sqrt(0.9 * (1.0 + 0.7))


def test_linear_algebra_identities_bounds_and_edge_cases():
    # Module 4: Change of basis preserves trace and det; rank-nullity holds
    A4 = [[4.0, 2.0, 0.0], [1.0, 3.0, -1.0], [0.0, 1.0, 2.0]]
    P4 = [[1.0, 1.0, 0.0], [0.0, 1.0, 1.0], [1.0, 0.0, 1.0]]
    cb = core.linear_transformations(A4, operation="change_basis", B=P4)
    sim = np.array(cb["change_of_basis_matrix"])
    assert cb["rank"] + cb["nullity"] == cb["domain_dim"]
    assert abs(np.trace(sim) - np.trace(A4)) < 1e-6
    assert abs(np.linalg.det(sim) - np.linalg.det(A4)) < 1e-5

    # Module 5: Well-conditioned tiny-scale matrix (det = 1e-12) must solve cleanly in LU
    A_tiny = (1e-3 * np.eye(4)).tolist()
    b_tiny = [1.0, 2.0, 3.0, 4.0]
    lu_tiny = core.linear_systems(A_tiny, b_tiny, method="lu")
    assert np.allclose(lu_tiny["solution"], [1000.0, 2000.0, 3000.0, 4000.0], rtol=1e-8)
    assert lu_tiny["residual_norm"] < 1e-10

    # NaN / Inf inputs must raise explicit ValueError
    with pytest.raises(ValueError, match="NaN or Inf"):
        core.vectors([1.0, float("nan")], [2.0, 3.0])
    with pytest.raises(ValueError, match="NaN or Inf"):
        core.svd([[1.0, float("inf")], [0.0, 1.0]])

    # Module 6: Eigenvalue defining identity A*V = V*diag(lambda) residual < 1e-10
    eig_res = core.eigen([[4.0, 1.0], [2.0, 3.0]])
    assert eig_res["max_eigen_residual"] < 1e-10

    # Module 8: Lagrange sum bound distinct from Cauchy bound + Sturm repeated-root behavior
    t2 = core.theory_of_equations_2([1.0, 3.0, 3.0, 3.0], method="bounds")
    assert abs(t2["cauchy_bound"] - 4.0) < 1e-6
    assert abs(t2["lagrange_bound"] - 9.0) < 1e-6
    assert abs(t2["fujiwara_bound"] - 6.0) < 1e-6
    sturm_rep = core.theory_of_equations_2([1.0, -3.0, 0.0, 4.0], method="sturm")  # (x-2)^2(x+1) -> 2 distinct real roots
    assert sturm_rep["sturm_real_roots"] == 2

    # Module 10: SVD exact reconstruction and orthogonality U^T U = I, V^T V = I
    M = np.array([[3.0, 1.0, -2.0], [1.0, 4.0, 0.5], [-1.0, 2.0, 5.0], [2.0, -1.0, 1.0]])
    sv = core.svd(M.tolist(), k=3)
    U, S, Vt = np.array(sv["U"]), np.array(sv["S"]), np.array(sv["Vt"])
    assert np.linalg.norm(U.T @ U - np.eye(3)) < 1e-10
    assert np.linalg.norm(Vt @ Vt.T - np.eye(3)) < 1e-10
    assert sv["error_fro"] < 1e-10


def test_pca_constant_feature_no_warning_and_eigen_svd_identity():
    import warnings
    from app.services import intelligence

    frames = {}
    for code in ("VER", "NOR", "LEC", "HAM", "PIA", "SAI", "RUS", "ALO"):
        df = simulate_laps(race="British Grand Prix", driver=code)
        frames[code] = (df, "simulated")

    with warnings.catch_warnings(record=True) as caught:
        warnings.simplefilter("always", RuntimeWarning)
        out = intelligence.compute_driver_pca(frames, variables=["avg_lap_time", "stint_count", "avg_track_temp"])

    runtime_warns = [w for w in caught if issubclass(w.category, RuntimeWarning)]
    assert len(runtime_warns) == 0
    assert out["eigen_svd_max_diff"] < 1e-8
    # Constant stint_count across all 8 drivers must have 0 variance & well-defined correlation row
    assert out["covariance_matrix"]["matrix"][1][1] == 0.0


def test_physical_circle_curvature_and_arc_length(monkeypatch):
    from app.data import simulated as sim_mod

    # 500 m radius circle centered near Silverstone: exact perimeter = 2*pi*500 ~= 3141.59m, kappa = 1/500 = 0.002 m^-1
    r_m = 500.0
    lat0_deg, lon0_deg = 52.0786, -1.0169
    earth_r = 6_371_000.0
    thetas = np.linspace(0.0, 2.0 * np.pi, 361)
    lons = lon0_deg + np.degrees((r_m * np.cos(thetas)) / (earth_r * np.cos(np.radians(lat0_deg))))
    lats = lat0_deg + np.degrees((r_m * np.sin(thetas)) / earth_r)
    circle_coords = [[float(lo), float(la)] for lo, la in zip(lons, lats)]

    monkeypatch.setattr(sim_mod, "load_geojson_coords", lambda race: circle_coords)
    _, _, _, _, geom_src, metrics = sim_mod._generate_circuit_layout("British Grand Prix", n_points=200)
    assert geom_src == "bacinger/f1-circuits"
    assert abs(metrics["physical_length_m"] - (2.0 * np.pi * r_m)) < 15.0
    assert abs(metrics["max_curvature_inv_m"] - (1.0 / r_m)) < 0.0003


def test_data_validation_duplicates_bounds_compounds_and_missing_temp():
    from app.data.validation import validate_lap_dataframe

    dirty = pd.DataFrame(
        [
            {"lap": 1, "stint": 1, "compound": "M", "tyre_age": 1, "lap_time": pd.Timedelta(seconds=90.5), "track_temp": 32.0, "top_speed_kmh": 318.0},
            {"lap": 1, "stint": 1, "compound": "MEDIUM", "tyre_age": 1, "lap_time": 90.6, "track_temp": 32.0, "top_speed_kmh": 318.0},  # duplicate lap
            {"lap": 2, "stint": 1, "compound": np.nan, "tyre_age": 2, "lap_time": 91.0, "track_temp": 32.0, "top_speed_kmh": 317.0},  # NaN compound
            {"lap": 3, "stint": 1, "compound": "HARD", "tyre_age": 1, "lap_time": 12.0, "track_temp": 32.0, "top_speed_kmh": 315.0},  # implausible 12s lap
            {"lap": 4, "stint": 1, "compound": "HARD", "tyre_age": 2, "lap_time": 91.2, "track_temp": 95.0, "top_speed_kmh": 999.0},  # implausible sensors -> nullified, NOT dropped
        ]
    )
    cleaned, rep = validate_lap_dataframe(dirty, expected_source="fastf1")
    assert len(cleaned) == 2
    assert cleaned["lap"].tolist() == [1, 4]
    assert cleaned.loc[0, "compound"] == "MEDIUM"
    assert pd.isna(cleaned.loc[1, "track_temp"])
    assert pd.isna(cleaned.loc[1, "top_speed_kmh"])
    assert rep["dropped_duplicates"] == 1
    assert rep["dropped_missing"] == 1
    assert rep["dropped_implausible"] == 1
    assert rep["nullified_sensors"] == 2


def test_fastf1_data_not_loaded_falls_back_and_no_fake_temp(monkeypatch):
    from app.data import fastf1_source

    class DataNotLoadedError(Exception):
        pass

    class _UnloadedSession:
        results = pd.DataFrame()

        def load(self, **kwargs):
            pass

        @property
        def laps(self):
            raise DataNotLoadedError("The data you are trying to access has not been loaded yet.")

    fake_unloaded = types.ModuleType("fastf1")
    fake_unloaded.Cache = types.SimpleNamespace(enable_cache=lambda p: None)
    fake_unloaded.get_session = lambda s, e, sess: _UnloadedSession()
    monkeypatch.setitem(sys.modules, "fastf1", fake_unloaded)

    with pytest.raises(fastf1_source.OfflineNetworkError):
        fastf1_source.load_laps(2024, "British Grand Prix", "R", "VER")

    # End-to-end /api/laps must cleanly fall back to simulated (NOT 404) and NOT poison fastf1 cache
    res = main.laps(source="fastf1", season=2024, event="British Grand Prix", session="R", driver="VER")
    assert res["source"] == "simulated"
    assert res["fallback"] is True
    assert storage.get_cached_laps(2024, "British Grand Prix", "R", "VER", "fastf1") is None

    # Valid session with missing Weather TrackTemp -> track_temp must stay None (never fabricated 30.0)
    raw = pd.DataFrame(
        {
            "Driver": ["VER", "VER"],
            "LapNumber": [1, 2],
            "Stint": [1, 1],
            "Compound": ["MEDIUM", np.nan],
            "TyreLife": [1, 2],
            "LapTime": pd.to_timedelta([90.1, 90.4], unit="s"),
        }
    )

    class _NoWeatherLaps(pd.DataFrame):
        @property
        def _constructor(self):
            return _NoWeatherLaps

        def pick_drivers(self, driver):
            return _NoWeatherLaps(self[self["Driver"] == driver].copy())

        def pick_accurate(self):
            return self

        def pick_wo_box(self):
            return self

    class _NoWeatherSession:
        laps = _NoWeatherLaps(raw)

        def load(self, **kwargs):
            pass

    fake_nw = types.ModuleType("fastf1")
    fake_nw.Cache = types.SimpleNamespace(enable_cache=lambda p: None)
    fake_nw.get_session = lambda s, e, sess: _NoWeatherSession()
    monkeypatch.setitem(sys.modules, "fastf1", fake_nw)

    df_out = fastf1_source.load_laps(2024, "British Grand Prix", "R", "VER")
    assert len(df_out) == 1  # NaN compound dropped cleanly instead of leaking "nan"
    assert pd.isna(df_out.loc[0, "track_temp"])


def test_openf1_driver_strictness_retry_and_cache(monkeypatch):
    from app.data import openf1_source

    openf1_source._OPENF1_CACHE.clear()
    calls = {"n": 0}

    class _Resp:
        def __init__(self, status_code, data):
            self.status_code = status_code
            self._data = data
            self.headers = {}

        def raise_for_status(self):
            if self.status_code >= 400:
                raise RuntimeError(f"HTTP {self.status_code}")

        def json(self):
            return self._data

    class _FakeClient:
        def __init__(self, *a, **kw):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *a):
            pass

        def get(self, url, params=None):
            calls["n"] += 1
            if calls["n"] == 1:
                return _Resp(429, [])
            if url.endswith("/sessions"):
                return _Resp(200, [{"session_key": 9558, "location": "Silverstone", "circuit_short_name": "Silverstone"}])
            if url.endswith("/drivers"):
                return _Resp(200, [{"driver_number": 4, "name_acronym": "NOR", "full_name": "Lando Norris", "team_name": "McLaren", "team_colour": "FF8000"}])
            if url.endswith("/stints"):
                return _Resp(200, [{"stint_number": 1, "compound": "MEDIUM", "lap_start": 1, "lap_end": 20, "tyre_age_at_start": 0}])
            if url.endswith("/laps"):
                return _Resp(200, [{"lap_number": 1, "lap_duration": 90.2, "st_speed": 318}])
            return _Resp(200, [])

    monkeypatch.setattr(openf1_source.httpx, "Client", _FakeClient)
    monkeypatch.setattr(openf1_source.time, "sleep", lambda s: None)

    # Requesting VER when only NOR exists must NOT silently return NOR
    with pytest.raises(openf1_source.OpenF1UnavailableError, match="not present"):
        openf1_source.fetch_openf1_session_insights(2024, "British Grand Prix", "R", "VER")

    # Requesting NOR after retry succeeds and populates cache
    out1 = openf1_source.fetch_openf1_session_insights(2024, "British Grand Prix", "R", "NOR")
    assert out1["driver"]["code"] == "NOR"
    assert out1["cached"] is False
    out2 = openf1_source.fetch_openf1_session_insights(2024, "British Grand Prix", "R", "NOR")
    assert out2["cached"] is True


def test_cache_ttl_json_nan_safety_and_db_unavailable(monkeypatch):
    from sqlalchemy.exc import OperationalError

    # NaN sensor values serialize cleanly as RFC-8259 null (compatible with Postgres jsonb)
    df_nan = pd.DataFrame(
        [{"lap": 1, "stint": 1, "compound": "MEDIUM", "tyre_age": 1, "lap_time": 90.2, "track_temp": np.nan, "source": "fastf1"}]
    )
    storage.save_cached_laps(2024, "British Grand Prix", "R", "NOR", "fastf1", "fastf1", False, "ok", df_nan)
    hit = storage.get_cached_laps(2024, "British Grand Prix", "R", "NOR", "fastf1")
    assert hit is not None and hit["cached"] is True
    # Zero TTL forces expiry cleanly
    expired = storage.get_cached_laps(2024, "British Grand Prix", "R", "NOR", "fastf1", ttl_seconds=-1)
    assert expired is None

    # Simulate database outage on SQLAlchemy operations
    def _boom(*args, **kwargs):
        raise OperationalError("SELECT 1", {}, Exception("connection refused"))

    monkeypatch.setattr(storage, "init_db", _boom)
    assert storage.get_cached_laps(2024, "British Grand Prix", "R", "NOR", "fastf1") is None
    # Simulated analytics must STILL work when DB cache is unavailable
    laps_ok = main.laps(source="simulated", season=2024, event="British Grand Prix", session="R", driver="VER")
    assert len(laps_ok["laps"]) > 0
    # Reports CRUD must surface structured HTTP 503 instead of raw SQLAlchemy traceback
    with pytest.raises(HTTPException) as exc_503:
        main.get_reports()
    assert exc_503.value.status_code == 503


def test_forward_degradation_forecast_student_t_widening():
    from scipy.stats import t as student_t

    age = np.array([1.0, 2.0, 3.0, 4.0, 5.0])
    y = np.array([90.0, 90.2, 90.3, 90.7, 90.8])
    fc = degradation.forecast_linear(age, y, horizon=5)
    assert len(fc) == 5
    assert [r["tyre_age"] for r in fc] == [6, 7, 8, 9, 10]
    # Extrapolation intervals must strictly widen as forecast horizon moves further past observed mean age
    widths = [r["half_width"] for r in fc]
    assert all(widths[i] < widths[i + 1] for i in range(len(widths) - 1))

    # Manual check against fit_linear at L* = 6
    fit = degradation.fit_linear(age, y)
    assert abs(fc[0]["predicted_lap_time"] - round(fit["T0"] + fit["k"] * 6.0, 3)) < 1e-6

    # Check exact Student-t multiplier for dof = 5 - 2 = 3
    sxx = float(np.sum((age - age.mean()) ** 2))
    lev6 = 1.0 / 5.0 + ((6.0 - age.mean()) ** 2) / sxx
    expected_hw = float(student_t.ppf(0.975, 3)) * fit["sigma"] * np.sqrt(1.0 + lev6)
    assert abs(fc[0]["half_width"] - round(expected_hw, 3)) <= 0.001

    # End-to-end /api/degradation exposes compound_forecasts cleanly
    deg_res = main.degr(source="simulated", season=2024, event="British Grand Prix", session="R", driver="VER")
    assert "MEDIUM" in deg_res["compound_forecasts"]
    assert len(deg_res["compound_forecasts"]["MEDIUM"]) == 5


def test_openf1_stint_summary_aggregation():
    from app.data.openf1_source import simulated_openf1_insights

    out = simulated_openf1_insights(season=2024, event="British Grand Prix", session="R", driver="VER")
    assert "stint_summary" in out
    assert len(out["stint_summary"]) == len(out["stints"])
    for item in out["stint_summary"]:
        assert item["laps_counted"] > 0
        assert item["best_lap_time"] <= item["avg_lap_time"]


def test_replay_library_and_synchronized_session_cache(monkeypatch):
    from app.data.fastf1_source import OfflineNetworkError
    from app.services import replay as replay_svc

    replay_svc._REPLAY_CACHE.clear()
    lib = main.replay_library(season=2024)
    assert lib["seasons"] == [2025, 2024, 2023, 2022]
    assert lib["count"] > 0
    assert lib["extensible"] is True
    for item in lib["items"]:
        assert item["footage_available"] is False
        assert item["footage_source"] is None
        assert item["telemetry_replay_available"] is True

    # Simulated replay timeline has synchronized t_s, distance, x, y, sector, lap, speed_kmh
    res1 = main.replay_session(source="simulated", season=2024, event="British Grand Prix", session="R", driver="VER", lap=3)
    assert res1["source"] == "simulated"
    assert res1["fallback"] is False
    assert res1["cached_replay"] is False
    assert res1["footage"]["available"] is False
    assert len(res1["frames"]) >= 50
    first_f, last_f = res1["frames"][0], res1["frames"][-1]
    assert first_f["t_s"] == 0.0
    assert last_f["t_s"] == res1["duration_s"]
    assert first_f["lap"] == 3
    assert first_f["sector"] in (1, 2, 3)

    # Repeated replay request hits memory cache without re-running generator
    res2 = main.replay_session(source="simulated", season=2024, event="British Grand Prix", session="R", driver="VER", lap=3)
    assert res2["cached_replay"] is True

    # Offline FastF1 cleanly falls back to clearly labelled simulated replay
    calls = {"n": 0}

    def _offline_pos(*args, **kwargs):
        calls["n"] += 1
        raise OfflineNetworkError("Offline FastF1 replay")

    monkeypatch.setattr(replay_svc, "load_circuit_position_data", _offline_pos)
    res_fb = main.replay_session(source="fastf1", season=2024, event="British Grand Prix", session="R", driver="VER", lap=1)
    assert calls["n"] == 1
    assert res_fb["source"] == "simulated"
    assert res_fb["fallback"] is True
    assert res_fb["footage"]["available"] is False
    # Calling again uses cached replay instead of calling FastF1 loader again
    res_fb2 = main.replay_session(source="fastf1", season=2024, event="British Grand Prix", session="R", driver="VER", lap=1)
    assert res_fb2["cached_replay"] is True
    assert calls["n"] == 1


def test_footage_manifest_multi_camera_and_availability(tmp_path, monkeypatch):
    import json
    from app.services import replay as replay_svc

    manifest = tmp_path / "footage.json"
    manifest.write_text(
        json.dumps(
            [
                {
                    "id": "ver-onboard-2024",
                    "season": 2024,
                    "event": "British Grand Prix",
                    "session": "R",
                    "driver": "VER",
                    "camera_angle": "driver",
                    "video_source": "/footage/2024_gb_ver_onboard.mp4",
                    "thumbnail": "/footage/2024_gb_ver_thumb.jpg",
                    "duration_s": 94.5,
                    "resolution": "1920x1080",
                    "available": True,
                },
                {
                    "id": "ver-chase-missing-2024",
                    "season": 2024,
                    "event": "British Grand Prix",
                    "session": "R",
                    "driver": "VER",
                    "camera_angle": "chase",
                    "video_source": None,
                    "available": False,
                },
            ]
        ),
        encoding="utf-8",
    )
    monkeypatch.setenv("APEX_FOOTAGE_MANIFEST", str(manifest))
    lib = main.replay_library(season=2024, driver="VER")
    gb = next(i for i in lib["items"] if i["event"] == "British Grand Prix")
    bh = next(i for i in lib["items"] if i["event"] == "Bahrain Grand Prix")

    assert gb["footage_available"] is True
    assert gb["availability_status"] == "both"
    assert gb["available_cameras"] == ["driver"]
    assert len(gb["recordings"]) == 2
    assert bh["footage_available"] is False
    assert bh["availability_status"] == "telemetry_only"
    assert bh["available_cameras"] == []

    sess = main.replay_session(source="simulated", season=2024, event="British Grand Prix", session="R", driver="VER", lap=1)
    assert sess["footage"]["available"] is True
    assert sess["footage"]["available_cameras"] == ["driver"]








def test_jolpica_race_summary_simulated_and_mocked_live(monkeypatch):
    from app.data import jolpica_source

    jolpica_source._JOLPICA_CACHE.clear()

    # 1. Simulated mode returns available=False honestly without fabricating standings
    sim_res = main.jolpica_race_summary(source="simulated", season=2024, event="British Grand Prix")
    assert sim_res["available"] is False
    assert sim_res["classification"] == []
    assert sim_res["driver_standings"] == []

    # 2. Mocked live Jolpica REST endpoints
    class _FakeResp:
        def __init__(self, payload):
            self._payload = payload
            self.status_code = 200

        def raise_for_status(self):
            return None

        def json(self):
            return self._payload

    class _FakeJolpicaClient:
        def __init__(self, *args, **kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def get(self, url):
            if url.endswith("/2024.json"):
                return _FakeResp({"MRData": {"RaceTable": {"Races": [{"round": "12", "raceName": "British Grand Prix"}]}}})
            if url.endswith("/2024/12/results.json"):
                return _FakeResp({
                    "MRData": {
                        "RaceTable": {
                            "Races": [{
                                "Results": [{
                                    "position": "1",
                                    "grid": "4",
                                    "laps": "52",
                                    "status": "Finished",
                                    "points": "25",
                                    "Driver": {"code": "HAM", "givenName": "Lewis", "familyName": "Hamilton"},
                                    "Constructor": {"name": "Mercedes"},
                                    "FastestLap": {"Time": {"time": "1:29.438"}},
                                }]
                            }]
                        }
                    }
                })
            if url.endswith("/2024/driverStandings.json"):
                return _FakeResp({
                    "MRData": {
                        "StandingsTable": {
                            "StandingsLists": [{
                                "DriverStandings": [{
                                    "position": "1",
                                    "points": "255",
                                    "wins": "7",
                                    "Driver": {"code": "VER", "givenName": "Max", "familyName": "Verstappen"},
                                    "Constructors": [{"name": "Red Bull"}],
                                }]
                            }]
                        }
                    }
                })
            return _FakeResp({})

    monkeypatch.setattr(jolpica_source.httpx, "Client", _FakeJolpicaClient)
    live = main.jolpica_race_summary(source="fastf1", season=2024, event="British Grand Prix")
    assert live["available"] is True
    assert live["source"] == "jolpica"
    assert live["round"] == 12
    assert live["classification"][0]["driver"] == "HAM"
    assert live["driver_standings"][0]["driver"] == "VER"

    # 3. Network failure falls back cleanly to available=False (never fabricates rows)
    jolpica_source._JOLPICA_CACHE.clear()
    class _BrokenJolpicaClient(_FakeJolpicaClient):
        def get(self, url):
            raise ConnectionError("Jolpica unreachable")

    monkeypatch.setattr(jolpica_source.httpx, "Client", _BrokenJolpicaClient)
    fb = main.jolpica_race_summary(source="fastf1", season=2024, event="British Grand Prix")
    assert fb["available"] is False
    assert fb["classification"] == []


def test_telemetry_drs_and_physics_diagnostics():
    from app.data.validation import compute_telemetry_physics

    lap_sim = main.telemetry_lap(source="simulated", season=2024, event="British Grand Prix", session="R", driver="VER", lap=1)
    assert "drs" in lap_sim
    assert isinstance(lap_sim["drs"], list) and len(lap_sim["drs"]) == len(lap_sim["distance"])
    assert "drs" in lap_sim["available_channels"]
    phys = lap_sim["physics"]
    assert phys["max_speed_kmh"] > phys["min_corner_speed_kmh"]
    assert phys["peak_braking_g"] is not None and phys["peak_braking_g"] > 0
    assert phys["longest_braking_distance_m"] is not None and phys["longest_braking_distance_m"] > 0
    assert phys["drs_active_pct"] is not None and 0.0 <= phys["drs_active_pct"] <= 100.0

    # Missing DRS channel preserves None (does not fabricate 0%)
    no_drs_phys = compute_telemetry_physics(
        {"distance": [0.0, 0.5, 1.0], "speed_kmh": [300.0, 120.0, 260.0], "brake_pct": [0.0, 90.0, 0.0], "drs": None},
        length_km=5.0,
    )
    assert no_drs_phys["drs_active_pct"] is None
    assert no_drs_phys["peak_braking_g"] is not None and no_drs_phys["peak_braking_g"] > 0


def test_openf1_race_control_events(monkeypatch):
    from app.data import openf1_source

    openf1_source._OPENF1_CACHE.clear()
    sim_ins = main.openf1_session_insights(source="simulated", season=2024, event="British Grand Prix", session="R", driver="VER")
    assert "race_control" in sim_ins and len(sim_ins["race_control"]) >= 1
    assert any("SAFETY CAR" in e["message"].upper() for e in sim_ins["race_control"])


def test_strategy_safety_car_pit_discount_and_crossover():
    req = main.SimReq(
        race_laps=20,
        pit_loss=22.0,
        base_pace=90.0,
        safety_car_lap=8,
        safety_car_pit_loss=11.0,
        strategies=[
            main.Strat(name="Undercut SC", stints=[main.Stint(compound="SOFT", laps=8), main.Stint(compound="HARD", laps=12)]),
            main.Strat(name="Normal Stop", stints=[main.Stint(compound="MEDIUM", laps=12), main.Stint(compound="HARD", laps=8)]),
        ],
    )
    out = main.simulate(req)
    assert out["safety_car_lap"] == 8
    assert len(out["crossover_series"]) == 20
    sc_res = next(r for r in out["results"] if r["name"] == "Undercut SC")
    norm_res = next(r for r in out["results"] if r["name"] == "Normal Stop")
    assert sc_res["sc_pit_used"] is True
    assert sc_res["pit_loss_total"] == pytest.approx(11.0)
    assert norm_res["sc_pit_used"] is False
    assert norm_res["pit_loss_total"] == pytest.approx(22.0)
