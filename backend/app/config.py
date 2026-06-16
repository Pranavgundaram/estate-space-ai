"""Environment-based configuration for external APIs and the database."""

import os
from dataclasses import dataclass

from dotenv import load_dotenv
from fastapi import HTTPException

load_dotenv()


@dataclass(frozen=True)
class Settings:
    """Application settings loaded from `.env` or the host environment."""

    mapbox_token: str = os.getenv("MAPBOX_TOKEN", "")
    rentcast_api_key: str = os.getenv("RENTCAST_API_KEY", "")
    database_url: str = os.getenv("DATABASE_URL", "")

    def require_mapbox_token(self) -> str:
        if not self.mapbox_token:
            raise HTTPException(status_code=500, detail="Missing MAPBOX_TOKEN")
        return self.mapbox_token

    def require_rentcast_api_key(self) -> str:
        if not self.rentcast_api_key:
            raise HTTPException(status_code=500, detail="Missing RENTCAST_API_KEY")
        return self.rentcast_api_key

    def require_database_url(self) -> str:
        if not self.database_url:
            raise HTTPException(status_code=500, detail="Missing DATABASE_URL")
        return self.database_url


settings = Settings()
