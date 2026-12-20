from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.db import get_db
from app.models import ExceptionItem, NcrRecord, Part, Quote, Rfq, SalesOrder, User
from app.schemas import DashboardOut, HealthOut
from app.services.adapters import sibling_status
from app.services.pricing import NCR_MED, SCRAP_MED


router = APIRouter(tags=["meta"])


@router.get("/api/health", response_model=HealthOut)
def health(db: Session = Depends(get_db)) -> HealthOut:
    return HealthOut(
        status="ok",
        service="sa-101-quote-to-order",
        parts=db.query(Part).count(),
        rfqs=db.query(Rfq).count(),
        quotes=db.query(Quote).count(),
        sales_orders=db.query(SalesOrder).count(),
        siblings=sibling_status(),
    )


@router.get("/api/dashboard", response_model=DashboardOut)
def dashboard(
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> DashboardOut:
    high_risk = []
    for part in db.query(Part).all():
        ncrs = db.query(NcrRecord).filter(NcrRecord.part_number == part.part_number).all()
        lot = sum(item.lot_qty for item in ncrs)
        scrap = sum(item.scrap_qty for item in ncrs)
        scrap_rate = scrap / lot if lot else 0.0
        if scrap_rate >= SCRAP_MED or len(ncrs) >= NCR_MED or part.material_family in {"titanium", "inconel"}:
            high_risk.append(part.part_number)
    return DashboardOut(
        rfq_count=db.query(Rfq).count(),
        draft_quotes=db.query(Quote).filter(Quote.status == "draft").count(),
        approved_quotes=db.query(Quote).filter(Quote.status.in_(["approved", "ordered"])).count(),
        open_exceptions=db.query(ExceptionItem).filter(ExceptionItem.status == "open").count(),
        sales_orders=db.query(SalesOrder).count(),
        high_risk_parts=high_risk,
        sibling_status=sibling_status(),
    )
