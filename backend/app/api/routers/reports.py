from datetime import date
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, HTTPException, Query, status
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import StreamingResponse
from app.services import matrix_service, report_service

router = APIRouter(prefix="/api/reports", tags=["Reports"])


@router.get(
    "/download-sellout-flexible",
    summary="Descarga de Reporte Sell-Out Flexible",
    description="Exporta datos de V_Retail_Dashboard_SellOut a Excel (.xlsx) o CSV con filtros dinámicos.",
)
async def download_sellout_flexible_report(
    format: str = Query("xlsx", pattern="^(xlsx|csv)$", description="Formato del archivo: 'xlsx' o 'csv'"),
    anios: Optional[List[int]] = Query(None, alias="anio"),
    meses: Optional[List[int]] = Query(None, alias="mes"),
    trimestres: Optional[List[int]] = Query(None, alias="trimestre"),
    distribuidores: Optional[List[str]] = Query(None, alias="distribuidor"),
    mercuries: Optional[List[str]] = Query(None, alias="mercury"),
    cdcs: Optional[List[str]] = Query(None, alias="cdc"),
    categorias_generales: Optional[List[str]] = Query(None, alias="categoria_general"),
    categorias: Optional[List[str]] = Query(None, alias="categoria"),
):
    try:
        result = await run_in_threadpool(
            report_service.generate_sellout_flexible_export,
            format, anios, meses, trimestres, distribuidores,
            mercuries, cdcs, categorias_generales, categorias,
        )
        if result is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No se encontraron registros para la combinación de filtros seleccionada.",
            )

        output, media_type, filename = result
        headers = {"Content-Disposition": f'attachment; filename="{filename}"'}
        return StreamingResponse(output, headers=headers, media_type=media_type)

    except HTTPException:
        raise
    except Exception as e:
        print(f"Error al procesar descarga flexible: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error interno al procesar la descarga del reporte.",
        )


@router.get(
    "/download-weekly-store-sellout",
    summary="Descarga de Reporte Semanal por Tienda",
    description="Exporta datos detallados a nivel tienda de vw_SellOut_Por_Tienda a Excel (.xlsx) o CSV con filtros dinámicos.",
)
async def download_weekly_store_sellout_report(
    format: str = Query("xlsx", pattern="^(xlsx|csv)$", description="Formato del archivo: 'xlsx' o 'csv'"),
    anios: Optional[List[int]] = Query(None, alias="anio"),
    years_alt: Optional[List[int]] = Query(None, alias="year"),
    meses: Optional[List[int]] = Query(None, alias="mes"),
    semanas: Optional[List[int]] = Query(None, alias="week"),
    distribuidores: Optional[List[str]] = Query(None, alias="distribuidor"),
    stores: Optional[List[str]] = Query(None, alias="store_id"),
    mercuries: Optional[List[str]] = Query(None, alias="mercury"),
    cdcs: Optional[List[str]] = Query(None, alias="cdc"),
    categorias_generales: Optional[List[str]] = Query(None, alias="categoria_general"),
    categorias: Optional[List[str]] = Query(None, alias="categoria"),
    fecha_inicio: Optional[date] = Query(None, alias="fecha_inicio", description="Fecha factura inicial (YYYY-MM-DD)"),
    fecha_fin: Optional[date] = Query(None, alias="fecha_fin", description="Fecha factura final (YYYY-MM-DD)"),
):
    try:
        target_years = anios if anios else years_alt
        result = await run_in_threadpool(
            report_service.generate_weekly_store_sellout_export,
            format,
            target_years,
            meses,
            semanas,
            distribuidores,
            stores,
            mercuries,
            cdcs,
            categorias_generales,
            categorias,
            fecha_inicio.isoformat() if fecha_inicio else None,
            fecha_fin.isoformat() if fecha_fin else None,
        )
        if result is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No se encontraron registros en el reporte semanal para los filtros seleccionados.",
            )

        output, media_type, filename = result
        headers = {"Content-Disposition": f'attachment; filename="{filename}"'}
        return StreamingResponse(output, headers=headers, media_type=media_type)

    except HTTPException:
        raise
    except Exception as e:
        print(f"Error al procesar descarga semanal: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error interno al procesar el reporte semanal por tienda.",
        )


