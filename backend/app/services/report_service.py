import io
from typing import Any, Dict, List, Optional, Tuple
import pandas as pd
from sqlalchemy import text
from database import engine
from app.db.query_builder import SQLFilterBuilder
from app.services.export_service import dataframe_to_stream


def _apply_distributor_permission(
    requested: Optional[List[str]],
    allowed_distributors: Optional[List[str]],
) -> Tuple[Optional[List[str]], bool]:
    """
    Combina los distribuidores solicitados por el usuario con los permitidos por su rol.
    Retorna: (lista_final_para_SQL, debe_retornar_vacio)
    """
    if not allowed_distributors or "*" in allowed_distributors:
        return requested, False

    allowed_clean = [str(d).strip().upper() for d in allowed_distributors if str(d).strip()]
    if not allowed_clean:
        return [], True

    allowed_set = set(allowed_clean)

    if requested:
        intersection = [
            d for d in requested if str(d).strip().upper() in allowed_set
        ]
        if not intersection:
            return [], True
        return intersection, False

    return allowed_distributors, False


def generate_sellout_flexible_export(
    file_format: str,
    anios: Optional[List[int]],
    meses: Optional[List[int]],
    trimestres: Optional[List[int]],
    distribuidores: Optional[List[str]],
    mercuries: Optional[List[str]],
    cdcs: Optional[List[str]],
    categorias_generales: Optional[List[str]],
    categorias: Optional[List[str]],
    allowed_distributors: Optional[List[str]] = None,
) -> Optional[Tuple[io.BytesIO, str, str]]:
    effective_dists, is_empty = _apply_distributor_permission(
        distribuidores, allowed_distributors
    )
    if is_empty:
        return None

    fb = SQLFilterBuilder()
    fb.add_in("Anio", "anio", anios)
    fb.add_in("Mes", "mes", meses)
    fb.add_in("Trimestre", "trimestre", trimestres)
    fb.add_in("Short_Name", "dist", effective_dists)
    fb.add_in("Mercury", "merc", mercuries)
    fb.add_in("CDC", "cdc", cdcs)
    fb.add_in("Categoria_General", "cat_gen", categorias_generales)
    fb.add_in("Category", "cat", categorias)

    query = f"""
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
        FROM V_Retail_Dashboard_SellOut WITH (NOLOCK)
        WHERE {fb.where_clause}
        ORDER BY Anio DESC, Mes DESC, Short_Name, Product
    """

    with engine.connect() as connection:
        df = pd.read_sql_query(text(query), connection, params=fb.params)

    if df.empty:
        return None

    return dataframe_to_stream(
        df=df,
        file_format=file_format,
        base_filename="Reporte_Retail_SellOut",
        sheet_name="Sell-Out Retail",
    )


