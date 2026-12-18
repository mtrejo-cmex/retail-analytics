from typing import Any, Dict, List, Optional
from sqlalchemy import text
from database import engine
from app.db.query_builder import SQLFilterBuilder, fetch_paginated_or_all
from app.schemas import SellOutItem, DashboardInventario

STORE_DISTRIBUTORS_FILTER = (
    "(Short_Name LIKE '%AURRERA%' OR Short_Name LIKE '%WM%' OR Short_Name LIKE '%WALMART%' "
    "OR Short_Name LIKE '%DEPOT%' OR Short_Name LIKE '%LUMEN%' OR Short_Name LIKE '%COPPEL%' "
    "OR Short_Name LIKE '%LIVERPOOL%' OR Short_Name LIKE '%PALACIO%')"
)

HW_CATEGORIES = {"INKJET HW", "PHOTO/VIDEO HW", "SCANNER HW", "LFP HW", "LASER HW"}
SUPPLY_CATEGORIES = {"INKJET SUPPLY", "PHOTO PRINTER SUPPLY", "LFP SUPPLY", "LASER SUPPLY"}


def fetch_dashboard_base(page: Optional[int], page_size: Optional[int]) -> Dict[str, Any]:
    select_sql = """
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
    """
    with engine.connect() as conn:
        return fetch_paginated_or_all(
            conn=conn,
            base_select=select_sql,
            from_clause="FROM dbo.V_Retail_Dashboard_Base WITH (NOLOCK)",
            order_by="Anio DESC, Mes DESC",
            page=page,
            page_size=page_size,
        )


def fetch_dashboard_inventario(page: Optional[int], page_size: Optional[int]) -> Dict[str, Any]:
    select_sql = """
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
    """
    with engine.connect() as conn:
        return fetch_paginated_or_all(
            conn=conn,
            base_select=select_sql,
            from_clause="FROM dbo.V_Retail_Dashboard_Inventario WITH (NOLOCK)",
            order_by="Anio DESC, Mes DESC",
            page=page,
            page_size=page_size,
        )


def fetch_dashboard_sellout(page: Optional[int], page_size: Optional[int]) -> Dict[str, Any]:
    select_sql = """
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
    """
    with engine.connect() as conn:
        return fetch_paginated_or_all(
            conn=conn,
            base_select=select_sql,
            from_clause="FROM dbo.V_Retail_Dashboard_SellOut WITH (NOLOCK)",
            order_by="Anio DESC, Mes DESC",
            page=page,
            page_size=page_size,
            row_mapper=lambda row: SellOutItem.model_validate(row).model_dump(by_alias=True),
        )


def fetch_dashboard_sellin(page: Optional[int], page_size: Optional[int]) -> Dict[str, Any]:
    select_sql = """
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
    """
    with engine.connect() as conn:
        return fetch_paginated_or_all(
            conn=conn,
            base_select=select_sql,
            from_clause="FROM dbo.vw_Dashboard_SellIn WITH (NOLOCK)",
            order_by="Anio DESC, Mes DESC",
            page=page,
            page_size=page_size,
        )


