# Efetivo Médio 2026

Aplicação web profissionalizada a partir do HTML original, preparada para **GitHub + Vercel Free + PostgreSQL (Supabase ou Neon)**.

## O que foi feito

- Mantido o layout e a identidade visual do HTML original
- Separação em `index.html`, `style.css` e `app.js`
- Substituição da persistência de dados por **PostgreSQL**
- API serverless em `api/` para obras, lançamentos, dashboard, autenticação, exportação e sincronização
- Dashboard, gráficos e tabelas consumindo a API
- Atualização automática por **polling inteligente a cada 5 segundos**
- Exportação em **JSON, CSV, XLSX e PDF**
- Estrutura pronta para deploy no **Vercel**

## Estrutura

```text
/
├── index.html
├── style.css
├── app.js
├── api/
│   ├── auth.js
│   ├── dashboard.js
│   ├── export.js
│   ├── lancamentos.js
│   ├── obras.js
│   └── sync.js
├── lib/
│   ├── db.js
│   └── utils.js
├── public/
│   └── assets/
│       ├── icons/
│       └── images/
├── vercel.json
├── package.json
├── .env.example
├── .gitignore
└── README.md
```

## Banco de dados

A aplicação cria automaticamente, no primeiro acesso:

- `usuarios`
- `obras`
- `lancamentos`
- `logs`
- `historico`
- `configuracoes`

Também cria:

- índices
- constraints
- chaves UUID
- triggers de `updated_at`
- relacionamento `lancamentos.obra_id -> obras.id`

## Variáveis de ambiente

Copie `.env.example` para `.env` localmente ou configure no painel da Vercel:

- `DATABASE_URL`
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `JWT_SECRET`
- `NODE_ENV=production`

> Para o fluxo atual, `DATABASE_URL` e `JWT_SECRET` são os únicos obrigatórios para funcionamento imediato.

## Deploy no GitHub + Vercel

### 1. Suba para o GitHub

```bash
git init
git add .
git commit -m "feat: profissionaliza efetivo medio 2026"
git branch -M main
git remote add origin <SEU_REPOSITORIO_GITHUB>
git push -u origin main
```

### 2. Importe no Vercel

1. Acesse a Vercel
2. Clique em **Add New Project**
3. Importe o repositório GitHub
4. Configure as variáveis de ambiente
5. Clique em **Deploy**

Depois disso, cada `git push` gera novo deploy automaticamente.

## Desenvolvimento local

```bash
npm install
npm run dev
```

## Endpoints

### Obras
- `GET /api/obras`
- `POST /api/obras`
- `PUT /api/obras/:id`
- `DELETE /api/obras/:id`

### Lançamentos
- `GET /api/lancamentos`
- `POST /api/lancamentos`
- `PUT /api/lancamentos/:id`
- `DELETE /api/lancamentos/:id`

### Dashboard e suporte
- `GET /api/dashboard`
- `GET /api/sync`
- `GET /api/export?format=json|csv|xlsx|pdf`
- `GET /api/auth`
- `POST /api/auth`

## Observações importantes

- A interface permanece fiel ao HTML original
- A atualização em tempo real foi implementada com polling de 5 segundos, compatível com Vercel Free
- O banco é inicializado automaticamente na primeira chamada
- Há seed inicial para permitir uso imediato após o deploy
- Exclusão de obra preserva lançamentos históricos via `ON DELETE SET NULL`

## Stack recomendada

- **GitHub** para versionamento
- **Vercel Free** para frontend + serverless functions
- **Supabase Free** ou **Neon Free** para PostgreSQL

## Próximos passos opcionais

- ativar Supabase Realtime no lugar do polling
- adicionar login visual no frontend
- criar filtros avançados e paginação
- adicionar testes automatizados
