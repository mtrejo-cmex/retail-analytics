from contextlib import asynccontextmanager
import os
from typing import Optional, List, Any, Dict, Hashable
import pandas as pd
import numpy as np
from datetime import datetime
import io

from fastapi import FastAPI, HTTPException, Query, status
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from sqlalchemy import text

# Componentes de Redis y Caché
from fastapi_cache import FastAPICache
from fastapi_cache.backends.redis import RedisBackend
from fastapi_cache.decorator import cache
from redis import asyncio as aioredis

# Conexión centralizada y esquemas
from database import engine
from schemas import SellInResponse, SellOutItem

REDIS_URL = os.getenv("REDIS_URL", "redis://redis:6379")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # -------------------------------------------------------------
    # CÓDIGO DE INICIO (STARTUP): Conexión y verificación de Redis
    # -------------------------------------------------------------
    redis = None
    try:
        redis = aioredis.from_url(
            REDIS_URL,
            socket_timeout=3.0,
            socket_connect_timeout=3.0
        )
        await redis.ping()
        FastAPICache.init(RedisBackend(redis), prefix="retail-analytics-cache")
        print(f"Conexión con Redis VERIFICADA exitosamente en: {REDIS_URL}")
    except Exception as e:
        print(f"NO se pudo comunicar con Redis ({str(e)}). La API continuará funcionando SIN caché.")

    yield  # La aplicación atiende peticiones HTTP

    # -------------------------------------------------------------
    # CÓDIGO DE CIERRE (SHUTDOWN): Limpieza de recursos
    # -------------------------------------------------------------
    if redis:
        await redis.close()
        print("Conexión a Redis cerrada correctamente.")


# ------------------------------------------------------------------
# CONFIGURACIÓN DE FASTAPI
# ------------------------------------------------------------------
app = FastAPI(
    title="Retail Analytics API",
    description="Backend para el sistema de analítica de retail con Caché Redis y Paginación",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
    swagger_ui_parameters={
        "syntaxHighlight": False,
        "defaultModelsExpandDepth": -1,
        "docExpansion": "none",
        "displayRequestDuration": True
    }
)

# ------------------------------------------------------------------
# CONFIGURACIÓN DE CORS
# ------------------------------------------------------------------
DEFAULT_ORIGINS = [
    "http://localhost:5173",
    "http://localhost:5174",
    "http://localhost:8086",
    "http://127.0.0.1:5173",
    "http://127.0.0.1:5174",
    "http://127.0.0.1:8086",
    "http://192.168.3.35:8086",
    "http://192.168.3.35",
]

env_origins = os.getenv("ALLOWED_ORIGINS")

if env_origins:
    # Si viene desde la variable de entorno (.env / Windows Environment)
    origins = [
        origin.strip().strip('"').strip("'")
        for origin in env_origins.split(",")
        if origin.strip()
    ]
else:
    # Usar lista por defecto definida
    origins = DEFAULT_ORIGINS

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ------------------------------------------------------------------
# ENDPOINTS DE DIAGNÓSTICO Y CACHÉ
# ------------------------------------------------------------------

@app.get("/api/test-health", tags=["Diagnóstico"])
def test_health():
    """Verifica si FastAPI y SQL Server responden sin depender de Redis."""
    try:
        with engine.connect() as conn:
            res = conn.execute(text("SELECT 1")).scalar()
        return {"status": "ok", "db_connection": res == 1}
    except Exception as e:
        return {"status": "error_db", "detail": str(e)}


@app.post("/api/clear-cache", status_code=status.HTTP_200_OK, tags=["Caché"])
async def clear_cache(namespace: str | None = None):
    """Purga la memoria caché de Redis."""
    try:
        if namespace:
            await FastAPICache.clear(namespace=namespace)
        else:
            await FastAPICache.clear()
        
        return {
            "status": "success",
            "message": f"Caché de Redis purgada exitosamente{' para el namespace: ' + namespace if namespace else ''}."
        }
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al intentar vaciar la caché: {str(e)}"
        )


# ------------------------------------------------------------------
# ENDPOINTS OPTIMIZADOS Y PAGINADOS CON CACHÉ
# ------------------------------------------------------------------

@app.get("/api/dashboard-base", tags=["Dashboard"])
@cache(expire=3600)
async def get_dashboard_base(
    page: Optional[int] = Query(None, description="Número de página (opcional)"),
    page_size: Optional[int] = Query(None, description="Registros por página (opcional)")
):
    def _fetch():
        with engine.connect() as conn:
            count_query = "SELECT COUNT(1) FROM dbo.V_Retail_Dashboard_Base WITH (NOLOCK);"
            total_records = conn.execute(text(count_query)).scalar() or 0

            # 1. Caso sin paginación (React)
            if page is None or page_size is None:
                query = """
                    SELECT 
                        Anio, Mes,
                        ISNULL(Mes_Nombre, '') AS Mes_Nombre,
                        ISNULL(Trimestre, 'Q1') AS Trimestre,
                        ISNULL(Short_Name, 'Otros') AS Short_Name,
                        ISNULL(Division, 'Sin División') AS Division,
                        ISNULL(CDC, 'Sin CDC') AS CDC,
                        ISNULL(Mercury, 'Sin Código') AS Mercury,
                        ISNULL(Categoria_General, 'Sin Categoría') AS Categoria_General,
                        ISNULL(Total_Ventas, 0) AS Total_Ventas,
                        ISNULL(P_Unitario_Promedio, 0.0) AS P_Unitario_Promedio,
                        ISNULL(Total_Monto, 0.0) AS Total_Monto
                    FROM dbo.V_Retail_Dashboard_Base WITH (NOLOCK)
                    ORDER BY Anio DESC, Mes DESC;
                """
                results = conn.execute(text(query)).mappings().all()
                all_records = [dict(row) for row in results]

                return {
                    "total": total_records,
                    "page": 1,
                    "page_size": total_records,
                    "total_pages": 1,
                    "data": all_records
                }

            # 2. Caso paginado (Swagger UI)
            total_pages = (total_records + page_size - 1) // page_size if page_size > 0 else 1
            offset = (page - 1) * page_size

            paged_query = """
                SELECT 
                    Anio, Mes,
                    ISNULL(Mes_Nombre, '') AS Mes_Nombre,
                    ISNULL(Trimestre, 'Q1') AS Trimestre,
                    ISNULL(Short_Name, 'Otros') AS Short_Name,
                    ISNULL(Division, 'Sin División') AS Division,
                    ISNULL(CDC, 'Sin CDC') AS CDC,
                    ISNULL(Mercury, 'Sin Código') AS Mercury,
                    ISNULL(Categoria_General, 'Sin Categoría') AS Categoria_General,
                    ISNULL(Total_Ventas, 0) AS Total_Ventas,
                    ISNULL(P_Unitario_Promedio, 0.0) AS P_Unitario_Promedio,
                    ISNULL(Total_Monto, 0.0) AS Total_Monto
                FROM dbo.V_Retail_Dashboard_Base WITH (NOLOCK)
                ORDER BY Anio DESC, Mes DESC
                OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY;
            """
            results = conn.execute(text(paged_query), {"offset": offset, "limit": page_size}).mappings().all()
            paged_records = [dict(row) for row in results]

            return {
                "total": total_records,
                "page": page,
                "page_size": page_size,
                "total_pages": total_pages,
                "data": paged_records
            }

    try:
        return await run_in_threadpool(_fetch)
    except Exception as e:
        raise HTTPException(
            status_code=500, 
            detail=f"Error al consultar V_Retail_Dashboard_Base: {str(e)}"
        )

