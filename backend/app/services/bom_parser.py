from __future__ import annotations

from io import BytesIO
from pathlib import Path

import pandas as pd

from app.services.rfq_parser import ParsedRfqLine


COLUMN_ALIASES = {
    "part_number": {"part_number", "part", "pn", "part no", "part_no", "item", "drawing"},
    "revision": {"revision", "rev"},
    "description": {"description", "desc", "part_name", "name"},
    "material": {"material", "matl", "alloy"},
    "quantity": {"quantity", "qty", "qty_required", "order_qty"},
    "due_date": {"due_date", "due", "need_by", "required_date"},
}


def parse_bom_bytes(payload: bytes, filename: str) -> list[ParsedRfqLine]:
    suffix = Path(filename).suffix.lower()
    if suffix in {".xlsx", ".xls"}:
        frame = pd.read_excel(BytesIO(payload))
    else:
        frame = pd.read_csv(BytesIO(payload))
    frame.columns = [str(col).strip().lower().replace(" ", "_") for col in frame.columns]
    mapping = _map_columns(list(frame.columns))
    if "part_number" not in mapping or "quantity" not in mapping:
        raise ValueError("BOM must include part_number and quantity columns.")

    lines: list[ParsedRfqLine] = []
    for _, row in frame.iterrows():
        part = str(row[mapping["part_number"]]).strip()
        if not part or part.lower() == "nan":
            continue
        qty_raw = row[mapping["quantity"]]
        try:
            quantity = int(float(qty_raw))
        except (TypeError, ValueError):
            continue
        revision = _cell(row, mapping, "revision")
        description = _cell(row, mapping, "description")
        material = _cell(row, mapping, "material")
        due_date = _cell(row, mapping, "due_date")
        if due_date.endswith(" 00:00:00"):
            due_date = due_date[:10]
        lines.append(
            ParsedRfqLine(
                raw_part_number=part.upper(),
                revision=revision.upper(),
                description=description,
                material=material,
                quantity=quantity,
                due_date=due_date[:10] if due_date else "",
                parse_confidence=0.95,
            )
        )
    return lines


def _map_columns(columns: list[str]) -> dict[str, str]:
    mapping: dict[str, str] = {}
    for canonical, aliases in COLUMN_ALIASES.items():
        for column in columns:
            if column in aliases or column.replace("_", " ") in aliases:
                mapping[canonical] = column
                break
    return mapping


def _cell(row: pd.Series, mapping: dict[str, str], key: str) -> str:
    column = mapping.get(key)
    if not column:
        return ""
    value = row[column]
    if pd.isna(value):
        return ""
    return str(value).strip()
