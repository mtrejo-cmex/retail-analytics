from typing import Any, Dict, Hashable, List, Optional
import numpy as np
import pandas as pd
from sqlalchemy import text
from database import engine
from app.db.query_builder import SQLFilterBuilder, clean_filter_values


def build_matrix_summary(
    meses: Optional[List[int]],
    semanas: Optional[List[int]],
    anios: Optional[List[int]],
    distribuidores: Optional[List[str]],
    categorias: Optional[List[str]],
) -> List[Dict[str, Any]]:
    fb = SQLFilterBuilder()
    fb.add_in("[Year]", "yr", anios)
    fb.add_in("[Month]", "mth", meses)
    fb.add_in("[Week]", "wk", semanas)

    query = f"""
        SELECT 
            Customer,
            [Year],
            [Month],
            [Week],
            Category,
            ISNULL(SUM(Total_Units), 0) AS Total_Units,
            ISNULL(SUM(Total_Stock), 0) AS Total_Stock
        FROM (
            SELECT Customer, [Year], [Month], [Week], Category, Total_Units, 0 AS Total_Stock
            FROM vw_SellOut_Summary_Base WITH (NOLOCK)

            UNION ALL

            SELECT Short_Name AS Customer, Anio AS [Year], Mes AS [Month], Semana AS [Week], Category, 0 AS Total_Units, Total_Stock
            FROM dbo.vw_Dashboard_Inventario_Semanal WITH (NOLOCK)
        ) AS Consolidado
        WHERE {fb.where_clause}
        GROUP BY Customer, [Year], [Month], [Week], Category
    """

    with engine.connect() as connection:
        df = pd.read_sql_query(text(query), connection, params=fb.params)

    if df.empty:
        return []

    df["Category"] = df["Category"].astype(str).str.strip().str.upper()
    df["Customer"] = df["Customer"].astype(str).str.strip().str.upper()

    clean_dist = [str(d).strip().upper() for d in clean_filter_values(distribuidores)]
    if clean_dist:
        df = df[df["Customer"].isin(clean_dist)]

    clean_cat = [str(c).strip().upper() for c in clean_filter_values(categorias)]
    if clean_cat:
        df = df[df["Category"].isin(clean_cat)]

    if df.empty:
        return []

    df["Total_Units"] = pd.to_numeric(df["Total_Units"], errors="coerce").fillna(0)
    df["Total_Stock"] = pd.to_numeric(df["Total_Stock"], errors="coerce").fillna(0)

    has_month_filter = len(clean_filter_values(meses)) > 0
    has_week_filter = len(clean_filter_values(semanas)) > 0

    group_cols = ["Customer", "Year", "Category"]
    pivot_cols = ["Category", "Year"]

    # Soporta granularidad por semana, mes o ambos sin colisión de columnas
    if has_week_filter:
        group_cols.append("Week")
        pivot_cols.append("Week")
    elif has_month_filter:
        group_cols.append("Month")
        pivot_cols.append("Month")

    df_grouped = df.groupby(group_cols, as_index=False).agg({
        "Total_Units": "sum",
        "Total_Stock": "sum",
    })

    pivoted = df_grouped.pivot_table(
        index="Customer",
        columns=pivot_cols,
        values=["Total_Units", "Total_Stock"],
        aggfunc="sum",
        fill_value=0,
    )

    formatted_columns = []
    for metric, *rest in pivoted.columns:
        metric_label = "VENTAS" if metric == "Total_Units" else "INV"
        cat = str(rest[0]).strip()
        yr = str(rest[1]).strip()

        if has_week_filter:
            wk = str(rest[2]).zfill(2)
            formatted_columns.append(f"{cat}_{metric_label}_{yr}_W{wk}")
        elif has_month_filter:
            mth = str(rest[2]).zfill(2)
            formatted_columns.append(f"{cat}_{metric_label}_{yr}_M{mth}")
        else:
            formatted_columns.append(f"{cat}_{metric_label}_{yr}")

    pivoted.columns = formatted_columns
    pivoted = pivoted.reset_index()

    for col in pivoted.columns:
        if col != "Customer":
            pivoted[col] = pd.to_numeric(pivoted[col], errors="coerce").fillna(0)

    # Cálculos dinámicos YoY sobre ventas (unidades)
    unique_categories = df["Category"].unique()
    available_years = sorted(df["Year"].unique())

    def calc_growth(df_ref: pd.DataFrame, col_curr: str, col_prev: str) -> pd.Series:
        prev = df_ref[col_prev].replace(0, np.nan)
        growth = ((df_ref[col_curr] - prev) / prev).fillna(0.0).replace([np.inf, -np.inf], 0.0)
        return growth.round(4)

    growth_cols_info = []
    if len(available_years) >= 2:
        curr_yr = available_years[-1]
        prev_yr = available_years[-2]

        for cat in unique_categories:
            cols_curr_v = [c for c in pivoted.columns if c.startswith(f"{cat}_VENTAS_{curr_yr}")]
            for c_curr in cols_curr_v:
                suffix = c_curr.replace(f"{cat}_VENTAS_{curr_yr}", "")
                c_prev = f"{cat}_VENTAS_{prev_yr}{suffix}"

                if c_prev in pivoted.columns:
                    growth_col_name = f"{cat}_GROWTH_{prev_yr}_vs_{curr_yr}{suffix}"
                    pivoted[growth_col_name] = calc_growth(pivoted, c_curr, c_prev)
                    growth_cols_info.append((growth_col_name, c_curr, c_prev))

    # Fila TOTAL
    total_row: Dict[Hashable, Any] = {"Customer": "TOTAL"}
    growth_col_names = {g[0] for g in growth_cols_info}

    for col in pivoted.columns:
        if col != "Customer" and col not in growth_col_names:
            val = pivoted[col].sum()
            total_row[col] = int(round(val)) if pd.notna(val) else 0

    for g_col, c_curr, c_prev in growth_cols_info:
        val_prev = float(total_row.get(c_prev, 0.0))
        val_curr = float(total_row.get(c_curr, 0.0))
        total_row[g_col] = round((val_curr - val_prev) / val_prev, 4) if val_prev > 0 else 0.0

    pivoted = pivoted.replace([np.inf, -np.inf], 0).fillna(0)
    records = pivoted.to_dict(orient="records")
    records.append(total_row)

    # Sanitización de tipos NumPy a tipos nativos Python
    clean_records: List[Dict[str, Any]] = []
    for row in records:
        clean_row: Dict[str, Any] = {}
        for k, v in row.items():
            if hasattr(v, "item"):
                clean_row[str(k)] = v.item()
            elif pd.isna(v):
                clean_row[str(k)] = 0
            else:
                clean_row[str(k)] = v
        clean_records.append(clean_row)

    return clean_records