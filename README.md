<div align="center">

# 🍽️ WhereToEat

**智能聚会选址 & 旅行路线规划工具**

基于高德地图 + AI 大模型，帮你解决「去哪吃」和「怎么玩」两大难题。

[![Python](https://img.shields.io/badge/Python-3.12+-blue?logo=python&logoColor=white)](https://python.org)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![License](https://img.shields.io/badge/License-MIT-green)](LICENSE)

</div>

---

## ✨ 功能亮点

### 🤝 聚会汇合 — 找到大家都方便的地方

多人从不同地点出发，自动计算最优汇合点，推荐附近餐厅。

- 支持驾车 / 公交 / 步行 / 骑行多种交通方式
- 两种优化策略：**最小化总时间** 或 **最小化最远者时间**
- 候选点自动匹配最近地铁站（标注线路信息）
- 选中汇合点后搜索附近餐厅，支持按菜系、评分、价格、距离筛选

<div align="center">
<img src="figs/WhereToEat.png" alt="聚会汇合功能截图" width="90%">
</div>

### 🗺️ 旅行规划 — 多目的地最优路线

多目的地旅行顺路规划，自动分配到各天，生成详细日程。

- 每个目的地可设置时间窗、停留时长、交通方式、固定日期
- 支持驾车、火车、飞机等交通方式混合使用
- ≤10 目的地 DP 精确求解，>10 目的地贪心 + 2-opt 近似求解
- 输出每天详细日程：访问顺序、出发/到达时间、交通段信息

<div align="center">
<img src="figs/wheretotravel.png" alt="旅行规划功能截图" width="90%">
</div>

### 🤖 AI 智能助手

- 算法结果与 AI 建议并行展示，用户自由选择
- 对话式交互：通过聊天修改方案，AI 自动调用工具并刷新结果
- Agent 架构：LLM + Tool Calling（最多 5 轮），可调用地点搜索、路线计算、餐厅搜索等工具
- 支持 Claude / OpenAI / 通义千问，通过环境变量一键切换

---

## 🛠️ 技术栈

| 层级 | 技术 |
|------|------|
| 前端 | React 19 + TypeScript + Vite |
| 后端 | Python + FastAPI |
| 地图 | 高德地图 JS API（前端渲染）+ Web Service API（后端路线计算） |
| AI | Claude / OpenAI / 通义千问（可配置） |
| 测试 | pytest + pytest-asyncio（30 个测试用例） |

---

## 🚀 快速开始

### 前置条件

- Python 3.12+
- Node.js 18+
- [高德地图 API Key](https://console.amap.com/)（需要 **Web服务** 和 **Web端 JS API** 两种类型的 Key）
- LLM API Key（至少一个：Claude / OpenAI / 通义千问）

### 1. 配置环境变量

```bash
# 根目录 .env（后端使用）
cp .env.example .env

# 前端 .env
cp frontend/.env.example frontend/.env
```

编辑 `.env`（后端）：

```env
AMAP_API_KEY=your_web_service_key      # 高德 Web服务 类型的 Key
LLM_PROVIDER=claude                     # 可选: claude / openai / qwen
CLAUDE_API_KEY=your_claude_key
```

编辑 `frontend/.env`（前端）：

```env
VITE_AMAP_KEY=your_js_api_key          # 高德 Web端(JS API) 类型的 Key
VITE_AMAP_SECRET=your_security_code    # 对应的安全密钥
```

> ⚠️ 注意：高德地图需要**两种不同类型**的 Key，Web服务用于后端 API 调用，Web端 JS API 用于前端地图渲染，不可混用。

### 2. 启动后端

```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### 3. 启动前端

```bash
cd frontend
npm install
npm run dev
```

打开浏览器访问 **http://localhost:5173** 即可使用。

### 4. 运行测试

```bash
cd backend
pytest -v
```

---

## 📁 项目结构

```
WhereToEat/
├── backend/
│   ├── main.py                  # FastAPI 入口
│   ├── config.py                # 配置管理
│   ├── routers/
│   │   ├── meetpoint.py         # 聚会汇合 API
│   │   ├── trip.py              # 旅行规划 API
│   │   └── chat.py              # AI 对话 API (SSE)
│   ├── services/
│   │   ├── amap.py              # 高德地图 API 封装
│   │   ├── meetpoint_solver.py  # 汇合点算法引擎
│   │   ├── trip_solver.py       # 路线优化引擎 (DP / 贪心+2-opt)
│   │   └── restaurant.py        # 餐厅搜索与筛选
│   ├── agent/                   # AI Agent (Tool Calling)
│   ├── llm/                     # LLM 适配层 (Claude/OpenAI/Qwen)
│   ├── models/                  # 数据模型
│   └── tests/                   # 测试用例
├── frontend/
│   └── src/
│       ├── App.tsx              # 主布局 (左面板 + 右地图)
│       ├── components/
│       │   ├── Map.tsx          # 高德地图组件
│       │   ├── ChatPanel.tsx    # AI 对话面板
│       │   ├── MeetPoint/      # 聚会汇合相关组件
│       │   └── TripPlan/       # 旅行规划相关组件
│       ├── services/api.ts     # API 调用封装
│       └── types/index.ts      # TypeScript 类型
├── figs/                        # 截图
├── .env.example                 # 后端环境变量模板
└── frontend/.env.example        # 前端环境变量模板
```

---

## 📡 API 端点

| 方法 | 路径 | 说明 |
|------|------|------|
| `GET` | `/api/health` | 健康检查 |
| `POST` | `/api/meetpoint/solve` | 计算汇合点 |
| `POST` | `/api/meetpoint/restaurants` | 搜索汇合点附近餐厅 |
| `POST` | `/api/trip/solve` | 计算旅行路线 |
| `POST` | `/api/chat` | AI 对话（SSE 流式） |
| `GET` | `/api/location/search?keyword=xxx` | 地点搜索 |

---

## 🧮 算法说明

### 汇合点算法

1. **加权中心**：权重 = 1 / 交通速度，使中心偏向慢速交通参与者
2. **网格采样**：在中心周围生成候选网格点
3. **POI 映射**：每个网格点匹配最近的地铁站（含线路信息），去重后保留唯一候选
4. **并发评估**：调用高德路线 API 计算每人到每个候选点的真实通勤时间
5. **排序输出**：按优化策略排序，返回 Top 5

### 旅行路线优化

带时间窗约束的多日行程调度问题（VRPTW 变体）：

- **≤10 目的地**：DP 枚举所有排列 + 时间窗可行性剪枝
- **\>10 目的地**：贪心最近邻 + 2-opt 局部搜索
- 10 秒超时保护，超时返回当前最优可行解

---

## 📄 License

[MIT](LICENSE)
