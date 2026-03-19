# WhereToEat Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a web-based route planning tool with two features (meetpoint finder + trip planner), dual algorithm/AI engine, and conversational AI refinement.

**Architecture:** FastAPI backend with algorithm solvers (scipy/ortools) and configurable LLM agent; React+TypeScript frontend with AMap integration. SSE for streaming AI chat.

**Tech Stack:** Python 3.11+, FastAPI, React 18, TypeScript, Vite, AMap JS API, scipy, ortools, httpx

**Spec:** `docs/superpowers/specs/2026-03-19-route-planner-design.md`

---

## File Map

### Backend (`backend/`)

| File | Responsibility |
|------|---------------|
| `main.py` | FastAPI app entry, CORS, router registration |
| `config.py` | Env-based config (API keys, LLM provider, timeouts) |
| `models/common.py` | Shared models: Location, RouteSegment, TransportMode |
| `models/meetpoint.py` | MeetPointRequest, MeetPointResult, Participant |
| `models/trip.py` | TripRequest, TripResult, Destination, DaySchedule |
| `models/chat.py` | ChatMessage, ChatRequest, SessionState |
| `services/amap.py` | AMap API wrapper: geocode, route, POI search |
| `services/meetpoint_solver.py` | Meetpoint algorithm: candidate gen, scoring, ranking |
| `services/trip_solver.py` | Trip optimizer: time matrix, VRPTW solver |
| `services/restaurant.py` | Restaurant search with filtering |
| `llm/base.py` | Abstract LLMProvider interface |
| `llm/claude.py` | Claude adapter |
| `llm/openai_provider.py` | OpenAI adapter |
| `llm/qwen.py` | Qwen adapter |
| `agent/tools.py` | Agent tool definitions |
| `agent/prompts.py` | System prompt templates |
| `agent/planner_agent.py` | Agent orchestration, tool dispatch, session mgmt |
| `routers/meetpoint.py` | POST /api/meetpoint/solve, /api/meetpoint/restaurants |
| `routers/trip.py` | POST /api/trip/solve |
| `routers/chat.py` | POST /api/chat (SSE), GET /api/location/search |

### Frontend (`frontend/src/`)

| File | Responsibility |
|------|---------------|
| `App.tsx` | Root layout, tab switching between two features |
| `types/index.ts` | All TypeScript interfaces mirroring backend models |
| `services/api.ts` | API client: fetch wrappers, SSE handler |
| `components/Map.tsx` | AMap integration: markers, polylines, fit bounds |
| `components/MeetPoint/ParticipantForm.tsx` | Add/remove participants, address autocomplete |
| `components/MeetPoint/MeetPointResult.tsx` | Display top meetpoints with algorithm/AI tabs |
| `components/MeetPoint/RestaurantList.tsx` | Restaurant cards with filtering |
| `components/TripPlan/DestinationForm.tsx` | Add destinations with time windows |
| `components/TripPlan/ScheduleView.tsx` | Day-by-day schedule timeline |
| `components/TripPlan/RouteResult.tsx` | Route overview with algorithm/AI tabs |
| `components/ChatPanel.tsx` | Collapsible AI chat with SSE streaming |

### Tests (`backend/tests/`)

| File | Tests |
|------|-------|
| `test_models.py` | Pydantic model validation |
| `test_amap.py` | AMap service with mocked HTTP |
| `test_meetpoint_solver.py` | Meetpoint algorithm correctness |
| `test_trip_solver.py` | Trip optimizer correctness |
| `test_restaurant.py` | Restaurant filtering logic |
| `test_llm_base.py` | LLM provider interface contract |
| `test_agent_tools.py` | Agent tool definitions and dispatch |
| `test_routers.py` | API endpoint integration tests |

---

## Task 1: Project Scaffolding & Config

**Files:**
- Create: `backend/main.py`
- Create: `backend/config.py`
- Create: `backend/requirements.txt`
- Create: `backend/models/__init__.py`
- Create: `backend/models/common.py`
- Create: `backend/services/__init__.py`
- Create: `backend/routers/__init__.py`
- Create: `backend/llm/__init__.py`
- Create: `backend/agent/__init__.py`
- Create: `backend/tests/__init__.py`
- Create: `frontend/package.json`
- Create: `frontend/vite.config.ts`
- Create: `frontend/tsconfig.json`
- Create: `frontend/index.html`
- Create: `frontend/src/App.tsx`
- Create: `frontend/src/main.tsx`
- Create: `frontend/src/types/index.ts`
- Create: `.env.example`

- [ ] **Step 1: Create backend skeleton**

Create `backend/requirements.txt`:
```
fastapi==0.115.0
uvicorn[standard]==0.30.0
httpx==0.27.0
pydantic==2.9.0
pydantic-settings==2.5.0
python-dotenv==1.0.1
scipy==1.14.0
ortools==9.10.4067
anthropic==0.34.0
openai==1.45.0
dashscope==1.20.0
pytest==8.3.0
pytest-asyncio==0.24.0
pytest-httpx==0.32.0
```

Create `backend/config.py`:
```python
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    amap_api_key: str = ""
    llm_provider: str = "claude"  # claude | openai | qwen
    claude_api_key: str = ""
    openai_api_key: str = ""
    qwen_api_key: str = ""
    llm_timeout: int = 30
    solver_timeout: int = 10
    session_ttl_minutes: int = 30

    class Config:
        env_file = ".env"


settings = Settings()
```

Create `backend/main.py`:
```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="WhereToEat API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
async def health():
    return {"status": "ok"}
```

Create `backend/models/__init__.py`, `backend/services/__init__.py`, `backend/routers/__init__.py`, `backend/llm/__init__.py`, `backend/agent/__init__.py`, `backend/tests/__init__.py` as empty files.

Create `.env.example`:
```
AMAP_API_KEY=your_amap_key_here
LLM_PROVIDER=claude
CLAUDE_API_KEY=your_claude_key_here
OPENAI_API_KEY=your_openai_key_here
QWEN_API_KEY=your_qwen_key_here
```

- [ ] **Step 2: Create shared data models**

Create `backend/models/common.py`:
```python
from enum import Enum
from pydantic import BaseModel


class TransportMode(str, Enum):
    DRIVING = "driving"
    TRANSIT = "transit"
    WALKING = "walking"
    BICYCLING = "bicycling"
    TRAIN = "train"
    FLIGHT = "flight"


class Location(BaseModel):
    name: str
    lng: float
    lat: float
    address: str = ""


class RouteSegment(BaseModel):
    origin: Location
    destination: Location
    mode: TransportMode
    duration_minutes: float
    distance_km: float
    is_estimated: bool = False
```

- [ ] **Step 3: Verify backend starts**

Run: `cd /Users/hguan/WhereToEat/backend && pip install -r requirements.txt && python -c "from main import app; print('OK')"`
Expected: `OK`

- [ ] **Step 4: Create frontend skeleton**

Initialize with Vite:
```bash
npm create vite@latest frontend -- --template react-ts
cd frontend && npm install
```

Update `frontend/vite.config.ts`:
```typescript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
})
```

Create `frontend/src/types/index.ts`:
```typescript
export type TransportMode = 'driving' | 'transit' | 'walking' | 'bicycling' | 'train' | 'flight'

export interface Location {
  name: string
  lng: number
  lat: number
  address?: string
}

export interface RouteSegment {
  origin: Location
  destination: Location
  mode: TransportMode
  duration_minutes: number
  distance_km: number
  is_estimated: boolean
}
```

Create minimal `frontend/src/App.tsx`:
```tsx
import { useState } from 'react'

type Tab = 'meetpoint' | 'trip'

function App() {
  const [activeTab, setActiveTab] = useState<Tab>('meetpoint')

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
      <main style={{ flex: 1, display: 'flex' }}>
        <div style={{ width: '35%', padding: 16, overflowY: 'auto', borderRight: '1px solid #eee' }}>
          {activeTab === 'meetpoint' ? <p>聚会汇合点（待实现）</p> : <p>旅行规划（待实现）</p>}
        </div>
        <div style={{ flex: 1, background: '#f0f0f0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <p>地图区域（待接入高德）</p>
        </div>
      </main>
    </div>
  )
}

export default App
```

- [ ] **Step 5: Verify frontend starts**

Run: `cd /Users/hguan/WhereToEat/frontend && npm run dev -- --port 5173 &` then `curl -s http://localhost:5173 | head -5`
Expected: HTML response

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "feat: project scaffolding with FastAPI backend and React frontend"
```

---

## Task 2: AMap Service Layer

**Files:**
- Create: `backend/services/amap.py`
- Create: `backend/tests/test_amap.py`

- [ ] **Step 1: Write failing tests for AMap service**

Create `backend/tests/test_amap.py`:
```python
import pytest
from unittest.mock import AsyncMock, patch
from services.amap import AMapService
from models.common import Location, TransportMode


@pytest.fixture
def amap():
    return AMapService(api_key="test_key")


@pytest.mark.asyncio
async def test_geocode_returns_location(amap):
    mock_response = {
        "status": "1",
        "geocodes": [{"formatted_address": "北京市朝阳区", "location": "116.481028,39.989643"}],
    }
    with patch.object(amap, "_request", new_callable=AsyncMock, return_value=mock_response):
        result = await amap.geocode("朝阳区")
        assert result.lng == pytest.approx(116.481028)
        assert result.lat == pytest.approx(39.989643)
        assert result.address == "北京市朝阳区"


@pytest.mark.asyncio
async def test_route_driving_returns_duration(amap):
    mock_response = {
        "status": "1",
        "route": {"paths": [{"distance": "10000", "duration": "1200"}]},
    }
    origin = Location(name="A", lng=116.48, lat=39.99)
    dest = Location(name="B", lng=116.32, lat=39.98)
    with patch.object(amap, "_request", new_callable=AsyncMock, return_value=mock_response):
        segment = await amap.calc_route(origin, dest, TransportMode.DRIVING)
        assert segment.duration_minutes == pytest.approx(20.0)
        assert segment.distance_km == pytest.approx(10.0)
        assert segment.is_estimated is False


@pytest.mark.asyncio
async def test_route_train_returns_estimated(amap):
    origin = Location(name="北京", lng=116.40, lat=39.90)
    dest = Location(name="上海", lng=121.47, lat=31.23)
    segment = await amap.calc_route(origin, dest, TransportMode.TRAIN)
    assert segment.is_estimated is True
    assert segment.duration_minutes > 0


