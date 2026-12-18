from typing import Any, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.concurrency import run_in_threadpool
from fastapi_cache.decorator import cache

from app.api.routers.auth import get_current_user
from app.core.config import settings
from app.schemas import SellInResponse
from app.services import dashboard_service

router = APIRouter(prefix="/api", dependencies=[Depends(get_current_user)])


# ---------------------------------------------------------------------------
# Helpers de Autorización (Canal + Distribuidor / Row-Level Security)
# ---------------------------------------------------------------------------
def require_channel(channel: str):
    def _checker(current_user: dict = Depends(get_current_user)) -> dict:
        if channel not in current_user.get("channels", []):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"No tienes permiso para acceder al canal '{channel}'.",
            )
        return current_user
    return _checker


def filter_by_distributor(data: Any, user: dict, field: str = "Short_Name") -> Any:
    """
    Filtra listas de registros (o respuestas paginadas con clave 'data' / 'items')
    según los distribuidores permitidos en el token del usuario.
    """
    allowed = user.get("distributors", [])
    if "*" in allowed:
        return data

    allowed_set = {d.strip().upper() for d in allowed}

    if isinstance(data, list):
        return [
            r for r in data
            if isinstance(r, dict) and str(r.get(field, "")).strip().upper() in allowed_set
        ]

    if isinstance(data, dict):
        filtered = dict(data)
        for key in ("data", "items", "records", "results"):
            if key in filtered and isinstance(filtered[key], list):
                filtered[key] = [
                    r for r in filtered[key]
                    if isinstance(r, dict) and str(r.get(field, "")).strip().upper() in allowed_set
                ]
        return filtered

    return data


# ---------------------------------------------------------------------------
# Helpers cacheados (almacenan datos completos en Redis, sin filtrar por usuario)
# ---------------------------------------------------------------------------
@cache(expire=settings.CACHE_EXPIRE_SECONDS)
async def _cached_fetch(fn_name: str, *args):
    fn = getattr(dashboard_service, fn_name)
    return await run_in_threadpool(fn, *args)


# ---------------------------------------------------------------------------
# CANAL RETAIL
# ---------------------------------------------------------------------------
@router.get("/dashboard-base", tags=["Dashboard"])
async def get_dashboard_base(
    page: Optional[int] = Query(None, description="Número de página (opcional)"),
    page_size: Optional[int] = Query(None, description="Registros por página (opcional)"),
    user: dict = Depends(require_channel("retail")),
):
    try:
        data = await _cached_fetch("fetch_dashboard_base", page, page_size)
        return filter_by_distributor(data, user, field="Short_Name")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error al consultar V_Retail_Dashboard_Base: {str(e)}")


@router.get("/dashboard-inventario", tags=["Dashboard"])
async def get_dashboard_inventario(
    page: Optional[int] = Query(None, description="Número de página (opcional)"),
    page_size: Optional[int] = Query(None, description="Registros por página (opcional)"),
    user: dict = Depends(require_channel("retail")),
):
    try:
        data = await _cached_fetch("fetch_dashboard_inventario", page, page_size)
        return filter_by_distributor(data, user, field="Short_Name")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/dashboard-sellout", tags=["Sell Out"], response_model_by_alias=True)
async def get_dashboard_sellout(
    page: Optional[int] = Query(None, description="Número de página (opcional)"),
    page_size: Optional[int] = Query(None, description="Registros por página (opcional)"),
    user: dict = Depends(require_channel("retail")),
):
    try:
        data = await _cached_fetch("fetch_dashboard_sellout", page, page_size)
        return filter_by_distributor(data, user, field="Short_Name")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error al consultar V_Retail_Dashboard_SellOut: {str(e)}")


