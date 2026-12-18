"""Application settings loaded from environment variables."""

import os
from pathlib import Path
from dotenv import load_dotenv
from sqlalchemy.engine import URL

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def _resolve_database_url() -> str:
    """Resolve DATABASE_URL from env, or build a MySQL URL from DB_HOST/DB_USER/DB_PASS/DataBase."""
    explicit = os.getenv("DATABASE_URL", "").strip()
    if explicit:
        return explicit

    db_host = os.getenv("DB_HOST", "").strip()
    db_name = (os.getenv("DB_NAME") or os.getenv("DataBase") or "").strip()
    db_pass = os.getenv("DB_PASS") if os.getenv("DB_PASS") is not None else os.getenv("DB_PASSWORD", "")
    db_user = (os.getenv("DB_USER") or os.getenv("DB_USERNAME") or db_name).strip()
    db_port = int(os.getenv("DB_PORT", "3306").strip() or "3306")

    if db_host and db_name and db_user:
        return URL.create(
            drivername="mysql+pymysql",
            username=db_user,
            password=db_pass,
            host=db_host,
            port=db_port,
            database=db_name,
            query={"charset": "utf8mb4"},
        ).render_as_string(hide_password=False)

    return f"sqlite:///{(BASE_DIR / 'rdsroyal.db').as_posix()}"


class Settings:
    """Centralized configuration for the RDSRoyal E-Commerce backend."""

    APP_NAME: str = os.getenv("APP_NAME", "RDSRoyal E-Commerce API")
    APP_VERSION: str = os.getenv("APP_VERSION", "1.0.0")
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")

    DATABASE_URL: str = _resolve_database_url()
    DB_HOST: str = os.getenv("DB_HOST", "").strip()
    DB_PORT: int = int(os.getenv("DB_PORT", "3306").strip() or "3306")
    DB_NAME: str = (os.getenv("DB_NAME") or os.getenv("DataBase") or "").strip()
    DB_USER: str = (os.getenv("DB_USER") or os.getenv("DB_USERNAME") or DB_NAME).strip()

    JWT_SECRET: str = os.getenv("JWT_SECRET", "rdsroyal-dev-jwt-secret-key-2026")
    JWT_ALGORITHM: str = os.getenv("JWT_ALGORITHM", "HS256")
    JWT_EXPIRY_MINUTES: int = int(os.getenv("JWT_EXPIRY_MINUTES", "1440"))

    IRONKIT_DB: str = os.getenv("IRONKIT_DB", str(BASE_DIR / "ironkit_inmemory.db"))
    IRONKIT_DATA_KEY: str = os.getenv("IRONKIT_DATA_KEY", os.getenv("JWT_SECRET", "rdsroyal-dev-jwt-secret-key-2026"))
    IRONKIT_DSC_DIR: Path = BASE_DIR / os.getenv("IRONKIT_DSC_DIR", "keys/ed25519")
    REDIS_URL: str = os.getenv("REDIS_URL", "").strip()

    @property
    def is_sqlite(self) -> bool:
        return self.DATABASE_URL.startswith("sqlite")

    @property
    def is_mysql(self) -> bool:
        return self.DATABASE_URL.startswith("mysql")

    @property
    def sqlite_db_path(self) -> str:
        """Resolve local SQLite file path from DATABASE_URL for Web SQL Studio."""
        raw = self.DATABASE_URL
        if raw.startswith("sqlite:///"):
            rel = raw[len("sqlite:///"):]
            p = Path(rel)
            return str(p if p.is_absolute() else (BASE_DIR / p).resolve())
        return str((BASE_DIR / "rdsroyal.db").resolve())

    CORS_ORIGINS: list[str] = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174,http://localhost:5175,http://127.0.0.1:5175,http://localhost:3000",
        ).split(",")
        if origin.strip()
    ]

    UPLOAD_ROOT: Path = BASE_DIR / "uploads"
    UPLOAD_DIR: Path = BASE_DIR / os.getenv("UPLOAD_DIR", "uploads/designs")
    PRODUCT_UPLOAD_DIR: Path = BASE_DIR / "uploads/products"
    LOW_STOCK_DEFAULT_THRESHOLD: int = int(os.getenv("LOW_STOCK_DEFAULT_THRESHOLD", "5"))
    WELCOME_WALLET_BONUS: int = int(os.getenv("WELCOME_WALLET_BONUS", "500"))
    WELCOME_COINS_BONUS: int = int(os.getenv("WELCOME_COINS_BONUS", "50"))
    REFERRAL_REWARD_COINS: int = int(os.getenv("REFERRAL_REWARD_COINS", "100"))
    REFERRAL_REWARD_WALLET: int = int(os.getenv("REFERRAL_REWARD_WALLET", "100"))


settings = Settings()
settings.UPLOAD_ROOT.mkdir(parents=True, exist_ok=True)
settings.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
settings.PRODUCT_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