@pytest.mark.asyncio
async def test_search_poi_returns_list(amap):
    mock_response = {
        "status": "1",
        "pois": [
            {
                "name": "海底捞",
                "location": "116.48,39.99",
                "address": "朝阳区XX路",
                "type": "餐饮服务;火锅",
                "biz_ext": {"rating": "4.5", "cost": "120"},
            }
        ],
    }
    with patch.object(amap, "_request", new_callable=AsyncMock, return_value=mock_response):
        results = await amap.search_poi("火锅", 116.48, 39.99, radius=1000)
        assert len(results) == 1
        assert results[0]["name"] == "海底捞"
        assert results[0]["rating"] == 4.5


@pytest.mark.asyncio
async def test_haversine_distance():
    from services.amap import haversine_km
    # Beijing to Shanghai ~1068 km
    d = haversine_km(116.40, 39.90, 121.47, 31.23)
    assert 1050 < d < 1100
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd /Users/hguan/WhereToEat/backend && python -m pytest tests/test_amap.py -v`
Expected: FAIL (module not found)

- [ ] **Step 3: Implement AMap service**

Create `backend/services/amap.py`:
```python
import math
from typing import Any

import httpx

from models.common import Location, RouteSegment, TransportMode


AMAP_BASE = "https://restapi.amap.com/v3"

# Estimated speeds for modes without real API data
ESTIMATED_SPEEDS = {
    TransportMode.TRAIN: 250,    # km/h
    TransportMode.FLIGHT: 600,   # km/h
}
ESTIMATED_OVERHEAD_HOURS = {
    TransportMode.TRAIN: 1.0,    # 候车
    TransportMode.FLIGHT: 2.0,   # 机场时间
}

TRANSPORT_SPEED_KMH = {
    TransportMode.DRIVING: 40,
    TransportMode.TRANSIT: 25,
    TransportMode.WALKING: 5,
    TransportMode.BICYCLING: 15,
    TransportMode.TRAIN: 250,
    TransportMode.FLIGHT: 600,
}


def haversine_km(lng1: float, lat1: float, lng2: float, lat2: float) -> float:
    R = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlng = math.radians(lng2 - lng1)
    a = math.sin(dlat / 2) ** 2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlng / 2) ** 2
    return R * 2 * math.asin(math.sqrt(a))


class AMapService:
    def __init__(self, api_key: str):
        self.api_key = api_key
        self.client = httpx.AsyncClient(timeout=10.0)

    async def _request(self, url: str, params: dict) -> dict[str, Any]:
        params["key"] = self.api_key
        resp = await self.client.get(url, params=params)
        resp.raise_for_status()
        data = resp.json()
        if data.get("status") != "1":
            raise ValueError(f"AMap API error: {data.get('info', 'unknown')}")
        return data

    async def geocode(self, address: str) -> Location:
        data = await self._request(f"{AMAP_BASE}/geocode/geo", {"address": address})
        geo = data["geocodes"][0]
        lng, lat = geo["location"].split(",")
        return Location(name=address, lng=float(lng), lat=float(lat), address=geo["formatted_address"])

    async def calc_route(self, origin: Location, dest: Location, mode: TransportMode) -> RouteSegment:
        if mode in (TransportMode.TRAIN, TransportMode.FLIGHT):
            return self._estimate_route(origin, dest, mode)

        url_map = {
            TransportMode.DRIVING: f"{AMAP_BASE}/direction/driving",
            TransportMode.TRANSIT: f"{AMAP_BASE}/direction/transit/integrated",
            TransportMode.WALKING: f"{AMAP_BASE}/direction/walking",
            TransportMode.BICYCLING: "https://restapi.amap.com/v4/direction/bicycling",
        }
        params = {
            "origin": f"{origin.lng},{origin.lat}",
            "destination": f"{dest.lng},{dest.lat}",
        }
        if mode == TransportMode.TRANSIT:
            params["city"] = "北京"

        data = await self._request(url_map[mode], params)

        if mode == TransportMode.TRANSIT:
            transit = data["route"]["transits"][0]
            duration_s = float(transit["duration"])
            distance_m = float(transit["distance"])
        else:
            path = data["route"]["paths"][0]
            duration_s = float(path["duration"])
            distance_m = float(path["distance"])

        return RouteSegment(
            origin=origin,
            destination=dest,
            mode=mode,
            duration_minutes=duration_s / 60,
            distance_km=distance_m / 1000,
            is_estimated=False,
        )

    def _estimate_route(self, origin: Location, dest: Location, mode: TransportMode) -> RouteSegment:
        dist = haversine_km(origin.lng, origin.lat, dest.lng, dest.lat)
        speed = ESTIMATED_SPEEDS[mode]
        overhead = ESTIMATED_OVERHEAD_HOURS[mode]
        duration_h = dist / speed + overhead
        return RouteSegment(
            origin=origin,
            destination=dest,
            mode=mode,
            duration_minutes=duration_h * 60,
            distance_km=dist,
            is_estimated=True,
        )

    async def search_poi(self, keyword: str, lng: float, lat: float, radius: int = 1000) -> list[dict]:
        data = await self._request(f"{AMAP_BASE}/place/around", {
            "keywords": keyword,
            "location": f"{lng},{lat}",
            "radius": str(radius),
            "types": "050000",  # 餐饮服务
            "sortrule": "distance",
        })
        results = []
        for poi in data.get("pois", []):
            plng, plat = poi["location"].split(",")
            biz = poi.get("biz_ext", {})
            results.append({
                "name": poi["name"],
                "lng": float(plng),
                "lat": float(plat),
                "address": poi.get("address", ""),
                "type": poi.get("type", ""),
                "rating": float(biz["rating"]) if biz.get("rating") else None,
                "cost": float(biz["cost"]) if biz.get("cost") else None,
                "distance": haversine_km(lng, lat, float(plng), float(plat)),
            })
        return results

    async def search_location(self, keyword: str) -> list[Location]:
        data = await self._request(f"{AMAP_BASE}/assistant/inputtips", {
            "keywords": keyword,
        })
        locations = []
        for tip in data.get("tips", []):
            loc_str = tip.get("location", "")
            if not loc_str or "," not in loc_str:
                continue
            lng, lat = loc_str.split(",")
            locations.append(Location(
                name=tip.get("name", keyword),
                lng=float(lng),
                lat=float(lat),
                address=tip.get("address", ""),
            ))
        return locations
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd /Users/hguan/WhereToEat/backend && python -m pytest tests/test_amap.py -v`
Expected: All 5 tests PASS

- [ ] **Step 5: Commit**

```bash
git add backend/services/amap.py backend/tests/test_amap.py
git commit -m "feat: AMap service layer with geocode, routing, and POI search"
```

---

## Task 3: Meetpoint Data Models & Solver

**Files:**
- Create: `backend/models/meetpoint.py`
- Create: `backend/services/meetpoint_solver.py`
- Create: `backend/tests/test_meetpoint_solver.py`

- [ ] **Step 1: Create meetpoint data models**

Create `backend/models/meetpoint.py`:
```python
from pydantic import BaseModel
from models.common import Location, TransportMode, RouteSegment


class Participant(BaseModel):
    name: str
    location: Location
    transport_mode: TransportMode


class OptimizationStrategy(str, Enum):
    MIN_TOTAL = "min_total"
    MIN_MAX = "min_max"


class MeetPointRequest(BaseModel):
    participants: list[Participant]
    strategy: OptimizationStrategy = OptimizationStrategy.MIN_TOTAL


class CandidatePoint(BaseModel):
    location: Location
    routes: list[RouteSegment]
    total_minutes: float
    max_minutes: float
    score: float


class MeetPointResult(BaseModel):
    candidates: list[CandidatePoint]
    strategy: OptimizationStrategy
```

Note: add `from enum import Enum` at top.

- [ ] **Step 2: Write failing tests for meetpoint solver**

Create `backend/tests/test_meetpoint_solver.py`:
```python
import pytest
from unittest.mock import AsyncMock, patch
from models.common import Location, TransportMode
from models.meetpoint import Participant, MeetPointRequest, OptimizationStrategy
from services.meetpoint_solver import MeetPointSolver, weighted_center


def test_weighted_center_basic():
    participants = [
        Participant(name="A", location=Location(name="A", lng=116.0, lat=39.0), transport_mode=TransportMode.DRIVING),
        Participant(name="B", location=Location(name="B", lng=117.0, lat=40.0), transport_mode=TransportMode.DRIVING),
    ]
    center = weighted_center(participants)
    assert center[0] == pytest.approx(116.5, abs=0.1)
    assert center[1] == pytest.approx(39.5, abs=0.1)


def test_weighted_center_slow_transport_pulls_center():
    participants = [
        Participant(name="A", location=Location(name="A", lng=116.0, lat=39.0), transport_mode=TransportMode.DRIVING),
        Participant(name="B", location=Location(name="B", lng=118.0, lat=41.0), transport_mode=TransportMode.WALKING),
    ]
    center = weighted_center(participants)
    # Walking is slower, so center should be pulled toward B
    assert center[0] > 117.0
    assert center[1] > 40.0


def test_generate_grid_candidates():
    from services.meetpoint_solver import generate_grid_candidates
    candidates = generate_grid_candidates(116.5, 39.5, radius_km=5.0, count=16)
    assert len(candidates) == 16
    for lng, lat in candidates:
        assert 116.0 < lng < 117.0
        assert 39.0 < lat < 40.0


@pytest.mark.asyncio
async def test_solve_min_total_returns_ranked():
    solver = MeetPointSolver(amap_api_key="test")
    participants = [
        Participant(name="A", location=Location(name="A", lng=116.40, lat=39.90), transport_mode=TransportMode.DRIVING),
        Participant(name="B", location=Location(name="B", lng=116.50, lat=39.95), transport_mode=TransportMode.DRIVING),
    ]
    request = MeetPointRequest(participants=participants, strategy=OptimizationStrategy.MIN_TOTAL)

    # Mock AMap route calls to return predictable durations
    async def mock_calc_route(origin, dest, mode):
        from models.common import RouteSegment
        from services.amap import haversine_km
        dist = haversine_km(origin.lng, origin.lat, dest.lng, dest.lat)
        return RouteSegment(
            origin=origin, destination=dest, mode=mode,
            duration_minutes=dist * 2, distance_km=dist, is_estimated=False,
        )

    with patch.object(solver.amap, "calc_route", side_effect=mock_calc_route):
        result = await solver.solve(request)

    assert len(result.candidates) > 0
    assert result.candidates[0].score <= result.candidates[-1].score
    assert result.strategy == OptimizationStrategy.MIN_TOTAL
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `cd /Users/hguan/WhereToEat/backend && python -m pytest tests/test_meetpoint_solver.py -v`
Expected: FAIL (module not found)

