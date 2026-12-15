from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from itsdangerous import BadData, URLSafeTimedSerializer

from . import config

hasher = PasswordHasher()
# Unknown usernames should take the same verification path.
DUMMY_HASH = hasher.hash("unused-password")


def verify_password(encoded: str, password: str) -> bool:
    try:
        return hasher.verify(encoded, password)
    except VerificationError:
        return False


def signer() -> URLSafeTimedSerializer:
    return URLSafeTimedSerializer(config.signing_key(), salt="aegisflow-session")


def create_session(user_id: int) -> str:
    return signer().dumps(user_id)


def session_user_id(token: str) -> int | None:
    try:
        return signer().loads(token, max_age=config.SESSION_SECONDS)
    except BadData:
        return None