# Inventario Mensual
@app.get("/api/dashboard-inventario", tags=["Dashboard"])
@cache(expire=3600)
async def get_dashboard_inventario(
    page: Optional[int] = Query(None, description="Número de página (opcional)"),
    page_size: Optional[int] = Query(None, description="Registros por página (opcional)")
):
    def _fetch():
        with engine.connect() as conn:
            count_query = "SELECT COUNT(1) FROM dbo.V_Retail_Dashboard_Inventario WITH (NOLOCK);"
            total_records = conn.execute(text(count_query)).scalar() or 0

            # Caso no paginado
            if page is None or page_size is None:
                query = """
                    SELECT 
                        Anio, Mes,
                        ISNULL(Short_Name, 'Otros') AS Short_Name,
                        ISNULL(MDSE_Code, 'N/A') AS MDSE_Code,
                        ISNULL(Nom_Mercancia, 'Sin Nombre') AS Nom_Mercancia,
                        ISNULL(Stock_Actual, 0) AS Stock_Actual,
                        ISNULL(Stock_Mes_Anterior, 0) AS Stock_Mes_Anterior,
                        ISNULL(Status, 'ACTIVO') AS Status,
                        ISNULL(Categoria_General, 'Sin Categoría') AS Categoria_General,
                        ISNULL(Category, 'Sin Categoría') AS Category
                    FROM dbo.V_Retail_Dashboard_Inventario WITH (NOLOCK)
                    ORDER BY Anio DESC, Mes DESC;
                """
                results = conn.execute(text(query)).mappings().all()
                all_records = [dict(row) for row in results]

                return {
                    "total": total_records,
                    "page": 1,
                    "page_size": total_records,
                    "total_pages": 1,
                    "data": all_records
                }

            # Caso paginado directamente en SQL
            total_pages = (total_records + page_size - 1) // page_size if page_size > 0 else 1
            offset = (page - 1) * page_size

            paged_query = """
                SELECT 
                    Anio, Mes,
                    ISNULL(Short_Name, 'Otros') AS Short_Name,
                    ISNULL(MDSE_Code, 'N/A') AS MDSE_Code,
                    ISNULL(Nom_Mercancia, 'Sin Nombre') AS Nom_Mercancia,
                    ISNULL(Stock_Actual, 0) AS Stock_Actual,
                    ISNULL(Stock_Mes_Anterior, 0) AS Stock_Mes_Anterior,
                    ISNULL(Status, 'ACTIVO') AS Status,
                    ISNULL(Categoria_General, 'Sin Categoría') AS Categoria_General,
                    ISNULL(Category, 'Sin Categoría') AS Category
                FROM dbo.V_Retail_Dashboard_Inventario WITH (NOLOCK)
                ORDER BY Anio DESC, Mes DESC
                OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY;
            """
            results = conn.execute(text(paged_query), {"offset": offset, "limit": page_size}).mappings().all()
            paged_records = [dict(row) for row in results]

            return {
                "total": total_records,
                "page": page,
                "page_size": page_size,
                "total_pages": total_pages,
                "data": paged_records
            }

    try:
        return await run_in_threadpool(_fetch)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Sell Out Mensual
@app.get(
    "/api/dashboard-sellout",
    tags=["Sell Out"],
    response_model_by_alias=True,  # Asegura que FastAPI respete los alias en la respuesta
)
@cache(expire=3600)
async def get_dashboard_sellout(
    page: Optional[int] = Query(
        None, description="Número de página (opcional)"
    ),
    page_size: Optional[int] = Query(
        None, description="Registros por página (opcional)"
    ),
):
    def _fetch():
        with engine.connect() as conn:
            count_query = "SELECT COUNT(1) FROM dbo.V_Retail_Dashboard_SellOut WITH (NOLOCK);"
            total_records = conn.execute(text(count_query)).scalar() or 0

            if page is None or page_size is None:
                query = """
                    SELECT 
                        Anio, Mes,
                        ISNULL(Mes_Nombre, '') AS Mes_Nombre,
                        ISNULL(Trimestre, 'Q1') AS Trimestre,
                        ISNULL(Short_Name, 'Otros') AS Short_Name,
                        ISNULL(Mercury, 'Sin Código') AS Mercury,
                        ISNULL(Product, 'Sin Nombre') AS Product,
                        ISNULL(CDC, 'Sin CDC') AS CDC,
                        ISNULL(Categoria_General, 'Sin Categoría') AS Categoria_General,
                        ISNULL(Category, 'Sin Categoría') AS Category,
                        ISNULL(Total_Ventas, 0) AS Total_Ventas,
                        ISNULL(Total_Monto, 0.0) AS Total_Monto,
                        ISNULL(Total_Stock, 0) AS Total_Stock
                    FROM dbo.V_Retail_Dashboard_SellOut WITH (NOLOCK)
                    ORDER BY Anio DESC, Mes DESC;
                """
                results = conn.execute(text(query)).mappings().all()

                # Mapeo explícito usando Pydantic con alias (PascalCase)
                all_records = [
                    SellOutItem.model_validate(row).model_dump(by_alias=True)
                    for row in results
                ]

                return {
                    "total": total_records,
                    "page": 1,
                    "page_size": total_records,
                    "total_pages": 1,
                    "data": all_records,
                }

            total_pages = (
                (total_records + page_size - 1) // page_size
                if page_size > 0
                else 1
            )
            offset = (page - 1) * page_size

            paged_query = """
                SELECT 
                    Anio, Mes,
                    ISNULL(Mes_Nombre, '') AS Mes_Nombre,
                    ISNULL(Trimestre, 'Q1') AS Trimestre,
                    ISNULL(Short_Name, 'Otros') AS Short_Name,
                    ISNULL(Mercury, 'Sin Código') AS Mercury,
                    ISNULL(Product, 'Sin Nombre') AS Product,
                    ISNULL(CDC, 'Sin CDC') AS CDC,
                    ISNULL(Categoria_General, 'Sin Categoría') AS Categoria_General,
                    ISNULL(Category, 'Sin Categoría') AS Category,
                    ISNULL(Total_Ventas, 0) AS Total_Ventas,
                    ISNULL(Total_Monto, 0.0) AS Total_Monto,
                    ISNULL(Total_Stock, 0) AS Total_Stock
                FROM dbo.V_Retail_Dashboard_SellOut WITH (NOLOCK)
                ORDER BY Anio DESC, Mes DESC
                OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY;
            """
            results = (
                conn.execute(
                    text(paged_query), {"offset": offset, "limit": page_size}
                )
                .mappings()
                .all()
            )

            # Mapeo explícito usando Pydantic con alias (PascalCase)
            paged_records = [
                SellOutItem.model_validate(row).model_dump(by_alias=True)
                for row in results
            ]

            return {
                "total": total_records,
                "page": page,
                "page_size": page_size,
                "total_pages": total_pages,
                "data": paged_records,
            }

    try:
        return await run_in_threadpool(_fetch)
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error al consultar V_Retail_Dashboard_SellOut: {str(e)}",
        )


