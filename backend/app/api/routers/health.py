from fastapi import APIRouter, HTTPException, status
from fastapi.concurrency import run_in_threadpool
from fastapi_cache import FastAPICache
from sqlalchemy import text
from database import engine

router = APIRouter(prefix="/api")


@router.get("/test-health", tags=["Diagnóstico"])
async def test_health():
    """Verifica si FastAPI y SQL Server responden sin depender de Redis."""
    def _check_db() -> bool:
        with engine.connect() as conn:
            return conn.execute(text("SELECT 1")).scalar() == 1

    try:
        is_connected = await run_in_threadpool(_check_db)
        return {"status": "ok", "db_connection": is_connected}
    except Exception as e:
        return {"status": "error_db", "detail": str(e)}


@router.post("/clear-cache", status_code=status.HTTP_200_OK, tags=["Caché"])
async def clear_cache(namespace: str | None = None):
    """Purga la memoria caché de Redis."""
    try:
        if namespace:
            await FastAPICache.clear(namespace=namespace)
        else:
            await FastAPICache.clear()

        return {
            "status": "success",
            "message": f"Caché de Redis purgada exitosamente{' para el namespace: ' + namespace if namespace else ''}.",
        }
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al intentar vaciar la caché: {str(e)}",
        )