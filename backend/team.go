package main

import (
	"github.com/gofiber/fiber/v2"
	"golang.org/x/crypto/bcrypt"
	"strings"
)

func (s *server) seedTeam() error {
	hash, err := bcrypt.GenerateFromPassword([]byte("Kontur2026!"), bcrypt.DefaultCost)
	if err != nil {
		return err
	}
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if _, err = tx.Exec(ctx, `INSERT INTO users(name,email,password_hash,role) VALUES ('Артём Белов','master@kontur.local',$1,'master'),('Илья Морозов','electrician@kontur.local',$1,'master') ON CONFLICT(email) DO NOTHING`, string(hash)); err != nil {
		return err
	}
	if _, err = tx.Exec(ctx, `INSERT INTO project_team SELECT p.id,u.id FROM projects p CROSS JOIN users u WHERE p.name='Квартира в ЖК «Ривер Парк»' AND u.email IN ('master@kontur.local','electrician@kontur.local') ON CONFLICT DO NOTHING;
 UPDATE tasks t SET assignee_id=u.id FROM projects p,users u WHERE t.project_id=p.id AND p.name='Квартира в ЖК «Ривер Парк»' AND t.assignee_id IS NULL AND ((t.assignee='Бригада А. Белова' AND u.email='master@kontur.local') OR (t.assignee='Илья Морозов' AND u.email='electrician@kontur.local'));`); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (s *server) staffProject(c *fiber.Ctx) (int, error) {
	id, _ := c.ParamsInt("id")
	if me(c).Role == "client" {
		return id, fail(403, "Раздел доступен сотрудникам объекта")
	}
	return id, s.canAccess(c, id)
}

func (s *server) team(c *fiber.Ctx) error {
	id, err := s.staffProject(c)
	if err != nil {
		return err
	}
	return s.list(c, `SELECT COALESCE(jsonb_agg(x ORDER BY name),'[]') FROM (SELECT u.id,u.name,u.email FROM users u JOIN project_team pt ON pt.user_id=u.id WHERE pt.project_id=$1 AND u.role='master') x`, id)
}

func (s *server) addTeamMember(c *fiber.Ctx) error {
	if err := editor(c); err != nil {
		return err
	}
	id, err := s.staffProject(c)
	if err != nil {
		return err
	}
	var in struct {
		Email string `json:"email"`
	}
	if c.BodyParser(&in) != nil {
		return fail(400, "Укажите почту мастера")
	}
	var uid int
	if err = s.db.QueryRow(ctx, "SELECT id FROM users WHERE email=$1 AND role='master'", strings.ToLower(strings.TrimSpace(in.Email))).Scan(&uid); err != nil {
		return fail(404, "Учетная запись мастера не найдена")
	}
	if _, err = s.db.Exec(ctx, "INSERT INTO project_team(project_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING", id, uid); err != nil {
		return err
	}
	return c.SendStatus(204)
}

func (s *server) assignTask(c *fiber.Ctx) error {
	if err := editor(c); err != nil {
		return err
	}
	id, err := s.staffProject(c)
	if err != nil {
		return err
	}
	tid, _ := c.ParamsInt("tid")
	var in struct {
		AssigneeID int `json:"assignee_id"`
	}
	if c.BodyParser(&in) != nil || in.AssigneeID <= 0 {
		return fail(400, "Выберите мастера из бригады")
	}
	tag, err := s.db.Exec(ctx, `UPDATE tasks t SET assignee_id=u.id,assignee=u.name FROM project_team pt JOIN users u ON u.id=pt.user_id WHERE t.id=$1 AND t.project_id=$2 AND pt.project_id=t.project_id AND u.id=$3 AND u.role='master'`, tid, id, in.AssigneeID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return fail(404, "Работа или мастер не найдены в объекте")
	}
	return c.SendStatus(204)
}

func (s *server) needs(c *fiber.Ctx) error {
	id, _ := c.ParamsInt("id")
	if err := s.canAccess(c, id); err != nil {
		return err
	}
	return s.list(c, `SELECT COALESCE(jsonb_agg(x ORDER BY ready,due_date,id),'[]') FROM (SELECT * FROM object_needs WHERE project_id=$1) x`, id)
}

func (s *server) createNeed(c *fiber.Ctx) error {
	if err := editor(c); err != nil {
		return err
	}
	id, err := s.staffProject(c)
	if err != nil {
		return err
	}
	var in struct {
		Title    string `json:"title"`
		Category string `json:"category"`
		Quantity string `json:"quantity"`
		Due      string `json:"due_date"`
	}
	if c.BodyParser(&in) != nil || strings.TrimSpace(in.Title) == "" || len([]rune(in.Title)) > 180 || len([]rune(in.Quantity)) > 80 || (in.Due != "" && !validDates(in.Due, in.Due)) {
		return fail(400, "Проверьте название, количество и дату")
	}
	switch in.Category {
	case "Материалы", "Инструменты", "Документы", "Решения заказчика":
	default:
		return fail(400, "Выберите категорию")
	}
	_, err = s.db.Exec(ctx, `INSERT INTO object_needs(project_id,title,category,quantity,due_date) VALUES($1,$2,$3,$4,NULLIF($5,'')::date)`, id, strings.TrimSpace(in.Title), in.Category, in.Quantity, in.Due)
	if err != nil {
		return err
	}
	return c.SendStatus(204)
}

func (s *server) updateNeed(c *fiber.Ctx) error {
	if err := editor(c); err != nil {
		return err
	}
	id, err := s.staffProject(c)
	if err != nil {
		return err
	}
	nid, _ := c.ParamsInt("nid")
	var in struct {
		Ready    *bool   `json:"ready"`
		Title    *string `json:"title"`
		Quantity *string `json:"quantity"`
		Category *string `json:"category"`
		Due      *string `json:"due_date"`
	}
	if c.BodyParser(&in) != nil || (in.Ready == nil && in.Title == nil && in.Quantity == nil && in.Category == nil && in.Due == nil) {
		return fail(400, "Укажите изменения позиции")
	}
	if (in.Title != nil && (strings.TrimSpace(*in.Title) == "" || len([]rune(*in.Title)) > 180)) || (in.Quantity != nil && len([]rune(*in.Quantity)) > 80) || (in.Due != nil && *in.Due != "" && !validDates(*in.Due, *in.Due)) {
		return fail(400, "Проверьте название, количество и дату")
	}
	if in.Category != nil {
		switch *in.Category {
		case "Материалы", "Инструменты", "Документы", "Решения заказчика":
		default:
			return fail(400, "Выберите категорию")
		}
	}
	tag, err := s.db.Exec(ctx, "UPDATE object_needs SET ready=COALESCE($1,ready),title=COALESCE($4,title),quantity=COALESCE($5,quantity),category=COALESCE($6,category),due_date=CASE WHEN $7::text IS NULL THEN due_date ELSE NULLIF($7,'')::date END WHERE project_id=$2 AND id=$3", in.Ready, id, nid, in.Title, in.Quantity, in.Category, in.Due)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return fail(404, "Позиция не найдена")
	}
	return c.SendStatus(204)
}

func (s *server) teamHistory(c *fiber.Ctx) error {
	id, err := s.staffProject(c)
	if err != nil {
		return err
	}
	return s.list(c, `SELECT COALESCE(jsonb_agg(x ORDER BY id),'[]') FROM (SELECT m.id,m.user_id,u.name,m.content,m.created_at FROM team_messages m JOIN users u ON u.id=m.user_id WHERE m.project_id=$1 ORDER BY m.id DESC LIMIT 100) x`, id)
}

func (s *server) teamSend(c *fiber.Ctx) error {
	id, err := s.staffProject(c)
	if err != nil {
		return err
	}
	var in struct {
		Content string `json:"content"`
	}
	if c.BodyParser(&in) != nil || strings.TrimSpace(in.Content) == "" || len([]rune(in.Content)) > 2000 {
		return fail(400, "Введите сообщение до 2000 символов")
	}
	_, err = s.db.Exec(ctx, "INSERT INTO team_messages(project_id,user_id,content) VALUES($1,$2,$3)", id, me(c).ID, strings.TrimSpace(in.Content))
	if err != nil {
		return err
	}
	return c.SendStatus(204)
}
