from enum import Enum
from pydantic import BaseModel
from models.common import Location, TransportMode, RouteSegment


class Participant(BaseModel):
    name: str
    location: Location
    transport_mode: TransportMode


class OptimizationStrategy(str, Enum):
    MIN_TOTAL = "min_total"
    MIN_MAX = "min_max"


class MeetPointRequest(BaseModel):
    participants: list[Participant]
    strategy: OptimizationStrategy = OptimizationStrategy.MIN_TOTAL


class CandidatePoint(BaseModel):
    location: Location
    routes: list[RouteSegment]
    total_minutes: float
    max_minutes: float
    score: float


class MeetPointResult(BaseModel):
    candidates: list[CandidatePoint]
    strategy: OptimizationStrategy
