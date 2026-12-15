from fastapi import APIRouter
from app.api.routes import dashboards, health, reports

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(dashboards.router)
api_router.include_router(reports.router)