from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy.orm import Session

from app.models import Quote, QuoteLine
from app.services.catalog import resolve_part
from app.services.po_parser import ParsedPo, ParsedPoLine


PRICE_TOLERANCE = 0.02  # dollars


@dataclass
class LineMatch:
    raw_part_number: str
    canonical_part_number: str
    quantity: int
    unit_price: float
    match_status: str
    match_detail: str


@dataclass
class PoMatchResult:
    ok: bool
    reason_code: str
    summary: str
    lines: list[LineMatch]


def match_po_to_quote(db: Session, parsed: ParsedPo, quote: Quote | None) -> PoMatchResult:
    if quote is None:
        return PoMatchResult(False, "QUOTE_NOT_FOUND", "No approved quote matches this PO.", [])
    if quote.status != "approved":
        return PoMatchResult(
            False,
            "QUOTE_NOT_APPROVED",
            f"Quote {quote.quote_number} is {quote.status}, not approved.",
            [],
        )

    quote_by_part: dict[str, QuoteLine] = {line.part_number: line for line in quote.lines}
    results: list[LineMatch] = []
    mismatches: list[str] = []

    seen_parts: set[str] = set()
    for po_line in parsed.lines:
        result = _match_line(db, po_line, quote_by_part)
        results.append(result)
        if result.canonical_part_number:
            seen_parts.add(result.canonical_part_number)
        if result.match_status != "match":
            mismatches.append(result.match_detail)

    missing = [part for part in quote_by_part if part not in seen_parts]
    for part in missing:
        mismatches.append(f"Approved quote line {part} is missing from the PO.")
        results.append(
            LineMatch(
                raw_part_number=part,
                canonical_part_number=part,
                quantity=0,
                unit_price=0.0,
                match_status="missing",
                match_detail=f"Approved quote line {part} is missing from the PO.",
            )
        )

    if mismatches:
        return PoMatchResult(False, "THREE_WAY_MISMATCH", " | ".join(mismatches), results)
    return PoMatchResult(True, "MATCH", "Part, quantity, and price match the approved quote.", results)


def _match_line(db: Session, po_line: ParsedPoLine, quote_by_part: dict[str, QuoteLine]) -> LineMatch:
    part = resolve_part(db, po_line.raw_part_number)
    canonical = part.part_number if part else ""
    if not canonical or canonical not in quote_by_part:
        return LineMatch(
            raw_part_number=po_line.raw_part_number,
            canonical_part_number=canonical,
            quantity=po_line.quantity,
            unit_price=po_line.unit_price,
            match_status="part_mismatch",
            match_detail=f"Part {po_line.raw_part_number} is not on the approved quote.",
        )
    quote_line = quote_by_part[canonical]
    details: list[str] = []
    status = "match"
    if po_line.quantity != quote_line.quantity:
        status = "qty_mismatch"
        details.append(
            f"{canonical} quantity PO {po_line.quantity} vs quote {quote_line.quantity}."
        )
    if abs(po_line.unit_price - quote_line.unit_price) > PRICE_TOLERANCE:
        status = "price_mismatch" if status == "match" else "qty_price_mismatch"
        details.append(
            f"{canonical} unit price PO {po_line.unit_price:.2f} vs quote {quote_line.unit_price:.2f}."
        )
    if status == "match":
        details.append(f"{canonical} matches quantity {quote_line.quantity} at ${quote_line.unit_price:.2f}.")
    return LineMatch(
        raw_part_number=po_line.raw_part_number,
        canonical_part_number=canonical,
        quantity=po_line.quantity,
        unit_price=po_line.unit_price,
        match_status=status,
        match_detail=" ".join(details),
    )
