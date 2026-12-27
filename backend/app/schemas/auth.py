from datetime import datetime
from typing import Optional
from pydantic import BaseModel, EmailStr, Field


class UserRegister(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    workspace_name: Optional[str] = Field(default="Personal Workspace", max_length=150)


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str = Field(..., min_length=10)
    new_password: str = Field(..., min_length=8, max_length=128)


class VerifyEmailRequest(BaseModel):
    token: str = Field(..., min_length=10)


class UserUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    workspace_name: Optional[str] = Field(default=None, max_length=150)
    preferred_llm_provider: Optional[str] = Field(default=None, max_length=50)
    preferred_llm_model: Optional[str] = Field(default=None, max_length=100)
    llm_api_key: Optional[str] = Field(default=None, max_length=512)
    llm_base_url: Optional[str] = Field(default=None, max_length=255)


class PasswordChangeRequest(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=8, max_length=128)


class UserOut(BaseModel):
    id: int
    name: str
    email: EmailStr
    role: str
    is_verified: bool
    workspace_name: str
    oauth_provider: Optional[str] = None
    preferred_llm_provider: str
    preferred_llm_model: str
    has_llm_key: bool = False
    llm_base_url: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut
    verification_token_preview: Optional[str] = None
