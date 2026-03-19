import type { TripResult } from '../../types/index.ts'
import ScheduleView from './ScheduleView.tsx'

interface RouteResultProps {
  result: TripResult | null
}

export default function RouteResult({ result }: RouteResultProps) {
  if (!result) return null

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '10px 14px',
          background: '#e8f5e9',
          borderRadius: 8,
          border: '1px solid #c8e6c9',
        }}
      >
        <span style={{ fontSize: 15, fontWeight: 600, color: '#2e7d32' }}>
          总交通耗时: {result.total_travel_minutes}分钟
        </span>
        {!result.is_optimal && (
          <span
            style={{
              fontSize: 11,
              padding: '2px 8px',
              background: '#fff3e0',
              color: '#e65100',
              borderRadius: 10,
              border: '1px solid #ffe0b2',
              fontWeight: 500,
            }}
          >
            近似最优
          </span>
        )}
      </div>

      {/* Schedule */}
      <ScheduleView result={result} />
    </div>
  )
}
