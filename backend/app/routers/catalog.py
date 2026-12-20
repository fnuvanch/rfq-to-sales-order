from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload

from app.auth import get_current_user
from app.db import get_db
from app.models import HistoricalJob, MarginRule, MaterialRate, NcrRecord, Part, User
from app.schemas import HistoricalJobOut, MarginRuleOut, MaterialRateOut, NcrOut, PartOut
from app.services.catalog import resolve_part


router = APIRouter(prefix="/api/catalog", tags=["catalog"])


@router.get("/parts", response_model=list[PartOut])
def list_parts(
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> list[PartOut]:
    parts = db.query(Part).options(joinedload(Part.aliases)).order_by(Part.part_number).all()
    return [PartOut.model_validate(part) for part in parts]


@router.get("/parts/{part_number}", response_model=PartOut)
def get_part(
    part_number: str,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> PartOut:
    part = resolve_part(db, part_number)
    if part is None:
        raise HTTPException(status_code=404, detail="Part not found.")
    db.refresh(part)
    return PartOut.model_validate(part)


@router.get("/ncrs", response_model=list[NcrOut])
def list_ncrs(
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> list[NcrOut]:
    rows = db.query(NcrRecord).order_by(NcrRecord.opened_on.desc()).all()
    return [NcrOut.model_validate(row) for row in rows]


@router.get("/jobs", response_model=list[HistoricalJobOut])
def list_jobs(
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> list[HistoricalJobOut]:
    rows = db.query(HistoricalJob).order_by(HistoricalJob.completed_on.desc()).all()
    return [HistoricalJobOut.model_validate(row) for row in rows]


@router.get("/materials", response_model=list[MaterialRateOut])
def list_materials(
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> list[MaterialRateOut]:
    rows = db.query(MaterialRate).order_by(MaterialRate.material_family).all()
    return [MaterialRateOut.model_validate(row) for row in rows]


@router.get("/margins", response_model=list[MarginRuleOut])
def list_margins(
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> list[MarginRuleOut]:
    rows = db.query(MarginRule).order_by(MarginRule.customer_tier, MarginRule.part_family).all()
    return [MarginRuleOut.model_validate(row) for row in rows]