# Sell Out - Tiendas
@app.get(
    "/api/dashboard-sellout-store",
    summary="Endpoint agregado y paginado para Sell Out por Tienda",
    tags=["Sell Out"]
)
@cache(expire=3600)
async def get_dashboard_sellout_store(
    # Parámetros del Dashboard Analítico (SellOutByStoreDashboard.jsx)
    years: Optional[List[int]] = Query(None, description="Lista de años seleccionados"),
    months: Optional[List[int]] = Query(None, description="Lista de meses seleccionados"),
    weeks: Optional[List[int]] = Query(None, description="Lista de semanas seleccionadas"),
    dists: Optional[List[str]] = Query(None, description="Lista de distribuidores seleccionados"),
    store: Optional[str] = Query(None, description="Tienda seleccionada al hacer clic en barra"),
    # Parámetros opcionales de paginación (compatibilidad con tabla cruda)
    page: Optional[int] = Query(None, ge=1, description="Número de página"),
    page_size: int = Query(100, ge=1, le=1000, description="Registros por página (máx 1000)"),
    year: Optional[int] = Query(None, description="Filtrar por año único"),
    mes_num: Optional[int] = Query(None, ge=1, le=12, description="Filtrar por mes único"),
    short_name: Optional[str] = Query(None, description="Filtrar por distribuidor único"),
    category: Optional[str] = Query(None, description="Filtrar por categoría"),
    search: Optional[str] = Query(None, description="Búsqueda rápida por tienda, Mercury o producto")
):
    def _fetch():
        # MODO 1: Tabla paginada (solo si se envía explícitamente ?page=1)
        if page is not None:
            offset = (page - 1) * page_size
            conditions = ["1 = 1"]
            params: dict[str, Any] = {"offset": offset, "limit": page_size}

            if year is not None:
                conditions.append("[Year] = :year")
                params["year"] = year
            if mes_num is not None:
                conditions.append("Mes_Num = :mes_num")
                params["mes_num"] = mes_num
            if short_name:
                conditions.append("Short_Name = :short_name")
                params["short_name"] = short_name.strip().upper()
            if category:
                conditions.append("Category = :category")
                params["category"] = category.strip().upper()
            if search:
                conditions.append("(Store LIKE :search OR Mercury LIKE :search OR Product LIKE :search)")
                params["search"] = f"%{search.strip()}%"

            where_clause = " AND ".join(conditions)

            data_sql = f"""
                SELECT 
                    COUNT(1) OVER() AS _total_records,
                    [Year], Mes_Num, [Month], [Week],
                    CONVERT(VARCHAR(10), Fecha_Facturacion, 23) AS Fecha_Facturacion,
                    Short_Name, Distribuidor, Store_ID, Store,
                    Mercury, Product, Category,
                    ISNULL(CDC, 'Sin CDC') AS CDC,
                    QTY,
                    CAST(0.0 AS FLOAT) AS Total_Monto
                FROM dbo.vw_SellOut_Por_Tienda WITH (NOLOCK)
                WHERE {where_clause}
                ORDER BY [Year] DESC, Mes_Num DESC, Store_ID ASC
                OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY;
            """

            with engine.connect() as conn:
                results = conn.execute(text(data_sql), params).mappings().all()

            if not results:
                return {"total": 0, "page": page, "page_size": page_size, "total_pages": 0, "data": []}

            total_records = results[0]["_total_records"]
            total_pages = (total_records + page_size - 1) // page_size
            data = [{k: v for k, v in row.items() if k != "_total_records"} for row in results]

            return {
                "total": total_records,
                "page": page,
                "page_size": page_size,
                "total_pages": total_pages,
                "data": data
            }

        # MODO 2: Dashboard Analítico Agregado (SellOutByStoreDashboard.jsx)
        filtro_distribuidores_tienda = (
            "(Short_Name LIKE '%AURRERA%' OR Short_Name LIKE '%WM%' OR Short_Name LIKE '%WALMART%' "
            "OR Short_Name LIKE '%DEPOT%' OR Short_Name LIKE '%LUMEN%' OR Short_Name LIKE '%COPPEL%')"
        )

        if dists and "__NONE__" in dists:
            return {
                "options": {"anios": [], "semanas": [], "distribuidores": []},
                "kpis": {"totalQty": 0, "totalMonto": 0, "activeStores": 0, "avgSalesPerStore": "0"},
                "stores": [],
                "products": [],
                "categories": [],
            }

        base_conditions = ["QTY > 0", filtro_distribuidores_tienda]
        agg_params: dict[str, Any] = {}

        def add_in_filter(col: str, values: Optional[List[Any]], prefix: str):
            if not values:
                return
            placeholders = []
            for idx, val in enumerate(values):
                key = f"{prefix}_{idx}"
                placeholders.append(f":{key}")
                agg_params[key] = val
            base_conditions.append(f"{col} IN ({', '.join(placeholders)})")

        add_in_filter("[Year]", years, "yr")
        add_in_filter("Mes_Num", months, "mo")
        add_in_filter("[Week]", weeks, "wk")
        add_in_filter("Short_Name", dists, "ds")

        base_where = " AND ".join(base_conditions)
        detail_where = base_where
        if store:
            detail_where += " AND Store = :selected_store"
            agg_params["selected_store"] = store

        with engine.connect() as conn:
            opts_sql = f"""
                SELECT DISTINCT [Year], [Week], Short_Name
                FROM dbo.vw_SellOut_Por_Tienda WITH (NOLOCK)
                WHERE {filtro_distribuidores_tienda};
            """
            opts_rows = conn.execute(text(opts_sql)).mappings().all()

            stores_sql = f"""
                SELECT Store AS name, SUM(QTY) AS value
                FROM dbo.vw_SellOut_Por_Tienda WITH (NOLOCK)
                WHERE {base_where}
                GROUP BY Store
                ORDER BY value DESC;
            """
            stores = [dict(r) for r in conn.execute(text(stores_sql), agg_params).mappings().all()]

            kpi_sql = f"""
                SELECT 
                    ISNULL(SUM(QTY), 0) AS totalQty,
                    COUNT(DISTINCT NULLIF(LTRIM(RTRIM(Mercury)), '')) AS activeProducts,
                    COUNT(DISTINCT Store) AS activeStores
                FROM dbo.vw_SellOut_Por_Tienda WITH (NOLOCK)
                WHERE {detail_where};
            """
            kpi_row = conn.execute(text(kpi_sql), agg_params).mappings().first() or {}
            total_qty = kpi_row.get("totalQty", 0)
            active_stores = kpi_row.get("activeStores", 0)
            active_products = kpi_row.get("activeProducts", 0)
            avg_sales = f"{(total_qty / active_stores):.1f}" if active_stores > 0 else "0"

            products_sql = f"""
                SELECT 
                    ISNULL(Mercury, 'N/A') AS mercury,
                    ISNULL(Product, 'Sin Nombre') AS product,
                    SUM(QTY) AS qty
                FROM dbo.vw_SellOut_Por_Tienda WITH (NOLOCK)
                WHERE {detail_where}
                GROUP BY ISNULL(Mercury, 'N/A'), ISNULL(Product, 'Sin Nombre')
                ORDER BY qty DESC;
            """
            products = [dict(r) for r in conn.execute(text(products_sql), agg_params).mappings().all()]

            categories_sql = f"""
                SELECT 
                    ISNULL(Category, 'Sin Categoría') AS category,
                    SUM(QTY) AS value
                FROM dbo.vw_SellOut_Por_Tienda WITH (NOLOCK)
                WHERE {detail_where}
                GROUP BY ISNULL(Category, 'Sin Categoría')
                ORDER BY value DESC;
            """
            categories = [dict(r) for r in conn.execute(text(categories_sql), agg_params).mappings().all()]

        anios = sorted({str(r["Year"]) for r in opts_rows if r["Year"]}, key=int, reverse=True)
        semanas = sorted({str(r["Week"]) for r in opts_rows if r["Week"]}, key=int, reverse=True)
        distribuidores = sorted({r["Short_Name"] for r in opts_rows if r["Short_Name"]})

        return {
            "options": {
                "anios": [{"id": a, "nombre": a} for a in anios],
                "semanas": [{"id": s, "nombre": f"Semana {s}"} for s in semanas],
                "distribuidores": [{"id": d, "nombre": d} for d in distribuidores],
            },
            "kpis": {
                "totalQty": total_qty,
                "activeProducts": active_products,
                "activeStores": active_stores,
                "avgSalesPerStore": avg_sales,
            },
            "stores": stores,
            "products": products,
            "categories": categories,
        }

    try:
        return await run_in_threadpool(_fetch)
    except Exception as e:
        raise HTTPException(
            status_code=500, 
            detail=f"Error al procesar datos para el dashboard: {str(e)}"
        )
    
# Sell Out Semanal
@app.get("/api/dashboard-weekly-sellout", tags=["Weekly Sell Out"])
@cache(expire=3600)
async def get_dashboard_weekly_sellout(
    year: Optional[int] = Query(None, description="Filtrar por año (ej. 2026)"),
    short_name: Optional[str] = Query(None, description="Filtrar por distribuidor"),
    category: Optional[str] = Query(None, description="Filtrar por categoría"),
    mercury: Optional[str] = Query(None, description="Filtrar por código Mercury")
):
    def _fetch():
        conditions = ["1 = 1"]
        params = {}

        if year is not None:
            conditions.append("[Year] = :year")
            params["year"] = year
        if short_name:
            conditions.append("Short_Name = :short_name")
            params["short_name"] = short_name.strip().upper()
        if category:
            conditions.append("Category = :category")
            params["category"] = category.strip().upper()
        if mercury:
            conditions.append("Mercury = :mercury")
            params["mercury"] = mercury.strip().upper()

        where_clause = " AND ".join(conditions)

        with engine.connect() as conn:
            # 1. Consulta de KPIs generales
            kpi_sql = f"""
                SELECT 
                    ISNULL(SUM(QTY), 0) AS totalQty,
                    COUNT(DISTINCT NULLIF(LTRIM(RTRIM(Mercury)), '')) AS activeProducts
                FROM dbo.vw_SellOut_Weekly_Resumen WITH (NOLOCK)
                WHERE {where_clause};
            """
            kpi_row = conn.execute(text(kpi_sql), params).mappings().first() or {}
            total_qty = kpi_row.get("totalQty", 0)
            active_products = kpi_row.get("activeProducts", 0)

            # 2. Consulta para Mix Share (HW vs Consumibles)
            # 2. Consulta corregida para Mix Share (Hardware vs Consumibles)
            mix_sql = f"""
                SELECT 
                    ISNULL(SUM(CASE WHEN Categoria_General IN ('IJP', 'IJP HW', 'HW', 'LFP', 'LASER', 'LFP HW') THEN QTY ELSE 0 END), 0) AS hw_qty,
                    ISNULL(SUM(QTY), 0) AS total_qty_mix
                FROM dbo.vw_SellOut_Weekly_Resumen WITH (NOLOCK)
                WHERE {where_clause};
            """
            mix_row = conn.execute(text(mix_sql), params).mappings().first() or {}
            tot_mix = mix_row.get("total_qty_mix", 0)
            hw_qty = mix_row.get("hw_qty", 0)
            
            if tot_mix > 0:
                hw_share = round((hw_qty / tot_mix) * 100, 1)
                cons_share = round(100.0 - hw_share, 1)
            else:
                hw_share, cons_share = 0.0, 0.0

            # 3. Consulta de registros detallados
            data_sql = f"""
                SELECT 
                    ID_Distribuidor,
                    [Year],
                    [Quarter],
                    Mes_Num,
                    [Month],
                    [Week],
                    Short_Name,
                    Mercury,
                    Product,
                    Category,
                    Categoria_General,
                    ISNULL(CDC, 'Sin CDC') AS CDC,
                    QTY
                FROM dbo.vw_SellOut_Weekly_Resumen WITH (NOLOCK)
                WHERE {where_clause}
                ORDER BY [Year] DESC, [Week] DESC;
            """
            results = conn.execute(text(data_sql), params).mappings().all()
            records = [dict(row) for row in results]

        return {
            "total": len(records),
            "kpis": {
                "totalQty": total_qty,
                "activeProducts": active_products,
                "yoyGrowth": 0.0,  # Opcional: cálculo comparativo interanual si se requiere
                "hwShare": hw_share,
                "consShare": cons_share
            },
            "data": records
        }

    try:
        return await run_in_threadpool(_fetch)
    except Exception as e:
        raise HTTPException(
            status_code=500, 
            detail=f"Error al consultar vw_SellOut_Weekly_Resumen: {str(e)}"
        )

