// Package mcp 提供 MCP (Model Context Protocol) 服务端，SSE 传输：
//   - GET  /mcp/sse                 建立 SSE 长连接，下发 endpoint 事件（含 sessionId）
//   - POST /mcp/message?sessionId=x 接收 JSON-RPC 请求，响应经 SSE 流回推
//
// 暴露 5 个工具：list_topologies / get_topology / create_topology /
// update_topology / delete_topology，直接操作内嵌 SQLite。
package mcp

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"strconv"
	"sync"
	"time"

	"topo/internal/db"
	"topo/internal/model"
	"topo/internal/router"
)

const protocolVersion = "2024-11-05"
const serverName = "topo"
const serverVersion = "1.0.0"

// Server MCP 服务端
type Server struct {
	repo *db.TopologyRepo

	mu       sync.Mutex
	sessions map[string]chan []byte
}

// NewServer 构造
func NewServer() *Server {
	return &Server{
		repo:     db.NewTopologyRepo(),
		sessions: make(map[string]chan []byte),
	}
}

// Register 注册路由
func (s *Server) Register(r *router.Router) {
	r.GET("/mcp/sse", s.handleSSE)
	r.POST("/mcp/message", s.handleMessage)
}

// ---------- JSON-RPC 类型 ----------

type rpcRequest struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id"`
	Method  string          `json:"method"`
	Params  json.RawMessage `json:"params"`
}

type rpcError struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
}

type rpcResponse struct {
	JSONRPC string          `json:"jsonrpc"`
	ID      json.RawMessage `json:"id"`
	Result  any             `json:"result,omitempty"`
	Error   *rpcError       `json:"error,omitempty"`
}

// ---------- SSE 端点 ----------

func (s *Server) handleSSE(w http.ResponseWriter, r *http.Request, _ router.Params) {
	flusher, ok := w.(http.Flusher)
	if !ok {
		http.Error(w, "streaming unsupported", http.StatusInternalServerError)
		return
	}

	id := newID()
	ch := make(chan []byte, 32)
	s.mu.Lock()
	s.sessions[id] = ch
	s.mu.Unlock()
	defer func() {
		s.mu.Lock()
		delete(s.sessions, id)
		s.mu.Unlock()
		log.Printf("MCP 会话已断开: %s", id)
	}()

	w.Header().Set("Content-Type", "text/event-stream; charset=utf-8")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("Connection", "keep-alive")
	w.Header().Set("X-Accel-Buffering", "no")

	// 首条事件：告知客户端消息提交端点
	fmt.Fprintf(w, "event: endpoint\ndata: /mcp/message?sessionId=%s\n\n", id)
	flusher.Flush()
	log.Printf("MCP 会话已建立: %s", id)

	keepAlive := time.NewTicker(20 * time.Second)
	defer keepAlive.Stop()

	for {
		select {
		case <-r.Context().Done():
			return
		case <-keepAlive.C:
			fmt.Fprint(w, ": ping\n\n")
			flusher.Flush()
		case msg := <-ch:
			w.Write(msg)
			flusher.Flush()
		}
	}
}

// ---------- 消息提交端点 ----------

func (s *Server) handleMessage(w http.ResponseWriter, r *http.Request, _ router.Params) {
	sessionID := r.URL.Query().Get("sessionId")
	if sessionID == "" {
		http.Error(w, "缺少 sessionId", http.StatusBadRequest)
		return
	}
	s.mu.Lock()
	ch, ok := s.sessions[sessionID]
	s.mu.Unlock()
	if !ok {
		http.Error(w, "会话不存在或已断开", http.StatusNotFound)
		return
	}

	var req rpcRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "JSON 解析失败", http.StatusBadRequest)
		return
	}

	// 通知类请求（无 id）无需响应
	if len(req.ID) == 0 || string(req.ID) == "null" {
		w.WriteHeader(http.StatusAccepted)
		return
	}

	resp := s.dispatch(&req)
	data, err := json.Marshal(resp)
	if err != nil {
		log.Printf("MCP 响应序列化失败: %v", err)
		w.WriteHeader(http.StatusInternalServerError)
		return
	}
	payload := append([]byte("event: message\ndata: "), data...)
	payload = append(payload, []byte("\n\n")...)

	select {
	case ch <- payload:
	default:
		log.Printf("MCP 会话 %s 队列已满，丢弃响应", sessionID)
	}
	w.WriteHeader(http.StatusAccepted)
}

