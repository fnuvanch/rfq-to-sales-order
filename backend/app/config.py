from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_ROOT = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BACKEND_ROOT.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(PROJECT_ROOT / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    database_url: str = f"sqlite:///{BACKEND_ROOT / 'data' / 'sa101.db'}"
    cors_origins: str = "http://localhost:5174,http://127.0.0.1:5174"
    jwt_secret: str = "sa101-demo-local-only-not-for-production"
    jwt_expire_minutes: int = 720
    jwt_algorithm: str = "HS256"
    upload_dir: Path = BACKEND_ROOT / "data" / "uploads"
    export_dir: Path = BACKEND_ROOT / "data" / "exports"
    samples_dir: Path = PROJECT_ROOT / "samples"
    prepared_by: str = "Sales Engineering"
    shop_name: str = "Acme Motion Systems"
    en101_base_url: str = ""
    qa101_base_url: str = ""
    qa102_base_url: str = ""
    sibling_timeout_seconds: float = 2.5

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