@router.get(
    "/dashboard-sellout-store",
    summary="Endpoint agregado y paginado para Sell Out por Tienda",
    tags=["Sell Out"],
)
async def get_dashboard_sellout_store(
    years: Optional[List[int]] = Query(None, description="Lista de años seleccionados"),
    months: Optional[List[int]] = Query(None, description="Lista de meses seleccionados"),
    weeks: Optional[List[int]] = Query(None, description="Lista de semanas seleccionadas"),
    dists: Optional[List[str]] = Query(None, description="Lista de distribuidores seleccionados"),
    store: Optional[str] = Query(None, description="Tienda seleccionada al hacer clic en barra"),
    page: Optional[int] = Query(None, ge=1, description="Número de página"),
    page_size: int = Query(100, ge=1, le=1000, description="Registros por página (máx 1000)"),
    year: Optional[int] = Query(None, description="Filtrar por año único"),
    mes_num: Optional[int] = Query(None, ge=1, le=12, description="Filtrar por mes único"),
    short_name: Optional[str] = Query(None, description="Filtrar por distribuidor único"),
    category: Optional[str] = Query(None, description="Filtrar por categoría"),
    search: Optional[str] = Query(None, description="Búsqueda rápida por tienda, Mercury o producto"),
    user: dict = Depends(require_channel("retail")),
):
    try:
        allowed = user.get("distributors", [])
        if "*" not in allowed:
            allowed_upper = {d.strip().upper() for d in allowed}
            # Si el usuario pidió distribuidores específicos, intersectamos con los permitidos
            if dists:
                dists = [d for d in dists if d.strip().upper() in allowed_upper]
                if not dists:
                    return []
            else:
                dists = allowed

            if short_name and short_name.strip().upper() not in allowed_upper:
                return []

        return await _cached_fetch(
            "fetch_dashboard_sellout_store",
            years, months, weeks, dists, store,
            page, page_size, year, mes_num, short_name, category, search,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error al procesar datos para el dashboard: {str(e)}")


@router.get("/dashboard-weekly-sellout", tags=["Weekly Sell Out"])
async def get_dashboard_weekly_sellout(
    year: Optional[int] = Query(None, description="Filtrar por año (ej. 2026)"),
    short_name: Optional[str] = Query(None, description="Filtrar por distribuidor"),
    category: Optional[str] = Query(None, description="Filtrar por categoría"),
    mercury: Optional[str] = Query(None, description="Filtrar por código Mercury"),
    user: dict = Depends(require_channel("retail")),
):
    try:
        allowed = user.get("distributors", [])
        if "*" not in allowed and short_name:
            if short_name.strip().upper() not in {d.strip().upper() for d in allowed}:
                return []

        data = await _cached_fetch(
            "fetch_dashboard_weekly_sellout",
            year, short_name, category, mercury,
        )
        return filter_by_distributor(data, user, field="Short_Name")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error al consultar vw_SellOut_Weekly_Resumen: {str(e)}")


@router.get("/dashboard-inventario-semanal", tags=["Weekly Inventory"])
async def get_dashboard_inventario_semanal(
    dists: Optional[List[str]] = Query(None, description="Lista de distribuidores"),
    anios: Optional[List[int]] = Query(None, description="Lista de años"),
    quarters: Optional[List[str]] = Query(None, description="Lista de trimestres (Q1..Q4)"),
    meses: Optional[List[int]] = Query(None, description="Lista de meses (1..12)"),
    weeks: Optional[List[int]] = Query(None, description="Lista de semanas ISO"),
    products: Optional[List[str]] = Query(None, description="Lista de códigos Mercury"),
    page: Optional[int] = Query(None, ge=1, description="Número de página"),
    page_size: int = Query(100, ge=1, le=1000, description="Registros por página"),
    user: dict = Depends(require_channel("retail")),
):
    try:
        allowed = user.get("distributors", [])
        if "*" not in allowed:
            allowed_upper = {d.strip().upper() for d in allowed}
            if dists:
                dists = [d for d in dists if d.strip().upper() in allowed_upper]
                if not dists:
                    return []
            else:
                dists = allowed

        return await _cached_fetch(
            "fetch_dashboard_inventario_semanal",
            dists, anios, quarters, meses, weeks, products, page, page_size,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error al consultar vw_Dashboard_Inventario_Semanal: {str(e)}")


@router.get(
    "/dashboard-sellin",
    response_model=SellInResponse,
    response_model_by_alias=True,
    tags=["Executive Dashboard"],
)
async def get_dashboard_sellin(
    page: Optional[int] = Query(None, description="Número de página (opcional)"),
    page_size: Optional[int] = Query(None, description="Registros por página (opcional)"),
    user: dict = Depends(require_channel("retail")),
):
    try:
        data = await _cached_fetch("fetch_dashboard_sellin", page, page_size)
        return filter_by_distributor(data, user, field="Short_Name")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error al consultar vw_Dashboard_SellIn: {str(e)}")


# ---------------------------------------------------------------------------
# CANAL PHOTOSHOP
# ---------------------------------------------------------------------------
@router.get("/dashboard-photoshop-base", tags=["Photoshop Dashboard"])
async def get_dashboard_photoshop_base(
    page: Optional[int] = Query(None, description="Número de página (opcional)"),
    page_size: Optional[int] = Query(None, description="Registros por página (opcional)"),
    user: dict = Depends(require_channel("photoshop")),
):
    try:
        data = await _cached_fetch("fetch_photoshop_dashboard_base", page, page_size)
        return filter_by_distributor(data, user, field="Short_Name")
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error al consultar V_Photoshop_Dashboard_Base: {str(e)}",
        )


@router.get(
    "/dashboard-photoshop-sellout",
    tags=["Photoshop Dashboard"],
    response_model_by_alias=True,
)
async def get_dashboard_photoshop_sellout(
    page: Optional[int] = Query(None, description="Número de página (opcional)"),
    page_size: Optional[int] = Query(None, description="Registros por página (opcional)"),
    user: dict = Depends(require_channel("photoshop")),
):
    try:
        data = await _cached_fetch("fetch_photoshop_dashboard_sellout", page, page_size)
        return filter_by_distributor(data, user, field="Short_Name")
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error al consultar V_Photoshop_Dashboard_SellOut: {str(e)}",
        )


