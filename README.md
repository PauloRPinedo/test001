# CodeLab Explorer

## Descrição do Projeto

O **CodeLab Explorer** é uma plataforma educacional inovadora focada em ajudar estudantes de programação a aprenderem através da prática. A plataforma permite que professores sugiram e detalhem projetos reais, enquanto os estudantes obtêm guias passo a passo, desafios progressivos e uma trilha de aprendizado personalizada. O sistema conta com recursos modernos, animações suaves e um design dinâmico.

## Funcionalidades Principais

- **Exploração de Projetos**: Os estudantes podem filtrar e explorar uma vasta biblioteca de projetos por linguagem, nível de dificuldade e categoria.
- **Gerador de Ideias**: Uma ferramenta interativa que sugere projetos de programação baseados em preferências (linguagem de programação, nível de dificuldade), fornecendo além disso objetivos e funcionalidades esperadas.
- **Painel do Estudante (Dashboard)**: Acompanhamento de progresso, gestão de projetos e controle de atividades.
- **Painel de Administração**: Espaço dedicado para gerenciamento de usuários e projetos na plataforma.
- **Perfil do Usuário**: Gerenciamento das informações pessoais, dados da conta e estado de login.
- **Modo Claro/Escuro**: Suporte a alternância de temas (Dark Theme / Light Theme) para maior conforto visual.
- **Responsividade**: Layout que se adapta perfeitamente em dispositivos móveis, tablets e desktops (Mobile Menu).

## Estrutura do Projeto

O repositório é moldado em uma arquitetura modular "multi-page" (Múltiplas páginas) e está organizado da seguinte maneira:

```text
/
├── start.sh                    # Script para iniciar backend + frontend
├── frontend/                   # Aplicação cliente (HTML/CSS/JS puro)
│   ├── index.html              # Landing page principal
│   ├── js/                     # Lógica JavaScript
│   │   ├── api.js              # Cliente HTTP e contratos com a API
│   │   ├── core.js             # Funções centrais da UI, estado e utilidades
│   │   ├── admin.js            # Painel de Administração
│   │   ├── dashboard.js        # Painel do Estudante
│   │   └── projects.js         # Listagem e filtragem de projetos
│   ├── pages/                  # Telas da aplicação
│   │   ├── admin.html
│   │   ├── dashboard.html
│   │   ├── login.html
│   │   ├── profile.html
│   │   ├── project-detail.html
│   │   └── projects.html
│   └── styles/                 # Estilização
│       ├── main.css            # Estilos globais e Design System
│       ├── pages.css           # Estilos das telas individuais
│       └── admin.css           # Estilos exclusivos do Admin
└── backend/                    # API Node.js + Express + PostgreSQL
    ├── package.json
    ├── .env.example
    ├── db/                     # Banco de dados
    │   ├── schema.sql          # Schema completo (executado por db:migrate)
    │   └── seeds/              # Dados iniciais
    │       └── project_1.sql
    ├── uploads/                # Arquivos enviados pelos usuários (gitignored)
    └── src/
        ├── server.js
        ├── config/             # database.js, migrate.js
        ├── controllers/        # auth, users, projects, submissions
        ├── middleware/         # auth, upload
        └── routes/             # auth, users, projects, submissions
```

## Como Executar

```bash
# A partir da raiz do projeto
./start.sh
```

O script instala dependências do backend (se necessário), inicia a API em
`http://localhost:3001` e serve o frontend em `http://localhost:3000`.

Para configurar o banco de dados, copie `backend/.env.example` para
`backend/.env`, ajuste as credenciais e rode:

```bash
cd backend
npm run db:migrate
psql -U postgres -d codelab_db -f db/seeds/project_1.sql   # opcional
```

## Tecnologias Utilizadas

A concepção da aplicação tem como foco a alta performance, independência de frameworks e um design rico ("Premium"):

- **HTML5**: Semântica, Acessibilidade e estruturação modular (Múltiplos arquivos isolados por finalidade).
- **CSS3 Vanilla**: Moderno, flexível e utilizando o conceito de variáveis nativas CSS. Foi implementado usando *Flexbox*, *CSS Grid*, transições e keyframes responsivos.
- **JavaScript Funcional (Vanilla JS)**: Código modular que gerencia o estado da aplicação e consumo dinâmico das informações mockadas (`api.js`), dispensando de dependências terceiras complexas.

## Autores / Desenvolvedores

Este projeto é desenvolvido e mantido por:

- **Gabriel Demba** (15618344)
- **Wiltord N M** (15595392)
- **Paulo R Pinedo** (17819748)
- **José T Pereda** (17819651)
