from pydantic import BaseModel
from models.common import Location, TransportMode, RouteSegment


class TimeWindow(BaseModel):
    start_hour: float  # e.g. 9.0 for 9:00
    end_hour: float    # e.g. 17.0 for 17:00


class Destination(BaseModel):
    location: Location
    time_window: TimeWindow = TimeWindow(start_hour=8.0, end_hour=21.0)
    stay_hours: float = 2.0
    preferred_transport: TransportMode = TransportMode.DRIVING
    fixed_day: int | None = None  # 1-indexed, None = auto


class TripRequest(BaseModel):
    origin: Location
    destinations: list[Destination]
    total_days: int
    day_start_hour: float = 8.0
    day_end_hour: float = 21.0
    return_to_origin: bool = False


class ScheduleItem(BaseModel):
    destination: Destination
    arrive_hour: float
    depart_hour: float
    route_from_prev: RouteSegment | None = None


class DaySchedule(BaseModel):
    day: int
    items: list[ScheduleItem]
    total_travel_minutes: float


class TripResult(BaseModel):
    days: list[DaySchedule]
    total_travel_minutes: float
    is_optimal: bool = True
