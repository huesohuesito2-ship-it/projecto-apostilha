from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import re
import logging
import uuid
import asyncio
import secrets
import hmac
import hashlib
from html import escape
import bcrypt
import jwt
import resend
import mercadopago
from io import BytesIO
from datetime import datetime, timezone, timedelta
from typing import List, Optional, Literal

from fastapi import FastAPI, APIRouter, Depends, HTTPException, Request, Response, UploadFile, File, status, BackgroundTasks
from fastapi.responses import FileResponse, JSONResponse, Response as FastResponse
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr, field_validator
from pymongo.errors import DuplicateKeyError
from html import escape as html_escape

from simulados import build_router as build_simulados_router
from simulados_seed import SIMULADOS as SIM_SEED
from emailer import send_managed_email, managed_email_available
import activity as activity_mod
import wallet as wallet_mod
import concursos as concursos_mod
from catalog_utils import slugify, unique_path, sort_catalog, BADGES
from storage import APP_NAME, get_object, put_object
from starlette.concurrency import run_in_threadpool
from pypdf import PdfReader, PdfWriter
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import Color


# ─────────────────────────────────────────────────────────────────────────────
# Setup
# ─────────────────────────────────────────────────────────────────────────────
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

UPLOAD_DIR = ROOT_DIR / 'uploads'
PDF_DIR = UPLOAD_DIR / 'pdfs'
COVER_DIR = UPLOAD_DIR / 'covers'
PDF_DIR.mkdir(parents=True, exist_ok=True)
COVER_DIR.mkdir(parents=True, exist_ok=True)

JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7  # 7 days

# Resend defaults from .env (admin can override via DB config at /api/admin/email-config)
ENV_RESEND_API_KEY = os.environ.get("RESEND_API_KEY", "").strip()
ENV_SENDER_EMAIL = os.environ.get("SENDER_EMAIL", "onboarding@resend.dev")
ENV_SENDER_NAME = os.environ.get("SENDER_NAME", "ConcursoAprova")

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger("concurso-aprova")

app = FastAPI(title="ConcursoAprova API")
api_router = APIRouter(prefix="/api")


# ─────────────────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────────────────
def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


def get_jwt_secret() -> str:
    return os.environ["JWT_SECRET"]


def create_access_token(user_id: str, email: str, role: str) -> str:
    payload = {
        "sub": user_id, "email": email, "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
        "type": "access",
    }
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)


async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth = request.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            token = auth[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Não autenticado")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Token inválido")
        user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
        if not user:
            raise HTTPException(status_code=401, detail="Usuário não encontrado")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Sessão expirada")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token inválido")


async def require_admin(user: dict = Depends(get_current_user)) -> dict:
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Acesso restrito a administradores")
    return user


def set_auth_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key="access_token", value=token, httponly=True, secure=True,
        samesite="none", max_age=ACCESS_TOKEN_EXPIRE_MINUTES * 60, path="/",
    )


def clean_doc(doc: dict) -> dict:
    if not doc:
        return doc
    doc.pop("_id", None)
    return doc


# ─────────────────────────────────────────────────────────────────────────────
# Email service (Resend with graceful fallback + DB-driven config)
# ─────────────────────────────────────────────────────────────────────────────
async def get_email_config() -> dict:
    """Returns active email config: DB overrides .env if set."""
    cfg = await db.email_config.find_one({"id": "default"}, {"_id": 0}) or {}
    api_key = (cfg.get("api_key") or "").strip() or ENV_RESEND_API_KEY
    sender_email = (cfg.get("sender_email") or "").strip() or ENV_SENDER_EMAIL
    sender_name = (cfg.get("sender_name") or "").strip() or ENV_SENDER_NAME
    return {"api_key": api_key, "sender_email": sender_email, "sender_name": sender_name}


async def send_email(to: str, subject: str, html: str) -> bool:
    cfg = await get_email_config()
    api_key = cfg["api_key"]
    if not api_key:
        if managed_email_available():
            try:
                await send_managed_email(to=[to], subject=subject, html=html)
                logger.info(f"📧 Email (managed) sent to {to}")
                return True
            except Exception as e:
                logger.error(f"📧 Managed email failed to {to}: {e}")
                return False
        logger.info(f"📧 [EMAIL MOCK] To: {to} | Subject: {subject}\n--- HTML ---\n{html}\n--- END ---")
        return True
    try:
        resend.api_key = api_key
        params = {
            "from": f"{cfg['sender_name']} <{cfg['sender_email']}>",
            "to": [to],
            "subject": subject,
            "html": html,
        }
        result = await asyncio.to_thread(resend.Emails.send, params)
        logger.info(f"📧 Email sent to {to}: {result.get('id')}")
        return True
    except Exception as e:
        logger.error(f"📧 Email failed to {to}: {e}")
        return False


def email_template(title: str, body_html: str, cta_label: Optional[str] = None, cta_url: Optional[str] = None) -> str:
    cta_html = ""
    if cta_label and cta_url and cta_url.startswith("https://"):
        cta_html = f"""
        <tr><td align="center" style="padding:24px 0;">
            <a href="{cta_url}" style="background:#fbbf24;color:#0f172a;font-weight:bold;
               text-decoration:none;padding:14px 32px;display:inline-block;
               font-family:Arial,sans-serif;">{cta_label}</a>
        </td></tr>"""
    return f"""<!DOCTYPE html>
<html><body style="margin:0;padding:0;background:#f8fafc;font-family:Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;padding:40px 20px;">
<tr><td align="center">
<table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border:1px solid #e2e8f0;">
<tr><td style="background:#0f172a;padding:24px;text-align:center;">
  <span style="color:#fbbf24;font-weight:bold;font-size:20px;letter-spacing:-0.5px;">ConcursoAprova</span>
</td></tr>
<tr><td style="padding:32px;">
  <h1 style="margin:0 0 16px;color:#0f172a;font-size:24px;letter-spacing:-0.5px;">{title}</h1>
  <div style="color:#475569;font-size:15px;line-height:1.6;">{body_html}</div>
</td></tr>
{cta_html}
<tr><td style="padding:24px;border-top:1px solid #e2e8f0;text-align:center;color:#94a3b8;font-size:12px;">
  © {datetime.now().year} ConcursoAprova · Goiânia, GO
</td></tr>
</table></td></tr></table></body></html>"""


# ─────────────────────────────────────────────────────────────────────────────
# PDF watermark
# ─────────────────────────────────────────────────────────────────────────────
def _make_watermark_pdf(email: str, name: str, order_id: str, page_size=A4) -> BytesIO:
    """Generates a transparent watermark PDF the size of the document."""
    buf = BytesIO()
    c = canvas.Canvas(buf, pagesize=page_size)
    width, height = page_size
    label = f"Licenciado para: {name} <{email}>  |  Pedido #{order_id[:8]}  |  CONFIDENCIAL"

    # Diagonal big watermark
    c.saveState()
    c.translate(width / 2, height / 2)
    c.rotate(35)
    c.setFillColor(Color(0.9, 0.6, 0.0, alpha=0.10))
    c.setFont("Helvetica-Bold", 56)
    c.drawCentredString(0, 0, "CONCURSO APROVA")
    c.restoreState()

    # Top + bottom strips with email
    c.setFillColor(Color(0.05, 0.1, 0.2, alpha=0.55))
    c.setFont("Helvetica", 8)
    c.drawString(20, height - 14, label)
    c.drawString(20, 10, label)

    c.showPage()
    c.save()
    buf.seek(0)
    return buf


def watermark_pdf_bytes(pdf_path: Path, email: str, name: str, order_id: str) -> bytes:
    reader = PdfReader(str(pdf_path))
    writer = PdfWriter()
    for page in reader.pages:
        media_box = page.mediabox
        width = float(media_box.width)
        height = float(media_box.height)
        wm_pdf = _make_watermark_pdf(email, name, order_id, page_size=(width, height))
        wm_reader = PdfReader(wm_pdf)
        page.merge_page(wm_reader.pages[0])
        writer.add_page(page)
    out = BytesIO()
    writer.write(out)
    out.seek(0)
    return out.getvalue()


# ─────────────────────────────────────────────────────────────────────────────
# Models
# ─────────────────────────────────────────────────────────────────────────────
class RegisterIn(BaseModel):
    name: str
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    ref: Optional[str] = None


class LoginIn(BaseModel):
    email: str  # accepts e-mail OR plain username (e.g. "donas")
    password: str


class ForgotPasswordIn(BaseModel):
    email: EmailStr


class ResetPasswordIn(BaseModel):
    email: EmailStr
    code: str = Field(min_length=6, max_length=6)
    new_password: str = Field(min_length=8, max_length=128)


class ApostilaIn(BaseModel):
    title: str
    subtitle: Optional[str] = ""
    organization: str
    role_target: str
    description: Optional[str] = ""
    summary: List[str] = []
    pages: int = 0
    price: float
    is_published: bool = True
    is_featured: bool = False
    cover_url: Optional[str] = None
    pdf_filename: Optional[str] = None
    # ── Concurso details (rich info for buyer page) ──
    banca: Optional[str] = ""              # ex: "CEBRASPE", "FGV", "FUNDATEC"
    salary: Optional[float] = 0            # salário inicial em R$
    vacancies: Optional[int] = 0           # vagas previstas
    education_level: Optional[str] = ""    # "Médio", "Superior", "Médio/Superior"
    edital_status: Optional[str] = ""      # "Previsto 2026", "Edital publicado", "Inscrições abertas", "Aplicada"
    prova_date: Optional[str] = ""         # ex: "Agosto/2026", "A definir"
    workload_hours: Optional[int] = 0      # carga horária estimada de estudo
    modules_count: Optional[int] = 0       # nº de módulos
    bonus_items: List[str] = []            # bônus inclusos
    differentials: List[str] = []          # por que comprar essa apostila
    last_update: Optional[str] = ""        # ex: "Janeiro/2026"
    # ── Vitrine / URL ──
    is_pinned: bool = False                # fixar no topo da página inicial
    pin_order: int = 0                     # posição entre as fixadas (1 = primeira)
    badge: Optional[str] = ""              # "", "lancamento", "mais_vendida", "edital_publicado"
    original_price: Optional[float] = None # preço "de" (riscado) — deve ser maior que price
    org_slug: Optional[str] = ""           # /concurso/{org_slug}/{role_slug}; vazio = automático
    role_slug: Optional[str] = ""
    syllabus: List[str] = []               # conteúdo programático / sumário por disciplina
    target_audience: List[str] = []        # para quem é
    faq: List[dict] = []                   # [{q, a}]
    info_custom: bool = False              # True = banca/edital/prova/escolaridade próprios (não herda do concurso)
    manual_fields: List[str] = []          # campos automáticos sobrescritos à mão: pages, modules_count, last_update


class SiteContactIn(BaseModel):
    support_email: str = Field("", max_length=120)
    whatsapp: str = Field("", max_length=40)
    company: str = Field("", max_length=160)
    instagram: str = Field("", max_length=120)


SITE_CONTACT_FIELDS = ("support_email", "whatsapp", "company", "instagram")


class ApostilaDefaultsIn(BaseModel):
    bonus_items: List[str] = []
    differentials: List[str] = []


