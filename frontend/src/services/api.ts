const BASE = '/api'

export async function solveMeetpoint(data: unknown) {
  const resp = await fetch(`${BASE}/meetpoint/solve`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  if (!resp.ok) throw new Error(await resp.text())
  return resp.json()
}

export async function searchRestaurants(params: Record<string, unknown>) {
  const query = new URLSearchParams(
    Object.fromEntries(Object.entries(params).filter(([_, v]) => v != null).map(([k, v]) => [k, String(v)]))
  ).toString()
  const resp = await fetch(`${BASE}/meetpoint/restaurants?${query}`, { method: 'POST' })
  if (!resp.ok) throw new Error(await resp.text())
  return resp.json()
}

export async function solveTrip(data: unknown) {
  const resp = await fetch(`${BASE}/trip/solve`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  if (!resp.ok) throw new Error(await resp.text())
  return resp.json()
}

export async function searchLocation(keyword: string) {
  const resp = await fetch(`${BASE}/location/search?keyword=${encodeURIComponent(keyword)}`)
  if (!resp.ok) throw new Error(await resp.text())
  return resp.json()
}

export function chatStream(
  data: unknown,
  onChunk: (text: string) => void,
  onDone: () => void,
  onError: (err: string) => void,
) {
  fetch(`${BASE}/chat`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  }).then(resp => {
    const reader = resp.body?.getReader()
    const decoder = new TextDecoder()
    function read() {
      reader?.read().then(({ done, value }) => {
        if (done) { onDone(); return }
        const text = decoder.decode(value)
        const lines = text.split('\n').filter(l => l.startsWith('data: '))
        for (const line of lines) {
          const content = line.slice(6)
          if (content === '[DONE]') { onDone(); return }
          if (content.startsWith('[ERROR]')) { onError(content); return }
          onChunk(content)
        }
        read()
      })
    }
    read()
  }).catch(err => onError(err.message))
}
