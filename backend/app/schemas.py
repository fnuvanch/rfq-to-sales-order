from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class OrmModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class LoginIn(BaseModel):
    username: str
    password: str


class UserOut(OrmModel):
    id: int
    username: str
    display_name: str
    role: str
    is_active: bool


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class CustomerOut(OrmModel):
    id: int
    code: str
    name: str
    tier: str
    contact_email: str


class PartAliasOut(OrmModel):
    alias: str
    source_system: str
    notes: str


class PartOut(OrmModel):
    id: int
    part_number: str
    part_name: str
    material: str
    material_family: str
    current_revision: str
    family: str
    blank_weight_lb: float
    routing_hours: float
    source_system: str
    notes: str
    aliases: list[PartAliasOut] = Field(default_factory=list)


class NcrOut(OrmModel):
    id: int
    ncr_number: str
    part_number: str
    source_system: str
    defect: str
    scrap_qty: int
    lot_qty: int
    severity: str
    opened_on: str
    narrative: str


class HistoricalJobOut(OrmModel):
    job_number: str
    part_number: str
    quantity: int
    material_cost: float
    conversion_cost: float
    routing_hours: float
    scrap_qty: int
    completed_on: str
    notes: str


class MaterialRateOut(OrmModel):
    material_family: str
    display_name: str
    rate_per_lb: float
    notes: str


class MarginRuleOut(OrmModel):
    customer_tier: str
    part_family: str
    base_margin_pct: float
    min_margin_pct: float
    notes: str


class RfqLineOut(OrmModel):
    id: int
    line_no: int
    raw_part_number: str
    canonical_part_number: str
    revision: str
    description: str
    material: str
    quantity: int
    due_date: str
    parse_confidence: float


class RfqOut(OrmModel):
    id: int
    rfq_number: str
    customer_name: str
    subject: str
    due_date: str
    status: str
    email_filename: str
    bom_filename: str
    parse_notes: str
    created_at: datetime
    created_by: str
    lines: list[RfqLineOut] = Field(default_factory=list)


class QuoteLineOut(OrmModel):
    id: int
    line_no: int
    part_number: str
    revision: str
    description: str
    material: str
    quantity: int
    due_date: str
    material_cost: float
    conversion_cost: float
    historical_unit_cost: float
    risk_buffer_pct: float
    risk_reason: str
    scrap_rate: float
    ncr_count: int
    base_margin_pct: float
    margin_pct: float
    unit_cost: float
    unit_price: float
    extended_price: float
    sibling_context: str


class QuoteOut(OrmModel):
    id: int
    quote_number: str
    rfq_id: int
    status: str
    currency: str
    subtotal: float
    total: float
    notes: str
    approved_by: str
    approved_at: datetime | None
    created_at: datetime
    created_by: str
    customer_name: str = ""
    lines: list[QuoteLineOut] = Field(default_factory=list)


class MarginAdjustIn(BaseModel):
    line_id: int
    margin_pct: float = Field(ge=0.0, le=0.8)


class QuoteNotesIn(BaseModel):
    notes: str = ""


class PoLineOut(OrmModel):
    id: int
    line_no: int
    raw_part_number: str
    canonical_part_number: str
    quantity: int
    unit_price: float
    match_status: str
    match_detail: str


class PurchaseOrderOut(OrmModel):
    id: int
    po_number: str
    quote_id: int | None
    quote_number: str
    customer_name: str
    filename: str
    source_format: str
    status: str
    match_summary: str
    created_at: datetime
    created_by: str
    lines: list[PoLineOut] = Field(default_factory=list)


class SalesOrderLineOut(OrmModel):
    line_no: int
    part_number: str
    quantity: int
    unit_price: float
    due_date: str


class SalesOrderOut(OrmModel):
    id: int
    so_number: str
    po_id: int
    quote_id: int
    customer_name: str
    status: str
    total: float
    created_at: datetime
    lines: list[SalesOrderLineOut] = Field(default_factory=list)


class ExceptionOut(OrmModel):
    id: int
    po_id: int
    quote_id: int | None
    reason_code: str
    detail: str
    status: str
    created_at: datetime
    po_number: str = ""


class DashboardOut(BaseModel):
    rfq_count: int
    draft_quotes: int
    approved_quotes: int
    open_exceptions: int
    sales_orders: int
    high_risk_parts: list[str]
    sibling_status: dict


class HealthOut(BaseModel):
    status: str
    service: str
    parts: int
    rfqs: int
    quotes: int
    sales_orders: int
    siblings: dict
