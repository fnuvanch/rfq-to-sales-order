from __future__ import annotations

from io import BytesIO
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.config import get_settings
from app.models import Quote


NAVY = colors.HexColor("#0F2744")
STEEL = colors.HexColor("#1F4E79")
RULE = colors.HexColor("#C5A46E")
ROW = colors.HexColor("#F4F1EA")


def render_quote_pdf(quote: Quote) -> bytes:
    settings = get_settings()
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        leftMargin=0.7 * inch,
        rightMargin=0.7 * inch,
        topMargin=0.7 * inch,
        bottomMargin=0.7 * inch,
        title=f"{settings.shop_name} Quote {quote.quote_number}",
    )
    styles = getSampleStyleSheet()
    title = ParagraphStyle("ShopTitle", parent=styles["Title"], textColor=NAVY, fontSize=18, leading=22)
    subtitle = ParagraphStyle("ShopSub", parent=styles["Normal"], textColor=STEEL, fontSize=10, leading=13)
    body = ParagraphStyle("ShopBody", parent=styles["Normal"], fontSize=9, leading=12)

    customer_name = quote.customer.name if quote.customer else "Customer"
    story = [
        Paragraph(settings.shop_name, title),
        Paragraph("Commercial Quote · Quote-to-Order · SA-101", subtitle),
        Spacer(1, 10),
        Paragraph(f"<b>Quote</b> {quote.quote_number} &nbsp;&nbsp; <b>Status</b> {quote.status.upper()}", body),
        Paragraph(f"<b>Customer</b> {customer_name}", body),
        Paragraph(f"<b>Prepared by</b> {settings.prepared_by}", body),
        Spacer(1, 12),
    ]

    header = ["Line", "Part", "Rev", "Qty", "Material $", "Conversion $", "Risk", "Margin", "Unit $", "Extended $"]
    rows = [header]
    for line in quote.lines:
        rows.append(
            [
                str(line.line_no),
                line.part_number,
                line.revision,
                str(line.quantity),
                f"{line.material_cost:,.2f}",
                f"{line.conversion_cost:,.2f}",
                f"{line.risk_buffer_pct:.0%}",
                f"{line.margin_pct:.0%}",
                f"{line.unit_price:,.2f}",
                f"{line.extended_price:,.2f}",
            ]
        )
    rows.append(["", "", "", "", "", "", "", "", "Total", f"{quote.total:,.2f}"])

    table = Table(rows, repeatRows=1)
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), NAVY),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Times-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("BACKGROUND", (0, 1), (-1, -2), ROW),
                ("LINEBELOW", (0, 0), (-1, 0), 1.5, RULE),
                ("ALIGN", (3, 1), (-1, -1), "RIGHT"),
                ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#D5D1C8")),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    story.append(table)
    story.append(Spacer(1, 14))
    story.append(
        Paragraph(
            "Prices include material, historical conversion cost, NCR/scrap risk buffer, and quoted margin. "
            "This document is a portfolio demo quote for Acme Motion Systems.",
            body,
        )
    )
    if quote.notes:
        story.append(Spacer(1, 8))
        story.append(Paragraph(f"<b>Notes:</b> {quote.notes}", body))
    doc.build(story)
    return buffer.getvalue()


def write_quote_pdf(quote: Quote, destination: Path) -> Path:
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_bytes(render_quote_pdf(quote))
    return destination