def fetch_dashboard_weekly_sellout(
    year: Optional[int],
    short_name: Optional[str],
    category: Optional[str],
    mercury: Optional[str],
) -> Dict[str, Any]:
    fb = SQLFilterBuilder()
    if year is not None:
        fb.add_raw("[Year] = :year", year=year)
    if short_name:
        fb.add_raw("Short_Name = :short_name", short_name=short_name.strip().upper())
    if category:
        fb.add_raw("Category = :category", category=category.strip().upper())
    if mercury:
        fb.add_raw("Mercury = :mercury", mercury=mercury.strip().upper())

    where_clause = fb.where_clause

    with engine.connect() as conn:
        kpi_sql = f"""
            SELECT 
                ISNULL(SUM(QTY), 0) AS totalQty,
                COUNT(DISTINCT NULLIF(LTRIM(RTRIM(Mercury)), '')) AS activeProducts
            FROM dbo.vw_SellOut_Weekly_Resumen WITH (NOLOCK)
            WHERE {where_clause};
        """
        kpi_row = conn.execute(text(kpi_sql), fb.params).mappings().first() or {}
        total_qty = kpi_row.get("totalQty", 0)
        active_products = kpi_row.get("activeProducts", 0)

        mix_sql = f"""
            SELECT 
                ISNULL(SUM(CASE WHEN Categoria_General IN ('IJP', 'IJP HW', 'HW', 'LFP', 'LASER', 'LFP HW') THEN QTY ELSE 0 END), 0) AS hw_qty,
                ISNULL(SUM(QTY), 0) AS total_qty_mix
            FROM dbo.vw_SellOut_Weekly_Resumen WITH (NOLOCK)
            WHERE {where_clause};
        """
        mix_row = conn.execute(text(mix_sql), fb.params).mappings().first() or {}
        tot_mix = mix_row.get("total_qty_mix", 0)
        hw_qty = mix_row.get("hw_qty", 0)

        if tot_mix > 0:
            hw_share = round((hw_qty / tot_mix) * 100, 1)
            cons_share = round(100.0 - hw_share, 1)
        else:
            hw_share, cons_share = 0.0, 0.0

        data_sql = f"""
            SELECT 
                ID_Distribuidor, [Year], [Quarter], Mes_Num, [Month], [Week],
                Short_Name, Mercury, Product, Category, Categoria_General,
                ISNULL(CDC, 'Sin CDC') AS CDC, QTY
            FROM dbo.vw_SellOut_Weekly_Resumen WITH (NOLOCK)
            WHERE {where_clause}
            ORDER BY [Year] DESC, [Week] DESC;
        """
        records = [dict(r) for r in conn.execute(text(data_sql), fb.params).mappings().all()]

    return {
        "total": len(records),
        "kpis": {
            "totalQty": total_qty,
            "activeProducts": active_products,
            "yoyGrowth": 0.0,
            "hwShare": hw_share,
            "consShare": cons_share,
        },
        "data": records,
    }


