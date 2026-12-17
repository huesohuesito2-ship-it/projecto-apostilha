"""Test helper: credit balance or cleanup TEST users by id.
Usage:
  python3 test_wallet_helper.py credit <user_id> <amount>
  python3 test_wallet_helper.py cleanup <user_id> [<user_id> ...]
"""
import sys, asyncio
sys.path.insert(0, "/app/backend")
from dotenv import load_dotenv
load_dotenv('/app/backend/.env')
import server
import wallet


async def main():
    cmd = sys.argv[1]
    if cmd == "credit":
        await wallet.credit(server.db, server.now_iso, sys.argv[2], float(sys.argv[3]), "topup", "teste")
    elif cmd == "cleanup":
        ids = sys.argv[2:]
        db = server.db
        users = await db.users.find({"id": {"$in": ids}, "email": {"$regex": "^test_.*@example\\.com$"}}, {"_id": 0, "id": 1, "email": 1}).to_list(100)
        uids = [u["id"] for u in users]
        emails = [u["email"] for u in users]
        await db.orders.delete_many({"user_id": {"$in": uids}})
        await db.wallet_transactions.delete_many({"user_id": {"$in": uids}})
        await db.topups.delete_many({"user_id": {"$in": uids}})
        await db.auth_codes.delete_many({"email": {"$in": emails}})
        await db.users.delete_many({"id": {"$in": uids}})
        print(f"deleted {len(uids)} users")

asyncio.run(main())