class OrderCreateIn(BaseModel):
    apostila_id: Optional[str] = None
    simulado_id: Optional[str] = None
    payment_method: Literal["pix", "card"]
    coupon_code: Optional[str] = None
    use_balance: bool = False


class CouponIn(BaseModel):
    code: str
    discount_type: Literal["percent", "fixed"]
    discount_value: float
    valid_until: Optional[str] = None  # ISO date
    max_uses: int = 0  # 0 = unlimited
    is_active: bool = True


class ValidateCouponIn(BaseModel):
    code: str
    apostila_id: str


class ReviewIn(BaseModel):
    rating: int = Field(ge=1, le=5)
    comment: str = Field(min_length=3, max_length=500)


class MPConfigIn(BaseModel):
    access_token: str
    public_key: str
    account_label: Optional[str] = ""


class EmailConfigIn(BaseModel):
    api_key: Optional[str] = ""
    sender_email: Optional[str] = ""
    sender_name: Optional[str] = ""


class EmailTestIn(BaseModel):
    to: EmailStr


# ─────────────────────────────────────────────────────────────────────────────
# Mercado Pago
# ─────────────────────────────────────────────────────────────────────────────
async def get_mp_sdk() -> Optional[mercadopago.SDK]:
    cfg = await db.mp_config.find_one({"id": "default"}, {"_id": 0})
    if not cfg or not cfg.get("access_token"):
        return None
    return mercadopago.SDK(cfg["access_token"])


async def create_mp_payment(*, ref_id: str, amount: float, title: str, method: str, user: dict, back_path: str) -> dict:
    sdk = await get_mp_sdk()
    if not sdk:
        return {"mp_error": "Mercado Pago não configurado pelo administrador"}
    try:
        front = os.environ.get("FRONTEND_URL", "")
        req = mercadopago.config.RequestOptions()
        req.custom_headers = {"x-idempotency-key": ref_id}
        if method == "pix":
            payment_data = {
                "transaction_amount": amount, "description": title, "payment_method_id": "pix",
                "payer": {"email": user["email"], "first_name": user["name"]},
                "external_reference": ref_id,
            }
            if front:
                payment_data["notification_url"] = f"{front}/api/webhooks/mercadopago"
            res = sdk.payment().create(payment_data, req)
            resp = res.get("response", {})
            if res.get("status") in (200, 201):
                td = (resp.get("point_of_interaction", {}) or {}).get("transaction_data", {}) or {}
                return {"mp_payment_id": str(resp.get("id")), "pix_qr_code": td.get("qr_code"),
                        "pix_qr_code_base64": td.get("qr_code_base64"), "pix_copy_paste": td.get("qr_code")}
            return {"mp_error": resp.get("message", "Erro ao gerar PIX")}
        pref_data = {
            "items": [{"title": title, "quantity": 1, "currency_id": "BRL", "unit_price": amount}],
            "payer": {"email": user["email"], "name": user["name"]},
            "external_reference": ref_id,
            "back_urls": {"success": f"{front}{back_path}", "failure": f"{front}{back_path}", "pending": f"{front}{back_path}"},
            "auto_return": "approved",
            "payment_methods": {"excluded_payment_types": [{"id": "ticket"}, {"id": "atm"}], "installments": 12},
        }
        if front:
            pref_data["notification_url"] = f"{front}/api/webhooks/mercadopago"
        else:
            pref_data.pop("back_urls"), pref_data.pop("auto_return")
        res = sdk.preference().create(pref_data, req)
        resp = res.get("response", {})
        if res.get("status") in (200, 201):
            return {"mp_preference_id": resp.get("id"), "checkout_url": resp.get("init_point")}
        return {"mp_error": resp.get("message", "Erro ao criar checkout")}
    except Exception as e:
        logger.exception("MP failed")
        return {"mp_error": str(e)}


# ─────────────────────────────────────────────────────────────────────────────
# Coupon helpers
# ─────────────────────────────────────────────────────────────────────────────
async def find_coupon(code: str) -> Optional[dict]:
    return await db.coupons.find_one({"code": code.upper().strip(), "is_active": True}, {"_id": 0})


def is_coupon_valid(coupon: dict) -> tuple[bool, str]:
    if not coupon.get("is_active"):
        return False, "Cupom inativo"
    if coupon.get("valid_until"):
        try:
            until = datetime.fromisoformat(coupon["valid_until"].replace("Z", "+00:00"))
            if until.tzinfo is None:
                until = until.replace(tzinfo=timezone.utc)
            if datetime.now(timezone.utc) > until:
                return False, "Cupom expirado"
        except Exception:
            pass
    if coupon.get("max_uses", 0) > 0 and coupon.get("used_count", 0) >= coupon["max_uses"]:
        return False, "Cupom esgotado"
    return True, "ok"


def apply_coupon_discount(price: float, coupon: dict) -> float:
    if coupon["discount_type"] == "percent":
        discount = price * (coupon["discount_value"] / 100.0)
    else:
        discount = float(coupon["discount_value"])
    return max(0.5, round(price - discount, 2))


# ─────────────────────────────────────────────────────────────────────────────
# Auth
# ─────────────────────────────────────────────────────────────────────────────
CODE_TTL_MIN = 10
CODE_COOLDOWN_SEC = 60
CODE_MAX_ATTEMPTS = 5
LOGIN_MAX_FAILS = 5
LOGIN_LOCK_MIN = 15


def _hash_code(email: str, purpose: str, code: str) -> str:
    return hmac.new(get_jwt_secret().encode(), f"{email}:{purpose}:{code}".encode(), hashlib.sha256).hexdigest()


def code_email_html(name: str, code: str, purpose: str) -> tuple[str, str]:
    if purpose == "verify":
        subject = f"{code} é o seu código de verificação — ConcursoAprova"
        title = "Confirme o seu e-mail"
        intro = "Use o código abaixo para concluir o seu cadastro na ConcursoAprova."
    else:
        subject = f"{code} é o seu código para redefinir a senha — ConcursoAprova"
        title = "Redefinição de senha"
        intro = "Recebemos um pedido para redefinir a senha da sua conta. Use o código abaixo para criar uma nova senha."
    digits = "".join(
        f'<td style="padding:0 4px;"><div style="background:#f1f5f9;border:1px solid #cbd5e1;width:44px;height:56px;'
        f'line-height:56px;text-align:center;font-size:28px;font-weight:bold;color:#0f172a;font-family:Courier New,monospace;">{d}</div></td>'
        for d in code
    )
    body = f"""
    <p>Olá, {escape(name.split()[0] if name else "aluno")}!</p>
    <p>{intro}</p>
    <table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:24px auto;"><tr>{digits}</tr></table>
    <p style="text-align:center;font-size:13px;color:#64748b;">O código expira em <strong>{CODE_TTL_MIN} minutos</strong> e só pode ser usado uma vez.</p>
    <p style="font-size:13px;color:#64748b;">Se você não fez esta solicitação, ignore este e-mail: nada será alterado na sua conta.
    A equipe ConcursoAprova nunca pede senhas ou dados de cartão por e-mail.</p>
    """
    return subject, email_template(title, body)


async def issue_code(email: str, purpose: str, name: str, background_tasks: BackgroundTasks) -> None:
    last = await db.auth_codes.find_one({"email": email, "purpose": purpose}, {"_id": 0, "created_at": 1})
    if last:
        elapsed = (datetime.now(timezone.utc) - datetime.fromisoformat(last["created_at"])).total_seconds()
        if elapsed < CODE_COOLDOWN_SEC:
            wait = int(CODE_COOLDOWN_SEC - elapsed) + 1
            raise HTTPException(status_code=429, detail=f"Aguarde {wait}s para solicitar um novo código.")
    code = f"{secrets.randbelow(10**6):06d}"
    now = datetime.now(timezone.utc)
    await db.auth_codes.delete_many({"email": email, "purpose": purpose})
    await db.auth_codes.insert_one({
        "email": email, "purpose": purpose, "code_hash": _hash_code(email, purpose, code),
        "attempts": 0, "created_at": now.isoformat(),
        "expire_at": now + timedelta(minutes=CODE_TTL_MIN),
    })
    subject, html = code_email_html(name, code, purpose)
    background_tasks.add_task(send_email, email, subject, html)


async def consume_code(email: str, purpose: str, code: str) -> None:
    rec = await db.auth_codes.find_one({"email": email, "purpose": purpose})
    invalid = HTTPException(status_code=400, detail="Código inválido ou expirado.")
    if not rec:
        raise invalid
    exp = rec["expire_at"]
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if datetime.now(timezone.utc) > exp:
        await db.auth_codes.delete_one({"_id": rec["_id"]})
        raise invalid
    if rec["attempts"] >= CODE_MAX_ATTEMPTS:
        await db.auth_codes.delete_one({"_id": rec["_id"]})
        raise HTTPException(status_code=400, detail="Muitas tentativas. Solicite um novo código.")
    if not hmac.compare_digest(rec["code_hash"], _hash_code(email, purpose, code.strip())):
        await db.auth_codes.update_one({"_id": rec["_id"]}, {"$inc": {"attempts": 1}})
        raise invalid
    await db.auth_codes.delete_one({"_id": rec["_id"]})


def public_user(user: dict) -> dict:
    return {**{k: user[k] for k in ("id", "name", "email", "role", "created_at")}, "balance": user.get("balance", 0)}


@api_router.post("/auth/register")
async def register(payload: RegisterIn, background_tasks: BackgroundTasks, request: Request):
    email = payload.email.lower().strip()
    name = " ".join(payload.name.split())
    if len(name) < 3 or " " not in name:
        raise HTTPException(status_code=400, detail="Informe seu nome completo (nome e sobrenome).")
    existing = await db.users.find_one({"email": email})
    if existing and existing.get("email_verified") is not False:
        raise HTTPException(status_code=400, detail="E-mail já cadastrado. Faça login ou recupere sua senha.")
    if existing:
        name = existing["name"]
    else:
        referrer = await db.users.find_one({"referral_code": wallet_mod.normalize_ref(payload.ref)}, {"_id": 0, "id": 1}) if payload.ref else None
        new_id = str(uuid.uuid4())
        await db.users.insert_one({
            "id": new_id, "name": name, "email": email,
            "password_hash": hash_password(payload.password), "role": "user", "email_verified": False,
            "balance": 0.0, "referred_by": referrer["id"] if referrer else None,
            "created_at": now_iso(),
        })
        await wallet_mod.ensure_referral_code(db, new_id)
        await activity_mod.log_event(db, request, "signup", f"Novo cadastro realizado: {activity_mod.first_name(name)}")
    await issue_code(email, "verify", name, background_tasks)
    return {"ok": True, "verification_required": True, "email": email}


class VerifyEmailIn(BaseModel):
    email: EmailStr
    code: str = Field(min_length=6, max_length=6)


class ResendCodeIn(BaseModel):
    email: EmailStr


@api_router.post("/auth/verify-email")
async def verify_email(payload: VerifyEmailIn, response: Response):
    email = payload.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user:
        raise HTTPException(status_code=400, detail="Código inválido ou expirado.")
    await consume_code(email, "verify", payload.code)
    await db.users.update_one({"id": user["id"]}, {"$set": {"email_verified": True}})
    token = create_access_token(user["id"], user["email"], user["role"])
    set_auth_cookie(response, token)
    return {"token": token, "user": public_user(user)}


