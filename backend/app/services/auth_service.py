import os
from datetime import datetime, timedelta, timezone
from typing import Optional

import jwt
from ldap3 import ALL, Connection, Server, SUBTREE
from ldap3.core.exceptions import LDAPException

LDAP_SERVER = os.getenv("LDAP_SERVER", "ldap://corp.cmex.canon.com")
LDAP_DOMAIN = os.getenv("LDAP_DOMAIN", "corp.cmex.canon.com")
LDAP_BASE_DN = os.getenv(
    "LDAP_BASE_DN", "ou=Users Mexico,dc=corp,dc=cmex,dc=canon,dc=com"
)
LDAP_PORT = int(os.getenv("LDAP_PORT", "389"))
LDAP_USE_SSL = os.getenv("LDAP_USE_SSL", "false").lower() == "true"
LDAP_ALLOWED_GROUP = os.getenv("LDAP_ALLOWED_GROUP", "").strip()

JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "dev-secret-change-me")
JWT_ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
JWT_EXPIRE_MINUTES = int(os.getenv("JWT_EXPIRE_MINUTES", "480"))


def normalize_username(raw_username: str) -> tuple[str, str]:
    """
    Devuelve (sam_account_name, upn) sin importar si el usuario escribió:
    - jdoe
    - jdoe@corp.cmex.canon.com
    - CORP\\jdoe
    """
    clean = raw_username.strip()
    if "\\" in clean:
        clean = clean.split("\\", 1)[1]
    if "@" in clean:
        sam = clean.split("@", 1)[0]
        upn = clean
    else:
        sam = clean
        upn = f"{clean}@{LDAP_DOMAIN}"
    return sam, upn


def authenticate_ad_user(raw_username: str, password: str) -> Optional[dict]:
    """
    Valida credenciales contra Active Directory usando LDAP bind directo.
    Retorna perfil básico del usuario o None si falla.
    """
    if not raw_username or not password:
        return None

    sam, upn = normalize_username(raw_username)

    try:
        server = Server(
            LDAP_SERVER,
            port=LDAP_PORT,
            use_ssl=LDAP_USE_SSL,
            get_info=ALL,
            connect_timeout=5,
        )
        conn = Connection(
            server,
            user=upn,
            password=password,
            auto_bind=True,
            receive_timeout=5,
        )
    except LDAPException:
        return None

    try:
        search_filter = f"(sAMAccountName={sam})"
        conn.search(
            search_base=LDAP_BASE_DN,
            search_filter=search_filter,
            search_scope=SUBTREE,
            attributes=[
                "displayName",
                "mail",
                "sAMAccountName",
                "department",
                "title",
                "memberOf",
            ],
        )

        if not conn.entries:
            return {
                "username": sam,
                "email": upn,
                "display_name": sam,
                "department": "",
                "title": "",
                "groups": [],
            }

        entry = conn.entries[0]
        groups = (
            [str(g) for g in entry.memberOf.values]
            if "memberOf" in entry and entry.memberOf.values
            else []
        )

        # Validación opcional por grupo de AD
        if LDAP_ALLOWED_GROUP:
            target = LDAP_ALLOWED_GROUP.lower()
            if not any(target in g.lower() for g in groups):
                return None

        return {
            "username": str(entry.sAMAccountName.value or sam),
            "email": str(entry.mail.value or upn) if "mail" in entry else upn,
            "display_name": (
                str(entry.displayName.value)
                if "displayName" in entry and entry.displayName.value
                else sam
            ),
            "department": (
                str(entry.department.value)
                if "department" in entry and entry.department.value
                else ""
            ),
            "title": (
                str(entry.title.value)
                if "title" in entry and entry.title.value
                else ""
            ),
            "groups": groups,
        }
    finally:
        conn.unbind()


def create_access_token(user_data: dict) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=JWT_EXPIRE_MINUTES)
    payload = {
        "sub": user_data["username"],
        "name": user_data.get("display_name", user_data["username"]),
        "email": user_data.get("email", ""),
        "department": user_data.get("department", ""),
        "channels": user_data.get("channels", []),
        "distributors": user_data.get("distributors", []),
        "exp": expire,
    }
    return jwt.encode(payload, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)


def decode_access_token(token: str) -> Optional[dict]:
    try:
        return jwt.decode(token, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
    except jwt.PyJWTError:
        return None