@router.get(
    "/matrix-summary",
    summary="Matriz Resumen de Sell-Out e Inventario Dinámica (Solo Unidades e Inventario)",
)
async def get_matrix_summary_report(
    meses: Optional[List[int]] = Query(None, alias="mes"),
    semanas: Optional[List[int]] = Query(None, alias="semana"),
    anios: Optional[List[int]] = Query(None, alias="anio"),
    distribuidores: Optional[List[str]] = Query(None, alias="distribuidor"),
    categorias: Optional[List[str]] = Query(None, alias="categoria"),
):
    try:
        return await run_in_threadpool(
            matrix_service.build_matrix_summary,
            meses, semanas, anios, distribuidores, categorias,
        )
    except Exception as e:
        print(f"Error al procesar matriz: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Error en matriz: {str(e)}")


@router.get(
    "/weekly-store-summary",
    summary="Vista previa paginada del Reporte Semanal por Tienda",
)
async def get_weekly_store_summary_report(
    anios: Optional[List[int]] = Query(None, alias="year"),
    meses: Optional[List[int]] = Query(None, alias="mes"),
    semanas: Optional[List[int]] = Query(None, alias="week"),
    distribuidores: Optional[List[str]] = Query(None, alias="distribuidor"),
    categorias: Optional[List[str]] = Query(None, alias="categoria"),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=500),
):
    try:
        return await run_in_threadpool(
            report_service.fetch_weekly_store_preview,
            anios, meses, semanas, distribuidores, categorias, page, limit,
        )
    except Exception as e:
        print(f"Error en vista previa paginada weekly-store-summary: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al procesar la vista previa del reporte: {str(e)}",
        )


@router.get(
    "/sellout-preview",
    summary="Vista previa paginada del Reporte Sell-Out Mensual",
)
async def get_sellout_preview_report(
    meses: Optional[List[int]] = Query(None, alias="mes"),
    anios: Optional[List[int]] = Query(None, alias="anio"),
    distribuidores: Optional[List[str]] = Query(None, alias="distribuidor"),
    categorias: Optional[List[str]] = Query(None, alias="categoria"),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
):
    try:
        return await run_in_threadpool(
            report_service.fetch_sellout_preview,
            meses, anios, distribuidores, categorias, page, limit,
        )
    except Exception as e:
        print(f"Error en vista previa Sell-Out: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al consultar la vista previa de Sell-Out: {str(e)}",
        )


@router.get(
    "/inventory-weekly",
    summary="Vista Previa y Consulta de Inventario Semanal por Tienda",
)
async def get_inventory_weekly_report(
    meses: Optional[List[int]] = Query(None, alias="mes"),
    semanas: Optional[List[int]] = Query(None, alias="semana"),
    anios: Optional[List[int]] = Query(None, alias="anio"),
    distribuidores: Optional[List[str]] = Query(None, alias="distribuidor"),
    categorias: Optional[List[str]] = Query(None, alias="categoria"),
    page: int = Query(1, ge=1, description="Número de página"),
    limit: int = Query(20, ge=1, le=100, description="Registros por página"),
):
    try:
        return await run_in_threadpool(
            report_service.fetch_inventory_weekly_preview,
            meses, semanas, anios, distribuidores, categorias, page, limit,
        )
    except Exception as e:
        print(f"Error al consultar vw_Dashboard_Inventario_Semanal: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al consultar el inventario semanal: {str(e)}",
        )


@router.get(
    "/filter-options",
    summary="Obtener catálogo de opciones para filtros",
    description="Devuelve las listas de valores únicos disponibles (años, distribuidores, categorías, etc.) para poblar los controles del frontend.",
)
async def get_filter_options() -> Dict[str, Any]:
    try:
        return await run_in_threadpool(report_service.fetch_filter_options)
    except Exception as e:
        print(f"Error al obtener opciones de filtro: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error interno al consultar las opciones de filtros.",
        )