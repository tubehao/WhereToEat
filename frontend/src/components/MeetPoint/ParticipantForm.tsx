import { useState, useRef, useCallback } from 'react'
import type {
  Location,
  TransportMode,
  MeetPointRequest,
  MeetPointResult,
  OptimizationStrategy,
} from '../../types/index.ts'
import { solveMeetpoint, searchLocation } from '../../services/api.ts'

interface ParticipantRow {
  name: string
  location: Location | null
  addressInput: string
  transport_mode: TransportMode
}

interface ParticipantFormProps {
  onResult: (result: MeetPointResult) => void
}

const TRANSPORT_MODES: { value: TransportMode; label: string }[] = [
  { value: 'driving', label: '驾车' },
  { value: 'transit', label: '公交' },
  { value: 'walking', label: '步行' },
  { value: 'bicycling', label: '骑行' },
]

function emptyRow(): ParticipantRow {
  return { name: '', location: null, addressInput: '', transport_mode: 'driving' }
}

export default function ParticipantForm({ onResult }: ParticipantFormProps) {
  const [rows, setRows] = useState<ParticipantRow[]>([emptyRow(), emptyRow()])
  const [strategy, setStrategy] = useState<OptimizationStrategy>('min_total')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Per-row typeahead state
  const [suggestions, setSuggestions] = useState<Record<number, Location[]>>({})
  const [activeDropdown, setActiveDropdown] = useState<number | null>(null)
  const debounceTimers = useRef<Record<number, ReturnType<typeof setTimeout>>>({})

  const updateRow = useCallback((index: number, patch: Partial<ParticipantRow>) => {
    setRows(prev => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)))
  }, [])

  const handleAddressChange = useCallback((index: number, value: string) => {
    updateRow(index, { addressInput: value, location: null })

    if (debounceTimers.current[index]) clearTimeout(debounceTimers.current[index])

    if (value.trim().length < 2) {
      setSuggestions(prev => ({ ...prev, [index]: [] }))
      setActiveDropdown(null)
      return
    }

    debounceTimers.current[index] = setTimeout(async () => {
      try {
        const res = await searchLocation(value)
        const locs: Location[] = res.locations ?? []
        setSuggestions(prev => ({ ...prev, [index]: locs }))
        setActiveDropdown(locs.length > 0 ? index : null)
      } catch {
        setSuggestions(prev => ({ ...prev, [index]: [] }))
      }
    }, 300)
  }, [updateRow])

  const selectLocation = useCallback((index: number, loc: Location) => {
    updateRow(index, { location: loc, addressInput: loc.name + (loc.address ? ` (${loc.address})` : '') })
    setSuggestions(prev => ({ ...prev, [index]: [] }))
    setActiveDropdown(null)
  }, [updateRow])

  const addRow = () => setRows(prev => [...prev, emptyRow()])
  const removeRow = (index: number) => {
    if (rows.length <= 2) return
    setRows(prev => prev.filter((_, i) => i !== index))
  }

  const handleSubmit = async () => {
    setError('')
    // Validate
    for (let i = 0; i < rows.length; i++) {
      if (!rows[i].name.trim()) {
        setError(`参与者 ${i + 1} 的姓名不能为空`)
        return
      }
      if (!rows[i].location) {
        setError(`参与者 ${i + 1} 请选择一个有效地点`)
        return
      }
    }

    const request: MeetPointRequest = {
      participants: rows.map(r => ({
        name: r.name,
        location: r.location!,
        transport_mode: r.transport_mode,
      })),
      strategy,
    }

    setLoading(true)
    try {
      const result: MeetPointResult = await solveMeetpoint(request)
      onResult(result)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : '请求失败')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h3 style={{ margin: 0, fontSize: 16 }}>参与者</h3>

      {rows.map((row, index) => (
        <div key={index} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <input
            placeholder="姓名"
            value={row.name}
            onChange={e => updateRow(index, { name: e.target.value })}
            style={{ width: 70, padding: '6px 8px', border: '1px solid #ccc', borderRadius: 4, fontSize: 13 }}
          />
          <div style={{ position: 'relative', flex: 1, minWidth: 140 }}>
            <input
              placeholder="搜索地址..."
              value={row.addressInput}
              onChange={e => handleAddressChange(index, e.target.value)}
              onFocus={() => {
                if ((suggestions[index] ?? []).length > 0) setActiveDropdown(index)
              }}
              onBlur={() => setTimeout(() => setActiveDropdown(null), 200)}
              style={{
                width: '100%',
                padding: '6px 8px',
                border: `1px solid ${row.location ? '#4caf50' : '#ccc'}`,
                borderRadius: 4,
                fontSize: 13,
                boxSizing: 'border-box',
              }}
            />
            {activeDropdown === index && (suggestions[index] ?? []).length > 0 && (
              <div style={{
                position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 100,
                background: '#fff', border: '1px solid #ccc', borderRadius: 4, maxHeight: 200,
                overflowY: 'auto', boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
              }}>
                {suggestions[index].map((loc, li) => (
                  <div
                    key={li}
                    onMouseDown={() => selectLocation(index, loc)}
                    style={{
                      padding: '6px 10px', cursor: 'pointer', fontSize: 13,
                      borderBottom: '1px solid #f0f0f0',
                    }}
                    onMouseEnter={e => (e.currentTarget.style.background = '#f5f5f5')}
                    onMouseLeave={e => (e.currentTarget.style.background = '#fff')}
                  >
                    <div style={{ fontWeight: 500 }}>{loc.name}</div>
                    {loc.address && <div style={{ fontSize: 11, color: '#888' }}>{loc.address}</div>}
                  </div>
                ))}
              </div>
            )}
          </div>
          <select
            value={row.transport_mode}
            onChange={e => updateRow(index, { transport_mode: e.target.value as TransportMode })}
            style={{ padding: '6px 4px', border: '1px solid #ccc', borderRadius: 4, fontSize: 13 }}
          >
            {TRANSPORT_MODES.map(m => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>
          <button
            onClick={() => removeRow(index)}
            disabled={rows.length <= 2}
            style={{
              padding: '6px 10px', border: '1px solid #ccc', borderRadius: 4,
              background: rows.length <= 2 ? '#f5f5f5' : '#fff',
              color: rows.length <= 2 ? '#bbb' : '#e53935',
              cursor: rows.length <= 2 ? 'not-allowed' : 'pointer',
              fontSize: 13,
            }}
          >
            删除
          </button>
        </div>
      ))}

      <button
        onClick={addRow}
        style={{
          padding: '6px 12px', border: '1px dashed #aaa', borderRadius: 4,
          background: '#fafafa', cursor: 'pointer', fontSize: 13,
        }}
      >
        + 添加参与者
      </button>

      <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginTop: 4 }}>
        <span style={{ fontSize: 13, fontWeight: 500 }}>策略:</span>
        <label style={{ fontSize: 13, cursor: 'pointer' }}>
          <input
            type="radio"
            name="strategy"
            checked={strategy === 'min_total'}
            onChange={() => setStrategy('min_total')}
          />
          {' '}最小化总时间
        </label>
        <label style={{ fontSize: 13, cursor: 'pointer' }}>
          <input
            type="radio"
            name="strategy"
            checked={strategy === 'min_max'}
            onChange={() => setStrategy('min_max')}
          />
          {' '}最小化最远者时间
        </label>
      </div>

      {error && <div style={{ color: '#e53935', fontSize: 13 }}>{error}</div>}

      <button
        onClick={handleSubmit}
        disabled={loading}
        style={{
          padding: '10px 16px', border: 'none', borderRadius: 6,
          background: loading ? '#aaa' : '#1976d2', color: '#fff',
          cursor: loading ? 'not-allowed' : 'pointer',
          fontSize: 14, fontWeight: 600,
        }}
      >
        {loading ? '计算中...' : '计算汇合点'}
      </button>
    </div>
  )
}
