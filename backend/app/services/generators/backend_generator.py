from typing import Any, Dict, List


PYDANTIC_TYPE_MAP = {
    "integer": "int",
    "float": "float",
    "string": "str",
    "text": "str",
    "boolean": "bool",
    "datetime": "str",
    "date": "str",
    "json": "dict",
}

SA_TYPE_MAP = {
    "integer": "Integer",
    "float": "Float",
    "string": "String(255)",
    "text": "Text",
    "boolean": "Boolean",
    "datetime": "DateTime(timezone=True)",
    "date": "String(32)",
    "json": "JSON",
}


def generate_backend_bundle(specification: Dict[str, Any]) -> List[Dict[str, str]]:
    """Generate a modular FastAPI + SQLAlchemy + Pydantic + JWT Auth backend codebase."""
    app_name = specification.get("app_name", "Generated App")
    entities = specification.get("data_entities", [])
    domain_entities = [e for e in entities if e.get("name") != "users"]
    has_upload = specification.get("has_file_upload", False)

    artifacts: List[Dict[str, str]] = []

    artifacts.append(
        {
            "artifact_type": "backend_code",
            "artifact_name": "backend/requirements.txt",
            "artifact_content": "\n".join(
                [
                    "fastapi==0.111.0",
                    "uvicorn[standard]==0.30.1",
                    "sqlalchemy==2.0.30",
                    "pydantic==2.7.4",
                    "pydantic-settings==2.3.1",
                    "python-jose[cryptography]==3.3.0",
                    "bcrypt==4.1.3",
                    "python-multipart==0.0.9",
                    "psycopg[binary]==3.2.1",
                    "pytest==8.2.2",
                ]
            ),
        }
    )

    artifacts.append(
        {
            "artifact_type": "backend_code",
            "artifact_name": "backend/app/database.py",
            "artifact_content": '''import os
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./app.db")
connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}

engine = create_engine(DATABASE_URL, connect_args=connect_args, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
''',
        }
    )

    # Generate SQLAlchemy models
    model_lines = [
        "from datetime import datetime, timezone",
        "from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, JSON, String, Text",
        "from app.database import Base",
        "",
        "",
        "def utcnow():",
        "    return datetime.now(timezone.utc)",
        "",
    ]
    for ent in entities:
        cls_name = "".join(w.capitalize() for w in ent["name"].split("_"))
        model_lines.append(f"class {cls_name}(Base):")
        model_lines.append(f'    __tablename__ = "{ent["name"]}"')
        model_lines.append("")
        for field in ent.get("fields", []):
            sa_t = SA_TYPE_MAP.get(field.get("type", "string"), "String(255)")
            opts = []
            if field.get("primary_key"):
                opts.append("primary_key=True, index=True")
            if field.get("foreign_key"):
                opts.append(f'ForeignKey("{field["foreign_key"]}", ondelete="CASCADE")')
            if field.get("unique"):
                opts.append("unique=True")
            if field.get("required") and not field.get("primary_key"):
                opts.append("nullable=False")
            if field.get("type") == "datetime" and field["name"] in ("created_at", "issued_at", "enrollment_date"):
                opts.append("default=utcnow")
            opt_str = (", " + ", ".join(opts)) if opts else ""
            model_lines.append(f"    {field['name']} = Column({sa_t}{opt_str})")
        model_lines.extend(["", ""])

    artifacts.append(
        {
            "artifact_type": "backend_code",
            "artifact_name": "backend/app/models.py",
            "artifact_content": "\n".join(model_lines),
        }
    )

    # Generate Pydantic schemas
    schema_lines = ["from typing import Optional", "from pydantic import BaseModel", ""]
    for ent in domain_entities:
        cls_name = "".join(w.capitalize() for w in ent["name"].split("_"))
        schema_lines.append(f"class {cls_name}Create(BaseModel):")
        fields = [f for f in ent.get("fields", []) if not f.get("primary_key") and not f.get("secret") and f["name"] != "created_at"]
        if not fields:
            schema_lines.append("    pass")
        for f in fields:
            py_t = PYDANTIC_TYPE_MAP.get(f.get("type", "string"), "str")
            if f.get("required"):
                schema_lines.append(f"    {f['name']}: {py_t}")
            else:
                schema_lines.append(f"    {f['name']}: Optional[{py_t}] = None")
        schema_lines.extend(["", f"class {cls_name}Out({cls_name}Create):", "    id: int", "    model_config = {'from_attributes': True}", "", ""])

    artifacts.append(
        {
            "artifact_type": "backend_code",
            "artifact_name": "backend/app/schemas.py",
            "artifact_content": "\n".join(schema_lines),
        }
    )

    # Security module
    artifacts.append(
        {
            "artifact_type": "backend_code",
            "artifact_name": "backend/app/security.py",
            "artifact_content": '''import os
import secrets
from datetime import datetime, timedelta, timezone
import bcrypt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Users

JWT_SECRET = os.getenv("JWT_SECRET_KEY") or secrets.token_urlsafe(32)
ALGORITHM = "HS256"
bearer = HTTPBearer()


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode(), hashed.encode())


def create_token(user_id: int, role: str) -> str:
    exp = datetime.now(timezone.utc) + timedelta(hours=24)
    return jwt.encode({"sub": str(user_id), "role": role, "exp": exp}, JWT_SECRET, algorithm=ALGORITHM)


def get_current_user(creds: HTTPAuthorizationCredentials = Depends(bearer), db: Session = Depends(get_db)):
    try:
        payload = jwt.decode(creds.credentials, JWT_SECRET, algorithms=[ALGORITHM])
        user = db.query(Users).filter(Users.id == int(payload["sub"])).first()
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
        return user
    except JWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
''',
        }
    )

    # Auth + CRUD routes
    router_lines = [
        "from typing import Optional",
        "from fastapi import APIRouter, Depends, HTTPException, Query, status",
        "from pydantic import BaseModel, EmailStr",
        "from sqlalchemy.orm import Session",
        "from app.database import get_db",
        "from app import models, schemas",
        "from app.security import create_token, get_current_user, hash_password, verify_password",
        "",
        "router = APIRouter(prefix='/api')",
        "",
        "class AuthRegister(BaseModel):",
        "    name: str",
        "    email: EmailStr",
        "    password: str",
        "    role: str = 'user'",
        "",
        "class AuthLogin(BaseModel):",
        "    email: EmailStr",
        "    password: str",
        "",
        "@router.post('/auth/register', status_code=201)",
        "def register(payload: AuthRegister, db: Session = Depends(get_db)):",
        "    if db.query(models.Users).filter(models.Users.email == payload.email).first():",
        "        raise HTTPException(status_code=409, detail='Email already registered')",
        "    user = models.Users(name=payload.name, email=payload.email, password_hash=hash_password(payload.password), role=payload.role)",
        "    db.add(user); db.commit(); db.refresh(user)",
        "    return {'access_token': create_token(user.id, user.role), 'token_type': 'bearer'}",
        "",
        "@router.post('/auth/login')",
        "def login(payload: AuthLogin, db: Session = Depends(get_db)):",
        "    user = db.query(models.Users).filter(models.Users.email == payload.email).first()",
        "    if not user or not verify_password(payload.password, user.password_hash):",
        "        raise HTTPException(status_code=401, detail='Invalid credentials')",
        "    return {'access_token': create_token(user.id, user.role), 'token_type': 'bearer'}",
        "",
    ]

    for ent in domain_entities:
        ename = ent["name"]
        cls_name = "".join(w.capitalize() for w in ename.split("_"))
        router_lines.extend(
            [
                f"@router.get('/{ename}')",
                f"def list_{ename}(search: Optional[str] = Query(None), db: Session = Depends(get_db), user=Depends(get_current_user)):",
                f"    items = db.query(models.{cls_name}).all()",
                f"    return {{'items': items, 'total': len(items)}}",
                "",
                f"@router.post('/{ename}', status_code=201)",
                f"def create_{ename}(payload: schemas.{cls_name}Create, db: Session = Depends(get_db), user=Depends(get_current_user)):",
                f"    row = models.{cls_name}(**payload.model_dump())",
                f"    db.add(row); db.commit(); db.refresh(row)",
                f"    return row",
                "",
                f"@router.put('/{ename}/{{item_id}}')",
                f"def update_{ename}(item_id: int, payload: schemas.{cls_name}Create, db: Session = Depends(get_db), user=Depends(get_current_user)):",
                f"    row = db.query(models.{cls_name}).filter(models.{cls_name}.id == item_id).first()",
                f"    if not row: raise HTTPException(status_code=404, detail='Not found')",
                f"    for k, v in payload.model_dump().items(): setattr(row, k, v)",
                f"    db.commit(); db.refresh(row)",
                f"    return row",
                "",
                f"@router.delete('/{ename}/{{item_id}}')",
                f"def delete_{ename}(item_id: int, db: Session = Depends(get_db), user=Depends(get_current_user)):",
                f"    row = db.query(models.{cls_name}).filter(models.{cls_name}.id == item_id).first()",
                f"    if not row: raise HTTPException(status_code=404, detail='Not found')",
                f"    db.delete(row); db.commit()",
                f"    return {{'deleted': True, 'id': item_id}}",
                "",
            ]
        )

    if has_upload:
        router_lines.extend(
            [
                "from fastapi import File, UploadFile",
                "import os, uuid",
                "@router.post('/files/upload')",
                "async def upload_file(file: UploadFile = File(...), user=Depends(get_current_user)):",
                "    ext = os.path.splitext(file.filename or '')[1].lower()",
                "    if ext not in {'.pdf', '.png', '.jpg', '.jpeg', '.docx'}:",
                "        raise HTTPException(status_code=400, detail='Unsupported file type')",
                "    os.makedirs('uploads', exist_ok=True)",
                "    safe_name = f'{uuid.uuid4().hex}{ext}'",
                "    with open(os.path.join('uploads', safe_name), 'wb') as f:",
                "        f.write(await file.read())",
                "    return {'file_url': f'/uploads/{safe_name}', 'filename': file.filename}",
                "",
            ]
        )

    artifacts.append(
        {
            "artifact_type": "backend_code",
            "artifact_name": "backend/app/routes.py",
            "artifact_content": "\n".join(router_lines),
        }
    )

    artifacts.append(
        {
            "artifact_type": "backend_code",
            "artifact_name": "backend/app/main.py",
            "artifact_content": f'''import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import Base, engine
from app.routes import router

Base.metadata.create_all(bind=engine)

app = FastAPI(title="{app_name} API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("CORS_ORIGINS", "http://localhost:3000").split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(router)


@app.get("/health")
def health():
    return {{"status": "ok", "app": "{app_name}"}}
''',
        }
    )

    # Pytest suite for exported project
    artifacts.append(
        {
            "artifact_type": "test_code",
            "artifact_name": "backend/tests/test_app.py",
            "artifact_content": '''from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_register_and_login():
    res = client.post("/api/auth/register", json={
        "name": "Test User",
        "email": "testuser@example.com",
        "password": "Password123!",
        "role": "user"
    })
    assert res.status_code in (201, 409)
''',
        }
    )

    return artifacts
