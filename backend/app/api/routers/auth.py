import os
from typing import Optional

from fastapi import APIRouter, Cookie, Depends, HTTPException, Response, status
from pydantic import BaseModel
from app.core.permissions import resolve_user_permissions

from app.services.auth_service import (
    JWT_EXPIRE_MINUTES,
    authenticate_ad_user,
    create_access_token,
    decode_access_token,
)

router = APIRouter(prefix="/auth", tags=["Auth"])

COOKIE_NAME = "omnistock_session"
COOKIE_SECURE = os.getenv("COOKIE_SECURE", "false").lower() == "true"


class LoginRequest(BaseModel):
    username: str
    password: str


def get_current_user(
    omnistock_session: Optional[str] = Cookie(default=None),
) -> dict:
    if not omnistock_session:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Sesión no iniciada.",
        )
    payload = decode_access_token(omnistock_session)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Sesión inválida o expirada.",
        )
    return payload


@router.post("/login")
def login(credentials: LoginRequest, response: Response):
    user = authenticate_ad_user(credentials.username, credentials.password)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Usuario o contraseña de Active Directory incorrectos.",
        )

    perms = resolve_user_permissions(
        user["username"], user.get("department", ""), user.get("groups", [])
    )
    if not perms:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acceso denegado. Solo los equipos de Ventas y Marketing tienen acceso.",
        )

    user["channels"] = perms["channels"]
    user["distributors"] = perms["distributors"]

    token = create_access_token(user)
    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        httponly=True,
        samesite="lax",
        secure=COOKIE_SECURE,
        max_age=JWT_EXPIRE_MINUTES * 60,
        path="/",
    )
    return {"user": user}


@router.post("/logout")
def logout(response: Response):
    response.delete_cookie(key=COOKIE_NAME, path="/")
    return {"status": "ok"}


@router.get("/me")
def me(current_user: dict = Depends(get_current_user)):
    return {
        "user": {
            "username": current_user.get("sub"),
            "display_name": current_user.get("name"),
            "email": current_user.get("email"),
            "department": current_user.get("department"),
            "channels": current_user.get("channels", []),
            "distributors": current_user.get("distributors", []),
        }
    }