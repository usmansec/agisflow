from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app import config, security
from app.database import connection
from app.main import app
from app.routers import auth

ACCOUNT = dict(username="demo_student", email="student@example.com", password="Example123",
               confirm_password="Example123", role="tester")
LOGIN = {key: ACCOUNT[key] for key in ("username", "password")}


@pytest.fixture
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setattr(config, "DATABASE", tmp_path / "test.db")
    monkeypatch.setenv("SECRET_KEY", "test-only-signing-key-for-fictional-accounts")
    monkeypatch.setattr(auth, "failures", {})
    with TestClient(app, base_url="https://example.org") as client:
        yield client


def test_signup(client):
    response = client.post("/api/auth/signup", json=ACCOUNT)
    assert response.status_code == 201
    assert response.json() == dict(id=1, username=ACCOUNT["username"], email=ACCOUNT["email"], role="tester")
    with connection() as db:
        encoded = db.execute("SELECT password_hash FROM users").fetchone()[0]
    assert encoded.startswith("$argon2") and security.verify_password(encoded, ACCOUNT["password"])


@pytest.mark.parametrize("change", [{"email": "second@example.com"}, {"username": "second_user"}])
def test_duplicate(client, change):
    assert client.post("/api/auth/signup", json=ACCOUNT).status_code == 201
    assert client.post("/api/auth/signup", json=ACCOUNT | change).status_code == 409


@pytest.mark.parametrize("change", [{"username": "a!"}, {"email": "bad"}, {"role": "admin"},
                                    {"password": "abcdefgh"}, {"password": "12345678"},
                                    {"password": "a1"}, {"confirm_password": "different"}])
def test_invalid_signup(client, change):
    response = client.post("/api/auth/signup", json=ACCOUNT | change)
    assert response.status_code == 422
    assert ACCOUNT["password"] not in response.text


def test_session(client):
    assert client.get("/api/auth/me").status_code == 401
    user = client.post("/api/auth/signup", json=ACCOUNT).json()
    response = client.post("/api/auth/login", json=LOGIN)
    assert response.status_code == 200
    cookie = response.headers["set-cookie"].lower()
    assert all(flag in cookie for flag in ["httponly", "secure", "samesite=lax", "max-age=7200"])
    assert client.get("/api/auth/me").json() == user
    assert client.post("/api/auth/logout").status_code == 204
    assert client.get("/api/auth/me").status_code == 401


def test_wrong_credentials_and_lockout(client, monkeypatch):
    clock = 100
    monkeypatch.setattr(auth, "monotonic", lambda: clock)
    client.post("/api/auth/signup", json=ACCOUNT)
    invalid = LOGIN | {"password": "incorrect"}
    for credentials in [LOGIN | {"username": "missing"}] + [invalid] * 5:
        response = client.post("/api/auth/login", json=credentials)
        assert response.status_code == 401
        assert response.json()["detail"] == "Invalid username or password."
    assert client.post("/api/auth/login", json=LOGIN).status_code == 429
    clock += 60
    assert client.post("/api/auth/login", json=LOGIN).status_code == 200
