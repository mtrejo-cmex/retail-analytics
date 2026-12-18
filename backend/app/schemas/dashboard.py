from datetime import date
from decimal import Decimal
from typing import Optional
from pydantic import Field
from app.schemas.common import SQLBaseSchema, TrimestreStr


class DashboardBase(SQLBaseSchema):
    anio: int = Field(alias="Anio")
    mes: int = Field(alias="Mes")
    mes_nombre: Optional[str] = Field(default=None, alias="Mes_Nombre")
    short_name: Optional[str] = Field(default="Otros", alias="Short_Name")
    sk_tienda: Optional[int] = Field(default=None, alias="SK_Tienda")

    mdse_code: Optional[str] = Field(default=None, alias="MDSE_Code")
    nom_mercancia: Optional[str] = Field(default="Sin Nombre", alias="Nom_Mercancia")
    category: Optional[str] = Field(default="Sin Categoría", alias="Category")
    product_cdc: Optional[str] = Field(default=None, alias="Product_CDC")
    division: Optional[str] = Field(default="Sin División", alias="Division")
    categoria_general: Optional[str] = Field(default="Sin Categoría", alias="Categoria_General")

    total_ventas: Decimal = Field(default=Decimal("0"), alias="Total_Ventas")
    p_unitario_promedio: Decimal = Field(default=Decimal("0.00"), alias="P_Unitario_Promedio")
    total_monto: Decimal = Field(default=Decimal("0.00"), alias="Total_Monto")


class DashboardInventario(SQLBaseSchema):
    anio: Optional[int] = Field(default=2026, alias="Anio")
    mes: Optional[int] = Field(default=1, alias="Mes")
    mes_nombre: Optional[str] = Field(default=None, alias="Mes_Nombre")
    trimestre: TrimestreStr = Field(default=None, alias="Trimestre")

    short_name: Optional[str] = Field(default="Otros", alias="Short_Name")
    mdse_code: Optional[str] = Field(default=None, alias="MDSE_Code")
    nom_mercancia: Optional[str] = Field(default="Sin Nombre", alias="Nom_Mercancia")
    category: Optional[str] = Field(default="Sin Categoría", alias="Category")
    division: Optional[str] = Field(default="Sin División", alias="Division")
    categoria_general: Optional[str] = Field(default="Sin Categoría", alias="Categoria_General")
    status: Optional[str] = Field(default="ACTIVO", alias="Status")

    stock_actual: Decimal = Field(default=Decimal("0.00"), alias="Stock_Actual")
    stock_mes_anterior: Decimal = Field(default=Decimal("0.00"), alias="Stock_Mes_Anterior")
    variacion_stock: Decimal = Field(default=Decimal("0.00"), alias="Variacion_Stock")
    unidades_vendidas: Decimal = Field(default=Decimal("0.00"), alias="Unidades_Vendidas")


class InventarioSemanalItem(SQLBaseSchema):
    Anio: Optional[int] = None
    Trimestre: Optional[int] = None
    Mes: Optional[int] = None
    Mes_Nombre: Optional[str] = None
    Semana: Optional[int] = None
    Fecha_Corte: Optional[date] = None
    Mercury: Optional[str] = "Sin Código"
    Product: Optional[str] = "Sin Nombre"
    Categoria_General: Optional[str] = ""
    Category: Optional[str] = ""
    Division: Optional[str] = ""
    Short_Name: Optional[str] = ""
    ID_Tienda: Optional[str] = None
    Total_Stock: int = 0

class PhotoshopTendenciaMensual(SQLBaseSchema):
    anio: int = Field(alias="Anio")
    mes: int = Field(alias="Mes")
    mes_nombre: Optional[str] = Field(default="", alias="Mes_Nombre")
    short_name: Optional[str] = Field(default="Otros", alias="Short_Name")
    total_ventas: Decimal = Field(default=Decimal("0"), alias="Total_Ventas")
    total_inventario: Decimal = Field(default=Decimal("0"), alias="Total_Inventario")


class PhotoshopTopProducto(SQLBaseSchema):
    anio: int = Field(alias="Anio")
    short_name: Optional[str] = Field(default="Otros", alias="Short_Name")
    sku: Optional[str] = Field(default="Sin Código", alias="SKU")
    nom_mercancia: Optional[str] = Field(default="Sin Nombre", alias="Nom_Mercancia")
    category: Optional[str] = Field(default="Sin Categoría", alias="Category")
    unidades: Decimal = Field(default=Decimal("0"), alias="Unidades")


class PhotoshopSellOutSummaryItem(SQLBaseSchema):
    customer: str = Field(alias="Customer")
    year: int = Field(alias="Year")
    month: int = Field(alias="Month")
    week: int = Field(alias="Week")
    category: str = Field(alias="Category")
    total_units: Decimal = Field(default=Decimal("0"), alias="Total_Units")
    total_amount: Decimal = Field(default=Decimal("0.00"), alias="Total_Amount")