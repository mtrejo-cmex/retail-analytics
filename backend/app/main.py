from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi_cache import FastAPICache
from fastapi_cache.backends.inmemory import InMemoryBackend
from fastapi_cache.backends.redis import RedisBackend
from redis import asyncio as aioredis

from app.api.routers import api_router
from app.core.config import settings
from app.api.routers import auth


@asynccontextmanager
async def lifespan(app: FastAPI):
    redis = None
    try:
        redis = aioredis.from_url(
            settings.REDIS_URL,
            socket_timeout=3.0,
            socket_connect_timeout=3.0,
        )
        await redis.ping()
        FastAPICache.init(RedisBackend(redis), prefix=settings.CACHE_PREFIX)
        print(f"Conexión con Redis VERIFICADA exitosamente en: {settings.REDIS_URL}")
    except Exception as e:
        FastAPICache.init(InMemoryBackend(), prefix=settings.CACHE_PREFIX)
        print(f"NO se pudo comunicar con Redis ({str(e)}). Usando caché en memoria local.")

    yield

    if redis:
        await redis.close()
        print("Conexión a Redis cerrada correctamente.")


app = FastAPI(
    title=settings.PROJECT_NAME,
    description=settings.PROJECT_DESCRIPTION,
    version=settings.VERSION,
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
    swagger_ui_parameters={
        "syntaxHighlight": False,
        "defaultModelsExpandDepth": -1,
        "docExpansion": "none",
        "displayRequestDuration": True,
    },
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)
app.include_router(auth.router, prefix="/api")