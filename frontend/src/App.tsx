import { useState, useCallback } from 'react'
import Map from './components/Map.tsx'
import ParticipantForm from './components/MeetPoint/ParticipantForm.tsx'
import MeetPointResultPanel from './components/MeetPoint/MeetPointResult.tsx'
import RestaurantList from './components/MeetPoint/RestaurantList.tsx'
import type { MeetPointResult, CandidatePoint, Restaurant, Location } from './types/index.ts'
import { searchRestaurants } from './services/api.ts'

type Tab = 'meetpoint' | 'trip'

interface MapMarker {
  location: Location
  label?: string
  color?: string
}

function App() {
  const [activeTab, setActiveTab] = useState<Tab>('meetpoint')

  // Meetpoint state
  const [meetpointResult, setMeetpointResult] = useState<MeetPointResult | null>(null)
  const [selectedCandidate, setSelectedCandidate] = useState<CandidatePoint | null>(null)
  const [restaurants, setRestaurants] = useState<Restaurant[]>([])
  const [mapMarkers, setMapMarkers] = useState<MapMarker[]>([])

  const handleMeetpointResult = useCallback((result: MeetPointResult) => {
    setMeetpointResult(result)
    setSelectedCandidate(null)
    setRestaurants([])

    // Build markers from candidates
    const markers: MapMarker[] = result.candidates.map((c, i) => ({
      location: c.location,
      label: `#${i + 1} ${c.location.name}`,
      color: i === 0 ? '#e53935' : '#1976d2',
    }))

    // Add participant markers from the first candidate's routes
    if (result.candidates.length > 0) {
      const routes = result.candidates[0].routes
      routes.forEach(route => {
        markers.push({
          location: route.origin,
          label: route.origin.name,
          color: '#4caf50',
        })
      })
    }

    setMapMarkers(markers)
  }, [])

  const handleSelectCandidate = useCallback(async (candidate: CandidatePoint) => {
    setSelectedCandidate(candidate)

    // Update markers to highlight selected candidate
    const markers: MapMarker[] = []

    // Add participant markers from the candidate's routes
    candidate.routes.forEach(route => {
      markers.push({
        location: route.origin,
        label: route.origin.name,
        color: '#4caf50',
      })
    })

    // Add selected candidate marker
    markers.push({
      location: candidate.location,
      label: `📍 ${candidate.location.name}`,
      color: '#e53935',
    })

    setMapMarkers(markers)

    // Fetch restaurants near the selected candidate
    try {
      const res = await searchRestaurants({
        lng: candidate.location.lng,
        lat: candidate.location.lat,
      })
      setRestaurants(res.restaurants ?? [])
    } catch {
      setRestaurants([])
    }
  }, [])

  const handleSelectRestaurant = useCallback((r: Restaurant) => {
    // Add restaurant marker and zoom to it
    const restaurantLoc: Location = {
      name: r.name,
      lng: r.lng,
      lat: r.lat,
      address: r.address,
    }

    setMapMarkers(prev => {
      // Remove any previous restaurant marker (identified by color)
      const filtered = prev.filter(m => m.color !== '#ff9800')
      return [...filtered, { location: restaurantLoc, label: `🍽️ ${r.name}`, color: '#ff9800' }]
    })
  }, [])

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header style={{ padding: '12px 24px', borderBottom: '1px solid #eee', display: 'flex', alignItems: 'center', gap: 16 }}>
        <h1 style={{ margin: 0, fontSize: 20 }}>WhereToEat</h1>
        <nav style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => setActiveTab('meetpoint')} style={{ fontWeight: activeTab === 'meetpoint' ? 'bold' : 'normal' }}>
            聚会汇合
          </button>
          <button onClick={() => setActiveTab('trip')} style={{ fontWeight: activeTab === 'trip' ? 'bold' : 'normal' }}>
            旅行规划
          </button>
        </nav>
      </header>
      <main style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        <div style={{ width: '35%', padding: 16, overflowY: 'auto', borderRight: '1px solid #eee', display: 'flex', flexDirection: 'column', gap: 16 }}>
          {activeTab === 'meetpoint' ? (
            <>
              <ParticipantForm onResult={handleMeetpointResult} />
              {meetpointResult && (
                <MeetPointResultPanel
                  result={meetpointResult}
                  onSelectCandidate={handleSelectCandidate}
                />
              )}
              {selectedCandidate && restaurants.length > 0 && (
                <RestaurantList
                  restaurants={restaurants}
                  onSelectRestaurant={handleSelectRestaurant}
                />
              )}
            </>
          ) : (
            <p>旅行规划（待实现）</p>
          )}
        </div>
        <div style={{ flex: 1 }}>
          <Map markers={mapMarkers} />
        </div>
      </main>
    </div>
  )
}

export default App
