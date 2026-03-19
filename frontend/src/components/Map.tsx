import { useEffect, useRef } from 'react'
import { load as loadAMap } from '@amap/amap-jsapi-loader'
import type { Location } from '../types'

interface MapProps {
  markers?: Array<{ location: Location; label?: string; color?: string }>
  polylines?: Array<{ path: [number, number][]; color?: string }>
  center?: [number, number]
  onMapReady?: (map: unknown) => void
}

const AMAP_KEY = import.meta.env.VITE_AMAP_KEY || ''

export default function Map({ markers = [], polylines = [], center, onMapReady }: MapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<unknown>(null)
  const markersRef = useRef<unknown[]>([])
  const polylinesRef = useRef<unknown[]>([])

  useEffect(() => {
    loadAMap({
      key: AMAP_KEY,
      version: '2.0',
    }).then((AMap: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
      if (!containerRef.current) return
      const map = new AMap.Map(containerRef.current, {
        zoom: 12,
        center: center || [116.397428, 39.90923],
      })
      mapRef.current = map
      onMapReady?.(map)
    })

    return () => { (mapRef.current as any)?.destroy() } // eslint-disable-line @typescript-eslint/no-explicit-any
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const map = mapRef.current as any // eslint-disable-line @typescript-eslint/no-explicit-any
    if (!map) return
    const AMap = (window as any).AMap // eslint-disable-line @typescript-eslint/no-explicit-any
    if (!AMap) return
    markersRef.current.forEach((m: any) => map.remove(m)) // eslint-disable-line @typescript-eslint/no-explicit-any
    markersRef.current = []
    markers.forEach(({ location, label }) => {
      const marker = new AMap.Marker({
        position: [location.lng, location.lat],
        label: label ? { content: label, direction: 'top' } : undefined,
      })
      map.add(marker)
      markersRef.current.push(marker)
    })
    if (markers.length > 1) {
      map.setFitView(markersRef.current)
    }
  }, [markers])

  useEffect(() => {
    const map = mapRef.current as any // eslint-disable-line @typescript-eslint/no-explicit-any
    if (!map) return
    const AMap = (window as any).AMap // eslint-disable-line @typescript-eslint/no-explicit-any
    if (!AMap) return
    polylinesRef.current.forEach((p: any) => map.remove(p)) // eslint-disable-line @typescript-eslint/no-explicit-any
    polylinesRef.current = []
    polylines.forEach(({ path, color }) => {
      const pl = new AMap.Polyline({
        path, strokeColor: color || '#3366FF', strokeWeight: 4,
      })
      map.add(pl)
      polylinesRef.current.push(pl)
    })
  }, [polylines])

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
}
