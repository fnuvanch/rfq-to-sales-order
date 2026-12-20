from __future__ import annotations

from sqlalchemy.orm import Session

from app.models import Part, PartAlias


def normalize_part_token(value: str) -> str:
    return "".join(ch for ch in value.strip().upper() if ch.isalnum() or ch == "-")


def resolve_part(db: Session, raw_part_number: str) -> Part | None:
    token = raw_part_number.strip()
    if not token:
        return None
    part = db.query(Part).filter(Part.part_number == token).first()
    if part is not None:
        return part
    upper = token.upper()
    part = db.query(Part).filter(Part.part_number == upper).first()
    if part is not None:
        return part
    alias = db.query(PartAlias).filter(PartAlias.alias == token).first()
    if alias is None:
        alias = db.query(PartAlias).filter(PartAlias.alias == upper).first()
    if alias is None:
        compact = normalize_part_token(token).replace("-", "")
        aliases = db.query(PartAlias).all()
        for candidate in aliases:
            if normalize_part_token(candidate.alias).replace("-", "") == compact:
                alias = candidate
                break
        if alias is None:
            parts = db.query(Part).all()
            for candidate in parts:
                if normalize_part_token(candidate.part_number).replace("-", "") == compact:
                    return candidate
            return None
    return db.query(Part).filter(Part.id == alias.part_id).first()
