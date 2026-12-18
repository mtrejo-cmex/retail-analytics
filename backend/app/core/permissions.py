# backend/app/core/permissions.py

# Palabras clave permitidas en el atributo "department" de AD (insensible a mayúsculas)
ALLOWED_DEPARTMENTS = ("ventas", "sales", "marketing", "mkt", "comercial")

# Mapa opcional de permisos finos por usuario (sAMAccountName en minúsculas)
# Si un usuario está aquí, se aplican sus canales y distribuidores exactos.
USER_PERMISSIONS = {
    # Ejemplos:
    # "jdoe": {"channels": ["retail", "photoshop"], "distributors": ["*"]},
    # "mgomez": {"channels": ["retail"], "distributors": ["LIVERPOOL", "SEARS"]},
    # "plopez": {"channels": ["photoshop"], "distributors": ["*"]},
    "j02076": {"channels": ["retail", "photoshop"], "distributors": ["*"]},
    "j01914": {"channels": ["retail", "photoshop"], "distributors": ["*"]},
    "j01774": {"channels": ["retail", "photoshop"], "distributors": ["*"]},
    "j01448": {"channels": ["photoshop"], "distributors": ["*"]},
}

# Regla por defecto para usuarios de Ventas/Marketing que no estén en USER_PERMISSIONS
DEFAULT_POLICY = {
    "channels": ["retail", "photoshop"],
    "distributors": ["*"],
}


def is_department_allowed(department: str, groups: list[str] | None = None) -> bool:
    dept_lower = (department or "").strip().lower()
    if any(keyword in dept_lower for keyword in ALLOWED_DEPARTMENTS):
        return True
    # Respaldo: también permite si pertenece a un grupo de AD con esas palabras clave
    for g in groups or []:
        g_lower = g.lower()
        if any(keyword in g_lower for keyword in ALLOWED_DEPARTMENTS):
            return True
    return False


def resolve_user_permissions(username: str, department: str, groups: list[str] | None = None) -> dict | None:
    """
    Retorna {"channels": [...], "distributors": [...]} o None si no tiene permiso.
    """
    sam = (username or "").strip().lower()

    # 1. Excepción explícita por usuario
    if sam in USER_PERMISSIONS:
        return USER_PERMISSIONS[sam]

    # 2. Validación de equipo (Ventas / Marketing)
    if not is_department_allowed(department, groups):
        return None

    return DEFAULT_POLICY