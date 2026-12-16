"""Circuit intelligence reference catalog backed by official bacinger/f1-circuits GeoJSON outlines."""

from __future__ import annotations

import json
import os
from typing import Any

GEOJSON_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data", "f1_circuits")

CIRCUITS: dict[str, dict[str, Any]] = {
    "British Grand Prix": {
        "circuit": "Silverstone Circuit",
        "country": "United Kingdom",
        "geojson_id": "gb-1948",
        "length_km": 5.891,
        "race_laps": 52,
        "base_lap_s": 89.8,
        "pit_loss_s": 21.5,
        "abrasion": 4,
        "thermal_stress": 5,
        "lateral_load": 5,
        "downforce": "Medium-High",
        "deg_multiplier": 1.15,
        "stints_default": (("MEDIUM", 20), ("HARD", 32)),
        "notes": "High-speed lateral sweeps (Maggotts-Becketts-Chapel) place severe energy load on front-left tyres.",
    },
    "Bahrain Grand Prix": {
        "circuit": "Bahrain International Circuit",
        "country": "Bahrain",
        "geojson_id": "bh-2002",
        "length_km": 5.412,
        "race_laps": 57,
        "base_lap_s": 94.2,
        "pit_loss_s": 22.8,
        "abrasion": 5,
        "thermal_stress": 4,
        "lateral_load": 3,
        "downforce": "Medium",
        "deg_multiplier": 1.30,
        "stints_default": (("SOFT", 15), ("HARD", 22), ("HARD", 20)),
        "notes": "Rough tarmac and traction zones drive steep rear thermal degradation; two-stop strategies dominate.",
    },
    "Monaco Grand Prix": {
        "circuit": "Circuit de Monaco",
        "country": "Monaco",
        "geojson_id": "mc-1929",
        "length_km": 3.337,
        "race_laps": 78,
        "base_lap_s": 74.6,
        "pit_loss_s": 19.5,
        "abrasion": 1,
        "thermal_stress": 2,
        "lateral_load": 2,
        "downforce": "Maximum",
        "deg_multiplier": 0.65,
        "stints_default": (("MEDIUM", 34), ("HARD", 44)),
        "notes": "Smooth street surface and low cornering speeds yield minimal tyre wear; track position dictates pit windows.",
    },
    "Italian Grand Prix": {
        "circuit": "Autodromo Nazionale Monza",
        "country": "Italy",
        "geojson_id": "it-1922",
        "length_km": 5.793,
        "race_laps": 53,
        "base_lap_s": 82.1,
        "pit_loss_s": 24.0,
        "abrasion": 2,
        "thermal_stress": 3,
        "lateral_load": 2,
        "downforce": "Low",
        "deg_multiplier": 0.85,
        "stints_default": (("MEDIUM", 22), ("HARD", 31)),
        "notes": "Long straights and low-drag setup keep degradation modest; high pit-lane time loss favours one-stop runs.",
    },
    "Belgian Grand Prix": {
        "circuit": "Circuit de Spa-Francorchamps",
        "country": "Belgium",
        "geojson_id": "be-1925",
        "length_km": 7.004,
        "race_laps": 44,
        "base_lap_s": 106.5,
        "pit_loss_s": 22.2,
        "abrasion": 3,
        "thermal_stress": 4,
        "lateral_load": 5,
        "downforce": "Medium-Low",
        "deg_multiplier": 1.10,
        "stints_default": (("MEDIUM", 18), ("HARD", 26)),
        "notes": "High compression through Eau Rouge and long high-speed sectors demand careful front-axle thermal management.",
    },
    "Japanese Grand Prix": {
        "circuit": "Suzuka International Racing Course",
        "country": "Japan",
        "geojson_id": "jp-1962",
        "length_km": 5.807,
        "race_laps": 53,
        "base_lap_s": 92.4,
        "pit_loss_s": 23.0,
        "abrasion": 4,
        "thermal_stress": 4,
        "lateral_load": 5,
        "downforce": "High",
        "deg_multiplier": 1.22,
        "stints_default": (("SOFT", 14), ("MEDIUM", 19), ("HARD", 20)),
        "notes": "Continuous Esses and Spoon Curve generate sustained lateral shear across front tyres.",
    },
    "Australian Grand Prix": {
        "circuit": "Albert Park Circuit",
        "country": "Australia",
        "geojson_id": "au-1953",
        "length_km": 5.278,
        "race_laps": 58,
        "base_lap_s": 81.2,
        "pit_loss_s": 20.5,
        "abrasion": 2,
        "thermal_stress": 3,
        "lateral_load": 3,
        "downforce": "Medium-High",
        "deg_multiplier": 0.92,
        "stints_default": (("MEDIUM", 22), ("HARD", 36)),
        "notes": "Semi-street parkland circuit with fast chicanes and moderate asphalt abrasion.",
    },
    "Austrian Grand Prix": {
        "circuit": "Red Bull Ring",
        "country": "Austria",
        "geojson_id": "at-1969",
        "length_km": 4.318,
        "race_laps": 71,
        "base_lap_s": 67.8,
        "pit_loss_s": 20.0,
        "abrasion": 3,
        "thermal_stress": 4,
        "lateral_load": 3,
        "downforce": "Medium-High",
        "deg_multiplier": 1.08,
        "stints_default": (("MEDIUM", 24), ("HARD", 25), ("HARD", 22)),
        "notes": "Short lap, heavy braking zones, and fast downhill right-handers stress rear traction.",
    },
    "Saudi Arabian Grand Prix": {
        "circuit": "Jeddah Corniche Circuit",
        "country": "Saudi Arabia",
        "geojson_id": "sa-2021",
        "length_km": 6.174,
        "race_laps": 50,
        "base_lap_s": 91.5,
        "pit_loss_s": 20.8,
        "abrasion": 2,
        "thermal_stress": 3,
        "lateral_load": 4,
        "downforce": "Medium-Low",
        "deg_multiplier": 0.78,
        "stints_default": (("MEDIUM", 18), ("HARD", 32)),
        "notes": "Fastest street circuit on the calendar with smooth tarmac and high-speed flowing walls.",
    },
    "Spanish Grand Prix": {
        "circuit": "Circuit de Barcelona-Catalunya",
        "country": "Spain",
        "geojson_id": "es-1991",
        "length_km": 4.657,
        "race_laps": 66,
        "base_lap_s": 77.6,
        "pit_loss_s": 21.8,
        "abrasion": 5,
        "thermal_stress": 5,
        "lateral_load": 5,
        "downforce": "High",
        "deg_multiplier": 1.28,
        "stints_default": (("SOFT", 16), ("MEDIUM", 24), ("HARD", 26)),
        "notes": "Benchmark high-energy aero track punishing the front-left tyre through long Turn 3 and Turn 9.",
    },
    "Dutch Grand Prix": {
        "circuit": "Circuit Zandvoort",
        "country": "Netherlands",
        "geojson_id": "nl-1948",
        "length_km": 4.259,
        "race_laps": 72,
        "base_lap_s": 73.4,
        "pit_loss_s": 21.2,
        "abrasion": 4,
        "thermal_stress": 4,
        "lateral_load": 5,
        "downforce": "Maximum",
        "deg_multiplier": 1.12,
        "stints_default": (("SOFT", 18), ("MEDIUM", 26), ("HARD", 28)),
        "notes": "Steeply banked Hugenholtz and Arie Luyendyk corners load vertical + lateral stiffness.",
    },
    "Singapore Grand Prix": {
        "circuit": "Marina Bay Street Circuit",
        "country": "Singapore",
        "geojson_id": "sg-2008",
        "length_km": 4.940,
        "race_laps": 62,
        "base_lap_s": 96.4,
        "pit_loss_s": 26.5,
        "abrasion": 2,
        "thermal_stress": 4,
        "lateral_load": 3,
        "downforce": "Maximum",
        "deg_multiplier": 0.96,
        "stints_default": (("MEDIUM", 24), ("HARD", 38)),
        "notes": "Humid night race with constant 90-degree traction zones and slow pit lane favoring 1-stop.",
    },
    "United States Grand Prix": {
        "circuit": "Circuit of the Americas",
        "country": "United States",
        "geojson_id": "us-2012",
        "length_km": 5.513,
        "race_laps": 56,
        "base_lap_s": 96.8,
        "pit_loss_s": 21.4,
        "abrasion": 4,
        "thermal_stress": 4,
        "lateral_load": 4,
        "downforce": "High",
        "deg_multiplier": 1.20,
        "stints_default": (("MEDIUM", 19), ("HARD", 20), ("HARD", 17)),
        "notes": "Bumpy Sector 1 Esses and multi-apex carousel demand balanced thermal degradation control.",
    },
    "Abu Dhabi Grand Prix": {
        "circuit": "Yas Marina Circuit",
        "country": "United Arab Emirates",
        "geojson_id": "ae-2009",
        "length_km": 5.281,
        "race_laps": 58,
        "base_lap_s": 87.9,
        "pit_loss_s": 21.6,
        "abrasion": 3,
        "thermal_stress": 3,
        "lateral_load": 3,
        "downforce": "Medium",
        "deg_multiplier": 0.94,
        "stints_default": (("MEDIUM", 22), ("HARD", 36)),
        "notes": "Twilight track cooling improves grip across stints; hard-compound durability supports 1-stop.",
    },
}

