from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode

import httpx
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.security import (
    create_access_token,
    encrypt_secret,
    enforce_rate_limit,
    generate_secure_token,
    get_current_user,
    hash_password,
    sanitize_text,
    verify_password,
)
from app.models.models import AuthToken, User
from app.schemas.auth import (
    AuthResponse,
    ForgotPasswordRequest,
    PasswordChangeRequest,
    ResetPasswordRequest,
    UserLogin,
    UserOut,
    UserRegister,
    UserUpdate,
    VerifyEmailRequest,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"], dependencies=[Depends(enforce_rate_limit)])


def _to_user_out(user: User) -> UserOut:
    return UserOut(
        id=user.id,
        name=user.name,
        email=user.email,
        role=user.role,
        is_verified=user.is_verified,
        workspace_name=user.workspace_name,
        oauth_provider=user.oauth_provider,
        preferred_llm_provider=user.preferred_llm_provider,
        preferred_llm_model=user.preferred_llm_model,
        has_llm_key=bool(user.encrypted_llm_key),
        llm_base_url=user.llm_base_url,
        created_at=user.created_at,
    )


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    existing = db.query(User).filter(User.email == email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        name=sanitize_text(payload.name),
        email=email,
        password_hash=hash_password(payload.password),
        workspace_name=sanitize_text(payload.workspace_name or "Personal Workspace"),
        is_verified=False,
    )
    db.add(user)
    db.flush()

    verify_token = generate_secure_token(24)
    token_row = AuthToken(
        user_id=user.id,
        token=verify_token,
        token_type="email_verify",
        expires_at=datetime.now(timezone.utc) + timedelta(hours=24),
    )
    db.add(token_row)
    db.commit()
    db.refresh(user)

    access_token = create_access_token({"sub": str(user.id), "email": user.email})
    return AuthResponse(
        access_token=access_token,
        user=_to_user_out(user),
        verification_token_preview=verify_token if settings.APP_ENV != "production" else None,
    )


@router.post("/login", response_model=AuthResponse)
def login(payload: UserLogin, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated.",
        )

    access_token = create_access_token({"sub": str(user.id), "email": user.email})
    return AuthResponse(access_token=access_token, user=_to_user_out(user))


@router.post("/logout")
def logout(current_user: User = Depends(get_current_user)):
    # Stateless JWT logout acknowledgment; frontend clears token from storage.
    return {"message": "Logged out successfully.", "user_id": current_user.id}


@router.post("/verify-email")
def verify_email(payload: VerifyEmailRequest, db: Session = Depends(get_db)):
    row = (
        db.query(AuthToken)
        .filter(
            AuthToken.token == payload.token,
            AuthToken.token_type == "email_verify",
            AuthToken.used == False,  # noqa: E712
        )
        .first()
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or already used verification token.")
    expires_at = row.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Verification token has expired.")

    user = db.query(User).filter(User.id == row.user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    user.is_verified = True
    row.used = True
    db.commit()
    return {"message": "Email verified successfully.", "is_verified": True}


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    user = db.query(User).filter(User.email == email).first()
    reset_token_preview = None
    if user:
        reset_token = generate_secure_token(24)
        token_row = AuthToken(
            user_id=user.id,
            token=reset_token,
            token_type="password_reset",
            expires_at=datetime.now(timezone.utc) + timedelta(hours=2),
        )
        db.add(token_row)
        db.commit()
        if settings.APP_ENV != "production":
            reset_token_preview = reset_token

    return {
        "message": "If an account exists for this email, password reset instructions have been generated.",
        "reset_token_preview": reset_token_preview,
    }


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    row = (
        db.query(AuthToken)
        .filter(
            AuthToken.token == payload.token,
            AuthToken.token_type == "password_reset",
            AuthToken.used == False,  # noqa: E712
        )
        .first()
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or already used reset token.")
    expires_at = row.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Reset token has expired.")

    user = db.query(User).filter(User.id == row.user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    user.password_hash = hash_password(payload.new_password)
    row.used = True
    db.commit()
    return {"message": "Password has been reset successfully. You can now log in."}


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return _to_user_out(current_user)


@router.put("/me", response_model=UserOut)
def update_me(
    payload: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.name is not None:
        current_user.name = sanitize_text(payload.name)
    if payload.workspace_name is not None:
        current_user.workspace_name = sanitize_text(payload.workspace_name)
    if payload.preferred_llm_provider is not None:
        current_user.preferred_llm_provider = payload.preferred_llm_provider.strip()
    if payload.preferred_llm_model is not None:
        current_user.preferred_llm_model = payload.preferred_llm_model.strip()
    if payload.llm_base_url is not None:
        current_user.llm_base_url = payload.llm_base_url.strip() or None
    if payload.llm_api_key is not None:
        key_val = payload.llm_api_key.strip()
        current_user.encrypted_llm_key = encrypt_secret(key_val) if key_val else None

    db.commit()
    db.refresh(current_user)
    return _to_user_out(current_user)


@router.post("/change-password")
def change_password(
    payload: PasswordChangeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Current password is incorrect.")
    current_user.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"message": "Password updated successfully."}


@router.get("/google/status")
def google_oauth_status():
    if not settings.google_oauth_configured:
        return {
            "configured": False,
            "message": "Google OAuth is not configured on this server (set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET).",
        }
    params = urlencode(
        {
            "client_id": settings.GOOGLE_CLIENT_ID,
            "redirect_uri": settings.GOOGLE_REDIRECT_URI,
            "response_type": "code",
            "scope": "openid email profile",
            "access_type": "offline",
            "prompt": "consent",
        }
    )
    return {
        "configured": True,
        "auth_url": f"https://accounts.google.com/o/oauth2/v2/auth?{params}",
    }


@router.post("/google/callback", response_model=AuthResponse)
async def google_oauth_callback(code: str, db: Session = Depends(get_db)):
    if not settings.google_oauth_configured:
        raise HTTPException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            detail="Google OAuth is not configured. Please sign in with email/password or configure GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.",
        )
    async with httpx.AsyncClient(timeout=15.0) as client:
        token_resp = await client.post(
            "https://oauth2.googleapis.com/token",
            data={
                "code": code,
                "client_id": settings.GOOGLE_CLIENT_ID,
                "client_secret": settings.GOOGLE_CLIENT_SECRET,
                "redirect_uri": settings.GOOGLE_REDIRECT_URI,
                "grant_type": "authorization_code",
            },
        )
        if token_resp.status_code != 200:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Failed to exchange Google OAuth code.")
        google_tokens = token_resp.json()
        userinfo_resp = await client.get(
            "https://www.googleapis.com/oauth2/v2/userinfo",
            headers={"Authorization": f"Bearer {google_tokens.get('access_token')}"},
        )
        if userinfo_resp.status_code != 200:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Failed to fetch Google user profile.")
        profile = userinfo_resp.json()

    email = (profile.get("email") or "").lower().strip()
    if not email:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Google account did not return an email.")

    user = db.query(User).filter(User.email == email).first()
    if not user:
        user = User(
            name=sanitize_text(profile.get("name") or email.split("@")[0]),
            email=email,
            password_hash=hash_password(generate_secure_token(32)),
            is_verified=bool(profile.get("verified_email", True)),
            oauth_provider="google",
            workspace_name="Personal Workspace",
        )
        db.add(user)
        db.commit()
        db.refresh(user)

    access_token = create_access_token({"sub": str(user.id), "email": user.email})
    return AuthResponse(access_token=access_token, user=_to_user_out(user))
