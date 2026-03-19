import { useState, useMemo } from 'react'
import type { Restaurant } from '../../types/index.ts'

interface RestaurantListProps {
  restaurants: Restaurant[]
  onSelectRestaurant: (r: Restaurant) => void
}

const CUISINE_TAGS = ['全部', '火锅', '川菜', '粤菜', '日料', '西餐', '烧烤'] as const

type SortField = 'distance' | 'rating' | 'cost'

export default function RestaurantList({ restaurants, onSelectRestaurant }: RestaurantListProps) {
  const [cuisineFilter, setCuisineFilter] = useState<string>('全部')
  const [sortBy, setSortBy] = useState<SortField>('distance')

  const filtered = useMemo(() => {
    let list = restaurants
    if (cuisineFilter !== '全部') {
      list = list.filter(r => r.type.includes(cuisineFilter))
    }
    const sorted = [...list]
    sorted.sort((a, b) => {
      if (sortBy === 'distance') return a.distance - b.distance
      if (sortBy === 'rating') return (b.rating ?? 0) - (a.rating ?? 0)
      return (a.cost ?? 9999) - (b.cost ?? 9999)
    })
    return sorted
  }, [restaurants, cuisineFilter, sortBy])

  if (restaurants.length === 0) return null

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <h3 style={{ margin: 0, fontSize: 16 }}>附近餐厅</h3>

      {/* Cuisine filter tags */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {CUISINE_TAGS.map(tag => (
          <button
            key={tag}
            onClick={() => setCuisineFilter(tag)}
            style={{
              padding: '4px 10px', borderRadius: 12, fontSize: 12,
              border: cuisineFilter === tag ? '1px solid #1976d2' : '1px solid #ddd',
              background: cuisineFilter === tag ? '#e3f2fd' : '#fff',
              color: cuisineFilter === tag ? '#1976d2' : '#555',
              cursor: 'pointer', fontWeight: cuisineFilter === tag ? 600 : 400,
            }}
          >
            {tag}
          </button>
        ))}
      </div>

      {/* Sort dropdown */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 13, color: '#666' }}>排序:</span>
        <select
          value={sortBy}
          onChange={e => setSortBy(e.target.value as SortField)}
          style={{ padding: '4px 8px', border: '1px solid #ccc', borderRadius: 4, fontSize: 13 }}
        >
          <option value="distance">距离</option>
          <option value="rating">评分</option>
          <option value="cost">价格</option>
        </select>
        <span style={{ fontSize: 12, color: '#999' }}>{filtered.length} 家餐厅</span>
      </div>

      {/* Restaurant cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {filtered.map((r, i) => (
          <div
            key={i}
            onClick={() => onSelectRestaurant(r)}
            style={{
              padding: '8px 12px', border: '1px solid #eee', borderRadius: 6,
              cursor: 'pointer', background: '#fff', transition: 'box-shadow 0.15s',
            }}
            onMouseEnter={e => (e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.1)')}
            onMouseLeave={e => (e.currentTarget.style.boxShadow = 'none')}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 600, fontSize: 14 }}>{r.name}</span>
              <span style={{ fontSize: 12, color: '#999' }}>{Math.round(r.distance)}m</span>
            </div>
            <div style={{ display: 'flex', gap: 12, marginTop: 4, fontSize: 12, color: '#666' }}>
              <span>{r.type}</span>
              <span>⭐ {r.rating !== null ? r.rating.toFixed(1) : '暂无'}</span>
              <span>{r.cost !== null ? `¥${r.cost}/人` : '暂无'}</span>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <div style={{ fontSize: 13, color: '#999', textAlign: 'center', padding: 12 }}>
            没有找到匹配的餐厅
          </div>
        )}
      </div>
    </div>
  )
}
