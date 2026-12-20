from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy.orm import Session

from app.models import Customer, HistoricalJob, MarginRule, MaterialRate, NcrRecord, Part
from app.services.adapters import collect_sibling_context
from app.services.catalog import resolve_part


LABOR_RATE = 95.0  # Plant 04 WC-04 burdened rate, USD/hour
OVERHEAD_FACTOR = 1.18
SCRAP_HIGH = 0.08
SCRAP_MED = 0.05
SCRAP_LOW = 0.03
NCR_HIGH = 3
NCR_MED = 2
NCR_LOW = 1


@dataclass
class PriceBreakdown:
    part_number: str
    revision: str
    description: str
    material: str
    quantity: int
    material_cost: float
    conversion_cost: float
    historical_unit_cost: float
    unit_cost: float
    scrap_rate: float
    ncr_count: int
    risk_buffer_pct: float
    risk_reason: str
    base_margin_pct: float
    margin_pct: float
    unit_price: float
    extended_price: float
    sibling_context: str


def money(value: float) -> float:
    return round(value + 1e-9, 2)


def price_line(
    db: Session,
    raw_part_number: str,
    quantity: int,
    revision: str = "",
    description: str = "",
    material: str = "",
    customer: Customer | None = None,
    margin_override: float | None = None,
) -> PriceBreakdown:
    part = resolve_part(db, raw_part_number)
    if part is None:
        raise ValueError(f"Unknown part number: {raw_part_number}")

    material_rate = (
        db.query(MaterialRate).filter(MaterialRate.material_family == part.material_family).first()
    )
    rate_per_lb = material_rate.rate_per_lb if material_rate else 5.0
    material_unit = money(rate_per_lb * part.blank_weight_lb)

    jobs = db.query(HistoricalJob).filter(HistoricalJob.part_number == part.part_number).all()
    if jobs:
        conversion_unit = money(sum(job.conversion_cost / max(job.quantity, 1) for job in jobs) / len(jobs))
        historical_unit = money(
            sum((job.material_cost + job.conversion_cost) / max(job.quantity, 1) for job in jobs) / len(jobs)
        )
        produced = sum(job.quantity for job in jobs)
        scrapped = sum(job.scrap_qty for job in jobs)
        job_scrap_rate = scrapped / produced if produced else 0.0
    else:
        conversion_unit = money(part.routing_hours * LABOR_RATE * OVERHEAD_FACTOR)
        historical_unit = money(material_unit + conversion_unit)
        job_scrap_rate = 0.0

    ncrs = db.query(NcrRecord).filter(NcrRecord.part_number == part.part_number).all()
    ncr_count = len(ncrs)
    ncr_lot = sum(item.lot_qty for item in ncrs)
    ncr_scrap = sum(item.scrap_qty for item in ncrs)
    ncr_scrap_rate = ncr_scrap / ncr_lot if ncr_lot else 0.0
    scrap_rate = max(job_scrap_rate, ncr_scrap_rate)

    risk_buffer_pct, risk_reason = risk_buffer(scrap_rate, ncr_count, part)
    unit_cost = money(material_unit + conversion_unit)
    buffered_cost = money(unit_cost * (1.0 + risk_buffer_pct))

    customer_tier = customer.tier if customer else "*"
    base_margin = lookup_margin(db, customer_tier, part.family)
    margin_pct = margin_override if margin_override is not None else base_margin
    unit_price = money(buffered_cost * (1.0 + margin_pct))
    extended = money(unit_price * quantity)

    siblings = collect_sibling_context(part.part_number)
    sibling_text = " | ".join(item.summary for item in siblings)

    return PriceBreakdown(
        part_number=part.part_number,
        revision=revision or part.current_revision,
        description=description or part.part_name,
        material=material or part.material,
        quantity=quantity,
        material_cost=money(material_unit * quantity),
        conversion_cost=money(conversion_unit * quantity),
        historical_unit_cost=historical_unit,
        unit_cost=unit_cost,
        scrap_rate=round(scrap_rate, 4),
        ncr_count=ncr_count,
        risk_buffer_pct=risk_buffer_pct,
        risk_reason=risk_reason,
        base_margin_pct=base_margin,
        margin_pct=margin_pct,
        unit_price=unit_price,
        extended_price=extended,
        sibling_context=sibling_text,
    )


def risk_buffer(scrap_rate: float, ncr_count: int, part: Part) -> tuple[float, str]:
    reasons: list[str] = []
    pct = 0.0
    if scrap_rate >= SCRAP_HIGH or ncr_count >= NCR_HIGH:
        pct = 0.12
        reasons.append(f"high scrap/NCR history (scrap {scrap_rate:.1%}, {ncr_count} NCRs)")
    elif scrap_rate >= SCRAP_MED or ncr_count >= NCR_MED:
        pct = 0.08
        reasons.append(f"elevated scrap/NCR history (scrap {scrap_rate:.1%}, {ncr_count} NCRs)")
    elif scrap_rate >= SCRAP_LOW or ncr_count >= NCR_LOW:
        pct = 0.04
        reasons.append(f"watch-level scrap/NCR history (scrap {scrap_rate:.1%}, {ncr_count} NCRs)")

    if part.material_family in {"titanium", "inconel"} and pct < 0.08:
        pct = max(pct, 0.08)
        reasons.append(f"{part.material_family} process risk from EN-101 shop notes")

    if not reasons:
        return 0.0, "No scrap buffer: history is inside control limits."
    return pct, "; ".join(reasons)


def lookup_margin(db: Session, customer_tier: str, part_family: str) -> float:
    rules = db.query(MarginRule).all()
    exact = next((rule for rule in rules if rule.customer_tier == customer_tier and rule.part_family == part_family), None)
    if exact:
        return exact.base_margin_pct
    tier_default = next((rule for rule in rules if rule.customer_tier == customer_tier and rule.part_family == "*"), None)
    if tier_default:
        return tier_default.base_margin_pct
    shop_default = next((rule for rule in rules if rule.customer_tier == "*" and rule.part_family == "*"), None)
    return shop_default.base_margin_pct if shop_default else 0.24


def reprice_with_margin(unit_cost: float, risk_buffer_pct: float, margin_pct: float, quantity: int) -> tuple[float, float]:
    buffered = unit_cost * (1.0 + risk_buffer_pct)
    unit_price = money(buffered * (1.0 + margin_pct))
    return unit_price, money(unit_price * quantity)