@api_router.post("/auth/resend-code")
async def resend_code(payload: ResendCodeIn, background_tasks: BackgroundTasks):
    email = payload.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if user and user.get("email_verified") is False:
        await issue_code(email, "verify", user["name"], background_tasks)
    return {"ok": True}


@api_router.post("/auth/login")
async def login(payload: LoginIn, response: Response, background_tasks: BackgroundTasks, request: Request):
    email = payload.email.lower().strip()
    attempt = await db.login_attempts.find_one({"identifier": email})
    if attempt and attempt.get("locked_until") and attempt["locked_until"].replace(tzinfo=timezone.utc) > datetime.now(timezone.utc):
        raise HTTPException(status_code=429, detail="Muitas tentativas de login. Tente novamente em 15 minutos ou redefina sua senha.")
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(payload.password, user["password_hash"]):
        fails = (attempt or {}).get("count", 0) + 1
        upd = {"count": fails}
        if fails >= LOGIN_MAX_FAILS:
            upd = {"count": 0, "locked_until": datetime.now(timezone.utc) + timedelta(minutes=LOGIN_LOCK_MIN)}
        await db.login_attempts.update_one({"identifier": email}, {"$set": {**upd, "expire_at": datetime.now(timezone.utc) + timedelta(minutes=LOGIN_LOCK_MIN)}}, upsert=True)
        raise HTTPException(status_code=401, detail="E-mail ou senha inválidos")
    await db.login_attempts.delete_one({"identifier": email})
    if user.get("email_verified") is False:
        try:
            await issue_code(email, "verify", user["name"], background_tasks)
        except HTTPException:
            pass
        raise HTTPException(status_code=403, detail="EMAIL_NAO_VERIFICADO")
    token = create_access_token(user["id"], user["email"], user["role"])
    set_auth_cookie(response, token)
    if user.get("role") != "admin":
        await activity_mod.log_event(db, request, "login", f"Login: {activity_mod.first_name(user['name'])}")
    return {"token": token, "user": public_user(user)}


@api_router.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    return {"ok": True}


@api_router.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return user


@api_router.post("/auth/forgot-password")
async def forgot_password(payload: ForgotPasswordIn, background_tasks: BackgroundTasks):
    email = payload.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if user:
        try:
            await issue_code(email, "reset", user["name"], background_tasks)
        except HTTPException:
            pass
    return {"ok": True, "message": "Se o e-mail estiver cadastrado, você receberá um código em instantes."}


@api_router.post("/auth/reset-password")
async def reset_password(payload: ResetPasswordIn):
    email = payload.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user:
        raise HTTPException(status_code=400, detail="Código inválido ou expirado.")
    await consume_code(email, "reset", payload.code)
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"password_hash": hash_password(payload.new_password), "email_verified": True}},
    )
    await db.login_attempts.delete_one({"identifier": email})
    return {"ok": True}


# ─────────────────────────────────────────────────────────────────────────────
# Public Apostilas + Reviews
# ─────────────────────────────────────────────────────────────────────────────
async def _short_names() -> dict:
    return {c["name"]: c["short_name"] async for c in db.concursos.find(
        {"short_name": {"$nin": [None, ""]}}, {"_id": 0, "name": 1, "short_name": 1})}


async def _attach_rating(d: dict) -> dict:
    d["org_short_name"] = (await _short_names()).get(d.get("organization"), "")
    agg = await db.reviews.aggregate([
        {"$match": {"apostila_id": d["id"]}},
        {"$group": {"_id": None, "avg": {"$avg": "$rating"}, "count": {"$sum": 1}}},
    ]).to_list(1)
    d["rating_avg"] = round(agg[0]["avg"], 1) if agg else 0
    d["rating_count"] = agg[0]["count"] if agg else 0
    d["editais"] = await concursos_mod.concurso_editais_for(db, d)
    for k in ("edital_path", "edital_sha256", "manual_fields"):
        d.pop(k, None)
    return d


@api_router.get("/apostilas")
async def list_apostilas(organization: Optional[str] = None, featured: Optional[bool] = None,
                         pinned: Optional[bool] = None):
    query = {"is_published": True}
    if organization:
        query["organization"] = organization
    if featured is True:
        query["is_featured"] = True
    if pinned is True:
        query["is_pinned"] = True
    docs = sort_catalog(await db.apostilas.find(query, {"_id": 0}).to_list(500))
    ratings = {r["_id"]: r async for r in db.reviews.aggregate([
        {"$match": {"apostila_id": {"$in": [d["id"] for d in docs]}}},
        {"$group": {"_id": "$apostila_id", "avg": {"$avg": "$rating"}, "count": {"$sum": 1}}},
    ])}
    shorts = await _short_names()
    for d in docs:
        d["org_short_name"] = shorts.get(d.get("organization"), "")
        r = ratings.get(d["id"])
        d["rating_avg"] = round(r["avg"], 1) if r else 0
        d["rating_count"] = r["count"] if r else 0
    return docs


