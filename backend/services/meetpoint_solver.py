import asyncio
import math

from models.common import Location, TransportMode
from models.meetpoint import (
    CandidatePoint, MeetPointRequest, MeetPointResult, OptimizationStrategy, Participant,
)
from services.amap import AMapService, TRANSPORT_SPEED_KMH, haversine_km


def weighted_center(participants: list[Participant]) -> tuple[float, float]:
    total_w = 0.0
    wlng, wlat = 0.0, 0.0
    for p in participants:
        speed = TRANSPORT_SPEED_KMH.get(p.transport_mode, 30)
        w = 1.0 / speed
        wlng += p.location.lng * w
        wlat += p.location.lat * w
        total_w += w
    return wlng / total_w, wlat / total_w


def generate_grid_candidates(
    center_lng: float, center_lat: float, radius_km: float, count: int = 16
) -> list[tuple[float, float]]:
    side = int(math.sqrt(count))
    deg_per_km_lng = 1 / (111.32 * math.cos(math.radians(center_lat)))
    deg_per_km_lat = 1 / 110.574
    dlng = radius_km * deg_per_km_lng
    dlat = radius_km * deg_per_km_lat
    candidates = []
    for i in range(side):
        for j in range(side):
            lng = center_lng - dlng + (2 * dlng / (side - 1)) * i if side > 1 else center_lng
            lat = center_lat - dlat + (2 * dlat / (side - 1)) * j if side > 1 else center_lat
            candidates.append((lng, lat))
    return candidates


class MeetPointSolver:
    def __init__(self, amap_api_key: str):
        self.amap = AMapService(api_key=amap_api_key)

    async def solve(self, request: MeetPointRequest, top_n: int = 5) -> MeetPointResult:
        center_lng, center_lat = weighted_center(request.participants)

        max_dist = max(
            haversine_km(center_lng, center_lat, p.location.lng, p.location.lat)
            for p in request.participants
        )
        radius = max(max_dist * 0.5, 2.0)

        grid = generate_grid_candidates(center_lng, center_lat, radius, count=16)

        threshold = max_dist * 1.5
        grid = [
            (lng, lat) for lng, lat in grid
            if all(
                haversine_km(lng, lat, p.location.lng, p.location.lat) < threshold
                for p in request.participants
            )
        ]

        # 为每个网格点查找最近的地铁站 / POI 名称
        poi_results = await asyncio.gather(*[
            self.amap.find_nearest_poi(clng, clat)
            for clng, clat in grid
        ])

        # 去重：如果多个网格点映射到同一个 POI，只保留距 POI 最近的那个
        seen_names: dict[str, int] = {}
        unique_grid: list[tuple[int, tuple[float, float]]] = []
        for idx, (coords, poi) in enumerate(zip(grid, poi_results)):
            key = poi.name if poi else f"{coords[0]:.4f},{coords[1]:.4f}"
            if key not in seen_names:
                seen_names[key] = idx
                unique_grid.append((idx, coords))
            else:
                prev_idx = seen_names[key]
                prev_coords = grid[prev_idx]
                prev_poi = poi_results[prev_idx]
                if prev_poi and poi:
                    prev_dist = haversine_km(prev_coords[0], prev_coords[1], prev_poi.lng, prev_poi.lat)
                    curr_dist = haversine_km(coords[0], coords[1], poi.lng, poi.lat)
                    if curr_dist < prev_dist:
                        unique_grid = [(i, c) if i != prev_idx else (idx, coords) for i, c in unique_grid]
                        seen_names[key] = idx

        scored: list[CandidatePoint] = []
        for idx, (clng, clat) in unique_grid:
            poi = poi_results[idx]
            if poi:
                candidate_loc = poi
            else:
                candidate_loc = Location(name=f"候选点({clng:.4f},{clat:.4f})", lng=clng, lat=clat)
            routes = await asyncio.gather(*[
                self.amap.calc_route(p.location, candidate_loc, p.transport_mode)
                for p in request.participants
            ])
            routes = list(routes)
            total = sum(r.duration_minutes for r in routes)
            max_t = max(r.duration_minutes for r in routes)
            score = total if request.strategy == OptimizationStrategy.MIN_TOTAL else max_t
            scored.append(CandidatePoint(
                location=candidate_loc, routes=routes,
                total_minutes=total, max_minutes=max_t, score=score,
            ))

        scored.sort(key=lambda c: c.score)
        return MeetPointResult(candidates=scored[:top_n], strategy=request.strategy)
