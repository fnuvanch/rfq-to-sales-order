from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    username: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    display_name: Mapped[str] = mapped_column(String(128))
    password_hash: Mapped[str] = mapped_column(String(256))
    role: Mapped[str] = mapped_column(String(32))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)


class Customer(Base):
    __tablename__ = "customers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    code: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(128))
    tier: Mapped[str] = mapped_column(String(32))
    contact_email: Mapped[str] = mapped_column(String(128), default="")


class Part(Base):
    __tablename__ = "parts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    part_number: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    part_name: Mapped[str] = mapped_column(String(256))
    material: Mapped[str] = mapped_column(String(128))
    material_family: Mapped[str] = mapped_column(String(64), index=True)
    current_revision: Mapped[str] = mapped_column(String(8))
    family: Mapped[str] = mapped_column(String(64), index=True)
    blank_weight_lb: Mapped[float] = mapped_column(Float)
    routing_hours: Mapped[float] = mapped_column(Float)
    source_system: Mapped[str] = mapped_column(String(32), default="SA-101")
    notes: Mapped[str] = mapped_column(Text, default="")

    aliases: Mapped[list[PartAlias]] = relationship(back_populates="part")


class PartAlias(Base):
    __tablename__ = "part_aliases"
    __table_args__ = (UniqueConstraint("alias", name="uq_part_alias"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    part_id: Mapped[int] = mapped_column(ForeignKey("parts.id"), index=True)
    alias: Mapped[str] = mapped_column(String(64), index=True)
    source_system: Mapped[str] = mapped_column(String(32))
    notes: Mapped[str] = mapped_column(Text, default="")

    part: Mapped[Part] = relationship(back_populates="aliases")


class MaterialRate(Base):
    __tablename__ = "material_rates"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    material_family: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    display_name: Mapped[str] = mapped_column(String(128))
    rate_per_lb: Mapped[float] = mapped_column(Float)
    notes: Mapped[str] = mapped_column(Text, default="")


class MarginRule(Base):
    __tablename__ = "margin_rules"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    customer_tier: Mapped[str] = mapped_column(String(32), index=True)
    part_family: Mapped[str] = mapped_column(String(64), index=True)
    base_margin_pct: Mapped[float] = mapped_column(Float)
    min_margin_pct: Mapped[float] = mapped_column(Float)
    notes: Mapped[str] = mapped_column(Text, default="")


class HistoricalJob(Base):
    __tablename__ = "historical_jobs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    job_number: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    part_number: Mapped[str] = mapped_column(String(64), index=True)
    quantity: Mapped[int] = mapped_column(Integer)
    material_cost: Mapped[float] = mapped_column(Float)
    conversion_cost: Mapped[float] = mapped_column(Float)
    routing_hours: Mapped[float] = mapped_column(Float)
    scrap_qty: Mapped[int] = mapped_column(Integer, default=0)
    completed_on: Mapped[str] = mapped_column(String(16))
    customer_code: Mapped[str] = mapped_column(String(32), default="")
    notes: Mapped[str] = mapped_column(Text, default="")


class NcrRecord(Base):
    __tablename__ = "ncr_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    ncr_number: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    part_number: Mapped[str] = mapped_column(String(64), index=True)
    source_system: Mapped[str] = mapped_column(String(32))
    defect: Mapped[str] = mapped_column(String(256))
    scrap_qty: Mapped[int] = mapped_column(Integer, default=0)
    lot_qty: Mapped[int] = mapped_column(Integer, default=0)
    severity: Mapped[str] = mapped_column(String(32), default="MAJOR")
    opened_on: Mapped[str] = mapped_column(String(16))
    narrative: Mapped[str] = mapped_column(Text, default="")


class Rfq(Base):
    __tablename__ = "rfqs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    rfq_number: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    customer_id: Mapped[int | None] = mapped_column(ForeignKey("customers.id"), nullable=True)
    customer_name: Mapped[str] = mapped_column(String(128), default="")
    subject: Mapped[str] = mapped_column(String(256), default="")
    due_date: Mapped[str] = mapped_column(String(16), default="")
    status: Mapped[str] = mapped_column(String(32), default="parsed")
    email_filename: Mapped[str] = mapped_column(String(256), default="")
    bom_filename: Mapped[str] = mapped_column(String(256), default="")
    raw_email: Mapped[str] = mapped_column(Text, default="")
    parse_notes: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    created_by: Mapped[str] = mapped_column(String(64), default="")

    lines: Mapped[list[RfqLine]] = relationship(back_populates="rfq", cascade="all, delete-orphan")
    customer: Mapped[Customer | None] = relationship()


class RfqLine(Base):
    __tablename__ = "rfq_lines"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    rfq_id: Mapped[int] = mapped_column(ForeignKey("rfqs.id"), index=True)
    line_no: Mapped[int] = mapped_column(Integer)
    raw_part_number: Mapped[str] = mapped_column(String(64))
    canonical_part_number: Mapped[str] = mapped_column(String(64), default="")
    revision: Mapped[str] = mapped_column(String(8), default="")
    description: Mapped[str] = mapped_column(String(256), default="")
    material: Mapped[str] = mapped_column(String(128), default="")
    quantity: Mapped[int] = mapped_column(Integer, default=1)
    due_date: Mapped[str] = mapped_column(String(16), default="")
    parse_confidence: Mapped[float] = mapped_column(Float, default=0.8)

    rfq: Mapped[Rfq] = relationship(back_populates="lines")


class Quote(Base):
    __tablename__ = "quotes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    quote_number: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    rfq_id: Mapped[int] = mapped_column(ForeignKey("rfqs.id"), index=True)
    customer_id: Mapped[int | None] = mapped_column(ForeignKey("customers.id"), nullable=True)
    status: Mapped[str] = mapped_column(String(32), default="draft")
    currency: Mapped[str] = mapped_column(String(8), default="USD")
    subtotal: Mapped[float] = mapped_column(Float, default=0.0)
    total: Mapped[float] = mapped_column(Float, default=0.0)
    notes: Mapped[str] = mapped_column(Text, default="")
    approved_by: Mapped[str] = mapped_column(String(64), default="")
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    created_by: Mapped[str] = mapped_column(String(64), default="")

    lines: Mapped[list[QuoteLine]] = relationship(back_populates="quote", cascade="all, delete-orphan")
    rfq: Mapped[Rfq] = relationship()
    customer: Mapped[Customer | None] = relationship()


class QuoteLine(Base):
    __tablename__ = "quote_lines"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    quote_id: Mapped[int] = mapped_column(ForeignKey("quotes.id"), index=True)
    line_no: Mapped[int] = mapped_column(Integer)
    part_number: Mapped[str] = mapped_column(String(64))
    revision: Mapped[str] = mapped_column(String(8), default="")
    description: Mapped[str] = mapped_column(String(256), default="")
    material: Mapped[str] = mapped_column(String(128), default="")
    quantity: Mapped[int] = mapped_column(Integer)
    due_date: Mapped[str] = mapped_column(String(16), default="")
    material_cost: Mapped[float] = mapped_column(Float, default=0.0)
    conversion_cost: Mapped[float] = mapped_column(Float, default=0.0)
    historical_unit_cost: Mapped[float] = mapped_column(Float, default=0.0)
    risk_buffer_pct: Mapped[float] = mapped_column(Float, default=0.0)
    risk_reason: Mapped[str] = mapped_column(Text, default="")
    scrap_rate: Mapped[float] = mapped_column(Float, default=0.0)
    ncr_count: Mapped[int] = mapped_column(Integer, default=0)
    base_margin_pct: Mapped[float] = mapped_column(Float, default=0.0)
    margin_pct: Mapped[float] = mapped_column(Float, default=0.0)
    unit_cost: Mapped[float] = mapped_column(Float, default=0.0)
    unit_price: Mapped[float] = mapped_column(Float, default=0.0)
    extended_price: Mapped[float] = mapped_column(Float, default=0.0)
    sibling_context: Mapped[str] = mapped_column(Text, default="")

    quote: Mapped[Quote] = relationship(back_populates="lines")


class PurchaseOrder(Base):
    __tablename__ = "purchase_orders"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    po_number: Mapped[str] = mapped_column(String(64), index=True)
    quote_id: Mapped[int | None] = mapped_column(ForeignKey("quotes.id"), nullable=True)
    quote_number: Mapped[str] = mapped_column(String(64), default="")
    customer_name: Mapped[str] = mapped_column(String(128), default="")
    filename: Mapped[str] = mapped_column(String(256), default="")
    source_format: Mapped[str] = mapped_column(String(16), default="json")
    status: Mapped[str] = mapped_column(String(32), default="received")
    raw_payload: Mapped[str] = mapped_column(Text, default="")
    match_summary: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    created_by: Mapped[str] = mapped_column(String(64), default="")

    lines: Mapped[list[PoLine]] = relationship(back_populates="purchase_order", cascade="all, delete-orphan")
    quote: Mapped[Quote | None] = relationship()


class PoLine(Base):
    __tablename__ = "po_lines"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    purchase_order_id: Mapped[int] = mapped_column(ForeignKey("purchase_orders.id"), index=True)
    line_no: Mapped[int] = mapped_column(Integer)
    raw_part_number: Mapped[str] = mapped_column(String(64))
    canonical_part_number: Mapped[str] = mapped_column(String(64), default="")
    quantity: Mapped[int] = mapped_column(Integer)
    unit_price: Mapped[float] = mapped_column(Float)
    match_status: Mapped[str] = mapped_column(String(32), default="pending")
    match_detail: Mapped[str] = mapped_column(Text, default="")

    purchase_order: Mapped[PurchaseOrder] = relationship(back_populates="lines")


class SalesOrder(Base):
    __tablename__ = "sales_orders"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    so_number: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    po_id: Mapped[int] = mapped_column(ForeignKey("purchase_orders.id"), index=True)
    quote_id: Mapped[int] = mapped_column(ForeignKey("quotes.id"), index=True)
    customer_name: Mapped[str] = mapped_column(String(128), default="")
    status: Mapped[str] = mapped_column(String(32), default="released")
    total: Mapped[float] = mapped_column(Float, default=0.0)
    erp_payload: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    lines: Mapped[list[SalesOrderLine]] = relationship(back_populates="sales_order", cascade="all, delete-orphan")
    purchase_order: Mapped[PurchaseOrder] = relationship()
    quote: Mapped[Quote] = relationship()


class SalesOrderLine(Base):
    __tablename__ = "sales_order_lines"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    sales_order_id: Mapped[int] = mapped_column(ForeignKey("sales_orders.id"), index=True)
    line_no: Mapped[int] = mapped_column(Integer)
    part_number: Mapped[str] = mapped_column(String(64))
    quantity: Mapped[int] = mapped_column(Integer)
    unit_price: Mapped[float] = mapped_column(Float)
    due_date: Mapped[str] = mapped_column(String(16), default="")

    sales_order: Mapped[SalesOrder] = relationship(back_populates="lines")


class ExceptionItem(Base):
    __tablename__ = "exception_queue"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    po_id: Mapped[int] = mapped_column(ForeignKey("purchase_orders.id"), index=True)
    quote_id: Mapped[int | None] = mapped_column(ForeignKey("quotes.id"), nullable=True)
    reason_code: Mapped[str] = mapped_column(String(64))
    detail: Mapped[str] = mapped_column(Text, default="")
    status: Mapped[str] = mapped_column(String(32), default="open")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    purchase_order: Mapped[PurchaseOrder] = relationship()
    quote: Mapped[Quote | None] = relationship()
