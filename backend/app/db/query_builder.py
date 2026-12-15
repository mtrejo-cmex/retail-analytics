from typing import Any, Callable, Dict, List, Optional, Tuple
from sqlalchemy import text
from sqlalchemy.engine import Connection


def clean_filter_values(values: Optional[List[Any]]) -> List[Any]:
    """Filtra valores nulos, vacíos o basura proveniente del frontend ('Todos', '[object Object]')."""
    if not values:
        return []
    return [
        v for v in values
        if v is not None
        and str(v).strip() != ""
        and "todos" not in str(v).lower()
        and "todas" not in str(v).lower()
        and str(v) != "[object Object]"
    ]


class SQLFilterBuilder:
    """Construye cláusulas WHERE parametrizadas seguras para SQL Server."""

    def __init__(self, base_conditions: Optional[List[str]] = None):
        self.conditions: List[str] = list(base_conditions) if base_conditions else ["1 = 1"]
        self.params: Dict[str, Any] = {}

    def add_in(
        self,
        column_expr: str,
        param_prefix: str,
        values: Optional[List[Any]],
        normalize_str: bool = False,
        extra_column_expr: Optional[str] = None,
        extra_conditions: Optional[List[str]] = None,
    ) -> "SQLFilterBuilder":
        cleaned = clean_filter_values(values)
        if not cleaned:
            return self

        placeholders = []
        for idx, val in enumerate(cleaned):
            p_name = f"{param_prefix}_{idx}"
            placeholders.append(f":{p_name}")
            self.params[p_name] = str(val).strip().upper() if normalize_str else val

        in_clause = f"IN ({', '.join(placeholders)})"
        col = f"UPPER(LTRIM(RTRIM({column_expr})))" if normalize_str else column_expr
        self.conditions.append(f"{col} {in_clause}")

        if extra_column_expr and extra_conditions is not None:
            extra_col = f"UPPER(LTRIM(RTRIM({extra_column_expr})))" if normalize_str else extra_column_expr
            extra_conditions.append(f"{extra_col} {in_clause}")

        return self

    def add_raw(self, condition: str, **kwargs: Any) -> "SQLFilterBuilder":
        self.conditions.append(condition)
        self.params.update(kwargs)
        return self

    @property
    def where_clause(self) -> str:
        return " AND ".join(self.conditions)


def fetch_paginated_or_all(
    conn: Connection,
    base_select: str,
    from_clause: str,
    order_by: str,
    page: Optional[int] = None,
    page_size: Optional[int] = None,
    params: Optional[Dict[str, Any]] = None,
    row_mapper: Optional[Callable[[Dict[str, Any]], Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """
    Ejecuta una consulta SQL con paginación opcional en SQL Server
    evitando duplicar queries entre modo completo (React) y paginado (Swagger).
    """
    query_params = dict(params) if params else {}
    count_sql = f"SELECT COUNT(1) {from_clause};"
    total_records = conn.execute(text(count_sql), query_params).scalar() or 0

    if total_records == 0:
        return {
            "total": 0,
            "page": page or 1,
            "page_size": page_size or 0,
            "total_pages": 0,
            "data": [],
        }

    if page is None or page_size is None:
        full_sql = f"{base_select} {from_clause} ORDER BY {order_by};"
        rows = conn.execute(text(full_sql), query_params).mappings().all()
        data = [row_mapper(dict(r)) if row_mapper else dict(r) for r in rows]
        return {
            "total": total_records,
            "page": 1,
            "page_size": total_records,
            "total_pages": 1,
            "data": data,
        }

    total_pages = (total_records + page_size - 1) // page_size if page_size > 0 else 1
    offset = (page - 1) * page_size
    query_params.update({"offset": offset, "limit": page_size})

    paged_sql = (
        f"{base_select} {from_clause} "
        f"ORDER BY {order_by} "
        f"OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY;"
    )
    rows = conn.execute(text(paged_sql), query_params).mappings().all()
    data = [row_mapper(dict(r)) if row_mapper else dict(r) for r in rows]

    return {
        "total": total_records,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
        "data": data,
    }