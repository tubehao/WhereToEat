from enum import Enum
from pydantic import BaseModel


class TransportMode(str, Enum):
    DRIVING = "driving"
    TRANSIT = "transit"
    WALKING = "walking"
    BICYCLING = "bicycling"
    TRAIN = "train"
    FLIGHT = "flight"


class Location(BaseModel):
    name: str
    lng: float
    lat: float
    address: str = ""


class RouteSegment(BaseModel):
    origin: Location
    destination: Location
    mode: TransportMode
    duration_minutes: float
    distance_km: float
    is_estimated: bool = False
