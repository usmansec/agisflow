from fastapi import HTTPException, Request

from . import config
from .database import connection
from .models import User
from .security import session_user_id


def get_current_user(request: Request) -> User:
    user_id = session_user_id(request.cookies.get(config.COOKIE, ""))
    if user_id is not None:
        with connection() as db:
            row = db.execute("SELECT id, username, email, role FROM users WHERE id = ?", (user_id,)).fetchone()
        if row:
            return User(**dict(row))
    raise HTTPException(401, "Login required.")
