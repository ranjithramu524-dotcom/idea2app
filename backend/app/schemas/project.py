from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


ALLOWED_PROJECT_STATUSES = [
    "Draft",
    "Planning",
    "Generating",
    "Ready for Preview",
    "Testing",
    "Published",
    "Failed",
]


class ProjectCreate(BaseModel):
    project_name: str = Field(..., min_length=2, max_length=160)
    description: str = Field(..., min_length=10, max_length=10000)
    app_type: str = Field(default="Full-Stack Web App", max_length=64)
    generation_mode: str = Field(default="text", max_length=32)
    tech_stack: Dict[str, Any] = Field(default_factory=dict)
    design_preferences: Dict[str, Any] = Field(default_factory=dict)
    auth_config: Dict[str, Any] = Field(default_factory=dict)
    database_preference: str = Field(default="PostgreSQL", max_length=64)
    external_apis_enabled: bool = False
    is_template: bool = False


class ProjectUpdate(BaseModel):
    project_name: Optional[str] = Field(default=None, min_length=2, max_length=160)
    description: Optional[str] = Field(default=None, min_length=5, max_length=10000)
    app_type: Optional[str] = Field(default=None, max_length=64)
    status: Optional[str] = None
    design_preferences: Optional[Dict[str, Any]] = None
    auth_config: Optional[Dict[str, Any]] = None
    database_preference: Optional[str] = None
    external_apis_enabled: Optional[bool] = None
    is_template: Optional[bool] = None


class ProjectSummaryOut(BaseModel):
    id: int
    user_id: int
    project_name: str
    description: str
    app_type: str
    generation_mode: str = "text"
    tech_stack: Dict[str, Any] = Field(default_factory=dict)
    status: str
    design_preferences: Dict[str, Any]
    database_preference: str
    external_apis_enabled: bool
    is_template: bool
    health_score: int
    workflow_status: Optional[str] = None
    test_summary: Optional[Dict[str, Any]] = None
    simulation_status: Optional[str] = None
    quality_score: Optional[int] = None
    agents_count: int = 0
    deployment_status: Optional[str] = None
    deployment_url: Optional[str] = None
    latest_version: int = 0
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ProjectDetailOut(ProjectSummaryOut):
    auth_config: Dict[str, Any]
    specification: Optional[Dict[str, Any]] = None
    workflow: Optional[Dict[str, Any]] = None
    workflow_validation_status: Optional[str] = None
    workflow_validation_report: Optional[Dict[str, Any]] = None
    schema_data: Optional[Dict[str, Any]] = None
    migration_content: Optional[str] = None
    sql_ddl: Optional[str] = None
    endpoints: List[Dict[str, Any]] = Field(default_factory=list)
    artifacts: List[Dict[str, Any]] = Field(default_factory=list)
    versions: List[Dict[str, Any]] = Field(default_factory=list)
    integrations: List[Dict[str, Any]] = Field(default_factory=list)
    latest_deployment: Optional[Dict[str, Any]] = None
    latest_test_run: Optional[Dict[str, Any]] = None
    sandbox_data: Dict[str, Any] = Field(default_factory=dict)


class DashboardStatsOut(BaseModel):
    total_applications: int
    draft_count: int
    planning_count: int
    generating_count: int
    ready_count: int
    testing_count: int
    published_count: int
    failed_count: int
    saved_templates_count: int
    total_generations: int
    total_endpoints_generated: int
    total_tables_generated: int
    verified_count: int = 0
    attention_required_count: int = 0
    active_jobs_count: int = 0
    agent_runs_count: int = 0
    mode_breakdown: Dict[str, int] = Field(default_factory=dict)
    recent_agent_activity: List[Dict[str, Any]] = Field(default_factory=list)
    recent_jobs: List[Dict[str, Any]]
    ai_mode: str