# Inventario Semanal
@app.get("/api/dashboard-inventario-semanal", tags=["Weekly Inventory"])
@cache(expire=3600)
async def get_dashboard_inventario_semanal(
    # Parámetros del Dashboard Analítico (WeeklyInventoryDashboard.jsx)
    dists: Optional[List[str]] = Query(None, description="Lista de distribuidores"),
    anios: Optional[List[int]] = Query(None, description="Lista de años"),
    quarters: Optional[List[str]] = Query(None, description="Lista de trimestres (Q1..Q4)"),
    meses: Optional[List[int]] = Query(None, description="Lista de meses (1..12)"),
    weeks: Optional[List[int]] = Query(None, description="Lista de semanas ISO"),
    products: Optional[List[str]] = Query(None, description="Lista de códigos Mercury"),
    # Parámetros opcionales de paginación (uso Swagger)
    page: Optional[int] = Query(None, ge=1, description="Número de página"),
    page_size: int = Query(100, ge=1, le=1000, description="Registros por página"),
):
    def _fetch():
        # MODO 1: Paginado crudo (solo si se pasa ?page=1 en Swagger)
        if page is not None:
            offset = (page - 1) * page_size
            paged_sql = """
                SELECT 
                    COUNT(1) OVER() AS _total_records,
                    Anio, Trimestre, Mes, Mes_Nombre, Semana,
                    CONVERT(VARCHAR(10), Fecha_Corte, 23) AS Fecha_Corte,
                    Mercury, Product, Category, Categoria_General, Division,
                    Short_Name, Total_Stock
                FROM dbo.vw_Dashboard_Inventario_Semanal WITH (NOLOCK)
                WHERE Semana > 1
                ORDER BY Anio DESC, Semana DESC, Short_Name ASC
                OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY;
            """
            with engine.connect() as conn:
                results = conn.execute(text(paged_sql), {"offset": offset, "limit": page_size}).mappings().all()

            if not results:
                return {"total": 0, "page": page, "page_size": page_size, "total_pages": 0, "data": []}

            total_records = results[0]["_total_records"]
            total_pages = (total_records + page_size - 1) // page_size
            data = [{k: v for k, v in row.items() if k != "_total_records"} for row in results]
            return {"total": total_records, "page": page, "page_size": page_size, "total_pages": total_pages, "data": data}

        # MODO 2: Dashboard Analítico Agregado (WeeklyInventoryDashboard.jsx)
        empty_response = {
            "options": {"distribuidores": [], "anios": [], "weeks": [], "products": []},
            "kpis": {
                "totalLatestStock": 0,
                "avgWeeklyStock": 0,
                "stockCoverageWeeks": "0.0",
                "activeMercuryCount": 0,
                "topDistributor": "N/A",
                "topDistributorPct": 0,
            },
            "weeklyChart": [],
            "categoryChart": [],
            "hwPie": [],
            "supplyPie": [],
            "productsTable": [],
        }

        for flt in (dists, anios, quarters, meses, weeks, products):
            if flt and "__NONE__" in flt:
                return empty_response

        inv_conditions = ["Semana > 1"]
        sales_conditions = ["dt.Semana_Anio_ISO > 1"]
        params: dict[str, Any] = {}

        def add_in_clause(inv_col: str, sales_col: str, values: Optional[List[Any]], prefix: str):
            if not values:
                return
            placeholders = []
            for idx, val in enumerate(values):
                key = f"{prefix}_{idx}"
                placeholders.append(f":{key}")
                params[key] = val
            in_expr = f"IN ({', '.join(placeholders)})"
            inv_conditions.append(f"{inv_col} {in_expr}")
            sales_conditions.append(f"{sales_col} {in_expr}")

        add_in_clause("Short_Name", "ISNULL(dd.Short_Name, CAST(fvs.ID_Distribuidor AS VARCHAR(20)))", dists, "ds")
        add_in_clause("Anio", "dt.Anio", anios, "yr")
        add_in_clause("Mes", "dt.Mes", meses, "mo")
        add_in_clause("Semana", "dt.Semana_Anio_ISO", weeks, "wk")
        add_in_clause("Mercury", "fvs.MDSE_CODE", products, "pr")

        if quarters:
            q_nums = []
            for q in quarters:
                s = str(q).upper()
                if "1" in s: q_nums.append(1)
                elif "2" in s: q_nums.append(2)
                elif "3" in s: q_nums.append(3)
                elif "4" in s: q_nums.append(4)
            if q_nums:
                add_in_clause("Trimestre", "dt.Trimestre", q_nums, "qt")

        inv_where = " AND ".join(inv_conditions)
        sales_where = " AND ".join(sales_conditions)

        with engine.connect() as conn:
            # 1. Opciones para dropdowns
            opts_sql = """
                SELECT DISTINCT Short_Name, Anio, Semana, Mercury
                FROM dbo.vw_Dashboard_Inventario_Semanal WITH (NOLOCK)
                WHERE Semana > 1;
            """
            opts_rows = conn.execute(text(opts_sql)).mappings().all()

            distribuidores = sorted({r["Short_Name"] for r in opts_rows if r["Short_Name"]})
            anios_list = sorted({str(r["Anio"]) for r in opts_rows if r["Anio"]}, key=int, reverse=True)
            weeks_list = sorted({int(r["Semana"]) for r in opts_rows if r["Semana"] and int(r["Semana"]) > 1})
            products_list = sorted({r["Mercury"] for r in opts_rows if r["Mercury"]})

            options_payload = {
                "distribuidores": [{"id": d, "nombre": d} for d in distribuidores],
                "anios": [{"id": a, "nombre": a} for a in anios_list],
                "weeks": [{"id": w, "nombre": f"W{w}"} for w in weeks_list],
                "products": [{"id": p, "nombre": p} for p in products_list],
            }

            # 2. Serie semanal agrupada por Semana y Año
            weekly_sql = f"""
                SELECT Semana, Anio, SUM(Total_Stock) AS Stock
                FROM dbo.vw_Dashboard_Inventario_Semanal WITH (NOLOCK)
                WHERE {inv_where}
                GROUP BY Semana, Anio
                ORDER BY Semana ASC;
            """
            weekly_rows = conn.execute(text(weekly_sql), params).mappings().all()

            if not weekly_rows:
                empty_response["options"] = options_payload
                return empty_response

            map_semana: dict[int, dict[str, Any]] = {}
            total_weekly_stock_sum = 0
            for r in weekly_rows:
                sem = int(r["Semana"])
                anio_str = str(r["Anio"])
                stk = int(r["Stock"] or 0)
                total_weekly_stock_sum += stk
                if sem not in map_semana:
                    init_obj: dict[str, Any] = {"semana": str(sem), "semanaNum": sem}
                    for a in anios_list:
                        init_obj[f"Inv_{a}"] = 0
                    map_semana[sem] = init_obj
                map_semana[sem][f"Inv_{anio_str}"] = map_semana[sem].get(f"Inv_{anio_str}", 0) + stk

            weekly_chart = sorted(map_semana.values(), key=lambda x: x["semanaNum"])
            num_semanas = len(weekly_chart) or 1
            avg_weekly_stock = round(total_weekly_stock_sum / num_semanas)

            # 3. Última fecha de corte dentro de los filtros activos
            max_date_sql = f"""
                SELECT MAX(Fecha_Corte) AS max_fecha
                FROM dbo.vw_Dashboard_Inventario_Semanal WITH (NOLOCK)
                WHERE {inv_where};
            """
            max_fecha = conn.execute(text(max_date_sql), params).scalar()

            if not max_fecha:
                empty_response["options"] = options_payload
                empty_response["weeklyChart"] = weekly_chart
                return empty_response

            latest_params = {**params, "max_fecha": max_fecha}
            latest_where = f"{inv_where} AND Fecha_Corte = :max_fecha"

            # 4. Categorías en última fecha de corte
            cat_sql = f"""
                SELECT Category AS name, SUM(Total_Stock) AS value
                FROM dbo.vw_Dashboard_Inventario_Semanal WITH (NOLOCK)
                WHERE {latest_where}
                GROUP BY Category
                ORDER BY value DESC;
            """
            category_chart = [dict(r) for r in conn.execute(text(cat_sql), latest_params).mappings().all()]

            # 5. Hardware y Consumables en última fecha de corte
            gen_cat_sql = f"""
                SELECT UPPER(LTRIM(RTRIM(Categoria_General))) AS cat_gen, SUM(Total_Stock) AS value
                FROM dbo.vw_Dashboard_Inventario_Semanal WITH (NOLOCK)
                WHERE {latest_where}
                GROUP BY UPPER(LTRIM(RTRIM(Categoria_General)))
                ORDER BY value DESC;
            """
            gen_rows = conn.execute(text(gen_cat_sql), latest_params).mappings().all()

            hw_set = {"INKJET HW", "PHOTO/VIDEO HW", "SCANNER HW", "LFP HW", "LASER HW"}
            supply_set = {"INKJET SUPPLY", "PHOTO PRINTER SUPPLY", "LFP SUPPLY", "LASER SUPPLY"}

            hw_pie = [{"name": r["cat_gen"], "value": int(r["value"] or 0)} for r in gen_rows if r["cat_gen"] in hw_set]
            supply_pie = [{"name": r["cat_gen"], "value": int(r["value"] or 0)} for r in gen_rows if r["cat_gen"] in supply_set]

            # 6. Tabla de productos en última fecha de corte
            prod_sql = f"""
                SELECT Mercury AS code, Product AS name, SUM(Total_Stock) AS stock
                FROM dbo.vw_Dashboard_Inventario_Semanal WITH (NOLOCK)
                WHERE {latest_where}
                GROUP BY Mercury, Product
                ORDER BY stock DESC;
            """
            products_table = [dict(r) for r in conn.execute(text(prod_sql), latest_params).mappings().all()]
            total_latest_stock = sum(int(p["stock"] or 0) for p in products_table)

            # 7. Distribuidor principal en última fecha de corte
            dist_sql = f"""
                SELECT TOP 1 Short_Name, SUM(Total_Stock) AS stk
                FROM dbo.vw_Dashboard_Inventario_Semanal WITH (NOLOCK)
                WHERE {latest_where}
                GROUP BY Short_Name
                ORDER BY stk DESC;
            """
            top_dist_row = conn.execute(text(dist_sql), latest_params).mappings().first()
            top_dist = top_dist_row["Short_Name"] if top_dist_row else "N/A"
            top_dist_stk = int(top_dist_row["stk"] or 0) if top_dist_row else 0
            top_dist_pct = round((top_dist_stk / total_latest_stock) * 100) if total_latest_stock > 0 else 0

            # 8. Ventas totales del mismo periodo para calcular Weeks of Coverage (WOS)
            sales_sql = f"""
                SELECT ISNULL(SUM(fvs.Cantidad), 0) AS total_qty
                FROM dbo.Fact_Ventas_Semanal fvs WITH (NOLOCK)
                INNER JOIN dbo.Dim_Tiempo dt WITH (NOLOCK)
                    ON fvs.Fecha_Facturacion = dt.ID_Fecha
                LEFT JOIN dbo.Dim_Distribuidor dd WITH (NOLOCK)
                    ON fvs.ID_Distribuidor = dd.ID_Distribuidor
                WHERE {sales_where};
            """
            total_sales_qty = float(conn.execute(text(sales_sql), params).scalar() or 0)
            avg_weekly_sales = total_sales_qty / num_semanas
            coverage_weeks = f"{(total_latest_stock / avg_weekly_sales):.1f}" if avg_weekly_sales > 0 else "0.0"

        return {
            "options": options_payload,
            "kpis": {
                "totalLatestStock": total_latest_stock,
                "avgWeeklyStock": avg_weekly_stock,
                "stockCoverageWeeks": coverage_weeks,
                "activeMercuryCount": len(products_table),
                "topDistributor": top_dist,
                "topDistributorPct": top_dist_pct,
            },
            "weeklyChart": weekly_chart,
            "categoryChart": category_chart,
            "hwPie": hw_pie,
            "supplyPie": supply_pie,
            "productsTable": products_table,
        }

    try:
        return await run_in_threadpool(_fetch)
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error al consultar vw_Dashboard_Inventario_Semanal: {str(e)}"
        )
    
