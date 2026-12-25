# 郑同学-网络拓扑画板

一款基于 Go + 原生前端的轻量级网络拓扑图绘制工具。单文件部署，前端资源通过 `go:embed` 内嵌，数据保存在本地 SQLite，同时内置 MCP (Model Context Protocol) 服务端，可供 AI 助手直接读写拓扑图。

## 功能特性

- **60 种网络设备图标**：按网络设备、安全设备、计算存储、终端大屏、安防设备、机房弱电 6 大类分组，支持搜索与分类折叠；拖拽或点击即可放置到画布。
- **4 种链路类型**：网线（实线）、光纤（加粗实线）、无线（虚线）、串口（点划线），支持链路标注（如接口名）。
- **节点编辑**：双击设备或链路编辑名称、管理 IP、标注；右键菜单支持编辑、连线、删除。
- **统一配色**：内置 8 套样式预设（石墨灰、科技蓝、青碧等），一键切换全部设备颜色。
- **画布操作**：自由拖拽移动、拖拽空白平移、滚轮缩放、一键适应窗口。
- **导入导出**：PNG 图片导出、JSON 导入/导出备份。
- **本地持久化**：SQLite 数据库自动建表，支持多张拓扑图的新建、列表、保存、删除。
- **MCP 服务端**：内置 SSE 传输的 MCP 服务，AI 助手可通过 5 个工具直接管理拓扑图。

## 快速开始

### 环境要求

- Go 1.26 及以上（使用纯 Go 的 `modernc.org/sqlite`，无需 CGO 或外部数据库）

### 编译运行

```bash
go mod download
go run .
```

打开浏览器访问：<http://localhost:10001>

也可编译为单个可执行文件后直接运行：

```bash
go build -o topo.exe .
./topo.exe
```

### 启动参数

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `-addr` | `:10001` | HTTP 监听地址 |
| `-db` | `topo.db` | SQLite 数据库文件路径（不存在时自动创建） |

示例：

```bash
go run . -addr :8080 -db ./data/topo.db
```

## 操作说明

| 操作 | 说明 |
| --- | --- |
| 从设备库拖出 / 点击设备 | 在画布添加设备 |
| 拖拽设备 | 移动设备位置 |
| 单击设备 / 链路 | 选中 |
| 双击设备 / 链路 | 编辑名称、IP、标注 |
| 右键设备 / 链路 | 编辑 / 连线 / 删除 |
| 右键设备 → 连线 → 点击目标设备 | 建立链路 |
| 拖拽空白区域 | 平移画布 |
| 鼠标滚轮 | 缩放画布 |
| `Del` / `Backspace` | 删除选中设备或链路 |
| `Esc` | 取消连线 / 取消选择 / 关闭编辑框 |
| `Ctrl` + `S` | 保存拓扑图 |

## REST API

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/health` | 健康检查 |
| `GET` | `/api/topologies` | 列出全部拓扑图 |
| `POST` | `/api/topologies` | 新建拓扑图（body: `{"title": "..."}`） |
| `GET` | `/api/topologies/:id` | 获取单张拓扑图 |
| `PUT` | `/api/topologies/:id` | 更新标题与画布内容 |
| `DELETE` | `/api/topologies/:id` | 删除拓扑图 |

画布内容 JSON 结构：

```json
{
  "color": "#546e7a",
  "devices": [
    { "id": "d_1", "type": "router", "label": "核心路由", "ip": "10.0.0.1", "x": 400, "y": 200 }
  ],
  "links": [
    { "id": "l_1", "from": "d_1", "to": "d_2", "type": "ethernet", "label": "GE0/0/1" }
  ]
}
```

## MCP 接入

程序运行时即暴露 SSE 端点 `http://localhost:10001/mcp/sse`。在客户端 MCP 配置中添加：

```json
{
  "mcpServers": {
    "topo": {
      "type": "sse",
      "url": "http://localhost:10001/mcp/sse"
    }
  }
}
```

可用工具：

| 工具 | 说明 |
| --- | --- |
| `list_topologies` | 列出所有拓扑图 |
| `get_topology` | 获取单张拓扑图完整内容 |
| `create_topology` | 新建拓扑图（可同时写入内容） |
| `update_topology` | 更新拓扑图标题与内容 |
| `delete_topology` | 删除拓扑图 |

AI 通过 MCP 写入的数据会直接落库，无需在页面再次点击「保存」。批量修改前建议先用「导出」做 JSON 备份。

## 项目结构

```text
.
├── main.go                 # 入口：内嵌 web 资源、组装路由与中间件、启动 HTTP 服务
├── go.mod / go.sum         # Go 模块依赖
├── internal/
│   ├── db/                 # SQLite 初始化与拓扑图仓储
│   ├── handler/            # REST API 处理器
│   ├── mcp/                # MCP SSE 服务端与工具定义
│   ├── middleware/         # 日志、Recovery、CORS 中间件
│   ├── model/              # 拓扑图、设备、链路数据模型
│   └── router/             # 轻量路由（支持 :id 路径参数）
└── web/                    # 内嵌前端资源（HTML / CSS / 原生 JS）
    ├── index.html
    ├── css/style.css
    └── js/
        ├── api.js          # REST 接口封装
        ├── icons.js        # 60 种 SVG 设备图标与样式预设
        ├── topo.js         # 画布渲染、连线与交互
        └── app.js          # 应用状态与 UI 逻辑
```

## 开源协议

[MIT License](./LICENSE)
