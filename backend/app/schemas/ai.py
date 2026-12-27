from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class AnalyzeRequest(BaseModel):
    project_id: Optional[int] = None
    prompt: str = Field(..., min_length=10, max_length=12000)
    supporting_document_text: Optional[str] = Field(default=None, max_length=25000)
    app_type: str = "Full-Stack Web App"
    responsive_web: bool = True
    design_preferences: Dict[str, Any] = Field(default_factory=dict)
    database_preference: str = "PostgreSQL"
    auth_requirements: Dict[str, Any] = Field(default_factory=dict)
    external_apis_needed: bool = False


class ClarifyRequest(BaseModel):
    prompt: str = Field(..., min_length=5, max_length=12000)
    answers: Optional[Dict[str, str]] = None


class PlanRequest(BaseModel):
    project_id: int
    specification: Optional[Dict[str, Any]] = None


class GenerateRequest(BaseModel):
    project_id: int
    specification: Optional[Dict[str, Any]] = None
    workflow: Optional[Dict[str, Any]] = None
    run_async: bool = False


class UpdateSpecRequest(BaseModel):
    specification: Dict[str, Any]


class WorkflowUpdateRequest(BaseModel):
    workflow: Dict[str, Any]


class WorkflowValidateRequest(BaseModel):
    project_id: Optional[int] = None
    workflow: Dict[str, Any]
    schema_data: Optional[Dict[str, Any]] = None
    endpoints: Optional[List[Dict[str, Any]]] = None
    auth_required: bool = True


class DatabaseSchemaRequest(BaseModel):
    project_id: int
    specification: Optional[Dict[str, Any]] = None
    schema_override: Optional[Dict[str, Any]] = None


class FrontendGenRequest(BaseModel):
    project_id: int
    design_preferences: Optional[Dict[str, Any]] = None
    app_name: Optional[str] = None
    hero_title: Optional[str] = None
    tagline: Optional[str] = None


class BackendGenRequest(BaseModel):
    project_id: int


class ApisGenRequest(BaseModel):
    project_id: int


class ModifyRequest(BaseModel):
    project_id: int
    instruction: str = Field(..., min_length=3, max_length=4000)
    preview_only: bool = False


class RollbackRequest(BaseModel):
    version_number: int


class ChatRequest(BaseModel):
    project_id: int
    message: str = Field(..., min_length=1, max_length=4000)
    apply_changes: bool = False


class PreviewActionRequest(BaseModel):
    action_type: str  # query | create | update | delete | login | register | upload
    entity: Optional[str] = None
    payload: Dict[str, Any] = Field(default_factory=dict)
    record_id: Optional[Any] = None


class DebugPatchRequest(BaseModel):
    test_id: Optional[str] = None
    apply_patch: bool = False


class IntegrationCreateRequest(BaseModel):
    provider: str  # email | payment | maps | ai | storage | notifications
    display_name: str = Field(..., min_length=2, max_length=120)
    configuration_reference: Dict[str, Any] = Field(default_factory=dict)
    secrets: Dict[str, str] = Field(default_factory=dict)
    is_enabled: bool = True


class DeployRequest(BaseModel):
    app_name: Optional[str] = None
    provider: str = "idea2app-sandbox"  # idea2app-sandbox | render | vercel | railway
    env_config: Dict[str, Any] = Field(default_factory=dict)


class ScreenshotItem(BaseModel):
    filename: str = "screenshot.png"
    data_url: str


class ScreenshotAnalyzeRequest(BaseModel):
    project_id: Optional[int] = None
    screenshots: List[ScreenshotItem] = Field(..., min_length=1, max_length=4)
    prompt: str = ""
    app_type: str = "Full-Stack Web App"
    design_style: str = "aurora-glass"


class VoiceAnalyzeRequest(BaseModel):
    project_id: Optional[int] = None
    transcript: str = Field(..., min_length=5, max_length=12000)
    app_type: str = "Full-Stack Web App"
    design_preferences: Dict[str, Any] = Field(default_factory=dict)


class MultimodalGenerateRequest(BaseModel):
    project_id: Optional[int] = None
    project_name: Optional[str] = None
    generation_mode: str = "multimodal"  # text | voice | screenshot | multimodal
    prompt: str = ""
    voice_transcript: Optional[str] = None
    screenshots: List[ScreenshotItem] = Field(default_factory=list)
    app_type: str = "Full-Stack Web App"
    design_preferences: Dict[str, Any] = Field(default_factory=dict)
    tech_stack: Dict[str, Any] = Field(default_factory=dict)
    database_preference: str = "PostgreSQL"
    auth_requirements: Dict[str, Any] = Field(default_factory=dict)
    external_apis_needed: bool = False
    specification_override: Optional[Dict[str, Any]] = None
    workflow_override: Optional[Dict[str, Any]] = None


class SectionRegenerateRequest(BaseModel):
    section: str  # hero | navigation | theme | tables | layout
    instruction: str


class SimulationRequest(BaseModel):
    scenario: str = Field(..., min_length=5, max_length=2000)
    synthetic_users_count: int = Field(default=10, ge=1, le=500)
