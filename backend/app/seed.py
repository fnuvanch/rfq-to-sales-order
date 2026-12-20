from __future__ import annotations

from sqlalchemy.orm import Session

from app.auth import hash_password
from app.models import (
    Customer,
    HistoricalJob,
    MarginRule,
    MaterialRate,
    NcrRecord,
    Part,
    PartAlias,
    User,
)
from app.seed_data import (
    ALIASES_SEED,
    CUSTOMERS_SEED,
    HISTORICAL_JOBS_SEED,
    MARGIN_RULES_SEED,
    MATERIAL_RATES_SEED,
    NCR_SEED,
    PARTS_SEED,
    USERS_SEED,
)


def seed_if_empty(db: Session) -> None:
    if db.query(User).count() == 0:
        seed_users(db)
    if db.query(Part).count() == 0:
        seed_catalog(db)
    db.commit()


def seed_users(db: Session) -> None:
    for item in USERS_SEED:
        db.add(
            User(
                username=item["username"],
                display_name=item["display_name"],
                password_hash=hash_password(item["password"]),
                role=item["role"],
                is_active=True,
            )
        )
    db.flush()


def seed_catalog(db: Session) -> None:
    for item in CUSTOMERS_SEED:
        db.add(Customer(**item))
    db.flush()

    parts_by_number: dict[str, Part] = {}
    for item in PARTS_SEED:
        part = Part(**item)
        db.add(part)
        db.flush()
        parts_by_number[part.part_number] = part

    for item in ALIASES_SEED:
        part = parts_by_number[item["part_number"]]
        db.add(
            PartAlias(
                part_id=part.id,
                alias=item["alias"],
                source_system=item["source_system"],
                notes=item["notes"],
            )
        )

    for item in MATERIAL_RATES_SEED:
        db.add(MaterialRate(**item))
    for item in MARGIN_RULES_SEED:
        db.add(MarginRule(**item))
    for item in HISTORICAL_JOBS_SEED:
        db.add(HistoricalJob(**item))
    for item in NCR_SEED:
        db.add(NcrRecord(**item))
    db.flush()
