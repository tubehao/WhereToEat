import pytest
from unittest.mock import patch, AsyncMock
from fastapi.testclient import TestClient
from main import app
from models.meetpoint import MeetPointResult, OptimizationStrategy

client = TestClient(app)


def test_health():
    resp = client.get("/api/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"


def test_location_search_requires_keyword():
    resp = client.get("/api/location/search")
    assert resp.status_code == 422


def test_meetpoint_solve_endpoint():
    with patch("routers.meetpoint.MeetPointSolver") as MockSolver:
        mock_instance = MockSolver.return_value
        mock_instance.solve = AsyncMock(return_value=MeetPointResult(
            candidates=[], strategy=OptimizationStrategy.MIN_TOTAL,
        ))
        resp = client.post("/api/meetpoint/solve", json={
            "participants": [
                {"name": "A", "location": {"name": "A", "lng": 116.4, "lat": 39.9}, "transport_mode": "driving"},
                {"name": "B", "location": {"name": "B", "lng": 116.5, "lat": 39.95}, "transport_mode": "driving"},
            ],
            "strategy": "min_total",
        })
        assert resp.status_code == 200


def test_trip_solve_endpoint():
    with patch("routers.trip.TripSolver") as MockSolver:
        from models.trip import TripResult
        mock_instance = MockSolver.return_value
        mock_instance.solve = AsyncMock(return_value=TripResult(
            days=[], total_travel_minutes=0, is_optimal=True,
        ))
        resp = client.post("/api/trip/solve", json={
            "origin": {"name": "Home", "lng": 116.4, "lat": 39.9},
            "destinations": [],
            "total_days": 1,
        })
        assert resp.status_code == 200


def test_chat_endpoint_returns_sse():
    resp = client.post("/api/chat", json={
        "session_id": "test-123",
        "message": "hello",
    })
    assert resp.status_code == 200
    assert "text/event-stream" in resp.headers["content-type"]
