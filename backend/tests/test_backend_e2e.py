"""End-to-end integration test suite exercising every module of the RDSRoyal backend via ASGI."""

import asyncio
import base64
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from urllib.parse import urlsplit

# Use an isolated temporary SQLite database & ironkit store for tests so dev data is never polluted
TEST_TMP_DIR = Path(tempfile.mkdtemp(prefix="rdsroyal_test_"))
os.environ["DATABASE_URL"] = f"sqlite:///{(TEST_TMP_DIR / 'test.db').as_posix()}"
os.environ["UPLOAD_DIR"] = str(TEST_TMP_DIR / "uploads")
os.environ["IRONKIT_DB"] = str(TEST_TMP_DIR / "ironkit_inmemory.db")
os.environ["IRONKIT_DSC_DIR"] = str(TEST_TMP_DIR / "ed25519")

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from main import app, init_app_db  # noqa: E402


async def _asgi_call(method: str, url_path: str, body: dict | None = None, headers: dict | None = None):
    split = urlsplit(url_path)
    raw_body = json.dumps(body).encode("utf-8") if body is not None else b""

    req_headers: list[tuple[bytes, bytes]] = [(b"host", b"testserver")]
    if body is not None:
        req_headers.append((b"content-type", b"application/json"))
        req_headers.append((b"content-length", str(len(raw_body)).encode("ascii")))
    if headers:
        for k, v in headers.items():
            req_headers.append((k.lower().encode("ascii"), str(v).encode("utf-8")))

    scope = {
        "type": "http",
        "asgi": {"version": "3.0"},
        "http_version": "1.1",
        "method": method.upper(),
        "scheme": "http",
        "path": split.path,
        "raw_path": split.path.encode("utf-8"),
        "query_string": split.query.encode("utf-8"),
        "headers": req_headers,
        "client": ("127.0.0.1", 12345),
        "server": ("testserver", 80),
    }

    sent_once = False

    async def receive():
        nonlocal sent_once
        if not sent_once:
            sent_once = True
            return {"type": "http.request", "body": raw_body, "more_body": False}
        return {"type": "http.disconnect"}

    resp_status = 500
    resp_chunks: list[bytes] = []

    async def send(message):
        nonlocal resp_status
        if message["type"] == "http.response.start":
            resp_status = message["status"]
        elif message["type"] == "http.response.body":
            resp_chunks.append(message.get("body", b""))

    await app(scope, receive, send)
    raw_resp = b"".join(resp_chunks).decode("utf-8")
    try:
        parsed = json.loads(raw_resp) if raw_resp else {}
    except Exception:
        parsed = {"raw": raw_resp}
    return resp_status, parsed


