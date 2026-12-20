from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session, joinedload

from app.auth import require_sales_user
from app.config import get_settings
from app.db import get_db
from app.models import Customer, Rfq, RfqLine, User
from app.schemas import RfqOut
from app.serializers import rfq_out
from app.services.bom_parser import parse_bom_bytes
from app.services.catalog import resolve_part
from app.services.rfq_parser import ParsedRfqLine, decode_email_bytes, parse_rfq_text


router = APIRouter(prefix="/api/rfqs", tags=["rfqs"])


@router.get("", response_model=list[RfqOut])
def list_rfqs(
    db: Session = Depends(get_db),
    _user: User = Depends(require_sales_user),
) -> list[RfqOut]:
    rows = db.query(Rfq).options(joinedload(Rfq.lines)).order_by(Rfq.id.desc()).all()
    return [rfq_out(row) for row in rows]


@router.get("/{rfq_id}", response_model=RfqOut)
def get_rfq(
    rfq_id: int,
    db: Session = Depends(get_db),
    _user: User = Depends(require_sales_user),
) -> RfqOut:
    rfq = db.query(Rfq).options(joinedload(Rfq.lines)).filter(Rfq.id == rfq_id).first()
    if rfq is None:
        raise HTTPException(status_code=404, detail="RFQ not found.")
    return rfq_out(rfq)


@router.post("/ingest", response_model=RfqOut)
async def ingest_rfq(
    email_file: UploadFile = File(...),
    bom_file: UploadFile | None = File(None),
    db: Session = Depends(get_db),
    user: User = Depends(require_sales_user),
) -> RfqOut:
    settings = get_settings()
    settings.upload_dir.mkdir(parents=True, exist_ok=True)

    email_bytes = await email_file.read()
    email_name = email_file.filename or "rfq.txt"
    email_text = decode_email_bytes(email_bytes, email_name)
    parsed = parse_rfq_text(email_text)

    bom_name = ""
    bom_lines: list[ParsedRfqLine] = []
    if bom_file is not None and bom_file.filename:
        bom_bytes = await bom_file.read()
        bom_name = bom_file.filename
        try:
            bom_lines = parse_bom_bytes(bom_bytes, bom_name)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        (settings.upload_dir / Path(bom_name).name).write_bytes(bom_bytes)

    (settings.upload_dir / Path(email_name).name).write_bytes(email_bytes)

    merged = _merge_lines(parsed.lines, bom_lines)
    if not merged:
        raise HTTPException(status_code=400, detail="No part lines could be parsed from the RFQ or BOM.")

    customer = _match_customer(db, parsed.customer_name)
    rfq_number = parsed.rfq_number
    if db.query(Rfq).filter(Rfq.rfq_number == rfq_number).first():
        rfq_number = f"{rfq_number}-{db.query(Rfq).count() + 1}"

    notes = list(parsed.notes)
    if bom_lines:
        notes.append(f"BOM {bom_name} supplied {len(bom_lines)} lines and overrides email quantities.")

    rfq = Rfq(
        rfq_number=rfq_number,
        customer_id=customer.id if customer else None,
        customer_name=customer.name if customer else parsed.customer_name,
        subject=parsed.subject,
        due_date=parsed.due_date or next((line.due_date for line in merged if line.due_date), ""),
        status="parsed",
        email_filename=email_name,
        bom_filename=bom_name,
        raw_email=email_text,
        parse_notes=" ".join(notes),
        created_by=user.username,
    )
    db.add(rfq)
    db.flush()

    for index, line in enumerate(merged, start=1):
        part = resolve_part(db, line.raw_part_number)
        db.add(
            RfqLine(
                rfq_id=rfq.id,
                line_no=index,
                raw_part_number=line.raw_part_number,
                canonical_part_number=part.part_number if part else "",
                revision=line.revision or (part.current_revision if part else ""),
                description=line.description or (part.part_name if part else ""),
                material=line.material or (part.material if part else ""),
                quantity=line.quantity,
                due_date=line.due_date or rfq.due_date,
                parse_confidence=line.parse_confidence if part else min(line.parse_confidence, 0.4),
            )
        )
    db.commit()
    rfq = db.query(Rfq).options(joinedload(Rfq.lines)).filter(Rfq.id == rfq.id).first()
    assert rfq is not None
    return rfq_out(rfq)


def _merge_lines(email_lines: list[ParsedRfqLine], bom_lines: list[ParsedRfqLine]) -> list[ParsedRfqLine]:
    if not bom_lines:
        return email_lines
    by_part = {line.raw_part_number.upper(): line for line in email_lines}
    merged: list[ParsedRfqLine] = []
    for bom in bom_lines:
        email = by_part.get(bom.raw_part_number.upper())
        if email:
            merged.append(
                ParsedRfqLine(
                    raw_part_number=bom.raw_part_number,
                    revision=bom.revision or email.revision,
                    description=bom.description or email.description,
                    material=bom.material or email.material,
                    quantity=bom.quantity,
                    due_date=bom.due_date or email.due_date,
                    parse_confidence=max(bom.parse_confidence, email.parse_confidence),
                )
            )
        else:
            merged.append(bom)
    return merged


def _match_customer(db: Session, name: str) -> Customer | None:
    if not name:
        return None
    customer = db.query(Customer).filter(Customer.name.ilike(name)).first()
    if customer:
        return customer
    lowered = name.lower()
    for candidate in db.query(Customer).all():
        if candidate.name.lower() in lowered or candidate.code.lower() in lowered:
            return candidate
        token = candidate.name.split()[0].lower()
        if token and token in lowered:
            return candidate
    return None
