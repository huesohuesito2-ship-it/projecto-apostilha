import os
from pathlib import Path

import requests

STORAGE_BASE = (os.environ.get("INTEGRATION_PROXY_URL") or "").strip() or "https://integrations.emergentagent.com"
STORAGE_URL = STORAGE_BASE.rstrip("/") + "/objstore/api/v1/storage"
APP_NAME = "concursoaprova"
LOCAL_DIR = Path(__file__).parent / "uploads" / "objects"


def _remote() -> bool:
    return bool(os.environ.get("EMERGENT_STORAGE_KEY"))


def _local_path(path: str) -> Path:
    target = (LOCAL_DIR / path).resolve()
    if LOCAL_DIR.resolve() not in target.parents:
        raise ValueError("invalid path")
    return target


def put_object(path: str, data: bytes, content_type: str) -> dict:
    if not _remote():
        target = _local_path(path)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        return {"path": path, "size": len(data)}
    resp = requests.put(f"{STORAGE_URL}/objects/{path}",
                        headers={"X-Storage-Key": os.environ["EMERGENT_STORAGE_KEY"], "Content-Type": content_type},
                        data=data, timeout=120)
    resp.raise_for_status()
    return resp.json()


def get_object(path: str) -> tuple[bytes, str]:
    if not _remote():
        return _local_path(path).read_bytes(), "application/pdf"
    resp = requests.get(f"{STORAGE_URL}/objects/{path}",
                        headers={"X-Storage-Key": os.environ["EMERGENT_STORAGE_KEY"]}, timeout=60)
    resp.raise_for_status()
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")
