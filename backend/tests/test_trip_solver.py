import pytest
from models.common import Location, TransportMode
from models.trip import Destination, TimeWindow, TripRequest
from services.trip_solver import TripSolver, build_time_matrix


def test_build_time_matrix():
    locations = [
        Location(name="A", lng=116.40, lat=39.90),
        Location(name="B", lng=116.50, lat=39.95),
        Location(name="C", lng=116.45, lat=39.92),
    ]
    modes = [TransportMode.DRIVING, TransportMode.DRIVING, TransportMode.DRIVING]
    matrix = build_time_matrix(locations, modes)
    assert matrix.shape == (3, 3)
    assert matrix[0][0] == 0
    assert matrix[0][1] > 0
    assert matrix[0][1] == pytest.approx(matrix[1][0], rel=0.01)


@pytest.mark.asyncio
async def test_solve_simple_trip():
    solver = TripSolver(amap_api_key="test")
    origin = Location(name="Home", lng=116.40, lat=39.90)
    destinations = [
        Destination(
            location=Location(name="A", lng=116.50, lat=39.95),
            time_window=TimeWindow(start_hour=9.0, end_hour=17.0),
            stay_hours=2.0,
            preferred_transport=TransportMode.DRIVING,
        ),
        Destination(
            location=Location(name="B", lng=116.45, lat=39.92),
            time_window=TimeWindow(start_hour=9.0, end_hour=17.0),
            stay_hours=1.5,
            preferred_transport=TransportMode.DRIVING,
        ),
    ]
    request = TripRequest(origin=origin, destinations=destinations, total_days=1)
    result = await solver.solve(request)
    assert len(result.days) == 1
    assert len(result.days[0].items) == 2
    assert result.total_travel_minutes > 0


@pytest.mark.asyncio
async def test_solve_respects_fixed_day():
    solver = TripSolver(amap_api_key="test")
    origin = Location(name="Home", lng=116.40, lat=39.90)
    destinations = [
        Destination(
            location=Location(name="A", lng=116.50, lat=39.95),
            stay_hours=2.0, fixed_day=2,
        ),
        Destination(
            location=Location(name="B", lng=116.45, lat=39.92),
            stay_hours=1.5, fixed_day=1,
        ),
    ]
    request = TripRequest(origin=origin, destinations=destinations, total_days=2)
    result = await solver.solve(request)
    assert len(result.days) == 2
    day1_names = [item.destination.location.name for item in result.days[0].items]
    day2_names = [item.destination.location.name for item in result.days[1].items]
    assert "B" in day1_names
    assert "A" in day2_names