- [ ] **Step 4: Implement meetpoint solver**

Create `backend/services/meetpoint_solver.py`:
```python
import asyncio
import math

from models.common import Location, TransportMode
from models.meetpoint import (
    CandidatePoint, MeetPointRequest, MeetPointResult, OptimizationStrategy, Participant,
)
from services.amap import AMapService, TRANSPORT_SPEED_KMH, haversine_km


def weighted_center(participants: list[Participant]) -> tuple[float, float]:
    total_w = 0.0
    wlng, wlat = 0.0, 0.0
    for p in participants:
        speed = TRANSPORT_SPEED_KMH.get(p.transport_mode, 30)
        w = 1.0 / speed
        wlng += p.location.lng * w
        wlat += p.location.lat * w
        total_w += w
    return wlng / total_w, wlat / total_w


def generate_grid_candidates(
    center_lng: float, center_lat: float, radius_km: float, count: int = 16
) -> list[tuple[float, float]]:
    side = int(math.sqrt(count))
    deg_per_km_lng = 1 / (111.32 * math.cos(math.radians(center_lat)))
    deg_per_km_lat = 1 / 110.574
    dlng = radius_km * deg_per_km_lng
    dlat = radius_km * deg_per_km_lat
    candidates = []
    for i in range(side):
        for j in range(side):
            lng = center_lng - dlng + (2 * dlng / (side - 1)) * i if side > 1 else center_lng
            lat = center_lat - dlat + (2 * dlat / (side - 1)) * j if side > 1 else center_lat
            candidates.append((lng, lat))
    return candidates


class MeetPointSolver:
    def __init__(self, amap_api_key: str):
        self.amap = AMapService(api_key=amap_api_key)

    async def solve(self, request: MeetPointRequest, top_n: int = 5) -> MeetPointResult:
        center_lng, center_lat = weighted_center(request.participants)

        max_dist = max(
            haversine_km(center_lng, center_lat, p.location.lng, p.location.lat)
            for p in request.participants
        )
        radius = max(max_dist * 0.5, 2.0)

        grid = generate_grid_candidates(center_lng, center_lat, radius, count=16)

        # Pre-filter: remove candidates too far from any participant (Haversine)
        threshold = max_dist * 1.5
        grid = [
            (lng, lat) for lng, lat in grid
            if all(
                haversine_km(lng, lat, p.location.lng, p.location.lat) < threshold
                for p in request.participants
            )
        ]

        scored: list[CandidatePoint] = []
        for clng, clat in grid:
            candidate_loc = Location(name=f"候选点({clng:.4f},{clat:.4f})", lng=clng, lat=clat)
            routes = await asyncio.gather(*[
                self.amap.calc_route(p.location, candidate_loc, p.transport_mode)
                for p in request.participants
            ])
            routes = list(routes)
            total = sum(r.duration_minutes for r in routes)
            max_t = max(r.duration_minutes for r in routes)
            score = total if request.strategy == OptimizationStrategy.MIN_TOTAL else max_t
            scored.append(CandidatePoint(
                location=candidate_loc, routes=routes,
                total_minutes=total, max_minutes=max_t, score=score,
            ))

        scored.sort(key=lambda c: c.score)
        return MeetPointResult(candidates=scored[:top_n], strategy=request.strategy)
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `cd /Users/hguan/WhereToEat/backend && python -m pytest tests/test_meetpoint_solver.py -v`
Expected: All 4 tests PASS

- [ ] **Step 6: Commit**

```bash
git add backend/models/meetpoint.py backend/services/meetpoint_solver.py backend/tests/test_meetpoint_solver.py
git commit -m "feat: meetpoint solver with weighted center and grid candidate search"
```

---

## Task 4: Restaurant Service

**Files:**
- Create: `backend/services/restaurant.py`
- Create: `backend/tests/test_restaurant.py`

- [ ] **Step 1: Write failing tests**

Create `backend/tests/test_restaurant.py`:
```python
import pytest
from services.restaurant import filter_restaurants


def make_restaurant(name, cuisine_type, rating, cost, distance):
    return {
        "name": name, "type": cuisine_type, "rating": rating,
        "cost": cost, "distance": distance, "lng": 116.0, "lat": 39.0, "address": "test",
    }


def test_filter_by_cuisine():
    restaurants = [
        make_restaurant("A", "餐饮服务;火锅", 4.5, 100, 0.5),
        make_restaurant("B", "餐饮服务;川菜", 4.0, 80, 0.3),
    ]
    result = filter_restaurants(restaurants, cuisine="火锅")
    assert len(result) == 1
    assert result[0]["name"] == "A"


def test_filter_by_min_rating():
    restaurants = [
        make_restaurant("A", "火锅", 4.5, 100, 0.5),
        make_restaurant("B", "川菜", 3.0, 80, 0.3),
    ]
    result = filter_restaurants(restaurants, min_rating=4.0)
    assert len(result) == 1


def test_filter_by_max_price():
    restaurants = [
        make_restaurant("A", "火锅", 4.5, 150, 0.5),
        make_restaurant("B", "川菜", 4.0, 60, 0.3),
    ]
    result = filter_restaurants(restaurants, max_price=100)
    assert len(result) == 1
    assert result[0]["name"] == "B"


def test_filter_by_max_distance():
    restaurants = [
        make_restaurant("A", "火锅", 4.5, 100, 2.0),
        make_restaurant("B", "川菜", 4.0, 80, 0.3),
    ]
    result = filter_restaurants(restaurants, max_distance_km=1.0)
    assert len(result) == 1


def test_sort_by_rating_desc():
    restaurants = [
        make_restaurant("A", "火锅", 3.5, 100, 0.5),
        make_restaurant("B", "川菜", 4.8, 80, 0.3),
    ]
    result = filter_restaurants(restaurants, sort_by="rating")
    assert result[0]["name"] == "B"


def test_none_cost_not_excluded():
    restaurants = [
        make_restaurant("A", "火锅", 4.5, None, 0.5),
    ]
    result = filter_restaurants(restaurants, max_price=100)
    assert len(result) == 1  # None cost is not filtered out
```

- [ ] **Step 2: Run tests to verify fail**

Run: `cd /Users/hguan/WhereToEat/backend && python -m pytest tests/test_restaurant.py -v`
Expected: FAIL

- [ ] **Step 3: Implement restaurant filter**

Create `backend/services/restaurant.py`:
```python
def filter_restaurants(
    restaurants: list[dict],
    cuisine: str | None = None,
    min_rating: float | None = None,
    max_price: float | None = None,
    max_distance_km: float | None = None,
    sort_by: str = "distance",
) -> list[dict]:
    filtered = []
    for r in restaurants:
        if cuisine and cuisine not in r.get("type", ""):
            continue
        if min_rating and r.get("rating") is not None and r["rating"] < min_rating:
            continue
        if max_price and r.get("cost") is not None and r["cost"] > max_price:
            continue
        if max_distance_km and r.get("distance", 0) > max_distance_km:
            continue
        filtered.append(r)

    if sort_by == "rating":
        filtered.sort(key=lambda x: x.get("rating") or 0, reverse=True)
    elif sort_by == "price":
        filtered.sort(key=lambda x: x.get("cost") or float("inf"))
    else:
        filtered.sort(key=lambda x: x.get("distance") or 0)

    return filtered
```

- [ ] **Step 4: Run tests to verify pass**

Run: `cd /Users/hguan/WhereToEat/backend && python -m pytest tests/test_restaurant.py -v`
Expected: All 6 tests PASS

- [ ] **Step 5: Commit**

```bash
git add backend/services/restaurant.py backend/tests/test_restaurant.py
git commit -m "feat: restaurant search filtering and sorting"
```

---

## Task 5: Trip Data Models & Solver

**Files:**
- Create: `backend/models/trip.py`
- Create: `backend/services/trip_solver.py`
- Create: `backend/tests/test_trip_solver.py`

- [ ] **Step 1: Create trip data models**

Create `backend/models/trip.py`:
```python
from pydantic import BaseModel
from models.common import Location, TransportMode, RouteSegment


class TimeWindow(BaseModel):
    start_hour: float  # e.g. 9.0 for 9:00
    end_hour: float    # e.g. 17.0 for 17:00


class Destination(BaseModel):
    location: Location
    time_window: TimeWindow = TimeWindow(start_hour=8.0, end_hour=21.0)
    stay_hours: float = 2.0
    preferred_transport: TransportMode = TransportMode.DRIVING
    fixed_day: int | None = None  # 1-indexed, None = auto


class TripRequest(BaseModel):
    origin: Location
    destinations: list[Destination]
    total_days: int
    day_start_hour: float = 8.0
    day_end_hour: float = 21.0
    return_to_origin: bool = False


class ScheduleItem(BaseModel):
    destination: Destination
    arrive_hour: float
    depart_hour: float
    route_from_prev: RouteSegment | None = None


class DaySchedule(BaseModel):
    day: int
    items: list[ScheduleItem]
    total_travel_minutes: float


class TripResult(BaseModel):
    days: list[DaySchedule]
    total_travel_minutes: float
    is_optimal: bool = True
```

- [ ] **Step 2: Write failing tests for trip solver**

Create `backend/tests/test_trip_solver.py`:
```python
import pytest
from models.common import Location, TransportMode
from models.trip import Destination, TimeWindow, TripRequest
from services.trip_solver import TripSolver, build_time_matrix


def test_build_time_matrix():
    locations = [
        Location(name="A", lng=116.40, lat=39.90),
        Location(name="B", lng=116.50, lat=39.95),
        Location(name="C", lng=116.45, lat=39.92),
    ]
    modes = [TransportMode.DRIVING, TransportMode.DRIVING, TransportMode.DRIVING]
    matrix = build_time_matrix(locations, modes)
    assert matrix.shape == (3, 3)
    assert matrix[0][0] == 0  # self-distance is 0
    assert matrix[0][1] > 0
    assert matrix[0][1] == pytest.approx(matrix[1][0], rel=0.01)  # symmetric


@pytest.mark.asyncio
async def test_solve_simple_trip():
    solver = TripSolver(amap_api_key="test")
    origin = Location(name="Home", lng=116.40, lat=39.90)
    destinations = [
        Destination(
            location=Location(name="A", lng=116.50, lat=39.95),
            time_window=TimeWindow(start_hour=9.0, end_hour=17.0),
            stay_hours=2.0,
            preferred_transport=TransportMode.DRIVING,
        ),
        Destination(
            location=Location(name="B", lng=116.45, lat=39.92),
            time_window=TimeWindow(start_hour=9.0, end_hour=17.0),
            stay_hours=1.5,
            preferred_transport=TransportMode.DRIVING,
        ),
    ]
    request = TripRequest(origin=origin, destinations=destinations, total_days=1)
    result = await solver.solve(request)
    assert len(result.days) == 1
    assert len(result.days[0].items) == 2
    assert result.total_travel_minutes > 0


