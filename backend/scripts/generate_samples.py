"""Generate Excel BOM and PO PDF/JSON samples. Prices are filled after a seeded quote."""

from __future__ import annotations

import json
import sys
from io import BytesIO
from pathlib import Path

from openpyxl import Workbook
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas

BACKEND_ROOT = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BACKEND_ROOT.parent
SAMPLES = PROJECT_ROOT / "samples"
sys.path.insert(0, str(BACKEND_ROOT))

from app.db import SessionLocal, init_db  # noqa: E402
from app.models import Customer  # noqa: E402
from app.seed import seed_if_empty  # noqa: E402
from app.services.pricing import price_line  # noqa: E402


def write_excel_bom() -> Path:
    path = SAMPLES / "bom_apex_motion.xlsx"
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "BOM"
    sheet.append(["part_number", "revision", "description", "material", "quantity", "due_date"])
    sheet.append(["HSG-5520", "B", "Avionics Gimbal Housing", "7075-T651 Aluminum Plate", 40, "2026-04-30"])
    sheet.append(["IMP-8840", "B", "5-Axis Cryogenic Impeller", "17-4PH Stainless Steel (H900)", 6, "2026-04-30"])
    sheet.append(["PN-7310-TI", "B", "Titanium Hydraulic Actuator Block", "Ti-6Al-4V Grade 5 Titanium", 8, "2026-04-30"])
    workbook.save(path)
    return path


def quote_prices() -> dict[str, dict[str, float | int]]:
    init_db()
    db = SessionLocal()
    try:
        seed_if_empty(db)
        customer = db.query(Customer).filter(Customer.code == "NORTHSTAR").first()
        lines = {}
        for part, qty in (("402-B", 24), ("718-A", 10)):
            breakdown = price_line(db, part, qty, customer=customer)
            lines[part] = {"quantity": qty, "unit_price": breakdown.unit_price}
        return lines
    finally:
        db.close()


def write_po_json(path: Path, po_number: str, prices: dict[str, dict[str, float | int]], mismatch: bool = False) -> None:
    lines = []
    for part, payload in prices.items():
        unit_price = float(payload["unit_price"])
        if mismatch and part == "718-A":
            unit_price = round(unit_price + 125.00, 2)
        lines.append(
            {
                "part_number": part,
                "quantity": int(payload["quantity"]),
                "unit_price": unit_price,
            }
        )
    payload = {
        "po_number": po_number,
        "customer": "Northstar Aero",
        "quote_number": "Q-2026-0001",
        "lines": lines,
    }
    path.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")


def write_po_pdf(path: Path, po_number: str, prices: dict[str, dict[str, float | int]]) -> None:
    buffer = BytesIO()
    pdf = canvas.Canvas(buffer, pagesize=letter)
    pdf.setTitle(po_number)
    y = 740
    pdf.setFont("Times-Bold", 16)
    pdf.drawString(72, y, "Northstar Aero — Purchase Order")
    y -= 28
    pdf.setFont("Times-Roman", 11)
    for line in (
        f"PO Number: {po_number}",
        "Customer: Northstar Aero",
        "Quote Number: Q-2026-0001",
        "Ship to: Northstar Aero Receiving, Plant 2",
        "",
        "Lines:",
    ):
        pdf.drawString(72, y, line)
        y -= 16
    for part, payload in prices.items():
        pdf.drawString(
            72,
            y,
            f"{part}  qty {int(payload['quantity'])}  unit price ${float(payload['unit_price']):.2f}",
        )
        y -= 16
    pdf.drawString(72, y - 12, "This PO is a portfolio demo document for SA-101.")
    pdf.save()
    path.write_bytes(buffer.getvalue())


def main() -> None:
    SAMPLES.mkdir(parents=True, exist_ok=True)
    write_excel_bom()
    prices = quote_prices()
    write_po_json(SAMPLES / "po_northstar_match.json", "PO-NS-88421", prices, mismatch=False)
    write_po_json(SAMPLES / "po_northstar_mismatch.json", "PO-NS-88499", prices, mismatch=True)
    write_po_pdf(SAMPLES / "po_northstar_match.pdf", "PO-NS-88421", prices)
    readme = SAMPLES / "README.md"
    readme.write_text(
        "\n".join(
            [
                "# SA-101 sample pack",
                "",
                "Upload these files in the RFQ and PO screens. PO unit prices are generated from the seeded pricing engine so a matching PO converts to a sales order after quote `Q-2026-0001` is approved.",
                "",
                "| File | Use |",
                "| --- | --- |",
                "| `rfq_northstar_aero.txt` | RFQ email with 402-B and 718-A |",
                "| `rfq_helios_marine.eml` | RFQ email with VLV-309 and SFT-2190 |",
                "| `rfq_apex_motion.txt` | RFQ email using QA-101 alias MFD-5520 |",
                "| `bom_northstar.csv` | BOM for the Northstar RFQ |",
                "| `bom_helios.csv` | BOM using QA-102 alias PN-2190-ST |",
                "| `bom_apex_motion.xlsx` | Excel BOM with HSG-5520, IMP-8840, and QA-102 alias PN-7310-TI |",
                "| `po_northstar_match.json` | Matching PO for the approved Northstar quote |",
                "| `po_northstar_match.pdf` | Same matching PO as a PDF |",
                "| `po_northstar_mismatch.json` | Price mismatch that routes to the exception queue |",
                "",
            ]
        ),
        encoding="utf-8",
    )
    print(f"Wrote samples to {SAMPLES}")
    print(json.dumps(prices, indent=2))


if __name__ == "__main__":
    main()
