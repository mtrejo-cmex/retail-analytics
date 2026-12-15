from datetime import date
from decimal import Decimal
from typing import Optional
from pydantic import Field
from app.schemas.common import (
    PaginatedResponse,
    SQLBaseSchema,
    TrimestreDefaultQ1,
    TrimestreStr,
)


class SellOutItem(SQLBaseSchema):
    anio: int = Field(alias="Anio")
    mes: int = Field(alias="Mes")
    mes_nombre: Optional[str] = Field(default="", alias="Mes_Nombre")
    trimestre: TrimestreDefaultQ1 = Field(default="Q1", alias="Trimestre")
    short_name: Optional[str] = Field(default="Otros", alias="Short_Name")
    mercury: Optional[str] = Field(default="Sin Código", alias="Mercury")
    product: Optional[str] = Field(default="Sin Nombre", alias="Product")
    cdc: Optional[str] = Field(default="Sin CDC", alias="CDC")
    categoria_general: Optional[str] = Field(default="Sin Categoría", alias="Categoria_General")
    category: Optional[str] = Field(default="Sin Categoría", alias="Category")

    total_ventas: Decimal = Field(default=Decimal("0"), alias="Total_Ventas")
    total_monto: Decimal = Field(default=Decimal("0.00"), alias="Total_Monto")
    total_stock: Decimal = Field(default=Decimal("0.00"), alias="Total_Stock")


class SellOutPorTiendaBase(SQLBaseSchema):
    Year: int
    Mes_Num: int
    Month: str
    Week: int
    Fecha_Facturacion: date
    Short_Name: str
    Distribuidor: str
    Store_ID: str
    Store: str
    Mercury: str
    Product: str
    Category: Optional[str] = "Sin Categoría"
    Categoria_General: Optional[str] = "Sin Categoría"
    CDC: Optional[str] = "Sin CDC"
    QTY: int
    Total_Monto: float


class SellInItem(SQLBaseSchema):
    anio: int = Field(alias="Anio")
    mes: int = Field(alias="Mes")
    mes_nombre: Optional[str] = Field(default="", alias="Mes_Nombre")
    trimestre: TrimestreStr = Field(default=None, alias="Trimestre")
    short_name: Optional[str] = Field(default="Otros", alias="Short_Name")
    mercury: Optional[str] = Field(default="Sin Código", alias="Mercury")
    cdc: Optional[str] = Field(default="Sin CDC", alias="CDC")
    categoria_general: Optional[str] = Field(default="Sin Categoría", alias="Categoria_General")
    category: Optional[str] = Field(default="Sin Categoría", alias="Category")

    sell_in_units: Decimal = Field(default=Decimal("0"), alias="Sell_In_Units")
    sell_in_amount: Decimal = Field(default=Decimal("0.00"), alias="Sell_In_Amount")


# Alias tipados para mantener compatibilidad con los endpoints
SellInResponse = PaginatedResponse[SellInItem]
SellOutPorTiendaResponse = PaginatedResponse[SellOutPorTiendaBase]