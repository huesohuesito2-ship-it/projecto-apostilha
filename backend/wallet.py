import re
import secrets
import uuid
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

REFERRAL_RATE = 0.20
TOPUP_MIN = 10.0
TOPUP_MAX = 2000.0
_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


def money(v) -> float:
    return round(float(v or 0) + 1e-9, 2)


def normalize_ref(code: Optional[str]) -> str:
    return re.sub(r"[^A-Z0-9]", "", (code or "").upper())[:16]


async def ensure_referral_code(db, user_id: str) -> str:
    user = await db.users.find_one({"id": user_id}, {"_id": 0, "referral_code": 1})
    if user and user.get("referral_code"):
        return user["referral_code"]
    for _ in range(10):
        code = "".join(secrets.choice(_CODE_ALPHABET) for _ in range(8))
        if await db.users.find_one({"referral_code": code}, {"_id": 1}):
            continue
        res = await db.users.update_one({"id": user_id, "referral_code": {"$in": [None, ""]}}, {"$set": {"referral_code": code}})
        if res.modified_count == 0:
            res = await db.users.update_one({"id": user_id, "referral_code": {"$exists": False}}, {"$set": {"referral_code": code}})
        if res.modified_count:
            return code
        user = await db.users.find_one({"id": user_id}, {"_id": 0, "referral_code": 1})
        if user and user.get("referral_code"):
            return user["referral_code"]
    raise HTTPException(status_code=500, detail="Não foi possível gerar seu código de indicação")


async def _tx(db, now_iso, user_id, kind, amount, description, **extra):
    await db.wallet_transactions.insert_one({
        "id": str(uuid.uuid4()), "user_id": user_id, "kind": kind, "amount": money(amount),
        "description": description, "created_at": now_iso(), **extra,
    })


async def credit(db, now_iso, user_id, amount, kind, description, **extra) -> None:
    amount = money(amount)
    if amount <= 0:
        return
    await db.users.update_one({"id": user_id}, [{"$set": {"balance": {"$round": [{"$add": [{"$ifNull": ["$balance", 0]}, amount]}, 2]}}}])
    await _tx(db, now_iso, user_id, kind, amount, description, **extra)


async def debit(db, now_iso, user_id, amount, kind, description, **extra) -> bool:
    amount = money(amount)
    if amount <= 0:
        return True
    res = await db.users.update_one({"id": user_id, "balance": {"$gte": amount - 0.005}},
                                    [{"$set": {"balance": {"$max": [0, {"$round": [{"$subtract": ["$balance", amount]}, 2]}]}}}])
    if res.modified_count == 0:
        return False
    await _tx(db, now_iso, user_id, kind, -amount, description, **extra)
    return True


async def settle_approved_order(db, now_iso, order: dict) -> None:
    """Pays the referrer 20% of the cash part of an approved order (once)."""
    res = await db.orders.update_one({"id": order["id"], "commission_paid": {"$ne": True}}, {"$set": {"commission_paid": True}})
    if res.modified_count == 0:
        return
    if order.get("balance_refunded") and money(order.get("balance_used", 0)) > 0:
        re = await db.orders.update_one({"id": order["id"], "balance_refunded": True}, {"$set": {"balance_refunded": False}})
        if re.modified_count and not await debit(db, now_iso, order["user_id"], order["balance_used"], "purchase",
                                                 f"Compra com saldo · {order.get('apostila_title', '')}", order_id=order["id"]):
            await db.orders.update_one({"id": order["id"]}, {"$set": {"balance_shortfall": True}})
    buyer = await db.users.find_one({"id": order["user_id"]}, {"_id": 0, "referred_by": 1, "name": 1})
    referrer_id = (buyer or {}).get("referred_by")
    if not referrer_id or referrer_id == order["user_id"]:
        return
    cash = money(order.get("amount", 0)) - money(order.get("balance_used", 0))
    commission = money(cash * REFERRAL_RATE)
    if commission <= 0:
        return
    await db.orders.update_one({"id": order["id"]}, {"$set": {"commission_amount": commission}})
    await credit(db, now_iso, referrer_id, commission, "referral_commission",
                 f"Comissão de 20% · {order.get('apostila_title', '')}",
                 order_id=order["id"], source_user_id=order["user_id"])


async def refund_balance_for_order(db, now_iso, order: dict) -> None:
    used = money(order.get("balance_used", 0))
    if used <= 0:
        return
    res = await db.orders.update_one({"id": order["id"], "balance_refunded": {"$ne": True}}, {"$set": {"balance_refunded": True}})
    if res.modified_count == 0:
        return
    await credit(db, now_iso, order["user_id"], used, "refund", f"Saldo devolvido · {order.get('apostila_title', '')}", order_id=order["id"])


async def credit_topup(db, now_iso, topup_id: str) -> None:
    topup = await db.topups.find_one({"id": topup_id}, {"_id": 0})
    if not topup:
        return
    res = await db.topups.update_one({"id": topup_id, "credited": {"$ne": True}}, {"$set": {"credited": True, "status": "approved", "updated_at": now_iso()}})
    if res.modified_count == 0:
        return
    await credit(db, now_iso, topup["user_id"], topup["amount"], "topup", "Adição de saldo", topup_id=topup_id)


