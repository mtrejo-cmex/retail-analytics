from datetime import date
from decimal import Decimal
from typing import List, Optional, Union
from pydantic import BaseModel, ConfigDict, Field, field_validator


# ----------------------------------------------------
# 1. Base / Ventas (DashboardBase)
# ----------------------------------------------------
class DashboardBase(BaseModel):
  # Dimensiones Temporales y Distribuidor
  anio: int = Field(alias="Anio")
  mes: int = Field(alias="Mes")
  mes_nombre: Optional[str] = Field(default=None, alias="Mes_Nombre")
  short_name: Optional[str] = Field(default="Otros", alias="Short_Name")
  sk_tienda: Optional[int] = Field(default=None, alias="SK_Tienda")

  # Detalle de Producto y Categorización
  mdse_code: Optional[str] = Field(default=None, alias="MDSE_Code")
  nom_mercancia: Optional[str] = Field(
      default="Sin Nombre", alias="Nom_Mercancia"
  )
  category: Optional[str] = Field(default="Sin Categoría", alias="Category")
  product_cdc: Optional[str] = Field(default=None, alias="Product_CDC")
  division: Optional[str] = Field(default="Sin División", alias="Division")
  categoria_general: Optional[str] = Field(
      default="Sin Categoría", alias="Categoria_General"
  )

  # Métricas Agregadas
  total_ventas: Decimal = Field(default=Decimal("0"), alias="Total_Ventas")
  p_unitario_promedio: Decimal = Field(
      default=Decimal("0.00"), alias="P_Unitario_Promedio"
  )
  total_monto: Decimal = Field(default=Decimal("0.00"), alias="Total_Monto")

  # Configuración de Pydantic v2
  model_config = ConfigDict(from_attributes=True, populate_by_name=True)


# ----------------------------------------------------
# 2. Inventario (DashboardInventario)
# ----------------------------------------------------
class DashboardInventario(BaseModel):
  anio: Optional[int] = Field(default=2026, alias="Anio")
  mes: Optional[int] = Field(default=1, alias="Mes")
  mes_nombre: Optional[str] = Field(default=None, alias="Mes_Nombre")

  # Permitimos que reciba int o str desde SQL Server
  trimestre: Optional[Union[str, int]] = Field(default=None, alias="Trimestre")

  short_name: Optional[str] = Field(default="Otros", alias="Short_Name")
  mdse_code: Optional[str] = Field(default=None, alias="MDSE_Code")
  nom_mercancia: Optional[str] = Field(
      default="Sin Nombre", alias="Nom_Mercancia"
  )
  category: Optional[str] = Field(default="Sin Categoría", alias="Category")
  division: Optional[str] = Field(default="Sin División", alias="Division")
  categoria_general: Optional[str] = Field(
      default="Sin Categoría", alias="Categoria_General"
  )
  status: Optional[str] = Field(default="ACTIVO", alias="Status")

  stock_actual: Decimal = Field(default=Decimal("0.00"), alias="Stock_Actual")
  stock_mes_anterior: Decimal = Field(
      default=Decimal("0.00"), alias="Stock_Mes_Anterior"
  )
  variacion_stock: Decimal = Field(
      default=Decimal("0.00"), alias="Variacion_Stock"
  )
  unidades_vendidas: Decimal = Field(
      default=Decimal("0.00"), alias="Unidades_Vendidas"
  )

  # Convierte automáticamente enteros (1, 2, 3, 4) a formato texto ("Q1", "Q2", etc.)
  @field_validator("trimestre", mode="before")
  @classmethod
  def format_trimestre(cls, v):
    if v is None:
      return None
    if isinstance(v, int):
      return f"Q{v}"
    if isinstance(v, str) and v.isdigit():
      return f"Q{v}"
    return str(v)

  model_config = ConfigDict(from_attributes=True, populate_by_name=True)