# Sell In
@app.get(
    "/api/dashboard-sellin",
    response_model=SellInResponse,
    tags=["Executive Dashboard"],
)
@cache(expire=3600)
async def get_dashboard_sellin(
    page: Optional[int] = Query(None, description="Número de página (opcional)"),
    page_size: Optional[int] = Query(None, description="Registros por página (opcional)"),
):
    def _fetch():
        with engine.connect() as conn:
            count_query = "SELECT COUNT(1) FROM dbo.vw_Dashboard_SellIn WITH (NOLOCK);"
            total_records = conn.execute(text(count_query)).scalar() or 0

            if page is None or page_size is None:
                query = """
                    SELECT 
                        Anio, Mes,
                        ISNULL(Mes_Nombre, '') AS Mes_Nombre,
                        ISNULL(Trimestre, 'Q1') AS Trimestre,
                        ISNULL(Short_Name, 'Otros') AS Short_Name,
                        ISNULL(Mercury, 'Sin Código') AS Mercury,
                        ISNULL(CDC, 'Sin CDC') AS CDC,
                        ISNULL(Categoria_General, 'Sin Categoría') AS Categoria_General,
                        ISNULL(Category, 'Sin Categoría') AS Category,
                        CAST(ISNULL(Sell_In_Units, 0) AS INT) AS Sell_In_Units,
                        CAST(ISNULL(Sell_In_Amount, 0.0) AS FLOAT) AS Sell_In_Amount
                    FROM dbo.vw_Dashboard_SellIn WITH (NOLOCK)
                    ORDER BY Anio DESC, Mes DESC;
                """
                results = conn.execute(text(query)).mappings().all()
                all_records = [dict(row) for row in results]

                return {
                    "total": total_records,
                    "page": 1,
                    "page_size": total_records,
                    "total_pages": 1,
                    "data": all_records,
                }

            total_pages = (total_records + page_size - 1) // page_size if page_size > 0 else 1
            offset = (page - 1) * page_size

            paged_query = """
                SELECT 
                    Anio, Mes,
                    ISNULL(Mes_Nombre, '') AS Mes_Nombre,
                    ISNULL(Trimestre, 'Q1') AS Trimestre,
                    ISNULL(Short_Name, 'Otros') AS Short_Name,
                    ISNULL(Mercury, 'Sin Código') AS Mercury,
                    ISNULL(CDC, 'Sin CDC') AS CDC,
                    ISNULL(Categoria_General, 'Sin Categoría') AS Categoria_General,
                    ISNULL(Category, 'Sin Categoría') AS Category,
                    CAST(ISNULL(Sell_In_Units, 0) AS INT) AS Sell_In_Units,
                    CAST(ISNULL(Sell_In_Amount, 0.0) AS FLOAT) AS Sell_In_Amount
                FROM dbo.vw_Dashboard_SellIn WITH (NOLOCK)
                ORDER BY Anio DESC, Mes DESC
                OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY;
            """
            results = conn.execute(text(paged_query), {"offset": offset, "limit": page_size}).mappings().all()
            paged_records = [dict(row) for row in results]

            return {
                "total": total_records,
                "page": page,
                "page_size": page_size,  # Corregido: antes retornaba `page`
                "total_pages": total_pages,
                "data": paged_records,
            }

    try:
        return await run_in_threadpool(_fetch)
    except Exception as e:
        raise HTTPException(
            status_code=500, detail=f"Error al consultar vw_Dashboard_SellIn: {str(e)}"
        )


# Endpoint para descarga de reportes
@app.get(
    "/api/reports/download-sellout-flexible",
    tags=["Reports"],
    summary="Descarga de Reporte Sell-Out Flexible",
    description="Exporta datos de V_Retail_Dashboard_SellOut a Excel (.xlsx) o CSV con filtros dinámicos."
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
    # current_user: dict = Depends(get_current_user)  # Autenticación requerida
):
    try:
        query = """
            SELECT 
                Anio AS [Year],
                Mes AS [Month],
                Mes_Nombre AS [Month Name],
                Trimestre AS [Quarter],
                Short_Name AS [Distributor],
                Mercury AS [Mercury],
                Product AS [Product],
                CDC AS [CDC],
                Categoria_General AS [General Category],
                Category AS [Category],
                Total_Ventas AS [Units Sold],
                Total_Monto AS [Total Amount MXN],
                Total_Stock AS [Current Stock]
            FROM V_Retail_Dashboard_SellOut
            WHERE 1=1
        """
        
        params: dict[str, Any] = {}
        conditions: list[str] = []

        def add_in_condition(column_name: str, param_prefix: str, values: Optional[List[Any]]):
            if not values:
                return
            param_names = []
            for idx, val in enumerate(values):
                p_name = f"{param_prefix}_{idx}"
                param_names.append(f":{p_name}")
                params[p_name] = val
            conditions.append(f"{column_name} IN ({', '.join(param_names)})")

        add_in_condition("Anio", "anio", anios)
        add_in_condition("Mes", "mes", meses)
        add_in_condition("Trimestre", "trimestre", trimestres)
        add_in_condition("Short_Name", "dist", distribuidores)
        add_in_condition("Mercury", "merc", mercuries)
        add_in_condition("CDC", "cdc", cdcs)
        add_in_condition("Categoria_General", "cat_gen", categorias_generales)
        add_in_condition("Category", "cat", categorias)

        if conditions:
            query += " AND " + " AND ".join(conditions)

        query += " ORDER BY Anio DESC, Mes DESC, Short_Name, Product"

        with engine.connect() as connection:
            stmt = text(query)
            df = pd.read_sql_query(stmt, connection, params=params)

        if df.empty:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, 
                detail="No se encontraron registros para la combinación de filtros seleccionada."
            )

        output = io.BytesIO()

        if format.lower() == "csv":
            # Uso correcto de buffer de texto a bytes con UTF-8-SIG para Excel
            csv_text = df.to_csv(index=False, encoding="utf-8-sig")
            output.write(csv_text.encode("utf-8-sig"))
            media_type = "text/csv; charset=utf-8-sig"
            filename = "Reporte_Retail_SellOut.csv"
        else:
            with pd.ExcelWriter(output, engine='openpyxl') as writer:
                df.to_excel(writer, index=False, sheet_name='Sell-Out Retail')
                worksheet = writer.sheets['Sell-Out Retail']
                for col in worksheet.columns:
                    max_len = max(len(str(cell.value or '')) for cell in col)
                    col_letter = col[0].column_letter
                    worksheet.column_dimensions[col_letter].width = max(max_len + 3, 12)
            
            media_type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            filename = "Reporte_Retail_SellOut.xlsx"

        output.seek(0)
        headers = {'Content-Disposition': f'attachment; filename="{filename}"'}

        return StreamingResponse(
            output,
            headers=headers,
            media_type=media_type
        )

    except HTTPException as http_ex:
        raise http_ex
    except Exception as e:
        print(f"Error al procesar descarga flexible: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, 
            detail="Error interno al procesar la descarga del reporte."
        )


