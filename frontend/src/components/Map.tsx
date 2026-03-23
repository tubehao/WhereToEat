import { useEffect, useRef, useState } from 'react'
import { load as loadAMap } from '@amap/amap-jsapi-loader'
import type { Location } from '../types'

interface MapProps {
  markers?: Array<{ location: Location; label?: string; color?: string }>
  polylines?: Array<{ path: [number, number][]; color?: string }>
  center?: [number, number]
  onMapReady?: (map: unknown) => void
}

const AMAP_KEY = import.meta.env.VITE_AMAP_KEY || ''
const AMAP_SECRET = import.meta.env.VITE_AMAP_SECRET || ''

export default function Map({ markers = [], polylines = [], center, onMapReady }: MapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<unknown>(null)
  const markersRef = useRef<unknown[]>([])
  const polylinesRef = useRef<unknown[]>([])
  const [mapError, setMapError] = useState<string | null>(null)

  useEffect(() => {
    if (!AMAP_KEY) {
      setMapError('地图 Key 未配置，请在 frontend/.env 中设置 VITE_AMAP_KEY（需要 Web端(JS API) 类型的 Key）')
      return
    }

    // 高德地图 JS API 2.0 强制要求安全密钥
    if (AMAP_SECRET) {
      (window as any)._AMapSecurityConfig = { securityJsCode: AMAP_SECRET } // eslint-disable-line @typescript-eslint/no-explicit-any
    }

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
      setMapError(null)
      onMapReady?.(map)
    }).catch((err: Error) => {
      console.error('AMap load failed:', err)
      setMapError('地图加载失败：请确认 VITE_AMAP_KEY 是「Web端(JS API)」类型的 Key，而非「Web服务」类型。')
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

  if (mapError) {
    return (
      <div style={{
        width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: '#f5f5f5', color: '#666', flexDirection: 'column', gap: 12, padding: 24,
      }}>
        <div style={{ fontSize: 48 }}>🗺️</div>
        <div style={{ fontSize: 14, textAlign: 'center', maxWidth: 360, lineHeight: 1.6 }}>
          {mapError}
        </div>
        <a
          href="https://console.amap.com/dev/key/app"
          target="_blank"
          rel="noopener noreferrer"
          style={{ fontSize: 13, color: '#1976d2' }}
        >
          前往高德开放平台申请 Key →
        </a>
      </div>
    )
  }

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
}