DRIVERS: dict[str, dict[str, Any]] = {
    "VER": {"name": "Max Verstappen", "team": "Red Bull Racing", "pace_delta": -0.25, "deg_factor": 0.94},
    "NOR": {"name": "Lando Norris", "team": "McLaren", "pace_delta": -0.18, "deg_factor": 0.96},
    "LEC": {"name": "Charles Leclerc", "team": "Ferrari", "pace_delta": -0.12, "deg_factor": 1.00},
    "HAM": {"name": "Lewis Hamilton", "team": "Mercedes", "pace_delta": -0.08, "deg_factor": 0.95},
    "PIA": {"name": "Oscar Piastri", "team": "McLaren", "pace_delta": -0.05, "deg_factor": 1.02},
    "SAI": {"name": "Carlos Sainz", "team": "Ferrari", "pace_delta": 0.02, "deg_factor": 0.98},
    "RUS": {"name": "George Russell", "team": "Mercedes", "pace_delta": 0.05, "deg_factor": 1.01},
    "ALO": {"name": "Fernando Alonso", "team": "Aston Martin", "pace_delta": 0.28, "deg_factor": 0.97},
}


def get_circuit(event: str) -> dict[str, Any]:
    return CIRCUITS.get(event, CIRCUITS["British Grand Prix"])


def list_circuits() -> list[dict[str, Any]]:
    return [{"event": name, "geometry_source": "bacinger/f1-circuits", **info} for name, info in CIRCUITS.items()]


def load_geojson_coords(event: str) -> list[list[float]] | None:
    """Return raw [lon, lat] coordinate list from bundled bacinger/f1-circuits GeoJSON."""
    info = get_circuit(event)
    gid = info.get("geojson_id")
    if not gid:
        return None
    path = os.path.join(GEOJSON_DIR, f"{gid}.geojson")
    if not os.path.exists(path):
        return None
    with open(path, "r", encoding="utf-8") as fh:
        data = json.load(fh)
    features = data.get("features") or []
    if not features:
        return None
    geom = features[0].get("geometry") or {}
    if geom.get("type") == "LineString":
        return geom.get("coordinates")
    if geom.get("type") == "MultiLineString" and geom.get("coordinates"):
        return geom["coordinates"][0]
    return None
