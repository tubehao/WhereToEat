import pytest
from unittest.mock import AsyncMock, patch
from services.amap import AMapService
from models.common import Location, TransportMode


@pytest.fixture
def amap():
    return AMapService(api_key="test_key")


@pytest.mark.asyncio
async def test_geocode_returns_location(amap):
    mock_response = {
        "status": "1",
        "geocodes": [{"formatted_address": "北京市朝阳区", "location": "116.481028,39.989643"}],
    }
    with patch.object(amap, "_request", new_callable=AsyncMock, return_value=mock_response):
        result = await amap.geocode("朝阳区")
        assert result.lng == pytest.approx(116.481028)
        assert result.lat == pytest.approx(39.989643)
        assert result.address == "北京市朝阳区"


@pytest.mark.asyncio
async def test_route_driving_returns_duration(amap):
    mock_response = {
        "status": "1",
        "route": {"paths": [{"distance": "10000", "duration": "1200"}]},
    }
    origin = Location(name="A", lng=116.48, lat=39.99)
    dest = Location(name="B", lng=116.32, lat=39.98)
    with patch.object(amap, "_request", new_callable=AsyncMock, return_value=mock_response):
        segment = await amap.calc_route(origin, dest, TransportMode.DRIVING)
        assert segment.duration_minutes == pytest.approx(20.0)
        assert segment.distance_km == pytest.approx(10.0)
        assert segment.is_estimated is False


@pytest.mark.asyncio
async def test_route_train_returns_estimated(amap):
    origin = Location(name="北京", lng=116.40, lat=39.90)
    dest = Location(name="上海", lng=121.47, lat=31.23)
    segment = await amap.calc_route(origin, dest, TransportMode.TRAIN)
    assert segment.is_estimated is True
    assert segment.duration_minutes > 0


@pytest.mark.asyncio
async def test_search_poi_returns_list(amap):
    mock_response = {
        "status": "1",
        "pois": [
            {
                "name": "海底捞",
                "location": "116.48,39.99",
                "address": "朝阳区XX路",
                "type": "餐饮服务;火锅",
                "biz_ext": {"rating": "4.5", "cost": "120"},
            }
        ],
    }
    with patch.object(amap, "_request", new_callable=AsyncMock, return_value=mock_response):
        results = await amap.search_poi("火锅", 116.48, 39.99, radius=1000)
        assert len(results) == 1
        assert results[0]["name"] == "海底捞"
        assert results[0]["rating"] == 4.5


@pytest.mark.asyncio
async def test_haversine_distance():
    from services.amap import haversine_km
    # Beijing to Shanghai ~1068 km
    d = haversine_km(116.40, 39.90, 121.47, 31.23)
    assert 1050 < d < 1100
