"""Integration tests for AdminPortal APIs, product customization uploads, transactions, audits, and delivery partners."""

import asyncio
import base64
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from urllib.parse import urlsplit

TEST_TMP_DIR = Path(tempfile.mkdtemp(prefix="rdsroyal_admin_test_"))
os.environ["DATABASE_URL"] = f"sqlite:///{(TEST_TMP_DIR / 'test_admin.db').as_posix()}"
os.environ["UPLOAD_DIR"] = str(TEST_TMP_DIR / "uploads" / "designs")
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


class AdminPortalTestSuite(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        init_app_db()

    def req(self, method: str, path: str, body: dict | None = None, token: str | None = None):
        hdrs = {"Authorization": f"Bearer {token}"} if token else {}
        return asyncio.run(_asgi_call(method, path, body=body, headers=hdrs))

    def test_admin_portal_end_to_end(self):
        # 1. Demo Admin Login
        status, adm = self.req("POST", "/api/v1/auth/demo-admin-login")
        self.assertEqual(status, 200)
        self.assertEqual(adm["data"]["user"]["role"], "admin")
        admin_token = adm["data"]["access_token"]

        # 2. Demo Customer Login
        status, usr = self.req("POST", "/api/v1/auth/demo-login")
        self.assertEqual(status, 200)
        user_token = usr["data"]["access_token"]

        # 3. Upload Image via Admin API
        sample_b64 = base64.b64encode(b"fake-png-bytes").decode("ascii")
        status, up_res = self.req(
            "POST",
            "/api/v1/admin/upload",
            {"filename": "test_product.png", "data_base64": f"data:image/png;base64,{sample_b64}", "folder": "products"},
            token=admin_token,
        )
        self.assertEqual(status, 200)
        uploaded_url = up_res["data"]["url"]
        self.assertTrue(uploaded_url.startswith("/uploads/products/"))

        # 4. Product CRUD with multiple images + design customization toggle
        status, cats = self.req("GET", "/api/v1/categories")
        self.assertEqual(status, 200)
        cat_id = cats["data"]["flat"][0]["id"]

        status, created_prod = self.req(
            "POST",
            "/api/v1/products",
            {
                "category_id": cat_id,
                "name": "Royal Custom Mug Set",
                "brand": "RdsRoyal Atelier",
                "price": 799,
                "mrp": 1199,
                "description": "Ceramic mug pair with custom logo printing.",
                "image": uploaded_url,
                "images": [uploaded_url, "https://example.com/mug2.jpg"],
                "stock": 20,
                "allow_design_upload": True,
                "design_instructions": "Upload PNG logo",
                "customization_price": 99,
                "customization_options": {"placements": ["Front", "Back"], "allow_engraving_text": True},
            },
            token=admin_token,
        )
        self.assertEqual(status, 201)
        prod_id = created_prod["data"]["id"]
        self.assertEqual(len(created_prod["data"]["images"]), 2)
        self.assertTrue(created_prod["data"]["allow_design_upload"])

        # 5. User uploads design on customizable product -> 201
        status, des_ok = self.req(
            "POST",
            f"/api/v1/products/{prod_id}/design-upload",
            {
                "file_name": "logo.png",
                "file_data_base64": f"data:image/png;base64,{sample_b64}",
                "placement": "Front",
                "engraving_text": "RDSVIP",
                "notes": "Center align",
            },
            token=user_token,
        )
        self.assertEqual(status, 201)
        self.assertTrue(des_ok["data"]["preview_url"].startswith("/uploads/designs/"))

        # 6. Admin disables design upload on product -> user upload blocked with 400
        status, toggle_off = self.req(
            "PUT",
            f"/api/v1/products/{prod_id}/customization",
            {"allow_design_upload": False},
            token=admin_token,
        )
        self.assertEqual(status, 200)
        self.assertFalse(toggle_off["data"]["allow_design_upload"])

        status, des_blocked = self.req(
            "POST",
            f"/api/v1/products/{prod_id}/design-upload",
            {"file_name": "logo.png", "file_data_base64": f"data:image/png;base64,{sample_b64}"},
            token=user_token,
        )
        self.assertEqual(status, 400)

        # 7. User Management: create a temp user, inspect, edit, adjust wallet & coins, delete
        status, new_u = self.req(
            "POST",
            "/api/v1/auth/register",
            {"name": "Temp Tester", "email": "temptester@rdsroyal.in", "password": "pass12345", "city": "Kanpur"},
        )
        self.assertEqual(status, 201)
        temp_uid = new_u["data"]["user"]["id"]

        status, u_detail = self.req("GET", f"/api/v1/admin/users/{temp_uid}", token=admin_token)
        self.assertEqual(status, 200)
        self.assertGreaterEqual(u_detail["data"]["wallet"]["balance"], 500)

        status, u_edit = self.req(
            "PUT",
            f"/api/v1/admin/users/{temp_uid}",
            {"name": "Temp Tester Updated", "city": "Lucknow"},
            token=admin_token,
        )
        self.assertEqual(status, 200)
        self.assertEqual(u_edit["data"]["name"], "Temp Tester Updated")

        status, w_adj = self.req(
            "POST",
            f"/api/v1/admin/users/{temp_uid}/wallet-adjust",
            {"txn_type": "CREDIT", "amount": 250, "label": "Compensation Bonus"},
            token=admin_token,
        )
        self.assertEqual(status, 200)
        self.assertEqual(w_adj["data"]["balance"], 750.0)

        status, c_adj = self.req(
            "POST",
            f"/api/v1/admin/users/{temp_uid}/coins-adjust",
            {"txn_type": "EARN", "coins": 40, "label": "Promo Coins"},
            token=admin_token,
        )
        self.assertEqual(status, 200)
        self.assertEqual(c_adj["data"]["coin_balance"], 90)

        # 8. Checkout an order, assign delivery partner, track order, manual payment status update
        status, _cart = self.req(
            "POST",
            "/api/v1/cart/items",
            {"product_id": prod_id, "quantity": 1},
            token=user_token,
        )
        self.assertEqual(status, 201)
        status, order_res = self.req(
            "POST",
            "/api/v1/orders/checkout",
            {"payment_method": "COD", "use_wallet": False},
            token=user_token,
        )
        self.assertEqual(status, 201)
        order_id = order_res["data"]["id"]
        payment_id = order_res["data"]["payments"][0]["payment_id"]

        status, partners_res = self.req("GET", "/api/v1/admin/partners", token=admin_token)
        self.assertEqual(status, 200)
        self.assertGreaterEqual(len(partners_res["data"]), 4)
        partner_id = partners_res["data"][0]["id"]

        status, assign_res = self.req(
            "PATCH",
            f"/api/v1/admin/orders/{order_id}/assign-partner",
            {"delivery_partner_id": partner_id},
            token=admin_token,
        )
        self.assertEqual(status, 200)
        self.assertEqual(assign_res["data"]["delivery_partner_id"], partner_id)

        status, track_res = self.req("GET", f"/api/v1/admin/orders/{order_id}/track", token=admin_token)
        self.assertEqual(status, 200)
        self.assertEqual(track_res["data"]["delivery_partner"]["id"], partner_id)

        status, pay_override = self.req(
            "PATCH",
            f"/api/v1/admin/payments/{payment_id}/status",
            {"status": "SUCCESS", "gateway_reference": "UTR998877", "note": "Verified manually"},
            token=admin_token,
        )
        self.assertEqual(status, 200)
        self.assertEqual(pay_override["data"]["status"], "SUCCESS")

        # 9. Unified Transactions with Daily / Weekly / Monthly / Custom Date filters
        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        for period in ("all", "daily", "weekly", "monthly"):
            status, tx_res = self.req("GET", f"/api/v1/admin/transactions?period={period}", token=admin_token)
            self.assertEqual(status, 200)
            self.assertGreaterEqual(tx_res["data"]["summary"]["total_count"], 1)

        status, tx_custom = self.req(
            "GET",
            f"/api/v1/admin/transactions?period=custom&start_date={today}&end_date={today}",
            token=admin_token,
        )
        self.assertEqual(status, 200)
        self.assertGreaterEqual(tx_custom["data"]["summary"]["total_count"], 1)

        # 10. Dashboard KPIs + Audits + Delete temp user + Delete temp product
        status, dash = self.req("GET", "/api/v1/admin/dashboard", token=admin_token)
        self.assertEqual(status, 200)
        self.assertGreaterEqual(dash["data"]["metrics"]["total_delivery_partners"], 4)
        self.assertGreaterEqual(dash["data"]["metrics"]["total_units_sold"], 1)

        status, audits = self.req("GET", "/api/v1/admin/audits", token=admin_token)
        self.assertEqual(status, 200)
        self.assertGreaterEqual(len(audits["data"]), 3)

        status, del_u = self.req("DELETE", f"/api/v1/admin/users/{temp_uid}", token=admin_token)
        self.assertEqual(status, 200)

        status, del_p = self.req("DELETE", f"/api/v1/admin/products/{prod_id}?hard=true", token=admin_token)
        self.assertEqual(status, 200)


if __name__ == "__main__":
    unittest.main(verbosity=2)
