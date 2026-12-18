"""RDSRoyal E-Commerce FastAPI application entrypoint."""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import inspect, text

import models  # noqa: F401  Ensure all ORM models are registered before create_all
import services.worker_service  # noqa: F401  Register ironkit background workers & cron jobs
from config.database import Base, SessionLocal, engine
from config.seed import seed_database
from config.settings import settings
from routes.admin_routes import router as admin_router
from routes.auth_routes import router as auth_router
from routes.cart_routes import router as cart_router
from routes.catalog_routes import categories_router, inventory_router, products_router
from routes.engagement_routes import (
    coupons_router,
    designs_router,
    recommendations_router,
    referrals_router,
    reviews_router,
    wallet_router,
)
from routes.order_routes import router as order_router
from routes.payment_routes import router as payment_router
from routes.studio_routes import router as studio_router
from routes.user_routes import router as user_router
from utils.ironkit_store import get_dsc_keys, init_ironkit_store
from utils.protection import IronkitBodyLimitMiddleware


def _ensure_columns() -> None:
    """Safely add newly introduced columns when upgrading an existing database."""
    insp = inspect(engine)
    is_mysql = engine.dialect.name == "mysql"
    if is_mysql:
        migrations = {
            "products": [
                ("images_json", "TEXT NULL"),
                ("allow_design_upload", "TINYINT(1) NOT NULL DEFAULT 0"),
                ("design_template_image", "TEXT NULL"),
                ("design_instructions", "TEXT NULL"),
                ("customization_price", "DOUBLE NOT NULL DEFAULT 0.0"),
                ("customization_options_json", "TEXT NULL"),
            ],
            "orders": [
                ("delivery_partner_id", "INT NULL"),
            ],
        }
    else:
        migrations = {
            "products": [
                ("images_json", "TEXT NOT NULL DEFAULT '[]'"),
                ("allow_design_upload", "BOOLEAN NOT NULL DEFAULT 0"),
                ("design_template_image", "TEXT"),
                ("design_instructions", "TEXT"),
                ("customization_price", "FLOAT NOT NULL DEFAULT 0.0"),
                ("customization_options_json", "TEXT NOT NULL DEFAULT '{}'"),
            ],
            "orders": [
                ("delivery_partner_id", "INTEGER"),
            ],
        }
    with engine.begin() as conn:
        for table, cols in migrations.items():
            if not insp.has_table(table):
                continue
            existing = {c["name"] for c in insp.get_columns(table)}
            for col_name, col_def in cols:
                if col_name not in existing:
                    conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {col_name} {col_def}"))


def init_app_db() -> None:
    """Create database tables, initialize ironkit library store/keys, and seed data idempotently."""
    init_ironkit_store()
    get_dsc_keys()
    Base.metadata.create_all(bind=engine)
    _ensure_columns()
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_app_db()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    description="Complete E-Commerce Backend for RDSRoyal (Auth, Catalog, Cart, Orders, Payments, Inventory, Reviews, Coupons, Custom Designs, Wallet/Coins/Referrals, Recommendations, Admin)",
    version=settings.APP_VERSION,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(
    IronkitBodyLimitMiddleware,
    default_limit="2MB",
    route_limits={
        "/api/v1/auth/": "64KB",
        "/api/v1/designs": "5MB",
        "/api/v1/products": "8MB",
        "/api/v1/admin/": "10MB",
    },
)
app.mount("/uploads", StaticFiles(directory=str(settings.UPLOAD_ROOT)), name="uploads")

app.include_router(auth_router)
app.include_router(user_router)
app.include_router(categories_router)
app.include_router(products_router)
app.include_router(inventory_router)
app.include_router(cart_router)
app.include_router(order_router)
app.include_router(payment_router)
app.include_router(reviews_router)
app.include_router(coupons_router)
app.include_router(designs_router)
app.include_router(wallet_router)
app.include_router(referrals_router)
app.include_router(recommendations_router)
app.include_router(admin_router)
app.include_router(studio_router)


@app.get("/", tags=["Health"])
def home():
    return {
        "message": "Welcome to RDSRoyal E-Commerce API",
        "version": settings.APP_VERSION,
        "status": "success",
        "docs": "/docs",
        "studio": {
            "inmemory": "/studio/inmemory",
            "sql": "/studio/sql",
        },
    }


@app.get("/health", tags=["Health"])
def health_check():
    return {
        "status": "healthy",
        "service": settings.APP_NAME,
        "database": engine.dialect.name,
        "ironkit_store": "builtin-sqlite-wal" if not settings.REDIS_URL else "redis",
    }
