import json
from pathlib import Path

from fastapi.testclient import TestClient

from app.services.po_parser import parse_po_bytes
from scripts.generate_samples import write_po_pdf
from tests.conftest import login


SAMPLES = Path(__file__).resolve().parents[2] / "samples"


def _ingest_northstar(client: TestClient, headers: dict[str, str]) -> dict:
    email = (SAMPLES / "rfq_northstar_aero.txt").read_bytes()
    bom = (SAMPLES / "bom_northstar.csv").read_bytes()
    response = client.post(
        "/api/rfqs/ingest",
        headers=headers,
        files={
            "email_file": ("rfq_northstar_aero.txt", email, "text/plain"),
            "bom_file": ("bom_northstar.csv", bom, "text/csv"),
        },
    )
    assert response.status_code == 200, response.text
    return response.json()


def test_health_and_login(client: TestClient) -> None:
    health = client.get("/api/health")
    assert health.status_code == 200
    body = health.json()
    assert body["status"] == "ok"
    assert body["parts"] >= 6
    token = login(client)
    me = client.get("/api/auth/me", headers=token)
    assert me.status_code == 200
    assert me.json()["role"] == "sales_rep"


def test_rfq_parse_email_and_bom(client: TestClient) -> None:
    headers = login(client)
    rfq = _ingest_northstar(client, headers)
    assert rfq["customer_name"] == "Northstar Aero"
    assert rfq["due_date"] == "2026-04-18"
    parts = {line["canonical_part_number"]: line for line in rfq["lines"]}
    assert parts["402-B"]["quantity"] == 24
    assert parts["718-A"]["quantity"] == 10
    assert parts["402-B"]["material"].startswith("Ti-6Al-4V")
    assert parts["718-A"]["revision"] == "C"


def test_rfq_alias_from_helios_bom(client: TestClient) -> None:
    headers = login(client)
    email = (SAMPLES / "rfq_helios_marine.eml").read_bytes()
    bom = (SAMPLES / "bom_helios.csv").read_bytes()
    response = client.post(
        "/api/rfqs/ingest",
        headers=headers,
        files={
            "email_file": ("rfq_helios_marine.eml", email, "message/rfc822"),
            "bom_file": ("bom_helios.csv", bom, "text/csv"),
        },
    )
    assert response.status_code == 200, response.text
    parts = {line["canonical_part_number"] for line in response.json()["lines"]}
    assert "VLV-309" in parts
    assert "SFT-2190" in parts


def test_pricing_applies_scrap_risk_buffer(client: TestClient) -> None:
    headers = login(client)
    rfq = _ingest_northstar(client, headers)
    quote_response = client.post(f"/api/quotes/from-rfq/{rfq['id']}", headers=headers)
    assert quote_response.status_code == 200, quote_response.text
    quote = quote_response.json()
    lines = {line["part_number"]: line for line in quote["lines"]}
    inconel = lines["718-A"]
    impeller_rfq_not_here = "IMP-8840" not in lines
    assert impeller_rfq_not_here
    assert inconel["ncr_count"] >= 2
    assert inconel["risk_buffer_pct"] >= 0.08
    assert "scrap" in inconel["risk_reason"].lower() or "ncr" in inconel["risk_reason"].lower()
    titanium = lines["402-B"]
    assert titanium["risk_buffer_pct"] >= 0.08
    assert quote["total"] > 0
    assert inconel["unit_price"] > inconel["unit_cost"]


