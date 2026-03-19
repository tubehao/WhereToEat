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
]