def fetch_dashboard_sellout_store(
    years: Optional[List[int]],
    months: Optional[List[int]],
    weeks: Optional[List[int]],
    dists: Optional[List[str]],
    store: Optional[str],
    page: Optional[int],
    page_size: int,
    year: Optional[int],
    mes_num: Optional[int],
    short_name: Optional[str],
    category: Optional[str],
    search: Optional[str],
) -> Dict[str, Any]:
    # MODO 1: Tabla paginada
    if page is not None:
        offset = (page - 1) * page_size
        fb = SQLFilterBuilder()
        fb.params.update({"offset": offset, "limit": page_size})

        if year is not None:
            fb.add_raw("[Year] = :year", year=year)
        if mes_num is not None:
            fb.add_raw("Mes_Num = :mes_num", mes_num=mes_num)
        if short_name:
            fb.add_raw("Short_Name = :short_name", short_name=short_name.strip().upper())
        if category:
            fb.add_raw("Category = :category", category=category.strip().upper())
        if search:
            fb.add_raw(
                "(Store LIKE :search OR Mercury LIKE :search OR Product LIKE :search)",
                search=f"%{search.strip()}%",
            )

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
            WHERE {fb.where_clause}
            ORDER BY [Year] DESC, Mes_Num DESC, Store_ID ASC
            OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY;
        """
        with engine.connect() as conn:
            results = conn.execute(text(data_sql), fb.params).mappings().all()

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
            "data": data,
        }

    # MODO 2: Dashboard Analítico Agregado
    if dists and "__NONE__" in dists:
        return {
            "options": {"anios": [], "semanas": [], "distribuidores": []},
            "kpis": {"totalQty": 0, "totalMonto": 0, "activeStores": 0, "avgSalesPerStore": "0"},
            "stores": [],
            "products": [],
            "categories": [],
        }

    fb = SQLFilterBuilder(["QTY > 0", STORE_DISTRIBUTORS_FILTER])
    fb.add_in("[Year]", "yr", years)
    fb.add_in("Mes_Num", "mo", months)
    fb.add_in("[Week]", "wk", weeks)
    fb.add_in("Short_Name", "ds", dists)

    base_where = fb.where_clause
    detail_where = base_where
    if store:
        detail_where += " AND Store = :selected_store"
        fb.params["selected_store"] = store

    with engine.connect() as conn:
        opts_sql = f"""
            SELECT DISTINCT [Year], [Week], Short_Name
            FROM dbo.vw_SellOut_Por_Tienda WITH (NOLOCK)
            WHERE {STORE_DISTRIBUTORS_FILTER};
        """
        opts_rows = conn.execute(text(opts_sql)).mappings().all()

        stores_sql = f"""
            SELECT Store AS name, SUM(QTY) AS value
            FROM dbo.vw_SellOut_Por_Tienda WITH (NOLOCK)
            WHERE {base_where}
            GROUP BY Store
            ORDER BY value DESC;
        """
        stores = [dict(r) for r in conn.execute(text(stores_sql), fb.params).mappings().all()]

        kpi_sql = f"""
            SELECT 
                ISNULL(SUM(QTY), 0) AS totalQty,
                COUNT(DISTINCT NULLIF(LTRIM(RTRIM(Mercury)), '')) AS activeProducts,
                COUNT(DISTINCT Store) AS activeStores
            FROM dbo.vw_SellOut_Por_Tienda WITH (NOLOCK)
            WHERE {detail_where};
        """
        kpi_row = conn.execute(text(kpi_sql), fb.params).mappings().first() or {}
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
        products = [dict(r) for r in conn.execute(text(products_sql), fb.params).mappings().all()]

        categories_sql = f"""
            SELECT 
                ISNULL(Category, 'Sin Categoría') AS category,
                SUM(QTY) AS value
            FROM dbo.vw_SellOut_Por_Tienda WITH (NOLOCK)
            WHERE {detail_where}
            GROUP BY ISNULL(Category, 'Sin Categoría')
            ORDER BY value DESC;
        """
        categories = [dict(r) for r in conn.execute(text(categories_sql), fb.params).mappings().all()]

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


def fetch_dashboard_inventario_semanal(
    dists: Optional[List[str]],
    anios: Optional[List[int]],
    quarters: Optional[List[str]],
    meses: Optional[List[int]],
    weeks: Optional[List[int]],
    products: Optional[List[str]],
    page: Optional[int],
    page_size: int,
) -> Dict[str, Any]:
    # MODO 1: Paginado crudo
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

    # MODO 2: Dashboard Analítico Agregado
    empty_response: Dict[str, Any] = {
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

    fb = SQLFilterBuilder(["Semana > 1"])
    sales_conditions = ["dt.Semana_Anio_ISO > 1"]

    fb.add_in("Short_Name", "ds", dists, extra_column_expr="ISNULL(dd.Short_Name, CAST(fvs.ID_Distribuidor AS VARCHAR(20)))", extra_conditions=sales_conditions)
    fb.add_in("Anio", "yr", anios, extra_column_expr="dt.Anio", extra_conditions=sales_conditions)
    fb.add_in("Mes", "mo", meses, extra_column_expr="dt.Mes", extra_conditions=sales_conditions)
    fb.add_in("Semana", "wk", weeks, extra_column_expr="dt.Semana_Anio_ISO", extra_conditions=sales_conditions)
    fb.add_in("Mercury", "pr", products, extra_column_expr="fvs.MDSE_CODE", extra_conditions=sales_conditions)

    if quarters:
        q_nums = [int(ch) for q in quarters for ch in ("1", "2", "3", "4") if ch in str(q)]
        if q_nums:
            fb.add_in("Trimestre", "qt", list(set(q_nums)), extra_column_expr="dt.Trimestre", extra_conditions=sales_conditions)

    inv_where = fb.where_clause
    sales_where = " AND ".join(sales_conditions)

    with engine.connect() as conn:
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

        weekly_sql = f"""
            SELECT Semana, Anio, SUM(Total_Stock) AS Stock
            FROM dbo.vw_Dashboard_Inventario_Semanal WITH (NOLOCK)
            WHERE {inv_where}
            GROUP BY Semana, Anio
            ORDER BY Semana ASC;
        """
        weekly_rows = conn.execute(text(weekly_sql), fb.params).mappings().all()

        if not weekly_rows:
            empty_response["options"] = options_payload
            return empty_response

        map_semana: Dict[int, Dict[str, Any]] = {}
        total_weekly_stock_sum = 0
        for r in weekly_rows:
            sem = int(r["Semana"])
            anio_str = str(r["Anio"])
            stk = int(r["Stock"] or 0)
            total_weekly_stock_sum += stk
            if sem not in map_semana:
                init_obj: Dict[str, Any] = {"semana": str(sem), "semanaNum": sem}
                for a in anios_list:
                    init_obj[f"Inv_{a}"] = 0
                map_semana[sem] = init_obj
            map_semana[sem][f"Inv_{anio_str}"] = map_semana[sem].get(f"Inv_{anio_str}", 0) + stk

        weekly_chart = sorted(map_semana.values(), key=lambda x: x["semanaNum"])
        num_semanas = len(weekly_chart) or 1
        avg_weekly_stock = round(total_weekly_stock_sum / num_semanas)

        max_date_sql = f"""
            SELECT MAX(Fecha_Corte) AS max_fecha
            FROM dbo.vw_Dashboard_Inventario_Semanal WITH (NOLOCK)
            WHERE {inv_where};
        """
        max_fecha = conn.execute(text(max_date_sql), fb.params).scalar()

        if not max_fecha:
            empty_response["options"] = options_payload
            empty_response["weeklyChart"] = weekly_chart
            return empty_response

        latest_params = {**fb.params, "max_fecha": max_fecha}
        latest_where = f"{inv_where} AND Fecha_Corte = :max_fecha"

        cat_sql = f"""
            SELECT Category AS name, SUM(Total_Stock) AS value
            FROM dbo.vw_Dashboard_Inventario_Semanal WITH (NOLOCK)
            WHERE {latest_where}
            GROUP BY Category
            ORDER BY value DESC;
        """
        category_chart = [dict(r) for r in conn.execute(text(cat_sql), latest_params).mappings().all()]

        gen_cat_sql = f"""
            SELECT UPPER(LTRIM(RTRIM(Categoria_General))) AS cat_gen, SUM(Total_Stock) AS value
            FROM dbo.vw_Dashboard_Inventario_Semanal WITH (NOLOCK)
            WHERE {latest_where}
            GROUP BY UPPER(LTRIM(RTRIM(Categoria_General)))
            ORDER BY value DESC;
        """
        gen_rows = conn.execute(text(gen_cat_sql), latest_params).mappings().all()

        hw_pie = [{"name": r["cat_gen"], "value": int(r["value"] or 0)} for r in gen_rows if r["cat_gen"] in HW_CATEGORIES]
        supply_pie = [{"name": r["cat_gen"], "value": int(r["value"] or 0)} for r in gen_rows if r["cat_gen"] in SUPPLY_CATEGORIES]

        prod_sql = f"""
            SELECT Mercury AS code, Product AS name, SUM(Total_Stock) AS stock
            FROM dbo.vw_Dashboard_Inventario_Semanal WITH (NOLOCK)
            WHERE {latest_where}
            GROUP BY Mercury, Product
            ORDER BY stock DESC;
        """
        products_table = [dict(r) for r in conn.execute(text(prod_sql), latest_params).mappings().all()]
        total_latest_stock = sum(int(p["stock"] or 0) for p in products_table)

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

        sales_sql = f"""
            SELECT ISNULL(SUM(fvs.Cantidad), 0) AS total_qty
            FROM dbo.Fact_Ventas_Semanal fvs WITH (NOLOCK)
            INNER JOIN dbo.Dim_Tiempo dt WITH (NOLOCK) ON fvs.Fecha_Facturacion = dt.ID_Fecha
            LEFT JOIN dbo.Dim_Distribuidor dd WITH (NOLOCK) ON fvs.ID_Distribuidor = dd.ID_Distribuidor
            WHERE {sales_where};
        """
        total_sales_qty = float(conn.execute(text(sales_sql), fb.params).scalar() or 0)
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


def fetch_photoshop_dashboard_base(page: Optional[int], page_size: Optional[int]) -> Dict[str, Any]:
    select_sql = """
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
    """
    with engine.connect() as conn:
        return fetch_paginated_or_all(
            conn=conn,
            base_select=select_sql,
            from_clause="FROM dbo.V_Photoshop_Dashboard_Base WITH (NOLOCK)",
            order_by="Anio DESC, Mes DESC",
            page=page,
            page_size=page_size,
        )


def fetch_photoshop_dashboard_sellout(page: Optional[int], page_size: Optional[int]) -> Dict[str, Any]:
    select_sql = """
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
    """
    with engine.connect() as conn:
        return fetch_paginated_or_all(
            conn=conn,
            base_select=select_sql,
            from_clause="FROM dbo.V_Photoshop_Dashboard_SellOut WITH (NOLOCK)",
            order_by="Anio DESC, Mes DESC",
            page=page,
            page_size=page_size,
            row_mapper=lambda row: SellOutItem.model_validate(row).model_dump(by_alias=True),
        )


def fetch_photoshop_tendencia_mensual(page: Optional[int], page_size: Optional[int]) -> Dict[str, Any]:
    select_sql = """
        SELECT 
            Anio, Mes,
            ISNULL(Mes_Nombre, '') AS Mes_Nombre,
            ISNULL(Short_Name, 'Otros') AS Short_Name,
            ISNULL(Total_Ventas, 0) AS Total_Ventas,
            ISNULL(Total_Inventario, 0) AS Total_Inventario
    """
    with engine.connect() as conn:
        return fetch_paginated_or_all(
            conn=conn,
            base_select=select_sql,
            from_clause="FROM dbo.V_Photoshop_Tendencia_Mensual WITH (NOLOCK)",
            order_by="Anio DESC, Mes DESC",
            page=page,
            page_size=page_size,
        )


def fetch_photoshop_top_productos(page: Optional[int], page_size: Optional[int]) -> Dict[str, Any]:
    select_sql = """
        SELECT 
            Anio,
            ISNULL(Short_Name, 'Otros') AS Short_Name,
            ISNULL(SKU, 'Sin Código') AS SKU,
            ISNULL(Nom_Mercancia, 'Sin Nombre') AS Nom_Mercancia,
            ISNULL(Category, 'Sin Categoría') AS Category,
            ISNULL(Unidades, 0) AS Unidades
    """
    with engine.connect() as conn:
        return fetch_paginated_or_all(
            conn=conn,
            base_select=select_sql,
            from_clause="FROM dbo.V_Photoshop_Top_Productos WITH (NOLOCK)",
            order_by="Anio DESC, Unidades DESC",
            page=page,
            page_size=page_size,
        )


def fetch_photoshop_sellout_summary(page: Optional[int], page_size: Optional[int]) -> Dict[str, Any]:
    select_sql = """
        SELECT 
            Customer,
            [Year],
            [Month],
            [Week],
            Category,
            ISNULL(Total_Units, 0) AS Total_Units,
            ISNULL(Total_Amount, 0.0) AS Total_Amount
    """
    with engine.connect() as conn:
        return fetch_paginated_or_all(
            conn=conn,
            base_select=select_sql,
            from_clause="FROM dbo.vw_Photoshop_SellOut_Summary_Base WITH (NOLOCK)",
            order_by="[Year] DESC, [Month] DESC, [Week] DESC",
            page=page,
            page_size=page_size,
        )

def fetch_photoshop_dashboard_inventario(page: Optional[int], page_size: Optional[int]) -> Dict[str, Any]:
    select_sql = """
        SELECT 
            Anio, Mes,
            ISNULL(Mes_Nombre, '') AS Mes_Nombre,
            Trimestre,
            ISNULL(Short_Name, 'Otros') AS Short_Name,
            MDSE_Code,
            ISNULL(Nom_Mercancia, 'Sin Nombre') AS Nom_Mercancia,
            ISNULL(CDC, 'Sin CDC') AS CDC,
            ISNULL(Category, 'Sin Categoría') AS Category,
            ISNULL(Division, 'Sin División') AS Division,
            ISNULL(Categoria_General, 'Sin Categoría') AS Categoria_General,
            ISNULL(Status, 'ACTIVO') AS Status,
            ISNULL(Stock_Actual, 0) AS Stock_Actual,
            ISNULL(Stock_Mes_Anterior, 0) AS Stock_Mes_Anterior,
            ISNULL(Variacion_Stock, 0) AS Variacion_Stock
    """
    with engine.connect() as conn:
        return fetch_paginated_or_all(
            conn=conn,
            base_select=select_sql,
            from_clause="FROM dbo.V_Photoshop_Dashboard_Inventario WITH (NOLOCK)",
            order_by="Anio DESC, Mes DESC, Stock_Actual DESC",
            page=page,
            page_size=page_size,
            row_mapper=lambda row: DashboardInventario.model_validate(row).model_dump(by_alias=True),
        )