def generate_weekly_store_sellout_export(
    file_format: str,
    anios: Optional[List[int]],
    meses: Optional[List[int]],
    semanas: Optional[List[int]],
    distribuidores: Optional[List[str]],
    stores: Optional[List[str]],
    mercuries: Optional[List[str]],
    cdcs: Optional[List[str]],
    categorias_generales: Optional[List[str]],
    categorias: Optional[List[str]],
    fecha_inicio: Optional[str],
    fecha_fin: Optional[str],
    allowed_distributors: Optional[List[str]] = None,
) -> Optional[Tuple[io.BytesIO, str, str]]:
    effective_dists, is_empty = _apply_distributor_permission(
        distribuidores, allowed_distributors
    )
    if is_empty:
        return None

    fb = SQLFilterBuilder()
    fb.add_in("[Year]", "yr", anios)
    fb.add_in("Mes_Num", "m_num", meses)
    fb.add_in("[Week]", "wk", semanas)
    fb.add_in("Short_Name", "dist", effective_dists, normalize_str=True)
    fb.add_in("CAST(Store_ID AS VARCHAR(50))", "st_id", stores, normalize_str=True)
    fb.add_in("Mercury", "merc", mercuries, normalize_str=True)
    fb.add_in("CDC", "cdc", cdcs, normalize_str=True)
    fb.add_in("Categoria_General", "cat_gen", categorias_generales, normalize_str=True)
    fb.add_in("Category", "cat", categorias, normalize_str=True)

    if fecha_inicio:
        fb.add_raw("Fecha_Facturacion >= :fecha_inicio", fecha_inicio=fecha_inicio)
    if fecha_fin:
        fb.add_raw("Fecha_Facturacion <= :fecha_fin", fecha_fin=fecha_fin)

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
        WHERE {fb.where_clause}
        ORDER BY [Year] DESC, [Week] DESC, Short_Name ASC, Store_ID ASC, Product ASC;
    """

    with engine.connect() as connection:
        df = pd.read_sql_query(text(query), connection, params=fb.params)

    if df.empty:
        return None

    return dataframe_to_stream(
        df=df,
        file_format=file_format,
        base_filename="Reporte_Semanal_Tienda_SellOut",
        sheet_name="Weekly Store SellOut",
    )


def fetch_weekly_store_preview(
    anios: Optional[List[int]],
    meses: Optional[List[int]],
    semanas: Optional[List[int]],
    distribuidores: Optional[List[str]],
    categorias: Optional[List[str]],
    page: int,
    limit: int,
    allowed_distributors: Optional[List[str]] = None,
) -> List[Dict[str, Any]]:
    effective_dists, is_empty = _apply_distributor_permission(
        distribuidores, allowed_distributors
    )
    if is_empty:
        return []

    offset = (page - 1) * limit
    fb = SQLFilterBuilder()
    fb.params.update({"offset": offset, "limit": limit})
    fb.add_in("[Year]", "yr", anios)
    fb.add_in("Mes_Num", "m_num", meses)
    fb.add_in("[Week]", "wk", semanas)
    fb.add_in("Short_Name", "dist", effective_dists, normalize_str=True)
    fb.add_in("Category", "cat", categorias, normalize_str=True)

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
        WHERE {fb.where_clause}
        ORDER BY [Year] DESC, [Week] DESC, Short_Name ASC, Store_ID ASC, Product ASC
        OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY;
    """
    with engine.connect() as conn:
        rows = conn.execute(text(query), fb.params).mappings().all()
        return [dict(r) for r in rows]


def fetch_sellout_preview(
    meses: Optional[List[int]],
    anios: Optional[List[int]],
    distribuidores: Optional[List[str]],
    categorias: Optional[List[str]],
    page: int,
    limit: int,
    allowed_distributors: Optional[List[str]] = None,
) -> List[Dict[str, Any]]:
    effective_dists, is_empty = _apply_distributor_permission(
        distribuidores, allowed_distributors
    )
    if is_empty:
        return []

    offset = (page - 1) * limit
    fb = SQLFilterBuilder()
    fb.params.update({"offset": offset, "limit": limit})
    fb.add_in("[Year]", "yr", anios)
    fb.add_in("[Month]", "mth", meses)
    fb.add_in("Customer", "cust", effective_dists, normalize_str=True)
    fb.add_in("Category", "cat", categorias, normalize_str=True)

    query = f"""
        SELECT 
            LTRIM(RTRIM(Customer)) AS Distribuidor,
            [Year] AS Anio,
            [Month] AS Mes,
            Category AS Categoria,
            ISNULL(Total_Units, 0) AS Unidades
        FROM dbo.vw_SellOut_Summary_Base WITH (NOLOCK)
        WHERE {fb.where_clause}
        ORDER BY [Year] DESC, [Month] DESC, Customer ASC
        OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY;
    """
    with engine.connect() as conn:
        rows = conn.execute(text(query), fb.params).mappings().all()
        return [dict(r) for r in rows]


