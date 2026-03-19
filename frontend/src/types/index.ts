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
