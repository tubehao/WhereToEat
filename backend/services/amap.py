import asyncio
import hashlib
import math
from typing import Any

import httpx

from models.common import Location, RouteSegment, TransportMode


AMAP_BASE = "https://restapi.amap.com/v3"

ESTIMATED_SPEEDS = {
    TransportMode.TRAIN: 250,
    TransportMode.FLIGHT: 600,
}
ESTIMATED_OVERHEAD_HOURS = {
    TransportMode.TRAIN: 1.0,
    TransportMode.FLIGHT: 2.0,
}

TRANSPORT_SPEED_KMH = {
    TransportMode.DRIVING: 40,
    TransportMode.TRANSIT: 25,
    TransportMode.WALKING: 5,
    TransportMode.BICYCLING: 15,
    TransportMode.TRAIN: 250,
    TransportMode.FLIGHT: 600,
}


def haversine_km(lng1: float, lat1: float, lng2: float, lat2: float) -> float:
    R = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlng = math.radians(lng2 - lng1)
    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(math.radians(lat1))
        * math.cos(math.radians(lat2))
        * math.sin(dlng / 2) ** 2
    )
    return R * 2 * math.asin(math.sqrt(a))


class AMapService:
    _cache: dict[str, dict] = {}

    def __init__(self, api_key: str):
        self.api_key = api_key
        self.client = httpx.AsyncClient(timeout=10.0)

    async def _request(
        self, url: str, params: dict, retries: int = 1
    ) -> dict[str, Any]:
        params["key"] = self.api_key
        cache_key = hashlib.md5(
            f"{url}{sorted(params.items())}".encode()
        ).hexdigest()
        if cache_key in self._cache:
            return self._cache[cache_key]

        last_err: Exception | None = None
        for attempt in range(retries + 1):
            try:
                resp = await self.client.get(url, params=params)
                if resp.status_code == 429:
                    raise ValueError("请求过于频繁，请稍后再试")
                resp.raise_for_status()
                data = resp.json()
                if data.get("status") != "1":
                    raise ValueError(
                        f"AMap API error: {data.get('info', 'unknown')}"
                    )
                self._cache[cache_key] = data
                return data
            except Exception as e:
                last_err = e
                if attempt < retries:
                    await asyncio.sleep(1)
        raise last_err  # type: ignore[misc]

    async def geocode(self, address: str) -> Location:
        data = await self._request(
            f"{AMAP_BASE}/geocode/geo", {"address": address}
        )
        geo = data["geocodes"][0]
        lng, lat = geo["location"].split(",")
        return Location(
            name=address,
            lng=float(lng),
            lat=float(lat),
            address=geo["formatted_address"],
        )

    async def calc_route(
        self, origin: Location, dest: Location, mode: TransportMode
    ) -> RouteSegment:
        if mode in (TransportMode.TRAIN, TransportMode.FLIGHT):
            return self._estimate_route(origin, dest, mode)

        url_map = {
            TransportMode.DRIVING: f"{AMAP_BASE}/direction/driving",
            TransportMode.TRANSIT: f"{AMAP_BASE}/direction/transit/integrated",
            TransportMode.WALKING: f"{AMAP_BASE}/direction/walking",
            TransportMode.BICYCLING: "https://restapi.amap.com/v4/direction/bicycling",
        }
        params: dict[str, str] = {
            "origin": f"{origin.lng},{origin.lat}",
            "destination": f"{dest.lng},{dest.lat}",
        }
        if mode == TransportMode.TRANSIT:
            if "市" in origin.address:
                params["city"] = origin.address.split("市")[0]
            elif origin.name:
                params["city"] = origin.name
            else:
                params["city"] = origin.address.split("区")[0] if "区" in origin.address else origin.address[:2]

        data = await self._request(url_map[mode], params)

        if mode == TransportMode.TRANSIT:
            transit = data["route"]["transits"][0]
            duration_s = float(transit["duration"])
            distance_m = float(transit["distance"])
        else:
            path = data["route"]["paths"][0]
            duration_s = float(path["duration"])
            distance_m = float(path["distance"])

        return RouteSegment(
            origin=origin,
            destination=dest,
            mode=mode,
            duration_minutes=duration_s / 60,
            distance_km=distance_m / 1000,
            is_estimated=False,
        )

    def _estimate_route(
        self, origin: Location, dest: Location, mode: TransportMode
    ) -> RouteSegment:
        dist = haversine_km(origin.lng, origin.lat, dest.lng, dest.lat)
        speed = ESTIMATED_SPEEDS[mode]
        overhead = ESTIMATED_OVERHEAD_HOURS[mode]
        duration_h = dist / speed + overhead
        return RouteSegment(
            origin=origin,
            destination=dest,
            mode=mode,
            duration_minutes=duration_h * 60,
            distance_km=dist,
            is_estimated=True,
        )

    async def search_poi(
        self, keyword: str, lng: float, lat: float, radius: int = 1000
    ) -> list[dict]:
        data = await self._request(
            f"{AMAP_BASE}/place/around",
            {
                "keywords": keyword,
                "location": f"{lng},{lat}",
                "radius": str(radius),
                "types": "050000",
                "sortrule": "distance",
            },
        )
        results = []
        for poi in data.get("pois", []):
            plng, plat = poi["location"].split(",")
            biz = poi.get("biz_ext", {})
            results.append(
                {
                    "name": poi["name"],
                    "lng": float(plng),
                    "lat": float(plat),
                    "address": poi.get("address", ""),
                    "type": poi.get("type", ""),
                    "rating": float(biz["rating"]) if biz.get("rating") else None,
                    "cost": float(biz["cost"]) if biz.get("cost") else None,
                    "distance": haversine_km(lng, lat, float(plng), float(plat)),
                }
            )
        return results

    async def find_nearest_poi(
        self, lng: float, lat: float, radius: int = 3000
    ) -> Location | None:
        """查找最近的地铁站，找不到则回退到任意 POI。"""
        # 150500 = 地铁站
        for types in ("150500", ""):
            try:
                params: dict[str, str] = {
                    "location": f"{lng},{lat}",
                    "radius": str(radius),
                    "sortrule": "distance",
                    "offset": "1",
                }
                if types:
                    params["types"] = types
                data = await self._request(
                    f"{AMAP_BASE}/place/around", params
                )
                pois = data.get("pois", [])
                if not pois:
                    continue
                poi = pois[0]
                plng, plat = poi["location"].split(",")
                name = poi["name"]
                # 地铁站追加线路信息（高德 address 字段通常含线路名）
                if types == "150500":
                    addr = poi.get("address", "")
                    if addr and addr != name:
                        name = f"{name}({addr})"
                return Location(
                    name=name,
                    lng=float(plng),
                    lat=float(plat),
                    address=poi.get("address", ""),
                )
            except Exception:
                continue
        return None

    async def search_location(self, keyword: str) -> list[Location]:
        data = await self._request(
            f"{AMAP_BASE}/assistant/inputtips", {"keywords": keyword}
        )
        locations = []
        for tip in data.get("tips", []):
            loc_str = tip.get("location", "")
            if not loc_str or "," not in loc_str:
                continue
            lng, lat = loc_str.split(",")
            locations.append(
                Location(
                    name=tip.get("name", keyword),
                    lng=float(lng),
                    lat=float(lat),
                    address=tip.get("address", ""),
                )
            )
        return locations
