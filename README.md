# AegisFlow

A web security teaching project by Usman Khan. The local FastAPI service provides signup, login and a protected workspace. Simulation history defaults to off.

## Run locally

Use Python 3.11 or newer. From the project root, run the following commands.

```bash
cd backend
python -m venv venv
source venv/bin/activate        # Windows PowerShell: venv\Scripts\Activate.ps1
pip install -r requirements.txt
cp ../.env.example ../.env
python -c "import secrets; print(secrets.token_hex(32))"
```

Replace change-me in the root .env with the generated value. Keep it private and stable across restarts.

```bash
uvicorn app.main:app --reload
```

Open http://127.0.0.1:8000 to log in or create an account. SQLite creates backend/aegisflow.db at startup. Use HTTPS outside localhost. Run one worker for the in-memory login limiter.

## Run tests

From backend with the environment active, run `python -m pytest`. Tests use a temporary database and signing key.
