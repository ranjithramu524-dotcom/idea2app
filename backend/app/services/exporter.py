import io
import json
import zipfile
from typing import Any, Dict, List


def build_project_zip(
    project_name: str,
    description: str,
    specification: Dict[str, Any],
    workflow: Dict[str, Any],
    schema_data: Dict[str, Any],
    sql_ddl: str,
    migration_content: str,
    openapi_doc: Dict[str, Any],
    artifacts: List[Dict[str, Any]],
) -> bytes:
    """Assemble a complete, runnable full-stack ZIP archive for the generated project."""
    buf = io.BytesIO()
    slug = project_name.lower().replace(" ", "-")

    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        # 1. Generated code artifacts (frontend, backend, tests)
        seen_paths = set()
        for art in artifacts:
            name = art.get("artifact_name", "")
            content = art.get("artifact_content", "")
            if name and name not in seen_paths:
                zf.writestr(name, content)
                seen_paths.add(name)

        # 2. Database schema & migrations
        zf.writestr("database/schema.sql", sql_ddl or "-- No SQL DDL generated yet")
        zf.writestr("database/migrations/0001_initial.py", migration_content or "# No migration generated yet")
        zf.writestr("database/schema.json", json.dumps(schema_data or {}, indent=2))

        # 3. API & Workflow blueprints
        zf.writestr("docs/openapi.json", json.dumps(openapi_doc or {}, indent=2))
        zf.writestr("docs/workflow.json", json.dumps(workflow or {}, indent=2))
        zf.writestr("docs/specification.json", json.dumps(specification or {}, indent=2))

        # 4. Docker & Environment configs
        zf.writestr(
            ".env.example",
            "\n".join(
                [
                    "DATABASE_URL=postgresql+psycopg://postgres:postgres@db:5432/appdb",
                    "JWT_SECRET_KEY=replace-with-secure-random-secret",
                    "CORS_ORIGINS=http://localhost:3000",
                    "NEXT_PUBLIC_API_URL=http://localhost:8000",
                ]
            ),
        )
        zf.writestr(
            "backend/Dockerfile",
            "\n".join(
                [
                    "FROM python:3.11-slim",
                    "WORKDIR /app",
                    "COPY requirements.txt .",
                    "RUN pip install --no-cache-dir -r requirements.txt",
                    "COPY . .",
                    'CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]',
                ]
            ),
        )
        zf.writestr(
            "frontend/Dockerfile",
            "\n".join(
                [
                    "FROM node:20-alpine",
                    "WORKDIR /app",
                    "COPY package*.json ./",
                    "RUN npm install",
                    "COPY . .",
                    "RUN npm run build",
                    'CMD ["npm", "start"]',
                ]
            ),
        )
        zf.writestr(
            "docker-compose.yml",
            "\n".join(
                [
                    "version: '3.9'",
                    "services:",
                    "  db:",
                    "    image: postgres:16-alpine",
                    "    environment:",
                    "      POSTGRES_USER: postgres",
                    "      POSTGRES_PASSWORD: postgres",
                    "      POSTGRES_DB: appdb",
                    "    ports:",
                    "      - '5432:5432'",
                    "  backend:",
                    "    build: ./backend",
                    "    env_file: .env",
                    "    ports:",
                    "      - '8000:8000'",
                    "    depends_on:",
                    "      - db",
                    "  frontend:",
                    "    build: ./frontend",
                    "    environment:",
                    "      - NEXT_PUBLIC_API_URL=http://localhost:8000",
                    "    ports:",
                    "      - '3000:3000'",
                    "    depends_on:",
                    "      - backend",
                ]
            ),
        )

        # 5. README
        zf.writestr(
            "README.md",
            f"""# {project_name}

Generated with **Idea2App** — AI-Powered No-Code Application Development Platform.

## Overview
{description}

## Quick Start (Docker Compose)
1. Copy `.env.example` to `.env` and set a strong `JWT_SECRET_KEY`.
2. Run:
   ```bash
   docker compose up --build
   ```
3. Open Frontend: `http://localhost:3000`
4. Open Backend Swagger Docs: `http://localhost:8000/docs`

## Local Development
### Backend
```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
### Run Tests
```bash
cd backend
pytest
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

## Project Slug
`{slug}`
""",
        )

    buf.seek(0)
    return buf.read()