@pytest.mark.asyncio
async def test_solve_respects_fixed_day():
    solver = TripSolver(amap_api_key="test")
    origin = Location(name="Home", lng=116.40, lat=39.90)
    destinations = [
        Destination(
            location=Location(name="A", lng=116.50, lat=39.95),
            stay_hours=2.0, fixed_day=2,
        ),
        Destination(
            location=Location(name="B", lng=116.45, lat=39.92),
            stay_hours=1.5, fixed_day=1,
        ),
    ]
    request = TripRequest(origin=origin, destinations=destinations, total_days=2)
    result = await solver.solve(request)
    assert len(result.days) == 2
    # B should be on day 1, A on day 2
    day1_names = [item.destination.location.name for item in result.days[0].items]
    day2_names = [item.destination.location.name for item in result.days[1].items]
    assert "B" in day1_names
    assert "A" in day2_names
```

- [ ] **Step 3: Run tests to verify fail**

Run: `cd /Users/hguan/WhereToEat/backend && python -m pytest tests/test_trip_solver.py -v`
Expected: FAIL

- [ ] **Step 4: Implement trip solver**

Create `backend/services/trip_solver.py`:
```python
import numpy as np
from itertools import permutations

from models.common import Location, RouteSegment, TransportMode
from models.trip import (
    DaySchedule, Destination, ScheduleItem, TripRequest, TripResult,
)
from services.amap import AMapService, haversine_km, TRANSPORT_SPEED_KMH


def build_time_matrix(
    locations: list[Location], modes: list[TransportMode]
) -> np.ndarray:
    """Build travel time matrix (minutes) using Haversine estimates."""
    n = len(locations)
    matrix = np.zeros((n, n))
    for i in range(n):
        for j in range(n):
            if i == j:
                continue
            dist = haversine_km(
                locations[i].lng, locations[i].lat,
                locations[j].lng, locations[j].lat,
            )
            speed = TRANSPORT_SPEED_KMH.get(modes[j], 40)
            matrix[i][j] = (dist / speed) * 60  # minutes
    return matrix


class TripSolver:
    def __init__(self, amap_api_key: str):
        self.amap = AMapService(api_key=amap_api_key)

    async def solve(self, request: TripRequest) -> TripResult:
        all_locations = [request.origin] + [d.location for d in request.destinations]
        all_modes = [TransportMode.DRIVING] + [d.preferred_transport for d in request.destinations]
        time_matrix = build_time_matrix(all_locations, all_modes)

        n_dest = len(request.destinations)

        if n_dest <= 10:
            order = self._dp_solve(request, time_matrix)
        else:
            order = self._greedy_solve(request, time_matrix)

        result = self._build_schedule(request, order, time_matrix)
        return result

    def _dp_solve(self, request: TripRequest, matrix: np.ndarray) -> list[int]:
        """For small n: try permutations with feasibility checks, pick best."""
        n = len(request.destinations)
        dest_indices = list(range(n))

        # Separate fixed-day and flexible destinations
        fixed = {i: request.destinations[i].fixed_day for i in dest_indices if request.destinations[i].fixed_day}
        flexible = [i for i in dest_indices if i not in fixed]

        best_order = None
        best_cost = float("inf")

        for perm in permutations(flexible):
            order = list(perm)
            # Insert fixed-day destinations
            for idx, day in sorted(fixed.items(), key=lambda x: x[1]):
                order.append(idx)

            cost = self._evaluate_order(request, order, matrix)
            if cost < best_cost:
                best_cost = cost
                best_order = order

        return best_order or dest_indices

    def _greedy_solve(self, request: TripRequest, matrix: np.ndarray) -> list[int]:
        """Nearest-neighbor greedy + 2-opt."""
        n = len(request.destinations)
        fixed = {i for i in range(n) if request.destinations[i].fixed_day}
        flexible = [i for i in range(n) if i not in fixed]

        # Nearest neighbor from origin
        order = []
        remaining = set(flexible)
        current = 0  # origin index in matrix
        while remaining:
            nearest = min(remaining, key=lambda j: matrix[current][j + 1])
            order.append(nearest)
            current = nearest + 1
            remaining.remove(nearest)

        # Add fixed items
        for idx in fixed:
            order.append(idx)

        # 2-opt improvement on flexible portion
        improved = True
        while improved:
            improved = False
            flex_in_order = [i for i, x in enumerate(order) if x in flexible]
            for a in range(len(flex_in_order)):
                for b in range(a + 2, len(flex_in_order)):
                    ia, ib = flex_in_order[a], flex_in_order[b]
                    new_order = order[:ia] + order[ia:ib + 1][::-1] + order[ib + 1:]
                    if self._evaluate_order(request, new_order, matrix) < self._evaluate_order(request, order, matrix):
                        order = new_order
                        improved = True
                        break
                if improved:
                    break

        return order

    def _evaluate_order(self, request: TripRequest, order: list[int], matrix: np.ndarray) -> float:
        total = 0.0
        prev = 0  # origin
        for idx in order:
            total += matrix[prev][idx + 1]
            prev = idx + 1
        if request.return_to_origin:
            total += matrix[prev][0]
        return total

    def _build_schedule(
        self, request: TripRequest, order: list[int], matrix: np.ndarray
    ) -> TripResult:
        days: list[DaySchedule] = []
        current_day = 1
        current_hour = request.day_start_hour
        day_items: list[ScheduleItem] = []
        day_travel = 0.0
        total_travel = 0.0
        prev_idx = 0  # origin in matrix

        # Sort order: fixed-day items first by day, then flexible
        fixed_items = [(i, request.destinations[i].fixed_day) for i in order if request.destinations[i].fixed_day]
        flexible_items = [i for i in order if not request.destinations[i].fixed_day]

        # Build day-by-day assignment
        day_assignments: dict[int, list[int]] = {d: [] for d in range(1, request.total_days + 1)}
        for idx, day in fixed_items:
            day_assignments[day].append(idx)

        # Distribute flexible items
        flex_iter = iter(flexible_items)
        for day_num in range(1, request.total_days + 1):
            remaining_hours = request.day_end_hour - request.day_start_hour
            for fixed_idx in day_assignments[day_num]:
                remaining_hours -= request.destinations[fixed_idx].stay_hours

            for flex_idx in flex_iter:
                stay = request.destinations[flex_idx].stay_hours
                travel_h = matrix[prev_idx][flex_idx + 1] / 60
                if remaining_hours >= stay + travel_h or not day_assignments[day_num]:
                    day_assignments[day_num].append(flex_idx)
                    remaining_hours -= stay + travel_h
                    prev_idx = flex_idx + 1
                else:
                    # Push back - will be picked up next day
                    day_assignments[day_num + 1] = day_assignments.get(day_num + 1, [])
                    day_assignments.setdefault(day_num + 1, []).insert(0, flex_idx)
                    prev_idx = 0  # reset to origin for new day
                    break

        # Build schedule from assignments
        prev_loc = request.origin
        prev_matrix_idx = 0
        for day_num in range(1, request.total_days + 1):
            items = []
            hour = request.day_start_hour
            day_travel_min = 0.0

            for dest_idx in day_assignments.get(day_num, []):
                dest = request.destinations[dest_idx]
                travel_min = matrix[prev_matrix_idx][dest_idx + 1]
                arrive = hour + travel_min / 60

                # Clamp to time window
                arrive = max(arrive, dest.time_window.start_hour)
                depart = arrive + dest.stay_hours

                route = RouteSegment(
                    origin=prev_loc, destination=dest.location,
                    mode=dest.preferred_transport,
                    duration_minutes=travel_min,
                    distance_km=haversine_km(
                        prev_loc.lng, prev_loc.lat,
                        dest.location.lng, dest.location.lat,
                    ),
                    is_estimated=True,
                )
                items.append(ScheduleItem(
                    destination=dest, arrive_hour=arrive,
                    depart_hour=depart, route_from_prev=route,
                ))
                day_travel_min += travel_min
                hour = depart
                prev_loc = dest.location
                prev_matrix_idx = dest_idx + 1

            days.append(DaySchedule(day=day_num, items=items, total_travel_minutes=day_travel_min))
            total_travel += day_travel_min

            # Reset to origin for next day
            if day_num < request.total_days:
                prev_loc = request.origin
                prev_matrix_idx = 0

        return TripResult(
            days=days,
            total_travel_minutes=total_travel,
            is_optimal=len(request.destinations) <= 10,
        )
```

- [ ] **Step 5: Run tests to verify pass**

Run: `cd /Users/hguan/WhereToEat/backend && python -m pytest tests/test_trip_solver.py -v`
Expected: All 3 tests PASS

- [ ] **Step 6: Commit**

```bash
git add backend/models/trip.py backend/services/trip_solver.py backend/tests/test_trip_solver.py
git commit -m "feat: trip solver with DP/greedy + 2-opt and multi-day scheduling"
```

---

## Task 6: LLM Adapter Layer

**Files:**
- Create: `backend/llm/base.py`
- Create: `backend/llm/claude.py`
- Create: `backend/llm/openai_provider.py`
- Create: `backend/llm/qwen.py`
- Create: `backend/tests/test_llm_base.py`

- [ ] **Step 1: Write failing tests**

Create `backend/tests/test_llm_base.py`:
```python
import pytest
from unittest.mock import AsyncMock, patch, MagicMock
from llm.base import get_provider
from llm.claude import ClaudeProvider
from llm.openai_provider import OpenAIProvider
from llm.qwen import QwenProvider


def test_get_provider_claude():
    provider = get_provider("claude", api_key="test")
    assert isinstance(provider, ClaudeProvider)


def test_get_provider_openai():
    provider = get_provider("openai", api_key="test")
    assert isinstance(provider, OpenAIProvider)


def test_get_provider_qwen():
    provider = get_provider("qwen", api_key="test")
    assert isinstance(provider, QwenProvider)


def test_get_provider_unknown_raises():
    with pytest.raises(ValueError, match="Unknown LLM provider"):
        get_provider("unknown", api_key="test")