def fetch_inventory_weekly_preview(
    meses: Optional[List[int]],
    semanas: Optional[List[int]],
    anios: Optional[List[int]],
    distribuidores: Optional[List[str]],
    categorias: Optional[List[str]],
    page: int,
    limit: int,
    allowed_distributors: Optional[List[str]] = None,
) -> List[Dict[str, Any]]:
    effective_dists, is_empty = _apply_distributor_permission(
        distribuidores, allowed_distributors
    )
    if is_empty:
        return []

    offset = (page - 1) * limit
    fb = SQLFilterBuilder()
    fb.params.update({"offset": offset, "limit": limit})
    fb.add_in("Anio", "yr", anios)
    fb.add_in("Mes", "mth", meses)
    fb.add_in("Semana", "wk", semanas)
    fb.add_in("Short_Name", "cust", effective_dists)
    fb.add_in("Category", "cat", categorias)

    query = f"""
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
        WHERE {fb.where_clause}
        ORDER BY Anio DESC, Semana DESC, Short_Name
        OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY;
    """
    with engine.connect() as conn:
        results = conn.execute(text(query), fb.params).mappings().all()
        records = []
        for row in results:
            record = dict(row)
            if record.get("Fecha_Corte"):
                record["Fecha_Corte"] = str(record["Fecha_Corte"])[:10]
            records.append(record)
        return records


def fetch_filter_options(
    allowed_distributors: Optional[List[str]] = None,
) -> Dict[str, Any]:
    with engine.connect() as conn:
        years = [int(r[0]) for r in conn.execute(text("SELECT DISTINCT Anio FROM V_Retail_Dashboard_SellOut WITH (NOLOCK) WHERE Anio IS NOT NULL ORDER BY Anio DESC")).fetchall()]
        dists = [str(r[0]).strip() for r in conn.execute(text("SELECT DISTINCT Short_Name FROM V_Retail_Dashboard_SellOut WITH (NOLOCK) WHERE Short_Name IS NOT NULL AND Short_Name <> '' ORDER BY Short_Name")).fetchall()]
        categories = [str(r[0]).strip() for r in conn.execute(text("SELECT DISTINCT Category FROM V_Retail_Dashboard_SellOut WITH (NOLOCK) WHERE Category IS NOT NULL AND Category <> '' ORDER BY Category")).fetchall()]
        gen_categories = [str(r[0]).strip() for r in conn.execute(text("SELECT DISTINCT Categoria_General FROM V_Retail_Dashboard_SellOut WITH (NOLOCK) WHERE Categoria_General IS NOT NULL AND Categoria_General <> '' ORDER BY Categoria_General")).fetchall()]
        cdcs = [str(r[0]).strip() for r in conn.execute(text("SELECT DISTINCT CDC FROM V_Retail_Dashboard_SellOut WITH (NOLOCK) WHERE CDC IS NOT NULL AND CDC <> '' ORDER BY CDC")).fetchall()]
        weeks = [int(r[0]) for r in conn.execute(text("SELECT DISTINCT Week FROM vw_SellOut_Por_Tienda WITH (NOLOCK) WHERE Week IS NOT NULL ORDER BY Week DESC")).fetchall()]

    # Recorta el dropdown de distribuidores según los permisos del usuario
    if allowed_distributors and "*" not in allowed_distributors:
        allowed_set = {str(d).strip().upper() for d in allowed_distributors}
        dists = [d for d in dists if d.upper() in allowed_set]

    return {
        "years": years,
        "months": [
            {"id": 1, "name": "Enero"}, {"id": 2, "name": "Febrero"}, {"id": 3, "name": "Marzo"},
            {"id": 4, "name": "Abril"}, {"id": 5, "name": "Mayo"}, {"id": 6, "name": "Junio"},
            {"id": 7, "name": "Julio"}, {"id": 8, "name": "Agosto"}, {"id": 9, "name": "Septiembre"},
            {"id": 10, "name": "Octubre"}, {"id": 11, "name": "Noviembre"}, {"id": 12, "name": "Diciembre"},
        ],
        "quarters": [1, 2, 3, 4],
        "weeks": weeks,
        "distributors": dists,
        "categories": categories,
        "generalCategories": gen_categories,
        "cdcs": cdcs,
    }