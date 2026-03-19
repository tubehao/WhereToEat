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
