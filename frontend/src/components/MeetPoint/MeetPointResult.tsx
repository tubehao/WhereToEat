import { useState } from 'react'
import type { MeetPointResult as MeetPointResultType, CandidatePoint } from '../../types/index.ts'

interface MeetPointResultProps {
  result: MeetPointResultType | null
  onSelectCandidate: (candidate: CandidatePoint) => void
}

export default function MeetPointResult({ result, onSelectCandidate }: MeetPointResultProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)

  if (!result) return null

  const handleClick = (candidate: CandidatePoint, index: number) => {
    setSelectedIndex(index)
    onSelectCandidate(candidate)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <h3 style={{ margin: 0, fontSize: 16 }}>汇合点候选</h3>
      {result.candidates.map((candidate, index) => (
        <div
          key={index}
          onClick={() => handleClick(candidate, index)}
          style={{
            padding: '10px 12px',
            border: selectedIndex === index ? '2px solid #1976d2' : '1px solid #ddd',
            borderRadius: 8,
            cursor: 'pointer',
            background: selectedIndex === index ? '#e3f2fd' : '#fff',
            transition: 'all 0.15s',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <span style={{
              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              width: 24, height: 24, borderRadius: '50%',
              background: '#1976d2', color: '#fff', fontSize: 12, fontWeight: 700,
            }}>
              #{index + 1}
            </span>
            <span style={{ fontWeight: 600, fontSize: 14 }}>{candidate.location.name}</span>
          </div>
          {candidate.location.address && (
            <div style={{ fontSize: 12, color: '#888', marginBottom: 4, paddingLeft: 32 }}>
              {candidate.location.address}
            </div>
          )}
          <div style={{ display: 'flex', gap: 12, paddingLeft: 32, fontSize: 13, flexWrap: 'wrap' }}>
            <span>总时间: <b>{Math.round(candidate.total_minutes)}</b>分钟</span>
            <span>最远: <b>{Math.round(candidate.max_minutes)}</b>分钟</span>
            <span style={{ color: '#666' }}>评分: {candidate.score.toFixed(1)}</span>
          </div>
          {/* 每位参与者的通勤时间 */}
          <div style={{ paddingLeft: 32, marginTop: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
            {candidate.routes.map((route, ri) => (
              <div key={ri} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#555' }}>
                <span style={{
                  display: 'inline-block', width: 6, height: 6, borderRadius: '50%',
                  background: '#4caf50', flexShrink: 0,
                }} />
                <span style={{ fontWeight: 500 }}>{route.origin.name}</span>
                <span style={{ color: '#999' }}>→</span>
                <span>
                  <b style={{ color: route.duration_minutes === candidate.max_minutes ? '#e53935' : '#1976d2' }}>
                    {Math.round(route.duration_minutes)}
                  </b>分钟
                </span>
                <span style={{ color: '#bbb', fontSize: 11 }}>
                  ({route.distance_km.toFixed(1)}km · {route.mode === 'driving' ? '驾车' : route.mode === 'transit' ? '公交' : route.mode === 'walking' ? '步行' : route.mode === 'bicycling' ? '骑行' : route.mode})
                </span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
