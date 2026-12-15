import os
import pandas as pd
from database import engine  # Reutilizamos el motor SQLAlchemy existente

def load_ventas_inventario_historico() -> pd.DataFrame:
    """
    Extrae el histórico detallado por día, SKU y distribuidor directamente 
    del Data Warehouse usando el motor de SQLAlchemy.
    """
    query = "SELECT * FROM dbo.V_OmniStock_Core_Snapshot;"
    
    # pandas acepta perfectamente el motor de SQLAlchemy sin lanzar advertencias de tipo
    with engine.connect() as conn:
        df = pd.read_sql(query, conn)
        
    if 'Fecha_Eje' in df.columns and not df.empty:
        df['Fecha_Eje'] = pd.to_datetime(df['Fecha_Eje']).dt.date
        
    return df