@app.get(
    "/api/reports/download-weekly-store-sellout",
    tags=["Reports"],
    summary="Descarga de Reporte Semanal por Tienda",
    description="Exporta datos detallados a nivel tienda de vw_SellOut_Por_Tienda a Excel (.xlsx) o CSV con filtros dinámicos."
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
    fecha_inicio: Optional[str] = Query(None, alias="fecha_inicio", description="Fecha factura inicial (YYYY-MM-DD)"),
    fecha_fin: Optional[str] = Query(None, alias="fecha_fin", description="Fecha factura final (YYYY-MM-DD)"),
):
    if fecha_inicio:
        try:
            datetime.strptime(fecha_inicio, "%Y-%m-%d")
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="El formato de 'fecha_inicio' debe ser YYYY-MM-DD"
            )
    if fecha_fin:
        try:
            datetime.strptime(fecha_fin, "%Y-%m-%d")
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="El formato de 'fecha_fin' debe ser YYYY-MM-DD"
            )

    def _generate_export():
        query = """
            SELECT 
                [Year] AS [Year],
                Mes_Num AS [Month],
                [Month] AS [Month Name],
                [Week] AS [Week],
                CONVERT(VARCHAR(10), Fecha_Facturacion, 23) AS [Invoice Date],
                LTRIM(RTRIM(Short_Name)) AS [Short Name],
                Distribuidor AS [Distributor],
                Store_ID AS [Store ID],
                Store AS [Store Name],
                LTRIM(RTRIM(Mercury)) AS [Mercury],
                Product AS [Product],
                Category AS [Category],
                Categoria_General AS [General Category],
                ISNULL(CDC, 'Sin CDC') AS [CDC],
                ISNULL(QTY, 0) AS [Quantity Sold]
            FROM dbo.vw_SellOut_Por_Tienda WITH (NOLOCK)
            WHERE 1 = 1
        """

        params: dict[str, Any] = {}
        conditions: list[str] = []

        def add_in_condition(column_name: str, param_prefix: str, values: Optional[List[Any]], is_str: bool = False):
            if not values:
                return
            param_names = []
            for idx, val in enumerate(values):
                p_name = f"{param_prefix}_{idx}"
                param_names.append(f":{p_name}")
                params[p_name] = str(val).strip().upper() if is_str else val
            col_expr = f"UPPER(LTRIM(RTRIM({column_name})))" if is_str else column_name
            conditions.append(f"{col_expr} IN ({', '.join(param_names)})")

        target_years = anios if anios else years_alt
        add_in_condition("[Year]", "yr", target_years)
        add_in_condition("Mes_Num", "m_num", meses)
        add_in_condition("[Week]", "wk", semanas)
        add_in_condition("Short_Name", "dist", distribuidores, is_str=True)
        add_in_condition("CAST(Store_ID AS VARCHAR(50))", "st_id", stores, is_str=True)
        add_in_condition("Mercury", "merc", mercuries, is_str=True)
        add_in_condition("CDC", "cdc", cdcs, is_str=True)
        add_in_condition("Categoria_General", "cat_gen", categorias_generales, is_str=True)
        add_in_condition("Category", "cat", categorias, is_str=True)

        if fecha_inicio:
            conditions.append("Fecha_Facturacion >= :fecha_inicio")
            params["fecha_inicio"] = fecha_inicio
        if fecha_fin:
            conditions.append("Fecha_Facturacion <= :fecha_fin")
            params["fecha_fin"] = fecha_fin

        if conditions:
            query += " AND " + " AND ".join(conditions)

        query += " ORDER BY [Year] DESC, [Week] DESC, Short_Name ASC, Store_ID ASC, Product ASC;"

        with engine.connect() as connection:
            df = pd.read_sql_query(text(query), connection, params=params)

        if df.empty:
            return None, None, None

        output = io.BytesIO()

        if format.lower() == "csv":
            csv_text = df.to_csv(index=False, encoding="utf-8-sig")
            output.write(csv_text.encode("utf-8-sig"))
            media_type = "text/csv; charset=utf-8-sig"
            filename = "Reporte_Semanal_Tienda_SellOut.csv"
        else:
            with pd.ExcelWriter(output, engine="openpyxl") as writer:
                df.to_excel(writer, index=False, sheet_name="Weekly Store SellOut")
                worksheet = writer.sheets["Weekly Store SellOut"]
                for col in worksheet.columns:
                    max_len = max(len(str(cell.value or "")) for cell in col)
                    col_letter = col[0].column_letter
                    worksheet.column_dimensions[col_letter].width = max(max_len + 3, 12)

            media_type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            filename = "Reporte_Semanal_Tienda_SellOut.xlsx"

        output.seek(0)
        return output, media_type, filename

    try:
        output, media_type, filename = await run_in_threadpool(_generate_export)

        if output is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No se encontraron registros en el reporte semanal para los filtros seleccionados."
            )

        headers = {"Content-Disposition": f'attachment; filename="{filename}"'}
        return StreamingResponse(
            output,
            headers=headers,
            media_type=media_type
        )

    except HTTPException as http_ex:
        raise http_ex
    except Exception as e:
        print(f"Error al procesar descarga semanal: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error interno al procesar el reporte semanal por tienda."
        )
    
