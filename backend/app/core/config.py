import os
import secrets
from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


def _resolve_jwt_secret() -> str:
    env_val = os.environ.get("JWT_SECRET_KEY")
    if env_val:
        return env_val
    secret_file = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), ".dev_jwt_secret")
    if os.path.exists(secret_file):
        try:
            stored = open(secret_file, "r", encoding="utf-8").read().strip()
            if stored:
                return stored
        except OSError:
            pass
    generated = secrets.token_urlsafe(32)
    try:
        with open(secret_file, "w", encoding="utf-8") as f:
            f.write(generated)
    except OSError:
        pass
    return generated


class Settings(BaseSettings):
    APP_NAME: str = "Idea2App"
    APP_ENV: str = "development"
    DEBUG: bool = False

    # Database: PostgreSQL in production (postgresql+psycopg://...), SQLite supported for local zero-config dev
    DATABASE_URL: str = "sqlite:///./idea2app.db"
    REDIS_URL: str = ""

    # Security & Auth — never hardcode production secrets; persisted local dev secret only when env var unset
    JWT_SECRET_KEY: str = _resolve_jwt_secret()
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours
    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"

    # Optional Google OAuth
    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    GOOGLE_REDIRECT_URI: str = "http://localhost:3000/auth/google/callback"

    # Configurable LLM Provider (OpenAI or OpenAI-compatible endpoint)
    OPENAI_API_KEY: str = ""
    OPENAI_BASE_URL: str = "https://api.openai.com/v1"
    OPENAI_MODEL: str = "gpt-4o-mini"

    # Optional Deployment Tokens
    VERCEL_TOKEN: str = ""
    RENDER_API_KEY: str = ""
    FRONTEND_PUBLIC_URL: str = "http://localhost:3000"
    BACKEND_PUBLIC_URL: str = "http://localhost:8000"

    # Rate Limiting
    RATE_LIMIT_REQUESTS: int = 120
    RATE_LIMIT_WINDOW_SECONDS: int = 60

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def llm_configured(self) -> bool:
        return bool(self.OPENAI_API_KEY and self.OPENAI_API_KEY.strip())

    @property
    def google_oauth_configured(self) -> bool:
        return bool(self.GOOGLE_CLIENT_ID and self.GOOGLE_CLIENT_SECRET)


@lru_cache()
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
