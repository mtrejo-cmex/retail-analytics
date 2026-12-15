import os
from typing import List


class Settings:
    PROJECT_NAME: str = "Retail Analytics API"
    PROJECT_DESCRIPTION: str = "Backend para el sistema de analítica de retail con Caché Redis y Paginación"
    VERSION: str = "1.0.0"

    REDIS_URL: str = os.getenv("REDIS_URL", "redis://redis:6379")
    CACHE_PREFIX: str = "retail-analytics-cache"
    CACHE_EXPIRE_SECONDS: int = 3600

    DEFAULT_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://localhost:5174",
        "http://localhost:8086",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
        "http://127.0.0.1:8086",
        "http://192.168.3.35:8086",
        "http://192.168.3.35",
    ]

    @property
    def allowed_origins(self) -> List[str]:
        env_origins = os.getenv("ALLOWED_ORIGINS")
        if not env_origins:
            return self.DEFAULT_ORIGINS
        return [
            origin.strip().strip('"').strip("'")
            for origin in env_origins.split(",")
            if origin.strip()
        ]


settings = Settings()