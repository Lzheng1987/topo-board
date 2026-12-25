package db

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"topo/internal/model"
)

// ErrNotFound 未找到
var ErrNotFound = errors.New("not found")

// TopologyRepo 拓扑图数据访问
type TopologyRepo struct {
	db *sql.DB
}

// NewTopologyRepo 构造仓储
func NewTopologyRepo() *TopologyRepo {
	return &TopologyRepo{db: DB}
}

// Create 创建拓扑图
func (r *TopologyRepo) Create(t *model.Topology) error {
	content, err := json.Marshal(t.Content)
	if err != nil {
		return err
	}
	now := time.Now()
	res, err := r.db.Exec(
		`INSERT INTO topologies (title, content, created_at, updated_at) VALUES (?, ?, ?, ?)`,
		t.Title, string(content), now, now,
	)
	if err != nil {
		return fmt.Errorf("insert topology: %w", err)
	}
	t.ID, _ = res.LastInsertId()
	t.CreatedAt = now
	t.UpdatedAt = now
	return nil
}

// Get 获取单个拓扑图
func (r *TopologyRepo) Get(id int64) (*model.Topology, error) {
	t := &model.Topology{Content: &model.Canvas{}}
	var content, createdAt, updatedAt string
	err := r.db.QueryRow(
		`SELECT id, title, content, created_at, updated_at FROM topologies WHERE id = ?`, id,
	).Scan(&t.ID, &t.Title, &content, &createdAt, &updatedAt)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	_ = json.Unmarshal([]byte(content), t.Content)
	if t.Content == nil {
		t.Content = &model.Canvas{}
	}
	t.CreatedAt, _ = time.Parse("2006-01-02 15:04:05", createdAt)
	t.UpdatedAt, _ = time.Parse("2006-01-02 15:04:05", updatedAt)
	return t, nil
}

// List 列表（按最近更新排序）
func (r *TopologyRepo) List() ([]*model.Topology, error) {
	rows, err := r.db.Query(
		`SELECT id, title, created_at, updated_at FROM topologies ORDER BY updated_at DESC`,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var list []*model.Topology
	for rows.Next() {
		t := &model.Topology{}
		var createdAt, updatedAt string
		if err := rows.Scan(&t.ID, &t.Title, &createdAt, &updatedAt); err != nil {
			return nil, err
		}
		t.CreatedAt, _ = time.Parse("2006-01-02 15:04:05", createdAt)
		t.UpdatedAt, _ = time.Parse("2006-01-02 15:04:05", updatedAt)
		list = append(list, t)
	}
	return list, nil
}

// Update 更新拓扑图
func (r *TopologyRepo) Update(t *model.Topology) error {
	content, err := json.Marshal(t.Content)
	if err != nil {
		return err
	}
	now := time.Now()
	res, err := r.db.Exec(
		`UPDATE topologies SET title = ?, content = ?, updated_at = ? WHERE id = ?`,
		t.Title, string(content), now, t.ID,
	)
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return ErrNotFound
	}
	t.UpdatedAt = now
	return nil
}

// Delete 删除拓扑图
func (r *TopologyRepo) Delete(id int64) error {
	res, err := r.db.Exec(`DELETE FROM topologies WHERE id = ?`, id)
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return ErrNotFound
	}
	return nil
}
