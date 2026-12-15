import os
from dotenv import load_dotenv
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, declarative_base
from urllib.parse import quote_plus 

# Cargar variables de entorno (.env.retail por defecto o fallback a .env)
load_dotenv('.env.retail')

server = os.getenv('DB_SERVER')
database = os.getenv('DB_NAME')
user = os.getenv('DB_USER')
password = os.getenv('DB_PASS')

params = quote_plus(
    f"DRIVER={{ODBC Driver 18 for SQL Server}};"
    f"SERVER={server};"
    f"DATABASE={database};"
    f"UID={user};"
    f"PWD={password};"
    f"TrustServerCertificate=yes;"
)

connection_string = f"mssql+pyodbc:///?odbc_connect={params}"

# Motor de base de datos con reciclaje y pre-ping para Docker
engine = create_engine(
    connection_string,
    pool_pre_ping=True,  # Verifica que la conexión siga viva antes de usarla
    pool_recycle=3600    # Recicla conexiones inactivas tras 1 hora
)

# Fabrica de sesiones SQLAlchemy para FastAPI
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Clase base para ORM (opcional si defines modelos ORM en el futuro)
Base = declarative_base()

def get_db():
    """
    Generador de sesión de base de datos para inyección de dependencias en FastAPI.
    Asegura que la sesión se cierre correctamente tras cada request.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def db_execute(query, params=None):
    """
    Ejecuta una consulta SQL de lectura y retorna todos los resultados.
    Soporta paso de parámetros de forma segura contra SQL Injection.
    """
    with engine.connect() as connection:
        result = connection.execute(query, params or {})
        return result.fetchall()