// ---------- 请求分发 ----------

func (s *Server) dispatch(req *rpcRequest) *rpcResponse {
	switch req.Method {
	case "initialize":
		return ok(req.ID, map[string]any{
			"protocolVersion": protocolVersion,
			"capabilities":    map[string]any{"tools": map[string]any{}},
			"serverInfo": map[string]any{
				"name":    serverName,
				"title":   "网络拓扑图绘制工具",
				"version": serverVersion,
			},
		})
	case "ping":
		return ok(req.ID, map[string]any{})
	case "tools/list":
		return ok(req.ID, map[string]any{"tools": toolDefinitions()})
	case "tools/call":
		return s.callTool(req)
	default:
		return errResp(req.ID, -32601, "方法不存在: "+req.Method)
	}
}

func (s *Server) callTool(req *rpcRequest) *rpcResponse {
	var params struct {
		Name      string          `json:"name"`
		Arguments json.RawMessage `json:"arguments"`
	}
	if err := json.Unmarshal(req.Params, &params); err != nil {
		return errResp(req.ID, -32602, "参数解析失败: "+err.Error())
	}

	var args map[string]any
	if len(params.Arguments) > 0 {
		if err := json.Unmarshal(params.Arguments, &args); err != nil {
			return errResp(req.ID, -32602, "arguments 解析失败: "+err.Error())
		}
	}

	text, callErr := s.execTool(params.Name, args)
	if callErr != nil {
		return ok(req.ID, map[string]any{
			"content": []map[string]any{{"type": "text", "text": "错误: " + callErr.Error()}},
			"isError": true,
		})
	}
	return ok(req.ID, map[string]any{
		"content": []map[string]any{{"type": "text", "text": text}},
	})
}

// ---------- 工具定义 ----------

func str(m map[string]any, key string) string {
	if v, ok := m[key].(string); ok {
		return v
	}
	return ""
}

func strArray(defs []toolDef) []map[string]any {
	out := make([]map[string]any, len(defs))
	for i, d := range defs {
		out[i] = map[string]any{
			"name":        d.Name,
			"description": d.Description,
			"inputSchema": d.InputSchema,
		}
	}
	return out
}

type toolDef struct {
	Name        string
	Description string
	InputSchema map[string]any
}

func toolDefinitions() []map[string]any {
	defs := []toolDef{
		{
			Name:        "list_topologies",
			Description: "列出所有拓扑图（返回 id、标题、更新时间，按最近更新排序）",
			InputSchema: map[string]any{"type": "object", "properties": map[string]any{}},
		},
		{
			Name:        "get_topology",
			Description: "获取单个拓扑图完整内容（设备、链路、颜色）",
			InputSchema: map[string]any{
				"type": "object",
				"properties": map[string]any{
					"id": map[string]any{"type": "integer", "description": "拓扑图 id"},
				},
				"required": []string{"id"},
			},
		},
		{
			Name:        "create_topology",
			Description: "新建拓扑图，可同时写入内容",
			InputSchema: map[string]any{
				"type": "object",
				"properties": map[string]any{
					"title":       map[string]any{"type": "string", "description": "拓扑图标题"},
					"content_json": map[string]any{"type": "string", "description": "可选。拓扑内容 JSON 字符串，格式如 {\"color\":\"#546e7a\",\"devices\":[{\"id\":\"d_1\",\"type\":\"router\",\"label\":\"核心路由\",\"ip\":\"10.0.0.1\",\"x\":400,\"y\":200}],\"links\":[{\"id\":\"l_1\",\"from\":\"d_1\",\"to\":\"d_2\",\"type\":\"ethernet\",\"label\":\"GE0/0/1\"}]}。设备 type 可选：router/switch/firewall/server/pc/laptop/cloud/database/ap/phone/printer/internet/modem/camera/storage/lb/sensor/tv；链路 type 可选：ethernet(网线)/fiber(光纤)/wireless(无线)/serial(串口)"},
				},
				"required": []string{"title"},
			},
		},
		{
			Name:        "update_topology",
			Description: "更新拓扑图（整体替换标题与内容，请先 get_topology 再修改）",
			InputSchema: map[string]any{
				"type": "object",
				"properties": map[string]any{
					"id":          map[string]any{"type": "integer", "description": "拓扑图 id"},
					"title":       map[string]any{"type": "string", "description": "新标题"},
					"content_json": map[string]any{"type": "string", "description": "新内容 JSON 字符串，格式同 create_topology"},
				},
				"required": []string{"id"},
			},
		},
		{
			Name:        "delete_topology",
			Description: "删除拓扑图",
			InputSchema: map[string]any{
				"type": "object",
				"properties": map[string]any{
					"id": map[string]any{"type": "integer", "description": "拓扑图 id"},
				},
				"required": []string{"id"},
			},
		},
	}
	return strArray(defs)
}

