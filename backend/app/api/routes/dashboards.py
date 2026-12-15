from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query
from fastapi.concurrency import run_in_threadpool
from fastapi_cache.decorator import cache
from app.core.config import settings
from app.schemas import SellInResponse
from app.services import dashboard_service

router = APIRouter(prefix="/api")


@router.get("/dashboard-base", tags=["Dashboard"])
@cache(expire=settings.CACHE_EXPIRE_SECONDS)
async def get_dashboard_base(
    page: Optional[int] = Query(None, description="Número de página (opcional)"),
    page_size: Optional[int] = Query(None, description="Registros por página (opcional)"),
):
    try:
        return await run_in_threadpool(dashboard_service.fetch_dashboard_base, page, page_size)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error al consultar V_Retail_Dashboard_Base: {str(e)}")

@router.get("/dashboard-photoshop-base", tags=["Photoshop Dashboard"])
@cache(expire=settings.CACHE_EXPIRE_SECONDS)
async def get_dashboard_photoshop_base(
    page: Optional[int] = Query(None, description="Número de página (opcional)"),
    page_size: Optional[int] = Query(None, description="Registros por página (opcional)"),
):
    try:
        return await run_in_threadpool(
            dashboard_service.fetch_photoshop_dashboard_base, page, page_size
        )
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error al consultar V_Photoshop_Dashboard_Base: {str(e)}",
        )


@router.get("/dashboard-inventario", tags=["Dashboard"])
@cache(expire=settings.CACHE_EXPIRE_SECONDS)
async def get_dashboard_inventario(
    page: Optional[int] = Query(None, description="Número de página (opcional)"),
    page_size: Optional[int] = Query(None, description="Registros por página (opcional)"),
):
    try:
        return await run_in_threadpool(dashboard_service.fetch_dashboard_inventario, page, page_size)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/dashboard-sellout", tags=["Sell Out"], response_model_by_alias=True)
@cache(expire=settings.CACHE_EXPIRE_SECONDS)
async def get_dashboard_sellout(
    page: Optional[int] = Query(None, description="Número de página (opcional)"),
    page_size: Optional[int] = Query(None, description="Registros por página (opcional)"),
):
    try:
        return await run_in_threadpool(dashboard_service.fetch_dashboard_sellout, page, page_size)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error al consultar V_Retail_Dashboard_SellOut: {str(e)}")


@router.get(
    "/dashboard-sellout-store",
    summary="Endpoint agregado y paginado para Sell Out por Tienda",
    tags=["Sell Out"],
)
@cache(expire=settings.CACHE_EXPIRE_SECONDS)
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
):
    try:
        return await run_in_threadpool(
            dashboard_service.fetch_dashboard_sellout_store,
            years, months, weeks, dists, store,
            page, page_size, year, mes_num, short_name, category, search,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error al procesar datos para el dashboard: {str(e)}")


@router.get("/dashboard-weekly-sellout", tags=["Weekly Sell Out"])
@cache(expire=settings.CACHE_EXPIRE_SECONDS)
async def get_dashboard_weekly_sellout(
    year: Optional[int] = Query(None, description="Filtrar por año (ej. 2026)"),
    short_name: Optional[str] = Query(None, description="Filtrar por distribuidor"),
    category: Optional[str] = Query(None, description="Filtrar por categoría"),
    mercury: Optional[str] = Query(None, description="Filtrar por código Mercury"),
):
    try:
        return await run_in_threadpool(
            dashboard_service.fetch_dashboard_weekly_sellout,
            year, short_name, category, mercury,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error al consultar vw_SellOut_Weekly_Resumen: {str(e)}")


@router.get("/dashboard-inventario-semanal", tags=["Weekly Inventory"])
@cache(expire=settings.CACHE_EXPIRE_SECONDS)
async def get_dashboard_inventario_semanal(
    dists: Optional[List[str]] = Query(None, description="Lista de distribuidores"),
    anios: Optional[List[int]] = Query(None, description="Lista de años"),
    quarters: Optional[List[str]] = Query(None, description="Lista de trimestres (Q1..Q4)"),
    meses: Optional[List[int]] = Query(None, description="Lista de meses (1..12)"),
    weeks: Optional[List[int]] = Query(None, description="Lista de semanas ISO"),
    products: Optional[List[str]] = Query(None, description="Lista de códigos Mercury"),
    page: Optional[int] = Query(None, ge=1, description="Número de página"),
    page_size: int = Query(100, ge=1, le=1000, description="Registros por página"),
):
    try:
        return await run_in_threadpool(
            dashboard_service.fetch_dashboard_inventario_semanal,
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
@cache(expire=settings.CACHE_EXPIRE_SECONDS)
async def get_dashboard_sellin(
    page: Optional[int] = Query(None, description="Número de página (opcional)"),
    page_size: Optional[int] = Query(None, description="Registros por página (opcional)"),
):
    try:
        return await run_in_threadpool(dashboard_service.fetch_dashboard_sellin, page, page_size)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error al consultar vw_Dashboard_SellIn: {str(e)}")