```

- [ ] **Step 2: Run tests to verify fail**

Run: `cd /Users/hguan/WhereToEat/backend && python -m pytest tests/test_llm_base.py -v`
Expected: FAIL

- [ ] **Step 3: Implement LLM adapters**

Create `backend/llm/base.py`:
```python
from abc import ABC, abstractmethod
from typing import AsyncIterator


class LLMProvider(ABC):
    @abstractmethod
    async def chat(
        self, messages: list[dict], tools: list[dict] | None = None
    ) -> AsyncIterator[str]:
        """Stream text responses."""
        ...

    @abstractmethod
    async def chat_with_tools(
        self, messages: list[dict], tools: list[dict]
    ) -> dict:
        """Return structured response with possible tool calls."""
        ...


def get_provider(name: str, api_key: str) -> LLMProvider:
    from llm.claude import ClaudeProvider
    from llm.openai_provider import OpenAIProvider
    from llm.qwen import QwenProvider

    providers = {
        "claude": ClaudeProvider,
        "openai": OpenAIProvider,
        "qwen": QwenProvider,
    }
    cls = providers.get(name)
    if not cls:
        raise ValueError(f"Unknown LLM provider: {name}")
    return cls(api_key=api_key)
```

Create `backend/llm/claude.py`:
```python
from typing import AsyncIterator
import anthropic
from llm.base import LLMProvider


class ClaudeProvider(LLMProvider):
    def __init__(self, api_key: str, model: str = "claude-sonnet-4-20250514"):
        self.client = anthropic.AsyncAnthropic(api_key=api_key)
        self.model = model

    async def chat(self, messages: list[dict], tools: list[dict] | None = None) -> AsyncIterator[str]:
        kwargs = {"model": self.model, "max_tokens": 4096, "messages": messages}
        if tools:
            kwargs["tools"] = tools
        async with self.client.messages.stream(**kwargs) as stream:
            async for text in stream.text_stream:
                yield text

    async def chat_with_tools(self, messages: list[dict], tools: list[dict]) -> dict:
        response = await self.client.messages.create(
            model=self.model, max_tokens=4096, messages=messages, tools=tools,
        )
        result = {"text": "", "tool_calls": []}
        for block in response.content:
            if block.type == "text":
                result["text"] += block.text
            elif block.type == "tool_use":
                result["tool_calls"].append({
                    "id": block.id, "name": block.name, "input": block.input,
                })
        return result
```

Create `backend/llm/openai_provider.py`:
```python
from typing import AsyncIterator
from openai import AsyncOpenAI
from llm.base import LLMProvider


class OpenAIProvider(LLMProvider):
    def __init__(self, api_key: str, model: str = "gpt-4o"):
        self.client = AsyncOpenAI(api_key=api_key)
        self.model = model

    async def chat(self, messages: list[dict], tools: list[dict] | None = None) -> AsyncIterator[str]:
        kwargs = {"model": self.model, "messages": messages, "stream": True}
        if tools:
            kwargs["tools"] = [{"type": "function", "function": t} for t in tools]
        stream = await self.client.chat.completions.create(**kwargs)
        async for chunk in stream:
            delta = chunk.choices[0].delta
            if delta.content:
                yield delta.content

    async def chat_with_tools(self, messages: list[dict], tools: list[dict]) -> dict:
        response = await self.client.chat.completions.create(
            model=self.model, messages=messages,
            tools=[{"type": "function", "function": t} for t in tools],
        )
        msg = response.choices[0].message
        result = {"text": msg.content or "", "tool_calls": []}
        for tc in msg.tool_calls or []:
            import json
            result["tool_calls"].append({
                "id": tc.id, "name": tc.function.name,
                "input": json.loads(tc.function.arguments),
            })
        return result
```

Create `backend/llm/qwen.py`:
```python
from typing import AsyncIterator
import dashscope
from llm.base import LLMProvider


class QwenProvider(LLMProvider):
    def __init__(self, api_key: str, model: str = "qwen-max"):
        dashscope.api_key = api_key
        self.model = model

    async def chat(self, messages: list[dict], tools: list[dict] | None = None) -> AsyncIterator[str]:
        from dashscope import Generation
        responses = Generation.call(
            model=self.model, messages=messages,
            result_format="message", stream=True,
        )
        for resp in responses:
            if resp.output and resp.output.choices:
                delta = resp.output.choices[0].message
                if hasattr(delta, "content") and delta.content:
                    yield delta.content

    async def chat_with_tools(self, messages: list[dict], tools: list[dict]) -> dict:
        from dashscope import Generation
        resp = Generation.call(
            model=self.model, messages=messages,
            tools=tools, result_format="message",
        )
        msg = resp.output.choices[0].message
        result = {"text": msg.get("content", "") or "", "tool_calls": []}
        for tc in msg.get("tool_calls", []) or []:
            import json
            result["tool_calls"].append({
                "id": tc.get("id", ""), "name": tc["function"]["name"],
                "input": json.loads(tc["function"]["arguments"]) if isinstance(tc["function"]["arguments"], str) else tc["function"]["arguments"],
            })
        return result
```

- [ ] **Step 4: Run tests to verify pass**

Run: `cd /Users/hguan/WhereToEat/backend && python -m pytest tests/test_llm_base.py -v`
Expected: All 4 tests PASS

- [ ] **Step 5: Commit**

```bash
git add backend/llm/
git commit -m "feat: configurable LLM adapter layer (Claude, OpenAI, Qwen)"
```

---

## Task 7: AI Agent (Tools, Prompts, Orchestration)

**Files:**
- Create: `backend/agent/tools.py`
- Create: `backend/agent/prompts.py`
- Create: `backend/agent/planner_agent.py`
- Create: `backend/models/chat.py`
- Create: `backend/tests/test_agent_tools.py`

- [ ] **Step 1: Create chat data models**

Create `backend/models/chat.py`:
```python
from pydantic import BaseModel


class ChatMessage(BaseModel):
    role: str  # "user" | "assistant"
    content: str


class ChatRequest(BaseModel):
    session_id: str
    message: str
    context_type: str = ""  # "meetpoint" | "trip"
    context_data: dict | None = None  # current algorithm result


class SessionState(BaseModel):
    messages: list[ChatMessage] = []
    context_type: str = ""
    context_data: dict | None = None
    last_active: float = 0.0
```

- [ ] **Step 2: Create agent tool definitions**

Create `backend/agent/tools.py`:
```python
AGENT_TOOLS = [
    {
        "name": "search_location",
        "description": "搜索地点，返回地点坐标和地址。用于帮用户查找具体位置。",
        "parameters": {
            "type": "object",
            "properties": {
                "keyword": {"type": "string", "description": "搜索关键词，如'北京南站'"},
            },
            "required": ["keyword"],
        },
    },
    {
        "name": "calc_route",
        "description": "计算两地之间的路线，返回时间和距离。",
        "parameters": {
            "type": "object",
            "properties": {
                "origin_lng": {"type": "number"},
                "origin_lat": {"type": "number"},
                "dest_lng": {"type": "number"},
                "dest_lat": {"type": "number"},
                "mode": {"type": "string", "enum": ["driving", "transit", "walking", "bicycling"]},
            },
            "required": ["origin_lng", "origin_lat", "dest_lng", "dest_lat", "mode"],
        },
    },
    {
        "name": "search_restaurant",
        "description": "搜索指定位置附近的餐厅，支持按菜系、评分、价格筛选。",
        "parameters": {
            "type": "object",
            "properties": {
                "lng": {"type": "number"},
                "lat": {"type": "number"},
                "keyword": {"type": "string", "description": "菜系关键词，如'火锅'、'川菜'"},
                "radius": {"type": "integer", "description": "搜索半径（米）", "default": 1000},
            },
            "required": ["lng", "lat"],
        },
    },
    {
        "name": "calc_meetpoint",
        "description": "重新计算汇合点。用于用户要求更换汇合点时调用。",
        "parameters": {
            "type": "object",
            "properties": {
                "participants": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "name": {"type": "string"},
                            "lng": {"type": "number"},
                            "lat": {"type": "number"},
                            "mode": {"type": "string"},
                        },
                    },
                },
                "strategy": {"type": "string", "enum": ["min_total", "min_max"]},
            },
            "required": ["participants", "strategy"],
        },
    },
    {
        "name": "optimize_trip",
        "description": "重新优化旅行路线。用于用户要求调整行程时调用。",
        "parameters": {
            "type": "object",
            "properties": {
                "destinations": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "name": {"type": "string"},
                            "lng": {"type": "number"},
                            "lat": {"type": "number"},
                            "stay_hours": {"type": "number"},
                            "start_hour": {"type": "number"},
                            "end_hour": {"type": "number"},
                        },
                    },
                },
                "total_days": {"type": "integer"},
            },
            "required": ["destinations", "total_days"],
        },
    },
]
```

- [ ] **Step 3: Create agent prompts**

Create `backend/agent/prompts.py`:
```python
MEETPOINT_SYSTEM = """你是一个聚会地点规划助手。你可以帮用户分析汇合点方案，推荐餐厅，并根据用户需求调整方案。

当前算法已给出若干候选汇合点。你的任务是：
1. 分析算法结果，给出你的推荐和理由
2. 如果用户想调整（如换个离地铁近的），调用相应工具重新计算
3. 推荐附近的餐厅时，考虑用户偏好

请用中文回复，简洁实用。"""

TRIP_SYSTEM = """你是一个旅行路线规划助手。你可以帮用户分析行程安排，优化路线，并根据需求调整。

当前算法已给出优化后的多日行程。你的任务是：
1. 分析行程安排的合理性，给出改进建议
2. 如果用户想调整（如交换景点顺序、修改某天行程），调用工具重新计算
3. 提供实用的旅行建议（如交通方式选择、时间安排等）

请用中文回复，简洁实用。"""
```

- [ ] **Step 4: Implement planner agent**

Create `backend/agent/planner_agent.py`:
```python
import json
import time
from typing import AsyncIterator

from config import settings
from llm.base import get_provider, LLMProvider
from models.chat import ChatMessage, ChatRequest, SessionState
from models.common import Location, TransportMode
from services.amap import AMapService
from services.meetpoint_solver import MeetPointSolver
from services.trip_solver import TripSolver
from services.restaurant import filter_restaurants
from agent.tools import AGENT_TOOLS
from agent.prompts import MEETPOINT_SYSTEM, TRIP_SYSTEM


# In-memory session store
_sessions: dict[str, SessionState] = {}


def get_session(session_id: str) -> SessionState:
    if session_id not in _sessions:
        _sessions[session_id] = SessionState(last_active=time.time())
    session = _sessions[session_id]
    session.last_active = time.time()
    return session