# ----------------------------------------------------
# 3. Sell Out Analytics
# ----------------------------------------------------
class SellOutItem(BaseModel):
    anio: int = Field(alias="Anio")
    mes: int = Field(alias="Mes")
    mes_nombre: Optional[str] = Field(default="", alias="Mes_Nombre")
    trimestre: Optional[Union[str, int]] = Field(default="Q1", alias="Trimestre")
    short_name: Optional[str] = Field(default="Otros", alias="Short_Name")
    mercury: Optional[str] = Field(default="Sin Código", alias="Mercury")
    product: Optional[str] = Field(default="Sin Nombre", alias="Product")
    cdc: Optional[str] = Field(default="Sin CDC", alias="CDC")

    # Ambas categorías mapeadas con sus alias exactos de la vista SQL
    categoria_general: Optional[str] = Field(
        default="Sin Categoría", alias="Categoria_General"
    )
    category: Optional[str] = Field(default="Sin Categoría", alias="Category")

    total_ventas: Decimal = Field(default=Decimal("0"), alias="Total_Ventas")
    total_monto: Decimal = Field(default=Decimal("0.00"), alias="Total_Monto")
    total_stock: Decimal = Field(default=Decimal("0.00"), alias="Total_Stock")

    @field_validator("trimestre", mode="before")
    @classmethod
    def format_trimestre(cls, v):
        if v is None:
            return "Q1"
        if isinstance(v, int):
            return f"Q{v}"
        if isinstance(v, str) and v.isdigit():
            return f"Q{v}"
        return str(v)

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)


class SellOutPorTiendaBase(BaseModel):
  # Filtros de Tiempo
  Year: int
  Mes_Num: int
  Month: str
  Week: int
  Fecha_Facturacion: date

  # Filtros de Distribuidor
  Short_Name: str
  Distribuidor: str

  # Tienda
  Store_ID: str
  Store: str

  # Producto
  Mercury: str
  Product: str
  Category: Optional[str] = "Sin Categoría"
  Categoria_General: Optional[str] = "Sin Categoría"
  CDC: Optional[str] = "Sin CDC"

  # Métricas
  QTY: int
  Total_Monto: float

  model_config = ConfigDict(from_attributes=True)


class SellOutPorTiendaResponse(BaseModel):
  total: int
  page: Optional[int] = 1
  page_size: Optional[int] = None
  total_pages: Optional[int] = 1
  data: List[SellOutPorTiendaBase]


# ----------------------------------------------------
# 4. Inventario Semanal
# ----------------------------------------------------
class InventarioSemanalItem(BaseModel):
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

  model_config = ConfigDict(from_attributes=True, populate_by_name=True)


# ----------------------------------------------------
# 5. Sell In Analytics (NUEVO)
# ----------------------------------------------------
class SellInItem(BaseModel):
  anio: int = Field(alias="Anio")
  mes: int = Field(alias="Mes")
  mes_nombre: Optional[str] = Field(default="", alias="Mes_Nombre")
  trimestre: Optional[Union[str, int]] = Field(default=None, alias="Trimestre")
  short_name: Optional[str] = Field(default="Otros", alias="Short_Name")
  mercury: Optional[str] = Field(default="Sin Código", alias="Mercury")
  cdc: Optional[str] = Field(default="Sin CDC", alias="CDC")
  categoria_general: Optional[str] = Field(
      default="Sin Categoría", alias="Categoria_General"
  )
  category: Optional[str] = Field(default="Sin Categoría", alias="Category")

  sell_in_units: Decimal = Field(default=Decimal("0"), alias="Sell_In_Units")
  sell_in_amount: Decimal = Field(
      default=Decimal("0.00"), alias="Sell_In_Amount"
  )

  @field_validator("trimestre", mode="before")
  @classmethod
  def format_trimestre(cls, v):
    if v is None:
      return None
    if isinstance(v, int):
      return f"Q{v}"
    if isinstance(v, str) and v.isdigit():
      return f"Q{v}"
    return str(v)

  model_config = ConfigDict(from_attributes=True, populate_by_name=True)


class SellInResponse(BaseModel):
  total: int
  page: Optional[int] = 1
  page_size: Optional[int] = None
  total_pages: Optional[int] = 1
  data: List[SellInItem]