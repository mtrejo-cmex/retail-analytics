from app.schemas.common import PaginatedResponse
from app.schemas.dashboard import DashboardBase, DashboardInventario, InventarioSemanalItem
from app.schemas.sell_operations import (
    PhotoshopSellOutSummaryItem,
    PhotoshopSellOutSummaryResponse,
    PhotoshopTendenciaItem,
    PhotoshopTendenciaResponse,
    PhotoshopTopProductoItem,
    PhotoshopTopProductoResponse,
    SellInItem,
    SellInResponse,
    SellOutItem,
    SellOutPorTiendaBase,
    SellOutPorTiendaResponse,
)

__all__ = [
    "PaginatedResponse",
    "DashboardBase",
    "DashboardInventario",
    "InventarioSemanalItem",
    "SellOutItem",
    "SellOutPorTiendaBase",
    "SellOutPorTiendaResponse",
    "SellInItem",
    "SellInResponse",
    "PhotoshopTendenciaItem",
    "PhotoshopTendenciaResponse",
    "PhotoshopTopProductoItem",
    "PhotoshopTopProductoResponse",
    "PhotoshopSellOutSummaryItem",
    "PhotoshopSellOutSummaryResponse",
]