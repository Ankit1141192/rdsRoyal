"""Audit logging helper service for recording administrative and key platform actions."""

import json
from typing import Any
from sqlalchemy.orm import Session

from models.audit import AuditLog
from models.user import User


def log_audit(
    db: Session,
    *,
    action: str,
    entity_type: str,
    entity_id: str | int | None = None,
    summary: str = "",
    actor: User | None = None,
    target_user_id: str | None = None,
    details: dict[str, Any] | None = None,
) -> AuditLog:
    """Append an AuditLog entry in the current SQLAlchemy session."""
    entry = AuditLog(
        actor_id=actor.id if actor else None,
        actor_name=actor.name if actor else "System",
        actor_role=actor.role if actor else "system",
        target_user_id=target_user_id,
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id) if entity_id is not None else None,
        summary=summary[:300],
        details_json=json.dumps(details or {}, default=str),
    )
    db.add(entry)
    return entry
