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
