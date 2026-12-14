CREATE TABLE IF NOT EXISTS users (
 id SERIAL PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
 password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('manager','foreman','client'))
);
CREATE TABLE IF NOT EXISTS projects (
 id SERIAL PRIMARY KEY, name TEXT NOT NULL, address TEXT NOT NULL, type TEXT NOT NULL DEFAULT 'Квартира',
 area NUMERIC NOT NULL CHECK(area>0), budget BIGINT NOT NULL CHECK(budget>=0),
 start_date DATE NOT NULL, end_date DATE NOT NULL CHECK(end_date>=start_date),
 client_id INT REFERENCES users(id), foreman_id INT REFERENCES users(id), created_at TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS tasks (
 id SERIAL PRIMARY KEY, project_id INT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
 title TEXT NOT NULL, stage TEXT NOT NULL, assignee TEXT NOT NULL,
 start_date DATE NOT NULL, end_date DATE NOT NULL CHECK(end_date>=start_date),
 status TEXT NOT NULL DEFAULT 'planned' CHECK(status IN ('planned','active','review','done')),
 progress INT NOT NULL DEFAULT 0 CHECK(progress BETWEEN 0 AND 100), cost BIGINT NOT NULL DEFAULT 0 CHECK(cost>=0)
);
CREATE TABLE IF NOT EXISTS defects (
 id SERIAL PRIMARY KEY, project_id INT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
 title TEXT NOT NULL, room TEXT NOT NULL, priority TEXT NOT NULL CHECK(priority IN ('low','medium','high')),
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','fixed','accepted')), created_at TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE IF NOT EXISTS messages (
 id SERIAL PRIMARY KEY, project_id INT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
 user_id INT NOT NULL REFERENCES users(id), role TEXT NOT NULL CHECK(role IN ('user','assistant')),
 content TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tasks_project_idx ON tasks(project_id);
CREATE INDEX IF NOT EXISTS defects_project_idx ON defects(project_id);
CREATE INDEX IF NOT EXISTS messages_context_idx ON messages(user_id,project_id,id);
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK(role IN ('manager','foreman','client','master'));
CREATE TABLE IF NOT EXISTS project_team (
 project_id INT REFERENCES projects(id) ON DELETE CASCADE,
 user_id INT REFERENCES users(id) ON DELETE CASCADE,
 PRIMARY KEY(project_id,user_id)
);
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS assignee_id INT REFERENCES users(id);
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS priority TEXT NOT NULL DEFAULT 'medium' CHECK(priority IN ('low','medium','high'));
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS room TEXT NOT NULL DEFAULT '';
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';
UPDATE tasks SET stage=CASE
 WHEN stage='Подготовка' THEN 'Демонтаж и подготовка'
 WHEN stage='Комплектация' AND lower(title) ~ '(приём|прием|сдач|уборк)' THEN 'Уборка и сдача'
 WHEN stage='Комплектация' THEN 'Двери и комплектация'
 WHEN stage='Инженерия' AND lower(title) ~ '(электр|кабел|слаботоч)' THEN 'Электромонтаж'
 WHEN stage='Инженерия' AND lower(title) ~ '(вод|сантех|отоплен)' THEN 'Сантехника и отопление'
 WHEN stage='Инженерия' AND lower(title) ~ 'вентиляц' THEN 'Вентиляция'
 ELSE stage END WHERE stage IN ('Подготовка','Комплектация','Инженерия');
CREATE TABLE IF NOT EXISTS object_needs (
 id SERIAL PRIMARY KEY, project_id INT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
 title TEXT NOT NULL, category TEXT NOT NULL, quantity TEXT NOT NULL, due_date DATE,
 ready BOOLEAN NOT NULL DEFAULT false
);
CREATE TABLE IF NOT EXISTS team_messages (
 id SERIAL PRIMARY KEY, project_id INT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
 user_id INT NOT NULL REFERENCES users(id), content TEXT NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS team_messages_project_idx ON team_messages(project_id,id);