// ---------- 工具执行 ----------

func (s *Server) execTool(name string, args map[string]any) (string, error) {
	switch name {
	case "list_topologies":
		list, err := s.repo.List()
		if err != nil {
			return "", err
		}
		if list == nil {
			list = []*model.Topology{}
		}
		return marshalText(list)

	case "get_topology":
		id, err := intArg(args, "id")
		if err != nil {
			return "", err
		}
		t, err := s.repo.Get(id)
		if errors.Is(err, db.ErrNotFound) {
			return "", fmt.Errorf("拓扑图 %d 不存在", id)
		}
		if err != nil {
			return "", err
		}
		return marshalText(t)

	case "create_topology":
		title := str(args, "title")
		if title == "" {
			title = "新建拓扑"
		}
		t := &model.Topology{Title: title, Content: &model.Canvas{Devices: []*model.Device{}, Links: []*model.Link{}}}
		if cj := str(args, "content_json"); cj != "" {
			if err := json.Unmarshal([]byte(cj), t.Content); err != nil {
				return "", fmt.Errorf("content_json 解析失败: %w", err)
			}
		}
		if err := s.repo.Create(t); err != nil {
			return "", err
		}
		return fmt.Sprintf("已创建拓扑图 id=%d 标题=%q", t.ID, t.Title), nil

	case "update_topology":
		id, err := intArg(args, "id")
		if err != nil {
			return "", err
		}
		t := &model.Topology{ID: id, Title: str(args, "title"), Content: &model.Canvas{}}
		if t.Title == "" {
			t.Title = "新建拓扑"
		}
		if cj := str(args, "content_json"); cj != "" {
			if err := json.Unmarshal([]byte(cj), t.Content); err != nil {
				return "", fmt.Errorf("content_json 解析失败: %w", err)
			}
		}
		if err := s.repo.Update(t); errors.Is(err, db.ErrNotFound) {
			return "", fmt.Errorf("拓扑图 %d 不存在", id)
		} else if err != nil {
			return "", err
		}
		return fmt.Sprintf("已更新拓扑图 id=%d 标题=%q", id, t.Title), nil

	case "delete_topology":
		id, err := intArg(args, "id")
		if err != nil {
			return "", err
		}
		if err := s.repo.Delete(id); errors.Is(err, db.ErrNotFound) {
			return "", fmt.Errorf("拓扑图 %d 不存在", id)
		} else if err != nil {
			return "", err
		}
		return fmt.Sprintf("已删除拓扑图 id=%d", id), nil

	default:
		return "", fmt.Errorf("未知工具: %s", name)
	}
}

// ---------- 辅助 ----------

func intArg(args map[string]any, key string) (int64, error) {
	v, ok := args[key]
	if !ok {
		return 0, fmt.Errorf("缺少参数: %s", key)
	}
	switch n := v.(type) {
	case float64:
		return int64(n), nil
	case string:
		return strconv.ParseInt(n, 10, 64)
	default:
		return 0, fmt.Errorf("参数 %s 应为整数", key)
	}
}

func marshalText(v any) (string, error) {
	data, err := json.MarshalIndent(v, "", "  ")
	if err != nil {
		return "", err
	}
	return string(data), nil
}

func ok(id json.RawMessage, result any) *rpcResponse {
	return &rpcResponse{JSONRPC: "2.0", ID: id, Result: result}
}

func errResp(id json.RawMessage, code int, msg string) *rpcResponse {
	return &rpcResponse{JSONRPC: "2.0", ID: id, Error: &rpcError{Code: code, Message: msg}}
}

func newID() string {
	b := make([]byte, 12)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}