def test_margin_adjust_approve_and_pdf(client: TestClient) -> None:
    sales = login(client, "sales", "sales-demo")
    manager = login(client, "manager", "manager-demo")
    rfq = _ingest_northstar(client, sales)
    quote = client.post(f"/api/quotes/from-rfq/{rfq['id']}", headers=sales).json()
    line = quote["lines"][0]
    original_price = line["unit_price"]
    adjusted = client.patch(
        f"/api/quotes/{quote['id']}/margin",
        headers=sales,
        json={"line_id": line["id"], "margin_pct": 0.22},
    )
    assert adjusted.status_code == 200, adjusted.text
    new_line = next(item for item in adjusted.json()["lines"] if item["id"] == line["id"])
    assert new_line["margin_pct"] == 0.22
    assert new_line["unit_price"] != original_price

    denied = client.post(f"/api/quotes/{quote['id']}/approve", headers=sales)
    assert denied.status_code == 403

    approved = client.post(f"/api/quotes/{quote['id']}/approve", headers=manager)
    assert approved.status_code == 200, approved.text
    assert approved.json()["status"] == "approved"

    pdf = client.get(f"/api/quotes/{quote['id']}/pdf", headers=sales)
    assert pdf.status_code == 200
    assert pdf.headers["content-type"].startswith("application/pdf")
    assert pdf.content[:4] == b"%PDF"


