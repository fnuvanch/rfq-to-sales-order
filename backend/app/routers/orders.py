import json
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session, joinedload

from app.auth import require_sales_user
from app.config import get_settings
from app.db import get_db
from app.models import ExceptionItem, PoLine, PurchaseOrder, Quote, SalesOrder, SalesOrderLine, User
from app.schemas import ExceptionOut, PurchaseOrderOut, SalesOrderOut
from app.serializers import exception_out
from app.services.po_match import match_po_to_quote
from app.services.po_parser import parse_po_bytes
from app.services.pricing import money


router = APIRouter(tags=["orders"])


@router.get("/api/purchase-orders", response_model=list[PurchaseOrderOut])
def list_pos(
    db: Session = Depends(get_db),
    _user: User = Depends(require_sales_user),
) -> list[PurchaseOrderOut]:
    rows = db.query(PurchaseOrder).options(joinedload(PurchaseOrder.lines)).order_by(PurchaseOrder.id.desc()).all()
    return [PurchaseOrderOut.model_validate(row) for row in rows]


@router.post("/api/purchase-orders/ingest", response_model=PurchaseOrderOut)
async def ingest_po(
    po_file: UploadFile = File(...),
    quote_id: int | None = Form(None),
    db: Session = Depends(get_db),
    user: User = Depends(require_sales_user),
) -> PurchaseOrderOut:
    settings = get_settings()
    settings.upload_dir.mkdir(parents=True, exist_ok=True)
    payload = await po_file.read()
    filename = po_file.filename or "po.json"
    (settings.upload_dir / Path(filename).name).write_bytes(payload)

    try:
        parsed = parse_po_bytes(payload, filename)
    except (ValueError, json.JSONDecodeError) as exc:
        raise HTTPException(status_code=400, detail=f"Could not parse PO: {exc}") from exc
    if not parsed.lines:
        raise HTTPException(status_code=400, detail="No PO lines could be parsed.")

    quote = _resolve_quote(db, quote_id, parsed.quote_number)
    match = match_po_to_quote(db, parsed, quote)

    po = PurchaseOrder(
        po_number=parsed.po_number,
        quote_id=quote.id if quote else None,
        quote_number=quote.quote_number if quote else parsed.quote_number,
        customer_name=parsed.customer_name or (quote.customer.name if quote and quote.customer else ""),
        filename=filename,
        source_format=parsed.source_format,
        status="matched" if match.ok else "exception",
        raw_payload=parsed.raw_payload[:20000],
        match_summary=match.summary,
        created_by=user.username,
    )
    db.add(po)
    db.flush()

    for index, line in enumerate(match.lines or [], start=1):
        db.add(
            PoLine(
                purchase_order_id=po.id,
                line_no=index,
                raw_part_number=line.raw_part_number,
                canonical_part_number=line.canonical_part_number,
                quantity=line.quantity,
                unit_price=line.unit_price,
                match_status=line.match_status,
                match_detail=line.match_detail,
            )
        )
    if not match.lines:
        for index, line in enumerate(parsed.lines, start=1):
            db.add(
                PoLine(
                    purchase_order_id=po.id,
                    line_no=index,
                    raw_part_number=line.raw_part_number,
                    canonical_part_number="",
                    quantity=line.quantity,
                    unit_price=line.unit_price,
                    match_status="unmatched",
                    match_detail=match.summary,
                )
            )

    if match.ok and quote is not None:
        _create_sales_order(db, po, quote)
    else:
        db.add(
            ExceptionItem(
                po_id=po.id,
                quote_id=quote.id if quote else None,
                reason_code=match.reason_code,
                detail=match.summary,
                status="open",
            )
        )
    db.commit()
    stored = db.query(PurchaseOrder).options(joinedload(PurchaseOrder.lines)).filter(PurchaseOrder.id == po.id).first()
    assert stored is not None
    return PurchaseOrderOut.model_validate(stored)


@router.get("/api/sales-orders", response_model=list[SalesOrderOut])
def list_sales_orders(
    db: Session = Depends(get_db),
    _user: User = Depends(require_sales_user),
) -> list[SalesOrderOut]:
    rows = db.query(SalesOrder).options(joinedload(SalesOrder.lines)).order_by(SalesOrder.id.desc()).all()
    return [SalesOrderOut.model_validate(row) for row in rows]


@router.get("/api/exceptions", response_model=list[ExceptionOut])
def list_exceptions(
    db: Session = Depends(get_db),
    _user: User = Depends(require_sales_user),
) -> list[ExceptionOut]:
    rows = (
        db.query(ExceptionItem)
        .options(joinedload(ExceptionItem.purchase_order))
        .order_by(ExceptionItem.id.desc())
        .all()
    )
    return [exception_out(row) for row in rows]


@router.post("/api/exceptions/{exception_id}/close", response_model=ExceptionOut)
def close_exception(
    exception_id: int,
    db: Session = Depends(get_db),
    _user: User = Depends(require_sales_user),
) -> ExceptionOut:
    item = (
        db.query(ExceptionItem)
        .options(joinedload(ExceptionItem.purchase_order))
        .filter(ExceptionItem.id == exception_id)
        .first()
    )
    if item is None:
        raise HTTPException(status_code=404, detail="Exception not found.")
    if item.status == "closed":
        raise HTTPException(status_code=400, detail="Exception is already closed.")
    item.status = "closed"
    db.commit()
    db.refresh(item)
    return exception_out(item)


def _resolve_quote(db: Session, quote_id: int | None, quote_number: str) -> Quote | None:
    query = db.query(Quote).options(joinedload(Quote.lines), joinedload(Quote.customer))
    if quote_id is not None:
        return query.filter(Quote.id == quote_id).first()
    if quote_number:
        found = query.filter(Quote.quote_number == quote_number).first()
        if found:
            return found
    return query.filter(Quote.status == "approved").order_by(Quote.id.desc()).first()


def _create_sales_order(db: Session, po: PurchaseOrder, quote: Quote) -> SalesOrder:
    count = db.query(SalesOrder).count() + 1
    so = SalesOrder(
        so_number=f"SO-2026-{count:04d}",
        po_id=po.id,
        quote_id=quote.id,
        customer_name=po.customer_name,
        status="released",
        total=quote.total,
        erp_payload=json.dumps(
            {
                "system": "mock-erp",
                "so_number": f"SO-2026-{count:04d}",
                "po_number": po.po_number,
                "quote_number": quote.quote_number,
                "customer": po.customer_name,
            }
        ),
    )
    db.add(so)
    db.flush()
    for line in quote.lines:
        db.add(
            SalesOrderLine(
                sales_order_id=so.id,
                line_no=line.line_no,
                part_number=line.part_number,
                quantity=line.quantity,
                unit_price=line.unit_price,
                due_date=line.due_date,
            )
        )
    so.total = money(sum(line.extended_price for line in quote.lines))
    quote.status = "ordered"
    return so
