import os
from pathlib import Path

from dotenv import load_dotenv

BACKEND = Path(__file__).resolve().parents[1]
load_dotenv(BACKEND.parent / ".env")
DATABASE = BACKEND / "aegisflow.db"
COOKIE = "aegisflow_session"
SESSION_SECONDS = 7200


def signing_key() -> str:
    key = os.getenv("SECRET_KEY", "")
    if len(key) < 32:
        raise RuntimeError("Set SECRET_KEY to a random secret of at least 32 characters.")
    return key
