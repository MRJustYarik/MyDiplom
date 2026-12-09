package main

import (
	"database/sql"
	"log"

	"github.com/gin-gonic/gin"
	_ "github.com/mattn/go-sqlite3"
)

var db *sql.DB

type Task struct {
	ID    int    `json:"id"`
	Title string `json:"title"`
	Cells string `json:"cells"`
}

// Вспомогательная функция: получаем имя пользователя из куки
func getUser(c *gin.Context) (string, bool) {
	username, err := c.Cookie("user_session")
	if err != nil || username == "" {
		return "", false
	}
	return username, true
}

func main() {
	var err error
	db, err = sql.Open("sqlite3", "./tasks.db")
	if err != nil {
		log.Fatal(err)
	}
	defer db.Close()

	initDB()

	r := gin.Default()
	r.Static("/static", "./static")

	// --- АУТЕНТИФИКАЦИЯ ---
	r.POST("/api/login", func(c *gin.Context) {
		var json struct {
			Username string `json:"username"`
			Password string `json:"password"`
		}
		if err := c.ShouldBindJSON(&json); err != nil {
			c.JSON(400, gin.H{"error": "Неверный формат"})
			return
		}

		if json.Username != "" && json.Password != "" {
			c.SetCookie("user_session", json.Username, 3600*24, "/", "localhost", false, true)
			c.JSON(200, gin.H{"status": "ok", "message": "Успешный вход"})
		} else {
			c.JSON(401, gin.H{"error": "Введите логин и пароль"})
		}
	})

	r.GET("/api/me", func(c *gin.Context) {
		username, ok := getUser(c)
		if !ok {
			c.JSON(401, gin.H{"error": "Не авторизован"})
			return
		}
		c.JSON(200, gin.H{"username": username})
	})

	r.POST("/api/logout", func(c *gin.Context) {
		c.SetCookie("user_session", "", -1, "/", "localhost", false, true)
		c.JSON(200, gin.H{"status": "ok"})
	})

	// --- API ЗАДАЧ ---

	// 1. Получить задачи ТОЛЬКО текущего пользователя
	r.GET("/api/tasks", func(c *gin.Context) {
		username, ok := getUser(c)
		if !ok {
			c.JSON(401, gin.H{"error": "Не авторизован"})
			return
		}

		rows, err := db.Query("SELECT id, title, cells FROM tasks WHERE user_id = ? ORDER BY id ASC", username)
		if err != nil {
			c.JSON(500, gin.H{"error": err.Error()})
			return
		}
		defer rows.Close()

		tasks := []Task{}
		for rows.Next() {
			var t Task
			rows.Scan(&t.ID, &t.Title, &t.Cells)
			tasks = append(tasks, t)
		}
		c.JSON(200, tasks)
	})

	// 2. Создать задачу для текущего пользователя
	r.POST("/api/tasks", func(c *gin.Context) {
		username, ok := getUser(c)
		if !ok {
			c.JSON(401, gin.H{"error": "Не авторизован"})
			return
		}

		var t Task
		if err := c.ShouldBindJSON(&t); err != nil {
			c.JSON(400, gin.H{"error": err.Error()})
			return
		}
		if t.Cells == "" {
			t.Cells = "empty,empty,empty,empty,empty,empty,empty"
		}

		res, err := db.Exec("INSERT INTO tasks (user_id, title, cells) VALUES (?, ?, ?)", username, t.Title, t.Cells)
		if err != nil {
			c.JSON(500, gin.H{"error": err.Error()})
			return
		}
		id, _ := res.LastInsertId()
		t.ID = int(id)
		c.JSON(200, t)
	})

	// 3. Обновить задачу (только если она принадлежит пользователю)
	r.PUT("/api/tasks/:id", func(c *gin.Context) {
		username, ok := getUser(c)
		if !ok {
			c.JSON(401, gin.H{"error": "Не авторизован"})
			return
		}

		id := c.Param("id")
		var t Task
		if err := c.ShouldBindJSON(&t); err != nil {
			c.JSON(400, gin.H{"error": err.Error()})
			return
		}

		// Проверка, что задача принадлежит этому пользователю
		_, err := db.Exec("UPDATE tasks SET title = ?, cells = ? WHERE id = ? AND user_id = ?", t.Title, t.Cells, id, username)
		if err != nil {
			c.JSON(500, gin.H{"error": err.Error()})
			return
		}
		c.JSON(200, t)
	})

	// 4. Удалить задачу (только если она принадлежит пользователю)
	r.DELETE("/api/tasks/:id", func(c *gin.Context) {
		username, ok := getUser(c)
		if !ok {
			c.JSON(401, gin.H{"error": "Не авторизован"})
			return
		}

		id := c.Param("id")
		_, err := db.Exec("DELETE FROM tasks WHERE id = ? AND user_id = ?", id, username)
		if err != nil {
			c.JSON(500, gin.H{"error": err.Error()})
			return
		}
		c.JSON(200, gin.H{"status": "ok"})
	})

	r.GET("/", func(c *gin.Context) {
		c.File("./static/index.html")
	})

	log.Println("Сервер запущен на порту 8080")
	r.Run(":8080")
}

func initDB() {
	// Удаляем старую таблицу (так как мы меняем тип user_id с INTEGER на TEXT)
	// ВНИМАНИЕ: Это удалит старые задачи для теста. В реальном проекте нужна миграция.
	db.Exec("DROP TABLE IF EXISTS tasks")

	sqlStmt := `
	CREATE TABLE IF NOT EXISTS tasks (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		user_id TEXT, 
		title TEXT,
		cells TEXT
	);
	`
	_, err := db.Exec(sqlStmt)
	if err != nil {
		log.Fatalf("Ошибка создания таблицы: %q: %s\n", err, sqlStmt)
	}
}
