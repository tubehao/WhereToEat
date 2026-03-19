export type TransportMode = 'driving' | 'transit' | 'walking' | 'bicycling' | 'train' | 'flight'

export interface Location {
  name: string
  lng: number
  lat: number
  address?: string
}

export interface RouteSegment {
  origin: Location
  destination: Location
  mode: TransportMode
  duration_minutes: number
  distance_km: number
  is_estimated: boolean
}

export interface Participant {
  name: string
  location: Location
  transport_mode: TransportMode
}

export type OptimizationStrategy = 'min_total' | 'min_max'

export interface MeetPointRequest {
  participants: Participant[]
  strategy: OptimizationStrategy
}

export interface CandidatePoint {
  location: Location
  routes: RouteSegment[]
  total_minutes: number
  max_minutes: number
  score: number
}

export interface MeetPointResult {
  candidates: CandidatePoint[]
  strategy: OptimizationStrategy
}

export interface Restaurant {
  name: string
  lng: number
  lat: number
  address: string
  type: string
  rating: number | null
  cost: number | null
  distance: number
}

export interface TimeWindow {
  start_hour: number
  end_hour: number
}

export interface Destination {
  location: Location
  time_window: TimeWindow
  stay_hours: number
  preferred_transport: TransportMode
  fixed_day: number | null
}

export interface TripRequest {
  origin: Location
  destinations: Destination[]
  total_days: number
  day_start_hour: number
  day_end_hour: number
  return_to_origin: boolean
}

export interface ScheduleItem {
  destination: Destination
  arrive_hour: number
  depart_hour: number
  route_from_prev: RouteSegment | null
}

export interface DaySchedule {
  day: number
  items: ScheduleItem[]
  total_travel_minutes: number
}

export interface TripResult {
  days: DaySchedule[]
  total_travel_minutes: number
  is_optimal: boolean
}
