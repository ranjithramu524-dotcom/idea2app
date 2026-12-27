from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
)
from sqlalchemy.orm import relationship
from app.core.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(32), default="creator", nullable=False)
    is_verified = Column(Boolean, default=False, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    workspace_name = Column(String(150), default="Personal Workspace", nullable=False)
    oauth_provider = Column(String(50), nullable=True)
    preferred_llm_provider = Column(String(50), default="auto", nullable=False)
    preferred_llm_model = Column(String(100), default="gpt-4o-mini", nullable=False)
    encrypted_llm_key = Column(Text, nullable=True)
    llm_base_url = Column(String(255), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    projects = relationship("Project", back_populates="owner", cascade="all, delete-orphan")
    auth_tokens = relationship("AuthToken", back_populates="user", cascade="all, delete-orphan")


class AuthToken(Base):
    __tablename__ = "auth_tokens"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    token = Column(String(255), unique=True, index=True, nullable=False)
    token_type = Column(String(32), nullable=False)  # email_verify | password_reset
    expires_at = Column(DateTime(timezone=True), nullable=False)
    used = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="auth_tokens")


class Project(Base):
    __tablename__ = "projects"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    project_name = Column(String(160), nullable=False, index=True)
    description = Column(Text, nullable=False)
    app_type = Column(String(64), default="Full-Stack Web App", nullable=False)
    generation_mode = Column(String(32), default="text", nullable=False)
    # text | voice | screenshot | multimodal
    tech_stack = Column(JSON, default=dict, nullable=False)
    status = Column(String(40), default="Draft", nullable=False, index=True)
    # Draft | Planning | Generating | Ready for Preview | Testing | Published | Failed
    design_preferences = Column(JSON, default=dict, nullable=False)
    auth_config = Column(JSON, default=dict, nullable=False)
    database_preference = Column(String(64), default="PostgreSQL", nullable=False)
    external_apis_enabled = Column(Boolean, default=False, nullable=False)
    is_template = Column(Boolean, default=False, nullable=False)
    health_score = Column(Integer, default=0, nullable=False)
    sandbox_data = Column(JSON, default=dict, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    owner = relationship("User", back_populates="projects")
    specifications = relationship("ProjectSpecification", back_populates="project", cascade="all, delete-orphan")
    workflows = relationship("Workflow", back_populates="project", cascade="all, delete-orphan")
    artifacts = relationship("GeneratedArtifact", back_populates="project", cascade="all, delete-orphan")
    database_schemas = relationship("DatabaseSchema", back_populates="project", cascade="all, delete-orphan")
    api_endpoints = relationship("APIEndpoint", back_populates="project", cascade="all, delete-orphan")
    versions = relationship("ProjectVersion", back_populates="project", cascade="all, delete-orphan")
    generation_jobs = relationship("GenerationJob", back_populates="project", cascade="all, delete-orphan")
    integrations = relationship("Integration", back_populates="project", cascade="all, delete-orphan")
    deployments = relationship("Deployment", back_populates="project", cascade="all, delete-orphan")
    ai_conversations = relationship("AIConversation", back_populates="project", cascade="all, delete-orphan")
    test_runs = relationship("TestRun", back_populates="project", cascade="all, delete-orphan")
    multimodal_inputs = relationship("MultimodalInput", back_populates="project", cascade="all, delete-orphan")
    agent_runs = relationship("AgentRun", back_populates="project", cascade="all, delete-orphan")
    simulation_runs = relationship("SimulationRun", back_populates="project", cascade="all, delete-orphan")


class ProjectSpecification(Base):
    __tablename__ = "project_specifications"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    specification_json = Column(JSON, nullable=False)
    version = Column(Integer, default=1, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    project = relationship("Project", back_populates="specifications")


class Workflow(Base):
    __tablename__ = "workflows"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    workflow_json = Column(JSON, nullable=False)
    validation_status = Column(String(32), default="pending", nullable=False)  # valid | invalid | warnings | pending
    validation_report = Column(JSON, default=dict, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    project = relationship("Project", back_populates="workflows")


class GeneratedArtifact(Base):
    __tablename__ = "generated_artifacts"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    artifact_type = Column(String(64), nullable=False, index=True)
    # frontend_spec | frontend_code | backend_code | database_migration | test_code | config
    artifact_name = Column(String(255), nullable=False)
    artifact_content = Column(Text, nullable=False)
    version = Column(Integer, default=1, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    project = relationship("Project", back_populates="artifacts")

    __table_args__ = (
        Index("ix_artifact_project_type", "project_id", "artifact_type"),
    )


class DatabaseSchema(Base):
    __tablename__ = "database_schemas"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    schema_json = Column(JSON, nullable=False)
    migration_content = Column(Text, nullable=False)
    sql_ddl = Column(Text, nullable=False, default="")
    validation_status = Column(String(32), default="valid", nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    project = relationship("Project", back_populates="database_schemas")


class APIEndpoint(Base):
    __tablename__ = "api_endpoints"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    endpoint = Column(String(255), nullable=False)
    method = Column(String(16), nullable=False)
    specification_json = Column(JSON, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    project = relationship("Project", back_populates="api_endpoints")


class ProjectVersion(Base):
    __tablename__ = "project_versions"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    version_number = Column(Integer, nullable=False)
    change_summary = Column(Text, nullable=False)
    snapshot_json = Column(JSON, nullable=False, default=dict)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    project = relationship("Project", back_populates="versions")


class GenerationJob(Base):
    __tablename__ = "generation_jobs"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    job_type = Column(String(64), nullable=False)  # full_generation | modify | schema | frontend | backend
    status = Column(String(32), default="queued", nullable=False)  # queued | running | completed | failed
    progress = Column(Integer, default=0, nullable=False)
    current_step = Column(String(160), default="Initializing", nullable=False)
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    project = relationship("Project", back_populates="generation_jobs")


class Integration(Base):
    __tablename__ = "integrations"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    provider = Column(String(64), nullable=False)  # email | payment | maps | ai | storage | notifications
    display_name = Column(String(120), nullable=False)
    configuration_reference = Column(JSON, default=dict, nullable=False)  # non-secret config
    encrypted_secrets = Column(Text, nullable=True)  # encrypted JSON of secret keys
    is_enabled = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    project = relationship("Project", back_populates="integrations")


class Deployment(Base):
    __tablename__ = "deployments"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    deployment_url = Column(String(500), nullable=True)
    preview_url = Column(String(500), nullable=True)
    provider = Column(String(64), default="idea2app-sandbox", nullable=False)
    status = Column(String(32), default="pending", nullable=False)  # pending | building | live | package_ready | failed
    env_config_json = Column(JSON, default=dict, nullable=False)
    deployment_logs = Column(Text, default="", nullable=False)
    version_number = Column(Integer, default=1, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    project = relationship("Project", back_populates="deployments")


class AIConversation(Base):
    __tablename__ = "ai_conversations"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    user_message = Column(Text, nullable=False)
    assistant_response = Column(Text, nullable=False)
    change_plan_json = Column(JSON, nullable=True)
    applied = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    project = relationship("Project", back_populates="ai_conversations")


class TestRun(Base):
    __tablename__ = "test_runs"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    summary_json = Column(JSON, nullable=False)
    results_json = Column(JSON, nullable=False)
    passed_count = Column(Integer, default=0, nullable=False)
    failed_count = Column(Integer, default=0, nullable=False)
    warning_count = Column(Integer, default=0, nullable=False)
    coverage_percent = Column(Float, default=0.0, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    project = relationship("Project", back_populates="test_runs")


class MultimodalInput(Base):
    __tablename__ = "multimodal_inputs"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    input_type = Column(String(32), nullable=False)  # screenshot | voice | text
    filename = Column(String(255), nullable=True)
    mime_type = Column(String(64), nullable=True)
    image_data_url = Column(Text, nullable=True)
    transcript_text = Column(Text, nullable=True)
    analysis_json = Column(JSON, default=dict, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    project = relationship("Project", back_populates="multimodal_inputs")


class AgentRun(Base):
    __tablename__ = "agent_runs"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    execution_mode = Column(String(32), default="multimodal", nullable=False)
    status = Column(String(32), default="completed", nullable=False)
    agents_json = Column(JSON, default=list, nullable=False)
    code_review_json = Column(JSON, default=dict, nullable=False)
    completeness_score = Column(Integer, default=0, nullable=False)
    quality_score = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    project = relationship("Project", back_populates="agent_runs")


class SimulationRun(Base):
    __tablename__ = "simulation_runs"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    scenario_text = Column(Text, nullable=False)
    synthetic_users_count = Column(Integer, default=1, nullable=False)
    status = Column(String(32), default="completed", nullable=False)  # passed | failed | warnings
    steps_json = Column(JSON, default=list, nullable=False)
    summary_json = Column(JSON, default=dict, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    project = relationship("Project", back_populates="simulation_runs")
