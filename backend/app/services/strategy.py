"""Race strategy simulation engine (SIMULATION ONLY)."""

from app.data.simulated import DEG, OFFSET


def simulate(
    strategy: dict,
    race_laps: int,
    pit_loss: float,
    base: float = 90.0,
    deg: dict | None = None,
    fuel_gain: float = 0.035,
    offsets: dict | None = None,
) -> dict:
    deg_map = deg or DEG
    off_map = offsets or OFFSET
    lap = 0
    laps: list[float] = []
    cumulative_times: list[float] = []
    stints: list[dict] = []
    running_total = 0.0

    for si, s in enumerate(strategy["stints"]):
        c, n = s["compound"], s["laps"]
        start_lap = lap + 1
        if si > 0:
            running_total += pit_loss
        ts: list[float] = []
        for age in range(1, n + 1):
            lap += 1
            lt = base + off_map[c] + deg_map[c] * age + fuel_gain * (race_laps - lap)
            ts.append(lt)
            running_total += lt
            cumulative_times.append(round(running_total, 3))
        stints.append(
            dict(
                stint=si + 1,
                compound=c,
                laps=n,
                start_lap=start_lap,
                end_lap=lap,
                avg_lap=round(sum(ts) / len(ts), 3),
                duration=round(sum(ts), 3),
            )
        )
        laps += ts

    stops = max(len(strategy["stints"]) - 1, 0)
    track_time = sum(laps)
    pit_total = stops * pit_loss
    return dict(
        name=strategy["name"],
        lap_times=laps,
        cumulative_times=cumulative_times,
        stints=stints,
        pit_stops=stops,
        track_time=round(track_time, 3),
        pit_loss_total=round(pit_total, 3),
        total_time=track_time + pit_total,
        label="SIMULATION",
    )


def explain_comparison(results: list[dict], pit_loss: float) -> str:
    if not results:
        return "SIMULATION: Run at least one strategy to compare race times."
    if len(results) == 1:
        r = results[0]
        return (
            f"SIMULATION: '{r['name']}' completes the race in {r['total_time']:.1f}s "
            f"across {r['pit_stops']} pit stop(s) ({r['pit_loss_total']:.1f}s pit loss)."
        )

    ordered = sorted(results, key=lambda x: x["total_time"])
    best = ordered[0]
    runner_up = ordered[1]
    gap = runner_up["total_time"] - best["total_time"]
    stop_diff = best["pit_stops"] - runner_up["pit_stops"]
    track_diff = runner_up["track_time"] - best["track_time"]

    if stop_diff < 0:
        saved_pits = abs(stop_diff) * pit_loss
        return (
            f"SIMULATION: '{best['name']}' wins by {gap:.2f}s over '{runner_up['name']}'. "
            f"Making {abs(stop_diff)} fewer pit stop(s) saves {saved_pits:.1f}s in pit-lane time, "
            f"which outweighs the {abs(track_diff):.1f}s pace advantage from fresher tyres on '{runner_up['name']}'."
        )
    if stop_diff > 0:
        extra_pit_cost = stop_diff * pit_loss
        return (
            f"SIMULATION: '{best['name']}' wins by {gap:.2f}s over '{runner_up['name']}'. "
            f"Despite paying +{extra_pit_cost:.1f}s for {stop_diff} extra pit stop(s), shorter stints on fresher/softer "
            f"tyres recover {track_diff:.1f}s of pure track time."
        )
    return (
        f"SIMULATION: '{best['name']}' beats '{runner_up['name']}' by {gap:.2f}s with the same "
        f"{best['pit_stops']} pit stop(s) due to lower compound degradation across its stint lengths."
    )