# Descarga de reporte Matriz   
@app.get(
    "/api/reports/matrix-summary",
    tags=["Reports"],
    summary="Matriz Resumen de Sell-Out e Inventario Dinámica (Solo Unidades e Inventario)"
)
async def get_matrix_summary_report(
    meses: Optional[List[int]] = Query(None, alias="mes"),
    semanas: Optional[List[int]] = Query(None, alias="semana"),
    anios: Optional[List[int]] = Query(None, alias="anio"),
    distribuidores: Optional[List[str]] = Query(None, alias="distribuidor"),
    categorias: Optional[List[str]] = Query(None, alias="categoria"),
):
    try:
        # 1. CONSULTA SQL SIN MONTOS (Solo Unidades e Inventario)
        query = """
            SELECT 
                Customer,
                [Year],
                [Month],
                [Week],
                Category,
                ISNULL(SUM(Total_Units), 0) AS Total_Units,
                ISNULL(SUM(Total_Stock), 0) AS Total_Stock
            FROM (
                -- Bloque Ventas (Unidades)
                SELECT 
                    Customer, 
                    [Year], 
                    [Month], 
                    [Week], 
                    Category, 
                    Total_Units, 
                    0 AS Total_Stock
                FROM vw_SellOut_Summary_Base WITH (NOLOCK)

                UNION ALL

                -- Bloque Inventario
                SELECT 
                    Short_Name AS Customer, 
                    Anio AS [Year], 
                    Mes AS [Month], 
                    Semana AS [Week], 
                    Category, 
                    0 AS Total_Units, 
                    Total_Stock
                FROM dbo.vw_Dashboard_Inventario_Semanal WITH (NOLOCK)
            ) AS Consolidado
            WHERE 1=1
        """
        params: dict[str, Any] = {}
        conditions: list[str] = []

        def add_in_condition(column_name: str, param_prefix: str, values: Optional[List[Any]]):
            if not values:
                return
            clean_values = [
                v for v in values 
                if v is not None 
                and str(v).strip() != "" 
                and "todos" not in str(v).lower() 
                and "todas" not in str(v).lower()
                and str(v) != "[object Object]"
            ]
            if not clean_values:
                return
            
            param_names = []
            for idx, val in enumerate(clean_values):
                p_name = f"{param_prefix}_{idx}"
                param_names.append(f":{p_name}")
                params[p_name] = val
            
            conditions.append(f"{column_name} IN ({', '.join(param_names)})")

        if anios:
            add_in_condition("[Year]", "yr", anios)
        if meses:
            add_in_condition("[Month]", "mth", meses)
        if semanas:
            add_in_condition("[Week]", "wk", semanas)

        if conditions:
            query += " AND " + " AND ".join(conditions)

        query += """
            GROUP BY 
                Customer,
                [Year],
                [Month],
                [Week],
                Category
        """

        with engine.connect() as connection:
            stmt = text(query)
            df = pd.read_sql_query(stmt, connection, params=params)

        if df.empty:
            return []

        # 2. NORMALIZAR TEXTOS A MAYÚSCULAS
        df["Category"] = df["Category"].astype(str).str.strip().str.upper()
        df["Customer"] = df["Customer"].astype(str).str.strip().str.upper()

        # 3. FILTROS LOCALES CONVERTIDOS A MAYÚSCULAS
        if distribuidores:
            clean_dist = [str(d).strip().upper() for d in distribuidores if d and "todos" not in str(d).lower() and str(d) != "[object Object]"]
            if clean_dist:
                df = df[df["Customer"].isin(clean_dist)]

        if categorias:
            clean_cat = [str(c).strip().upper() for c in categorias if c and "todas" not in str(c).lower() and str(c) != "[object Object]"]
            if clean_cat:
                df = df[df["Category"].isin(clean_cat)]

        if df.empty:
            return []

        # Convertir a numérico solo Unidades e Inventario
        df["Total_Units"] = pd.to_numeric(df["Total_Units"], errors="coerce").fillna(0)
        df["Total_Stock"] = pd.to_numeric(df["Total_Stock"], errors="coerce").fillna(0)

        has_month_filter = meses is not None and len(meses) > 0
        has_week_filter = semanas is not None and len(semanas) > 0

        group_cols = ["Customer", "Year", "Category"]
        pivot_cols = ["Category", "Year"]

        if has_month_filter:
            group_cols.append("Month")
            pivot_cols.append("Month")
        elif has_week_filter:
            group_cols.append("Week")
            pivot_cols.append("Week")

        # 4. AGRUPAR SOLO UNIDADES E INVENTARIO
        df_grouped = df.groupby(group_cols, as_index=False).agg({
            "Total_Units": "sum",
            "Total_Stock": "sum"
        })

        # 5. PIVOTEAR: Total_Units pasa a ser "VENTAS" e Inventario "INV"
        pivoted = df_grouped.pivot_table(
            index="Customer", 
            columns=pivot_cols, 
            values=["Total_Units", "Total_Stock"], 
            aggfunc="sum",
            fill_value=0
        )

        formatted_columns = []
        for metric, *rest in pivoted.columns:
            metric_label = "VENTAS" if metric == "Total_Units" else "INV"
            cat = str(rest[0]).strip()
            yr = str(rest[1]).strip()
            
            if has_month_filter:
                mth = str(rest[2]).zfill(2)
                formatted_columns.append(f"{cat}_{metric_label}_{yr}_M{mth}")
            elif has_week_filter:
                wk = str(rest[2]).zfill(2)
                formatted_columns.append(f"{cat}_{metric_label}_{yr}_W{wk}")
            else:
                formatted_columns.append(f"{cat}_{metric_label}_{yr}")

        pivoted.columns = formatted_columns
        pivoted = pivoted.reset_index()

        for col in pivoted.columns:
            if col != "Customer":
                pivoted[col] = pd.to_numeric(pivoted[col], errors="coerce").fillna(0)

        # 6. CÁLCULOS DINÁMICOS YoY SOBRE VENTAS (UNIDADES)
        unique_categories = df["Category"].unique()
        available_years = sorted(df["Year"].unique())

        def calc_growth(df_ref, col_curr, col_prev):
            prev = df_ref[col_prev].replace(0, np.nan)
            growth = ((df_ref[col_curr] - prev) / prev).fillna(0.0).replace([np.inf, -np.inf], 0.0)
            return growth.round(4)

        growth_cols_info = []
        if len(available_years) >= 2:
            curr_yr = available_years[-1]
            prev_yr = available_years[-2]

            for cat in unique_categories:
                cols_curr_v = [c for c in pivoted.columns if c.startswith(f"{cat}_VENTAS_{curr_yr}")]
                cols_prev_v = [c for c in pivoted.columns if c.startswith(f"{cat}_VENTAS_{prev_yr}")]

                for c_curr in cols_curr_v:
                    suffix = c_curr.replace(f"{cat}_VENTAS_{curr_yr}", "")
                    c_prev = f"{cat}_VENTAS_{prev_yr}{suffix}"
                    
                    if c_prev in pivoted.columns:
                        growth_col_name = f"{cat}_GROWTH_{prev_yr}_vs_{curr_yr}{suffix}"
                        pivoted[growth_col_name] = calc_growth(pivoted, c_curr, c_prev)
                        growth_cols_info.append((growth_col_name, c_curr, c_prev))

        # 7. FILA TOTAL (Valores formateados a enteros para unidades físicas)
        total_row: dict[Hashable, Any] = {"Customer": "TOTAL"}
        
        for col in pivoted.columns:
            if col == "Customer":
                continue
            if not any(col == g[0] for g in growth_cols_info):
                val = pivoted[col].sum()
                total_row[col] = int(round(val)) if pd.notna(val) else 0

        for g_col, c_curr, c_prev in growth_cols_info:
            val_prev = float(total_row.get(c_prev, 0.0))
            val_curr = float(total_row.get(c_curr, 0.0))
            if val_prev > 0:
                total_row[g_col] = round((val_curr - val_prev) / val_prev, 4)
            else:
                total_row[g_col] = 0.0

        pivoted = pivoted.replace([np.inf, -np.inf], 0).fillna(0)
        records = pivoted.to_dict(orient="records")
        records.append(total_row)

        # 8. SANITIZACIÓN TIPOS NUMPY PARA JSON/FASTAPI
        clean_records = []
        for row in records:
            clean_row = {}
            for k, v in row.items():
                if hasattr(v, "item"):
                    clean_row[k] = v.item()
                elif pd.isna(v):
                    clean_row[k] = 0
                else:
                    clean_row[k] = v
            clean_records.append(clean_row)

        return clean_records

    except Exception as e:
        print(f"Error al procesar matriz: {str(e)}")
        raise HTTPException(
            status_code=500,
            detail=f"Error en matriz: {str(e)}"
        )
      

# Reporte de ventas semanal por tienda
@app.get(
    "/api/reports/weekly-store-summary",
    tags=["Reports"],
    summary="Vista previa paginada del Reporte Semanal por Tienda"
)
async def get_weekly_store_summary_report(
    anios: Optional[List[int]] = Query(None, alias="year"),
    meses: Optional[List[int]] = Query(None, alias="mes"),
    semanas: Optional[List[int]] = Query(None, alias="week"),
    distribuidores: Optional[List[str]] = Query(None, alias="distribuidor"),
    categorias: Optional[List[str]] = Query(None, alias="categoria"),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=500)
):
    def _fetch():
        offset = (page - 1) * limit
        params: dict[str, Any] = {"offset": offset, "limit": limit}
        conditions: list[str] = ["1 = 1"]

        def add_in_condition(column_name: str, param_prefix: str, values: Optional[List[Any]], is_str: bool = False):
            if not values:
                return
            param_names = []
            for idx, val in enumerate(values):
                p_name = f"{param_prefix}_{idx}"
                param_names.append(f":{p_name}")
                params[p_name] = str(val).strip().upper() if is_str else val
            col_expr = f"UPPER(LTRIM(RTRIM({column_name})))" if is_str else column_name
            conditions.append(f"{col_expr} IN ({', '.join(param_names)})")

        add_in_condition("[Year]", "yr", anios)
        add_in_condition("Mes_Num", "m_num", meses)
        add_in_condition("[Week]", "wk", semanas)
        add_in_condition("Short_Name", "dist", distribuidores, is_str=True)
        add_in_condition("Category", "cat", categorias, is_str=True)

        where_clause = " AND ".join(conditions)

        # Nota: Si vw_SellOut_Por_Tienda aún tiene Total_Monto, puedes cambiar
        # CAST(0.0 AS FLOAT) AS [Total Amount MXN] por ISNULL(Total_Monto, 0) AS [Total Amount MXN]
        query = f"""
            SELECT 
                [Year] AS [Year],
                Mes_Num AS [Month],
                [Month] AS [Month Name],
                [Week] AS [Week],
                CONVERT(VARCHAR(10), Fecha_Facturacion, 23) AS [Invoice Date],
                LTRIM(RTRIM(Short_Name)) AS [Short Name],
                Distribuidor AS [Distributor],
                Store_ID AS [Store ID],
                Store AS [Store Name],
                LTRIM(RTRIM(Mercury)) AS [Mercury],
                Product AS [Product],
                Category AS [Category],
                Categoria_General AS [General Category],
                ISNULL(CDC, 'Sin CDC') AS [CDC],
                ISNULL(QTY, 0) AS [Quantity Sold]
            FROM dbo.vw_SellOut_Por_Tienda WITH (NOLOCK)
            WHERE {where_clause}
            ORDER BY [Year] DESC, [Week] DESC, Short_Name ASC, Store_ID ASC, Product ASC
            OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY;
        """

        with engine.connect() as conn:
            rows = conn.execute(text(query), params).mappings().all()
            return [dict(r) for r in rows]

    try:
        return await run_in_threadpool(_fetch)
    except Exception as e:
        print(f"Error en vista previa paginada weekly-store-summary: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al procesar la vista previa del reporte: {str(e)}"
        )
    

