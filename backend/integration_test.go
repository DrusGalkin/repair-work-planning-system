package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/redis/go-redis/v9"
)

// Run against a dedicated test database; every run creates and removes its own schema.
func TestIntegration(t *testing.T) {
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("TEST_DATABASE_URL is not set")
	}
	pool, err := pgxpool.New(ctx, dsn)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	schemaName := fmt.Sprintf("test_%d", time.Now().UnixNano())
	if _, err = pool.Exec(ctx, "CREATE SCHEMA "+schemaName); err != nil {
		t.Fatal(err)
	}
	defer pool.Exec(ctx, "DROP SCHEMA "+schemaName+" CASCADE")
	config, err := pgxpool.ParseConfig(dsn)
	if err != nil {
		t.Fatal(err)
	}
	config.ConnConfig.RuntimeParams["search_path"] = schemaName
	db, err := pgxpool.NewWithConfig(ctx, config)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close()
	sql, _ := schema.ReadFile("schema.sql")
	if _, err = db.Exec(ctx, string(sql)); err != nil {
		t.Fatal(err)
	}
	opt, err := redis.ParseURL(env("TEST_REDIS_URL", "redis://localhost:56379/0"))
	if err != nil {
		t.Fatal(err)
	}
	rc := redis.NewClient(opt)
	defer rc.Close()
	modelCalls := 0
	model := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		modelCalls++
		var body struct {
			Messages []message `json:"messages"`
			Stream   bool      `json:"stream"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Error(err)
		}
		if body.Stream || len(body.Messages) < 2 || !strings.Contains(body.Messages[0].Content, "Ривер Парк") {
			t.Error("Ollama must receive project context and non-streaming request")
		}
		json.NewEncoder(w).Encode(map[string]any{"message": message{Role: "assistant", Content: "Следующий этап — укладка керамогранита."}})
	}))
	defer model.Close()
	t.Setenv("OLLAMA_URL", model.URL)
	s := &server{db: db, redis: rc, http: &http.Client{Timeout: 5 * time.Second}}
	if err = s.seed(); err != nil {
		t.Fatal(err)
	}
	if err = s.seed(); err != nil {
		t.Fatalf("Seed must be idempotent: %v", err)
	}
	if err = s.seedTeam(); err != nil {
		t.Fatal(err)
	}
	app := s.app()
	request := func(method, path, body string, cookie *http.Cookie, want int) ([]byte, []*http.Cookie) {
		t.Helper()
		req := httptest.NewRequest(method, "http://localhost"+path, bytes.NewBufferString(body))
		req.Header.Set("Content-Type", "application/json")
		if cookie != nil {
			req.AddCookie(cookie)
		}
		resp, err := app.Test(req, 10000)
		if err != nil {
			t.Fatal(err)
		}
		defer resp.Body.Close()
		raw, _ := io.ReadAll(resp.Body)
		if resp.StatusCode != want {
			t.Fatalf("%s %s: got %d, want %d: %s", method, path, resp.StatusCode, want, raw)
		}
		return raw, resp.Cookies()
	}
	request("GET", "/api/health", "", nil, 200)
	request("GET", "/api/projects", "", nil, 401)
	request("POST", "/api/login", `{"email":"manager@kontur.local","password":"bad"}`, nil, 401)
	_, cookies := request("POST", "/api/login", `{"email":"manager@kontur.local","password":"Kontur2026!"}`, nil, 200)
	managerCookie := cookies[0]
	if !managerCookie.HttpOnly || managerCookie.SameSite != http.SameSiteStrictMode {
		t.Fatal("Session cookie flags missing")
	}
	raw, _ := request("GET", "/api/projects", "", managerCookie, 200)
	var ps []map[string]any
	if json.Unmarshal(raw, &ps) != nil || len(ps) != 3 {
		t.Fatalf("Expected 3 seeded projects: %s", raw)
	}
	request("GET", "/api/projects/1/tasks", "", managerCookie, 200)
	raw, _ = request("POST", "/api/projects", `{"name":"Закрытый объект","address":"Тестовый адрес","type":"Офис","area":42,"budget":100000,"start_date":"2026-11-01","end_date":"2026-12-01"}`, managerCookie, 201)
	var created struct {
		ID int `json:"id"`
	}
	json.Unmarshal(raw, &created)
	request("POST", "/api/projects/1/tasks", `{"title":"Ошибка дат","assignee":"Тест","start_date":"2026-12-01","end_date":"2026-11-01","cost":0}`, managerCookie, 400)
	raw, _ = request("POST", "/api/projects/1/tasks", `{"title":"Новая работа","stage":"Инженерия","assignee":"Тест","start_date":"2026-11-01","end_date":"2026-12-01","cost":100}`, managerCookie, 201)
	var task struct {
		ID int `json:"id"`
	}
	json.Unmarshal(raw, &task)
	request("PATCH", fmt.Sprintf("/api/projects/1/tasks/%d", task.ID), `{"status":"done","progress":15}`, managerCookie, 204)
	var actual int
	if err = db.QueryRow(ctx, "SELECT progress FROM tasks WHERE id=$1", task.ID).Scan(&actual); err != nil || actual != 100 {
		t.Fatal("Completed task must have 100% progress")
	}
	request("POST", "/api/projects/1/tasks", `{"title":"Приоритет","stage":"Отделка","assignee":"Тест","start_date":"2026-11-01","end_date":"2026-12-01","priority":"critical"}`, managerCookie, 400)
	raw, _ = request("POST", "/api/projects/1/tasks", `{"title":"Задание мастеру","stage":"Чистовая отделка","assignee":"Тест","start_date":"2026-11-01","end_date":"2026-12-01","priority":"high","room":"Кухня","description":"Подготовить образец и согласовать цвет"}`, managerCookie, 201)
	var assigned struct {
		ID int `json:"id"`
	}
	json.Unmarshal(raw, &assigned)
	var masterID int
	if err = db.QueryRow(ctx, "SELECT id FROM users WHERE email='master@kontur.local'").Scan(&masterID); err != nil {
		t.Fatal(err)
	}
	request("PATCH", fmt.Sprintf("/api/projects/1/tasks/%d/assignment", assigned.ID), fmt.Sprintf(`{"assignee_id":%d}`, masterID), managerCookie, 204)
	request("PATCH", fmt.Sprintf("/api/projects/%d/tasks/%d/assignment", created.ID, assigned.ID), fmt.Sprintf(`{"assignee_id":%d}`, masterID), managerCookie, 404)
	_, cookies = request("POST", "/api/login", `{"email":"master@kontur.local","password":"Kontur2026!"}`, nil, 200)
	masterCookie := cookies[0]
	request("PATCH", "/api/projects/1/defects/1", `{"status":"accepted"}`, masterCookie, 403)
	request("PATCH", "/api/projects/1/defects/1", `{"status":"open"}`, masterCookie, 403)
	raw, _ = request("GET", "/api/projects/1/tasks", "", masterCookie, 200)
	if !strings.Contains(string(raw), `"priority": "high"`) || !strings.Contains(string(raw), "Подготовить образец") || !strings.Contains(string(raw), "Кухня") {
		t.Fatalf("Task details missing: %s", raw)
	}
	request("PATCH", fmt.Sprintf("/api/projects/1/tasks/%d", assigned.ID), `{"status":"active","progress":40}`, masterCookie, 204)
	request("PATCH", fmt.Sprintf("/api/projects/1/tasks/%d", assigned.ID), `{"status":"active","progress":40,"priority":"low"}`, masterCookie, 403)
	request("PATCH", fmt.Sprintf("/api/projects/1/tasks/%d", assigned.ID), `{"status":"active","progress":40,"priority":"low","room":"Санузел","description":"Обновлённое задание"}`, managerCookie, 204)
	var updatedRoom, updatedPriority string
	if err = db.QueryRow(ctx, "SELECT room,priority FROM tasks WHERE id=$1", assigned.ID).Scan(&updatedRoom, &updatedPriority); err != nil || updatedRoom != "Санузел" || updatedPriority != "low" {
		t.Fatal("Task metadata not updated")
	}
	request("PATCH", fmt.Sprintf("/api/projects/1/tasks/%d", task.ID), `{"status":"active","progress":50}`, masterCookie, 404)
	request("PATCH", fmt.Sprintf("/api/projects/1/tasks/%d", assigned.ID), `{"status":"done","progress":100}`, masterCookie, 403)
	request("PATCH", fmt.Sprintf("/api/projects/1/tasks/%d", assigned.ID), `{"status":"review","progress":100}`, masterCookie, 204)
	request("PATCH", fmt.Sprintf("/api/projects/1/tasks/%d", assigned.ID), `{"status":"done","progress":100}`, managerCookie, 204)
	request("PATCH", fmt.Sprintf("/api/projects/1/tasks/%d", assigned.ID), `{"status":"active","progress":50}`, masterCookie, 404)
	request("POST", "/api/projects/1/team-chat", `{"content":"Образец по задаче готов"}`, masterCookie, 204)
	raw, _ = request("GET", "/api/projects/1/team-chat", "", managerCookie, 200)
	if !strings.Contains(string(raw), "Образец по задаче готов") {
		t.Fatal("Team chat must be shared with manager")
	}
	request("GET", fmt.Sprintf("/api/projects/%d/team-chat", created.ID), "", masterCookie, 404)
	request("POST", "/api/projects/1/needs", `{"title":"Плитка","category":"Материалы","quantity":"12 м²","due_date":"2026-12-01"}`, managerCookie, 204)
	var needID int
	if err = db.QueryRow(ctx, "SELECT id FROM object_needs WHERE title='Плитка'").Scan(&needID); err != nil {
		t.Fatal(err)
	}
	request("PATCH", fmt.Sprintf("/api/projects/1/needs/%d", needID), `{"ready":true}`, managerCookie, 204)
	request("PATCH", fmt.Sprintf("/api/projects/1/needs/%d", needID), `{"quantity":"15 м²","due_date":""}`, managerCookie, 204)
	var needQuantity string
	var dueEmpty, stillReady bool
	if err = db.QueryRow(ctx, "SELECT quantity,due_date IS NULL,ready FROM object_needs WHERE id=$1", needID).Scan(&needQuantity, &dueEmpty, &stillReady); err != nil || needQuantity != "15 м²" || !dueEmpty || !stillReady {
		t.Fatal("Partial need update lost fields or did not clear due date")
	}
	request("PATCH", fmt.Sprintf("/api/projects/1/needs/%d", needID), `{"due_date":"2026-99-01"}`, managerCookie, 400)
	request("PATCH", fmt.Sprintf("/api/projects/%d/needs/%d", created.ID, needID), `{"ready":false}`, managerCookie, 404)
	request("PATCH", fmt.Sprintf("/api/projects/1/needs/%d", needID), `{"ready":false}`, masterCookie, 403)
	request("GET", "/api/projects/1/needs", "", masterCookie, 200)
	_, cookies = request("POST", "/api/login", `{"email":"client@kontur.local","password":"Kontur2026!"}`, nil, 200)
	clientCookie := cookies[0]
	request("GET", "/api/projects/1/team-chat", "", clientCookie, 403)
	request("POST", "/api/projects/1/team-chat", `{"content":"Тест"}`, clientCookie, 403)
	request("GET", "/api/projects/1/team", "", clientCookie, 403)
	request("POST", "/api/projects/1/needs", `{"title":"Тест"}`, clientCookie, 403)
	raw, _ = request("GET", "/api/projects", "", clientCookie, 200)
	json.Unmarshal(raw, &ps)
	if len(ps) != 3 {
		t.Fatal("Client must only see assigned projects")
	}
	request("GET", fmt.Sprintf("/api/projects/%d/tasks", created.ID), "", clientCookie, 404)
	request("POST", "/api/projects", `{}`, clientCookie, 403)
	request("PATCH", fmt.Sprintf("/api/projects/1/tasks/%d", task.ID), `{"status":"done","progress":100}`, clientCookie, 403)
	request("GET", "/api/users", "", clientCookie, 403)
	request("POST", "/api/projects/1/defects", `{"title":"Тестовое замечание","room":"Кухня","priority":"high"}`, clientCookie, 201)
	request("POST", "/api/projects/1/messages", `{"content":"Что дальше?"}`, clientCookie, 200)
	if modelCalls != 1 {
		t.Fatal("Ollama was not called")
	}
	raw, _ = request("GET", "/api/projects/1/messages", "", clientCookie, 200)
	var ms []message
	json.Unmarshal(raw, &ms)
	if len(ms) != 2 {
		t.Fatalf("Expected saved chat pair: %s", raw)
	}
	raw, _ = request("GET", "/api/projects/1/messages", "", managerCookie, 200)
	if string(raw) != "[]" {
		t.Fatal("Chats must be private per user")
	}
	t.Setenv("OLLAMA_URL", "http://127.0.0.1:1")
	request("POST", "/api/projects/1/messages", `{"content":"Повторить"}`, clientCookie, 503)
	var count int
	db.QueryRow(ctx, "SELECT count(*) FROM messages").Scan(&count)
	if count != 2 {
		t.Fatal("Failed model calls must not append messages")
	}
	request("POST", "/api/logout", `{}`, clientCookie, 204)
	request("GET", "/api/me", "", clientCookie, 401)
}
