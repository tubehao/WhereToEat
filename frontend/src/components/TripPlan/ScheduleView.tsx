import { useState } from 'react'
import type { TripResult, ScheduleItem } from '../../types/index.ts'

interface ScheduleViewProps {
  result: TripResult
}

/** Format a float hour to HH:MM string, e.g. 9.5 -> "09:30" */
function formatHour(hour: number): string {
  const h = Math.floor(hour)
  const m = Math.round((hour - h) * 60)
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

function transportLabel(mode: string): string {
  switch (mode) {
    case 'driving': return '🚗 驾车'
    case 'train': return '🚄 火车'
    case 'flight': return '✈️ 飞机'
    case 'transit': return '🚌 公交'
    case 'walking': return '🚶 步行'
    case 'bicycling': return '🚲 骑行'
    default: return mode
  }
}

export default function ScheduleView({ result }: ScheduleViewProps) {
  const [activeDay, setActiveDay] = useState(0)

  if (result.days.length === 0) {
    return <div style={{ fontSize: 13, color: '#888' }}>暂无行程安排</div>
  }

  const currentDay = result.days[activeDay] ?? result.days[0]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Day tabs */}
      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
        {result.days.map((day, i) => (
          <button
            key={day.day}
            onClick={() => setActiveDay(i)}
            style={{
              padding: '6px 14px',
              border: activeDay === i ? '2px solid #1976d2' : '1px solid #ccc',
              borderRadius: 20,
              background: activeDay === i ? '#e3f2fd' : '#fff',
              color: activeDay === i ? '#1976d2' : '#333',
              cursor: 'pointer',
              fontSize: 13,
              fontWeight: activeDay === i ? 600 : 400,
            }}
          >
            第{day.day}天
          </button>
        ))}
      </div>

      {/* Timeline items */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
        {currentDay.items.map((item: ScheduleItem, idx: number) => (
          <div key={idx}>
            {/* Transport segment between items */}
            {item.route_from_prev && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '6px 0 6px 20px',
                  color: '#888',
                  fontSize: 12,
                }}
              >
                <div
                  style={{
                    width: 2,
                    height: 24,
                    background: '#ddd',
                    marginRight: 8,
                  }}
                />
                <span>{transportLabel(item.route_from_prev.mode)}</span>
                <span>{Math.round(item.route_from_prev.duration_minutes)}分钟</span>
                {item.route_from_prev.distance_km > 0 && (
                  <span style={{ color: '#aaa' }}>({item.route_from_prev.distance_km.toFixed(1)}km)</span>
                )}
              </div>
            )}

            {/* Destination item */}
            <div
              style={{
                display: 'flex',
                gap: 10,
                padding: '10px 12px',
                background: '#f8f9fa',
                borderRadius: 8,
                border: '1px solid #e8e8e8',
                alignItems: 'center',
              }}
            >
              {/* Time column */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  minWidth: 52,
                }}
              >
                <span style={{ fontSize: 14, fontWeight: 600, color: '#1976d2' }}>
                  {formatHour(item.arrive_hour)}
                </span>
                <span style={{ fontSize: 10, color: '#999' }}>到达</span>
                <span style={{ fontSize: 12, fontWeight: 500, color: '#555', marginTop: 2 }}>
                  {formatHour(item.depart_hour)}
                </span>
                <span style={{ fontSize: 10, color: '#999' }}>出发</span>
              </div>

              {/* Divider */}
              <div style={{ width: 1, height: 44, background: '#ddd' }} />

              {/* Destination info */}
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, fontWeight: 600 }}>
                  {item.destination.location.name}
                </div>
                {item.destination.location.address && (
                  <div style={{ fontSize: 11, color: '#888', marginTop: 2 }}>
                    {item.destination.location.address}
                  </div>
                )}
                <div style={{ fontSize: 11, color: '#666', marginTop: 3 }}>
                  停留 {item.destination.stay_hours} 小时
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Day total */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          fontSize: 13,
          color: '#555',
          paddingTop: 4,
          borderTop: '1px solid #eee',
        }}
      >
        当日交通耗时: <strong style={{ marginLeft: 4 }}>{currentDay.total_travel_minutes}分钟</strong>
      </div>
    </div>
  )
}