@router.get("/dashboard-photoshop-tendencia", tags=["Photoshop Dashboard"])
async def get_dashboard_photoshop_tendencia(
    page: Optional[int] = Query(None, description="Número de página (opcional)"),
    page_size: Optional[int] = Query(None, description="Registros por página (opcional)"),
    user: dict = Depends(require_channel("photoshop")),
):
    try:
        data = await _cached_fetch("fetch_photoshop_tendencia_mensual", page, page_size)
        return filter_by_distributor(data, user, field="Short_Name")
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error al consultar V_Photoshop_Tendencia_Mensual: {str(e)}",
        )


@router.get("/dashboard-photoshop-top-productos", tags=["Photoshop Dashboard"])
async def get_dashboard_photoshop_top_productos(
    page: Optional[int] = Query(None, description="Número de página (opcional)"),
    page_size: Optional[int] = Query(None, description="Registros por página (opcional)"),
    user: dict = Depends(require_channel("photoshop")),
):
    try:
        data = await _cached_fetch("fetch_photoshop_top_productos", page, page_size)
        return filter_by_distributor(data, user, field="Short_Name")
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error al consultar V_Photoshop_Top_Productos: {str(e)}",
        )


@router.get("/dashboard-photoshop-sellout-summary", tags=["Photoshop Dashboard"])
async def get_dashboard_photoshop_sellout_summary(
    page: Optional[int] = Query(None, description="Número de página (opcional)"),
    page_size: Optional[int] = Query(None, description="Registros por página (opcional)"),
    user: dict = Depends(require_channel("photoshop")),
):
    try:
        data = await _cached_fetch("fetch_photoshop_sellout_summary", page, page_size)
        return filter_by_distributor(data, user, field="Short_Name")
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error al consultar vw_Photoshop_SellOut_Summary_Base: {str(e)}",
        )


@router.get(
    "/dashboard-photoshop-inventario",
    tags=["Photoshop Dashboard"],
    response_model_by_alias=True,
)
async def get_dashboard_photoshop_inventario(
    page: Optional[int] = Query(None, description="Número de página (opcional)"),
    page_size: Optional[int] = Query(None, description="Registros por página (opcional)"),
    user: dict = Depends(require_channel("photoshop")),
):
    try:
        data = await _cached_fetch("fetch_photoshop_dashboard_inventario", page, page_size)
        return filter_by_distributor(data, user, field="Short_Name")
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error al consultar V_Photoshop_Dashboard_Inventario: {str(e)}",
        )