def cleanup_sessions():
    now = time.time()
    ttl = settings.session_ttl_minutes * 60
    expired = [k for k, v in _sessions.items() if now - v.last_active > ttl]
    for k in expired:
        del _sessions[k]


class PlannerAgent:
    def __init__(self):
        provider_name = settings.llm_provider
        api_keys = {
            "claude": settings.claude_api_key,
            "openai": settings.openai_api_key,
            "qwen": settings.qwen_api_key,
        }
        self.llm: LLMProvider = get_provider(provider_name, api_keys.get(provider_name, ""))
        self.amap = AMapService(api_key=settings.amap_api_key)

    async def chat_stream(self, request: ChatRequest) -> AsyncIterator[str]:
        session = get_session(request.session_id)

        if request.context_type:
            session.context_type = request.context_type
        if request.context_data:
            session.context_data = request.context_data

        system = MEETPOINT_SYSTEM if session.context_type == "meetpoint" else TRIP_SYSTEM
        context_str = ""
        if session.context_data:
            context_str = f"\n\n当前算法结果:\n```json\n{json.dumps(session.context_data, ensure_ascii=False, indent=2)}\n```"

        session.messages.append(ChatMessage(role="user", content=request.message))

        messages = [{"role": "user", "content": system + context_str}]
        for msg in session.messages:
            messages.append({"role": msg.role, "content": msg.content})

        full_response = ""
        try:
            async for chunk in self.llm.chat(messages, tools=None):
                full_response += chunk
                yield chunk
        except Exception as e:
            error_msg = f"AI 服务暂时不可用: {str(e)}"
            yield error_msg
            full_response = error_msg

        session.messages.append(ChatMessage(role="assistant", content=full_response))

    async def execute_tool(self, tool_name: str, params: dict) -> dict:
        if tool_name == "search_location":
            locations = await self.amap.search_location(params["keyword"])
            return {"locations": [loc.model_dump() for loc in locations]}

        elif tool_name == "calc_route":
            origin = Location(name="origin", lng=params["origin_lng"], lat=params["origin_lat"])
            dest = Location(name="dest", lng=params["dest_lng"], lat=params["dest_lat"])
            mode = TransportMode(params["mode"])
            segment = await self.amap.calc_route(origin, dest, mode)
            return segment.model_dump()

        elif tool_name == "search_restaurant":
            results = await self.amap.search_poi(
                params.get("keyword", "餐厅"),
                params["lng"], params["lat"],
                params.get("radius", 1000),
            )
            return {"restaurants": results}

        return {"error": f"Unknown tool: {tool_name}"}
```

- [ ] **Step 5: Write and run tests**

Create `backend/tests/test_agent_tools.py`:
```python
import pytest
from agent.tools import AGENT_TOOLS
from agent.planner_agent import get_session, cleanup_sessions, _sessions


def test_all_tools_have_required_fields():
    for tool in AGENT_TOOLS:
        assert "name" in tool
        assert "description" in tool
        assert "parameters" in tool
        assert tool["parameters"]["type"] == "object"


def test_session_creation():
    session = get_session("test-123")
    assert session.messages == []
    assert "test-123" in _sessions


def test_session_cleanup():
    import time
    _sessions.clear()
    session = get_session("old-session")
    session.last_active = time.time() - 3600  # 1 hour ago
    get_session("new-session")
    cleanup_sessions()
    assert "old-session" not in _sessions
    assert "new-session" in _sessions
    _sessions.clear()
```

Run: `cd /Users/hguan/WhereToEat/backend && python -m pytest tests/test_agent_tools.py -v`
Expected: All 3 tests PASS

- [ ] **Step 6: Commit**

```bash
git add backend/models/chat.py backend/agent/ backend/tests/test_agent_tools.py
git commit -m "feat: AI agent with tool definitions, prompts, and session management"
```

---

## Task 8: Backend API Routers

**Files:**
- Create: `backend/routers/meetpoint.py`
- Create: `backend/routers/trip.py`
- Create: `backend/routers/chat.py`
- Modify: `backend/main.py` (register routers)
- Create: `backend/tests/test_routers.py`

- [ ] **Step 1: Implement meetpoint router**

Create `backend/routers/meetpoint.py`:
```python
from fastapi import APIRouter, HTTPException
from config import settings
from models.meetpoint import MeetPointRequest, MeetPointResult
from services.meetpoint_solver import MeetPointSolver
from services.amap import AMapService
from services.restaurant import filter_restaurants

router = APIRouter(prefix="/api/meetpoint", tags=["meetpoint"])


@router.post("/solve", response_model=MeetPointResult)
async def solve_meetpoint(request: MeetPointRequest):
    try:
        solver = MeetPointSolver(amap_api_key=settings.amap_api_key)
        return await solver.solve(request)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/restaurants")
async def search_restaurants(
    lng: float, lat: float,
    keyword: str = "餐厅",
    radius: int = 1000,
    cuisine: str | None = None,
    min_rating: float | None = None,
    max_price: float | None = None,
    max_distance_km: float | None = None,
    sort_by: str = "distance",
):
    try:
        amap = AMapService(api_key=settings.amap_api_key)
        raw = await amap.search_poi(keyword, lng, lat, radius)
        filtered = filter_restaurants(
            raw, cuisine=cuisine, min_rating=min_rating,
            max_price=max_price, max_distance_km=max_distance_km,
            sort_by=sort_by,
        )
        return {"restaurants": filtered}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
```

- [ ] **Step 2: Implement trip router**

Create `backend/routers/trip.py`:
```python
from fastapi import APIRouter, HTTPException
from config import settings
from models.trip import TripRequest, TripResult
from services.trip_solver import TripSolver

router = APIRouter(prefix="/api/trip", tags=["trip"])


@router.post("/solve", response_model=TripResult)
async def solve_trip(request: TripRequest):
    try:
        solver = TripSolver(amap_api_key=settings.amap_api_key)
        return await solver.solve(request)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
```

- [ ] **Step 3: Implement chat router with SSE**

Create `backend/routers/chat.py`:
```python
from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from config import settings
from models.chat import ChatRequest
from services.amap import AMapService
from agent.planner_agent import PlannerAgent

router = APIRouter(prefix="/api", tags=["chat"])

_agent: PlannerAgent | None = None


def get_agent() -> PlannerAgent:
    global _agent
    if _agent is None:
        _agent = PlannerAgent()
    return _agent


@router.post("/chat")
async def chat(request: ChatRequest):
    agent = get_agent()

    async def event_stream():
        try:
            async for chunk in agent.chat_stream(request):
                yield f"data: {chunk}\n\n"
            yield "data: [DONE]\n\n"
        except Exception as e:
            yield f"data: [ERROR] {str(e)}\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")


@router.get("/location/search")
async def search_location(keyword: str):
    try:
        amap = AMapService(api_key=settings.amap_api_key)
        locations = await amap.search_location(keyword)
        return {"locations": [loc.model_dump() for loc in locations]}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
```

- [ ] **Step 4: Register routers in main.py**

Update `backend/main.py` — add after CORS middleware:
```python
from routers.meetpoint import router as meetpoint_router
from routers.trip import router as trip_router
from routers.chat import router as chat_router

app.include_router(meetpoint_router)
app.include_router(trip_router)
app.include_router(chat_router)
```

- [ ] **Step 5: Write integration tests**

Create `backend/tests/test_routers.py`:
```python
import pytest
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)


