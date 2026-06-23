# CodeLab Explorer — Backend

API REST em Node.js + Express + PostgreSQL para o CodeLab Explorer.

## Requisitos

- Node.js 18+
- PostgreSQL 13+

## Setup

```bash
# 1. Instalar dependências
npm install

# 2. Configurar variáveis de ambiente
cp .env.example .env
# Editar .env com as credenciais do banco

# 3. Criar o banco de dados (uma única vez)
createdb codelab_db

# 4. Aplicar o schema
npm run db:migrate

# 5. (opcional) Carregar dados de exemplo
psql -d codelab_db -f db/seeds/project_1.sql

# 6. Criar admin inicial (idempotente — pode rodar sempre)
npm run db:seed:admin
```

## Scripts

| Comando                  | Descrição                                              |
| ------------------------ | ------------------------------------------------------ |
| `npm start`              | Inicia o servidor em produção                          |
| `npm run dev`            | Inicia com nodemon (reinício automático em mudanças)   |
| `npm run db:migrate`     | Aplica `db/schema.sql` no banco                        |
| `npm run db:seed:admin`  | Cria ou promove o admin definido em `.env`             |

## Estrutura

```
src/
├── app.js                       Express app (CORS, helmet, rotas, error handler)
├── server.js                    Bootstrap (.env, listen, signal handlers)
├── config/
│   ├── database.js              Pool PostgreSQL + helpers query/getClient
│   └── migrate.js               Executor de schema.sql
├── controllers/                 Lógica de cada recurso
│   ├── authController.js
│   ├── projectsController.js
│   ├── submissionsController.js
│   └── usersController.js
├── middleware/
│   ├── auth.js                  requireAuth, requireAdmin, optionalAuth
│   ├── errorHandler.js          Handler global + 404
│   ├── upload.js                Multer (imagens + código)
│   └── validate.js              Executa express-validator → 422
├── routes/                      Definições de rotas por recurso
├── scripts/
│   └── seedAdmin.js             Bootstrap do admin
└── utils/
    ├── AppError.js              Classe de erro tipada
    ├── asyncHandler.js          Wrapper para controllers async
    └── logger.js                Logger minimalista
```

## Endpoints

### Auth (público)

| Método | Path                  | Descrição                       |
| ------ | --------------------- | ------------------------------- |
| POST   | `/api/auth/register`  | Cria conta (sempre `student`)   |
| POST   | `/api/auth/login`     | Login → retorna JWT             |

### Auth (autenticado)

| Método | Path                       | Descrição                  |
| ------ | -------------------------- | -------------------------- |
| GET    | `/api/auth/me`             | Dados do usuário logado    |
| PATCH  | `/api/auth/me`             | Atualiza name/bio/password |
| POST   | `/api/auth/me/avatar`      | Upload de avatar           |

### Projetos

| Método | Path                              | Acesso  | Descrição                              |
| ------ | --------------------------------- | ------- | -------------------------------------- |
| GET    | `/api/projects`                   | público | Lista com filtros e paginação          |
| GET    | `/api/projects/saved`             | aluno   | Projetos salvos pelo usuário           |
| GET    | `/api/projects/:id`               | público | Detalhe (com tags, guia, snippets…)    |
| POST   | `/api/projects/:id/like`          | aluno   | Toggle curtida (atômico)               |
| POST   | `/api/projects/:id/save`          | aluno   | Toggle bookmark                        |
| POST   | `/api/projects`                   | admin   | Cria projeto + relações (transação)    |
| PUT    | `/api/projects/:id`               | admin   | Atualiza projeto + substitui relações  |
| DELETE | `/api/projects/:id`               | admin   | Exclui projeto                         |

### Submissões

| Método | Path                                                | Acesso | Descrição                        |
| ------ | --------------------------------------------------- | ------ | -------------------------------- |
| GET    | `/api/projects/:id/submissions`                     | aluno  | Suas submissões neste projeto    |
| POST   | `/api/projects/:id/submissions/steps/:stepId/submit` | aluno | Envia arquivo de um passo        |
| GET    | `/api/admin/submissions?status=`                    | admin  | Todas as submissões (filtrável)  |
| PATCH  | `/api/admin/submissions/:id/status`                 | admin  | Atualiza status (approved/rejected/pending) |

### Usuários (admin)

| Método | Path                          | Descrição                |
| ------ | ----------------------------- | ------------------------ |
| GET    | `/api/users`                  | Lista (filtro `?search=`, `?role=`) |
| GET    | `/api/users/:id`              | Detalhe                  |
| PATCH  | `/api/users/:id/status`       | Toggle is_active         |
| PATCH  | `/api/users/:id/role`         | student ↔ admin          |

### Health

| Método | Path           | Descrição                                  |
| ------ | -------------- | ------------------------------------------ |
| GET    | `/api/health`  | Verifica conexão com banco                 |

## Convenções de resposta

**Sucesso** (200 / 201):
```json
{ "message": "...", "user": { ... } }
```

**Erro de validação** (422):
```json
{
  "error": "Dados inválidos.",
  "details": [{ "field": "email", "message": "E-mail inválido." }]
}
```

**Erro de negócio** (400/401/403/404/409):
```json
{ "error": "...", "code": "BAD_CREDENTIALS" }
```

Códigos de erro estáveis: `EMAIL_TAKEN`, `BAD_CREDENTIALS`, `NO_TOKEN`,
`TOKEN_EXPIRED`, `BAD_TOKEN`, `USER_INACTIVE`, `NOT_ADMIN`.

## Autenticação

JWT no header `Authorization: Bearer <token>`. Tokens expiram conforme
`JWT_EXPIRES_IN` (default 7 dias).

## Uploads

- Avatares e imagens de projetos: `multer.diskStorage` → `uploads/`.
- Limite por padrão: 5MB (configurável em `MAX_FILE_SIZE`).
- Tipos aceitos para imagens: jpeg, png, gif, webp.
- Submissões de código aceitam qualquer tipo de arquivo.
