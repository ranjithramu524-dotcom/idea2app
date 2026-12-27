# Idea2App — AI-Powered No-Code Application Development Platform

Idea2App transforms plain-English application ideas into structured workflows, relational database schemas, REST APIs, Next.js frontends, and exportable full-stack software projects — without requiring users to write code.

## Key Capabilities
- **AI Requirement Analysis & Clarification**: Extracts roles, pages, entities, business rules, validation rules, and requirement-to-app mappings.
- **Executable Workflow Engine & DAG Validator**: Interactive React Flow workflow graph with cycle detection, dependency validation, auth/RBAC checks, and DB entity checks.
- **AI Database Designer**: Generates interactive ER diagrams, PostgreSQL SQL DDL, and Alembic migrations.
- **API & Integration Hub**: Auto-generates REST endpoints, OpenAPI 3.1 specs, an interactive endpoint tester, and an encrypted server-side secret vault.
- **Three-Panel Live Preview Studio**: Sandboxed preview runtime (Desktop/Tablet/Mobile) powered by a safe controlled component registry, Monaco Code Explorer, Conversational AI Editor with change-plan preview, Version History & Rollback, AI Test & Debug Assistant, Health Score, and full-stack ZIP Export.

## Architecture
- **Frontend**: `frontend/` — Next.js 14 (React, TypeScript, Tailwind CSS, Framer Motion, React Flow, Monaco Editor, Zustand, React Hook Form, Zod)
- **Backend**: `backend/` — Python FastAPI, SQLAlchemy ORM, Pydantic, JWT Auth + bcrypt, Rate Limiting, OpenAI-compatible LLM client with clearly labeled Demo AI Engine mode.
- **Database**: PostgreSQL (production / Docker) with SQLite local zero-config support for development/testing, plus optional Redis.

## Quick Start (Local Development)

### 1. Backend (FastAPI)
```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
Open API docs at `http://localhost:8000/docs`.

### 2. Frontend (Next.js)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:3000`.

### 3. Docker Compose (PostgreSQL + Redis + Backend + Frontend)
```bash
cp .env.example .env
# Edit .env and set JWT_SECRET_KEY (and optionally OPENAI_API_KEY)
docker compose up --build
```

## Running Tests
```bash
cd backend
python -m pytest -v
```

## Production Deployment
- **Frontend**: Deploy `frontend/` to **Vercel** (`NEXT_PUBLIC_API_URL` pointing to your backend URL).
- **Backend**: Deploy `backend/` to **Render** or **Railway** using `backend/Dockerfile` or `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
- **Database**: Connect managed **Supabase** or **Render PostgreSQL** via `DATABASE_URL`.
