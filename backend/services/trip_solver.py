import asyncio
import numpy as np
from itertools import permutations

from config import settings
from models.common import Location, RouteSegment, TransportMode
from models.trip import (
    DaySchedule,
    Destination,
    ScheduleItem,
    TripRequest,
    TripResult,
)
from services.amap import AMapService, haversine_km, TRANSPORT_SPEED_KMH


def build_time_matrix(
    locations: list[Location], modes: list[TransportMode]
) -> np.ndarray:
    """Build a travel-time matrix (minutes) using haversine estimates."""
    n = len(locations)
    matrix = np.zeros((n, n))
    for i in range(n):
        for j in range(n):
            if i == j:
                continue
            dist = haversine_km(
                locations[i].lng,
                locations[i].lat,
                locations[j].lng,
                locations[j].lat,
            )
            speed = TRANSPORT_SPEED_KMH.get(modes[j], 40)
            matrix[i][j] = (dist / speed) * 60
    return matrix


class TripSolver:
    def __init__(self, amap_api_key: str):
        self.amap = AMapService(api_key=amap_api_key)

    async def solve(self, request: TripRequest) -> TripResult:
        all_locations = [request.origin] + [
            d.location for d in request.destinations
        ]
        all_modes = [TransportMode.DRIVING] + [
            d.preferred_transport for d in request.destinations
        ]
        time_matrix = build_time_matrix(all_locations, all_modes)

        n_dest = len(request.destinations)
        is_optimal = True

        try:
            if n_dest <= 10:
                order = await asyncio.wait_for(
                    asyncio.to_thread(self._dp_solve, request, time_matrix),
                    timeout=settings.solver_timeout,
                )
            else:
                order = await asyncio.wait_for(
                    asyncio.to_thread(
                        self._greedy_solve, request, time_matrix
                    ),
                    timeout=settings.solver_timeout,
                )
                is_optimal = False
        except asyncio.TimeoutError:
            order = list(range(n_dest))
            is_optimal = False

        result = self._build_schedule(request, order, time_matrix)
        result.is_optimal = is_optimal
        return result

    # ------------------------------------------------------------------
    # DP solver: enumerate permutations of flexible items (n <= 10)
    # ------------------------------------------------------------------
    def _dp_solve(
        self, request: TripRequest, matrix: np.ndarray
    ) -> list[int]:
        n = len(request.destinations)
        dest_indices = list(range(n))

        fixed = {
            i: request.destinations[i].fixed_day
            for i in dest_indices
            if request.destinations[i].fixed_day
        }
        flexible = [i for i in dest_indices if i not in fixed]

        best_order: list[int] | None = None
        best_cost = float("inf")

        for perm in permutations(flexible):
            order = list(perm)
            # Append fixed-day items (they get placed by _build_schedule)
            for idx, _day in sorted(fixed.items(), key=lambda x: x[1]):
                order.append(idx)

            cost = self._evaluate_order(request, order, matrix)
            if cost < best_cost:
                best_cost = cost
                best_order = order

        return best_order or dest_indices

    # ------------------------------------------------------------------
    # Greedy solver: nearest-neighbor + 2-opt (n > 10)
    # ------------------------------------------------------------------
    def _greedy_solve(
        self, request: TripRequest, matrix: np.ndarray
    ) -> list[int]:
        n = len(request.destinations)
        fixed = {
            i for i in range(n) if request.destinations[i].fixed_day
        }
        flexible = [i for i in range(n) if i not in fixed]

        # Nearest-neighbour construction
        order: list[int] = []
        remaining = set(flexible)
        current = 0  # start from origin (matrix index 0)
        while remaining:
            nearest = min(
                remaining, key=lambda j: matrix[current][j + 1]
            )
            order.append(nearest)
            current = nearest + 1
            remaining.remove(nearest)

        # Append fixed-day items
        for idx in sorted(fixed, key=lambda i: request.destinations[i].fixed_day or 0):
            order.append(idx)

        # 2-opt improvement on flexible items only
        improved = True
        while improved:
            improved = False
            flex_in_order = [
                i
                for i, x in enumerate(order)
                if x in set(flexible)
            ]
            for a in range(len(flex_in_order)):
                for b in range(a + 2, len(flex_in_order)):
                    ia, ib = flex_in_order[a], flex_in_order[b]
                    new_order = (
                        order[:ia]
                        + order[ia : ib + 1][::-1]
                        + order[ib + 1 :]
                    )
                    if self._evaluate_order(
                        request, new_order, matrix
                    ) < self._evaluate_order(request, order, matrix):
                        order = new_order
                        improved = True
                        break
                if improved:
                    break

        return order

    # ------------------------------------------------------------------
    # Evaluate total travel time for a given visit order
    # ------------------------------------------------------------------
    def _evaluate_order(
        self,
        request: TripRequest,
        order: list[int],
        matrix: np.ndarray,
    ) -> float:
        total = 0.0
        prev = 0  # origin is matrix index 0
        for idx in order:
            total += matrix[prev][idx + 1]
            prev = idx + 1
        if request.return_to_origin:
            total += matrix[prev][0]
        return total

    # ------------------------------------------------------------------
    # Convert optimised order into a concrete multi-day schedule
    # ------------------------------------------------------------------
    def _build_schedule(
        self,
        request: TripRequest,
        order: list[int],
        matrix: np.ndarray,
    ) -> TripResult:
        days: list[DaySchedule] = []
        total_travel = 0.0

        # Separate fixed and flexible items, preserving order
        fixed_items = [
            (i, request.destinations[i].fixed_day)
            for i in order
            if request.destinations[i].fixed_day
        ]
        flexible_items = [
            i for i in order if not request.destinations[i].fixed_day
        ]

        # Pre-populate day assignments with fixed items
        day_assignments: dict[int, list[int]] = {
            d: [] for d in range(1, request.total_days + 1)
        }
        for idx, day in fixed_items:
            day_assignments[day].append(idx)

        # Greedily assign flexible items to days
        flex_iter = iter(flexible_items)
        prev_idx = 0
        for day_num in range(1, request.total_days + 1):
            remaining_hours = (
                request.day_end_hour - request.day_start_hour
            )
            for fixed_idx in day_assignments[day_num]:
                remaining_hours -= request.destinations[
                    fixed_idx
                ].stay_hours

            for flex_idx in flex_iter:
                stay = request.destinations[flex_idx].stay_hours
                travel_h = matrix[prev_idx][flex_idx + 1] / 60
                if (
                    remaining_hours >= stay + travel_h
                    or not day_assignments[day_num]
                ):
                    day_assignments[day_num].append(flex_idx)
                    remaining_hours -= stay + travel_h
                    prev_idx = flex_idx + 1
                else:
                    # Push to next day -- DO NOT overwrite existing assignments
                    if day_num + 1 not in day_assignments:
                        day_assignments[day_num + 1] = []
                    day_assignments[day_num + 1].insert(0, flex_idx)
                    prev_idx = 0  # reset to origin for new day
                    break

        # Build concrete schedule items
        prev_loc = request.origin
        prev_matrix_idx = 0
        for day_num in range(1, request.total_days + 1):
            items: list[ScheduleItem] = []
            hour = request.day_start_hour
            day_travel_min = 0.0

            for dest_idx in day_assignments.get(day_num, []):
                dest = request.destinations[dest_idx]
                travel_min = matrix[prev_matrix_idx][dest_idx + 1]
                arrive = hour + travel_min / 60
                arrive = max(arrive, dest.time_window.start_hour)
                depart = arrive + dest.stay_hours

                route = RouteSegment(
                    origin=prev_loc,
                    destination=dest.location,
                    mode=dest.preferred_transport,
                    duration_minutes=travel_min,
                    distance_km=haversine_km(
                        prev_loc.lng,
                        prev_loc.lat,
                        dest.location.lng,
                        dest.location.lat,
                    ),
                    is_estimated=True,
                )
                items.append(
                    ScheduleItem(
                        destination=dest,
                        arrive_hour=arrive,
                        depart_hour=depart,
                        route_from_prev=route,
                    )
                )
                day_travel_min += travel_min
                hour = depart
                prev_loc = dest.location
                prev_matrix_idx = dest_idx + 1

            days.append(
                DaySchedule(
                    day=day_num,
                    items=items,
                    total_travel_minutes=day_travel_min,
                )
            )
            total_travel += day_travel_min

            # Reset to origin for the next day
            if day_num < request.total_days:
                prev_loc = request.origin
                prev_matrix_idx = 0

        return TripResult(
            days=days,
            total_travel_minutes=total_travel,
            is_optimal=True,
        )