def test_health():
    resp = client.get("/api/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"


def test_location_search_requires_keyword():
    resp = client.get("/api/location/search")
    assert resp.status_code == 422  # missing required param
```

Run: `cd /Users/hguan/WhereToEat/backend && python -m pytest tests/test_routers.py -v`
Expected: All 2 tests PASS

- [ ] **Step 6: Commit**

```bash
git add backend/routers/ backend/main.py backend/tests/test_routers.py
git commit -m "feat: API routers for meetpoint, trip, and chat endpoints"
```

---

## Task 9: Frontend - AMap Integration & Map Component

**Files:**
- Create: `frontend/src/components/Map.tsx`
- Modify: `frontend/src/App.tsx`
- Create: `frontend/src/services/api.ts`

- [ ] **Step 1: Install dependencies**

```bash
cd /Users/hguan/WhereToEat/frontend
npm install @amap/amap-jsapi-loader
```

- [ ] **Step 2: Create API service**

Create `frontend/src/services/api.ts`:
```typescript
const BASE = '/api'

export async function solveMeetpoint(data: any) {
  const resp = await fetch(`${BASE}/meetpoint/solve`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  if (!resp.ok) throw new Error(await resp.text())
  return resp.json()
}

export async function searchRestaurants(params: Record<string, any>) {
  const query = new URLSearchParams(params).toString()
  const resp = await fetch(`${BASE}/meetpoint/restaurants?${query}`, { method: 'POST' })
  if (!resp.ok) throw new Error(await resp.text())
  return resp.json()
}

export async function solveTrip(data: any) {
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
  data: any,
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
```

- [ ] **Step 3: Create Map component**

Create `frontend/src/components/Map.tsx`:
```tsx
import { useEffect, useRef } from 'react'
import AMapLoader from '@amap/amap-jsapi-loader'
import type { Location } from '../types'

interface MapProps {
  markers?: Array<{ location: Location; label?: string; color?: string }>
  polylines?: Array<{ path: [number, number][]; color?: string }>
  center?: [number, number]
  onMapReady?: (map: any) => void
}

// Note: Replace with your actual AMap key
const AMAP_KEY = import.meta.env.VITE_AMAP_KEY || ''

export default function Map({ markers = [], polylines = [], center, onMapReady }: MapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<any>(null)
  const markersRef = useRef<any[]>([])
  const polylinesRef = useRef<any[]>([])

  useEffect(() => {
    AMapLoader.load({
      key: AMAP_KEY,
      version: '2.0',
    }).then((AMap) => {
      if (!containerRef.current) return
      const map = new AMap.Map(containerRef.current, {
        zoom: 12,
        center: center || [116.397428, 39.90923],
      })
      mapRef.current = map
      onMapReady?.(map)
    })

    return () => { mapRef.current?.destroy() }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    // Clear old markers
    markersRef.current.forEach(m => map.remove(m))
    markersRef.current = []
    // Add new markers
    markers.forEach(({ location, label, color }) => {
      const marker = new window.AMap.Marker({
        position: [location.lng, location.lat],
        label: label ? { content: label, direction: 'top' } : undefined,
      })
      map.add(marker)
      markersRef.current.push(marker)
    })
    // Fit bounds if multiple markers
    if (markers.length > 1) {
      map.setFitView(markersRef.current)
    }
  }, [markers])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    polylinesRef.current.forEach(p => map.remove(p))
    polylinesRef.current = []
    polylines.forEach(({ path, color }) => {
      const pl = new window.AMap.Polyline({
        path, strokeColor: color || '#3366FF', strokeWeight: 4,
      })
      map.add(pl)
      polylinesRef.current.push(pl)
    })
  }, [polylines])

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />
}
```

- [ ] **Step 4: Update App.tsx to include Map**

Update `frontend/src/App.tsx` to replace the placeholder map div with:
```tsx
import Map from './components/Map'

// In the right panel:
<div style={{ flex: 1 }}>
  <Map markers={[]} />
</div>
```

- [ ] **Step 5: Verify frontend builds**

Run: `cd /Users/hguan/WhereToEat/frontend && npm run build`
Expected: Build succeeds with no TypeScript errors

- [ ] **Step 6: Commit**

```bash
git add frontend/
git commit -m "feat: AMap integration, Map component, and API service layer"
```

---

## Task 10: Frontend - MeetPoint Feature Components

**Files:**
- Create: `frontend/src/components/MeetPoint/ParticipantForm.tsx`
- Create: `frontend/src/components/MeetPoint/MeetPointResult.tsx`
- Create: `frontend/src/components/MeetPoint/RestaurantList.tsx`
- Modify: `frontend/src/types/index.ts` (add meetpoint types)
- Modify: `frontend/src/App.tsx` (integrate meetpoint components)

- [ ] **Step 1: Add meetpoint types**

Add to `frontend/src/types/index.ts`:
```typescript
export interface Participant {
  name: string
  location: Location
  transport_mode: TransportMode
}

export type OptimizationStrategy = 'min_total' | 'min_max'

export interface MeetPointRequest {
  participants: Participant[]
  strategy: OptimizationStrategy
}

export interface CandidatePoint {
  location: Location
  routes: RouteSegment[]
  total_minutes: number
  max_minutes: number
  score: number
}

export interface MeetPointResult {
  candidates: CandidatePoint[]
  strategy: OptimizationStrategy
}

export interface Restaurant {
  name: string
  lng: number
  lat: number
  address: string
  type: string
  rating: number | null
  cost: number | null
  distance: number
}
```

- [ ] **Step 2: Create ParticipantForm**

Create `frontend/src/components/MeetPoint/ParticipantForm.tsx`:
A form that lets users add/remove participants. Each participant has:
- Name input
- Address input with AMap autocomplete (calls `searchLocation` API)
- Transport mode dropdown (driving/transit/walking/bicycling)
- Strategy selector (min_total / min_max)
- "计算汇合点" submit button

Key behaviors:
- Start with 2 empty participant rows
- "添加参与者" button to add more
- Each row has a delete button (min 2 participants)
- Submit calls `solveMeetpoint` API and passes result to parent via `onResult` callback

- [ ] **Step 3: Create MeetPointResult**

Create `frontend/src/components/MeetPoint/MeetPointResult.tsx`:
Displays the top candidate meetpoints as a ranked list:
- Each card shows: rank, location name, total time, max time, score
- Clicking a card highlights it on the map (via `onSelect` callback)
- Two tabs: "算法结果" and "AI 建议"
- AI tab shows the AI response text (or "点击获取 AI 建议" button)

- [ ] **Step 4: Create RestaurantList**

Create `frontend/src/components/MeetPoint/RestaurantList.tsx`:
Displays restaurant cards with filtering:
- Cuisine tag buttons at top (火锅, 川菜, 粤菜, 日料, 西餐, etc.)
- Sort dropdown: 距离/评分/价格
- Each card: name, rating stars, price per person, distance, cuisine type
- Clicking a card highlights on map

- [ ] **Step 5: Integrate into App.tsx**

Update `App.tsx` to wire up:
- ParticipantForm → on submit → API call → MeetPointResult + Map markers
- MeetPointResult → on select candidate → fetch restaurants → RestaurantList
- All selections update Map markers and polylines

- [ ] **Step 6: Verify frontend builds and renders**

Run: `cd /Users/hguan/WhereToEat/frontend && npm run build`
Expected: Build succeeds

- [ ] **Step 7: Commit**

```bash
git add frontend/
git commit -m "feat: MeetPoint UI - participant form, results, and restaurant list"
```

---

## Task 11: Frontend - Trip Planning Feature Components

**Files:**
- Create: `frontend/src/components/TripPlan/DestinationForm.tsx`
- Create: `frontend/src/components/TripPlan/ScheduleView.tsx`
- Create: `frontend/src/components/TripPlan/RouteResult.tsx`
- Modify: `frontend/src/types/index.ts` (add trip types)
- Modify: `frontend/src/App.tsx` (integrate trip components)

- [ ] **Step 1: Add trip types**

Add to `frontend/src/types/index.ts`:
```typescript
export interface TimeWindow {
  start_hour: number
  end_hour: number
}

export interface Destination {
  location: Location
  time_window: TimeWindow
  stay_hours: number
  preferred_transport: TransportMode
  fixed_day: number | null
}

export interface TripRequest {
  origin: Location
  destinations: Destination[]
  total_days: number
  day_start_hour: number
  day_end_hour: number
  return_to_origin: boolean
}

export interface ScheduleItem {
  destination: Destination
  arrive_hour: number
  depart_hour: number
  route_from_prev: RouteSegment | null
}

export interface DaySchedule {
  day: number
  items: ScheduleItem[]
  total_travel_minutes: number
}

export interface TripResult {
  days: DaySchedule[]
  total_travel_minutes: number
  is_optimal: boolean
}
```

- [ ] **Step 2: Create DestinationForm**

Create `frontend/src/components/TripPlan/DestinationForm.tsx`:
Form for trip planning input:
- Origin address input (with autocomplete)
- Total days number input
- Return to origin checkbox
- Destination list, each with:
  - Address (autocomplete)
  - Time window: start_hour and end_hour (time pickers)
  - Stay hours (number input)
  - Transport mode dropdown (driving/train/flight)
  - Optional: fixed day number
- "添加目的地" button
- "规划路线" submit button

- [ ] **Step 3: Create ScheduleView**

Create `frontend/src/components/TripPlan/ScheduleView.tsx`:
Day-by-day timeline view:
- Tab per day ("第1天", "第2天", etc.)
- Each day shows a vertical timeline of schedule items:
  - Arrival time → destination name → departure time
  - Transport icon and duration between items
  - Total travel time per day at bottom

- [ ] **Step 4: Create RouteResult**

Create `frontend/src/components/TripPlan/RouteResult.tsx`:
Overview component with two tabs:
- "算法结果": shows ScheduleView + total stats
- "AI 建议": shows AI analysis text (or "获取 AI 建议" button)

- [ ] **Step 5: Integrate into App.tsx**

Wire up trip tab in App.tsx:
- DestinationForm → submit → API → RouteResult + Map
- Map shows all destinations as numbered markers + route polylines
- Clicking a day tab highlights that day's route on map

- [ ] **Step 6: Verify build**

Run: `cd /Users/hguan/WhereToEat/frontend && npm run build`
Expected: Build succeeds

- [ ] **Step 7: Commit**

```bash
git add frontend/
git commit -m "feat: Trip planning UI - destination form, schedule view, and route result"
```

---

## Task 12: Frontend - ChatPanel & AI Integration

**Files:**
- Create: `frontend/src/components/ChatPanel.tsx`
- Modify: `frontend/src/App.tsx` (integrate chat)

- [ ] **Step 1: Create ChatPanel component**

Create `frontend/src/components/ChatPanel.tsx`:
Collapsible chat panel at bottom of left sidebar:
- Toggle button "AI 助手" to expand/collapse
- Message history display (user messages right-aligned, AI left-aligned)
- Text input + send button at bottom
- SSE streaming: AI responses appear character by character
- "获取 AI 建议" button that sends current algorithm result as context
- Loading indicator while AI is responding

Key behaviors:
- Generate `session_id` (UUID) on first use, store in React state
- On send: call `chatStream` API with session_id, message, context_type, context_data
- Stream chunks into the latest assistant message
- On [DONE]: finalize message
- On [ERROR]: show error toast, keep algorithm results visible

- [ ] **Step 2: Integrate ChatPanel into App.tsx**

Add ChatPanel to the left sidebar, below the result area:
- Pass current context_type ('meetpoint' or 'trip') and context_data (algorithm result)
- When AI suggests a change, update the result state and map accordingly

- [ ] **Step 3: Verify full flow**

Manual test checklist:
1. Start backend: `cd backend && uvicorn main:app --reload`
2. Start frontend: `cd frontend && npm run dev`
3. Open browser → see tab layout and map
4. Add participants → click solve → see results + map markers
5. Open AI chat → type message → see streaming response
6. Switch to trip tab → add destinations → click solve → see schedule

- [ ] **Step 4: Commit**

```bash
git add frontend/
git commit -m "feat: ChatPanel with SSE streaming AI integration"
```

---

## Task 13: Error Handling, Polish & Final Integration

**Files:**
- Modify: `backend/main.py` (global error handler)
- Modify: `backend/routers/*.py` (error handling)
- Modify: `frontend/src/App.tsx` (error states)
- Create: `frontend/src/components/ErrorBoundary.tsx`

- [ ] **Step 1: Add global error handling to backend**

Add to `backend/main.py`:
```python
from fastapi import Request
from fastapi.responses import JSONResponse

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    return JSONResponse(status_code=500, content={"detail": str(exc)})
```

- [ ] **Step 2: Add error boundary to frontend**

Create `frontend/src/components/ErrorBoundary.tsx`:
React error boundary that catches render errors and shows a friendly message.

- [ ] **Step 3: Add loading states and error toasts to App.tsx**

- Loading spinner while API calls are in progress
- Error toast/banner when API calls fail
- "AI 服务暂时不可用" fallback when LLM fails
- Empty states for no results

- [ ] **Step 4: Add .env.example for frontend**

Create `frontend/.env.example`:
```
VITE_AMAP_KEY=your_amap_js_key_here
```

- [ ] **Step 5: Final integration test**

Run both backend and frontend, verify:
1. MeetPoint flow works end-to-end
2. Trip planning flow works end-to-end
3. AI chat streams correctly
4. Errors are handled gracefully
5. Map shows correct markers and routes

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: error handling, loading states, and final polish"
```

---

## Summary

| Task | Component | Est. Time |
|------|-----------|-----------|
| 1 | Project Scaffolding | 15 min |
| 2 | AMap Service Layer | 20 min |
| 3 | Meetpoint Solver | 25 min |
| 4 | Restaurant Service | 10 min |
| 5 | Trip Solver | 30 min |
| 6 | LLM Adapter Layer | 15 min |
| 7 | AI Agent | 20 min |
| 8 | Backend API Routers | 15 min |
| 9 | Frontend Map + API | 20 min |
| 10 | MeetPoint UI | 25 min |
| 11 | Trip Planning UI | 25 min |
| 12 | ChatPanel & AI | 20 min |
| 13 | Error Handling & Polish | 15 min |
| **Total** | | **~4 hours** |

---

## Appendix A: Review Fixes (Critical + Important)

This appendix addresses all issues found during plan review. Apply these fixes during the corresponding task.

### Fix 1: Add `.gitignore` (Apply in Task 1, Step 1)

Create `.gitignore` at project root:
```gitignore
.env
__pycache__/
*.pyc
node_modules/
dist/
.vite/
*.egg-info/
.pytest_cache/
```

### Fix 2: Add `conftest.py` for Python path (Apply in Task 1, Step 1)

Create `backend/conftest.py`:
```python
import sys
import os
sys.path.insert(0, os.path.dirname(__file__))
```

### Fix 3: Fix `models/meetpoint.py` missing import (Apply in Task 3, Step 1)

The `OptimizationStrategy` enum requires `from enum import Enum` at the top of the file. The complete corrected imports:
```python
from enum import Enum
from pydantic import BaseModel
from models.common import Location, TransportMode, RouteSegment
```

### Fix 4: Add AMap API retry + rate limit + caching (Apply in Task 2, Step 3)

Replace the `_request` method in `backend/services/amap.py`:
```python
import asyncio
from functools import lru_cache
import hashlib

class AMapService:
    _cache: dict[str, dict] = {}

    async def _request(self, url: str, params: dict, retries: int = 1) -> dict[str, Any]:
        params["key"] = self.api_key
        cache_key = hashlib.md5(f"{url}{sorted(params.items())}".encode()).hexdigest()
        if cache_key in self._cache:
            return self._cache[cache_key]

        last_err = None
        for attempt in range(retries + 1):
            try:
                resp = await self.client.get(url, params=params)
                if resp.status_code == 429:
                    raise ValueError("请求过于频繁，请稍后再试")
                resp.raise_for_status()
                data = resp.json()
                if data.get("status") != "1":
                    raise ValueError(f"AMap API error: {data.get('info', 'unknown')}")
                self._cache[cache_key] = data
                return data
            except Exception as e:
                last_err = e
                if attempt < retries:
                    await asyncio.sleep(1)
        raise last_err
```

### Fix 5: Fix hard-coded city in transit routing (Apply in Task 2, Step 3)

Replace the transit routing section in `calc_route`:
```python
if mode == TransportMode.TRANSIT:
    # Derive city from origin using reverse geocode or pass as param
    # For MVP, use origin coordinates to determine city
    params["city"] = origin.address.split("市")[0] if "市" in origin.address else "北京"
```

### Fix 6: Fix `QwenProvider` blocking event loop (Apply in Task 6, Step 3)

Wrap synchronous dashscope calls with `asyncio.to_thread`:
```python
import asyncio

class QwenProvider(LLMProvider):
    async def chat(self, messages, tools=None):
        def _call():
            from dashscope import Generation
            return Generation.call(
                model=self.model, messages=messages,
                result_format="message", stream=True,
            )
        responses = await asyncio.to_thread(_call)
        for resp in responses:
            if resp.output and resp.output.choices:
                delta = resp.output.choices[0].message
                if hasattr(delta, "content") and delta.content:
                    yield delta.content
```

### Fix 7: Implement Agent Tool-Calling Loop (Apply in Task 7, Step 4)

**Critical fix.** Replace `chat_stream` in `backend/agent/planner_agent.py`:
```python
async def chat_stream(self, request: ChatRequest) -> AsyncIterator[str]:
    session = get_session(request.session_id)

    if request.context_type:
        session.context_type = request.context_type
    if request.context_data:
        session.context_data = request.context_data

    system = MEETPOINT_SYSTEM if session.context_type == "meetpoint" else TRIP_SYSTEM
    context_str = ""
    if session.context_data:
        context_str = f"\n\n当前算法结果:\n```json\n{json.dumps(session.context_data, ensure_ascii=False, indent=2)}\n```"

    session.messages.append(ChatMessage(role="user", content=request.message))

    messages = [{"role": "user", "content": system + context_str}]
    for msg in session.messages:
        messages.append({"role": msg.role, "content": msg.content})

    full_response = ""
    max_tool_rounds = 5
    try:
        for _ in range(max_tool_rounds):
            result = await self.llm.chat_with_tools(messages, AGENT_TOOLS)

            if result["tool_calls"]:
                # Execute each tool call and feed results back
                for tc in result["tool_calls"]:
                    tool_result = await self.execute_tool(tc["name"], tc["input"])
                    messages.append({"role": "assistant", "content": json.dumps(result)})
                    messages.append({
                        "role": "user",
                        "content": f"Tool '{tc['name']}' returned: {json.dumps(tool_result, ensure_ascii=False)}",
                    })
                continue  # Let LLM process tool results

            # No tool calls — stream the final text response
            text = result.get("text", "")
            if text:
                full_response = text
                yield text
            break

    except Exception as e:
        error_msg = f"AI 服务暂时不可用: {str(e)}"
        yield error_msg
        full_response = error_msg

    session.messages.append(ChatMessage(role="assistant", content=full_response))
```

Also add the `update_plan` tool to `AGENT_TOOLS` in `backend/agent/tools.py`:
```python
{
    "name": "update_plan",
    "description": "修改当前方案。当用户要求调整汇合点或行程时，调用此工具返回新方案的JSON数据。",
    "parameters": {
        "type": "object",
        "properties": {
            "plan_json": {"type": "string", "description": "更新后的方案JSON数据"},
        },
        "required": ["plan_json"],
    },
},
```

### Fix 8: Add solver timeout (Apply in Task 5, Step 4)

Add timeout to `TripSolver.solve()`:
```python
import asyncio
from config import settings

async def solve(self, request: TripRequest) -> TripResult:
    # ... build time_matrix ...
    try:
        if n_dest <= 10:
            order = await asyncio.wait_for(
                asyncio.to_thread(self._dp_solve, request, time_matrix),
                timeout=settings.solver_timeout,
            )
        else:
            order = await asyncio.wait_for(
                asyncio.to_thread(self._greedy_solve, request, time_matrix),
                timeout=settings.solver_timeout,
            )
    except asyncio.TimeoutError:
        # Fallback: simple sequential order
        order = list(range(len(request.destinations)))

    result = self._build_schedule(request, order, time_matrix)
    if isinstance(result, TripResult):
        result.is_optimal = False  # Mark as approximate if timeout
    return result
```

### Fix 9: Fix trip_solver `_build_schedule` day assignment bug (Apply in Task 5, Step 4)

Replace the buggy lines in `_build_schedule`:
```python
# BUG: day_assignments[day_num + 1] = day_assignments.get(day_num + 1, [])
# FIX:
if day_num + 1 not in day_assignments:
    day_assignments[day_num + 1] = []
day_assignments[day_num + 1].insert(0, flex_idx)
```

### Fix 10: Add LLM timeout (Apply in Task 6, Step 3)

Add timeout parameter to all LLM provider `chat_with_tools` methods:
```python
# In ClaudeProvider:
async def chat_with_tools(self, messages, tools):
    response = await asyncio.wait_for(
        self.client.messages.create(
            model=self.model, max_tokens=4096, messages=messages, tools=tools,
        ),
        timeout=30,
    )
    # ... rest of method
```

### Fix 11: Expand `test_routers.py` (Apply in Task 8, Step 5)

Add these tests to `backend/tests/test_routers.py`:
```python
from unittest.mock import patch, AsyncMock
from models.meetpoint import MeetPointResult, OptimizationStrategy


def test_meetpoint_solve_endpoint():
    with patch("routers.meetpoint.MeetPointSolver") as MockSolver:
        mock_instance = MockSolver.return_value
        mock_instance.solve = AsyncMock(return_value=MeetPointResult(
            candidates=[], strategy=OptimizationStrategy.MIN_TOTAL,
        ))
        resp = client.post("/api/meetpoint/solve", json={
            "participants": [
                {"name": "A", "location": {"name": "A", "lng": 116.4, "lat": 39.9}, "transport_mode": "driving"},
                {"name": "B", "location": {"name": "B", "lng": 116.5, "lat": 39.95}, "transport_mode": "driving"},
            ],
            "strategy": "min_total",
        })
        assert resp.status_code == 200


def test_trip_solve_endpoint():
    with patch("routers.trip.TripSolver") as MockSolver:
        mock_instance = MockSolver.return_value
        mock_instance.solve = AsyncMock(return_value={
            "days": [], "total_travel_minutes": 0, "is_optimal": True,
        })
        resp = client.post("/api/trip/solve", json={
            "origin": {"name": "Home", "lng": 116.4, "lat": 39.9},
            "destinations": [],
            "total_days": 1,
        })
        assert resp.status_code == 200


def test_chat_endpoint_returns_sse():
    resp = client.post("/api/chat", json={
        "session_id": "test-123",
        "message": "hello",
    })
    assert resp.status_code == 200
    assert "text/event-stream" in resp.headers["content-type"]
```

### Fix 12: Frontend Vite scaffold clarification (Apply in Task 1, Step 4)

The `npm create vite@latest` command should be run from the repo root **before** any other frontend files exist. The command creates the `frontend/` directory. If running after Task 1 Step 1, first remove any pre-created frontend files:
```bash
cd /Users/hguan/WhereToEat
npm create vite@latest frontend -- --template react-ts
cd frontend && npm install
```

After scaffold, overwrite `vite.config.ts` and `App.tsx` with our custom versions. The scaffolded `main.tsx`, `index.html`, and `tsconfig.json` are acceptable as-is.

### Fix 13: Frontend component code note

Tasks 10, 11, 12 describe component behavior but leave implementation to the executing agent. This is intentional for frontend components where exact styling/layout decisions are best made during implementation with visual feedback. The executing agent should:
1. Follow the behavioral descriptions exactly
2. Use the TypeScript types defined in `types/index.ts`
3. Use the API functions from `services/api.ts`
4. Keep components focused: one file, one responsibility
5. Build iteratively: skeleton first, then wire up data, then polish

The backend tasks provide complete code because algorithm correctness requires precise implementation. Frontend components are more flexible in implementation details.
