from fastapi import APIRouter, HTTPException
from config import settings
from models.trip import TripRequest, TripResult
from services.trip_solver import TripSolver

router = APIRouter(prefix="/api/trip", tags=["trip"])


@router.post("/solve", response_model=TripResult)
async def solve_trip(request: TripRequest):
    try:
        solver = TripSolver(amap_api_key=settings.amap_api_key)
        return await solver.solve(request)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
