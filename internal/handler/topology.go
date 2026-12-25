// Package handler 拓扑图 REST API
package handler

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"strconv"

	"topo/internal/db"
	"topo/internal/model"
	"topo/internal/router"
)

// TopologyHandler 拓扑图接口
type TopologyHandler struct {
	repo *db.TopologyRepo
}

// NewTopologyHandler 构造
func NewTopologyHandler() *TopologyHandler {
	return &TopologyHandler{repo: db.NewTopologyRepo()}
}

// Register 注册路由
func (h *TopologyHandler) Register(r *router.Router) {
	r.GET("/api/health", h.health)
	r.GET("/api/topologies", h.list)
	r.POST("/api/topologies", h.create)
	r.GET("/api/topologies/:id", h.get)
	r.PUT("/api/topologies/:id", h.update)
	r.DELETE("/api/topologies/:id", h.remove)
}

func (h *TopologyHandler) health(w http.ResponseWriter, _ *http.Request, _ router.Params) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

// list GET /api/topologies
func (h *TopologyHandler) list(w http.ResponseWriter, _ *http.Request, _ router.Params) {
	list, err := h.repo.List()
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	if list == nil {
		list = []*model.Topology{}
	}
	writeJSON(w, http.StatusOK, list)
}

// create POST /api/topologies  {title}
func (h *TopologyHandler) create(w http.ResponseWriter, r *http.Request, _ router.Params) {
	var body struct {
		Title string `json:"title"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "请求体格式错误")
		return
	}
	if body.Title == "" {
		body.Title = "新建拓扑"
	}
	t := &model.Topology{
		Title:   body.Title,
		Content: &model.Canvas{Devices: []*model.Device{}, Links: []*model.Link{}},
	}
	if err := h.repo.Create(t); err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, t)
}

// get GET /api/topologies/:id
func (h *TopologyHandler) get(w http.ResponseWriter, _ *http.Request, p router.Params) {
	id, err := strconv.ParseInt(p["id"], 10, 64)
	if err != nil {
		writeErr(w, http.StatusBadRequest, "无效的 id")
		return
	}
	t, err := h.repo.Get(id)
	if errors.Is(err, db.ErrNotFound) {
		writeErr(w, http.StatusNotFound, "拓扑图不存在")
		return
	}
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, t)
}

// update PUT /api/topologies/:id  {title, content:{devices,links}}
func (h *TopologyHandler) update(w http.ResponseWriter, r *http.Request, p router.Params) {
	id, err := strconv.ParseInt(p["id"], 10, 64)
	if err != nil {
		writeErr(w, http.StatusBadRequest, "无效的 id")
		return
	}
	var body model.Topology
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		writeErr(w, http.StatusBadRequest, "请求体格式错误")
		return
	}
	if body.Content == nil {
		body.Content = &model.Canvas{}
	}
	t := &model.Topology{
		ID:      id,
		Title:   body.Title,
		Content: body.Content,
	}
	if t.Title == "" {
		t.Title = "新建拓扑"
	}
	if err := h.repo.Update(t); errors.Is(err, db.ErrNotFound) {
		writeErr(w, http.StatusNotFound, "拓扑图不存在")
		return
	} else if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, t)
}

// remove DELETE /api/topologies/:id
func (h *TopologyHandler) remove(w http.ResponseWriter, _ *http.Request, p router.Params) {
	id, err := strconv.ParseInt(p["id"], 10, 64)
	if err != nil {
		writeErr(w, http.StatusBadRequest, "无效的 id")
		return
	}
	if err := h.repo.Delete(id); errors.Is(err, db.ErrNotFound) {
		writeErr(w, http.StatusNotFound, "拓扑图不存在")
		return
	} else if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

// writeJSON 输出 JSON 响应
func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

// writeErr 输出错误响应
func writeErr(w http.ResponseWriter, status int, msg string) {
	log.Printf("API error [%d]: %s", status, msg)
	writeJSON(w, status, map[string]string{"error": msg})
}