@api_router.get("/apostilas/by-path/{org_slug}/{role_slug}")
async def get_apostila_by_path(org_slug: str, role_slug: str):
    doc = await db.apostilas.find_one(
        {"org_slug": org_slug.lower(), "role_slug": role_slug.lower(), "is_published": True}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Apostila não encontrada")
    return await _attach_rating(doc)


@api_router.get("/search")
async def global_search(q: str = ""):
    ql = q.strip().lower()
    if len(ql) < 2:
        return {"apostilas": [], "simulados": []}
    fields = ("title", "subtitle", "organization", "role_target", "banca")
    terms = ql.split()

    def match(d):
        hay = " ".join(str(d.get(f) or "") for f in fields).lower()
        hay = hay + " " + slugify(hay).replace("-", " ")
        return all(t in hay or slugify(t) in hay for t in terms)

    aps = [d for d in sort_catalog(await db.apostilas.find({"is_published": True}, {"_id": 0}).to_list(1000)) if match(d)]
    sims = [d for d in await db.simulados.find({"is_published": True, "deleted": {"$ne": True}}, {"_id": 0}).to_list(500) if match(d)]
    pick = lambda d, extra: {k: d.get(k) for k in ("id", "title", "organization", "role_target", "banca", *extra)}
    return {
        "apostilas": [pick(d, ("price", "original_price", "org_slug", "role_slug", "badge")) for d in aps[:8]],
        "simulados": [pick(d, ("price",)) for d in sims[:5]],
    }


@api_router.get("/apostilas/{apostila_id}")
async def get_apostila(apostila_id: str):
    doc = await db.apostilas.find_one({"id": apostila_id, "is_published": True}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Apostila não encontrada")
    return await _attach_rating(doc)


@api_router.get("/organizations")
async def list_orgs():
    pipeline = [
        {"$match": {"is_published": True}},
        {"$group": {"_id": "$organization", "count": {"$sum": 1}}},
        {"$sort": {"_id": 1}},
    ]
    out = []
    async for row in db.apostilas.aggregate(pipeline):
        out.append({"organization": row["_id"], "count": row["count"]})
    return out


@api_router.get("/apostilas/{apostila_id}/reviews")
async def list_reviews(apostila_id: str):
    docs = await db.reviews.find({"apostila_id": apostila_id}, {"_id": 0}).sort("created_at", -1).to_list(200)
    return docs


@api_router.post("/apostilas/{apostila_id}/reviews")
async def create_review(apostila_id: str, payload: ReviewIn, user: dict = Depends(get_current_user)):
    apostila = await db.apostilas.find_one({"id": apostila_id, "is_published": True}, {"_id": 0})
    if not apostila:
        raise HTTPException(status_code=404, detail="Apostila não encontrada")
    # Must have at least one approved order for this apostila (admin can review without)
    if user.get("role") != "admin":
        order = await db.orders.find_one({"user_id": user["id"], "apostila_id": apostila_id, "status": "approved"})
        if not order:
            raise HTTPException(status_code=403, detail="Apenas alunos que compraram podem avaliar")
    # one review per user per apostila
    existing = await db.reviews.find_one({"user_id": user["id"], "apostila_id": apostila_id})
    review_doc = {
        "id": existing["id"] if existing else str(uuid.uuid4()),
        "apostila_id": apostila_id,
        "user_id": user["id"],
        "user_name": user["name"],
        "rating": int(payload.rating),
        "comment": payload.comment.strip(),
        "created_at": existing["created_at"] if existing else now_iso(),
        "updated_at": now_iso(),
    }
    await db.reviews.update_one(
        {"user_id": user["id"], "apostila_id": apostila_id},
        {"$set": review_doc},
        upsert=True,
    )
    return clean_doc(review_doc)


# ─────────────────────────────────────────────────────────────────────────────
# Admin Apostilas CRUD + Files
# ─────────────────────────────────────────────────────────────────────────────
@api_router.get("/admin/apostilas")
async def admin_list_apostilas(_: dict = Depends(require_admin)):
    docs = await db.apostilas.find({}, {"_id": 0}).to_list(1000)
    return sort_catalog(docs)


MESES_PT = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro",
            "Outubro", "Novembro", "Dezembro"]


async def _normalize_apostila(doc: dict, exclude_id: Optional[str] = None) -> dict:
    for key, label in (("title", "Título"), ("organization", "Concurso"), ("role_target", "Cargo")):
        doc[key] = " ".join(str(doc.get(key) or "").split())
        if not doc[key]:
            raise HTTPException(status_code=400, detail=f"Informe o campo obrigatório: {label}")
    doc["description"] = doc.get("description") or ""
    doc["manual_fields"] = [f for f in doc.get("manual_fields", []) if f in ("pages", "modules_count", "last_update")]
    doc["summary"] = [x.strip() for x in doc.get("summary", []) if str(x).strip()]
    if "modules_count" not in doc["manual_fields"]:
        doc["modules_count"] = len(doc["summary"])
    if "last_update" not in doc["manual_fields"]:
        n = datetime.now(timezone.utc)
        doc["last_update"] = f"{MESES_PT[n.month - 1]}/{n.year}"
    if doc.get("badge") not in BADGES:
        raise HTTPException(status_code=400, detail="Selo inválido")
    op = doc.get("original_price")
    if op is not None and op <= 0:
        doc["original_price"] = None
    elif op is not None and op <= doc["price"]:
        raise HTTPException(status_code=400, detail="O preço \"de\" precisa ser maior que o preço de venda")
    doc["pin_order"] = max(0, int(doc.get("pin_order") or 0))
    doc["syllabus"] = [x.strip() for x in doc.get("syllabus", []) if str(x).strip()]
    doc["target_audience"] = [x.strip() for x in doc.get("target_audience", []) if str(x).strip()]
    doc["faq"] = [{"q": str(f.get("q", "")).strip(), "a": str(f.get("a", "")).strip()}
                  for f in doc.get("faq", []) if isinstance(f, dict) and str(f.get("q", "")).strip()]
    concurso = await concursos_mod.ensure_concurso(
        db, doc["organization"], now_iso, doc.get("org_slug") or "",
        **({} if doc.get("info_custom") else {f: doc.get(f) for f in concursos_mod.INFO_FIELDS}))
    if not doc.get("info_custom"):
        for f in concursos_mod.INFO_FIELDS:
            doc[f] = concurso.get(f, "") or ""
    org = doc.get("org_slug") or doc["organization"]
    role = doc.get("role_slug") or doc["role_target"]
    doc["org_slug"], doc["role_slug"] = await unique_path(db, org, role, exclude_id)
    return doc


@api_router.post("/admin/apostilas")
async def admin_create_apostila(payload: ApostilaIn, _: dict = Depends(require_admin)):
    apostila_id = str(uuid.uuid4())
    doc = await _normalize_apostila(payload.model_dump())
    if "pages" not in doc["manual_fields"]:
        doc["pages"] = 0
    doc["id"] = apostila_id
    doc["created_at"] = now_iso()
    await db.apostilas.insert_one(doc.copy())
    return clean_doc(doc)


@api_router.put("/admin/apostilas/{apostila_id}")
async def admin_update_apostila(apostila_id: str, payload: ApostilaIn, _: dict = Depends(require_admin)):
    if not await db.apostilas.find_one({"id": apostila_id}, {"_id": 1}):
        raise HTTPException(status_code=404, detail="Apostila não encontrada")
    update = await _normalize_apostila(payload.model_dump(), exclude_id=apostila_id)
    if "pages" not in update["manual_fields"]:
        update.pop("pages", None)
    update["updated_at"] = now_iso()
    await db.apostilas.update_one({"id": apostila_id}, {"$set": update})
    return await db.apostilas.find_one({"id": apostila_id}, {"_id": 0})


@api_router.post("/admin/apostilas/{apostila_id}/duplicate")
async def admin_duplicate_apostila(apostila_id: str, _: dict = Depends(require_admin)):
    src = await db.apostilas.find_one({"id": apostila_id}, {"_id": 0})
    if not src:
        raise HTTPException(status_code=404, detail="Apostila não encontrada")
    new_id = str(uuid.uuid4())
    doc = {k: v for k, v in src.items() if k not in ("rating_avg", "rating_count", "updated_at")}
    doc.update({
        "id": new_id, "title": f"{src['title']} (cópia)", "created_at": now_iso(),
        "is_published": False, "is_pinned": False, "pin_order": 0, "is_featured": False,
        "pdf_filename": None,
    })
    doc["org_slug"], doc["role_slug"] = await unique_path(db, src.get("org_slug") or src["organization"],
                                                          f"{src.get('role_slug') or src['role_target']}-copia")
    await db.apostilas.insert_one(doc.copy())
    return clean_doc(doc)


@api_router.get("/admin/settings/apostila-defaults")
async def get_apostila_defaults(_: dict = Depends(require_admin)):
    doc = await db.app_settings.find_one({"id": "apostila_defaults"}, {"_id": 0}) or {}
    return {"bonus_items": doc.get("bonus_items", []), "differentials": doc.get("differentials", [])}


@api_router.put("/admin/settings/apostila-defaults")
async def put_apostila_defaults(payload: ApostilaDefaultsIn, _: dict = Depends(require_admin)):
    clean = lambda xs: [x.strip() for x in xs if x.strip()]
    data = {"bonus_items": clean(payload.bonus_items), "differentials": clean(payload.differentials)}
    await db.app_settings.update_one({"id": "apostila_defaults"}, {"$set": data}, upsert=True)
    return data


async def _read_site_contact() -> dict:
    doc = await db.app_settings.find_one({"id": "site_contact"}, {"_id": 0}) or {}
    return {k: str(doc.get(k, "") or "") for k in SITE_CONTACT_FIELDS}


@api_router.get("/admin/settings/site-contact")
async def get_site_contact_admin(_: dict = Depends(require_admin)):
    return await _read_site_contact()


@api_router.put("/admin/settings/site-contact")
async def put_site_contact(payload: SiteContactIn, _: dict = Depends(require_admin)):
    data = {k: getattr(payload, k).strip() for k in SITE_CONTACT_FIELDS}
    if data["support_email"] and not re.fullmatch(r"[^@\s<>\"']+@[^@\s<>\"']+\.[^@\s<>\"']+", data["support_email"]):
        raise HTTPException(status_code=400, detail="E-mail de suporte inválido")
    await db.app_settings.update_one({"id": "site_contact"}, {"$set": data}, upsert=True)
    return data


@api_router.get("/public/site-contact")
async def get_site_contact_public():
    return await _read_site_contact()


@api_router.post("/admin/apostilas/{apostila_id}/toggle-pinned")
async def admin_toggle_pinned(apostila_id: str, _: dict = Depends(require_admin)):
    apostila = await db.apostilas.find_one({"id": apostila_id}, {"_id": 0})
    if not apostila:
        raise HTTPException(status_code=404, detail="Apostila não encontrada")
    new_val = not apostila.get("is_pinned", False)
    await db.apostilas.update_one({"id": apostila_id}, {"$set": {"is_pinned": new_val}})
    return {"ok": True, "is_pinned": new_val}


@api_router.delete("/admin/apostilas/{apostila_id}")
async def admin_delete_apostila(apostila_id: str, _: dict = Depends(require_admin)):
    res = await db.apostilas.delete_one({"id": apostila_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Apostila não encontrada")
    return {"ok": True}


@api_router.post("/admin/apostilas/{apostila_id}/toggle-featured")
async def admin_toggle_featured(apostila_id: str, _: dict = Depends(require_admin)):
    apostila = await db.apostilas.find_one({"id": apostila_id}, {"_id": 0})
    if not apostila:
        raise HTTPException(status_code=404, detail="Apostila não encontrada")
    new_val = not apostila.get("is_featured", False)
    await db.apostilas.update_one({"id": apostila_id}, {"$set": {"is_featured": new_val}})
    return {"ok": True, "is_featured": new_val}


@api_router.post("/admin/apostilas/{apostila_id}/upload-pdf")
async def admin_upload_pdf(apostila_id: str, file: UploadFile = File(...), _: dict = Depends(require_admin)):
    if not await db.apostilas.find_one({"id": apostila_id}):
        raise HTTPException(status_code=404, detail="Apostila não encontrada")
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Arquivo deve ser PDF")
    filename = f"{apostila_id}.pdf"
    data = await file.read()
    (PDF_DIR / filename).write_bytes(data)
    fields = {"pdf_filename": filename}
    try:
        total = len(PdfReader(BytesIO(data)).pages)
    except Exception as e:
        logger.warning(f"Could not read page count for {apostila_id}: {e}")
        total = 0
    current = await db.apostilas.find_one({"id": apostila_id}, {"_id": 0, "manual_fields": 1}) or {}
    if total and "pages" not in (current.get("manual_fields") or []):
        fields["pages"] = total
    await db.apostilas.update_one({"id": apostila_id}, {"$set": fields})
    return {"ok": True, "pdf_filename": filename, "pages": fields.get("pages")}


@api_router.post("/admin/apostilas/{apostila_id}/upload-cover")
async def admin_upload_cover(apostila_id: str, file: UploadFile = File(...), _: dict = Depends(require_admin)):
    if not await db.apostilas.find_one({"id": apostila_id}):
        raise HTTPException(status_code=404, detail="Apostila não encontrada")
    ext = file.filename.split(".")[-1].lower() if "." in file.filename else "jpg"
    if ext not in {"jpg", "jpeg", "png", "webp"}:
        raise HTTPException(status_code=400, detail="Imagem deve ser JPG/PNG/WEBP")
    filename = f"{apostila_id}.{ext}"
    (COVER_DIR / filename).write_bytes(await file.read())
    cover_url = f"/api/files/cover/{filename}"
    await db.apostilas.update_one({"id": apostila_id}, {"$set": {"cover_url": cover_url}})
    return {"ok": True, "cover_url": cover_url}


@api_router.get("/apostilas/{apostila_id}/edital")
async def download_edital(apostila_id: str):
    doc = await db.apostilas.find_one({"id": apostila_id, "is_published": True}, {"_id": 0})
    if not doc or not doc.get("edital_path"):
        raise HTTPException(status_code=404, detail="Edital não disponível")
    try:
        data, _ct = await run_in_threadpool(get_object, doc["edital_path"])
    except Exception as e:
        logger.warning(f"Edital download failed: {e}")
        raise HTTPException(status_code=502, detail="Não foi possível carregar o edital agora.")
    from urllib.parse import quote
    name = quote(doc.get("edital_filename") or f"edital-{doc.get('org_slug', 'concurso')}.pdf")
    return FastResponse(content=data, media_type="application/pdf",
                        headers={"Content-Disposition": f"inline; filename=edital.pdf; filename*=UTF-8''{name}"})


@api_router.delete("/admin/apostilas/{apostila_id}/pdf")
async def admin_delete_pdf(apostila_id: str, _: dict = Depends(require_admin)):
    apostila = await db.apostilas.find_one({"id": apostila_id}, {"_id": 0})
    if not apostila:
        raise HTTPException(status_code=404, detail="Apostila não encontrada")
    pdf_filename = apostila.get("pdf_filename")
    if pdf_filename:
        try:
            (PDF_DIR / pdf_filename).unlink(missing_ok=True)
        except Exception as e:
            logger.warning(f"PDF unlink failed for {pdf_filename}: {e}")
    await db.apostilas.update_one({"id": apostila_id}, {"$set": {"pdf_filename": None}})
    return {"ok": True}


@api_router.delete("/admin/apostilas/{apostila_id}/cover")
async def admin_delete_cover(apostila_id: str, _: dict = Depends(require_admin)):
    apostila = await db.apostilas.find_one({"id": apostila_id}, {"_id": 0})
    if not apostila:
        raise HTTPException(status_code=404, detail="Apostila não encontrada")
    cover_url = apostila.get("cover_url") or ""
    # cover_url is stored as "/api/files/cover/{filename}"
    if cover_url:
        filename = cover_url.rsplit("/", 1)[-1]
        try:
            (COVER_DIR / filename).unlink(missing_ok=True)
        except Exception as e:
            logger.warning(f"Cover unlink failed for {filename}: {e}")
    await db.apostilas.update_one({"id": apostila_id}, {"$set": {"cover_url": None}})
    return {"ok": True}


@api_router.get("/files/cover/{filename}")
async def serve_cover(filename: str):
    target = COVER_DIR / filename
    if not target.exists():
        raise HTTPException(status_code=404, detail="Capa não encontrada")
    return FileResponse(target)


@api_router.get("/files/pdf/{apostila_id}")
async def serve_pdf(apostila_id: str, request: Request):
    """Serve PDF with watermark. Auth via cookie OR Bearer OR ?token query param."""
    token = request.query_params.get("token")
    if token:
        try:
            payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
            user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
        except Exception:
            user = None
    else:
        user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Não autenticado")

    order = None
    if user.get("role") != "admin":
        order = await db.orders.find_one({
            "user_id": user["id"], "apostila_id": apostila_id, "status": "approved",
        }, {"_id": 0})
        if not order:
            raise HTTPException(status_code=403, detail="Acesso negado. Pedido não aprovado.")
    apostila = await db.apostilas.find_one({"id": apostila_id})
    if not apostila or not apostila.get("pdf_filename"):
        raise HTTPException(status_code=404, detail="PDF não disponível")
    target = PDF_DIR / apostila["pdf_filename"]
    if not target.exists():
        raise HTTPException(status_code=404, detail="Arquivo não encontrado")

    # Apply watermark unless admin
    safe_filename = "apostila.pdf"  # ASCII-safe default; full UTF-8 title via filename*
    try:
        from urllib.parse import quote
        utf8_filename = quote(f"{apostila['title']}.pdf")
    except Exception:
        utf8_filename = "apostila.pdf"
    content_disposition = f"inline; filename={safe_filename}; filename*=UTF-8''{utf8_filename}"

    if user.get("role") == "admin":
        return FileResponse(target, media_type="application/pdf",
                            headers={"Content-Disposition": content_disposition})
    try:
        watermarked = await asyncio.to_thread(
            watermark_pdf_bytes, target, user["email"], user["name"],
            order["id"] if order else "preview"
        )
        return FastResponse(
            content=watermarked,
            media_type="application/pdf",
            headers={"Content-Disposition": content_disposition},
        )
    except Exception as e:
        logger.exception(f"Watermark failed: {e}")
        return FileResponse(target, media_type="application/pdf",
                            headers={"Content-Disposition": content_disposition})


# ─────────────────────────────────────────────────────────────────────────────
# Coupons (validate + admin CRUD)
# ─────────────────────────────────────────────────────────────────────────────
@api_router.post("/coupons/validate")
async def validate_coupon(payload: ValidateCouponIn):
    coupon = await find_coupon(payload.code)
    if not coupon:
        raise HTTPException(status_code=404, detail="Cupom não encontrado")
    valid, reason = is_coupon_valid(coupon)
    if not valid:
        raise HTTPException(status_code=400, detail=reason)
    apostila = await db.apostilas.find_one({"id": payload.apostila_id, "is_published": True}, {"_id": 0})
    if not apostila:
        raise HTTPException(status_code=404, detail="Apostila não encontrada")
    final_price = apply_coupon_discount(float(apostila["price"]), coupon)
    discount = round(float(apostila["price"]) - final_price, 2)
    return {
        "code": coupon["code"],
        "discount_type": coupon["discount_type"],
        "discount_value": coupon["discount_value"],
        "original_price": float(apostila["price"]),
        "discount_amount": discount,
        "final_price": final_price,
    }


@api_router.get("/admin/coupons")
async def admin_list_coupons(_: dict = Depends(require_admin)):
    docs = await db.coupons.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return docs


@api_router.post("/admin/coupons")
async def admin_create_coupon(payload: CouponIn, _: dict = Depends(require_admin)):
    code = payload.code.upper().strip()
    if await db.coupons.find_one({"code": code}):
        raise HTTPException(status_code=400, detail="Código já existe")
    doc = {
        "id": str(uuid.uuid4()),
        "code": code,
        "discount_type": payload.discount_type,
        "discount_value": float(payload.discount_value),
        "valid_until": payload.valid_until,
        "max_uses": int(payload.max_uses or 0),
        "used_count": 0,
        "is_active": payload.is_active,
        "created_at": now_iso(),
    }
    await db.coupons.insert_one(doc.copy())
    return clean_doc(doc)


@api_router.put("/admin/coupons/{coupon_id}")
async def admin_update_coupon(coupon_id: str, payload: CouponIn, _: dict = Depends(require_admin)):
    code = payload.code.upper().strip()
    update = payload.model_dump()
    update["code"] = code
    update["discount_value"] = float(update["discount_value"])
    update["max_uses"] = int(update.get("max_uses") or 0)
    res = await db.coupons.update_one({"id": coupon_id}, {"$set": update})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Cupom não encontrado")
    return await db.coupons.find_one({"id": coupon_id}, {"_id": 0})


@api_router.delete("/admin/coupons/{coupon_id}")
async def admin_delete_coupon(coupon_id: str, _: dict = Depends(require_admin)):
    res = await db.coupons.delete_one({"id": coupon_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Cupom não encontrado")
    return {"ok": True}


# ─────────────────────────────────────────────────────────────────────────────
# Orders
# ─────────────────────────────────────────────────────────────────────────────
@api_router.post("/orders")
async def create_order(payload: OrderCreateIn, request: Request, user: dict = Depends(get_current_user)):
    if bool(payload.apostila_id) == bool(payload.simulado_id):
        raise HTTPException(status_code=400, detail="Informe uma apostila ou um simulado")
    if payload.simulado_id:
        apostila = await db.simulados.find_one({"id": payload.simulado_id, "is_published": True}, {"_id": 0})
        if not apostila:
            raise HTTPException(status_code=404, detail="Simulado não encontrado")
        if float(apostila["price"]) <= 0:
            raise HTTPException(status_code=400, detail="Este simulado é gratuito: não precisa de compra")
        if await db.orders.find_one({"user_id": user["id"], "simulado_id": payload.simulado_id, "status": "approved"}):
            raise HTTPException(status_code=400, detail="Você já possui este simulado")
        item_type, item_label = "simulado", "Simulado"
    else:
        apostila = await db.apostilas.find_one({"id": payload.apostila_id, "is_published": True}, {"_id": 0})
        if not apostila:
            raise HTTPException(status_code=404, detail="Apostila não encontrada")
        if await db.orders.find_one({"user_id": user["id"], "apostila_id": payload.apostila_id, "status": "approved"}):
            raise HTTPException(status_code=400, detail="Você já possui essa apostila")
        item_type, item_label = "apostila", "Apostila"

    base_price = float(apostila["price"])
    final_price = base_price
    coupon_used = None
    discount_amount = 0.0
    if payload.coupon_code:
        coupon = await find_coupon(payload.coupon_code)
        if coupon:
            valid, reason = is_coupon_valid(coupon)
            if valid:
                final_price = apply_coupon_discount(base_price, coupon)
                discount_amount = round(base_price - final_price, 2)
                coupon_used = coupon["code"]

    # Cancel older unpaid orders for the same item so their reserved balance returns
    item_key = "apostila_id" if item_type == "apostila" else "simulado_id"
    async for old in db.orders.find({"user_id": user["id"], item_key: apostila["id"], "status": "pending", "balance_used": {"$gt": 0}}, {"_id": 0}):
        await db.orders.update_one({"id": old["id"], "status": "pending"}, {"$set": {"status": "rejected", "updated_at": now_iso()}})
        await wallet_mod.refund_balance_for_order(db, now_iso, old)

    final_price = wallet_mod.money(final_price)
    balance_used = 0.0
    order_id = str(uuid.uuid4())
    if payload.use_balance and final_price > 0:
        fresh = await db.users.find_one({"id": user["id"]}, {"_id": 0, "balance": 1})
        want = min(wallet_mod.money((fresh or {}).get("balance", 0)), final_price)
        if want > 0 and await wallet_mod.debit(db, now_iso, user["id"], want, "purchase", f"Compra com saldo · {apostila['title']}", order_id=order_id):
            balance_used = want
    cash_amount = wallet_mod.money(final_price - balance_used)
    paid_by_balance = balance_used > 0 and cash_amount <= 0

    order_doc = {
        "id": order_id, "user_id": user["id"], "user_email": user["email"], "user_name": user["name"],
        "item_type": item_type,
        "apostila_id": apostila["id"] if item_type == "apostila" else None,
        "simulado_id": apostila["id"] if item_type == "simulado" else None,
        "apostila_title": apostila["title"],
        "amount": final_price, "original_amount": base_price,
        "balance_used": balance_used, "cash_amount": cash_amount,
        "coupon_code": coupon_used, "discount_amount": discount_amount,
        "payment_method": "balance" if paid_by_balance else payload.payment_method,
        "status": "approved" if paid_by_balance else "pending", "mp_payment_id": None, "mp_preference_id": None,
        "pix_qr_code": None, "pix_qr_code_base64": None, "pix_copy_paste": None, "checkout_url": None,
        "created_at": now_iso(), "updated_at": now_iso(),
    }
    await db.orders.insert_one(order_doc.copy())
    await activity_mod.log_event(db, request, "order_created", f"Novo pedido: {activity_mod.first_name(user['name'])} · {apostila['title']} · {brl_txt(order_doc['amount'])}")
    if coupon_used:
        await db.coupons.update_one({"code": coupon_used}, {"$inc": {"used_count": 1}})

    if paid_by_balance:
        await wallet_mod.settle_approved_order(db, now_iso, order_doc)
        await activity_mod.log_event(db, None, "payment_approved", f"Pagamento aprovado (saldo): {activity_mod.first_name(user['name'])} · {apostila['title']}")
        return clean_doc(order_doc)

    payment_info = await create_mp_payment(ref_id=order_id, amount=cash_amount, title=f"{item_label}: {apostila['title']}",
                                           method=payload.payment_method, user=user, back_path="/pedidos")
    if payment_info.get("mp_error") and balance_used > 0:
        await db.orders.update_one({"id": order_id}, {"$set": {"status": "rejected", "updated_at": now_iso()}})
        await wallet_mod.refund_balance_for_order(db, now_iso, order_doc)
        payment_info["balance_refunded"] = True
        order_doc["status"] = "rejected"
    if payment_info:
        await db.orders.update_one({"id": order_id}, {"$set": {**payment_info, "updated_at": now_iso()}})
        order_doc.update(payment_info)
    return clean_doc(order_doc)


@api_router.get("/orders")
async def list_my_orders(user: dict = Depends(get_current_user)):
    return await db.orders.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(500)


@api_router.get("/orders/{order_id}")
async def get_order(order_id: str, user: dict = Depends(get_current_user)):
    doc = await db.orders.find_one({"id": order_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Pedido não encontrado")
    if user.get("role") != "admin" and doc["user_id"] != user["id"]:
        raise HTTPException(status_code=403, detail="Acesso negado")
    if doc["status"] == "pending" and doc.get("mp_payment_id"):
        sdk = await get_mp_sdk()
        if sdk:
            try:
                res = sdk.payment().get(doc["mp_payment_id"])
                resp = res.get("response", {})
                ms = resp.get("status")
                if ms:
                    new_status = _map_mp_status(ms)
                    if new_status != doc["status"]:
                        await db.orders.update_one({"id": order_id}, {"$set": {"status": new_status, "updated_at": now_iso()}})
                        doc["status"] = new_status
                        if new_status == "approved":
                            await wallet_mod.settle_approved_order(db, now_iso, doc)
                        elif new_status == "rejected":
                            await wallet_mod.refund_balance_for_order(db, now_iso, doc)
            except Exception:
                logger.exception("Refresh MP failed")
    return doc


def _map_mp_status(s: str) -> str:
    return {
        "approved": "approved", "in_process": "pending", "pending": "pending",
        "authorized": "pending", "rejected": "rejected", "refunded": "rejected",
        "cancelled": "rejected", "charged_back": "rejected",
    }.get(s, "pending")


# ─────────────────────────────────────────────────────────────────────────────
# Webhook
# ─────────────────────────────────────────────────────────────────────────────
@api_router.post("/webhooks/mercadopago")
async def mp_webhook(request: Request, background_tasks: BackgroundTasks):
    try:
        body = await request.json()
    except Exception:
        body = {}
    qs = dict(request.query_params)
    notif_type = body.get("type") or qs.get("type") or qs.get("topic")
    payment_id = None
    if isinstance(body.get("data"), dict):
        payment_id = body["data"].get("id")
    payment_id = payment_id or qs.get("data.id") or qs.get("id")
    logger.info(f"MP webhook: type={notif_type} id={payment_id}")
    if (notif_type in ("payment", "merchant_order") or qs.get("topic") == "merchant_order") and payment_id:
        background_tasks.add_task(_process_payment_update, str(payment_id), notif_type or "payment")
    return JSONResponse({"ok": True})


async def _process_payment_update(payment_id: str, notif_type: str):
    sdk = await get_mp_sdk()
    if not sdk:
        return
    try:
        if notif_type == "merchant_order":
            mo = sdk.merchant_order().get(payment_id).get("response", {}) or {}
            for p in mo.get("payments") or []:
                await _apply_payment_status(sdk, str(p.get("id")))
        else:
            await _apply_payment_status(sdk, payment_id)
    except Exception:
        logger.exception("Webhook proc failed")


async def _apply_payment_status(sdk: mercadopago.SDK, payment_id: str):
    res = sdk.payment().get(payment_id).get("response", {}) or {}
    external_ref = res.get("external_reference")
    ms = res.get("status")
    if not external_ref or not ms:
        return
    new_status = _map_mp_status(ms)
    order = await db.orders.find_one({"id": external_ref}, {"_id": 0})
    if not order:
        topup = await db.topups.find_one({"id": external_ref}, {"_id": 0})
        if topup:
            if new_status == "approved":
                await wallet_mod.credit_topup(db, now_iso, topup["id"])
            elif topup["status"] != new_status and not topup.get("credited"):
                await db.topups.update_one({"id": topup["id"]}, {"$set": {"status": new_status, "mp_payment_id": str(payment_id), "updated_at": now_iso()}})
        return
    if new_status == "approved":
        await wallet_mod.settle_approved_order(db, now_iso, order)
    elif new_status == "rejected":
        await wallet_mod.refund_balance_for_order(db, now_iso, order)
    if order["status"] != new_status:
        await db.orders.update_one({"id": external_ref},
            {"$set": {"status": new_status, "mp_payment_id": str(payment_id), "updated_at": now_iso()}})
        if new_status == "approved":
            await activity_mod.log_event(db, None, "payment_approved", f"Pagamento aprovado: {activity_mod.first_name(order['user_name'])} · {order['apostila_title']}")
            front = os.environ.get("FRONTEND_URL", "")
            body = f"""
            <p>Olá {order['user_name']},</p>
            <p>Recebemos a confirmação do seu pagamento. {"Seu simulado" if order.get("item_type") == "simulado" else "Sua apostila"} <strong>{order['apostila_title']}</strong> já está disponível na sua área do aluno.</p>
            <p>Bons estudos e boa sorte na prova! 🎯</p>
            """
            await send_email(order["user_email"],
                             f"Pagamento aprovado — {order['apostila_title']}",
                             email_template("Pagamento aprovado!", body, "Acessar minha apostila", f"{front}/pedidos"))


# ─────────────────────────────────────────────────────────────────────────────
# Admin Orders, Reviews, Dashboard, Users, MP Config
# ─────────────────────────────────────────────────────────────────────────────
def brl_txt(v) -> str:
    return f"R$ {float(v or 0):,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")


class VisitIn(BaseModel):
    sid: str = Field(min_length=8, max_length=64)


@api_router.post("/track/visit")
async def track_visit(payload: VisitIn, request: Request):
    now = datetime.now(timezone.utc)
    prev = await db.visitor_sessions.find_one_and_update(
        {"vid": payload.sid}, {"$set": {"last_seen": now}}, upsert=True, return_document=False)
    last = prev.get("last_seen") if prev else None
    if last is not None and last.tzinfo is None:
        last = last.replace(tzinfo=timezone.utc)
    if last is None or now - last > timedelta(minutes=30):
        await activity_mod.log_event(db, request, "visit", "Novo acesso")
    return {"ok": True}


@api_router.get("/admin/activity")
async def admin_activity(after: Optional[str] = None, limit: int = 50, _: dict = Depends(require_admin)):
    q = {"created_at": {"$gt": after}} if after else {}
    items = await db.activity_events.find(q, {"_id": 0}).sort("created_at", -1).to_list(max(1, min(limit, 200)))
    now = datetime.now(timezone.utc)
    last24 = await db.activity_events.count_documents({"type": "visit", "created_at": {"$gte": (now - timedelta(hours=24)).isoformat()}})
    recent = await db.activity_events.count_documents({"type": "visit", "created_at": {"$gte": (now - timedelta(minutes=5)).isoformat()}})
    return {"items": items, "visits_24h": last24, "visits_5min": recent}


class RefundRequestIn(BaseModel):
    product: str = Field(min_length=2, max_length=200)
    model: str = Field(min_length=1, max_length=200)
    purchase_date: str = Field(min_length=8, max_length=10, pattern=r"^\d{4}-\d{2}-\d{2}$")
    payment_method: Literal["pix", "card"]
    downloaded: bool
    shared_with_third_parties: bool
    reason: str = Field(min_length=10, max_length=3000)

    @field_validator("product", "model", "reason", mode="before")
    @classmethod
    def _strip(cls, v):
        return v.strip() if isinstance(v, str) else v


@api_router.get("/refund-requests/mine")
async def my_refund_requests(user: dict = Depends(get_current_user)):
    return await db.refund_requests.find({"user_id": user["id"]}, {"_id": 0, "order_id": 1, "status": 1, "created_at": 1}).to_list(500)


@api_router.post("/orders/{order_id}/refund-request")
async def create_refund_request(order_id: str, payload: RefundRequestIn, request: Request, user: dict = Depends(get_current_user)):
    order = await db.orders.find_one({"id": order_id, "user_id": user["id"]}, {"_id": 0})
    if not order:
        raise HTTPException(status_code=404, detail="Pedido não encontrado")
    if order["status"] != "approved":
        raise HTTPException(status_code=400, detail="Só é possível solicitar reembolso de pedidos liberados")
    if await db.refund_requests.find_one({"order_id": order_id}):
        raise HTTPException(status_code=409, detail="Já existe uma solicitação de reembolso para este pedido")
    doc = {
        "id": str(uuid.uuid4()), "order_id": order_id, "user_id": user["id"],
        "user_name": user["name"], "user_email": user["email"],
        "product": payload.product.strip(), "model": payload.model.strip(),
        "purchase_date": payload.purchase_date, "payment_method": payload.payment_method,
        "downloaded": payload.downloaded, "shared_with_third_parties": payload.shared_with_third_parties,
        "reason": payload.reason.strip(), "status": "pending", "created_at": now_iso(),
    }
    try:
        await db.refund_requests.insert_one(doc.copy())
    except DuplicateKeyError:
        raise HTTPException(status_code=409, detail="Já existe uma solicitação de reembolso para este pedido")
    await activity_mod.log_event(db, request, "refund_requested", f"Reembolso solicitado: {activity_mod.first_name(user['name'])} · {doc['product']}")
    return {"ok": True, "id": doc["id"], "status": "pending"}


@api_router.get("/public/home-stats")
async def public_home_stats():
    real = {"user_id": {"$not": {"$regex": "^seed-"}}}
    agg = await db.reviews.aggregate([
        {"$match": real}, {"$group": {"_id": None, "avg": {"$avg": "$rating"}, "count": {"$sum": 1}}}]).to_list(1)
    return {
        "apostilas": await db.apostilas.count_documents({"is_published": True}),
        "concursos": len(await db.apostilas.distinct("organization", {"is_published": True})),
        "simulados": await db.simulados.count_documents({"is_published": True}),
        "questions": await db.sim_questions.count_documents({}),
        "rating_avg": round(agg[0]["avg"], 1) if agg else 0,
        "rating_count": agg[0]["count"] if agg else 0,
    }


@api_router.get("/public/reviews")
async def public_reviews(limit: int = 6):
    q = {"user_id": {"$not": {"$regex": "^seed-"}}, "rating": {"$gte": 4}}
    docs = await db.reviews.find(q, {"_id": 0}).sort("created_at", -1).to_list(60)
    docs = [d for d in docs if len((d.get("comment") or "").strip()) >= 20][:max(1, min(limit, 12))]
    titles = {a["id"]: a async for a in db.apostilas.find({"id": {"$in": [d["apostila_id"] for d in docs]}}, {"_id": 0, "id": 1, "organization": 1, "role_target": 1})}
    return [{"name": d.get("user_name", ""), "rating": d["rating"], "comment": d["comment"].strip(),
             "concurso": " — ".join(x for x in (titles.get(d["apostila_id"], {}).get("organization"), titles.get(d["apostila_id"], {}).get("role_target")) if x)} for d in docs]


@api_router.get("/admin/refund-requests")
async def admin_list_refunds(_: dict = Depends(require_admin)):
    items = await db.refund_requests.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    orders = {o["id"]: o async for o in db.orders.find({"id": {"$in": [i["order_id"] for i in items]}}, {"_id": 0, "id": 1, "amount": 1, "apostila_title": 1, "item_type": 1})}
    for i in items:
        o = orders.get(i["order_id"], {})
        i["amount"] = o.get("amount")
        i["item_type"] = o.get("item_type", "apostila")
    return items


async def _decide_refund(refund_id: str, decision: str, background_tasks: BackgroundTasks):
    new_status = "approved" if decision == "approve" else "denied"
    req = await db.refund_requests.find_one_and_update(
        {"id": refund_id, "status": "pending"},
        {"$set": {"status": new_status, "decided_at": now_iso()}}, projection={"_id": 0})
    if not req:
        if await db.refund_requests.find_one({"id": refund_id}):
            raise HTTPException(status_code=409, detail="Esta solicitação já foi analisada")
        raise HTTPException(status_code=404, detail="Solicitação não encontrada")
    name = html_escape(req["user_name"])
    product = html_escape(req["product"])
    front = os.environ.get("FRONTEND_URL", "")
    if new_status == "approved":
        subject = f"Reembolso aprovado — {req['product']}"
        body = (f"<p>Olá {name},</p><p>Seu pedido de reembolso de <strong>{product}</strong> foi <strong>aprovado</strong>. "
                f"O pagamento será devolvido na sua forma de pagamento original.</p>")
        html = email_template("Reembolso aprovado", body)
    else:
        subject = f"Reembolso recusado — {req['product']}"
        support = (await _read_site_contact())["support_email"]
        help_line = f"<p>Se tiver dúvidas, responda a este e-mail ou escreva para {html_escape(support)}.</p>" if support else ""
        body = (f"<p>Olá {name},</p><p>Analisamos seu pedido de reembolso de <strong>{product}</strong> e, infelizmente, "
                f"ele foi <strong>recusado</strong>.</p>{help_line}")
        html = email_template("Reembolso recusado", body, "Ver meus pedidos", f"{front}/pedidos")
    background_tasks.add_task(send_email, req["user_email"], subject, html)
    return {"ok": True, "status": new_status}


@api_router.post("/admin/refund-requests/{refund_id}/approve")
async def admin_approve_refund(refund_id: str, background_tasks: BackgroundTasks, _: dict = Depends(require_admin)):
    return await _decide_refund(refund_id, "approve", background_tasks)


@api_router.post("/admin/refund-requests/{refund_id}/deny")
async def admin_deny_refund(refund_id: str, background_tasks: BackgroundTasks, _: dict = Depends(require_admin)):
    return await _decide_refund(refund_id, "deny", background_tasks)


@api_router.get("/admin/orders")
async def admin_list_orders(_: dict = Depends(require_admin)):
    return await db.orders.find({}, {"_id": 0}).sort("created_at", -1).to_list(2000)


@api_router.post("/admin/orders/{order_id}/approve")
async def admin_approve(order_id: str, background_tasks: BackgroundTasks, _: dict = Depends(require_admin)):
    order = await db.orders.find_one({"id": order_id}, {"_id": 0})
    if not order:
        raise HTTPException(status_code=404, detail="Pedido não encontrado")
    if order.get("balance_refunded"):
        if not await wallet_mod.debit(db, now_iso, order["user_id"], order["balance_used"], "purchase", f"Compra com saldo · {order['apostila_title']}", order_id=order_id):
            raise HTTPException(status_code=400, detail="O saldo usado neste pedido já foi devolvido e o cliente não tem mais saldo suficiente.")
        await db.orders.update_one({"id": order_id}, {"$set": {"balance_refunded": False}})
    await db.orders.update_one({"id": order_id}, {"$set": {"status": "approved", "updated_at": now_iso()}})
    await wallet_mod.settle_approved_order(db, now_iso, order)
    if order["status"] != "approved":
        await activity_mod.log_event(db, None, "payment_approved", f"Pedido liberado: {activity_mod.first_name(order['user_name'])} · {order['apostila_title']}")
        front = os.environ.get("FRONTEND_URL", "")
        body = f"""
        <p>Olá {order['user_name']},</p>
        <p>Seu pedido <strong>{order['apostila_title']}</strong> foi liberado pelo administrador e já está disponível na sua área do aluno.</p>
        """
        background_tasks.add_task(send_email, order["user_email"],
                                  f"Apostila liberada — {order['apostila_title']}",
                                  email_template("Apostila liberada!", body, "Acessar agora", f"{front}/pedidos"))
    return {"ok": True}


@api_router.post("/admin/orders/{order_id}/reject")
async def admin_reject(order_id: str, _: dict = Depends(require_admin)):
    order = await db.orders.find_one({"id": order_id}, {"_id": 0})
    if not order:
        raise HTTPException(status_code=404, detail="Pedido não encontrado")
    await db.orders.update_one({"id": order_id}, {"$set": {"status": "rejected", "updated_at": now_iso()}})
    if order["status"] != "approved":
        await wallet_mod.refund_balance_for_order(db, now_iso, order)
    return {"ok": True}


@api_router.get("/admin/reviews")
async def admin_reviews(_: dict = Depends(require_admin)):
    return await db.reviews.find({}, {"_id": 0}).sort("created_at", -1).to_list(2000)


@api_router.delete("/admin/reviews/{review_id}")
async def admin_delete_review(review_id: str, _: dict = Depends(require_admin)):
    res = await db.reviews.delete_one({"id": review_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Avaliação não encontrada")
    return {"ok": True}


@api_router.get("/admin/dashboard")
async def admin_dashboard(_: dict = Depends(require_admin)):
    total_users = await db.users.count_documents({"role": "user"})
    total_apostilas = await db.apostilas.count_documents({})
    total_orders = await db.orders.count_documents({})
    pending_orders = await db.orders.count_documents({"status": "pending"})
    approved_orders = await db.orders.count_documents({"status": "approved"})
    revenue = 0.0
    async for r in db.orders.aggregate([{"$match": {"status": "approved"}}, {"$group": {"_id": None, "total": {"$sum": "$amount"}}}]):
        revenue = float(r.get("total", 0))
    seven_ago = (datetime.now(timezone.utc) - timedelta(days=7)).isoformat()
    docs = await db.orders.find({"status": "approved", "updated_at": {"$gte": seven_ago}}, {"_id": 0}).to_list(5000)
    by_day = {}
    for d in docs:
        day = d["updated_at"][:10]
        by_day[day] = by_day.get(day, 0) + d.get("amount", 0)
    daily = [{"day": k, "revenue": round(v, 2)} for k, v in sorted(by_day.items())]
    top = []
    async for r in db.orders.aggregate([
        {"$match": {"status": "approved"}},
        {"$group": {"_id": "$apostila_title", "sales": {"$sum": 1}, "revenue": {"$sum": "$amount"}}},
        {"$sort": {"sales": -1}}, {"$limit": 5},
    ]):
        top.append({"title": r["_id"], "sales": r["sales"], "revenue": round(r.get("revenue", 0), 2)})
    return {
        "total_users": total_users, "total_apostilas": total_apostilas,
        "total_orders": total_orders, "pending_orders": pending_orders,
        "approved_orders": approved_orders, "revenue": round(revenue, 2),
        "daily_revenue": daily, "top_apostilas": top,
    }


@api_router.get("/admin/users")
async def admin_users(_: dict = Depends(require_admin)):
    return await db.users.find({}, {"_id": 0, "password_hash": 0}).sort("created_at", -1).to_list(5000)


@api_router.get("/admin/mp-config")
async def get_mp_config(_: dict = Depends(require_admin)):
    cfg = await db.mp_config.find_one({"id": "default"}, {"_id": 0})
    if not cfg:
        return {"configured": False, "access_token": "", "public_key": "", "account_label": ""}
    return {
        "configured": True,
        "access_token": cfg.get("access_token", ""),
        "public_key": cfg.get("public_key", ""),
        "account_label": cfg.get("account_label", ""),
        "updated_at": cfg.get("updated_at", ""),
    }


@api_router.put("/admin/mp-config")
async def set_mp_config(payload: MPConfigIn, _: dict = Depends(require_admin)):
    doc = {
        "id": "default",
        "access_token": payload.access_token.strip(),
        "public_key": payload.public_key.strip(),
        "account_label": payload.account_label or "",
        "updated_at": now_iso(),
    }
    await db.mp_config.update_one({"id": "default"}, {"$set": doc}, upsert=True)
    return {"ok": True}


# ── Email (Resend) admin config ──
def _mask(value: str) -> str:
    if not value:
        return ""
    if len(value) <= 8:
        return "•" * len(value)
    return value[:4] + "•" * (len(value) - 8) + value[-4:]


@api_router.get("/admin/email-config")
async def get_email_config_admin(_: dict = Depends(require_admin)):
    cfg = await db.email_config.find_one({"id": "default"}, {"_id": 0}) or {}
    db_key = (cfg.get("api_key") or "").strip()
    db_sender_email = (cfg.get("sender_email") or "").strip()
    db_sender_name = (cfg.get("sender_name") or "").strip()
    active_key = db_key or ENV_RESEND_API_KEY
    return {
        "configured": bool(active_key),
        "source": "db" if db_key else ("env" if ENV_RESEND_API_KEY else "none"),
        "api_key_masked": _mask(active_key),
        "has_api_key": bool(active_key),
        "sender_email": db_sender_email or ENV_SENDER_EMAIL,
        "sender_name": db_sender_name or ENV_SENDER_NAME,
        "updated_at": cfg.get("updated_at", ""),
    }


@api_router.put("/admin/email-config")
async def set_email_config(payload: EmailConfigIn, _: dict = Depends(require_admin)):
    doc = {"id": "default", "updated_at": now_iso()}
    if payload.api_key is not None:
        doc["api_key"] = payload.api_key.strip()
    if payload.sender_email is not None:
        doc["sender_email"] = payload.sender_email.strip()
    if payload.sender_name is not None:
        doc["sender_name"] = payload.sender_name.strip()
    await db.email_config.update_one({"id": "default"}, {"$set": doc}, upsert=True)
    return {"ok": True}


@api_router.post("/admin/email-config/test")
async def test_email_config(payload: EmailTestIn, _: dict = Depends(require_admin)):
    cfg = await get_email_config()
    if not cfg["api_key"] and not managed_email_available():
        return {"ok": True, "mock": True, "message": "Sem API key configurada — e-mail registrado apenas no log do servidor (modo mock). Configure uma API key Resend para enviar e-mails reais."}
    html = email_template(
        title="Teste de envio — ConcursoAprova",
        body_html="<p style='color:#475569;font-size:15px;line-height:1.7;'>Este é um e-mail de teste enviado pelo painel admin do ConcursoAprova. Se você está vendo esta mensagem, suas credenciais Resend estão funcionando corretamente. ✅</p>",
    )
    success = await send_email(payload.to, "Teste — ConcursoAprova", html)
    return {"ok": success, "mock": False, "message": "E-mail enviado!" if success else "Falha ao enviar — confira a API key e o domínio remetente."}


# ── Coupon usage history ──
@api_router.get("/admin/coupons/{coupon_id}/usage")
async def admin_coupon_usage(coupon_id: str, _: dict = Depends(require_admin)):
    coupon = await db.coupons.find_one({"id": coupon_id}, {"_id": 0})
    if not coupon:
        raise HTTPException(status_code=404, detail="Cupom não encontrado")
    code = coupon["code"]
    orders = await db.orders.find(
        {"coupon_code": code},
        {"_id": 0, "id": 1, "user_email": 1, "user_name": 1, "apostila_title": 1,
         "amount": 1, "original_amount": 1, "discount_amount": 1, "status": 1, "created_at": 1}
    ).sort("created_at", -1).to_list(1000)
    approved = [o for o in orders if o.get("status") == "approved"]
    total_discount = round(sum(float(o.get("discount_amount", 0) or 0) for o in approved), 2)
    total_revenue = round(sum(float(o.get("amount", 0) or 0) for o in approved), 2)
    return {
        "coupon": coupon,
        "orders": orders,
        "stats": {
            "total_orders": len(orders),
            "approved_orders": len(approved),
            "pending_orders": sum(1 for o in orders if o.get("status") == "pending"),
            "rejected_orders": sum(1 for o in orders if o.get("status") in ("rejected", "cancelled")),
            "total_discount": total_discount,
            "total_revenue": total_revenue,
        },
    }


@api_router.get("/admin/coupons-summary")
async def admin_coupons_summary(_: dict = Depends(require_admin)):
    pipeline = [
        {"$match": {"coupon_code": {"$ne": None, "$exists": True}}},
        {"$group": {
            "_id": "$coupon_code",
            "total_orders": {"$sum": 1},
            "approved_orders": {"$sum": {"$cond": [{"$eq": ["$status", "approved"]}, 1, 0]}},
            "total_discount": {"$sum": {"$cond": [{"$eq": ["$status", "approved"]}, "$discount_amount", 0]}},
            "total_revenue": {"$sum": {"$cond": [{"$eq": ["$status", "approved"]}, "$amount", 0]}},
        }},
        {"$sort": {"approved_orders": -1}},
    ]
    rows = await db.orders.aggregate(pipeline).to_list(500)
    return [
        {
            "code": r["_id"],
            "total_orders": r.get("total_orders", 0),
            "approved_orders": r.get("approved_orders", 0),
            "total_discount": round(float(r.get("total_discount", 0) or 0), 2),
            "total_revenue": round(float(r.get("total_revenue", 0) or 0), 2),
        }
        for r in rows
    ]


# ─────────────────────────────────────────────────────────────────────────────
# Health
# ─────────────────────────────────────────────────────────────────────────────
@api_router.get("/")
async def root():
    return {"service": "ConcursoAprova API", "status": "ok"}


# ─────────────────────────────────────────────────────────────────────────────
# Seed sample data on startup
# ─────────────────────────────────────────────────────────────────────────────
SAMPLE_APOSTILAS = [
    {"title": "PM-GO Soldado 2026 — Apostila Completa", "subtitle": "Da teoria ao simulado final",
     "organization": "PM-GO", "role_target": "Soldado",
     "description": "Apostila completíssima com toda a teoria, jurisprudência atualizada, questões comentadas e simulados para o concurso de Soldado da Polícia Militar de Goiás. Conteúdo alinhado ao último edital, com foco em alta performance.",
     "summary": ["Língua Portuguesa — gramática e interpretação", "Matemática e Raciocínio Lógico",
                 "Direito Constitucional", "Direito Penal Militar", "Direito Administrativo",
                 "Atualidades e História de Goiás", "Direitos Humanos", "Informática Básica"],
     "pages": 980, "price": 49.99, "is_published": True},
    {"title": "Polícia Federal — Agente", "subtitle": "Material premium revisado por aprovados",
     "organization": "Polícia Federal", "role_target": "Agente",
     "description": "Material completo para Agente da Polícia Federal — banca CESPE/CEBRASPE. Inclui legislação atualizada e questões inéditas.",
     "summary": ["Direito Constitucional", "Direito Administrativo", "Direito Penal e Processo Penal",
                 "Legislação Especial", "Português CESPE", "Raciocínio Lógico-Matemático",
                 "Informática", "Contabilidade Básica"],
     "pages": 1240, "price": 49.99, "is_published": True},
    {"title": "INSS — Técnico do Seguro Social", "subtitle": "Aprovação em 2026: passo a passo",
     "organization": "INSS", "role_target": "Técnico",
     "description": "Apostila estratégica para Técnico do Seguro Social. Foco em direito previdenciário, com mapas mentais, esquemas e mais de 1.500 questões comentadas.",
     "summary": ["Direito Previdenciário", "Direito Constitucional", "Direito Administrativo",
                 "Português", "Ética no Serviço Público", "Raciocínio Lógico", "Informática",
                 "Regime Geral de Previdência Social"],
     "pages": 860, "price": 49.99, "is_published": True},
    {"title": "PRF — Policial Rodoviário Federal", "subtitle": "Conteúdo programático integral",
     "organization": "PRF", "role_target": "Policial",
     "description": "Apostila para PRF com tudo que cai na prova: legislação de trânsito, direito administrativo, direitos humanos, ética e muito mais.",
     "summary": ["Legislação de Trânsito (CTB)", "Direito Constitucional", "Direito Administrativo",
                 "Direitos Humanos", "Ética no Serviço Público", "Raciocínio Lógico-Matemático",
                 "Geopolítica Brasileira", "Português"],
     "pages": 1100, "price": 49.99, "is_published": True},
    {"title": "PC-GO — Agente de Polícia Civil", "subtitle": "Foco total no edital de Goiás",
     "organization": "PC-GO", "role_target": "Agente",
     "description": "Material direcionado para o concurso de Agente da Polícia Civil de Goiás, com conteúdo de criminologia, legislação especial e direitos humanos.",
     "summary": ["Direito Penal", "Direito Processual Penal", "Criminologia",
                 "Legislação Especial (Drogas, Estatuto do Desarmamento)", "Português",
                 "Raciocínio Lógico", "Informática", "Atualidades"],
     "pages": 920, "price": 49.99, "is_published": True},
    {"title": "Bombeiro Militar GO — Soldado", "subtitle": "Da teoria ao simulado final",
     "organization": "CBM-GO", "role_target": "Soldado",
     "description": "Apostila para Soldado do Corpo de Bombeiros Militar de Goiás. Inclui legislação específica, primeiros socorros e prevenção de incêndio.",
     "summary": ["Português", "Matemática", "Direito Constitucional", "Direito Administrativo",
                 "Legislação CBM-GO", "Atualidades de Goiás", "Informática", "Raciocínio Lógico"],
     "pages": 780, "price": 49.99, "is_published": True},
]


@app.on_event("startup")
async def on_startup():
    await db.users.create_index("email", unique=True)
    await db.activity_events.create_index("created_at")
    await db.refund_requests.create_index("order_id", unique=True)
    await db.visitor_sessions.create_index("vid", unique=True)
    await db.visitor_sessions.create_index("last_seen", expireAfterSeconds=86400)
    await db.users.create_index("id", unique=True)
    await db.apostilas.create_index("id", unique=True)
    await db.orders.create_index("id", unique=True)
    await db.orders.create_index("user_id")
    await db.orders.create_index("status")
    await db.mp_config.create_index("id", unique=True)
    await db.email_config.create_index("id", unique=True)
    await db.coupons.create_index("code", unique=True)
    await db.auth_codes.create_index([("email", 1), ("purpose", 1)])
    await db.auth_codes.create_index("expire_at", expireAfterSeconds=0)
    await db.login_attempts.create_index("identifier", unique=True)
    await db.login_attempts.create_index("expire_at", expireAfterSeconds=0)
    await db.reviews.create_index([("apostila_id", 1), ("user_id", 1)], unique=True)
    await db.simulados.create_index("id", unique=True)
    await db.sim_questions.create_index([("simulado_id", 1), ("order", 1)])
    await db.sim_attempts.create_index([("user_id", 1), ("simulado_id", 1)])
    if await db.simulados.count_documents({}) == 0:
        for item in SIM_SEED:
            qs = item["questions"]
            sim = {k: v for k, v in item.items() if k != "questions"}
            sim.update({"id": str(uuid.uuid4()), "is_published": True, "is_demo": True, "created_at": now_iso()})
            await db.simulados.insert_one(sim)
            await db.sim_questions.insert_many([
                {"id": str(uuid.uuid4()), "simulado_id": sim["id"], "order": i + 1, "discipline": d, "statement": st,
                 "options": opts, "correct": c, "explanation": ex}
                for i, (d, st, opts, c, ex) in enumerate(qs)
            ])
        logger.info("Seeded demo simulados")

    admin_email = os.environ["ADMIN_EMAIL"].lower().strip()
    admin_password = os.environ["ADMIN_PASSWORD"]
    existing = await db.users.find_one({"email": admin_email})
    if existing is None:
        await db.users.insert_one({
            "id": str(uuid.uuid4()), "name": "Administrador", "email": admin_email,
            "password_hash": hash_password(admin_password), "role": "admin",
            "created_at": now_iso(),
        })
        logger.info(f"Admin seeded: {admin_email}")
    elif existing.get("role") != "admin":
        await db.users.update_one({"email": admin_email}, {"$set": {"role": "admin"}})

    if await db.apostilas.count_documents({}) == 0:
        for item in SAMPLE_APOSTILAS:
            doc = {**item, "id": str(uuid.uuid4()), "created_at": now_iso(), "cover_url": None, "pdf_filename": None}
            await db.apostilas.insert_one(doc)
        logger.info(f"Seeded {len(SAMPLE_APOSTILAS)} apostilas")

    # Backfill product URLs (/concurso/{org_slug}/{role_slug}) for apostilas created before slugs existed
    async for a in db.apostilas.find({"$or": [{"org_slug": {"$in": [None, ""]}}, {"org_slug": {"$exists": False}}]}, {"_id": 0}):
        o, r = await unique_path(db, a.get("organization", ""), a.get("role_target", "") or a.get("title", ""), a["id"])
        await db.apostilas.update_one({"id": a["id"]}, {"$set": {"org_slug": o, "role_slug": r}})
    await db.apostilas.create_index([("org_slug", 1), ("role_slug", 1)])
    try:
        await concursos_mod.migrate_catalog(db, now_iso)
    except Exception:
        logger.exception("Catalog migration failed")

    # Seed default coupons
    if await db.coupons.count_documents({}) == 0:
        valid_until = (datetime.now(timezone.utc) + timedelta(days=30)).isoformat()
        defaults = [
            {"id": str(uuid.uuid4()), "code": "PRIMEIRO10", "discount_type": "percent", "discount_value": 10.0,
             "valid_until": valid_until, "max_uses": 0, "used_count": 0, "is_active": True, "created_at": now_iso()},
            {"id": str(uuid.uuid4()), "code": "ESTUDA15", "discount_type": "percent", "discount_value": 15.0,
             "valid_until": valid_until, "max_uses": 100, "used_count": 0, "is_active": True, "created_at": now_iso()},
        ]
        for c in defaults:
            await db.coupons.insert_one(c)
        logger.info(f"Seeded {len(defaults)} coupons")

    # Seed sample reviews
    if await db.reviews.count_documents({}) == 0:
        apostilas_list = await db.apostilas.find({}, {"_id": 0, "id": 1}).to_list(10)
        if apostilas_list:
            sample_reviews = [
                {"name": "Aline R.", "rating": 5, "comment": "Material direto ao ponto. Estudei 4 horas por dia e fui aprovada na primeira tentativa! Recomendo demais."},
                {"name": "Marcos T.", "rating": 5, "comment": "A organização da apostila por bancas faz toda a diferença. Conteúdo bem estruturado."},
                {"name": "Juliana S.", "rating": 4, "comment": "Investimento que valeu cada centavo. Conteúdo atualizado e questões inéditas."},
                {"name": "Roberto M.", "rating": 5, "comment": "Melhor apostila que já comprei. Uso todos os dias para revisar."},
                {"name": "Camila F.", "rating": 5, "comment": "Excelente! Os simulados são muito próximos ao formato da prova real."},
                {"name": "Daniel S.", "rating": 4, "comment": "Conteúdo completo e atualizado. Faltou um pouco mais de questões comentadas."},
            ]
            for i, ap in enumerate(apostilas_list[:3]):
                for j, r in enumerate(sample_reviews):
                    if (i + j) % 2 == 0:
                        await db.reviews.insert_one({
                            "id": str(uuid.uuid4()), "apostila_id": ap["id"],
                            "user_id": f"seed-{i}-{j}", "user_name": r["name"],
                            "rating": r["rating"], "comment": r["comment"],
                            "created_at": now_iso(), "updated_at": now_iso(),
                        })
            logger.info("Seeded sample reviews")


@app.on_event("shutdown")
async def on_shutdown():
    client.close()


api_router.include_router(concursos_mod.build_router(db, require_admin, now_iso, COVER_DIR))
api_router.include_router(wallet_mod.build_router(db, get_current_user, now_iso, create_mp_payment, get_mp_sdk, _map_mp_status))
api_router.include_router(build_simulados_router(db, get_current_user, require_admin, now_iso, get_jwt_secret))
app.include_router(api_router)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in os.environ.get("CORS_ORIGINS", "").split(",") if o.strip() and o.strip() != "*"],
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1|.*\.preview\.emergentagent\.com|.*\.emergentagent\.com|.*\.emergent\.host)(:\d+)?",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
