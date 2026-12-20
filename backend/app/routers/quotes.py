from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlalchemy.orm import Session, joinedload

from app.auth import require_sales_manager, require_sales_user
from app.db import get_db
from app.models import Customer, MarginRule, Quote, QuoteLine, Rfq, User
from app.schemas import MarginAdjustIn, QuoteNotesIn, QuoteOut
from app.serializers import quote_out
from app.services.pricing import money, price_line, reprice_with_margin
from app.services.quote_pdf import render_quote_pdf


router = APIRouter(prefix="/api/quotes", tags=["quotes"])


@router.get("", response_model=list[QuoteOut])
def list_quotes(
    db: Session = Depends(get_db),
    _user: User = Depends(require_sales_user),
) -> list[QuoteOut]:
    rows = (
        db.query(Quote)
        .options(joinedload(Quote.lines), joinedload(Quote.customer))
        .order_by(Quote.id.desc())
        .all()
    )
    return [quote_out(row) for row in rows]


@router.get("/{quote_id}", response_model=QuoteOut)
def get_quote(
    quote_id: int,
    db: Session = Depends(get_db),
    _user: User = Depends(require_sales_user),
) -> QuoteOut:
    quote = _load_quote(db, quote_id)
    return quote_out(quote)


@router.post("/from-rfq/{rfq_id}", response_model=QuoteOut)
def create_quote_from_rfq(
    rfq_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_sales_user),
) -> QuoteOut:
    rfq = db.query(Rfq).options(joinedload(Rfq.lines)).filter(Rfq.id == rfq_id).first()
    if rfq is None:
        raise HTTPException(status_code=404, detail="RFQ not found.")
    existing = db.query(Quote).filter(Quote.rfq_id == rfq.id, Quote.status == "draft").first()
    if existing:
        return quote_out(_load_quote(db, existing.id))

    customer = db.query(Customer).filter(Customer.id == rfq.customer_id).first() if rfq.customer_id else None
    quote = Quote(
        quote_number=_next_quote_number(db),
        rfq_id=rfq.id,
        customer_id=customer.id if customer else None,
        status="draft",
        created_by=user.username,
        notes="Draft priced from historical jobs, material rates, margin rules, and NCR scrap history.",
    )
    db.add(quote)
    db.flush()

    for line in rfq.lines:
        if not line.canonical_part_number:
            raise HTTPException(
                status_code=400,
                detail=f"RFQ line {line.raw_part_number} is not in the canonical catalog.",
            )
        breakdown = price_line(
            db,
            raw_part_number=line.canonical_part_number,
            quantity=line.quantity,
            revision=line.revision,
            description=line.description,
            material=line.material,
            customer=customer,
        )
        db.add(
            QuoteLine(
                quote_id=quote.id,
                line_no=line.line_no,
                part_number=breakdown.part_number,
                revision=breakdown.revision,
                description=breakdown.description,
                material=breakdown.material,
                quantity=breakdown.quantity,
                due_date=line.due_date,
                material_cost=breakdown.material_cost,
                conversion_cost=breakdown.conversion_cost,
                historical_unit_cost=breakdown.historical_unit_cost,
                risk_buffer_pct=breakdown.risk_buffer_pct,
                risk_reason=breakdown.risk_reason,
                scrap_rate=breakdown.scrap_rate,
                ncr_count=breakdown.ncr_count,
                base_margin_pct=breakdown.base_margin_pct,
                margin_pct=breakdown.margin_pct,
                unit_cost=breakdown.unit_cost,
                unit_price=breakdown.unit_price,
                extended_price=breakdown.extended_price,
                sibling_context=breakdown.sibling_context,
            )
        )
    db.flush()
    _recompute_totals(db, quote)
    rfq.status = "quoted"
    db.commit()
    return quote_out(_load_quote(db, quote.id))


@router.patch("/{quote_id}/margin", response_model=QuoteOut)
def adjust_margin(
    quote_id: int,
    payload: MarginAdjustIn,
    db: Session = Depends(get_db),
    _user: User = Depends(require_sales_user),
) -> QuoteOut:
    quote = _load_quote(db, quote_id)
    if quote.status != "draft":
        raise HTTPException(status_code=400, detail="Only draft quotes can change margin.")
    line = next((item for item in quote.lines if item.id == payload.line_id), None)
    if line is None:
        raise HTTPException(status_code=404, detail="Quote line not found.")
    customer = quote.customer
    min_margin = 0.12
    if customer:
        rule = (
            db.query(MarginRule)
            .filter(MarginRule.customer_tier == customer.tier, MarginRule.part_family == "*")
            .first()
        )
        if rule:
            min_margin = rule.min_margin_pct
    if payload.margin_pct < min_margin:
        raise HTTPException(
            status_code=400,
            detail=f"Margin {payload.margin_pct:.0%} is below the {min_margin:.0%} floor for this customer tier.",
        )
    unit_price, extended = reprice_with_margin(line.unit_cost, line.risk_buffer_pct, payload.margin_pct, line.quantity)
    line.margin_pct = payload.margin_pct
    line.unit_price = unit_price
    line.extended_price = extended
    _recompute_totals(db, quote)
    db.commit()
    return quote_out(_load_quote(db, quote.id))


@router.patch("/{quote_id}/notes", response_model=QuoteOut)
def update_notes(
    quote_id: int,
    payload: QuoteNotesIn,
    db: Session = Depends(get_db),
    _user: User = Depends(require_sales_user),
) -> QuoteOut:
    quote = _load_quote(db, quote_id)
    quote.notes = payload.notes
    db.commit()
    return quote_out(_load_quote(db, quote.id))


@router.post("/{quote_id}/approve", response_model=QuoteOut)
def approve_quote(
    quote_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_sales_manager),
) -> QuoteOut:
    quote = _load_quote(db, quote_id)
    if quote.status != "draft":
        raise HTTPException(status_code=400, detail="Only draft quotes can be approved.")
    quote.status = "approved"
    quote.approved_by = user.username
    quote.approved_at = datetime.now(timezone.utc)
    db.commit()
    return quote_out(_load_quote(db, quote.id))


@router.get("/{quote_id}/pdf")
def export_quote_pdf(
    quote_id: int,
    db: Session = Depends(get_db),
    _user: User = Depends(require_sales_user),
) -> Response:
    quote = _load_quote(db, quote_id)
    pdf = render_quote_pdf(quote)
    filename = f"{quote.quote_number}.pdf"
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


def _load_quote(db: Session, quote_id: int) -> Quote:
    quote = (
        db.query(Quote)
        .options(joinedload(Quote.lines), joinedload(Quote.customer), joinedload(Quote.rfq))
        .filter(Quote.id == quote_id)
        .first()
    )
    if quote is None:
        raise HTTPException(status_code=404, detail="Quote not found.")
    return quote


def _next_quote_number(db: Session) -> str:
    count = db.query(Quote).count() + 1
    return f"Q-2026-{count:04d}"


def _recompute_totals(db: Session, quote: Quote) -> None:
    db.flush()
    lines = db.query(QuoteLine).filter(QuoteLine.quote_id == quote.id).all()
    total = money(sum(line.extended_price for line in lines))
    quote.subtotal = total
    quote.total = total
