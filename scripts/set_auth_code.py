import sys, asyncio
sys.path.insert(0, "/app/backend")
from dotenv import load_dotenv
load_dotenv('/app/backend/.env')
import server
async def main(email, purpose, code):
    await server.db.auth_codes.update_one({"email": email, "purpose": purpose}, {"$set": {"code_hash": server._hash_code(email, purpose, code), "attempts": 0, "created_at": "2020-01-01T00:00:00+00:00"}})
asyncio.run(main(*sys.argv[1:4]))
