"""Studio UI routes for ironkit In-Memory DB Viewer and Web SQL Studio Viewer."""

from fastapi import APIRouter, Request
from ironkit import kit
from ironkit.aio import kit as aio_kit

from config.settings import settings
from utils.ironkit_store import init_ironkit_store

router = APIRouter(tags=["Studio"])


@router.api_route("/studio/inmemory", methods=["GET", "POST"])
async def inmemory_studio(request: Request):
    """Interactive Web UI for ironkit's built-in In-Memory / SQLite WAL library store."""
    init_ironkit_store()
    editable = settings.ENVIRONMENT.lower() == "development"
    return await aio_kit.inmemory.view(request=request, editable=editable)


@router.api_route("/studio/sql", methods=["GET", "POST"])
async def sql_studio(request: Request):
    """Interactive Web SQL Studio UI for local SQLite databases."""
    if not settings.is_sqlite:
        return {
            "status": False,
            "message": f"Web SQL Studio only supports local SQLite. Currently connected to MySQL ({settings.DB_HOST}/{settings.DB_NAME}).",
        }
    editable = settings.ENVIRONMENT.lower() == "development"
    return kit.sqlite.view(
        settings.sqlite_db_path,
        request=request,
        title="RDSRoyal SQL Studio",
        editable=editable,
    )
