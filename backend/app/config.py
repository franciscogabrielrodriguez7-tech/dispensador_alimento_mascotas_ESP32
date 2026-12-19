from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import field_validator
from typing import List


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
    )

    # Database
    database_url: str

    # JWT
    jwt_secret_key: str
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 30
    device_token_expire_hours: int = 1

    # Orders
    order_ttl_minutes: int = 5

    # Rate limiting strings passed to slowapi (e.g. "60/minute")
    user_rate_limit: str = "60/minute"
    device_rate_limit: str = "120/minute"

    # CORS
    cors_origins: str = "http://localhost:5173"

    # Environment
    environment: str = "development"

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",")]

    @property
    def is_production(self) -> bool:
        return self.environment == "production"


settings = Settings()
