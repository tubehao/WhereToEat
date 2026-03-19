import pytest
from unittest.mock import AsyncMock, patch
from models.common import Location, TransportMode
from models.meetpoint import Participant, MeetPointRequest, OptimizationStrategy
from services.meetpoint_solver import MeetPointSolver, weighted_center


def test_weighted_center_basic():
    participants = [
        Participant(name="A", location=Location(name="A", lng=116.0, lat=39.0), transport_mode=TransportMode.DRIVING),
        Participant(name="B", location=Location(name="B", lng=117.0, lat=40.0), transport_mode=TransportMode.DRIVING),
    ]
    center = weighted_center(participants)
    assert center[0] == pytest.approx(116.5, abs=0.1)
    assert center[1] == pytest.approx(39.5, abs=0.1)


def test_weighted_center_slow_transport_pulls_center():
    participants = [
        Participant(name="A", location=Location(name="A", lng=116.0, lat=39.0), transport_mode=TransportMode.DRIVING),
        Participant(name="B", location=Location(name="B", lng=118.0, lat=41.0), transport_mode=TransportMode.WALKING),
    ]
    center = weighted_center(participants)
    assert center[0] > 117.0
    assert center[1] > 40.0


def test_generate_grid_candidates():
    from services.meetpoint_solver import generate_grid_candidates
    candidates = generate_grid_candidates(116.5, 39.5, radius_km=5.0, count=16)
    assert len(candidates) == 16
    for lng, lat in candidates:
        assert 116.0 < lng < 117.0
        assert 39.0 < lat < 40.0


@pytest.mark.asyncio
async def test_solve_min_total_returns_ranked():
    solver = MeetPointSolver(amap_api_key="test")
    participants = [
        Participant(name="A", location=Location(name="A", lng=116.40, lat=39.90), transport_mode=TransportMode.DRIVING),
        Participant(name="B", location=Location(name="B", lng=116.50, lat=39.95), transport_mode=TransportMode.DRIVING),
    ]
    request = MeetPointRequest(participants=participants, strategy=OptimizationStrategy.MIN_TOTAL)

    async def mock_calc_route(origin, dest, mode):
        from models.common import RouteSegment
        from services.amap import haversine_km
        dist = haversine_km(origin.lng, origin.lat, dest.lng, dest.lat)
        return RouteSegment(
            origin=origin, destination=dest, mode=mode,
            duration_minutes=dist * 2, distance_km=dist, is_estimated=False,
        )

    with patch.object(solver.amap, "calc_route", side_effect=mock_calc_route):
        result = await solver.solve(request)

    assert len(result.candidates) > 0
    assert result.candidates[0].score <= result.candidates[-1].score
    assert result.strategy == OptimizationStrategy.MIN_TOTAL