def test_po_match_creates_sales_order(client: TestClient) -> None:
    sales = login(client, "sales", "sales-demo")
    manager = login(client, "manager", "manager-demo")
    rfq = _ingest_northstar(client, sales)
    quote = client.post(f"/api/quotes/from-rfq/{rfq['id']}", headers=sales).json()
    client.post(f"/api/quotes/{quote['id']}/approve", headers=manager)
    approved = client.get(f"/api/quotes/{quote['id']}", headers=sales).json()

    po_payload = {
        "po_number": "PO-NS-TEST-1",
        "customer": "Northstar Aero",
        "quote_number": approved["quote_number"],
        "lines": [
            {
                "part_number": line["part_number"],
                "quantity": line["quantity"],
                "unit_price": line["unit_price"],
            }
            for line in approved["lines"]
        ],
    }
    response = client.post(
        "/api/purchase-orders/ingest",
        headers=sales,
        files={"po_file": ("po.json", json.dumps(po_payload).encode("utf-8"), "application/json")},
        data={"quote_id": str(approved["id"])},
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["status"] == "matched"
    orders = client.get("/api/sales-orders", headers=sales).json()
    assert len(orders) == 1
    assert orders[0]["quote_id"] == approved["id"]
    assert orders[0]["status"] == "released"


def test_po_mismatch_routes_to_exception_queue(client: TestClient) -> None:
    sales = login(client, "sales", "sales-demo")
    manager = login(client, "manager", "manager-demo")
    rfq = _ingest_northstar(client, sales)
    quote = client.post(f"/api/quotes/from-rfq/{rfq['id']}", headers=sales).json()
    client.post(f"/api/quotes/{quote['id']}/approve", headers=manager)
    approved = client.get(f"/api/quotes/{quote['id']}", headers=sales).json()

    po_payload = {
        "po_number": "PO-NS-TEST-MISMATCH",
        "customer": "Northstar Aero",
        "quote_number": approved["quote_number"],
        "lines": [
            {
                "part_number": line["part_number"],
                "quantity": line["quantity"],
                "unit_price": line["unit_price"] + (50.0 if line["part_number"] == "718-A" else 0.0),
            }
            for line in approved["lines"]
        ],
    }
    response = client.post(
        "/api/purchase-orders/ingest",
        headers=sales,
        files={"po_file": ("po_mismatch.json", json.dumps(po_payload).encode("utf-8"), "application/json")},
        data={"quote_id": str(approved["id"])},
    )
    assert response.status_code == 200, response.text
    assert response.json()["status"] == "exception"
    exceptions = client.get("/api/exceptions", headers=sales).json()
    assert len(exceptions) == 1
    assert exceptions[0]["reason_code"] == "THREE_WAY_MISMATCH"
    orders = client.get("/api/sales-orders", headers=sales).json()
    assert orders == []


def test_close_exception_drops_open_dashboard_count(client: TestClient) -> None:
    sales = login(client, "sales", "sales-demo")
    manager = login(client, "manager", "manager-demo")
    rfq = _ingest_northstar(client, sales)
    quote = client.post(f"/api/quotes/from-rfq/{rfq['id']}", headers=sales).json()
    client.post(f"/api/quotes/{quote['id']}/approve", headers=manager)
    approved = client.get(f"/api/quotes/{quote['id']}", headers=sales).json()
    po_payload = {
        "po_number": "PO-NS-TEST-CLOSE",
        "customer": "Northstar Aero",
        "quote_number": approved["quote_number"],
        "lines": [
            {
                "part_number": line["part_number"],
                "quantity": line["quantity"],
                "unit_price": line["unit_price"] + (50.0 if line["part_number"] == "718-A" else 0.0),
            }
            for line in approved["lines"]
        ],
    }
    client.post(
        "/api/purchase-orders/ingest",
        headers=sales,
        files={"po_file": ("po_mismatch.json", json.dumps(po_payload).encode("utf-8"), "application/json")},
        data={"quote_id": str(approved["id"])},
    )
    exceptions = client.get("/api/exceptions", headers=sales).json()
    exception_id = exceptions[0]["id"]
    dashboard = client.get("/api/dashboard", headers=sales).json()
    assert dashboard["open_exceptions"] == 1
    assert dashboard["approved_quotes"] == 1

    closed = client.post(f"/api/exceptions/{exception_id}/close", headers=sales)
    assert closed.status_code == 200, closed.text
    assert closed.json()["status"] == "closed"
    again = client.post(f"/api/exceptions/{exception_id}/close", headers=sales)
    assert again.status_code == 400
    dashboard = client.get("/api/dashboard", headers=sales).json()
    assert dashboard["open_exceptions"] == 0


def test_dashboard_approved_excludes_ordered(client: TestClient) -> None:
    sales = login(client, "sales", "sales-demo")
    manager = login(client, "manager", "manager-demo")
    rfq = _ingest_northstar(client, sales)
    quote = client.post(f"/api/quotes/from-rfq/{rfq['id']}", headers=sales).json()
    client.post(f"/api/quotes/{quote['id']}/approve", headers=manager)
    approved = client.get(f"/api/quotes/{quote['id']}", headers=sales).json()
    before = client.get("/api/dashboard", headers=sales).json()
    assert before["approved_quotes"] == 1
    po_payload = {
        "po_number": "PO-NS-TEST-ORDERED",
        "customer": "Northstar Aero",
        "quote_number": approved["quote_number"],
        "lines": [
            {
                "part_number": line["part_number"],
                "quantity": line["quantity"],
                "unit_price": line["unit_price"],
            }
            for line in approved["lines"]
        ],
    }
    matched = client.post(
        "/api/purchase-orders/ingest",
        headers=sales,
        files={"po_file": ("po.json", json.dumps(po_payload).encode("utf-8"), "application/json")},
        data={"quote_id": str(approved["id"])},
    )
    assert matched.status_code == 200, matched.text
    after = client.get("/api/dashboard", headers=sales).json()
    assert after["approved_quotes"] == 0
    assert after["sales_orders"] == 1


def test_matching_po_pdf_sample_parses(client: TestClient, tmp_path: Path) -> None:
    prices = {"402-B": {"quantity": 24, "unit_price": 1000.00}, "718-A": {"quantity": 10, "unit_price": 2000.00}}
    pdf_path = tmp_path / "po.pdf"
    write_po_pdf(pdf_path, "PO-NS-88421", prices)
    parsed = parse_po_bytes(pdf_path.read_bytes(), "po.pdf")
    assert parsed.po_number == "PO-NS-88421"
    assert parsed.quote_number == "Q-2026-0001"
    parts = {line.raw_part_number: line for line in parsed.lines}
    assert parts["402-B"].quantity == 24
    assert parts["718-A"].unit_price == 2000.00

    sample_pdf = SAMPLES / "po_northstar_match.pdf"
    sample = parse_po_bytes(sample_pdf.read_bytes(), sample_pdf.name)
    assert sample.po_number == "PO-NS-88421"
    assert {line.raw_part_number for line in sample.lines} == {"402-B", "718-A"}
