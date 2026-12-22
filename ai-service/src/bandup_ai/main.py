import os

from fastapi import FastAPI

from bandup_ai.api import install_errors
from bandup_ai.config import Settings


def create_app(settings: Settings) -> FastAPI:
    app = FastAPI(title="BandUp AI service")
    app.state.settings = settings
    install_errors(app)

    @app.get("/healthz")
    async def healthz() -> dict[str, str]:
        return {"status": "ok"}

    return app


def app() -> FastAPI:
    return create_app(Settings.from_env(os.environ))
