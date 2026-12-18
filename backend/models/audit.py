"""Platform audit log ORM model."""

from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text

from config.database import Base
from utils.helpers import utcnow


class AuditLog(Base):
    """Audit log entries for administrative, payment, user, order, and product actions."""

    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, autoincrement=True)
    actor_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    actor_name = Column(String(120), nullable=False, default="System")
    actor_role = Column(String(32), nullable=False, default="system")
    target_user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    action = Column(String(80), nullable=False, index=True)
    entity_type = Column(String(60), nullable=False, index=True)
    entity_id = Column(String(80), nullable=True)
    summary = Column(String(300), nullable=False, default="")
    details_json = Column(Text, nullable=False, default="{}")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow, index=True)
