from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from io import BytesIO
from pathlib import Path

import pdfplumber
from pypdf import PdfReader


PO_NO_RE = re.compile(r"\b(PO-[A-Z0-9]+(?:-[A-Z0-9]+)*)\b", re.IGNORECASE)
QUOTE_NO_RE = re.compile(r"\b(Q-\d{4}-\d+)\b", re.IGNORECASE)
LINE_RE = re.compile(
    r"(?P<part>(?:PN-)?[A-Z0-9]{2,}(?:-[A-Z0-9]+)?)\s+"
    r"(?:qty|quantity)?\s*[:=]?\s*(?P<qty>\d+)\s+"
    r"(?:@|unit(?:\s+price)?|price)?\s*[:=]?\s*\$?(?P<price>\d+(?:\.\d{1,2})?)",
    re.IGNORECASE,
)


@dataclass
class ParsedPoLine:
    raw_part_number: str
    quantity: int
    unit_price: float


@dataclass
class ParsedPo:
    po_number: str
    quote_number: str
    customer_name: str
    source_format: str
    raw_payload: str
    lines: list[ParsedPoLine] = field(default_factory=list)


def parse_po_bytes(payload: bytes, filename: str) -> ParsedPo:
    suffix = Path(filename).suffix.lower()
    if suffix == ".json":
        return parse_po_json(payload.decode("utf-8"))
    if suffix == ".pdf":
        return parse_po_pdf(payload)
    text = payload.decode("utf-8", errors="replace")
    stripped = text.lstrip()
    if stripped.startswith("{"):
        return parse_po_json(text)
    return parse_po_text(text, source_format="text")


def parse_po_json(text: str) -> ParsedPo:
    data = json.loads(text)
    lines = [
        ParsedPoLine(
            raw_part_number=str(item["part_number"]).upper(),
            quantity=int(item["quantity"]),
            unit_price=float(item["unit_price"]),
        )
        for item in data.get("lines", [])
    ]
    return ParsedPo(
        po_number=str(data.get("po_number") or "PO-UNKNOWN"),
        quote_number=str(data.get("quote_number") or ""),
        customer_name=str(data.get("customer") or data.get("customer_name") or ""),
        source_format="json",
        raw_payload=text,
        lines=lines,
    )


def parse_po_pdf(payload: bytes) -> ParsedPo:
    text = _pdf_text(payload)
    parsed = parse_po_text(text, source_format="pdf")
    parsed.raw_payload = text
    return parsed


def parse_po_text(text: str, source_format: str = "text") -> ParsedPo:
    po_match = PO_NO_RE.search(text)
    quote_match = QUOTE_NO_RE.search(text)
    customer = ""
    for line in text.splitlines():
        if line.lower().startswith("customer"):
            customer = line.split(":", 1)[-1].strip()
            break
    lines: list[ParsedPoLine] = []
    for raw in text.splitlines():
        match = LINE_RE.search(raw.replace(",", ""))
        if match is None:
            continue
        lines.append(
            ParsedPoLine(
                raw_part_number=match.group("part").upper(),
                quantity=int(match.group("qty")),
                unit_price=float(match.group("price")),
            )
        )
    return ParsedPo(
        po_number=(po_match.group(1).upper().replace(" ", "-") if po_match else "PO-UNKNOWN"),
        quote_number=(quote_match.group(1).upper() if quote_match else ""),
        customer_name=customer,
        source_format=source_format,
        raw_payload=text,
        lines=lines,
    )


def _pdf_text(payload: bytes) -> str:
    chunks: list[str] = []
    try:
        with pdfplumber.open(BytesIO(payload)) as pdf:
            for page in pdf.pages:
                extracted = page.extract_text() or ""
                chunks.append(extracted)
    except Exception:
        reader = PdfReader(BytesIO(payload))
        for page in reader.pages:
            chunks.append(page.extract_text() or "")
    return "\n".join(chunks)
