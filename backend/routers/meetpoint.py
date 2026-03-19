from fastapi import APIRouter, HTTPException
from config import settings
from models.meetpoint import MeetPointRequest, MeetPointResult
from services.meetpoint_solver import MeetPointSolver
from services.amap import AMapService
from services.restaurant import filter_restaurants

router = APIRouter(prefix="/api/meetpoint", tags=["meetpoint"])


@router.post("/solve", response_model=MeetPointResult)
async def solve_meetpoint(request: MeetPointRequest):
    try:
        solver = MeetPointSolver(amap_api_key=settings.amap_api_key)
        return await solver.solve(request)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/restaurants")
async def search_restaurants(
    lng: float, lat: float,
    keyword: str = "餐厅",
    radius: int = 1000,
    cuisine: str | None = None,
    min_rating: float | None = None,
    max_price: float | None = None,
    max_distance_km: float | None = None,
    sort_by: str = "distance",
):
    try:
        amap = AMapService(api_key=settings.amap_api_key)
        raw = await amap.search_poi(keyword, lng, lat, radius)
        filtered = filter_restaurants(
            raw, cuisine=cuisine, min_rating=min_rating,
            max_price=max_price, max_distance_km=max_distance_km,
            sort_by=sort_by,
        )
        return {"restaurants": filtered}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
