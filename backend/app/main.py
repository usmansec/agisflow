from contextlib import asynccontextmanager
from collections.abc import AsyncIterator
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse, Response
from fastapi.staticfiles import StaticFiles

from . import config, database
from .deps import get_current_user
from .routers.auth import router
from .routers.simulation import router as simulation_router


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    config.signing_key()
    database.initialize()
    yield


app = FastAPI(title="AegisFlow", lifespan=lifespan)
app.include_router(router)
app.include_router(simulation_router)


@app.exception_handler(RequestValidationError)
async def invalid_request(request: Request, exc: RequestValidationError) -> JSONResponse:
    # Keep submitted passwords out of validation responses.
    errors = [{"loc": e["loc"], "msg": e["msg"], "type": e["type"]} for e in exc.errors()]
    return JSONResponse({"detail": errors}, status_code=422)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


frontend = Path(__file__).resolve().parents[2] / "frontend"


@app.get("/", include_in_schema=False)
def index() -> FileResponse:
    return FileResponse(frontend / "index.html")


@app.get("/login", include_in_schema=False)
def login_page() -> FileResponse:
    return FileResponse(frontend / "login.html")


@app.get("/signup", include_in_schema=False)
def signup_page() -> FileResponse:
    return FileResponse(frontend / "signup.html")


@app.get("/app", include_in_schema=False)
def workspace(request: Request) -> Response:
    headers = {"Cache-Control": "no-store"}
    try:
        get_current_user(request)
    except HTTPException as error:
        if error.status_code != 401:
            raise
        return RedirectResponse("/login", status_code=303, headers=headers)
    return FileResponse(frontend / "app.html", headers=headers)


for directory in ("css", "js"):
    app.mount("/" + directory, StaticFiles(directory=frontend / directory), name=directory)
