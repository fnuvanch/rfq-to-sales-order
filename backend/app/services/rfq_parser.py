from __future__ import annotations

import re
from dataclasses import dataclass, field
from email import message_from_string
from email.policy import default as email_policy


PART_LINE_RE = re.compile(
    r"(?P<part>(?:PN-)?[A-Z0-9]{2,}(?:-[A-Z0-9]+)?)"
    r"(?:\s+Rev(?:ision)?\s+(?P<rev>[A-Z0-9]+))?"
    r"(?:[,\s]+(?P<material>[A-Za-z0-9][A-Za-z0-9 \-/\(\)\.]+?))?"
    r"[,\s]+(?:qty|quantity|pcs|pieces)?\s*[:=]?\s*(?P<qty>\d+)",
    re.IGNORECASE,
)
QTY_FIRST_RE = re.compile(
    r"(?:qty|quantity)\s*[:=]?\s*(?P<qty>\d+)\s+(?:x\s+)?(?P<part>(?:PN-)?[A-Z0-9]{2,}(?:-[A-Z0-9]+)?)",
    re.IGNORECASE,
)
DUE_RE = re.compile(
    r"(?:due(?:\s+date)?|need(?:ed)?\s+by|required(?:\s+by)?)\s*[:=]?\s*(?P<due>\d{4}-\d{2}-\d{2})",
    re.IGNORECASE,
)
CUSTOMER_RE = re.compile(r"(?:customer|account|company)\s*[:=]\s*(?P<name>.+)", re.IGNORECASE)
RFQ_NO_RE = re.compile(r"\b(RFQ[- ]?\d{4}[- ]?\d+)\b", re.IGNORECASE)
SUBJECT_RE = re.compile(r"^Subject:\s*(?P<subject>.+)$", re.IGNORECASE | re.MULTILINE)
FROM_RE = re.compile(r"^From:\s*(?P<from>.+)$", re.IGNORECASE | re.MULTILINE)


@dataclass
class ParsedRfqLine:
    raw_part_number: str
    revision: str = ""
    description: str = ""
    material: str = ""
    quantity: int = 1
    due_date: str = ""
    parse_confidence: float = 0.8


@dataclass
class ParsedRfq:
    rfq_number: str
    customer_name: str
    subject: str
    due_date: str
    from_address: str
    body: str
    lines: list[ParsedRfqLine] = field(default_factory=list)
    notes: list[str] = field(default_factory=list)


def decode_email_bytes(payload: bytes, filename: str) -> str:
    text = payload.decode("utf-8", errors="replace")
    lower = filename.lower()
    if lower.endswith(".eml") or text.lstrip().lower().startswith(("from:", "return-path:", "mime-version:")):
        message = message_from_string(text, policy=email_policy)
        subject = str(message.get("subject") or "")
        sender = str(message.get("from") or "")
        body = _extract_body(message)
        headers = []
        if sender:
            headers.append(f"From: {sender}")
        if subject:
            headers.append(f"Subject: {subject}")
        return "\n".join(headers + ["", body]).strip()
    return text


def _extract_body(message) -> str:  # type: ignore[no-untyped-def]
    if message.is_multipart():
        parts: list[str] = []
        for part in message.walk():
            if part.get_content_type() == "text/plain":
                content = part.get_content()
                if isinstance(content, str):
                    parts.append(content)
        return "\n".join(parts)
    content = message.get_content()
    return content if isinstance(content, str) else str(content)


def parse_rfq_text(text: str) -> ParsedRfq:
    due_match = DUE_RE.search(text)
    due_date = due_match.group("due") if due_match else ""
    customer_match = CUSTOMER_RE.search(text)
    customer_name = customer_match.group("name").strip() if customer_match else ""
    rfq_match = RFQ_NO_RE.search(text)
    rfq_number = rfq_match.group(1).upper().replace(" ", "-") if rfq_match else ""
    subject_match = SUBJECT_RE.search(text)
    subject = subject_match.group("subject").strip() if subject_match else ""
    from_match = FROM_RE.search(text)
    from_address = from_match.group("from").strip() if from_match else ""

    if not customer_name:
        customer_name = _guess_customer(text, from_address)

    lines = _parse_lines(text, due_date)
    notes: list[str] = []
    if not lines:
        notes.append("No BOM-style part lines were found in the email body.")
    if not rfq_number:
        rfq_number = "RFQ-UNNUMBERED"
        notes.append("RFQ number was not present; assigned RFQ-UNNUMBERED.")
    return ParsedRfq(
        rfq_number=rfq_number,
        customer_name=customer_name,
        subject=subject,
        due_date=due_date,
        from_address=from_address,
        body=text,
        lines=lines,
        notes=notes,
    )


def _guess_customer(text: str, from_address: str) -> str:
    lowered = f"{text} {from_address}".lower()
    if "northstar" in lowered:
        return "Northstar Aero"
    if "helios" in lowered:
        return "Helios Marine"
    if "apex" in lowered:
        return "Apex Motion"
    return ""


def _parse_lines(text: str, default_due: str) -> list[ParsedRfqLine]:
    found: list[ParsedRfqLine] = []
    seen: set[tuple[str, int]] = set()
    for raw_line in text.splitlines():
        stripped = raw_line.strip().lstrip("-*• ").strip()
        if not stripped or stripped.lower().startswith(("from:", "to:", "subject:", "date:", "customer:")):
            continue
        match = PART_LINE_RE.search(stripped) or QTY_FIRST_RE.search(stripped)
        if match is None:
            continue
        part = match.group("part").upper()
        qty = int(match.group("qty"))
        key = (part, qty)
        if key in seen:
            continue
        seen.add(key)
        rev = ""
        material = ""
        if "rev" in match.groupdict() and match.groupdict().get("rev"):
            rev = str(match.group("rev")).upper()
        if "material" in match.groupdict() and match.groupdict().get("material"):
            material = str(match.group("material")).strip(" ,")
        line_due = default_due
        due_inline = DUE_RE.search(stripped)
        if due_inline:
            line_due = due_inline.group("due")
        found.append(
            ParsedRfqLine(
                raw_part_number=part,
                revision=rev,
                material=material,
                quantity=qty,
                due_date=line_due,
                parse_confidence=0.86 if rev else 0.74,
            )
        )
    return found