# Vista previa paginada del Reporte Sell-Out Mensual
@app.get(
    "/api/reports/sellout-preview",
    tags=["Reports"],
    summary="Vista previa paginada del Reporte Sell-Out Mensual"
)
async def get_sellout_preview_report(
    meses: Optional[List[int]] = Query(None, alias="mes"),
    anios: Optional[List[int]] = Query(None, alias="anio"),
    distribuidores: Optional[List[str]] = Query(None, alias="distribuidor"),
    categorias: Optional[List[str]] = Query(None, alias="categoria"),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100)
):
    def _fetch():
        offset = (page - 1) * limit
        params: dict[str, Any] = {"offset": offset, "limit": limit}
        conditions: list[str] = ["1 = 1"]

        def add_in_condition(column_name: str, param_prefix: str, values: Optional[List[Any]], is_str: bool = False):
            if not values:
                return
            clean_values = [v for v in values if v is not None and str(v).strip() != ""]
            if not clean_values:
                return
            param_names = []
            for idx, val in enumerate(clean_values):
                p_name = f"{param_prefix}_{idx}"
                param_names.append(f":{p_name}")
                params[p_name] = str(val).strip().upper() if is_str else val
            col_expr = f"UPPER(LTRIM(RTRIM({column_name})))" if is_str else column_name
            conditions.append(f"{col_expr} IN ({', '.join(param_names)})")

        add_in_condition("[Year]", "yr", anios)
        add_in_condition("[Month]", "mth", meses)
        add_in_condition("Customer", "cust", distribuidores, is_str=True)
        add_in_condition("Category", "cat", categorias, is_str=True)

        where_clause = " AND ".join(conditions)

        query = f"""
            SELECT 
                LTRIM(RTRIM(Customer)) AS Distribuidor,
                [Year] AS Anio,
                [Month] AS Mes,
                Category AS Categoria,
                ISNULL(Total_Units, 0) AS Unidades
            FROM dbo.vw_SellOut_Summary_Base WITH (NOLOCK)
            WHERE {where_clause}
            ORDER BY [Year] DESC, [Month] DESC, Customer ASC
            OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY;
        """

        with engine.connect() as conn:
            rows = conn.execute(text(query), params).mappings().all()
            return [dict(r) for r in rows]

    try:
        return await run_in_threadpool(_fetch)
    except Exception as e:
        print(f"Error en vista previa Sell-Out: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al consultar la vista previa de Sell-Out: {str(e)}"
        )
    
# Inventario Semanal
@app.get(
    "/api/reports/inventory-weekly",
    tags=["Reports"],
    summary="Vista Previa y Consulta de Inventario Semanal por Tienda"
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
    def _fetch():
        with engine.connect() as conn:
            offset = (page - 1) * limit
            
            base_query = """
                SELECT 
                    ISNULL(Anio, 2026) AS Anio,
                    ISNULL(Trimestre, 1) AS Trimestre,
                    ISNULL(Mes, 1) AS Mes,
                    ISNULL(Mes_Nombre, '') AS Mes_Nombre,
                    ISNULL(Semana, 1) AS Semana,
                    Fecha_Corte,
                    ISNULL(Mercury, 'Sin Código') AS Mercury,
                    ISNULL(Product, 'Sin Nombre') AS Producto,
                    ISNULL(Category, 'Sin Categoría') AS Categoria,
                    ISNULL(Categoria_General, 'OTRO') AS Categoria_General,
                    ISNULL(Division, 'Sin Categoría') AS Division,
                    ISNULL(Short_Name, 'Sin Distribuidor') AS Distribuidor,
                    ISNULL(Total_Stock, 0) AS Total_Stock
                FROM dbo.vw_Dashboard_Inventario_Semanal WITH (NOLOCK)
                WHERE 1=1
            """
            
            params: dict[str, Any] = {}
            conditions: list[str] = []

            def add_in_condition(column_name: str, param_prefix: str, values: Optional[List[Any]]):
                if not values:
                    return
                clean_values = [
                    v for v in values 
                    if v is not None 
                    and str(v).strip() != "" 
                    and "todos" not in str(v).lower() 
                    and "todas" not in str(v).lower()
                    and str(v) != "[object Object]"
                ]
                if not clean_values:
                    return
                param_names = []
                for idx, val in enumerate(clean_values):
                    p_name = f"{param_prefix}_{idx}"
                    param_names.append(f":{p_name}")
                    params[p_name] = val
                conditions.append(f"{column_name} IN ({', '.join(param_names)})")

            # Aplicar condiciones usando las columnas reales de la vista
            add_in_condition("Anio", "yr", anios)
            add_in_condition("Mes", "mth", meses)
            add_in_condition("Semana", "wk", semanas)
            add_in_condition("Short_Name", "cust", distribuidores)
            add_in_condition("Category", "cat", categorias)

            if conditions:
                base_query += " AND " + " AND ".join(conditions)

            # Paginación en SQL Server
            paged_query = base_query + f" ORDER BY Anio DESC, Semana DESC, Short_Name OFFSET {offset} ROWS FETCH NEXT {limit} ROWS ONLY;"

            stmt = text(paged_query)
            results = conn.execute(stmt, params).mappings().all()
            
            # Formatear a lista de diccionarios planos para React
            records = []
            for row in results:
                record = dict(row)
                # Formatear Fecha_Corte si viene como datetime/date
                if record.get("Fecha_Corte"):
                    record["Fecha_Corte"] = str(record["Fecha_Corte"])[:10]
                records.append(record)

            return records

    try:
        return await run_in_threadpool(_fetch)
    except Exception as e:
        print(f"Error al consultar vw_Dashboard_Inventario_Semanal: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error al consultar el inventario semanal: {str(e)}"
        )

# Devuelve los valores de las columnas disponibles en la BD.
@app.get(
    "/api/reports/filter-options",
    tags=["Reports"],
    summary="Obtener catálogo de opciones para filtros",
    description="Devuelve las listas de valores únicos disponibles (años, distribuidores, categorías, etc.) para poblar los controles del frontend."
)

async def get_filter_options() -> Dict[str, Any]:
    try:
        with engine.connect() as connection:
            years = [int(r[0]) for r in connection.execute(text("SELECT DISTINCT Anio FROM V_Retail_Dashboard_SellOut WHERE Anio IS NOT NULL ORDER BY Anio DESC")).fetchall()]
            dists = [str(r[0]).strip() for r in connection.execute(text("SELECT DISTINCT Short_Name FROM V_Retail_Dashboard_SellOut WHERE Short_Name IS NOT NULL AND Short_Name <> '' ORDER BY Short_Name")).fetchall()]
            categories = [str(r[0]).strip() for r in connection.execute(text("SELECT DISTINCT Category FROM V_Retail_Dashboard_SellOut WHERE Category IS NOT NULL AND Category <> '' ORDER BY Category")).fetchall()]
            gen_categories = [str(r[0]).strip() for r in connection.execute(text("SELECT DISTINCT Categoria_General FROM V_Retail_Dashboard_SellOut WHERE Categoria_General IS NOT NULL AND Categoria_General <> '' ORDER BY Categoria_General")).fetchall()]
            cdcs = [str(r[0]).strip() for r in connection.execute(text("SELECT DISTINCT CDC FROM V_Retail_Dashboard_SellOut WHERE CDC IS NOT NULL AND CDC <> '' ORDER BY CDC")).fetchall()]
            weeks = [int(r[0]) for r in connection.execute(text("SELECT DISTINCT Week FROM vw_SellOut_Por_Tienda WHERE Week IS NOT NULL ORDER BY Week DESC")).fetchall()]

        return {
            "years": years,
            "months": [
                {"id": 1, "name": "Enero"}, {"id": 2, "name": "Febrero"}, {"id": 3, "name": "Marzo"},
                {"id": 4, "name": "Abril"}, {"id": 5, "name": "Mayo"}, {"id": 6, "name": "Junio"},
                {"id": 7, "name": "Julio"}, {"id": 8, "name": "Agosto"}, {"id": 9, "name": "Septiembre"},
                {"id": 10, "name": "Octubre"}, {"id": 11, "name": "Noviembre"}, {"id": 12, "name": "Diciembre"}
            ],
            "quarters": [1, 2, 3, 4],
            "weeks": weeks,
            "distributors": dists,
            "categories": categories,
            "generalCategories": gen_categories,
            "cdcs": cdcs
        }
    except Exception as e:
        print(f"Error al obtener opciones de filtro: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Error interno al consultar las opciones de filtros."
        )
