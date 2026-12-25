// Package model 拓扑图数据实体
package model

import "time"

// Topology 拓扑图实体
type Topology struct {
	ID        int64     `json:"id"`
	Title     string    `json:"title"`
	Content   *Canvas   `json:"content"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

// Canvas 画布内容：设备 + 链路
type Canvas struct {
	Color   string    `json:"color,omitempty"` // 统一设备颜色（空 = 默认黑白）
	Devices []*Device `json:"devices"`
	Links   []*Link   `json:"links"`
}

// Device 网络设备节点
type Device struct {
	ID    string  `json:"id"`              // 唯一 id，如 "d_xxxx"
	Type  string  `json:"type"`            // router/switch/firewall/server/pc/laptop/cloud/db/ap/phone/printer/internet
	Label string  `json:"label"`           // 设备名称
	IP    string  `json:"ip,omitempty"`    // 管理 IP（可选）
	X     float64 `json:"x"`               // 画布坐标
	Y     float64 `json:"y"`
}

// Link 设备间链路
type Link struct {
	ID    string `json:"id"`
	From  string `json:"from"`            // 源设备 id
	To    string `json:"to"`              // 目标设备 id
	Type  string `json:"type,omitempty"`  // ethernet/fiber/wireless/serial
	Label string `json:"label,omitempty"` // 链路标注（如接口名）
}
