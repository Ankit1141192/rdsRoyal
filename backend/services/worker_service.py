"""Background workers, recurring cron jobs, and HTTP client helpers powered by ironkit."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from ironkit import kit

from utils.ironkit_store import get_ironkit_store, init_ironkit_store, record_inmemory_event, sign_payload

init_ironkit_store()
_STORE = get_ironkit_store()


@kit.workers("USER_ONBOARDING", batch=100, store=_STORE)
def handle_user_onboarding():
    """Record user onboarding & welcome bonus audit entry in ironkit store."""
    cur = kit.task()
    data = cur.data
    user_id = data.get("user_id") if isinstance(data, dict) else None
    if user_id:
        record_inmemory_event(
            "onboarding_events",
            f"user:{user_id}",
            {
                "task_id": cur.id,
                "user_id": user_id,
                "email": data.get("email"),
                "referral_code": data.get("referral_code"),
                "processed_at": datetime.now(timezone.utc).isoformat(),
            },
            ttl=86400,
        )
    return {"ok": True, "task_id": cur.id}


@kit.workers("ORDER_CONFIRMATION", batch=100, store=_STORE)
def handle_order_confirmation():
    """Sign and log confirmed order events in ironkit's built-in store."""
    cur = kit.task()
    data = cur.data
    order_number = data.get("order_number") if isinstance(data, dict) else None
    if order_number:
        sig = sign_payload(
            {
                "order_number": order_number,
                "user_id": data.get("user_id"),
                "total_amount": data.get("total_amount"),
            }
        )
        record_inmemory_event(
            "order_events",
            f"order:{order_number}",
            {
                "task_id": cur.id,
                "order_number": order_number,
                "user_id": data.get("user_id"),
                "total_amount": data.get("total_amount"),
                "signature": sig,
                "processed_at": datetime.now(timezone.utc).isoformat(),
            },
            ttl=86400 * 7,
        )
    return {"ok": True, "task_id": cur.id}


@kit.workers("PAYMENT_AUDIT", batch=100, store=_STORE)
def handle_payment_audit():
    """Record verified payment receipts in ironkit's built-in store."""
    cur = kit.task()
    data = cur.data
    txn_id = data.get("transaction_id") if isinstance(data, dict) else None
    if txn_id:
        record_inmemory_event(
            "payment_receipts",
            f"txn:{txn_id}",
            {
                "task_id": cur.id,
                "transaction_id": txn_id,
                "status": data.get("status"),
                "amount": data.get("amount"),
                "signature": data.get("signature"),
                "processed_at": datetime.now(timezone.utc).isoformat(),
            },
            ttl=86400 * 30,
        )
    return {"ok": True, "task_id": cur.id}


@kit.job("1/hour", store=_STORE)
def hourly_maintenance_job():
    """Recurring cron job updating worker heartbeat in ironkit store."""
    record_inmemory_event(
        "worker_heartbeat",
        "hourly_maintenance",
        {"last_run": datetime.now(timezone.utc).isoformat(), "status": "ok"},
        ttl=7200,
    )


def enqueue_task(worker_name: str, payload: dict[str, Any]) -> str:
    """Enqueue a background task in ironkit's built-in worker queue."""
    task_id = kit.add_task(worker_name, payload, store=_STORE).enqueue()
    return str(task_id)


def get_worker_task_status(task_id: str) -> dict[str, Any]:
    """Read status/metadata of an enqueued background task."""
    from Sync.scheduler import _MEM_META

    if _STORE is None:
        meta = _MEM_META.get(task_id)
        if meta:
            return dict(meta)
        return {"id": task_id, "status": "unknown"}

    for worker_name in ("USER_ONBOARDING", "ORDER_CONFIRMATION", "PAYMENT_AUDIT"):
        raw = _STORE.get(f"ironkit_worker:{worker_name}:{task_id}")
        if raw:
            import json

            return json.loads(raw) if isinstance(raw, str) else json.loads(raw.decode("utf-8"))
    return {"id": task_id, "status": "unknown"}


async def update_worker_task_status(task_id: str, done: bool = True) -> bool:
    """Update task status via ironkit's `kit.task_status`."""
    return await kit.task_status(task_id, done=done, store=_STORE)


def fetch_external_catalog_preview(url: str = "https://fakestoreapi.com/products?limit=5") -> dict[str, Any]:
    """Fetch external JSON via ironkit's zero-dependency `kit.http` client."""
    resp = kit.http.get(url, timeout=8.0)
    return {
        "ok": resp.ok,
        "status_code": resp.status_code,
        "count": len(resp.data) if isinstance(resp.data, list) else None,
        "data": resp.data,
        "error": resp.error,
    }
