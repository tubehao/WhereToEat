import { useState, useRef, useCallback } from 'react'
import type {
  Location,
  TransportMode,
  TripRequest,
  TripResult,
} from '../../types/index.ts'
import { solveTrip, searchLocation } from '../../services/api.ts'

interface DestinationRow {
  location: Location | null
  addressInput: string
  startHour: number
  endHour: number
  stayHours: number
  transport: TransportMode
  fixedDay: string // empty string = auto
}

interface DestinationFormProps {
  onResult: (result: TripResult) => void
}

const TRANSPORT_MODES: { value: TransportMode; label: string }[] = [
  { value: 'driving', label: '驾车' },
  { value: 'train', label: '火车' },
  { value: 'flight', label: '飞机' },
]

function emptyDestRow(): DestinationRow {
  return {
    location: null,
    addressInput: '',
    startHour: 9,
    endHour: 17,
    stayHours: 2,
    transport: 'driving',
    fixedDay: '',
  }
}

export default function DestinationForm({ onResult }: DestinationFormProps) {
  // Origin
  const [originLocation, setOriginLocation] = useState<Location | null>(null)
  const [originInput, setOriginInput] = useState('')
  const [originSuggestions, setOriginSuggestions] = useState<Location[]>([])
  const [showOriginDropdown, setShowOriginDropdown] = useState(false)
  const originTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Trip settings
  const [totalDays, setTotalDays] = useState(3)
  const [returnToOrigin, setReturnToOrigin] = useState(true)

  // Destinations
  const [rows, setRows] = useState<DestinationRow[]>([emptyDestRow()])

  // Per-row typeahead
  const [suggestions, setSuggestions] = useState<Record<number, Location[]>>({})
  const [activeDropdown, setActiveDropdown] = useState<number | null>(null)
  const debounceTimers = useRef<Record<number, ReturnType<typeof setTimeout>>>({})

  // UI state
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // --- Origin typeahead ---
  const handleOriginChange = useCallback((value: string) => {
    setOriginInput(value)
    setOriginLocation(null)

    if (originTimer.current) clearTimeout(originTimer.current)

    if (value.trim().length < 2) {
      setOriginSuggestions([])
      setShowOriginDropdown(false)
      return
    }

    originTimer.current = setTimeout(async () => {
      try {
        const res = await searchLocation(value)
        const locs: Location[] = res.locations ?? []
        setOriginSuggestions(locs)
        setShowOriginDropdown(locs.length > 0)
      } catch {
        setOriginSuggestions([])
      }
    }, 300)
  }, [])

  const selectOrigin = useCallback((loc: Location) => {
    setOriginLocation(loc)
    setOriginInput(loc.name + (loc.address ? ` (${loc.address})` : ''))
    setOriginSuggestions([])
    setShowOriginDropdown(false)
  }, [])

  // --- Destination rows ---
  const updateRow = useCallback((index: number, patch: Partial<DestinationRow>) => {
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

  const addRow = () => setRows(prev => [...prev, emptyDestRow()])
  const removeRow = (index: number) => {
    if (rows.length <= 1) return
    setRows(prev => prev.filter((_, i) => i !== index))
  }

  // --- Submit ---
  const handleSubmit = async () => {
    setError('')

    if (!originLocation) {
      setError('请选择出发地')
      return
    }

    for (let i = 0; i < rows.length; i++) {
      if (!rows[i].location) {
        setError(`目的地 ${i + 1} 请选择一个有效地点`)
        return
      }
    }

    const request: TripRequest = {
      origin: originLocation,
      destinations: rows.map(r => ({
        location: r.location!,
        time_window: { start_hour: r.startHour, end_hour: r.endHour },
        stay_hours: r.stayHours,
        preferred_transport: r.transport,
        fixed_day: r.fixedDay ? parseInt(r.fixedDay, 10) : null,
      })),
      total_days: totalDays,
      day_start_hour: 8,
      day_end_hour: 21,
      return_to_origin: returnToOrigin,
    }

    setLoading(true)
    try {
      const result: TripResult = await solveTrip(request)
      onResult(result)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : '请求失败')
    } finally {
      setLoading(false)
    }
  }

  // --- Render helpers ---
  const inputStyle = {
    padding: '6px 8px',
    border: '1px solid #ccc',
    borderRadius: 4,
    fontSize: 13,
    boxSizing: 'border-box' as const,
  }

  const smallInputStyle = {
    ...inputStyle,
    width: 60,
  }

  const dropdownStyle = {
    position: 'absolute' as const,
    top: '100%',
    left: 0,
    right: 0,
    zIndex: 100,
    background: '#fff',
    border: '1px solid #ccc',
    borderRadius: 4,
    maxHeight: 200,
    overflowY: 'auto' as const,
    boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
  }

  const dropdownItemStyle = {
    padding: '6px 10px',
    cursor: 'pointer',
    fontSize: 13,
    borderBottom: '1px solid #f0f0f0',
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h3 style={{ margin: 0, fontSize: 16 }}>旅行规划</h3>

      {/* Origin */}
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <span style={{ fontSize: 13, fontWeight: 500, whiteSpace: 'nowrap' }}>出发地:</span>
        <div style={{ position: 'relative', flex: 1 }}>
          <input
            placeholder="搜索出发地..."
            value={originInput}
            onChange={e => handleOriginChange(e.target.value)}
            onFocus={() => { if (originSuggestions.length > 0) setShowOriginDropdown(true) }}
            onBlur={() => setTimeout(() => setShowOriginDropdown(false), 200)}
            style={{
              ...inputStyle,
              width: '100%',
              border: `1px solid ${originLocation ? '#4caf50' : '#ccc'}`,
            }}
          />
          {showOriginDropdown && originSuggestions.length > 0 && (
            <div style={dropdownStyle}>
              {originSuggestions.map((loc, i) => (
                <div
                  key={i}
                  onMouseDown={() => selectOrigin(loc)}
                  style={dropdownItemStyle}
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
      </div>

      {/* Trip settings */}
      <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
        <label style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 4 }}>
          <span style={{ fontWeight: 500 }}>总天数:</span>
          <input
            type="number"
            min={1}
            max={30}
            value={totalDays}
            onChange={e => setTotalDays(Math.max(1, Math.min(30, parseInt(e.target.value) || 1)))}
            style={{ ...smallInputStyle, width: 50 }}
          />
        </label>
        <label style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={returnToOrigin}
            onChange={e => setReturnToOrigin(e.target.checked)}
          />
          <span>返回出发地</span>
        </label>
      </div>

      {/* Destination header */}
      <div style={{ fontSize: 13, fontWeight: 500, marginTop: 4 }}>目的地列表</div>

      {/* Destination rows */}
      {rows.map((row, index) => (
        <div
          key={index}
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            padding: 10,
            border: '1px solid #e0e0e0',
            borderRadius: 6,
            background: '#fafafa',
          }}
        >
          {/* Row header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: '#555' }}>
              目的地 {index + 1}
            </span>
            <button
              onClick={() => removeRow(index)}
              disabled={rows.length <= 1}
              style={{
                padding: '2px 8px',
                border: '1px solid #ccc',
                borderRadius: 4,
                background: rows.length <= 1 ? '#f5f5f5' : '#fff',
                color: rows.length <= 1 ? '#bbb' : '#e53935',
                cursor: rows.length <= 1 ? 'not-allowed' : 'pointer',
                fontSize: 12,
              }}
            >
              删除
            </button>
          </div>

          {/* Address search */}
          <div style={{ position: 'relative' }}>
            <input
              placeholder="搜索地址..."
              value={row.addressInput}
              onChange={e => handleAddressChange(index, e.target.value)}
              onFocus={() => {
                if ((suggestions[index] ?? []).length > 0) setActiveDropdown(index)
              }}
              onBlur={() => setTimeout(() => setActiveDropdown(null), 200)}
              style={{
                ...inputStyle,
                width: '100%',
                border: `1px solid ${row.location ? '#4caf50' : '#ccc'}`,
              }}
            />
            {activeDropdown === index && (suggestions[index] ?? []).length > 0 && (
              <div style={dropdownStyle}>
                {suggestions[index].map((loc, li) => (
                  <div
                    key={li}
                    onMouseDown={() => selectLocation(index, loc)}
                    style={dropdownItemStyle}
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

          {/* Settings row */}
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <label style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 2 }}>
              时段:
              <input
                type="number"
                min={0}
                max={23}
                value={row.startHour}
                onChange={e => updateRow(index, { startHour: Math.max(0, Math.min(23, parseInt(e.target.value) || 0)) })}
                style={{ ...smallInputStyle, width: 42 }}
              />
              -
              <input
                type="number"
                min={0}
                max={23}
                value={row.endHour}
                onChange={e => updateRow(index, { endHour: Math.max(0, Math.min(23, parseInt(e.target.value) || 0)) })}
                style={{ ...smallInputStyle, width: 42 }}
              />
              时
            </label>

            <label style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 2 }}>
              停留:
              <input
                type="number"
                min={0.5}
                step={0.5}
                value={row.stayHours}
                onChange={e => updateRow(index, { stayHours: Math.max(0.5, parseFloat(e.target.value) || 0.5) })}
                style={{ ...smallInputStyle, width: 50 }}
              />
              小时
            </label>

            <select
              value={row.transport}
              onChange={e => updateRow(index, { transport: e.target.value as TransportMode })}
              style={{ ...inputStyle, padding: '4px 4px', fontSize: 12 }}
            >
              {TRANSPORT_MODES.map(m => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>

            <label style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 2 }}>
              固定第
              <input
                type="number"
                min={1}
                max={totalDays}
                value={row.fixedDay}
                onChange={e => updateRow(index, { fixedDay: e.target.value })}
                placeholder="自动"
                style={{ ...smallInputStyle, width: 45 }}
              />
              天
            </label>
          </div>
        </div>
      ))}

      {/* Add destination */}
      <button
        onClick={addRow}
        style={{
          padding: '6px 12px',
          border: '1px dashed #aaa',
          borderRadius: 4,
          background: '#fafafa',
          cursor: 'pointer',
          fontSize: 13,
        }}
      >
        + 添加目的地
      </button>

      {/* Error */}
      {error && <div style={{ color: '#e53935', fontSize: 13 }}>{error}</div>}

      {/* Submit */}
      <button
        onClick={handleSubmit}
        disabled={loading}
        style={{
          padding: '10px 16px',
          border: 'none',
          borderRadius: 6,
          background: loading ? '#aaa' : '#1976d2',
          color: '#fff',
          cursor: loading ? 'not-allowed' : 'pointer',
          fontSize: 14,
          fontWeight: 600,
        }}
      >
        {loading ? '规划中...' : '规划路线'}
      </button>
    </div>
  )
}