class BackendE2ETestSuite(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        init_app_db()

    def req(self, method: str, path: str, body: dict | None = None, token: str | None = None, headers: dict | None = None):
        hdrs = dict(headers or {})
        if token:
            hdrs["Authorization"] = f"Bearer {token}"
        return asyncio.run(_asgi_call(method, path, body=body, headers=hdrs))

    def test_full_ecommerce_flow(self):
        # 1. Health & Seeded Catalog
        status, body = self.req("GET", "/health")
        self.assertEqual(status, 200)
        self.assertEqual(body["status"], "healthy")

        status, cats = self.req("GET", "/api/v1/categories")
        self.assertEqual(status, 200)
        self.assertGreaterEqual(len(cats["data"]["flat"]), 6)
        self.assertGreaterEqual(len(cats["data"]["tree"]), 6)

        status, prods = self.req("GET", "/api/v1/products?category=watch&sort=price_asc")
        self.assertEqual(status, 200)
        self.assertGreaterEqual(prods["data"]["total"], 3)

        # 2. Auth: Demo Login, Register with Referral, Logout revocation
        status, demo_res = self.req("POST", "/api/v1/auth/demo-login")
        self.assertEqual(status, 200)
        demo_token = demo_res["data"]["access_token"]
        demo_ref_code = demo_res["data"]["user"]["referral_code"]

        status, reg_res = self.req(
            "POST",
            "/api/v1/auth/register",
            {
                "name": "Priya Verma",
                "email": "priya@example.com",
                "mobile": "+91 98000 11223",
                "password": "password123",
                "referral_code": demo_ref_code,
            },
        )
        self.assertEqual(status, 201)
        user_token = reg_res["data"]["access_token"]

        # Verify logout revokes token
        status, _ = self.req("POST", "/api/v1/auth/logout", token=user_token)
        self.assertEqual(status, 200)
        status, _ = self.req("GET", "/api/v1/auth/me", token=user_token)
        self.assertEqual(status, 401)

        # Re-login using mobile number
        status, login_res = self.req(
            "POST",
            "/api/v1/auth/login",
            {"identifier": "+91 98000 11223", "password": "password123"},
        )
        self.assertEqual(status, 200)
        user_token = login_res["data"]["access_token"]

        # 3. User Profile, Settings, Addresses, Wishlist
        status, prof = self.req(
            "PUT",
            "/api/v1/users/profile",
            {"city": "Lucknow, Uttar Pradesh", "profile_photo": "https://example.com/avatar.png"},
            token=user_token,
        )
        self.assertEqual(status, 200)
        self.assertEqual(prof["data"]["city"], "Lucknow, Uttar Pradesh")

        status, addr_res = self.req(
            "POST",
            "/api/v1/users/addresses",
            {
                "label": "Home",
                "full_name": "Priya Verma",
                "phone": "+91 98000 11223",
                "line1": "24 Gomti Nagar Extension",
                "city": "Lucknow",
                "state": "Uttar Pradesh",
                "pincode": "226010",
                "is_default": True,
            },
            token=user_token,
        )
        self.assertEqual(status, 201)
        address_id = addr_res["data"]["id"]

        # Check pincode serviceability
        status, svc = self.req("GET", "/api/v1/orders/serviceability/208005")
        self.assertEqual(status, 200)
        self.assertTrue(svc["data"]["valid"])
        self.assertTrue(svc["data"]["cod_available"])

        # 4. Browsing Intent Tracking (>= 2 items from same category triggers targeted recommendations)
        watch_prods = prods["data"]["items"]
        watch_1 = watch_prods[0]
        watch_2 = watch_prods[1]
        self.req("GET", f"/api/v1/products/{watch_1['id']}", token=user_token)
        self.req("GET", f"/api/v1/products/{watch_2['id']}", token=user_token)

        # Add stationery item to wishlist to test Cart & Favorites Intelligence
        status, stn_prods = self.req("GET", "/api/v1/products?category=stationery")
        self.assertEqual(status, 200)
        stn_1 = stn_prods["data"]["items"][0]
        status, wl_res = self.req("POST", f"/api/v1/users/wishlist/{stn_1['id']}", token=user_token)
        self.assertEqual(status, 200)
        self.assertTrue(wl_res["in_wishlist"])

        status, rec_res = self.req("GET", "/api/v1/recommendations", token=user_token)
        self.assertEqual(status, 200)
        self.assertGreaterEqual(len(rec_res["data"]["browsing_intent"]), 1)
        self.assertGreaterEqual(len(rec_res["data"]["cart_and_favorites"]), 1)

        # 5. Cart, Coupon Validation, and Checkout
        variant_id = watch_1["variants"][0]["id"]
        status, cart_res = self.req(
            "POST",
            "/api/v1/cart/items",
            {"product_id": watch_1["id"], "variant_id": variant_id, "quantity": 1},
            token=user_token,
        )
        self.assertEqual(status, 201)
        self.assertEqual(cart_res["data"]["pricing"]["item_count"], 1)

        status, cpn_res = self.req(
            "POST",
            "/api/v1/cart/apply-coupon",
            {"code": "ROYAL10"},
            token=user_token,
        )
        self.assertEqual(status, 200)
        self.assertGreater(cpn_res["data"]["pricing"]["coupon_discount"], 0)

        status, order_res = self.req(
            "POST",
            "/api/v1/orders/checkout",
            {
                "address_id": address_id,
                "payment_method": "COD",
                "use_wallet": True,
                "notes": "Call before delivery",
            },
            token=user_token,
        )
        self.assertEqual(status, 201)
        order = order_res["data"]
        order_number = order["order_number"]
        self.assertEqual(order["status"], "PLACED")
        self.assertEqual(order["pricing"]["wallet_used"], 500.0)

        # Referral reward should now be credited to demo user!
        status, ref_overview = self.req("GET", "/api/v1/referrals", token=demo_token)
        self.assertEqual(status, 200)
        self.assertEqual(ref_overview["data"]["completed_referrals"], 1)

        # Purchase-based recommendations should now populate
        status, rec_after_buy = self.req("GET", "/api/v1/recommendations", token=user_token)
        self.assertEqual(status, 200)
        self.assertGreaterEqual(len(rec_after_buy["data"]["purchase_based"]), 1)

        # Order Tracking & Status Advance
        status, trk = self.req("GET", f"/api/v1/orders/track/{order_number}", token=user_token)
        self.assertEqual(status, 200)
        self.assertEqual(trk["data"]["status"], "PLACED")

        status, adv = self.req("PATCH", f"/api/v1/orders/{order['id']}/advance", token=user_token)
        self.assertEqual(status, 200)
        self.assertEqual(adv["data"]["status"], "PACKED")

        # 6. Payment Gateway Initiate & Verify on a second UPI order
        self.req(
            "POST",
            "/api/v1/cart/items",
            {"product_id": stn_1["id"], "quantity": 1},
            token=user_token,
        )
        status, order2_res = self.req(
            "POST",
            "/api/v1/orders/checkout",
            {"address_id": address_id, "payment_method": "UPI", "upi_id": "priya@okaxis"},
            token=user_token,
        )
        self.assertEqual(status, 201)
        order2 = order2_res["data"]

        status, pay_init = self.req(
            "POST",
            "/api/v1/payments/initiate",
            {"order_id": order2["id"], "method": "UPI", "upi_id": "priya@okaxis"},
            token=user_token,
        )
        self.assertEqual(status, 201)
        txn_id = pay_init["data"]["transaction_id"]

        status, pay_ver = self.req(
            "POST",
            "/api/v1/payments/verify",
            {"transaction_id": txn_id, "status": "SUCCESS"},
            token=user_token,
        )
        self.assertEqual(status, 200)
        self.assertEqual(pay_ver["data"]["status"], "SUCCESS")

        # Cancel second order and verify wallet refund
        status, cancel_res = self.req("POST", f"/api/v1/orders/{order2['id']}/cancel", token=user_token)
        self.assertEqual(status, 200)
        self.assertEqual(cancel_res["data"]["status"], "CANCELLED")

        # 7. Reviews & Custom Designs + Customizations
        status, rev_res = self.req(
            "POST",
            f"/api/v1/reviews/product/{watch_1['id']}",
            {"rating": 5, "comment": "Superb build quality and fast Kanpur delivery!"},
            token=user_token,
        )
        self.assertEqual(status, 201)
        review_id = rev_res["data"]["id"]

        sample_png_b64 = base64.b64encode(b"fake-png-bytes").decode("ascii")
        status, design_res = self.req(
            "POST",
            "/api/v1/designs",
            {
                "product_id": stn_1["id"],
                "name": "Verma Enterprises",
                "email": "priya@example.com",
                "category": "Engraved Stationery & Diaries",
                "quantity": 50,
                "city_address": "Gomti Nagar, Lucknow",
                "pincode": "226010",
                "notes": "Gold foil company crest on front cover",
                "file_name": "crest.png",
                "file_data_base64": sample_png_b64,
            },
            token=user_token,
        )
        self.assertEqual(status, 201)
        design_id = design_res["data"]["id"]

        status, cust_res = self.req(
            "POST",
            "/api/v1/designs/customizations",
            {
                "design_id": design_id,
                "product_id": stn_1["id"],
                "engraving_text": "Verma Enterprises 2026",
                "color_spec": "Royal Navy",
                "placement": "Front Cover Center",
                "unit_price_adjustment": 150,
            },
            token=user_token,
        )
        self.assertEqual(status, 201)

        # 8. Wallet Top-up & Coin Redemption
        status, wallet_before = self.req("GET", "/api/v1/wallet", token=user_token)
        self.assertEqual(status, 200)
        coins = wallet_before["data"]["coin_balance"]
        self.assertGreaterEqual(coins, 50)
        status, redeem_res = self.req(
            "POST",
            "/api/v1/wallet/redeem-coins",
            {"coins": 20},
            token=user_token,
        )
        self.assertEqual(status, 200)
        self.assertEqual(redeem_res["data"]["coin_balance"], coins - 20)

        # 9. Admin Dashboard, Inventory Alerts & Review Moderation
        status, admin_login = self.req(
            "POST",
            "/api/v1/auth/login",
            {"identifier": "admin@rdsroyal.in", "password": "admin123"},
        )
        self.assertEqual(status, 200)
        admin_token = admin_login["data"]["access_token"]

        status, alerts_res = self.req("GET", "/api/v1/inventory/alerts", token=admin_token)
        self.assertEqual(status, 200)
        self.assertGreaterEqual(len(alerts_res["data"]), 1)

        status, mod_res = self.req(
            "PATCH",
            f"/api/v1/admin/reviews/{review_id}/moderate",
            {"status": "APPROVED", "moderation_note": "Verified purchase review"},
            token=admin_token,
        )
        self.assertEqual(status, 200)

        status, dash_res = self.req("GET", "/api/v1/admin/dashboard", token=admin_token)
        self.assertEqual(status, 200)
        self.assertGreaterEqual(dash_res["data"]["metrics"]["total_orders"], 2)
        self.assertGreater(dash_res["data"]["metrics"]["total_revenue"], 0)

        # 10. Verify ironkit features: session-info, Ed25519/AES receipt, worker task, guard_str, Studio UIs, body_limit
        status, sess_res = self.req(
            "GET",
            "/api/v1/auth/session-info",
            token=user_token,
            headers={"User-Agent": "Mozilla/5.0 Chrome/120.0"},
        )
        self.assertEqual(status, 200)
        self.assertEqual(sess_res["data"]["client"]["browser"], "Chrome")

        # Verify payment receipt Ed25519 signature & AES-256-GCM decryption
        status, pay_list = self.req("GET", "/api/v1/payments", token=user_token)
        self.assertEqual(status, 200)
        verified_pay = next(p for p in pay_list["data"] if p["transaction_id"] == txn_id)
        status, receipt_res = self.req("GET", f"/api/v1/payments/{verified_pay['id']}/receipt", token=user_token)
        self.assertEqual(status, 200)
        self.assertTrue(receipt_res["data"]["signed"])
        self.assertTrue(receipt_res["data"]["valid"])
        self.assertEqual(receipt_res["data"]["receipt"]["transaction_id"], txn_id)

        # Verify background worker task status endpoint
        bg_task_id = order.get("background_task_id")
        self.assertTrue(bg_task_id)
        status, task_res = self.req("GET", f"/api/v1/admin/tasks/{bg_task_id}", token=admin_token)
        self.assertEqual(status, 200)
        self.assertIn("status", task_res["data"])

        # Verify guard_str blocks invisible Unicode characters
        status, bad_rev = self.req(
            "POST",
            f"/api/v1/reviews/product/{watch_1['id']}",
            {"rating": 5, "comment": "Hello\u200bWorld"},
            token=user_token,
        )
        self.assertEqual(status, 400)

        # Verify body_limit enforces 64KB limit on login
        status, big_res = self.req(
            "POST",
            "/api/v1/auth/login",
            {"identifier": "aarav@rdsroyal.in", "password": "x" * 70000},
        )
        self.assertEqual(status, 413)

        # Verify Studio UIs render HTML
        status, inmem_html = self.req("GET", "/studio/inmemory")
        self.assertEqual(status, 200)
        self.assertIn("raw", inmem_html)
        self.assertIn("in-memory studio", inmem_html["raw"].lower())

        status, sql_html = self.req("GET", "/studio/sql")
        self.assertEqual(status, 200)
        self.assertIn("raw", sql_html)
        self.assertIn("RDSRoyal SQL Studio", sql_html["raw"])

    def test_ironkit_crypto_and_rate_limit_primitives(self):
        from utils.security import hash_password, verify_password
        from ironkit import kit

        hashed = hash_password("SecretPass!2026")
        self.assertTrue(hashed.startswith("$argon2id$"))
        self.assertTrue(verify_password("SecretPass!2026", hashed))
        self.assertFalse(verify_password("wrong", hashed))

        # Verify rate_limit works with built-in store (no external Redis needed)
        key = f"test_rl:{kit.uuid()}"
        r1 = kit.rate_limit(key, max_requests=2, window=30)
        r2 = kit.rate_limit(key, max_requests=2, window=30)
        r3 = kit.rate_limit(key, max_requests=2, window=30)
        self.assertTrue(r1["allowed"])
        self.assertTrue(r2["allowed"])
        self.assertFalse(r3["allowed"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
