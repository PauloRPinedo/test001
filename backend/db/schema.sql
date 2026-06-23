-- ================================================
-- CodeLab Explorer — Schema PostgreSQL
-- Executar: psql -U postgres -d codelab_db -f db/schema.sql
-- ================================================

-- Extensão para UUIDs (opcional, usando SERIAL por simplicidade)
-- CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── Tabela de Usuários ────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(120)        NOT NULL,
  email       VARCHAR(255)        NOT NULL UNIQUE,
  password    VARCHAR(255)        NOT NULL,
  role        VARCHAR(20)         NOT NULL DEFAULT 'student'
                CHECK (role IN ('student', 'teacher', 'admin')),
  avatar_url  VARCHAR(500),
  bio         TEXT,
  joined_at   TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
  is_active   BOOLEAN             NOT NULL DEFAULT TRUE
);

-- ── Tabela de Projetos ────────────────────────────
CREATE TABLE IF NOT EXISTS projects (
  id           SERIAL PRIMARY KEY,
  title        VARCHAR(200)        NOT NULL,
  description  TEXT                NOT NULL,
  build_desc   TEXT,
  icon         VARCHAR(10)         DEFAULT '📁',
  image_url    VARCHAR(500),
  difficulty   VARCHAR(20)         NOT NULL
                CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
  language     VARCHAR(50)         NOT NULL,
  category     VARCHAR(50)         NOT NULL,
  time_est     VARCHAR(50),
  prereqs      TEXT,
  is_featured  BOOLEAN             NOT NULL DEFAULT FALSE,
  likes        INTEGER             NOT NULL DEFAULT 0,
  author_id    INTEGER             REFERENCES users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ         NOT NULL DEFAULT NOW()
);

-- ── Tags de Projetos ──────────────────────────────
CREATE TABLE IF NOT EXISTS project_tags (
  id          SERIAL PRIMARY KEY,
  project_id  INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  tag         VARCHAR(60) NOT NULL
);

-- ── Conceitos de Projetos ─────────────────────────
CREATE TABLE IF NOT EXISTS project_concepts (
  id          SERIAL PRIMARY KEY,
  project_id  INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  concept     VARCHAR(120) NOT NULL
);

-- ── Guia Passo a Passo ────────────────────────────
CREATE TABLE IF NOT EXISTS project_steps (
  id          SERIAL PRIMARY KEY,
  project_id  INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  step_order  INTEGER NOT NULL,
  title       VARCHAR(200) NOT NULL,
  description TEXT NOT NULL
);

-- ── Snippets de Código ────────────────────────────
CREATE TABLE IF NOT EXISTS project_code_snippets (
  id          SERIAL PRIMARY KEY,
  project_id  INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  filename    VARCHAR(120) NOT NULL,
  language    VARCHAR(50) NOT NULL,
  code        TEXT NOT NULL,
  order_idx   INTEGER NOT NULL DEFAULT 0
);

-- ── Desafios do Projeto ───────────────────────────
CREATE TABLE IF NOT EXISTS project_challenges (
  id          SERIAL PRIMARY KEY,
  project_id  INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title       VARCHAR(200) NOT NULL,
  description TEXT NOT NULL
);

-- ── Projetos Salvos pelo Estudante ────────────────
CREATE TABLE IF NOT EXISTS saved_projects (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id  INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  saved_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, project_id)
);

-- ── Curtidas ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS project_likes (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id  INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  liked_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, project_id)
);

-- ── Refresh Tokens ────────────────────────────────
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token       VARCHAR(500) NOT NULL UNIQUE,
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── Índices ───────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_projects_difficulty  ON projects(difficulty);
CREATE INDEX IF NOT EXISTS idx_projects_language    ON projects(language);
CREATE INDEX IF NOT EXISTS idx_projects_category    ON projects(category);
CREATE INDEX IF NOT EXISTS idx_projects_author      ON projects(author_id);
CREATE INDEX IF NOT EXISTS idx_project_tags_proj    ON project_tags(project_id);
CREATE INDEX IF NOT EXISTS idx_saved_user           ON saved_projects(user_id);
CREATE INDEX IF NOT EXISTS idx_likes_project        ON project_likes(project_id);

-- ── Trigger: updated_at automático ───────────────
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER trg_users_updated
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE OR REPLACE TRIGGER trg_projects_updated
  BEFORE UPDATE ON projects
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ── Envios de Projetos (Submissões) ──────────────
CREATE TABLE IF NOT EXISTS project_submissions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  step_id INTEGER NOT NULL REFERENCES project_steps(id) ON DELETE CASCADE,
  file_url VARCHAR(500) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, step_id)
);

-- ── Matrículas em Projetos ───────────────────────
CREATE TABLE IF NOT EXISTS project_enrollments (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id  INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, project_id)
);
CREATE INDEX IF NOT EXISTS idx_enroll_proj ON project_enrollments(project_id);
CREATE INDEX IF NOT EXISTS idx_enroll_user ON project_enrollments(user_id);

-- ── Tokens de Reset de Senha ─────────────────────
CREATE TABLE IF NOT EXISTS password_resets (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  VARCHAR(128) NOT NULL UNIQUE,
  expires_at  TIMESTAMPTZ NOT NULL,
  used_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_pwreset_user ON password_resets(user_id);