class TopupIn(BaseModel):
    amount: float
    payment_method: Literal["pix", "card"]


def build_router(db, get_current_user, now_iso, create_mp_payment, get_mp_sdk, map_mp_status):
    router = APIRouter()

    async def summary(user: dict) -> dict:
        code = await ensure_referral_code(db, user["id"])
        fresh = await db.users.find_one({"id": user["id"]}, {"_id": 0, "balance": 1})
        earned = 0.0
        async for t in db.wallet_transactions.find({"user_id": user["id"], "kind": "referral_commission"}, {"_id": 0, "amount": 1}):
            earned += t["amount"]
        referred = await db.users.count_documents({"referred_by": user["id"]})
        buyers = len(await db.wallet_transactions.distinct("source_user_id", {"user_id": user["id"], "kind": "referral_commission"}))
        return {"balance": money((fresh or {}).get("balance", 0)), "referral_code": code, "rate": REFERRAL_RATE,
                "referred_count": referred, "buyers_count": buyers, "total_earned": money(earned),
                "topup_min": TOPUP_MIN, "topup_max": TOPUP_MAX}

    @router.get("/wallet")
    async def get_wallet(user: dict = Depends(get_current_user)):
        data = await summary(user)
        data["transactions"] = await db.wallet_transactions.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)
        return data

    @router.get("/wallet/summary")
    async def get_wallet_summary(user: dict = Depends(get_current_user)):
        fresh = await db.users.find_one({"id": user["id"]}, {"_id": 0, "balance": 1})
        return {"balance": money((fresh or {}).get("balance", 0))}

    @router.get("/wallet/referrals")
    async def get_referrals(user: dict = Depends(get_current_user)):
        out = []
        async for u in db.users.find({"referred_by": user["id"]}, {"_id": 0, "id": 1, "name": 1, "created_at": 1}).sort("created_at", -1):
            parts = (u.get("name") or "").split()
            masked = f"{parts[0]} {parts[-1][0]}." if len(parts) > 1 else (parts[0] if parts else "—")
            earned, purchases = 0.0, 0
            async for t in db.wallet_transactions.find({"user_id": user["id"], "kind": "referral_commission", "source_user_id": u["id"]}, {"_id": 0, "amount": 1}):
                earned += t["amount"]
                purchases += 1
            out.append({"name": masked, "joined_at": u.get("created_at"), "purchases": purchases, "earned": money(earned)})
        return out

    @router.get("/referrals/{code}")
    async def check_referral(code: str):
        ref = await db.users.find_one({"referral_code": normalize_ref(code)}, {"_id": 0, "name": 1})
        if not ref:
            raise HTTPException(status_code=404, detail="Código de indicação inválido")
        return {"valid": True, "referrer_first_name": (ref.get("name") or "").split()[0]}

    @router.post("/wallet/topups")
    async def create_topup(payload: TopupIn, user: dict = Depends(get_current_user)):
        amount = money(payload.amount)
        if amount < TOPUP_MIN or amount > TOPUP_MAX:
            raise HTTPException(status_code=400, detail=f"O valor deve ficar entre R$ {TOPUP_MIN:.0f} e R$ {TOPUP_MAX:.0f}.")
        topup = {
            "id": str(uuid.uuid4()), "user_id": user["id"], "user_email": user["email"], "user_name": user["name"],
            "amount": amount, "payment_method": payload.payment_method, "status": "pending", "credited": False,
            "mp_payment_id": None, "mp_preference_id": None, "pix_qr_code": None, "pix_qr_code_base64": None,
            "pix_copy_paste": None, "checkout_url": None, "created_at": now_iso(), "updated_at": now_iso(),
        }
        await db.topups.insert_one(topup.copy())
        info = await create_mp_payment(ref_id=topup["id"], amount=amount, title="Adição de saldo · ConcursoAprova",
                                       method=payload.payment_method, user=user, back_path="/saldo")
        await db.topups.update_one({"id": topup["id"]}, {"$set": {**info, "updated_at": now_iso()}})
        topup.update(info)
        topup.pop("_id", None)
        return topup

    @router.get("/wallet/topups/{topup_id}")
    async def get_topup(topup_id: str, user: dict = Depends(get_current_user)):
        doc = await db.topups.find_one({"id": topup_id, "user_id": user["id"]}, {"_id": 0})
        if not doc:
            raise HTTPException(status_code=404, detail="Recarga não encontrada")
        if doc["status"] == "pending" and doc.get("mp_payment_id"):
            sdk = await get_mp_sdk()
            if sdk:
                try:
                    ms = (sdk.payment().get(doc["mp_payment_id"]).get("response", {}) or {}).get("status")
                    if ms:
                        new_status = map_mp_status(ms)
                        if new_status == "approved":
                            await credit_topup(db, now_iso, topup_id)
                            doc["status"] = "approved"
                        elif new_status != doc["status"]:
                            await db.topups.update_one({"id": topup_id}, {"$set": {"status": new_status, "updated_at": now_iso()}})
                            doc["status"] = new_status
                except Exception:
                    pass
        return doc

    return router
