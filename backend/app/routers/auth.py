import math
import sqlite3
from threading import Lock
from time import monotonic

from fastapi import APIRouter, Depends, HTTPException, Request, Response

from .. import config, security
from ..database import connection
from ..deps import get_current_user
from ..models import Login, Signup, User

router = APIRouter(prefix="/api/auth")
failures: dict[tuple[str, str], tuple[int, float]] = {}
lock = Lock()


def check_attempt(key: tuple[str, str], failed: bool = False) -> None:
    with lock:
        now = monotonic()
        for expired in [k for k, (_, end) in failures.items() if end <= now]:
            del failures[expired]
        count, end = failures.get(key, (0, now + 60))
        if count >= 5:
            raise HTTPException(429, "Try again later.", headers={"Retry-After": str(math.ceil(end - now))})
        if failed:
            failures[key] = (count + 1, now + 60)


def secure_cookie(request: Request) -> bool:
    return request.url.scheme == "https" or request.url.hostname not in {"localhost", "127.0.0.1", "::1"}


@router.post("/signup", status_code=201)
def signup(data: Signup) -> User:
    encoded = security.hasher.hash(data.password.get_secret_value())
    try:
        with connection() as db:
            cursor = db.execute(
                "INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?)",
                (data.username, data.email, encoded, data.role),
            )
            return User(id=cursor.lastrowid, username=data.username, email=data.email, role=data.role)
    except sqlite3.IntegrityError:
        raise HTTPException(409, "Username or email already in use.") from None


@router.post("/login")
def login(data: Login, request: Request, response: Response) -> User:
    key = (data.username, request.client.host if request.client else "")
    check_attempt(key)
    with connection() as db:
        row = db.execute("SELECT * FROM users WHERE username = ?", (data.username,)).fetchone()
    valid = security.verify_password(row["password_hash"] if row else security.DUMMY_HASH, data.password.get_secret_value())
    if not valid or row is None:
        check_attempt(key, failed=True)
        raise HTTPException(401, "Invalid username or password.")
    check_attempt(key)
    with lock:
        failures.pop(key, None)
    response.set_cookie(config.COOKIE, security.create_session(row["id"]), max_age=config.SESSION_SECONDS,
                        httponly=True, samesite="lax", secure=secure_cookie(request))
    return User(**dict(row))


@router.get("/me")
def me(user: User = Depends(get_current_user)) -> User:
    return user


@router.post("/logout", status_code=204)
def logout(request: Request) -> Response:
    response = Response(status_code=204)
    response.delete_cookie(config.COOKIE, httponly=True, samesite="lax", secure=secure_cookie(request))
    return response
