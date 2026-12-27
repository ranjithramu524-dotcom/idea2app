from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import inspect, text

from app.core.config import settings
from app.core.database import Base, engine
from app.core.logging_config import logger
from app.routers import (
    ai,
    auth,
    database_design,
    export_deploy,
    generation,
    integrations,
    multimodal,
    preview_testing,
    projects,
    simulation,
    workflow,
)

# Ensure all database tables exist on startup
Base.metadata.create_all(bind=engine)


def _apply_safe_column_migrations():
    """Safely add new columns to existing tables without losing existing data."""
    try:
        insp = inspect(engine)
        if "projects" in insp.get_table_names():
            cols = {c["name"] for c in insp.get_columns("projects")}
            with engine.begin() as conn:
                if "generation_mode" not in cols:
                    conn.execute(text("ALTER TABLE projects ADD COLUMN generation_mode VARCHAR(32) NOT NULL DEFAULT 'text'"))
                if "tech_stack" not in cols:
                    col_type = "JSONB" if engine.dialect.name == "postgresql" else "JSON"
                    conn.execute(text(f"ALTER TABLE projects ADD COLUMN tech_stack {col_type} NOT NULL DEFAULT '{{}}'"))
    except Exception as exc:
        logger.warning("Column migration check skipped: %s", exc)


_apply_safe_column_migrations()

app = FastAPI(
    title="Idea2App Platform API",
    description="AI-Powered No-Code Application Development Platform Backend",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s: %s", request.method, request.url.path, exc)
    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected internal server error occurred."},
    )


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "Idea2App Backend",
        "database_dialect": engine.dialect.name,
        "llm_configured": settings.llm_configured,
        "google_oauth_configured": settings.google_oauth_configured,
    }


app.include_router(auth.router)
app.include_router(projects.router)
app.include_router(ai.router)
app.include_router(workflow.router)
app.include_router(database_design.router)
app.include_router(generation.router)
app.include_router(preview_testing.router)
app.include_router(export_deploy.router)
app.include_router(integrations.router)
app.include_router(multimodal.router)
app.include_router(simulation.router)
