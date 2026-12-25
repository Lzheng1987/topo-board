// Package main 入口：内嵌 HTML、中间件、SQLite 数据库，启动 HTTP 服务（端口 10001）
package main

import (
	"context"
	"embed"
	"flag"
	"io/fs"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"topo/internal/db"
	"topo/internal/handler"
	"topo/internal/mcp"
	"topo/internal/middleware"
	"topo/internal/router"
)

//go:embed all:web
var webFS embed.FS

func main() {
	addr := flag.String("addr", ":10001", "HTTP 监听地址")
	dbPath := flag.String("db", "topo.db", "SQLite 数据库文件路径")
	flag.Parse()

	// 1. 打开内嵌数据库
	if err := db.Open(*dbPath); err != nil {
		log.Fatalf("打开数据库失败: %v", err)
	}
	defer db.Close()
	log.Printf("数据库已就绪: %s", *dbPath)

	// 2. 路由注册
	r := router.New()
	handler.NewTopologyHandler().Register(r)
	mcpServer := mcp.NewServer()
	mcpServer.Register(r)

	// 3. 静态资源（前端 HTML/CSS/JS 通过 go:embed 提供）
	staticFS, err := fs.Sub(webFS, "web")
	if err != nil {
		log.Fatalf("静态资源初始化失败: %v", err)
	}
	fileServer := http.FileServer(http.FS(staticFS))

	// 4. 组装中间件链
	chain := middleware.Chain(
		middleware.Recover(log.Default()),
		middleware.Logger(log.Default()),
		middleware.CORS,
	)

	mux := http.NewServeMux()
	// API 路由
	mux.Handle("/api/", r)
	// MCP 服务（SSE 传输）
	mux.Handle("/mcp/", r)
	// 静态资源：/static/* 对应 web/ 下文件
	mux.Handle("/static/", http.StripPrefix("/static/", fileServer))
	// 根路径返回 index.html（直接从内嵌 FS 读取，避免重定向）
	mux.HandleFunc("/", func(w http.ResponseWriter, req *http.Request) {
		if req.URL.Path != "/" {
			http.NotFound(w, req)
			return
		}
		data, err := fs.ReadFile(staticFS, "index.html")
		if err != nil {
			http.Error(w, "index.html not found", http.StatusInternalServerError)
			return
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		_, _ = w.Write(data)
	})

	server := &http.Server{
		Addr:    *addr,
		Handler: chain(mux),
		// WriteTimeout 必须为 0：/mcp/sse 是长连接，写超时会掐断 SSE 流
		ReadTimeout:  15 * time.Second,
		IdleTimeout:  120 * time.Second,
	}

	// 5. 优雅启停
	go func() {
		log.Printf("拓扑图绘制工具已启动: http://localhost%s", *addr)
		if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("服务启动失败: %v", err)
		}
	}()

	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit
	log.Println("正在关闭服务...")

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := server.Shutdown(ctx); err != nil {
		log.Printf("强制关闭: %v", err)
	}
	log.Println("服务已退出")
}
